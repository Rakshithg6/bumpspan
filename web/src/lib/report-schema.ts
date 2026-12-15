import { z } from "zod";
import type { ScanReport } from "upgraderadar";

const severity = z.enum(["breaking", "deprecation", "behavior"]);
const category = z.enum(["api", "types", "behavior", "ssr", "testing", "compat"]);
const confidence = z.enum(["high", "medium", "low"]);

const editSchema = z.object({
  start: z.number().int().min(0),
  end: z.number().int().min(0),
  replacement: z.string().max(20_000),
});

const fixSchema = z.object({
  description: z.string().max(4_000),
  before: z.string().max(40_000).optional(),
  after: z.string().max(40_000).optional(),
  note: z.string().max(4_000).optional(),
  edit: editSchema.optional(),
});

const findingSchema = z.object({
  id: z.string().min(1).max(200),
  ruleId: z.string().min(1).max(200),
  ruleTitle: z.string().min(1).max(500),
  severity,
  category,
  confidence,
  package: z.string().min(1).max(200),
  file: z.string().min(1).max(1_000),
  line: z.number().int().positive(),
  column: z.number().int().positive(),
  endLine: z.number().int().positive(),
  endColumn: z.number().int().positive(),
  snippet: z.string().max(40_000),
  code: z.string().max(80_000),
  message: z.string().min(1).max(4_000),
  why: z.string().max(8_000),
  fix: fixSchema,
  effortMinutes: z.number().int().min(0).max(100_000),
  autofixable: z.boolean(),
  docsUrl: z.string().max(2_000),
  language: z.string().max(40).optional(),
});

const fileSummarySchema = z.object({
  path: z.string().min(1).max(1_000),
  findings: z.number().int().min(0),
  breaking: z.number().int().min(0),
  estimatedMinutes: z.number().int().min(0),
});

const ruleSummarySchema = z.object({
  ruleId: z.string().min(1).max(200),
  title: z.string().min(1).max(500),
  severity,
  count: z.number().int().min(0),
  effortMinutes: z.number().int().min(0),
});

const dependencySchema = z.object({
  name: z.string().min(1).max(300),
  declared: z.string().max(300),
  installed: z.string().max(300).optional(),
  section: z.string().max(100),
  major: z.number().int().optional(),
  targetMajor: z.number().int().optional(),
  status: z.enum(["behind", "current", "ahead", "unknown"]),
});

export const reportSchema = z.object({
  schemaVersion: z.literal("1.0"),
  tool: z.object({
    name: z.string().min(1).max(100),
    version: z.string().min(1).max(100),
  }),
  generatedAt: z.string().datetime({ offset: true }),
  repo: z.object({
    root: z.string().max(2_000),
    name: z.string().min(1).max(500),
    filesScanned: z.number().int().min(0).max(1_000_000),
    filesSkipped: z.number().int().min(0).max(1_000_000),
    parseErrors: z.number().int().min(0).max(1_000_000),
    branch: z.string().max(500).optional(),
    commit: z.string().max(200).optional(),
  }),
  upgrade: z.object({
    package: z.string().min(1).max(200),
    fromMajor: z.number().int().min(0).max(100).optional(),
    toMajor: z.number().int().min(0).max(100),
    fromVersion: z.string().max(200).optional(),
    toVersion: z.string().max(200),
    label: z.string().max(300).optional(),
    ecosystem: z.string().max(60).optional(),
  }),
  targets: z
    .array(
      z.object({
        package: z.string().min(1).max(200),
        ecosystem: z.string().max(60),
        fromMajor: z.number().int().min(0).max(100).optional(),
        toMajor: z.number().int().min(0).max(100),
        fromVersion: z.string().max(200).optional(),
        toVersion: z.string().max(200),
        label: z.string().max(300),
      }),
    )
    .max(100)
    .optional(),
  languages: z
    .array(
      z.object({
        id: z.string().min(1).max(40),
        name: z.string().min(1).max(60),
        files: z.number().int().min(0).max(1_000_000),
        findings: z.number().int().min(0).max(100_000),
      }),
    )
    .max(60)
    .optional(),
  summary: z.object({
    findings: z.number().int().min(0).max(100_000),
    filesWithFindings: z.number().int().min(0).max(1_000_000),
    filesWithBreaking: z.number().int().min(0).max(1_000_000).default(0),
    breaking: z.number().int().min(0).max(100_000),
    deprecation: z.number().int().min(0).max(100_000),
    behavior: z.number().int().min(0).max(100_000),
    estimatedMinutes: z.number().int().min(0).max(10_000_000),
    effortScore: z.number().int().min(0).max(100),
    byRule: z.array(ruleSummarySchema).max(500),
  }),
  findings: z.array(findingSchema).max(5_000),
  files: z.array(fileSummarySchema).max(20_000),
  dependencies: z.array(dependencySchema).max(1_000),
  warnings: z.array(z.string().max(2_000)).max(200),
});

export function parseReport(input: unknown): ScanReport {
  return reportSchema.parse(input) as ScanReport;
}

export function normalizeReport(report: ScanReport): ScanReport {
  const findings = report.findings;
  const byRule = new Map<string, ScanReport["summary"]["byRule"][number]>();
  for (const finding of findings) {
    const existing = byRule.get(finding.ruleId);
    if (existing) {
      existing.count += 1;
    } else {
      byRule.set(finding.ruleId, {
        ruleId: finding.ruleId,
        title: finding.ruleTitle,
        severity: finding.severity,
        count: 1,
        effortMinutes: finding.effortMinutes,
      });
    }
  }

  const breaking = findings.filter((finding) => finding.severity === "breaking").length;
  const deprecation = findings.filter((finding) => finding.severity === "deprecation").length;
  const behavior = findings.filter((finding) => finding.severity === "behavior").length;
  const filesWithFindings = new Set(findings.map((finding) => finding.file)).size;
  const filesWithBreaking = new Set(
    findings.filter((finding) => finding.severity === "breaking").map((finding) => finding.file),
  ).size;

  return {
    ...report,
    repo: { ...report.repo, root: "." },
    summary: {
      ...report.summary,
      findings: findings.length,
      filesWithFindings,
      filesWithBreaking,
      breaking,
      deprecation,
      behavior,
      byRule: [...byRule.values()].sort(
        (a, b) => b.count - a.count || a.title.localeCompare(b.title),
      ),
    },
  };
}
