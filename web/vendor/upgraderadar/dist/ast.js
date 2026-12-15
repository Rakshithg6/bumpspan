import ts from "typescript";
export function positionOf(sf, pos) {
    const lc = sf.getLineAndCharacterOfPosition(Math.max(0, Math.min(pos, sf.text.length)));
    return { line: lc.line + 1, column: lc.character + 1 };
}
export function spanOf(sf, node) {
    return {
        start: positionOf(sf, node.getStart(sf)),
        end: positionOf(sf, node.getEnd()),
    };
}
export function lineText(sf, line) {
    const starts = sf.getLineStarts();
    const idx = Math.max(0, Math.min(line - 1, starts.length - 1));
    const start = starts[idx] ?? 0;
    const end = idx + 1 < starts.length ? (starts[idx + 1] ?? sf.text.length) : sf.text.length;
    return sf.text.slice(start, end).replace(/\r?\n$/, "");
}
/** A single source line, trimmed, for a finding's immediate context. */
export function snippetFor(sf, node, maxLength = 160) {
    const { line } = positionOf(sf, node.getStart(sf));
    const raw = lineText(sf, line).trim();
    return truncate(raw, maxLength);
}
/** Whitespace-collapsed node text, useful for compact comments and reports. */
export function codeFor(sf, node, maxLength = 240) {
    const text = node.getText(sf).replace(/\s+/g, " ").trim();
    return truncate(text, maxLength);
}
export function truncate(text, maxLength) {
    if (text.length <= maxLength)
        return text;
    return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
}
export function walk(node, visit) {
    visit(node);
    ts.forEachChild(node, (child) => walk(child, visit));
}
/** Call target text for simple identifiers and dotted names (`ReactDOM.render`). */
export function calleeName(expr) {
    if (ts.isIdentifier(expr))
        return expr.text;
    if (ts.isPropertyAccessExpression(expr)) {
        const left = calleeName(expr.expression);
        return left ? `${left}.${expr.name.text}` : undefined;
    }
    return undefined;
}
export function isCallTo(node, names) {
    if (!ts.isCallExpression(node))
        return false;
    const name = calleeName(node.expression);
    return name !== undefined && names.has(name);
}
export function isFunctionLikeNode(node) {
    return (ts.isFunctionDeclaration(node) ||
        ts.isFunctionExpression(node) ||
        ts.isArrowFunction(node) ||
        ts.isMethodDeclaration(node) ||
        ts.isConstructorDeclaration(node) ||
        ts.isGetAccessorDeclaration(node) ||
        ts.isSetAccessorDeclaration(node));
}
/** True when the function body returns a value (used to detect effect cleanup). */
export function returnsValue(fn) {
    const body = fn.body;
    if (!body)
        return false;
    if (!ts.isBlock(body))
        return true;
    let found = false;
    const visit = (node) => {
        if (found)
            return;
        if (ts.isReturnStatement(node) && node.expression) {
            found = true;
            return;
        }
        // Do not descend into nested functions: their returns are not this effect's cleanup.
        if (isFunctionLikeNode(node))
            return;
        ts.forEachChild(node, visit);
    };
    ts.forEachChild(body, visit);
    return found;
}
/** Finds the enclosing function-like node, stopping at the source file. */
export function enclosingFunction(node) {
    let current = node.parent;
    while (current) {
        if (isFunctionLikeNode(current))
            return current;
        current = current.parent;
    }
    return undefined;
}
export function propertyNameText(name) {
    if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name))
        return name.text;
    return undefined;
}
export function hasModifier(node, kind) {
    return ts.canHaveModifiers(node) && (ts.getModifiers(node) ?? []).some((m) => m.kind === kind);
}
/** Collects `const { a, b } = useState(...)` style setter names declared in the file. */
export function collectStateSetters(sf) {
    const setters = new Set();
    const visit = (node) => {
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
export function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
//# sourceMappingURL=ast.js.map