import "server-only";

import { createCipheriv, createDecipheriv, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Keys and sealed values. Everything here derives from ADMIN_SECRET, so
 * rotating it signs everyone out and disconnects every provider (by design).
 *
 * The organiser's password is never used as a key directly. Each purpose gets
 * its own key, stretched with scrypt, so a player holding their own signed
 * cookie cannot cheaply test password guesses against it.
 */

/** Shortest ADMIN_SECRET the site will sign anything with. */
export const MIN_SECRET_LENGTH = 12;

const derived = new Map<string, Buffer>();

/** A 32-byte key for one purpose ("sessions", "tokens", "state"), or null when ADMIN_SECRET is missing or too short. */
export function derivedKey(purpose: string): Buffer | null {
  const secret = process.env.ADMIN_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) return null;
  const cacheKey = `${purpose}:${secret}`;
  let key = derived.get(cacheKey);
  if (!key) {
    // About 50ms once per server start; costly enough to make offline guessing slow.
    key = scryptSync(secret, `winter-arc:${purpose}`, 32, { N: 16384, r: 8, p: 1 });
    derived.set(cacheKey, key);
  }
  return key;
}

function requireKey(purpose: string): Buffer {
  const key = derivedKey(purpose);
  if (!key) throw new Error(`ADMIN_SECRET must be set (${MIN_SECRET_LENGTH}+ characters) before connecting providers`);
  return key;
}

/** AES-256-GCM. Output is `iv.tag.ciphertext`, base64url. Used for provider refresh tokens at rest. */
export function seal(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", requireKey("tokens"), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((part) => part.toString("base64url")).join(".");
}

export function unseal(sealed: string): string {
  const [iv, tag, body] = sealed.split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", requireKey("tokens"), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}

/** A tamper-evident `value.expiry.signature` token, valid for `ttlSeconds`. The value must not contain a dot. */
export function signState(value: string, ttlSeconds = 600): string {
  const payload = `${value}.${Math.floor(Date.now() / 1000) + ttlSeconds}`;
  return `${payload}.${createHmac("sha256", requireKey("state")).update(payload).digest("base64url")}`;
}

export function readState(token: string | null): string | null {
  if (!token) return null;
  const key = derivedKey("state");
  if (!key) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [value, expiry, signature] = parts;
  const expected = Buffer.from(createHmac("sha256", key).update(`${value}.${expiry}`).digest("base64url"));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return Number(expiry) >= Math.floor(Date.now() / 1000) ? value : null;
}
