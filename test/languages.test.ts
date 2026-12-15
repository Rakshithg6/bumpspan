import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { scan } from "../src/scanner.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, "fixtures");

function ruleIds(report: ReturnType<typeof scan>): Set<string> {
  return new Set(report.findings.map((finding) => finding.ruleId));
}

test("scans a Python project and picks the Django target", () => {
  const report = scan({ root: path.join(fixtures, "python-app"), gitMetadata: false });

  assert.equal(report.upgrade.package, "django");
  assert.equal(report.upgrade.fromMajor, 3);
  assert.equal(report.upgrade.toMajor, 5);
  assert.equal(report.languages?.find((entry) => entry.id === "python")?.files, 5);
});

test("finds Django, Pydantic, NumPy, Flask and SQLAlchemy breakage", () => {
  const ids = ruleIds(scan({ root: path.join(fixtures, "python-app"), gitMetadata: false }));

  for (const id of [
    "py/django-url-removed",
    "py/django-gettext-aliases-removed",
    "py/django-force-text-removed",
    "py/django-timezone-utc-removed",
    "py/pydantic-v1-validator",
    "py/pydantic-v1-config-orm-mode",
    "py/pydantic-v1-dict-dump",
    "py/numpy-removed-aliases",
    "py/flask-before-first-request",
    "py/sqlalchemy-engine-execute",
  ]) {
    assert.ok(ids.has(id), `expected ${id}`);
  }
});

test("points every Python finding at a real line", () => {
  const report = scan({ root: path.join(fixtures, "python-app"), gitMetadata: false });
  const url = report.findings.find((finding) => finding.ruleId === "py/django-url-removed");

  assert.ok(url);
  assert.equal(url?.file, "app/views.py");
  assert.equal(url?.line, 8);
  assert.equal(url?.language, "python");
  assert.ok((url?.snippet ?? "").includes("url("));
});

test("scans a Go module without a package.json", () => {
  const report = scan({ root: path.join(fixtures, "go-service"), gitMetadata: false });
  const ids = ruleIds(report);

  assert.equal(report.upgrade.package, "go");
  assert.equal(report.repo.name, "go-service");
  assert.ok(ids.has("go/ioutil-deprecated"));
  assert.ok(ids.has("go/rand-seed-deprecated"));
  assert.ok(ids.has("go/x-net-context"));
  assert.ok(ids.has("go/legacy-protobuf"));
});

test("scans a Rust crate and reports deprecated APIs", () => {
  const report = scan({ root: path.join(fixtures, "rust-service"), gitMetadata: false });
  const ids = ruleIds(report);

  assert.equal(report.upgrade.package, "rust");
  assert.ok(ids.has("rust/mem-uninitialized"));
  assert.ok(ids.has("rust/try-macro"));
  assert.ok(ids.has("rust/error-description"));
  assert.ok(ids.has("rust/lazy-static"));
});

test("version gates stop rules once the dependency is already current", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ur-gate-"));
  try {
    fs.writeFileSync(path.join(root, "requirements.txt"), "numpy==2.0.1\n");
    fs.writeFileSync(path.join(root, "app.py"), "import numpy as np\nvalue = np.NaN\n");
    const report = scan({ root, gitMetadata: false });
    assert.equal(report.findings.filter((finding) => finding.ruleId === "py/numpy-removed-aliases").length, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("reads flit style pyproject requirements", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ur-flit-"));
  try {
    fs.writeFileSync(
      path.join(root, "pyproject.toml"),
      [
        "[build-system]",
        'requires = ["flit"]',
        "",
        "[tool.flit.metadata]",
        "module = \"app\"",
        "requires = [",
        '    "pydantic >=1.6.2,<2.0.0",',
        "]",
        "",
      ].join("\n"),
    );
    fs.writeFileSync(path.join(root, "models.py"), "from pydantic import BaseModel\n\nclass User(BaseModel):\n    pass\n\ndef dump(user):\n    return user.dict()\n");
    const report = scan({ root, gitMetadata: false });
    assert.equal(report.upgrade.package, "pydantic");
    assert.equal(report.upgrade.fromMajor, 1);
    assert.ok(ruleIds(report).has("py/pydantic-v1-dict-dump"));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("detects ecosystems without a rule pack and says so", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ur-dotnet-"));
  try {
    fs.writeFileSync(
      path.join(root, "App.csproj"),
      '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>net6.0</TargetFramework></PropertyGroup><ItemGroup><PackageReference Include="Newtonsoft.Json" Version="12.0.3" /></ItemGroup></Project>',
    );
    fs.writeFileSync(path.join(root, "Program.cs"), 'class Program { static void Main() { System.Console.WriteLine("hi"); } }\n');
    const report = scan({ root, gitMetadata: false });
    assert.equal(report.languages?.find((entry) => entry.id === "csharp")?.files, 1);
    assert.equal(report.summary.findings, 0);
    assert.ok(report.warnings.some((warning) => warning.includes("No deep rule pack")));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
