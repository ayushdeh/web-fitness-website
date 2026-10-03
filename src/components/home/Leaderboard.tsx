"use client";

import { ChevronDown, Medal } from "lucide-react";
import { LayoutGroup, motion } from "motion/react";
import { useId, useState, useSyncExternalStore, type ReactNode } from "react";

import { Segmented } from "@/components/kit/controls";
import { Flame, SnowCap } from "@/components/kit/glyphs";
import { heatColor, heatLevel } from "@/components/kit/heat";
import { spring } from "@/components/kit/motion";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Button, Empty, ForFun, MoveChip, RankPlate, SectionTitle } from "@/components/kit/ui";
import { compactSteps, formatSteps, plural } from "@/lib/format";

import { withNums } from "./HomeText";
import type { LeaderboardModel, LeaderRow } from "./LeaderModel";

type Tab = "season" | "today" | "week";
type Secondary = "gap" | "next" | "today" | "avg";
type Relation = "you" | "nemesis" | "hunter" | null;

const SECONDARY: { id: Secondary; chip: string; head: string }[] = [
  { id: "gap", chip: "Gap", head: "Gap to leader" },
  { id: "next", chip: "Next", head: "To next place" },
  { id: "today", chip: "Today", head: "Today" },
  { id: "avg", chip: "7d avg", head: "7-day average" },
];

/* ── the secondary-column choice lives in localStorage, read as an external store ── */

const SECONDARY_KEY = "wa:lb:secondary";
const secondaryListeners = new Set<() => void>();
/** Covers private mode, where localStorage refuses writes: the choice then lasts for the visit. */
let secondaryMemory: Secondary | null = null;

function isSecondary(value: unknown): value is Secondary {
  return SECONDARY.some((s) => s.id === value);
}

function subscribeSecondary(onChange: () => void): () => void {
  const onStorage = () => {
    secondaryMemory = null;
    onChange();
  };
  secondaryListeners.add(onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    secondaryListeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function readSecondary(): Secondary {
  if (secondaryMemory) return secondaryMemory;
  try {
    const stored = localStorage.getItem(SECONDARY_KEY);
    return isSecondary(stored) ? stored : "gap";
  } catch {
    return "gap";
  }
}

function writeSecondary(next: Secondary): void {
  secondaryMemory = next;
  try {
    localStorage.setItem(SECONDARY_KEY, next);
  } catch {
    // Private mode: kept in memory only.
  }
  secondaryListeners.forEach((listener) => listener());
}

/* ── Chill Mode is a data attribute on <html> ── */

function subscribeCalm(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-calm"] });
  return () => observer.disconnect();
}

const readCalm = () => document.documentElement.dataset.calm === "true";

/* ── small pieces ── */

const MEDAL_LABEL = { gold: "Gold", silver: "Silver", bronze: "Bronze" } as const;
// On phones under 380px the name column is about 85px wide: the pills are set tighter so the score beside them does not slice them.
const TINY_CHIP = "!min-h-5 !px-2 !text-[10px] max-[380px]:!px-1.5 max-[380px]:!tracking-normal";

function MedalChip({ medal }: { medal: "gold" | "silver" | "bronze" }) {
  // Medals are a for-fun award, so gold is grape here: jackpot yellow is kept for money.
  return (
    <span className={`chip ${TINY_CHIP} ${medal === "gold" ? "face-grape" : ""}`}>
      <Medal size={11} strokeWidth={3} aria-hidden="true" />
      {MEDAL_LABEL[medal]}
    </span>
  );
}

/** "12.4" for 12,400 steps: the mini heat cells count in thousands. */
function thousands(steps: number): string {
  return steps <= 0 ? "0" : (steps / 1000).toFixed(1);
}

interface RowProps {
  row: LeaderRow;
  tab: Tab;
  /** Position in the current tab's order, starting at 1. */
  place: number;
  secondary: Secondary;
  relation: Relation;
  open: boolean;
  onToggle: () => void;
  calm: boolean;
  model: LeaderboardModel;
  /** Today's bars are drawn against this many steps (the day leader, or the goal if nobody is there yet). */
  scale: number;
}

function Row({ row, tab, place, secondary, relation, open, onToggle, calm, model, scale }: RowProps) {
  const panelId = useId();
  const { phase, goal, allZero } = model;
  const live = phase === "live";
  const isYou = relation === "you";
  // On the frost face everything is ink in both themes; elsewhere follow the theme.
  const muted = isYou ? "text-ink-2" : "text-text-2";

  let primary: string;
  let primaryLabel: string;
  let second: string | null = null;
  let caption: ReactNode;

  if (tab === "season") {
    primary = formatSteps(row.total);
    primaryLabel = "Total steps";
    // With no steps anywhere, rank 1 is only first in the alphabet: there is no leader and no gap to report.
    if (allZero) second = null;
    else if (secondary === "gap") second = row.rank === 1 ? "leader" : row.gapToLeader === 0 ? "level" : `−${formatSteps(row.gapToLeader)}`;
    else if (secondary === "next") second = row.gapToNext === null ? "in front" : `${formatSteps(row.gapToNext)} to pass`;
    else if (secondary === "today") second = live ? `${formatSteps(row.today)} today` : null;
    else second = `${formatSteps(row.recentAvg)} a day`;
    caption = row.stale ? (
      <span className={`chip face-ko ${TINY_CHIP}`}>{row.stale}</span>
    ) : live ? (
      withNums(secondary === "today" ? `avg ${formatSteps(row.recentAvg)}/day` : `today ${formatSteps(row.today)}`, "num-sm")
    ) : phase === "finished" ? (
      "final total"
    ) : (
      "waiting for the start"
    );
  } else if (tab === "today") {
    primary = formatSteps(row.today);
    primaryLabel = "Steps today";
    second = `season #${row.rank}`;
    caption =
      row.today >= goal ? (
        <span className={`chip face-go ${TINY_CHIP}`}>Goal hit</span>
      ) : row.stale ? (
        <span className={`chip face-ko ${TINY_CHIP}`}>{row.stale}</span>
      ) : row.today > 0 ? (
        withNums(`${formatSteps(goal - row.today)} to goal`, "num-sm")
      ) : (
        "nothing logged yet"
      );
  } else {
    primary = row.cup?.display ?? "0";
    primaryLabel = "Week Cup score";
    second = row.cup?.partner ? `with ${row.cup.partner}` : null;
    caption = row.cup?.medal ? <MedalChip medal={row.cup.medal} /> : withNums(`season #${row.rank}`, "num-sm");
  }

  /** Still behind the leader with days left to do something about it. */
  const chasing = live && row.rank > 1 && !allZero;
  const pct = Math.min(100, (row.today / Math.max(scale, 1)) * 100);
  const goalPct = Math.min(100, (goal / Math.max(scale, 1)) * 100);

  const tag =
    relation === "you" ? (
      <span className="sticker face-ice !rounded-lg !border-2 !px-2 !py-0.5 text-[11px] !shadow-[0_0_0_2px_var(--color-snow),2px_2px_0_2px_var(--color-plate)]">You</span>
    ) : tab !== "season" || allZero ? null : relation === "nemesis" ? (
      <span className={`chip face-pow ${TINY_CHIP}`}>Nemesis</span>
    ) : relation === "hunter" ? (
      <span className={`chip ${TINY_CHIP}`}>Hunter</span>
    ) : null;
  const closeChip =
    tab === "season" && row.closeGap !== null ? (
      <span className={`chip face-pow ${TINY_CHIP}`}>
        Close · <span className="num text-[13px]">{formatSteps(row.closeGap)}</span>
        <span className="sr-only"> steps behind the player above</span>
      </span>
    ) : null;

  return (
    <motion.li layout={calm ? false : "position"} transition={spring.chunky} className={`plate plate-sm relative ${isYou ? "face-frost" : ""} ${closeChip || tag ? "max-lg:mt-1.5" : ""}`}>
      {/* Stuck on the row's top edge like labels, clear of the numbers on the right. */}
      {(closeChip || tag) && (
        <span className="pointer-events-none absolute -top-3 left-11 z-[3] flex items-center gap-1.5 lg:left-14">
          {tag}
          {closeChip}
        </span>
      )}

      <button type="button" aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={onToggle} className="relative flex min-h-16 w-full items-center gap-2 rounded-[8px] px-2 py-2 text-left max-[360px]:gap-1 max-[360px]:px-1.5 lg:gap-3 lg:px-3">
        {tab === "today" && (
          <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[8px]" aria-hidden="true">
            {pct > 0 && (
              <motion.span
                className="absolute inset-y-0 left-0 bg-go/30 lg:border-r-2 lg:border-edge"
                style={{ width: `${pct}%`, originX: 0 }}
                initial={calm ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={spring.glide}
              />
            )}
            {/* Phones: a short tick on the top edge, so the goal mark never runs through a name or a number. */}
            <span className={`absolute top-0 h-2 border-l-2 border-edge lg:inset-y-0 lg:h-auto lg:border-dashed lg:border-edge/60 ${goalPct >= 100 ? "max-lg:hidden" : ""}`} style={{ left: `calc(${goalPct}% - 2px)` }} />
          </span>
        )}

        <span className="relative flex w-8 shrink-0 flex-col items-center gap-1">
          <RankPlate rank={place} money={tab === "season" && !allZero} />
          {tab === "season" && <MoveChip delta={row.rankDelta} />}
        </span>
        <StickerAvatar participant={{ name: row.name, colorIndex: row.colorIndex }} size={36} freshness={live ? row.freshness : undefined} crown={tab === "today" && row.leadsToday} />
        <span className="relative min-w-0 flex-1">
          <span className="name block truncate">{row.name}</span>
          <span className="caption block truncate">{caption}</span>
        </span>

        {tab === "season" && (
          <>
            <span className={`num num-sm relative hidden w-[74px] shrink-0 text-right xl:block ${row.rank === 1 || allZero ? muted : ""}`}>{row.rank === 1 || allZero ? "—" : row.gapToLeader === 0 ? "level" : `−${formatSteps(row.gapToLeader)}`}</span>
            <span className={`num num-sm relative hidden w-[74px] shrink-0 text-right xl:block ${row.gapToNext === null || allZero ? muted : ""}`}>{row.gapToNext === null || allZero ? "—" : formatSteps(row.gapToNext)}</span>
            <span className={`num num-sm relative hidden w-[74px] shrink-0 text-right xl:block ${live ? "" : muted}`}>{live ? formatSteps(row.today) : "—"}</span>
            <span className="num num-sm relative hidden w-[74px] shrink-0 text-right xl:block">{formatSteps(row.recentAvg)}</span>
          </>
        )}

        <span className="relative shrink-0 text-right xl:w-[120px]">
          <span className="sr-only">{primaryLabel}: </span>
          {/* Below 360px the name column would be cut to two or three letters, so the score gives up a little size. */}
          <span className={`num num-lg block ${tab === "week" ? "max-[360px]:text-[19px]" : "max-[360px]:text-[20px]"}`}>{primary}</span>
          {second && <span className={`block text-[11px] font-bold leading-[18px] ${muted} ${tab === "season" ? "xl:hidden" : ""}`}>{withNums(second, "num-sm")}</span>}
        </span>
        <ChevronDown size={16} strokeWidth={3} className={`relative hidden shrink-0 transition-transform sm:block ${muted} ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        <ChevronDown size={12} strokeWidth={3.5} className={`absolute bottom-0 left-1/2 -ml-1.5 transition-transform sm:hidden ${muted} ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <motion.div id={panelId} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-3 border-t-2 border-dashed border-edge/40 px-2 pb-3 pt-3 lg:px-3">
          <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <span className="label">Last 7 days</span>
              <span className={`text-[11px] font-bold ${muted}`}>steps, in thousands</span>
            </div>
            <ol className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {row.last7.map((cell) => {
                const future = cell.steps === null;
                const level = future ? 0 : heatLevel(cell.steps ?? 0);
                return (
                  <li key={cell.day} className="flex min-w-0 flex-col items-center gap-0.5">
                    <span
                      className={`num flex h-8 w-full items-center justify-center rounded-lg border-2 text-[13px] !font-semibold ${future ? "border-dashed border-edge/40" : `border-edge ${level ? "text-ink" : "text-text-2"}`}`}
                      style={future ? undefined : { background: heatColor(cell.steps ?? 0) }}
                      aria-hidden="true"
                    >
                      {future ? "" : thousands(cell.steps ?? 0)}
                    </span>
                    <span className={`text-[10px] font-bold leading-none ${muted}`} aria-hidden="true">
                      {cell.label}
                    </span>
                    <span className="sr-only">{future ? `${cell.label}: still to come` : `${cell.label}: ${formatSteps(cell.steps ?? 0)} steps`}</span>
                  </li>
                );
              })}
            </ol>
          </div>

          <dl className="grid grid-cols-3 gap-2">
            <div className="well flex flex-col justify-between gap-1 px-2 py-1.5 text-text max-[350px]:px-1.5">
              <dt className="label !text-[10px] text-text-2 max-[350px]:tracking-normal">7-day average</dt>
              <dd className="num num-md max-[350px]:text-[18px]">{formatSteps(row.recentAvg)}</dd>
            </div>
            <div className="well flex flex-col justify-between gap-1 px-2 py-1.5 text-text max-[350px]:px-1.5">
              <dt className="label !text-[10px] text-text-2 max-[350px]:tracking-normal">Catch-up pace</dt>
              <dd className="num num-md max-[350px]:text-[18px]">
                {chasing ? (
                  // A lakh or more does not fit the tile on a phone, so it is shortened like the projection beside it.
                  `+${row.catchUpPerDay >= 100_000 ? compactSteps(row.catchUpPerDay) : formatSteps(row.catchUpPerDay)}`
                ) : (
                  <>
                    <span aria-hidden="true">—</span>
                    <span className="sr-only">{row.rank === 1 ? "Leading" : "Not running"}</span>
                  </>
                )}
              </dd>
            </div>
            <div className="well flex flex-col justify-between gap-1 px-2 py-1.5 text-text max-[350px]:px-1.5">
              <dt className="label !text-[10px] text-text-2 max-[350px]:tracking-normal">{phase === "finished" ? "Final total" : "Projected finish"}</dt>
              <dd className="num num-md max-[350px]:text-[18px]">{compactSteps(row.projectedTotal)}</dd>
            </div>
          </dl>
          {chasing && <p className={`-mt-1 text-[12px] font-bold leading-snug ${muted}`}>Catch-up pace: extra steps a day, on top of the leader&rsquo;s own pace, to draw level by the buzzer.</p>}

          <div className="well relative mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 px-3 pb-2 pt-3.5 text-[13px] font-bold text-text lg:py-2">
            <ForFun className="absolute -top-3 right-2" />
            <span>
              Level <span className="num num-sm">{row.level}</span> · {row.title}
            </span>
            <span className="inline-flex items-center gap-1">
              <Flame tier={row.flameTier} size={18} />
              Streak <span className="num num-sm">{row.streak}</span>
            </span>
            <span>{withNums(plural(row.stickers, "sticker"), "num-sm")}</span>
          </div>

          <div className="flex pl-1 pt-1">
            <Button href={`/p/${row.id}`}>Profile</Button>
          </div>
        </motion.div>
      )}
    </motion.li>
  );
}

/**
 * The standings. SEASON is the money table: a plain sort by total steps, with
 * one secondary number per row. TODAY and WEEK re-sort the same rows for fun,
 * and the rows hop to their new places when the tab changes.
 */
export function Leaderboard({ model }: { model: LeaderboardModel }) {
  const [tab, setTab] = useState<Tab>("season");
  const [openId, setOpenId] = useState<string | null>(null);
  const secondary = useSyncExternalStore(subscribeSecondary, readSecondary, (): Secondary => "gap");
  const calm = useSyncExternalStore(subscribeCalm, readCalm, () => false);

  const { rows, phase, goal, allZero, status } = model;
  const live = phase === "live";
  const byId = new Map(rows.map((row) => [row.id, row]));
  const pick = (ids: string[]) => ids.map((id) => byId.get(id)).filter((row): row is LeaderRow => row !== undefined);
  const ordered = tab === "season" ? rows : tab === "today" ? pick(model.todayOrder) : pick(model.weekOrder);
  const dayBest = Math.max(0, ...rows.map((row) => row.today));
  const showRows = rows.length > 0 && !(tab === "today" && !live);
  const moneyLine = tab === "season" && !allZero && rows.length > 1;
  const secondaryHead = SECONDARY.find((s) => s.id === secondary)?.head ?? "";
  const primaryHead = tab === "season" ? "Total steps" : tab === "today" ? "Steps today" : "Cup score";

  const changeTab = (next: Tab) => {
    setTab(next);
    setOpenId(null);
  };

  const note = !rows.length
    ? "No players yet. The organiser adds them, then the race is on."
    : tab === "today" && !live
      ? phase === "upcoming"
        ? "The season has not started. Stretch."
        : "The buzzer has gone. Today's steps are yours to keep."
      : tab === "today" && dayBest === 0
        ? "No steps yet today. The scoreboard is judging you quietly."
        : tab === "season" && allZero
          ? "No steps on the board yet. The first sync takes the lead."
          : null;

  return (
    <div>
      <SectionTitle title="High scores" sub="Total steps since 1 Oct. The highest total at the buzzer takes the whole pot." tone="jackpot" />

      <div className="plate relative">
        <SnowCap />

        <div className="flex flex-col gap-3 p-3 pt-4 lg:p-4 lg:pt-5">
          <Segmented
            label="Standings view"
            className="w-full"
            value={tab}
            onChange={changeTab}
            options={[
              { id: "season", label: "Season", sub: "decides the pot" },
              { id: "today", label: "Today", sub: "for fun" },
              { id: "week", label: "Week", sub: "for fun" },
            ]}
          />

          {tab === "season" && (
            <>
              <div className="flex flex-wrap items-center gap-2 py-1 xl:hidden" role="group" aria-label="Second number on each row">
                {SECONDARY.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="chip relative after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-['']"
                    data-selected={secondary === s.id}
                    aria-pressed={secondary === s.id}
                    onClick={() => writeSecondary(s.id)}
                  >
                    {withNums(s.chip)}
                  </button>
                ))}
              </div>
              <p className="caption hidden xl:block">A plain sort by total steps. Nothing else on this site moves the money.</p>
            </>
          )}

          {tab === "today" && (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="name">{withNums(model.todayLabel, "text-[18px]")}</p>
                <p className="caption">{withNums(`Most steps by midnight wears the crown. The line marks ${formatSteps(goal)}.`, "num-sm")}</p>
              </div>
              <ForFun className="mt-1 shrink-0" />
            </div>
          )}

          {tab === "week" && (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="name">
                  {withNums(model.cup.title, "text-[18px]")} · {model.cup.rule}
                </p>
                <p className="caption">{withNums(`${model.cup.text} ${model.cup.note}`, "num-sm")}</p>
              </div>
              <ForFun className="mt-1 shrink-0" />
            </div>
          )}

          <p className="caption flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className={`chip ${status.tone === "card" ? "" : `face-${status.tone}`}`}>{status.chip}</span>
            <span>{withNums(status.line, "num-sm")}</span>
            {status.updated && <span>{withNums(status.updated, "num-sm")}</span>}
          </p>
        </div>

        <div className="rounded-b-[17px] border-t-[3px] border-edge bg-well p-2 lg:p-3">
          {note && (
            <div className={showRows ? "mb-3" : ""}>
              <Empty>{note}</Empty>
            </div>
          )}

          {showRows && (
            <>
              <div className="mb-2 flex items-end gap-2 px-2.5 lg:gap-3 lg:px-3.5" aria-hidden="true">
                <span className="label min-w-0 flex-1 !text-[10px] text-text-2">Player</span>
                {tab === "season" &&
                  SECONDARY.map((s) => (
                    <span key={s.id} className="label hidden w-[74px] shrink-0 text-right !text-[10px] text-text-2 xl:block">
                      {s.head}
                    </span>
                  ))}
                <span className="label shrink-0 text-right !text-[10px] text-text-2 xl:w-[120px]">
                  {primaryHead}
                  {tab === "season" && <span className="xl:hidden"> / {secondaryHead}</span>}
                </span>
                <span className="hidden w-4 shrink-0 sm:block" />
              </div>

              <LayoutGroup>
                <ol className="flex flex-col gap-2.5">
                  {ordered.flatMap((row, index) => {
                    const relation: Relation = row.id === model.viewerId ? "you" : row.id === model.nemesisId ? "nemesis" : row.id === model.hunterId ? "hunter" : null;
                    const item = (
                      <Row
                        key={row.id}
                        row={row}
                        tab={tab}
                        place={tab === "season" ? row.rank : index + 1}
                        secondary={secondary}
                        relation={relation}
                        open={openId === row.id}
                        onToggle={() => setOpenId(openId === row.id ? null : row.id)}
                        calm={calm}
                        model={model}
                        scale={Math.max(goal, dayBest)}
                      />
                    );
                    if (!(moneyLine && index === 0)) return [item];
                    return [
                      item,
                      <motion.li key="money-line" layout={calm ? false : "position"} transition={spring.chunky} className="flex items-center gap-2 px-1">
                        <span className="h-0 min-w-3 flex-1 border-t-[3px] border-dashed border-jackpot-deep" aria-hidden="true" />
                        <span className="chip face-jackpot !whitespace-normal text-center !normal-case !tracking-normal">below this line, you are a sponsor</span>
                        <span className="h-0 min-w-3 flex-1 border-t-[3px] border-dashed border-jackpot-deep" aria-hidden="true" />
                      </motion.li>,
                    ];
                  })}
                </ol>
              </LayoutGroup>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
