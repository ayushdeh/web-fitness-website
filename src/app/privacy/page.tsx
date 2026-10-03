import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { COMPETITION } from "@/lib/config";

export const metadata: Metadata = {
  title: "Privacy",
  description: `What ${COMPETITION.name} keeps about its players, where it comes from and who can see it.`,
};

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="plate pad stack">
      <h2 className="display title-sm">{title}</h2>
      {children}
    </section>
  );
}

/**
 * The privacy notice. WHOOP and Google both ask for one before an app may read a member's data,
 * and the players deserve it anyway. It describes what the code does: keep it in step with lib/store.ts.
 */
export default function PrivacyPage() {
  return (
    <section className="section">
      <div className="wrap stack max-w-[72ch]">
        <header className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="sticker title face-frost !px-4 !py-2" style={{ rotate: "-2deg" }}>
            Privacy
          </h1>
          <p className="caption max-w-[40ch]">A private step race between friends. Here is everything it keeps, and why.</p>
        </header>

        <Part title="Who runs this">
          <p>
            {COMPETITION.name} is a step competition between a handful of friends, run by one of them (the organiser). It is not a company and has no other users. Questions, and requests to see or delete your data, go to the organiser.
          </p>
        </Part>

        <Part title="What is kept">
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>Your name, avatar colour and the step source you declared.</li>
            <li>Your daily step totals, and where a phone sends them, distance, active minutes and calories.</li>
            <li>Hourly step counts sent by a phone, used only to spot implausible bursts.</li>
            <li>Workouts you add or that a linked account reports: type, day, length, distance and calories.</li>
            <li>A public ledger of every typed-in number and every change to a past day.</li>
          </ul>
          <p>No routes, no maps, no heart rate, no location.</p>
        </Part>

        <Part title="Linked accounts">
          <p>
            <strong className="font-black">Google Health.</strong> With your permission the server reads your daily step totals and recorded workouts, read-only.
          </p>
          <p>
            <strong className="font-black">WHOOP.</strong> With your permission, and only after you tick the box agreeing that your WHOOP steps are shown on this site, the server reads your physiological cycles. It keeps each
            cycle&apos;s step count as that day&apos;s total. WHOOP also sends the cycle&apos;s strain and heart rate; the site ignores them and never stores them.
          </p>
          <p>
            For both, the site stores one refresh token per player, encrypted, and nothing else from your account. Disconnecting on the <Link href="/sync" className="link">Log page</Link> deletes the token; for WHOOP it also withdraws the
            site&apos;s access on WHOOP&apos;s side. You can also remove access from your Google or WHOOP account settings at any time.
          </p>
        </Part>

        <Part title="Who can see it">
          <p>
            Everything on the leaderboard, the race, the feed, the profiles and the ledger can be seen by anyone who has this site&apos;s address. Search engines are asked not to index it. Your sync key and tokens are never shown to anyone.
          </p>
          <p>Nothing is sold, shared, or used for advertising. There are no analytics or tracking scripts.</p>
        </Part>

        <Part title="Cookies">
          <p>
            A sign-in cookie once you open your join link, your sync key so the Log page can show your set-up links, the organiser&apos;s sign-in, your theme choice, and a short-lived cookie during a Google or WHOOP sign-in. All of them are
            needed for the site to work; none of them track you.
          </p>
        </Part>

        <Part title="Where it lives and for how long">
          <p>
            The site runs on Vercel and the data sits in a Neon Postgres database. It is kept for this season ({COMPETITION.season}) and its pay-out only. Steps already counted stay on the board after you disconnect, because they are part
            of the result; ask the organiser if you want them removed.
          </p>
        </Part>
      </div>
    </section>
  );
}
