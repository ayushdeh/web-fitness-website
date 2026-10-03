import type { Source } from "@/lib/types";

/* Plain view-models handed from the organiser page (server) to its forms (client), plus the labels both sides share. */

export interface PlayerOption {
  id: string;
  name: string;
}

/** One closed day of one player, as the "Verify days" list shows it. */
export interface VerifyDay {
  /** IST calendar day, YYYY-MM-DD. */
  day: string;
  /** "Fri 2 Oct" */
  label: string;
  /** Null when nothing was logged for the day. */
  steps: number | null;
  /** Where the number came from, already in plain words. */
  source: string | null;
  verified: boolean;
  /** At or above the anomaly threshold. */
  flagged: boolean;
}

/** Which pieces of server configuration are present. Booleans only: the values themselves never leave the server. */
export interface SetupFlags {
  database: boolean;
  adminSecret: boolean;
  cronSecret: boolean;
  google: boolean;
  whoop: boolean;
}

export const SOURCE_LABEL: Record<Source, string> = {
  "apple-health": "Apple Health",
  "health-connect": "Health Connect",
  "google-health": "Google Health",
  whoop: "WHOOP",
  garmin: "Garmin",
  manual: "Typed in",
  admin: "Organiser",
};

export const ACTOR_LABEL: Record<"sync" | "self" | "admin", string> = {
  sync: "Phone sync",
  self: "Player",
  admin: "Organiser",
};
