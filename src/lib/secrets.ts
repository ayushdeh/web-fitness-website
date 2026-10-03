import "server-only";

import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Encrypts provider refresh tokens before they are stored, and signs the
 * short-lived `state` value used during an OAuth round trip. Both derive from
 * ADMIN_SECRET, so rotating it disconnects every provider (by design).
 */

function key(): Buffer {
  const secret = process.env.ADMIN_SECRET;
  if (!secret || secret.length < 12) throw new Error("ADMIN_SECRET must be set (12+ characters) before connecting providers");
  return createHash("sha256").update(`winter-arc:tokens:${secret}`).digest();
}

/** AES-256-GCM. Output is `iv.tag.ciphertext`, base64url. */
export function seal(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((part) => part.toString("base64url")).join(".");
}

export function unseal(sealed: string): string {
  const [iv, tag, body] = sealed.split(".").map((part) => Buffer.from(part, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}

/** A tamper-evident `value.expiry.signature` token, valid for `ttlSeconds`. */
export function signState(value: string, ttlSeconds = 600): string {
  const payload = `${value}.${Math.floor(Date.now() / 1000) + ttlSeconds}`;
  return `${payload}.${createHmac("sha256", key()).update(payload).digest("base64url")}`;
}

export function readState(token: string | null): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [value, expiry, signature] = parts;
  const expected = Buffer.from(createHmac("sha256", key()).update(`${value}.${expiry}`).digest("base64url"));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return Number(expiry) >= Math.floor(Date.now() / 1000) ? value : null;
}
