import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getEventBySlug } from "@/data";
import { isUuid, loadEventAny } from "@/lib/live";
import { WaitlistFlow } from "@/components/checkout/WaitlistFlow";

/** AM63 Waitlist (app). ?step=joined | offer | expired. */
export default function WaitlistPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <WaitlistPageContent params={params} />
    </Suspense>
  );
}

async function WaitlistPageContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isUuid(id)) await connection(); // live data is read at request time
  const event = getEventBySlug(id) ?? (await loadEventAny(id));
  if (!event) notFound();
  return <WaitlistFlow event={event} />;
}
