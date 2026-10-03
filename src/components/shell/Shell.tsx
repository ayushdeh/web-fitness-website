import { CircleHelp, UserRound } from "lucide-react";
import Link from "next/link";

import { Countdown } from "@/components/kit/Countdown";
import { MoneyCoin, SnowCap } from "@/components/kit/glyphs";
import { numerals } from "@/components/kit/numerals";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Button } from "@/components/kit/ui";
import { COMPETITION } from "@/lib/config";
import { competitionEndMs } from "@/lib/dates";
import { compactSteps, formatInr, formatSteps } from "@/lib/format";
import type { Season } from "@/lib/game";

import { NavPills } from "./Nav";
import { DemoControls, DisplaySettings } from "./Settings";

/* The chrome around every page: brand bar, scorebug and footer. Server components. */

export function Wordmark() {
  return (
    <Link href="/" className="relative flex items-center gap-1.5 whitespace-nowrap" aria-label="Winter Arc-ade, home">
      <span className="display text-[19px] leading-none text-text lg:text-[22px]">Winter Arc</span>
      <span className="sticker face-pow !rounded-lg !border-2 !px-1.5 !py-1 !text-[13px] !shadow-[2px_2px_0_var(--color-plate)]" style={{ rotate: "-6deg" }}>
        -ade
      </span>
    </Link>
  );
}

export function BrandBar({ season, viewerId }: { season: Season; viewerId: string | null }) {
  const viewer = viewerId ? season.league.players.find((p) => p.participant.id === viewerId) : undefined;
  return (
    <header className="relative z-30 border-b-[3px] border-edge bg-canvas lg:sticky lg:top-0">
      <div className="wrap flex h-[52px] items-center justify-between gap-4 lg:h-16">
        <Wordmark />
        <NavPills />
        <div className="flex items-center gap-1 lg:gap-3">
          <Button href="/sync" tone="coin" size="sm" className="!hidden lg:!inline-flex">
            Insert coin
          </Button>
          <Link href="/rules" className="flex h-11 w-11 items-center justify-center lg:hidden" aria-label="Rules">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-edge bg-card">
              <CircleHelp size={17} strokeWidth={2.5} aria-hidden="true" />
            </span>
          </Link>
          {viewer ? (
            <Link href={`/p/${viewer.participant.id}`} className="flex h-11 w-11 items-center justify-center" aria-label={`Your profile, ${viewer.participant.name}`}>
              <StickerAvatar participant={viewer.participant} size={36} />
            </Link>
          ) : (
            <Link href="/sync" className="flex h-11 w-11 items-center justify-center" aria-label="Who are you? Sign in with your personal link">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-dashed border-edge bg-card">
                <UserRound size={17} strokeWidth={2.5} aria-hidden="true" />
              </span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

/** The always-visible stakes: the pot, the time left, and who is leading by how much. */
export function Scorebug({ season, viewerId }: { season: Season; viewerId: string | null }) {
  const { league } = season;
  const leader = league.players[0];
  const second = league.players[1];
  const lead = leader && second ? leader.total - second.total : 0;
  // Below 360px the three cells have about 105px each: tighter padding, no coin (the amount carries the rupee sign).
  const cell = "flex min-w-0 flex-1 items-center justify-center gap-2 px-2 max-[359px]:gap-1.5 max-[359px]:px-1.5";
  return (
    <div className="sticky top-0 z-30 border-b-[3px] border-edge bg-canvas lg:top-16">
      <div className="wrap flex h-14 divide-x-2 divide-edge !px-0 lg:!px-[var(--gutter)]">
        <div className={cell}>
          <span className="flex shrink-0 max-[359px]:hidden">
            <MoneyCoin size={22} />
          </span>
          <div className="leading-none">
            <div className="num num-md">{formatInr(league.potInr)}</div>
            <div className="label !text-[10px] text-text-2">Jackpot</div>
          </div>
        </div>
        <div className={`${cell} ${season.sprint ? "face-ko" : ""}`}>
          <div className="text-center leading-none">
            {league.phase === "live" ? (
              <Countdown to={competitionEndMs()} serverNow={league.nowMs} variant="text" sprint={season.sprint} className="num-md" />
            ) : (
              <div className="num num-md">{league.phase === "finished" ? (league.final ? "Final" : "Buzzer") : `${league.totalDays}d`}</div>
            )}
            <div className={`label whitespace-nowrap !text-[10px] max-[359px]:tracking-normal ${season.sprint ? "" : "text-text-2"}`}>
              {league.phase === "finished" ? (league.final ? "Season over" : "Late syncs open") : numerals(`Left · day ${Math.max(1, league.dayNumber)}/${league.totalDays}`)}
            </div>
          </div>
        </div>
        <div className={cell}>
          {leader && leader.total > 0 ? (
            <>
              <StickerAvatar participant={leader.participant} size={26} />
              <div className="min-w-0 leading-none">
                <div className="truncate text-[13px] font-black">{leader.participant.id === viewerId ? numerals("#1 You") : leader.participant.name}</div>
                {/* A lead of ten lakh or more would not fit the cell on a phone, so it is shortened. */}
                <div className="num num-sm mt-0.5 whitespace-nowrap">+{lead >= 1_000_000 ? compactSteps(lead) : formatSteps(lead)}</div>
              </div>
            </>
          ) : (
            <div className="label text-text-2">No leader yet</div>
          )}
        </div>
      </div>
    </div>
  );
}

interface FooterProps {
  season: Season;
  viewerId: string | null;
  theme: "auto" | "day" | "night";
  demoDay: string | null;
}

export function Footer({ season, viewerId, theme, demoDay }: FooterProps) {
  const { league } = season;
  return (
    <footer className="section section-band relative mt-[var(--section-pad)] !pb-[calc(var(--section-pad)+var(--tabbar))]">
      <SnowCap />
      <div className="wrap stack !gap-6">
        <p className="max-w-[30ch] text-[17px] font-black leading-snug">Badges are for bragging. Steps are for the bank.</p>

        {league.demo && (
          <div className="plate pad stack">
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip face-fire">Sample data</span>
              <span className="caption !text-text">The names are real; the steps, workouts and devices are made up. Connect a database and add the players on the organiser page to start counting for real.</span>
            </div>
            <DemoControls
              players={league.players.map((p) => ({ id: p.participant.id, name: p.participant.name })).sort((a, b) => a.name.localeCompare(b.name))}
              viewerId={viewerId}
              day={demoDay}
              today={league.today}
              startDate={COMPETITION.startDate}
              endDate={COMPETITION.endDate}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <DisplaySettings initialTheme={theme} />
          <nav className="flex flex-wrap gap-x-5" aria-label="More">
            <Link href="/rules" className="link inline-flex min-h-11 items-center">
              Rules
            </Link>
            <Link href="/sync" className="link inline-flex min-h-11 items-center">
              Log steps
            </Link>
            <Link href="/sync#ledger" className="link inline-flex min-h-11 items-center">
              Edit ledger
            </Link>
            <Link href="/privacy" className="link inline-flex min-h-11 items-center">
              Privacy
            </Link>
            <Link href="/admin" className="link inline-flex min-h-11 items-center">
              Organiser
            </Link>
          </nav>
        </div>
        <p className="caption">
          {numerals(`${COMPETITION.name} ${COMPETITION.season} · 1 Oct to 31 Dec · ${league.players.length} players × ${formatInr(league.buyInInr)} · highest total steps takes the pot.`)}
        </p>
      </div>
    </footer>
  );
}
