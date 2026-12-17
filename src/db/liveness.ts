/**
 * Guards a pooled database connection against going stale while a serverless
 * instance is frozen between requests. Vercel pauses idle instances; while
 * paused, the pool's timers stop and the connection pooler can drop idle
 * connections without the client noticing. On waking, queries sent down a dead
 * socket hang until the network gives up (observed: 30–90 s or more).
 *
 * Supabase's documented mitigation is a liveness preflight: after a quiet
 * spell, race a trivial query against a short timeout and reconnect if it does
 * not answer. The check runs only after `staleAfterMs` of inactivity, so busy
 * periods pay nothing; concurrent requests share one check.
 */

export interface LiveHandle<T> {
  promise?: Promise<T>;
  /** Present only for network connections; the embedded database is never checked. */
  ping?: () => Promise<unknown>;
  close?: () => Promise<void>;
  lastUsed?: number;
  checking?: Promise<T>;
}

export interface LivenessOptions {
  staleAfterMs: number;
  timeoutMs: number;
  now: number;
  onStale?: () => void;
}

/** True when `ping` answers within `timeoutMs`; never rejects. */
export async function answersWithin(ping: () => Promise<unknown>, timeoutMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs);
  });
  try {
    return await Promise.race([
      ping().then(
        () => true,
        () => false,
      ),
      timeout,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Returns the handle's value, first checking a connection that has been idle
 * for `staleAfterMs` and replacing it via `reopen` if it does not answer.
 */
export async function checkedConnection<T>(
  handle: LiveHandle<T>,
  reopen: () => Promise<T>,
  options: LivenessOptions,
): Promise<T> {
  const current = handle.promise ?? reopen();
  const value = await current;
  if (!handle.ping) return value;

  const idleFor = handle.lastUsed === undefined ? 0 : options.now - handle.lastUsed;
  handle.lastUsed = options.now;
  if (handle.checking) return handle.checking;
  if (idleFor < options.staleAfterMs) return value;

  const ping = handle.ping;
  handle.checking = (async () => {
    if (await answersWithin(ping, options.timeoutMs)) return value;
    options.onStale?.();
    const close = handle.close;
    handle.promise = undefined;
    handle.ping = undefined;
    handle.close = undefined;
    // Drop the dead sockets without waiting on them.
    void close?.().catch(() => {});
    return reopen();
  })().finally(() => {
    handle.checking = undefined;
  });
  return handle.checking;
}
