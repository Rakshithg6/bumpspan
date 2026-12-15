import fs from "node:fs";
import path from "node:path";
export const DEPENDENCY_SECTIONS = [
    "dependencies",
    "devDependencies",
    "peerDependencies",
    "optionalDependencies",
];
/** Extracts the first major version from a semver range. Returns undefined for tags/workspace refs. */
export function majorOf(range) {
    if (!range)
        return undefined;
    const cleaned = range.trim();
    if (cleaned === "" ||
        cleaned === "*" ||
        cleaned === "latest" ||
        cleaned === "next" ||
        cleaned.startsWith("workspace:") ||
        cleaned.startsWith("file:") ||
        cleaned.startsWith("link:") ||
        cleaned.startsWith("portal:") ||
        cleaned.startsWith("catalog:")) {
        return undefined;
    }
    const match = cleaned.match(/(\d+)(?:\.\d+)?/);
    if (!match)
        return undefined;
    const major = Number(match[1]);
    return Number.isFinite(major) ? major : undefined;
}
export function readPackageInfo(root) {
    const packagePath = path.join(root, "package.json");
    if (!fs.existsSync(packagePath))
        return undefined;
    let text;
    try {
        text = fs.readFileSync(packagePath, "utf8");
    }
    catch {
        return undefined;
    }
    let json;
    try {
        json = JSON.parse(text.replace(/^\uFEFF/, ""));
    }
    catch {
        json = {};
    }
    const dependencies = new Map();
    const ranges = new Map();
    const lines = text.split(/\r?\n/);
    for (const section of DEPENDENCY_SECTIONS) {
        const value = json[section];
        if (!value || typeof value !== "object" || Array.isArray(value))
            continue;
        for (const [name, range] of Object.entries(value)) {
            if (typeof range !== "string")
                continue;
            const located = locateDependency(lines, name);
            dependencies.set(name, {
                name,
                range,
                section,
                line: located.line,
                column: located.column,
                snippet: located.snippet,
            });
            if (!ranges.has(name))
                ranges.set(name, range);
        }
    }
    return {
        path: packagePath,
        name: typeof json["name"] === "string" ? json["name"] : undefined,
        text,
        dependencies,
        ranges,
        reactMajor: majorOf(ranges.get("react")),
        reactDomMajor: majorOf(ranges.get("react-dom")),
        typesReactMajor: majorOf(ranges.get("@types/react")),
    };
}
function locateDependency(lines, name) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(`"${escaped}"\\s*:`);
    for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index] ?? "";
        const match = pattern.exec(line);
        if (match) {
            return { line: index + 1, column: match.index + 1, snippet: line.trim() };
        }
    }
    return { line: 1, column: 1, snippet: "" };
}
export function readInstalledVersion(root, name) {
    const packagePath = path.join(root, "node_modules", name, "package.json");
    try {
        if (!fs.existsSync(packagePath))
            return undefined;
        const json = JSON.parse(fs.readFileSync(packagePath, "utf8"));
        return typeof json.version === "string" ? json.version : undefined;
    }
    catch {
        return undefined;
    }
}
export function projectName(root, packageInfo) {
    if (packageInfo?.name)
        return packageInfo.name;
    const resolved = path.resolve(root);
    return path.basename(resolved) || resolved;
}
const PREFERRED_PACKAGE_DIRS = ["client", "web", "app", "frontend", "site", "dashboard", "www"];
const WORKSPACE_DIRS = ["packages", "apps", "services"];
/**
 * Finds the package.json that actually declares React.
 * Supports the common layout where the app lives in client/, web/, apps/* or packages/*.
 */
export function discoverPackageInfo(root) {
    const direct = readPackageInfo(root);
    if (direct?.reactMajor !== undefined)
        return direct;
    const candidates = [];
    for (const name of PREFERRED_PACKAGE_DIRS) {
        candidates.push(path.join(root, name));
    }
    for (const group of WORKSPACE_DIRS) {
        const groupPath = path.join(root, group);
        try {
            if (!fs.existsSync(groupPath))
                continue;
            for (const entry of fs.readdirSync(groupPath, { withFileTypes: true })) {
                if (entry.isDirectory())
                    candidates.push(path.join(groupPath, entry.name));
            }
        }
        catch {
            // Unreadable workspace folder: keep looking.
        }
    }
    // Finally, any immediate child with a React package.json (covers custom folder names).
    try {
        for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
            if (!entry.isDirectory() || entry.name === "node_modules" || entry.name.startsWith("."))
                continue;
            const candidate = path.join(root, entry.name);
            if (!candidates.includes(candidate))
                candidates.push(candidate);
        }
    }
    catch {
        // Keep the candidates we already have.
    }
    for (const directory of candidates) {
        const info = readPackageInfo(directory);
        if (info?.reactMajor !== undefined)
            return info;
    }
    return direct;
}
//# sourceMappingURL=project.js.map