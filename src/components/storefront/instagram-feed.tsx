import { ArrowUpRight } from "lucide-react";
import { SectionHeading } from "@/components/ui/misc";
import type { InstagramFeed } from "@/features/instagram/service";

const altFor = (caption: string | null) => {
  const text = caption?.replace(/\s+/g, " ").trim();
  if (!text) return "Instagram post from Mels’ Florist";
  return `Instagram post: ${text.length > 120 ? `${text.slice(0, 117)}…` : text}`;
};

/** The shop's latest Instagram posts; each tile opens the post on Instagram. */
export function InstagramFeedSection({ feed }: { feed: InstagramFeed }) {
  if (feed.posts.length === 0) return null;
  const profile = feed.username ? `https://www.instagram.com/${feed.username}/` : null;
  return (
    <section aria-labelledby="instagram-heading" className="container-page py-16 lg:py-24">
      <SectionHeading
        eyebrow="On Instagram"
        title={<span id="instagram-heading">Fresh from the studio.</span>}
        action={
          profile ? (
            <a
              href={profile}
              target="_blank"
              rel="noopener noreferrer"
              className="link-underline inline-flex min-h-11 items-center gap-1"
            >
              Follow @{feed.username}
              <ArrowUpRight className="size-4" aria-hidden />
              <span className="sr-only">(opens Instagram in a new tab)</span>
            </a>
          ) : undefined
        }
      />
      <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-6">
        {feed.posts.map((p) => (
          <li key={p.id}>
            <a
              href={p.permalink}
              target="_blank"
              rel="noopener noreferrer"
              className="group border-border block overflow-hidden rounded-md border"
            >
              {/* Served by the shop itself; already sized and compressed. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/instagram/${p.id}`}
                alt={altFor(p.caption)}
                width={640}
                height={640}
                loading="lazy"
                decoding="async"
                className="aspect-square w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
              <span className="sr-only">(opens Instagram in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
