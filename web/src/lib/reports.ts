import type { Finding, ScanReport } from "upgraderadar";
import { demoMeta, demoReport } from "@/lib/demo";
import { prisma } from "@/lib/prisma";
import { normalizeReport, parseReport } from "@/lib/report-schema";
import { uniqueSlug } from "@/lib/slug";

export type ReportSource = "GITHUB" | "UPLOAD" | "FIXTURE";
export type ReportVisibility = "public" | "unlisted";
export type FindingStatus = "open" | "fixed" | "ignored";

export interface PersistOptions {
  source: ReportSource;
  visibility: ReportVisibility;
  userId?: string | null;
  visitorId?: string | null;
  repoFullName?: string;
}

export interface PersistResult {
  id: string;
  slug: string;
  report: ScanReport;
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function findingRow(reportId: string, finding: Finding) {
  return {
    reportId,
    findingId: finding.id,
    ruleId: finding.ruleId,
    ruleTitle: finding.ruleTitle,
    severity: finding.severity,
    category: finding.category,
    confidence: finding.confidence,
    package: finding.package,
    file: finding.file,
    line: finding.line,
    column: finding.column,
    endLine: finding.endLine,
    endColumn: finding.endColumn,
    snippet: finding.snippet,
    code: finding.code,
    message: finding.message,
    why: finding.why,
    fix: JSON.stringify(finding.fix),
    effortMinutes: finding.effortMinutes,
    autofixable: finding.autofixable,
    docsUrl: finding.docsUrl,
  };
}

export async function saveReport(input: unknown, options: PersistOptions): Promise<PersistResult> {
  const report = normalizeReport(parseReport(input));
  const slug = await uniqueSlug();
  const repoFullName =
    options.repoFullName ?? (report.repo.name.includes("/") ? report.repo.name : report.repo.name);

  let repoId: string | null = null;
  if (options.source === "GITHUB" && repoFullName.includes("/")) {
    const [owner, name] = repoFullName.split("/");
    if (owner && name) {
      const repository = await prisma.repository.upsert({
        where: { fullName: repoFullName },
        create: {
          owner,
          name,
          fullName: repoFullName,
          defaultBranch: report.repo.branch,
          lastCommit: report.repo.commit,
          userId: options.userId ?? undefined,
        },
        update: {
          defaultBranch: report.repo.branch,
          lastCommit: report.repo.commit,
        },
      });
      repoId = repository.id;
    }
  }

  const created = await prisma.report.create({
    data: {
      slug,
      source: options.source,
      visibility: options.visibility,
      repoId: repoId ?? undefined,
      userId: options.userId ?? undefined,
      visitorId: options.visitorId ?? undefined,
      repoFullName,
      branch: report.repo.branch,
      commit: report.repo.commit,
      upgradeFrom: report.upgrade.fromMajor,
      upgradeTo: report.upgrade.toMajor,
      schemaVersion: report.schemaVersion,
      toolName: report.tool.name,
      toolVersion: report.tool.version,
      generatedAt: new Date(report.generatedAt),
      filesScanned: report.repo.filesScanned,
      filesSkipped: report.repo.filesSkipped,
      parseErrors: report.repo.parseErrors,
      findingsCount: report.summary.findings,
      breaking: report.summary.breaking,
      deprecation: report.summary.deprecation,
      behavior: report.summary.behavior,
      filesWithBreaking: report.summary.filesWithBreaking,
      estimatedMinutes: report.summary.estimatedMinutes,
      effortScore: report.summary.effortScore,
      payload: JSON.stringify(report),
      warnings: JSON.stringify(report.warnings),
    },
  });

  const rows = report.findings.map((finding) => findingRow(created.id, finding));
  for (const group of chunk(rows, 100)) {
    await prisma.finding.createMany({ data: group });
  }

  return { id: created.id, slug, report };
}

export interface ReportMeta {
  slug: string;
  repoFullName: string;
  branch?: string | null;
  commit?: string | null;
  generatedAt: string;
  source: ReportSource;
  visibility: ReportVisibility;
  canEdit: boolean;
  findingsCount: number;
  breaking: number;
  deprecation: number;
  behavior: number;
  filesScanned: number;
  filesWithBreaking: number;
  estimatedMinutes: number;
  effortScore: number;
}

export interface ReportView {
  report: ScanReport;
  meta: ReportMeta;
  statuses: Record<string, FindingStatus>;
}

export interface Viewer {
  userId?: string | null;
  visitorId?: string | null;
}

function canEditReport(
  report: { source: string; userId: string | null; visitorId: string | null },
  viewer: Viewer,
): boolean {
  if (report.source === "FIXTURE") return false;
  if (viewer.userId && report.userId === viewer.userId) return true;
  if (viewer.visitorId && report.visitorId === viewer.visitorId) return true;
  return false;
}

export async function getReportView(slug: string, viewer: Viewer): Promise<ReportView | null> {
  if (slug === demoMeta.slug) {
    return {
      report: demoReport,
      meta: {
        slug: demoMeta.slug,
        repoFullName: demoMeta.repoFullName,
        branch: demoMeta.branch,
        commit: undefined,
        generatedAt: demoMeta.generatedAt,
        source: "FIXTURE",
        visibility: "public",
        canEdit: false,
        findingsCount: demoReport.summary.findings,
        breaking: demoReport.summary.breaking,
        deprecation: demoReport.summary.deprecation,
        behavior: demoReport.summary.behavior,
        filesScanned: demoReport.repo.filesScanned,
        filesWithBreaking: demoReport.summary.filesWithBreaking,
        estimatedMinutes: demoReport.summary.estimatedMinutes,
        effortScore: demoReport.summary.effortScore,
      },
      statuses: {},
    };
  }

  const row = await prisma.report.findUnique({
    where: { slug },
    include: { findings: { select: { findingId: true, status: true } } },
  });
  if (!row) return null;

  const report = parseReport(JSON.parse(row.payload));
  const statuses: Record<string, FindingStatus> = {};
  for (const finding of row.findings) {
    statuses[finding.findingId] = finding.status as FindingStatus;
  }

  return {
    report,
    meta: {
      slug: row.slug,
      repoFullName: row.repoFullName,
      branch: row.branch,
      commit: row.commit,
      generatedAt: row.generatedAt.toISOString(),
      source: row.source as ReportSource,
      visibility: row.visibility as ReportVisibility,
      canEdit: canEditReport(row, viewer),
      findingsCount: row.findingsCount,
      breaking: row.breaking,
      deprecation: row.deprecation,
      behavior: row.behavior,
      filesScanned: row.filesScanned,
      filesWithBreaking: row.filesWithBreaking,
      estimatedMinutes: row.estimatedMinutes,
      effortScore: row.effortScore,
    },
    statuses,
  };
}

export interface ReportListItem {
  slug: string;
  repoFullName: string;
  branch: string | null;
  generatedAt: Date;
  findingsCount: number;
  breaking: number;
  deprecation: number;
  behavior: number;
  filesScanned: number;
  estimatedMinutes: number;
  effortScore: number;
  source: string;
  visibility: string;
}

const listSelect = {
  slug: true,
  repoFullName: true,
  branch: true,
  generatedAt: true,
  findingsCount: true,
  breaking: true,
  deprecation: true,
  behavior: true,
  filesScanned: true,
  estimatedMinutes: true,
  effortScore: true,
  source: true,
  visibility: true,
} as const;

export async function listRecentPublic(limit = 6): Promise<ReportListItem[]> {
  return prisma.report.findMany({
    where: { visibility: "public" },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: listSelect,
  });
}

export async function listOwnedReports(viewer: Viewer, limit = 8): Promise<ReportListItem[]> {
  const filters: Array<{ userId: string } | { visitorId: string }> = [];
  if (viewer.userId) filters.push({ userId: viewer.userId });
  if (viewer.visitorId) filters.push({ visitorId: viewer.visitorId });
  if (filters.length === 0) return [];
  return prisma.report.findMany({
    where: { OR: filters },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: listSelect,
  });
}

export async function updateFindingStatus(
  slug: string,
  findingId: string,
  status: FindingStatus,
  viewer: Viewer,
): Promise<{ ok: boolean; reason?: "not_found" | "forbidden" }> {
  const report = await prisma.report.findUnique({
    where: { slug },
    select: { id: true, source: true, userId: true, visitorId: true },
  });
  if (!report) return { ok: false, reason: "not_found" };
  if (!canEditReport(report, viewer)) return { ok: false, reason: "forbidden" };
  const result = await prisma.finding.updateMany({
    where: { reportId: report.id, findingId },
    data: { status },
  });
  return result.count > 0 ? { ok: true } : { ok: false, reason: "not_found" };
}

export async function getReportPayload(slug: string): Promise<ScanReport | null> {
  if (slug === demoMeta.slug) return demoReport;
  const row = await prisma.report.findUnique({
    where: { slug },
    select: { payload: true },
  });
  if (!row) return null;
  return parseReport(JSON.parse(row.payload));
}

export function reportPath(slug: string): string {
  return `/r/${slug}`;
}
