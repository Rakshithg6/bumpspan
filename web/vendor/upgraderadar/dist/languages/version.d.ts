import type { ParsedVersion } from "./types.js";
/**
 * Reads the first numeric version out of any ecosystem's range syntax:
 * `^18.2.0`, `~=4.0`, `>=2.0,<3`, `1.x`, `v1.2.3`, `[1.2.3]`, `{ "version": "1.2" }`.
 */
export declare function parseVersion(input: string | undefined): ParsedVersion | undefined;
export declare function majorOf(input: string | undefined): number | undefined;
/** True when the declared version is known and below the threshold. */
export declare function isBelow(version: string | undefined, belowMajor: number): boolean;
