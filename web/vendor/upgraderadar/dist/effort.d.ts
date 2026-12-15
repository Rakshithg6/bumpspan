import type { FileSummary, Finding, RuleSummary, ScanSummary, Severity } from "./types.js";
export declare function estimatedMinutes(findings: Finding[]): number;
export declare function effortScore(findings: Finding[]): number;
export declare function buildRuleSummaries(findings: Finding[]): RuleSummary[];
export declare function buildFileSummaries(findings: Finding[]): FileSummary[];
export declare function summarize(findings: Finding[]): ScanSummary;
export declare function shortDuration(minutes: number): string;
export declare function severityWeight(severity: Severity): number;
