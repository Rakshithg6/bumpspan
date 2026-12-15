import { NextResponse } from "next/server";
import { z } from "zod";
import { getApiUser, readVisitorId } from "@/lib/auth";
import { getReportPayload, getReportView, updateFindingStatus } from "@/lib/reports";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const format = new URL(request.url).searchParams.get("format") ?? "json";
  const user = await getApiUser(request);
  const visitorId = await readVisitorId();

  const view = await getReportView(slug, { userId: user?.id, visitorId });
  if (!view) {
    return NextResponse.json({ error: "Report not found.", code: "not_found" }, { status: 404 });
  }
  if (view.meta.visibility !== "public" && !view.meta.canEdit) {
    // Unlisted reports remain shareable by slug, but API reads are public with the slug.
  }

  if (format === "download") {
    const report = await getReportPayload(slug);
    return NextResponse.json(report, {
      headers: {
        "Content-Disposition": `attachment; filename="${slug}-report.json"`,
      },
    });
  }

  return NextResponse.json({ meta: view.meta, report: view.report, statuses: view.statuses });
}

const patchSchema = z.object({
  findingId: z.string().min(1).max(200),
  status: z.enum(["open", "fixed", "ignored"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  let input: unknown;
  try { input = await request.json(); } catch {
    return NextResponse.json({ error: "Send valid JSON.", code: "invalid_json" }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Finding ID and status are required.", code: "invalid_input" }, { status: 400 });
  }

  const user = await getApiUser(request);
  const visitorId = await readVisitorId();
  const result = await updateFindingStatus(slug, parsed.data.findingId, parsed.data.status, {
    userId: user?.id,
    visitorId,
  });

  if (!result.ok) {
    if (result.reason === "forbidden") {
      return NextResponse.json({ error: "This report cannot be changed by this visitor.", code: "forbidden" }, { status: 403 });
    }
    if (result.reason === "not_found") {
      return NextResponse.json({ error: "Report or finding not found.", code: "not_found" }, { status: 404 });
    }
  }

  return NextResponse.json({ status: parsed.data.status });
}
