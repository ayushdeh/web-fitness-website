"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { celebrate } from "@/components/kit/confetti";
import { formatSteps } from "@/lib/format";

/** The HP bar is always 20 segments, whatever the boss's HP. */
const SEGMENTS = 20;
/** What this browser last saw: `{ week, hpLeft }`. */
const SEEN_KEY = "wa:bossSeen";

interface Hit {
  /** HP lost since the last look. */
  damage: number;
  /** Segments that were still filled at the last look. */
  from: number;
  /** False in Chill Mode and for reduced motion: the text appears, nothing moves. */
  animate: boolean;
}

function segmentsFor(hpLeft: number, hp: number): number {
  return hp > 0 ? Math.max(0, Math.min(SEGMENTS, Math.ceil((hpLeft / hp) * SEGMENTS))) : 0;
}

function readSeen(): { week: number; hpLeft: number } | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "null");
    if (typeof value !== "object" || value === null) return null;
    const { week, hpLeft } = value as { week?: unknown; hpLeft?: unknown };
    return typeof week === "number" && typeof hpLeft === "number" ? { week, hpLeft } : null;
  } catch {
    return null;
  }
}

function writeSeen(week: number, hpLeft: number): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify({ week, hpLeft }));
  } catch {
    // Private mode: nothing is remembered, so the boss simply never flinches.
  }
}

interface BossStageProps {
  /** Competition week of this boss, so last week's HP is never compared with this week's. */
  week: number;
  hp: number;
  hpLeft: number;
  /** The <BossBlob/>, rendered on the server. */
  blob: ReactNode;
  /** Name, taunt and status chips, shown beside the blob. */
  children: ReactNode;
}

/**
 * The boss and its HP bar. When the card scrolls into view with less HP than this
 * browser saw last time, the boss takes the hit: a flash, a shake, the lost segments
 * drop off the bar and the damage number floats up. For fun only.
 */
export function BossStage({ week, hp, hpLeft, blob, children }: BossStageProps) {
  const root = useRef<HTMLDivElement>(null);
  const [hit, setHit] = useState<Hit | null>(null);
  const filled = segmentsFor(hpLeft, hp);

  useEffect(() => {
    const node = root.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        const seen = readSeen();
        writeSeen(week, hpLeft);
        if (!seen || seen.week !== week || seen.hpLeft <= hpLeft) return;
        const calm = document.documentElement.dataset.calm === "true" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const next: Hit = { damage: seen.hpLeft - hpLeft, from: segmentsFor(seen.hpLeft, hp), animate: !calm };
        // Let the card finish arriving before the boss takes the hit.
        timer = setTimeout(() => {
          setHit(next);
          if (hpLeft === 0) {
            const box = node.getBoundingClientRect();
            void celebrate("snow", { x: (box.left + 60) / window.innerWidth, y: (box.top + 60) / window.innerHeight });
          }
        }, 350);
      },
      { threshold: 0.6 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [week, hp, hpLeft]);

  const moving = hit?.animate === true;
  // Segments that were standing last time and are gone now.
  const broken = hit ? Array.from({ length: Math.max(0, hit.from - filled) }, (_, i) => filled + i) : [];

  return (
    <div ref={root} className="stack">
      <div className="flex items-center gap-3 lg:gap-5">
        {/* Re-keyed per hit so the shake plays again when more damage lands while the page is open. */}
        <motion.div key={hit ? `hit-${hit.damage}-${hpLeft}` : "idle"} className="relative shrink-0" animate={moving ? { x: [0, -6, 6, -6, 0] } : undefined} transition={{ duration: 0.24, ease: "linear" }}>
          {blob}
          {moving && <motion.span className="pointer-events-none absolute inset-3 rounded-full bg-snow" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.9, 0] }} transition={{ duration: 0.16, ease: "linear" }} aria-hidden="true" />}
        </motion.div>
        <div className="min-w-0 flex-1">{children}</div>
      </div>

      <div>
        <div className="relative">
          <div className="relative h-6 overflow-hidden rounded-[10px] border-[3px] border-edge bg-well" role="img" aria-label={`HP bar: ${formatSteps(hpLeft)} of ${formatSteps(hp)} HP left`}>
            <div className="tx-stripes absolute inset-y-0 left-0 bg-grape" style={{ width: `${(filled / SEGMENTS) * 100}%` }} />
            <div className="absolute inset-0 flex" aria-hidden="true">
              {Array.from({ length: SEGMENTS }, (_, i) => (
                <span key={i} className="flex-1 border-r-2 border-edge last:border-r-0" />
              ))}
            </div>
          </div>

          {moving && hit && (
            <div key={`${hit.damage}-${hpLeft}`} className="pointer-events-none absolute inset-[3px]" aria-hidden="true">
              {broken.map((segment, i) => (
                <motion.span
                  key={segment}
                  className="tx-stripes absolute inset-y-0 border-r-2 border-edge bg-grape"
                  style={{ left: `${(segment / SEGMENTS) * 100}%`, width: `${100 / SEGMENTS}%` }}
                  initial={{ y: 0, rotate: 0, opacity: 1 }}
                  animate={{ y: 24, rotate: 20, opacity: 0 }}
                  transition={{ duration: 0.5, ease: "easeIn", delay: Math.min(i, 8) * 0.03 }}
                />
              ))}
              <motion.span
                className="num absolute -top-2 rounded-full border-2 border-ink bg-snow px-2 py-0.5 text-[18px] text-ink"
                style={{ left: `${Math.max(4, Math.min(70, (filled / SEGMENTS) * 100))}%` }}
                initial={{ y: 0, opacity: 0 }}
                animate={{ y: -40, opacity: [0, 1, 1, 0] }}
                transition={{ duration: 0.9, ease: "easeOut", times: [0, 0.15, 0.7, 1] }}
              >
                -{formatSteps(hit.damage)}
              </motion.span>
            </div>
          )}
        </div>

        <p className="caption mt-2 flex flex-wrap items-baseline gap-x-1.5">
          <span className="num num-md text-text">{formatSteps(hpLeft)}</span>
          <span>
            of <span className="num num-sm text-text">{formatSteps(hp)}</span> HP left
          </span>
        </p>
        {hit && (
          <p className="caption mt-1" role="status">
            Took <span className="num num-sm text-text">{formatSteps(hit.damage)}</span> damage since you last looked.
          </p>
        )}
      </div>
    </div>
  );
}
