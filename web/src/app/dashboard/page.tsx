import type { Metadata } from "next";
import Link from "next/link";
import { getSessionUser, readVisitorId } from "@/lib/auth";
import { listOwnedReports } from "@/lib/reports";
import { formatDate, formatMinutes, formatNumber } from "@/lib/format";
import { ScanForm } from "@/components/ScanForm";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Create public repository scans and review UpgradeRadar reports.",
};

export default async function DashboardPage() {
  const user = await getSessionUser();
  const visitorId = await readVisitorId();
  const reports = await listOwnedReports({ userId: user?.id, visitorId });

  return (
    <main id="main-content" className="min-h-[70vh] px-6 pb-24 pt-32 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-6 border-b border-[#313131] pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="caption-3 text-[#9b9b9b]">UpgradeRadar dashboard</p>
            <h1 className="heading-3 mt-3 text-[#f7f7f5] sm:heading-2">Scan and report</h1>
          </div>
          {user ? (
            <p className="caption-4 text-[#9b9b9b]">Signed in as {user.login}</p>
          ) : (
            <Link href="/login" className="button-sm flex h-10 items-center justify-center rounded-lg border border-[#313131] px-3 text-[#f7f7f5]">
              Sign in with GitHub
            </Link>
          )}
        </div>

        <section className="mt-8 rounded-2xl border border-[#313131] bg-[#181818] p-6 sm:p-8">
          <h2 className="heading-5 text-[#f7f7f5]">Scan a public repository</h2>
          <p className="body-6 mt-3 max-w-2xl text-[#9b9b9b]">
            Paste a public GitHub URL. The temporary checkout is removed after the scan.
          </p>
          <div className="mt-6"><ScanForm /></div>
        </section>

        <section className="mt-12">
          <div className="flex items-end justify-between">
            <div>
              <p className="caption-3 text-[#9b9b9b]">Your reports</p>
              <h2 className="heading-4 mt-3 text-[#f7f7f5]">Recent scans</h2>
            </div>
            <Link href="/r/demo" className="caption-4 text-[#9b9b9b] hover:text-[#f7f7f5]">Open demo →</Link>
          </div>

          {reports.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-[#313131] bg-[#181818] px-6 py-12 text-center">
              <p className="title-2 text-[#f7f7f5]">No reports yet</p>
              <p className="body-6 mt-3 text-[#9b9b9b]">Start with a public repository URL above.</p>
            </div>
          ) : (
            <div className="mt-6 divide-y divide-[#313131] border-y border-[#313131]">
              {reports.map((report) => (
                <Link key={report.slug} href={`/r/${report.slug}`} className="group grid gap-4 py-6 transition-opacity duration-300 hover:opacity-80 md:grid-cols-[1fr_120px_120px_140px]">
                  <div className="min-w-0">
                    <p className="title-3 truncate text-[#f7f7f5]">{report.repoFullName}</p>
                    <p className="caption-5 mt-2 text-[#6f6f6f]">{formatDate(report.generatedAt)} · {report.source}</p>
                  </div>
                  <div>
                    <p className="heading-6 text-[#f7f7f5]">{formatNumber(report.findingsCount)}</p>
                    <p className="caption-5 text-[#6f6f6f]">findings</p>
                  </div>
                  <div>
                    <p className="heading-6 text-[#f0a8a0]">{formatNumber(report.breaking)}</p>
                    <p className="caption-5 text-[#6f6f6f]">breaking</p>
                  </div>
                  <div>
                    <p className="title-3 text-[#f7f7f5]">{formatMinutes(report.estimatedMinutes)}</p>
                    <p className="caption-5 mt-1 text-[#6f6f6f]">effort</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
