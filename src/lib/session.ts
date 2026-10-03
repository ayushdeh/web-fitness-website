import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

import { derivedKey, MIN_SECRET_LENGTH } from "./secrets";
import { hasDatabase } from "./store";

/**
 * Who is looking at the site. A participant becomes "signed in" by opening
 * their personal join link once; that sets a signed, httpOnly cookie.
 * Viewing the leaderboard needs no session at all.
 *
 * A player's cookie carries a short tag of the key it was issued for, so
 * giving someone a new link (rotating their key) signs out every browser
 * that used the old one. The organiser's cookie is a different kind of token
 * altogether and can never be confused with a player's.
 */

export const SESSION_COOKIE = "wa_session";
export const ADMIN_COOKIE = "wa_admin";
/** The participant's own sync key, kept so the Sync page can build their phone set-up links. */
export const KEY_COOKIE = "wa_key";
/** Sample-data mode only: lets a visitor preview the site on another day of the season. */
export const DEMO_DAY_COOKIE = "wa_demo_day";
/** One Google consent round trip; see the google routes. */
export const OAUTH_COOKIE = "wa_oauth";
/** One WHOOP consent round trip; see the whoop routes. */
export const WHOOP_OAUTH_COOKIE = "wa_whoop_oauth";

/** Tag carried by sample-mode sessions, where there are no keys. */
export const SAMPLE_TAG = "sample";

const MAX_AGE = 60 * 60 * 24 * 150;
// Without a database nothing can be written, so a fixed development key is harmless.
const SAMPLE_KEY = Buffer.from("winter-arc-sample-data");

function signingKey(): Buffer | null {
  return hasDatabase() ? derivedKey("sessions") : SAMPLE_KEY;
}

function sign(payload: string, key: Buffer): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

function seal(payload: string): string | null {
  const key = signingKey();
  return key ? `${payload}.${sign(payload, key)}` : null;
}

function open(token: string | undefined): string | null {
  const key = signingKey();
  if (!token || !key) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(payload, key));
  return given.length === expected.length && timingSafeEqual(given, expected) ? payload : null;
}

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE,
};

/** The short, non-secret fingerprint of a sync key that sessions are bound to. */
export function sessionTag(keyHash: string): string {
  return keyHash.slice(0, 12);
}

/**
 * The player this browser claims to be, with the key tag the cookie was issued for.
 * The signature is checked here; whether the tag is still current is checked by
 * `getViewerId` in data.ts, which every page and action uses.
 */
export async function readPlayerSession(): Promise<{ id: string; tag: string } | null> {
  const jar = await cookies();
  const payload = open(jar.get(SESSION_COOKIE)?.value);
  if (!payload) return null;
  const [kind, id, tag] = payload.split(":");
  return kind === "player" && id && tag ? { id, tag } : null;
}

/** Signs a participant in. `key` is their personal sync key when they arrived through a join link. */
export async function signInParticipant(participantId: string, key?: string): Promise<void> {
  const tag = key ? sessionTag(createHash("sha256").update(key).digest("hex")) : SAMPLE_TAG;
  const token = seal(`player:${participantId}:${tag}`);
  if (!token) throw new Error(`ADMIN_SECRET must be set (${MIN_SECRET_LENGTH}+ characters) before players can sign in`);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, cookieOptions);
  if (key) jar.set(KEY_COOKIE, key, cookieOptions);
  else jar.delete(KEY_COOKIE);
}

/** The signed-in participant's sync key, if this browser joined through their link. */
export async function viewerKey(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(KEY_COOKIE)?.value ?? null;
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(KEY_COOKIE);
}

export function adminConfigured(): boolean {
  return Boolean(process.env.ADMIN_SECRET && process.env.ADMIN_SECRET.length >= MIN_SECRET_LENGTH);
}

export function isAdminSecret(candidate: string): boolean {
  if (!adminConfigured()) return false;
  const given = Buffer.from(candidate);
  const expected = Buffer.from(process.env.ADMIN_SECRET!);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function isAdmin(): Promise<boolean> {
  if (!adminConfigured() || !hasDatabase()) return false;
  const jar = await cookies();
  return open(jar.get(ADMIN_COOKIE)?.value) === "organiser";
}

export async function signInAdmin(): Promise<void> {
  const token = seal("organiser");
  if (!token) return;
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, token, { ...cookieOptions, maxAge: 60 * 60 * 24 * 14 });
}

export async function signOutAdmin(): Promise<void> {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
}
