import { COMPETITION } from "@/lib/config";
import { formatDay, istClock } from "@/lib/dates";
import type { Source } from "@/lib/types";

/* Small pure helpers for the Sync page: labels, time stamps and the phone set-up links. */

/** Plain names for where a number came from. */
export const SOURCE_LABEL: Record<Source, string> = {
  "apple-health": "Apple Health",
  "health-connect": "Health Connect",
  "google-health": "Google Health",
  whoop: "WHOOP",
  garmin: "Garmin",
  manual: "Manual",
  admin: "Organiser",
};

/** Who made a change: a phone posting on its own, the player typing, or the organiser. */
export const ACTOR_LABEL: Record<"sync" | "self" | "admin", string> = {
  sync: "Phone sync",
  self: "Player",
  admin: "Organiser",
};

function two(value: number): string {
  return String(value).padStart(2, "0");
}

/** "3 Oct, 14:05 IST" for an instant. */
export function istStamp(instant: string | number): string {
  const clock = istClock(typeof instant === "number" ? instant : new Date(instant).getTime());
  return `${formatDay(clock.day)}, ${two(clock.hour)}:${two(clock.minute)} IST`;
}

/** "3 Jan 2027, 23:59 IST": the moment the books close. */
export function finalDeadlineLabel(): string {
  const clock = istClock(Date.parse(COMPETITION.finalSyncDeadline));
  return `${formatDay(clock.day)} ${clock.day.slice(0, 4)}, ${two(clock.hour)}:${two(clock.minute)} IST`;
}

/** Shows only the tail of a key, enough to tell two keys apart. */
export function maskKey(key: string): string {
  return `${"•".repeat(10)}${key.slice(-4)}`;
}

/** The address every phone posts to. */
export function ingestUrl(origin: string): string {
  return `${origin}/api/ingest`;
}

/** The automation names used in Health Auto Export; the iPhone checklist refers to them by name. */
export const AUTOMATION_NAME = {
  live: `${COMPETITION.name} Live`,
  backfill: `${COMPETITION.name} Backfill`,
} as const;

/**
 * A deep link that opens Health Auto Export with a REST automation already filled in.
 * "live" posts today's hourly steps every hour; "backfill" resends the previous seven days.
 */
export function healthAutoExportLink(origin: string, key: string, kind: "live" | "backfill"): string {
  const params = [
    `url=${encodeURIComponent(ingestUrl(origin))}`,
    `name=${encodeURIComponent(AUTOMATION_NAME[kind])}`,
    "format=json",
    "datatype=healthMetrics",
    "metrics=Step%20Count",
    "aggregatedata=true",
    "interval=hours",
    "exportversion=v2",
    `period=${kind === "live" ? "today" : "previous7days"}`,
    "syncinterval=hours",
    `syncquantity=${kind === "live" ? 1 : 12}`,
    `headers=Authorization,Bearer%20${encodeURIComponent(key)}`,
    "requesttimeout=60",
    "batchrequests=false",
    "notifyonupdate=false",
    "notifywhenrun=false",
    "enabled=true",
  ];
  return `com.HealthExport://automation?${params.join("&")}`;
}

export type SourceId = "google" | "whoop" | "iphone-auto" | "iphone-shortcut" | "android-webhook" | "garmin" | "scripts";

/** Which set-up path most likely fits a declared device. Null when the device gives no hint. */
export function suggestSource(device: string): SourceId | null {
  const text = device.toLowerCase();
  if (!text.trim()) return null;
  // A WHOOP wearer usually names their phone too ("WHOOP + iPhone"); the band is what counts.
  if (/whoop/.test(text)) return "whoop";
  if (/garmin/.test(text)) return "garmin";
  if (/iphone|apple|ios/.test(text)) return "iphone-auto";
  if (/fitbit|pixel|google|android|samsung|galaxy|xiaomi|redmi|mi band|amazfit|oneplus|noise|boat|realme|oppo|vivo|health connect/.test(text)) return "google";
  return null;
}
