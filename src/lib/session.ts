import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

import { hasDatabase } from "./store";

/**
 * Who is looking at the site. A participant becomes "signed in" by opening
 * their personal join link once; that sets a signed, httpOnly cookie.
 * Viewing the leaderboard needs no session at all.
 */

export const SESSION_COOKIE = "wa_session";
export const ADMIN_COOKIE = "wa_admin";
/** The participant's own sync key, kept so the Sync page can build their phone set-up links. */
export const KEY_COOKIE = "wa_key";
/** Sample-data mode only: lets a visitor preview the site on another day of the season. */
export const DEMO_DAY_COOKIE = "wa_demo_day";

const MAX_AGE = 60 * 60 * 24 * 150;

function secret(): string {
  // Without a database nothing can be written, so a fixed development secret is harmless.
  return process.env.ADMIN_SECRET || (hasDatabase() ? "" : "winter-arc-sample-data");
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

function verify(token: string | undefined): string | null {
  if (!token || !secret()) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const value = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(value));
  return given.length === expected.length && timingSafeEqual(given, expected) ? value : null;
}

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE,
};

/** The signed-in participant's id, or null for a spectator. */
export async function viewerId(): Promise<string | null> {
  const jar = await cookies();
  return verify(jar.get(SESSION_COOKIE)?.value);
}

/** Signs a participant in. `key` is their personal sync key when they arrived through a join link. */
export async function signInParticipant(participantId: string, key?: string): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, `${participantId}.${sign(participantId)}`, cookieOptions);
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
  return Boolean(process.env.ADMIN_SECRET && process.env.ADMIN_SECRET.length >= 12);
}

export function isAdminSecret(candidate: string): boolean {
  if (!adminConfigured()) return false;
  const given = Buffer.from(candidate);
  const expected = Buffer.from(process.env.ADMIN_SECRET!);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function isAdmin(): Promise<boolean> {
  if (!adminConfigured()) return false;
  const jar = await cookies();
  return verify(jar.get(ADMIN_COOKIE)?.value) === "admin";
}

export async function signInAdmin(): Promise<void> {
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, `admin.${sign("admin")}`, { ...cookieOptions, maxAge: 60 * 60 * 24 * 14 });
}

export async function signOutAdmin(): Promise<void> {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
}
