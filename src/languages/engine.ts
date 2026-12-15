import path from "node:path";
import { declaredVersion, normalizeName } from "./manifests.js";
import { majorOf } from "./version.js";
import { pythonPack } from "./packs/python.js";
import { goPack } from "./packs/go.js";
import { rustPack } from "./packs/rust.js";
import { phpPack } from "./packs/php.js";
import { rubyPack } from "./packs/ruby.js";
import { javaPack } from "./packs/java.js";
import { nodePack } from "./packs/node.js";
import type { Inventory, LanguageSummary, LinePack, LineRule, RawLineFinding } from "./types.js";

export const languagePacks: LinePack[] = [pythonPack, goPack, rustPack, phpPack, rubyPack, javaPack, nodePack];

/** JavaScript and TypeScript rules run through the AST engine, not the line engine. */
export const SCRIPT_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts"]);

const PACK_BY_EXTENSION = new Map<string, LinePack>();
for (const pack of languagePacks) {
  for (const extension of pack.extensions) {
    PACK_BY_EXTENSION.set(extension, pack);
  }
}

export function packForFile(file: string): LinePack | undefined {
  return PACK_BY_EXTENSION.get(path.posix.extname(file).toLowerCase());
}

/** Every extension the scanner should read, across all packs. */
export function supportedExtensions(): Set<string> {
  return new Set([...SCRIPT_EXTENSIONS, ...PACK_BY_EXTENSION.keys(), ...Object.keys(DETECTED_LANGUAGES)]);
}

export function languageRuleCount(): number {
  return languagePacks.reduce((total, pack) => total + pack.rules.length, 0);
}

/**
 * Languages the scanner can detect and inventory even before a deep rule pack exists.
 * They contribute to the language breakdown and file totals, never to findings.
 */
export const DETECTED_LANGUAGES: Record<string, { id: string; name: string }> = {
  ".cs": { id: "csharp", name: "C#" },
  ".fs": { id: "fsharp", name: "F#" },
  ".vb": { id: "visualbasic", name: "Visual Basic" },
  ".kt": { id: "kotlin", name: "Kotlin" },
  ".kts": { id: "kotlin", name: "Kotlin" },
  ".scala": { id: "scala", name: "Scala" },
  ".swift": { id: "swift", name: "Swift" },
  ".dart": { id: "dart", name: "Dart" },
  ".ex": { id: "elixir", name: "Elixir" },
  ".exs": { id: "elixir", name: "Elixir" },
  ".c": { id: "c", name: "C" },
  ".h": { id: "c", name: "C" },
  ".cc": { id: "cpp", name: "C++" },
  ".cpp": { id: "cpp", name: "C++" },
  ".cxx": { id: "cpp", name: "C++" },
  ".hpp": { id: "cpp", name: "C++" },
  ".lua": { id: "lua", name: "Lua" },
  ".r": { id: "r", name: "R" },
  ".pl": { id: "perl", name: "Perl" },
  ".pm": { id: "perl", name: "Perl" },
  ".sh": { id: "shell", name: "Shell" },
  ".bash": { id: "shell", name: "Shell" },
  ".ps1": { id: "powershell", name: "PowerShell" },
  ".sql": { id: "sql", name: "SQL" },
  ".zig": { id: "zig", name: "Zig" },
  ".nim": { id: "nim", name: "Nim" },
  ".jl": { id: "julia", name: "Julia" },
  ".clj": { id: "clojure", name: "Clojure" },
  ".groovy": { id: "groovy", name: "Groovy" },
  ".sol": { id: "solidity", name: "Solidity" },
};

export function detectedLanguage(extension: string): { id: string; name: string } | undefined {
  return DETECTED_LANGUAGES[extension];
}

export function selectLanguageRuleIds(): string[] {
  return languagePacks.flatMap((pack) => pack.rules.map((rule) => rule.id));
}

const MAX_FINDINGS_PER_RULE_PER_FILE = 50;

export function scanLines(pack: LinePack, file: string, text: string, inventory: Inventory): RawLineFinding[] {
  const results: RawLineFinding[] = [];
  const lines = text.split(/\r?\n/);
  const active = pack.rules.filter((rule) => ruleApplies(rule, inventory) && fileMatches(rule, text));

  for (const rule of active) {
    const pattern = new RegExp(rule.pattern.source, `${rule.pattern.flags.replace(/g/g, "")}g`);
    let count = 0;
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index] ?? "";
      if (rule.ignoreComments !== false && isCommentLine(line)) continue;
      pattern.lastIndex = 0;
      const match = pattern.exec(line);
      if (!match) continue;
      const start = match.index;
      results.push({
        rule,
        file,
        line: index + 1,
        column: start + 1,
        endColumn: start + Math.max(1, match[0].length) + 1,
        snippet: truncate(line.trim(), 160),
        code: truncate(line.trim(), 240),
      });
      count += 1;
      if (count >= MAX_FINDINGS_PER_RULE_PER_FILE) break;
    }
  }

  return results;
}

function ruleApplies(rule: LineRule, inventory: Inventory): boolean {
  if (!rule.applies) return true;
  const version = declaredVersion(inventory, rule.applies.package);
  const major = majorOf(version);
  if (major === undefined) return false;
  if (rule.applies.belowMajor !== undefined && major >= rule.applies.belowMajor) return false;
  if (rule.applies.atLeastMajor !== undefined && major < rule.applies.atLeastMajor) return false;
  return true;
}

function fileMatches(rule: LineRule, text: string): boolean {
  if (rule.requireText && !rule.requireText.test(text)) return false;
  if (rule.skipText && rule.skipText.test(text)) return false;
  return true;
}

function isCommentLine(line: string): boolean {
  const trimmed = line.trimStart();
  return (
    trimmed.startsWith("#") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/*") ||
    trimmed.startsWith("*") ||
    trimmed.startsWith("<!--")
  );
}

function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}

export interface UpgradeTarget {
  package: string;
  ecosystem: string;
  fromMajor?: number;
  toMajor: number;
  fromVersion?: string;
  toVersion: string;
  label: string;
}

interface TargetDefinition {
  package: string;
  ecosystem: string;
  toMajor: number;
}

/** Curated upgrade destinations for every package the rule library understands. */
const TARGETS: TargetDefinition[] = [
  { package: "react", ecosystem: "node", toMajor: 18 },
  { package: "django", ecosystem: "python", toMajor: 5 },
  { package: "pydantic", ecosystem: "python", toMajor: 2 },
  { package: "numpy", ecosystem: "python", toMajor: 2 },
  { package: "flask", ecosystem: "python", toMajor: 3 },
  { package: "sqlalchemy", ecosystem: "python", toMajor: 2 },
  { package: "express", ecosystem: "node", toMajor: 5 },
  { package: "node-fetch", ecosystem: "node", toMajor: 3 },
  { package: "chalk", ecosystem: "node", toMajor: 5 },
  { package: "execa", ecosystem: "node", toMajor: 6 },
  { package: "spring-boot", ecosystem: "java", toMajor: 3 },
  { package: "junit", ecosystem: "java", toMajor: 5 },
  { package: "rails", ecosystem: "ruby", toMajor: 7 },
  { package: "php", ecosystem: "php", toMajor: 8 },
];

const PACKAGE_LABELS: Record<string, string> = {
  react: "React",
  django: "Django",
  pydantic: "Pydantic",
  numpy: "NumPy",
  flask: "Flask",
  sqlalchemy: "SQLAlchemy",
  express: "Express",
  "node-fetch": "node-fetch",
  chalk: "chalk",
  execa: "execa",
  moment: "moment",
  request: "request",
  "spring-boot": "Spring Boot",
  "spring-security": "Spring Security",
  junit: "JUnit",
  rails: "Rails",
  php: "PHP",
};

function packageLabel(name: string): string {
  return PACKAGE_LABELS[name] ?? name;
}

const ECOSYSTEM_LABELS: Record<string, string> = {
  python: "Python",
  go: "Go",
  rust: "Rust",
  php: "PHP",
  ruby: "Ruby",
  java: "Java",
  csharp: "C#",
  dart: "Dart",
  swift: "Swift",
  elixir: "Elixir",
  node: "JavaScript",
};

export function selectUpgradeTargets(inventory: Inventory): UpgradeTarget[] {
  const declared = new Map<string, string>();
  for (const dependency of inventory.dependencies) {
    const key = normalizeName(dependency.name);
    if (!declared.has(key)) declared.set(key, dependency.version);
  }

  const pending: UpgradeTarget[] = [];
  for (const target of TARGETS) {
    const version = declared.get(normalizeName(target.package));
    if (version === undefined) continue;
    const major = majorOf(version);
    if (major === undefined) continue;
    if (major >= target.toMajor) continue;
    const name = ECOSYSTEM_LABELS[target.ecosystem] ?? target.ecosystem;
    pending.push({
      package: target.package,
      ecosystem: target.ecosystem,
      fromMajor: major,
      toMajor: target.toMajor,
      fromVersion: version,
      toVersion: `${target.toMajor}.x`,
      label: `${packageLabel(target.package)} ${major} → ${target.toMajor} (${name})`,
    });
  }

  return pending;
}

export function fallbackTarget(inventory: Inventory): UpgradeTarget {
  const ecosystem = inventory.ecosystems[0];
  if (!ecosystem) {
    return {
      package: "repository",
      ecosystem: "unknown",
      toMajor: 0,
      toVersion: "current",
      label: "Repository hygiene scan",
    };
  }
  const name = ECOSYSTEM_LABELS[ecosystem] ?? ecosystem;
  return {
    package: ecosystem,
    ecosystem,
    toMajor: 0,
    toVersion: "current",
    label: `${name} repository scan`,
  };
}

export function summarizeLanguages(
  inventory: Inventory,
  filesByExtension: ReadonlyMap<string, number>,
  findingsByLanguage: ReadonlyMap<string, number>,
): LanguageSummary[] {
  const files = new Map<string, number>();
  const names = new Map<string, string>();
  for (const [extension, count] of filesByExtension) {
    const pack = PACK_BY_EXTENSION.get(extension);
    const detected = DETECTED_LANGUAGES[extension];
    const id = SCRIPT_EXTENSIONS.has(extension) ? "javascript" : (pack?.id ?? detected?.id ?? extension.replace(".", ""));
    const name = SCRIPT_EXTENSIONS.has(extension)
      ? "JavaScript"
      : (pack?.name ?? detected?.name ?? id);
    files.set(id, (files.get(id) ?? 0) + count);
    if (!names.has(id)) names.set(id, name);
  }

  const summaries: LanguageSummary[] = [];
  for (const [id, count] of files) {
    if (count === 0) continue;
    summaries.push({
      id,
      name: names.get(id) ?? id,
      files: count,
      findings: findingsByLanguage.get(id) ?? 0,
    });
  }
  return summaries.sort((a, b) => b.files - a.files);
}
