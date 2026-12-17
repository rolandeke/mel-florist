import { cn } from "@/lib/utils/cn";

export interface BarRow {
  key: string;
  label: string;
  /** Drives the bar length. */
  value: number;
  /** Text shown for the value (already formatted). */
  display: string;
  detail?: string;
}

/**
 * Horizontal bars drawn with CSS inside a real table, so the figures are
 * always available as text and the bars are decoration only.
 */
export function BarTable({
  caption,
  labelHeader,
  valueHeader,
  detailHeader,
  rows,
  empty,
  tone = "burgundy",
}: {
  caption: string;
  labelHeader: string;
  valueHeader: string;
  detailHeader?: string;
  rows: BarRow[];
  empty: string;
  tone?: "burgundy" | "green" | "gold";
}) {
  if (!rows.length) return <p className="text-muted py-6 text-center">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  const fill = tone === "green" ? "bg-success" : tone === "gold" ? "bg-accent" : "bg-primary";
  return (
    <table className="w-full text-left text-[0.93rem]">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="text-muted text-xs tracking-wide uppercase">
          <th scope="col" className="pb-2 font-medium">
            {labelHeader}
          </th>
          {detailHeader && (
            <th scope="col" className="pb-2 text-right font-medium">
              {detailHeader}
            </th>
          )}
          <th scope="col" className="pb-2 text-right font-medium">
            {valueHeader}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className="border-border border-t align-top">
            <th scope="row" className="py-2.5 pr-3 font-normal">
              <span className="block">{r.label}</span>
              <span className="bg-muted-surface mt-1.5 block h-1.5 rounded-full" aria-hidden>
                <span
                  className={cn("block h-1.5 rounded-full", fill)}
                  style={{
                    width: `${r.value > 0 ? Math.max(2, Math.round((r.value / max) * 100)) : 0}%`,
                  }}
                />
              </span>
            </th>
            {detailHeader && (
              <td className="text-muted py-2.5 pl-2 text-right whitespace-nowrap tabular-nums">
                {r.detail}
              </td>
            )}
            <td className="py-2.5 pl-2 text-right font-medium whitespace-nowrap tabular-nums">
              {r.display}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Daily columns as an SVG; pair it with a table of the same figures. */
export function DailyBars({
  days,
  label,
}: {
  days: { day: string; value: number }[];
  label: string;
}) {
  const max = Math.max(...days.map((d) => d.value), 1);
  const width = 600;
  const height = 140;
  const step = width / Math.max(days.length, 1);
  const barWidth = Math.max(1, Math.min(22, step * 0.7));
  return (
    <svg
      viewBox={`0 0 ${width} ${height + 2}`}
      role="img"
      aria-label={label}
      preserveAspectRatio="none"
      className="h-36 w-full"
    >
      <line x1="0" x2={width} y1={height + 1} y2={height + 1} stroke="var(--border-strong)" />
      {days.map((d, i) => {
        const h = d.value > 0 ? Math.max(2, (d.value / max) * height) : 0;
        return (
          <rect
            key={d.day}
            x={i * step + (step - barWidth) / 2}
            y={height - h}
            width={barWidth}
            height={h}
            rx="1"
            fill="var(--burgundy)"
          />
        );
      })}
    </svg>
  );
}
