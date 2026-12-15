# Bumpspan

**Bumpspan** — the span of a version bump. Detects exactly which files and lines break when you upgrade a dependency, across every major ecosystem, estimates the work before you ship, and flags breaking changes, deprecations, and behaviour risks.

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)](https://github.com/Rakshithg6/bumpspan/actions) [![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE) [![Tests](https://img.shields.io/badge/tests-passing-brightgreen)](https://github.com/Rakshithg6/bumpspan/actions) [![Node](https://img.shields.io/badge/node-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org) [![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org) [![Next.js](https://img.shields.io/badge/Next.js-14-000000?logo=next.js&logoColor=white)](https://nextjs.org) [![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io)

## About

Bumpspan is a **multi‑language upgrade scanner** built for developers who ship code daily. It was created to solve a single problem: knowing the exact blast radius of a dependency upgrade before you merge the PR.

- **Single source of truth**: the scanner is the engine; the website consumes its `ScanReport` JSON.
- **Polyglot by design**: one engine, data‑driven rule packs for 7 ecosystems with deep rules, plus detection‑only inventory for 20+ more.
- **No invented data**: every finding is real. No fake testimonials, no guessed versions, no marketing fluff.
- **Open source first**: MIT licensed, contribution friendly, runs locally or on the free Azure tier.

## Problem Statement

Upgrading a dependency often introduces hidden breakages across dozens of files. Manual review after each release is error‑prone and slow. Developers need:

- Exact file/line locations of breaking changes.
- An estimated amount of work (hours/minutes).
- A count of breaking spots vs. deprecations vs. behaviour risks.
- Per‑language coverage and missing deep rules.

Bumpspan answers all of these with a single command and a hosted UI.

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
6. **Effort scoring** – caps at **100** points; zero‑finding now reports `0` instead of an over‑estimate.

Run locally:

```bash
cd D:\upgraderadar
npm install
npm run build
node dist/cli.js scan .
node dist/cli.js rules
```

Or from the website:

```bash
node dist/cli.js scan . --format json --out bumpspan-report.json --fail-on breaking
```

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

## Supported Ecosystems

| Ecosystem | Languages | Deep Rules | Badges |
|-----------|-----------|------------|--------|
| JavaScript / TypeScript | JS, TS | ✅ | ![JS](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black) ![TS](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) |
| Python | Django, Pydantic, NumPy, Flask, SQLAlchemy | ✅ | ![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white) |
| Go | Go modules | ✅ | ![Go](https://img.shields.io/badge/Go-00ADD8?logo=go&logoColor=white) |
| Rust | Rust | ✅ | ![Rust](https://img.shields.io/badge/Rust-000000?logo=rust&logoColor=white) |
| Java | Java | ✅ | ![Java](https://img.shields.io/badge/Java-ED8B00?logo=openjdk&logoColor=white) |
| Ruby | Ruby | ✅ | ![Ruby](https://img.shields.io/badge/Ruby-CC342D?logo=ruby&logoColor=white) |
| PHP | PHP | ✅ | ![PHP](https://img.shields.io/badge/PHP-777BB4?logo=php&logoColor=white) |
| C# / F# / VB | C# | ⚠️ Detection only | ![C#](https://img.shields.io/badge/C%23-239120?logo=csharp&logoColor=white) |
| Kotlin | Kotlin | ⚠️ Detection only | ![Kotlin](https://img.shields.io/badge/Kotlin-0095D5?logo=kotlin&logoColor=white) |
| Swift | Swift | ⚠️ Detection only | ![Swift](https://img.shields.io/badge/Swift-FA7343?logo=swift&logoColor=white) |
| Dart | Dart | ⚠️ Detection only | ![Dart](https://img.shields.io/badge/Dart-0175C2?logo=dart&logoColor=white) |
| Elixir | Elixir | ⚠️ Detection only | ![Elixir](https://img.shields.io/badge/Elixir-4B275F?logo=elixir&logoColor=white) |
| Scala | Scala | ⚠️ Detection only | ![Scala](https://img.shields.io/badge/Scala-DC322F?logo=scala&logoColor=white) |
| C / C++ | C, C++ | ⚠️ Detection only | ![C](https://img.shields.io/badge/C-A8B9CC?logo=c&logoColor=black) ![C++](https://img.shields.io/badge/C%2B%2B-00599C?logo=cplusplus&logoColor=white) |
| Lua | Lua | ⚠️ Detection only | ![Lua](https://img.shields.io/badge/Lua-2C2D72?logo=lua&logoColor=white) |
| R | R | ⚠️ Detection only | ![R](https://img.shields.io/badge/R-276DC3?logo=r&logoColor=white) |
| Shell | Bash, Zsh, Sh | ⚠️ Detection only | ![Shell](https://img.shields.io/badge/Shell-4EAA25?logo=gnubash&logoColor=white) |
| PowerShell | PS, BP | ⚠️ Detection only | ![PowerShell](https://img.shields.io/badge/PowerShell-5391FE?logo=powershell&logoColor=white) |
| SQL | SQL | ⚠️ Detection only | ![SQL](https://img.shields.io/badge/SQL-4479A1?logo=postgresql&logoColor=white) |
| Zig | Zig | ⚠️ Detection only | ![Zig](https://img.shields.io/badge/Zig-F7A41D?logo=zig&logoColor=black) |
| Nim | Nim | ⚠️ Detection only | ![Nim](https://img.shields.io/badge/Nim-FF6B35?logo=nim&logoColor=white) |
| Julia | Julia | ⚠️ Detection only | ![Julia](https://img.shields.io/badge/Julia-9558B2?logo=julia&logoColor=white) |
| Clojure | Clojure | ⚠️ Detection only | ![Clojure](https://img.shields.io/badge/Clojure-5881D8?logo=clojure&logoColor=white) |
| Groovy | Groovy | ⚠️ Detection only | ![Groovy](https://img.shields.io/badge/Groovy-4298B8?logo=groovy&logoColor=white) |
| Solidity | Solidity | ⚠️ Detection only | ![Solidity](https://img.shields.io/badge/Solidity-363636?logo=solidity&logoColor=white) |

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
cd D:\upgraderadar\web
npm install
npm run dev      # starts on http://localhost:3200
```

Copy `.env.example` → `.env` and fill in `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`, `SESSION_SECRET`, `PORT=8080`.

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

## Contributing

1. Fork the repository and clone.
2. Install dependencies: `npm install`.
3. Build the scanner: `npm run build` (verifies `tsc -p tsconfig.json`).
4. Run the local scan: `node dist/cli.js scan . --format pretty`.
5. Regenerate the rule feed: `node dist/cli.js rules --json > web/src/content/rules.json` (then rebuild `web`).
6. Update website references:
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