/**
 * Fulfilment scheduling rules — pure. The shop runs on Africa/Freetown time,
 * which is UTC+0 all year (no daylight saving), so business dates and minutes
 * are computed from UTC. A customer's own timezone never affects the result.
 */
import type { Fulfilment } from "@/features/orders/domain/types";

export interface SlotDef {
  id: string;
  label: string;
  startMinutes: number;
  endMinutes: number;
  kind: "delivery" | "collection" | "both";
  capacity: number;
}

export interface SchedulingContext {
  now: Date;
  hours: { dayOfWeek: number; open: boolean; opensMinutes: number; closesMinutes: number }[];
  blackouts: { date: string; scope: "all" | "delivery"; reason: string }[];
  slots: SlotDef[];
  /** Orders already booked, keyed `${date}|${slotId}`. */
  usage: Record<string, number>;
  sameDayCutoffMinutes: number;
  maxAdvanceDays: number;
  /** Zone allows same-day delivery (ignored for collection). */
  zoneSameDay?: boolean;
}

export interface SlotAvailability {
  id: string;
  label: string;
  available: boolean;
  reason?: string;
}
export interface DayAvailability {
  date: string;
  isToday: boolean;
  open: boolean;
  reason?: string;
  slots: SlotAvailability[];
}

const DAY_MS = 86_400_000;
export const businessDate = (d: Date): string => d.toISOString().slice(0, 10);
export const businessMinutes = (d: Date): number => d.getUTCHours() * 60 + d.getUTCMinutes();

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function formatBusinessDate(date: string, style: "long" | "short" = "long"): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: style === "long" ? "long" : "short",
    day: "numeric",
    month: style === "long" ? "long" : "short",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function dayAvailability(
  ctx: SchedulingContext,
  fulfilment: Fulfilment,
  date: string,
  leadHours: number,
): DayAvailability {
  const today = businessDate(ctx.now);
  const isToday = date === today;
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  const hours = ctx.hours.find((h) => h.dayOfWeek === dow);
  const base = { date, isToday, slots: [] as SlotAvailability[] };

  if (date < today) return { ...base, open: false, reason: "This date has passed." };
  if (date > addDays(today, ctx.maxAdvanceDays))
    return { ...base, open: false, reason: "This date is too far ahead to book." };
  if (!hours || !hours.open)
    return { ...base, open: false, reason: "The shop is closed on this day." };
  const blackout = ctx.blackouts.find(
    (b) => b.date === date && (b.scope === "all" || fulfilment === "delivery"),
  );
  if (blackout)
    return { ...base, open: false, reason: blackout.reason || "Unavailable on this date." };

  const nowMin = businessMinutes(ctx.now);
  let dayReason: string | undefined;
  if (isToday) {
    if (nowMin >= ctx.sameDayCutoffMinutes) dayReason = "Same-day orders have closed for today.";
    else if (fulfilment === "delivery" && ctx.zoneSameDay === false)
      dayReason = "Same-day delivery is not offered to this area.";
  }

  const readyAt = nowMin + leadHours * 60;
  const slots = ctx.slots
    .filter((s) => s.kind === "both" || s.kind === fulfilment)
    .filter((s) => s.startMinutes >= hours.opensMinutes && s.endMinutes <= hours.closesMinutes)
    .map((s): SlotAvailability => {
      if (dayReason) return { id: s.id, label: s.label, available: false, reason: dayReason };
      if (isToday) {
        // Collection: ready by the start of the slot. Delivery: an hour before the window closes.
        const deadline = fulfilment === "collection" ? s.startMinutes : s.endMinutes - 60;
        if (readyAt > deadline)
          return {
            id: s.id,
            label: s.label,
            available: false,
            reason: "Not enough time to prepare your flowers.",
          };
      }
      if ((ctx.usage[`${date}|${s.id}`] ?? 0) >= s.capacity)
        return { id: s.id, label: s.label, available: false, reason: "Fully booked." };
      return { id: s.id, label: s.label, available: true };
    });

  const open = slots.some((s) => s.available);
  return {
    ...base,
    open,
    reason: open ? undefined : (dayReason ?? "No times left on this day."),
    slots,
  };
}

export function upcomingDays(
  ctx: SchedulingContext,
  fulfilment: Fulfilment,
  leadHours: number,
  count = 14,
): DayAvailability[] {
  const today = businessDate(ctx.now);
  return Array.from({ length: Math.min(count, ctx.maxAdvanceDays + 1) }, (_, i) =>
    dayAvailability(ctx, fulfilment, addDays(today, i), leadHours),
  );
}

export type SlotCheck =
  { ok: true; sameDay: boolean; slot: SlotDef } | { ok: false; message: string };

export function validateSlot(
  ctx: SchedulingContext,
  fulfilment: Fulfilment,
  date: string,
  slotId: string,
  leadHours: number,
): SlotCheck {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
    return { ok: false, message: "Please choose a valid date." };
  }
  const day = dayAvailability(ctx, fulfilment, date, leadHours);
  const slot = day.slots.find((s) => s.id === slotId);
  const def = ctx.slots.find((s) => s.id === slotId);
  if (!slot || !def)
    return { ok: false, message: day.reason ?? "Please choose an available time." };
  if (!slot.available)
    return { ok: false, message: slot.reason ?? "That time is no longer available." };
  return { ok: true, sameDay: day.isToday, slot: def };
}
