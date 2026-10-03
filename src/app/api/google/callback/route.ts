import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { getViewerId } from "@/lib/data";
import { connectGoogle, googleConfigured, syncGoogle } from "@/lib/google-health";
import { readState } from "@/lib/secrets";
import { OAUTH_COOKIE } from "@/lib/session";
import { siteOrigin } from "@/lib/site";
import { hasDatabase } from "@/lib/store";

export const maxDuration = 60;

/** Google sends the participant back here after they consent. */
export async function GET(request: NextRequest) {
  if (!hasDatabase() || !googleConfigured()) redirect("/sync?google=unavailable");
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const [participantId, nonce] = (readState(params.get("state")) ?? "").split(":");

  // The account being connected must belong to the browser that started the flow, and to the player signed in on it.
  const jar = await cookies();
  const expected = jar.get(OAUTH_COOKIE)?.value;
  jar.delete({ name: OAUTH_COOKIE, path: "/api/google" });
  const viewerId = await getViewerId();
  if (!code || !participantId || !nonce || nonce !== expected || viewerId !== participantId) {
    redirect(`/sync?google=${params.get("error") === "access_denied" ? "declined" : "failed"}`);
  }

  let outcome: "connected" | "failed" | "empty" = "connected";
  try {
    const origin = await siteOrigin();
    await connectGoogle(participantId, code, `${origin}/api/google/callback`);
    const sync = await syncGoogle(participantId, { full: true });
    if (!sync.ok) outcome = "failed";
    else if (sync.days === 0) outcome = "empty";
  } catch (error) {
    console.error("[google-health] connect failed:", error);
    outcome = "failed";
  }
  redirect(`/sync?google=${outcome}`);
}
