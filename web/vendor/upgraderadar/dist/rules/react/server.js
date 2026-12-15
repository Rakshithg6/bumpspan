import ts from "typescript";
import { calleeName, snippetFor, truncate } from "../../ast.js";
const STREAM_DOCS = "https://react.dev/reference/react-dom/server/renderToPipeableStream";
function serverLocals(ctx) {
    return new Set(["ReactDOMServer", ...ctx.imports.defaultAndNamespaceLocals("react-dom/server")]);
}
function matchesServerCall(ctx, call, name) {
    const callee = calleeName(call.expression);
    if (!callee)
        return false;
    if (callee === `ReactDOMServer.${name}`)
        return true;
    const dot = callee.lastIndexOf(".");
    if (dot > 0) {
        return callee.slice(dot + 1) === name && serverLocals(ctx).has(callee.slice(0, dot));
    }
    return ctx.imports.namedLocal("react-dom/server", name) === callee;
}
function firstArgument(ctx, call) {
    const arg = call.arguments[0];
    return arg ? truncate(arg.getText(ctx.sf).replace(/\s+/g, " ").trim(), 60) : "<App />";
}
function nodeStreamRule(id, api, title, summary, description) {
    return {
        id,
        title,
        severity: "deprecation",
        category: "ssr",
        confidence: "high",
        effortMinutes: 30,
        autofixable: false,
        docsUrl: STREAM_DOCS,
        package: "react-dom",
        summary,
        check(ctx) {
            const visit = (node) => {
                if (ts.isCallExpression(node) && matchesServerCall(ctx, node, api)) {
                    const tree = firstArgument(ctx, node);
                    ctx.report({
                        node,
                        message: `${api} is deprecated in React 18.`,
                        why: "The Node streaming APIs were replaced by renderToPipeableStream, which supports Suspense and streaming without blocking. The old API still works in 18 but is removed in 19.",
                        fix: {
                            description,
                            before: snippetFor(ctx.sf, node),
                            after: [
                                "import { renderToPipeableStream } from 'react-dom/server';",
                                "",
                                `const { pipe } = renderToPipeableStream(${tree}, {`,
                                "  onShellReady() { pipe(response); },",
                                "});",
                            ].join("\n"),
                        },
                    });
                }
                ts.forEachChild(node, visit);
            };
            visit(ctx.sf);
        },
    };
}
export const renderToNodeStream = nodeStreamRule("react18/node-stream", "renderToNodeStream", "renderToNodeStream is deprecated in React 18", "Server rendering must move from renderToNodeStream to renderToPipeableStream.", "Use renderToPipeableStream from react-dom/server and pipe the returned stream.");
export const renderToStaticNodeStream = nodeStreamRule("react18/static-node-stream", "renderToStaticNodeStream", "renderToStaticNodeStream is deprecated in React 18", "Static Node streaming moved to the new server rendering APIs in React 18.", "Use renderToPipeableStream from react-dom/server (renderToStaticNodeStream has no direct 1:1 replacement).");
//# sourceMappingURL=server.js.map