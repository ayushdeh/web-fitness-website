"use client";

import { Check, Lock, TriangleAlert } from "lucide-react";
import { motion, useAnimate } from "motion/react";
import { startTransition, useActionState, useDeferredValue, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";

import { logStepsAction, type ActionState } from "@/app/actions";
import { celebrate } from "@/components/kit/confetti";
import { Segmented } from "@/components/kit/controls";
import { MoneyCoin } from "@/components/kit/glyphs";
import { spring } from "@/components/kit/motion";
import { numerals } from "@/components/kit/numerals";
import { Sfx } from "@/components/kit/Sfx";
import { Button, Empty } from "@/components/kit/ui";
import { attempt, UNREACHABLE } from "@/lib/attempt";
import { formatSteps, signed } from "@/lib/format";

import { applyKey, cleanDigits, impactOf, nameList, type PadKey, type Standing } from "./impact";
import { Numpad } from "./Numpad";
import { N } from "./parts";
import { useCalm } from "./useCalm";

export interface LogDay {
  /** IST day, YYYY-MM-DD. */
  day: string;
  /** "Today", "Yesterday", "2 days ago". */
  label: string;
  /** "Sat 3 Oct" */
  date: string;
  /** "3 Oct" */
  short: string;
  /** What the viewer already has logged for this day. */
  current: number;
}

interface LogStepsProps {
  /** The signed-in player, or null for a spectator (who can try the pad but not submit). */
  viewer: { id: string; name: string } | null;
  /** Every player's season total, for the live impact line. */
  standings: Standing[];
  /** Days still open for logging, newest first. */
  days: LogDay[];
  /** Days inside the lock window that cannot be logged, with the reason. */
  unavailable: { label: string; reason: string }[];
  /** Set when nothing can be logged at all (before the season, or after the books close). */
  closedReason: string | null;
  anomalySteps: number;
  maxSteps: number;
  /** Sample data: the action saves nothing, so the celebration plays as a preview. */
  demo: boolean;
}

interface Outcome extends ActionState {
  /** Counts submissions, so each result can be told apart and dismissed. */
  n: number;
  /** True when the site is on sample data and nothing was stored. */
  sample: boolean;
}

/** How the day picker lays out for a given number of open days: a row where it fits, two rows on phones for four (and for three under 360px). */
const PICKER_COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-2 min-[360px]:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-4",
};

/** The Coin Drop: the button's coin falls into the slot. Starts slow, then drops. */
const COIN_DROP_MS = 280;
const FLAP = [0.5, 0.1, 0.8, 0.4] as const;

/**
 * The manual path: pick a day, type the day's total on the pad, see what it does to the table, insert coin.
 * The value typed is the full total for that day and replaces whatever is logged.
 */
export function LogSteps({ viewer, standings, days, unavailable, closedReason, anomalySteps, maxSteps, demo }: LogStepsProps) {
  const calm = useCalm();
  const fieldId = useId();
  const impactId = useId();
  const [picked, setPicked] = useState(days[0]?.day ?? "");
  const [digits, setDigits] = useState("");
  const [drops, setDrops] = useState(0);
  const [dismissed, setDismissed] = useState(0);
  const [slot, animate] = useAnimate<HTMLDivElement>();

  const [outcome, dispatch, pending] = useActionState<Outcome | null, FormData>(async (previous, data) => {
    // The coin needs a moment to reach the slot before anything celebrates.
    const [result] = await Promise.all([attempt(() => logStepsAction(null, data)), new Promise((landed) => setTimeout(landed, calm ? 0 : COIN_DROP_MS + 40))]);
    const sample = demo && !result.ok && result !== UNREACHABLE;
    if (result.ok || sample) {
      const box = slot.current?.getBoundingClientRect();
      void celebrate("snow", box ? { x: (box.left + box.width / 2) / window.innerWidth, y: (box.top + box.height / 2) / window.innerHeight } : undefined);
      if ("vibrate" in navigator) navigator.vibrate(12);
    } else if (!calm && slot.current) {
      void animate(slot.current, { x: [0, -4, 4, -4, 4, 0] }, { duration: 0.24 });
    }
    if (result.ok) setDigits("");
    return { ...result, sample, n: (previous?.n ?? 0) + 1 };
  }, null);

  // On a phone the result lands below the button, often under the tab bar: bring it into view.
  const status = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  useEffect(() => {
    // Once per result; switching Chill Mode later must not scroll the page again.
    if (!outcome || outcome.n === shown.current) return;
    shown.current = outcome.n;
    status.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  }, [outcome, calm]);

  // The list of open days can change under us (a refresh after midnight), so never trust the stored pick blindly.
  const selected = days.find((d) => d.day === picked) ?? days[0];
  const typed = digits === "" ? null : Number(digits);
  const previewed = useDeferredValue(typed);
  const result = outcome && outcome.n !== dismissed ? outcome : null;
  const banked = Boolean(result && (result.ok || result.sample));
  const canSubmit = Boolean(viewer) && typed !== null && !pending;

  if (closedReason || !selected) {
    return <Empty>{closedReason ?? "No day is open for logging right now."}</Empty>;
  }

  const edit = (next: string) => {
    setDigits(next);
    if (outcome) setDismissed(outcome.n);
  };

  const pick = (day: string) => {
    setPicked(day);
    if (outcome) setDismissed(outcome.n);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;
    const data = new FormData(event.currentTarget);
    setDrops((count) => count + 1);
    startTransition(() => dispatch(data));
  };

  /** Digits and Backspace work from anywhere in the form, not only inside the entry field. */
  const typeAnywhere = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
    const key: PadKey | null = /^\d$/.test(event.key) ? (event.key as PadKey) : event.key === "Backspace" ? "back" : null;
    if (!key) return;
    event.preventDefault();
    edit(applyKey(digits, key, maxSteps));
  };

  return (
    <form onSubmit={submit} onKeyDown={typeAnywhere} noValidate className="stack">
      <input type="hidden" name="day" value={selected.day} />
      <input type="hidden" name="steps" value={digits} />

      <div className="flex flex-col gap-1.5">
        <span className="label text-text-2">Day</span>
        <Segmented
          label="Day to log"
          value={selected.day}
          onChange={pick}
          options={days.map((d) => ({ id: d.day, label: d.label, sub: d.short }))}
          className={`!grid w-full ${PICKER_COLUMNS[days.length] ?? PICKER_COLUMNS[4]} [&>button]:min-h-11 [&>button]:px-1`}
        />
        {unavailable.length > 0 && (
          <p className="caption flex items-start gap-1.5">
            <Lock size={13} strokeWidth={2.5} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>Not open: {unavailable.map((u) => `${u.label} (${u.reason})`).join(", ")}.</span>
          </p>
        )}
      </div>

      <div className="grid gap-[var(--card-gap)] lg:grid-cols-2 lg:gap-x-6">
        <div className="stack min-w-0 lg:col-start-1 lg:row-start-1">
          <div className="well px-3 pb-2 pt-2.5 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-arcade">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={fieldId} className="label text-text-2">
                Steps on {numerals(selected.date)}
              </label>
              <span className="chip">Manual</span>
            </div>
            <input
              id={fieldId}
              type="text"
              inputMode="none"
              autoComplete="off"
              enterKeyHint="done"
              placeholder="0"
              aria-describedby={impactId}
              value={typed === null ? "" : formatSteps(typed)}
              onChange={(event) => {
                const next = cleanDigits(event.target.value);
                if (Number(next) <= maxSteps) edit(next);
              }}
              className="num num-xl mt-1 block w-full min-w-0 bg-transparent text-right text-text outline-none placeholder:text-text-2 placeholder:opacity-40"
            />
            <p className="caption mt-1 text-right">
              {viewer ? (
                <>
                  Full-day total. Logged so far: <span className="num num-sm text-text">{formatSteps(selected.current)}</span>
                </>
              ) : (
                "The full-day total from your step app."
              )}
            </p>
          </div>

          <ImpactLine id={impactId} viewer={viewer} standings={standings} day={selected.date} before={selected.current} typed={previewed} />

          {typed !== null && typed >= anomalySteps && (
            <p className="flex items-start gap-2 text-[14px] font-extrabold leading-snug">
              <span className="chip face-fire shrink-0">
                <TriangleAlert size={12} strokeWidth={3} aria-hidden="true" />
                Flag
              </span>
              <span>
                <N>{formatSteps(typed)}</N> is a lot of steps. The day will be flagged for the organiser.
              </span>
            </p>
          )}
        </div>

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <Numpad value={digits} onChange={edit} max={maxSteps} />
        </div>

        <div ref={slot} className="relative flex flex-col items-center gap-2 pl-1 pt-1 lg:col-start-1 lg:row-start-2 lg:self-end">
          {!calm && drops > 0 && (
            <motion.span
              key={drops}
              className="pointer-events-none absolute left-1/2 top-[18px] -ml-3 block"
              initial={{ y: 0, scale: 1 }}
              animate={{ y: 36, scale: 0 }}
              transition={{ duration: COIN_DROP_MS / 1000, ease: FLAP }}
              aria-hidden="true"
            >
              <MoneyCoin size={24} />
            </motion.span>
          )}
          <Button type="submit" tone="coin" block aria-disabled={!canSubmit}>
            {calm && banked ? <Check size={22} strokeWidth={3} aria-hidden="true" /> : <MoneyCoin size={24} />}
            {pending ? "Counting" : "Insert coin"}
          </Button>
          <span className="h-2 w-11 rounded-full bg-edge" aria-hidden="true" />
        </div>

        <div ref={status} role="status" className="min-w-0 scroll-mb-24 scroll-mt-20 lg:col-span-2">
          {result ? (
            banked ? (
              <div className="flex flex-col items-center gap-2 text-center sm:flex-row sm:gap-4 sm:text-left">
                <motion.div key={result.n} className="shrink-0" initial={calm ? false : { opacity: 0, scale: 0.4, rotate: -14 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={spring.bouncy}>
                  <Sfx word="CHA-CHING" tone="jackpot" size={128} />
                </motion.div>
                <div className="flex min-w-0 flex-col items-center gap-1.5 sm:items-start">
                  {result.sample && <span className="chip face-fire">Sample data</span>}
                  <p className="font-extrabold leading-snug">{result.message}</p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-start gap-1.5">
                <span className="chip face-ko">Not saved</span>
                <p className="font-extrabold leading-snug">{result.message}</p>
              </div>
            )
          ) : (
            !viewer && (
              <p className="caption">
                The coin slot is for players. Open your personal join link first{demo ? ", or pick a player under View as in the footer" : ""}.
              </p>
            )
          )}
        </div>
      </div>

      <p className="caption">
        Typed-in numbers are tagged manual and listed in the{" "}
        <a href="#ledger" className="link">
          public ledger
        </a>
        . If your phone syncs that day later, its number replaces the typed one.
      </p>
    </form>
  );
}

interface ImpactLineProps {
  id: string;
  viewer: { id: string; name: string } | null;
  standings: Standing[];
  /** "Sat 3 Oct" */
  day: string;
  /** What is already logged for the chosen day. */
  before: number;
  /** The day's new total, or null while nothing is typed. */
  typed: number | null;
}

/** One live sentence under the entry: what this number does to your total and your place. */
function ImpactLine({ id, viewer, standings, day, before, typed }: ImpactLineProps) {
  const impact = viewer && typed !== null ? impactOf(standings, viewer.id, before, typed) : null;
  let body: ReactNode;

  if (!viewer) {
    body = <>Spectators can try the pad. Sign in and this line shows what a number does to the table.</>;
  } else if (typed === null || !impact) {
    body =
      before > 0 ? (
        <>
          <N>{formatSteps(before)}</N> is logged for {day}. Type the full-day total to replace it.
        </>
      ) : (
        <>Nothing logged for {day} yet. Type the full-day total from your step app.</>
      );
  } else if (impact.delta === 0) {
    body =
      typed === 0 ? (
        <>
          <N>0</N> steps for {day}. The sofa sends its regards.
        </>
      ) : (
        <>
          <N>{formatSteps(typed)}</N> is already logged for {day}. Nothing changes.
        </>
      );
  } else if (impact.delta > 0) {
    body = (
      <>
        <N>{signed(impact.delta)}</N> puts you on <N>{formatSteps(impact.newTotal)}</N>.{" "}
        {impact.newRank < impact.oldRank ? (
          <>
            That moves you past {nameList(impact.crossed)} to <N>#{impact.newRank}</N>.
          </>
        ) : impact.ahead ? (
          impact.ahead.gap === 0 ? (
            <>That draws you level with {impact.ahead.name}.</>
          ) : (
            <>
              Still <N>{formatSteps(impact.ahead.gap)}</N> behind {impact.ahead.name}.
            </>
          )
        ) : impact.behind ? (
          <>
            You stay <N>#1</N>, <N>{formatSteps(impact.behind.gap)}</N> clear of {impact.behind.name}.
          </>
        ) : null}
      </>
    );
  } else {
    body = (
      <>
        <N>{signed(impact.delta)}</N> takes you down to <N>{formatSteps(impact.newTotal)}</N>.{" "}
        {impact.newRank > impact.oldRank ? (
          <>
            That lets {nameList(impact.crossed)} past and leaves you <N>#{impact.newRank}</N>.
          </>
        ) : (
          <>
            You stay <N>#{impact.newRank}</N>.
          </>
        )}
      </>
    );
  }

  return (
    <p id={id} aria-live="polite" className="min-h-[66px] text-[15px] font-extrabold leading-snug">
      {body}
    </p>
  );
}
