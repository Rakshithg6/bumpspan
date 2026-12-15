import ts from "typescript";

export interface Position {
  /** 1-based line. */
  line: number;
  /** 1-based column. */
  column: number;
}

export function positionOf(sf: ts.SourceFile, pos: number): Position {
  const lc = sf.getLineAndCharacterOfPosition(Math.max(0, Math.min(pos, sf.text.length)));
  return { line: lc.line + 1, column: lc.character + 1 };
}

export function spanOf(sf: ts.SourceFile, node: ts.Node): { start: Position; end: Position } {
  return {
    start: positionOf(sf, node.getStart(sf)),
    end: positionOf(sf, node.getEnd()),
  };
}

export function lineText(sf: ts.SourceFile, line: number): string {
  const starts = sf.getLineStarts();
  const idx = Math.max(0, Math.min(line - 1, starts.length - 1));
  const start = starts[idx] ?? 0;
  const end = idx + 1 < starts.length ? (starts[idx + 1] ?? sf.text.length) : sf.text.length;
  return sf.text.slice(start, end).replace(/\r?\n$/, "");
}

/** A single source line, trimmed, for a finding's immediate context. */
export function snippetFor(sf: ts.SourceFile, node: ts.Node, maxLength = 160): string {
  const { line } = positionOf(sf, node.getStart(sf));
  const raw = lineText(sf, line).trim();
  return truncate(raw, maxLength);
}

/** Whitespace-collapsed node text, useful for compact comments and reports. */
export function codeFor(sf: ts.SourceFile, node: ts.Node, maxLength = 240): string {
  const text = node.getText(sf).replace(/\s+/g, " ").trim();
  return truncate(text, maxLength);
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
}

export function walk(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}

/** Call target text for simple identifiers and dotted names (`ReactDOM.render`). */
export function calleeName(expr: ts.Expression): string | undefined {
  if (ts.isIdentifier(expr)) return expr.text;
  if (ts.isPropertyAccessExpression(expr)) {
    const left = calleeName(expr.expression);
    return left ? `${left}.${expr.name.text}` : undefined;
  }
  return undefined;
}

export function isCallTo(node: ts.Node, names: ReadonlySet<string>): node is ts.CallExpression {
  if (!ts.isCallExpression(node)) return false;
  const name = calleeName(node.expression);
  return name !== undefined && names.has(name);
}

export function isFunctionLikeNode(node: ts.Node): node is ts.FunctionLikeDeclaration {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isConstructorDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node)
  );
}

/** True when the function body returns a value (used to detect effect cleanup). */
export function returnsValue(fn: ts.FunctionLikeDeclaration): boolean {
  const body = fn.body;
  if (!body) return false;
  if (!ts.isBlock(body)) return true;
  let found = false;
  const visit = (node: ts.Node): void => {
    if (found) return;
    if (ts.isReturnStatement(node) && node.expression) {
      found = true;
      return;
    }
    // Do not descend into nested functions: their returns are not this effect's cleanup.
    if (isFunctionLikeNode(node)) return;
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(body, visit);
  return found;
}

/** Finds the enclosing function-like node, stopping at the source file. */
export function enclosingFunction(node: ts.Node): ts.FunctionLikeDeclaration | undefined {
  let current: ts.Node | undefined = node.parent;
  while (current) {
    if (isFunctionLikeNode(current)) return current;
    current = current.parent;
  }
  return undefined;
}

export function propertyNameText(name: ts.PropertyName): string | undefined {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;
  return undefined;
}

export function hasModifier(node: ts.Node, kind: ts.SyntaxKind): boolean {
  return ts.canHaveModifiers(node) && (ts.getModifiers(node) ?? []).some((m) => m.kind === kind);
}

/** Collects `const { a, b } = useState(...)` style setter names declared in the file. */
export function collectStateSetters(sf: ts.SourceFile): Set<string> {
  const setters = new Set<string>();
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isArrayBindingPattern(node.name)) {
      const initializer = node.initializer;
      if (initializer && ts.isCallExpression(initializer)) {
        const name = calleeName(initializer.expression);
        if (name === "useState" || name === "React.useState" || name?.endsWith(".useState")) {
          const second = node.name.elements[1];
          if (second && ts.isBindingElement(second) && ts.isIdentifier(second.name)) {
            setters.add(second.name.text);
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return setters;
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
