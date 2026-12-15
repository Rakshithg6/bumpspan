import { site } from "@/lib/site";

interface GitHubTokenResponse {
  access_token?: string;
  token_type?: string;
  scope?: string;
  error?: string;
  error_description?: string;
}

export interface GitHubIdentity {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
}

export function githubConfigured(): boolean {
  return Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
}

export function githubCallbackUrl(): string {
  return `${site.url}/api/auth/github/callback`;
}

export function githubAuthorizeUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID ?? "",
    redirect_uri: githubCallbackUrl(),
    scope: "read:user user:email",
    state,
    allow_signup: "true",
  });
  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

export async function exchangeGithubCode(code: string): Promise<string> {
  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "User-Agent": "UpgradeRadar",
    },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: githubCallbackUrl(),
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error("GitHub rejected the sign in request.");
  }

  const data = (await response.json()) as GitHubTokenResponse;
  if (!data.access_token) {
    throw new Error(data.error_description ?? "GitHub did not return an access token.");
  }
  return data.access_token;
}

export async function fetchGithubIdentity(token: string): Promise<GitHubIdentity> {
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "User-Agent": "UpgradeRadar",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  const userResponse = await fetch("https://api.github.com/user", {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!userResponse.ok) {
    throw new Error("GitHub did not return a profile.");
  }
  const user = (await userResponse.json()) as {
    id: number;
    login: string;
    name: string | null;
    email: string | null;
    avatar_url: string | null;
  };

  let email = user.email;
  try {
    const emailResponse = await fetch("https://api.github.com/user/emails", {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (emailResponse.ok) {
      const emails = (await emailResponse.json()) as Array<{
        email: string;
        primary: boolean;
        verified: boolean;
      }>;
      const primary = emails.find((entry) => entry.primary && entry.verified);
      const verified = emails.find((entry) => entry.verified);
      email = primary?.email ?? verified?.email ?? email;
    }
  } catch {
    // The profile email is enough when the email scope is unavailable.
  }

  return {
    id: user.id,
    login: user.login,
    name: user.name,
    email,
    avatarUrl: user.avatar_url,
  };
}
