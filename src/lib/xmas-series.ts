import type { Event } from "@/lib/schemas/event";
import type { Series } from "@/lib/schemas/series";
import { XMAS_SERIES } from "@/lib/temi";

// Nettuno XMas Series 2026/27: i dati presi dalle locandine ufficiali
// (cartella xmas_series_2026 della documentazione). Qui solo quello che c'è
// scritto sulle locandine; date, garantiti e buy-in dei singoli eventi
// arrivano invece dai tornei caricati sul sito, così restano sempre
// allineati al calendario.

export const XMAS_PAGE = "/xmas-series";
export const XMAS_RANKING_HREF = "/classifiche/nettuno-xmas-series";
export const XMAS_RULES_HREF = "/classifiche/regolamento-xmas-series";

export const XMAS_FACTS = {
  gtdOverall: 400000,
  dates: "Dal 18 dicembre al 24 gennaio",
  leaderboard: {
    prize: "Tudor Black Bay GMT",
    listPrice: 4900,
    events: 9,
    winners: 1,
    share: "L'1% del montepremi di ogni evento ufficiale sarà destinato alla Leaderboard.",
  },
  promo: {
    title: "A Natale, Nettuno Gold premia la tua fedeltà",
    tiers: [
      { play: 5, free: 1 },
      { play: 9, free: 2 },
    ],
  },
} as const;

// Gli eventi ufficiali, con il numero scritto sulla locandina («Evento #01»).
// "series": multi-day (slug della serie), altrimenti torneo singolo.
const OFFICIAL: { number: number; slug: string; series?: true }[] = [
  { number: 1, slug: "8-max-event-18-12" },
  { number: 2, slug: "colossus-2026", series: true },
  { number: 3, slug: "deep-stack-30-12" },
  { number: 4, slug: "mystery-event-2027", series: true },
  { number: 5, slug: "plo-8-max-event-04-01" },
  { number: 6, slug: "high-roller-06-01" },
  { number: 7, slug: "k-o-progressive-08-01" },
  { number: 8, slug: "6-max-event-10-01" },
  { number: 9, slug: "main-event-2027", series: true },
];

export type XmasStatus = "concluso" | "in-corso" | "in-programma";

export type XmasEntry = {
  number?: number;
  title: string;
  href: string;
  image: string;
  start: string;
  end: string;
  time?: string;
  guaranteed: number | null;
  firstPrize: number | null;
  buyIn: number | null;
  specialPrice: number | null;
  multiDay: boolean;
  flights: number;
  status: XmasStatus;
};

function statusOf(start: string, end: string, today: string): XmasStatus {
  if (end < today) return "concluso";
  if (start <= today) return "in-corso";
  return "in-programma";
}

function fromEvent(event: Event, today: string, number?: number): XmasEntry {
  return {
    number,
    title: event.title,
    href: `/eventi/${event.slug}`,
    image: event.images[0],
    start: event.date,
    end: event.date,
    time: event.time,
    guaranteed: event.guaranteed,
    firstPrize: event.firstPrize,
    buyIn: event.buyIn || null,
    specialPrice: event.specialPrice,
    multiDay: false,
    flights: 0,
    status: statusOf(event.date, event.date, today),
  };
}

function fromSeries(series: Series, events: Event[], today: string, number?: number): XmasEntry {
  return {
    number,
    title: series.title,
    href: `/tornei/serie/${series.slug}`,
    image: series.images[0],
    start: series.startDate,
    end: series.endDate,
    guaranteed: series.guaranteed,
    firstPrize: series.firstPrize,
    buyIn: null,
    specialPrice: null,
    multiDay: true,
    flights: events.filter((event) => event.seriesSlug === series.slug).length,
    status: statusOf(series.startDate, series.endDate, today),
  };
}

// Programma completo: i 9 eventi ufficiali in ordine di numero e i side
// event (tutti gli altri tornei singoli nelle date della serie che non sono
// giornate di un multi-day), in ordine di data. "events" e "series" vanno
// passati TUTTI (anche quelli passati).
export function buildXmasProgram(events: Event[], series: Series[], today: string) {
  const official: XmasEntry[] = [];
  const officialSlugs = new Set<string>();
  for (const item of OFFICIAL) {
    officialSlugs.add(item.slug);
    if (item.series) {
      const s = series.find((x) => x.slug === item.slug);
      if (s) official.push(fromSeries(s, events, today, item.number));
    } else {
      const e = events.find((x) => x.slug === item.slug);
      if (e) official.push(fromEvent(e, today, item.number));
    }
  }

  const side = events
    .filter(
      (event) =>
        event.date >= XMAS_SERIES.from &&
        event.date <= XMAS_SERIES.to &&
        !event.seriesSlug &&
        !officialSlugs.has(event.slug)
    )
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`))
    .map((event) => fromEvent(event, today));

  return { official, side };
}

// La sezione in home si vede fino all'ultimo giorno della serie.
export function isXmasSeriesOn(today: string): boolean {
  return today <= XMAS_SERIES.to;
}
