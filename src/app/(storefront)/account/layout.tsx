import type { Metadata } from "next";
import Link from "next/link";
import { logoutAction } from "@/features/auth/actions";
import { requireCustomer } from "@/features/account/queries";

export const metadata: Metadata = {
  title: { default: "Your account", template: "%s · Your account" },
  robots: { index: false, follow: false },
};

const LINKS = [
  { href: "/account", label: "Overview" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/favourites", label: "Favourites" },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/profile", label: "Details" },
];

/** First name with a full stop; a name that starts with an initial ("K. Sesay") is used whole. */
function greetingName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first.replace(/\./g, "").length > 1
    ? `${first}.`
    : `${name.trim()}.`.replace(/\.\.$/, ".");
}

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const { customer } = await requireCustomer();
  return (
    <div className="container-page py-8 lg:py-14">
      <p className="eyebrow mb-2">Your account</p>
      <p className="font-display text-wine text-3xl italic">Hello, {greetingName(customer.name)}</p>
      <nav
        aria-label="Account"
        className="no-scrollbar border-border -mx-4 mt-5 flex gap-1 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0"
      >
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="hover:text-primary flex min-h-11 shrink-0 items-center px-3 text-[0.95rem]"
          >
            {l.label}
          </Link>
        ))}
        <form action={logoutAction} className="ml-auto shrink-0">
          <button
            type="submit"
            className="text-primary min-h-11 px-3 text-[0.95rem] underline underline-offset-4"
          >
            Sign out
          </button>
        </form>
      </nav>
      <div className="pt-8">{children}</div>
    </div>
  );
}
