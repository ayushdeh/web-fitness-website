import { Num } from "@/components/kit/Num";
import { ForFun, StatTile } from "@/components/kit/ui";
import { formatDayLong } from "@/lib/dates";
import { formatKm, formatMinutes, formatSteps } from "@/lib/format";
import type { League, PlayerStats } from "@/lib/league";

import { N, Numerals } from "./bits";
import { closedDays } from "./model";

/**
 * The eight headline numbers. Total steps is the only one that decides the pot;
 * "Days won" is a for-fun count and carries the stub.
 */
export function StatTiles({ league, player }: { league: League; player: PlayerStats }) {
  const closed = closedDays(league);
  const live = league.phase === "live";
  const none = (
    <>
      <span aria-hidden="true">–</span>
      <span className="sr-only">No data yet</span>
    </>
  );

  return (
    // On desktop the tiles stretch to the fighter card's height, so their contents sit in the middle.
    <div className="grid h-full grid-cols-2 gap-[var(--card-gap)] lg:grid-cols-4 lg:[&>div]:justify-center">
      <StatTile
        label="Total steps"
        value={<Num value={player.total} />}
        sub={
          live ? (
            <>
              <N>{formatSteps(player.today)}</N> so far today
            </>
          ) : (
            "Decides the pot"
          )
        }
      />
      <StatTile
        label="Daily average"
        value={player.dailyAvg > 0 ? <Num value={player.dailyAvg} /> : none}
        sub={
          closed > 0 ? (
            <>
              over <N>{closed}</N> closed {closed === 1 ? "day" : "days"}
            </>
          ) : (
            "Today so far"
          )
        }
      />
      <StatTile
        label="Best day"
        value={player.best ? <Num value={player.best.steps} /> : none}
        sub={player.best ? <Numerals text={formatDayLong(player.best.day)} /> : "Nothing logged yet"}
      />
      <div className="relative grid lg:[&>div]:justify-center">
        <StatTile
          label="Days won"
          value={<Num value={player.crowns} />}
          sub={
            closed > 0 ? (
              <>
                of <N>{closed}</N> closed · <N>{Math.round((player.crowns / closed) * 100)}%</N>
              </>
            ) : (
              "No day has closed yet"
            )
          }
        />
        <ForFun className="absolute -top-2 right-2" />
      </div>
      <StatTile
        label="Distance"
        value={
          player.distanceKm > 0 ? (
            <>
              {formatKm(player.distanceKm)}
              <span className="ml-1 text-[0.6em]">km</span>
            </>
          ) : (
            none
          )
        }
        sub={player.distanceKm > 0 ? "measured by the device" : "Not reported"}
      />
      <StatTile
        label="Active minutes"
        value={player.activeMinutes > 0 ? <Num value={player.activeMinutes} /> : none}
        sub={player.activeMinutes > 0 ? <Numerals text={`${formatMinutes(player.activeMinutes)} on the move`} /> : "Not reported"}
      />
      <StatTile
        label="Calories"
        value={player.calories > 0 ? <Num value={player.calories} /> : none}
        sub={player.calories > 0 ? "kcal, device estimate" : "Not reported"}
      />
      <StatTile
        label="Workouts"
        value={<Num value={player.workouts.length} />}
        sub={player.workouts.length ? <Numerals text={`${formatMinutes(player.workoutMinutes)} recorded`} /> : "None recorded yet"}
      />
    </div>
  );
}
