import { describe, expect, it } from "vitest";
import {
  addDays,
  businessDate,
  businessMinutes,
  dayAvailability,
  formatBusinessDate,
  upcomingDays,
  validateSlot,
  type SchedulingContext,
  type SlotDef,
} from "@/features/scheduling/domain";

const min = (h: number, m = 0) => h * 60 + m;

const MORNING: SlotDef = {
  id: "d-morning",
  label: "Morning",
  startMinutes: min(9),
  endMinutes: min(12),
  kind: "delivery",
  capacity: 2,
};
const AFTERNOON: SlotDef = {
  id: "d-afternoon",
  label: "Afternoon",
  startMinutes: min(12),
  endMinutes: min(15),
  kind: "delivery",
  capacity: 2,
};
const LATE: SlotDef = {
  id: "d-late",
  label: "Late afternoon",
  startMinutes: min(15),
  endMinutes: min(18),
  kind: "delivery",
  capacity: 2,
};
const PICK_10: SlotDef = {
  id: "c-10",
  label: "10:00 AM",
  startMinutes: min(10),
  endMinutes: min(11),
  kind: "collection",
  capacity: 1,
};
const PICK_15: SlotDef = {
  id: "c-15",
  label: "3:00 PM",
  startMinutes: min(15),
  endMinutes: min(16),
  kind: "collection",
  capacity: 1,
};
const ANY_17: SlotDef = {
  id: "any-17",
  label: "5:00 PM",
  startMinutes: min(17),
  endMinutes: min(18),
  kind: "both",
  capacity: 1,
};

// Wednesday 13 January 2027, 09:00 in Freetown (UTC+0).
const TODAY = "2027-01-13";
const TOMORROW = "2027-01-14";
const SUNDAY = "2027-01-17";

function ctx(over: Partial<SchedulingContext> = {}): SchedulingContext {
  return {
    now: new Date(`${TODAY}T09:00:00Z`),
    // Open 09:00–18:00 Monday to Saturday, closed on Sunday.
    hours: [0, 1, 2, 3, 4, 5, 6].map((d) => ({
      dayOfWeek: d,
      open: d !== 0,
      opensMinutes: min(9),
      closesMinutes: min(18),
    })),
    blackouts: [],
    slots: [MORNING, AFTERNOON, LATE, PICK_10, PICK_15, ANY_17],
    usage: {},
    sameDayCutoffMinutes: min(14),
    maxAdvanceDays: 30,
    zoneSameDay: true,
    ...over,
  };
}
const slotOf = (day: ReturnType<typeof dayAvailability>, id: string) =>
  day.slots.find((s) => s.id === id);

describe("business date helpers", () => {
  it("uses the Freetown (UTC) calendar date whatever the caller's timezone", () => {
    const lateEveningInNewYork = new Date("2027-01-14T01:30:00Z");
    expect(businessDate(lateEveningInNewYork)).toBe("2027-01-14");
    expect(businessMinutes(lateEveningInNewYork)).toBe(90);
  });

  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("formats dates in British English, long and short", () => {
    expect(formatBusinessDate(TODAY)).toBe("Wednesday 13 January");
    expect(formatBusinessDate(TODAY, "short")).toBe("Wed 13 Jan");
  });
});

describe("day availability", () => {
  it("refuses a date in the past", () => {
    const day = dayAvailability(ctx(), "delivery", "2027-01-12", 4);
    expect(day).toMatchObject({ open: false, reason: "This date has passed.", slots: [] });
  });

  it("accepts the last bookable day and refuses the day after it", () => {
    expect(dayAvailability(ctx(), "delivery", addDays(TODAY, 30), 4).open).toBe(true);
    expect(dayAvailability(ctx(), "delivery", addDays(TODAY, 31), 4)).toMatchObject({
      open: false,
      reason: "This date is too far ahead to book.",
    });
  });

  it("refuses a day the shop is closed", () => {
    expect(dayAvailability(ctx(), "collection", SUNDAY, 4)).toMatchObject({
      open: false,
      reason: "The shop is closed on this day.",
    });
  });

  it("refuses a weekday with no opening hours configured", () => {
    const hours = ctx().hours.filter((h) => h.dayOfWeek !== 4);
    expect(dayAvailability(ctx({ hours }), "collection", TOMORROW, 4).reason).toBe(
      "The shop is closed on this day.",
    );
  });

  it("applies a full blackout to both collection and delivery, with its reason", () => {
    const blackouts = [{ date: TOMORROW, scope: "all" as const, reason: "Public holiday" }];
    for (const fulfilment of ["collection", "delivery"] as const) {
      expect(dayAvailability(ctx({ blackouts }), fulfilment, TOMORROW, 4)).toMatchObject({
        open: false,
        reason: "Public holiday",
      });
    }
  });

  it("applies a delivery-only blackout to delivery but not to collection", () => {
    const blackouts = [{ date: TOMORROW, scope: "delivery" as const, reason: "" }];
    expect(dayAvailability(ctx({ blackouts }), "delivery", TOMORROW, 4)).toMatchObject({
      open: false,
      reason: "Unavailable on this date.",
    });
    expect(dayAvailability(ctx({ blackouts }), "collection", TOMORROW, 4).open).toBe(true);
  });

  it("offers only the slots that match the fulfilment type", () => {
    const delivery = dayAvailability(ctx(), "delivery", TOMORROW, 4);
    const collection = dayAvailability(ctx(), "collection", TOMORROW, 4);
    expect(delivery.slots.map((s) => s.id)).toEqual([
      "d-morning",
      "d-afternoon",
      "d-late",
      "any-17",
    ]);
    expect(collection.slots.map((s) => s.id)).toEqual(["c-10", "c-15", "any-17"]);
  });

  it("hides slots that fall outside that day's opening hours", () => {
    // Short day: 10:00–16:00.
    const hours = ctx().hours.map((h) =>
      h.dayOfWeek === 4 ? { ...h, opensMinutes: min(10), closesMinutes: min(16) } : h,
    );
    const day = dayAvailability(ctx({ hours }), "delivery", TOMORROW, 4);
    expect(day.slots.map((s) => s.id)).toEqual(["d-afternoon"]);
  });

  it("marks a slot fully booked once its capacity is reached", () => {
    const usage = { [`${TOMORROW}|d-morning`]: 2, [`${TOMORROW}|d-afternoon`]: 1 };
    const day = dayAvailability(ctx({ usage }), "delivery", TOMORROW, 4);
    expect(slotOf(day, "d-morning")).toMatchObject({ available: false, reason: "Fully booked." });
    expect(slotOf(day, "d-afternoon")?.available).toBe(true);
    expect(day.open).toBe(true);
  });

  it("closes the day when every slot is full", () => {
    const usage = { [`${TOMORROW}|c-10`]: 1, [`${TOMORROW}|c-15`]: 1, [`${TOMORROW}|any-17`]: 1 };
    expect(dayAvailability(ctx({ usage }), "collection", TOMORROW, 4)).toMatchObject({
      open: false,
      reason: "No times left on this day.",
    });
  });

  it("does not apply lead time or the same-day cut-off to a future day", () => {
    const lateNight = ctx({ now: new Date(`${TODAY}T23:00:00Z`) });
    const day = dayAvailability(lateNight, "delivery", TOMORROW, 24);
    expect(day.isToday).toBe(false);
    expect(day.slots.every((s) => s.available)).toBe(true);
  });
});

describe("same-day rules", () => {
  it("requires collection flowers to be ready by the start of the slot", () => {
    // 09:00 + 4 hours of preparation = ready at 13:00.
    const day = dayAvailability(ctx(), "collection", TODAY, 4);
    expect(day.isToday).toBe(true);
    expect(slotOf(day, "c-10")).toMatchObject({
      available: false,
      reason: "Not enough time to prepare your flowers.",
    });
    expect(slotOf(day, "c-15")?.available).toBe(true);
  });

  it("requires delivery flowers to be ready an hour before the window closes", () => {
    // Ready at 13:00: too late for 9–12 (deadline 11:00), fine for 12–3 (deadline 14:00).
    const day = dayAvailability(ctx(), "delivery", TODAY, 4);
    expect(slotOf(day, "d-morning")?.available).toBe(false);
    expect(slotOf(day, "d-afternoon")?.available).toBe(true);
  });

  it("treats being ready exactly at the deadline as in time", () => {
    // 09:00 + 5 hours = 14:00, exactly one hour before the 12–3 window closes.
    expect(slotOf(dayAvailability(ctx(), "delivery", TODAY, 5), "d-afternoon")?.available).toBe(
      true,
    );
    expect(slotOf(dayAvailability(ctx(), "delivery", TODAY, 6), "d-afternoon")?.available).toBe(
      false,
    );
  });

  it("closes same-day ordering at the cut-off time, to the minute", () => {
    const before = ctx({ now: new Date(`${TODAY}T13:59:00Z`) });
    const at = ctx({ now: new Date(`${TODAY}T14:00:00Z`) });
    expect(dayAvailability(before, "collection", TODAY, 1).open).toBe(true);
    const closed = dayAvailability(at, "collection", TODAY, 1);
    expect(closed).toMatchObject({ open: false, reason: "Same-day orders have closed for today." });
    expect(closed.slots.every((s) => !s.available && s.reason === closed.reason)).toBe(true);
  });

  it("refuses same-day delivery to a zone that does not offer it", () => {
    const day = dayAvailability(ctx({ zoneSameDay: false }), "delivery", TODAY, 1);
    expect(day).toMatchObject({
      open: false,
      reason: "Same-day delivery is not offered to this area.",
    });
  });

  it("ignores the zone's same-day rule for collection and for future days", () => {
    const noSameDay = ctx({ zoneSameDay: false });
    expect(dayAvailability(noSameDay, "collection", TODAY, 1).open).toBe(true);
    expect(dayAvailability(noSameDay, "delivery", TOMORROW, 1).open).toBe(true);
  });
});

describe("upcoming days", () => {
  it("lists consecutive days starting today", () => {
    const days = upcomingDays(ctx(), "collection", 4, 5);
    expect(days.map((d) => d.date)).toEqual([
      TODAY,
      "2027-01-14",
      "2027-01-15",
      "2027-01-16",
      "2027-01-17",
    ]);
    expect(days[0]?.isToday).toBe(true);
    expect(days[4]?.open).toBe(false); // Sunday
  });

  it("defaults to a fortnight", () => {
    expect(upcomingDays(ctx(), "collection", 4)).toHaveLength(14);
  });

  it("never lists days beyond the advance-booking limit", () => {
    expect(upcomingDays(ctx({ maxAdvanceDays: 2 }), "collection", 4)).toHaveLength(3);
  });
});

describe("validateSlot", () => {
  it("accepts an available future slot and returns its definition", () => {
    expect(validateSlot(ctx(), "delivery", TOMORROW, "d-morning", 4)).toEqual({
      ok: true,
      sameDay: false,
      slot: MORNING,
    });
  });

  it("reports a same-day booking as same-day", () => {
    expect(validateSlot(ctx(), "delivery", TODAY, "d-afternoon", 4)).toMatchObject({
      ok: true,
      sameDay: true,
    });
  });

  it.each(["", "13/01/2027", "2027-1-13", "2027-13-45", "tomorrow"])(
    "rejects the malformed date %j",
    (date) => {
      expect(validateSlot(ctx(), "delivery", date, "d-morning", 4)).toEqual({
        ok: false,
        message: "Please choose a valid date.",
      });
    },
  );

  it("rejects a slot id that does not exist", () => {
    expect(validateSlot(ctx(), "delivery", TOMORROW, "nope", 4)).toEqual({
      ok: false,
      message: "Please choose an available time.",
    });
  });

  it("rejects a collection slot for a delivery order", () => {
    expect(validateSlot(ctx(), "delivery", TOMORROW, "c-10", 4).ok).toBe(false);
  });

  it("explains why when the whole day is unavailable", () => {
    expect(validateSlot(ctx(), "delivery", SUNDAY, "d-morning", 4)).toEqual({
      ok: false,
      message: "The shop is closed on this day.",
    });
    expect(validateSlot(ctx(), "delivery", "2027-01-12", "d-morning", 4)).toEqual({
      ok: false,
      message: "This date has passed.",
    });
  });

  it("gives the slot's own reason when it is full or too soon", () => {
    const usage = { [`${TOMORROW}|d-morning`]: 2 };
    expect(validateSlot(ctx({ usage }), "delivery", TOMORROW, "d-morning", 4)).toEqual({
      ok: false,
      message: "Fully booked.",
    });
    expect(validateSlot(ctx(), "collection", TODAY, "c-10", 4)).toEqual({
      ok: false,
      message: "Not enough time to prepare your flowers.",
    });
  });
});
