import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { formatSteps } from "@/lib/format";

import type { Racer } from "./model";

/** The race in three numbers: who leads, how stretched the field is, and where the tightest fight is. Server component. */
export function Summary({ racers }: { racers: Racer[] }) {
  const leader = racers[0];
  const last = racers[racers.length - 1];
  const underway = leader !== undefined && leader.total > 0;

  // The closest battle is the adjacent pair with the fewest steps between them.
  let battle: { ahead: Racer; behind: Racer; gap: number } | null = null;
  for (let i = 1; i < racers.length; i++) {
    const gap = racers[i - 1].total - racers[i].total;
    if (!battle || gap < battle.gap) battle = { ahead: racers[i - 1], behind: racers[i], gap };
  }

  const tile = "plate plate-sm flex min-w-0 flex-col gap-1 p-2 sm:p-3";
  const figure = "num text-[length:clamp(16px,5vw,20px)] sm:text-[22px] lg:text-[26px]";
  const sub = "caption flex min-h-5 min-w-0 items-center gap-1";

  return (
    <dl className="grid grid-cols-3 gap-2 lg:max-w-[620px] lg:flex-1 lg:gap-[var(--card-gap)]">
      <div className={tile}>
        <dt className="label text-text-2">Leader</dt>
        <dd className="contents">
          <span className={figure}>{underway ? formatSteps(leader.total) : "0"}</span>
          <span className={sub}>
            {underway ? (
              <>
                <span className="flex" aria-hidden="true">
                  <StickerAvatar participant={leader} size={20} />
                </span>
                <span className="truncate font-extrabold text-text">{leader.isViewer ? "You" : leader.name}</span>
              </>
            ) : (
              "Nobody yet"
            )}
          </span>
        </dd>
      </div>

      <div className={tile}>
        <dt className="label text-text-2">Spread</dt>
        <dd className="contents">
          <span className={figure}>{racers.length > 1 ? formatSteps(leader.total - last.total) : "0"}</span>
          <span className={sub}>{racers.length < 2 ? "one racer so far" : underway ? "first to last" : "all on the line"}</span>
        </dd>
      </div>

      <div className={tile}>
        <dt className="label text-text-2">
          Closest<span className="max-sm:sr-only"> battle</span>
        </dt>
        <dd className="contents">
          <span className={figure}>{battle ? formatSteps(battle.gap) : "0"}</span>
          <span className={sub}>
            {battle && underway ? (
              <>
                <span className="flex shrink-0" aria-hidden="true">
                  <StickerAvatar participant={battle.ahead} size={20} />
                  <StickerAvatar participant={battle.behind} size={20} className="-ml-1" />
                </span>
                <span className="truncate max-sm:sr-only">
                  {battle.ahead.name} and {battle.behind.name}
                </span>
              </>
            ) : battle ? (
              "not started"
            ) : (
              "needs a rival"
            )}
          </span>
        </dd>
      </div>
    </dl>
  );
}
