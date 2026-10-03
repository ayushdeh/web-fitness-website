import { Crown as CrownIcon, Flame as FlameIcon, RefreshCwOff, Swords, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Flame } from "@/components/kit/glyphs";
import { freshnessOf, StickerAvatar } from "@/components/kit/StickerAvatar";
import { Button, ForFun, IconCoin } from "@/components/kit/ui";
import { formatSteps } from "@/lib/format";
import { walkingTime, type Season, type Tone } from "@/lib/game";
import type { PlayerStats } from "@/lib/league";

import { N, Nums } from "./rich";

/** The rail only makes sense while the race is on: everything in it is about today. */
export function hasHotRail(season: Season): boolean {
  return season.league.phase === "live" && season.league.players.length > 0;
}

interface HotRailProps {
  season: Season;
  viewerId: string | null;
  className?: string;
}

/**
 * "Hot right now": the closest battle, streaks that die at midnight, who has not synced, and today's crown so far.
 * A sticky column on desktop; on phones the same cards become a horizontal strip above the feed.
 */
export function HotRail({ season, viewerId, className }: HotRailProps) {
  const { league } = season;
  const players = league.players;
  const isYou = (p: PlayerStats) => p.participant.id === viewerId;
  const youFirst = (a: PlayerStats, b: PlayerStats) => Number(isYou(b)) - Number(isYou(a));

  // The tightest gap between two neighbours in the money table.
  let battle: { ahead: PlayerStats; behind: PlayerStats; gap: number } | null = null;
  for (let i = 1; i < players.length; i++) {
    const ahead = players[i - 1];
    const behind = players[i];
    if (ahead.total <= 0) continue;
    const gap = ahead.total - behind.total;
    if (!battle || gap < battle.gap) battle = { ahead, behind, gap };
  }

  const atRisk = players.filter((p) => p.streakAtRisk).sort((a, b) => youFirst(a, b) || b.currentStreak - a.currentStreak || a.rank - b.rank);
  const yourRisk = atRisk.find(isYou);
  const missing = players.filter((p) => p.today <= 0).sort((a, b) => youFirst(a, b) || a.rank - b.rank);
  const youAreMissing = missing.some(isYou);
  const crowned = players.filter((p) => p.leadsToday);

  return (
    <aside
      aria-labelledby="hot-right-now"
      // Desktop: pinned under the scorebug. On a short screen the rail scrolls inside itself rather than losing its last card.
      className={`min-w-0 lg:sticky lg:top-[139px] lg:max-h-[calc(100svh-155px)] lg:self-start lg:overflow-y-auto lg:pb-2 lg:pr-2 lg:[scrollbar-width:none] lg:[&::-webkit-scrollbar]:hidden ${className ?? ""}`}
    >
      <h3 id="hot-right-now" className="display title-sm">
        Hot right now
      </h3>
      <div className="scroller relative -mx-[var(--gutter)] gap-3 px-[var(--gutter)] pb-2 pt-4 [scroll-padding-inline:var(--gutter)] lg:mx-0 lg:flex-col lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0">
        <Card icon={Swords} tone="pow" label="Closest battle">
          {battle ? (
            <>
              <div className="flex items-center gap-1.5">
                <Face player={battle.ahead} />
                <span className="label text-text-2">vs</span>
                <Face player={battle.behind} />
                <div className="ml-auto text-right">
                  <div className="num num-lg">{formatSteps(battle.gap)}</div>
                  <div className="caption">steps apart</div>
                </div>
              </div>
              <p className="caption">
                {battle.gap === 0 ? (
                  <>
                    <Who player={battle.ahead} you={isYou(battle.ahead)} capital /> and <Who player={battle.behind} you={isYou(battle.behind)} /> are dead level. The next step decides it.
                  </>
                ) : (
                  <>
                    <Who player={battle.ahead} you={isYou(battle.ahead)} capital /> {isYou(battle.ahead) ? "lead" : "leads"} <Who player={battle.behind} you={isYou(battle.behind)} /> by <Nums text={walkingTime(battle.gap)} /> of walking. Take the stairs.
                  </>
                )}
              </p>
            </>
          ) : (
            <p className="caption">No gaps yet. Somebody has to walk first.</p>
          )}
        </Card>

        <Card icon={FlameIcon} tone="fire" label="Streaks at risk tonight" fun>
          {atRisk.length > 0 ? (
            <>
              <ul className="-mx-1.5 flex flex-col">
                {atRisk.slice(0, 3).map((p, i) => (
                  <li key={p.participant.id} className={i >= 2 ? "hidden lg:block" : undefined}>
                    <Link href={`/p/${p.participant.id}`} prefetch={false} className={`flex min-h-11 items-center gap-2 rounded-[10px] px-1.5 py-1 ${isYou(p) ? "face-frost" : ""}`}>
                      <StickerAvatar participant={p.participant} size={26} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-black leading-tight">{isYou(p) ? "You" : p.participant.name}</span>
                        <span className="caption flex items-center gap-1">
                          <Flame tier={season.game[p.participant.id]?.flame.tier ?? 0} size={14} />
                          <span>
                            Streak of <N>{p.currentStreak}</N>
                          </span>
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="num block text-[18px]">{formatSteps(Math.max(0, league.dailyGoal - p.today))}</span>
                        <span className="caption block">to go</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="caption">
                <More count={atRisk.length} phone={2} desktop={3} />
                {yourRisk ? (
                  <>
                    <N>{formatSteps(Math.max(0, league.dailyGoal - yourRisk.today))}</N> steps to keep the streak alive. The fridge does not count.
                  </>
                ) : (
                  <>
                    <N>{formatSteps(league.dailyGoal)}</N> by midnight keeps a streak alive. The fridge does not count.
                  </>
                )}
              </p>
            </>
          ) : (
            <p className="caption">No streaks in danger tonight. Suspiciously responsible.</p>
          )}
        </Card>

        <Card icon={RefreshCwOff} tone="ko" label="Not synced today">
          {missing.length > 0 ? (
            <>
              <div className="flex items-center gap-1.5">
                {missing.slice(0, 5).map((p) => (
                  <StickerAvatar key={p.participant.id} participant={p.participant} size={26} freshness={freshnessOf(p, true)} />
                ))}
                {missing.length > 5 && (
                  <span className="chip num">
                    +{missing.length - 5}
                    <span className="sr-only"> more</span>
                  </span>
                )}
              </div>
              <p className="text-[14px] font-extrabold leading-snug">
                <Nums text={missingLine(missing, viewerId)} />
              </p>
              <p className="caption">
                <N>{season.syncedToday}</N> of <N>{players.length}</N> synced. Hiding steps or hiding shame?
              </p>
              {youAreMissing && (
                <Button href="/sync" block>
                  Log steps
                </Button>
              )}
            </>
          ) : (
            <>
              <p className="text-[14px] font-extrabold leading-snug">
                All <N>{players.length}</N> have synced today.
              </p>
              <p className="caption">Nobody is hiding. Suspicious.</p>
            </>
          )}
        </Card>

        <Card icon={CrownIcon} tone="grape" label="Today's crown so far" fun>
          {crowned.length > 0 ? (
            <>
              <div className="flex items-center gap-2.5 pt-2">
                <Face player={crowned[0]} size={44} crown />
                <div className="min-w-0 flex-1">
                  <p className="name truncate">
                    {nameOf(crowned[0], viewerId)}
                    {crowned.length > 1 && (
                      <>
                        {" "}
                        and <N>{crowned.length - 1}</N> more
                      </>
                    )}
                  </p>
                  <p className="caption">
                    Leading Day <N>{league.dayNumber}</N>
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <div className="num num-lg">{formatSteps(crowned[0].today)}</div>
                  <div className="caption">steps today</div>
                </div>
              </div>
              <p className="caption flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="chip face-fire">For now</span>
                Handed out at midnight.
              </p>
            </>
          ) : (
            <p className="caption">No steps yet today. The scoreboard is judging you quietly.</p>
          )}
        </Card>
      </div>
    </aside>
  );
}

/** One rail card: an icon coin, a plain label, and a for-fun stub when the numbers inside do not touch the pot. */
function Card({ icon, tone, label, fun = false, children }: { icon: LucideIcon; tone: Tone; label: string; fun?: boolean; children: ReactNode }) {
  return (
    <section className="plate relative flex w-[272px] shrink-0 snap-start flex-col gap-2 p-3 lg:w-auto lg:p-4">
      {fun && <ForFun className="absolute -top-3 right-3" />}
      <div className="flex items-center gap-2">
        <IconCoin icon={icon} tone={tone} size={28} />
        <h4 className="label">{label}</h4>
      </div>
      {children}
    </section>
  );
}

/** A player's sticker as a link to their profile, padded out to a full-size tap target. */
function Face({ player, size = 36, crown = false }: { player: PlayerStats; size?: number; crown?: boolean }) {
  return (
    <Link href={`/p/${player.participant.id}`} prefetch={false} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" aria-label={`${player.participant.name}, profile`}>
      <StickerAvatar participant={player.participant} size={size} crown={crown} />
    </Link>
  );
}

function Who({ player, you, capital = false }: { player: PlayerStats; you: boolean; capital?: boolean }) {
  return <b className="font-extrabold text-text">{you ? (capital ? "You" : "you") : player.participant.name}</b>;
}

function nameOf(player: PlayerStats, viewerId: string | null): string {
  return player.participant.id === viewerId ? "You" : player.participant.name;
}

/** "+2 more." for the rows that did not fit: the strip on phones shows fewer rows than the desktop rail. */
function More({ count, phone, desktop }: { count: number; phone: number; desktop: number }) {
  return (
    <>
      {count > phone && (
        <span className="lg:hidden">
          +<N>{count - phone}</N> more.{" "}
        </span>
      )}
      {count > desktop && (
        <span className="hidden lg:inline">
          +<N>{count - desktop}</N> more.{" "}
        </span>
      )}
    </>
  );
}

/** "Tara has not synced today." / "You and Tara have not..." / "Tara, Meera and 2 more have not..." */
function missingLine(missing: PlayerStats[], viewerId: string | null): string {
  const names = missing.map((p) => nameOf(p, viewerId));
  if (names.length === 1) return `${names[0]} ${names[0] === "You" ? "have" : "has"} not synced today.`;
  if (names.length === 2) return `${names[0]} and ${names[1]} have not synced today.`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more have not synced today.`;
}
