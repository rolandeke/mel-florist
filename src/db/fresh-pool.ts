/**
 * Keeps a serverless instance from reusing database connections that died while it was paused.
 *
 * Vercel pauses an instance between requests. While paused, no timers run and nothing is read from
 * the network, so the connection pooler (or the network in between) can drop the idle connections
 * without the client noticing. After waking, a query written to such a socket gets no answer and
 * waits until the operating system gives up: tens of seconds to minutes, which is the "first visit
 * after a quiet spell hangs" problem.
 *
 * Checking one connection with a ping is not enough: a page runs several queries at once, and the
 * others can still be sent down dead sockets. So after `idleLimitMs` without use (measured by the
 * wall clock, which keeps moving while the instance is paused) the whole pool is retired and a new
 * one opened. A busy site keeps its pool; a quiet one pays one fresh connection on the next visit.
 */
export interface Pool<T> {
  value: Promise<T>;
  /** Closes the pool, letting queries already running finish for a short while. Never rejects. */
  retire: () => Promise<void>;
}

export interface PoolSlot<T> {
  pool?: Pool<T>;
  lastUsed?: number;
}

export function freshPool<T>(
  slot: PoolSlot<T>,
  open: () => Pool<T>,
  options: { now: number; idleLimitMs: number; onRetire?: (idleMs: number) => void },
): Promise<T> {
  const idleMs = slot.lastUsed === undefined ? 0 : options.now - slot.lastUsed;
  if (slot.pool && idleMs > options.idleLimitMs) {
    const old = slot.pool;
    slot.pool = undefined;
    options.onRetire?.(idleMs);
    // Not awaited: the visitor should not wait for old sockets to close.
    void old.retire();
  }
  slot.pool ??= open();
  slot.lastUsed = options.now;
  return slot.pool.value;
}
