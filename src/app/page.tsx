import { cookies } from "next/headers";

import { HomeRefresher } from "@/components/home/HomeRefresher";
import { INTRO_COOKIE, JackpotMarquee } from "@/components/home/JackpotMarquee";
import { Leaderboard } from "@/components/home/Leaderboard";
import { buildLeaderboard } from "@/components/home/LeaderModel";
import { NoisePreview } from "@/components/home/NoisePreview";
import { ThisWeek } from "@/components/home/ThisWeek";
import { WhileYouWereAway } from "@/components/home/WhileYouWereAway";
import { YesterdayStrip } from "@/components/home/YesterdayStrip";
import { YourMoveCard } from "@/components/home/YourMoveCard";
import { getSeason, getViewerId } from "@/lib/data";

/**
 * Home: the stakes, your move, the standings, then yesterday, this week and the noise.
 * Phones read top to bottom with your card before the table; desktop puts the
 * table on the left and keeps your card in a sticky rail on the right.
 */
export default async function Home() {
  const [season, viewerId, jar] = await Promise.all([getSeason(), getViewerId(), cookies()]);
  const { league } = season;
  // Phones show the hero once per IST day; the cookie holds the day it was last seen.
  const introSeen = jar.get(INTRO_COOKIE)?.value === league.today;
  const board = buildLeaderboard(season, viewerId);
  const standings = league.players.map((p) => ({ id: p.participant.id, name: p.participant.name, colorIndex: p.participant.colorIndex, rank: p.rank, total: p.total }));

  return (
    <>
      <HomeRefresher />

      <section className="section !pt-4 lg:!pt-8">
        <div className="wrap">
          <JackpotMarquee season={season} viewerId={viewerId} introSeen={introSeen} />

          <div className="grid gap-x-6 gap-y-8 lg:grid-cols-12 lg:items-start">
            {/* First in the document so phones meet it before the table; desktop moves it to the right rail. */}
            <div className="min-w-0 lg:sticky lg:top-[168px] lg:order-2 lg:col-span-4">
              <YourMoveCard season={season} viewerId={viewerId} />
            </div>
            <div className="min-w-0 lg:order-1 lg:col-span-8">
              <Leaderboard model={board} />
            </div>
          </div>
        </div>
      </section>

      {/* Each of these is a full section of its own (band, canvas, band) and defers its rendering below the fold. */}
      <YesterdayStrip season={season} />
      <ThisWeek season={season} viewerId={viewerId} />
      <NoisePreview season={season} />

      <WhileYouWereAway rows={standings} viewerId={viewerId} today={league.today} />
    </>
  );
}
