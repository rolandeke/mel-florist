import "server-only";
import { and, gte, inArray, sql } from "drizzle-orm";
import { getDb, schema as s, type DbOrTx } from "@/db/client";
import { loadSettings } from "@/features/settings/service";
import { businessDate, type SchedulingContext } from "./domain";

const HOLDING: string[] = [
  "AWAITING_PAYMENT",
  "AWAITING_CONFIRMATION",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "READY_FOR_DISPATCH",
  "OUT_FOR_DELIVERY",
];

export async function loadSchedulingContext(
  opts: { zoneSameDay?: boolean; now?: Date; db?: DbOrTx } = {},
): Promise<SchedulingContext> {
  const db = opts.db ?? (await getDb());
  const now = opts.now ?? new Date();
  const [{ scheduling }, hours, blackouts, slots, usageRows] = await Promise.all([
    loadSettings(db),
    db.select().from(s.businessHours),
    db.select().from(s.blackoutDates),
    db.select().from(s.deliverySlots),
    db
      .select({
        date: s.orders.fulfilmentDate,
        slotId: s.orders.slotId,
        n: sql<number>`count(*)::int`,
      })
      .from(s.orders)
      .where(
        and(gte(s.orders.fulfilmentDate, businessDate(now)), inArray(s.orders.status, HOLDING)),
      )
      .groupBy(s.orders.fulfilmentDate, s.orders.slotId),
  ]);
  const usage: Record<string, number> = {};
  for (const u of usageRows) if (u.slotId) usage[`${u.date}|${u.slotId}`] = u.n;
  return {
    now,
    hours,
    blackouts: blackouts.map((b) => ({ date: b.date, scope: b.scope, reason: b.reason })),
    slots: slots
      .filter((x) => x.active)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((x) => ({
        id: x.id,
        label: x.label,
        startMinutes: x.startMinutes,
        endMinutes: x.endMinutes,
        kind: x.kind,
        capacity: x.capacity,
      })),
    usage,
    sameDayCutoffMinutes: scheduling.sameDayCutoffMinutes,
    maxAdvanceDays: scheduling.maxAdvanceDays,
    zoneSameDay: opts.zoneSameDay,
  };
}
