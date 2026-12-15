import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { scan } from "../src/scanner.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = path.join(here, "fixtures", "demo-app");

test("scans a React 17 app and reports the upgrade target", () => {
  const report = scan({ root: fixture, gitMetadata: false });

  assert.equal(report.schemaVersion, "1.0");
  assert.equal(report.upgrade.fromMajor, 17);
  assert.equal(report.upgrade.toMajor, 18);
  assert.equal(report.repo.filesScanned, 10);
  assert.equal(report.repo.name, "demo-app");
  assert.equal(report.repo.root, ".");
  assert.equal(report.repo.parseErrors, 0);
});

test("reports live progress while scanning", () => {
  const events: Array<{
    stage: string;
    filesFound: number;
    filesScanned: number;
    findings: number;
    breaking: number;
    deprecation: number;
    behavior: number;
    estimatedMinutes: number;
    effortScore: number;
  }> = [];
  const report = scan({
    root: fixture,
    gitMetadata: false,
    onProgress: (event) => events.push(event),
  });

  assert.equal(events[0]?.stage, "discovered");
  assert.equal(events[0]?.filesFound, 10);
  assert.equal(events[0]?.filesScanned, 0);
  assert.equal(events[0]?.findings, 0);

  const last = events[events.length - 1];
  assert.equal(last?.stage, "scanning");
  assert.equal(last?.filesFound, 10);
  assert.equal(last?.filesScanned, 10);
  assert.equal(last?.findings, report.summary.findings);
  assert.equal(last?.breaking, report.summary.breaking);
  assert.equal(last?.deprecation, report.summary.deprecation);
  assert.equal(last?.behavior, report.summary.behavior);
  assert.equal(last?.estimatedMinutes, report.summary.estimatedMinutes);
  assert.equal(last?.effortScore, report.summary.effortScore);
});

test("ignores node_modules and reports the React dependency status", () => {
  const report = scan({ root: fixture, gitMetadata: false });
  const files = report.findings.map((finding) => finding.file);
  assert.equal(files.some((file) => file.includes("node_modules")), false);

  const react = report.dependencies.find((dep) => dep.name === "react");
  assert.ok(react);
  assert.equal(react?.major, 17);
  assert.equal(react?.status, "behind");
});

test("finds the core React 18 render API migrations", () => {
  const report = scan({ root: fixture, gitMetadata: false });
  const find = (ruleId: string, file: string) =>
    report.findings.find((finding) => finding.ruleId === ruleId && finding.file === file);

  assert.equal(find("react18/legacy-render", "src/index.tsx")?.line, 5);
  assert.equal(find("react18/legacy-hydrate", "src/legacy.tsx")?.line, 6);
  assert.equal(find("react18/unmount-component-at-node", "src/legacy.tsx")?.line, 10);
  assert.equal(find("react18/find-dom-node", "src/legacy.tsx")?.line, 14);
  assert.equal(find("react18/fc-implicit-children", "src/App.tsx")?.line, 7);
  assert.equal(find("react18/function-default-props", "src/defaults.tsx")?.line, 7);
  assert.equal(find("react18/act-from-test-utils", "src/act.test.tsx")?.line, 1);
  assert.equal(find("react18/automatic-batching", "src/effects.tsx")?.line, 12);
});

test("flags every deprecated React type reference", () => {
  const report = scan({ root: fixture, gitMetadata: false });
  const types = report.findings.filter((finding) => finding.ruleId === "react18/legacy-react-types");
  assert.equal(types.length, 3);
  assert.ok(types.every((finding) => finding.severity === "deprecation"));
  assert.deepEqual(
    types.map((finding) => finding.message.split(" ")[0]).sort(),
    ["ReactChild", "ReactNodeArray", "ReactText"],
  );
});

test("flags SSR and testing migrations", () => {
  const report = scan({ root: fixture, gitMetadata: false });
  assert.equal(report.findings.filter((f) => f.ruleId === "react18/node-stream").length, 1);
  assert.equal(report.findings.filter((f) => f.ruleId === "react18/static-node-stream").length, 1);

  const act = report.findings.find((f) => f.ruleId === "react18/act-from-test-utils");
  assert.ok(act);
  assert.equal(act?.autofixable, true);
  assert.equal(act?.fix.edit?.replacement, "'react'");
  assert.equal(typeof act?.fix.edit?.start, "number");
  assert.equal(act?.fix.edit?.end, (act?.fix.edit?.start ?? 0) + "'react-dom/test-utils'".length);
});

test("runs package compatibility rules", () => {
  const report = scan({ root: fixture, gitMetadata: false });
  const compat = report.findings.filter((finding) => finding.file === "package.json");
  const ids = compat.map((finding) => finding.ruleId).sort();
  assert.deepEqual(ids, [
    "compat/browserslist-ie11",
    "compat/enzyme-react18",
    "compat/react-redux-react18",
    "compat/testing-library-react18",
    "compat/types-react18",
  ]);
});

test("does not report anything in clean source files", () => {
  const report = scan({ root: fixture, gitMetadata: false });
  assert.equal(report.findings.some((finding) => finding.file === "src/clean.tsx"), false);
});

test("produces a compact summary with effort and risk counts", () => {
  const report = scan({ root: fixture, gitMetadata: false });
  const summary = report.summary;

  assert.equal(summary.findings, report.findings.length);
  assert.equal(summary.breaking, 8);
  assert.equal(summary.filesWithBreaking, 4);
  assert.ok(summary.estimatedMinutes > 0);
  assert.ok(summary.effortScore > 0);
  assert.ok(summary.byRule.length > 0);
  assert.equal(summary.byRule[0]?.severity, "breaking");

  // Reports are uploaded to the dashboard, so they must stay serializable.
  const parsed = JSON.parse(JSON.stringify(report)) as typeof report;
  assert.equal(parsed.findings.length, report.findings.length);
});

test("respects include and exclude patterns", () => {
  const report = scan({
    root: fixture,
    include: ["src/App.tsx"],
    gitMetadata: false,
  });
  assert.equal(report.repo.filesScanned, 1);
  assert.ok(report.findings.every((finding) => finding.file === "src/App.tsx"));

  const excluded = scan({
    root: fixture,
    exclude: ["**/*.test.tsx", "src/legacy.tsx"],
    gitMetadata: false,
  });
  assert.equal(
    excluded.findings.some((finding) => finding.file === "src/act.test.tsx" || finding.file === "src/legacy.tsx"),
    false,
  );
});

test("can scan a single file", () => {
  const report = scan({ root: path.join(fixture, "src", "index.tsx"), gitMetadata: false });
  assert.equal(report.repo.filesScanned, 1);
  assert.equal(report.repo.name, "index.tsx");
  const render = report.findings.find((finding) => finding.ruleId === "react18/legacy-render");
  assert.equal(render?.file, "index.tsx");
});

test("finds a React app in a monorepo child package", () => {
  const report = scan({
    root: path.join(here, "fixtures", "monorepo"),
    gitMetadata: false,
  });

  assert.equal(report.upgrade.fromMajor, 17);
  assert.equal(report.repo.filesScanned, 2);
  assert.ok(report.findings.some((finding) => finding.file === "client/src/index.jsx"));
  const enzyme = report.findings.find((finding) => finding.ruleId === "compat/enzyme-react18");
  assert.equal(enzyme?.file, "client/package.json");
});

test("works outside a git repository without noisy warnings", () => {
  const report = scan({ root: fixture, gitMetadata: false });
  assert.equal(report.warnings.some((warning) => warning.includes("git")), false);
});

test("caps files for the hosted demo and says so", () => {
  const report = scan({ root: fixture, maxFiles: 2, gitMetadata: false });
  assert.equal(report.repo.filesScanned, 2);
  assert.ok(report.warnings.some((warning) => warning.includes("File limit reached")));
});
