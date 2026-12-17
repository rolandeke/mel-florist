import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getEnv } from "@/config/env";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/db/seeds/people";
import { LoginForm } from "@/features/auth/login-form";
import { isStaffRole } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect(isStaffRole(session.role) ? "/admin" : "/account");
  const demo = getEnv().isDemo;
  return (
    <>
      <h1 className="text-title mb-1 text-center">Welcome back</h1>
      <p className="text-muted mb-6 text-center text-sm">
        Sign in to see your orders. You never need an account to order or to track with your private
        link.
      </p>
      <LoginForm
        area="customer"
        demoPassword={demo ? DEMO_PASSWORD : undefined}
        demoAccounts={
          demo
            ? DEMO_ACCOUNTS.filter((a) => a.role === "customer").map((a) => ({
                label: "Demo customer",
                email: a.email,
              }))
            : undefined
        }
      />
      <p className="mt-6 text-center text-[0.95rem]">
        New here?{" "}
        <Link href="/register" className="text-primary underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </>
  );
}
