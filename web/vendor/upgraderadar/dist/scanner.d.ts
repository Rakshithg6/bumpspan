import type { Confidence, ScanOptions, ScanReport, Severity } from "./types.js";
export declare class ScanError extends Error {
}
export declare function scan(options: ScanOptions): ScanReport;
export declare function toPosix(value: string): string;
export declare function globToRegExp(pattern: string): RegExp;
/** Exposed for tests and future API routes. */
export declare function severityRank(severity: Severity): number;
export declare function confidenceRank(confidence: Confidence): number;
