import { NextResponse } from "next/server";
import { z } from "zod";
import { getApiUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  title: z.string().trim().min(3).max(160),
  package: z.string().trim().min(1).max(200),
  severity: z.enum(["breaking", "deprecation", "behavior"]),
  summary: z.string().trim().min(10).max(500),
  description: z.string().trim().min(20).max(8_000),
  example: z.string().trim().min(1).max(8_000),
  docsUrl: z.string().trim().url().max(2_000).or(z.literal("")).optional(),
});

export async function POST(request: Request) {
  let input: unknown;
  try { input = await request.json(); } catch {
    return NextResponse.json({ error: "Send valid JSON.", code: "invalid_json" }, { status: 400 });
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Complete every required field.", code: "invalid_input" }, { status: 400 });
  }
  const user = await getApiUser(request);
  await prisma.ruleSubmission.create({
    data: {
      userId: user?.id ?? null,
      title: parsed.data.title,
      package: parsed.data.package,
      severity: parsed.data.severity,
      summary: parsed.data.summary,
      description: parsed.data.description,
      example: parsed.data.example,
      docsUrl: parsed.data.docsUrl || null,
    },
  });
  return NextResponse.json({ message: "Rule submitted for review." }, { status: 201 });
}
