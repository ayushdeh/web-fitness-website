import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Reveal } from "@/components/kit/Reveal";
import { ForFun, SectionTitle } from "@/components/kit/ui";
import { BadgeShelf } from "@/components/profile/BadgeShelf";
import { FighterCard } from "@/components/profile/FighterCard";
import { FunBlock } from "@/components/profile/FunBlock";
import { Heatmap92 } from "@/components/profile/Heatmap92";
import { buildChartDays, buildHeatDays, buildWeekBars, buildWorkouts } from "@/components/profile/model";
import { RivalCards, VersusYou } from "@/components/profile/Rivals";
import { StatTiles } from "@/components/profile/StatTiles";
import { StepBars } from "@/components/profile/StepBars";
import { WeekBars } from "@/components/profile/WeekBars";
import { WorkoutLog } from "@/components/profile/WorkoutLog";
import { coachFor } from "@/lib/coach";
import { getDataset, getSeason, getViewerId } from "@/lib/data";
import { formatSteps } from "@/lib/format";
import { playerNumber } from "@/lib/identity";
import { playerById } from "@/lib/league";

/*
 * Layout. On phones every block is its own full-bleed band, alternating canvas and band.
 * On desktop the same blocks become cells of two 12-column rows (rivals beside the fun block;
 * heatmap beside the sticker shelf, charts two-up beneath), so the row carries the band instead.
 */
const CELL = "py-[var(--section-pad)] lg:py-0";
const CELL_BAND = "border-y-[3px] border-edge bg-band py-[var(--section-pad)] lg:border-y-0 lg:bg-transparent lg:py-0";
const CELL_WRAP = "px-[var(--gutter)] lg:px-0";
const ROW = "lg:py-[var(--section-pad)]";
const ROW_BAND = "lg:border-y-[3px] lg:border-edge lg:bg-band lg:py-[var(--section-pad)]";
const ROW_GRID = "lg:mx-auto lg:grid lg:w-full lg:max-w-[1200px] lg:grid-cols-12 lg:gap-x-8 lg:gap-y-12 lg:px-[var(--gutter)]";
/** Phones skip rendering these until they are near the viewport. (Desktop cells have no padding, so containment would clip their plates.) */
const DEFER = "max-lg:[contain-intrinsic-size:auto_480px] max-lg:[content-visibility:auto]";

export async function generateMetadata(props: PageProps<"/p/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const { league } = await getSeason();
  const player = playerById(league, id);
  if (!player) return { title: "Player not found" };
  const { name } = player.participant;
  return {
    title: name,
    description: `${name} is #${player.rank} of ${league.players.length} with ${formatSteps(player.total)} steps. Day ${Math.max(1, league.dayNumber)} of ${league.totalDays}.`,
  };
}

export default async function PlayerPage(props: PageProps<"/p/[id]">) {
  const { id } = await props.params;
  const [season, viewerId, dataset] = await Promise.all([getSeason(), getViewerId(), getDataset()]);
  const { league } = season;
  const player = playerById(league, id);
  if (!player) notFound();

  const { participant } = player;
  const name = participant.name;
  const game = season.game[participant.id];
  const isYou = viewerId === participant.id;
  // A signed-in player looking at somebody else gets the head-to-head instead of the rival cards.
  const viewer = viewerId && !isYou ? playerById(league, viewerId) : undefined;

  const heat = buildHeatDays(league, player, game, dataset.days);
  const chart = buildChartDays(league, heat);
  const weeks = buildWeekBars(season, player);
  const workouts = buildWorkouts(player);
  const crowned = season.yesterday?.crown?.participantIds.includes(participant.id) ?? false;

  return (
    <>
      <section className="section">
        <div className="wrap grid gap-[var(--card-gap)] lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <FighterCard player={player} count={league.players.length} klass={game.klass} live={league.phase === "live"} nowMs={league.nowMs} isYou={isYou} crowned={crowned} />
          </div>
          <div className="lg:col-span-7">
            <StatTiles league={league} player={player} />
          </div>
        </div>
      </section>

      <div className={ROW_BAND}>
        <div className={ROW_GRID}>
          <section className={`${CELL_BAND} lg:col-span-7 lg:col-start-6 lg:row-start-1`}>
            <div className={CELL_WRAP}>
              <SectionTitle title="Bragging rights" sub="XP, streak and Week Cup medals. None of it moves the pot." tone="grape" action={<ForFun />} />
              <Reveal>
                <FunBlock season={season} player={player} game={game} isYou={isYou} />
              </Reveal>
            </div>
          </section>

          <section className={`${CELL} lg:col-span-5 lg:col-start-1 lg:row-start-1`}>
            <div className={CELL_WRAP}>
              {viewer ? (
                <>
                  <SectionTitle title="Versus you" sub={`You against ${name}, on the numbers that count.`} tone="pow" />
                  <VersusYou league={league} viewer={viewer} player={player} />
                </>
              ) : (
                <>
                  <SectionTitle
                    title="Rivals"
                    sub={isYou ? "The player just ahead of you, and the one just behind." : `Who ${name} is chasing, and who is chasing ${name}.`}
                    tone="pow"
                  />
                  <RivalCards coach={coachFor(league, player)} player={player} isYou={isYou} />
                </>
              )}
            </div>
          </section>
        </div>
      </div>

      <div className={ROW}>
        <div className={ROW_GRID}>
          <section className={`${CELL_BAND} lg:col-span-8 lg:row-start-1`}>
            <div className={CELL_WRAP}>
              <SectionTitle title="Day by day" sub="The whole season, one cell a day. Tap a day for the details." tone="ice" />
              <div className="plate pad">
                <Heatmap92 key={participant.id} days={heat} name={name} isYou={isYou} />
              </div>
            </div>
          </section>

          <section className={`${CELL} ${DEFER} lg:col-span-12 lg:row-start-2`}>
            <div className={CELL_WRAP}>
              <SectionTitle title="Step charts" sub="Every day against the goal, and every week so far." tone="arcade" />
              <div className="grid gap-[var(--card-gap)] lg:grid-cols-2 lg:gap-8">
                <div className="plate pad min-w-0">
                  <StepBars key={participant.id} days={chart} started={league.days.length} goal={league.dailyGoal} />
                </div>
                <div className="plate pad min-w-0">
                  <WeekBars weeks={weeks} playerNumber={playerNumber(participant.colorIndex)} weekGoal={league.dailyGoal * 7} />
                </div>
              </div>
            </div>
          </section>

          <section className={`${CELL_BAND} ${DEFER} lg:col-span-4 lg:col-start-9 lg:row-start-1`}>
            <div className={CELL_WRAP}>
              <SectionTitle title="Sticker shelf" sub="Newest first, then the three closest." tone="grape" action={<ForFun />} />
              <BadgeShelf game={game} name={name} isYou={isYou} />
            </div>
          </section>
        </div>
      </div>

      <section className="section defer lg:border-y-[3px] lg:border-edge lg:bg-band">
        <div className="wrap">
          <SectionTitle title="Workouts" sub={`Recorded sessions${isYou ? "" : ` from ${name}`}. Good for the legs; only steps count for the pot.`} tone="arcade" />
          <WorkoutLog key={participant.id} workouts={workouts} name={name} isYou={isYou} />
        </div>
      </section>
    </>
  );
}
