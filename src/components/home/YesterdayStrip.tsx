import { ArrowUp, Footprints } from "lucide-react";
import type { ReactNode } from "react";

import { numerals } from "@/components/kit/numerals";
import { Reveal } from "@/components/kit/Reveal";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { ForFun, IconCoin, SectionTitle } from "@/components/kit/ui";
import { dayNumber, formatDayLong } from "@/lib/dates";
import { formatSteps } from "@/lib/format";
import { BOSSES, walkingTime, type Season } from "@/lib/game";
import { playerById, type PlayerStats } from "@/lib/league";

/** A number inside a caption line: numeral face, full-strength text colour. */
function N({ children }: { children: ReactNode }) {
  return <span className="num num-sm text-text">{children}</span>;
}

interface CardProps {
  label: string;
  /** A small status chip at the end of the header row. */
  chip?: ReactNode;
  /** Avatars or an icon coin. */
  figure?: ReactNode;
  title?: string;
  /** The card's one big number, already formatted. */
  value?: string;
  unit?: string;
  /** One line under the number. */
  note?: ReactNode;
  /** Shown instead of everything else when the card has nothing to report. */
  empty?: string;
}

/** One recap card: about 248 x 150 in the phone strip, a taller column in the desktop grid. */
function Card({ label, chip, figure, title, value, unit, note, empty }: CardProps) {
  return (
    <article className="plate flex min-h-[132px] w-[248px] shrink-0 snap-start flex-col gap-2 p-3 lg:w-auto lg:min-w-0 lg:gap-3 lg:p-4">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <h3 className="label text-text-2">{label}</h3>
        {chip}
      </div>
      {empty ? (
        <p className="my-auto font-extrabold leading-snug">{empty}</p>
      ) : (
        <>
          <div className="flex items-center gap-3 lg:flex-col lg:items-start lg:gap-2">
            {figure}
            <div className="min-w-0 flex-1 lg:w-full lg:flex-none">
              <p className="name truncate">{title}</p>
              <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5">
                <span className="num num-lg">{value}</span>
                <span className="caption">{unit}</span>
              </p>
            </div>
          </div>
          <p className="caption mt-auto">{typeof note === "string" ? numerals(note) : note}</p>
        </>
      )}
    </article>
  );
}

/** One avatar, or up to three overlapping. Crowned avatars need headroom for the crown. */
function Cluster({ people, crown = false }: { people: PlayerStats[]; crown?: boolean }) {
  const shown = people.slice(0, 3);
  const size = shown.length > 1 ? 36 : 48;
  return (
    <span className={`flex shrink-0 items-center ${crown ? "mt-2" : ""}`}>
      {shown.map((p, i) => (
        <StickerAvatar key={p.participant.id} participant={p.participant} size={size} crown={crown} className={i ? "-ml-2" : ""} />
      ))}
      {people.length > shown.length && <span className="chip ml-1">
          and <N>{people.length - shown.length}</N> more
        </span>}
    </span>
  );
}

function joinNames(list: string[]): string {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

/** Yesterday in five cards. Hidden until one day has closed. */
export function YesterdayStrip({ season }: { season: Season }) {
  const recap = season.yesterday;
  if (!recap) return null;

  const { league } = season;
  const day = dayNumber(recap.day);
  const find = (id: string) => playerById(league, id);
  const present = (p: PlayerStats | undefined): p is PlayerStats => p !== undefined;

  const winners = (recap.crown?.participantIds ?? []).map(find).filter(present);
  const jumper = recap.jump ? find(recap.jump.participantId) : undefined;
  const ahead = recap.battle ? find(recap.battle.aheadId) : undefined;
  const behind = recap.battle ? find(recap.battle.behindId) : undefined;
  const bossIcon = BOSSES.find((b) => b.name === recap.boss.name)?.icon ?? "Swords";
  const each = league.players.length ? Math.round(recap.group.steps / league.players.length) : 0;
  // Where the climber stood once the day had closed.
  const jumperRank = jumper ? jumper.rankHistory[league.days.indexOf(recap.day)] : undefined;

  return (
    <section className="section section-band defer">
      <div className="wrap">
        {/* One stub covers all five cards. It rides the title row's free corner instead of taking a row of its own on phones. */}
        <div className="relative">
          <SectionTitle title="Yesterday" sub={`How Day ${day} (${formatDayLong(recap.day)}) ended.`} tone="grape" />
          <ForFun className="absolute right-0 top-3" />
        </div>

        {/*
          Phones: a snap row that bleeds to the screen edge; the ::after spacer keeps the last card clear of it.
          Desktop: five columns. The strip arrives as one piece, so cards waiting off to the right are never blank mid-swipe.
        */}
        <Reveal>
          <div className="scroller -mx-[var(--gutter)] gap-[var(--card-gap)] pb-2 pl-[var(--gutter)] pt-1 [scroll-padding-inline:var(--gutter)] after:w-[calc(var(--gutter)-var(--card-gap))] after:shrink-0 after:content-[''] lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:p-0 lg:after:hidden">
            {recap.crown && winners.length ? (
              <Card
                label="Day crown"
                figure={<Cluster people={winners} crown />}
                title={joinNames(winners.map((w) => w.participant.name))}
                value={formatSteps(recap.crown.steps)}
                unit="steps"
                note={winners.length > 1 ? `Day ${day}. A shared crown.` : `Day ${day}. Nobody walked further.`}
              />
            ) : (
              <Card label="Day crown" empty={`No crown for Day ${day}. Nobody logged a step.`} />
            )}

            {recap.jump && jumper ? (
              recap.jump.kind === "places" ? (
                <Card
                  label="Biggest jump"
                  chip={
                    <span className="chip face-go">
                      <ArrowUp size={12} strokeWidth={3.5} aria-hidden="true" />
                      <span className="num text-[15px]">{recap.jump.amount}</span>
                      <span className="sr-only">{recap.jump.amount === 1 ? " place up" : " places up"}</span>
                    </span>
                  }
                  figure={<Cluster people={[jumper]} />}
                  title={jumper.participant.name}
                  value={formatSteps(recap.jump.steps)}
                  unit="steps"
                  note={
                    <>
                      Up <N>{recap.jump.amount}</N> {recap.jump.amount === 1 ? "place" : "places"}
                      {jumperRank ? (
                        <>
                          {" "}
                          to <N>#{jumperRank}</N>
                        </>
                      ) : null}
                      . Somebody took the stairs.
                    </>
                  }
                />
              ) : (
                <Card
                  label="Biggest jump"
                  figure={<Cluster people={[jumper]} />}
                  title={jumper.participant.name}
                  value={`+${formatSteps(recap.jump.amount)}`}
                  unit="steps"
                  note={
                    <>
                      Above their own average, on a <N>{formatSteps(recap.jump.steps)}</N> day.
                    </>
                  }
                />
              )
            ) : (
              <Card label="Biggest jump" empty="Nobody jumped yet. The first day only sets the grid." />
            )}

            {recap.battle && ahead && behind ? (
              <Card
                label="Closest battle"
                figure={<Cluster people={[ahead, behind]} />}
                title={`${ahead.participant.name} vs ${behind.participant.name}`}
                value={formatSteps(recap.battle.gap)}
                unit={recap.battle.gap === 1 ? "step apart" : "steps apart"}
                note={recap.battle.gap > 0 ? `That is ${walkingTime(recap.battle.gap)} of walking.` : "Dead level. Somebody blink."}
              />
            ) : (
              <Card label="Closest battle" empty="It takes two players to make a battle." />
            )}

            <Card
              label="Boss report"
              figure={<IconCoin name={bossIcon} tone="grape" size={44} />}
              title={recap.boss.name}
              value={formatSteps(recap.boss.damage)}
              unit="damage"
              note={
                recap.boss.status === "ko" ? (
                  "Knocked out. The group did that."
                ) : recap.boss.status === "escaped" ? (
                  <>
                    Escaped with <N>{recap.boss.hpLeftPct}%</N> HP.
                  </>
                ) : (
                  <>
                    <N>{recap.boss.hpLeftPct}%</N> HP left at midnight.
                  </>
                )
              }
            />

            <Card
              label="Group total"
              figure={<IconCoin icon={Footprints} tone="card" size={44} />}
              title="Everyone combined"
              value={formatSteps(recap.group.steps)}
              unit="steps"
              note={
                <>
                  {recap.group.km > 0 && (
                    <>
                      <N>{formatSteps(recap.group.km)}</N> km.{" "}
                    </>
                  )}
                  About <N>{formatSteps(each)}</N> each.
                </>
              }
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
