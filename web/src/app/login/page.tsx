import type { Metadata } from "next";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { githubConfigured } from "@/lib/github";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to UpgradeRadar with GitHub.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const user = await getSessionUser();
  const configured = githubConfigured();

  const errorLabels: Record<string, string> = {
    github_unconfigured: "GitHub sign in is not configured on this server.",
    github_cancelled: "GitHub sign in was cancelled.",
    github_failed: "GitHub sign in failed. Try again.",
    oauth_state: "The sign in state expired. Try again.",
  };

  return (
    <main id="main-content" className="flex min-h-[70vh] items-center px-6 py-32 sm:px-8">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-[#313131] bg-[#181818] p-6 sm:p-8">
        {user ? (
          <>
            <p className="caption-3 text-[#9b9b9b]">GitHub account</p>
            <h1 className="heading-4 mt-3 text-[#f7f7f5]">Signed in as {user.login}</h1>
            <Link href="/dashboard" className="button-md mt-8 flex h-12 items-center justify-center rounded-lg bg-[#f7f7f5] text-[#000000]">
              Open dashboard
            </Link>
          </>
        ) : (
          <>
            <p className="caption-3 text-[#9b9b9b]">Account</p>
            <h1 className="heading-4 mt-3 text-[#f7f7f5]">Sign in with GitHub</h1>
            <p className="body-6 mt-4 text-[#9b9b9b]">
              GitHub sign in is optional. The dashboard still accepts anonymous reports.
            </p>
            {params.error && errorLabels[params.error] ? (
              <p role="alert" className="body-6 mt-6 rounded-lg border border-[#313131] p-4 text-[#f0a8a0]">
                {errorLabels[params.error]}
              </p>
            ) : null}
            {configured ? (
              <a
                href={`/api/auth/github/start?next=${encodeURIComponent(params.next ?? "/dashboard")}`}
                className="button-md mt-8 flex h-12 items-center justify-center rounded-lg bg-[#f7f7f5] text-[#000000]"
              >
                Continue with GitHub
              </a>
            ) : (
              <button type="button" disabled className="button-md mt-8 flex h-12 w-full items-center justify-center rounded-lg bg-[#313131] text-[#9b9b9b]" title="GitHub OAuth credentials are not configured">
                GitHub sign in unavailable
              </button>
            )}
            <Link href="/dashboard" className="caption-4 mt-6 block text-center text-[#9b9b9b] hover:text-[#f7f7f5]">
              Continue without an account
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
