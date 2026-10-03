import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";

import { COMPETITION } from "./config";
import { inCompetition, isDay, istClock, istDayStartMs } from "./dates";
import { demoDataset } from "./demo";
import { buildSeason, type Season } from "./game";
import { DEMO_DAY_COOKIE, viewerId } from "./session";
import { hasDatabase, loadDataset } from "./store";
import type { Dataset } from "./types";

/**
 * Request-scoped loaders. `cache` de-duplicates within one render, so a page
 * and its components can all call these freely.
 */

/** In sample-data mode: the day a visitor chose to preview, if any. */
export const demoDay = cache(async (): Promise<string | null> => {
  if (hasDatabase()) return null;
  const jar = await cookies();
  const value = jar.get(DEMO_DAY_COOKIE)?.value;
  return isDay(value) && inCompetition(value) ? value : null;
});

export const getDataset = cache(async (): Promise<Dataset> => {
  // Standings change through the day; never serve a build-time snapshot.
  await connection();
  const realNow = Date.now();
  if (hasDatabase()) return loadDataset(realNow);

  // Sample data. Before the season starts there is nothing to show, so preview its first evening instead.
  const preview = await demoDay();
  const clock = istClock(realNow);
  const msIntoDay = Math.round(clock.dayFraction * 86_400_000);
  if (preview) return demoDataset(istDayStartMs(preview) + msIntoDay);
  if (clock.day < COMPETITION.startDate) return demoDataset(istDayStartMs(COMPETITION.startDate) + msIntoDay);
  return demoDataset(realNow);
});

/** Standings plus the whole for-fun layer, computed once per request. */
export const getSeason = cache(async (): Promise<Season> => buildSeason(await getDataset()));

/** The signed-in participant's id, if their cookie matches someone in the league. */
export const getViewerId = cache(async (): Promise<string | null> => {
  const [id, dataset] = await Promise.all([viewerId(), getDataset()]);
  return id && dataset.participants.some((p) => p.id === id) ? id : null;
});
