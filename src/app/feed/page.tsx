import { ChevronsDown } from "lucide-react";
import Link from "next/link";

import { FeedItem } from "@/components/feed/FeedItem";
import { FilterNav } from "@/components/feed/FilterNav";
import { HotRail, hasHotRail } from "@/components/feed/HotRail";
import { N, Nums } from "@/components/feed/rich";
import { Reveal } from "@/components/kit/Reveal";
import { Button, Empty, ForFun, SectionTitle } from "@/components/kit/ui";
import { getSeason, getViewerId } from "@/lib/data";
import { dayNumber, formatDayLong } from "@/lib/dates";
import { formatSteps } from "@/lib/format";
import type { FeedEvent, FeedFilter } from "@/lib/game";

export const metadata = { title: "The Noise" };

/** Events per "page". The season ends with about 850 of them, so the list grows 60 at a time. */
const PAGE_SIZE = 60;

type FilterId = "all" | FeedFilter;

const FILTERS: { id: FilterId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "drama", label: "Drama" },
  { id: "flex", label: "Flex" },
  { id: "workout", label: "Workouts" },
  { id: "system", label: "System" },
];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseFilter(value: string | undefined): FilterId {
  if (value === "workouts") return "workout";
  return FILTERS.find((f) => f.id === value)?.id ?? "all";
}

/** How many events to show: whole pages only, never more than there are. */
function parseLimit(value: string | undefined, available: number): number {
  const asked = Number.parseInt(value ?? "", 10);
  const pages = Number.isFinite(asked) && asked > PAGE_SIZE ? Math.ceil(asked / PAGE_SIZE) : 1;
  return Math.min(pages * PAGE_SIZE, Math.max(available, 0));
}

/** The filter and the page size live in the URL, so a filtered feed can be shared in the group. */
function feedHref(filter: FilterId, limit: number = PAGE_SIZE): string {
  const query = new URLSearchParams();
  if (filter !== "all") query.set("f", filter);
  if (limit > PAGE_SIZE) query.set("n", String(limit));
  const text = query.toString();
  return text ? `/feed?${text}` : "/feed";
}

/** Newest day first; inside a day the events keep the feed's own order (loudest first). */
function groupByDay(events: FeedEvent[]): { day: string; events: FeedEvent[] }[] {
  const byDay = new Map<string, FeedEvent[]>();
  for (const event of events) {
    const list = byDay.get(event.day);
    if (list) list.push(event);
    else byDay.set(event.day, [event]);
  }
  return [...byDay.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([day, list]) => ({ day, events: list }));
}

export default async function FeedPage(props: PageProps<"/feed">) {
  const [season, viewerId, query] = await Promise.all([getSeason(), getViewerId(), props.searchParams]);
  const { league } = season;

  const filter = parseFilter(first(query.f));
  const counts: Record<FilterId, number> = { all: season.feed.length, drama: 0, flex: 0, workout: 0, system: 0 };
  for (const event of season.feed) counts[event.filter]++;

  const matching = filter === "all" ? season.feed : season.feed.filter((event) => event.filter === filter);
  const limit = parseLimit(first(query.n), matching.length);
  const visible = matching.slice(0, limit);
  const groups = groupByDay(visible);
  // Only the first screenful staggers in; everything below arrives as it is scrolled to.
  const stagger = new Map(visible.slice(0, 8).map((event, i) => [event.id, i]));
  const older = matching.length - limit;
  const hot = hasHotRail(season);
  const activeLabel = FILTERS.find((f) => f.id === filter)?.label ?? "All";

  return (
    <section className="section">
      <div className="wrap">
        <SectionTitle title="The noise" sub="Everything that happened, loudest first" tone="pow" />

        <div className="grid grid-cols-1 gap-y-6 lg:grid-cols-12 lg:gap-x-10">
          {hot && <HotRail season={season} viewerId={viewerId} className="lg:col-span-5 lg:col-start-8 lg:row-start-1" />}

          <div className={`min-w-0 lg:col-start-1 lg:row-start-1 ${hot ? "lg:col-span-7" : "lg:col-span-8"}`}>
            <FilterNav active={filter} options={FILTERS.map((option) => ({ ...option, count: formatSteps(counts[option.id]), href: feedHref(option.id) }))} />

            <p className="caption mt-2 flex items-start gap-2">
              <ForFun className="mt-px shrink-0 !rotate-0" />
              <span>Crowns and stickers are for bragging. Only total steps win the jackpot.</span>
            </p>

            {groups.length === 0 ? (
              <div className="mt-5">
                {season.feed.length === 0 ? (
                  <Empty action={<Button href="/sync">Log steps</Button>}>Suspiciously quiet. Someone go do something worth gossiping about.</Empty>
                ) : (
                  <Empty action={<Button href="/feed">Show everything</Button>}>Nothing filed under {activeLabel} yet. Suspiciously quiet.</Empty>
                )}
              </div>
            ) : (
              <>
                {groups.map((group, i) => {
                  const headingId = `day-${group.day}`;
                  return (
                    <section key={group.day} aria-labelledby={headingId} className={i === 0 ? "mt-4" : "mt-7"}>
                      <h3
                        id={headingId}
                        className="sticky top-[58px] z-20 -mx-[var(--gutter)] flex items-baseline gap-2 border-b-2 border-line bg-canvas px-[var(--gutter)] py-2 lg:top-[122px] lg:-mx-3 lg:px-3"
                      >
                        <span className="display title-sm">Day</span>
                        <span className="num num-md">{dayNumber(group.day)}</span>
                        <span className="caption">
                          <span aria-hidden="true">· </span>
                          <Nums text={formatDayLong(group.day)} />
                        </span>
                        {league.phase === "live" && group.day === league.today && <span className="chip ml-auto self-center">Today</span>}
                      </h3>
                      <ul className="stack mt-4">
                        {group.events.map((event) => (
                          <li key={event.id}>
                            <Reveal index={stagger.get(event.id) ?? 0}>
                              <FeedItem event={event} season={season} viewerId={viewerId} />
                            </Reveal>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}

                <div className="mt-8 flex flex-col items-center gap-3 text-center">
                  <p className="caption">
                    {older > 0 ? (
                      <>
                        Showing the newest <N>{formatSteps(limit)}</N> of <N>{formatSteps(matching.length)}</N>.
                      </>
                    ) : (
                      <>
                        That is all <N>{formatSteps(matching.length)}</N>. You are fully caught up on the gossip.
                      </>
                    )}
                  </p>
                  {older > 0 && (
                    <Link href={feedHref(filter, limit + PAGE_SIZE)} replace scroll={false} className="btn">
                      <span className="btn-face">
                        <ChevronsDown size={18} strokeWidth={2.5} aria-hidden="true" />
                        Show older
                      </span>
                    </Link>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
