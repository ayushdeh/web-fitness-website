import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { connectGoogle, googleConfigured, syncGoogle } from "@/lib/google-health";
import { readState } from "@/lib/secrets";
import { siteOrigin } from "@/lib/site";
import { hasDatabase } from "@/lib/store";

export const maxDuration = 60;

/** Google sends the participant back here after they consent. */
export async function GET(request: NextRequest) {
  if (!hasDatabase() || !googleConfigured()) redirect("/sync?google=unavailable");
  const params = request.nextUrl.searchParams;
  const participantId = readState(params.get("state"));
  const code = params.get("code");
  if (!participantId || !code) redirect(`/sync?google=${params.get("error") === "access_denied" ? "declined" : "failed"}`);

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
