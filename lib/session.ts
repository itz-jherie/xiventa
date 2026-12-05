"use client";

import { useSyncExternalStore } from "react";
import { ApiError, apiEnabled, getTokens, setTokens, setUnauthorizedHandler } from "@/lib/api/client";
import * as xv from "@/lib/api/endpoints";
import type { UserProfile } from "@/lib/api/types";

/**
 * Sign in and the current person.
 * - With NEXT_PUBLIC_API_URL set: phone OTP against the Xiventa API (send-otp, verify-otp), the JWT is kept
 *   in localStorage `xiventa_tokens`, and name, side and interests are saved with PATCH /v1/me.
 * - Without it: the static stand-in, where any phone, email or code is accepted.
 * Either way the session the pages read is kept in localStorage `xiventa_session`.
 */
export interface Session {
  status: "signed-in" | "guest";
  name?: string;
  contact?: string; // phone or email used to sign in
  /** AM44 / PW15 Account fields */
  phone?: string;
  email?: string;
  side?: "Island" | "Mainland";
  interests?: string[];
  /** Name of a place this person runs (EC00 place-owner variant). Not set by the static flow. */
  ownsPlace?: string;
}

const SESSION_KEY = "xiventa_session";
const KNOWN_KEY = "xiventa_known_accounts"; // contact -> name, so a second sign in is "returning"
const PENDING_KEY = "xiventa_pending_contact";
const EVENT = "xiventa-session";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {}
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

export function getSession(): Session | null {
  return read<Session | null>(SESSION_KEY, null);
}

export function updateSession(patch: Partial<Session>) {
  const current = getSession() ?? { status: "signed-in" as const };
  write(SESSION_KEY, { ...current, ...patch });
  // Keep the account in step on the server. Failures leave the local copy, which is resent next time.
  if (apiEnabled && current.status === "signed-in") {
    const body: Parameters<typeof xv.updateMe>[0] = {};
    if (patch.name !== undefined) body.full_name = patch.name;
    if (patch.side !== undefined) body.home_side = patch.side;
    if (patch.interests !== undefined) body.interests = patch.interests;
    if (Object.keys(body).length) xv.updateMe(body).catch(() => {});
  }
}

export function signOut() {
  write(SESSION_KEY, null);
  write(PENDING_KEY, null);
  setTokens(null);
}

if (typeof window !== "undefined") {
  setUnauthorizedHandler(() => signOut());
  // A session left over from the sample data has no API token: drop it so the person signs in for real.
  if (apiEnabled && getSession()?.status === "signed-in" && !getTokens()) signOut();
}

/** Copy the server profile into the local session. */
function fromProfile(p: UserProfile): Partial<Session> {
  return {
    name: p.full_name || undefined,
    phone: p.phone || undefined,
    email: p.email || undefined,
    side: p.home_side || undefined,
    interests: p.interests?.length ? p.interests : undefined,
  };
}

/** Load GET /v1/me into the session (after sign in, or on start when a token exists). */
export async function refreshProfile() {
  if (!apiEnabled) return;
  try {
    const p = await xv.getMe();
    const s = getSession();
    if (s?.status === "signed-in") write(SESSION_KEY, { ...s, ...fromProfile(p) });
  } catch {}
}

export type CodeResult = { ok: true; returning: boolean; name?: string } | { ok: false; reason: "wrong" | "locked" | "network"; message: string };

/** Step 1 with the API: send the 6 digit code. Throws an ApiError the page can show (429 = locked out). */
export async function sendCode(phone: string) {
  startSignIn(phone);
  write(TEST_CODE_KEY, null);
  if (!apiEnabled) return;
  const r = (await xv.sendOtp(phone)) as { dev_code?: unknown } | null;
  // Temporary, until SMS delivery works: send-otp returns the code as `dev_code` and the code page fills it in.
  const digits = String(r?.dev_code ?? "").replace(/\D/g, "");
  if (digits.length >= 4 && digits.length <= 8) {
    write(TEST_CODE_KEY, digits);
    if (process.env.NODE_ENV !== "production") console.log(`[xiventa-api] send-otp returned a test code (${digits.length} digits); filling it in`);
  }
}

/** Temporary: the code the API sent back with send-otp (`dev_code`), or null. Remove once SMS works. */
const TEST_CODE_KEY = "xiventa_test_code";
export function takeTestCode(): string | null {
  const c = read<string | null>(TEST_CODE_KEY, null);
  write(TEST_CODE_KEY, null);
  return c;
}

/** Step 2 with the API: check the code. Without the API, any code but 000000 works. */
export async function verifyCode(code: string): Promise<CodeResult> {
  if (!apiEnabled) {
    if (code === "000000") return { ok: false, reason: "wrong", message: "That code didn't work" };
    return { ok: true, ...completeCode() };
  }
  const phone = read<string | null>(PENDING_KEY, null) ?? "";
  try {
    const s = await xv.verifyOtp(phone, code);
    setTokens({ access_token: s.access_token, refresh_token: s.refresh_token, user_id: s.user_id });
    write(SESSION_KEY, { status: "signed-in", contact: s.phone || phone, phone: s.phone || phone, name: s.full_name || undefined });
    write(PENDING_KEY, null);
    refreshProfile();
    return { ok: true, returning: s.is_returning, name: s.full_name || undefined };
  } catch (e) {
    const err = e as ApiError;
    if (err.status === 429) return { ok: false, reason: "locked", message: err.message };
    if (err.status === 401 || err.status === 400) return { ok: false, reason: "wrong", message: err.message };
    return { ok: false, reason: "network", message: err.message };
  }
}

/** Phone sign in is the only method the API offers today; email codes and Google / Apple need endpoints. */
export const emailSignInAvailable = !apiEnabled;
export const providerSignInAvailable = !apiEnabled;

export function continueAsGuest() {
  write(SESSION_KEY, { status: "guest" });
}

/** Step 1: remember who is signing in until the code is entered. */
export function startSignIn(contact: string) {
  write(PENDING_KEY, contact);
}

/** Step 2: the code is "correct". Returns the known name for a returning account (rule 1). */
export function completeCode(): { returning: boolean; name?: string } {
  const contact = read<string | null>(PENDING_KEY, null) ?? "demo";
  const known = read<Record<string, string>>(KNOWN_KEY, {});
  const name = known[contact];
  write(SESSION_KEY, { status: "signed-in", contact, name });
  return name ? { returning: true, name } : { returning: false };
}

/** Google / Apple: no code; the name comes from the account (rule 1). */
export function signInWithProvider(provider: "Google" | "Apple") {
  write(SESSION_KEY, { status: "signed-in", contact: provider, name: "Ada Okafor" });
}

export function saveName(name: string) {
  const s = getSession();
  updateSession({ name });
  if (s?.contact) write(KNOWN_KEY, { ...read<Record<string, string>>(KNOWN_KEY, {}), [s.contact]: name });
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

let cachedRaw: string | null | undefined;
let cachedValue: Session | null = null;
function snapshot(): Session | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(SESSION_KEY);
  } catch {}
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedValue = raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      cachedValue = null;
    }
  }
  return cachedValue;
}

/** Current session; `undefined` during server render and the first client render. */
export function useSession(): Session | null | undefined {
  return useSyncExternalStore(subscribe, snapshot, () => undefined);
}

export function firstName(name?: string) {
  return name?.trim().split(/\s+/)[0] ?? "";
}

export function initialsOf(name?: string) {
  return (name ?? "").trim().split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase() || "XV";
}

/* Rule 1: after sign in, return the person to the exact step they were on. */
const RETURN_KEY = "xiventa_return_to";

/** Remember where to land after sign in (for example a checkout step). */
export function setReturnTo(path: string) {
  try {
    sessionStorage.setItem(RETURN_KEY, path);
  } catch {}
}

/** Read and clear the saved landing path. */
export function takeReturnTo(): string | null {
  try {
    const p = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    return p;
  } catch {
    return null;
  }
}
