import ts from "typescript";
import { calleeName, snippetFor, truncate } from "../../ast.js";
const UPGRADE_GUIDE = "https://react.dev/blog/2022/03/08/react-18-upgrade-guide#updating-react-dom-render-to-create-root";
function domLocals(ctx) {
    return new Set(["ReactDOM", ...ctx.imports.defaultAndNamespaceLocals("react-dom")]);
}
function isNamedImport(ctx, name, local) {
    return local !== undefined && local === name;
}
/** Matches ReactDOM.render(...), ReactDOM.hydrate(...), and named imports. */
function matchDomCall(ctx, call, method) {
    const name = calleeName(call.expression);
    if (!name)
        return false;
    if (name === `ReactDOM.${method}`)
        return true;
    const dot = name.lastIndexOf(".");
    if (dot > 0) {
        const receiver = name.slice(0, dot);
        const property = name.slice(dot + 1);
        return property === method && domLocals(ctx).has(receiver);
    }
    const named = ctx.imports.namedLocal("react-dom", method);
    return isNamedImport(ctx, name, named);
}
function argText(ctx, call, index, fallback) {
    const node = call.arguments[index];
    if (!node)
        return fallback;
    return truncate(node.getText(ctx.sf).replace(/\s+/g, " ").trim(), 70);
}
export const legacyRender = {
    id: "react18/legacy-render",
    title: "ReactDOM.render is replaced by createRoot",
    severity: "breaking",
    category: "api",
    confidence: "high",
    effortMinutes: 20,
    autofixable: false,
    docsUrl: UPGRADE_GUIDE,
    package: "react-dom",
    summary: "React 18 requires createRoot(...).render(...) instead of ReactDOM.render(...).",
    check(ctx) {
        const visit = (node) => {
            if (ts.isCallExpression(node) && matchDomCall(ctx, node, "render")) {
                const container = argText(ctx, node, 1, "container");
                const element = argText(ctx, node, 0, "element");
                const hasCallback = node.arguments.length >= 3;
                ctx.report({
                    node,
                    message: "ReactDOM.render is not supported by React 18's new root API.",
                    why: hasCallback
                        ? "React 18 removes the third `callback` argument as well. Rendering is now asynchronous, so code that reads the DOM immediately after render is also unsafe."
                        : "Legacy rendering still logs a warning in React 18 and is removed in React 19. Rendering is asynchronous, so code that reads the DOM immediately after render is unsafe.",
                    fix: {
                        description: "Create a root once with createRoot from react-dom/client, then call root.render.",
                        before: snippetFor(ctx.sf, node),
                        after: [
                            "import { createRoot } from 'react-dom/client';",
                            "",
                            `const root = createRoot(${container});`,
                            `root.render(${element});`,
                            "",
                            "// reuse `root` for later renders and root.unmount()",
                        ].join("\n"),
                        note: "Do not call createRoot on every render. Keep the root handle outside the component or module scope.",
                    },
                    autofixable: false,
                    effortMinutes: hasCallback ? 30 : 20,
                });
            }
            ts.forEachChild(node, visit);
        };
        visit(ctx.sf);
    },
};
export const legacyHydrate = {
    id: "react18/legacy-hydrate",
    title: "ReactDOM.hydrate is replaced by hydrateRoot",
    severity: "breaking",
    category: "ssr",
    confidence: "high",
    effortMinutes: 20,
    autofixable: false,
    docsUrl: UPGRADE_GUIDE,
    package: "react-dom",
    summary: "SSR apps must switch from ReactDOM.hydrate to hydrateRoot from react-dom/client.",
    check(ctx) {
        const visit = (node) => {
            if (ts.isCallExpression(node) && matchDomCall(ctx, node, "hydrate")) {
                const container = argText(ctx, node, 1, "container");
                const element = argText(ctx, node, 0, "element");
                ctx.report({
                    node,
                    message: "ReactDOM.hydrate is not supported by React 18's new root API.",
                    why: "Hydration moved to hydrateRoot so React can own the root for its lifetime. The legacy hydrate call warns in React 18 and is removed in React 19.",
                    fix: {
                        description: "Use hydrateRoot(container, element) from react-dom/client.",
                        before: snippetFor(ctx.sf, node),
                        after: [
                            "import { hydrateRoot } from 'react-dom/client';",
                            "",
                            `const root = hydrateRoot(${container}, ${element});`,
                        ].join("\n"),
                        note: "Hydration is asynchronous in React 18; do not assume the tree is interactive on the next line.",
                    },
                });
            }
            ts.forEachChild(node, visit);
        };
        visit(ctx.sf);
    },
};
export const findDomNode = {
    id: "react18/find-dom-node",
    title: "findDOMNode is deprecated in React 18",
    severity: "deprecation",
    category: "api",
    confidence: "high",
    effortMinutes: 20,
    autofixable: false,
    docsUrl: "https://react.dev/reference/react-dom/findDOMNode",
    package: "react-dom",
    summary: "findDOMNode warns in StrictMode and is removed in React 19; use refs instead.",
    check(ctx) {
        const visit = (node) => {
            if (ts.isCallExpression(node) && matchDomCall(ctx, node, "findDOMNode")) {
                ctx.report({
                    node,
                    message: "findDOMNode is deprecated in React 18 and removed in React 19.",
                    why: "The API reaches into another component's DOM node and warns in StrictMode. React 19 removes it entirely.",
                    fix: {
                        description: "Attach a ref to the element and pass the ref down, or use a callback ref.",
                        before: snippetFor(ctx.sf, node),
                        after: "const ref = useRef<HTMLDivElement>(null);\n\n<div ref={ref} />\n\n// later: ref.current",
                    },
                });
            }
            ts.forEachChild(node, visit);
        };
        visit(ctx.sf);
    },
};
export const unmountComponentAtNode = {
    id: "react18/unmount-component-at-node",
    title: "unmountComponentAtNode is replaced by root.unmount()",
    severity: "breaking",
    category: "api",
    confidence: "high",
    effortMinutes: 15,
    autofixable: false,
    docsUrl: UPGRADE_GUIDE,
    package: "react-dom",
    summary: "Keep the createRoot handle and call root.unmount() instead of unmounting by DOM node.",
    check(ctx) {
        const visit = (node) => {
            if (ts.isCallExpression(node) && matchDomCall(ctx, node, "unmountComponentAtNode")) {
                const container = argText(ctx, node, 0, "container");
                ctx.report({
                    node,
                    message: "unmountComponentAtNode is not part of React 18's root API.",
                    why: "Roots are now objects. Unmounting by DOM node no longer works because the root owns the container.",
                    fix: {
                        description: "Store the root returned by createRoot and call root.unmount().",
                        before: snippetFor(ctx.sf, node),
                        after: [
                            `const root = createRoot(${container});`,
                            "// ...later",
                            "root.unmount();",
                        ].join("\n"),
                    },
                });
            }
            ts.forEachChild(node, visit);
        };
        visit(ctx.sf);
    },
};
//# sourceMappingURL=legacy-render.js.map