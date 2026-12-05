import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getHost, getHosts, type Host } from "@/data/hosts";
import { apiEnabled, isUuid, loadEvents, loadHost } from "@/lib/live";
import { HostProfile } from "@/components/event/HostProfile";

export function generateStaticParams() {
  return getHosts().map((h) => ({ slug: h.slug }));
}

/** Organizer profile: AM25 on phones, PW09 from 768 px. `?empty` shows "No upcoming events". */
/** URL params are read inside <Suspense> so navigations stay instant (cacheComponents). */
export default function HostPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={null}>
      <HostPageContent params={params} />
    </Suspense>
  );
}

async function HostPageContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  // Live hosts use the API id in the URL (/hosts/<uuid>). The public profile has no bio, cover or
  // counts yet, so those come from the host's events.
  if (apiEnabled && isUuid(slug)) {
    await connection(); // live data is read at request time
    const [p, all] = await Promise.all([loadHost(slug), loadEvents().catch(() => [])]);
    if (!p) notFound();
    const events = all.filter((e) => e.live?.hostId === p.id);
    const now = new Date().toISOString();
    const first = events[0];
    const kind = `${p.profile_type === "Person" ? "Host" : p.profile_type} · Lagos`;
    const bio = first?.description || `${p.display_name} hosts events around Lagos.`;
    const live: Host = {
      slug: p.id,
      name: p.display_name,
      initials: p.display_name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(),
      verified: p.verified,
      kind,
      webKind: kind,
      bio,
      webBio: bio,
      hosted: events.length,
      rating: p.show_rating ? (p.average_rating ?? 0) : 0,
      ratings: p.show_rating ? (p.ratings_count ?? 0) : 0,
      cover: first?.imageUrl ?? "/images/figma/54e3dedd.jpg",
      webCover: first?.imageUrl ?? "/images/figma/54e3dedd.jpg",
      upcoming: events.filter((e) => e.rawDate >= now),
      past: events.filter((e) => e.rawDate < now),
    };
    return (
      <Suspense fallback={null}>
        <HostProfile host={live} />
      </Suspense>
    );
  }

  const host = getHost(slug);
  if (!host) notFound();
  return (
    <Suspense fallback={null}>
      <HostProfile host={host} />
    </Suspense>
  );
}
