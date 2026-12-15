import fs from "node:fs";
import path from "node:path";
import { parseVersion } from "./version.js";
/** Manifest files understood by the dependency inventory. */
export const MANIFEST_NAMES = new Set([
    "package.json",
    "requirements.txt",
    "requirements-dev.txt",
    "pyproject.toml",
    "Pipfile",
    "go.mod",
    "Cargo.toml",
    "composer.json",
    "Gemfile",
    "pom.xml",
    "build.gradle",
    "build.gradle.kts",
    "pubspec.yaml",
    "Package.swift",
    "mix.exs",
]);
export function isManifest(file) {
    const base = path.posix.basename(file);
    if (base.endsWith(".csproj") || base.endsWith(".fsproj") || base.endsWith(".vbproj"))
        return true;
    if (base.endsWith(".gemspec"))
        return true;
    return MANIFEST_NAMES.has(base);
}
export function parseManifest(file, text) {
    const base = path.posix.basename(file);
    if (base === "package.json" || base === "composer.json")
        return parseJsonManifest(file, text, base);
    if (base === "requirements.txt" || base === "requirements-dev.txt")
        return parseRequirements(file, text);
    if (base === "pyproject.toml")
        return parsePyproject(file, text);
    if (base === "Pipfile")
        return parsePipfile(file, text);
    if (base === "go.mod")
        return parseGoMod(file, text);
    if (base === "Cargo.toml")
        return parseCargo(file, text);
    if (base === "Gemfile" || base.endsWith(".gemspec"))
        return parseGemfile(file, text);
    if (base === "pom.xml")
        return parsePom(file, text);
    if (base === "build.gradle" || base === "build.gradle.kts")
        return parseGradle(file, text);
    if (base.endsWith(".csproj") || base.endsWith(".fsproj") || base.endsWith(".vbproj"))
        return parseCsproj(file, text);
    if (base === "pubspec.yaml")
        return parsePubspec(file, text);
    if (base === "Package.swift")
        return parseSwift(file, text);
    if (base === "mix.exs")
        return parseMix(file, text);
    return [];
}
export function buildInventory(root, relatives) {
    const dependencies = [];
    const manifests = [];
    for (const relative of relatives) {
        if (!isManifest(relative))
            continue;
        const absolute = path.join(root, relative);
        let text;
        try {
            const stat = fs.statSync(absolute);
            if (!stat.isFile() || stat.size > 2 * 1024 * 1024)
                continue;
            text = fs.readFileSync(absolute, "utf8");
        }
        catch {
            continue;
        }
        manifests.push(relative);
        for (const dependency of parseManifest(relative, text)) {
            dependencies.push(dependency);
        }
    }
    const ecosystems = [...new Set(dependencies.map((dependency) => dependency.ecosystem))].sort();
    return { dependencies, manifests, ecosystems };
}
/** Case and separator tolerant lookup, because Python and npm disagree on naming. */
export function normalizeName(name) {
    return name.toLowerCase().replace(/[_]/g, "-");
}
export function declaredVersion(inventory, name) {
    const wanted = normalizeName(name);
    let found;
    for (const dependency of inventory.dependencies) {
        if (normalizeName(dependency.name) === wanted) {
            found = dependency.version;
            // Later declarations (dev/optional) do not outrank the first one.
            break;
        }
    }
    return found;
}
function lineAt(text, index) {
    let line = 1;
    const limit = Math.min(index, text.length);
    for (let cursor = 0; cursor < limit; cursor += 1) {
        if (text.charCodeAt(cursor) === 10)
            line += 1;
    }
    return line;
}
function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function lineOfKey(text, name) {
    const pattern = new RegExp(`["']?${escapeRegExp(name)}["']?\\s*[:=]`);
    const match = pattern.exec(text);
    return match ? lineAt(text, match.index) : 1;
}
function push(list, file, ecosystem, name, version, line, section) {
    if (!name || name.startsWith("$"))
        return;
    if (!parseVersion(version) && version.trim() === "")
        return;
    list.push({ name, version: version.trim(), ecosystem, file, line, section });
}
function parseJsonManifest(file, text, base) {
    const result = [];
    let parsed;
    try {
        parsed = JSON.parse(text.replace(/^\uFEFF/, ""));
    }
    catch {
        return result;
    }
    if (typeof parsed !== "object" || parsed === null)
        return result;
    const record = parsed;
    const ecosystem = base === "composer.json" ? "php" : "node";
    const sections = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies", "require", "require-dev"];
    for (const section of sections) {
        const block = record[section];
        if (typeof block !== "object" || block === null)
            continue;
        for (const [name, version] of Object.entries(block)) {
            if (typeof version !== "string")
                continue;
            push(result, file, ecosystem, name, version, lineOfKey(text, name), section);
        }
    }
    return result;
}
function parseRequirements(file, text) {
    const result = [];
    const lines = text.split(/\r?\n/);
    lines.forEach((raw, index) => {
        const line = raw.trim();
        if (line === "" || line.startsWith("#") || line.startsWith("-") || line.includes("://"))
            return;
        const match = /^([A-Za-z0-9_.\-]+)\s*(\[[^\]]*\])?\s*(.*)$/.exec(line);
        if (!match)
            return;
        const name = match[1] ?? "";
        const spec = (match[3] ?? "").split(";")[0]?.trim() ?? "";
        push(result, file, "python", name, spec, index + 1, "requirements");
    });
    return result;
}
/** Sections whose arrays list real runtime or development dependencies. */
const PYPROJECT_ARRAY_SECTIONS = new Set([
    "project",
    "project.optional-dependencies",
    "dependency-groups",
    "tool.flit.metadata",
    "tool.flit.metadata.requires-extra",
    "tool.poetry",
    "tool.pdm.dev-dependencies",
]);
function parsePyproject(file, text) {
    const result = [];
    const lines = text.split(/\r?\n/);
    let section = "";
    let arraySection;
    lines.forEach((raw, index) => {
        const line = raw.trim();
        if (line.startsWith("[")) {
            section = line.replace(/[[\]]/g, "").trim();
            arraySection = undefined;
            return;
        }
        const arrayStart = /^(dependencies|requires|dev-dependencies)\s*=\s*\[/.exec(line);
        if (arrayStart && PYPROJECT_ARRAY_SECTIONS.has(section)) {
            arraySection = `${section}.${arrayStart[1] ?? "dependencies"}`;
        }
        if (arraySection !== undefined) {
            const item = /["']([^"']+)["']/.exec(line);
            if (item) {
                const spec = item[1] ?? "";
                const nameMatch = /^([A-Za-z0-9_.\-]+)/.exec(spec);
                if (nameMatch) {
                    push(result, file, "python", nameMatch[1] ?? "", spec.slice((nameMatch[1] ?? "").length), index + 1, arraySection);
                }
            }
            if (line.includes("]"))
                arraySection = undefined;
            return;
        }
        if (section === "tool.poetry.dependencies" || section === "tool.poetry.dev-dependencies" || section === "tool.pdm.dev-dependencies") {
            const entry = /^([A-Za-z0-9_.\-]+)\s*=\s*(.+)$/.exec(line);
            if (!entry)
                return;
            const name = entry[1] ?? "";
            if (name.toLowerCase() === "python")
                return;
            const value = entry[2] ?? "";
            const version = /["']([^"']+)["']/.exec(value)?.[1] ?? "";
            if (name === "version")
                return;
            push(result, file, "python", name, version, index + 1, section);
        }
    });
    return result;
}
function parsePipfile(file, text) {
    const result = [];
    const lines = text.split(/\r?\n/);
    let section = "";
    lines.forEach((raw, index) => {
        const line = raw.trim();
        if (line.startsWith("[")) {
            section = line.replace(/[[\]]/g, "").trim();
            return;
        }
        if (section !== "packages" && section !== "dev-packages")
            return;
        const entry = /^([A-Za-z0-9_.\-]+)\s*=\s*(.+)$/.exec(line);
        if (!entry)
            return;
        const version = /["']([^"']+)["']/.exec(entry[2] ?? "")?.[1] ?? "";
        push(result, file, "python", entry[1] ?? "", version, index + 1, section);
    });
    return result;
}
function parseGoMod(file, text) {
    const result = [];
    const lines = text.split(/\r?\n/);
    let inBlock = false;
    lines.forEach((raw, index) => {
        const line = raw.trim();
        if (line.startsWith("require (")) {
            inBlock = true;
            return;
        }
        if (inBlock && line === ")") {
            inBlock = false;
            return;
        }
        const single = /^require\s+(\S+)\s+(\S+)/.exec(line);
        if (single) {
            push(result, file, "go", single[1] ?? "", single[2] ?? "", index + 1, "require");
            return;
        }
        if (inBlock) {
            const entry = /^(\S+)\s+(\S+)/.exec(line);
            if (entry)
                push(result, file, "go", entry[1] ?? "", entry[2] ?? "", index + 1, "require");
        }
    });
    return result;
}
function parseCargo(file, text) {
    const result = [];
    const lines = text.split(/\r?\n/);
    let section = "";
    lines.forEach((raw, index) => {
        const line = raw.trim();
        if (line.startsWith("[")) {
            section = line.replace(/[[\]]/g, "").trim();
            return;
        }
        const dependencySection = section === "dependencies" ||
            section === "dev-dependencies" ||
            section === "build-dependencies" ||
            section === "workspace.dependencies";
        if (!dependencySection)
            return;
        const entry = /^([A-Za-z0-9_\-]+)\s*=\s*(.+)$/.exec(line);
        if (!entry)
            return;
        const name = entry[1] ?? "";
        const value = entry[2] ?? "";
        const version = /version\s*=\s*["']([^"']+)["']/.exec(value)?.[1] ?? /["']([^"']+)["']/.exec(value)?.[1] ?? "";
        push(result, file, "rust", name, version, index + 1, section);
    });
    return result;
}
function parseGemfile(file, text) {
    const result = [];
    const lines = text.split(/\r?\n/);
    lines.forEach((raw, index) => {
        const line = raw.trim();
        const match = /^gem\s+["']([^"']+)["'](?:\s*,\s*["']([^"']+)["'])?/.exec(line);
        if (!match)
            return;
        push(result, file, "ruby", match[1] ?? "", match[2] ?? "", index + 1, "gem");
    });
    return result;
}
function parsePom(file, text) {
    const result = [];
    const blocks = text.matchAll(/<dependency>([\s\S]*?)<\/dependency>/g);
    for (const block of blocks) {
        const body = block[1] ?? "";
        const artifact = /<artifactId>\s*([^<]+?)\s*<\/artifactId>/.exec(body)?.[1] ?? "";
        const version = /<version>\s*([^<]+?)\s*<\/version>/.exec(body)?.[1] ?? "";
        if (!artifact || version.includes("${"))
            continue;
        const offset = (block.index ?? 0) + body.indexOf(artifact);
        push(result, file, "java", artifact, version, lineAt(text, Math.max(0, offset)), "dependency");
    }
    return result;
}
function parseGradle(file, text) {
    const result = [];
    const pattern = /(?:implementation|api|compile|testImplementation|runtimeOnly|compileOnly)\s*[("]+\s*["']([\w.\-]+):([\w.\-]+):([^"']+)["']/g;
    for (const match of text.matchAll(pattern)) {
        push(result, file, "java", match[2] ?? match[1] ?? "", match[3] ?? "", lineAt(text, match.index ?? 0), "implementation");
    }
    return result;
}
function parseCsproj(file, text) {
    const result = [];
    for (const match of text.matchAll(/<PackageReference\s+[^>]*Include=["']([^"']+)["'][^>]*?Version=["']([^"']+)["']/g)) {
        push(result, file, "csharp", match[1] ?? "", match[2] ?? "", lineAt(text, match.index ?? 0), "PackageReference");
    }
    for (const match of text.matchAll(/<PackageReference\s+Include=["']([^"']+)["']\s*>([\s\S]*?)<\/PackageReference>/g)) {
        const version = /<Version>\s*([^<]+?)\s*<\/Version>/.exec(match[2] ?? "")?.[1];
        if (version)
            push(result, file, "csharp", match[1] ?? "", version, lineAt(text, match.index ?? 0), "PackageReference");
    }
    return result;
}
function parsePubspec(file, text) {
    const result = [];
    const lines = text.split(/\r?\n/);
    let section = "";
    lines.forEach((raw, index) => {
        if (/^\S/.test(raw) && raw.trim().endsWith(":")) {
            section = raw.trim().replace(/:$/, "");
            return;
        }
        if (section !== "dependencies" && section !== "dev_dependencies")
            return;
        const entry = /^\s{2}([A-Za-z0-9_]+):\s*(.+)$/.exec(raw);
        if (!entry)
            return;
        push(result, file, "dart", entry[1] ?? "", entry[2] ?? "", index + 1, section);
    });
    return result;
}
function parseSwift(file, text) {
    const result = [];
    for (const match of text.matchAll(/\.package\s*\(\s*url:\s*"([^"]+)"[\s\S]*?(?:from|exact|upToNextMajor\(from)?\s*:?\s*"([^"]+)"/g)) {
        const url = match[1] ?? "";
        const name = url.replace(/\.git$/, "").split("/").pop() ?? url;
        push(result, file, "swift", name, match[2] ?? "", lineAt(text, match.index ?? 0), "package");
    }
    return result;
}
function parseMix(file, text) {
    const result = [];
    for (const match of text.matchAll(/\{:\s*([A-Za-z0-9_]+)\s*,\s*"([^"]+)"/g)) {
        push(result, file, "elixir", match[1] ?? "", match[2] ?? "", lineAt(text, match.index ?? 0), "deps");
    }
    return result;
}
//# sourceMappingURL=manifests.js.map