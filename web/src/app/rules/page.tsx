import type { Metadata } from "next";
import Link from "next/link";
import { allRules, categoryLabels, languageLabels, ruleCount } from "@/lib/rules";

export const metadata: Metadata = {
  title: "Rule library",
  description: "Browse the UpgradeRadar scanner rule library and its source categories.",
};

export default function RulesPage() {
  return (
    <main id="main-content" className="min-h-[70vh] px-6 pb-24 pt-32 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-6 border-b border-[#313131] pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="caption-3 text-[#9b9b9b]">Scanner rule library</p>
            <h1 className="heading-3 mt-3 text-[#f7f7f5] sm:heading-2">{ruleCount} live rules</h1>
            <p className="body-6 mt-4 max-w-2xl text-[#9b9b9b]">
              Rules for JavaScript and TypeScript upgrade paths, plus Django, Pydantic, NumPy, Flask, SQLAlchemy, Express, Spring Boot, Rails, PHP, Go, and Rust. Every rule returns an exact source location, severity, effort, and fix preview. Manifests for C#, Kotlin, Swift, Dart, Elixir, Scala, C/C++, Lua, and more are inventoried even before a deep rule pack lands.
            </p>
          </div>
          <Link href="/dashboard" className="button-md flex h-12 items-center justify-center rounded-lg bg-[#f7f7f5] px-5 text-[#000000]">
            Scan a repository
          </Link>
        </div>

        <div className="mt-8 divide-y divide-[#313131] border-y border-[#313131]">
          {allRules.map((rule) => (
            <article key={rule.id} className="grid gap-4 py-6 md:grid-cols-[180px_1fr_120px]">
              <div>
                <p className={rule.severity === "breaking" ? "caption-3 text-[#f0a8a0]" : rule.severity === "deprecation" ? "caption-3 text-[#d8c08a]" : "caption-3 text-[#a8c4b8]"}>
                  {rule.severity}
                </p>
                <p className="caption-5 mt-2 text-[#6f6f6f]">{categoryLabels[rule.category]} · {rule.confidence}</p>
              </div>
              <div>
                <h2 className="title-2 text-[#f7f7f5]">{rule.title}</h2>
                <p className="body-6 mt-2 max-w-3xl text-[#9b9b9b]">{rule.summary}</p>
              </div>
              <div className="md:text-right">
                <p className="title-4 text-[#f7f7f5]">{rule.effortMinutes} min</p>
                <p className="caption-5 mt-1 text-[#6f6f6f]">
                  {rule.language ? `${languageLabels[rule.language] ?? rule.language} · ${rule.package}` : rule.package}
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
