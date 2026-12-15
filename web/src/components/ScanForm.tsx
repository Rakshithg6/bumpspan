"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, GithubLogoIcon } from "@phosphor-icons/react";

const phases = [
  "Fetching repository metadata",
  "Cloning the public repository",
  "Parsing source with TypeScript",
  "Matching the rule library",
  "Writing the report",
];

export function ScanForm({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!loading) {
      setPhase(0);
      return;
    }

    const interval = window.setInterval(() => {
      setPhase((current) => Math.min(current + 1, phases.length - 1));
    }, 2400);

    return () => window.clearInterval(interval);
  }, [loading]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!/^https?:\/\/github\.com\/[^/]+\/[^/]+\/?$/.test(url.trim())) {
      setError("Enter a URL like https://github.com/owner/repository");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = (await response.json()) as { path?: string; error?: string };
      if (!response.ok || !data.path) {
        throw new Error(data.error || "The repository could not be scanned.");
      }
      router.push(data.path);
    } catch (caught) {
      // A TypeError from fetch means the request never reached the server.
      // Show guidance instead of the raw browser message ("Failed to fetch").
      const message =
        caught instanceof TypeError
          ? "Could not reach the scanner server. If you run the site locally, check the dev server is still running, then try again."
          : caught instanceof Error
            ? caught.message
            : "The repository could not be scanned.";
      setError(message);
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-busy={loading}
      className={compact ? "w-full" : "w-full max-w-[680px]"}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="sr-only" htmlFor={compact ? "repo-url-compact" : "repo-url"}>Public GitHub repository URL</label>
        <div className="relative min-w-0 flex-1">
          <GithubLogoIcon
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#9b9b9b]"
            aria-hidden="true"
          />
          <input
            id={compact ? "repo-url-compact" : "repo-url"}
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="github.com/owner/repository"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${compact ? "scan-error-compact" : "scan-error"}` : undefined}
            className="body-3 h-12 w-full rounded-lg border border-[#313131] bg-[#181818] pl-12 pr-4 text-[#f7f7f5] placeholder:text-[#6f6f6f] transition-colors duration-300 hover:border-[#6f6f6f] focus:border-[#f7f7f5]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="button-md group flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-[#f7f7f5] px-6 text-[#000000] transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-white active:scale-[0.98] disabled:cursor-wait disabled:opacity-60 sm:w-auto"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              Scanning
              <span className="flex items-center gap-1" aria-hidden="true">
                {[0, 1, 2].map((dot) => (
                  <span
                    key={dot}
                    className="scan-dot h-1 w-1 rounded-full bg-[#000000]"
                    style={{ animationDelay: `${dot * 140}ms` }}
                  />
                ))}
              </span>
            </span>
          ) : (
            <>
              Scan repository
              <ArrowRightIcon
                size={18}
                aria-hidden="true"
                className="transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5"
              />
            </>
          )}
        </button>
      </div>

      {loading ? (
        <div className="mt-3">
          <div className="h-0.5 w-full overflow-hidden rounded-full bg-[#313131]">
            <div className="scan-progress h-full w-1/3 rounded-full bg-[#a8c4b8]" />
          </div>
          <p className="code-2 mt-2 flex items-center gap-2 text-[#9b9b9b]" aria-live="polite">
            <span className="text-[#a8c4b8]" aria-hidden="true">›</span>
            <span className="truncate">{phases[phase]}</span>
            <span className="caret shrink-0" aria-hidden="true" />
          </p>
        </div>
      ) : error ? (
        <p id={compact ? "scan-error-compact" : "scan-error"} role="alert" className="body-6 mt-3 text-[#f0a8a0]">
          {error}
        </p>
      ) : (
        <p className="caption-5 mt-3 text-[#6f6f6f]">Public repositories only. No account required.</p>
      )}
    </form>
  );
}
