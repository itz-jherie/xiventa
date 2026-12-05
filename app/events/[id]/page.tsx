import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getAllEvents, getEventBySlug, getPlaceBySlug, pickEvents, PRIVATE_EVENTS } from "@/data";
import { EventDetail } from "@/components/event/EventDetail";
import { slugify } from "@/components/event/EventParts";
import { apiEnabled, isUuid, loadEvent, loadEvents } from "@/lib/live";

export function generateStaticParams() {
  return [...getAllEvents(), ...PRIVATE_EVENTS].map((e) => ({ id: e.slug }));
}

/** Event page: AM21 on phones, PW06 from 768 px. See components/event/EventDetail.tsx. */
/** URL params are read inside <Suspense> so navigations stay instant (cacheComponents). */
export default function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <EventDetailPageContent params={params} />
    </Suspense>
  );
}

async function EventDetailPageContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // Live events use the API id in the URL (/events/<uuid>).
  if (apiEnabled && isUuid(id)) {
    await connection(); // live data is read at request time
    const live = await loadEvent(id);
    if (!live) notFound();
    const others = await loadEvents().catch(() => []);
    const sameHost = others.filter((e) => e.live?.hostId === live.live?.hostId && e.id !== live.id);
    const more = (sameHost.length >= 2 ? sameHost : others.filter((e) => e.id !== live.id)).slice(0, 4);
    return (
      <Suspense fallback={null}>
        <EventDetail event={live} more={more} />
      </Suspense>
    );
  }

  const event = getEventBySlug(id);
  if (!event) notFound();

  const sameHost = getAllEvents().filter((e) => e.hostName === event.hostName && e.slug !== event.slug).slice(0, 4);
  const more = sameHost.length >= 2 ? sameHost : pickEvents(["hangover-friday", "halloween-rooftop", "day-party-at-the-beach"]).filter((e) => e.slug !== event.slug);
  const place = getPlaceBySlug(slugify(event.venueName));

  return (
    <Suspense fallback={null}>
      <EventDetail event={event} more={more} place={place} />
    </Suspense>
  );
}
