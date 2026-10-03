import type { NextRequest } from "next/server";

import { syncAllGoogle } from "@/lib/google-health";
import { hasDatabase } from "@/lib/store";

export const maxDuration = 300;

/**
 * Daily reconciliation, called by Vercel Cron (see vercel.json) with
 * `Authorization: Bearer $CRON_SECRET`. Re-reads the trailing week for every
 * Google Health connection so late watch uploads land.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!hasDatabase()) return Response.json({ ok: true, synced: [] });
  const outcomes = await syncAllGoogle();
  return Response.json({ ok: outcomes.every((o) => o.ok), synced: outcomes });
}
