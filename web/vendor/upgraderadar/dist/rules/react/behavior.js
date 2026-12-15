import ts from "typescript";
import { calleeName, collectStateSetters, isFunctionLikeNode, returnsValue, snippetFor, walk, } from "../../ast.js";
import { isReactHookCall } from "./helpers.js";
const UPGRADE_GUIDE = "https://react.dev/blog/2022/03/08/react-18-upgrade-guide#other-breaking-changes";
function isIntrinsicJsxAttribute(attribute) {
    const opening = attribute.parent.parent;
    if (!ts.isJsxOpeningElement(opening) && !ts.isJsxSelfClosingElement(opening))
        return false;
    const tag = opening.tagName;
    if (!ts.isIdentifier(tag) || tag.text.length === 0)
        return false;
    return tag.text[0] === tag.text[0]?.toLowerCase();
}
export const onScrollBubbling = {
    id: "react18/onscroll-bubbling",
    title: "onScroll no longer bubbles in React 18",
    severity: "behavior",
    category: "behavior",
    confidence: "low",
    effortMinutes: 20,
    autofixable: false,
    docsUrl: UPGRADE_GUIDE,
    package: "react-dom",
    summary: "Scroll events do not bubble to ancestor React handlers anymore; attach them to the scrolling element.",
    check(ctx) {
        walk(ctx.sf, (node) => {
            if (!ts.isJsxAttribute(node))
                return;
            if (node.name.getText(ctx.sf) !== "onScroll")
                return;
            if (!isIntrinsicJsxAttribute(node))
                return;
            ctx.report({
                node,
                message: "onScroll handlers no longer receive scroll events from child elements.",
                why: "React 17 attached scroll handlers at the document level and let them bubble. React 18 attaches them to the element, so a handler on an ancestor stops firing when a child scrolls.",
                fix: {
                    description: "Attach onScroll to the element that actually scrolls, or add a native listener through a ref.",
                    before: snippetFor(ctx.sf, node),
                    after: "const ref = useRef<HTMLDivElement>(null);\n\n<div ref={ref} onScroll={handleScroll} />",
                    note: "If this element is itself the scroll container, no change is required. Verify where the scrolling happens.",
                },
            });
        });
    },
};
const SUBSCRIPTION_CALLS = new Set([
    "addEventListener",
    "setInterval",
    "setTimeout",
    "requestAnimationFrame",
    "subscribe",
    "observe",
]);
const SUBSCRIPTION_CONSTRUCTORS = new Set([
    "WebSocket",
    "EventSource",
    "IntersectionObserver",
    "ResizeObserver",
    "MutationObserver",
]);
function hasSubscriptionCall(fn) {
    if (!fn.body)
        return false;
    let found = false;
    const visit = (node) => {
        if (found)
            return;
        if (node !== fn && isFunctionLikeNode(node))
            return; // ignore handlers defined inside the effect
        if (ts.isCallExpression(node)) {
            const name = calleeName(node.expression);
            if (name) {
                const last = name.slice(name.lastIndexOf(".") + 1);
                if (SUBSCRIPTION_CALLS.has(last)) {
                    found = true;
                    return;
                }
            }
        }
        if (ts.isNewExpression(node)) {
            const name = calleeName(node.expression);
            if (name && SUBSCRIPTION_CONSTRUCTORS.has(name)) {
                found = true;
                return;
            }
        }
        ts.forEachChild(node, visit);
    };
    if (ts.isBlock(fn.body))
        ts.forEachChild(fn.body, visit);
    return found;
}
export const effectMissingCleanup = {
    id: "react18/effect-missing-cleanup",
    title: "Effect subscribes or starts a timer without cleanup",
    severity: "behavior",
    category: "behavior",
    confidence: "medium",
    effortMinutes: 15,
    autofixable: false,
    docsUrl: "https://react.dev/learn/synchronizing-with-effects#how-to-handle-the-effect-firing-twice-in-development",
    package: "react",
    summary: "StrictMode in React 18 mounts, unmounts and remounts effects in development, exposing missing cleanup.",
    check(ctx) {
        walk(ctx.sf, (node) => {
            if (!ts.isCallExpression(node))
                return;
            if (!isReactHookCall(ctx, node, "useEffect"))
                return;
            const callback = node.arguments[0];
            if (!callback)
                return;
            if (!ts.isArrowFunction(callback) && !ts.isFunctionExpression(callback))
                return;
            if (!hasSubscriptionCall(callback))
                return;
            if (returnsValue(callback))
                return;
            ctx.report({
                node,
                message: "This effect subscribes or starts a timer but returns no cleanup function.",
                why: "React 18's StrictMode runs setup, cleanup and setup again in development. Without cleanup the second setup adds a duplicate listener, timer or subscription, which is the most common 'React 18 broke my app' bug.",
                fix: {
                    description: "Return a cleanup function that removes the listener, clears the timer or unsubscribes.",
                    before: snippetFor(ctx.sf, callback),
                    after: [
                        "useEffect(() => {",
                        "  const id = setInterval(tick, 1000);",
                        "  return () => clearInterval(id);",
                        "}, []);",
                    ].join("\n"),
                },
            });
        });
    },
};
function batchingCallback(call) {
    const name = calleeName(call.expression);
    if (!name)
        return undefined;
    const last = name.slice(name.lastIndexOf(".") + 1);
    const isBoundary = name === "setTimeout" ||
        name === "setInterval" ||
        name === "queueMicrotask" ||
        last === "then" ||
        last === "catch" ||
        last === "finally";
    if (!isBoundary)
        return undefined;
    const callback = call.arguments[0];
    if (!callback)
        return undefined;
    if (!ts.isArrowFunction(callback) && !ts.isFunctionExpression(callback))
        return undefined;
    return callback;
}
export const automaticBatching = {
    id: "react18/automatic-batching",
    title: "Multiple state updates in a timeout or promise are now batched",
    severity: "behavior",
    category: "behavior",
    confidence: "medium",
    effortMinutes: 10,
    autofixable: false,
    docsUrl: "https://react.dev/blog/2022/03/08/react-18-upgrade-guide#automatic-batching",
    package: "react",
    summary: "React 18 batches updates in timeouts and promises, removing intermediate renders that code may depend on.",
    check(ctx) {
        const setters = collectStateSetters(ctx.sf);
        if (setters.size === 0)
            return;
        const reported = new Set();
        walk(ctx.sf, (node) => {
            if (!ts.isCallExpression(node))
                return;
            const callback = batchingCallback(node);
            if (!callback || !callback.body)
                return;
            if (reported.has(callback))
                return;
            let updateCount = 0;
            const countUpdates = (inner) => {
                if (inner !== callback && isFunctionLikeNode(inner))
                    return;
                if (ts.isCallExpression(inner)) {
                    const innerName = calleeName(inner.expression);
                    if (innerName && setters.has(innerName))
                        updateCount += 1;
                }
                ts.forEachChild(inner, countUpdates);
            };
            countUpdates(callback.body);
            if (updateCount < 2)
                return;
            reported.add(callback);
            ctx.report({
                node,
                message: `This async callback performs ${updateCount} state updates that React 18 now batches.`,
                why: "React 17 re-rendered after each update outside React event handlers. React 18 batches them into one render, so intermediate DOM states disappear and tests that assert on them fail.",
                fix: {
                    description: "If the intermediate render is required, wrap the read in flushSync from react-dom; otherwise assert on the final state.",
                    before: snippetFor(ctx.sf, node),
                    after: "import { flushSync } from 'react-dom';\n\nflushSync(() => setFirst(value));\n// DOM is updated here",
                    note: "flushSync opts out of batching for that update. Prefer restructuring the code when possible.",
                },
            });
        });
    },
};
//# sourceMappingURL=behavior.js.map