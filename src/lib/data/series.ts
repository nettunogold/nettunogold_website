import { cache } from "react";
import { DEFAULT_SERIES_IMAGE, type Series } from "@/lib/schemas/series";
import { getEvents } from "@/lib/data/events";
import { num, selectPublic } from "@/lib/data/db";
import { todayISO } from "@/lib/today";

// Series pubblicate, lette dal database (tabella series). Si gestiscono dalla
// sezione Series del pannello /admin.

type SeriesRow = {
  slug: string;
  title: string;
  start_date: string;
  end_date: string;
  guaranteed: number | null;
  description: string | null;
  images: string[];
};

const loadSeries = cache(async (): Promise<Series[]> => {
  const rows = await selectPublic<SeriesRow>(
    "series",
    "select=slug,title,start_date,end_date,guaranteed,description,images&published=is.true"
  );
  const parsed: Series[] = rows.map((row) => ({
    title: row.title,
    slug: row.slug,
    description: row.description,
    images: row.images.length > 0 ? row.images : [DEFAULT_SERIES_IMAGE],
    guaranteed: num(row.guaranteed),
    startDate: row.start_date,
    endDate: row.end_date,
  }));

  // Le date della serie sono quelle della scheda serie. I flight possono
  // solo ALLUNGARE il periodo, mai accorciarlo o nasconderla (un flight con
  // una data sbagliata non deve far sparire la serie):
  //  - se ci sono flight futuri oltre la data di fine, la fine si sposta lì;
  //  - se la serie risulta conclusa ma ha flight futuri (serie riproposta
  //    spostando i flight), il periodo diventa quello dei flight futuri.
  const today = todayISO();
  const events = await getEvents();
  const withFlightDates = parsed.map((series) => {
    const upcoming = events
      .filter((event) => event.seriesSlug === series.slug && event.date >= today)
      .map((event) => event.date)
      .sort();
    if (upcoming.length === 0) return series;
    const lastFlight = upcoming[upcoming.length - 1];
    if (series.endDate >= today) {
      return { ...series, endDate: lastFlight > series.endDate ? lastFlight : series.endDate };
    }
    return { ...series, startDate: upcoming[0], endDate: lastFlight };
  });

  return withFlightDates.sort((a, b) => a.startDate.localeCompare(b.startDate));
});

export async function getAllSeries(): Promise<Series[]> {
  return loadSeries();
}

// Serie in corso o future (non ancora concluse).
export async function getActiveSeries(): Promise<Series[]> {
  const today = todayISO();
  return (await loadSeries()).filter((series) => series.endDate >= today);
}

export async function getSeriesBySlug(slug: string): Promise<Series | undefined> {
  return (await loadSeries()).find((series) => series.slug === slug);
}
