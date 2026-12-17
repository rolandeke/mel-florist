"use client";

import { useEffect, useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CardInput, CartLine } from "@/features/checkout/schema";

type Line = CartLine;
/** Lines are stored without their greeting card; card text lives in sessionStorage only. */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type StoredLine = DistributiveOmit<Line, "card">;

interface CartState {
  lines: StoredLine[];
  saved: StoredLine[];
  promoCode: string | null;
  drawerOpen: boolean;
  add: (line: Line) => void;
  update: (id: string, patch: Partial<StoredLine>) => void;
  setQuantity: (id: string, quantity: number) => void;
  remove: (id: string) => void;
  saveForLater: (id: string) => void;
  moveToBag: (id: string) => void;
  removeSaved: (id: string) => void;
  setPromo: (code: string | null) => void;
  setDrawer: (open: boolean) => void;
  clear: () => void;
}

interface CardState {
  cards: Record<string, CardInput>;
  setCard: (id: string, card: CardInput | null) => void;
  clear: () => void;
}

const signature = (l: StoredLine): string =>
  l.kind === "product"
    ? JSON.stringify([
        l.productSlug,
        l.variantId,
        l.wrap ?? null,
        l.ribbon ?? null,
        [...(l.extras ?? [])].sort((a, b) => a.slug.localeCompare(b.slug)),
        l.notes ?? null,
      ])
    : `custom:${l.id}`;

export const useCardStore = create<CardState>()(
  persist(
    (set) => ({
      cards: {},
      setCard: (id, card) =>
        set((s) => {
          const cards = { ...s.cards };
          if (card) cards[id] = card;
          else delete cards[id];
          return { cards };
        }),
      clear: () => set({ cards: {} }),
    }),
    { name: "mels-cards", storage: createJSONStorage(() => sessionStorage), skipHydration: true },
  ),
);

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      saved: [],
      promoCode: null,
      drawerOpen: false,
      add: (line) => {
        const { card, ...stored } = line;
        const hasCard = Boolean(card);
        // Identical, card-less configurations merge; anything personalised stays its own line.
        const twin =
          !hasCard && stored.kind === "product"
            ? get().lines.find(
                (l) =>
                  l.kind === "product" &&
                  signature(l) === signature(stored) &&
                  !useCardStore.getState().cards[l.id],
              )
            : undefined;
        if (twin && twin.kind === "product" && stored.kind === "product") {
          set((s) => ({
            lines: s.lines.map((l) =>
              l.id === twin.id && l.kind === "product"
                ? { ...l, quantity: Math.min(l.quantity + stored.quantity, 10) }
                : l,
            ),
          }));
        } else {
          set((s) => ({ lines: [...s.lines, stored] }));
          if (card) useCardStore.getState().setCard(stored.id, card as CardInput);
        }
      },
      update: (id, patch) =>
        set((s) => ({
          lines: s.lines.map((l) => (l.id === id ? ({ ...l, ...patch } as StoredLine) : l)),
        })),
      setQuantity: (id, quantity) =>
        set((s) => ({
          lines: s.lines.map((l) =>
            l.id === id && l.kind === "product"
              ? { ...l, quantity: Math.max(1, Math.min(quantity, 10)) }
              : l,
          ),
        })),
      remove: (id) => {
        useCardStore.getState().setCard(id, null);
        set((s) => ({ lines: s.lines.filter((l) => l.id !== id) }));
      },
      saveForLater: (id) =>
        set((s) => {
          const line = s.lines.find((l) => l.id === id);
          return line
            ? { lines: s.lines.filter((l) => l.id !== id), saved: [...s.saved, line] }
            : s;
        }),
      moveToBag: (id) =>
        set((s) => {
          const line = s.saved.find((l) => l.id === id);
          return line
            ? { saved: s.saved.filter((l) => l.id !== id), lines: [...s.lines, line] }
            : s;
        }),
      removeSaved: (id) => set((s) => ({ saved: s.saved.filter((l) => l.id !== id) })),
      setPromo: (promoCode) => set({ promoCode }),
      setDrawer: (drawerOpen) => set({ drawerOpen }),
      clear: () => {
        useCardStore.getState().clear();
        set({ lines: [], promoCode: null });
      },
    }),
    {
      name: "mels-bag",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ lines: s.lines, saved: s.saved, promoCode: s.promoCode }),
      skipHydration: true,
    },
  ),
);

interface FavouriteState {
  slugs: string[];
  toggle: (slug: string) => void;
}
export const useFavourites = create<FavouriteState>()(
  persist(
    (set) => ({
      slugs: [],
      toggle: (slug) =>
        set((s) => ({
          slugs: s.slugs.includes(slug) ? s.slugs.filter((x) => x !== slug) : [...s.slugs, slug],
        })),
    }),
    {
      name: "mels-favourites",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);

let rehydrated = false;
const noopSubscribe = () => () => {};
/** False during SSR and hydration, true afterwards. Also rehydrates the persisted stores once. */
export function useHydrated(): boolean {
  useEffect(() => {
    if (rehydrated) return;
    rehydrated = true;
    void useCartStore.persist.rehydrate();
    void useCardStore.persist.rehydrate();
    void useFavourites.persist.rehydrate();
  }, []);
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** Bag lines with their session-only greeting cards re-attached. */
export function useBagLines(): Line[] {
  const lines = useCartStore((s) => s.lines);
  const cards = useCardStore((s) => s.cards);
  return lines.map((l) => ({ ...l, card: cards[l.id] ?? null }) as Line);
}

export const newLineId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `l${Date.now()}${Math.round(Math.random() * 1e6)}`;
