import fs from "node:fs";
function dependency(ctx, name) {
    return ctx.dependencies.get(name);
}
function major(ctx, name) {
    const declared = dependency(ctx, name);
    if (!declared)
        return undefined;
    const match = declared.range.match(/(\d+)(?:\.\d+)?/);
    if (!match)
        return undefined;
    const value = Number(match[1]);
    return Number.isFinite(value) ? value : undefined;
}
const DOCS = "https://react.dev/blog/2022/03/08/react-18-upgrade-guide";
export const enzymeRule = {
    id: "compat/enzyme-react18",
    title: "Enzyme has no official React 18 adapter",
    severity: "breaking",
    category: "compat",
    confidence: "high",
    effortMinutes: 240,
    autofixable: false,
    docsUrl: "https://enzymejs.github.io/enzyme/",
    package: "enzyme",
    summary: "Enzyme's adapter stops at React 17; plan a Testing Library migration before upgrading.",
    check(ctx) {
        const dep = dependency(ctx, "enzyme");
        if (!dep)
            return;
        ctx.report({
            line: dep.line,
            column: dep.column,
            snippet: dep.snippet,
            message: "Enzyme is not compatible with React 18.",
            why: "The official enzyme-adapter-react-17 is the last adapter. React 18's createRoot changes how test renderers mount components, so Enzyme tests either fail or miss updates. This is usually the largest single line item in a React 18 upgrade.",
            fix: {
                description: "Migrate the affected tests to @testing-library/react, or budget for a community React 18 adapter.",
                before: dep.snippet,
                after: '"@testing-library/react": "^13.1.0"',
                note: "Keep this finding open until the test suite passes on createRoot.",
            },
        });
    },
};
export const reactReduxRule = {
    id: "compat/react-redux-react18",
    title: "react-redux 8 is required for React 18",
    severity: "breaking",
    category: "compat",
    confidence: "high",
    effortMinutes: 90,
    autofixable: false,
    docsUrl: "https://react-redux.js.org/api/hooks",
    package: "react-redux",
    summary: "react-redux 7 misses React 18's useSyncExternalStore and can tear during concurrent rendering.",
    check(ctx) {
        const dep = dependency(ctx, "react-redux");
        if (!dep)
            return;
        const version = major(ctx, "react-redux");
        if (version === undefined || version >= 8)
            return;
        ctx.report({
            line: dep.line,
            column: dep.column,
            snippet: dep.snippet,
            message: `react-redux ${version} does not support React 18's concurrent rendering.`,
            why: "react-redux 8 rebuilt subscriptions on useSyncExternalStore. Version 7 can serve stale state when React interrupts a render, producing tearing that is hard to reproduce in tests.",
            fix: {
                description: "Upgrade react-redux to 8.x before or together with React 18.",
                before: dep.snippet,
                after: '"react-redux": "^8.1.0"',
            },
            effortMinutes: 90,
        });
    },
};
export const testingLibraryRule = {
    id: "compat/testing-library-react18",
    title: "@testing-library/react 13.1+ is required for React 18",
    severity: "breaking",
    category: "compat",
    confidence: "high",
    effortMinutes: 45,
    autofixable: false,
    docsUrl: "https://testing-library.com/docs/react-testing-library/intro/",
    package: "@testing-library/react",
    summary: "React Testing Library versions before 13.1 mount with the legacy renderer.",
    check(ctx) {
        const dep = dependency(ctx, "@testing-library/react");
        if (!dep)
            return;
        const version = major(ctx, "@testing-library/react");
        if (version === undefined)
            return;
        if (version > 13)
            return;
        // 13.1 was the first React 18-compatible release.
        const minorMatch = dep.range.match(/\d+\.(\d+)/);
        const minor = minorMatch ? Number(minorMatch[1]) : 0;
        if (version === 13 && minor >= 1)
            return;
        ctx.report({
            line: dep.line,
            column: dep.column,
            snippet: dep.snippet,
            message: "@testing-library/react 13.1 or newer is required for React 18.",
            why: "Earlier versions use ReactDOM.render internally, so tests still exercise the legacy root and fail against createRoot-based code.",
            fix: {
                description: "Upgrade to @testing-library/react 13.1+.",
                before: dep.snippet,
                after: '"@testing-library/react": "^13.1.0"',
            },
            effortMinutes: 45,
        });
    },
};
export const nextRule = {
    id: "compat/next-react18",
    title: "Next.js 12.2+ is required for React 18",
    severity: "breaking",
    category: "compat",
    confidence: "high",
    effortMinutes: 120,
    autofixable: false,
    docsUrl: "https://nextjs.org/blog/next-12-2",
    package: "next",
    summary: "Next.js added React 18 support in 12.2; older versions pin incompatible renderers.",
    check(ctx) {
        const dep = dependency(ctx, "next");
        if (!dep)
            return;
        const version = major(ctx, "next");
        if (version === undefined)
            return;
        if (version > 12)
            return;
        const minorMatch = dep.range.match(/\d+\.(\d+)/);
        const minor = minorMatch ? Number(minorMatch[1]) : 0;
        if (version === 12 && minor >= 2)
            return;
        ctx.report({
            line: dep.line,
            column: dep.column,
            snippet: dep.snippet,
            message: `Next.js ${version} predates React 18 support.`,
            why: "Next.js 12.2 was the first release with a React 18-compatible runtime. Upgrading React inside an older Next app usually produces duplicate or mismatched renderer errors.",
            fix: {
                description: "Upgrade Next.js to at least 12.2 (13+ recommended) as part of the React 18 work.",
                before: dep.snippet,
                after: '"next": "^13.5.0"',
            },
            effortMinutes: 120,
        });
    },
};
export const typesPackageRule = {
    id: "compat/types-react18",
    title: "@types/react must move to 18 with React",
    severity: "breaking",
    category: "compat",
    confidence: "high",
    effortMinutes: 15,
    autofixable: false,
    docsUrl: "https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/react",
    package: "@types/react",
    summary: "React 18 runtime with @types/react 17 produces mismatched JSX and root types.",
    check(ctx) {
        const dep = dependency(ctx, "@types/react");
        if (!dep)
            return;
        const version = major(ctx, "@types/react");
        if (version === undefined || version >= 18)
            return;
        ctx.report({
            line: dep.line,
            column: dep.column,
            snippet: dep.snippet,
            message: `@types/react is on ${version} while the runtime moves to 18.`,
            why: "The React 18 type definitions changed createRoot, StrictMode and children handling. Keeping types at 17 hides errors until the runtime and types are finally aligned.",
            fix: {
                description: "Upgrade @types/react and @types/react-dom alongside react and react-dom.",
                before: dep.snippet,
                after: '"@types/react": "^18.3.0"',
            },
        });
    },
};
export const reactDomMismatchRule = {
    id: "compat/react-dom-mismatch",
    title: "react and react-dom majors do not match",
    severity: "breaking",
    category: "compat",
    confidence: "high",
    effortMinutes: 30,
    autofixable: false,
    docsUrl: DOCS,
    package: "react-dom",
    summary: "react-dom must use the same major version as react.",
    check(ctx) {
        const react = dependency(ctx, "react");
        const dom = dependency(ctx, "react-dom");
        if (!react || !dom)
            return;
        const reactVersion = major(ctx, "react");
        const domVersion = major(ctx, "react-dom");
        if (reactVersion === undefined || domVersion === undefined)
            return;
        if (reactVersion === domVersion)
            return;
        ctx.report({
            line: dom.line,
            column: dom.column,
            snippet: dom.snippet,
            message: `react is on ${reactVersion} but react-dom is on ${domVersion}.`,
            why: "The renderer and the core package share internal invariants. Mixed majors throw at runtime and produce confusing hook or root errors.",
            fix: {
                description: "Install the same major for react and react-dom (and their @types packages).",
                before: dom.snippet,
                after: `"react-dom": "^${reactVersion}.0.0"`,
            },
        });
    },
};
function browserslistEntries(ctx) {
    try {
        const text = fs.readFileSync(ctx.packageJsonPath, "utf8");
        const json = JSON.parse(text);
        const value = json.browserslist;
        if (typeof value === "string")
            return [value];
        if (Array.isArray(value))
            return value.filter((v) => typeof v === "string");
        if (value && typeof value === "object") {
            return Object.values(value)
                .flatMap((v) => (Array.isArray(v) ? v : [v]))
                .filter((v) => typeof v === "string");
        }
    }
    catch {
        // Ignore malformed package.json; the scanner reports parse issues separately.
    }
    return [];
}
export const ie11Rule = {
    id: "compat/browserslist-ie11",
    title: "React 18 dropped Internet Explorer 11",
    severity: "behavior",
    category: "compat",
    confidence: "high",
    effortMinutes: 60,
    autofixable: false,
    docsUrl: DOCS,
    package: "browserslist",
    summary: "React 18 no longer supports IE11, even with polyfills.",
    check(ctx) {
        const entries = browserslistEntries(ctx);
        const mentionsIe = entries.some((entry) => /\bie\s*(>=|>|=)?\s*11\b/i.test(entry) || /^ie 11$/i.test(entry));
        if (!mentionsIe)
            return;
        const dep = dependency(ctx, "react");
        ctx.report({
            line: dep?.line ?? 1,
            column: dep?.column ?? 1,
            snippet: dep?.snippet ?? '"browserslist"',
            message: "browserslist still targets IE 11, which React 18 does not support.",
            why: "React 18 relies on modern browser primitives (including microtasks and newer DOM APIs) and explicitly dropped IE. Polyfills cannot restore support.",
            fix: {
                description: "Remove IE 11 from browserslist, or keep the app on React 17.",
                before: "ie 11",
                after: ">0.5%, not dead, not ie 11",
            },
        });
    },
};
export const projectRules = [
    enzymeRule,
    reactReduxRule,
    testingLibraryRule,
    nextRule,
    typesPackageRule,
    reactDomMismatchRule,
    ie11Rule,
];
//# sourceMappingURL=compat.js.map