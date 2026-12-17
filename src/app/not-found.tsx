import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

/** Root fallback for URLs outside every route group. Self-contained: no data, no shared chrome. */
export default function RootNotFound() {
  return (
    <main className="container-page flex min-h-dvh flex-col items-center justify-center py-16 text-center">
      <p className="eyebrow mb-4">Page not found</p>
      <h1 className="text-section max-w-[16ch]">
        We could not find <span className="display-italic">that page.</span>
      </h1>
      <p className="text-foreground/85 mt-5 max-w-md text-lg">
        The address may be mistyped or the page may have moved.
      </p>
      <Link
        href="/"
        className="bg-primary text-primary-foreground hover:bg-primary-hover mt-8 inline-flex min-h-12 items-center justify-center rounded-md px-6 font-medium tracking-wide transition-colors"
      >
        Go to the homepage
      </Link>
    </main>
  );
}
