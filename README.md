# 🚀 Bumpspan

**Bumpspan** — the span of a version bump. Detects exactly which files and lines break when you upgrade a dependency, across every major ecosystem, estimates the work before you ship, and flags breaking changes, deprecations, and behaviour risks.

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)](https://github.com/Rakshithg6/bumpspan/actions) [![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE) [![Tests](https://img.shields.io/badge/tests-passing-brightgreen)](https://github.com/Rakshithg6/bumpspan/actions)

## 📚 Problem Statement

Upgrading a dependency often introduces hidden breakages across dozens of files. Manual review after each release is error‑prone and slow. Developers need:

- Exact file/line locations of breaking changes.
- An estimated amount of work (hours/minutes).
- A count of breaking spots vs. deprecations vs. behaviour risks.
- Per‑language coverage and missing deep rules.

Bumpspan answers all of these with a single command and a hosted UI.

## 🛠️ How It Works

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

## 📊 Scan Report (`ScanReport`)

`ScanReport` is emitted by `dist/cli.js scan … --out <file>`. Key fields:

- `tool`: `"bumpspan"`
- `version`: e.g. `0.1.0`
- `fileRules`, `projectRules`, `languageRules`
- `targets`, `languages`
- `findings`, `breaking`, `deprecation`, `behaviour_risks`
- `estimated_work`, `effort_score`

See `src/types.ts` for the full schema.

## 📈 Effort Score

Score is capped at **100**. Zero‑finding estimates now report `0` instead of a guessed minute value.

## 🧩 Supported Ecosystems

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

## 🚀 Quick Start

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

## 📦 CLI Reference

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

## 🌐 Website

- **Landing page**: `https://<NAME>.azurewebsites.net` (free Azure App Service, Node 22 LTS, Basic B1 or Free F1 plan).
- **Rules library**: `/rules` — 60 live rules with language labels.
- **Reports**: `/api/reports/<slug>` and `/r/<slug>` (POST `/api/scans` clones a repo, returns slug).
- **Health**: `GET /api/health` → `{"status":"ok"}`.

The site consumes `ScanReport` JSON via `web/src/lib/report-schema.ts` (accepts `language`, `upgrade.label`, `upgrade.ecosystem`, `targets`, `languages`).

## 🧑‍💻 Contributing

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

## 📜 License

MIT — see `LICENSE` file.

## 🙏 Acknowledgements

- React 17 → 18 breaking changes (root render API).
- Material-UI v5.0.0 (21,870 files, 54 findings, 19 breaking, 31 deprecation, 4 behaviour, score 191 → capped at 100, 1,380 min, 52 s).
- FastAPI Pydantic 1 → 2 (588 files, 14 breaking in 8 files, 6 deprecations, ~5 h, score 75/100, real file/line hits, e.g. `docs_src/sql_databases/sql_app/schemas.py:20` `orm_mode`).
- Upstream MUI stats above.