"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getEnv } from "@/config/env";
import { getDb, schema as s } from "@/db/client";
import { phoneSchema } from "@/features/checkout/schema";
import { verifyCredentials } from "@/lib/auth/credentials";
import { isStaffRole } from "@/lib/auth/permissions";
import { createSession, destroySession } from "@/lib/auth/session";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { hashPassword } from "@/lib/security/tokens";

export interface AuthState {
  message: string;
  fields?: Record<string, string>;
}

const loginSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(200),
});

/** `area` decides where a successful sign-in lands and which roles are accepted. */
export async function loginAction(
  area: "admin" | "customer",
  _prev: AuthState | null,
  formData: FormData,
): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { message: "Enter your email address and password." };
  const limit = rateLimit(
    `login:${clientKey(await headers())}:${parsed.data.email.toLowerCase()}`,
    6,
    10 * 60_000,
  );
  if (!limit.ok)
    return {
      message: `Too many attempts. Please try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };

  const user = await verifyCredentials(parsed.data.email, parsed.data.password);
  // One message for every failure so the form never reveals which accounts exist.
  if (!user || (area === "admin" && !isStaffRole(user.role)))
    return { message: "Those details were not recognised." };
  await createSession(user);
  redirect(isStaffRole(user.role) ? "/admin" : "/account");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(120),
  phone: phoneSchema,
  password: z.string().min(10, "Use at least 10 characters.").max(200),
});

/**
 * Optional customer accounts. Guest checkout never requires one.
 * Demo mode stores a scrypt hash locally; live sign-up goes through Supabase
 * Auth and is not enabled until that integration has been verified.
 */
export async function registerAction(
  _prev: AuthState | null,
  formData: FormData,
): Promise<AuthState> {
  if (!getEnv().isDemo)
    return {
      message:
        "Account registration is not open yet. You can order as a guest and track with your private link.",
    };
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    return { message: "Please check the highlighted details.", fields };
  }
  const limit = rateLimit(`register:${clientKey(await headers())}`, 5, 60 * 60_000);
  if (!limit.ok) return { message: "Too many attempts. Please try again later." };

  const db = await getDb();
  const [existing] = await db
    .select({ id: s.users.id })
    .from(s.users)
    .where(eq(s.users.email, parsed.data.email))
    .limit(1);
  if (existing)
    return {
      message: "An account with that email already exists. Try signing in.",
      fields: { email: "Already registered." },
    };
  const user = await db.transaction(async (tx) => {
    const [u] = await tx
      .insert(s.users)
      .values({
        email: parsed.data.email,
        name: parsed.data.name,
        role: "customer",
        passwordHash: hashPassword(parsed.data.password),
      })
      .returning();
    await tx
      .insert(s.customers)
      .values({
        userId: u!.id,
        name: parsed.data.name,
        phone: parsed.data.phone,
        whatsapp: parsed.data.phone,
        email: parsed.data.email,
        notifyEmail: true,
      });
    return u!;
  });
  await createSession({ userId: user.id, name: user.name, email: user.email, role: "customer" });
  redirect("/account");
}
