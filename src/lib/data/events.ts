import { cache } from "react";
import { DEFAULT_EVENT_IMAGE, type Event } from "@/lib/schemas/event";
import { num, romeDateTime, selectPublic } from "@/lib/data/db";
import { todayISO } from "@/lib/today";

// Tornei pubblicati, letti dal database (tabella events). Si gestiscono dal
// sezione Tornei del pannello /admin.
// "key": chiave stabile del torneo, scelta alla creazione: le iscrizioni e il
// link fisso /t/<key> usano quella, perché lo slug cambia con titolo e data.
export type EventWithKey = Event & { key: string };

type EventRow = {
  key: string;
  slug: string;
  title: string;
  starts_at: string;
  buy_in: number;
  guaranteed: number | null;
  starting_stack: number | null;
  first_prize: number | null;
  special_price: number | null;
  level_duration: string | null;
  phase: string | null;
  description: string | null;
  images: string[];
  registrations_open: boolean;
  series: { slug: string } | null;
};

const COLUMNS =
  "key,slug,title,starts_at,buy_in,guaranteed,starting_stack,first_prize,special_price,level_duration," +
  "phase,description,images,registrations_open,series:series_key(slug)";

function toEvent(row: EventRow): EventWithKey {
  const { date, time } = romeDateTime(row.starts_at);
  return {
    key: row.key,
    title: row.title,
    slug: row.slug,
    date,
    time,
    buyIn: Number(row.buy_in),
    guaranteed: num(row.guaranteed),
    startingStack: num(row.starting_stack),
    levelDurationMinutes: row.level_duration,
    firstPrize: num(row.first_prize),
    specialPrice: num(row.special_price),
    registrationsOpen: row.registrations_open,
    seriesSlug: row.series?.slug ?? null,
    phase: row.series ? row.phase : null,
    description: row.description,
    images: row.images.length > 0 ? row.images : [DEFAULT_EVENT_IMAGE],
  };
}

// Una sola lettura per pagina, anche se più componenti chiedono i tornei.
const loadEvents = cache(async (): Promise<EventWithKey[]> => {
  const rows = await selectPublic<EventRow>(
    "events",
    `select=${COLUMNS}&published=is.true&removed=is.false&order=starts_at.asc,key.asc`
  );
  return rows.map(toEvent);
});

export async function getEvents(): Promise<EventWithKey[]> {
  return loadEvents();
}

export async function getUpcomingEvents(limit?: number): Promise<EventWithKey[]> {
  const today = todayISO();
  const upcoming = (await loadEvents()).filter((event) => event.date >= today);
  return typeof limit === "number" ? upcoming.slice(0, limit) : upcoming;
}

export async function getPastEvents(): Promise<EventWithKey[]> {
  const today = todayISO();
  return (await loadEvents()).filter((event) => event.date < today).reverse();
}

export async function getEventBySlug(slug: string): Promise<EventWithKey | undefined> {
  return (await loadEvents()).find((event) => event.slug === slug);
}

export async function getEventByKey(key: string): Promise<EventWithKey | undefined> {
  return (await loadEvents()).find((event) => event.key === key);
}

// Tutti i flight/tornei collegati a una serie (es. tutti i Day di un
// festival), ordinati cronologicamente. Usata dalla pagina della serie.
export async function getEventsBySeriesSlug(seriesSlug: string): Promise<EventWithKey[]> {
  return (await loadEvents()).filter((event) => event.seriesSlug === seriesSlug);
}
