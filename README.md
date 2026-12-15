# Bumpspan

Bumpspan scans a repository, finds the exact files and lines that break when you upgrade a dependency, and estimates the work before you ship. It runs as a command line tool and as a hosted website.

Supported upgrade paths today:

- JavaScript and TypeScript, including React 17 to 18
- Python: Django, Pydantic, NumPy, Flask, SQLAlchemy
- Go, Rust, PHP, Ruby, Java
- Manifest inventory for npm, pip, Poetry, flit, Pipfile, Go modules, Cargo, Composer, Bundler, Maven, Gradle, NuGet, pub, Swift Package Manager, and Mix
- Detection and file counts for C#, Kotlin, Swift, Dart, Elixir, Scala, C and C++, Lua, and more

The rule library is data driven. Adding an ecosystem means adding a manifest parser and a rule table, not rewriting the engine.

## Layout

```
src/                 scanner engine, rule packs, CLI
test/                scanner and report tests
web/                 Next.js website
web/vendor/          compiled scanner used by the website
.github/workflows/   Azure deployment
```

## Run the scanner

```powershell
cd D:\upgraderadar
npm install
npm run build
node dist/cli.js scan .
node dist/cli.js rules
```

Other formats:

```powershell
node dist/cli.js scan . --format markdown
node dist/cli.js scan . --format json
```

## Run the website

```powershell
cd D:\upgraderadar\web
npm install
npm run dev
```

The site starts on `http://localhost:3200`. Copy `.env.example` to `.env` first and fill in the values you need.

## Tests

```powershell
cd D:\upgraderadar
npm test
```

## Deploy

Read [web/DEPLOY-AZURE.md](web/DEPLOY-AZURE.md). It starts from zero and assumes no Azure experience.

## Notes

- Reports contain only real scan data. There are no invented versions, testimonials, or customers.
- Never commit `web/.env`, the Prisma database, or the Azure publish profile.
