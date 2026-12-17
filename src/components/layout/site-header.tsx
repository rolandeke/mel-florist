"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DropdownMenu } from "radix-ui";
import { ChevronDown, Heart, Menu, Search, ShoppingBag, UserRound } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Sheet } from "@/components/ui/sheet";
import { useCartStore, useFavourites, useHydrated } from "@/features/cart/store";
import { cn } from "@/lib/utils/cn";
import { SHOP_LINKS } from "./nav";

interface HeaderProps {
  occasions: { slug: string; name: string }[];
  signedIn: boolean;
}

const linkClass =
  "inline-flex min-h-11 items-center gap-1 rounded-md px-2.5 text-[0.95rem] text-foreground transition-colors hover:text-primary xl:px-3.5";

function NavDropdown({
  label,
  active,
  children,
}: {
  label: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        className={cn(linkClass, "group data-[state=open]:text-primary", active && "text-primary")}
      >
        {label}
        <ChevronDown
          className="size-4 transition-transform duration-200 group-data-[state=open]:rotate-180"
          aria-hidden
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={10}
          className="border-border bg-surface shadow-soft z-50 min-w-64 rounded-md border p-2 data-[state=open]:animate-[fade-in_.16s_ease-out]"
        >
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function MenuLink({ href, label, note }: { href: string; label: string; note?: string }) {
  return (
    <DropdownMenu.Item asChild>
      <Link
        href={href}
        className="data-[highlighted]:bg-blush-soft flex min-h-11 flex-col justify-center rounded-sm px-3 py-2 outline-none"
      >
        <span className="font-display text-wine text-lg leading-tight">{label}</span>
        {note && <span className="text-muted text-xs">{note}</span>}
      </Link>
    </DropdownMenu.Item>
  );
}

export function SiteHeader({ occasions, signedIn }: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const hydrated = useHydrated();
  const count = useCartStore((s) =>
    s.lines.reduce((n, l) => n + (l.kind === "product" ? l.quantity : 1), 0),
  );
  const favourites = useFavourites((s) => s.slugs.length);
  const openBag = useCartStore((s) => s.setDrawer);
  const [compact, setCompact] = useState(false);
  // Overlays are tied to the path they were opened on, so navigating closes them.
  const [overlay, setOverlay] = useState<{ kind: "menu" | "search"; path: string } | null>(null);
  const menuOpen = overlay?.kind === "menu" && overlay.path === pathname;
  const searchOpen = overlay?.kind === "search" && overlay.path === pathname;
  const setMenuOpen = (open: boolean) => setOverlay(open ? { kind: "menu", path: pathname } : null);
  const setSearchOpen = (open: boolean) =>
    setOverlay(open ? { kind: "search", path: pathname } : null);

  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 24);
    const raf = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const bagCount = hydrated ? count : 0;
  const favCount = hydrated ? favourites : 0;
  const iconBtn =
    "relative flex size-11 items-center justify-center rounded-full text-wine transition-colors hover:bg-blush-soft";
  const is = (p: string) => pathname === p || pathname.startsWith(`${p}/`);

  return (
    <header
      className={cn(
        "bg-background/95 sticky top-0 z-40 border-b backdrop-blur-md transition-[border-color,box-shadow] duration-300",
        compact
          ? "border-border shadow-[0_6px_24px_-18px_rgb(76_16_32/0.5)]"
          : "border-transparent",
      )}
    >
      <div
        className={cn(
          "container-page flex items-center justify-between gap-3 transition-[height] duration-300",
          compact ? "h-[60px]" : "h-[68px] lg:h-[84px]",
        )}
      >
        <button
          type="button"
          className={cn(iconBtn, "-ml-2 lg:hidden")}
          aria-label="Open menu"
          onClick={() => setMenuOpen(true)}
        >
          <Menu className="size-6" aria-hidden />
        </button>

        <Link href="/" className="shrink-0 rounded-md">
          <Logo variant="mobile" className="lg:hidden" />
          <Logo
            variant="desktop"
            withLocator
            className={cn(
              "hidden origin-left transition-transform duration-300 lg:inline-flex",
              compact && "scale-[0.88]",
            )}
          />
          {/* Named from the visible wordmark so speech users can say what they see (WCAG 2.5.3). */}
          <span className="sr-only"> — home</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center lg:flex">
          <NavDropdown label="Shop" active={is("/shop")}>
            {SHOP_LINKS.map((l) => (
              <MenuLink key={l.href} {...l} />
            ))}
          </NavDropdown>
          <NavDropdown label="Occasions" active={is("/occasions")}>
            <div className="grid grid-cols-2 gap-x-1">
              {occasions.map((o) => (
                <MenuLink key={o.slug} href={`/occasions/${o.slug}`} label={o.name} />
              ))}
            </div>
            <DropdownMenu.Separator className="bg-border my-1 h-px" />
            <MenuLink href="/occasions" label="All occasions" />
          </NavDropdown>
          <Link href="/create" className={cn(linkClass, is("/create") && "text-primary")}>
            Create Your Bouquet
          </Link>
          <Link href="/flowers" className={cn(linkClass, is("/flowers") && "text-primary")}>
            Flower Guide
          </Link>
          <Link
            href="/about"
            className={cn(linkClass, "hidden xl:inline-flex", is("/about") && "text-primary")}
          >
            Our Story
          </Link>
          <Link href="/track-order" className={cn(linkClass, is("/track-order") && "text-primary")}>
            Track Order
          </Link>
        </nav>

        <div className="flex items-center lg:gap-0.5">
          <button
            type="button"
            className={cn(iconBtn, "hidden sm:flex")}
            aria-label="Search bouquets"
            onClick={() => setSearchOpen(true)}
          >
            <Search className="size-[1.35rem]" aria-hidden />
          </button>
          <Link
            href={signedIn ? "/account" : "/login"}
            className={cn(iconBtn, "hidden lg:flex")}
            aria-label={signedIn ? "Your account" : "Sign in"}
          >
            <UserRound className="size-[1.35rem]" aria-hidden />
          </Link>
          <Link
            href="/favourites"
            className={cn(iconBtn, "hidden sm:flex")}
            aria-label={`Favourites${favCount ? ` (${favCount})` : ""}`}
          >
            <Heart className="size-[1.35rem]" aria-hidden />
            {favCount > 0 && (
              <span
                className="bg-primary absolute top-1.5 right-1.5 size-2 rounded-full"
                aria-hidden
              />
            )}
          </Link>
          <button
            type="button"
            className={cn(iconBtn, "-mr-2")}
            aria-label={`Shopping bag, ${bagCount} ${bagCount === 1 ? "item" : "items"}`}
            onClick={() => openBag(true)}
          >
            <ShoppingBag className="size-[1.35rem]" aria-hidden />
            {bagCount > 0 && (
              <span
                className="bg-primary text-primary-foreground absolute top-1 right-0.5 flex min-w-[1.15rem] items-center justify-center rounded-full px-1 text-[0.68rem] leading-[1.15rem] font-semibold"
                aria-hidden
              >
                {bagCount}
              </span>
            )}
          </button>
        </div>
      </div>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen} title="Menu" side="left">
        <nav aria-label="Mobile" className="flex flex-col">
          <form
            role="search"
            className="mb-4"
            onSubmit={(e) => {
              e.preventDefault();
              const q = new FormData(e.currentTarget).get("q")?.toString().trim();
              router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
            }}
          >
            <label htmlFor="m-search" className="sr-only">
              Search bouquets
            </label>
            <div className="relative">
              <Search
                className="text-muted pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2"
                aria-hidden
              />
              <input
                id="m-search"
                name="q"
                type="search"
                placeholder="Search bouquets"
                className="field-input pl-10"
              />
            </div>
          </form>
          {[
            ["/shop", "Shop all bouquets"],
            ["/occasions", "Shop by occasion"],
            ["/help-me-choose", "Help me choose"],
            ["/create", "Create your bouquet"],
            ["/flowers", "Flower guide"],
            ["/journal", "The Flower Journal"],
            ["/about", "Our story"],
            ["/track-order", "Track an order"],
            ["/favourites", "Favourites"],
            [signedIn ? "/account" : "/login", signedIn ? "Your account" : "Sign in"],
            ["/contact", "Visit & contact"],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href!}
              className="border-border font-display text-wine flex min-h-12 items-center border-b text-[1.35rem]"
            >
              {label}
            </Link>
          ))}
        </nav>
      </Sheet>

      <Sheet open={searchOpen} onOpenChange={setSearchOpen} title="Search" side="center">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const q = new FormData(e.currentTarget).get("q")?.toString().trim();
            router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
            setSearchOpen(false);
          }}
          className="flex flex-col gap-4 sm:flex-row"
        >
          <label htmlFor="d-search" className="sr-only">
            Search bouquets
          </label>
          <input
            id="d-search"
            name="q"
            type="search"
            autoFocus
            placeholder="Try “red roses”, “birthday” or “lilies”"
            className="field-input flex-1"
          />
          <button
            type="submit"
            className="bg-primary text-primary-foreground hover:bg-primary-hover min-h-12 rounded-md px-6 font-medium"
          >
            Search
          </button>
        </form>
      </Sheet>
    </header>
  );
}
