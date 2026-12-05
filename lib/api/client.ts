/**
 * One client for the Xiventa Backend API. The base URL comes from NEXT_PUBLIC_API_URL
 * (e.g. https://xiventa-api.fly.dev). When it is not set the app keeps running on its sample data,
 * so pages can move over to the API one area at a time.
 */

import type { ErrorResponse } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
export const apiEnabled = API_URL !== "";
/** Same-origin path that next.config.ts rewrites to NEXT_PUBLIC_API_URL. */
export const PROXY_PATH = "/xv";

const TOKENS_KEY = "xiventa_tokens";
export interface Tokens {
  access_token: string;
  refresh_token: string;
  user_id: string;
}

export function getTokens(): Tokens | null {
  try {
    const raw = localStorage.getItem(TOKENS_KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}
export function setTokens(t: Tokens | null) {
  try {
    if (t) localStorage.setItem(TOKENS_KEY, JSON.stringify(t));
    else localStorage.removeItem(TOKENS_KEY);
  } catch {}
}

/** An API error with the HTTP status and the server's message (ErrorResponse.error). */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public requestId?: string,
    public body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Send the bearer token. Default true when a token exists. */
  auth?: boolean;
  /** Send an Idempotency-Key header (holds, checkout, host verification). Pass a stable key to retry safely. */
  idempotencyKey?: string | true;
  signal?: AbortSignal;
}

const uuid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

/** Called when the API says the session is no longer valid (401 on an authenticated call). */
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

/**
 * Development only: log sign in calls (and GET/PATCH /v1/me) with their status and body to the browser
 * console, tagged [xiventa-api]. Tokens are cut short so they are not left whole in the console.
 * Turn off with NEXT_PUBLIC_API_DEBUG=0.
 */
const DEBUG = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_API_DEBUG !== "0";
const LOGGED = /^\/v1\/(auth\/|me$)/;
const redact = (v: unknown): unknown => {
  if (!v || typeof v !== "object") return v;
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, /token/i.test(k) && typeof x === "string" ? `${x.slice(0, 12)}… (${x.length} chars)` : redact(x)]));
};
function debugLog(method: string, path: string, status: number, ms: number, request: unknown, response: unknown) {
  if (!DEBUG || !LOGGED.test(path)) return;
  const tag = `[xiventa-api] ${method} ${path} → ${status || "network error"} (${ms} ms)`;
  console.groupCollapsed(`%c${tag}`, `color:${status >= 200 && status < 300 ? "#067647" : "#C0231A"};font-weight:bold`);
  if (request !== undefined) console.log("request", redact(request));
  console.log("response", redact(response));
  console.groupEnd();
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  if (!apiEnabled) throw new ApiError(0, "The API is not configured (NEXT_PUBLIC_API_URL is empty).");
  // In the browser, calls go through this site's own /xv proxy (next.config.ts rewrites), so they work
  // from any address the site is opened at (localhost, 127.0.0.1, the Wi-Fi IP, another port) without
  // depending on the API's CORS list. On the server they go straight to the API.
  const url = typeof window === "undefined" ? new URL(API_URL + path) : new URL(PROXY_PATH + path, window.location.origin);
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));

  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  const tokens = opts.auth === false ? null : getTokens();
  if (tokens) headers.Authorization = `Bearer ${tokens.access_token}`;
  if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey === true ? uuid() : opts.idempotencyKey;

  const method = opts.method ?? "GET";
  const started = performance.now();
  let res: Response | undefined;
  // A GET that can't connect is tried once more after a short pause (the API can be waking up).
  for (let attempt = 0; !res; attempt++) {
    try {
      res = await fetch(url, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body), signal: opts.signal });
    } catch (e) {
      if ((e as Error).name === "AbortError") throw e;
      if (method === "GET" && attempt === 0) {
        await new Promise((r) => setTimeout(r, 800));
        continue;
      }
      debugLog(method, path, 0, Math.round(performance.now() - started), opts.body, String(e));
      throw new ApiError(0, "We couldn't reach Xiventa. Check your connection and try again.");
    }
  }

  const type = res.headers.get("content-type") ?? "";
  const data: unknown = type.includes("application/json") ? await res.json().catch(() => null) : await res.text();
  debugLog(method, path, res.status, Math.round(performance.now() - started), opts.body, data);
  if (!res.ok) {
    const err = (data && typeof data === "object" ? (data as ErrorResponse) : null) ?? null;
    if (res.status === 401 && tokens) onUnauthorized?.();
    throw new ApiError(res.status, err?.error ?? (typeof data === "string" && data ? data : res.statusText), err?.request_id, data);
  }
  return data as T;
}
