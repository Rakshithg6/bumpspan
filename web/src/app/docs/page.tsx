import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Documentation",
  description: "Run UpgradeRadar locally, emit JSON, Markdown, or terminal reports, and use it in CI.",
};

export default function DocsPage() {
  return (
    <main id="main-content" className="min-h-[70vh] px-6 pb-24 pt-32 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="border-b border-[#313131] pb-8">
          <p className="caption-3 text-[#9b9b9b]">Documentation</p>
          <h1 className="heading-3 mt-3 text-[#f7f7f5] sm:heading-2">Scan locally. Keep control.</h1>
          <p className="body-6 mt-4 max-w-2xl text-[#9b9b9b]">
            UpgradeRadar reads source on your machine. JavaScript and TypeScript use compiler nodes for exact locations; every other language is matched against a version gated rule table. All of it emits one serializable ScanReport.
          </p>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <nav className="divide-y divide-[#313131] border-y border-[#313131]" aria-label="Documentation sections">
              {[["#install", "Install"], ["#scan", "Run a scan"], ["#output", "Report output"], ["#ci", "CI usage"]].map(([href, label]) => (
                <a key={href} href={href} className="block py-4 caption-4 text-[#9b9b9b] transition-colors hover:text-[#f7f7f5]">{label}</a>
              ))}
            </nav>
          </aside>

          <div className="divide-y divide-[#313131] border-t border-[#313131]">
            <section id="install" className="py-8">
              <p className="caption-3 text-[#a8c4b8]">01</p>
              <h2 className="heading-5 mt-3 text-[#f7f7f5]">Install</h2>
              <pre className="code-2 mt-4 overflow-x-auto rounded-lg border border-[#313131] bg-[#181818] p-4 text-[#d5d5d0]"><code>{`npm install -g upgraderadar
upgraderadar --version`}</code></pre>
            </section>

            <section id="scan" className="py-8">
              <p className="caption-3 text-[#d8c08a]">02</p>
              <h2 className="heading-5 mt-3 text-[#f7f7f5]">Run a scan</h2>
              <pre className="code-2 mt-4 overflow-x-auto rounded-lg border border-[#313131] bg-[#181818] p-4 text-[#d5d5d0]"><code>{`upgraderadar scan . --verbose
upgraderadar scan ./packages/app --include "src/**" --exclude "**/*.test.tsx"`}</code></pre>
              <p className="body-6 mt-4 text-[#9b9b9b]">Use <code className="code-2 text-[#d5d5d0]">--to</code> and <code className="code-2 text-[#d5d5d0]">--from</code> to set major versions when the target or source package cannot be detected.</p>
            </section>

            <section id="output" className="py-8">
              <p className="caption-3 text-[#9dc4d8]">03</p>
              <h2 className="heading-5 mt-3 text-[#f7f7f5]">Report output</h2>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
                {["pretty", "markdown", "json"].map((format) => (
                  <pre key={format} className="code-2 overflow-x-auto rounded-lg border border-[#313131] bg-[#181818] p-4 text-[#d5d5d0]"><code>{`--format ${format}\n--out report.${format === "json" ? "json" : format === "markdown" ? "md" : "txt"}`}</code></pre>
                ))}
              </div>
            </section>

            <section id="ci" className="py-8">
              <p className="caption-3 text-[#f0a8a0]">04</p>
              <h2 className="heading-5 mt-3 text-[#f7f7f5]">CI usage</h2>
              <pre className="code-2 mt-4 overflow-x-auto rounded-lg border border-[#313131] bg-[#181818] p-4 text-[#d5d5d0]"><code>{`upgraderadar scan . --format json --out upgraderadar-report.json --fail-on breaking`}</code></pre>
              <p className="body-6 mt-4 text-[#9b9b9b]">Fail levels are <code className="code-2 text-[#d5d5d0]">none</code>, <code className="code-2 text-[#d5d5d0]">any</code>, <code className="code-2 text-[#d5d5d0]">breaking</code>, and <code className="code-2 text-[#d5d5d0]">deprecation</code>.</p>
            </section>
          </div>
        </div>

        <div className="mt-12 rounded-2xl border border-[#313131] bg-[#181818] p-6 sm:p-8">
          <h2 className="heading-5 text-[#f7f7f5]">Want a hosted report?</h2>
          <p className="body-6 mt-3 text-[#9b9b9b]">Paste a public GitHub URL. The temporary checkout is removed after scanning.</p>
          <Link href="/dashboard" className="caption-4 mt-5 inline-block text-[#f7f7f5]">Open dashboard →</Link>
        </div>
      </div>
    </main>
  );
}
