import type { ParsedVersion } from "./types.js";

const VERSION_PATTERN = /(\d+)(?:\.(\d+))?(?:\.(\d+))?/;

/**
 * Reads the first numeric version out of any ecosystem's range syntax:
 * `^18.2.0`, `~=4.0`, `>=2.0,<3`, `1.x`, `v1.2.3`, `[1.2.3]`, `{ "version": "1.2" }`.
 */
export function parseVersion(input: string | undefined): ParsedVersion | undefined {
  if (!input) return undefined;
  const raw = input.trim();
  if (raw === "" || raw === "*" || raw === "latest") return undefined;
  const match = VERSION_PATTERN.exec(raw);
  if (!match) return undefined;
  const major = Number.parseInt(match[1] ?? "", 10);
  if (Number.isNaN(major)) return undefined;
  const minor = match[2] === undefined ? undefined : Number.parseInt(match[2], 10);
  const patch = match[3] === undefined ? undefined : Number.parseInt(match[3], 10);
  return { raw, major, ...(minor === undefined ? {} : { minor }), ...(patch === undefined ? {} : { patch }) };
}

export function majorOf(input: string | undefined): number | undefined {
  return parseVersion(input)?.major;
}

/** True when the declared version is known and below the threshold. */
export function isBelow(version: string | undefined, belowMajor: number): boolean {
  const major = majorOf(version);
  return major !== undefined && major < belowMajor;
}
