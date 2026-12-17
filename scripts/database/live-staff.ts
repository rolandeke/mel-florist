/**
 * Gives a person access to the live dashboard. Their sign-in (email and password) lives in
 * Supabase Auth and is created there by the person or the owner — this command never sees a
 * password. It finds that Supabase user by email and links it to an owner, admin or staff
 * account in the shop database, creating or updating the account.
 *
 *   pnpm live:staff --email someone@example.com --name "Their Name" --role owner
 */
import { parseArgs } from "node:util";
import { eq } from "drizzle-orm";
import { schema } from "@/db/client";
import { connectLive, fail, isShopDatabase, liveDatabaseUrl } from "./live-shared";

const ROLES = ["owner", "admin", "staff"] as const;
type StaffRole = (typeof ROLES)[number];

async function findAuthUser(email: string): Promise<string | undefined> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!base || !key)
    fail("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set in .env.live.");
  for (let page = 1; page <= 50; page++) {
    const res = await fetch(`${base}/auth/v1/admin/users?page=${page}&per_page=200`, {
      headers: { apikey: key, authorization: `Bearer ${key}` },
    });
    if (!res.ok)
      fail(`Supabase refused the user lookup (HTTP ${res.status}). Check SUPABASE_SECRET_KEY.`);
    const body = (await res.json()) as { users?: { id: string; email?: string }[] };
    const users = body.users ?? [];
    const match = users.find((u) => u.email?.toLowerCase() === email);
    if (match) return match.id;
    if (users.length < 200) return undefined;
  }
  return undefined;
}

async function main() {
  const { values } = parseArgs({
    options: { email: { type: "string" }, name: { type: "string" }, role: { type: "string" } },
  });
  const email = values.email?.trim().toLowerCase();
  const name = values.name?.trim();
  const role = values.role as StaffRole | undefined;
  if (!email || !name || !role || !ROLES.includes(role))
    fail(
      'Usage: pnpm live:staff --email someone@example.com --name "Their Name" --role owner|admin|staff',
    );

  const url = liveDatabaseUrl("live:staff");
  const authUserId = await findAuthUser(email);
  if (!authUserId)
    fail(
      `No Supabase sign-in exists for ${email}. Create it first: Supabase → Authentication → Users → Add user (tick "Auto confirm").`,
    );

  const { client, db } = await connectLive(url);
  try {
    if (!(await isShopDatabase(db)))
      fail("This is not the live shop database. Run `pnpm live:setup` first.");
    const [existing] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1);
    if (existing) {
      await db
        .update(schema.users)
        .set({ name, role, authUserId, active: true })
        .where(eq(schema.users.id, existing.id));
    } else {
      await db.insert(schema.users).values({ email, name, role, authUserId });
    }
    await db.insert(schema.auditLogs).values({
      actorName: "Setup",
      actorRole: "owner",
      action: existing ? "staff.updated" : "staff.created",
      entityType: "user",
      entityId: existing?.id ?? null,
      summary: `${name} given ${role} access to the dashboard.`,
    });
    console.log(`${name} can now sign in to the dashboard as ${role}.`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
