import { NextResponse } from "next/server";
import { endSession, SESSION_COOKIE } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  await endSession();
  const response = NextResponse.json({ message: "Signed out." });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
