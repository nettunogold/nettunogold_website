import { notFound, redirect } from "next/navigation";
import { getEventByKey, getEvents } from "@/lib/data/events";

// Link stabile di un torneo (audit A5): /t/<chiave>, che non cambia mai anche
// se dal pannello si modificano titolo o data (lo slug sì).
// Da usare in email, app e ovunque serva un link che resti valido.
// I tornei creati dopo la build si generano alla prima visita.
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await getEvents()).map((event) => ({ key: event.key }));
}

export default async function StableEventLink({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const event = await getEventByKey(key);
  if (!event) notFound();
  redirect(`/eventi/${event.slug}`);
}
