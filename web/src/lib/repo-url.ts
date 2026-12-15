export interface RepoTarget {
  owner: string;
  repo: string;
  fullName: string;
  url: string;
}

const ownerPattern = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const repoPattern = /^[A-Za-z0-9._-]{1,100}$/;

export function normalizeRepoUrl(input: string): RepoTarget | null {
  const value = input.trim();
  if (!value || value.length > 300) return null;

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (parsed.hostname !== "github.com" && parsed.hostname !== "www.github.com") return null;
  if (parsed.search || parsed.hash) return null;

  const parts = parsed.pathname.split("/").filter(Boolean);
  if (parts.length !== 2) return null;

  const owner = parts[0];
  let repo = parts[1];
  if (repo.endsWith(".git")) repo = repo.slice(0, -4);
  if (!ownerPattern.test(owner) || !repoPattern.test(repo)) return null;
  if (repo === "." || repo === "..") return null;

  return {
    owner,
    repo,
    fullName: `${owner}/${repo}`,
    url: `https://github.com/${owner}/${repo}`,
  };
}
