import { Check, Crown, Flame as FlameIcon, Star, Sticker, Swords, Trophy, X, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { Flame, Rupee } from "@/components/kit/glyphs";
import { Paisa } from "@/components/kit/Paisa";
import { Reveal } from "@/components/kit/Reveal";
import { Button, IconCoin, SectionTitle, SpeechBubble } from "@/components/kit/ui";
import { Faq, type FaqEntry } from "@/components/rules/Faq";
import { PotLedger } from "@/components/rules/PotLedger";
import { N, nums, Point, Points, Ticket } from "@/components/rules/Ticket";
import { COMPETITION } from "@/lib/config";
import { getSeason, getViewerId } from "@/lib/data";
import { addDays, formatDay, istClock, weekdayName } from "@/lib/dates";
import { formatInr, formatSteps } from "@/lib/format";
import { BADGES, CUP_RULES, FLAME_TIERS, MAX_LEVEL, titleForLevel } from "@/lib/game";
import { playerById, type League } from "@/lib/league";

export const metadata: Metadata = {
  title: "Rules",
  description: "How the Winter Arc step race is counted, checked and paid out.",
};

const SOURCES = ["Apple Health", "Google Health / Fitbit", "Health Connect", "Garmin Connect", "WHOOP"];
const SHOWN = ["Steps", "Distance", "Active minutes", "Calories", "Workouts"];
const NEVER_SHOWN = ["Routes", "Maps", "Heart rate"];

const two = (value: number) => String(value).padStart(2, "0");

/** "1 Oct", or "Thu 1 Oct" with `long`, with the figure in the numeral face. */
function DayText({ day, long = false }: { day: string; long?: boolean }) {
  const [date, month] = formatDay(day).split(" ");
  return (
    <>
      {long && `${weekdayName(day)} `}
      <N>{date}</N> {month}
    </>
  );
}

/** The final sync deadline in IST, straight from the competition config. */
function Deadline() {
  const at = istClock(Date.parse(COMPETITION.finalSyncDeadline));
  return (
    <>
      <DayText day={at.day} /> <N>{at.day.slice(0, 4)}</N>, <N>{`${two(at.hour)}:${two(at.minute)}`}</N> IST
    </>
  );
}

/** Where the clock stands today, so the lock rule is not abstract. */
function ClockNow({ league }: { league: League }) {
  const lock = COMPETITION.lockAfterDays;
  if (league.phase === "upcoming") {
    return (
      <>
        The season starts on <DayText day={COMPETITION.startDate} long />. That first day can be corrected until the end of <DayText day={addDays(COMPETITION.startDate, lock)} long />.
      </>
    );
  }
  if (league.phase === "finished") {
    return league.nowMs <= Date.parse(COMPETITION.finalSyncDeadline) ? (
      <>
        The season is over. Late syncs stay open until <Deadline />.
      </>
    ) : (
      <>The books are closed. The result is final.</>
    );
  }
  // During the set-up period nothing locks before it ends, so the real date is the later of the two.
  const normalLock = addDays(league.today, lock);
  const lockDay = normalLock < COMPETITION.onboardingEnds ? COMPETITION.onboardingEnds : normalLock;
  return (
    <>
      It is day <N>{league.dayNumber}</N> of <N>{league.totalDays}</N>. Today&apos;s count (<DayText day={league.today} long />) can still change until the end of <DayText day={lockDay} long />.
      {league.today <= COMPETITION.onboardingEnds && (
        <>
          {" "}
          Set-up period: until the end of <DayText day={COMPETITION.onboardingEnds} long /> every day since <DayText day={COMPETITION.startDate} /> stays open, so everyone can connect a phone and fill in the first days.
        </>
      )}
    </>
  );
}

function FunLine({ icon, name, children }: { icon: LucideIcon; name: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <IconCoin icon={icon} tone="grape" size={32} />
      <div className="min-w-0 flex-1">
        <p className="name">{name}</p>
        <div className="mt-0.5">{children}</div>
      </div>
    </li>
  );
}

function ChipGroup({ label, items, icon: Glyph }: { label: string; items: string[]; icon: LucideIcon }) {
  return (
    <div>
      <p className="label mb-2 text-text-2">{label}</p>
      <ul className="flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item} className="chip">
            <Glyph size={12} strokeWidth={3.5} aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function RulesPage() {
  const [season, viewerId] = await Promise.all([getSeason(), getViewerId()]);
  const { league } = season;
  const viewer = viewerId ? playerById(league, viewerId) : undefined;
  const count = league.players.length;
  const buyIn = formatInr(league.buyInInr);
  const goal = formatSteps(league.dailyGoal);
  const lock = COMPETITION.lockAfterDays;
  const anomaly = formatSteps(COMPETITION.anomalySteps);
  const cursed = BADGES.filter((badge) => badge.rarity === "cursed").length;
  const roster = league.players.map((p) => p.participant).sort((a, b) => a.name.localeCompare(b.name));

  const faq: FaqEntry[] = [
    {
      id: "steps-in",
      question: "How do I get my steps in?",
      answer: (
        <>
          <p>
            {viewer
              ? `You are signed in as ${viewer.participant.name}, so the hard part is done.`
              : "Open your personal join link once. The organiser sends it to you privately, and it signs this phone in as you."}{" "}
            Then set your phone up on the{" "}
            <Link href="/sync" className="link">
              Log page
            </Link>{" "}
            and it sends your daily total by itself.
          </p>
          <p className="caption">No link yet? Ask the organiser. You can watch the race without one.</p>
        </>
      ),
    },
    {
      id: "watch-differs",
      question: "Why is my number different from my watch?",
      answer: (
        <>
          <p>The site shows what your declared source last sent. Watches upload late, and other apps on the same phone count a little differently.</p>
          <p>Sync your watch to its own app, wait a few minutes and look again. If the two still disagree, the source app wins and the organiser corrects the day.</p>
        </>
      ),
    },
    {
      id: "missed-sync",
      question: "What if I miss a sync?",
      answer: (
        <>
          <p>
            Nothing is lost. Your phone can still update a day for <N>{lock}</N> days after it ends, and late wearables have until <Deadline />.
          </p>
          <p>After a day locks, send the organiser a screenshot of your source app and they will set it for you. The change shows up in the ledger.</p>
        </>
      ),
    },
    {
      id: "no-strava",
      question: "Why is there no Strava?",
      answer: (
        <>
          <p>Two reasons. Strava&apos;s API has no step counts at all, and its terms forbid showing one person&apos;s activities to anybody else.</p>
          <p>A leaderboard is exactly that, so Strava stays out of it.</p>
        </>
      ),
    },
    {
      id: "provisional",
      question: "What does provisional mean?",
      answer: (
        <>
          <p>Today&apos;s numbers. They keep moving until midnight IST and everyone syncs at a different time, so anything based on today is marked provisional.</p>
          <p>Crowns, medals and overtakes are only decided on days that have finished.</p>
        </>
      ),
    },
    {
      id: "paisa",
      question: "Who is Paisa?",
      answer: (
        <>
          <p>The jackpot, with legs. A gold rupee coin in pink trainers who runs just ahead of whoever is leading.</p>
          <p>Be in front when the season ends on <DayText day={COMPETITION.endDate} /> and Paisa goes home with you.</p>
        </>
      ),
    },
  ];

  return (
    <>
      {/* ── the rule that pays ── */}
      <section className="section">
        <div className="wrap">
          <div className="stack mx-auto max-w-[720px] !gap-5">
            <header className="flex items-end justify-between gap-3">
              <div className="min-w-0 pb-1">
                <h1 className="display title-xl max-[339px]:text-[28px] max-[339px]:leading-[27px]">Game manual</h1>
                <p className="mt-2.5 font-extrabold leading-snug">The rules of the step race, in plain words.</p>
              </div>
              <div className="flex shrink-0 flex-col items-end">
                <SpeechBubble side="right" className="mb-3.5 !max-w-[148px] sm:!max-w-[220px]">
                  Most steps takes me home.
                </SpeechBubble>
                <Paisa mood="wink" act={season.act} size={76} className="mr-3 lg:h-[110px] lg:w-[96px]" />
              </div>
            </header>

            <h2 className="sr-only">The money rule</h2>
            <Ticket number={1} title="The one that pays" lead="The only rule that decides the money." tone="jackpot">
              <p className="text-[19px] font-black leading-snug lg:text-[22px]">
                Highest total steps from <DayText day={COMPETITION.startDate} /> <N>00:00</N> to <DayText day={COMPETITION.endDate} /> <N>23:59</N> IST takes the whole jackpot.
              </p>
              <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-t-2 border-ink/25 pt-3">
                <div>
                  <p className="label">Jackpot</p>
                  <p className="num num-xl mt-1 flex items-center gap-1.5">
                    <Rupee className="h-[0.72em] w-auto" />
                    <span aria-hidden="true">{formatSteps(league.potInr)}</span>
                    <span className="sr-only">{formatSteps(league.potInr)} rupees</span>
                  </p>
                </div>
                <p className="caption pb-1 sm:text-right">
                  {count > 0 ? (
                    <>
                      <N>{count}</N> {count === 1 ? "player" : "players"} × <N>{buyIn}</N>
                    </>
                  ) : (
                    <>
                      <N>{buyIn}</N> for every player who joins
                    </>
                  )}
                  <br />
                  Winner takes all of it.
                </p>
              </div>
              <p className="caption">Nothing else on this site moves a single rupee.</p>
            </Ticket>
          </div>
        </div>
      </section>

      {/* ── how steps are counted ── */}
      <section className="section section-band">
        <div className="wrap">
          <div className="stack mx-auto max-w-[720px] !gap-5">
            <h2 className="label text-text-2">How steps are counted and checked</h2>

            <Reveal>
              <Ticket number={2} title="The clock" lead="Midnight in India is the only midnight." on="band">
                <Points>
                  <Point>A day is a calendar day in India time (IST), midnight to midnight, wherever you happen to be walking.</Point>
                  <Point>
                    Travelling? Hourly counts are filed by their exact time in India. A phone that only sends whole-day totals has each one filed under the India day that holds most of it, so tell the organiser before a long trip. Anyone abroad on the last day has their final day checked against an hour-by-hour screenshot before the pot is paid.
                  </Point>
                  <Point>
                    A day locks <N>{lock}</N> days after it ends. After that, only the organiser can change it. Until then a phone can add steps to it (a watch uploading late) but cannot take any away.
                  </Point>
                  <Point>
                    Set-up period: nothing locks until the end of <DayText day={COMPETITION.onboardingEnds} long />, so everyone can connect a phone and fill in the first days.
                  </Point>
                  <Point>
                    Late wearables can sync until <Deadline />. Then the result is final.
                  </Point>
                </Points>
                <div className="well p-3">
                  <p className="label mb-1.5 text-text-2">Right now</p>
                  <p>
                    <ClockNow league={league} />
                  </p>
                </div>
              </Ticket>
            </Reveal>

            <Reveal index={1}>
              <Ticket number={3} title="What counts" lead="One player, one source. Your watch and your phone are not a tag team." on="band">
                <Points>
                  <Point>
                    One declared step source per player for the whole season:
                    <span className="mt-2 flex flex-wrap gap-2">
                      {SOURCES.map((source) => (
                        <span key={source} className="chip">
                          {source}
                        </span>
                      ))}
                    </span>
                  </Point>
                  <Point>Sources are never added together.</Point>
                  <Point>Only steps the device records itself. Entries typed into Apple Health or Health Connect do not count.</Point>
                  <Point>Cycling, swimming and gym sessions are not converted into steps.</Point>
                  <Point>One switch is allowed for a broken or lost device. Agree it with the organiser first; it is never backdated.</Point>
                </Points>
                {viewer && (
                  <div className="well face-frost p-3">
                    <p className="label mb-1.5">Your declared source</p>
                    <p className="font-extrabold">{viewer.participant.device || "Not declared yet. Tell the organiser which device you are using."}</p>
                  </div>
                )}
              </Ticket>
            </Reveal>

            <Reveal index={2}>
              <Ticket number={4} title="Proof and edits" lead="Every change leaves a receipt." on="band">
                <Points>
                  <Point>
                    Every change to a past day is public in{" "}
                    <Link href="/sync#ledger" className="link">
                      the ledger
                    </Link>
                    : who, which day, the old number and the new one.
                  </Point>
                  <Point>
                    A day of <N>{anomaly}+</N> steps is flagged and needs proof: a recorded workout or an hourly screenshot.
                  </Point>
                  <Point>The organiser spot-checks one screenshot of each player&apos;s source app every week. The top three get a full check before the pot is paid.</Point>
                  <Point>When the site and the source app disagree, the source app wins.</Point>
                </Points>
              </Ticket>
            </Reveal>

            <Reveal index={3}>
              <Ticket number={5} title="Ties" lead="Unlikely. Written down anyway." on="band">
                <p className="text-[17px] font-black leading-snug">Equal totals at the deadline split the pot.</p>
                <p className="caption">Equal means equal to the last step. Total steps stay the only thing that decides the money.</p>
              </Ticket>
            </Reveal>

            <Reveal index={4}>
              <Ticket number={6} title="Fair play" lead="Walk the steps yourself." on="band">
                <Points>
                  <Point>No phone shakers, no step bots, no pets wearing watches, and nobody else carrying your device.</Point>
                  <Point>An honest mistake is corrected. Deliberate fiddling forfeits the buy-in.</Point>
                  <Point>Disputes go to a group vote. The people involved sit it out.</Point>
                </Points>
              </Ticket>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── what does not pay ── */}
      <section className="section">
        <div className="wrap">
          <div className="stack mx-auto max-w-[720px] !gap-5">
            <h2 className="label text-text-2">What does not pay, and what stays private</h2>

            <Reveal>
              <Ticket number={7} title="For fun only" lead="Bragging rights. Zero rupees." tone="grape">
                <p className="text-[17px] font-black leading-snug">XP, levels, stickers, crowns, bosses, Week Cups and streaks never touch the pot.</p>
                <ul className="stack !gap-4">
                  <FunLine icon={Star} name="XP and levels">
                    <p>
                      Steps, goal days and workouts earn XP. XP earns levels, from {titleForLevel(1)} up to {titleForLevel(MAX_LEVEL)}.
                    </p>
                  </FunLine>
                  <FunLine icon={Sticker} name="Stickers">
                    <p>
                      <N>{BADGES.length}</N> to collect. <N>{cursed}</N> of them are cursed, and nobody wants those.
                    </p>
                  </FunLine>
                  <FunLine icon={Crown} name="Day Crown">
                    <p>Most steps on a finished day takes that day&apos;s crown. Ties share it.</p>
                  </FunLine>
                  <FunLine icon={Swords} name="Bosses">
                    <p>A new boss every week. Every step anyone walks is damage, so the whole group beats it together or it escapes.</p>
                  </FunLine>
                  <FunLine icon={Trophy} name="Week Cup">
                    <p>Medals for the week&apos;s top three. The rule rotates so different people can win:</p>
                    <ul className="stack mt-2 !gap-1.5">
                      {Object.values(CUP_RULES).map((rule) => (
                        <li key={rule.name} className="caption">
                          <span className="font-black text-text">{rule.name}.</span> {nums(rule.text)}
                        </li>
                      ))}
                    </ul>
                  </FunLine>
                  <FunLine icon={FlameIcon} name="Streaks">
                    <p>
                      <N>{goal}</N> steps a day keeps a streak. Miss a day and it starts again. The flame changes as it grows:
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {FLAME_TIERS.map((tier, i) => (
                        <li key={tier.at} className="chip">
                          <Flame tier={i + 1} size={16} />
                          <N>{tier.at}</N>
                          <span className="sr-only">days: </span>
                          {tier.name}
                        </li>
                      ))}
                    </ul>
                  </FunLine>
                </ul>
              </Ticket>
            </Reveal>

            <Reveal index={1}>
              <Ticket number={8} title="Privacy" lead="Your steps are public here. Your route is not.">
                <p>The site shows steps, distance, active minutes, calories and workouts. No routes, no maps, no heart rate.</p>
                <ChipGroup label="Shown to the group" items={SHOWN} icon={Check} />
                <ChipGroup label="Never shown" items={NEVER_SHOWN} icon={X} />
                <p className="caption">
                  The whole story, including what is kept from Google Health and WHOOP, is on the{" "}
                  <Link href="/privacy" className="link">
                    privacy page
                  </Link>
                  .
                </p>
              </Ticket>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── the pot ── */}
      <section className="section section-band">
        <div className="wrap">
          <div className="mx-auto max-w-[720px]">
            <SectionTitle title="Pot ledger" sub="Every buy-in, and what they add up to." tone="jackpot" />
            <div className="stack">
              <PotLedger players={roster} buyInInr={league.buyInInr} potInr={league.potInr} viewerId={viewerId} />
              <p className="caption">The site does not handle money. Buy-ins are settled between friends, and the payout will be too.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── questions ── */}
      <section className="section">
        <div className="wrap">
          <div className="mx-auto max-w-[720px]">
            <SectionTitle title="Questions" sub="The ones the group keeps asking." tone="arcade" />
            <Faq entries={faq} />
            <div className="mt-6 flex flex-wrap gap-4 pl-1">
              <Button href="/sync">Log steps</Button>
              <Button href="/">High scores</Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
