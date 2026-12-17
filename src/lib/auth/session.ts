import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { getEnv } from "@/config/env";
import { getDb, schema } from "@/db/client";
import { can, isStaffRole, type Permission, type Role } from "./permissions";

const COOKIE = "mels_session";
const MAX_AGE = 60 * 60 * 24 * 7;

export interface Session {
  userId: string;
  name: string;
  email: string;
  role: Role;
}

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly code: "unauthenticated" | "forbidden" = "forbidden",
  ) {
    super(message);
  }
}

function key(): Uint8Array {
  return new TextEncoder().encode(getEnv().SESSION_SECRET);
}

export async function createSession(user: Session): Promise<void> {
  const token = await new SignJWT({ name: user.name, email: user.email, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // Vercel always serves over HTTPS, even when NEXT_PUBLIC_APP_URL is left at its default.
    secure:
      process.env.NODE_ENV === "production" &&
      (getEnv().NEXT_PUBLIC_APP_URL.startsWith("https") || Boolean(getEnv().VERCEL)),
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** Verified session for this request. The user row is re-read so deactivation and role changes apply at once. */
export const getSession = cache(async (): Promise<Session | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    const db = await getDb();
    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, payload.sub))
      .limit(1);
    if (!user || !user.active) return null;
    return { userId: user.id, name: user.name, email: user.email, role: user.role };
  } catch {
    return null;
  }
});

/** For server actions: throws instead of redirecting. */
export async function requirePermission(permission: Permission): Promise<Session> {
  const session = await getSession();
  if (!session) throw new AuthError("Please sign in.", "unauthenticated");
  if (!can(session.role, permission)) throw new AuthError("You do not have permission to do that.");
  return session;
}

/** For admin pages: redirects to the admin login, or shows the forbidden page. */
export async function requireAdminPage(
  permission: Permission = "dashboard.view",
): Promise<Session> {
  const session = await getSession();
  if (!session || !isStaffRole(session.role)) redirect("/admin/login");
  if (!can(session.role, permission)) redirect("/admin?denied=1");
  return session;
}

export async function requireCustomerPage(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}
