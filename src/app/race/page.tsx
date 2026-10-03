import type { Metadata } from "next";

import { Reveal } from "@/components/kit/Reveal";
import { Button, Empty, SectionTitle } from "@/components/kit/ui";
import { Circuit } from "@/components/race/Circuit";
import { PaceCalculator } from "@/components/race/PaceCalculator";
import { RaceProvider } from "@/components/race/RaceProvider";
import { RaceTrace } from "@/components/race/RaceTrace";
import { Summary } from "@/components/race/Summary";
import { buildRaceView } from "@/components/race/view";
import { getSeason, getViewerId } from "@/lib/data";

export const metadata: Metadata = {
  title: "Race",
  description: "The Circuit: who is ahead, by how much, and how the gaps have moved since day one.",
};

/** THE CIRCUIT: the race as a snow track, a trace of every gap since day one, and a pace calculator. */
export default async function RacePage() {
  const [season, viewerId] = await Promise.all([getSeason(), getViewerId()]);
  const view = buildRaceView(season, viewerId);

  if (view.racers.length === 0) {
    return (
      <section className="section">
        <div className="wrap">
          <h1 className="sr-only">Race</h1>
          <SectionTitle title="The circuit" sub="Who is ahead, and by how much" tone="arcade" />
          <Empty action={<Button href="/rules">Read the rules</Button>}>An empty track. Nobody has joined the race yet.</Empty>
        </div>
      </section>
    );
  }

  return (
    <RaceProvider racers={view.racers} viewerId={view.viewerId}>
      <section className="section">
        <div className="wrap">
          <h1 className="sr-only">Race</h1>
          <SectionTitle title="The circuit" sub="Who is ahead, and by how much" tone="arcade" />
          <Circuit view={view} summary={<Summary racers={view.racers} />} />
        </div>
      </section>

      <section className="section section-band defer">
        <div className="wrap">
          <SectionTitle title="The long game" sub="How every gap has moved, and where a daily pace takes you" tone="pow" />
          <div className="grid items-start gap-[var(--card-gap)] lg:grid-cols-12">
            <Reveal className="min-w-0 lg:col-span-8">
              <RaceTrace view={view} />
            </Reveal>
            <Reveal index={1} className="min-w-0 lg:col-span-4">
              <PaceCalculator view={view} />
            </Reveal>
          </div>
        </div>
      </section>
    </RaceProvider>
  );
}
