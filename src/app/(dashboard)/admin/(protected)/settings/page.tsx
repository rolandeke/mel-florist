import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/ui";
import { can, type Permission } from "@/lib/auth/permissions";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Settings" };

const SECTIONS: { href: string; title: string; description: string; permission: Permission }[] = [
  {
    href: "/admin/settings/business",
    title: "Business and opening hours",
    description: "Shop name, contact details, directions, weekly hours and temporary closures.",
    permission: "settings.manage",
  },
  {
    href: "/admin/settings/payments",
    title: "Payments and deposits",
    description: "The minimum initial payment, balance rules and refund policy for new orders.",
    permission: "settings.payments",
  },
  {
    href: "/admin/settings/delivery",
    title: "Delivery and collection",
    description: "Delivery areas and fees, time slots, same-day cut-off and blocked dates.",
    permission: "settings.manage",
  },
  {
    href: "/admin/settings/notifications",
    title: "Notifications",
    description: "Which channels are used to update customers, and the recent message log.",
    permission: "settings.manage",
  },
  {
    href: "/admin/settings/appearance",
    title: "Appearance and announcements",
    description: "The announcement bar and what the storefront homepage shows.",
    permission: "settings.manage",
  },
  {
    href: "/admin/promotions",
    title: "Promo codes",
    description: "Seasonal and welcome discount codes.",
    permission: "promotions.manage",
  },
];

export default async function SettingsIndexPage() {
  const session = await requireAdminPage("settings.manage");
  const sections = SECTIONS.filter((x) => can(session.role, x.permission));
  const ownerOnlyHidden = !can(session.role, "settings.payments");
  return (
    <>
      <PageHeader title="Settings" description="How the shop presents itself and takes orders." />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {sections.map((x) => (
          <li key={x.href}>
            <Link
              href={x.href}
              className="border-border bg-surface hover:shadow-soft block h-full min-h-28 rounded-lg border p-5 transition-shadow"
            >
              <span className="font-display text-wine block text-2xl italic">{x.title}</span>
              <span className="text-muted mt-1 block text-[0.95rem]">{x.description}</span>
            </Link>
          </li>
        ))}
      </ul>
      {ownerOnlyHidden && (
        <p className="text-muted mt-6 text-sm">
          Payment and deposit settings can only be changed by the shop owner.
        </p>
      )}
    </>
  );
}
