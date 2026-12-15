import type { Inventory, LanguageSummary, LinePack, RawLineFinding } from "./types.js";
export declare const languagePacks: LinePack[];
/** JavaScript and TypeScript rules run through the AST engine, not the line engine. */
export declare const SCRIPT_EXTENSIONS: Set<string>;
export declare function packForFile(file: string): LinePack | undefined;
/** Every extension the scanner should read, across all packs. */
export declare function supportedExtensions(): Set<string>;
export declare function languageRuleCount(): number;
/**
 * Languages the scanner can detect and inventory even before a deep rule pack exists.
 * They contribute to the language breakdown and file totals, never to findings.
 */
export declare const DETECTED_LANGUAGES: Record<string, {
    id: string;
    name: string;
}>;
export declare function detectedLanguage(extension: string): {
    id: string;
    name: string;
} | undefined;
export declare function selectLanguageRuleIds(): string[];
export declare function scanLines(pack: LinePack, file: string, text: string, inventory: Inventory): RawLineFinding[];
export interface UpgradeTarget {
    package: string;
    ecosystem: string;
    fromMajor?: number;
    toMajor: number;
    fromVersion?: string;
    toVersion: string;
    label: string;
}
export declare function selectUpgradeTargets(inventory: Inventory): UpgradeTarget[];
export declare function fallbackTarget(inventory: Inventory): UpgradeTarget;
export declare function summarizeLanguages(inventory: Inventory, filesByExtension: ReadonlyMap<string, number>, findingsByLanguage: ReadonlyMap<string, number>): LanguageSummary[];
