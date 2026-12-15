import type { ScanReport } from "../types.js";
export interface PrettyOptions {
    color?: boolean;
    verbose?: boolean;
    maxFindings?: number;
}
export declare function formatPretty(report: ScanReport, options?: PrettyOptions): string;
