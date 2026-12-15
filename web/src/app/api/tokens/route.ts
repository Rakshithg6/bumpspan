import { NextResponse } from "next/server";
import { z } from "zod";
import { getApiUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateToken } from "@/lib/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getApiUser(request);
  if (!user) {
    return NextResponse.json({ error: "Sign in required.", code: "unauthorized" }, { status: 401 });
  }
  const tokens = await prisma.apiToken.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      prefix: true,
      lastUsedAt: true,
      expiresAt: true,
      createdAt: true,
    },
  });
  return NextResponse.json({ tokens });
}

const createSchema = z.object({ name: z.string().trim().min(1).max(80) });

export async function POST(request: Request) {
  const user = await getApiUser(request);
  if (!user) {
    return NextResponse.json({ error: "Sign in required.", code: "unauthorized" }, { status: 401 });
  }

  let input: unknown;
  try { input = await request.json(); } catch {
    return NextResponse.json({ error: "Send valid JSON.", code: "invalid_json" }, { status: 400 });
  }
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Name the token.", code: "invalid_input" }, { status: 400 });
  }

  const generated = generateToken();
  const token = await prisma.apiToken.create({
    data: {
      userId: user.id,
      name: parsed.data.name,
      prefix: generated.prefix,
      tokenHash: generated.hash,
    },
  });

  return NextResponse.json({
    token: generated.raw,
    id: token.id,
    name: token.name,
    prefix: token.prefix,
  }, { status: 201 });
}
