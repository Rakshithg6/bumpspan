import ts from "typescript";
export interface Position {
    /** 1-based line. */
    line: number;
    /** 1-based column. */
    column: number;
}
export declare function positionOf(sf: ts.SourceFile, pos: number): Position;
export declare function spanOf(sf: ts.SourceFile, node: ts.Node): {
    start: Position;
    end: Position;
};
export declare function lineText(sf: ts.SourceFile, line: number): string;
/** A single source line, trimmed, for a finding's immediate context. */
export declare function snippetFor(sf: ts.SourceFile, node: ts.Node, maxLength?: number): string;
/** Whitespace-collapsed node text, useful for compact comments and reports. */
export declare function codeFor(sf: ts.SourceFile, node: ts.Node, maxLength?: number): string;
export declare function truncate(text: string, maxLength: number): string;
export declare function walk(node: ts.Node, visit: (node: ts.Node) => void): void;
/** Call target text for simple identifiers and dotted names (`ReactDOM.render`). */
export declare function calleeName(expr: ts.Expression): string | undefined;
export declare function isCallTo(node: ts.Node, names: ReadonlySet<string>): node is ts.CallExpression;
export declare function isFunctionLikeNode(node: ts.Node): node is ts.FunctionLikeDeclaration;
/** True when the function body returns a value (used to detect effect cleanup). */
export declare function returnsValue(fn: ts.FunctionLikeDeclaration): boolean;
/** Finds the enclosing function-like node, stopping at the source file. */
export declare function enclosingFunction(node: ts.Node): ts.FunctionLikeDeclaration | undefined;
export declare function propertyNameText(name: ts.PropertyName): string | undefined;
export declare function hasModifier(node: ts.Node, kind: ts.SyntaxKind): boolean;
/** Collects `const { a, b } = useState(...)` style setter names declared in the file. */
export declare function collectStateSetters(sf: ts.SourceFile): Set<string>;
export declare function escapeRegExp(text: string): string;
