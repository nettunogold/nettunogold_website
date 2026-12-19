import type { Event } from "@/lib/schemas/event";
import type { Series } from "@/lib/schemas/series";

// Elenco unico dei tornei in programma, usato dalla pagina Tornei e dalla
// home: tornei singoli e multi-day insieme.

// Una voce della lista: un torneo singolo oppure un multi-day intero.
export type TorneoItem =
  | { kind: "event"; date: string; event: Event }
  | { kind: "series"; date: string; series: Series; flightCount: number };

// Ordine cronologico unico: i tornei singoli per data (e orario a parità di
// data), i multi-day per data di INIZIO. Un multi-day che comincia lo stesso
// giorno di un torneo singolo viene prima.
function compareItems(a: TorneoItem, b: TorneoItem): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  if (a.kind !== b.kind) return a.kind === "series" ? -1 : 1;
  if (a.kind === "event" && b.kind === "event") return a.event.time.localeCompare(b.event.time);
  if (a.kind === "series" && b.kind === "series") return a.series.endDate.localeCompare(b.series.endDate);
  return 0;
}

// I flight di un multi-day in elenco non compaiono come voci a parte: si
// vedono nella pagina del multi-day.
export function buildTorneiList(events: Event[], series: Series[]): TorneoItem[] {
  const listed = new Set(series.map((s) => s.slug));
  return [
    ...series.map((s) => ({
      kind: "series" as const,
      date: s.startDate,
      series: s,
      flightCount: events.filter((event) => event.seriesSlug === s.slug).length,
    })),
    ...events
      .filter((event) => !(event.seriesSlug && listed.has(event.seriesSlug)))
      .map((event) => ({ kind: "event" as const, date: event.date, event })),
  ].sort(compareItems);
}

export function torneoItemKey(item: TorneoItem): string {
  return item.kind === "series" ? `serie:${item.series.slug}` : `torneo:${item.event.slug}`;
}
