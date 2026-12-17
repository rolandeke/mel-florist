"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { getEnv } from "@/config/env";
import imageIndex from "@/data/image-index.json";
import { getDb, schema as s } from "@/db/client";
import { guarded, UserError, type ActionState } from "@/features/admin/guard";
import {
  getBusinessProfile,
  getJournalImages,
  workedExamples,
  type BusinessProfile,
} from "@/features/admin/settings-queries";
import { PolicyError, validatePolicy } from "@/features/deposits/domain/calculate";
import { DEMO_POLICY, type PaymentPolicyConfig } from "@/features/deposits/domain/types";
import { audit } from "@/features/orders/services/core";
import { addDays, businessDate, formatBusinessDate } from "@/features/scheduling/domain";
import { getSettings, saveSetting } from "@/features/settings/service";
import { formatMoney, parseMoneyInput, type Money } from "@/lib/money";
import type { Session } from "@/lib/auth/session";

/* ───────────────────────── Form helpers ───────────────────────── */

const text = (fd: FormData, key: string): string => {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
};
const checked = (fd: FormData, key: string): boolean => fd.get(key) === "on";
const pick = <K extends string>(fd: FormData, keys: readonly K[]): Record<K, string> => {
  const out = {} as Record<K, string>;
  for (const k of keys) out[k] = text(fd, k);
  return out;
};

/** Whole-number form field with a readable message (no float parsing). */
const whole = (label: string, min: number, max: number) =>
  z
    .string()
    .regex(/^\d{1,9}$/, `${label} must be a whole number.`)
    .transform(Number)
    .pipe(
      z
        .number()
        .min(min, `${label} must be at least ${min}.`)
        .max(max, `${label} must be no more than ${max}.`),
    );

function money(fd: FormData, key: string, label: string, opts: { min?: Money } = {}): Money {
  const raw = text(fd, key);
  const value = raw === "" ? 0 : parseMoneyInput(raw);
  if (value === null)
    throw new UserError(`${label}: enter an amount in leones, such as 50 or 49.50.`);
  if (value < (opts.min ?? 0)) throw new UserError(`${label} is too low.`);
  return value;
}

function minutesOf(fd: FormData, key: string, label: string): number {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(text(fd, key));
  if (!m) throw new UserError(`${label}: enter a time such as 09:00.`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** `datetime-local` value in shop time (Africa/Freetown, UTC+0). Empty = not set. */
function instant(fd: FormData, key: string, label: string): Date | null {
  const raw = text(fd, key);
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw))
    throw new UserError(`${label} is not a valid date and time.`);
  const d = new Date(`${raw}:00Z`);
  if (Number.isNaN(d.getTime())) throw new UserError(`${label} is not a valid date and time.`);
  return d;
}

const dateField = (label: string) =>
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${label}: choose a date.`)
    .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), `${label} is not a valid date.`);

const internalPath = z
  .string()
  .max(200)
  .regex(
    /^\/(?!\/)[^\s\\]*$/,
    "Links must be a page on this site, starting with “/” (for example /shop).",
  );

const slugify = (v: string): string =>
  v
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

const actor = (session: Session) => ({
  userId: session.userId,
  name: session.name,
  role: session.role,
});
const storefrontChanged = () => revalidatePath("/", "layout");

/* ───────────────────────── Business profile ───────────────────────── */

const businessSchema = z.object({
  name: z.string().min(2, "Enter the business name.").max(80),
  tagline: z.string().max(120),
  phone: z
    .string()
    .regex(/^\+?[\d\s()-]{7,20}$/, "Enter the shop phone number, for example +232 73 693255."),
  whatsapp: z
    .string()
    .transform((v) => v.replace(/[^\d]/g, ""))
    .pipe(
      z
        .string()
        .regex(/^\d{8,15}$/, "Enter the WhatsApp number with its country code, digits only."),
    ),
  email: z.union([z.literal(""), z.email("Enter a valid email address, or leave it empty.")]),
  street: z.string().min(2, "Enter the street.").max(120),
  landmark: z.string().max(120),
  city: z.string().min(2, "Enter the city.").max(80),
  country: z.string().min(2, "Enter the country.").max(80),
  directions: z.string().max(1500),
});

export async function saveBusinessAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("settings.manage", async (session) => {
    const d = businessSchema.parse(
      pick(fd, [
        "name",
        "tagline",
        "phone",
        "whatsapp",
        "email",
        "street",
        "landmark",
        "city",
        "country",
        "directions",
      ]),
    );
    const current = await getBusinessProfile();
    const next: BusinessProfile = {
      ...current,
      name: d.name,
      tagline: d.tagline,
      phone: d.phone,
      whatsapp: d.whatsapp,
      email: d.email,
      address: { street: d.street, landmark: d.landmark, city: d.city, country: d.country },
      directions: d.directions
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 12),
    };
    const db = await getDb();
    await db.transaction(async (tx) => {
      await saveSetting("business", next, tx);
      await audit(tx, {
        actor: actor(session),
        action: "settings.business_updated",
        entityType: "settings",
        entityId: "business",
        summary: "Business profile and contact details updated.",
      });
    });
    storefrontChanged();
    return "Business details saved.";
  });
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export async function saveHoursAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("settings.manage", async (session) => {
    const rows = DAY_NAMES.map((name, dayOfWeek) => {
      const open = checked(fd, `open_${dayOfWeek}`);
      const opensMinutes = minutesOf(fd, `opens_${dayOfWeek}`, `${name} opening time`);
      const closesMinutes = minutesOf(fd, `closes_${dayOfWeek}`, `${name} closing time`);
      if (open && closesMinutes <= opensMinutes)
        throw new UserError(`${name}: the closing time must be after the opening time.`);
      return { dayOfWeek, open, opensMinutes, closesMinutes };
    });
    const db = await getDb();
    await db.transaction(async (tx) => {
      for (const row of rows) {
        await tx
          .insert(s.businessHours)
          .values(row)
          .onConflictDoUpdate({
            target: s.businessHours.dayOfWeek,
            set: {
              open: row.open,
              opensMinutes: row.opensMinutes,
              closesMinutes: row.closesMinutes,
            },
          });
      }
      await audit(tx, {
        actor: actor(session),
        action: "settings.hours_updated",
        entityType: "settings",
        entityId: "business_hours",
        summary: "Opening hours updated.",
        meta: { hours: rows },
      });
    });
    storefrontChanged();
    return "Opening hours saved.";
  });
}

const closureSchema = z.object({
  from: dateField("First closed day"),
  to: dateField("Last closed day"),
  message: z
    .string()
    .min(5, "Write a short message customers will see while the shop is closed.")
    .max(160),
});

/**
 * A temporary closure blocks every date in the range (blackout dates, so no
 * order can be scheduled) and shows the message in the announcement bar.
 */
export async function startClosureAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("settings.manage", async (session) => {
    const d = closureSchema.parse(pick(fd, ["from", "to", "message"]));
    const today = businessDate(new Date());
    if (d.to < d.from) throw new UserError("The last closed day cannot be before the first.");
    if (d.to < today) throw new UserError("The closure dates have already passed.");
    if (d.to > addDays(d.from, 60))
      throw new UserError(
        "A temporary closure can last up to 60 days. For longer, add blackout dates.",
      );
    const current = await getBusinessProfile();
    if (current.closure)
      throw new UserError("A closure is already set. End it before starting another.");

    const dates: string[] = [];
    for (let day = d.from; day <= d.to; day = addDays(day, 1)) dates.push(day);

    const db = await getDb();
    await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(s.blackoutDates)
        .values(dates.map((date) => ({ date, reason: d.message, scope: "all" as const })))
        .onConflictDoNothing({ target: s.blackoutDates.date })
        .returning({ id: s.blackoutDates.id });
      const [announcement] = await tx
        .insert(s.announcements)
        .values({
          message: d.message,
          active: true,
          sortOrder: -1,
          endsAt: new Date(`${addDays(d.to, 1)}T00:00:00Z`),
        })
        .returning({ id: s.announcements.id });
      const next: BusinessProfile = {
        ...current,
        closure: {
          from: d.from,
          to: d.to,
          message: d.message,
          blackoutIds: inserted.map((r) => r.id),
          announcementId: announcement?.id ?? null,
        },
      };
      await saveSetting("business", next, tx);
      await audit(tx, {
        actor: actor(session),
        action: "settings.closure_started",
        entityType: "settings",
        entityId: "business",
        summary: `Temporary shop closure set from ${d.from} to ${d.to}.`,
        meta: { from: d.from, to: d.to, message: d.message },
      });
    });
    storefrontChanged();
    return `The shop is marked closed from ${formatBusinessDate(d.from)} to ${formatBusinessDate(d.to)}. No orders can be scheduled on those days.`;
  });
}

export async function endClosureAction(_prev: ActionState, _fd: FormData): Promise<ActionState> {
  return guarded("settings.manage", async (session) => {
    const current = await getBusinessProfile();
    const closure = current.closure;
    if (!closure) throw new UserError("There is no closure to end.");
    const db = await getDb();
    await db.transaction(async (tx) => {
      if (closure.blackoutIds.length)
        await tx.delete(s.blackoutDates).where(inArray(s.blackoutDates.id, closure.blackoutIds));
      if (closure.announcementId)
        await tx.delete(s.announcements).where(eq(s.announcements.id, closure.announcementId));
      const next: BusinessProfile = { ...current, closure: null };
      await saveSetting("business", next, tx);
      await audit(tx, {
        actor: actor(session),
        action: "settings.closure_ended",
        entityType: "settings",
        entityId: "business",
        summary: `Temporary shop closure (${closure.from} to ${closure.to}) ended.`,
      });
    });
    storefrontChanged();
    return "The closure has ended. Those days can be booked again.";
  });
}

/* ───────────────────────── Payment policy ───────────────────────── */

const policySchema = z.object({
  defaultDepositPercent: whole("The default deposit percentage", 1, 100),
  customBouquetDepositPercent: whole("The custom bouquet deposit percentage", 1, 100),
  sameDayDepositPercent: whole("The same-day deposit percentage", 1, 100),
  paymentExpiryMinutes: whole("The payment window (minutes)", 5, 24 * 60),
  balanceDueHoursBefore: whole("The balance deadline (hours)", 0, 14 * 24),
  refundPolicy: z
    .string()
    .min(20, "Describe the refund policy in a sentence or two.")
    .max(1200, "Keep the refund policy under 1,200 characters."),
  note: z.string().max(200),
});

/**
 * Publishes a NEW policy version. Past versions are never edited, and every
 * existing order keeps the snapshot taken when it was placed.
 */
export async function savePolicyAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("settings.payments", async (session) => {
    const d = policySchema.parse(
      pick(fd, [
        "defaultDepositPercent",
        "customBouquetDepositPercent",
        "sameDayDepositPercent",
        "paymentExpiryMinutes",
        "balanceDueHoursBefore",
        "refundPolicy",
        "note",
      ]),
    );
    const config: PaymentPolicyConfig = {
      defaultDepositPercent: d.defaultDepositPercent,
      customBouquetDepositPercent: d.customBouquetDepositPercent,
      sameDayDepositPercent: d.sameDayDepositPercent,
      deliveryFeeUpfront: checked(fd, "deliveryFeeUpfront"),
      allowFullPayment: checked(fd, "allowFullPayment"),
      allowCustomAmount: checked(fd, "allowCustomAmount"),
      minimumDepositAmount: money(fd, "minimumDepositAmount", "Minimum deposit amount"),
      paymentExpiryMinutes: d.paymentExpiryMinutes,
      balanceDueHoursBefore: d.balanceDueHoursBefore,
      balanceReminders: checked(fd, "balanceReminders"),
      balanceRequiredBeforeDispatch: checked(fd, "balanceRequiredBeforeDispatch"),
      allowBalanceAtPickup: checked(fd, "allowBalanceAtPickup"),
      refundPolicy: d.refundPolicy,
    };
    const problems = validatePolicy(config);
    if (problems.length) throw new PolicyError(problems.join(" "));

    const db = await getDb();
    const version = await db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(s.paymentPolicies)
        .where(eq(s.paymentPolicies.isActive, true))
        .orderBy(desc(s.paymentPolicies.version))
        .limit(1)
        .for("update");
      const before = current ? { ...DEMO_POLICY, ...current.config } : null;
      if (
        before &&
        (Object.keys(config) as (keyof PaymentPolicyConfig)[]).every((k) => before[k] === config[k])
      )
        throw new UserError("Nothing has changed, so no new version was created.");

      const [latest] = await tx
        .select({ v: sql<number>`coalesce(max(${s.paymentPolicies.version}), 0)::int` })
        .from(s.paymentPolicies);
      const next = (latest?.v ?? 0) + 1;
      await tx
        .update(s.paymentPolicies)
        .set({ isActive: false })
        .where(eq(s.paymentPolicies.isActive, true));
      const [created] = await tx
        .insert(s.paymentPolicies)
        .values({
          version: next,
          config,
          isActive: true,
          note: d.note || null,
          createdBy: session.name,
        })
        .returning({ id: s.paymentPolicies.id });
      await audit(tx, {
        actor: actor(session),
        action: "policy.updated",
        entityType: "payment_policy",
        entityId: created?.id ?? null,
        summary: `Payment policy v${next} activated (${config.defaultDepositPercent}% default, ${config.customBouquetDepositPercent}% custom, ${config.sameDayDepositPercent}% same-day)${current ? `, replacing v${current.version}` : ""}.`,
        meta: { previousVersion: current?.version ?? null, version: next, before, after: config },
      });
      return next;
    });

    storefrontChanged();
    const example = workedExamples(config)[1];
    const worked = example
      ? ` Example: a ${formatMoney(example.result.total)} delivered order now needs at least ${formatMoney(example.result.minimumDue)} to be secured.`
      : "";
    return `Policy version ${version} is now active for new orders.${worked}`;
  });
}

/* ───────────────────────── Delivery ───────────────────────── */

const zoneSchema = z.object({
  id: z.string().max(80),
  name: z.string().min(2, "Enter the area name.").max(80),
  sortOrder: whole("Display order", 0, 999),
});

export async function saveZoneAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("settings.manage", async (session) => {
    const d = zoneSchema.parse({
      ...pick(fd, ["id", "name"]),
      sortOrder: text(fd, "sortOrder") || "0",
    });
    const express = checked(fd, "express");
    const values = {
      name: d.name,
      fee: money(fd, "fee", "Delivery fee"),
      expressFee: express ? money(fd, "expressFee", "Express fee") : 0,
      sameDay: checked(fd, "sameDay"),
      express,
      verified: checked(fd, "verified"),
      active: checked(fd, "active"),
      sortOrder: d.sortOrder,
    };
    const db = await getDb();
    await db.transaction(async (tx) => {
      let entityId = d.id;
      if (d.id) {
        const updated = await tx
          .update(s.deliveryZones)
          .set(values)
          .where(eq(s.deliveryZones.id, d.id))
          .returning({ id: s.deliveryZones.id });
        if (!updated.length) throw new UserError("That delivery area no longer exists.");
      } else {
        const base = slugify(d.name);
        if (!base) throw new UserError("Enter an area name using letters or numbers.");
        const [clash] = await tx
          .select({ id: s.deliveryZones.id })
          .from(s.deliveryZones)
          .where(eq(s.deliveryZones.slug, base))
          .limit(1);
        if (clash) throw new UserError("A delivery area with that name already exists.");
        const [created] = await tx
          .insert(s.deliveryZones)
          .values({ ...values, slug: base })
          .returning({ id: s.deliveryZones.id });
        entityId = created?.id ?? "";
      }
      await audit(tx, {
        actor: actor(session),
        action: d.id ? "delivery.zone_updated" : "delivery.zone_created",
        entityType: "delivery_zone",
        entityId,
        summary: `Delivery area “${d.name}” ${d.id ? "updated" : "added"} (fee ${formatMoney(values.fee)}).`,
        meta: values,
      });
    });
    storefrontChanged();
    return d.id ? "Delivery area saved." : "Delivery area added.";
  });
}

const slotSchema = z.object({
  id: z.string().max(80),
  label: z.string().min(2, "Enter a label customers will recognise, such as “Morning”.").max(60),
  kind: z.enum(["delivery", "collection", "both"], "Choose what the time slot is for."),
  capacity: whole("Capacity", 1, 500),
  sortOrder: whole("Display order", 0, 999),
});

export async function saveSlotAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("settings.manage", async (session) => {
    const d = slotSchema.parse({
      ...pick(fd, ["id", "label", "kind", "capacity"]),
      sortOrder: text(fd, "sortOrder") || "0",
    });
    const startMinutes = minutesOf(fd, "start", "Start time");
    const endMinutes = minutesOf(fd, "end", "End time");
    if (endMinutes <= startMinutes)
      throw new UserError("The end time must be after the start time.");
    const values = {
      label: d.label,
      startMinutes,
      endMinutes,
      kind: d.kind,
      capacity: d.capacity,
      active: checked(fd, "active"),
      sortOrder: d.sortOrder,
    };
    const db = await getDb();
    await db.transaction(async (tx) => {
      let entityId = d.id;
      if (d.id) {
        const updated = await tx
          .update(s.deliverySlots)
          .set(values)
          .where(eq(s.deliverySlots.id, d.id))
          .returning({ id: s.deliverySlots.id });
        if (!updated.length) throw new UserError("That time slot no longer exists.");
      } else {
        const [created] = await tx
          .insert(s.deliverySlots)
          .values(values)
          .returning({ id: s.deliverySlots.id });
        entityId = created?.id ?? "";
      }
      await audit(tx, {
        actor: actor(session),
        action: d.id ? "delivery.slot_updated" : "delivery.slot_created",
        entityType: "delivery_slot",
        entityId,
        summary: `Time slot “${d.label}” ${d.id ? "updated" : "added"}.`,
        meta: values,
      });
    });
    storefrontChanged();
    return d.id ? "Time slot saved." : "Time slot added.";
  });
}

export async function saveSchedulingAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("settings.manage", async (session) => {
    const maxAdvanceDays = whole("How far ahead customers can book (days)", 1, 365).parse(
      text(fd, "maxAdvanceDays"),
    );
    const sameDayCutoffMinutes = minutesOf(fd, "sameDayCutoff", "Same-day cut-off");
    const { scheduling } = await getSettings();
    const next = { ...scheduling, sameDayCutoffMinutes, maxAdvanceDays };
    const db = await getDb();
    await db.transaction(async (tx) => {
      await saveSetting("scheduling", next, tx);
      await audit(tx, {
        actor: actor(session),
        action: "settings.scheduling_updated",
        entityType: "settings",
        entityId: "scheduling",
        summary: "Same-day cut-off and booking window updated.",
        meta: { before: scheduling, after: next },
      });
    });
    storefrontChanged();
    return "Ordering times saved.";
  });
}

const blackoutSchema = z.object({
  date: dateField("Date"),
  reason: z.string().max(120),
  scope: z.enum(["all", "delivery"], "Choose what is unavailable on this date."),
});

export async function addBlackoutAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("settings.manage", async (session) => {
    const d = blackoutSchema.parse(pick(fd, ["date", "reason", "scope"]));
    if (d.date < businessDate(new Date())) throw new UserError("Choose today or a future date.");
    const db = await getDb();
    await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(s.blackoutDates)
        .values(d)
        .onConflictDoNothing({ target: s.blackoutDates.date })
        .returning({ id: s.blackoutDates.id });
      if (!inserted.length) throw new UserError("That date is already blocked.");
      await audit(tx, {
        actor: actor(session),
        action: "delivery.blackout_added",
        entityType: "blackout_date",
        entityId: inserted[0]?.id ?? null,
        summary: `${d.date} blocked for ${d.scope === "all" ? "all orders" : "delivery"}.`,
      });
    });
    storefrontChanged();
    return `${formatBusinessDate(d.date)} is now blocked.`;
  });
}

export async function removeBlackoutAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("settings.manage", async (session) => {
    const id = text(fd, "id");
    const db = await getDb();
    await db.transaction(async (tx) => {
      const removed = await tx
        .delete(s.blackoutDates)
        .where(eq(s.blackoutDates.id, id))
        .returning({ date: s.blackoutDates.date });
      if (!removed.length) throw new UserError("That date has already been removed.");
      await audit(tx, {
        actor: actor(session),
        action: "delivery.blackout_removed",
        entityType: "blackout_date",
        entityId: id,
        summary: `${removed[0]?.date} unblocked.`,
      });
    });
    storefrontChanged();
    return "Date unblocked.";
  });
}

/* ───────────────────────── Notifications ───────────────────────── */

export async function saveNotificationsAction(
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return guarded("settings.manage", async (session) => {
    const demo = getEnv().isDemo;
    const next = {
      whatsapp: checked(fd, "whatsapp"),
      email: checked(fd, "email"),
      sms: checked(fd, "sms"),
      // The demonstration never sends real messages, whatever is submitted.
      simulate: demo ? true : checked(fd, "simulate"),
    };
    const { notifications: before } = await getSettings();
    const db = await getDb();
    await db.transaction(async (tx) => {
      await saveSetting("notifications", next, tx);
      await audit(tx, {
        actor: actor(session),
        action: "settings.notifications_updated",
        entityType: "settings",
        entityId: "notifications",
        summary: "Notification channels updated.",
        meta: { before, after: next },
      });
    });
    revalidatePath("/admin/settings/notifications");
    return demo
      ? "Preferences saved. Messages remain simulated in the demonstration."
      : "Preferences saved.";
  });
}

/* ───────────────────────── Appearance & announcements ───────────────────────── */

export async function saveAppearanceAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("settings.manage", async (session) => {
    const heroHeadline = z
      .enum(["say-it-beautifully", "some-feelings"], "Choose a homepage headline.")
      .parse(text(fd, "heroHeadline"));
    const next = {
      showReviews: checked(fd, "showReviews"),
      showJournal: checked(fd, "showJournal"),
      heroHeadline,
    };
    const { appearance: before } = await getSettings();
    const db = await getDb();
    await db.transaction(async (tx) => {
      await saveSetting("appearance", next, tx);
      await audit(tx, {
        actor: actor(session),
        action: "settings.appearance_updated",
        entityType: "settings",
        entityId: "appearance",
        summary: "Storefront appearance updated.",
        meta: { before, after: next },
      });
    });
    storefrontChanged();
    return "Appearance saved.";
  });
}

const announcementSchema = z.object({
  id: z.string().max(80),
  message: z.string().min(5, "Write the announcement (at least 5 characters).").max(140),
  linkUrl: z.union([z.literal(""), internalPath]),
  linkLabel: z.string().max(40),
  sortOrder: whole("Display order", 0, 999),
});

export async function saveAnnouncementAction(
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return guarded("settings.manage", async (session) => {
    const d = announcementSchema.parse({
      ...pick(fd, ["id", "message", "linkUrl", "linkLabel"]),
      sortOrder: text(fd, "sortOrder") || "0",
    });
    const startsAt = instant(fd, "startsAt", "Start");
    const endsAt = instant(fd, "endsAt", "End");
    if (startsAt && endsAt && endsAt <= startsAt)
      throw new UserError("The end must be after the start.");
    if (d.linkUrl && !d.linkLabel) throw new UserError("Add the link text customers will see.");
    const values = {
      message: d.message,
      linkUrl: d.linkUrl || null,
      linkLabel: d.linkUrl ? d.linkLabel : null,
      startsAt,
      endsAt,
      active: checked(fd, "active"),
      sortOrder: d.sortOrder,
    };
    const db = await getDb();
    await db.transaction(async (tx) => {
      let entityId = d.id;
      if (d.id) {
        const updated = await tx
          .update(s.announcements)
          .set(values)
          .where(eq(s.announcements.id, d.id))
          .returning({ id: s.announcements.id });
        if (!updated.length) throw new UserError("That announcement no longer exists.");
      } else {
        const [created] = await tx
          .insert(s.announcements)
          .values(values)
          .returning({ id: s.announcements.id });
        entityId = created?.id ?? "";
      }
      await audit(tx, {
        actor: actor(session),
        action: d.id ? "announcement.updated" : "announcement.created",
        entityType: "announcement",
        entityId,
        summary: `Announcement ${d.id ? "updated" : "created"}: “${d.message}”.`,
      });
    });
    storefrontChanged();
    return d.id ? "Announcement saved." : "Announcement added.";
  });
}

export async function deleteAnnouncementAction(
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  return guarded("settings.manage", async (session) => {
    const id = text(fd, "id");
    const db = await getDb();
    await db.transaction(async (tx) => {
      const removed = await tx
        .delete(s.announcements)
        .where(eq(s.announcements.id, id))
        .returning({ message: s.announcements.message });
      if (!removed.length) throw new UserError("That announcement has already been removed.");
      await audit(tx, {
        actor: actor(session),
        action: "announcement.deleted",
        entityType: "announcement",
        entityId: id,
        summary: `Announcement removed: “${removed[0]?.message}”.`,
      });
    });
    storefrontChanged();
    return "Announcement removed.";
  });
}

/* ───────────────────────── Reviews ───────────────────────── */

const DECISIONS = { approve: "approved", reject: "rejected", hold: "pending" } as const;

export async function moderateReviewAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("reviews.moderate", async (session) => {
    const id = text(fd, "id");
    const decision = z
      .enum(["approve", "reject", "hold"], "Choose what to do with the review.")
      .parse(text(fd, "decision"));
    const status = DECISIONS[decision];
    const db = await getDb();
    await db.transaction(async (tx) => {
      const updated = await tx
        .update(s.reviews)
        .set({ status })
        .where(eq(s.reviews.id, id))
        .returning({ id: s.reviews.id });
      if (!updated.length) throw new UserError("That review no longer exists.");
      await audit(tx, {
        actor: actor(session),
        action: `review.${status}`,
        entityType: "review",
        entityId: id,
        summary: `Review marked ${status}.`,
      });
    });
    storefrontChanged();
    return status === "approved"
      ? "Review approved. It now appears on the storefront."
      : status === "rejected"
        ? "Review rejected. It will not be shown."
        : "Review moved back to pending.";
  });
}

export async function respondReviewAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("reviews.moderate", async (session) => {
    const id = text(fd, "id");
    const response = z
      .string()
      .max(500, "Keep the reply under 500 characters.")
      .parse(text(fd, "response"));
    const db = await getDb();
    await db.transaction(async (tx) => {
      const updated = await tx
        .update(s.reviews)
        .set({ ownerResponse: response || null })
        .where(eq(s.reviews.id, id))
        .returning({ id: s.reviews.id });
      if (!updated.length) throw new UserError("That review no longer exists.");
      await audit(tx, {
        actor: actor(session),
        action: response ? "review.response_saved" : "review.response_removed",
        entityType: "review",
        entityId: id,
        summary: response ? "Owner reply added to a review." : "Owner reply removed from a review.",
      });
    });
    storefrontChanged();
    return response ? "Reply saved." : "Reply removed.";
  });
}

/* ───────────────────────── Promotions ───────────────────────── */

const promotionSchema = z.object({
  id: z.string().max(80),
  code: z
    .string()
    .transform((v) => v.toUpperCase())
    .pipe(
      z.string().regex(/^[A-Z0-9]{3,20}$/, "Codes are 3–20 letters and numbers, with no spaces."),
    ),
  description: z.string().max(160),
  type: z.enum(["percent", "fixed"], "Choose the discount type."),
  usageLimit: z.union([z.literal(""), whole("Usage limit", 1, 1_000_000)]),
});

export async function savePromotionAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("promotions.manage", async (session) => {
    const d = promotionSchema.parse(pick(fd, ["id", "code", "description", "type", "usageLimit"]));
    const value =
      d.type === "percent"
        ? whole("A percentage discount", 1, 100).parse(text(fd, "value"))
        : money(fd, "value", "Discount amount", { min: 1 });
    const startsAt = instant(fd, "startsAt", "Start");
    const endsAt = instant(fd, "endsAt", "End");
    if (startsAt && endsAt && endsAt <= startsAt)
      throw new UserError("The end must be after the start.");
    const values = {
      code: d.code,
      description: d.description,
      type: d.type,
      value,
      minSubtotal: money(fd, "minSubtotal", "Minimum spend"),
      startsAt,
      endsAt,
      usageLimit: d.usageLimit === "" ? null : d.usageLimit,
      active: checked(fd, "active"),
    };
    const db = await getDb();
    await db.transaction(async (tx) => {
      const [clash] = await tx
        .select({ id: s.promotions.id })
        .from(s.promotions)
        .where(
          d.id
            ? and(eq(s.promotions.code, d.code), ne(s.promotions.id, d.id))
            : eq(s.promotions.code, d.code),
        )
        .limit(1);
      if (clash) throw new UserError(`The code ${d.code} is already in use.`);
      let entityId = d.id;
      if (d.id) {
        const updated = await tx
          .update(s.promotions)
          .set(values)
          .where(eq(s.promotions.id, d.id))
          .returning({ id: s.promotions.id });
        if (!updated.length) throw new UserError("That promotion no longer exists.");
      } else {
        const [created] = await tx
          .insert(s.promotions)
          .values(values)
          .returning({ id: s.promotions.id });
        entityId = created?.id ?? "";
      }
      await audit(tx, {
        actor: actor(session),
        action: d.id ? "promotion.updated" : "promotion.created",
        entityType: "promotion",
        entityId,
        summary: `Promo code ${d.code} ${d.id ? "updated" : "created"} (${d.type === "percent" ? `${value}% off` : `${formatMoney(value)} off`}).`,
        meta: {
          ...values,
          startsAt: startsAt?.toISOString() ?? null,
          endsAt: endsAt?.toISOString() ?? null,
        },
      });
    });
    revalidatePath("/admin/promotions");
    return d.id ? `Promo code ${d.code} saved.` : `Promo code ${d.code} created.`;
  });
}

/* ───────────────────────── Journal ───────────────────────── */

const articleSchema = z.object({
  id: z.string().max(80),
  title: z.string().min(5, "Enter a title (at least 5 characters).").max(120),
  slug: z.string().max(90),
  excerpt: z.string().min(10, "Write a one-sentence summary.").max(240),
  body: z.string().min(50, "The article needs some content before it can be saved.").max(20_000),
  image: z.string().min(1, "Choose a cover image."),
  imageAlt: z.string().min(5, "Describe the cover image for people who cannot see it.").max(160),
  readingMinutes: whole("Reading time (minutes)", 1, 60),
  related: z.string().max(400),
  seoDescription: z.string().max(200),
  intent: z.enum(["save", "publish", "unpublish"], "Choose how to save the article."),
});

const illustrativeImages = imageIndex as Record<string, { illustrative: boolean }>;

export async function saveArticleAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const created = { id: "" };
  const result = await guarded("content.manage", async (session) => {
    const d = articleSchema.parse(
      pick(fd, [
        "id",
        "title",
        "slug",
        "excerpt",
        "body",
        "image",
        "imageAlt",
        "readingMinutes",
        "related",
        "seoDescription",
        "intent",
      ]),
    );
    const slug = slugify(d.slug || d.title);
    if (slug.length < 3)
      throw new UserError("Enter a web address using letters, numbers and hyphens.");
    const images = await getJournalImages();
    if (!images.some((i) => i.url === d.image))
      throw new UserError("Choose one of the prepared cover images.");
    const relatedProductSlugs = [
      ...new Set(
        d.related
          .split(/[\s,]+/)
          .map(slugify)
          .filter(Boolean),
      ),
    ].slice(0, 6);

    const db = await getDb();
    await db.transaction(async (tx) => {
      const [existing] = d.id
        ? await tx.select().from(s.articles).where(eq(s.articles.id, d.id)).limit(1)
        : [];
      if (d.id && !existing) throw new UserError("That article no longer exists.");
      const [clash] = await tx
        .select({ id: s.articles.id })
        .from(s.articles)
        .where(
          d.id
            ? and(eq(s.articles.slug, slug), ne(s.articles.id, d.id))
            : eq(s.articles.slug, slug),
        )
        .limit(1);
      if (clash) throw new UserError("Another article already uses that web address.");
      if (relatedProductSlugs.length) {
        const found = await tx
          .select({ slug: s.products.slug })
          .from(s.products)
          .where(inArray(s.products.slug, relatedProductSlugs));
        const missing = relatedProductSlugs.filter((p) => !found.some((f) => f.slug === p));
        if (missing.length) throw new UserError(`No product has the web address “${missing[0]}”.`);
      }

      const status: "draft" | "published" =
        d.intent === "publish"
          ? "published"
          : d.intent === "unpublish"
            ? "draft"
            : (existing?.status ?? "draft");
      const values = {
        slug,
        title: d.title,
        excerpt: d.excerpt,
        body: d.body.replace(/\r\n/g, "\n"),
        image: d.image,
        imageAlt: d.imageAlt,
        isIllustrative: illustrativeImages[d.image]?.illustrative ?? true,
        relatedProductSlugs,
        readingMinutes: d.readingMinutes,
        seoDescription: d.seoDescription || d.excerpt,
        status,
        publishedAt:
          status === "published"
            ? (existing?.publishedAt ?? new Date())
            : (existing?.publishedAt ?? null),
      };
      let entityId = d.id;
      if (existing) {
        await tx.update(s.articles).set(values).where(eq(s.articles.id, existing.id));
      } else {
        const [row] = await tx.insert(s.articles).values(values).returning({ id: s.articles.id });
        entityId = row?.id ?? "";
        created.id = entityId;
      }
      const verb = !existing
        ? "created"
        : status !== existing.status
          ? status === "published"
            ? "published"
            : "unpublished"
          : "updated";
      await audit(tx, {
        actor: actor(session),
        action: `article.${verb}`,
        entityType: "article",
        entityId,
        summary: `Journal article “${d.title}” ${verb}.`,
      });
    });
    storefrontChanged();
    return d.intent === "publish"
      ? "Article saved and published."
      : d.intent === "unpublish"
        ? "Article unpublished. It is no longer visible on the storefront."
        : "Article saved.";
  });
  if (result.ok && created.id) redirect(`/admin/journal/${created.id}?created=1`);
  return result;
}
