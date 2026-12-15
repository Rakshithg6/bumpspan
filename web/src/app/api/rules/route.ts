import { NextResponse } from "next/server";
import { allRules, rulesBySeverity } from "@/lib/rules";

export const dynamic = "force-static";

export async function GET(request: Request) {
  const severity = new URL(request.url).searchParams.get("severity");
  if (severity === "breaking" || severity === "deprecation" || severity === "behavior") {
    return NextResponse.json({ rules: rulesBySeverity(severity), count: rulesBySeverity(severity).length });
  }
  return NextResponse.json({ rules: allRules, count: allRules.length });
}
