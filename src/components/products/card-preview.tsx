import { RoseMark } from "@/components/brand/rose-mark";
import { cn } from "@/lib/utils/cn";

interface CardPreviewProps {
  design: "classic" | "blush" | "botanical";
  recipientName: string;
  message: string;
  senderName: string;
  anonymous: boolean;
  className?: string;
}

/** A printed-card likeness: script names, serif message, soft paper. Purely presentational. */
export function CardPreview({
  design,
  recipientName,
  message,
  senderName,
  anonymous,
  className,
}: CardPreviewProps) {
  return (
    <figure
      className={cn(
        "paper relative mx-auto aspect-[7/5] w-full max-w-md overflow-hidden rounded-sm border border-[#eadfce] px-7 py-6 sm:px-9 sm:py-8",
        design === "blush" && "!bg-[linear-gradient(180deg,#fff6f6,#f8e3e6)]",
        className,
      )}
      aria-label="Greeting card preview"
    >
      {design === "botanical" && (
        <RoseMark className="text-primary/15 pointer-events-none absolute -right-5 -bottom-7 h-40 w-36" />
      )}
      <span
        className="border-accent/45 pointer-events-none absolute inset-2.5 rounded-[1px] border"
        aria-hidden
      />
      <div className="relative flex h-full flex-col">
        <p className="font-script text-primary text-[1.9rem] leading-none sm:text-4xl">
          {recipientName ? `Dear ${recipientName},` : "Dear …"}
        </p>
        <p className="font-display text-charcoal mt-3 flex-1 overflow-hidden text-[1.05rem] leading-snug whitespace-pre-line italic sm:text-xl">
          {message || "Your message will appear here."}
        </p>
        <p className="font-script text-primary text-right text-[1.7rem] leading-none sm:text-3xl">
          {anonymous ? "" : senderName ? `— ${senderName}` : ""}
        </p>
      </div>
      <figcaption className="sr-only">
        To {recipientName || "the recipient"}. {message}{" "}
        {anonymous ? "Unsigned." : `From ${senderName || "you"}.`}
      </figcaption>
    </figure>
  );
}
