"use client";

import { useEffect, useRef, useState } from "react";

interface LiveScanProgress {
  stage: string;
  repoFullName?: string;
  filesFound?: number;
  filesScanned?: number;
  findings?: number;
  breaking?: number;
  elapsedMs?: number;
}

export function PipelineTrace({ rulesCount }: { rulesCount: number }) {
  const stages = [
  {
    label: "Discover",
    detail: "21,870 files",
    color: "#a8c4b8",
    log: "walking the source tree",
  },
  {
    label: "Parse",
    detail: "AST and manifests",
    color: "#d8c08a",
    log: "reading source and dependency manifests",
  },
  {
    label: "Match",
    detail: `${rulesCount} live rules`,
    color: "#f0a8a0",
    log: "matching the rule library",
  },
  {
    label: "Report",
    detail: "JSON and Markdown",
    color: "#9dc4d8",
    log: "writing the ScanReport",
  },
];

  const [active, setActive] = useState(0);
  const [started, setStarted] = useState(false);
  const [live, setLive] = useState<LiveScanProgress | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  // When a scan runs from the form on this page, show that real scan here
  // instead of the sample loop. Events come from ScanForm.
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<LiveScanProgress>).detail;
      if (detail?.stage) setLive(detail);
    };
    window.addEventListener("bumpspan:scan-progress", handler);
    return () => window.removeEventListener("bumpspan:scan-progress", handler);
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setActive(stages.length - 1);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        setStarted(true);
        observer.disconnect();
      },
      { threshold: 0.4 },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!started || live) return;

    let index = 0;
    let timeout = 0;

    const advance = () => {
      index = (index + 1) % stages.length;
      setActive(index);
      timeout = window.setTimeout(
        advance,
        index === stages.length - 1 ? 3200 : 1700,
      );
    };

    timeout = window.setTimeout(advance, 1700);
    return () => window.clearTimeout(timeout);
  }, [started, live]);

  const liveActiveIndex =
    live === null
      ? null
      : live.stage === "metadata" || live.stage === "cloning"
        ? 0
        : live.stage === "discovered"
          ? 1
          : live.stage === "done"
            ? 3
            : 2;

  const displayStages = live
    ? [
        {
          label: "Discover",
          detail: live.repoFullName ?? "repository",
          color: "#a8c4b8",
          log:
            live.stage === "cloning"
              ? "cloning the public repository"
              : "fetching repository metadata",
        },
        {
          label: "Parse",
          detail: live.filesFound
            ? `${live.filesScanned ?? 0} of ${live.filesFound} files`
            : "reading source and manifests",
          color: "#d8c08a",
          log: live.filesFound
            ? `found ${live.filesFound} source files`
            : "reading source and dependency manifests",
        },
        {
          label: "Match",
          detail:
            live.breaking !== undefined
              ? `${live.findings ?? 0} findings · ${live.breaking} breaking so far`
              : `${live.findings ?? 0} findings so far`,
          color: "#f0a8a0",
          log: "matching the rule library",
        },
        {
          label: "Report",
          detail: live.elapsedMs ? `${Math.round(live.elapsedMs / 1000)}s elapsed` : "JSON on completion",
          color: "#9dc4d8",
          log: "writing the ScanReport",
        },
      ]
    : stages;

  const displayActive = liveActiveIndex ?? active;

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Scan pipeline"
      className="mt-6 w-full max-w-[680px] text-left"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="signal-bars" aria-hidden="true">
            <span className="signal-bar" />
            <span className="signal-bar" />
            <span className="signal-bar" />
            <span className="signal-bar" />
          </span>
          <span className="code-2 text-[#6f6f6f]">scan pipeline</span>
        </div>
        <span className="code-2 text-[#6f6f6f]">
          {String(displayActive + 1).padStart(2, "0")} / 04
        </span>
      </div>

      <div className="mt-2 h-px w-full overflow-hidden bg-[#313131]">
        <div
          className="pipeline-progress h-px w-full bg-[#a8c4b8]"
          style={{ transform: `scaleX(${(displayActive + 1) / displayStages.length})` }}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {displayStages.map((stage, index) => {
          const isActive = index === displayActive;
          const isDone = index < displayActive;

          return (
            <div
              key={stage.label}
              className="rounded-lg border px-3 py-3 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                borderColor: isActive ? stage.color : "#313131",
                backgroundColor: isActive ? "#1f1f1f" : "rgba(24, 24, 24, 0.6)",
              }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-1.5 w-1.5 rounded-full transition-opacity duration-300"
                  style={{
                    backgroundColor: stage.color,
                    opacity: isActive ? 1 : isDone ? 0.8 : 0.35,
                  }}
                  aria-hidden="true"
                />
                <span className="caption-5 text-[#6f6f6f]">{stage.label}</span>
                <span
                  className="ml-auto code-2 text-[#6f6f6f]"
                  aria-hidden="true"
                >
                  {isActive ? "run" : isDone ? "ok" : "..."}
                </span>
              </div>
              <p className="code-2 mt-2 truncate text-[#d5d5d0]">
                {stage.detail}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex min-h-[1rem] items-center gap-2 code-2 text-[#9b9b9b]">
        <span className="text-[#a8c4b8]" aria-hidden="true">
          ›
        </span>
        <span className="truncate">{displayStages[displayActive].log}</span>
        <span className="caret shrink-0 text-[#9b9b9b]" aria-hidden="true" />
      </div>
    </div>
  );
}
