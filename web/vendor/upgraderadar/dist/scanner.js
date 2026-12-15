import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import ts from "typescript";
import { buildImportIndex } from "./imports.js";
import { buildFileSummaries, effortScore, estimatedMinutes, summarize } from "./effort.js";
import { discoverPackageInfo, majorOf, projectName, readInstalledVersion, } from "./project.js";
import { fileRules, projectRules } from "./rules/index.js";
import { codeFor, snippetFor, spanOf } from "./ast.js";
import { SCRIPT_EXTENSIONS, fallbackTarget, packForFile, scanLines, selectUpgradeTargets, summarizeLanguages, supportedExtensions, } from "./languages/engine.js";
import { buildInventory, isManifest } from "./languages/manifests.js";
const TOOL_NAME = "bumpspan";
import { VERSION } from "./version.js";
const SCHEMA_VERSION = "1.0";
const SOURCE_EXTENSIONS = supportedExtensions();
const DEFAULT_IGNORED_DIRS = new Set([
    "node_modules",
    ".git",
    ".hg",
    ".svn",
    "dist",
    "build",
    "out",
    ".next",
    ".nuxt",
    ".svelte-kit",
    ".turbo",
    ".cache",
    ".parcel-cache",
    "coverage",
    "vendor",
    "storybook-static",
    ".yarn",
    ".pnpm-store",
    ".vercel",
    ".output",
    ".expo",
    ".angular",
    "tmp",
    "temp",
]);
const IGNORED_FILE_SUFFIXES = [".d.ts", ".d.mts", ".d.cts", ".min.js", ".min.mjs", ".min.cjs", ".bundle.js", ".map"];
const WATCHED_DEPENDENCIES = [
    "react",
    "react-dom",
    "@types/react",
    "@types/react-dom",
    "next",
    "react-redux",
    "@testing-library/react",
    "enzyme",
    "react-test-renderer",
];
export class ScanError extends Error {
}
export function scan(options) {
    const root = path.resolve(options.root);
    if (!fs.existsSync(root)) {
        throw new ScanError(`Path does not exist: ${options.root}`);
    }
    const toMajor = options.toMajor ?? 18;
    const packageInfo = fs.statSync(root).isDirectory() ? discoverPackageInfo(root) : undefined;
    const packageRoot = packageInfo ? path.dirname(packageInfo.path) : root;
    const fromMajor = options.fromMajor ?? packageInfo?.reactMajor;
    const warnings = [];
    const listed = listSourceFiles(root, options, warnings);
    const inventory = buildInventory(root, listed.manifests);
    const findings = [];
    const seenIds = new Set();
    let breakingCount = 0;
    let deprecationCount = 0;
    let behaviorCount = 0;
    const emitProgress = (stage, filesScanned) => {
        try {
            options.onProgress?.({
                stage,
                filesFound: listed.files.length,
                filesScanned,
                findings: findings.length,
                breaking: breakingCount,
                deprecation: deprecationCount,
                behavior: behaviorCount,
                estimatedMinutes: estimatedMinutes(findings),
                effortScore: effortScore(findings),
            });
        }
        catch {
            // Progress reporting must never break a scan.
        }
    };
    emitProgress("discovered", 0);
    if (!packageInfo && inventory.manifests.length === 0) {
        warnings.push("No dependency manifest was found; this is a source only scan and version gated rules stay off.");
    }
    else if (packageInfo?.reactMajor !== undefined) {
        if (fromMajor !== undefined && fromMajor >= toMajor) {
            warnings.push(`package.json already declares React ${fromMajor}; this report is a hygiene check, not a ${fromMajor} to ${toMajor} migration.`);
        }
        else if (fromMajor !== undefined && fromMajor < 17) {
            warnings.push(`package.json declares React ${fromMajor}; the React rules target 17 to 18, so treat those findings as best effort.`);
        }
    }
    const filesByExtension = new Map();
    const findingsByLanguage = new Map();
    let parseErrors = 0;
    let filesWithRules = 0;
    const addFinding = (finding) => {
        if (seenIds.has(finding.id))
            return;
        seenIds.add(finding.id);
        findings.push(finding);
        if (finding.severity === "breaking")
            breakingCount += 1;
        else if (finding.severity === "deprecation")
            deprecationCount += 1;
        else
            behaviorCount += 1;
        if (finding.language) {
            findingsByLanguage.set(finding.language, (findingsByLanguage.get(finding.language) ?? 0) + 1);
        }
    };
    let processedFiles = 0;
    for (const absolute of listed.files) {
        const relative = fs.statSync(root).isFile()
            ? toPosix(path.basename(root))
            : toPosix(path.relative(root, absolute));
        const extension = path.extname(absolute).toLowerCase();
        filesByExtension.set(extension, (filesByExtension.get(extension) ?? 0) + 1);
        processedFiles += 1;
        if (processedFiles % 100 === 0) {
            emitProgress("scanning", processedFiles);
        }
        let text;
        try {
            text = fs.readFileSync(absolute, "utf8");
        }
        catch {
            listed.skipped += 1;
            continue;
        }
        if (text.includes("\u0000")) {
            listed.skipped += 1;
            continue;
        }
        const pack = packForFile(relative);
        if (SCRIPT_EXTENSIONS.has(extension)) {
            filesWithRules += 1;
            const sf = ts.createSourceFile(absolute, text, ts.ScriptTarget.Latest, 
            /* setParentNodes */ true, scriptKindFor(absolute));
            parseErrors += countParseErrors(sf);
            const imports = buildImportIndex(sf);
            const lines = text.split(/\r?\n/);
            for (const rule of options.fileRules ?? fileRules) {
                const ruleFindings = [];
                const context = {
                    sf,
                    file: relative,
                    text,
                    lines,
                    imports,
                    report(details) {
                        ruleFindings.push(buildFileFinding(rule, relative, details, sf));
                    },
                };
                try {
                    rule.check(context);
                }
                catch (error) {
                    warnings.push(`Rule ${rule.id} failed on ${relative}: ${error.message}`);
                    continue;
                }
                for (const finding of ruleFindings) {
                    addFinding({ ...finding, language: "javascript" });
                }
            }
        }
        if (pack) {
            filesWithRules += 1;
            for (const raw of scanLines(pack, relative, text, inventory)) {
                addFinding(buildLineFinding(raw));
            }
        }
    }
    const projectFindings = projectFileSelected(options) ? runProjectRules(root, packageInfo, options.projectRules ?? projectRules) : [];
    for (const finding of projectFindings) {
        addFinding(finding);
    }
    if (listed.files.length > 0) {
        emitProgress("scanning", processedFiles);
    }
    const severityOrder = { breaking: 0, deprecation: 1, behavior: 2 };
    findings.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity] ||
        a.file.localeCompare(b.file) ||
        a.line - b.line ||
        a.ruleId.localeCompare(b.ruleId));
    if (listed.files.length === 0) {
        warnings.push("No supported source files matched. Check the path and the include or exclude patterns.");
    }
    else if (filesWithRules === 0) {
        warnings.push("No deep rule pack covers the detected languages yet. The report inventories the repository but cannot point at breaking calls.");
    }
    if (listed.truncated) {
        warnings.push(`File limit reached (${options.maxFiles}); the report covers only the first ${options.maxFiles} source files.`);
    }
    const branch = options.gitMetadata === false ? undefined : gitOutput(root, ["rev-parse", "--abbrev-ref", "HEAD"]);
    const commit = options.gitMetadata === false ? undefined : gitOutput(root, ["rev-parse", "--short", "HEAD"]);
    const curatedTargets = selectUpgradeTargets(inventory);
    const reactPending = curatedTargets.find((target) => target.package === "react");
    let primary;
    if (reactPending !== undefined || packageInfo?.reactMajor !== undefined) {
        primary = {
            package: "react",
            ecosystem: "node",
            fromMajor,
            toMajor,
            fromVersion: installedOrDeclared(packageRoot, packageInfo),
            toVersion: `${toMajor}.x`,
            label: fromMajor === undefined
                ? `React ${toMajor}`
                : fromMajor >= toMajor
                    ? `React ${fromMajor} (already current)`
                    : `React ${fromMajor} → ${toMajor}`,
        };
    }
    else if (curatedTargets[0] !== undefined) {
        primary = curatedTargets[0];
    }
    else {
        primary = fallbackTarget(inventory);
    }
    const targets = [primary, ...curatedTargets.filter((target) => target.package !== primary.package)];
    return {
        schemaVersion: SCHEMA_VERSION,
        tool: { name: TOOL_NAME, version: VERSION },
        generatedAt: new Date().toISOString(),
        repo: {
            root: ".",
            name: projectName(root, packageInfo),
            filesScanned: listed.files.length,
            filesSkipped: listed.skipped,
            parseErrors,
            ...(branch && branch !== "HEAD" ? { branch } : {}),
            ...(commit ? { commit } : {}),
        },
        upgrade: {
            package: primary.package,
            fromMajor: primary.fromMajor,
            toMajor: primary.toMajor,
            fromVersion: primary.fromVersion,
            toVersion: primary.toVersion,
            label: primary.label,
            ecosystem: primary.ecosystem,
        },
        targets,
        languages: summarizeLanguages(inventory, filesByExtension, findingsByLanguage),
        summary: summarize(findings),
        findings,
        files: buildFileSummaries(findings),
        dependencies: dependencyStatuses(packageRoot, packageInfo, toMajor),
        warnings,
    };
}
function projectFileSelected(options) {
    const include = (options.include ?? []).map(globToRegExp);
    const exclude = (options.exclude ?? []).map(globToRegExp);
    if (include.length > 0 && !include.some((re) => re.test("package.json")))
        return false;
    if (exclude.some((re) => re.test("package.json")))
        return false;
    return true;
}
function scriptKindFor(file) {
    const ext = path.extname(file).toLowerCase();
    if (ext === ".ts" || ext === ".mts" || ext === ".cts")
        return ts.ScriptKind.TS;
    // .js/.jsx/.mjs/.cjs may all contain JSX; JSX mode is the permissive option.
    return ts.ScriptKind.TSX;
}
function countParseErrors(sf) {
    const withDiagnostics = sf;
    return withDiagnostics.parseDiagnostics?.length ?? 0;
}
function buildFileFinding(rule, file, details, sf) {
    const span = spanOf(sf, details.node);
    return {
        id: findingId(rule.id, file, span.start.line, span.start.column),
        ruleId: rule.id,
        ruleTitle: rule.title,
        severity: details.severity ?? rule.severity,
        category: rule.category,
        confidence: details.confidence ?? rule.confidence,
        package: rule.package,
        file,
        line: span.start.line,
        column: span.start.column,
        endLine: span.end.line,
        endColumn: span.end.column,
        snippet: snippetFor(sf, details.node),
        code: codeFor(sf, details.node),
        message: details.message,
        why: details.why ?? "",
        fix: normalizeFix(details.fix),
        effortMinutes: details.effortMinutes ?? rule.effortMinutes,
        autofixable: details.autofixable ?? rule.autofixable,
        docsUrl: rule.docsUrl,
    };
}
function buildLineFinding(raw) {
    const { rule } = raw;
    return {
        id: findingId(rule.id, raw.file, raw.line, raw.column),
        ruleId: rule.id,
        ruleTitle: rule.title,
        severity: rule.severity,
        category: rule.category,
        confidence: rule.confidence,
        package: rule.package,
        language: rule.language,
        file: raw.file,
        line: raw.line,
        column: raw.column,
        endLine: raw.line,
        endColumn: raw.endColumn,
        snippet: raw.snippet,
        code: raw.code,
        message: rule.message,
        why: rule.why,
        fix: { description: rule.fix },
        effortMinutes: rule.effortMinutes,
        autofixable: rule.autofixable,
        docsUrl: rule.docsUrl,
    };
}
function normalizeFix(fix) {
    if (!fix)
        return { description: "Manual review required." };
    if (typeof fix === "string")
        return { description: fix };
    return fix;
}
function findingId(ruleId, file, line, column) {
    return crypto
        .createHash("sha1")
        .update(`${ruleId}:${file}:${line}:${column}`)
        .digest("hex")
        .slice(0, 12);
}
function runProjectRules(scanRoot, packageInfo, rules) {
    if (!packageInfo)
        return [];
    const packageRoot = path.dirname(packageInfo.path);
    const packageFile = toPosix(path.relative(scanRoot, packageInfo.path)) || "package.json";
    const findings = [];
    const installed = new Map();
    for (const name of packageInfo.dependencies.keys()) {
        const version = readInstalledVersion(packageRoot, name);
        if (version)
            installed.set(name, version);
    }
    const base = {
        root: packageRoot,
        packageJsonPath: packageInfo.path,
        reactMajor: packageInfo.reactMajor,
        dependencies: packageInfo.dependencies,
        installedVersions: installed,
    };
    for (const rule of rules) {
        const context = {
            ...base,
            report(details) {
                const file = details.file ?? packageFile;
                const column = details.column ?? 1;
                findings.push({
                    id: findingId(rule.id, file, details.line, column),
                    ruleId: rule.id,
                    ruleTitle: rule.title,
                    severity: details.severity ?? rule.severity,
                    category: rule.category,
                    confidence: details.confidence ?? rule.confidence,
                    package: rule.package,
                    file,
                    line: details.line,
                    column,
                    endLine: details.line,
                    endColumn: column + Math.max(1, details.snippet?.length ?? 1),
                    snippet: details.snippet ?? "",
                    code: details.snippet ?? "",
                    message: details.message,
                    why: details.why ?? "",
                    fix: normalizeFix(details.fix),
                    effortMinutes: details.effortMinutes ?? rule.effortMinutes,
                    autofixable: details.autofixable ?? rule.autofixable,
                    docsUrl: rule.docsUrl,
                });
            },
        };
        try {
            rule.check(context);
        }
        catch (error) {
            // A broken compat rule must not abort the scan.
        }
    }
    return findings;
}
function dependencyStatuses(packageRoot, packageInfo, toMajor) {
    if (!packageInfo)
        return [];
    const statuses = [];
    const reactEcosystem = new Set([
        "react",
        "react-dom",
        "@types/react",
        "@types/react-dom",
        "react-test-renderer",
    ]);
    const names = new Set([...WATCHED_DEPENDENCIES.filter((name) => packageInfo.dependencies.has(name))]);
    for (const name of names) {
        const declared = packageInfo.dependencies.get(name);
        if (!declared)
            continue;
        const major = majorOf(declared.range);
        const targetMajor = reactEcosystem.has(name) ? toMajor : undefined;
        let status = "unknown";
        if (major !== undefined && targetMajor !== undefined) {
            status = major < targetMajor ? "behind" : major === targetMajor ? "current" : "ahead";
        }
        statuses.push({
            name,
            declared: declared.range,
            installed: readInstalledVersion(packageRoot, name),
            section: declared.section,
            major,
            targetMajor,
            status,
        });
    }
    return statuses.sort((a, b) => a.name.localeCompare(b.name));
}
function installedOrDeclared(packageRoot, packageInfo) {
    const installed = readInstalledVersion(packageRoot, "react");
    if (installed)
        return installed;
    return packageInfo?.ranges.get("react");
}
function gitOutput(root, args) {
    try {
        const result = spawnSync("git", ["-C", root, ...args], {
            encoding: "utf8",
            timeout: 5000,
            windowsHide: true,
        });
        if (result.status !== 0)
            return undefined;
        const value = result.stdout.trim();
        return value.length > 0 ? value : undefined;
    }
    catch {
        return undefined;
    }
}
function listSourceFiles(root, options, warnings) {
    if (fs.statSync(root).isFile()) {
        const name = toPosix(path.basename(root));
        if (!isSourceFile(root)) {
            return { files: [], manifests: isManifest(name) ? [name] : [], skipped: 1, truncated: false, source: "walk" };
        }
        return { files: [root], manifests: isManifest(name) ? [name] : [], skipped: 0, truncated: false, source: "walk" };
    }
    const include = (options.include ?? []).map(globToRegExp);
    const exclude = (options.exclude ?? []).map(globToRegExp);
    const maxBytes = options.maxFileBytes ?? 512 * 1024;
    let relatives;
    if (options.useGit !== false && isGitWorkTree(root)) {
        relatives = gitList(root);
        if (relatives === undefined) {
            warnings.push("git ls-files failed; falling back to a directory walk.");
        }
    }
    const source = relatives ? "git" : "walk";
    if (!relatives)
        relatives = walkList(root);
    let skipped = 0;
    const files = [];
    const manifests = [];
    for (const relative of relatives) {
        const posix = toPosix(relative);
        if (posix === "" || posix.startsWith("../"))
            continue;
        if (isIgnoredPath(posix)) {
            skipped += 1;
            continue;
        }
        if (isManifest(posix)) {
            manifests.push(posix);
            continue;
        }
        if (!isSourceFile(posix)) {
            continue;
        }
        if (include.length > 0 && !include.some((re) => re.test(posix)))
            continue;
        if (exclude.some((re) => re.test(posix)))
            continue;
        const absolute = path.join(root, relative);
        let stat;
        try {
            stat = fs.statSync(absolute);
        }
        catch {
            skipped += 1;
            continue;
        }
        if (!stat.isFile())
            continue;
        if (stat.size > maxBytes) {
            skipped += 1;
            continue;
        }
        files.push(absolute);
    }
    files.sort((a, b) => a.localeCompare(b));
    const maxFiles = options.maxFiles;
    if (maxFiles !== undefined && files.length > maxFiles) {
        const dropped = files.length - maxFiles;
        files.length = maxFiles;
        skipped += dropped;
        return { files, manifests, skipped, truncated: true, source };
    }
    return { files, manifests, skipped, truncated: false, source };
}
function isGitWorkTree(root) {
    const result = spawnSync("git", ["-C", root, "rev-parse", "--is-inside-work-tree"], {
        encoding: "utf8",
        timeout: 5000,
        windowsHide: true,
    });
    return result.status === 0 && result.stdout.trim() === "true";
}
function gitList(root) {
    try {
        const result = spawnSync("git", ["-C", root, "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "."], { encoding: "utf8", timeout: 30_000, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
        if (result.status !== 0)
            return undefined;
        return result.stdout.split("\0").filter((entry) => entry.length > 0);
    }
    catch {
        return undefined;
    }
}
function walkList(root) {
    const results = [];
    const visit = (directory) => {
        let entries;
        try {
            entries = fs.readdirSync(directory, { withFileTypes: true });
        }
        catch {
            return;
        }
        for (const entry of entries) {
            if (entry.isSymbolicLink())
                continue;
            const absolute = path.join(directory, entry.name);
            if (entry.isDirectory()) {
                if (DEFAULT_IGNORED_DIRS.has(entry.name))
                    continue;
                visit(absolute);
            }
            else if (entry.isFile()) {
                results.push(toPosix(path.relative(root, absolute)));
            }
        }
    };
    visit(root);
    return results;
}
function isSourceFile(file) {
    const lower = file.toLowerCase();
    if (IGNORED_FILE_SUFFIXES.some((suffix) => lower.endsWith(suffix)))
        return false;
    return SOURCE_EXTENSIONS.has(path.extname(lower));
}
function isIgnoredPath(relative) {
    const segments = relative.split("/");
    return segments.some((segment) => DEFAULT_IGNORED_DIRS.has(segment));
}
export function toPosix(value) {
    return value.replace(/\\/g, "/");
}
export function globToRegExp(pattern) {
    let source = pattern.replace(/\\/g, "/");
    if (!source.includes("/"))
        source = `**/${source}`;
    let out = "^";
    for (let index = 0; index < source.length; index += 1) {
        const char = source[index];
        if (char === "*") {
            if (source[index + 1] === "*") {
                index += 1;
                if (source[index + 1] === "/") {
                    index += 1;
                    out += "(?:[^/]+/)*";
                }
                else {
                    out += ".*";
                }
            }
            else {
                out += "[^/]*";
            }
        }
        else if (char === "?") {
            out += "[^/]";
        }
        else if (char !== undefined && "\\^$.|+()[]{}".includes(char)) {
            out += `\\${char}`;
        }
        else {
            out += char;
        }
    }
    out += "$";
    return new RegExp(out);
}
/** Exposed for tests and future API routes. */
export function severityRank(severity) {
    return { breaking: 0, deprecation: 1, behavior: 2 }[severity];
}
export function confidenceRank(confidence) {
    return { high: 0, medium: 1, low: 2 }[confidence];
}
//# sourceMappingURL=scanner.js.map