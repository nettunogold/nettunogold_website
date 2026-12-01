import { notFound, redirect } from "next/navigation";
import { getEvents } from "@/lib/data/events";

// Link stabile di un torneo (audit A5): /t/<nome del file>, che non cambia
// mai anche se dal pannello si modificano titolo o data (lo slug sì).
// Da usare in email, app e ovunque serva un link che resti valido.
// Ogni pagina è generata alla build e rimanda all'indirizzo attuale.
export const dynamicParams = false;

export function generateStaticParams() {
  return getEvents().map((event) => ({ key: event.key }));
}

export default async function StableEventLink({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const event = getEvents().find((e) => e.key === key);
  if (!event) notFound();
  redirect(`/eventi/${event.slug}`);
}
