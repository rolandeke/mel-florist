import { SignJWT } from "jose";
import { getEnv } from "@/config/env";

/** The request cookies seen by `next/headers` in a test. Empty = an anonymous visitor. */
export const cookieJar = new Map<string, string>();

/** Stand-in for `next/headers`: the same cookie API, backed by `cookieJar`. */
export const headersMock = {
  cookies: async () => ({
    get: (name: string) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined,
    set: (name: string, value: string) => void cookieJar.set(name, value),
    delete: (name: string) => void cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
};

/** Signs a genuine session cookie for a seeded user, exactly as the login action does. */
export async function signInAs(userId: string): Promise<void> {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(new TextEncoder().encode(getEnv().SESSION_SECRET));
  cookieJar.set("mels_session", token);
}

export function signOut(): void {
  cookieJar.clear();
}

export function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}
