import type { Metadata } from "next";
import { ADMIN_NAV } from "@/components/admin/nav";
import { AdminShell } from "@/components/admin/shell";
import { getEnv } from "@/config/env";
import { logoutAction } from "@/features/auth/actions";
import { sweepExpiredOrders } from "@/features/orders/services/transitions";
import { can } from "@/lib/auth/permissions";
import { requireAdminPage } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: { default: "Shop manager", template: "%s · Shop manager" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/** Every admin page sits behind this guard; each page and action also checks its own permission. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdminPage();
  // Keeps "awaiting payment" counts and held stock honest without a scheduler.
  await sweepExpiredOrders();
  const demo = getEnv().isDemo;
  const nav = ADMIN_NAV.map((g) => ({
    ...g,
    items: g.items.filter((i) => can(session.role, i.permission) && (!i.demoOnly || demo)),
  })).filter((g) => g.items.length);
  return (
    <AdminShell
      nav={nav}
      user={{ name: session.name, role: session.role }}
      demo={demo}
      logout={logoutAction}
    >
      {children}
    </AdminShell>
  );
}
