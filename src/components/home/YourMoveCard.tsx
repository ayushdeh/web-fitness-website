import { ChevronDown } from "lucide-react";
import Link from "next/link";

import { Ring } from "@/components/kit/figures";
import { Flame } from "@/components/kit/glyphs";
import { Num } from "@/components/kit/Num";
import { Paisa } from "@/components/kit/Paisa";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Button, ForFun, RankPlate } from "@/components/kit/ui";
import { coachFor, paisaMoodFor, resultLine, type HuntStatus, type Rivalry } from "@/lib/coach";
import { compactSteps, formatSteps } from "@/lib/format";
import type { Season } from "@/lib/game";
import { playerById } from "@/lib/league";

import { withNums } from "./HomeText";

/*
 * This card has a frost face in both themes, so everything directly on it is ink.
 * Semantic text colours (text, text-2) and the `.caption` class are only used
 * where they sit on their own surface: frost-aware captions on the face itself,
 * explicit text-2 inside the nested card-faced tiles.
 */

type Kind = "nemesis" | "hunter";

/** The gap trend in the viewer's favour or not, worded for each side of the rivalry. */
const STATUS: Record<Kind, Record<HuntStatus, { label: string; face: string }>> = {
  nemesis: {
    closing: { label: "Closing", face: "face-go" },
    holding: { label: "Holding", face: "" },
    slipping: { label: "Slipping", face: "face-ko" },
  },
  hunter: {
    closing: { label: "Pulling away", face: "face-go" },
    holding: { label: "Holding", face: "" },
    slipping: { label: "Closing in", face: "face-ko" },
  },
};

/** The person directly ahead or directly behind: who, how far, how long a walk that is, and which way it is moving. */
function RivalChip({ kind, rival, wide }: { kind: Kind; rival: Rivalry; wide: boolean }) {
  const { participant } = rival.player;
  const status = STATUS[kind][rival.status];
  // The whole tile is the link to their profile, so the tap target is comfortably large.
  return (
    <Link href={`/p/${participant.id}`} className={`plate plate-sm flex min-w-0 flex-col gap-1.5 p-2.5 ${wide ? "col-span-2" : ""}`}>
      <span className="label !text-[11px] text-text-2">{kind === "nemesis" ? "Nemesis" : "Hunter"}</span>
      <span className="flex min-h-7 min-w-0 items-center gap-1.5">
        <StickerAvatar participant={participant} size={26} />
        <span className="name truncate">{participant.name}</span>
      </span>
      <span className="flex flex-wrap items-baseline gap-x-1">
        <span className="num num-md">{formatSteps(rival.gap)}</span>
        <span className="text-[12px] font-bold text-text-2">{kind === "nemesis" ? "ahead" : "behind"}</span>
      </span>
      <span className="text-[12px] font-bold leading-tight text-text-2">{withNums(rival.minutes, "text-[15px] !font-semibold")}</span>
      {/* "Pulling away" is wider than the tile on phones under 375px, and in the narrow desktop rail, unless it is set a little tighter. */}
      <span
        className={`chip mt-auto self-start max-[374px]:!px-1.5 max-[374px]:!text-[10px] max-[374px]:!tracking-normal lg:max-[1150px]:!px-1.5 lg:max-[1150px]:!text-[10px] lg:max-[1150px]:!tracking-normal ${status.face}`}
      >{status.label}</span>
    </Link>
  );
}

/** Nobody has opened their join link on this device: explain how, and keep the card useful with the top of the table. */
function WhoAreYou({ season }: { season: Season }) {
  const { league } = season;
  const top = league.players.slice(0, 3);
  const leader = top[0];
  const second = top[1];
  const anySteps = leader !== undefined && leader.total > 0;
  const headline = !leader
    ? "No players on the board yet."
    : !anySteps
      ? "No steps on the board yet. The first sync takes the lead."
      : league.phase === "finished"
        ? `${resultLine(league)} on ${formatSteps(leader.total)} steps.`
        : second
          ? `${leader.participant.name} leads by ${formatSteps(leader.total - second.total)}.`
          : `${leader.participant.name} leads with ${formatSteps(leader.total)}.`;

  return (
    <section className="plate pad face-frost stack relative" aria-labelledby="your-move-title">
      <div className="absolute right-2 top-2">
        <Paisa mood="wink" act={season.act} size={56} />
      </div>
      <div className="pr-14">
        <h2 id="your-move-title" className="display title-sm">
          Who are you?
        </h2>
        <p className="mt-2 font-extrabold leading-snug">Every player has a personal join link from the organiser. Open yours once on this phone and this card turns into your coach.</p>
      </div>
      {league.demo && <p className="caption">This is sample data: pick a name under &ldquo;View as&rdquo; in the footer to try a player&rsquo;s view.</p>}

      {leader && (
        <div className="plate plate-sm flex flex-col gap-2 p-3">
          <p className="text-[15px] font-extrabold leading-snug">{withNums(headline, "text-[17px]")}</p>
          {anySteps && (
            <ol className="flex flex-col" aria-label="Top of the table by total steps">
              {top.map((p) => (
                <li key={p.participant.id}>
                  <Link href={`/p/${p.participant.id}`} className="flex min-h-11 items-center gap-2">
                    <RankPlate rank={p.rank} money />
                    <StickerAvatar participant={p.participant} size={26} />
                    <span className="name min-w-0 flex-1 truncate">{p.participant.name}</span>
                    <span className="num num-md text-right max-[350px]:text-[18px]">{formatSteps(p.total)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}

      <Button href="/sync" block>
        How to join in
      </Button>
    </section>
  );
}

/**
 * The heart of Home: where you stand, what to do today, and who is either side of you.
 * Three tiers, one coaching sentence; the sums stay behind a disclosure.
 */
export function YourMoveCard({ season, viewerId }: { season: Season; viewerId: string | null }) {
  const { league } = season;
  const me = viewerId ? playerById(league, viewerId) : undefined;
  if (!me) return <WhoAreYou season={season} />;

  const coach = coachFor(league, me);
  const game = season.game[me.participant.id];
  const live = league.phase === "live";
  // Until somebody syncs, the table is in alphabetical order: a rank or a rival would mean nothing.
  const anySteps = league.players.some((p) => p.total > 0);
  const { nemesis, hunter } = coach;
  const sentence = live && !anySteps ? "No steps on the board yet. The first sync takes the lead." : coach.sentence;
  const streak = me.currentStreak;
  const streakNote =
    coach.streakToKeep !== null && coach.streakToKeep > 0
      ? `${formatSteps(coach.streakToKeep)} to keep it`
      : !live
        ? null
        : streak > 0
          ? me.today >= league.dailyGoal
            ? "safe for today"
            : null
          : `${formatSteps(league.dailyGoal)} today starts one`;

  return (
    <section className="plate pad face-frost stack relative" aria-labelledby="your-move-title">
      <h2 id="your-move-title" className="sr-only">
        Your move
      </h2>

      {/* Tier 1: where you stand. Phones keep Paisa inside the corner; in the narrower desktop rail he perches on the top edge so the total has the full width. */}
      <div className="absolute right-2 top-2 lg:-top-10 lg:right-4">
        <Paisa mood={paisaMoodFor(league, me)} act={season.act} size={56} />
      </div>
      <div className="flex items-start gap-2.5 pr-12 lg:pr-0">
        {anySteps && (
          <div className="flex shrink-0 flex-col items-center gap-1">
            <RankPlate rank={me.rank} size="lg" money />
            <span className="caption !leading-none">
              of <span className="num num-sm">{league.players.length}</span>
            </span>
          </div>
        )}
        <div className="min-w-0">
          <div className="label opacity-80">Total steps</div>
          {/* Six and seven digits need a little less size: to clear Paisa on a narrow phone, and to fit the desktop rail. */}
          <Num
            value={me.total}
            className={`num-xl ${me.total >= 1_000_000 ? "max-[400px]:text-[38px] max-[350px]:text-[32px] lg:text-[44px]" : me.total >= 100_000 ? "max-[350px]:text-[36px] lg:text-[48px]" : "lg:text-[48px]"}`}
          />
        </div>
      </div>

      {/* Tier 2: the one thing to do today. */}
      <div className="flex items-center gap-3">
        {live && (
          <Ring value={me.today} goal={league.dailyGoal} size={72}>
            <span className="num text-[18px]">{compactSteps(me.today)}</span>
            <span className="mt-0.5 text-[9px] font-extrabold uppercase tracking-wide">today</span>
            <span className="sr-only">
              {formatSteps(me.today)} of {formatSteps(league.dailyGoal)} steps today
            </span>
          </Ring>
        )}
        <p className="text-[17px] font-extrabold leading-snug">{withNums(sentence, "text-[20px]")}</p>
      </div>

      {/* Tier 3: the two people who matter. */}
      {anySteps && (nemesis || hunter) && (
        <div className="grid grid-cols-2 gap-2">
          {nemesis && <RivalChip kind="nemesis" rival={nemesis} wide={!hunter} />}
          {hunter && <RivalChip kind="hunter" rival={hunter} wide={!nemesis} />}
        </div>
      )}

      {/* The streak never touches the pot, so it lives under the stub. */}
      <div className="relative flex min-h-9 items-center gap-2 border-t-2 border-ink/15 pt-3">
        <Flame tier={game?.flame.tier ?? 0} size={26} />
        <p className="min-w-0 flex-1 font-extrabold leading-tight">
          Streak <span className="num text-[20px]">{streak}</span>
          {streakNote && <span className="caption"> · {withNums(streakNote, "num-sm")}</span>}
        </p>
        <ForFun />
      </div>

      <Button tone="coin" block href="/sync">
        Insert coin
      </Button>

      {live && anySteps && (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 font-extrabold underline underline-offset-[3px] [&::-webkit-details-marker]:hidden">
            How is this calculated?
            <ChevronDown size={16} strokeWidth={3} className="transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="face-snow flex flex-col gap-2 rounded-[10px] border-2 border-ink p-3 text-[14px] leading-snug">
            <p>{withNums(coach.maths, "text-[16px]")}</p>
            {coach.catchLine && <p>{withNums(coach.catchLine, "text-[16px]")}</p>}
            <p className="caption">A guide, not a rule. Only total steps decide the pot.</p>
          </div>
        </details>
      )}
    </section>
  );
}
