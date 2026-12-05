import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getEventBySlug } from "@/data";
import { isUuid, loadEventAny } from "@/lib/live";
import { RequestFlow } from "@/components/checkout/RequestFlow";

/** AM62 Request to join (app). ?step=pending | approved | declined. */
export default function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <RequestPageContent params={params} />
    </Suspense>
  );
}

async function RequestPageContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isUuid(id)) await connection(); // live data is read at request time
  const event = getEventBySlug(id) ?? (await loadEventAny(id));
  if (!event) notFound();
  return <RequestFlow event={event} />;
}
