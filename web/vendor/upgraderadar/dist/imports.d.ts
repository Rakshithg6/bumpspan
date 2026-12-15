import ts from "typescript";
export interface ImportedName {
    imported: string;
    local: string;
    /** The import specifier (or binding element) so rules can offer precise fixes. */
    node: ts.Node;
    kind: "import" | "require";
    /** Import declaration, when the binding came from an ES import. */
    declaration?: ts.ImportDeclaration;
}
interface ModuleImports {
    defaultLocals: string[];
    namespaceLocals: string[];
    named: ImportedName[];
}
export declare class ImportIndex {
    private readonly modules;
    addDefault(module: string, local: string): void;
    addNamespace(module: string, local: string): void;
    addNamed(module: string, entry: ImportedName): void;
    module(module: string): ModuleImports;
    hasModule(module: string): boolean;
    /** Locals bound to the default export or a namespace import. */
    defaultAndNamespaceLocals(module: string): string[];
    namedLocal(module: string, imported: string): string | undefined;
    namedEntries(module: string): ImportedName[];
    moduleNames(): string[];
}
export declare function buildImportIndex(sf: ts.SourceFile): ImportIndex;
export {};
