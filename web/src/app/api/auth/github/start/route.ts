import { NextResponse } from "next/server";
import { createOAuthState, OAUTH_STATE_COOKIE } from "@/lib/auth";
import { githubAuthorizeUrl, githubConfigured } from "@/lib/github";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!githubConfigured()) {
    return NextResponse.redirect(new URL("/login?error=github_unconfigured", request.url));
  }
  const next = new URL(request.url).searchParams.get("next") ?? "/dashboard";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  const state = createOAuthState();
  const response = NextResponse.redirect(githubAuthorizeUrl(`${state.value}:${encodeURIComponent(safeNext)}`));
  response.cookies.set(OAUTH_STATE_COOKIE, state.signed, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 10 * 60,
  });
  return response;
}
