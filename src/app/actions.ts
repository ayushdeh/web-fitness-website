"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

import { COMPETITION } from "@/lib/config";
import { getViewerId } from "@/lib/data";
import { inCompetition, isDay, istDay, istDayStartMs, oldestOpenDay } from "@/lib/dates";
import { DEMO_PARTICIPANTS } from "@/lib/demo";
import { googleConfigured, syncAllGoogle } from "@/lib/google-health";
import { workoutType } from "@/lib/ingest";
import {
  DEMO_DAY_COOKIE,
  isAdmin,
  isAdminSecret,
  signInAdmin,
  signInParticipant,
  signOut,
  signOutAdmin,
} from "@/lib/session";
import { siteOrigin } from "@/lib/site";
import {
  booksClosed,
  createParticipant,
  hasDatabase,
  removeConnection,
  removeParticipant,
  rotateKey,
  setVerified,
  updateParticipant,
  writeDays,
  writeWorkouts,
} from "@/lib/store";
import type { WorkoutType } from "@/lib/types";
import { disconnectWhoop, syncAllWhoop, whoopConfigured } from "@/lib/whoop";

/** What every form action reports back to its form. */
export interface ActionState {
  ok: boolean;
  message: string;
  /** A participant's personal join link, shown once after it is created or rotated. */
  link?: string;
}

const SAMPLE_MODE: ActionState = { ok: false, message: "This is sample data. Connect a database (see the README) and your numbers will stick." };
const NOT_ADMIN: ActionState = { ok: false, message: "Organiser access needed." };

const SKIP_REASONS: Record<string, string> = {
  "outside-competition": "that day is outside the competition",
  future: "that day has not happened yet",
  locked: `days lock ${COMPETITION.lockAfterDays} days after they end; ask the organiser`,
  verified: "the organiser has already verified that day",
  invalid: `steps must be between 0 and ${COMPETITION.maxStepsPerDay.toLocaleString("en-IN")}`,
  closed: "the final sync deadline has passed",
  empty: "an empty count cannot replace a real one",
  lower: "a phone cannot lower a finished day; ask the organiser for a correction",
};

function text(form: FormData, name: string): string {
  return String(form.get(name) ?? "").trim();
}

/** A step count as typed: digits, with commas or spaces allowed as separators. An empty field is not zero. */
function stepCount(form: FormData, name: string): number {
  const digits = text(form, name).replace(/[,\s]/g, "");
  return /^\d{1,6}$/.test(digits) ? Number(digits) : NaN;
}

function refreshEverything() {
  revalidatePath("/", "layout");
}

/* ───────────────────────────── participant ───────────────────────────── */

export async function logStepsAction(_previous: ActionState | null, form: FormData): Promise<ActionState> {
  if (!hasDatabase()) return SAMPLE_MODE;
  const participantId = await getViewerId();
  if (!participantId) return { ok: false, message: "Open your personal join link first so we know who you are." };
  const day = text(form, "day");
  const steps = stepCount(form, "steps");
  if (!isDay(day)) return { ok: false, message: "Pick a day." };
  if (!Number.isFinite(steps)) return { ok: false, message: "Enter your step count as a number." };

  const result = await writeDays(participantId, [{ day, steps }], "manual", "self");
  if (result.skipped.length) return { ok: false, message: `Not saved: ${SKIP_REASONS[result.skipped[0].reason]}.` };
  refreshEverything();
  const { steps: saved, previous } = result.written[0];
  return {
    ok: true,
    message:
      previous === null
        ? `Logged ${saved.toLocaleString("en-IN")} steps. It is marked as typed-in until the organiser verifies it.`
        : `Updated from ${previous.toLocaleString("en-IN")} to ${saved.toLocaleString("en-IN")}. The change is in the public ledger.`,
  };
}

export async function logWorkoutAction(_previous: ActionState | null, form: FormData): Promise<ActionState> {
  if (!hasDatabase()) return SAMPLE_MODE;
  const participantId = await getViewerId();
  if (!participantId) return { ok: false, message: "Open your personal join link first so we know who you are." };
  const day = text(form, "day");
  const name = text(form, "name").slice(0, 80);
  const minutes = Number(text(form, "minutes"));
  const km = text(form, "km") ? Number(text(form, "km")) : null;
  const kind = text(form, "type");
  // Workouts follow the same clock as steps: the organiser reads them as evidence for big days.
  if (booksClosed()) return { ok: false, message: "The books are closed. The workout log is closed too." };
  const today = istDay(Date.now());
  if (!isDay(day) || !inCompetition(day) || day > today) return { ok: false, message: "Pick a day inside the competition, not in the future." };
  if (day < oldestOpenDay(today)) return { ok: false, message: `That day is locked. Workouts can be added for ${COMPETITION.lockAfterDays} days after they happen.` };
  if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 600) return { ok: false, message: "Duration should be between 1 and 600 minutes." };
  if (km !== null && (!Number.isFinite(km) || km < 0 || km > 300)) return { ok: false, message: "Distance looks off." };

  const types: WorkoutType[] = ["run", "walk", "hike", "ride", "strength", "yoga", "swim", "sport", "other"];
  const type = types.includes(kind as WorkoutType) ? (kind as WorkoutType) : workoutType(name);
  // Noon IST on the chosen day; the form does not ask for a time.
  const startedAt = new Date(istDayStartMs(day) + 12 * 3_600_000).toISOString();
  await writeWorkouts(participantId, [
    {
      id: `manual:${participantId}:${day}:${Date.now().toString(36)}`,
      type,
      name: name || type[0].toUpperCase() + type.slice(1),
      startedAt,
      day,
      durationMin: Math.round(minutes),
      distanceKm: km,
      elevationM: null,
      calories: null,
      source: "manual",
    },
  ]);
  refreshEverything();
  return { ok: true, message: "Workout added to the feed. It does not change your step total." };
}

export async function updateProfileAction(_previous: ActionState | null, form: FormData): Promise<ActionState> {
  if (!hasDatabase()) return SAMPLE_MODE;
  const participantId = await getViewerId();
  if (!participantId) return { ok: false, message: "Open your personal join link first." };
  await updateParticipant(participantId, {
    tagline: form.has("tagline") ? text(form, "tagline").slice(0, 80) : undefined,
    device: form.has("device") ? text(form, "device").slice(0, 40) : undefined,
  });
  refreshEverything();
  return { ok: true, message: "Saved." };
}

export async function disconnectGoogleAction(): Promise<void> {
  const participantId = await getViewerId();
  if (!hasDatabase() || !participantId) return;
  await removeConnection(participantId, "google-health");
  refreshEverything();
}

export async function disconnectWhoopAction(): Promise<void> {
  const participantId = await getViewerId();
  if (!hasDatabase() || !participantId) return;
  await disconnectWhoop(participantId);
  refreshEverything();
}

export async function signOutAction(): Promise<void> {
  await signOut();
  refreshEverything();
}

/* ───────────────────────── sample-data conveniences ───────────────────────── */

/** Sample mode only: look at the site as one of the sample league's players. */
export async function viewAsAction(participantId: string | null): Promise<void> {
  if (hasDatabase()) return;
  if (participantId && DEMO_PARTICIPANTS.some((p) => p.id === participantId)) await signInParticipant(participantId);
  else await signOut();
  refreshEverything();
}

/** Sample mode only: preview the site as it would look on another day of the season. */
export async function setDemoDayAction(day: string | null): Promise<void> {
  if (hasDatabase()) return;
  const jar = await cookies();
  if (day && isDay(day) && inCompetition(day)) jar.set(DEMO_DAY_COOKIE, day, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 });
  else jar.delete(DEMO_DAY_COOKIE);
  refreshEverything();
}

/* ───────────────────────────── organiser ───────────────────────────── */

export async function adminLoginAction(_previous: ActionState | null, form: FormData): Promise<ActionState> {
  if (!isAdminSecret(text(form, "secret"))) {
    // Slow down guessing a little.
    await new Promise((resolve) => setTimeout(resolve, 600));
    return { ok: false, message: "That is not the organiser secret." };
  }
  await signInAdmin();
  refreshEverything();
  return { ok: true, message: "Welcome back." };
}

export async function adminLogoutAction(): Promise<void> {
  await signOutAdmin();
  refreshEverything();
}

export async function addParticipantAction(_previous: ActionState | null, form: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return NOT_ADMIN;
  if (!hasDatabase()) return SAMPLE_MODE;
  const name = text(form, "name").slice(0, 40);
  if (name.length < 2) return { ok: false, message: "Give them a name." };
  const { participant, key } = await createParticipant({
    name,
    device: text(form, "device").slice(0, 40),
    tagline: text(form, "tagline").slice(0, 80),
  });
  refreshEverything();
  return {
    ok: true,
    message: `${participant.name} is in. Send them this link privately; it is shown only once.`,
    link: `${await siteOrigin()}/join/${key}`,
  };
}

export async function rotateKeyAction(_previous: ActionState | null, form: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return NOT_ADMIN;
  if (!hasDatabase()) return SAMPLE_MODE;
  const key = await rotateKey(text(form, "participantId"));
  if (!key) return { ok: false, message: "No such participant." };
  return {
    ok: true,
    message: "New link created. The old link and any phone automations using it have stopped working.",
    link: `${await siteOrigin()}/join/${key}`,
  };
}

export async function removeParticipantAction(_previous: ActionState | null, form: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return NOT_ADMIN;
  if (!hasDatabase()) return SAMPLE_MODE;
  const id = text(form, "participantId");
  // Deleting a player deletes their whole season, so the form must repeat their id.
  if (text(form, "confirm") !== id) return { ok: false, message: "Type the player's id exactly to confirm." };
  const removed = await removeParticipant(id);
  refreshEverything();
  return removed ? { ok: true, message: "Removed, along with all their entries." } : { ok: false, message: "No such participant." };
}

export async function adminSetDayAction(_previous: ActionState | null, form: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return NOT_ADMIN;
  if (!hasDatabase()) return SAMPLE_MODE;
  const participantId = text(form, "participantId");
  const day = text(form, "day");
  const steps = stepCount(form, "steps");
  const note = text(form, "note").slice(0, 200);
  if (!participantId || !isDay(day)) return { ok: false, message: "Participant, day and steps are all needed." };
  if (!Number.isFinite(steps)) return { ok: false, message: "Enter the step count as a number." };
  if (!note) return { ok: false, message: "Add a short reason. It goes in the public ledger." };
  const result = await writeDays(participantId, [{ day, steps }], "admin", "admin", { verified: true, note });
  if (result.skipped.length) return { ok: false, message: `Not saved: ${SKIP_REASONS[result.skipped[0].reason]}.` };
  refreshEverything();
  // A day still being walked is never frozen: phones keep updating it until midnight.
  const over = day < istDay(Date.now());
  return { ok: true, message: `Set ${day} to ${result.written[0].steps.toLocaleString("en-IN")} steps${over ? " and marked it verified" : ". Today can be verified after midnight IST"}.` };
}

export async function verifyDaysAction(_previous: ActionState | null, form: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return NOT_ADMIN;
  if (!hasDatabase()) return SAMPLE_MODE;
  const participantId = text(form, "participantId");
  const days = form.getAll("day").map(String).filter(isDay);
  if (!participantId || !days.length) return { ok: false, message: "Pick at least one day." };
  const count = await setVerified(participantId, days, text(form, "verified") !== "false");
  refreshEverything();
  return { ok: true, message: `${count} day${count === 1 ? "" : "s"} updated.` };
}

export async function syncNowAction(): Promise<ActionState> {
  if (!(await isAdmin())) return NOT_ADMIN;
  if (!hasDatabase()) return SAMPLE_MODE;
  if (!googleConfigured() && !whoopConfigured()) return { ok: false, message: "Neither Google Health nor WHOOP is configured, so there is nothing for the server to pull." };
  const [google, whoop] = await Promise.all([syncAllGoogle({ full: true }), syncAllWhoop({ full: true })]);
  refreshEverything();
  const outcomes = [...google.map((o) => ({ ...o, provider: "Google Health" })), ...whoop.map((o) => ({ ...o, provider: "WHOOP" }))];
  const failed = outcomes.filter((o) => !o.ok);
  // A WHOOP link already being synced (by a page view, say) is left to that sync.
  const busy = whoop.filter((o) => o.busy).length;
  const synced = outcomes.length - failed.length - busy;
  const busyNote = busy ? ` ${busy} already syncing.` : "";
  return {
    ok: failed.length === 0,
    message: failed.length
      ? `${synced} synced, ${failed.length} failed: ${failed.map((f) => `${f.participantId}, ${f.provider} (${f.error})`).join("; ")}.${busyNote}`
      : `Synced ${synced} linked account${synced === 1 ? "" : "s"}.${busyNote}`,
  };
}
