import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { RankPlate } from "@/components/kit/ui";
import type { Coaching, HuntStatus, Rivalry } from "@/lib/coach";
import { formatSteps } from "@/lib/format";
import { walkingTime } from "@/lib/game";
import { playerNumber } from "@/lib/identity";
import { headToHead, playerById, type League, type PlayerStats } from "@/lib/league";

import { N, Numerals } from "./bits";
import { closedDays } from "./model";

/* The rivalry block: Nemesis and Hunter cards, or "Versus you" when a signed-in player looks at someone else. */

type Kind = "nemesis" | "hunter";

const KIND_LABEL: Record<Kind, string> = { nemesis: "Nemesis", hunter: "Hunter" };

/** How the gap has moved over the last three closed days, in words that fit the side of the gap you are on. */
const STATUS: Record<Kind, Record<HuntStatus, { label: string; face: string }>> = {
  nemesis: {
    closing: { label: "Closing in", face: "face-go" },
    holding: { label: "Holding", face: "" },
    slipping: { label: "Slipping away", face: "face-ko" },
  },
  hunter: {
    closing: { label: "Pulling clear", face: "face-go" },
    holding: { label: "Holding", face: "" },
    slipping: { label: "Being caught", face: "face-ko" },
  },
};

interface RivalCardsProps {
  /** `coachFor(league, player)`: the rivalry numbers from this player's point of view. */
  coach: Coaching;
  player: PlayerStats;
  /** True on your own profile: copy switches to "you". */
  isYou: boolean;
}

/** Nemesis (the player just ahead) and Hunter (the player just behind), one card each at full width. */
export function RivalCards({ coach, player, isYou }: RivalCardsProps) {
  const name = player.participant.name;
  // The coach writes its catch line to "you"; a spectator reads it about the player.
  const catchLine = coach.catchLine && !isYou ? coach.catchLine.replace("you pass", `${name} passes`) : coach.catchLine;
  return (
    <div className="stack">
      <RivalCard kind="nemesis" rivalry={coach.nemesis} name={name} isYou={isYou} catchLine={catchLine} />
      <RivalCard kind="hunter" rivalry={coach.hunter} name={name} isYou={isYou} catchLine={null} />
    </div>
  );
}

function RivalCard({ kind, rivalry, name, isYou, catchLine }: { kind: Kind; rivalry: Rivalry | null; name: string; isYou: boolean; catchLine: string | null }) {
  if (!rivalry) {
    const line =
      kind === "nemesis"
        ? isYou
          ? "Nobody ahead. You are holding the jackpot. Do not drop it."
          : `Nobody ahead. ${name} is holding the jackpot.`
        : isYou
          ? "Nobody behind you right now. All the action is ahead."
          : `Nobody behind ${name} right now.`;
    return (
      <div className="plate pad flex flex-wrap items-center gap-3">
        <span className="chip face-pow">{KIND_LABEL[kind]}</span>
        <p className="min-w-[18ch] flex-1 font-extrabold leading-snug">{line}</p>
      </div>
    );
  }

  const rival = rivalry.player;
  const rivalName = rival.participant.name;
  const status = STATUS[kind][rivalry.status];
  const whom = isYou ? "you" : name;
  const { won, of } = rivalry.ledger;

  return (
    <div className="plate pad stack !gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="chip face-pow">{KIND_LABEL[kind]}</span>
        <span className={`chip ${status.face}`} title="Compared with the gap three closed days ago">
          {status.label}
        </span>
      </div>

      <Link href={`/p/${rival.participant.id}`} className="-mx-1 flex min-h-11 items-center gap-3 rounded-[10px] px-1">
        <StickerAvatar participant={rival.participant} size={48} />
        <span className="min-w-0 flex-1">
          <span className="name block truncate">{rivalName}</span>
          <span className="caption block">{kind === "nemesis" ? `Directly ahead of ${whom}` : `Directly behind ${whom}`}</span>
        </span>
        <RankPlate rank={rival.rank} money />
        <ChevronRight size={18} strokeWidth={3} className="shrink-0 text-text-2" aria-hidden="true" />
      </Link>

      <p>
        <span className="num num-lg block">{formatSteps(rivalry.gap)}</span>
        <span className="caption mt-1 block">
          steps {kind === "nemesis" ? "ahead" : "behind"} · <Numerals text={rivalry.minutes} /> of walking
        </span>
      </p>

      {catchLine && (
        <p className="text-[14px] font-extrabold leading-snug">
          <Numerals text={catchLine} />
        </p>
      )}

      <p className="caption border-t-2 border-line pt-3">
        {of > 0 ? (
          <>
            {isYou ? "You" : name} out-stepped {rivalName} on <N>{won}</N> of <N>{of}</N> {of === 1 ? "day" : "days"}.
          </>
        ) : (
          "No closed days to compare yet."
        )}
      </p>
    </div>
  );
}

interface VersusYouProps {
  league: League;
  /** The signed-in player. */
  viewer: PlayerStats;
  /** The player whose profile this is. */
  player: PlayerStats;
}

/** Mirrored bars: the viewer on the left in frost, the profile's player on the right in their own colour. */
export function VersusYou({ league, viewer, player }: VersusYouProps) {
  const them = player.participant.name;
  const closed = closedDays(league);
  const { aWins, bWins } = headToHead(league, viewer, player);
  const level = closed - aWins - bWins;
  const gap = viewer.total - player.total;
  const rows = [
    { label: "Total steps", you: viewer.total, them: player.total },
    { label: "Daily average", you: viewer.dailyAvg, them: player.dailyAvg },
    { label: "Best day", you: viewer.best?.steps ?? 0, them: player.best?.steps ?? 0 },
  ];
  const ahead = player.ahead ? playerById(league, player.ahead.id) : undefined;
  const behind = player.behind ? playerById(league, player.behind.id) : undefined;

  return (
    <div className="plate pad stack !gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex shrink-0 items-center gap-2">
          <StickerAvatar participant={viewer.participant} size={36} />
          <div className="min-w-0">
            <p className="name">You</p>
            <RankPlate rank={viewer.rank} money />
          </div>
        </div>
        {/* "VS" on phones: the full word would push into your rank tile and cut the other name. */}
        <span className="chip face-pow shrink-0">
          <span className="lg:hidden">VS</span>
          <span className="max-lg:hidden">Versus</span>
        </span>
        <div className="flex min-w-0 flex-row-reverse items-center gap-2 text-right">
          <StickerAvatar participant={player.participant} size={36} />
          <div className="min-w-0">
            <p className="name truncate">{them}</p>
            <RankPlate rank={player.rank} money />
          </div>
        </div>
      </div>

      <p className="text-[15px] font-extrabold leading-snug">
        {gap === 0 ? (
          <>Dead level with {them}. Somebody take a walk.</>
        ) : (
          <>
            <N>{formatSteps(Math.abs(gap))}</N> steps: {gap > 0 ? `your lead over ${them}` : `${them}'s lead over you`}. That is <Numerals text={walkingTime(Math.abs(gap))} /> of walking
            {gap > 0 ? `, if ${them} ever leaves the sofa.` : ", so shoes on."}
          </>
        )}
      </p>

      <ul className="stack !gap-3" data-player={playerNumber(player.participant.colorIndex)}>
        {rows.map((row) => {
          const max = Math.max(row.you, row.them, 1);
          return (
            <li key={row.label}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="num num-sm">
                  <span className="sr-only">You: </span>
                  {formatSteps(row.you)}
                </span>
                <span className="label text-text-2">{row.label}</span>
                <span className="num num-sm">
                  <span className="sr-only">{them}: </span>
                  {formatSteps(row.them)}
                </span>
              </div>
              <div className="mt-1 grid grid-cols-2 gap-0.5" aria-hidden="true">
                <div className="flex h-4 justify-end overflow-hidden rounded-l-full border-2 border-edge bg-well">
                  {row.you > 0 && <div className="h-full rounded-l-full border-l-2 border-edge bg-frost" style={{ width: `${(row.you / max) * 100}%` }} />}
                </div>
                <div className="flex h-4 overflow-hidden rounded-r-full border-2 border-edge bg-well">
                  {row.them > 0 && <div className="h-full rounded-r-full border-r-2 border-edge bg-[var(--p)]" style={{ width: `${(row.them / max) * 100}%` }} />}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="caption border-t-2 border-line pt-3">
        {closed > 0 ? (
          <>
            Day by day: you out-stepped {them} on <N>{aWins}</N> of <N>{closed}</N> {closed === 1 ? "day" : "days"}; {them} took <N>{bWins}</N>
            {level > 0 && (
              <>
                , <N>{level}</N> level
              </>
            )}
            .
          </>
        ) : (
          "No closed days to compare yet. Come back tomorrow."
        )}
      </p>

      {(ahead || behind) && (
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          {ahead && <RivalLink label={`${them}'s nemesis`} player={ahead} you={ahead === viewer} />}
          {behind && <RivalLink label={`${them}'s hunter`} player={behind} you={behind === viewer} />}
        </div>
      )}
    </div>
  );
}

/** A compact link to one of the profile player's own rivals. */
function RivalLink({ label, player, you }: { label: string; player: PlayerStats; you: boolean }) {
  return (
    <Link href={`/p/${player.participant.id}`} className="flex min-h-11 items-center gap-2">
      <span className="label text-text-2">{label}</span>
      <StickerAvatar participant={player.participant} size={26} />
      <span className="link">{you ? "You" : player.participant.name}</span>
    </Link>
  );
}
