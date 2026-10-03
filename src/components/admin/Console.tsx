import { ArrowRight, Check, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { StickerAvatar } from "@/components/kit/StickerAvatar";
import { Empty, SectionTitle, StatTile } from "@/components/kit/ui";
import { nums } from "@/components/rules/Ticket";
import { COMPETITION } from "@/lib/config";
import { formatDay, formatDayLong, istClock } from "@/lib/dates";
import { formatInr, formatMinutes, formatSteps, timeAgo } from "@/lib/format";
import { WORKOUT_LABEL, type Season } from "@/lib/game";
import type { Provider, StepChange } from "@/lib/store";
import type { DayEntry, Participant } from "@/lib/types";

import { AddPlayerForm, CorrectDayForm, PlayerActions, SyncNowForm, VerifyDaysForm, VerifyFlagForm } from "./forms";
import { SetupStatus } from "./Setup";
import { ACTOR_LABEL, SOURCE_LABEL, type PlayerOption, type SetupFlags, type VerifyDay } from "./types";

/* The signed-in organiser's tools. A server component: it shapes the data, the forms in forms.tsx do the talking. */

/** An hourly slice above the plausible rate. */
export interface SuspectHour {
  participantId: string;
  day: string;
  startAt: string;
  steps: number;
  origin: string | null;
}

/** A Google Health or WHOOP connection, without its token. */
export interface ConnectionView {
  participantId: string;
  provider: Provider;
  connectedAt: string;
  lastSyncAt: string | null;
  lastError: string | null;
}

interface ConsoleProps {
  season: Season;
  /** Every day entry of the season (the dataset's rows), for sources and verified marks. */
  entries: DayEntry[];
  /** Null when the list could not be loaded. */
  changes: StepChange[] | null;
  suspects: SuspectHour[] | null;
  connections: ConnectionView[] | null;
  setup: SetupFlags;
  /** How many closed days the "Verify days" list reaches back. */
  verifyWindow?: number;
}

const two = (value: number) => String(value).padStart(2, "0");

/** "3 Oct, 14:05" in IST. */
function istStamp(iso: string): string {
  const at = istClock(Date.parse(iso));
  return `${formatDay(at.day)}, ${two(at.hour)}:${two(at.minute)}`;
}

/** Who made a ledger entry and how: "Organiser", "Player, typed in", "Phone sync, Apple Health". */
function madeBy(change: StepChange): string {
  if (change.actor === "admin") return ACTOR_LABEL.admin;
  const source = SOURCE_LABEL[change.source] ?? change.source;
  return `${ACTOR_LABEL[change.actor] ?? change.actor}, ${change.source === "manual" ? "typed in" : source}`;
}

function Panel({ title, sub, children, className }: { title: string; sub?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`plate pad stack min-w-0 !gap-4 ${className ?? ""}`}>
      <div>
        <h3 className="name">{title}</h3>
        {sub && <p className="caption mt-1 max-w-[60ch]">{typeof sub === "string" ? nums(sub) : sub}</p>}
      </div>
      {children}
    </div>
  );
}

function LoadError({ what }: { what: string }) {
  return (
    <p role="alert" className="well flex items-start gap-2 p-3 font-extrabold">
      <TriangleAlert size={18} strokeWidth={2.5} className="mt-px shrink-0" aria-hidden="true" />
      Could not load {what} from the database. Reload the page to try again.
    </p>
  );
}

/** Avatar and name, falling back to the raw id for a player who is no longer in the league. */
function Who({ participant, id }: { participant: Participant | undefined; id: string }) {
  if (!participant) return <span className="name truncate">{id}</span>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <StickerAvatar participant={participant} size={26} />
      <span className="name truncate">{participant.name}</span>
    </span>
  );
}

/** A small caption label that is visible on phones and read out (but not shown) under the desktop column headers. */
function CellLabel({ children }: { children: string }) {
  return <span className="label mr-1.5 !text-[10px] lg:sr-only">{children}</span>;
}

const PLAYER_COLS = "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,0.8fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,0.8fr)]";

export function Console({ season, entries, changes, suspects, connections, setup, verifyWindow = 14 }: ConsoleProps) {
  const { league } = season;
  const players = league.players;
  const live = league.phase === "live";
  const people = new Map(players.map((p) => [p.participant.id, p.participant]));
  const options: PlayerOption[] = players.map((p) => ({ id: p.participant.id, name: p.participant.name })).sort((a, b) => a.name.localeCompare(b.name));

  const entryOf = new Map<string, DayEntry>();
  for (const entry of entries) entryOf.set(`${entry.participantId}:${entry.day}`, entry);

  // The last closed days, newest first, for the "Verify days" list.
  const closedDays = (live ? league.days.slice(0, -1) : league.days).slice(-verifyWindow).reverse();
  const daysByPlayer: Record<string, VerifyDay[]> = {};
  for (const option of options) {
    daysByPlayer[option.id] = closedDays.map((day) => {
      const entry = entryOf.get(`${option.id}:${day}`);
      return {
        day,
        label: formatDayLong(day),
        steps: entry ? entry.steps : null,
        source: entry ? SOURCE_LABEL[entry.source] : null,
        verified: entry?.verified ?? false,
        flagged: (entry?.steps ?? 0) >= COMPETITION.anomalySteps,
      };
    });
  }

  // Days at or above the anomaly threshold: unverified first, then newest first.
  const flags = players
    .flatMap((p) =>
      p.flaggedDays.map((day) => {
        const entry = entryOf.get(`${p.participant.id}:${day}`);
        return {
          participant: p.participant,
          day,
          steps: entry?.steps ?? 0,
          verified: entry?.verified ?? false,
          source: entry ? SOURCE_LABEL[entry.source] : null,
          // A workout the player typed in themselves is not evidence for anything: say so next to it.
          workouts: p.workouts
            .filter((w) => w.day === day)
            .map((w) => `${formatMinutes(w.durationMin)} ${WORKOUT_LABEL[w.type].toLowerCase()}${w.source === "manual" ? " (typed in by the player, not proof)" : " (recorded by their device)"}`),
        };
      }),
    )
    .sort((a, b) => Number(a.verified) - Number(b.verified) || b.day.localeCompare(a.day));
  const openFlags = flags.filter((flag) => !flag.verified).length;

  // Each player's linked accounts, by name.
  const linked = connections
    ? connections.reduce((map, c) => map.set(c.participantId, [...(map.get(c.participantId) ?? []), SOURCE_LABEL[c.provider]]), new Map<string, string[]>())
    : null;
  const pulling = setup.google || setup.whoop;
  const lastDay = league.days[league.days.length - 1] ?? COMPETITION.startDate;

  return (
    <>
      {/* ── status ── */}
      <section className="section !pt-0">
        <div className="wrap stack !gap-5">
          <h2 className="sr-only">Status</h2>
          <div className="grid grid-cols-2 gap-[var(--card-gap)] lg:grid-cols-4">
            <StatTile label="Players" value={formatSteps(players.length)} />
            <StatTile label="Jackpot" value={formatInr(league.potInr)} tone="jackpot" />
            <StatTile label="Day" value={formatSteps(league.dayNumber)} sub={nums(`of ${league.totalDays}`)} />
            <StatTile label="Open flags" value={formatSteps(openFlags)} sub={openFlags === 0 ? "nothing to check" : "need proof"} />
          </div>
          <div>
            <p className="label mb-2 text-text-2">Setup status</p>
            <SetupStatus setup={setup} />
          </div>
        </div>
      </section>

      {/* ── players ── */}
      <section className="section section-band">
        <div className="wrap">
          <SectionTitle title="Players" sub="Who is in, what they declared and when they last synced." tone="arcade" />
          <div className="grid grid-cols-1 gap-[var(--card-gap)] lg:grid-cols-12 lg:items-start">
            <div className="min-w-0 lg:col-span-8">
              {players.length === 0 ? (
                <Empty>No players yet. Add the first one and send them their join link.</Empty>
              ) : (
                <div className="plate overflow-hidden">
                  <div className={`label hidden gap-4 border-b-2 border-line bg-well px-[var(--card-pad)] py-2.5 text-text-2 lg:grid ${PLAYER_COLS}`} aria-hidden="true">
                    <span>Player</span>
                    <span className="text-right">Total steps</span>
                    <span>Device</span>
                    <span>Last sync</span>
                    <span>Linked</span>
                  </div>
                  <ul>
                    {players.map((p) => {
                      const { id, name, device } = p.participant;
                      return (
                        <li key={id} className="border-b-2 border-line px-[var(--card-pad)] pb-1 pt-3 last:border-b-0">
                          <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 lg:gap-4 ${PLAYER_COLS}`}>
                            <Link href={`/p/${id}`} className="flex min-h-11 min-w-0 items-center gap-3">
                              <StickerAvatar participant={p.participant} size={36} />
                              <span className="min-w-0">
                                <span className="name block truncate">{name}</span>
                                <span className="caption block truncate">
                                  id <code className="font-extrabold">{id}</code>
                                </span>
                              </span>
                            </Link>
                            <div className="text-right">
                              <span className="num num-md">{formatSteps(p.total)}</span>
                              <span className="sr-only"> total steps</span>
                            </div>
                            <div className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 lg:contents">
                              <span className="caption min-w-0 lg:truncate">
                                <CellLabel>Device</CellLabel>
                                {device || "Not declared"}
                              </span>
                              <span className="caption">
                                <CellLabel>Last sync</CellLabel>
                                {nums(timeAgo(p.lastSyncAt, league.nowMs))}
                              </span>
                              <span className="caption flex flex-wrap items-center gap-1">
                                <CellLabel>Linked</CellLabel>
                                {linked === null
                                  ? "Unknown"
                                  : linked.has(id)
                                    ? linked.get(id)!.map((name) => (
                                        <span key={name} className="chip face-go">
                                          <Check size={11} strokeWidth={3.5} aria-hidden="true" />
                                          {name}
                                        </span>
                                      ))
                                    : "Not linked"}
                              </span>
                            </div>
                          </div>
                          <PlayerActions id={id} name={name} />
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
            <Panel title="Add a player" sub="Creates their personal join link. Opening it once signs their phone in." className="lg:col-span-4">
              <AddPlayerForm />
            </Panel>
          </div>
        </div>
      </section>

      {/* ── corrections ── */}
      <section className="section">
        <div className="wrap">
          <SectionTitle title="Corrections" sub="Both of these change what the money table trusts. Both are logged." tone="fire" />
          <div className="grid grid-cols-1 gap-[var(--card-gap)] lg:grid-cols-2 lg:items-start">
            <Panel
              title="Correct a day"
              sub={
                <>
                  Sets a player&apos;s count for one day, even a locked one. The day is marked verified, and the change is public in{" "}
                  <Link href="/sync#ledger" className="link">
                    the ledger
                  </Link>{" "}
                  with your reason.
                </>
              }
            >
              <CorrectDayForm players={options} minDay={COMPETITION.startDate} maxDay={lastDay} maxSteps={COMPETITION.maxStepsPerDay} />
            </Panel>
            <Panel title="Verify days" sub={`Tick the days you have checked against a screenshot of the player's source app. A verified day can only be changed by you. Shows the last ${verifyWindow} finished days.`}>
              {options.length === 0 ? <Empty>No players to verify yet.</Empty> : <VerifyDaysForm players={options} daysByPlayer={daysByPlayer} />}
            </Panel>
          </div>
        </div>
      </section>

      {/* ── flags ── */}
      <section className="section section-band">
        <div className="wrap">
          <SectionTitle title="Flags" sub="Numbers that need a second look before anyone is paid." tone="fire" />
          <div className="grid grid-cols-1 gap-[var(--card-gap)] lg:grid-cols-2 lg:items-start">
            <Panel title="Flagged days" sub={`Days of ${formatSteps(COMPETITION.anomalySteps)} steps or more. Each needs proof: a recorded workout or an hourly screenshot.`}>
              {flags.length === 0 ? (
                <Empty>{nums(`No flagged days. Nobody has claimed ${formatSteps(COMPETITION.anomalySteps)} in a day yet.`)}</Empty>
              ) : (
                <ul className="stack">
                  {flags.map((flag) => (
                    <li key={`${flag.participant.id}:${flag.day}`} className="well stack !gap-2 p-3">
                      <div className="flex items-center justify-between gap-3">
                        <Who participant={flag.participant} id={flag.participant.id} />
                        <span className="num num-md shrink-0">{formatSteps(flag.steps)}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        {flag.verified ? (
                          <span className="chip face-go">
                            <Check size={11} strokeWidth={3.5} aria-hidden="true" />
                            Verified
                          </span>
                        ) : (
                          <span className="chip face-fire">
                            <TriangleAlert size={11} strokeWidth={3} aria-hidden="true" />
                            Needs proof
                          </span>
                        )}
                        <span className="caption">
                          {nums(formatDayLong(flag.day))}
                          {flag.source ? ` · ${flag.source}` : ""}
                        </span>
                      </div>
                      <p className="caption">{flag.workouts.length ? nums(`Workouts recorded that day: ${flag.workouts.join(", ")}.`) : "No workout recorded that day. Ask for an hourly screenshot."}</p>
                      {!flag.verified &&
                        (flag.day < league.today ? (
                          <VerifyFlagForm participantId={flag.participant.id} day={flag.day} />
                        ) : (
                          <p className="caption">Today is still being walked. It can be verified after midnight IST.</p>
                        ))}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel title="Suspect hours" sub={`Single hours above ${formatSteps(COMPETITION.anomalyStepsPerHour)} steps, from players whose phones send hourly counts.`}>
              {suspects === null ? (
                <LoadError what="the hourly counts" />
              ) : suspects.length === 0 ? (
                <Empty>No suspect hours. Everyone is walking at a human pace.</Empty>
              ) : (
                <ul className="well overflow-hidden">
                  {suspects.map((hour) => {
                    const at = istClock(Date.parse(hour.startAt));
                    return (
                      <li key={`${hour.participantId}:${hour.startAt}`} className="flex items-center justify-between gap-3 border-b-2 border-line px-3 py-2.5 last:border-b-0">
                        <div className="min-w-0">
                          <Who participant={people.get(hour.participantId)} id={hour.participantId} />
                          <p className="caption mt-1 [overflow-wrap:anywhere] lg:truncate">
                            {nums(`${formatDayLong(hour.day)}, from ${two(at.hour)}:${two(at.minute)}`)}
                            {hour.origin ? ` · ${hour.origin}` : ""}
                          </p>
                        </div>
                        <span className="num num-md shrink-0">{formatSteps(hour.steps)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      </section>

      {/* ── linked accounts: Google Health and WHOOP ── */}
      <section className="section">
        <div className="wrap">
          <SectionTitle title="Linked accounts" sub="Steps the server pulls by itself: Google Health for Fitbit, Pixel Watch and Android, and WHOOP for WHOOP bands." tone="go" />
          <div className="grid grid-cols-1 gap-[var(--card-gap)] lg:grid-cols-12 lg:items-start">
            <Panel title="Connections" sub="Players connect their own account from the Log page." className="lg:col-span-8">
              {connections === null ? (
                <LoadError what="the connections" />
              ) : connections.length === 0 ? (
                <Empty>{pulling ? "Nobody has linked an account yet." : "Neither Google Health nor WHOOP is configured, so there is nothing to connect."}</Empty>
              ) : (
                <ul className="well overflow-hidden">
                  {connections.map((connection) => (
                    <li key={`${connection.provider}:${connection.participantId}`} className="border-b-2 border-line px-3 py-2.5 last:border-b-0">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                          <Who participant={people.get(connection.participantId)} id={connection.participantId} />
                          <span className="chip">{SOURCE_LABEL[connection.provider]}</span>
                        </span>
                        {connection.lastError ? (
                          <span className="chip face-ko">
                            <X size={11} strokeWidth={3.5} aria-hidden="true" />
                            Last sync failed
                          </span>
                        ) : connection.lastSyncAt ? (
                          <span className="chip face-go">
                            <Check size={11} strokeWidth={3.5} aria-hidden="true" />
                            Synced
                          </span>
                        ) : (
                          <span className="chip">Not synced yet</span>
                        )}
                      </div>
                      <p className="caption mt-1.5">
                        {nums(`Connected ${istStamp(connection.connectedAt)} · last sync ${timeAgo(connection.lastSyncAt, league.nowMs)}`)}
                      </p>
                      {connection.lastError && <p className="caption mt-1 break-words !text-text">{connection.lastError}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel
              title="Sync now"
              sub={pulling ? "Re-reads every linked account from the start of the season. The nightly job does the last week by itself." : "Needs the Google Health or WHOOP keys from the setup list. Nothing to pull until they are set."}
              className="lg:col-span-4"
            >
              <SyncNowForm disabled={!pulling} />
            </Panel>
          </div>
        </div>
      </section>

      {/* ── recent changes ── */}
      <section className="section section-band">
        <div className="wrap">
          <SectionTitle title="Recent changes" sub="The newest entries in the public ledger, exactly as the players see them." tone="arcade" />
          {changes === null ? (
            <LoadError what="the ledger" />
          ) : changes.length === 0 ? (
            <Empty>No changes yet. The ledger is spotless.</Empty>
          ) : (
            <ul className="plate overflow-hidden">
              {changes.map((change) => (
                <li key={change.id} className="border-b-2 border-line px-[var(--card-pad)] py-3 last:border-b-0">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <Who participant={people.get(change.participantId)} id={change.participantId} />
                      <span className="caption shrink-0">{nums(formatDayLong(change.day))}</span>
                    </div>
                    <p className="flex shrink-0 items-center gap-1.5">
                      <span className="sr-only">{change.oldSteps === null ? "First entry:" : "Changed from"}</span>
                      {change.oldSteps === null ? <span className="chip">New</span> : <span className="num num-sm text-text-2">{formatSteps(change.oldSteps)}</span>}
                      <ArrowRight size={14} strokeWidth={3} aria-hidden="true" />
                      <span className="sr-only">to</span>
                      <span className="num num-md">{formatSteps(change.newSteps)}</span>
                    </p>
                  </div>
                  <p className="caption mt-1.5">
                    {madeBy(change)} · {nums(`${istStamp(change.at)} (${timeAgo(change.at, league.nowMs)})`)}
                  </p>
                  {change.note && <p className="mt-1 break-words text-[14px] font-extrabold">{change.note}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
