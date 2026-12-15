import {
  getApiUser,
  newVisitorId,
  readVisitorId,
  touchVisitor,
  VISITOR_COOKIE,
} from "@/lib/auth";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { saveReport } from "@/lib/reports";
import { scanPublicRepo, ScanServiceError } from "@/lib/scan-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Serverless hosts (Vercel Hobby) cap a function at 300s; ask for the full
// budget so medium repositories can finish instead of dying at a default.
export const maxDuration = 300;

// Server-sent events version of POST /api/scans. The browser opens this
// stream and receives real scan progress (metadata, cloning, files found,
// files scanned, findings so far) followed by a done event with the report
// path, or an error event. POST /api/scans stays for API clients.
export async function GET(request: Request) {
  const url = new URL(request.url).searchParams.get("url") ?? "";
  const encoder = new TextEncoder();

  const user = await getApiUser(request).catch(() => null);
  let visitorId = await readVisitorId().catch(() => null);
  let isNewVisitor = false;
  if (!user && !visitorId) {
    visitorId = newVisitorId();
    isNewVisitor = true;
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };

      const limiter = rateLimit(`scan:${clientKey(request)}`, 6, 10 * 60 * 1000);
      if (!limiter.ok) {
        send({
          stage: "error",
          message: "Too many scans. Try again in a few minutes.",
          code: "rate_limited",
        });
        controller.close();
        return;
      }

      try {
        if (visitorId) await touchVisitor(visitorId);
        const result = await scanPublicRepo(url, (event) => send(event));
        const saved = await saveReport(result.report, {
          source: "GITHUB",
          visibility: "unlisted",
          userId: user?.id ?? null,
          visitorId: user ? null : visitorId,
          repoFullName: result.repoFullName,
        });
        const report = result.report;
        send({
          stage: "done",
          repoFullName: result.repoFullName,
          slug: saved.slug,
          path: `/r/${saved.slug}`,
          commit: report.repo.commit,
          filesFound: report.repo.filesScanned,
          filesScanned: report.repo.filesScanned,
          findings: report.summary.findings,
          breaking: report.summary.breaking,
          deprecation: report.summary.deprecation,
          behavior: report.summary.behavior,
          estimatedMinutes: report.summary.estimatedMinutes,
          effortScore: report.summary.effortScore,
          topFindings: report.findings.slice(0, 3).map((finding) => ({
            severity: finding.severity,
            file: finding.file,
            line: finding.line,
            title: finding.ruleTitle,
          })),
        });
      } catch (error) {
        if (error instanceof ScanServiceError) {
          send({ stage: "error", message: error.message, code: error.code });
        } else {
          console.error(error);
          send({
            stage: "error",
            message: "The repository could not be scanned. Try again later.",
            code: "scan_failed",
          });
        }
      } finally {
        controller.close();
      }
    },
  });

  const headers: Record<string, string> = {
    "content-type": "text/event-stream",
    "cache-control": "no-cache, no-transform",
    connection: "keep-alive",
    "x-accel-buffering": "no",
  };
  if (isNewVisitor && visitorId) {
    const parts = [
      `${VISITOR_COOKIE}=${visitorId}`,
      "HttpOnly",
      "SameSite=Lax",
      "Path=/",
      `Max-Age=${365 * 24 * 60 * 60}`,
    ];
    if (process.env.NODE_ENV === "production") parts.push("Secure");
    headers["set-cookie"] = parts.join("; ");
  }

  return new Response(stream, { headers });
}
