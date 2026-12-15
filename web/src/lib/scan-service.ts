import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { scan } from "upgraderadar";
import type { ScanReport } from "upgraderadar";
import { normalizeRepoUrl } from "@/lib/repo-url";

const execFileAsync = promisify(execFile);

const MAX_REPO_KB = 300_000;
const MAX_FILES = 3_000;
const CLONE_TIMEOUT_MS = 120_000;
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
  sizeKb: number;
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
    size?: number;
    private?: boolean;
  };

  if (data.private) {
    throw new ScanServiceError(
      "That repository is private. The hosted scan only reads public repositories.",
      400,
      "repo_private",
    );
  }
  if ((data.size ?? 0) > MAX_REPO_KB) {
    throw new ScanServiceError(
      "That repository is too large for the hosted scan. Run the CLI locally to scan it without a limit.",
      413,
      "repo_too_large",
    );
  }
  if (!data.default_branch) {
    throw new ScanServiceError(
      "That repository has no default branch, so there is nothing to scan.",
      400,
      "repo_empty",
    );
  }

  return {
    fullName: data.full_name ?? `${owner}/${repo}`,
    defaultBranch: data.default_branch,
    sizeKb: data.size ?? 0,
  };
}

export interface HostedScanResult {
  report: ScanReport;
  repoFullName: string;
}

export async function scanPublicRepo(input: string): Promise<HostedScanResult> {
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
    workdir = await mkdtemp(path.join(tmpdir(), "bumpspan-"));

    try {
      await execFileAsync(
        "git",
        [
          "clone",
          "--depth",
          "1",
          "--single-branch",
          "--branch",
          meta.defaultBranch,
          "--no-tags",
          `${target.url}.git`,
          workdir,
        ],
        {
          timeout: CLONE_TIMEOUT_MS,
          maxBuffer: 16 * 1024 * 1024,
          windowsHide: true,
          env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
        },
      );
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "ENOENT") {
        throw new ScanServiceError(
          "The hosted scanner is unavailable because git is not installed on this server. Run the CLI locally instead.",
          503,
          "git_missing",
        );
      }
      throw new ScanServiceError(
        "The repository could not be cloned. It may have moved, or the clone took too long.",
        502,
        "clone_failed",
      );
    }

    await new Promise((resolve) => setImmediate(resolve));

    // No from/to majors here on purpose: the scanner detects the declared
    // versions from the manifests, exactly like the CLI. Hardcoding 17 to 18
    // made every hosted report claim a React 17 upgrade.
    const report = scan({
      root: workdir,
      maxFiles: MAX_FILES,
      maxFileBytes: 512 * 1024,
      gitMetadata: true,
    });

    report.repo.root = ".";
    report.repo.name = meta.fullName;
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
