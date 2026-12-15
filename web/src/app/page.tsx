import { ScanForm } from "@/components/ScanForm";
import { Reveal } from "@/components/Reveal";
import { TaglineReveal } from "@/components/TaglineReveal";
import { TerminalPanel } from "@/components/TerminalPanel";
import { PipelineTrace } from "@/components/PipelineTrace";
import { TypeLine } from "@/components/TypeLine";
import { ruleCount } from "@/lib/rules";

const benefits = [
  {
    mark: "01",
    title: "Exact locations",
    text: "Every finding names the repository path, line, column, and the surrounding code, so nobody has to hunt for the change.",
  },
  {
    mark: "02",
    title: "A plan you can size",
    text: "Effort minutes, a risk score, and file totals turn a vague upgrade into a sequenced list your team can review.",
  },
  {
    mark: "03",
    title: "Fixes with context",
    text: "Before and after code, the reason behind the change, and a documentation link sit beside every finding.",
  },
];

const steps = [
  {
    number: "1",
    title: "Point it at source",
    text: "Paste a public GitHub URL, or run the CLI against a local checkout.",
  },
  {
    number: "2",
    title: "Read the report",
    text: "Filter by severity, category, or file. Inspect the snippet and the suggested fix.",
  },
  {
    number: "3",
    title: "Ship in order",
    text: "Clear breaking changes first, then deprecations, then behavior checks.",
  },
];

const questions = [
  ["Does the hosted scan support private repositories?", "Not in this preview. The hosted demo reads public GitHub repositories only. Use the CLI to scan local or private source without uploading it."],
  ["Is the report the same as the CLI output?", "Yes. The website and GitHub Action consume the scanner's ScanReport JSON contract."],
  ["Does Bumpspan store source code?", "The hosted scan creates a temporary checkout, scans it, and removes it after the report is produced."],
  ["Is there a file limit on the hosted scan?", "No. The hosted scan reads every supported source file in the repository, the same as the CLI. Very large repositories take longer, and the live progress shows where the scan is up to."],
  ["Can I upload JSON instead?", "Yes. Reports created from the CLI JSON contract can be posted to the report API and opened in the report explorer."],
  ["Does it perform automatic fixes?", "It identifies autofixable findings where supported and shows manual fixes for every rule. It does not rewrite your source during a hosted scan."],
  ["Which upgrades does it target?", "The live library covers React 17 to 18 plus Django, Pydantic, NumPy, Flask, SQLAlchemy, Express, Spring Boot, Rails, PHP 8, Rust, and Go upgrade paths. Every ecosystem shares the same report contract."],
  ["Can I use it in CI?", "The CLI supports JSON output and fail on thresholds. GitHub Action integration is planned around the same report contract."],
];

export default function HomePage() {
  return (
    <main id="main-content">
      <section id="scan" className="relative overflow-hidden px-6 pb-12 pt-24 sm:px-8 sm:pb-16 sm:pt-32">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="hero-grid absolute inset-0" />
          <div className="absolute left-1/2 top-[19rem] -translate-x-1/2">
            <span className="radar-ring h-[22rem] w-[22rem]" />
            <span className="radar-ring h-[32rem] w-[32rem]" />
            <span className="radar-ring h-[44rem] w-[44rem]" />
            <span className="orbit-ring h-[26rem] w-[26rem]" />
          </div>
          <span className="data-pulse bg-[#a8c4b8]" style={{ top: "16%", animationDelay: "-2s", animationDuration: "11s" }} />
          <span className="data-pulse bg-[#d8c08a]" style={{ top: "38%", animationDelay: "-6s", animationDuration: "14s" }} />
          <span className="data-pulse bg-[#9b9b9b]" style={{ top: "58%", animationDelay: "-4s", animationDuration: "12s" }} />
          <span className="data-pulse bg-[#a8c4b8]" style={{ top: "78%", animationDelay: "-9s", animationDuration: "16s" }} />
          <span className="data-pulse bg-[#a8c4b8]" style={{ top: "90%", animationDelay: "-1s", animationDuration: "10s" }} />
        </div>

        <div className="relative mx-auto max-w-7xl">
          <div className="flex flex-col items-center text-center">
            <div className="hero-rise flex w-fit items-center gap-2 rounded-full border border-[#313131] bg-[#181818]/80 px-3 py-2 backdrop-blur-sm">
              <span className="pulse-dot h-2 w-2 rounded-full bg-[#a8c4b8]" aria-hidden="true" />
              <span className="caption-3 text-[#9b9b9b]">Source intelligence · {ruleCount} live rules</span>
            </div>

            <h1 className="heading-4 sm:heading-1 hero-heading hero-rise mt-6 max-w-[680px]">
              Know what breaks.<br />Upgrade with confidence.
            </h1>

            <p className="body-2 sm:body-3 hero-rise mt-6 max-w-[680px] text-[#b2b2ac]" style={{ animationDelay: "80ms" }}>
              Bumpspan maps breaking APIs, removed packages, deprecated calls, and behavior changes across JavaScript, Python, Go, Rust, Java, Ruby, and PHP to exact files and lines, then estimates the work before your team ships.
            </p>

            <div className="hero-rise mt-8 w-full max-w-[680px]" style={{ animationDelay: "140ms" }}>
              <ScanForm />
            </div>

            <div className="hero-rise w-full max-w-[680px]" style={{ animationDelay: "200ms" }}>
              <PipelineTrace rulesCount={ruleCount} />
            </div>
          </div>

          <Reveal className="mx-auto mt-6 max-w-6xl sm:mt-8">
            <TerminalPanel />
          </Reveal>

          <div className="mx-auto mt-6 flex max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-2 caption-5 text-[#6f6f6f]">
            <span>APIs</span>
            <span aria-hidden="true">·</span>
            <span>Types</span>
            <span aria-hidden="true">·</span>
            <span>Server rendering</span>
            <span aria-hidden="true">·</span>
            <span>Testing</span>
            <span aria-hidden="true">·</span>
            <span>Package compatibility</span>
          </div>
        </div>
      </section>

      <Reveal className="mx-auto max-w-7xl px-6 sm:px-8">
        <TaglineReveal text="Every upgrade change should have a file, a line, and a next step." />
      </Reveal>

      <section className="px-6 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-7xl">
          <Reveal>
            <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-end">
              <div>
                <p className="caption-3 text-[#9b9b9b]">What you get</p>
                <h2 className="heading-3 sm:heading-2 mt-3 max-w-[680px] text-[#f7f7f5]">One scan. A concrete migration.</h2>
              </div>
              <p className="body-6 max-w-[360px] text-[#9b9b9b] lg:justify-self-end">
                The scanner uses the TypeScript compiler, not regular expressions. Every finding points at a real node in your source.
              </p>
            </div>
          </Reveal>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {benefits.map((benefit) => (
              <Reveal key={benefit.title} className="h-full">
                <article className="group h-full rounded-2xl border border-[#313131] bg-[#181818] p-6 transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-[#6f6f6f] active:scale-[0.98]">
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#272727] code-2 text-[#f7f7f5]">{benefit.mark}</span>
                    <span className="caption-5 text-[#6f6f6f] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1" aria-hidden="true">→</span>
                  </div>
                  <h3 className="heading-6 mt-6 text-[#f7f7f5]">{benefit.title}</h3>
                  <p className="body-6 mt-3 text-[#9b9b9b]">{benefit.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[#313131] px-6 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-7xl">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="caption-3 text-[#9b9b9b]">How it works</p>
                <h2 className="heading-3 sm:heading-2 mt-3 max-w-[680px] text-[#f7f7f5]">No guessing in the upgrade.</h2>
              </div>
              <code className="code-2 rounded-lg border border-[#313131] bg-[#181818] px-3 py-2 text-[#9b9b9b]">
                <TypeLine text="npx bumpspan scan . --fail-on breaking" />
              </code>
            </div>
          </Reveal>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {steps.map((step) => (
              <Reveal key={step.number}>
                <article className="group rounded-2xl border border-[#313131] bg-[#181818] p-6 transition-colors duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#6f6f6f]">
                  <span className="code-1 text-[#6f6f6f] transition-colors duration-300 group-hover:text-[#a8c4b8]">0{step.number}</span>
                  <h3 className="heading-6 mt-4 text-[#f7f7f5]">{step.title}</h3>
                  <p className="body-6 mt-3 text-[#9b9b9b]">{step.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[320px_1fr] lg:gap-12">
          <Reveal>
            <div className="lg:sticky lg:top-28">
              <p className="caption-3 text-[#9b9b9b]">Frequently asked</p>
              <h2 className="heading-3 sm:heading-2 mt-3 text-[#f7f7f5]">Questions before a scan</h2>
              <p className="body-6 mt-4 max-w-[300px] text-[#9b9b9b]">
                The demo is public source only. Everything else runs on your machine.
              </p>
            </div>
          </Reveal>
          <Reveal>
            <div className="divide-y divide-[#313131] border-y border-[#313131]">
              {questions.map(([question, answer]) => (
                <details key={question} className="group py-4">
                  <summary className="title-3 flex cursor-pointer list-none items-center justify-between gap-6 text-[#f7f7f5]">
                    {question}
                    <span className="caption-3 shrink-0 text-[#6f6f6f] transition-transform duration-300 group-open:rotate-45" aria-hidden="true">＋</span>
                  </summary>
                  <p className="faq-answer body-6 mt-3 max-w-2xl text-[#9b9b9b]">{answer}</p>
                </details>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="px-6 pb-16 sm:px-8 sm:pb-20">
        <Reveal>
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-2xl border border-[#313131] bg-[#181818] px-6 py-10 text-center sm:px-10 sm:py-12">
            <span className="scan-sweep" aria-hidden="true" />
            <div className="mx-auto max-w-[600px]">
              <h2 className="heading-3 text-[#f7f7f5]">Know what breaks. Upgrade with confidence.</h2>
              <p className="body-3 mt-3 text-[#9b9b9b]">Start with a public repository. The report stays open and shareable by slug.</p>
              <div className="mt-6"><ScanForm compact /></div>
            </div>
          </div>
        </Reveal>
      </section>
    </main>
  );
}
