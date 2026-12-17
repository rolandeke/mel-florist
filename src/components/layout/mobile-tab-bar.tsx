"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flower2, Home, PackageSearch, ShoppingBag, Sparkles } from "lucide-react";
import { useCartStore, useHydrated } from "@/features/cart/store";
import { cn } from "@/lib/utils/cn";

const HIDDEN = [
  /^\/shop\/[^/]+/,
  /^\/checkout/,
  /^\/create/,
  /^\/help-me-choose/,
  /^\/pay-balance/,
];

/** Thumb-reach navigation on small screens. Hidden on flows that have their own sticky action. */
export function MobileTabBar() {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const count = useCartStore((s) =>
    s.lines.reduce((n, l) => n + (l.kind === "product" ? l.quantity : 1), 0),
  );
  if (HIDDEN.some((r) => r.test(pathname))) return null;
  const tabs = [
    { href: "/", label: "Home", icon: Home, active: pathname === "/" },
    {
      href: "/shop",
      label: "Shop",
      icon: Flower2,
      active: pathname.startsWith("/shop") || pathname.startsWith("/occasions"),
    },
    { href: "/create", label: "Create", icon: Sparkles, active: false },
    {
      href: "/track-order",
      label: "Track",
      icon: PackageSearch,
      active: pathname.startsWith("/track-order"),
    },
    { href: "/cart", label: "Bag", icon: ShoppingBag, active: pathname === "/cart" },
  ];
  return (
    <nav
      aria-label="Quick links"
      className="no-print border-border bg-background/97 pb-safe fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {tabs.map(({ href, label, icon: Icon, active }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[0.7rem] font-medium",
                active ? "text-primary" : "text-muted",
              )}
            >
              <Icon className="size-[1.35rem]" strokeWidth={active ? 2 : 1.6} aria-hidden />
              {label}
              {label === "Bag" && hydrated && count > 0 && (
                <span className="bg-primary text-primary-foreground absolute top-1.5 left-[calc(50%+6px)] min-w-[1.1rem] rounded-full px-1 text-center text-[0.65rem] leading-[1.1rem] font-semibold">
                  {count}
                  <span className="sr-only"> items in bag</span>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
