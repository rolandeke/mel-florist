"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { buttonClasses } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useBagLines, useCartStore, useHydrated } from "@/features/cart/store";
import { useQuote } from "@/features/cart/use-quote";
import { formatMoney } from "@/lib/money";
import { BagLine } from "./bag-line";

export function BagDrawer() {
  const open = useCartStore((s) => s.drawerOpen);
  const setOpen = useCartStore((s) => s.setDrawer);
  const hydrated = useHydrated();
  const lines = useBagLines();
  const pathname = usePathname();
  const { quote, loading } = useQuote(lines, { enabled: open && hydrated });

  useEffect(() => {
    setOpen(false);
  }, [pathname, setOpen]);

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      title="Your bag"
      footer={
        quote && lines.length > 0 ? (
          <div className="space-y-3">
            <dl className="space-y-1 text-[0.95rem]">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd className="font-medium tabular-nums">{formatMoney(quote.subtotal)}</dd>
              </div>
              <div className="text-muted flex justify-between gap-4">
                <dt>Minimum payment to secure your order</dt>
                <dd className="whitespace-nowrap tabular-nums">
                  {formatMoney(quote.deposit.minimumDue)}
                </dd>
              </div>
            </dl>
            <p className="text-muted text-xs">
              Delivery is calculated at checkout. Collection from the shop is free.
            </p>
            <Link
              href="/checkout"
              aria-disabled={!quote.valid}
              className={buttonClasses({ block: true, size: "lg" })}
              onClick={(e) => !quote.valid && e.preventDefault()}
            >
              Checkout
            </Link>
            <Link href="/cart" className="link-underline w-full justify-center">
              View bag
            </Link>
          </div>
        ) : undefined
      }
    >
      {lines.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-14 text-center">
          <p className="font-display text-wine text-2xl italic">Your bag is empty.</p>
          <p className="text-muted">Find something beautiful for someone special.</p>
          <Link href="/shop" className={buttonClasses()}>
            Shop flowers
          </Link>
        </div>
      ) : quote ? (
        <ul className="divide-border divide-y" aria-busy={loading}>
          {quote.lines.map((l) => (
            <BagLine key={l.id} line={l} compact />
          ))}
        </ul>
      ) : (
        <p className="text-muted py-10 text-center" role="status">
          Loading your bag…
        </p>
      )}
    </Sheet>
  );
}
