import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getEventBySlug } from "@/data";
import { isUuid, loadEventAny } from "@/lib/live";
import { ConfirmedStep } from "@/components/checkout/ConfirmedStep";

/** You're in: AM34 on phones, PW13 from 768 px. */
export default function ConfirmedPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <ConfirmedPageContent params={params} />
    </Suspense>
  );
}

async function ConfirmedPageContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (isUuid(id)) await connection(); // live data is read at request time
  const event = getEventBySlug(id) ?? (await loadEventAny(id));
  if (!event) notFound();
  return <ConfirmedStep event={event} />;
}
