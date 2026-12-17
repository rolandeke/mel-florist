import type { Metadata } from "next";
import { FlowerFinder } from "@/components/finder/flower-finder";
import { loadCatalogue } from "@/features/catalogue/queries";
import { formatBusinessDate, upcomingDays } from "@/features/scheduling/domain";
import { loadSchedulingContext } from "@/features/scheduling/service";

export const metadata: Metadata = {
  title: "Help me choose",
  description:
    "Answer five quick questions and we will suggest the right bouquet for the person, the occasion and your budget.",
};

export default async function HelpMeChoosePage() {
  const [{ products }, ctx] = await Promise.all([loadCatalogue(), loadSchedulingContext()]);
  const days = upcomingDays(ctx, "collection", 0, 8).map((d) => ({
    date: d.date,
    open: d.open,
    label: d.isToday ? "Today" : formatBusinessDate(d.date, "short"),
  }));
  const closing = Math.max(...ctx.hours.filter((h) => h.open).map((h) => h.closesMinutes), 17 * 60);
  return (
    <div className="container-page py-10 lg:py-16">
      <header className="mx-auto mb-10 max-w-3xl text-center">
        <p className="eyebrow mb-3">Flower finder</p>
        <h1 className="text-section">Help me choose</h1>
        <p className="text-muted mt-3">
          Five quick questions. We will suggest bouquets that suit the person, the moment and your
          budget.
        </p>
      </header>
      <FlowerFinder
        products={products}
        days={days}
        nowIso={ctx.now.toISOString()}
        closingMinutes={closing}
      />
    </div>
  );
}
