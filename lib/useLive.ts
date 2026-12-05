"use client";

import { useEffect, useSyncExternalStore } from "react";
import { apiEnabled } from "@/lib/api/client";

/**
 * Load live API data in a client component, cached per key for the page session.
 * Returns `undefined` data while loading, when the API is off, or after an error, so the caller can keep
 * its sample data in those cases: `const live = useLive("home", loadHome); const featured = live.data?.featured ?? sample`.
 */
type Entry = { status: "loading" | "done" | "error"; data?: unknown; error?: Error };
const cache = new Map<string, Entry>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

function start(key: string, load: () => Promise<unknown>) {
  if (cache.has(key)) return;
  cache.set(key, { status: "loading" });
  emit();
  load().then(
    (data) => {
      cache.set(key, { status: "done", data });
      emit();
    },
    (error: Error) => {
      cache.set(key, { status: "error", error });
      emit();
      if (process.env.NODE_ENV !== "production") console.warn(`[xiventa-api] ${key} failed, showing sample data`, error);
    },
  );
}

export function useLive<T>(key: string | null, load: () => Promise<T>): { data: T | undefined; loading: boolean; error: Error | undefined; enabled: boolean } {
  const k = apiEnabled ? key : null;
  const entry = useSyncExternalStore(
    subscribe,
    () => (k ? cache.get(k) : undefined),
    () => undefined,
  );
  useEffect(() => {
    if (k) start(k, load);
    // `load` is expected to be stable for a given key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);
  return { data: entry?.status === "done" ? (entry.data as T) : undefined, loading: !!k && (!entry || entry.status === "loading"), error: entry?.error, enabled: !!k };
}

/** Forget cached data (after a change the person made), so the next render loads it again. */
export function invalidateLive(prefix: string) {
  for (const k of [...cache.keys()]) if (k.startsWith(prefix)) cache.delete(k);
  emit();
}
