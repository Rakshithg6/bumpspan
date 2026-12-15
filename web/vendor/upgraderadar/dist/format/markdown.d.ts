import type { ScanReport } from "../types.js";
export interface MarkdownOptions {
    maxFindings?: number;
}
export declare function formatMarkdown(report: ScanReport, options?: MarkdownOptions): string;
