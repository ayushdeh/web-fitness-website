import type { NextRequest } from "next/server";

import { IngestError, parsePayload } from "@/lib/ingest";
import { booksClosed, hasDatabase, participantByKey, writeBuckets, writeDays, writeWorkouts, type DayInput } from "@/lib/store";

/**
 * The one door every phone knocks on. Send the participant's key as
 * `Authorization: Bearer <key>` (Health Auto Export, Shortcuts) or
 * `x-api-key: <key>` (HC Webhook). See src/lib/ingest.ts for the accepted bodies.
 */

export const maxDuration = 30;

function keyFrom(request: NextRequest): string | null {
  const auth = request.headers.get("authorization");
  if (auth && /^bearer /i.test(auth)) return auth.slice(7).trim();
  return request.headers.get("x-api-key")?.trim() || null;
}

export async function POST(request: NextRequest) {
  if (!hasDatabase()) {
    return Response.json({ ok: false, error: "This site is showing sample data. Connect a database before sending steps." }, { status: 503 });
  }
  const key = keyFrom(request);
  const participant = key ? await participantByKey(key) : null;
  if (!participant) {
    return Response.json({ ok: false, error: "Missing or unknown key. Send it as 'Authorization: Bearer <key>' or 'x-api-key: <key>'." }, { status: 401 });
  }
  if (booksClosed()) {
    return Response.json({ ok: false, error: "The final sync deadline has passed. Ask the organiser for a correction." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Body is not valid JSON." }, { status: 400 });
  }

  let parsed;
  try {
    parsed = parsePayload(body);
  } catch (error) {
    if (error instanceof IngestError) return Response.json({ ok: false, error: error.message }, { status: 422 });
    throw error;
  }

  const days: DayInput[] = [...parsed.days];
  let ignoredSlices = 0;
  if (parsed.buckets.length) {
    const { totals, ignored } = await writeBuckets(participant.id, parsed.buckets);
    ignoredSlices = ignored;
    const extras = new Map(parsed.extras.map((e) => [e.day, e]));
    for (const total of totals) days.push({ ...extras.get(total.day), day: total.day, steps: total.steps });
  }

  // A number someone typed is theirs to answer for; a number a phone sent is routine.
  const actor = parsed.source === "manual" ? "self" : "sync";
  const result = await writeDays(participant.id, days, parsed.source, actor);
  const workouts = await writeWorkouts(
    participant.id,
    parsed.workouts.map((w) => ({ ...w, source: parsed.source })),
  );

  return Response.json({
    ok: true,
    participant: participant.name,
    format: parsed.format,
    days: result.written,
    skipped: result.skipped,
    ignoredSlices,
    workouts,
    notes: parsed.notes,
  });
}

export function GET() {
  return Response.json({ ok: true, hint: "POST step data here with your personal key. Set-up steps are on the Sync page." });
}
