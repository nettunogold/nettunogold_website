import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ChevronRight, Coins, Layers, Tag, Ticket, Timer } from "lucide-react";
import type { Event } from "@/lib/schemas/event";
import type { Series } from "@/lib/schemas/series";
import { formatNumberIt } from "@/lib/utils";
import { DateRangeTile, DateTile, StatStrip } from "@/components/events/card-parts";

// Card dei prossimi tornei nella home: una per i tornei singoli (EventCard)
// e una per i multi-day (SeriesCard), con la stessa struttura.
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
  return (
    <Link href={`/eventi/${event.slug}`} className="card-modern group flex w-full flex-col overflow-hidden">
      <Poster src={event.images[0]} alt={`Locandina ${event.title}`} priority={priority} />

      <div className="flex flex-1 flex-col gap-4 p-3.5 min-[360px]:p-4 sm:p-5">
        <div className="flex items-center gap-3.5">
          <DateTile date={event.date} time={event.time} />
          <CardTitle
            title={event.title}
            tag={seriesTitle ? `${seriesTitle}${event.phase ? ` · ${event.phase}` : ""}` : undefined}
          />
        </div>

        <GuaranteedBox label="Garantito" amount={event.guaranteed} firstPrize={event.firstPrize} />

        <div className="mt-auto flex flex-col gap-2">
          {event.specialPrice != null ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-gold/30 bg-gold/[0.04] px-3 py-2">
              <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-gold-light/90">
                <Tag size={12} className="shrink-0" />
                Special price
              </span>
              <span className="tabular text-[15px] font-semibold leading-tight text-gold-light">
                {formatNumberIt(event.specialPrice)}
              </span>
            </div>
          ) : null}
          {/* Sempre tre colonne (con il trattino se un dato manca): le card
              affiancate restano allineate. */}
          <StatStrip
            dense
            items={[
              { label: "Buy-in", value: formatNumberIt(event.buyIn), icon: Ticket },
              { label: "Stack", value: event.startingStack ? formatNumberIt(event.startingStack) : "—", icon: Layers },
              {
                label: "Livelli",
                value: event.levelDurationMinutes ? `${event.levelDurationMinutes} min` : "—",
                icon: Timer,
              },
            ]}
          />
        </div>
      </div>
    </Link>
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
  const tag = `Multi-day${flightCount > 0 ? ` · ${flightCount} ${flightCount === 1 ? "tappa" : "tappe"}` : ""}`;

  return (
    <Link href={`/tornei/serie/${series.slug}`} className="card-modern group flex w-full flex-col overflow-hidden">
      <Poster src={series.images[0]} alt={`Locandina ${series.title}`} priority={priority} />

      <div className="flex flex-1 flex-col gap-4 p-3.5 min-[360px]:p-4 sm:p-5">
        <div className="flex items-center gap-3.5">
          <DateRangeTile start={series.startDate} end={series.endDate} />
          <CardTitle title={series.title} tag={tag} />
        </div>

        <GuaranteedBox label="Garantito complessivo" amount={series.guaranteed} firstPrize={series.firstPrize} />

        <span className="mt-auto flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-black/45 px-3 py-2.5 text-sm font-medium text-foreground/80 transition-colors duration-300 group-hover:text-gold-light">
          Programma e tappe
          <ChevronRight size={16} className="shrink-0 transition-transform duration-300 group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

function Poster({ src, alt, priority }: { src: string; alt: string; priority: boolean }) {
  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden sm:aspect-[16/10]">
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        className="object-cover transition-transform duration-700 ease-out group-hover:scale-110"
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d10] via-[#0d0d10]/10 to-transparent" />
      <span className="glass absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-gold-light opacity-0 transition-all duration-300 group-hover:opacity-100">
        <ArrowUpRight size={16} />
      </span>
    </div>
  );
}

function CardTitle({ title, tag }: { title: string; tag?: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      {tag ? (
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-gold-light/90">
          <Layers size={12} className="shrink-0" />
          <span className="truncate">{tag}</span>
        </span>
      ) : null}
      <h3 className="line-clamp-2 break-words font-display text-lg font-semibold leading-snug text-foreground transition-colors duration-300 group-hover:text-gold-light sm:text-xl">
        {title}
      </h3>
    </div>
  );
}

// Garantito in risalto, con il garantito al primo accanto. Se c'è solo il
// garantito al primo, diventa lui la cifra principale. Se non c'è nessuno
// dei due, il riquadro non compare.
function GuaranteedBox({
  label,
  amount,
  firstPrize,
}: {
  label: string;
  amount: number | null;
  firstPrize: number | null;
}) {
  const main = amount ? { label, value: amount } : firstPrize ? { label: "Garantito al primo", value: firstPrize } : null;
  if (!main) return null;
  const side = amount && firstPrize ? firstPrize : null;

  return (
    <div className="flex items-end justify-between gap-3 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 shadow-[0_0_24px_-10px_rgba(201,162,39,0.8)]">
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-gold-light">
          <Coins size={12} className="shrink-0" />
          {main.label}
        </span>
        <span className="tabular font-display text-[28px] font-bold leading-none text-gold-gradient">
          {formatNumberIt(main.value)}
        </span>
      </div>
      {side ? (
        <div className="flex shrink-0 flex-col items-end gap-1.5 border-l border-gold/20 pl-3">
          <span className="text-[10px] font-semibold uppercase leading-none tracking-[0.14em] text-gold-light/80">
            Al primo
          </span>
          <span className="tabular text-lg font-bold leading-none text-gold-light">{formatNumberIt(side)}</span>
        </div>
      ) : null}
    </div>
  );
}
