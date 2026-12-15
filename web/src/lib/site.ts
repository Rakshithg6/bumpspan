export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "http://localhost:3200";

export const site = {
  name: "UpgradeRadar",
  domain: "upgraderadar",
  tagline: "Know what breaks. Upgrade with confidence.",
  description:
    "UpgradeRadar scans JavaScript, Python, Go, Rust, Java, Ruby, and PHP repositories, maps breaking APIs and version mismatches to exact files and lines, and estimates the work before you upgrade.",
  url: siteUrl,
} as const;

export const navItems = [
  { href: "/rules", label: "Rules" },
  { href: "/r/demo", label: "Sample report" },
  { href: "/docs", label: "Docs" },
  { href: "/dashboard", label: "Dashboard" },
] as const;

export const demoSlug = "demo";

export const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "";
