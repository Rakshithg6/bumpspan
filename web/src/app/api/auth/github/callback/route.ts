import { NextRequest, NextResponse } from "next/server";
import { exchangeGithubCode, fetchGithubIdentity, githubCallbackUrl, githubConfigured } from "@/lib/github";
import { startSession, verifyOAuthState, OAUTH_STATE_COOKIE, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!githubConfigured()) {
    return NextResponse.redirect(new URL("/login?error=github_unconfigured", request.url));
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");
  const signedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=github_cancelled", request.url));
  }
  if (!returnedState) {
    return NextResponse.redirect(new URL("/login?error=oauth_state", request.url));
  }

  const separator = returnedState.lastIndexOf(":");
  if (separator <= 0) {
    return NextResponse.redirect(new URL("/login?error=oauth_state", request.url));
  }
  const stateValue = returnedState.slice(0, separator);
  const nextPath = decodeURIComponent(returnedState.slice(separator + 1));
  if (!verifyOAuthState(signedState, stateValue)) {
    return NextResponse.redirect(new URL("/login?error=oauth_state", request.url));
  }

  try {
    const token = await exchangeGithubCode(code);
    const identity = await fetchGithubIdentity(token);
    const user = await prisma.user.upsert({
      where: { githubId: identity.id },
      create: {
        githubId: identity.id,
        login: identity.login,
        name: identity.name,
        email: identity.email,
        avatarUrl: identity.avatarUrl,
      },
      update: {
        login: identity.login,
        name: identity.name,
        email: identity.email,
        avatarUrl: identity.avatarUrl,
      },
    });

    const session = await startSession(user.id, request.headers.get("user-agent"));
    const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/dashboard";
    const response = NextResponse.redirect(new URL(safeNext, githubCallbackUrl()));
    response.cookies.set(SESSION_COOKIE, session.value, sessionCookieOptions(session.expiresAt));
    response.cookies.delete(OAUTH_STATE_COOKIE);
    return response;
  } catch (error) {
    console.error(error);
    return NextResponse.redirect(new URL("/login?error=github_failed", request.url));
  }
}
