import Link from "next/link";


export default function NotFound() {
  return (
    <main id="main-content" className="flex min-h-[70vh] items-center px-6 py-32 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="h-12 w-12 rounded-full border border-[#313131] bg-[#181818]" aria-hidden="true" />
        <p className="code-1 mt-8 text-[#6f6f6f]">404</p>
        <h1 className="heading-2 mt-4 max-w-[680px] hero-heading">That signal could not be found.</h1>
        <p className="body-3 mt-6 max-w-xl text-[#9b9b9b]">
          The report or page may have moved. Return to the homepage or open a sample report.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="button-md flex h-12 items-center gap-2 rounded-lg bg-[#f7f7f5] px-4 text-[#000000]">
            ← Homepage
          </Link>
          <Link href="/r/demo" className="button-md flex h-12 items-center rounded-lg border border-[#313131] px-4 text-[#f7f7f5]">
            Open sample report
          </Link>
        </div>
      </div>
    </main>
  );
}
