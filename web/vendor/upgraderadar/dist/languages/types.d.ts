import type { Category, Confidence, Severity } from "../types.js";
/** A dependency declared in any ecosystem manifest. */
export interface ManifestDependency {
    name: string;
    version: string;
    ecosystem: string;
    /** Repository-relative POSIX path. */
    file: string;
    line: number;
    section: string;
}
export interface Inventory {
    dependencies: ManifestDependency[];
    manifests: string[];
    ecosystems: string[];
}
export interface ParsedVersion {
    raw: string;
    major?: number;
    minor?: number;
    patch?: number;
}
/**
 * A rule that scans one line at a time. Keeping rules as data means a new
 * ecosystem needs a manifest parser plus a rule table, not new engine code.
 */
export interface LineRule {
    id: string;
    title: string;
    summary: string;
    severity: Severity;
    category: Category;
    confidence: Confidence;
    effortMinutes: number;
    autofixable: boolean;
    docsUrl: string;
    package: string;
    language: string;
    pattern: RegExp;
    /** Only run when the whole file matches this. */
    requireText?: RegExp;
    /** Skip when the whole file matches this. */
    skipText?: RegExp;
    /** Only run when this dependency is declared below `belowMajor`. */
    applies?: {
        package: string;
        belowMajor?: number;
        atLeastMajor?: number;
    };
    message: string;
    why: string;
    fix: string;
    /** Defaults to true; set false for rules that must read comment text. */
    ignoreComments?: boolean;
}
export interface LinePack {
    id: string;
    name: string;
    extensions: string[];
    rules: LineRule[];
}
export interface RawLineFinding {
    rule: LineRule;
    file: string;
    line: number;
    column: number;
    endColumn: number;
    snippet: string;
    code: string;
}
export interface LanguageSummary {
    id: string;
    name: string;
    files: number;
    findings: number;
}
