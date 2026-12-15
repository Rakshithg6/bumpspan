import { shortDuration } from "../effort.js";
import type { Finding, ScanReport } from "../types.js";

const ANSI = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  gray: "\x1b[90m",
} as const;

type Paint = (text: string) => string;

export interface PrettyOptions {
  color?: boolean;
  verbose?: boolean;
  maxFindings?: number;
}

function painters(color: boolean): Record<keyof typeof ANSI, Paint> {
  const make = (code: string): Paint => (text) => (color ? `${code}${text}${ANSI.reset}` : text);
  return {
    reset: make(ANSI.reset),
    bold: make(ANSI.bold),
    dim: make(ANSI.dim),
    red: make(ANSI.red),
    yellow: make(ANSI.yellow),
    cyan: make(ANSI.cyan),
    green: make(ANSI.green),
    gray: make(ANSI.gray),
  };
}

function severityPaint(severity: Finding["severity"], paint: Record<keyof typeof ANSI, Paint>): Paint {
  if (severity === "breaking") return paint.red;
  if (severity === "deprecation") return paint.yellow;
  return paint.cyan;
}

function severityLabel(severity: Finding["severity"]): string {
  return severity.toUpperCase().padEnd(11);
}

function oneLine(text: string, max = 110): string {
  const compact = text.replace(/\s+/g, " ").trim();
  return compact.length > max ? `${compact.slice(0, max - 1)}…` : compact;
}

export function formatPretty(report: ScanReport, options: PrettyOptions = {}): string {
  const paint = painters(options.color ?? false);
  const out: string[] = [];
  const summary = report.summary;
  const target = report.upgrade.label ?? `${report.upgrade.package} ${report.upgrade.fromMajor ?? "?"} → ${report.upgrade.toMajor}`;

  out.push("");
  out.push(
    `${paint.bold("UpgradeRadar")} ${paint.gray(`v${report.tool.version}`)}  ${paint.gray("·")}  ${target}`,
  );
  out.push(paint.gray(`${report.repo.name}  ·  ${report.repo.filesScanned} files scanned  ·  ${report.repo.filesSkipped} skipped`));
  out.push("");

  const breakingText = `${summary.breaking} spot${summary.breaking === 1 ? "" : "s"} in ${summary.filesWithBreaking} file${
    summary.filesWithBreaking === 1 ? "" : "s"
  }`;

  out.push(`  ${paint.gray("Upgrade Effort")}    ${paint.bold(`${summary.effortScore} / 100`)}`);
  out.push(`  ${paint.gray("Estimated work")}    ${paint.bold(`~${shortDuration(summary.estimatedMinutes)}`)}`);
  out.push(`  ${paint.gray("Breaking spots")}    ${summary.breaking > 0 ? paint.red(breakingText) : paint.green("none")}`);
  out.push(`  ${paint.gray("Deprecations")}      ${summary.deprecation}`);
  out.push(`  ${paint.gray("Behaviour risks")}   ${summary.behavior}`);
  out.push("");

  if (report.warnings.length > 0) {
    for (const warning of report.warnings) {
      out.push(`  ${paint.yellow("!")} ${paint.yellow(warning)}`);
    }
    out.push("");
  }

  if (report.findings.length === 0) {
    out.push(paint.green("  No breaking changes matched the live rules in the scanned source."));
    out.push(paint.gray("  Check package versions and runtime behaviour before shipping."));
    out.push("");
    return `${out.join("\n")}\n`;
  }

  const max = options.maxFindings ?? report.findings.length;
  const shown = report.findings.slice(0, max);
  let currentFile: string | undefined;

  out.push(paint.bold("Findings"));
  out.push("");
  for (const finding of shown) {
    if (finding.file !== currentFile) {
      currentFile = finding.file;
      out.push(`  ${paint.bold(finding.file)}`);
    }
    const label = severityPaint(finding.severity, paint)(severityLabel(finding.severity));
    out.push(`    ${label} ${paint.gray(`${finding.line}:${finding.column}`)}  ${finding.message}`);
    out.push(`    ${" ".repeat(11)} ${paint.gray("fix:")} ${oneLine(finding.fix.description)}`);

    if (options.verbose) {
      if (finding.why) out.push(`    ${" ".repeat(11)} ${paint.gray("why:")} ${oneLine(finding.why, 150)}`);
      if (finding.fix.before) out.push(`    ${" ".repeat(11)} ${paint.red(`- ${oneLine(finding.fix.before)}`)}`);
      if (finding.fix.after) {
        for (const line of finding.fix.after.split("\n").slice(0, 6)) {
          out.push(`    ${" ".repeat(11)} ${paint.green(`+ ${line}`)}`);
        }
      }
    }
    out.push("");
  }

  if (report.findings.length > shown.length) {
    out.push(paint.gray(`  … ${report.findings.length - shown.length} more findings (use --max-findings or --format json)`));
    out.push("");
  }

  if (summary.byRule.length > 0) {
    out.push(paint.bold("Top rules"));
    for (const rule of summary.byRule.slice(0, 6)) {
      out.push(`  ${paint.gray(`${String(rule.count).padStart(3)}×`)} ${rule.title} ${paint.gray(`(${shortDuration(rule.effortMinutes)})`)}`);
    }
    out.push("");
  }

  out.push(paint.gray("  Report JSON for the dashboard: upgraderadar scan . --format json --out upgraderadar-report.json"));
  out.push("");
  return `${out.join("\n")}\n`;
}
