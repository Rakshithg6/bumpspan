# UpgradeRadar — scanner and CLI

UpgradeRadar tells you which files and lines will break when you upgrade React, before you open the
PR. This repository currently contains the **engine**: the scanner, the rule library, the effort
model, and the report formats the website and GitHub Action will consume.

React 17 → 18 is the first supported upgrade.

```
$ upgraderadar scan .

UpgradeRadar v0.1.0  ·  React 17 → 18
demo-app  ·  10 files scanned  ·  0 skipped

  Upgrade Effort    68 / 100
  Estimated work    ~13h 20m
  Breaking spots    8 spots in 4 files
  Deprecations      8
  Behaviour risks   5

  src/index.tsx
    BREAKING    5:1  ReactDOM.render is not supported by React 18's new root API.
                fix: Create a root once with createRoot from react-dom/client, then call root.render.
```

Nothing is uploaded. The scanner reads your working tree, and reports are plain JSON.

## Quick start

```bash
npm install
npm run build

# Scan the bundled React 17 fixture
node dist/cli.js scan test/fixtures/demo-app --verbose

# Scan your app, write a dashboard-ready report
node dist/cli.js scan . --format json --out upgraderadar-report.json

# Scan a public checkout and print a PR-comment-ready summary
node dist/cli.js scan /path/to/repo --format markdown
```

Run from source during development:

```bash
npm run dev -- scan . --verbose
```

## Real scans

The engine has been run against public React 17 repositories, not only fixtures:

| Repository | Files scanned | Findings | Scan time |
| --- | ---: | ---: | ---: |
| `adrianhajdin/project_syncfusion_dashboard` (React 17.0.2) | 40 | 1 breaking (`ReactDOM.render`) | <1s |
| `mui/material-ui` at `v5.0.0` (React 17) | 21,870 | 54 (19 breaking, 31 deprecation, 4 behaviour) | 52s |

The MUI scan covers monorepo packages, docs demos, test suites and a 35k-file checkout. It is the
performance ceiling the website's worker queue should design for.

## Why this exists

Dependabot and Renovate tell you a dependency is outdated. They do not tell you that React 18
removes `ReactDOM.render`, that `@types/react` 18 stops adding `children` to `React.FC` props, or
that Enzyme has no official React 18 adapter and your test suite is the real project.

UpgradeRadar answers the question a team actually asks: **how long will this upgrade take, and
where does it hurt?**

## What it finds

20 rules ship in this first library. Thirteen are source rules; seven are package compatibility
rules evaluated against `package.json`.
| Rule | Severity | Effort | What it means |
| --- | --- | ---: | --- |
| `react18/legacy-render` | breaking | 20m | `ReactDOM.render` → `createRoot().render()` |
| `react18/legacy-hydrate` | breaking | 20m | `ReactDOM.hydrate` → `hydrateRoot()` |
| `react18/unmount-component-at-node` | breaking | 15m | `unmountComponentAtNode` → `root.unmount()` |
| `react18/find-dom-node` | deprecation | 20m | `findDOMNode` warns in StrictMode, removed in 19 |
| `react18/node-stream` | deprecation | 30m | `renderToNodeStream` → `renderToPipeableStream` |
| `react18/static-node-stream` | deprecation | 30m | `renderToStaticNodeStream` deprecation |
| `react18/act-from-test-utils` | deprecation | 5m | `act` moved to `react` (auto-fixable) |
| `react18/legacy-react-types` | deprecation | 10m | `ReactChild`, `ReactNodeArray`, `ReactText` deprecated |
| `react18/fc-implicit-children` | breaking | 15m | `React.FC` no longer injects `children` |
| `react18/function-default-props` | deprecation | 10m | `defaultProps` on function components |
| `react18/onscroll-bubbling` | behavior | 20m | `onScroll` no longer bubbles |
| `react18/effect-missing-cleanup` | behavior | 15m | StrictMode double-invokes effects without cleanup |
| `react18/automatic-batching` | behavior | 10m | Updates in timeouts/promises are batched |
| `compat/enzyme-react18` | breaking | 4h | No official Enzyme adapter for React 18 |
| `compat/react-redux-react18` | breaking | 1h 30m | react-redux 8 required for `useSyncExternalStore` |
| `compat/testing-library-react18` | breaking | 45m | RTL 13.1+ is the React 18 baseline |
| `compat/next-react18` | breaking | 2h | Next.js 12.2+ supports React 18 |
| `compat/types-react18` | breaking | 15m | `@types/react` must match the runtime major |
| `compat/react-dom-mismatch` | breaking | 30m | react and react-dom majors must match |
| `compat/browserslist-ie11` | behavior | 1h | React 18 dropped IE 11 |

List them from the CLI:

```bash
node dist/cli.js rules
node dist/cli.js rules --json   # metadata for the website's rule library
```

### Installing the CLI as a package

The package exposes the `upgraderadar` binary. In another project:

```bash
npm install --save-dev /path/to/upgraderadar
npx upgraderadar scan . --format markdown --out upgrade-report.md
```

## Effort score

Every finding carries a base effort in minutes, a severity and a confidence.

- **Effort score (0–100+)** is a weighted count: breaking 5, deprecation 3, behaviour 1, scaled by
  confidence (high 1, medium 0.75, low 0.5). It answers "how much risk is this?"
- **Estimated work** starts with overhead, charges the first occurrence of a rule in a file at full
  cost, repeats at 40%, and adds 10 minutes per touched file. It answers "how long will this take?"

These numbers are deliberately conservative and visible in the JSON, so the website can explain
them and the community can tune them.

## Report format

`--format json` emits a stable, self-contained report (`schemaVersion: "1.0"`). It is designed to
be uploaded to the dashboard, stored as a shareable report, or diffed between runs.

```json
{
  "schemaVersion": "1.0",
  "tool": { "name": "upgraderadar", "version": "0.1.0" },
  "generatedAt": "2026-11-21T10:00:00.000Z",
  "repo": {
    "root": ".",
    "name": "demo-app",
    "filesScanned": 10,
    "filesSkipped": 0,
    "parseErrors": 0,
    "commit": "a1b2c3d"
  },
  "upgrade": {
    "package": "react",
    "fromMajor": 17,
    "toMajor": 18,
    "fromVersion": "^17.0.2",
    "toVersion": "18.x"
  },
  "summary": {
    "findings": 21,
    "filesWithFindings": 10,
    "filesWithBreaking": 4,
    "breaking": 8,
    "deprecation": 8,
    "behavior": 5,
    "estimatedMinutes": 800,
    "effortScore": 68,
    "byRule": [{ "ruleId": "react18/legacy-render", "count": 1, "effortMinutes": 20 }]
  },
  "findings": [
    {
      "id": "3c1a4c9f0d2e",
      "ruleId": "react18/legacy-render",
      "ruleTitle": "ReactDOM.render is replaced by createRoot",
      "severity": "breaking",
      "category": "api",
      "confidence": "high",
      "package": "react-dom",
      "file": "src/index.tsx",
      "line": 5,
      "column": 1,
      "endLine": 5,
      "endColumn": 61,
      "snippet": "ReactDOM.render(<App />, document.getElementById('root'));",
      "code": "ReactDOM.render(<App />, document.getElementById('root'))",
      "message": "ReactDOM.render is not supported by React 18's new root API.",
      "why": "Legacy rendering still logs a warning in React 18 and is removed in React 19...",
      "fix": {
        "description": "Create a root once with createRoot from react-dom/client, then call root.render.",
        "before": "ReactDOM.render(<App />, document.getElementById('root'));",
        "after": "import { createRoot } from 'react-dom/client';\n\nconst root = createRoot(...);\nroot.render(<App />);"
      },
      "effortMinutes": 20,
      "autofixable": false,
      "docsUrl": "https://react.dev/blog/2022/03/08/react-18-upgrade-guide..."
    }
  ],
  "files": [{ "path": "src/index.tsx", "findings": 1, "breaking": 1, "estimatedMinutes": 20 }],
  "dependencies": [
    { "name": "react", "declared": "^17.0.2", "major": 17, "targetMajor": 18, "status": "behind" }
  ],
  "warnings": []
}
```

Finding `id`s are deterministic (`sha1(ruleId:file:line:column)`), so a dashboard can mark a
finding as resolved or dismissed across scans.

## CI usage

The GitHub Action will wrap this command. Until then, the CLI itself is CI-ready:

```yaml
- name: UpgradeRadar
  run: |
    npx upgraderadar scan . \
      --format markdown \
      --out upgrade-report.md \
      --fail-on breaking
```

`--fail-on` accepts `none`, `any`, `breaking` or `deprecation`; matching findings exit with code 1.

## Rule contributions

Rules live in `src/rules/` and conform to two interfaces in `src/types.ts`:

- `FileRule` receives a parsed `SourceFile`, the relative path, the import index and a `report()`
  helper.
- `ProjectRule` receives parsed `package.json` dependencies and reports package-level issues.

A rule is metadata plus a `check` function:

```ts
export const legacyRender: FileRule = {
  id: "react18/legacy-render",
  title: "ReactDOM.render is replaced by createRoot",
  severity: "breaking",
  category: "api",
  confidence: "high",
  effortMinutes: 20,
  autofixable: false,
  docsUrl: "https://react.dev/...",
  package: "react-dom",
  summary: "React 18 requires createRoot(...).render(...).",
  check(ctx) {
    // walk ctx.sf, then ctx.report({ node, message, why, fix })
  },
};
```

Rules never read files directly. That keeps them testable, deterministic and safe to run in a
sandbox. Add a fixture under `test/fixtures/` and an assertion in `test/scanner.test.ts` when you
add a rule.

## Scanning model

- Uses the TypeScript compiler API for JS, JSX, TS and TSX. It provides exact AST nodes, line and
  column spans, JSX support and no native build step. tree-sitter can be added later for Vue and
  Svelte single-file components.
- File discovery uses `git ls-files` in a work tree, so `.gitignore` is respected automatically.
  Outside git it falls back to a recursive walk with standard build/vendor directories excluded.
- Skips `node_modules`, build output, minified bundles, declaration files, source maps and files
  over 512 KB by default.
- Detects the React app package in `package.json` at the scan root or common monorepo locations
  (`client/`, `web/`, `apps/*`, `packages/*`, any immediate child).
- Reports source paths relative to the scan root, never absolute paths, so a report can be shared
  without leaking a developer's filesystem layout.

## Development

```bash
npm run build        # emit dist/ and type declarations
npm test             # rule and report tests
npm run scan:fixture # scan the React 17 fixture
```

The fixture is a deliberately broken React 17 app with 21 expected findings across render APIs,
types, SSR, testing, behaviour and package compatibility. Tests assert exact lines for the core
rules, so regressions in matching are caught immediately.

## Roadmap

This is the engine only. The product layers, in order:

1. **Website** — landing page with public repo URL input, dashboard, per-file view, shareable
   reports. Consumes `ScanReport` from this package.
2. **Rule library pages** — generated from `rules --json`, plus contribution PR flow.
3. **GitHub Action** — run `scan --format markdown --fail-on breaking` on Dependabot PRs and
   comment with the report; upload JSON to the dashboard.
4. **Auto-fix** — rules already carry optional `fix.edit` offsets for safe, local edits (starting
   with the `act` import). The website and CLI can apply them later.

The scanner stays the single source of truth. The CLI, website and Action all render the same
report.
