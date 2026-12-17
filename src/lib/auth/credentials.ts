import "server-only";
import { eq } from "drizzle-orm";
import { getEnv } from "@/config/env";
import { getDb, schema } from "@/db/client";
import { verifyPassword } from "@/lib/security/tokens";
import type { Session } from "./session";

/**
 * Verifies an email + password.
 *  - demo: seeded accounts with scrypt hashes in the embedded database.
 *  - live: Supabase Auth password grant (server to server); the Supabase user
 *    must be linked to a row in `users` (auth_user_id) which holds the role.
 *    Live verification has not been exercised against a real project yet —
 *    see docs/deployment/production-readiness.md.
 */
export async function verifyCredentials(email: string, password: string): Promise<Session | null> {
  const env = getEnv();
  const db = await getDb();
  const normalised = email.trim().toLowerCase();

  if (env.isDemo) {
    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, normalised))
      .limit(1);
    if (!user || !user.active || !verifyPassword(password, user.passwordHash)) return null;
    return { userId: user.id, name: user.name, email: user.email, role: user.role };
  }

  const res = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    },
    body: JSON.stringify({ email: normalised, password }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const body = (await res.json()) as { user?: { id?: string } };
  if (!body.user?.id) return null;
  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.authUserId, body.user.id))
    .limit(1);
  if (!user || !user.active) return null;
  return { userId: user.id, name: user.name, email: user.email, role: user.role };
}
