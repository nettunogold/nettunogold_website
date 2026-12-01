"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, ChevronLeft, Download, Mail, Phone, RotateCcw, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice, Spinner } from "@/components/account/ui";
import { formatPhone } from "@/lib/account/profile";
import {
  adminErrorMessage,
  adminEventRegistrations,
  adminEvents,
  adminEventTimeline,
  adminRemoveRegistration,
  adminRestoreRegistration,
  exportRegistrations,
  fmtBirth,
  fmtDate,
  fmtDateTime,
  fmtEventShort,
  type AdminEvent,
  type AdminRegistration,
  type EventTimeline,
} from "@/lib/admin/admin";
import { cn } from "@/lib/utils";
import { CumulativeLines, SERIES_BLUE, SERIES_GOLD, type Cumulative } from "./charts";
import { SearchInput, Tag, TextAction } from "./parts";

// Tornei del Portale: elenco con numero di iscritti, e per il torneo scelto
// andamento delle iscrizioni, lista iscritti, Excel, rimozione e ripristino.
// Su telefono si vede una cosa alla volta (elenco oppure torneo), su computer
// le due colonne affiancate.

/** Data in ora italiana come AAAA-MM-GG. */
const romeDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(d);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

// Oltre questo, i giorni più lontani si sommano nel primo punto del grafico.
const MAX_CHART_DAYS = 45;

function EventList({
  events,
  selected,
  onSelect,
  now,
}: {
  events: AdminEvent[];
  selected: string | null;
  onSelect: (key: string) => void;
  now: number;
}) {
  const upcoming = events.filter((e) => new Date(e.starts_at).getTime() > now);
  const past = events.filter((e) => new Date(e.starts_at).getTime() <= now).reverse();

  const group = (title: string, list: AdminEvent[]) =>
    list.length > 0 && (
      <div className="flex flex-col gap-1.5">
        <h3 className="px-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{title}</h3>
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
                {e.removed ? (
                  <Tag tone="red">Eliminato</Tag>
                ) : !e.published ? (
                  <Tag tone="amber">Bozza</Tag>
                ) : e.registrations_open ? (
                  <Tag tone="gold">Online</Tag>
                ) : null}
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end">
              <span className="font-display text-xl font-bold tabular-nums text-foreground">{e.registered_count}</span>
              <span className="text-[10px] uppercase tracking-wider text-muted">iscritti</span>
            </span>
          </button>
        ))}
      </div>
    );

  if (events.length === 0) {
    return <p className="p-4 text-sm text-muted">Nessun torneo nel database.</p>;
  }
  return (
    <div className="flex flex-col gap-5">
      {group("Prossimi", upcoming)}
      {group("Passati", past)}
    </div>
  );
}

function RegistrationRow({
  reg,
  busy,
  onRemove,
  onRestore,
}: {
  reg: AdminRegistration;
  busy: boolean;
  onRemove: (reason: string) => void;
  onRestore: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState("");
  const removed = reg.status === "removed";
  const name = reg.user_id ? `${reg.last_name ?? ""} ${reg.first_name ?? ""}`.trim() || "—" : "Account eliminato";

  return (
    <li className={cn("flex flex-col gap-3 border-b border-white/[0.06] py-4 last:border-b-0", removed && "opacity-60")}>
      <div className="flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap">
        <div className="flex min-w-0 flex-col gap-1 sm:flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className={cn("font-semibold text-foreground", removed && "line-through")}>{name}</span>
            {reg.possible_duplicate && <Tag tone="amber">Possibile doppione</Tag>}
            {reg.account_status === "blocked" && <Tag tone="red">Bloccato</Tag>}
            {removed && <Tag tone="muted">Rimosso</Tag>}
            {reg.source === "app" && <Tag tone="muted">App</Tag>}
          </span>
          <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            {reg.phone && (
              <a href={`tel:${reg.phone}`} className="inline-flex items-center gap-1 hover:text-gold-light">
                <Phone size={12} aria-hidden />
                {formatPhone(reg.phone)}
              </a>
            )}
            {reg.email && (
              <a href={`mailto:${reg.email}`} className="inline-flex min-w-0 items-center gap-1 break-all hover:text-gold-light">
                <Mail size={12} aria-hidden />
                {reg.email}
              </a>
            )}
            {reg.birth_date && <span>Nato il {fmtBirth(reg.birth_date)}</span>}
            <span>Iscritto il {fmtDateTime(reg.registered_at)}</span>
          </span>
        </div>
        {reg.user_id && !confirm && (
          <div className="shrink-0">
            {removed ? (
              <TextAction onClick={onRestore} disabled={busy}>
                <RotateCcw size={13} aria-hidden />
                Ripristina
              </TextAction>
            ) : (
              <TextAction onClick={() => setConfirm(true)} danger disabled={busy}>
                <UserMinus size={13} aria-hidden />
                Rimuovi
              </TextAction>
            )}
          </div>
        )}
      </div>
      {confirm && (
        <div className="flex flex-col gap-2 rounded-2xl border border-red-400/20 bg-red-500/[0.05] p-3 sm:flex-row sm:items-center">
          <input
            className="field min-h-[40px] flex-1 py-1.5 text-sm"
            placeholder="Motivo (facoltativo, resta nel registro)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
          />
          <div className="flex gap-2">
            <TextAction
              danger
              disabled={busy}
              onClick={() => {
                onRemove(reason);
                setConfirm(false);
                setReason("");
              }}
            >
              {busy ? <Spinner className="h-3 w-3" /> : null}
              Conferma rimozione
            </TextAction>
            <TextAction onClick={() => setConfirm(false)}>Annulla</TextAction>
          </div>
        </div>
      )}
    </li>
  );
}

/** Chi ha annullato da solo: elenco a parte, chiuso di default. */
function CancelledList({ regs }: { regs: AdminRegistration[] }) {
  const [open, setOpen] = useState(false);
  if (regs.length === 0) return null;
  return (
    <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex min-h-10 items-center gap-2 self-start text-sm font-semibold text-muted transition-colors hover:text-foreground"
      >
        <ChevronDown size={16} aria-hidden className={cn("transition-transform", open && "rotate-180")} />
        Hanno annullato ({regs.length})
      </button>
      {open && (
        <ul className="flex flex-col">
          {regs.map((r, i) => (
            <li
              key={r.user_id ?? `anon-${i}`}
              className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-white/[0.04] py-2.5 text-sm last:border-b-0"
            >
              <span className="text-foreground/85">
                {r.user_id ? `${r.last_name ?? ""} ${r.first_name ?? ""}`.trim() || "—" : "Account eliminato"}
              </span>
              <span className="text-xs text-muted">
                iscritto il {fmtDate(r.registered_at)}
                {r.cancelled_at && ` · annullato il ${fmtDateTime(r.cancelled_at)}`}
              </span>
            </li>
          ))}
        </ul>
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

function EventDetail({ event, onChanged, onBack }: { event: AdminEvent; onChanged: () => void; onBack: () => void }) {
  const [regs, setRegs] = useState<AdminRegistration[] | null>(null);
  const [timeline, setTimeline] = useState<EventTimeline | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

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
  }, [event.key, reloadTick]);

  const listed = useMemo(() => (regs ?? []).filter((r) => r.status !== "cancelled"), [regs]);
  const cancelled = useMemo(() => (regs ?? []).filter((r) => r.status === "cancelled"), [regs]);
  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return listed;
    return listed.filter((r) => [r.first_name, r.last_name, r.email, r.phone].some((v) => v?.toLowerCase().includes(q)));
  }, [listed, filter]);

  async function act(userId: string, fn: () => Promise<void>) {
    setBusy(userId);
    setError(null);
    try {
      await fn();
      setReloadTick((t) => t + 1);
      onChanged();
    } catch (err) {
      setError(adminErrorMessage(err));
    }
    setBusy(null);
  }

  const active = listed.filter((r) => r.status === "registered").length;
  const removedCount = listed.length - active;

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
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">{event.title}</h2>
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted first-letter:uppercase">
              {fmtEventShort(event.starts_at)}
              {event.removed ? (
                <Tag tone="red">Eliminato</Tag>
              ) : !event.published ? (
                <Tag tone="amber">Bozza</Tag>
              ) : event.registrations_open ? (
                <Tag tone="gold">Iscrizioni online aperte</Tag>
              ) : (
                <Tag tone="muted">Iscrizioni online chiuse</Tag>
              )}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => regs && exportRegistrations(event, regs)}
            disabled={!regs || active === 0}
          >
            <Download size={16} aria-hidden />
            Scarica Excel
          </Button>
        </header>

        <dl className="grid grid-cols-3 gap-3">
          {[
            { label: "Iscritti", value: regs ? active : "…" },
            { label: "Hanno annullato", value: regs ? cancelled.length : "…" },
            { label: "Rimossi dal club", value: regs ? removedCount : "…" },
          ].map((s) => (
            <div key={s.label} className="flex flex-col gap-0.5 rounded-2xl border border-white/[0.06] px-3 py-2.5 sm:px-4">
              <dt className="text-[11px] text-muted sm:text-xs">{s.label}</dt>
              <dd className="font-display text-2xl font-bold text-foreground">{s.value}</dd>
            </div>
          ))}
        </dl>

        {timeline && <TimelineChart timeline={timeline} />}

        <p className="text-xs leading-relaxed text-muted">
          {!event.registrations_open && !event.removed && "Iscrizioni online spente per questo torneo. "}
          <Link
            href={`/admin/palinsesto?torneo=${encodeURIComponent(event.key)}`}
            className="font-semibold text-gold-light underline underline-offset-2"
          >
            Modifica il torneo nel Palinsesto
          </Link>
          {!event.registrations_open && !event.removed && " per accenderle."}
        </p>
      </div>

      <div className="card-static flex flex-col gap-4 p-4 sm:p-7">
        <h3 className="text-sm font-semibold text-foreground">Lista iscritti</h3>
        {listed.length > 6 && <SearchInput value={filter} onChange={setFilter} placeholder="Cerca tra gli iscritti" />}
        {error && <Notice tone="error">{error}</Notice>}

        {regs === null && !error ? (
          <div className="flex justify-center py-8 text-gold-light">
            <Spinner className="h-5 w-5" />
          </div>
        ) : shown.length === 0 ? (
          <p className="py-2 text-sm text-muted">{filter ? "Nessun iscritto corrisponde alla ricerca." : "Ancora nessun iscritto."}</p>
        ) : (
          <ul className="-my-2 flex flex-col">
            {shown.map((r, i) => (
              <RegistrationRow
                key={r.user_id ?? `anon-${i}`}
                reg={r}
                busy={busy === r.user_id}
                onRemove={(reason) => r.user_id && act(r.user_id, () => adminRemoveRegistration(event.key, r.user_id!, reason))}
                onRestore={() => r.user_id && act(r.user_id, () => adminRestoreRegistration(event.key, r.user_id!))}
              />
            ))}
          </ul>
        )}
        <CancelledList regs={cancelled} />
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
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    adminEvents().then(
      (events) => !cancelled && setLoaded({ events, now: Date.now() }),
      (err) => !cancelled && setError(adminErrorMessage(err))
    );
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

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

  // Su computer, senza scelta, si apre il prossimo torneo.
  const fallback =
    loaded.events.find((e) => new Date(e.starts_at).getTime() > loaded.now) ?? loaded.events.at(-1) ?? null;
  const chosen = loaded.events.find((e) => e.key === selectedKey) ?? null;
  const event = chosen ?? fallback;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
      <div
        className={cn(
          "card-static p-2 lg:sticky lg:top-6 lg:block lg:max-h-[calc(100svh-3rem)] lg:overflow-y-auto",
          chosen && "hidden"
        )}
      >
        <EventList events={loaded.events} selected={event?.key ?? null} onSelect={select} now={loaded.now} />
      </div>
      <div className={cn(!chosen && "hidden lg:block")}>
        {event ? (
          <EventDetail
            key={event.key}
            event={event}
            onChanged={() => setReloadTick((t) => t + 1)}
            onBack={() => select(null)}
          />
        ) : (
          <div className="card-static p-6 text-sm text-muted">Scegli un torneo dall&apos;elenco.</div>
        )}
      </div>
    </div>
  );
}
