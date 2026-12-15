import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How UpgradeRadar handles repository scans, report data, cookies, and account sessions.",
};

export default function PrivacyPage() {
  return (
    <main id="main-content" className="mx-auto min-h-[70vh] max-w-3xl px-6 py-32 sm:px-8">
      <p className="caption-3 text-[#9b9b9b]">Legal</p>
      <h1 className="heading-2 mt-4 hero-heading">Privacy policy</h1>
      <div className="mt-12 space-y-8 body-3 text-[#9b9b9b]">
        <section>
          <h2 className="heading-6 text-[#f7f7f5]">Repository scans</h2>
          <p className="mt-3">Public repository scans use a temporary local checkout. That checkout is removed after the scan. We store report metadata and findings, not a retained source checkout.</p>
        </section>
        <section>
          <h2 className="heading-6 text-[#f7f7f5]">Anonymous reports</h2>
          <p className="mt-3">An anonymous visitor cookie can associate reports with the browser that created them. You can delete browser cookies at any time.</p>
        </section>
        <section>
          <h2 className="heading-6 text-[#f7f7f5]">GitHub sign in</h2>
          <p className="mt-3">When enabled, GitHub OAuth stores your GitHub profile ID, login, name, email, and avatar for account association. The session is stored locally and expires after 30 days.</p>
        </section>
        <section>
          <h2 className="heading-6 text-[#f7f7f5]">Data control</h2>
          <p className="mt-3">Do not submit secrets or credentials. Report findings are shareable by slug when a report is public or unlisted; anyone with an unlisted slug can open it.</p>
        </section>
      </div>
    </main>
  );
}
