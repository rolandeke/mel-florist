import "server-only";
import { cache } from "react";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, schema as s, type DbOrTx } from "@/db/client";
import { siteConfig } from "@/config/site";
import { DEMO_POLICY, type PaymentPolicyConfig } from "@/features/deposits/domain/types";

export interface ActivePolicy {
  version: number;
  config: PaymentPolicyConfig;
}

/** The policy applied to NEW orders. Existing orders keep their own snapshot. */
export async function getActivePolicy(db?: DbOrTx): Promise<ActivePolicy> {
  const conn = db ?? (await getDb());
  const [row] = await conn
    .select()
    .from(s.paymentPolicies)
    .where(eq(s.paymentPolicies.isActive, true))
    .orderBy(desc(s.paymentPolicies.version))
    .limit(1);
  if (!row) throw new Error("No active payment policy is configured.");
  return { version: row.version, config: { ...DEMO_POLICY, ...row.config } };
}

export interface BusinessSettings {
  name: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: { street: string; landmark: string; city: string; country: string };
  /** Owner-written walking directions; falls back to the built-in ones when empty. */
  directions?: string[];
  /** Managed by the admin settings screen (see features/admin/settings-queries). */
  closure?: unknown;
}
export interface SchedulingSettings {
  sameDayCutoffMinutes: number;
  maxAdvanceDays: number;
  timezone: string;
}

const DEFAULTS = {
  business: {
    name: siteConfig.name,
    tagline: siteConfig.tagline,
    phone: siteConfig.phoneDisplay,
    whatsapp: siteConfig.whatsappNumber,
    email: "",
    address: { ...siteConfig.address },
  } as BusinessSettings,
  scheduling: {
    sameDayCutoffMinutes: 14 * 60,
    maxAdvanceDays: 60,
    timezone: "Africa/Freetown",
  } as SchedulingSettings,
  inventory: { mode: "tracked" as "tracked" | "availability" },
  notifications: { whatsapp: false, email: false, sms: false, simulate: true },
  appearance: {
    showReviews: true,
    showJournal: true,
    heroHeadline: "say-it-beautifully" as "say-it-beautifully" | "some-feelings",
  },
};
export type SettingsMap = typeof DEFAULTS;

/**
 * Reads settings on a given connection. Code running inside a transaction MUST
 * use this with its `tx`: a query on the shared connection would wait for the
 * transaction to finish (and, on the single-connection demo database, never return).
 */
export async function loadSettings(db: DbOrTx): Promise<SettingsMap> {
  const rows = await db.select().from(s.settings);
  const out = structuredClone(DEFAULTS) as SettingsMap;
  for (const row of rows) {
    if (row.key in out && row.value && typeof row.value === "object") {
      const key = row.key as keyof SettingsMap;
      (out[key] as Record<string, unknown>) = {
        ...(out[key] as Record<string, unknown>),
        ...(row.value as Record<string, unknown>),
      };
    }
  }
  return out;
}

/** Per-request cached settings for pages and components. Not for use inside a transaction. */
export const getSettings = cache(async (): Promise<SettingsMap> => loadSettings(await getDb()));

export async function saveSetting<K extends keyof SettingsMap>(
  key: K,
  value: SettingsMap[K],
  db?: DbOrTx,
): Promise<void> {
  const conn = db ?? (await getDb());
  await conn
    .insert(s.settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: s.settings.key, set: { value, updatedAt: new Date() } });
}

export const getActiveAnnouncements = cache(async () => {
  const db = await getDb();
  const now = Date.now();
  const rows = await db
    .select()
    .from(s.announcements)
    .where(and(eq(s.announcements.active, true)))
    .orderBy(asc(s.announcements.sortOrder));
  return rows.filter(
    (a) => (!a.startsAt || a.startsAt.getTime() <= now) && (!a.endsAt || a.endsAt.getTime() >= now),
  );
});
