"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, GithubLogoIcon } from "@phosphor-icons/react";

type ScanStage = "metadata" | "cloning" | "discovered" | "scanning" | "done" | "error";

interface ScanProgress {
  stage: ScanStage;
  repoFullName?: string;
  filesFound?: number;
  filesScanned?: number;
  findings?: number;
  slug?: string;
  path?: string;
  message?: string;
}

export function ScanForm({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startedAtRef = useRef(0);

  useEffect(() => {
    if (!loading) return;
    const interval = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAtRef.current);
    }, 250);
    return () => window.clearInterval(interval);
  }, [loading]);

  // Mirror live progress to the pipeline trace on the same page, if present.
  useEffect(() => {
    if (!loading && progress?.stage !== "done") return;
    window.dispatchEvent(
      new CustomEvent("bumpspan:scan-progress", {
        detail: { ...(progress ?? { stage: "metadata" as ScanStage }), elapsedMs },
      }),
    );
  }, [loading, progress, elapsedMs]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!/^https?:\/\/github\.com\/[^/]+\/[^/]+\/?$/.test(url.trim())) {
      setError("Enter a URL like https://github.com/owner/repository");
      return;
    }

    startedAtRef.current = Date.now();
    setElapsedMs(0);
    setProgress({ stage: "metadata" });
    setLoading(true);

    const source = new EventSource(
      `/api/scans/stream?url=${encodeURIComponent(url.trim())}`,
    );
    let finished = false;

    source.onmessage = (message) => {
      let data: ScanProgress;
      try {
        data = JSON.parse(message.data) as ScanProgress;
      } catch {
        return;
      }
      setProgress(data);
      if (data.stage === "done" && data.path) {
        finished = true;
        source.close();
        setLoading(false);
        router.push(data.path);
      } else if (data.stage === "error") {
        finished = true;
        source.close();
        setError(data.message || "The repository could not be scanned.");
        setLoading(false);
      }
    };

    source.onerror = () => {
      source.close();
      if (!finished) {
        // The stream never connected or dropped mid scan. Show guidance
        // instead of the raw browser message ("Failed to fetch").
        setError(
          "Could not reach the scanner server. If you run the site locally, check the dev server is still running, then try again.",
        );
        setLoading(false);
      }
    };
  }

  const stageText = (() => {
    if (!progress) return "Fetching repository metadata";
    switch (progress.stage) {
      case "cloning":
        return progress.repoFullName
          ? `Cloning ${progress.repoFullName}`
          : "Cloning the public repository";
      case "discovered":
        return `Found ${progress.filesFound ?? 0} source files`;
      case "scanning":
        return `Scanning ${progress.filesScanned ?? 0} of ${progress.filesFound ?? 0} files · ${progress.findings ?? 0} findings so far`;
      case "done":
        return "Writing the report";
      default:
        return progress.repoFullName
          ? `Fetching metadata for ${progress.repoFullName}`
          : "Fetching repository metadata";
    }
  })();

  const scannedFraction =
    progress?.filesFound && progress.filesFound > 0
      ? Math.min(1, (progress.filesScanned ?? 0) / progress.filesFound)
      : null;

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
            {scannedFraction !== null ? (
              <div
                className="h-full w-full origin-left rounded-full bg-[#a8c4b8] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ transform: `scaleX(${scannedFraction})` }}
              />
            ) : (
              <div className="scan-progress h-full w-1/3 rounded-full bg-[#a8c4b8]" />
            )}
          </div>
          <p className="code-2 mt-2 flex items-center gap-2 text-[#9b9b9b]" aria-live="polite">
            <span className="text-[#a8c4b8]" aria-hidden="true">›</span>
            <span className="min-w-0 flex-1 truncate">{stageText}</span>
            <span className="shrink-0">{Math.round(elapsedMs / 1000)}s</span>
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
