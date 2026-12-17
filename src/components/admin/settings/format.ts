import { MINOR_PER_MAJOR, type Money } from "@/lib/money";

/** Minor units → the plain value typed into an amount field ("50" or "49.50"). */
export function moneyInputValue(amount: Money): string {
  const major = Math.trunc(amount / MINOR_PER_MAJOR);
  const minor = amount % MINOR_PER_MAJOR;
  return minor === 0 ? String(major) : `${major}.${String(minor).padStart(2, "0")}`;
}

/** Minutes after midnight → "HH:MM" for a time input. */
export function minutesToTime(minutes: number): string {
  const h = Math.trunc(minutes / 60);
  return `${String(h).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Instant → `datetime-local` value in shop time (Africa/Freetown, UTC+0). */
export function toDateTimeInput(value: Date | null | undefined): string {
  return value ? value.toISOString().slice(0, 16) : "";
}

const DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
const DATE_ONLY = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** Shop-time date and time, e.g. "17 Dec 2026, 14:05". */
export const formatDateTime = (value: Date): string => DATE_TIME.format(value);
export const formatDate = (value: Date): string => DATE_ONLY.format(value);
