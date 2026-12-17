import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="bg-ivory-deep flex min-h-dvh flex-col items-center px-4 py-10">
      <Link href="/" className="mb-8">
        <Logo variant="mobile" />
        {/* Named from the visible wordmark so speech users can say what they see (WCAG 2.5.3). */}
        <span className="sr-only"> — back to the shop</span>
      </Link>
      <div className="border-border bg-surface w-full max-w-md rounded-lg border p-7 sm:p-10">
        {children}
      </div>
      <p className="text-muted mt-6 text-sm">
        <Link href="/" className="underline underline-offset-4">
          Back to the shop
        </Link>
      </p>
    </main>
  );
}
