"use client";

import { motion } from "motion/react";

import { spring } from "@/components/kit/motion";
import { Sfx } from "@/components/kit/Sfx";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Button, RankPlate } from "@/components/kit/ui";
import { formatSteps } from "@/lib/format";

import type { AwayMoment } from "./AwaySnapshot";

/** A player as the recap draws them. */
export interface VersusRow {
  id: string;
  name: string;
  colorIndex: number;
  rank: number;
  total: number;
}

/** The same sum as walkingTime() in lib/game.ts (100 steps a minute), kept here so the game engine stays out of the browser bundle. */
function walkingTime(steps: number): string {
  const minutes = Math.max(1, Math.ceil(steps / 100));
  if (minutes < 90) return `about ${minutes} min`;
  const hours = minutes / 60;
  return `about ${hours < 10 ? hours.toFixed(1).replace(/\.0$/, "") : Math.round(hours)} h`;
}

function Fighter({ row, label, side, winner }: { row: VersusRow; label: string; side: "left" | "right"; winner: boolean }) {
  return (
    <motion.div
      className="flex w-[104px] flex-col items-center gap-1.5"
      initial={{ x: side === "left" ? -150 : 150, opacity: 0, scale: 1 }}
      // The one who did the passing lands a little bigger.
      animate={{ x: 0, opacity: 1, scale: winner ? 1.08 : 0.92 }}
      transition={{ ...spring.chunky, delay: 0.15 }}
    >
      <StickerAvatar participant={row} size={72} />
      <span className="chip max-w-full">
        <span className="min-w-0 truncate">{label}</span>
      </span>
    </motion.div>
  );
}

interface AwayVersusProps {
  moment: AwayMoment<VersusRow>;
  /** Seconds until the sheet closes by itself; drawn as a draining bar. */
  seconds: number;
  /** "Revenge": close and go back to the top of the page. */
  onRevenge: () => void;
  /** "Nice": just close. */
  onNice: () => void;
}

/** The VS frame inside the recap sheet: two stickers, one shout, the gap, one button. */
export function AwayVersus({ moment, seconds, onRevenge, onNice }: AwayVersusProps) {
  const { me, other, gap, wasRank } = moment;
  const ko = moment.kind === "ko";
  // Level on steps still needs one step to get back in front.
  const needed = Math.max(1, gap);

  return (
    <div>
      {/* The shake stays inside the sheet: two quick cycles once the shout has landed. */}
      <motion.div
        className={`relative h-[216px] overflow-hidden rounded-[20px] border-[3px] border-edge ${ko ? "face-pow" : "face-go"}`}
        animate={{ x: [0, -4, 4, -4, 4, 0] }}
        transition={{ delay: 0.8, duration: 0.24, ease: "linear" }}
      >
        <motion.div
          className="tx-sunburst-strong absolute left-1/2 top-1/2 aspect-square w-[180%]"
          style={{ x: "-50%", y: "-50%" }}
          initial={{ rotate: -40, opacity: 0 }}
          animate={{ rotate: 0, opacity: 1 }}
          transition={spring.glide}
          aria-hidden="true"
        />
        <div className="absolute inset-x-0 bottom-3 flex items-end justify-between px-3">
          <Fighter row={me} label="You" side="left" winner={!ko} />
          <Fighter row={other} label={other.name} side="right" winner={ko} />
        </div>
        <motion.div className="absolute inset-x-0 top-2 flex justify-center" initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...spring.bouncy, delay: 0.5 }}>
          {/* On narrow phones the burst is scaled down so its spikes stay clear of the two avatars. */}
          <div className="origin-top max-[400px]:scale-[0.82]">
            <Sfx word={ko ? "K.O." : "LEAPFROG"} tone={ko ? "pow" : "go"} size={ko ? 150 : 172} />
          </div>
        </motion.div>
      </motion.div>

      <p className="mt-4 text-[17px] font-extrabold leading-snug">{ko ? `${other.name} just walked past you. Literally.` : `You hopped over ${other.name}. They felt that.`}</p>

      <div className="well mt-3 flex items-end justify-between gap-3 p-3">
        <div>
          <div className="label text-text-2">Gap now</div>
          <div className="num num-xl mt-1">{formatSteps(gap)}</div>
          <div className="caption mt-1">
            {gap === 1 ? "step" : "steps"}, {walkingTime(needed)} of walking
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span className="label text-text-2">Your rank</span>
          <RankPlate rank={me.rank} size="lg" />
          {wasRank !== me.rank && (
            <span className="caption">
              was <span className="num num-sm text-text">#{wasRank}</span>
            </span>
          )}
        </div>
      </div>

      {/* On phones the button stays pinned to the bottom of the sheet, so it is reachable when the sheet is taller than the screen. */}
      <div className="mt-5 max-lg:sticky max-lg:-bottom-8 max-lg:z-[2] max-lg:-mx-5 max-lg:mt-2 max-lg:border-t-2 max-lg:border-line max-lg:bg-card max-lg:px-5 max-lg:py-3">
        {ko ? (
          <Button tone="pow" block onClick={onRevenge}>
            <span>
              Revenge: <span className="num text-[19px]">{formatSteps(needed)}</span> {needed === 1 ? "step" : "steps"} ({walkingTime(needed)})
            </span>
          </Button>
        ) : (
          <Button tone="go" block onClick={onNice}>
            Nice
          </Button>
        )}
      </div>

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <motion.div className="h-full origin-left rounded-full bg-text-2" initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} transition={{ duration: seconds, ease: "linear" }} />
      </div>
    </div>
  );
}
