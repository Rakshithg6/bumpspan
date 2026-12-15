import type ts from "typescript";
import type { ImportIndex } from "./imports.js";
export type Severity = "breaking" | "deprecation" | "behavior";
export type Category = "api" | "types" | "behavior" | "ssr" | "testing" | "compat";
export type Confidence = "high" | "medium" | "low";
export interface TextEdit {
    /** Offset in the original source file. */
    start: number;
    end: number;
    replacement: string;
}
export interface FixPreview {
    description: string;
    /** What the code looks like today. */
    before?: string;
    /** What it should look like after the upgrade. */
    after?: string;
    note?: string;
    edit?: TextEdit;
}
export interface Finding {
    id: string;
    ruleId: string;
    ruleTitle: string;
    severity: Severity;
    category: Category;
    confidence: Confidence;
    package: string;
    language?: string;
    /** Repository-relative POSIX path. */
    file: string;
    /** 1-based. */
    line: number;
    /** 1-based. */
    column: number;
    endLine: number;
    endColumn: number;
    snippet: string;
    code: string;
    message: string;
    why: string;
    fix: FixPreview;
    effortMinutes: number;
    autofixable: boolean;
    docsUrl: string;
}
export interface RuleMeta {
    id: string;
    title: string;
    severity: Severity;
    category: Category;
    confidence: Confidence;
    /** Base manual effort for one occurrence, in minutes. */
    effortMinutes: number;
    autofixable: boolean;
    docsUrl: string;
    package: string;
    /** One-line explanation used by `bumpspan rules`. */
    summary: string;
}
export interface FileReportDetails {
    node: ts.Node;
    message: string;
    why?: string;
    fix?: FixPreview | string;
    effortMinutes?: number;
    severity?: Severity;
    confidence?: Confidence;
    autofixable?: boolean;
}
export interface RuleContext {
    sf: ts.SourceFile;
    /** Repository-relative POSIX path. */
    file: string;
    text: string;
    lines: readonly string[];
    imports: ImportIndex;
    report(details: FileReportDetails): void;
}
export interface FileRule extends RuleMeta {
    check(ctx: RuleContext): void;
}
export interface ProjectFindingDetails {
    message: string;
    why?: string;
    fix?: FixPreview | string;
    line: number;
    column?: number;
    snippet?: string;
    file?: string;
    effortMinutes?: number;
    severity?: Severity;
    confidence?: Confidence;
    autofixable?: boolean;
}
export interface ProjectContext {
    root: string;
    packageJsonPath: string;
    reactMajor?: number;
    dependencies: ReadonlyMap<string, DeclaredDependency>;
    installedVersions: ReadonlyMap<string, string>;
    report(details: ProjectFindingDetails): void;
}
export interface ProjectRule extends RuleMeta {
    check(ctx: ProjectContext): void;
}
export interface DeclaredDependency {
    name: string;
    range: string;
    section: "dependencies" | "devDependencies" | "peerDependencies" | "optionalDependencies";
    line: number;
    column: number;
    snippet: string;
}
export interface DependencyStatus {
    name: string;
    declared: string;
    installed?: string;
    section: string;
    major?: number;
    targetMajor?: number;
    status: "behind" | "current" | "ahead" | "unknown";
}
export interface FileSummary {
    path: string;
    findings: number;
    breaking: number;
    estimatedMinutes: number;
}
export interface RuleSummary {
    ruleId: string;
    title: string;
    severity: Severity;
    count: number;
    effortMinutes: number;
}
export interface ScanSummary {
    findings: number;
    filesWithFindings: number;
    filesWithBreaking: number;
    breaking: number;
    deprecation: number;
    behavior: number;
    estimatedMinutes: number;
    effortScore: number;
    byRule: RuleSummary[];
}
export interface RepoInfo {
    root: string;
    name: string;
    filesScanned: number;
    filesSkipped: number;
    parseErrors: number;
    branch?: string;
    commit?: string;
}
export interface UpgradeInfo {
    package: string;
    fromMajor?: number;
    toMajor: number;
    fromVersion?: string;
    toVersion: string;
    /** Human readable target, for example "django 3 to 5 (Python)". */
    label?: string;
    ecosystem?: string;
}
export interface UpgradeTargetInfo {
    package: string;
    ecosystem: string;
    fromMajor?: number;
    toMajor: number;
    fromVersion?: string;
    toVersion: string;
    label: string;
}
export interface LanguageBreakdown {
    id: string;
    name: string;
    files: number;
    findings: number;
}
export interface ScanReport {
    schemaVersion: "1.0";
    tool: {
        name: string;
        version: string;
    };
    generatedAt: string;
    repo: RepoInfo;
    upgrade: UpgradeInfo;
    /** Every pending curated upgrade found in the manifests. */
    targets?: UpgradeTargetInfo[];
    languages?: LanguageBreakdown[];
    summary: ScanSummary;
    findings: Finding[];
    files: FileSummary[];
    dependencies: DependencyStatus[];
    warnings: string[];
}
export type ScanProgressStage = "discovered" | "scanning";
export interface ScanProgressEvent {
    stage: ScanProgressStage;
    filesFound: number;
    filesScanned: number;
    findings: number;
    breaking: number;
    deprecation: number;
    behavior: number;
    estimatedMinutes: number;
    effortScore: number;
}
export interface ScanOptions {
    root: string;
    fromMajor?: number;
    toMajor?: number;
    include?: string[];
    exclude?: string[];
    /** Use `git ls-files` when the target is a git work tree. Defaults to true. */
    useGit?: boolean;
    maxFileBytes?: number;
    /** Stop after this many source files (used by the hosted demo). */
    maxFiles?: number;
    fileRules?: FileRule[];
    projectRules?: ProjectRule[];
    /** Avoid reading git branch/commit metadata (useful for tests). */
    gitMetadata?: boolean;
    /** Live progress callback used by the hosted scanner. Errors are swallowed. */
    onProgress?: (event: ScanProgressEvent) => void;
}
