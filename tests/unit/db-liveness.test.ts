import { describe, expect, it, vi } from "vitest";
import { answersWithin, checkedConnection, type LiveHandle } from "@/db/liveness";

const never = () => new Promise<never>(() => {});
const opts = (now: number) => ({ staleAfterMs: 5_000, timeoutMs: 20, now });

function hosted(name: string, ping: () => Promise<unknown>) {
  const close = vi.fn(async () => {});
  const handle: LiveHandle<string> = { promise: Promise.resolve(name), ping, close };
  return { handle, close };
}

describe("database connection liveness", () => {
  it("does not check a connection that was used recently", async () => {
    const ping = vi.fn(async () => 1);
    const { handle } = hosted("first", ping);
    const reopen = vi.fn(async () => "second");
    expect(await checkedConnection(handle, reopen, opts(1_000))).toBe("first");
    expect(await checkedConnection(handle, reopen, opts(4_000))).toBe("first");
    expect(ping).not.toHaveBeenCalled();
    expect(reopen).not.toHaveBeenCalled();
  });

  it("checks after a quiet spell and keeps a connection that answers", async () => {
    const ping = vi.fn(async () => 1);
    const { handle, close } = hosted("first", ping);
    const reopen = vi.fn(async () => "second");
    await checkedConnection(handle, reopen, opts(0));
    expect(await checkedConnection(handle, reopen, opts(60_000))).toBe("first");
    expect(ping).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
    expect(reopen).not.toHaveBeenCalled();
  });

  it("reconnects when a stale connection hangs, instead of waiting on it", async () => {
    const { handle, close } = hosted("dead", never);
    const onStale = vi.fn();
    const reopen = vi.fn(async () => {
      handle.promise = Promise.resolve("fresh");
      return "fresh";
    });
    await checkedConnection(handle, reopen, opts(0));
    const started = Date.now();
    const value = await checkedConnection(handle, reopen, { ...opts(600_000), onStale });
    expect(value).toBe("fresh");
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(close).toHaveBeenCalledTimes(1);
    expect(onStale).toHaveBeenCalledTimes(1);
    expect(handle.ping).toBeUndefined();
  });

  it("reconnects when the check fails outright", async () => {
    const { handle } = hosted("broken", async () => {
      throw new Error("CONNECTION_CLOSED");
    });
    const reopen = vi.fn(async () => "fresh");
    await checkedConnection(handle, reopen, opts(0));
    expect(await checkedConnection(handle, reopen, opts(10_000))).toBe("fresh");
  });

  it("lets requests arriving together share one check and one reconnection", async () => {
    const { handle } = hosted("dead", never);
    const reopen = vi.fn(async () => "fresh");
    await checkedConnection(handle, reopen, opts(0));
    const results = await Promise.all([
      checkedConnection(handle, reopen, opts(60_000)),
      checkedConnection(handle, reopen, opts(60_001)),
      checkedConnection(handle, reopen, opts(60_002)),
    ]);
    expect(results).toEqual(["fresh", "fresh", "fresh"]);
    expect(reopen).toHaveBeenCalledTimes(1);
  });

  it("never checks the embedded database", async () => {
    const handle: LiveHandle<string> = { promise: Promise.resolve("embedded") };
    const reopen = vi.fn(async () => "other");
    await checkedConnection(handle, reopen, opts(0));
    expect(await checkedConnection(handle, reopen, opts(10_000_000))).toBe("embedded");
    expect(reopen).not.toHaveBeenCalled();
  });

  it("opens a connection when none exists yet", async () => {
    const handle: LiveHandle<string> = {};
    const reopen = vi.fn(async () => "opened");
    expect(await checkedConnection(handle, reopen, opts(0))).toBe("opened");
  });

  it("times out a ping that never answers", async () => {
    expect(await answersWithin(never, 10)).toBe(false);
    expect(await answersWithin(async () => 1, 10)).toBe(true);
  });
});
