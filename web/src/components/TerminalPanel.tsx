"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CountUp } from "@/components/CountUp";
import { formatMinutes, formatNumber, severityLabel } from "@/lib/format";

interface LiveFinding {
  severity: string;
  file: string;
  line: number;
  title: string;
}

interface LiveScanProgress {
  stage: string;
  repoFullName?: string;
  filesFound?: number;
  filesScanned?: number;
  findings?: number;
  breaking?: number;
  deprecation?: number;
  behavior?: number;
  estimatedMinutes?: number;
  effortScore?: number;
  commit?: string;
  message?: string;
  elapsedMs?: number;
  topFindings?: LiveFinding[];
}

interface TerminalRow {
  id: string;
  label: string;
  color: string;
  meta: string;
  title: string;
}

const SAMPLE_FINDINGS = [
  {
    severity: "Breaking",
    color: "text-[#f0a8a0]",
    file: "examples/create-react-app/src/index.js",
    line: "8",
    title: "ReactDOM.render is replaced by createRoot",
  },
  {
    severity: "Breaking",
    color: "text-[#f0a8a0]",
    file: "examples/ssr/client.js",
    line: "24",
    title: "ReactDOM.hydrate is replaced by hydrateRoot",
  },
  {
    severity: "Deprecation",
    color: "text-[#d8c08a]",
    file: "docs/src/pages/components/autocomplete/Virtualize.tsx",
    line: "59",
    title: "Deprecated React type reference",
  },
];

function severityColor(severity: string): string {
  if (severity === "breaking") return "text-[#f0a8a0]";
  if (severity === "deprecation") return "text-[#d8c08a]";
  if (severity === "behavior") return "text-[#a8c4b8]";
  return "text-[#9b9b9b]";
}

export function TerminalPanel() {
  const [live, setLive] = useState<LiveScanProgress | null>(null);

  // When a scan runs from the form on this page, this panel switches from
  // the sample report to that real scan. Events come from ScanForm.
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<LiveScanProgress>).detail;
      if (detail?.stage) setLive(detail);
    };
    window.addEventListener("bumpspan:scan-progress", handler);
    return () => window.removeEventListener("bumpspan:scan-progress", handler);
  }, []);

  const isLive = live !== null;
  const isDone = live?.stage === "done";
  const isError = live?.stage === "error";
  const repoLabel = live?.repoFullName ?? "repository";
  const title = isLive
    ? isDone && live?.commit
      ? `${repoLabel} @ ${live.commit}`
      : repoLabel
    : "mui/material-ui @ v5.0.0";
  const statusText = isLive
    ? isDone
      ? "Complete"
      : isError
        ? "Stopped"
        : "Scanning"
    : "Scan complete";
  const elapsedSeconds = live?.elapsedMs ? Math.round(live.elapsedMs / 1000) : 0;

  const stats: Array<{ value: ReactNode; label: string }> = isLive
    ? [
        { value: formatNumber(live?.filesScanned ?? 0), label: "files scanned" },
        { value: formatNumber(live?.findings ?? 0), label: "findings" },
        { value: formatNumber(live?.breaking ?? 0), label: "breaking" },
        { value: `${elapsedSeconds}s`, label: "scan time" },
      ]
    : [
        { value: <CountUp value={21870} />, label: "files scanned" },
        { value: <CountUp value={54} />, label: "findings" },
        { value: <CountUp value={19} />, label: "breaking" },
        { value: <CountUp value={52} suffix="s" />, label: "scan time" },
      ];

  let rows: TerminalRow[];
  if (!live) {
    rows = SAMPLE_FINDINGS.map((finding) => ({
      id: finding.file,
      label: finding.severity,
      color: finding.color,
      meta: `${finding.file}:${finding.line}`,
      title: finding.title,
    }));
  } else if (isError) {
    rows = [
      {
        id: "stopped",
        label: "Stopped",
        color: "text-[#f0a8a0]",
        meta: repoLabel,
        title: live.message ?? "The scan stopped before it finished",
      },
    ];
  } else if (isDone) {
    rows = live.topFindings?.length
      ? live.topFindings.map((finding, index) => ({
          id: `${finding.file}:${finding.line}:${index}`,
          label: severityLabel(finding.severity),
          color: severityColor(finding.severity),
          meta: `${finding.file}:${finding.line}`,
          title: finding.title,
        }))
      : [
          {
            id: "complete",
            label: "Complete",
            color: "text-[#a8c4b8]",
            meta: repoLabel,
            title: "No migration findings in the scanned files",
          },
        ];
  } else if (live.stage === "metadata" || live.stage === "cloning") {
    rows = [
      {
        id: "discover",
        label: "Discover",
        color: "text-[#a8c4b8]",
        meta: repoLabel,
        title:
          live.stage === "cloning"
            ? "Cloning the public repository"
            : "Fetching repository metadata",
      },
      {
        id: "parse",
        label: "Parse",
        color: "text-[#6f6f6f]",
        meta: "source files",
        title: "Waiting for the repository",
      },
      {
        id: "match",
        label: "Match",
        color: "text-[#6f6f6f]",
        meta: "rule library",
        title: "Waiting for source files",
      },
    ];
  } else {
    rows = [
      {
        id: "discover",
        label: "Discover",
        color: "text-[#a8c4b8]",
        meta: repoLabel,
        title: live.filesFound
          ? `Found ${formatNumber(live.filesFound)} source files`
          : "Reading source and dependency manifests",
      },
      {
        id: "parse",
        label: "Parse",
        color: "text-[#d8c08a]",
        meta: `${formatNumber(live.filesScanned ?? 0)} of ${formatNumber(live.filesFound ?? 0)} files`,
        title:
          live.stage === "discovered"
            ? "Reading source and dependency manifests"
            : `Scanning ${formatNumber(live.filesScanned ?? 0)} of ${formatNumber(live.filesFound ?? 0)} files`,
      },
      {
        id: "match",
        label: "Match",
        color: "text-[#f0a8a0]",
        meta: "rule library",
        title: `${formatNumber(live.findings ?? 0)} findings so far · ${formatNumber(live.breaking ?? 0)} breaking`,
      },
    ];
  }

  const estimatedMinutes = live?.estimatedMinutes ?? 0;
  const effortScore = live?.effortScore ?? 0;

  return (
    <div
      aria-busy={isLive && !isDone && !isError}
      className="relative overflow-hidden rounded-2xl border border-[#313131] bg-[#181818] transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#6f6f6f]"
    >
      <span className="scan-sweep" aria-hidden="true" />
      <div className="flex items-center justify-between border-b border-[#313131] px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex shrink-0 gap-1.5" aria-hidden="true">
            <span className="h-2 w-2 rounded-full bg-[#313131]" />
            <span className="h-2 w-2 rounded-full bg-[#313131]" />
            <span className="h-2 w-2 rounded-full bg-[#313131]" />
          </div>
          <span className="code-2 truncate text-[#9b9b9b]">{title}</span>
        </div>
        <span className="ml-4 flex shrink-0 items-center gap-2 caption-5 text-[#6f6f6f]">
          <span
            className="pulse-dot h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: isError ? "#f0a8a0" : "#a8c4b8" }}
            aria-hidden="true"
          />
          <span className={isLive ? undefined : "hidden sm:inline"}>{statusText}</span>
          <span className="caret hidden h-3 sm:inline-block" aria-hidden="true" />
        </span>
      </div>

      <div className="grid lg:grid-cols-[1fr_280px]">
        <div className="border-b border-[#313131] lg:border-b-0 lg:border-r">
          <div className="grid grid-cols-2 border-b border-[#313131] sm:grid-cols-4">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="border-r border-[#313131] px-4 py-4 last:border-r-0 [&:nth-child(2)]:border-r-0 sm:[&:nth-child(2)]:border-r sm:last:border-r-0"
              >
                <p className="heading-5 text-[#f7f7f5]">{stat.value}</p>
                <p className="caption-5 mt-1 text-[#6f6f6f]">{stat.label}</p>
              </div>
            ))}
          </div>
          <div className="divide-y divide-[#313131]">
            {rows.map((row) => (
              <div
                key={row.id}
                className={
                  isLive
                    ? "grid gap-2 px-4 py-3 transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-80 sm:grid-cols-[1fr_auto] sm:px-6"
                    : "scan-row grid gap-2 px-4 py-3 transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:opacity-80 sm:grid-cols-[1fr_auto] sm:px-6"
                }
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`caption-4 shrink-0 ${row.color}`}>{row.label}</span>
                    <span className="code-2 truncate text-[#6f6f6f]">{row.meta}</span>
                  </div>
                  <p className="body-5 mt-1 truncate text-[#f7f7f5]">{row.title}</p>
                </div>
                <span className="hidden self-center caption-5 text-[#6f6f6f] sm:block" aria-hidden="true">
                  →
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6">
          <p className="caption-5 text-[#6f6f6f]">Estimated effort</p>
          <p className="heading-3 mt-2 text-[#f7f7f5]">
            {isLive ? formatMinutes(estimatedMinutes) : "23 hr"}
          </p>
          <p className="caption-4 mt-1 text-[#9b9b9b]">
            {isLive ? `${formatNumber(estimatedMinutes)} minutes` : "1,380 minutes"}
          </p>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#313131]">
            {isLive ? (
              <div
                className="h-full w-full origin-left rounded-full bg-[#f7f7f5] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ transform: `scaleX(${effortScore / 100})` }}
              />
            ) : (
              <div className="risk-fill h-full w-full max-w-full rounded-full bg-[#f7f7f5]" />
            )}
          </div>
          <div className="mt-3 flex justify-between caption-5 text-[#6f6f6f]">
            <span>Risk {isLive ? effortScore : 100}</span>
            <span>/ 100</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#313131] pt-4">
            <div>
              <p className="title-4 text-[#d8c08a]">
                {isLive ? formatNumber(live?.deprecation ?? 0) : "31"}
              </p>
              <p className="caption-5 text-[#6f6f6f]">deprecations</p>
            </div>
            <div>
              <p className="title-4 text-[#a8c4b8]">
                {isLive ? formatNumber(live?.behavior ?? 0) : "4"}
              </p>
              <p className="caption-5 text-[#6f6f6f]">behavior</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
