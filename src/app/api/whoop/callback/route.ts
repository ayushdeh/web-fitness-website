import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { getViewerId } from "@/lib/data";
import { readState } from "@/lib/secrets";
import { WHOOP_OAUTH_COOKIE } from "@/lib/session";
import { siteOrigin } from "@/lib/site";
import { hasDatabase } from "@/lib/store";
import { connectWhoop, syncWhoop, whoopConfigured } from "@/lib/whoop";

export const maxDuration = 60;

/** WHOOP sends the participant back here after they consent. */
export async function GET(request: NextRequest) {
  if (!hasDatabase() || !whoopConfigured()) redirect("/sync?whoop=unavailable");
  const params = request.nextUrl.searchParams;
  const code = params.get("code");

  // The account being connected must belong to the browser that started the flow, and to the player signed in on it.
  const jar = await cookies();
  const [participantId, nonce] = (readState(jar.get(WHOOP_OAUTH_COOKIE)?.value ?? null) ?? "").split(":");
  jar.delete({ name: WHOOP_OAUTH_COOKIE, path: "/api/whoop" });
  const viewerId = await getViewerId();
  if (!code || !participantId || !nonce || params.get("state") !== nonce || viewerId !== participantId) {
    redirect(`/sync?whoop=${params.get("error") === "access_denied" ? "declined" : "failed"}`);
  }

  let outcome: "connected" | "failed" | "empty" = "connected";
  try {
    const origin = await siteOrigin();
    const accessToken = await connectWhoop(participantId, code, `${origin}/api/whoop/callback`);
    const sync = await syncWhoop(participantId, { full: true, claimed: true, accessToken });
    if (!sync.ok) outcome = "failed";
    else if (sync.days === 0) outcome = "empty";
  } catch (error) {
    console.error("[whoop] connect failed:", error);
    outcome = "failed";
  }
  redirect(`/sync?whoop=${outcome}`);
}
