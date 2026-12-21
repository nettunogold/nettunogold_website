import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, Layers } from "lucide-react";
import { format, parseISO } from "date-fns";
import { it } from "date-fns/locale";
import type { Event } from "@/lib/schemas/event";
import type { Series } from "@/lib/schemas/series";
import { cn, formatNumberIt } from "@/lib/utils";

// Card dei prossimi tornei nella home: una per i tornei singoli (EventCard)
// e una per i multi-day (SeriesCard), con la stessa struttura:
// riquadro della data + titolo → garantito → dati in fondo. La locandina
// resta sullo sfondo, sfumata, lontana dal testo.
//
// Nota: la card non risolve da sola il titolo della serie (event.seriesSlug)
// perché il layer dati non va importato qui. Se serve mostrare l'etichetta
// della serie, il chiamante passa già "seriesTitle".

export function EventCard({
  event,
  priority = false,
  seriesTitle,
}: {
  event: Event;
  priority?: boolean;
  seriesTitle?: string;
}) {
  const facts: Fact[] = [];
  if (event.specialPrice != null) facts.push({ label: "Special price", short: "Special", value: formatNumberIt(event.specialPrice), gold: true });
  facts.push({ label: "Buy-in", value: event.buyIn ? formatNumberIt(event.buyIn) : "—" });
  facts.push({ label: "Stack", value: event.startingStack ? formatNumberIt(event.startingStack) : "—" });
  facts.push({
    label: "Livelli",
    value: event.levelDurationMinutes ? String(event.levelDurationMinutes) : "—",
    unit: event.levelDurationMinutes ? "min" : undefined,
  });

  return (
    <CardShell href={`/eventi/${event.slug}`} poster={event.images[0]} title={event.title} priority={priority}>
      <div className="flex items-center gap-4">
        <DateBox date={event.date} time={event.time} />
        <CardTitle eyebrow={seriesTitle ? `${seriesTitle}${event.phase ? ` · ${event.phase}` : ""}` : undefined}>
          {event.title}
        </CardTitle>
      </div>

      <Guaranteed label="Garantito" amount={event.guaranteed} firstPrize={event.firstPrize} />

      <Facts facts={facts} />
    </CardShell>
  );
}

export function SeriesCard({
  series,
  flightCount,
  priority = false,
}: {
  series: Series;
  flightCount: number;
  priority?: boolean;
}) {
  return (
    <CardShell href={`/tornei/serie/${series.slug}`} poster={series.images[0]} title={series.title} priority={priority}>
      <div className="flex items-center gap-3 sm:gap-4">
        <DateRangeBox start={series.startDate} end={series.endDate} />
        <CardTitle eyebrow="Multi-day">{series.title}</CardTitle>
      </div>

      <Guaranteed label="Garantito complessivo" amount={series.guaranteed} firstPrize={series.firstPrize} />

      <div className="mt-auto flex items-center justify-between gap-3 whitespace-nowrap border-t border-white/10 pt-4 text-sm">
        {/* Il numero di giornate compare quando i flight sono caricati. */}
        <span className="text-foreground/70">
          {flightCount > 0 ? `${flightCount} ${flightCount === 1 ? "giornata" : "giornate"}` : null}
        </span>
        <span className="flex items-center gap-1.5 font-semibold text-gold-light">
          Programma completo
          <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-0.5" />
        </span>
      </div>
    </CardShell>
  );
}

// Contenitore della card con la locandina sullo sfondo: su telefono in alto,
// da tablet in su sul lato destro; in entrambi i casi sfuma nel fondo scuro
// prima di arrivare sotto al testo.
function CardShell({
  href,
  poster,
  title,
  priority,
  children,
}: {
  href: string;
  poster: string;
  title: string;
  priority: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={title}
      className="group relative isolate flex w-full flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0e0e11] transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-gold/35 hover:shadow-[0_24px_60px_-36px_rgba(201,162,39,0.55)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-52 [mask-image:linear-gradient(to_bottom,black_0%,transparent_90%)] sm:inset-y-0 sm:left-auto sm:h-auto sm:w-[55%] sm:[mask-image:linear-gradient(to_left,black_0%,black_10%,transparent_85%)] lg:w-[60%]"
      >
        <Image
          src={poster}
          alt=""
          fill
          priority={priority}
          sizes="(max-width: 640px) 100vw, 40vw"
          className="object-cover object-top opacity-[0.2] transition-[transform,opacity] duration-700 ease-out group-hover:scale-105 group-hover:opacity-40 sm:opacity-[0.28]"
        />
        {/* Da tablet in su: la parte bassa della locandina si spegne sotto
            ai dati (buy-in, stack, livelli). */}
        <div className="absolute inset-x-0 bottom-0 hidden h-1/2 bg-gradient-to-t from-[#0e0e11] via-[#0e0e11]/85 to-transparent sm:block" />
      </div>
      <span className="absolute right-4 top-4 hidden h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/50 text-gold-light opacity-0 backdrop-blur transition-opacity duration-300 group-hover:opacity-100 sm:flex">
        <ArrowUpRight size={16} />
      </span>
      <div className="flex flex-1 flex-col gap-5 p-5 sm:p-6">{children}</div>
    </Link>
  );
}

const boxClass =
  "flex shrink-0 flex-col overflow-hidden rounded-2xl border border-gold/25 bg-black/60 text-center shadow-[0_10px_30px_-18px_rgba(0,0,0,0.9)] backdrop-blur-md";

// Riquadro della data: giorno della settimana sopra, numero in grande, mese
// sotto (in oro), come nella pagina Tornei; nei tornei singoli c'è anche
// l'orario, su una fascia in fondo.
function DateBox({ date, time }: { date: string; time: string }) {
  return (
    <div className={cn(boxClass, "w-[68px]")}>
      <DayColumn date={date} className="w-full" />
      <span className="tabular border-t border-white/10 bg-white/[0.04] py-1.5 text-xs font-semibold text-foreground/90">
        {time}
      </span>
    </div>
  );
}

// Lo stesso riquadro per i multi-day: inizio → fine affiancati.
function DateRangeBox({ start, end }: { start: string; end: string }) {
  return (
    <div className={cn(boxClass, "flex-row items-center")}>
      <DayColumn date={start} className="w-[52px] sm:w-[60px]" />
      <ArrowRight size={14} aria-label="fino a" className="shrink-0 text-gold/80" />
      <DayColumn date={end} className="w-[52px] sm:w-[60px]" />
    </div>
  );
}

function DayColumn({ date, className }: { date: string; className?: string }) {
  const d = parseISO(date);
  return (
    <div className={cn("flex flex-col items-center py-2.5", className)}>
      <span className="text-[10px] font-semibold uppercase leading-none tracking-[0.16em] text-foreground/60">
        {format(d, "EEE", { locale: it })}
      </span>
      <span className="tabular mt-1.5 font-display text-[32px] font-semibold leading-none text-foreground">
        {format(d, "d")}
      </span>
      <span className="mt-1.5 text-[10px] font-bold uppercase leading-none tracking-[0.18em] text-gold-light">
        {format(d, "MMM", { locale: it })}
      </span>
    </div>
  );
}

// Titolo, con sopra un'etichetta facoltativa ("Multi-day", o la serie di
// cui fa parte un torneo).
function CardTitle({ eyebrow, children }: { eyebrow?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      {eyebrow ? (
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-light">
          <Layers size={13} className="shrink-0" />
          <span className="truncate">{eyebrow}</span>
        </span>
      ) : null}
      <h3 className="line-clamp-2 break-words font-display text-xl font-semibold leading-tight text-foreground transition-colors duration-300 group-hover:text-gold-light sm:text-2xl">
        {children}
      </h3>
    </div>
  );
}

// Garantito in grande, con accanto (più piccolo e in bianco) il garantito al
// primo. Se c'è solo il garantito al primo, diventa lui la cifra grande.
// Se non c'è nessuno dei due, il blocco non compare.
function Guaranteed({ label, amount, firstPrize }: { label: string; amount: number | null; firstPrize: number | null }) {
  const main = amount ? { label, value: amount } : firstPrize ? { label: "Garantito al primo", value: firstPrize } : null;
  if (!main) return null;
  const side = amount && firstPrize ? firstPrize : null;

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">{main.label}</span>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="tabular bg-gradient-to-b from-[#fbe3a0] to-[#d9ab35] bg-clip-text font-display text-[40px] font-bold leading-none text-transparent sm:text-[44px]">
          {formatNumberIt(main.value)}
        </span>
        {side ? (
          <span className="tabular whitespace-nowrap text-lg font-semibold leading-none text-foreground">
            {formatNumberIt(side)}
            <span className="ml-1.5 text-sm font-medium text-foreground/60">al primo</span>
          </span>
        ) : null}
      </div>
    </div>
  );
}

type Fact = { label: string; short?: string; value: string; unit?: string; gold?: boolean };

// Riga dei dati in fondo alla card (special price, buy-in, stack, livelli).
// Con quattro dati, sui telefoni più stretti diventa una griglia 2×2.
function Facts({ facts }: { facts: Fact[] }) {
  return (
    <dl
      className={cn(
        "mt-auto grid justify-between gap-x-4 gap-y-3 border-t border-white/10 pt-4",
        facts.length === 4
          ? "grid-cols-2 min-[380px]:grid-cols-[repeat(4,auto)]"
          : "grid-cols-[repeat(3,auto)]"
      )}
    >
      {facts.map((fact) => (
        <div key={fact.label} className="flex flex-col gap-1">
          <dt
            className={cn(
              "whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.14em]",
              fact.gold ? "text-gold-light/90" : "text-muted"
            )}
          >
            {fact.short ? (
              <>
                <span className="lg:hidden">{fact.short}</span>
                <span className="hidden lg:inline">{fact.label}</span>
              </>
            ) : (
              fact.label
            )}
          </dt>
          <dd
            className={cn(
              "tabular whitespace-nowrap text-base font-semibold lg:text-lg",
              fact.gold ? "text-gold-light" : "text-foreground"
            )}
          >
            {fact.value}
            {fact.unit ? <span className="ml-1 text-xs font-medium text-foreground/60">{fact.unit}</span> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}
