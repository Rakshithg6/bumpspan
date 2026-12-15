# Bumpspan — vendored scanner build

This folder is a compiled copy of the Bumpspan scanner consumed by the website
via `"upgraderadar": "file:./vendor/upgraderadar"` in `web/package.json`.
The package id stays `upgraderadar` on purpose: renaming it would require
touching every import and the Next.js `serverExternalPackages` config for no
functional gain.

Source of truth: repository root (`src/`, `package.json` name `bumpspan`).
Rebuild with `npm run build` at the root, then copy `dist/` here.
