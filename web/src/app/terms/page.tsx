import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms",
  description: "Terms for using UpgradeRadar scans, reports, and APIs.",
};

export default function TermsPage() {
  return (
    <main id="main-content" className="mx-auto min-h-[70vh] max-w-3xl px-6 py-32 sm:px-8">
      <p className="caption-3 text-[#9b9b9b]">Legal</p>
      <h1 className="heading-2 mt-4 hero-heading">Terms</h1>
      <div className="mt-12 space-y-8 body-3 text-[#9b9b9b]">
        <section>
          <h2 className="heading-6 text-[#f7f7f5]">Use of findings</h2>
          <p className="mt-3">UpgradeRadar findings are static analysis guidance, not a guarantee that every change is complete or that omitted code is compatible.</p>
        </section>
        <section>
          <h2 className="heading-6 text-[#f7f7f5]">Repository authorization</h2>
          <p className="mt-3">Use only repositories you have permission to scan. Public hosted scans must point to public GitHub repositories.</p>
        </section>
        <section>
          <h2 className="heading-6 text-[#f7f7f5]">No source upload</h2>
          <p className="mt-3">The hosted scanner clones public source to a temporary local directory. Report uploads accept ScanReport JSON only.</p>
        </section>
        <section>
          <h2 className="heading-6 text-[#f7f7f5]">Availability</h2>
          <p className="mt-3">Local previews and hosted demo limits can change. Validate important migrations in your own test environment before deployment.</p>
        </section>
      </div>
    </main>
  );
}
