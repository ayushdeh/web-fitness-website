import { Countdown } from "@/components/kit/Countdown";
import { FlipTiles } from "@/components/kit/FlipTiles";
import { Paisa } from "@/components/kit/Paisa";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { SpeechBubble } from "@/components/kit/ui";
import { WinterScreen } from "@/components/kit/WinterScreen";
import { paisaHeroLine, resultLine } from "@/lib/coach";
import { COMPETITION } from "@/lib/config";
import { competitionEndMs, competitionStartMs, formatDay } from "@/lib/dates";
import { formatInr, formatSteps, plural } from "@/lib/format";
import type { Season } from "@/lib/game";
import type { PlayerStats } from "@/lib/league";

import { withNums } from "./HomeText";
import { JackpotIntro } from "./JackpotIntro";

/** Holds the IST day on which this visitor last saw the hero. Read by the Home page, written by JackpotIntro. */
export const INTRO_COOKIE = "wa_intro_day";

/* The screen has a 4px edge, so the content box is 8px shorter than the frame. */
// 320px is the least a phone needs for the stack above and a three-line bubble below without them meeting.
const FRAME = "h-[clamp(320px,44svh,380px)] lg:h-[420px]";
const CONTENT = "h-[calc(clamp(320px,44svh,380px)_-_8px)] lg:h-[412px]";

const PODIUM_HEIGHT = [128, 96, 72];

/** Desktop only: the top three on plated blocks, second-first-third. */
function Podium({ players }: { players: PlayerStats[] }) {
  if (!players.length) return null;
  const slots = [players[1], players[0], players[2]].filter((p): p is PlayerStats => p !== undefined);
  return (
    <ol className="hidden items-end gap-2 lg:flex" aria-label="Top three by total steps">
      {slots.map((p) => (
        <li key={p.participant.id} className="flex w-[92px] flex-col items-center gap-1">
          <StickerAvatar participant={p.participant} size={48} />
          <div className={`plate plate-sm flex w-full flex-col items-center gap-0.5 px-1.5 pt-2 ${p.rank === 1 ? "face-jackpot" : ""}`} style={{ height: PODIUM_HEIGHT[p.rank - 1] }}>
            <span className="num text-[20px]">
              <span className="text-[13px] opacity-60">#</span>
              {p.rank}
            </span>
            <span className="w-full truncate text-center text-[13px] font-black leading-tight">{p.participant.name}</span>
            <span className="num num-sm">{formatSteps(p.total)}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

interface JackpotMarqueeProps {
  season: Season;
  viewerId: string | null;
  /** The visitor has already seen the hero today: phones skip it, desktop still shows it. */
  introSeen: boolean;
}

/**
 * The hero: what is at stake and how long is left, inside the winter screen.
 * Phones see it on the first visit of the IST day only; desktop always.
 */
export function JackpotMarquee({ season, viewerId, introSeen }: JackpotMarqueeProps) {
  const { league } = season;
  const { phase } = league;
  const leader = league.players[0];
  const hasLeader = leader !== undefined && leader.total > 0;
  // Before the first sync of the season "the leader" is only first in the alphabet, so Paisa has nobody to talk about.
  const line = phase === "live" && !hasLeader ? ({ mood: "sleepy", text: "Nobody has walked yet. I could get used to this." } as const) : paisaHeroLine(season, viewerId);
  // On the final day the line from lib/coach reads "1 days left".
  const bubble = { mood: line.mood, text: line.text.replace(/^1 days left/, "1 day left") };
  const pot = formatInr(league.potInr);
  // Seven tiles (a pot of a lakh or more) are wider than a small phone; shrink the row a little there.
  const widePot = pot.replace(/\D/g, "").length > 5;

  const seasonChip =
    phase === "upcoming" ? `Season 1 · starts ${formatDay(COMPETITION.startDate)}` : phase === "finished" ? `Season 1 · all ${league.totalDays} days done` : `Season 1 · Day ${league.dayNumber} of ${league.totalDays}`;
  // Provisional until the late-sync deadline passes; equal totals at the top split the pot.
  const jackpotChip = phase === "finished" && hasLeader ? `Jackpot · ${resultLine(league)}` : "Jackpot · winner takes all";
  const countdown = phase === "live" ? { to: competitionEndMs(), label: "to the buzzer" } : phase === "upcoming" ? { to: competitionStartMs(), label: "to the first step" } : null;
  const podium = league.players.slice(0, 3).filter((p) => p.total > 0);

  return (
    <JackpotIntro seen={introSeen} day={league.today} cookie={INTRO_COOKIE}>
      <WinterScreen act={season.act} dayNumber={league.dayNumber} totalDays={league.totalDays} className={`${FRAME} mb-4 lg:mb-14`}>
        <div className={`relative ${CONTENT} p-4 pt-[18px] lg:p-8 lg:pt-9`}>
          <div className="flex flex-col items-start gap-1.5 lg:gap-3">
            <div className="flex flex-col items-start gap-1 lg:flex-row lg:gap-2">
              <span className="chip">{withNums(seasonChip, "text-[14px]")}</span>
              {/* After the buzzer the result can be longer than a phone is wide, so there it may wrap. */}
              <span className="chip face-jackpot max-lg:max-w-full max-lg:!whitespace-normal max-lg:!rounded-[14px]">{jackpotChip}</span>
            </div>

            <div className={widePot ? "origin-left scale-[0.82] max-[359px]:scale-[0.72] sm:scale-100" : "origin-left max-[359px]:scale-[0.88]"}>
              <FlipTiles value={pot} label={`Jackpot: ${formatSteps(league.potInr)} rupees`} />
            </div>

            {/* All but the tallest phones drop this line so Paisa and his bubble have room; the footer repeats it. */}
            <span className="chip [@media(max-height:819px)]:max-lg:hidden">{withNums(`${plural(league.players.length, "player")} × ${formatInr(league.buyInInr)}`, "text-[14px]")}</span>

            {countdown ? (
              // An ink backing keeps the unit letters readable wherever the sun or moon sits behind them.
              <div className="flex flex-col items-start gap-1 rounded-[14px] bg-ink/45 p-1.5 pb-1 lg:mt-1 lg:flex-row lg:items-center lg:gap-3 lg:p-2 lg:pr-4">
                <Countdown to={countdown.to} serverNow={league.nowMs} sprint={phase === "live" && season.sprint} />
                <span className="label px-1 text-snow">{countdown.label}</span>
              </div>
            ) : (
              <span className="chip face-snow lg:mt-1">The buzzer has gone</span>
            )}
          </div>

          {/* Phones: the bubble sits on the snow, bottom-left, its tail towards Paisa. Its width leaves room for him on the narrowest screens. */}
          <SpeechBubble
            side="right"
            className="!absolute bottom-[22px] left-4 !max-w-[min(204px,calc(100%_-_clamp(76px,12svh,96px)_-_38px))] !text-[13px] max-[359px]:!px-2.5 max-[359px]:!text-[12px] lg:!hidden"
          >
            {bubble.text}
          </SpeechBubble>

          <div className="absolute bottom-2.5 right-3 flex items-end gap-5 lg:bottom-5 lg:right-8 lg:gap-8">
            <div className="relative">
              {/* Desktop: the bubble floats above his head. With no podium he stands at the frame's right edge, so it opens to his left. */}
              <SpeechBubble
                side={podium.length ? "left" : "right"}
                className={`!absolute bottom-[calc(100%+14px)] w-max !max-w-[250px] !text-[15px] max-lg:!hidden ${podium.length ? "left-14 xl:left-4" : "right-0"}`}
              >
                {bubble.text}
              </SpeechBubble>
              <Paisa animated mood={bubble.mood} act={season.act} size={96} className="h-auto w-[clamp(76px,12svh,96px)] lg:w-40 xl:w-[200px]" />
            </div>
            <Podium players={podium} />
          </div>
        </div>
      </WinterScreen>
    </JackpotIntro>
  );
}
