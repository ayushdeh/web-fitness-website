import type { Metadata } from "next";

import { Reveal } from "@/components/kit/Reveal";
import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Empty, ForFun, SectionTitle } from "@/components/kit/ui";
import { FairPlay } from "@/components/sync/FairPlay";
import { IdentityCard } from "@/components/sync/IdentityCard";
import { Ledger, type LedgerRow } from "@/components/sync/Ledger";
import { finalDeadlineLabel } from "@/components/sync/lib";
import { LogSteps, type LogDay } from "@/components/sync/LogSteps";
import { Notices } from "@/components/sync/Notices";
import { Sources } from "@/components/sync/Sources";
import { WorkoutForm } from "@/components/sync/WorkoutForm";
import { COMPETITION } from "@/lib/config";
import { getSeason, getViewerId } from "@/lib/data";
import { addDays, diffDays, formatDay, formatDayLong, inCompetition, oldestOpenDay } from "@/lib/dates";
import { WORKOUT_ICON, WORKOUT_LABEL } from "@/lib/game";
import { googleConfigured } from "@/lib/google-health";
import { playerById } from "@/lib/league";
import { viewerKey } from "@/lib/session";
import { siteOrigin } from "@/lib/site";
import { booksClosed, getConnection, hasDatabase, listChanges, type Connection, type StepChange } from "@/lib/store";
import type { WorkoutType } from "@/lib/types";
import { whoopConfigured } from "@/lib/whoop";

export const metadata: Metadata = {
  title: "Log steps",
  description: "Log your steps, add a workout and connect your phone or band.",
};

/** How many past days the workout form offers, counting today. */
const WORKOUT_DAYS = 7;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function relativeDay(daysAgo: number): string {
  return daysAgo === 0 ? "Today" : daysAgo === 1 ? "Yesterday" : `${daysAgo} days ago`;
}

/** "INSERT COIN": log steps by hand, add a workout, connect a phone, and read the public ledger. */
export default async function SyncPage(props: PageProps<"/sync">) {
  const [query, season, viewerId, origin, storedKey] = await Promise.all([props.searchParams, getSeason(), getViewerId(), siteOrigin(), viewerKey()]);
  const { league } = season;
  const me = viewerId ? playerById(league, viewerId) : undefined;
  const database = hasDatabase();
  // The key cookie only means something for the player it was issued to.
  const secret = me ? storedKey : null;

  let google: Connection | null = null;
  let whoop: Connection | null = null;
  let changes: StepChange[] = [];
  let ledgerState: "ready" | "sample" | "error" = database ? "ready" : "sample";
  if (database) {
    const [googleLink, whoopLink, ledger] = await Promise.allSettled([
      me ? getConnection(me.participant.id, "google-health") : Promise.resolve(null),
      me ? getConnection(me.participant.id, "whoop") : Promise.resolve(null),
      listChanges(60),
    ]);
    if (googleLink.status === "fulfilled") google = googleLink.value;
    if (whoopLink.status === "fulfilled") whoop = whoopLink.value;
    if (ledger.status === "fulfilled") changes = ledger.value;
    else ledgerState = "error";
  }
  // Only what the player may see about a link: never the token.
  const linkInfo = (link: Connection | null) => (link ? { connectedAt: link.connectedAt, lastSyncAt: link.lastSyncAt, lastError: link.lastError } : null);

  // The days a player may still write: today back to the oldest open day (the lock window, or the
  // whole season so far during the set-up grace period). The same rule writeDays enforces in lib/store.ts.
  const openDays: LogDay[] = [];
  const unavailable: { label: string; reason: string }[] = [];
  const windowDays = Math.max(COMPETITION.lockAfterDays, diffDays(league.today, oldestOpenDay(league.today)));
  for (let daysAgo = 0; daysAgo <= windowDays; daysAgo++) {
    const day = addDays(league.today, -daysAgo);
    if (inCompetition(day)) {
      openDays.push({
        day,
        label: relativeDay(daysAgo),
        date: formatDayLong(day),
        short: formatDay(day),
        current: me?.daily[diffDays(day, COMPETITION.startDate)] ?? 0,
      });
    } else {
      unavailable.push({ label: formatDay(day), reason: day < COMPETITION.startDate ? "before the season" : "after the final day" });
    }
  }

  const closed = database ? booksClosed(league.nowMs) : league.nowMs > Date.parse(COMPETITION.finalSyncDeadline);
  const closedReason = closed
    ? `The books closed on ${finalDeadlineLabel()}. Only the organiser can change a day now.`
    : league.phase === "upcoming"
      ? `The season starts on ${formatDay(COMPETITION.startDate)}. The coin slot opens then.`
      : null;

  const workoutDays = Array.from({ length: WORKOUT_DAYS }, (_, daysAgo) => ({ day: addDays(league.today, -daysAgo), daysAgo }))
    .filter(({ day }) => inCompetition(day))
    .map(({ day, daysAgo }) => ({ day, label: daysAgo <= 1 ? `${relativeDay(daysAgo)}, ${formatDayLong(day)}` : formatDayLong(day) }));
  const workoutTypes = (Object.keys(WORKOUT_LABEL) as WorkoutType[]).map((id) => ({ id, label: WORKOUT_LABEL[id], icon: WORKOUT_ICON[id] }));

  const ledgerRows: LedgerRow[] = changes.map((change) => {
    const player = playerById(league, change.participantId);
    return {
      id: change.id,
      day: change.day,
      participant: player ? { name: player.participant.name, colorIndex: player.participant.colorIndex } : null,
      fallbackName: change.participantId,
      oldSteps: change.oldSteps,
      newSteps: change.newSteps,
      source: change.source,
      actor: change.actor,
      at: change.at,
      note: change.note,
    };
  });

  const exampleDay = league.today < COMPETITION.startDate ? COMPETITION.startDate : league.today > COMPETITION.endDate ? COMPETITION.endDate : league.today;

  return (
    <>
      <section className="section">
        <div className="wrap">
          <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 lg:mb-6">
            <h1 className="sticker title face-jackpot !px-4 !py-2" style={{ rotate: "-2deg" }}>
              Insert coin
            </h1>
            <p className="caption max-w-[40ch]">Log your steps, add a workout, connect your phone.</p>
          </header>

          <Notices join={first(query.join)} google={first(query.google)} whoop={first(query.whoop)} viewerName={me?.participant.name ?? null} />

          <div className="grid gap-[var(--card-gap)] lg:grid-cols-12 lg:items-start lg:gap-6">
            <div className="stack min-w-0 lg:col-span-7">
              <IdentityCard league={league} me={me} />

              {/* On phones a signed-in player gets the log form first; a spectator first reads how to sign in. */}
              <div className={`plate pad stack ${me ? "order-first lg:order-none" : ""}`}>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <h2 className="display title-sm">Log steps</h2>
                  {me && (
                    <p className="caption flex items-center gap-2">
                      <StickerAvatar participant={me.participant} size={26} />
                      <span>
                        Logging as <strong className="font-black text-text">{me.participant.name}</strong>
                      </span>
                    </p>
                  )}
                </div>
                <LogSteps
                  viewer={me ? { id: me.participant.id, name: me.participant.name } : null}
                  standings={league.players.map((p) => ({ id: p.participant.id, name: p.participant.name, total: p.total }))}
                  days={openDays}
                  unavailable={unavailable}
                  closedReason={closedReason}
                  anomalySteps={COMPETITION.anomalySteps}
                  maxSteps={COMPETITION.maxStepsPerDay}
                  demo={league.demo}
                />
              </div>

              <div className="plate pad stack">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <h2 className="display title-sm">Add a workout</h2>
                  <ForFun />
                </div>
                <p className="caption">Runs, rides, yoga, football. They show in the feed and on your profile. They never change your step total.</p>
                {workoutDays.length > 0 && !closed ? (
                  <WorkoutForm types={workoutTypes} days={workoutDays} canSubmit={Boolean(me)} demo={league.demo} />
                ) : (
                  <Empty>{closed ? "The season is over. The workout log is closed too." : "Workouts open with the season."}</Empty>
                )}
              </div>
            </div>

            <div className="stack min-w-0 lg:col-span-5">
              <Sources
                origin={origin}
                secret={secret}
                signedIn={Boolean(me)}
                device={me?.participant.device ?? ""}
                demo={league.demo}
                googleReady={database && googleConfigured()}
                googleConnection={linkInfo(google)}
                whoopReady={database && whoopConfigured()}
                whoopConnection={linkInfo(whoop)}
                nowMs={league.nowMs}
                exampleDay={exampleDay}
              />
              <Reveal index={8}>
                <FairPlay />
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <section id="ledger" className="section section-band defer lg:scroll-mt-14">
        <div className="wrap">
          <SectionTitle title="The ledger" sub="Every typed-in number and every change to a past day. Public, newest first." tone="arcade" />
          <Ledger rows={ledgerRows} nowMs={league.nowMs} state={ledgerState} />
        </div>
      </section>
    </>
  );
}
