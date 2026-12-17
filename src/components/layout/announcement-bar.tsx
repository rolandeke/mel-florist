import Link from "next/link";

interface Announcement {
  id: string;
  message: string;
  linkUrl: string | null;
  linkLabel: string | null;
}

export function AnnouncementBar({ items, demo }: { items: Announcement[]; demo: boolean }) {
  const first = items[0];
  if (!first && !demo) return null;
  return (
    <div className="no-print bg-wine text-ivory">
      <div className="container-page flex min-h-9 items-center justify-center gap-3 py-1.5 text-center text-[0.8rem] tracking-wide">
        {demo && (
          <span
            className="border-accent/70 text-accent shrink-0 rounded-full border px-2 py-px text-[0.65rem] font-semibold tracking-[0.18em] uppercase"
            title="Demonstration mode: no real payments or messages"
          >
            Demo
          </span>
        )}
        {first && (
          <p>
            {first.message}
            {first.linkUrl && first.linkLabel && (
              <>
                {" · "}
                <Link
                  href={first.linkUrl}
                  className="underline underline-offset-4 hover:text-white"
                >
                  {first.linkLabel}
                </Link>
              </>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
