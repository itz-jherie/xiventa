/**
 * Live data from the Xiventa API, shaped like the sample data the screens already use
 * (XiventaEvent, Place, Host), so a page can swap sources without changing its components.
 *
 * Live events and places use the API id as their slug: /events/<uuid>, /places/<uuid>.
 * Fields the API does not send yet fall back to sensible defaults (see claude/xiventa-api-integration.md):
 * places have no photos or opening hours, events have no repeat rule, age limit or good-to-know rows.
 * Safe on the server and in the browser.
 */

import type { EventCategorySlug, Place, XiventaEvent } from "@/data/types";
import { img } from "@/data/events";
import { api, getTokens, apiEnabled } from "@/lib/api/client";
import type { ApiEvent, ApiPlace, AreasResponse, CategoriesResponse, HomeFeed, PlaceDetailResponse, PublicHostProfile, RatingSummary, SearchResult, Side, SpotlightResponse } from "@/lib/api/types";

export { apiEnabled };

const TZ = "Africa/Lagos";
export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

/* ------------------------------------------------------------------ dates */

const parts = (iso: string) => {
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  const minute = p.minute === "00" ? "" : `:${p.minute}`;
  return { day: `${p.weekday} ${p.day} ${p.month}`, time: `${Number(p.hour)}${minute} ${String(p.dayPeriod).toUpperCase()}`, weekday: p.weekday as string };
};
const ymd = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

/* ------------------------------------------------------------------ categories */

const CATEGORY: Record<string, { slug: EventCategorySlug; label: string }> = {
  nightlife: { slug: "nightlife", label: "NIGHTLIFE" },
  "live music": { slug: "music", label: "MUSIC" },
  music: { slug: "music", label: "MUSIC" },
  "food & drink": { slug: "food", label: "FOOD & DRINK" },
  "art & culture": { slug: "art", label: "ARTS & CULTURE" },
  "tech & business": { slug: "tech", label: "TECH" },
  "fitness & wellness": { slug: "sports", label: "SPORTS & FITNESS" },
  community: { slug: "community", label: "COMMUNITY" },
  comedy: { slug: "comedy", label: "COMEDY" },
};
export const categoryOf = (name: string) => CATEGORY[name.trim().toLowerCase()] ?? { slug: "community" as EventCategorySlug, label: name.toUpperCase() };

/* ------------------------------------------------------------------ events */

const naira = (kobo: number) => `₦${Math.round(kobo / 100).toLocaleString("en-NG")}`;
const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
const PLATFORM: Record<string, string> = { zoom: "Zoom", google_meet: "Google Meet", instagram_live: "Instagram", tiktok_live: "TikTok", youtube_live: "YouTube" };

export function adaptEvent(e: ApiEvent): XiventaEvent {
  const start = parts(e.starts_at);
  const end = e.ends_at ? parts(e.ends_at) : null;
  const cat = categoryOf(e.category || "Community");
  const types = (e.ticket_types ?? []).filter((t) => t.attendance_mode !== "online" || e.format !== "in_person");
  const prices = types.map((t) => t.current_price_kobo).filter((p) => p > 0);
  const free = e.entry_type.startsWith("free") || e.entry_type === "request_to_join" || e.entry_type === "invite_only" || (types.length > 0 && prices.length === 0);
  const min = prices.length ? Math.min(...prices) : 0;
  const left = types.reduce((n, t) => n + t.available_quantity, 0);
  const total = types.reduce((n, t) => n + t.total_quantity, 0);
  const sold = types.reduce((n, t) => n + t.sold_quantity, 0);
  const online = e.format === "virtual" || e.format === "live";
  const day = new Date(e.starts_at);
  const weekday = start.weekday;
  const priceLabel: XiventaEvent["priceLabel"] =
    e.entry_type === "request_to_join"
      ? "Request to join"
      : e.entry_type === "free_limited" && types.length
        ? `${left} spots left`
        : e.entry_type === "free_ticket"
          ? "Ticket needed"
          : e.format === "live"
            ? "Livestream"
            : !free && prices.length > 1
              ? "From"
              : null;
  const venue = online ? "Online" : e.venue_name || e.area;
  return {
    id: e.id,
    slug: e.id,
    title: e.title,
    hostName: e.host_display_name,
    hostInitials: initials(e.host_display_name),
    isListing: e.entry_type === "instagram_listing",
    venueName: venue,
    neighborhood: e.area,
    venueLabel: online ? "Online" : `${venue}, ${e.area}`,
    city: "Lagos",
    dateLabel: `${start.day}, ${start.time}`,
    timeRangeLabel: end ? `${start.day}, ${start.time} to ${end.day === start.day ? end.time : `${end.day}, ${end.time}`}` : undefined,
    rawDate: e.starts_at,
    priceLabel,
    priceValue: free ? 0 : Math.round(min / 100),
    displayPrice: free ? "Free" : prices.length ? naira(min) : "Tickets",
    isFree: free,
    status: total > 0 && left === 0 ? "sold-out" : total > 0 && sold / total >= 0.7 ? "selling-fast" : null,
    format:
      e.format === "virtual"
        ? { kind: "online", label: `Online · ${PLATFORM[e.online_platform] ?? "Online"}` }
        : e.format === "live"
          ? { kind: "live", label: `Live · ${PLATFORM[e.online_platform] ?? "Live"}` }
          : e.format === "hybrid"
            ? { kind: "hybrid", label: "In person and online" }
            : undefined,
    isWeekend: weekday === "Sat" || weekday === "Sun",
    isTonight: ymd(day) === ymd(new Date()),
    category: cat.slug,
    categoryLabel: cat.label,
    imageUrl: e.flyer_url || img("9fd92999"),
    description: e.description ?? "",
    address: e.hide_location_until_rsvp ? undefined : e.venue_address || undefined,
    tiers: types.length
      ? types.map((t) => ({
          name: t.name.toUpperCase(),
          price: t.current_price_kobo > 0 ? naira(t.current_price_kobo) : "Free",
          description: t.available_quantity === 0 ? "Sold out." : t.is_table ? `Table for ${t.seats_per_table}. ${t.available_quantity} left.` : `${t.available_quantity} left. Up to ${t.max_per_order} per order.`,
        }))
      : undefined,
    attendeesCount: sold || undefined,
    live: {
      id: e.id,
      hostId: e.host_profile_id,
      side: e.side || undefined,
      area: e.area || undefined,
      eventDateId: e.event_date_id,
      entryType: e.entry_type,
      ticketTypes: types.map((t) => ({ id: t.id, name: t.name, priceKobo: t.current_price_kobo, available: t.available_quantity, maxPerOrder: t.max_per_order })),
    },
  };
}

/* ------------------------------------------------------------------ places */

const TAG: Record<string, { bg: string; fg: string }> = {
  NIGHTLIFE: { bg: "#FFEDFD", fg: "#A8189E" },
  "FOOD & DRINK": { bg: "#F8FCE3", fg: "#586A0C" },
  MUSIC: { bg: "#F1EEFF", fg: "#5B3FD6" },
  "ARTS & CULTURE": { bg: "#FFEEE7", fg: "#B23F0E" },
  OUTDOORS: { bg: "#E6F4FC", fg: "#0E5F8A" },
  COMMUNITY: { bg: "#F6EEE7", fg: "#6B4226" },
};
/** Places have no photos in the API yet: a stand-in picture per category until they do. */
const PLACE_ART: Record<string, string> = { NIGHTLIFE: "39216498", "FOOD & DRINK": "5b0bbfce", MUSIC: "39ef03ef", "ARTS & CULTURE": "39216498" };

export function adaptPlace(p: ApiPlace, rating?: RatingSummary): Place {
  const cat = categoryOf(p.category || "Community");
  const tag = TAG[cat.label] ?? TAG.COMMUNITY;
  return {
    id: p.id,
    slug: p.id,
    name: p.name,
    categoryLabel: cat.label,
    tagBg: tag.bg,
    tagColor: tag.fg,
    metaLabel: `${p.category} · ${p.area}`,
    rating: rating?.visible ? rating.average_stars : 0,
    reviewCount: rating?.visible ? rating.total_reviews : 0,
    distanceLabel: `${p.area}, ${p.side}`,
    distanceKm: 0,
    isOpenNow: false,
    imageUrl: img(PLACE_ART[cat.label] ?? "9fd92999"),
    neighborhood: p.area,
    side: p.side,
    live: { id: p.id, about: p.about, address: p.address, phone: p.phone, instagram: p.instagram, claimed: p.claim_status === "claimed", lat: p.latitude, lng: p.longitude },
  };
}

/* ------------------------------------------------------------------ loaders */

/** Events that are on sale or happening (drafts, hidden and cancelled events are left out). */
const visible = (e: ApiEvent) => e.status === "live" && e.visibility === "public";

/** Every public event the search returns, each with its ticket types (prices come from the detail call). */
export async function loadEvents(q: { q?: string; area?: string; side?: Side; category?: string } = {}): Promise<XiventaEvent[]> {
  const r = await api<SearchResult>("/v1/search", { query: { ...q, type: "events" }, auth: false });
  const list = (r.events ?? []).filter(visible);
  const detailed = await Promise.all(list.map((e) => api<ApiEvent>(`/v1/events/${e.id}`, { auth: false }).catch(() => e)));
  return detailed.map(adaptEvent).sort((a, b) => a.rawDate.localeCompare(b.rawDate));
}

export async function loadPlaces(q: { q?: string; area?: string; side?: Side; category?: string } = {}): Promise<Place[]> {
  const r = await api<SearchResult>("/v1/search", { query: { ...q, type: "places" }, auth: false });
  return (r.places ?? []).filter((p) => p.approval_status === "approved").map((p) => adaptPlace(p));
}

export async function loadSearch(q: string): Promise<{ events: XiventaEvent[]; places: Place[] }> {
  const r = await api<SearchResult>("/v1/search", { query: { q }, auth: false });
  return { events: (r.events ?? []).filter(visible).map(adaptEvent), places: (r.places ?? []).map((p) => adaptPlace(p)) };
}

export async function loadHome(side?: Side): Promise<{ featured: XiventaEvent[]; popularPlaces: Place[]; yourKind: Place[] }> {
  // Signed in, the API narrows /v1/home to the profile's home area whatever side is asked for (with a
  // profile of Island + Yaba it returns nothing). So featured and popular come from an anonymous call that
  // follows the picked location, and only "your kind of place" (personal) uses the signed in call.
  const signedIn = getTokens() !== null;
  const [r, mine] = await Promise.all([
    api<HomeFeed>("/v1/home", { query: { side }, auth: false }),
    signedIn ? api<HomeFeed>("/v1/home", { query: { side } }).catch(() => null) : Promise.resolve(null),
  ]);
  const featured = await Promise.all((r.featured_events ?? []).filter(visible).map((e) => api<ApiEvent>(`/v1/events/${e.id}`, { auth: false }).catch(() => e)));
  return { featured: featured.map(adaptEvent), popularPlaces: (r.popular_places ?? []).map((p) => adaptPlace(p)), yourKind: (mine?.your_kind_of_place ?? []).map((p) => adaptPlace(p)) };
}

export async function loadEvent(id: string): Promise<XiventaEvent | null> {
  try {
    return adaptEvent(await api<ApiEvent>(`/v1/events/${encodeURIComponent(id)}`, { auth: false }));
  } catch {
    return null;
  }
}

export async function loadPlace(id: string): Promise<Place | null> {
  try {
    const r = await api<PlaceDetailResponse>(`/v1/places/${encodeURIComponent(id)}`, { auth: false });
    return adaptPlace(r.place, r.rating);
  } catch {
    return null;
  }
}

export async function loadHost(id: string): Promise<PublicHostProfile | null> {
  try {
    return await api<PublicHostProfile>(`/v1/hosts/${encodeURIComponent(id)}`, { auth: false });
  } catch {
    return null;
  }
}

export const loadAreas = () => api<AreasResponse>("/v1/areas", { auth: false }).then((r) => r.areas ?? []);
export const loadCategories = () => api<CategoriesResponse>("/v1/categories", { auth: false }).then((r) => r.categories ?? []);
export const loadSpotlight = () => api<SpotlightResponse>("/v1/spotlight", { auth: false }).then((r) => (r.clips ?? []).filter((c) => c.status === "approved"));

/** For pages that take either a sample slug or a live id: the live event or place, or undefined. */
export async function loadEventAny(id: string): Promise<XiventaEvent | undefined> {
  return apiEnabled && isUuid(id) ? ((await loadEvent(id)) ?? undefined) : undefined;
}
export async function loadPlaceAny(id: string): Promise<Place | undefined> {
  return apiEnabled && isUuid(id) ? ((await loadPlace(id)) ?? undefined) : undefined;
}
