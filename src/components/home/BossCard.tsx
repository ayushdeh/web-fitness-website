import type { ReactNode } from "react";

import { BossBlob } from "@/components/kit/figures";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { ForFun } from "@/components/kit/ui";
import { numerals } from "@/components/kit/numerals";
import { formatDay } from "@/lib/dates";
import { formatSteps, plural } from "@/lib/format";
import { currentBoss, type Season } from "@/lib/game";
import { playerById } from "@/lib/league";

import { BossStage } from "./BossStage";

/** A number inside a sentence. */
function B({ children }: { children: ReactNode }) {
  return <span className="num text-[18px]">{children}</span>;
}

/**
 * This week's co-op boss: every step by anyone is damage. Purely for fun.
 * States: live, ko (tipped over, with the top damage dealer), escaped, upcoming.
 */
export function BossCard({ season, viewerId }: { season: Season; viewerId: string | null }) {
  const { league } = season;
  const boss = currentBoss(season);
  const pct = boss.hp > 0 && boss.hpLeft > 0 ? Math.max(1, Math.round((boss.hpLeft / boss.hp) * 100)) : 0;
  const fairShare = Math.ceil(boss.fairShare);

  const dealers = boss.dealers
    .filter((d) => d.damage > 0)
    .slice(0, 3)
    .flatMap((d) => {
      const player = playerById(league, d.participantId);
      return player ? [{ player, damage: d.damage }] : [];
    });
  const slayer = dealers[0];

  const viewer = viewerId ? playerById(league, viewerId) : undefined;
  const myDamage = viewer ? (boss.dealers.find((d) => d.participantId === viewer.participant.id)?.damage ?? 0) : 0;
  const reached = myDamage >= fairShare && fairShare > 0;

  // The kit's blob knows idle, smug, enraged and ko. One that got away is smug about it.
  const mood = boss.status === "escaped" ? "smug" : boss.mood;
  // "Days left" counts today, so the last day reads as "ends tonight" instead of zero.
  const daysToGo = boss.daysLeft + 1;

  let chips: ReactNode;
  let line: ReactNode;
  if (boss.status === "live") {
    chips = (
      <>
        <span className="chip">{boss.daysLeft === 0 ? "Ends tonight" : numerals(`${plural(daysToGo, "day")} left`)}</span>
        {boss.mood === "enraged" ? <span className="chip face-go">Ahead of pace</span> : <span className="chip">Behind pace</span>}
      </>
    );
    line = (
      <>
        <B>{pct}%</B> HP left. Get up. He hates that.
      </>
    );
  } else if (boss.status === "ko") {
    chips = (
      <>
        <span className="chip face-go">Knocked out</span>
        {boss.koDay && <span className="chip">{numerals(formatDay(boss.koDay))}</span>}
      </>
    );
    line = slayer ? (
      <>
        {boss.name} is down. {slayer.player.participant.name} did the most damage: <B>{formatSteps(slayer.damage)}</B>.
      </>
    ) : (
      <>{boss.name} is down.</>
    );
  } else if (boss.status === "escaped") {
    chips = <span className="chip">Escaped</span>;
    line = (
      <>
        {boss.name} escaped with <B>{pct}%</B> HP. He is laughing in the lift.
      </>
    );
  } else {
    chips = <span className="chip">{numerals(`Starts ${formatDay(boss.start)}`)}</span>;
    line = (
      <>
        <B>{formatSteps(boss.hp)}</B> HP to chew through, starting {numerals(formatDay(boss.start))}. Stretch.
      </>
    );
  }

  return (
    <article className="plate pad stack h-full">
      <div className="flex items-start justify-between gap-3">
        <span className="label pt-1 text-text-2">Boss of the week</span>
        <ForFun />
      </div>

      <BossStage
        week={boss.week}
        hp={boss.hp}
        hpLeft={boss.hpLeft}
        blob={
          // Held still: nothing loops outside the hero. The boss only moves when it takes a hit.
          <span className="block max-[350px]:[zoom:0.7]" data-paused="true">
            <BossBlob boss={boss} mood={mood} size={120} />
          </span>
        }
      >
        <h3 className="display text-[22px] leading-[22px] [overflow-wrap:anywhere] lg:text-[32px] lg:leading-[32px]">{boss.name}</h3>
        <p className="caption mt-1.5">&ldquo;{boss.taunt}&rdquo;</p>
        <div className="mt-2 flex flex-wrap gap-1.5">{chips}</div>
      </BossStage>

      <p className="font-extrabold leading-snug">{line}</p>

      <div>
        <div className="mb-2 flex items-baseline justify-between gap-3 border-t-2 border-line pt-3">
          <span className="label text-text-2">Most damage</span>
          <span className="label text-text-2">Steps this week</span>
        </div>
        {dealers.length ? (
          <ol className="flex flex-col gap-2">
            {dealers.map(({ player, damage }, i) => (
              <li key={player.participant.id} className="flex items-center gap-2.5">
                <span className="num w-4 shrink-0 text-center text-[18px] text-text-2">{i + 1}</span>
                <StickerAvatar participant={player.participant} size={36} />
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="name truncate">{player.participant.name}</span>
                  {player.participant.id === viewerId && <span className="chip face-frost">You</span>}
                </span>
                <span className="num num-md shrink-0 text-right">{formatSteps(damage)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="well px-3 py-4 text-center font-extrabold">{boss.status === "upcoming" ? "No damage yet. He is still asleep." : "No damage yet. He has not felt a thing."}</p>
        )}
      </div>

      {boss.status === "upcoming" ? null : viewer ? (
        <div className="plate plate-sm face-frost p-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="label">Your damage</span>
            {reached ? (
              <span className="chip face-go">Fair share done</span>
            ) : boss.status === "live" ? (
              <span className="chip">
                <span className="num text-[15px]">{formatSteps(fairShare - myDamage)}</span> to go
              </span>
            ) : null}
          </div>
          <div className="num num-lg mt-1.5">{formatSteps(myDamage)}</div>
          <p className="caption mt-1">
            Your steps this week. Fair share is <span className="num num-sm">{formatSteps(fairShare)}</span> each.
          </p>
        </div>
      ) : (
        <p className="caption">
          Fair share is <span className="num num-sm text-text">{formatSteps(fairShare)}</span> damage each. Every step by anyone counts.
        </p>
      )}
    </article>
  );
}
