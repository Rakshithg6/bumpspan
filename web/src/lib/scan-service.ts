import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { extract } from "tar";
import type { ScanProgressEvent, ScanReport } from "upgraderadar";
import { normalizeRepoUrl, type RepoTarget } from "@/lib/repo-url";

// The hosted scan has no coverage limits: no repository size cap, no file
// count cap, and no per file size cap. The timeouts below are server safety
// bounds only, set far beyond what a real download or scan needs, so a stuck
// process cannot hold a scan slot forever.
// On serverless hosts (Vercel) the platform kills the whole invocation at
// the route maxDuration (300s), so the download budget stays inside that: a
// too large repository then fails with a download error instead of being
// cut off mid stream by the platform.
const DOWNLOAD_TIMEOUT_MS = process.env.VERCEL ? 240_000 : 1_800_000;
const MAX_CONCURRENT = 2;

let activeScans = 0;

export class ScanServiceError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "ScanServiceError";
    this.status = status;
    this.code = code;
  }
}

interface GitHubRepoMeta {
  fullName: string;
  defaultBranch: string;
  commitSha?: string;
}

async function fetchRepoMeta(
  owner: string,
  repo: string,
): Promise<GitHubRepoMeta> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "Bumpspan",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  let response: Response;
  try {
    response = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ScanServiceError(
      "GitHub did not answer in time. Try again in a moment.",
      504,
      "github_unreachable",
    );
  }

  if (response.status === 404) {
    throw new ScanServiceError(
      "That repository is not public. The hosted scan only reads public repositories.",
      404,
      "repo_not_found",
    );
  }
  if (response.status === 403 || response.status === 429) {
    throw new ScanServiceError(
      "GitHub is rate limiting scans right now. Try again in a few minutes, or run the CLI locally.",
      429,
      "github_rate_limited",
    );
  }
  if (!response.ok) {
    throw new ScanServiceError(
      "GitHub could not describe that repository. Check the URL and try again.",
      502,
      "github_error",
    );
  }

  const data = (await response.json()) as {
    full_name?: string;
    default_branch?: string;
    private?: boolean;
  };

  if (data.private) {
    throw new ScanServiceError(
      "That repository is private. The hosted scan only reads public repositories.",
      400,
      "repo_private",
    );
  }
  if (!data.default_branch) {
    throw new ScanServiceError(
      "That repository has no default branch, so there is nothing to scan.",
      400,
      "repo_empty",
    );
  }

  // Best effort only: the tarball snapshot carries no .git directory, so the
  // branch tip sha from the API is how the report keeps its commit label.
  // A slow or rate limited answer here must never fail an otherwise good scan.
  let commitSha: string | undefined;
  try {
    const commitResponse = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/commits/${encodeURIComponent(data.default_branch)}`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(5_000) },
    );
    if (commitResponse.ok) {
      const commitData = (await commitResponse.json()) as { sha?: string };
      if (typeof commitData.sha === "string" && commitData.sha.length > 0) {
        commitSha = commitData.sha;
      }
    }
  } catch {
    commitSha = undefined;
  }

  return {
    fullName: data.full_name ?? `${owner}/${repo}`,
    defaultBranch: data.default_branch,
    commitSha,
  };
}

export interface HostedScanResult {
  report: ScanReport;
  repoFullName: string;
}

export type HostedScanStage = "metadata" | "cloning" | "discovered" | "scanning";

export interface HostedScanEvent {
  stage: HostedScanStage;
  repoFullName?: string;
  filesFound?: number;
  filesScanned?: number;
  findings?: number;
  breaking?: number;
  deprecation?: number;
  behavior?: number;
  estimatedMinutes?: number;
  effortScore?: number;
}

export type HostedScanListener = (event: HostedScanEvent) => void;

// Same serverless budget as the download above: the child must end before
// the platform ends the invocation, so the timeout path can report honestly.
const SCAN_CHILD_TIMEOUT_MS = process.env.VERCEL ? 270_000 : 3_600_000;

// The scanner runs in a child process so its synchronous loop never blocks
// the web server. Progress arrives as NDJSON lines on stdout; the final
// REPORT line carries the full ScanReport JSON.
const SCAN_CHILD_SCRIPT = `
const entry = process.env.BUMPSPAN_SCAN_ENTRY;
const payload = JSON.parse(process.env.BUMPSPAN_SCAN_PAYLOAD);
const mod = await import(entry);
const report = mod.scan({
  root: payload.root,
  maxFiles: payload.maxFiles,
  maxFileBytes: payload.maxFileBytes,
  gitMetadata: false,
  onProgress: (event) => {
    process.stdout.write("PROGRESS " + JSON.stringify(event) + "\\n");
  },
});
process.stdout.write("REPORT " + JSON.stringify(report) + "\\n");
`;

function scannerEntryPath(): string {
  const candidates = [
    path.join(process.cwd(), "vendor", "upgraderadar", "dist", "index.js"),
    path.join(process.cwd(), "web", "vendor", "upgraderadar", "dist", "index.js"),
    // Serverless output tracing places external packages under node_modules.
    path.join(process.cwd(), "node_modules", "upgraderadar", "dist", "index.js"),
  ];
  for (const candidate of candidates) {
    // Tracing stays out of this runtime path; next.config includes the
    // vendored scanner dist in the API routes explicitly.
    if (existsSync(/*turbopackIgnore: true*/ candidate)) return candidate;
  }
  throw new ScanServiceError(
    "The hosted scanner is unavailable on this server. Run the CLI locally instead.",
    503,
    "scanner_unavailable",
  );
}

function runScannerChild(root: string, onEvent?: HostedScanListener): Promise<ScanReport> {
  return new Promise((resolve, reject) => {
    const entry = scannerEntryPath();
    const child = spawn(process.execPath, ["--input-type=module", "-e", SCAN_CHILD_SCRIPT], {
      env: {
        ...process.env,
        BUMPSPAN_SCAN_ENTRY: pathToFileURL(entry).href,
        BUMPSPAN_SCAN_PAYLOAD: JSON.stringify({
          root,
          // No file count or file size limits on the hosted scan.
          maxFileBytes: Number.MAX_SAFE_INTEGER,
        }),
      },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });

    let buffer = "";
    let report: ScanReport | null = null;
    let stderrTail = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, SCAN_CHILD_TIMEOUT_MS);

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      buffer += chunk;
      let index = buffer.indexOf("\n");
      while (index >= 0) {
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 1);
        if (line.startsWith("PROGRESS ")) {
          try {
            const event = JSON.parse(line.slice("PROGRESS ".length)) as ScanProgressEvent;
            onEvent?.({
              stage: event.stage,
              filesFound: event.filesFound,
              filesScanned: event.filesScanned,
              findings: event.findings,
              breaking: event.breaking,
              deprecation: event.deprecation,
              behavior: event.behavior,
              estimatedMinutes: event.estimatedMinutes,
              effortScore: event.effortScore,
            });
          } catch {
            // Ignore a malformed progress line; the scan itself continues.
          }
        } else if (line.startsWith("REPORT ")) {
          try {
            report = JSON.parse(line.slice("REPORT ".length)) as ScanReport;
          } catch {
            // Fall through: close handler rejects when no report arrived.
          }
        }
        index = buffer.indexOf("\n");
      }
    });

    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      stderrTail = (stderrTail + chunk).slice(-2000);
    });

    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", () => {
      clearTimeout(timer);
      if (report) {
        resolve(report);
        return;
      }
      if (timedOut) {
        reject(
          new ScanServiceError(
            "This repository is too large for the hosted scanner's time limit. Run the CLI locally for a complete scan of it.",
            422,
            "scan_timeout",
          ),
        );
        return;
      }
      reject(new Error(stderrTail.trim().slice(-500) || "scanner child exited without a report"));
    });
  });
}

// The snapshot comes from GitHub's tarball endpoint instead of `git clone`.
// Azure's Node container (and many minimal Node hosts) ships no git binary,
// which made every hosted scan fail there; a tarball needs only fetch plus
// the tar package. The archive holds one top level folder, stripped here so
// the workdir itself becomes the repository root, exactly like a clone
// checked out into an existing empty directory.
async function downloadRepoSnapshot(
  target: RepoTarget,
  meta: GitHubRepoMeta,
  workdir: string,
): Promise<void> {
  const failure = () =>
    new ScanServiceError(
      "The repository could not be downloaded. It may have moved, or the download took too long.",
      502,
      "clone_failed",
    );

  const branchPath = meta.defaultBranch.split("/").map(encodeURIComponent).join("/");
  let response: Response;
  try {
    response = await fetch(
      `https://codeload.github.com/${target.owner}/${target.repo}/tar.gz/refs/heads/${branchPath}`,
      {
        headers: { "User-Agent": "Bumpspan" },
        cache: "no-store",
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      },
    );
  } catch {
    throw failure();
  }

  if (!response.ok || !response.body) {
    throw failure();
  }

  try {
    await extract({ input: response.body, cwd: workdir, strip: 1 });
  } catch {
    throw failure();
  }
}

export async function scanPublicRepo(
  input: string,
  onEvent?: HostedScanListener,
): Promise<HostedScanResult> {
  const target = normalizeRepoUrl(input);
  if (!target) {
    throw new ScanServiceError(
      "Enter a public repository URL in the form https://github.com/owner/repo.",
      400,
      "invalid_repo_url",
    );
  }

  if (activeScans >= MAX_CONCURRENT) {
    throw new ScanServiceError(
      "The scanner is busy with two other repositories. Try again in a minute.",
      429,
      "scanner_busy",
    );
  }

  activeScans += 1;
  let workdir: string | null = null;

  try {
    const meta = await fetchRepoMeta(target.owner, target.repo);
    onEvent?.({ stage: "metadata", repoFullName: meta.fullName });
    workdir = await mkdtemp(path.join(tmpdir(), "bumpspan-"));
    onEvent?.({ stage: "cloning", repoFullName: meta.fullName });

    await downloadRepoSnapshot(target, meta, workdir);

    await new Promise((resolve) => setImmediate(resolve));

    // No from/to majors here on purpose: the scanner detects the declared
    // versions from the manifests, exactly like the CLI. Hardcoding 17 to 18
    // made every hosted report claim a React 17 upgrade. The scan itself
    // runs in a child process and streams real progress through onEvent. The
    // tarball snapshot has no .git directory, so gitMetadata stays off in the
    // child and branch/commit are filled from the GitHub API values above.
    // Serverless (Vercel): run in-process via a normal traced import. The
    // child-process entry path depends on filesystem tracing of the vendored
    // dist plus its typescript dependency, which serverless bundles do not
    // reliably include (ERR_MODULE_NOT_FOUND in production). The child
    // process stays on long-running hosts (Azure, local) so a synchronous
    // scan never blocks the web server there.
    let report: ScanReport;
    if (process.env.VERCEL) {
      const scanner = await import("upgraderadar");
      report = scanner.scan({
        root: workdir,
        maxFileBytes: Number.MAX_SAFE_INTEGER,
        gitMetadata: false,
        onProgress: (event) => {
          onEvent?.({
            stage: event.stage,
            filesFound: event.filesFound,
            filesScanned: event.filesScanned,
            findings: event.findings,
            breaking: event.breaking,
            deprecation: event.deprecation,
            behavior: event.behavior,
            estimatedMinutes: event.estimatedMinutes,
            effortScore: event.effortScore,
          });
        },
      });
    } else {
      report = await runScannerChild(workdir, onEvent);
    }

    report.repo.root = ".";
    report.repo.name = meta.fullName;
    report.repo.branch = meta.defaultBranch;
    if (meta.commitSha) {
      report.repo.commit = meta.commitSha.slice(0, 7);
    }
    report.repo.filesSkipped = report.repo.filesSkipped;
    if (report.repo.filesScanned === 0) {
      throw new ScanServiceError(
        "The scan found no source files in any supported language in that repository.",
        422,
        "no_source",
      );
    }

    return { report, repoFullName: meta.fullName };
  } finally {
    activeScans -= 1;
    if (workdir) {
      await rm(workdir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {
        // Temporary worktrees are best effort cleanup.
      });
    }
  }
}
