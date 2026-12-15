import ts from "typescript";
import { snippetFor, walk } from "../../ast.js";
import { isComponentTypeReference, localTypeDeclarations, localTypeNames, propertyNameOf, typeReferenceName, } from "./helpers.js";
const TYPES_GUIDE = "https://react.dev/blog/2022/03/08/react-18-upgrade-guide#other-breaking-changes";
const REMOVED_TYPES = {
    ReactChild: "React.ReactNode",
    ReactNodeArray: "Iterable<React.ReactNode>",
    ReactText: "string | number",
};
export const legacyReactTypes = {
    id: "react18/legacy-react-types",
    title: "Deprecated React types: ReactChild, ReactNodeArray, ReactText",
    severity: "deprecation",
    category: "types",
    confidence: "high",
    effortMinutes: 10,
    autofixable: false,
    docsUrl: TYPES_GUIDE,
    package: "@types/react",
    summary: "These aliases are deprecated in @types/react 18 and removed in React 19 types.",
    check(ctx) {
        const localNames = localTypeNames(ctx.sf);
        walk(ctx.sf, (node) => {
            if (!ts.isTypeReferenceNode(node))
                return;
            const name = typeReferenceName(node);
            if (!name)
                return;
            const short = name.slice(name.lastIndexOf(".") + 1);
            const replacement = REMOVED_TYPES[short];
            if (!replacement)
                return;
            // A locally declared type with the same name is not the React type.
            if (!name.includes(".") && localNames.has(name))
                return;
            ctx.report({
                node,
                message: `${short} is deprecated in @types/react 18 and removed in React 19 types.`,
                why: "The alias still compiles in 18 but is marked @deprecated, so editors and lint rules flag it. React 19 removes it entirely; migrating now avoids a second type-error sweep later.",
                fix: {
                    description: `Replace ${short} with ${replacement}.`,
                    before: snippetFor(ctx.sf, node),
                    after: snippetFor(ctx.sf, node).replace(name, replacement),
                },
            });
        });
    },
};
function childrenUsage(ctx, fn) {
    const param = fn.parameters[0];
    if (!param)
        return undefined;
    if (ts.isObjectBindingPattern(param.name)) {
        for (const element of param.name.elements) {
            if (!ts.isBindingElement(element))
                continue;
            if (propertyNameOf(element) === "children") {
                return { node: element, parameter: "props" };
            }
        }
        return undefined;
    }
    if (!ts.isIdentifier(param.name) || !fn.body)
        return undefined;
    const paramName = param.name.text;
    let found;
    walk(fn.body, (node) => {
        if (found)
            return;
        if (ts.isPropertyAccessExpression(node) &&
            ts.isIdentifier(node.expression) &&
            node.expression.text === paramName &&
            node.name.text === "children") {
            found = node;
            return;
        }
        if (ts.isElementAccessExpression(node) &&
            ts.isIdentifier(node.expression) &&
            node.expression.text === paramName &&
            ts.isStringLiteral(node.argumentExpression) &&
            node.argumentExpression.text === "children") {
            found = node;
        }
    });
    return found ? { node: found, parameter: paramName } : undefined;
}
function membersHaveChildren(members) {
    for (const member of members) {
        if (ts.isPropertySignature(member) && propertyNameOf(member) === "children")
            return true;
        if (ts.isIndexSignatureDeclaration(member))
            return true;
    }
    return false;
}
function declarationHasChildren(declaration, declarations, seen) {
    if (ts.isTypeAliasDeclaration(declaration)) {
        return propsTypeHasChildren(declaration.type, declarations, seen);
    }
    if (membersHaveChildren(declaration.members))
        return true;
    if (!declaration.heritageClauses)
        return false;
    if (declaration.heritageClauses.length === 0)
        return false;
    let unknown = false;
    for (const clause of declaration.heritageClauses) {
        for (const heritage of clause.types) {
            const name = heritage.expression.getText();
            const short = name.slice(name.lastIndexOf(".") + 1);
            if (short === "PropsWithChildren")
                return true;
            if (seen.has(short)) {
                unknown = true;
                continue;
            }
            const parent = declarations.get(short);
            if (!parent) {
                unknown = true;
                continue;
            }
            seen.add(short);
            const result = declarationHasChildren(parent, declarations, seen);
            if (result === true)
                return true;
            if (result === undefined)
                unknown = true;
        }
    }
    return unknown ? undefined : false;
}
/**
 * Returns true/false when the props type can be resolved in this file, and
 * undefined when it comes from another module (avoiding speculative findings).
 */
function propsTypeHasChildren(type, declarations, seen = new Set()) {
    if (ts.isParenthesizedTypeNode(type)) {
        return propsTypeHasChildren(type.type, declarations, seen);
    }
    if (ts.isIntersectionTypeNode(type)) {
        let unknown = false;
        for (const part of type.types) {
            const result = propsTypeHasChildren(part, declarations, seen);
            if (result === true)
                return true;
            if (result === undefined)
                unknown = true;
        }
        return unknown ? undefined : false;
    }
    if (ts.isTypeLiteralNode(type)) {
        return membersHaveChildren(type.members);
    }
    if (ts.isTypeReferenceNode(type)) {
        const name = typeReferenceName(type);
        if (!name)
            return undefined;
        const short = name.slice(name.lastIndexOf(".") + 1);
        if (short === "PropsWithChildren")
            return true;
        if (seen.has(short))
            return undefined;
        seen.add(short);
        const declaration = declarations.get(short);
        if (!declaration)
            return undefined;
        return declarationHasChildren(declaration, declarations, seen);
    }
    return undefined;
}
function componentTypeArgument(node) {
    return node.typeArguments?.[0];
}
export const fcImplicitChildren = {
    id: "react18/fc-implicit-children",
    title: "React.FC no longer adds children to props",
    severity: "breaking",
    category: "types",
    confidence: "high",
    effortMinutes: 15,
    autofixable: false,
    docsUrl: TYPES_GUIDE,
    package: "@types/react",
    summary: "Components that read props.children through React.FC need children declared explicitly.",
    check(ctx) {
        const declarations = localTypeDeclarations(ctx.sf);
        walk(ctx.sf, (node) => {
            if (!ts.isVariableDeclaration(node))
                return;
            if (!node.type || !ts.isTypeReferenceNode(node.type))
                return;
            if (!isComponentTypeReference(node.type))
                return;
            if (!node.initializer)
                return;
            if (!ts.isArrowFunction(node.initializer) && !ts.isFunctionExpression(node.initializer))
                return;
            const propsType = componentTypeArgument(node.type);
            if (!propsType)
                return;
            const usage = childrenUsage(ctx, node.initializer);
            if (!usage)
                return;
            const hasChildren = propsTypeHasChildren(propsType, declarations);
            if (hasChildren !== false)
                return;
            const propsName = ts.isTypeReferenceNode(propsType)
                ? typeReferenceName(propsType) ?? "Props"
                : "Props";
            ctx.report({
                node: usage.node,
                message: "This component reads `children`, but its props type does not declare them.",
                why: "React 18's @types/react stopped injecting `children` into React.FC. Code that compiled under React 17 now fails with `Property 'children' does not exist`.",
                fix: {
                    description: `Add children?: React.ReactNode to ${propsName}, or type the component as React.FC<React.PropsWithChildren<${propsName}>>.`,
                    before: snippetFor(ctx.sf, usage.node),
                    after: [
                        `interface ${propsName} {`,
                        "  /* existing props */",
                        "  children?: React.ReactNode;",
                        "}",
                    ].join("\n"),
                },
            });
        });
    },
};
function functionComponentNames(sf) {
    const names = new Map();
    for (const statement of sf.statements) {
        if (ts.isFunctionDeclaration(statement) && statement.name) {
            names.set(statement.name.text, "function");
        }
        else if (ts.isClassDeclaration(statement) && statement.name) {
            names.set(statement.name.text, "class");
        }
        else if (ts.isVariableStatement(statement)) {
            for (const declaration of statement.declarationList.declarations) {
                if (!ts.isIdentifier(declaration.name) || !declaration.initializer)
                    continue;
                if (ts.isArrowFunction(declaration.initializer) || ts.isFunctionExpression(declaration.initializer)) {
                    names.set(declaration.name.text, "arrow");
                }
                else if (ts.isClassExpression(declaration.initializer)) {
                    names.set(declaration.name.text, "class");
                }
            }
        }
    }
    return names;
}
export const functionDefaultProps = {
    id: "react18/function-default-props",
    title: "defaultProps on function components is deprecated",
    severity: "deprecation",
    category: "api",
    confidence: "high",
    effortMinutes: 10,
    autofixable: false,
    docsUrl: "https://react.dev/blog/2024/04/25/react-19-upgrade-guide#removed-proptypes-and-defaultprops",
    package: "react",
    summary: "React 18.3 warns about defaultProps on function components; React 19 removes it.",
    check(ctx) {
        const components = functionComponentNames(ctx.sf);
        walk(ctx.sf, (node) => {
            if (!ts.isBinaryExpression(node))
                return;
            if (node.operatorToken.kind !== ts.SyntaxKind.EqualsToken)
                return;
            if (!ts.isPropertyAccessExpression(node.left))
                return;
            if (node.left.name.text !== "defaultProps")
                return;
            if (!ts.isIdentifier(node.left.expression))
                return;
            const name = node.left.expression.text;
            const kind = components.get(name);
            if (kind !== "function" && kind !== "arrow")
                return;
            ctx.report({
                node: node.left,
                message: `defaultProps on the function component ${name} is deprecated.`,
                why: "React 18.3 warns about defaultProps on function components and React 19 ignores them. Defaults silently stop applying, which is a runtime behaviour change.",
                fix: {
                    description: "Move defaults into the parameter destructuring or use `??` at the use site.",
                    before: snippetFor(ctx.sf, node),
                    after: `function ${name}({ prop = defaultValue }: Props) { /* ... */ }`,
                    note: "Class components can keep defaultProps in React 18. Function components cannot.",
                },
            });
        });
    },
};
//# sourceMappingURL=types-changes.js.map