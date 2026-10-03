import { ArrowRight } from "lucide-react";

import { FeedItem } from "@/components/feed/FeedItem";
import { Button, Empty, SectionTitle } from "@/components/kit/ui";
import type { Season } from "@/lib/game";

import { NoiseStickers } from "./NoiseStickers";

/** How many events the Home preview shows. */
const SHOWN = 3;

/** The latest few feed events, with a link to the full feed. */
export function NoisePreview({ season }: { season: Season }) {
  // Workouts have their own filter on the feed page; here they would drown out the drama.
  const events = season.feed.filter((event) => event.kind !== "workout").slice(0, SHOWN);

  return (
    <section className="section section-band defer">
      <div className="wrap">
        <SectionTitle title="The noise" sub="The latest from the group, newest first." tone="pow" />
        <div className="grid gap-[var(--card-gap)] lg:grid-cols-12 lg:items-start">
          <div className="stack min-w-0 lg:col-span-8">
            {events.length ? (
              // The compact FeedItem is a bare row, so the rows share one card here.
              <div className="plate px-3 py-1.5 lg:px-4 lg:py-2">
                {events.map((event, i) => (
                  <div key={event.id} className={i ? "border-t-2 border-line" : undefined}>
                    <FeedItem event={event} season={season} compact />
                  </div>
                ))}
              </div>
            ) : (
              <Empty>Suspiciously quiet. Someone go do something worth gossiping about.</Empty>
            )}
            <div className="flex pt-1">
              <Button href="/feed" className="w-full lg:w-auto">
                All noise
                <ArrowRight size={18} strokeWidth={2.75} aria-hidden="true" />
              </Button>
            </div>
          </div>
          <NoiseStickers season={season} className="hidden min-w-0 lg:col-span-4 lg:flex" />
        </div>
      </div>
    </section>
  );
}
