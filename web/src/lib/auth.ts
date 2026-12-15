import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE = "ur_session";
export const VISITOR_COOKIE = "ur_visitor";
export const OAUTH_STATE_COOKIE = "ur_oauth_state";

const SESSION_DAYS = 30;
const secret =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : "local-preview-only-change-before-deploying-8f2a71c4";

function hmac(value: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function signValue(value: string): string {
  return `${value}.${hmac(value)}`;
}

export function unsignValue(signed: string): string | null {
  const index = signed.lastIndexOf(".");
  if (index <= 0) return null;
  const value = signed.slice(0, index);
  const provided = signed.slice(index + 1);
  const expected = hmac(value);
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length) return null;
  return timingSafeEqual(providedBuffer, expectedBuffer) ? value : null;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export interface SessionCookie {
  value: string;
  expiresAt: Date;
}

export async function startSession(
  userId: string,
  userAgent?: string | null,
): Promise<SessionCookie> {
  const id = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.authSession.create({
    data: { id, userId, expiresAt, userAgent: userAgent ?? undefined },
  });
  return { value: signValue(id), expiresAt };
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const signed = store.get(SESSION_COOKIE)?.value;
  if (signed) {
    const id = unsignValue(signed);
    if (id) {
      await prisma.authSession.deleteMany({ where: { id } });
    }
  }
}

export async function getSessionUser(): Promise<User | null> {
  const store = await cookies();
  const signed = store.get(SESSION_COOKIE)?.value;
  if (!signed) return null;
  const id = unsignValue(signed);
  if (!id) return null;
  const session = await prisma.authSession.findUnique({
    where: { id },
    include: { user: true },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.authSession.deleteMany({ where: { id } });
    return null;
  }
  return session.user;
}

export async function requireUser(nextPath = "/dashboard"): Promise<User> {
  const user = await getSessionUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return user;
}

export async function getBearerUser(request: Request): Promise<User | null> {
  const header = request.headers.get("authorization");
  if (!header?.toLowerCase().startsWith("bearer ")) return null;
  const raw = header.slice(7).trim();
  if (!raw.startsWith("ur_")) return null;
  const token = await prisma.apiToken.findUnique({
    where: { tokenHash: hashToken(raw) },
    include: { user: true },
  });
  if (!token) return null;
  if (token.expiresAt && token.expiresAt.getTime() < Date.now()) return null;
  await prisma.apiToken.update({
    where: { id: token.id },
    data: { lastUsedAt: new Date() },
  });
  return token.user;
}

export async function getApiUser(request: Request): Promise<User | null> {
  return (await getBearerUser(request)) ?? (await getSessionUser());
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  };
}

export function visitorCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
  };
}

export function newVisitorId(): string {
  return randomUUID();
}

export async function readVisitorId(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(VISITOR_COOKIE)?.value;
  if (!value || !/^[0-9a-f-]{36}$/i.test(value)) return null;
  return value;
}

export async function touchVisitor(id: string): Promise<void> {
  await prisma.visitor.upsert({
    where: { id },
    create: { id },
    update: { lastSeenAt: new Date() },
  });
}

export function createOAuthState(): { value: string; signed: string } {
  const value = randomBytes(18).toString("base64url");
  return { value, signed: signValue(value) };
}

export function verifyOAuthState(signed: string | undefined, returned: string | null): boolean {
  if (!signed || !returned) return false;
  return unsignValue(signed) === returned;
}
