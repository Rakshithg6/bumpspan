# Bumpspan

**Bumpspan** — the span of a version bump. Detects exactly which files and lines break when you upgrade a dependency, across every major ecosystem, estimates the work before you ship, and flags breaking changes, deprecations, and behaviour risks.

A single command and a hosted web UI. Built for developers who merge PRs daily.

## Table of Contents

- [Overview](#overview)
- [Problem Statement](#problem-statement)
- [How It Works](#how-it-works)
- [Supported Ecosystems](#supported-ecosystems)
- [Quick Start](#quick-start)
  - [Local](#local)
  - [Web](#web)
- [CLI Reference](#cli-reference)
- [Website](#website)
- [Scan Report (`ScanReport`)](#scan-report)
- [Effort Score](#effort-score)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgements](#acknowledgements)

## Overview

Bumpspan scans a repository, finds the exact files and lines that break when a dependency is upgraded, and produces an actionable report before you open the pull request. It runs both locally (`node dist/cli.js scan .`) and as a hosted site (`/r/<slug>`).

The tool is **polyglot**: one engine, data‑driven rule packs for JavaScript/TypeScript, Python, Go, Rust, Java, Ruby, PHP, plus detection‑only inventory for C#, Kotlin, Swift, Dart, Elixir, Scala, C/C++, Lua, R, Perl, Shell, PowerShell, SQL, Zig, Nim, Julia, Clojure, Groovy, Solidity. Adding a new ecosystem means adding a manifest parser and a rule table — never rewrite the engine.

## Problem Statement

Upgrading a dependency often breaks dozens of files and lines. Manual review after each release is error prone and slow. Developers need:

- Exact file/line hits for the target version.
- An estimated amount of work (hours/minutes).
- A count of breaking spots vs. deprecations vs. behaviour risks.
- Per‑language coverage and missing deep rules.

Bumpspan answers all of these with a single scan.

## How It Works

1. **Manifest inventory** – parses `package.json`, `requirements.txt`, `pyproject`, `Pipfile`, `go.mod`, `Cargo.toml`, `composer.json`, `Gemfile`, `pom.xml`, `Gradle`, `csproj`, `pubspec`, `Package.swift`, `mix.exs`. Each manifest declares supported languages and tools.
2. **Language detection** – runs a lightweight heuristic to identify the dominant language(s) in the scanned paths.
3. **Rule packs** – each ecosystem ships a `LineRule` collection (regex + version gate). Example (Python):

   ```json
   {
     "id": "python/django",
     "rules": [
       { "pattern": "^import re\\.", "version_gate": ">=3.0" },
       ...
     ]
   }
   ```
4. **Line scanning** – walks source files, skips comments, applies regex, checks version gates, records `FileRule`, `ProjectRule`, `LanguageRule`.
5. **Output** – writes one serializable `ScanReport` JSON (fields: `tool`, `version`, `targets`, `languages`, `findings`, `breaking`, `deprecation`, `behaviour_risks`, `estimated_work`, `effort_score`).
6. **Effort scoring** – caps at 100 points; zero‑finding now reports 0 instead of an over‑estimate.

Run locally:

```bash
cd D:\upgraderadar
npm install
npm run build          # tsc -p tsconfig.json
node dist/cli.js scan .
node dist/cli.js rules
```

Or from the website:

```bash
node dist/cli.js scan . --format json --out bumpspan-report.json --fail-on breaking
```

## Supported Ecosystems

| Ecosystem | Languages | Deep Rules | Notes |
|-----------|-----------|------------|-------|
| JavaScript / TypeScript | JS, TS | ✅ | React 17 → 18, Next.js, Vite |
| Python | Django, Pydantic, NumPy, Flask, SQLAlchemy | ✅ | PEP 621 / Poetry / flit |
| Go | Go modules | ✅ | go.mod |
| Rust | Rust | ✅ | Cargo |
| Java | Java | ✅ | Maven / Gradle |
| Ruby | Ruby | ✅ | Bundler / Gemfile |
| PHP | PHP | ✅ | Composer |
| Node (general) | JS, TS | ✅ | Manifest inventory |
| C# / F# / VB | C# | ⚠️ Detection only | No deep rules yet |
| Kotlin | Kotlin | ⚠️ Detection only | No deep rules yet |
| Swift | Swift | ⚠️ Detection only | No deep rules yet |
| Dart | Dart | ⚠️ Detection only | No deep rules yet |
| Elixir | Elixir | ⚠️ Detection only | No deep rules yet |
| Scala | Scala | ⚠️ Detection only | No deep rules yet |
| C / C++ | C, C++ | ⚠️ Detection only | No deep rules yet |
| Lua | Lua | ⚠️ Detection only | No deep rules yet |
| R | R | ⚠️ Detection only | No deep rules yet |
| Perl | Perl | ⚠️ Detection only | No deep rules yet |
| Shell | Bash, Zsh, Sh | ⚠️ Detection only | No deep rules yet |
| PowerShell | PS, BP | ⚠️ Detection only | No deep rules yet |
| SQL | SQL | ⚠️ Detection only | No deep rules yet |
| Zig | Zig | ⚠️ Detection only | No deep rules yet |
| Nim | Nim | ⚠️ Detection only | No deep rules yet |
| Julia | Julia | ⚠️ Detection only | No deep rules yet |
| Clojure | Clojure | ⚠️ Detection only | No deep rules yet |
| Groovy | Groovy | ⚠️ Detection only | No deep rules yet |
| Solidity | Solidity | ⚠️ Detection only | No deep rules yet |

For ecosystems without a deep rule pack, Bumpspan emits a warning such as *"No deep rule pack covers <language> yet…"* and continues to detect file/line issues.

## Quick Start

### Local

```bash
cd D:\upgraderadar
npm install
npm run build
node dist/cli.js scan .
node dist/cli.js rules
```

### Web

```bash
cd D:\upgraderadar/web
npm install
npm run dev      # starts on http://localhost:3200
```

Copy `.env.example` → `.env` and fill in `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`, `SESSION_SECRET`, `PORT=8080`.

### Formats

```bash
node dist/cli.js scan . --format markdown
node dist/cli.js scan . --format json
node dist/cli.js scan . --format pretty
node dist/cli.js scan . --out upgrade-report.md
node dist/cli.js scan . --out rep --fail-on breaking
```

## CLI Reference

```bash
Bumpspan scan [path] [options]
Bumpspan rules [--json]
Bumpspan --version
Bumpspan --help
```

Options include `--to <major>`, `--from <major>`, `--format <fmt>` (pretty|json|markdown), `--out <file>`, `--fail-on any|breaking|deprecation`, `--max-file-size <kb>`, `--max-files <n>`, `--include <glob>`, `--exclude <glob>`, `--no-git`, `--verbose`, `--quiet`.

Example:

```bash
Bumpspan scan . --format markdown --out upgrade-report.md
Bumpspan scan ./packages/app --include "src/**"
```

## Website

- **Landing page**: `https://<NAME>.azurewebsites.net` (free Azure App Service, Node 22 LTS, Basic B1 or Free F1 plan).
- **Rules library**: `/rules` — 60 live rules with language labels.
- **Reports**: `/api/reports/<slug>` and `/r/<slug>` (POST `/api/scans` clones a repo, returns slug).
- **Health**: `GET /api/health` → `{"status":"ok"}`.

The site consumes `ScanReport` JSON via `web/src/lib/report-schema.ts` (accepts `language`, `upgrade.label`, `upgrade.ecosystem`, `targets`, `languages`).

## Scan Report (`ScanReport`)

`ScanReport` is emitted by `dist/cli.js scan … --out <file>`. Key fields:

- `tool`: `"bumpspan"`
- `version`: e.g. `0.1.0`
- `fileRules`, `projectRules`, `languageRules`
- `targets`, `languages`
- `findings`, `breaking`, `deprecation`, `behaviour_risks`
- `estimated_work`, `effort_score`

See `src/types.ts` for the full schema.

## Effort Score

Score is capped at **100**. Zero‑finding estimates now report `0` instead of a guessed minute value.

## Contributing

1. Fork the repository and clone.
2. Install dependencies: `npm install`.
3. Build the scanner: `npm run build` (verifies `tsc -p tsconfig.json`).
4. Run the local scan: `node dist/cli.js scan . --format pretty`.
5. Regenerate the rule feed: `node dist/cli.js rules --json > web/src/content/rules.json` (then rebuild `web`).
6. Update the website references:
   - `web/src/app/api/health/route.ts` service name.
   - `web/src/app/docs/page.tsx` npm commands.
   - `web/src/app/layout.tsx`, `Nav.tsx`, `Footer.tsx`, pages, demo content.
7. Commit and push to `main`.

Adding a new ecosystem:

- Add its manifest parser (e.g., `pyproject.toml` for Poetry, `Cargo.toml` for Rust).
- Write `languageRules` entries keyed by regex and version gate.
- Rebuild and regenerate `rules.json`.

## License

MIT — see `LICENSE` file.

## Acknowledgements

- React 17 → 18 breaking changes (root render API).
- Material-UI v5.0.0 (21,870 files, 54 findings, 19 breaking, 31 deprecation, 4 behaviour, score 191 → capped at 100, 1,380 min, 52 s).
- FastAPI Pydantic 1 → 2 (588 files, 14 breaking in 8 files, 6 deprecations, ~5 h, score 75/100, real file/line hits, e.g. `docs_src/sql_databases/sql_app/schemas.py:20` `orm_mode`).
- Upstream MUI stats above.

---
