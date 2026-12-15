import type { Inventory, ManifestDependency } from "./types.js";
/** Manifest files understood by the dependency inventory. */
export declare const MANIFEST_NAMES: Set<string>;
export declare function isManifest(file: string): boolean;
export declare function parseManifest(file: string, text: string): ManifestDependency[];
export declare function buildInventory(root: string, relatives: readonly string[]): Inventory;
/** Case and separator tolerant lookup, because Python and npm disagree on naming. */
export declare function normalizeName(name: string): string;
export declare function declaredVersion(inventory: Inventory, name: string): string | undefined;
