import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Button, RankPlate } from "@/components/kit/ui";
import { formatSteps } from "@/lib/format";

import type { Racer } from "./model";

/** One racer's numbers: the content of the phone sheet and of the desktop rail. Everything here is as of right now. */
export function RacerCard({ racer, field, heading = true }: { racer: Racer; field: number; heading?: boolean }) {
  const tile = "well flex flex-col gap-1 p-2.5";
  return (
    <div className="stack">
      <div className="flex items-center gap-3">
        <StickerAvatar participant={racer} size={48} />
        <div className="min-w-0 flex-1">
          {heading && <p className="name truncate">{racer.name}</p>}
          <p className="caption flex flex-wrap items-center gap-1.5">
            {racer.isViewer && <span className="chip face-frost">You</span>}
            {racer.today !== null ? "As of now" : "Season totals"}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <RankPlate rank={racer.rank} size="lg" money />
          <span className="caption">
            of <span className="num text-[15px]">{field}</span>
          </span>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <div className={`${tile} col-span-2`}>
          <dt className="label text-text-2">Total steps</dt>
          <dd className="num num-lg">{formatSteps(racer.total)}</dd>
        </div>
        {racer.today !== null && (
          <div className={tile}>
            <dt className="label text-text-2">Today</dt>
            <dd className="num num-md">{formatSteps(racer.today)}</dd>
          </div>
        )}
        <div className={`${tile} ${racer.today === null ? "col-span-2" : ""}`}>
          <dt className="label text-text-2">7-day average</dt>
          <dd className="num num-md">{formatSteps(racer.recentAvg)}</dd>
        </div>
        {racer.vsViewer !== null && (
          <div className={`${tile} col-span-2`}>
            <dt className="label text-text-2">Gap to you</dt>
            <dd className="flex items-baseline gap-1.5">
              {racer.vsViewer === 0 ? (
                <span className="font-extrabold">Level with you</span>
              ) : (
                <>
                  <span className="num num-md">{formatSteps(Math.abs(racer.vsViewer))}</span>
                  <span className="caption">{racer.vsViewer > 0 ? "ahead of you" : "behind you"}</span>
                </>
              )}
            </dd>
          </div>
        )}
      </dl>

      <div>
        {racer.chasing && (
          <p className="caption">
            {racer.chasing.gap === 0 ? (
              <>Level with {racer.chasing.name}</>
            ) : (
              <>
                Chasing {racer.chasing.name}, <span className="num text-[15px] text-text">{formatSteps(racer.chasing.gap)}</span> back
              </>
            )}
          </p>
        )}
        <p className="font-extrabold leading-snug">{racer.passLine}</p>
      </div>

      <Button href={`/p/${racer.id}`} block>
        {racer.isViewer ? "Your profile" : `${racer.name}'s profile`}
      </Button>
    </div>
  );
}
