"use client";

/**
 * Where the person is browsing (the location filter at the top of Home): All of Lagos, a side, or one
 * area. Kept in localStorage so it works for guests too, separate from the account's home side
 * (rule 13: a side and an area, never coordinates). `null` means not chosen yet: Home then uses the
 * account's home side, or All of Lagos.
 */
import { useSyncExternalStore } from "react";
import type { Side } from "@/lib/api/types";

export interface Where {
  side?: Side;
  area?: string;
}

const KEY = "xiventa_where";
const listeners = new Set<() => void>();
let cache: { raw: string | null; value: Where | null } = { raw: null, value: null };

function snapshot(): Where | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {}
  if (raw !== cache.raw) {
    let value: Where | null = null;
    try {
      value = raw ? (JSON.parse(raw) as Where) : null;
    } catch {}
    cache = { raw, value };
  }
  return cache.value;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => e.key === KEY && fn();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export function setWhere(w: Where) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ side: w.side, area: w.side ? w.area : undefined }));
  } catch {}
  listeners.forEach((fn) => fn());
}

/** The chosen location, `null` if none chosen yet, `undefined` while rendering on the server. */
export function useWhere(): Where | null | undefined {
  return useSyncExternalStore(subscribe, snapshot, () => undefined);
}

export const whereLabel = (w: Where) => w.area ?? w.side ?? "All of Lagos";
