import ts from "typescript";
const EMPTY = { defaultLocals: [], namespaceLocals: [], named: [] };
export class ImportIndex {
    modules = new Map();
    addDefault(module, local) {
        this.module(module).defaultLocals.push(local);
    }
    addNamespace(module, local) {
        this.module(module).namespaceLocals.push(local);
    }
    addNamed(module, entry) {
        this.module(module).named.push(entry);
    }
    module(module) {
        let entry = this.modules.get(module);
        if (!entry) {
            entry = { defaultLocals: [], namespaceLocals: [], named: [] };
            this.modules.set(module, entry);
        }
        return entry;
    }
    hasModule(module) {
        return this.modules.has(module);
    }
    /** Locals bound to the default export or a namespace import. */
    defaultAndNamespaceLocals(module) {
        const entry = this.modules.get(module) ?? EMPTY;
        return [...entry.defaultLocals, ...entry.namespaceLocals];
    }
    namedLocal(module, imported) {
        const entry = this.modules.get(module);
        if (!entry)
            return undefined;
        return entry.named.find((n) => n.imported === imported)?.local;
    }
    namedEntries(module) {
        return this.modules.get(module)?.named ?? [];
    }
    moduleNames() {
        return [...this.modules.keys()];
    }
}
export function buildImportIndex(sf) {
    const index = new ImportIndex();
    for (const statement of sf.statements) {
        if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
            const module = statement.moduleSpecifier.text;
            const clause = statement.importClause;
            if (!clause)
                continue;
            if (clause.name)
                index.addDefault(module, clause.name.text);
            if (clause.namedBindings) {
                if (ts.isNamespaceImport(clause.namedBindings)) {
                    index.addNamespace(module, clause.namedBindings.name.text);
                }
                else {
                    for (const specifier of clause.namedBindings.elements) {
                        const imported = specifier.propertyName?.text ?? specifier.name.text;
                        index.addNamed(module, {
                            imported,
                            local: specifier.name.text,
                            node: specifier,
                            kind: "import",
                            declaration: statement,
                        });
                    }
                }
            }
            continue;
        }
        // CommonJS: const ReactDOM = require('react-dom')
        //             const { render: legacyRender } = require('react-dom')
        if (ts.isVariableStatement(statement)) {
            for (const declaration of statement.declarationList.declarations) {
                const initializer = declaration.initializer;
                if (!initializer || !ts.isCallExpression(initializer))
                    continue;
                if (!ts.isIdentifier(initializer.expression) || initializer.expression.text !== "require")
                    continue;
                const arg = initializer.arguments[0];
                if (!arg || !ts.isStringLiteral(arg))
                    continue;
                const module = arg.text;
                if (ts.isIdentifier(declaration.name)) {
                    index.addNamespace(module, declaration.name.text);
                }
                else if (ts.isObjectBindingPattern(declaration.name)) {
                    for (const element of declaration.name.elements) {
                        if (!ts.isBindingElement(element) || !ts.isIdentifier(element.name))
                            continue;
                        const imported = element.propertyName && ts.isIdentifier(element.propertyName)
                            ? element.propertyName.text
                            : element.name.text;
                        index.addNamed(module, {
                            imported,
                            local: element.name.text,
                            node: element,
                            kind: "require",
                        });
                    }
                }
            }
        }
    }
    return index;
}
//# sourceMappingURL=imports.js.map