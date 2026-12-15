import { NextResponse } from "next/server";
import { z } from "zod";
import { scanPublicRepo, ScanServiceError } from "@/lib/scan-service";
import { saveReport } from "@/lib/reports";
import { getApiUser, readVisitorId, touchVisitor, newVisitorId, VISITOR_COOKIE, visitorCookieOptions } from "@/lib/auth";
import { clientKey, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Serverless hosts (Vercel Hobby) cap a function at 300s; ask for the full
// budget so medium repositories can finish instead of dying at a default.
export const maxDuration = 300;

const inputSchema = z.object({ url: z.string().min(1).max(300) });

export async function POST(request: Request) {
  const started = Date.now();
  const limiter = rateLimit(`scan:${clientKey(request)}`, 6, 10 * 60 * 1000);
  if (!limiter.ok) {
    return NextResponse.json(
      { error: "Too many scans. Try again in a few minutes.", code: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limiter.retryAfterSeconds) } },
    );
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Send valid JSON.", code: "invalid_json" }, { status: 400 });
  }

  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a public GitHub repository URL.", code: "invalid_input" },
      { status: 400 },
    );
  }

  try {
    const result = await scanPublicRepo(parsed.data.url);
    const user = await getApiUser(request);
    let visitorId = await readVisitorId();
    const response = NextResponse.json(
      { message: "Repository scanned.", slug: null, durationMs: Date.now() - started },
      { status: 202 },
    );

    if (!visitorId) {
      visitorId = newVisitorId();
      response.cookies.set(VISITOR_COOKIE, visitorId, visitorCookieOptions());
    }
    await touchVisitor(visitorId);

    const saved = await saveReport(result.report, {
      source: "GITHUB",
      visibility: "unlisted",
      userId: user?.id ?? null,
      visitorId: user ? null : visitorId,
      repoFullName: result.repoFullName,
    });

    return NextResponse.json(
      {
        message: "Repository scanned.",
        slug: saved.slug,
        path: `/r/${saved.slug}`,
        durationMs: Date.now() - started,
        report: saved.report,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof ScanServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status },
      );
    }
    console.error(error);
    return NextResponse.json(
      { error: "The repository could not be scanned. Try again later.", code: "scan_failed" },
      { status: 500 },
    );
  }
}
