import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getViewerId } from "@/lib/data";
import { googleAuthUrl, googleConfigured } from "@/lib/google-health";
import { signState } from "@/lib/secrets";
import { OAUTH_COOKIE } from "@/lib/session";
import { siteOrigin } from "@/lib/site";
import { hasDatabase } from "@/lib/store";

/** Starts the Google Health consent flow for the signed-in participant. */
export async function GET() {
  if (!hasDatabase() || !googleConfigured()) redirect("/sync?google=unavailable");
  const participantId = await getViewerId();
  if (!participantId) redirect("/sync?google=signin");

  // Tie the round trip to this browser: the nonce travels in the signed state and in a cookie,
  // and the callback insists on both. A consent link passed to someone else is then useless.
  const nonce = randomBytes(16).toString("base64url");
  const jar = await cookies();
  jar.set(OAUTH_COOKIE, nonce, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/google", maxAge: 600 });

  const origin = await siteOrigin();
  redirect(googleAuthUrl(`${origin}/api/google/callback`, signState(`${participantId}:${nonce}`)));
}
