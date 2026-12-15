import type { DeclaredDependency } from "./types.js";
export interface PackageInfo {
    path: string;
    name?: string;
    text: string;
    dependencies: Map<string, DeclaredDependency>;
    /** Version ranges keyed by package name, merged across dependency sections. */
    ranges: Map<string, string>;
    reactMajor?: number;
    reactDomMajor?: number;
    typesReactMajor?: number;
}
export declare const DEPENDENCY_SECTIONS: readonly ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];
/** Extracts the first major version from a semver range. Returns undefined for tags/workspace refs. */
export declare function majorOf(range: string | undefined): number | undefined;
export declare function readPackageInfo(root: string): PackageInfo | undefined;
export declare function readInstalledVersion(root: string, name: string): string | undefined;
export declare function projectName(root: string, packageInfo?: PackageInfo): string;
/**
 * Finds the package.json that actually declares React.
 * Supports the common layout where the app lives in client/, web/, apps/* or packages/*.
 */
export declare function discoverPackageInfo(root: string): PackageInfo | undefined;
