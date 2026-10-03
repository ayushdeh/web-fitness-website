import { redirect } from "next/navigation";

import { googleAuthUrl, googleConfigured } from "@/lib/google-health";
import { signState } from "@/lib/secrets";
import { viewerId } from "@/lib/session";
import { siteOrigin } from "@/lib/site";
import { hasDatabase } from "@/lib/store";

/** Starts the Google Health consent flow for the signed-in participant. */
export async function GET() {
  if (!hasDatabase() || !googleConfigured()) redirect("/sync?google=unavailable");
  const participantId = await viewerId();
  if (!participantId) redirect("/sync?google=signin");
  const origin = await siteOrigin();
  redirect(googleAuthUrl(`${origin}/api/google/callback`, signState(participantId)));
}
