import { randomBytes } from "node:crypto";
import { hashToken } from "@/lib/auth";

export interface GeneratedToken {
  raw: string;
  prefix: string;
  hash: string;
}

export function generateToken(): GeneratedToken {
  const raw = `ur_${randomBytes(24).toString("base64url")}`;
  return {
    raw,
    prefix: raw.slice(0, 11),
    hash: hashToken(raw),
  };
}
