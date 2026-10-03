import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Nunito, Titan_One } from "next/font/google";
import { cookies } from "next/headers";

import { TabBar } from "@/components/shell/Nav";
import { Providers } from "@/components/shell/Providers";
import { BrandBar, Footer, Scorebug } from "@/components/shell/Shell";
import { demoDay, getSeason, getViewerId } from "@/lib/data";

import "./globals.css";

const titan = Titan_One({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--font-titan", display: "swap" });
const nunito = Nunito({ weight: ["600", "800", "900"], subsets: ["latin", "latin-ext"], variable: "--font-nunito", display: "swap" });
const barlow = Barlow_Condensed({ weight: ["600", "700", "800"], subsets: ["latin", "latin-ext"], variable: "--font-barlow", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Winter Arc-ade", template: "%s · Winter Arc-ade" },
  description: "92 days, one jackpot. The step race our group is walking from 1 Oct to 31 Dec.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fff6e0" },
    { media: "(prefers-color-scheme: dark)", color: "#1d173f" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [season, viewerId, preview, jar] = await Promise.all([getSeason(), getViewerId(), demoDay(), cookies()]);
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
        </Providers>
      </body>
    </html>
  );
}
