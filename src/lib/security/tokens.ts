import "server-only";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/** 32 random bytes, base64url — used for guest order access links. */
export function generateAccessToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Only the SHA-256 hash of a token is stored. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** "+232 76 123 489" → "+232 •• ••• •89" for logs and notification records. */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "•••";
  return `${phone.startsWith("+") ? "+" : ""}${digits.slice(0, 3)} •• ••• •${digits.slice(-2)}`;
}

export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "•••";
  return `${user.slice(0, 1)}•••@${domain}`;
}
