#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { shortDuration } from "./effort.js";
import { formatMarkdown } from "./format/markdown.js";
import { formatPretty } from "./format/pretty.js";
import { fileRules, projectRules } from "./rules/index.js";
import { languagePacks, languageRuleCount } from "./languages/engine.js";
import { ScanError, scan } from "./scanner.js";
import { VERSION } from "./version.js";
const HELP = `UpgradeRadar ${VERSION} — find the blast radius of a React upgrade.

Usage:
  upgraderadar scan [path] [options]
  upgraderadar rules [--json]
  upgraderadar --version
  upgraderadar --help

Scan options:
  --to <major>            Target React major (default: 18)
  --from <major>          Override the detected current React major
  --format <fmt>          pretty | json | markdown        (default: pretty)
  --out <file>            Write the report to a file
  --fail-on <level>       none | any | breaking | deprecation   (default: none)
  --max-findings <n>      Limit findings printed in pretty/markdown output
  --include <glob>        Only scan matching paths (repeatable, comma separated)
  --exclude <glob>        Skip matching paths (repeatable, comma separated)
  --max-file-size <kb>    Skip files larger than this (default: 512)
  --max-files <n>         Stop after n source files (hosted demo guard)
  --no-git                Do not use git ls-files for file discovery
  --verbose               Show why/fix previews in terminal output
  --quiet                 Suppress status messages

Examples:
  upgraderadar scan . --verbose
  upgraderadar scan . --format markdown --out upgrade-report.md
  upgraderadar scan . --format json --out report.json --fail-on breaking
  upgraderadar scan ../my-app --include "src/**" --exclude "**/*.test.tsx"

The scanner runs entirely on your machine. Nothing is uploaded.
`;
function parseArgs(argv) {
    const args = [...argv];
    let command = "scan";
    if (args[0] && !args[0].startsWith("-")) {
        command = args.shift();
    }
    if (command === "help" || args.includes("--help") || args.includes("-h"))
        return { help: true };
    if (command === "version" || args.includes("--version") || args.includes("-v"))
        return { version: true };
    const defaultOptions = {
        target: ".",
        format: "pretty",
        failOn: "none",
        include: [],
        exclude: [],
        useGit: true,
        quiet: false,
        verbose: false,
    };
    // `rules` takes only --json; do not reject it as an unknown scan option.
    if (command === "rules") {
        return { command, options: defaultOptions };
    }
    const options = { ...defaultOptions, include: [], exclude: [] };
    const takeValue = (flag, inline, index) => {
        if (inline !== undefined)
            return [inline, index];
        const next = args[index + 1];
        if (next === undefined)
            throw new ScanError(`Missing value for ${flag}`);
        return [next, index + 1];
    };
    let index = 0;
    while (index < args.length) {
        const arg = args[index];
        if (!arg.startsWith("-")) {
            if (options.target !== ".")
                throw new ScanError(`Unexpected argument: ${arg}`);
            options.target = arg;
            index += 1;
            continue;
        }
        const equals = arg.indexOf("=");
        const flag = equals === -1 ? arg : arg.slice(0, equals);
        const inline = equals === -1 ? undefined : arg.slice(equals + 1);
        switch (flag) {
            case "--to":
            case "--from": {
                const [value, next] = takeValue(flag, inline, index);
                const major = Number(value);
                if (!Number.isInteger(major) || major <= 0)
                    throw new ScanError(`${flag} expects a major version`);
                if (flag === "--to")
                    options.toMajor = major;
                else
                    options.fromMajor = major;
                index = next + 1;
                break;
            }
            case "--format": {
                const [value, next] = takeValue(flag, inline, index);
                if (value !== "pretty" && value !== "json" && value !== "markdown") {
                    throw new ScanError("--format must be pretty, json or markdown");
                }
                options.format = value;
                index = next + 1;
                break;
            }
            case "--out": {
                const [value, next] = takeValue(flag, inline, index);
                options.out = value;
                index = next + 1;
                break;
            }
            case "--fail-on": {
                const [value, next] = takeValue(flag, inline, index);
                if (!["none", "any", "breaking", "deprecation"].includes(value)) {
                    throw new ScanError("--fail-on must be none, any, breaking or deprecation");
                }
                options.failOn = value;
                index = next + 1;
                break;
            }
            case "--max-findings": {
                const [value, next] = takeValue(flag, inline, index);
                const parsed = Number(value);
                if (!Number.isInteger(parsed) || parsed <= 0)
                    throw new ScanError("--max-findings expects a positive integer");
                options.maxFindings = parsed;
                index = next + 1;
                break;
            }
            case "--max-file-size": {
                const [value, next] = takeValue(flag, inline, index);
                const parsed = Number(value);
                if (!Number.isFinite(parsed) || parsed <= 0)
                    throw new ScanError("--max-file-size expects kilobytes");
                options.maxFileBytes = Math.round(parsed * 1024);
                index = next + 1;
                break;
            }
            case "--max-files": {
                const [value, next] = takeValue(flag, inline, index);
                const parsed = Number(value);
                if (!Number.isInteger(parsed) || parsed <= 0)
                    throw new ScanError("--max-files expects a positive integer");
                options.maxFiles = parsed;
                index = next + 1;
                break;
            }
            case "--include":
            case "--exclude": {
                const [value, next] = takeValue(flag, inline, index);
                const patterns = value.split(",").map((item) => item.trim()).filter(Boolean);
                if (flag === "--include")
                    options.include.push(...patterns);
                else
                    options.exclude.push(...patterns);
                index = next + 1;
                break;
            }
            case "--no-git":
                options.useGit = false;
                index += 1;
                break;
            case "--verbose":
                options.verbose = true;
                index += 1;
                break;
            case "--quiet":
                options.quiet = true;
                index += 1;
                break;
            default:
                throw new ScanError(`Unknown option: ${flag}`);
        }
    }
    return { command, options };
}
function useColor() {
    if (process.env["NO_COLOR"] !== undefined)
        return false;
    if (process.env["CI"] !== undefined)
        return false;
    return Boolean(process.stdout.isTTY);
}
function failThreshold(report, failOn) {
    if (failOn === "none")
        return false;
    if (failOn === "any")
        return report.findings.length > 0;
    if (failOn === "breaking")
        return report.summary.breaking > 0;
    return report.summary.breaking + report.summary.deprecation > 0;
}
function render(report, options) {
    if (options.format === "json")
        return `${JSON.stringify(report, null, 2)}\n`;
    if (options.format === "markdown") {
        return formatMarkdown(report, { maxFindings: options.maxFindings ?? 40 });
    }
    return formatPretty(report, {
        color: useColor(),
        verbose: options.verbose,
        maxFindings: options.maxFindings,
    });
}
function listRules() {
    const lines = [];
    lines.push(`UpgradeRadar rule library ${VERSION}`);
    lines.push("");
    lines.push(`File rules (${fileRules.length})`);
    for (const rule of fileRules) {
        lines.push(`  ${rule.severity.toUpperCase().padEnd(12)} ${rule.id.padEnd(38)} ${String(rule.effortMinutes).padStart(3)}m  ${rule.title}`);
    }
    lines.push("");
    lines.push(`Project rules (${projectRules.length})`);
    for (const rule of projectRules) {
        lines.push(`  ${rule.severity.toUpperCase().padEnd(12)} ${rule.id.padEnd(38)} ${String(rule.effortMinutes).padStart(3)}m  ${rule.title}`);
    }
    lines.push("");
    lines.push(`Language rules (${languageRuleCount()})`);
    for (const pack of languagePacks) {
        if (pack.rules.length === 0)
            continue;
        lines.push("");
        lines.push(`  ${pack.name} (${pack.rules.length})`);
        for (const rule of pack.rules) {
            lines.push(`  ${rule.severity.toUpperCase().padEnd(12)} ${rule.id.padEnd(38)} ${String(rule.effortMinutes).padStart(3)}m  ${rule.title}`);
        }
    }
    lines.push("");
    return `${lines.join("\n")}\n`;
}
function ruleMetadata(rule) {
    return {
        id: rule.id,
        title: rule.title,
        severity: rule.severity,
        category: rule.category,
        confidence: rule.confidence,
        effortMinutes: rule.effortMinutes,
        autofixable: rule.autofixable,
        docsUrl: rule.docsUrl,
        package: rule.package,
        summary: rule.summary,
        ...(rule.language === undefined ? {} : { language: rule.language }),
    };
}
function rulesJson() {
    return `${JSON.stringify({
        tool: { name: "upgraderadar", version: VERSION },
        fileRules: fileRules.map(ruleMetadata),
        projectRules: projectRules.map(ruleMetadata),
        languageRules: languagePacks.flatMap((pack) => pack.rules.map(ruleMetadata)),
    }, null, 2)}\n`;
}
function main(argv) {
    let parsed;
    try {
        parsed = parseArgs(argv);
    }
    catch (error) {
        process.stderr.write(`upgraderadar: ${error.message}\n`);
        return 2;
    }
    if ("help" in parsed) {
        process.stdout.write(HELP);
        return 0;
    }
    if ("version" in parsed) {
        process.stdout.write(`upgraderadar ${VERSION}\n`);
        return 0;
    }
    if (parsed.command === "rules") {
        const json = process.argv.includes("--json");
        process.stdout.write(json ? rulesJson() : listRules());
        return 0;
    }
    if (parsed.command !== "scan") {
        process.stderr.write(`upgraderadar: unknown command "${parsed.command}". Try --help.\n`);
        return 2;
    }
    const options = parsed.options;
    let report;
    try {
        report = scan({
            root: options.target,
            fromMajor: options.fromMajor,
            toMajor: options.toMajor,
            include: options.include.length > 0 ? options.include : undefined,
            exclude: options.exclude.length > 0 ? options.exclude : undefined,
            useGit: options.useGit,
            maxFileBytes: options.maxFileBytes,
            maxFiles: options.maxFiles,
            gitMetadata: true,
        });
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        process.stderr.write(`upgraderadar: ${message}\n`);
        return 2;
    }
    const output = render(report, options);
    if (options.out) {
        const absolute = path.resolve(options.out);
        fs.mkdirSync(path.dirname(absolute), { recursive: true });
        fs.writeFileSync(absolute, output, "utf8");
        if (!options.quiet) {
            process.stderr.write(`Wrote ${options.out} — ${report.findings.length} findings, ~${shortDuration(report.summary.estimatedMinutes)}, effort ${report.summary.effortScore}/100\n`);
        }
    }
    else {
        process.stdout.write(output);
    }
    if (failThreshold(report, options.failOn)) {
        if (!options.quiet) {
            process.stderr.write(`upgraderadar: failing because --fail-on ${options.failOn} matched (${report.summary.breaking} breaking, ${report.summary.deprecation} deprecations)\n`);
        }
        return 1;
    }
    return 0;
}
process.exitCode = main(process.argv.slice(2));
//# sourceMappingURL=cli.js.map