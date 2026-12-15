import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { formatMarkdown } from "../src/format/markdown.js";
import { formatPretty } from "../src/format/pretty.js";
import { scan } from "../src/scanner.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, "..");
const fixture = path.join(here, "fixtures", "demo-app");
const tsxCli = path.join(projectRoot, "node_modules", "tsx", "dist", "cli.mjs");

const report = scan({ root: fixture, gitMetadata: false });

test("pretty output leads with the upgrade, effort and findings", () => {
  const output = formatPretty(report, { color: false, verbose: true });
  assert.match(output, /UpgradeRadar v0\.1\.0/);
  assert.match(output, /React 17 → 18/);
  assert.match(output, /Upgrade Effort/);
  assert.match(output, /BREAKING/);
  assert.match(output, /src\/index\.tsx/);
  assert.match(output, /createRoot/);
});

test("markdown output is suitable for a GitHub PR comment", () => {
  const output = formatMarkdown(report);
  assert.match(output, /^## UpgradeRadar: React 17 → 18/m);
  assert.match(output, /\*\*8 breaking spots\*\*/);
  assert.match(output, /### Files by risk/);
  assert.match(output, /#### `src\/index\.tsx`/);
  assert.match(output, /\[Rule documentation\]\(https:\/\/react\.dev/);
});

test("markdown output caps long finding lists", () => {
  const output = formatMarkdown(report, { maxFindings: 3 });
  assert.match(output, /Showing 3 of \d+ findings/);
});

function runCli(args: string[], cwd = projectRoot) {
  return spawnSync(process.execPath, [tsxCli, "src/cli.ts", ...args], {
    cwd,
    encoding: "utf8",
    timeout: 30_000,
  });
}

test("CLI writes a JSON report that the dashboard can consume", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "upgraderadar-"));
  const outFile = path.join(directory, "report.json");
  const result = runCli(["scan", fixture, "--format", "json", "--out", outFile, "--quiet"]);

  assert.equal(result.status, 0, result.stderr);
  const parsed = JSON.parse(fs.readFileSync(outFile, "utf8")) as {
    schemaVersion: string;
    findings: unknown[];
    summary: { breaking: number };
  };
  assert.equal(parsed.schemaVersion, "1.0");
  assert.ok(parsed.findings.length > 0);
  assert.equal(parsed.summary.breaking, 8);
  fs.rmSync(directory, { recursive: true, force: true });
});

test("CLI enforces --fail-on for CI", () => {
  const failing = runCli(["scan", fixture, "--format", "json", "--fail-on", "breaking", "--quiet"]);
  assert.equal(failing.status, 1);
  assert.ok(failing.stdout.length > 0);

  const passing = runCli(["scan", fixture, "--format", "json", "--fail-on", "none", "--quiet"]);
  assert.equal(passing.status, 0);
});

test("CLI can print markdown to stdout", () => {
  const result = runCli(["scan", fixture, "--format", "markdown", "--max-findings", "5"]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /## UpgradeRadar/);
  assert.match(result.stdout, /Showing 5 of/);
});

test("CLI lists the rule library", () => {
  const result = runCli(["rules"]);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /File rules \(\d+\)/);
  assert.match(result.stdout, /Project rules \(\d+\)/);
  assert.match(result.stdout, /react18\/legacy-render/);
});

test("CLI exports rule metadata as JSON for the website", () => {
  const result = runCli(["rules", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const parsed = JSON.parse(result.stdout.replace(/^\uFEFF/, "")) as {
    fileRules: Array<{ id: string; severity: string }>;
    projectRules: Array<{ id: string }>;
  };
  assert.equal(parsed.fileRules.length, 13);
  assert.equal(parsed.projectRules.length, 7);
  assert.ok(parsed.fileRules.some((rule) => rule.id === "react18/legacy-render"));
});
