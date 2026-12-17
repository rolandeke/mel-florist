import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Notice } from "@/components/ui/misc";
import { getEnv } from "@/config/env";
import { RegisterForm } from "@/features/auth/register-form";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Create an account",
  robots: { index: false, follow: false },
};

export default async function RegisterPage() {
  if (await getSession()) redirect("/account");
  const demo = getEnv().isDemo;
  return (
    <>
      <h1 className="text-title mb-1 text-center">Create an account</h1>
      <p className="text-muted mb-6 text-center text-sm">
        Optional — keep your orders and details in one place.
      </p>
      {demo ? (
        <>
          <Notice tone="warning" className="mb-5">
            Demonstration: accounts created here are fictional and are erased when the demo is
            reset. Please do not use a real password.
          </Notice>
          <RegisterForm />
        </>
      ) : (
        <Notice>
          Account registration is not open yet. You can order as a guest and follow your order with
          your private tracking link.
        </Notice>
      )}
      <p className="mt-6 text-center text-[0.95rem]">
        Already registered?{" "}
        <Link href="/login" className="text-primary underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </>
  );
}
