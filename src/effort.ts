import type {
  FileSummary,
  Finding,
  RuleSummary,
  ScanSummary,
  Severity,
} from "./types.js";

const SEVERITY_POINTS: Record<Severity, number> = {
  breaking: 5,
  deprecation: 3,
  behavior: 1,
};

const CONFIDENCE_FACTOR = {
  high: 1,
  medium: 0.75,
  low: 0.5,
} as const;

const REPEAT_FACTOR = 0.4;
const FILE_OVERHEAD_MINUTES = 10;
const BASE_OVERHEAD_MINUTES = 15;

function roundToFive(value: number): number {
  return Math.max(0, Math.round(value / 5) * 5);
}

export function estimatedMinutes(findings: Finding[]): number {
  if (findings.length === 0) return 0;
  const seen = new Map<string, number>();
  let total = BASE_OVERHEAD_MINUTES;
  const files = new Set<string>();

  for (const finding of findings) {
    const key = `${finding.file}\0${finding.ruleId}`;
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    const factor = count === 0 ? 1 : REPEAT_FACTOR;
    total += finding.effortMinutes * factor;
    files.add(finding.file);
  }

  total += files.size * FILE_OVERHEAD_MINUTES;
  return roundToFive(total);
}

export function effortScore(findings: Finding[]): number {
  let points = 0;
  for (const finding of findings) {
    points += SEVERITY_POINTS[finding.severity] * CONFIDENCE_FACTOR[finding.confidence];
  }
  return Math.min(100, Math.round(points));
}

export function buildRuleSummaries(findings: Finding[]): RuleSummary[] {
  const byRule = new Map<string, RuleSummary>();
  for (const finding of findings) {
    const existing = byRule.get(finding.ruleId);
    if (existing) {
      existing.count += 1;
      existing.effortMinutes += finding.effortMinutes * REPEAT_FACTOR;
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
  return [...byRule.values()].sort(
    (a, b) => SEVERITY_POINTS[b.severity] - SEVERITY_POINTS[a.severity] || b.count - a.count,
  );
}

export function buildFileSummaries(findings: Finding[]): FileSummary[] {
  const byFile = new Map<string, FileSummary>();
  for (const finding of findings) {
    let summary = byFile.get(finding.file);
    if (!summary) {
      summary = { path: finding.file, findings: 0, breaking: 0, estimatedMinutes: 0 };
      byFile.set(finding.file, summary);
    }
    summary.findings += 1;
    if (finding.severity === "breaking") summary.breaking += 1;
    summary.estimatedMinutes += finding.effortMinutes;
  }
  return [...byFile.values()].sort(
    (a, b) => b.breaking - a.breaking || b.findings - a.findings || a.path.localeCompare(b.path),
  );
}

export function summarize(findings: Finding[]): ScanSummary {
  const minutes = estimatedMinutes(findings);
  return {
    findings: findings.length,
    filesWithFindings: new Set(findings.map((f) => f.file)).size,
    filesWithBreaking: new Set(findings.filter((f) => f.severity === "breaking").map((f) => f.file)).size,
    breaking: findings.filter((f) => f.severity === "breaking").length,
    deprecation: findings.filter((f) => f.severity === "deprecation").length,
    behavior: findings.filter((f) => f.severity === "behavior").length,
    estimatedMinutes: minutes,
    effortScore: effortScore(findings),
    byRule: buildRuleSummaries(findings),
  };
}

export function shortDuration(minutes: number): string {
  if (minutes <= 0) return "no work";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours >= 24) {
    const days = hours / 8;
    const rounded = Math.round(days * 10) / 10;
    return `${rounded} ${rounded === 1 ? "day" : "days"}`;
  }
  if (rest === 0) return `${hours}h`;
  return `${hours}h ${rest}m`;
}

export function severityWeight(severity: Severity): number {
  return SEVERITY_POINTS[severity];
}
