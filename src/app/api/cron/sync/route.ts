import type { NextRequest } from "next/server";

import { syncAllGoogle } from "@/lib/google-health";
import { hasDatabase } from "@/lib/store";
import { syncAllWhoop } from "@/lib/whoop";

export const maxDuration = 300;

/**
 * Daily reconciliation, called by Vercel Cron (see vercel.json) with
 * `Authorization: Bearer $CRON_SECRET`. Re-reads the trailing week for every
 * Google Health and WHOOP connection so late uploads and revised WHOOP cycles land.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!hasDatabase()) return Response.json({ ok: true, synced: [] });
  const [google, whoop] = await Promise.all([syncAllGoogle(), syncAllWhoop()]);
  const outcomes = [...google, ...whoop];
  return Response.json({ ok: outcomes.every((o) => o.ok), synced: outcomes });
}
