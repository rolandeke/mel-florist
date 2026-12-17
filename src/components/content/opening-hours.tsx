import { formatMinutes } from "@/features/content/format";
import type { OpeningDay } from "@/features/content/shop-info";

export function OpeningHours({ days, demo }: { days: OpeningDay[]; demo?: boolean }) {
  if (days.length === 0) {
    return <p className="text-muted">Please message the shop for today’s opening times.</p>;
  }
  return (
    <table className="w-full max-w-sm text-left">
      <caption className="sr-only">Shop opening hours (Freetown time)</caption>
      <tbody>
        {days.map((d) => (
          <tr key={d.dayOfWeek} className="border-border border-b last:border-b-0">
            <th scope="row" className="py-2.5 pr-6 font-normal">
              {d.name}
            </th>
            <td className="py-2.5 text-right tabular-nums">
              {d.open ? (
                `${formatMinutes(d.opensMinutes)} – ${formatMinutes(d.closesMinutes)}`
              ) : (
                <span className="text-muted">Closed</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
      {demo && (
        <tfoot>
          <tr>
            <td colSpan={2} className="text-muted pt-3 text-xs">
              Demonstration hours — to be confirmed by the shop.
            </td>
          </tr>
        </tfoot>
      )}
    </table>
  );
}
