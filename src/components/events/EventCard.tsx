import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, Layers, Tag, Trophy } from "lucide-react";
import { format, parseISO } from "date-fns";
import { it } from "date-fns/locale";
import type { Event } from "@/lib/schemas/event";
import type { Series } from "@/lib/schemas/series";
import { formatNumberIt } from "@/lib/utils";

// Card dei prossimi tornei nella home: una per i tornei singoli (EventCard)
// e una per i multi-day (SeriesCard), con la stessa struttura:
// data → titolo → garantito in grande → dati in fondo. La locandina resta
// sullo sfondo, sfumata, lontana dal testo.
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
  const d = parseISO(event.date);

  return (
    <CardShell href={`/eventi/${event.slug}`} poster={event.images[0]} title={event.title} priority={priority}>
      <div className="flex items-center gap-3.5">
        <BigDay>{format(d, "d")}</BigDay>
        <DateLines
          top={format(d, "LLLL", { locale: it })}
          bottom={`${format(d, "EEEE", { locale: it })} · ore ${event.time}`}
        />
      </div>

      <CardTitle eyebrow={seriesTitle ? `${seriesTitle}${event.phase ? ` · ${event.phase}` : ""}` : undefined}>
        {event.title}
      </CardTitle>

      <Guaranteed
        label="Garantito"
        amount={event.guaranteed}
        firstPrize={event.firstPrize}
        extra={
          event.specialPrice != null ? (
            <Chip icon={<Tag size={13} />}>
              Special price <strong className="tabular font-semibold text-foreground">{formatNumberIt(event.specialPrice)}</strong>
            </Chip>
          ) : null
        }
      />

      <dl className="mt-auto grid grid-cols-[repeat(3,minmax(max-content,1fr))] border-t border-white/10 pt-4">
        <Fact label="Buy-in" value={formatNumberIt(event.buyIn)} />
        <Fact label="Stack" value={event.startingStack ? formatNumberIt(event.startingStack) : "—"} />
        <Fact
          label="Livelli"
          value={event.levelDurationMinutes ? String(event.levelDurationMinutes) : "—"}
          unit={event.levelDurationMinutes ? "min" : undefined}
        />
      </dl>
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
  const start = parseISO(series.startDate);
  const end = parseISO(series.endDate);
  const sameMonth = format(start, "yyyy-MM") === format(end, "yyyy-MM");

  return (
    <CardShell href={`/tornei/serie/${series.slug}`} poster={series.images[0]} title={series.title} priority={priority}>
      <div className="flex items-center gap-3.5">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <BigDay>{format(start, "d")}</BigDay>
          <ArrowRight size={18} aria-label="fino a" className="shrink-0 text-gold/80" />
          <BigDay>{format(end, "d")}</BigDay>
        </div>
        <DateLines
          top={
            sameMonth
              ? format(start, "LLLL", { locale: it })
              : `${format(start, "LLL", { locale: it })} → ${format(end, "LLL", { locale: it })}`
          }
          bottom={`${format(start, "EEE", { locale: it })} → ${format(end, "EEE", { locale: it })}`}
        />
      </div>

      <CardTitle eyebrow="Multi-day">{series.title}</CardTitle>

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
          className="object-cover object-top opacity-[0.16] transition-[transform,opacity] sm:opacity-[0.22] duration-700 ease-out group-hover:scale-105 group-hover:opacity-35"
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

function BigDay({ children }: { children: React.ReactNode }) {
  return (
    <span className="tabular font-display text-[38px] font-semibold leading-none text-foreground sm:text-[44px]">
      {children}
    </span>
  );
}

function DateLines({ top, bottom }: { top: string; bottom: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 whitespace-nowrap">
      <span className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-light">{top}</span>
      <span className="text-sm capitalize text-foreground/80">{bottom}</span>
    </div>
  );
}

// Titolo, con sopra un'etichetta facoltativa ("Multi-day", o la serie di
// cui fa parte un torneo).
function CardTitle({ eyebrow, children }: { eyebrow?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {eyebrow ? (
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-light">
          <Layers size={13} className="shrink-0" />
          <span className="truncate">{eyebrow}</span>
        </span>
      ) : null}
      <h3 className="line-clamp-2 break-words font-display text-2xl font-semibold leading-tight text-foreground transition-colors duration-300 group-hover:text-gold-light sm:text-[28px]">
        {children}
      </h3>
    </div>
  );
}

function Chip({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[13px] text-foreground/80 backdrop-blur">
      <span className="text-gold-light">{icon}</span>
      {children}
    </span>
  );
}

// Garantito in grande, con sotto il garantito al primo (e lo special price
// nei tornei singoli). Se c'è solo il garantito al primo, diventa lui la
// cifra grande. Se non c'è nessuno dei due, compaiono solo le eventuali
// altre etichette.
function Guaranteed({
  label,
  amount,
  firstPrize,
  extra,
}: {
  label: string;
  amount: number | null;
  firstPrize: number | null;
  extra?: React.ReactNode;
}) {
  const main = amount ? { label, value: amount } : firstPrize ? { label: "Garantito al primo", value: firstPrize } : null;
  const showFirst = Boolean(amount && firstPrize);
  if (!main && !extra) return null;

  return (
    <div className="flex flex-col gap-3">
      {main ? (
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">{main.label}</span>
          <span className="tabular bg-gradient-to-b from-[#fbe3a0] to-[#d9ab35] bg-clip-text font-display text-5xl font-bold leading-none text-transparent sm:text-[56px]">
            {formatNumberIt(main.value)}
          </span>
        </div>
      ) : null}
      {showFirst || extra ? (
        <div className="flex flex-wrap gap-2">
          {showFirst ? (
            <Chip icon={<Trophy size={13} />}>
              Al primo <strong className="tabular font-semibold text-foreground">{formatNumberIt(firstPrize!)}</strong>
            </Chip>
          ) : null}
          {extra}
        </div>
      ) : null}
    </div>
  );
}

function Fact({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="flex flex-col gap-1 border-l border-white/10 px-3 first:border-l-0 first:pl-0 last:pr-0 sm:px-4">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</dt>
      <dd className="tabular whitespace-nowrap text-base font-semibold text-foreground sm:text-lg">
        {value}
        {unit ? <span className="ml-1 text-xs font-medium text-foreground/60">{unit}</span> : null}
      </dd>
    </div>
  );
}
