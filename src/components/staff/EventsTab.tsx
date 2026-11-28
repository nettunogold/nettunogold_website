"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Mail, Phone, RotateCcw, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice, Spinner } from "@/components/account/ui";
import { formatPhone } from "@/lib/account/profile";
import {
  adminErrorMessage,
  adminEventRegistrations,
  adminEvents,
  adminRemoveRegistration,
  adminRestoreRegistration,
  exportRegistrations,
  fmtBirth,
  fmtDateTime,
  fmtEventShort,
  type AdminEvent,
  type AdminRegistration,
} from "@/lib/staff/admin";
import { cn } from "@/lib/utils";
import { SearchInput, Tag, TextAction } from "./parts";

// Scheda "Tornei": elenco tornei con numero di iscritti, iscritti del torneo
// scelto, download Excel, rimozione e ripristino delle iscrizioni.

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
            className={cn(
              "flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors",
              selected === e.key ? "border-gold/40 bg-gold/[0.08]" : "border-transparent hover:bg-white/[0.04]"
            )}
          >
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate font-semibold text-foreground">{e.title}</span>
              <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                {fmtEventShort(e.starts_at)}
                {e.removed ? <Tag tone="red">Eliminato</Tag> : e.registrations_open ? <Tag tone="gold">Online</Tag> : null}
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end">
              <span className="font-display text-xl font-bold tabular text-gold-light">{e.registered_count}</span>
              <span className="text-[10px] uppercase tracking-wider text-muted">iscritti</span>
            </span>
          </button>
        ))}
      </div>
    );

  if (events.length === 0) {
    return <p className="p-4 text-sm text-muted">Nessun torneo nel database. I tornei arrivano a ogni «Pubblica sul sito».</p>;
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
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

function EventDetail({ event, onChanged }: { event: AdminEvent; onChanged: () => void }) {
  const [regs, setRegs] = useState<AdminRegistration[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    adminEventRegistrations(event.key).then(
      (data) => {
        if (cancelled) return;
        setRegs(data);
        setError(null);
      },
      (err) => !cancelled && setError(adminErrorMessage(err))
    );
    return () => {
      cancelled = true;
    };
  }, [event.key, reloadTick]);

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!regs || !q) return regs ?? [];
    return regs.filter((r) =>
      [r.first_name, r.last_name, r.email, r.phone].some((v) => v?.toLowerCase().includes(q))
    );
  }, [regs, filter]);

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

  const active = regs?.filter((r) => r.status === "registered").length ?? 0;

  return (
    <div className="card-static flex flex-col gap-5 p-5 sm:p-7">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">{event.title}</h2>
          <p className="text-sm text-muted first-letter:uppercase">
            {fmtEventShort(event.starts_at)} · <strong className="text-gold-light">{active}</strong> iscritti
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

      {!event.registrations_open && !event.removed && (
        <p className="text-xs leading-relaxed text-muted">
          Iscrizioni online spente per questo torneo: si accendono dal pannello contenuti (ISCRIZIONI ONLINE) e valgono dal
          prossimo «Pubblica sul sito».
        </p>
      )}

      {regs && regs.length > 6 && <SearchInput value={filter} onChange={setFilter} placeholder="Cerca tra gli iscritti" />}
      {error && <Notice tone="error">{error}</Notice>}

      {regs === null && !error ? (
        <div className="flex justify-center py-8 text-gold-light">
          <Spinner className="h-5 w-5" />
        </div>
      ) : shown.length === 0 ? (
        <p className="py-4 text-sm text-muted">{filter ? "Nessun iscritto corrisponde alla ricerca." : "Ancora nessun iscritto."}</p>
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
    </div>
  );
}

export function EventsTab() {
  const [loaded, setLoaded] = useState<{ events: AdminEvent[]; now: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    adminEvents().then(
      (events) => {
        if (cancelled) return;
        const now = Date.now();
        setLoaded({ events, now });
        // Primo caricamento: si apre il prossimo torneo.
        setSelected((cur) => cur ?? events.find((e) => new Date(e.starts_at).getTime() > now)?.key ?? events.at(-1)?.key ?? null);
      },
      (err) => !cancelled && setError(adminErrorMessage(err))
    );
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!loaded) {
    return (
      <div className="flex justify-center py-16 text-gold-light">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  const event = loaded.events.find((e) => e.key === selected) ?? null;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
      <div className="card-static max-h-none p-2 lg:sticky lg:top-[calc(var(--header-h)+1rem)] lg:max-h-[calc(100vh-var(--header-h)-2rem)] lg:overflow-y-auto">
        <EventList events={loaded.events} selected={selected} onSelect={setSelected} now={loaded.now} />
      </div>
      {event ? (
        <EventDetail key={event.key} event={event} onChanged={() => setReloadTick((t) => t + 1)} />
      ) : (
        <div className="card-static p-6 text-sm text-muted">Scegli un torneo dall&apos;elenco.</div>
      )}
    </div>
  );
}
