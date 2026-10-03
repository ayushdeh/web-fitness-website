import { databaseAlive, hasDatabase } from "@/lib/store";

/** A cheap "is the site up?" check. The live refresher asks this before it re-renders a page. */
export async function GET() {
  const ok = !hasDatabase() || (await databaseAlive());
  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
