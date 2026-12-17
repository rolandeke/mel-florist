import { formatMoney } from "@/lib/money";
import type { DayCollections } from "@/features/admin/ops-queries";

const W = 560;
const H = 250;
const LEFT = 66;
const RIGHT = 8;
const TOP = 22;
const BOTTOM = 44;
const STEPS = 4;

const weekday = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" });
const dayMonth = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});
const asDate = (date: string) => new Date(`${date}T00:00:00Z`);

/** Axis step in minor units: a 1/2/5 multiple of whole leones so tick labels stay tidy. */
function axisStep(maxMinor: number): number {
  const raw = Math.max(Math.ceil(maxMinor / 100) / STEPS, 1);
  const pow = 10 ** Math.floor(Math.log10(raw));
  const multiple = [1, 2, 5, 10].find((m) => m * pow >= raw) ?? 10;
  return multiple * pow * 100;
}

/**
 * Seven days of verified collections from the payment ledger. Bars are payments
 * received; the outlined bars are refunds. The same figures follow in a table
 * for screen readers, so nothing depends on seeing the drawing.
 */
export function CollectionsChart({ days }: { days: DayCollections[] }) {
  const max = Math.max(0, ...days.flatMap((d) => [d.received, d.refunded]));
  const tableId = "collections-table";
  // Tables ignore the 1px width of sr-only, so the wrapper does the hiding;
  // otherwise the table's full width still widens the page on phones.
  const table = (
    <div className="sr-only">
      <table id={tableId}>
        <caption>Payments received, refunds and net collections for the last seven days</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Payments received</th>
            <th scope="col">Refunds</th>
            <th scope="col">Net collections</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.date}>
              <th scope="row">
                {weekday.format(asDate(d.date))} {dayMonth.format(asDate(d.date))}
              </th>
              <td>{formatMoney(d.received)}</td>
              <td>{formatMoney(d.refunded)}</td>
              <td>{formatMoney(d.received - d.refunded)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  if (max === 0) {
    return (
      <div>
        <p className="text-muted py-10 text-center">
          No payments or refunds were recorded in the last seven days.
        </p>
        {table}
      </div>
    );
  }

  const step = axisStep(max);
  const top = step * STEPS;
  const plotH = H - TOP - BOTTOM;
  const band = (W - LEFT - RIGHT) / days.length;
  const barW = Math.min(24, band / 3);
  const y = (value: number) => TOP + plotH - (value / top) * plotH;

  return (
    <div>
      <ul className="text-muted mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs">
        <li className="flex items-center gap-2">
          <span className="bg-primary inline-block size-3 rounded-[2px]" aria-hidden />
          Payments received
        </li>
        <li className="flex items-center gap-2">
          <span
            className="border-wine bg-blush inline-block size-3 rounded-[2px] border"
            aria-hidden
          />
          Refunds
        </li>
      </ul>
      <div
        className="overflow-x-auto"
        tabIndex={0}
        role="group"
        aria-label="Collections chart, scrollable"
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full min-w-[500px]"
          role="img"
          aria-label="Bar chart of payments received and refunds for each of the last seven days. The figures are in the table that follows."
          aria-describedby={tableId}
        >
          {Array.from({ length: STEPS + 1 }, (_, i) => {
            const value = step * i;
            return (
              <g key={value}>
                <line
                  x1={LEFT}
                  x2={W - RIGHT}
                  y1={y(value)}
                  y2={y(value)}
                  className={i === 0 ? "stroke-border-strong" : "stroke-border"}
                  strokeWidth={1}
                />
                <text
                  x={LEFT - 8}
                  y={y(value) + 4}
                  textAnchor="end"
                  className="fill-muted text-[11px] tabular-nums"
                >
                  {formatMoney(value)}
                </text>
              </g>
            );
          })}
          {days.map((d, i) => {
            const centre = LEFT + band * i + band / 2;
            const date = asDate(d.date);
            const isToday = i === days.length - 1;
            return (
              <g key={d.date}>
                {d.received > 0 && (
                  <>
                    <rect
                      x={centre - barW - 2}
                      y={y(d.received)}
                      width={barW}
                      height={TOP + plotH - y(d.received)}
                      rx={2}
                      className="fill-primary"
                    >
                      <title>{`${dayMonth.format(date)}: ${formatMoney(d.received)} received`}</title>
                    </rect>
                    <text
                      x={centre - barW / 2 - 2}
                      y={y(d.received) - 6}
                      textAnchor="middle"
                      className="fill-wine text-[10px] font-medium tabular-nums"
                    >
                      {formatMoney(d.received).replace("NLe ", "")}
                    </text>
                  </>
                )}
                {d.refunded > 0 && (
                  <rect
                    x={centre + 2}
                    y={y(d.refunded)}
                    width={barW}
                    height={TOP + plotH - y(d.refunded)}
                    rx={2}
                    className="fill-blush stroke-wine"
                    strokeWidth={1}
                  >
                    <title>{`${dayMonth.format(date)}: ${formatMoney(d.refunded)} refunded`}</title>
                  </rect>
                )}
                <text
                  x={centre}
                  y={H - BOTTOM + 17}
                  textAnchor="middle"
                  className={
                    isToday ? "fill-wine text-[11px] font-semibold" : "fill-foreground text-[11px]"
                  }
                >
                  {isToday ? "Today" : weekday.format(date)}
                </text>
                <text
                  x={centre}
                  y={H - BOTTOM + 32}
                  textAnchor="middle"
                  className="fill-muted text-[10px]"
                >
                  {dayMonth.format(date)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      {table}
    </div>
  );
}
