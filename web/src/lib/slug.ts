import { randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";

const first = [
  "quiet",
  "bright",
  "early",
  "solid",
  "steady",
  "north",
  "clear",
  "open",
  "plain",
  "small",
  "rapid",
  "silver",
  "amber",
  "deep",
  "fresh",
  "warm",
  "sharp",
  "calm",
];

const second = [
  "orbit",
  "signal",
  "harbor",
  "field",
  "trail",
  "ledger",
  "compass",
  "garden",
  "bridge",
  "canyon",
  "meadow",
  "summit",
  "river",
  "anchor",
  "beacon",
  "cabin",
  "valley",
  "station",
];

export function makeSlug(): string {
  const a = first[randomInt(first.length)];
  const b = second[randomInt(second.length)];
  const suffix = randomInt(0x10000).toString(16).padStart(4, "0");
  return `${a}-${b}-${suffix}`;
}

export async function uniqueSlug(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const slug = makeSlug();
    if (slug === "demo") continue;
    const existing = await prisma.report.findUnique({ where: { slug }, select: { id: true } });
    if (!existing) return slug;
  }
  return `report-${Date.now().toString(36)}-${randomInt(0xffff).toString(16)}`;
}
