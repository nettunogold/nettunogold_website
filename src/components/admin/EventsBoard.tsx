"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, Download, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice, Spinner } from "@/components/account/ui";
import {
  adminErrorMessage,
  adminEventRegistrations,
  adminEvents,
  adminEventTimeline,
  fmtDate,
  fmtEventShort,
  type AdminEvent,
  type AdminRegistration,
  type EventTimeline,
} from "@/lib/admin/admin";
import { cn } from "@/lib/utils";
import { CumulativeLines, SERIES_BLUE, SERIES_GOLD, type Cumulative } from "./charts";
import { downloadRegistrationsExcel } from "./EventRegistrations";
import { Tag } from "./parts";

// Tornei della Panoramica: elenco dei prossimi o dei passati (si sceglie con
// due pulsanti) e, per il torneo scelto, iscritti, andamento, «Lista iscritti»
// ed Excel. Su telefono si vede una cosa alla volta (elenco oppure torneo), su
// computer le due colonne affiancate.

type Tab = "upcoming" | "past";

/** Data in ora italiana come AAAA-MM-GG. */
const romeDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(d);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

// Oltre questo, i giorni più lontani si sommano nel primo punto del grafico.
const MAX_CHART_DAYS = 45;

function EventTag({ event, long }: { event: AdminEvent; long?: boolean }) {
  if (event.removed) return <Tag tone="red">Eliminato</Tag>;
  if (!event.published) return <Tag tone="amber">Bozza</Tag>;
  if (event.registrations_open) return <Tag tone="gold">{long ? "Iscrizioni online aperte" : "Online"}</Tag>;
  return long ? <Tag tone="muted">Iscrizioni online chiuse</Tag> : null;
}

function EventList({
  upcoming,
  past,
  tab,
  onTab,
  selected,
  onSelect,
}: {
  upcoming: AdminEvent[];
  past: AdminEvent[];
  tab: Tab;
  onTab: (t: Tab) => void;
  selected: string | null;
  onSelect: (key: string) => void;
}) {
  const list = tab === "upcoming" ? upcoming : past;
  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "upcoming", label: "Prossimi", count: upcoming.length },
    { key: "past", label: "Passati", count: past.length },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label="Quali tornei mostrare" className="grid grid-cols-2 gap-1 rounded-2xl bg-white/[0.04] p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => onTab(t.key)}
            className={cn(
              "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors",
              tab === t.key ? "bg-gold/15 text-gold-light" : "text-foreground/70 hover:text-foreground"
            )}
          >
            {t.label}
            <span className={cn("text-xs tabular-nums", tab === t.key ? "text-gold-light/80" : "text-muted")}>{t.count}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="px-3 py-4 text-sm text-muted">{tab === "upcoming" ? "Nessun torneo in programma." : "Nessun torneo passato."}</p>
      ) : (
        <div className="flex flex-col gap-1.5" role="tabpanel">
          {list.map((e) => (
            <button
              key={e.key}
              type="button"
              onClick={() => onSelect(e.key)}
              aria-current={selected === e.key ? "true" : undefined}
              className={cn(
                "flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors",
                selected === e.key ? "border-gold/40 bg-gold/[0.08]" : "border-transparent hover:bg-white/[0.04]"
              )}
            >
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate font-semibold text-foreground">{e.title}</span>
                <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                  {fmtEventShort(e.starts_at)}
                  <EventTag event={e} />
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className="font-display text-xl font-bold tabular-nums text-foreground">{e.registered_count}</span>
                <span className="text-[10px] uppercase tracking-wider text-muted">iscritti</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function toCumulative(
  points: { d: number; n: number }[],
  maxDay: number,
  lastDay: number,
  label: string,
  color: string
): Cumulative {
  const byDay = new Map<number, number>();
  for (let d = maxDay; d >= 0; d--) {
    byDay.set(
      d,
      points.reduce((sum, p) => (Math.min(p.d, maxDay) >= d ? sum + p.n : sum), 0)
    );
  }
  return { label, color, byDay, lastDay };
}

function TimelineChart({ timeline }: { timeline: EventTimeline }) {
  const today = romeDay(new Date());
  const startDay = romeDay(new Date(timeline.starts_at));
  // Torneo futuro: la linea si ferma a oggi. Passato: arriva al giorno del torneo.
  const daysLeft = Math.max(0, daysBetween(today, startDay));
  const allPoints = [...timeline.points, ...(timeline.previous?.points ?? [])];
  if (allPoints.length === 0) {
    return <p className="text-sm text-muted">Il grafico dell&apos;andamento compare con le prime iscrizioni.</p>;
  }
  const maxDay = Math.min(MAX_CHART_DAYS, Math.max(7, daysLeft, ...allPoints.map((p) => p.d)));
  const series = [toCumulative(timeline.points, maxDay, Math.min(daysLeft, maxDay), "Questo torneo", SERIES_GOLD)];
  if (timeline.previous) {
    series.push(
      toCumulative(timeline.previous.points, maxDay, 0, `Edizione del ${fmtDate(timeline.previous.starts_at)}`, SERIES_BLUE)
    );
  }
  return (
    <CumulativeLines
      title="Andamento delle iscrizioni"
      subtitle={
        timeline.previous
          ? "Iscritti accumulati giorno per giorno, confrontati con l'edizione precedente"
          : "Iscritti accumulati giorno per giorno fino al torneo"
      }
      series={series}
      maxDay={maxDay}
    />
  );
}

function EventDetail({ event, onBack }: { event: AdminEvent; onBack: () => void }) {
  const [regs, setRegs] = useState<AdminRegistration[] | null>(null);
  const [timeline, setTimeline] = useState<EventTimeline | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [excelNote, setExcelNote] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([adminEventRegistrations(event.key), adminEventTimeline(event.key)]).then(
      ([data, tl]) => {
        if (cancelled) return;
        setRegs(data);
        setTimeline(tl);
        setError(null);
      },
      (err) => !cancelled && setError(adminErrorMessage(err))
    );
    return () => {
      cancelled = true;
    };
  }, [event.key]);

  const active = regs?.filter((r) => r.status === "registered").length ?? null;
  const cancelledCount = regs?.filter((r) => r.status === "cancelled").length ?? null;

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-10 items-center gap-1 self-start text-sm font-medium text-muted transition-colors hover:text-foreground lg:hidden"
      >
        <ChevronLeft size={18} aria-hidden /> Tutti i tornei
      </button>

      <div className="card-static flex flex-col gap-6 p-4 sm:p-7">
        <header className="flex flex-col gap-1.5">
          <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">{event.title}</h2>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted first-letter:uppercase">
            {fmtEventShort(event.starts_at)}
            <EventTag event={event} long />
          </p>
        </header>

        {/* Il numero che conta è quello degli iscritti; chi ha annullato è un'informazione in più. */}
        <div className="flex flex-col gap-1">
          <p className="flex items-baseline gap-2">
            <span className="font-display text-4xl font-bold tabular-nums tracking-tight text-foreground">{active ?? "…"}</span>
            <span className="text-sm font-semibold text-foreground/80">{active === 1 ? "iscritto" : "iscritti"}</span>
          </p>
          {cancelledCount != null && (
            <p className="text-xs text-muted">
              {cancelledCount === 0 ? "Nessuno ha annullato" : cancelledCount === 1 ? "1 ha annullato" : `${cancelledCount} hanno annullato`}
            </p>
          )}
        </div>

        {error && <Notice tone="error">{error}</Notice>}

        {timeline && <TimelineChart timeline={timeline} />}

        <p className="text-xs leading-relaxed text-muted">
          {!event.registrations_open && !event.removed && "Iscrizioni online spente per questo torneo. "}
          <Link
            href={`/admin/tornei?torneo=${encodeURIComponent(event.key)}`}
            className="font-semibold text-gold-light underline underline-offset-2"
          >
            Modifica il torneo
          </Link>
          {!event.registrations_open && !event.removed && " per accenderle."}
        </p>

        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            {/* Sui telefoni più stretti (sotto 360 px) solo il testo, senza icona. */}
            <Button href={`/admin/iscritti?torneo=${encodeURIComponent(event.key)}`} variant="secondary" size="sm" className="w-full px-3">
              <Users size={16} aria-hidden className="max-[359px]:hidden" />
              Lista iscritti
            </Button>
            <Button
              type="button"
              size="sm"
              className="w-full px-3"
              disabled={!regs}
              onClick={() => regs && setExcelNote(downloadRegistrationsExcel(event, regs))}
            >
              <Download size={16} aria-hidden className="max-[359px]:hidden" />
              Scarica Excel
            </Button>
          </div>
          {excelNote && <Notice tone="error">{excelNote}</Notice>}
        </div>
      </div>
    </div>
  );
}

/**
 * selectedKey arriva dall'indirizzo (?torneo=...): su telefono decide se si
 * vede l'elenco o il torneo, e il tasto «indietro» del telefono funziona.
 */
export function EventsBoard({ selectedKey }: { selectedKey: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [loaded, setLoaded] = useState<{ events: AdminEvent[]; now: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // null = non ancora scelto: si parte dalla scheda del torneo aperto.
  const [tab, setTab] = useState<Tab | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminEvents().then(
      (events) => !cancelled && setLoaded({ events, now: Date.now() }),
      (err) => !cancelled && setError(adminErrorMessage(err))
    );
    return () => {
      cancelled = true;
    };
  }, []);

  function select(key: string | null) {
    router.push(key ? `${pathname}?torneo=${encodeURIComponent(key)}` : pathname, { scroll: false });
    if (window.innerWidth < 1024) window.scrollTo({ top: 0 });
  }

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!loaded) {
    return (
      <div className="flex justify-center py-16 text-gold-light">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  const isPast = (e: AdminEvent) => new Date(e.starts_at).getTime() <= loaded.now;
  const upcoming = loaded.events.filter((e) => !isPast(e));
  const past = loaded.events.filter(isPast).reverse();

  // Su computer, senza scelta, si apre il prossimo torneo (o l'ultimo passato).
  const fallback = upcoming[0] ?? past[0] ?? null;
  const chosen = loaded.events.find((e) => e.key === selectedKey) ?? null;
  const event = chosen ?? fallback;
  const shownTab: Tab = tab ?? (event && isPast(event) ? "past" : "upcoming");

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
      <div
        className={cn(
          "card-static p-2 lg:sticky lg:top-6 lg:block lg:max-h-[calc(100svh-3rem)] lg:overflow-y-auto",
          chosen && "hidden"
        )}
      >
        {loaded.events.length === 0 ? (
          <p className="p-4 text-sm text-muted">Nessun torneo nel database.</p>
        ) : (
          <EventList upcoming={upcoming} past={past} tab={shownTab} onTab={setTab} selected={event?.key ?? null} onSelect={select} />
        )}
      </div>
      <div className={cn(!chosen && "hidden lg:block")}>
        {event ? (
          <EventDetail key={event.key} event={event} onBack={() => select(null)} />
        ) : (
          <div className="card-static p-6 text-sm text-muted">Scegli un torneo dall&apos;elenco.</div>
        )}
      </div>
    </div>
  );
}
