"use client";

import { useEffect, useRef, useState } from "react";
import { quoteAction } from "@/features/checkout/actions";
import type { Quote } from "@/features/checkout/quote";
import type { CartLine } from "@/features/checkout/schema";
import { useCartStore } from "./store";

interface Options {
  fulfilment?: "collection" | "delivery";
  zoneSlug?: string | null;
  express?: boolean;
  date?: string | null;
  enabled?: boolean;
}

/** Server-priced view of the bag. The figures shown always come from the server quote. */
export function useQuote(lines: CartLine[], opts: Options = {}) {
  const promoCode = useCartStore((s) => s.promoCode);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const seq = useRef(0);
  const key = JSON.stringify([
    lines,
    promoCode,
    opts.fulfilment,
    opts.zoneSlug,
    opts.express,
    opts.date,
  ]);
  const enabled = opts.enabled ?? true;

  useEffect(() => {
    if (!enabled || lines.length === 0) return;
    const mine = ++seq.current;
    const t = setTimeout(() => {
      setLoading(true);
      quoteAction({
        lines,
        promoCode,
        fulfilment: opts.fulfilment ?? "collection",
        zoneSlug: opts.zoneSlug ?? null,
        express: opts.express ?? false,
        date: opts.date ?? null,
      })
        .then((q) => {
          if (mine !== seq.current) return;
          setQuote(q);
          setError(!q);
        })
        .catch(() => mine === seq.current && setError(true))
        .finally(() => mine === seq.current && setLoading(false));
    }, 180);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled]);

  return { quote: lines.length ? quote : null, loading, error };
}
