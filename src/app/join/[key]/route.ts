import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { signInParticipant } from "@/lib/session";
import { hasDatabase, participantByKey } from "@/lib/store";

/** A participant's personal link. Opening it once signs that browser in as them. */
export async function GET(_request: NextRequest, context: RouteContext<"/join/[key]">) {
  const { key } = await context.params;
  if (!hasDatabase()) redirect("/");
  const participant = await participantByKey(key);
  if (!participant) redirect("/sync?join=invalid");
  await signInParticipant(participant.id, key);
  redirect("/sync?join=welcome");
}
