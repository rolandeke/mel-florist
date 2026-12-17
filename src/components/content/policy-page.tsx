import Link from "next/link";
import { Notice } from "@/components/ui/misc";
import { PageIntro } from "./page-intro";

export interface PolicySection {
  id: string;
  title: string;
  body: React.ReactNode;
}

const OTHER_POLICIES = [
  { href: "/privacy", label: "Privacy policy" },
  { href: "/terms", label: "Terms of use" },
  { href: "/refund-policy", label: "Cancellations and refunds" },
  { href: "/delivery-information", label: "Delivery information" },
];

/** Long-form policy layout: reading measure of ~65ch, contents list, visible draft notice. */
export function PolicyPage({
  title,
  lede,
  path,
  sections,
}: {
  title: React.ReactNode;
  lede: string;
  /** This page's own path, left out of the "related" list. */
  path: string;
  sections: PolicySection[];
}) {
  return (
    <>
      <PageIntro eyebrow="Policies" title={title} lede={lede} />
      <div className="container-page grid gap-x-16 gap-y-10 pb-20 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:pb-28">
        <nav aria-label="On this page" className="lg:sticky lg:top-28 lg:self-start">
          <h2 className="eyebrow mb-3">On this page</h2>
          <ol className="border-border border-l">
            {sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="text-foreground/80 hover:border-primary hover:text-primary -ml-px flex min-h-11 items-center border-l border-transparent py-1 pl-4 text-[0.95rem]"
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="max-w-[65ch]">
          <Notice tone="warning" title="Draft — to be reviewed by the business owner before launch">
            This page describes how the website currently works. It has not yet been reviewed or
            approved by the business and is not legal advice.
          </Notice>
          {sections.map((s) => (
            <section
              key={s.id}
              aria-labelledby={s.id}
              className="border-border text-foreground/90 [&_a]:text-primary mt-10 border-t pt-8 leading-[1.75] [&_a]:underline [&_a]:underline-offset-4 [&_li]:mt-2 [&_p+p]:mt-4 [&_p+ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5 [&_ul+p]:mt-4"
            >
              <h2 id={s.id} className="text-title mb-4 scroll-mt-28">
                {s.title}
              </h2>
              {s.body}
            </section>
          ))}
          <aside aria-labelledby="related-policies" className="border-border mt-12 border-t pt-8">
            <h2 id="related-policies" className="eyebrow mb-2">
              Related
            </h2>
            <ul className="flex flex-wrap gap-x-8">
              {OTHER_POLICIES.filter((p) => p.href !== path).map((p) => (
                <li key={p.href}>
                  <Link href={p.href} className="link-underline">
                    {p.label}
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
    </>
  );
}
