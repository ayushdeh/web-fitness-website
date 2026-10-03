import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Nunito, Titan_One } from "next/font/google";
import { cookies } from "next/headers";
import { after } from "next/server";

import { LiveRefresher } from "@/components/shell/LiveRefresher";
import { TabBar } from "@/components/shell/Nav";
import { Providers } from "@/components/shell/Providers";
import { BrandBar, Footer, Scorebug } from "@/components/shell/Shell";
import { demoDay, getSeason, getViewerId } from "@/lib/data";
import { googleConfigured, syncAllGoogle } from "@/lib/google-health";
import { hasDatabase } from "@/lib/store";
import { syncAllWhoop, whoopConfigured } from "@/lib/whoop";

import "./globals.css";

const titan = Titan_One({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--font-titan", display: "swap" });
const nunito = Nunito({ weight: ["600", "800", "900"], subsets: ["latin", "latin-ext"], variable: "--font-nunito", display: "swap" });
const barlow = Barlow_Condensed({ weight: ["600", "700", "800"], subsets: ["latin", "latin-ext"], variable: "--font-barlow", display: "swap" });

// Link previews need absolute URLs. Vercel tells us the production domain; SITE_URL overrides it.
const siteUrl =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Winter Arc-ade", template: "%s · Winter Arc-ade" },
  description: "92 days, one jackpot. The step race our group is walking from 1 Oct to 31 Dec.",
  openGraph: { title: "Winter Arc-ade", description: "92 days, one jackpot. Who is leading today?", type: "website" },
  // A friends' scoreboard has no business in search results.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fff6e0" },
    { media: "(prefers-color-scheme: dark)", color: "#1d173f" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [season, viewerId, preview, jar] = await Promise.all([getSeason(), getViewerId(), demoDay(), cookies()]);

  // Vercel's free cron runs once a day, so page views top it up: once the response is
  // sent, re-pull any Google Health or WHOOP connection that has not synced for 45 minutes.
  if (hasDatabase() && googleConfigured()) {
    after(() => syncAllGoogle({ staleMinutes: 45 }).then(() => undefined, () => undefined));
  }
  if (hasDatabase() && whoopConfigured()) {
    after(() => syncAllWhoop({ staleMinutes: 45 }).then(() => undefined, () => undefined));
  }
  const stored = jar.get("wa_theme")?.value;
  const theme = stored === "day" || stored === "night" ? stored : "auto";

  return (
    <html lang="en" data-act={season.act} data-theme={theme === "auto" ? undefined : theme} className={`${titan.variable} ${nunito.variable} ${barlow.variable} antialiased`}>
      <body className="flex min-h-svh flex-col">
        <Providers>
          <BrandBar season={season} viewerId={viewerId} />
          <Scorebug season={season} viewerId={viewerId} />
          <main className="flex-1">{children}</main>
          <Footer season={season} viewerId={viewerId} theme={theme} demoDay={preview} />
          <TabBar snow={season.act >= 2} />
          <LiveRefresher />
        </Providers>
      </body>
    </html>
  );
}
