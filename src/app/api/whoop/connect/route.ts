import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { getViewerId } from "@/lib/data";
import { signState } from "@/lib/secrets";
import { WHOOP_OAUTH_COOKIE } from "@/lib/session";
import { siteOrigin } from "@/lib/site";
import { hasDatabase } from "@/lib/store";
import { whoopAuthUrl, whoopConfigured } from "@/lib/whoop";

/** Starts the WHOOP consent flow for the signed-in participant, once they have agreed to share. */
export async function GET(request: NextRequest) {
  if (!hasDatabase() || !whoopConfigured()) redirect("/sync?whoop=unavailable");
  const participantId = await getViewerId();
  if (!participantId) redirect("/sync?whoop=signin");
  // WHOOP's terms ask for a clear yes before a member's data is shown to anyone else.
  if (request.nextUrl.searchParams.get("consent") !== "yes") redirect("/sync?whoop=consent");

  // Tie the round trip to this browser. WHOOP's state must be exactly 8 characters, too short to sign,
  // so it carries only a nonce; who asked, and the nonce, travel in a signed cookie the callback checks.
  const nonce = randomBytes(6).toString("base64url");
  const jar = await cookies();
  jar.set(WHOOP_OAUTH_COOKIE, signState(`${participantId}:${nonce}`), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/whoop",
    maxAge: 600,
  });

  const origin = await siteOrigin();
  redirect(whoopAuthUrl(`${origin}/api/whoop/callback`, nonce));
}
