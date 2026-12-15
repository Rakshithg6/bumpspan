import { NextResponse } from "next/server";
import { z } from "zod";
import { getApiUser, readVisitorId, touchVisitor, newVisitorId, VISITOR_COOKIE, visitorCookieOptions } from "@/lib/auth";
import { saveReport } from "@/lib/reports";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  report: z.unknown(),
  repoFullName: z.string().trim().min(1).max(500).optional(),
  visibility: z.enum(["public", "unlisted"]).default("unlisted"),
});

export async function POST(request: Request) {
  const limiter = rateLimit(`reports:${clientKey(request)}`, 20, 10 * 60 * 1000);
  if (!limiter.ok) {
    return NextResponse.json(
      { error: "Too many report uploads. Try again later.", code: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limiter.retryAfterSeconds) } },
    );
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Send valid JSON.", code: "invalid_json" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Report payload is missing or invalid.", code: "invalid_input" }, { status: 400 });
  }

  try {
    const user = await getApiUser(request);
    let visitorId = await readVisitorId();
    if (!visitorId) visitorId = newVisitorId();
    await touchVisitor(visitorId);

    const saved = await saveReport(parsed.data.report, {
      source: "UPLOAD",
      visibility: parsed.data.visibility,
      userId: user?.id ?? null,
      visitorId: user ? null : visitorId,
      repoFullName: parsed.data.repoFullName,
    });

    const response = NextResponse.json(
      { slug: saved.slug, path: `/r/${saved.slug}` },
      { status: 201 },
    );
    response.cookies.set(VISITOR_COOKIE, visitorId, visitorCookieOptions());
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Report validation failed.";
    return NextResponse.json({ error: message, code: "invalid_report" }, { status: 422 });
  }
}
