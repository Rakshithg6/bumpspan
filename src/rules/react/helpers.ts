import ts from "typescript";
import { calleeName } from "../../ast.js";
import type { RuleContext } from "../../types.js";

/** Local names that refer to the React namespace (default import, namespace import, or global). */
export function reactNamespaceLocals(ctx: RuleContext): Set<string> {
  return new Set(["React", ...ctx.imports.defaultAndNamespaceLocals("react")]);
}

/**
 * True when the call is `<namespace>.<hook>(...)` or a named import of `hook`
 * from the react package.
 */
export function isReactHookCall(ctx: RuleContext, call: ts.CallExpression, hook: string): boolean {
  const name = calleeName(call.expression);
  if (!name) return false;
  if (name === hook) {
    // Prefer a real import, but accept the common global-pragma style too.
    return (
      ctx.imports.namedLocal("react", hook) === name ||
      !ctx.imports.hasModule("react") ||
      [...reactNamespaceLocals(ctx)].includes(hook)
    );
  }
  const dot = name.lastIndexOf(".");
  if (dot === -1) return false;
  const receiver = name.slice(0, dot);
  const property = name.slice(dot + 1);
  return property === hook && reactNamespaceLocals(ctx).has(receiver);
}

/** Names of interfaces, type aliases and classes declared in this file. */
export function localTypeNames(sf: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  for (const statement of sf.statements) {
    if (
      (ts.isInterfaceDeclaration(statement) ||
        ts.isTypeAliasDeclaration(statement) ||
        ts.isClassDeclaration(statement) ||
        ts.isEnumDeclaration(statement)) &&
      statement.name
    ) {
      names.add(statement.name.text);
    }
  }
  return names;
}

/** Interfaces and type aliases declared in this file, by name. */
export function localTypeDeclarations(
  sf: ts.SourceFile,
): Map<string, ts.InterfaceDeclaration | ts.TypeAliasDeclaration> {
  const declarations = new Map<string, ts.InterfaceDeclaration | ts.TypeAliasDeclaration>();
  for (const statement of sf.statements) {
    if (ts.isInterfaceDeclaration(statement)) {
      declarations.set(statement.name.text, statement);
    } else if (ts.isTypeAliasDeclaration(statement)) {
      declarations.set(statement.name.text, statement);
    }
  }
  return declarations;
}

export function typeReferenceName(node: ts.TypeReferenceNode): string | undefined {
  const name = node.typeName;
  if (ts.isIdentifier(name)) return name.text;
  if (ts.isQualifiedName(name)) return `${name.left.getText()}.${name.right.text}`;
  return undefined;
}

/** True for `React.FC`, `FC`, `FunctionComponent`, `VFC`, etc. */
export function isComponentTypeReference(node: ts.TypeReferenceNode): boolean {
  const name = typeReferenceName(node);
  if (!name) return false;
  const short = name.slice(name.lastIndexOf(".") + 1);
  return short === "FC" || short === "FunctionComponent" || short === "VFC";
}

export function propertyNameOf(node: ts.Node): string | undefined {
  if (ts.isPropertyAssignment(node) || ts.isPropertyDeclaration(node) || ts.isPropertySignature(node)) {
    const name = node.name;
    if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;
  }
  if (ts.isBindingElement(node)) {
    const name = node.propertyName ?? node.name;
    if (ts.isIdentifier(name) || ts.isStringLiteral(name)) return name.text;
  }
  return undefined;
}
