import demoJson from "@/content/demo-report.json";
import type { ScanReport } from "upgraderadar";

export const demoReport = demoJson as unknown as ScanReport;

export const demoMeta = {
  slug: "demo",
  repoFullName: "upgraderadar/demo-app",
  branch: "main",
  generatedAt: demoReport.generatedAt,
  source: "FIXTURE",
} as const;
