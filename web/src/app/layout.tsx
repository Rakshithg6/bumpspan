import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "UpgradeRadar | Upgrade intelligence for developers",
    template: "%s | UpgradeRadar",
  },
  description: site.description,
  keywords: ["package upgrade", "breaking changes", "upgrade scanner", "dependency migration", "developer tooling"],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: site.url,
    title: "UpgradeRadar",
    description: site.description,
    siteName: "UpgradeRadar",
  },
  twitter: {
    card: "summary_large_image",
    title: "UpgradeRadar",
    description: site.description,
  },
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#000000",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body suppressHydrationWarning>
        <a href="#main-content" className="skip-link button-sm">Skip to content</a>
        <Nav />
        {children}
        <Footer />
      </body>
    </html>
  );
}
