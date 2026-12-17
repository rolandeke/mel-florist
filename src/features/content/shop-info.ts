import "server-only";
import { cache } from "react";
import { asc } from "drizzle-orm";
import { getDb, schema as s } from "@/db/client";
import { WEEKDAYS } from "./format";

export interface OpeningDay {
  dayOfWeek: number;
  name: string;
  open: boolean;
  opensMinutes: number;
  closesMinutes: number;
}

/** Opening hours as configured by the shop, Monday first. Days with no row are omitted. */
export const getOpeningHours = cache(async (): Promise<OpeningDay[]> => {
  const db = await getDb();
  const rows = await db.select().from(s.businessHours);
  return rows
    .map((r) => ({
      dayOfWeek: r.dayOfWeek,
      name: WEEKDAYS[r.dayOfWeek] ?? "",
      open: r.open,
      opensMinutes: r.opensMinutes,
      closesMinutes: r.closesMinutes,
    }))
    .filter((r) => r.name)
    .sort((a, b) => ((a.dayOfWeek + 6) % 7) - ((b.dayOfWeek + 6) % 7));
});

export const getDeliveryZones = cache(async () => {
  const db = await getDb();
  const rows = await db.select().from(s.deliveryZones).orderBy(asc(s.deliveryZones.sortOrder));
  return rows.filter((z) => z.active);
});

export const getTimeSlots = cache(async () => {
  const db = await getDb();
  const rows = await db.select().from(s.deliverySlots).orderBy(asc(s.deliverySlots.sortOrder));
  return rows.filter((x) => x.active);
});
