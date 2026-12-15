import ts from "typescript";
import type { RuleContext } from "../../types.js";
/** Local names that refer to the React namespace (default import, namespace import, or global). */
export declare function reactNamespaceLocals(ctx: RuleContext): Set<string>;
/**
 * True when the call is `<namespace>.<hook>(...)` or a named import of `hook`
 * from the react package.
 */
export declare function isReactHookCall(ctx: RuleContext, call: ts.CallExpression, hook: string): boolean;
/** Names of interfaces, type aliases and classes declared in this file. */
export declare function localTypeNames(sf: ts.SourceFile): Set<string>;
/** Interfaces and type aliases declared in this file, by name. */
export declare function localTypeDeclarations(sf: ts.SourceFile): Map<string, ts.InterfaceDeclaration | ts.TypeAliasDeclaration>;
export declare function typeReferenceName(node: ts.TypeReferenceNode): string | undefined;
/** True for `React.FC`, `FC`, `FunctionComponent`, `VFC`, etc. */
export declare function isComponentTypeReference(node: ts.TypeReferenceNode): boolean;
export declare function propertyNameOf(node: ts.Node): string | undefined;
