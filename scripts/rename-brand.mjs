// One-off rename: UpgradeRadar -> Bumpspan for user facing text.
// Keeps the on-disk project path and the vendored dependency id untouched.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const files = execFileSync("git", ["ls-files"], { encoding: "utf8" })
  .split(/\r?\n/)
  .filter(Boolean)
  .filter((f) => /\.(ts|tsx|md|json|css)$/.test(f))
  .filter((f) => !f.startsWith("web/vendor/"))
  .filter((f) => !f.endsWith("package-lock.json"));

// Substrings that must survive the rename unchanged.
const PROTECT = [
  "D:\\upgraderadar", // real folder on this machine
  'from "upgraderadar"', // vendored package specifier
  'import("upgraderadar")',
  '"upgraderadar", "typescript"', // next.config serverExternalPackages
  '"upgraderadar": "file:./vendor/upgraderadar"', // dependency entry
  "vendor/upgraderadar", // vendor folder path
];

const changed = [];
for (const file of files) {
  const source = readFileSync(file, "utf8");
  let text = source;
  const slots = [];
  for (const p of PROTECT) {
    const token = `\u0000${slots.length}\u0000`;
    if (text.includes(p)) {
      slots.push(p);
      text = text.split(p).join(token);
    }
  }
  text = text.replace(/UpgradeRadar/g, "Bumpspan").replace(/upgraderadar/g, "bumpspan");
  slots.forEach((p, i) => {
    text = text.split(`\u0000${i}\u0000`).join(p);
  });
  if (text !== source) {
    writeFileSync(file, text, "utf8");
    changed.push(file);
  }
}
console.log(`changed ${changed.length} files`);
for (const c of changed) console.log("  " + c);
