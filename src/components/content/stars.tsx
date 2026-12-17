import { Star } from "lucide-react";

export function Stars({ rating }: { rating: number }) {
  return (
    <p className="text-accent flex gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={i < rating ? "size-4 fill-current" : "text-border-strong size-4"}
          aria-hidden
        />
      ))}
    </p>
  );
}
