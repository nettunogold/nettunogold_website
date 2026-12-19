"use client";

import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CalendarRange, ChevronRight, Clock, Layers } from "lucide-react";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { it } from "date-fns/locale";
import type { Event } from "@/lib/schemas/event";
import type { Series } from "@/lib/schemas/series";
import { cn, formatNumberIt } from "@/lib/utils";
import { EventSummary, PosterBackdrop, StatStrip } from "@/components/events/card-parts";

const ease = [0.2, 0.8, 0.2, 1] as const;

// Una voce della lista: un torneo singolo oppure un multi-day intero.
type Item =
  | { kind: "event"; date: string; event: Event }
  | { kind: "series"; date: string; series: Series; flightCount: number };

// Ordine cronologico unico: i tornei singoli per data (e orario a parità di
// data), i multi-day per data di INIZIO. Un multi-day che comincia lo stesso
// giorno di un torneo singolo viene prima.
function compareItems(a: Item, b: Item): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  if (a.kind !== b.kind) return a.kind === "series" ? -1 : 1;
  if (a.kind === "event" && b.kind === "event") return a.event.time.localeCompare(b.event.time);
  if (a.kind === "series" && b.kind === "series") return a.series.endDate.localeCompare(b.series.endDate);
  return 0;
}

// Elenco unico dei tornei in programma in stile "lobby": tornei singoli e
// multi-day insieme, in ordine cronologico, a gruppi per mese.
// I flight di un multi-day in elenco non compaiono come righe a parte: si
// vedono nella pagina del multi-day.
export function TorneiExplorer({
  events,
  series = [],
  seriesTitles = {},
}: {
  events: Event[];
  series?: Series[];
  seriesTitles?: Record<string, string>;
}) {
  const reduce = useReducedMotion();

  const groups = useMemo(() => {
    const listed = new Set(series.map((s) => s.slug));
    const items: Item[] = [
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

    const map = new Map<string, Item[]>();
    for (const item of items) {
      const key = item.date.slice(0, 7);
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return [...map.entries()];
  }, [events, series]);

  if (groups.length === 0) {
    return (
      <div className="card-soft mx-auto flex max-w-md flex-col items-center gap-2 px-6 py-10 text-center">
        <span className="font-display text-lg font-semibold text-foreground">Nessun torneo in programma</span>
        <span className="text-sm text-muted">Il calendario viene aggiornato spesso: torna a trovarci presto.</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      {groups.map(([month, list]) => (
        <section key={month} className="flex flex-col gap-3">
          <div className="flex items-center gap-4 px-1">
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-foreground/80">
              {format(parseISO(`${month}-01`), "LLLL yyyy", { locale: it })}
            </h3>
            <span className="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent" />
            <span className="tabular text-xs text-muted">
              {list.length} {list.length === 1 ? "torneo" : "tornei"}
            </span>
          </div>
          <ul className="flex flex-col gap-2.5">
            {list.map((item, i) => (
              <motion.li
                key={item.kind === "series" ? `serie:${item.series.slug}` : `torneo:${item.event.slug}`}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.5, delay: Math.min(i, 6) * 0.04, ease }}
              >
                {item.kind === "series" ? (
                  <SeriesRow series={item.series} flightCount={item.flightCount} />
                ) : (
                  <TorneoRow
                    event={item.event}
                    seriesTitle={
                      item.event.seriesSlug
                        ? (seriesTitles[item.event.seriesSlug] ?? item.event.seriesSlug)
                        : undefined
                    }
                  />
                )}
              </motion.li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

// Colonna numerica a larghezza fissa: le colonne restano allineate tra una
// riga e l'altra anche quando un dato manca (al suo posto un trattino).
function Stat({ label, value, gold = false }: { label: string; value: number | null; gold?: boolean }) {
  return (
    <div className="flex w-[4.5rem] flex-col items-start gap-0.5 md:w-20 md:items-end">
      <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted">{label}</span>
      <span
        className={cn(
          "tabular text-base font-semibold sm:text-lg",
          value == null ? "text-muted/50" : gold ? "text-gold-light" : "text-foreground"
        )}
      >
        {value == null ? "—" : formatNumberIt(value)}
      </span>
    </div>
  );
}

// Spazio vuoto largo quanto una colonna "Stat": nelle righe dei multi-day
// tiene allineato il garantito con quello dei tornei singoli.
function StatSpacer() {
  return <div aria-hidden="true" className="w-[4.5rem] md:w-20" />;
}

function TorneoRow({ event, seriesTitle }: { event: Event; seriesTitle?: string }) {
  return (
    <>
      {/* Telefono: data in evidenza, titolo leggibile e dati su una striscia. */}
      <Link href={`/eventi/${event.slug}`} className="card-soft group relative block overflow-hidden p-3.5 md:hidden">
        <PosterBackdrop src={event.images[0]} />
        <div className="relative">
          <EventSummary
            event={event}
            seriesTitle={seriesTitle}
            aside={<ChevronRight size={18} className="shrink-0 self-center text-muted" />}
          />
        </div>
      </Link>
      <TorneoRowWide event={event} seriesTitle={seriesTitle} />
    </>
  );
}

function TorneoRowWide({ event, seriesTitle }: { event: Event; seriesTitle?: string }) {
  const date = parseISO(event.date);

  return (
    <Link
      href={`/eventi/${event.slug}`}
      className="card-soft group hidden items-stretch gap-5 overflow-hidden p-3 md:flex"
    >
      {/* Locandina */}
      <div className="relative w-16 shrink-0 overflow-hidden rounded-xl bg-white/[0.03] sm:w-20">
        <Image
          src={event.images[0]}
          alt={`Locandina ${event.title}`}
          fill
          sizes="80px"
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
        <div className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/10" />
      </div>

      <DateColumn date={date} />

      <span aria-hidden="true" className="my-2 w-px shrink-0 bg-white/[0.06]" />

      {/* Contenuto */}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 py-1 pr-1 md:flex-row md:items-center md:justify-between md:gap-6">
        <div className="flex min-w-0 flex-col gap-1.5">
          {seriesTitle && (
            <span className="flex w-fit max-w-full items-center gap-1.5 rounded-full border border-gold/20 bg-gold/[0.07] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold-light/90">
              <Layers size={11} className="shrink-0" />
              <span className="truncate">
                {seriesTitle}
                {event.phase ? ` · ${event.phase}` : ""}
              </span>
            </span>
          )}
          <span className="line-clamp-2 font-display text-base font-semibold leading-snug md:truncate text-foreground transition-colors duration-300 group-hover:text-gold-light sm:text-lg">
            {event.title}
          </span>
          <span className="tabular flex items-center gap-1.5 text-sm text-foreground/70">
            <Clock size={13} className="text-gold/80" />
            {event.time}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-3 sm:gap-5">
          <Stat label="Buy-in" value={event.buyIn} />
          <Stat label="Garantito" value={event.guaranteed} gold />
          <span className="hidden lg:block">
            <Stat label="Stack" value={event.startingStack} />
          </span>
          <RowArrow />
        </div>
      </div>
    </Link>
  );
}

// Riga di un multi-day: stessa forma dei tornei singoli, ma con la data di
// inizio E quella di fine in grande (inizio → fine), l'etichetta "Multi-day",
// la durata al posto dell'orario e solo il garantito complessivo tra i dati.
function SeriesRow({ series, flightCount }: { series: Series; flightCount: number }) {
  const tag = `Multi-day${flightCount > 0 ? ` · ${flightCount} ${flightCount === 1 ? "tappa" : "tappe"}` : ""}`;
  const days = differenceInCalendarDays(parseISO(series.endDate), parseISO(series.startDate)) + 1;
  const duration = `${days} ${days === 1 ? "giorno" : "giorni"}`;

  return (
    <>
      {/* Telefono */}
      <Link
        href={`/tornei/serie/${series.slug}`}
        className="card-soft group relative block overflow-hidden p-3.5 md:hidden"
      >
        <PosterBackdrop src={series.images[0]} />
        <div className="relative flex flex-col gap-3.5">
          <div className="flex items-center gap-3.5">
            <DateRangeTile start={series.startDate} end={series.endDate} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-gold-light/90">
                <Layers size={12} className="shrink-0" />
                <span className="truncate">{tag}</span>
              </span>
              <h3 className="line-clamp-2 font-display text-[17px] font-semibold leading-snug text-foreground transition-colors duration-300 group-hover:text-gold-light">
                {series.title}
              </h3>
              <span className="tabular flex items-center gap-1.5 text-sm text-foreground/70">
                <CalendarRange size={13} className="text-gold/80" />
                {duration}
              </span>
            </div>
            <ChevronRight size={18} className="shrink-0 self-center text-muted" />
          </div>
          {series.guaranteed ? (
            <StatStrip items={[{ label: "Garantito", value: formatNumberIt(series.guaranteed), gold: true }]} />
          ) : null}
        </div>
      </Link>

      {/* Computer e tablet */}
      <Link
        href={`/tornei/serie/${series.slug}`}
        className="card-soft group hidden items-stretch gap-5 overflow-hidden p-3 md:flex"
      >
        <div className="relative w-16 shrink-0 overflow-hidden rounded-xl bg-white/[0.03] sm:w-20">
          <Image
            src={series.images[0]}
            alt={`Locandina ${series.title}`}
            fill
            sizes="80px"
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
          <div className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/10" />
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <DateColumn date={parseISO(series.startDate)} />
          <ArrowRight size={14} aria-label="fino a" className="shrink-0 text-gold/70" />
          <DateColumn date={parseISO(series.endDate)} />
        </div>

        <span aria-hidden="true" className="my-2 w-px shrink-0 bg-white/[0.06]" />

        <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 py-1 pr-1 md:flex-row md:items-center md:justify-between md:gap-6">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="flex w-fit max-w-full items-center gap-1.5 rounded-full border border-gold/20 bg-gold/[0.07] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold-light/90">
              <Layers size={11} className="shrink-0" />
              <span className="truncate">{tag}</span>
            </span>
            <span className="line-clamp-2 font-display text-base font-semibold leading-snug md:truncate text-foreground transition-colors duration-300 group-hover:text-gold-light sm:text-lg">
              {series.title}
            </span>
            <span className="tabular flex items-center gap-1.5 text-sm text-foreground/70">
              <CalendarRange size={13} className="text-gold/80" />
              {duration}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3 sm:gap-5">
            <StatSpacer />
            {series.guaranteed ? <Stat label="Garantito" value={series.guaranteed} gold /> : <StatSpacer />}
            <span className="hidden lg:block">
              <StatSpacer />
            </span>
            <RowArrow />
          </div>
        </div>
      </Link>
    </>
  );
}

// Telefono: riquadro dorato come quello dei tornei singoli, ma con due date
// (inizio → fine) affiancate.
function DateRangeTile({ start, end }: { start: string; end: string }) {
  return (
    <div className="flex shrink-0 items-center overflow-hidden rounded-xl border border-gold/20 bg-gold/[0.06]">
      <TileDay date={start} />
      <ArrowRight size={12} aria-label="fino a" className="shrink-0 text-gold/70" />
      <TileDay date={end} />
    </div>
  );
}

function TileDay({ date }: { date: string }) {
  const d = parseISO(date);
  return (
    <div className="flex w-12 flex-col items-center py-2">
      <span className="text-[10px] font-semibold uppercase leading-none tracking-[0.12em] text-foreground/60">
        {format(d, "EEE", { locale: it })}
      </span>
      <span className="tabular mt-1 font-display text-2xl font-semibold leading-none text-foreground">
        {format(d, "d")}
      </span>
      <span className="mt-1 text-[10px] font-semibold uppercase leading-none tracking-[0.12em] text-gold-light">
        {format(d, "MMM", { locale: it })}
      </span>
    </div>
  );
}

function DateColumn({ date }: { date: Date }) {
  return (
    <div className="flex w-12 shrink-0 flex-col items-center justify-center sm:w-14">
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
        {format(date, "EEE", { locale: it })}
      </span>
      <span className="tabular font-display text-2xl font-semibold leading-tight text-foreground sm:text-3xl">
        {format(date, "d")}
      </span>
      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold/80">
        {format(date, "MMM", { locale: it })}
      </span>
    </div>
  );
}

function RowArrow() {
  return (
    <span className="ml-auto hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.08] text-muted transition-all duration-300 group-hover:translate-x-0.5 group-hover:border-gold/30 group-hover:text-gold-light md:flex">
      <ChevronRight size={16} />
    </span>
  );
}
