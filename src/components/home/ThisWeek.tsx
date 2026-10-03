import { Reveal } from "@/components/kit/Reveal";
import { SectionTitle } from "@/components/kit/ui";
import { formatDay } from "@/lib/dates";
import { currentBoss, type Season } from "@/lib/game";

import { BossCard } from "./BossCard";
import { WeekCupCard } from "./WeekCupCard";

/** This week's boss and Week Cup, side by side on desktop. */
export function ThisWeek({ season, viewerId }: { season: Season; viewerId: string | null }) {
  const boss = currentBoss(season);
  return (
    <section className="section defer">
      <div className="wrap">
        <SectionTitle
          title="This week"
          sub={`Week ${boss.week} of ${season.bosses.length}, ${formatDay(boss.start)} to ${formatDay(boss.end)}. One boss to beat together, one cup to win alone.`}
          tone="grape"
        />
        <div className="grid gap-[var(--card-gap)] lg:grid-cols-2">
          <Reveal className="min-w-0">
            <BossCard season={season} viewerId={viewerId} />
          </Reveal>
          <Reveal index={1} className="min-w-0">
            <WeekCupCard season={season} viewerId={viewerId} />
          </Reveal>
        </div>
      </div>
    </section>
  );
}
