import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-[#313131] bg-[#000000]">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-12 sm:px-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Link href="/" className="title-2 text-[#f7f7f5]">UpgradeRadar</Link>
          <p className="caption-2 mt-2 max-w-sm text-[#9b9b9b]">
            Source upgrade findings for developer teams.
          </p>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-6 gap-y-3">
          <Link href="/rules" className="caption-4 text-[#9b9b9b] transition-colors duration-300 hover:text-[#f7f7f5]">Rules</Link>
          <Link href="/docs" className="caption-4 text-[#9b9b9b] transition-colors duration-300 hover:text-[#f7f7f5]">Docs</Link>
          <Link href="/privacy" className="caption-4 text-[#9b9b9b] transition-colors duration-300 hover:text-[#f7f7f5]">Privacy</Link>
          <Link href="/terms" className="caption-4 text-[#9b9b9b] transition-colors duration-300 hover:text-[#f7f7f5]">Terms</Link>
        </nav>
      </div>
    </footer>
  );
}
