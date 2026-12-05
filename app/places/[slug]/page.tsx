import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getAllEvents, getAllPlaces, getEventBySlug, getPlaceBySlug } from "@/data";
import { getPlaceDetails } from "@/data/placeDetails";
import { PlaceDetail } from "@/components/place/PlaceDetail";
import { apiEnabled, isUuid, loadEvents, loadPlace, loadPlaces } from "@/lib/live";

export function generateStaticParams() {
  return getAllPlaces().map((p) => ({ slug: p.slug }));
}

/** Place page: AM24 on phones, PW08 from 768 px. See components/place/PlaceDetail.tsx. */
/** URL params are read inside <Suspense> so navigations stay instant (cacheComponents). */
export default function PlacePage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={null}>
      <PlacePageContent params={params} />
    </Suspense>
  );
}

async function PlacePageContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  // Live places use the API id in the URL (/places/<uuid>).
  if (apiEnabled && isUuid(slug)) {
    await connection(); // live data is read at request time
    const live = await loadPlace(slug);
    if (!live) notFound();
    const [events, places] = await Promise.all([loadEvents().catch(() => []), loadPlaces({ side: live.side }).catch(() => [])]);
    const upcoming = events.filter((e) => e.venueName.toLowerCase() === live.name.toLowerCase()).slice(0, 4);
    const nearby = places.filter((p) => p.id !== live.id).slice(0, 6);
    const base = getPlaceDetails(live);
    // About, phone, address and rating come from the API; hours, menu and amenities are not in the API yet.
    const details = {
      ...base,
      about: live.live?.about || base.about,
      phone: live.live?.phone || base.phone,
      street: live.live?.address || base.street,
      team: `${live.name} team`,
      teamMeta: live.live?.claimed ? "Verified place" : "Not claimed yet",
      webTeamMeta: live.live?.claimed ? "Verified place · Owner managed" : "Not claimed yet · Managed by Xiventa",
      rating: live.rating,
      reviewCount: live.reviewCount,
    };
    return (
      <Suspense fallback={null}>
        <PlaceDetail place={live} details={details} upcoming={upcoming} nearby={nearby} />
      </Suspense>
    );
  }

  const place = getPlaceBySlug(slug);
  if (!place) notFound();

  const upcoming = getAllEvents().filter((e) => e.venueName === place.name).slice(0, 4);
  const tables = upcoming.find((e) => e.recurrence) ?? (place.slug === "skyline-lounge" ? getEventBySlug("friday-rush") : undefined);
  const nearby = getAllPlaces()
    .filter((p) => p.slug !== place.slug && p.side === place.side)
    .slice(0, 6);

  return (
    <Suspense fallback={null}>
      <PlaceDetail place={place} details={getPlaceDetails(place)} upcoming={upcoming} tables={tables} nearby={nearby} />
    </Suspense>
  );
}
