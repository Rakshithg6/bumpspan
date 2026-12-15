"use client";

import { useEffect, useRef, useState } from "react";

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
  const ref = useRef<HTMLDivElement>(null);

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
    if (!started) return;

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
  }, [started]);

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Scan pipeline"
      className="mt-6 w-full max-w-[680px] text-left"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="code-2 text-[#6f6f6f]">scan pipeline</span>
        <span className="code-2 text-[#6f6f6f]">
          {String(active + 1).padStart(2, "0")} / 04
        </span>
      </div>

      <div className="mt-2 h-px w-full overflow-hidden bg-[#313131]">
        <div
          className="pipeline-progress h-px w-full bg-[#a8c4b8]"
          style={{ transform: `scaleX(${(active + 1) / stages.length})` }}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stages.map((stage, index) => {
          const isActive = index === active;
          const isDone = index < active;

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
        <span className="truncate">{stages[active].log}</span>
        <span className="caret shrink-0 text-[#9b9b9b]" aria-hidden="true" />
      </div>
    </div>
  );
}
