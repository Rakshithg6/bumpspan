import ts from "typescript";
import { snippetFor } from "../../ast.js";
const DOCS = "https://react.dev/blog/2022/03/08/react-18-upgrade-guide#other-breaking-changes";
function moduleQuote(specifier) {
    const text = specifier.getText();
    const quote = text[0];
    return quote === '"' || quote === "'" ? quote : '"';
}
export const actFromTestUtils = {
    id: "react18/act-from-test-utils",
    title: "act moved from react-dom/test-utils to react",
    severity: "deprecation",
    category: "testing",
    confidence: "high",
    effortMinutes: 5,
    autofixable: true,
    docsUrl: DOCS,
    package: "react-dom",
    summary: "Import act from react instead of react-dom/test-utils (warns from React 18.3).",
    check(ctx) {
        for (const entry of ctx.imports.namedEntries("react-dom/test-utils")) {
            if (entry.imported !== "act")
                continue;
            let edit;
            const declaration = entry.declaration;
            if (declaration && ts.isStringLiteral(declaration.moduleSpecifier)) {
                const named = declaration.importClause?.namedBindings;
                const onlyAct = named !== undefined &&
                    ts.isNamedImports(named) &&
                    named.elements.length === 1 &&
                    named.elements[0] === entry.node;
                if (onlyAct) {
                    const specifier = declaration.moduleSpecifier;
                    const quote = moduleQuote(specifier);
                    edit = {
                        start: specifier.getStart(ctx.sf),
                        end: specifier.getEnd(),
                        replacement: `${quote}react${quote}`,
                    };
                }
            }
            ctx.report({
                node: entry.node,
                message: "act is exported from react in React 18 and warns when imported from react-dom/test-utils.",
                why: "React 18.3 warns about the legacy act import and React 19 removes react-dom/test-utils. The behaviour is identical, so the fix is mechanical.",
                fix: {
                    description: "Import act from 'react'.",
                    before: snippetFor(ctx.sf, entry.node),
                    after: "import { act } from 'react';",
                    note: edit !== undefined
                        ? undefined
                        : "Other imports in this declaration may not exist in react; split the act import before changing the module.",
                    edit,
                },
                autofixable: edit !== undefined,
            });
        }
    },
};
//# sourceMappingURL=testing.js.map