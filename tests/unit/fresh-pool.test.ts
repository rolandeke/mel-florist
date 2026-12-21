import { describe, expect, it, vi } from "vitest";
import { freshPool, type Pool, type PoolSlot } from "@/db/fresh-pool";

function opener() {
  const pools: { pool: Pool<string>; retired: boolean }[] = [];
  const open = () => {
    const entry = {
      retired: false,
      pool: {
        value: Promise.resolve(`pool-${pools.length + 1}`),
        retire: async () => {
          entry.retired = true;
        },
      },
    };
    pools.push(entry);
    return entry.pool;
  };
  return { pools, open };
}

describe("freshPool", () => {
  const LIMIT = 30_000;

  it("opens one pool and keeps using it while the site is busy", async () => {
    const slot: PoolSlot<string> = {};
    const { pools, open } = opener();
    for (const now of [0, 10_000, 25_000, 50_000, 75_000])
      expect(await freshPool(slot, open, { now, idleLimitMs: LIMIT })).toBe("pool-1");
    expect(pools).toHaveLength(1);
  });

  it("replaces the whole pool after a quiet spell, retiring the old one", async () => {
    const slot: PoolSlot<string> = {};
    const { pools, open } = opener();
    const onRetire = vi.fn();
    await freshPool(slot, open, { now: 0, idleLimitMs: LIMIT });
    // Ten minutes paused: the wall clock moved on even though no timers ran.
    expect(await freshPool(slot, open, { now: 600_000, idleLimitMs: LIMIT, onRetire })).toBe(
      "pool-2",
    );
    expect(pools.map((p) => p.retired)).toEqual([true, false]);
    expect(onRetire).toHaveBeenCalledWith(600_000);
  });

  it("does not replace the pool at exactly the limit", async () => {
    const slot: PoolSlot<string> = {};
    const { pools, open } = opener();
    await freshPool(slot, open, { now: 0, idleLimitMs: LIMIT });
    await freshPool(slot, open, { now: LIMIT, idleLimitMs: LIMIT });
    expect(pools).toHaveLength(1);
  });

  it("shares the new pool between requests that arrive together after the quiet spell", async () => {
    const slot: PoolSlot<string> = {};
    const { pools, open } = opener();
    await freshPool(slot, open, { now: 0, idleLimitMs: LIMIT });
    const [a, b] = await Promise.all([
      freshPool(slot, open, { now: 600_000, idleLimitMs: LIMIT }),
      freshPool(slot, open, { now: 600_001, idleLimitMs: LIMIT }),
    ]);
    expect([a, b]).toEqual(["pool-2", "pool-2"]);
    expect(pools).toHaveLength(2);
  });

  it("opens a pool again after one was dropped because it failed", async () => {
    const slot: PoolSlot<string> = {};
    const { pools, open } = opener();
    await freshPool(slot, open, { now: 0, idleLimitMs: LIMIT });
    slot.pool = undefined;
    expect(await freshPool(slot, open, { now: 1_000, idleLimitMs: LIMIT })).toBe("pool-2");
    expect(pools).toHaveLength(2);
  });
});
