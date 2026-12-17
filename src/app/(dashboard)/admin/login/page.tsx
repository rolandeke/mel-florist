import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { getEnv } from "@/config/env";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/db/seeds/people";
import { LoginForm } from "@/features/auth/login-form";
import { isStaffRole } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Shop manager sign in",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const session = await getSession();
  if (session && isStaffRole(session.role)) redirect("/admin");
  const demo = getEnv().isDemo;
  return (
    <main className="bg-ivory-deep flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="border-border bg-surface w-full max-w-md rounded-lg border p-7 sm:p-10">
        <Link href="/" className="mx-auto mb-6 block w-fit">
          <Logo variant="admin" />
          {/* Named from the visible wordmark so speech users can say what they see (WCAG 2.5.3). */}
          <span className="sr-only"> — back to the shop</span>
        </Link>
        <h1 className="text-title mb-1 text-center">Shop manager</h1>
        <p className="text-muted mb-6 text-center text-sm">
          Sign in to manage orders, products and settings.
        </p>
        <LoginForm
          area="admin"
          demoPassword={demo ? DEMO_PASSWORD : undefined}
          demoAccounts={
            demo
              ? DEMO_ACCOUNTS.filter((a) => a.role !== "customer").map((a) => ({
                  label: a.role === "owner" ? "Owner" : "Staff",
                  email: a.email,
                }))
              : undefined
          }
        />
      </div>
    </main>
  );
}
