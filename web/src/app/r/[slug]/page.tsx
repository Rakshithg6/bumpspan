import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser, readVisitorId } from "@/lib/auth";
import { getReportView } from "@/lib/reports";
import { formatMinutes, formatNumber, severityLabel } from "@/lib/format";
import { CountUp } from "@/components/CountUp";

export async function generateMetadata(
  context: { params: Promise<{ slug: string }> },
): Promise<Metadata> {
  const { slug } = await context.params;
  const user = await getSessionUser();
  const visitorId = await readVisitorId();
  const view = await getReportView(slug, { userId: user?.id, visitorId });
  if (!view) return { title: "Report not found" };
  return {
    title: `${view.meta.repoFullName} upgrade report`,
    description: `${formatNumber(view.meta.findingsCount)} findings across ${formatNumber(view.meta.filesScanned)} files. ${formatNumber(view.meta.breaking)} breaking changes.`,
  };
}

export default async function ReportPage(
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const user = await getSessionUser();
  const visitorId = await readVisitorId();
  const view = await getReportView(slug, { userId: user?.id, visitorId });
  if (!view) notFound();

  const { report, meta, statuses } = view;
  const languages = report.languages ?? [];
  const languageNames = languages.map((language) => language.name);
  const targets = report.targets ?? [];

  return (
    <main id="main-content" className="min-h-[70vh] px-6 pb-24 pt-32 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-6 border-b border-[#313131] pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Link href="/dashboard" className="caption-4 text-[#9b9b9b] transition-colors duration-300 hover:text-[#f7f7f5]">
              ← Dashboard
            </Link>
            <p className="caption-3 mt-6 text-[#9b9b9b]">Upgrade report</p>
            <h1 className="heading-3 mt-3 break-words text-[#f7f7f5] sm:heading-2">{meta.repoFullName}</h1>
            <p className="code-2 mt-3 text-[#6f6f6f]">
              {report.upgrade.label ??
                `${report.upgrade.package.charAt(0).toUpperCase()}${report.upgrade.package.slice(1)} ${report.upgrade.fromMajor ?? "?"} → ${report.upgrade.toMajor}`}
              {languageNames.length > 0 ? ` · ${languageNames.join(" · ")}` : ""}
              {meta.commit ? ` · ${meta.commit.slice(0, 12)}` : ""}
            </p>
          </div>
          <a
            href={`/api/reports/${slug}?format=download`}
            className="button-md flex h-12 items-center justify-center rounded-lg border border-[#313131] px-4 text-[#f7f7f5]"
          >
            Download JSON
          </a>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-5">
          {[
            { label: "Files scanned", value: meta.filesScanned, text: null },
            { label: "Findings", value: meta.findingsCount, text: null },
            { label: "Breaking", value: meta.breaking, text: null },
            { label: "Deprecations", value: meta.deprecation, text: null },
            { label: "Estimated effort", value: null, text: formatMinutes(meta.estimatedMinutes) },
          ].map((stat) => (
            <div key={stat.label} className="rounded-lg border border-[#313131] bg-[#181818] p-4">
              <p className="heading-5 text-[#f7f7f5]">
                {stat.value === null ? stat.text : <CountUp value={stat.value} />}
              </p>
              <p className="caption-5 mt-2 text-[#6f6f6f]">{stat.label}</p>
            </div>
          ))}
        </div>

        {report.warnings.length > 0 ? (
          <aside className="mt-8 rounded-lg border border-[#313131] bg-[#181818] p-4">
            <p className="body-4 text-[#d8c08a]">Scan warnings</p>
            <ul className="mt-3 space-y-2">
              {report.warnings.map((warning) => (
                <li key={warning} className="body-6 text-[#9b9b9b]">{warning}</li>
              ))}
            </ul>
          </aside>
        ) : null}

        {languages.length > 0 || targets.length > 0 ? (
          <section className="mt-12 grid gap-10 lg:grid-cols-2">
            {languages.length > 0 ? (
              <div>
                <h2 className="heading-4 text-[#f7f7f5]">Languages scanned</h2>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {languages.map((language) => (
                    <div key={language.id} className="rounded-lg border border-[#313131] bg-[#181818] p-4">
                      <p className="heading-6 text-[#f7f7f5]">{language.name}</p>
                      <p className="caption-5 mt-2 text-[#6f6f6f]">
                        {formatNumber(language.files)} {language.files === 1 ? "file" : "files"} scanned ·{" "}
                        {formatNumber(language.findings)} {language.findings === 1 ? "finding" : "findings"}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {targets.length > 0 ? (
              <div>
                <h2 className="heading-4 text-[#f7f7f5]">Upgrade targets</h2>
                <div className="mt-6 divide-y divide-[#313131] rounded-lg border border-[#313131] bg-[#181818]">
                  {targets.map((target) => (
                    <div key={`${target.ecosystem}:${target.package}:${target.label}`} className="p-4">
                      <p className="heading-6 text-[#f7f7f5]">{target.label}</p>
                      <p className="caption-5 mt-2 text-[#6f6f6f]">
                        {target.package} · {target.ecosystem}
                        {target.fromVersion ? ` · ${target.fromVersion} → ${target.toVersion}` : ` · ${target.toVersion}`}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        <section className="mt-12">
          <div className="flex items-center justify-between">
            <h2 className="heading-4 text-[#f7f7f5]">Findings</h2>
            <p className="caption-5 text-[#6f6f6f]">{formatNumber(report.findings.length)} total</p>
          </div>

          {report.findings.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-[#313131] bg-[#181818] px-6 py-12 text-center">
              <p className="heading-6 text-[#f7f7f5]">No findings</p>
              <p className="body-6 mt-3 text-[#9b9b9b]">
                This report contains no migration findings. The sections above show what was scanned and which versions were checked.
              </p>
            </div>
          ) : (
            <div className="mt-6 divide-y divide-[#313131] border-y border-[#313131]">
              {report.findings.map((finding) => (
                <article key={finding.id} className="py-6">
                  <div className="grid gap-4 lg:grid-cols-[180px_1fr]">
                    <div>
                      <p className={
                        finding.severity === "breaking"
                          ? "caption-3 text-[#f0a8a0]"
                          : finding.severity === "deprecation"
                            ? "caption-3 text-[#d8c08a]"
                            : "caption-3 text-[#a8c4b8]"
                      }>
                        {severityLabel(finding.severity)}
                      </p>
                      <p className="code-2 mt-2 break-all text-[#6f6f6f]">{finding.file}:{finding.line}:{finding.column}</p>
                      <p className="caption-5 mt-3 text-[#6f6f6f]">{formatMinutes(finding.effortMinutes)} · {finding.category}</p>
                      {statuses[finding.id] ? (
                        <p className="caption-5 mt-2 text-[#9b9b9b]">Status: {statuses[finding.id]}</p>
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <h3 className="title-2 text-[#f7f7f5]">{finding.ruleTitle}</h3>
                      <p className="body-6 mt-3 text-[#9b9b9b]">{finding.message}</p>
                      {finding.snippet ? (
                        <pre className="code-2 mt-4 overflow-x-auto rounded-lg border border-[#313131] bg-[#131209] p-4 text-[#d5d5d0]">
                          <code>{finding.snippet}</code>
                        </pre>
                      ) : null}
                      {finding.fix.description ? (
                        <div className="mt-4 rounded-lg border border-[#313131] p-4">
                          <p className="caption-4 text-[#f7f7f5]">Fix</p>
                          <p className="body-6 mt-2 text-[#9b9b9b]">{finding.fix.description}</p>
                        </div>
                      ) : null}
                      {finding.docsUrl ? (
                        <a href={finding.docsUrl} target="_blank" rel="noreferrer" className="caption-4 mt-4 inline-block text-[#9b9b9b] hover:text-[#f7f7f5]">
                          Documentation →
                        </a>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
