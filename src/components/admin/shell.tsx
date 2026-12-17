"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  BookOpen,
  Boxes,
  ClipboardList,
  CreditCard,
  FlaskConical,
  Home,
  LogOut,
  Menu,
  MessageSquareQuote,
  Package,
  PenLine,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tag,
  Tags,
  Truck,
  Undo2,
  Users,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils/cn";
import type { AdminNavItem } from "./nav";

const ICONS: Record<AdminNavItem["icon"], typeof Home> = {
  home: Home,
  orders: ShoppingBag,
  products: Package,
  inventory: Boxes,
  customers: Users,
  reports: BarChart3,
  settings: Settings,
  payments: CreditCard,
  delivery: Truck,
  reviews: Star,
  journal: BookOpen,
  promo: Tag,
  requests: PenLine,
  audit: ShieldCheck,
  demo: FlaskConical,
  refund: Undo2,
  tags: Tags,
};
void ClipboardList;
void MessageSquareQuote;

interface ShellProps {
  nav: { group: string; items: AdminNavItem[] }[];
  user: { name: string; role: string };
  demo: boolean;
  logout: () => Promise<void>;
  children: React.ReactNode;
}

export function AdminShell({ nav, user, demo, logout, children }: ShellProps) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const isActive = (href: string) =>
    href === "/admin"
      ? pathname === "/admin"
      : pathname === href || pathname.startsWith(`${href}/`);

  const menu = (
    <nav aria-label="Shop manager" className="flex flex-col gap-5">
      {nav.map((g) => (
        <div key={g.group}>
          <p className="text-muted mb-1.5 px-3 text-[0.68rem] font-semibold tracking-[0.2em] uppercase">
            {g.group}
          </p>
          <ul>
            {g.items.map((item) => {
              const Icon = ICONS[item.icon];
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-md px-3 text-[0.95rem] transition-colors",
                      active
                        ? "bg-primary text-primary-foreground font-medium"
                        : "text-foreground hover:bg-blush-soft",
                    )}
                  >
                    <Icon className="size-[1.15rem] shrink-0" strokeWidth={1.6} aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const account = (
    <div className="border-border border-t pt-4">
      <p className="px-3 text-sm font-medium">{user.name}</p>
      <p className="text-muted px-3 text-xs capitalize">{user.role}</p>
      <form action={logout}>
        <button
          type="submit"
          className="hover:bg-blush-soft mt-2 flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-[0.95rem]"
        >
          <LogOut className="size-[1.15rem]" strokeWidth={1.6} aria-hidden /> Sign out
        </button>
      </form>
      <Link
        href="/"
        className="text-primary flex min-h-11 items-center px-3 text-sm underline underline-offset-4"
      >
        View the shop
      </Link>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[#fbf6f1] lg:grid lg:grid-cols-[250px_minmax(0,1fr)]">
      <a
        href="#admin-main"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-md focus:px-4 focus:py-3"
      >
        Skip to content
      </a>
      <aside className="no-print border-border bg-surface sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r px-3 py-6 lg:flex">
        <Link href="/admin" className="mx-auto">
          <Logo variant="admin" />
          <span className="sr-only"> — shop manager home</span>
        </Link>
        <div className="flex-1">{menu}</div>
        {account}
      </aside>

      <div className="min-w-0">
        <header className="no-print border-border bg-surface/95 sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setOpenPath(pathname)}
            className="text-wine -ml-2 flex size-11 items-center justify-center rounded-full"
            aria-label="Open menu"
          >
            <Menu className="size-6" aria-hidden />
          </button>
          <Link href="/admin">
            <Logo variant="mobile" />
            <span className="sr-only"> — shop manager home</span>
          </Link>
          <span className="w-9" aria-hidden />
        </header>
        {demo && (
          <p className="no-print border-accent/40 bg-warning-surface text-warning border-b px-4 py-1.5 text-center text-xs">
            Demonstration mode — fictional data, simulated payments, no real messages are sent.
          </p>
        )}
        <main
          id="admin-main"
          className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9"
        >
          {children}
        </main>
      </div>

      <Sheet
        open={open}
        onOpenChange={(o) => setOpenPath(o ? pathname : null)}
        title="Shop manager"
        side="left"
        footer={account}
      >
        {menu}
      </Sheet>
    </div>
  );
}
