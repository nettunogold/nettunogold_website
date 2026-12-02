"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronDown, ChevronLeft, Download, Mail, Phone, RotateCcw, UserMinus } from "lucide-react";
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
  fmtDate,
  fmtDateTime,
  fmtEventShort,
  type AdminEvent,
  type AdminRegistration,
} from "@/lib/admin/admin";
import { cn } from "@/lib/utils";
import { SearchInput, Tag, TextAction } from "./parts";

// Lista iscritti di un torneo (/admin/iscritti?torneo=<chiave>), aperta dalla
// Panoramica: tutti gli iscritti con contatti, ricerca, Excel, rimozione e
// ripristino; chi ha annullato in un elenco a parte, chiuso.

/**
 * Scarica l'Excel degli iscritti. Senza iscritti non scarica un file vuoto:
 * restituisce il messaggio da mostrare.
 */
export function downloadRegistrationsExcel(event: AdminEvent, regs: AdminRegistration[]): string | null {
  if (!regs.some((r) => r.status === "registered")) {
    return "Ancora nessun iscritto: l'Excel si può scaricare dal primo iscritto in poi.";
  }
  exportRegistrations(event, regs);
  return null;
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

export function EventRegistrations() {
  const eventKey = useSearchParams().get("torneo");
  const [event, setEvent] = useState<AdminEvent | null | undefined>(undefined);
  const [regs, setRegs] = useState<AdminRegistration[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [excelNote, setExcelNote] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!eventKey) return;
    let cancelled = false;
    Promise.all([adminEvents(), adminEventRegistrations(eventKey)]).then(
      ([events, data]) => {
        if (cancelled) return;
        setEvent(events.find((e) => e.key === eventKey) ?? null);
        setRegs(data);
        setError(null);
      },
      (err) => !cancelled && setError(adminErrorMessage(err))
    );
    return () => {
      cancelled = true;
    };
  }, [eventKey, reloadTick]);

  const listed = useMemo(() => (regs ?? []).filter((r) => r.status !== "cancelled"), [regs]);
  const cancelled = useMemo(() => (regs ?? []).filter((r) => r.status === "cancelled"), [regs]);
  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return listed;
    return listed.filter((r) => [r.first_name, r.last_name, r.email, r.phone].some((v) => v?.toLowerCase().includes(q)));
  }, [listed, filter]);
  const active = listed.filter((r) => r.status === "registered").length;

  async function act(userId: string, fn: () => Promise<void>) {
    setBusy(userId);
    setError(null);
    try {
      await fn();
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(adminErrorMessage(err));
    }
    setBusy(null);
  }

  const back = (
    <Link
      href={eventKey ? `/admin?torneo=${encodeURIComponent(eventKey)}` : "/admin"}
      className="inline-flex min-h-10 w-fit items-center gap-1 text-sm font-semibold text-muted transition-colors hover:text-gold-light"
    >
      <ChevronLeft size={16} aria-hidden /> Panoramica
    </Link>
  );

  if (!eventKey || event === null) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <Notice tone="error">Torneo non trovato: forse è stato eliminato definitivamente.</Notice>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      {back}

      <header className="flex flex-col gap-1.5">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Lista iscritti</h1>
        {event && (
          <p className="text-sm text-muted first-letter:uppercase">
            <span className="font-semibold text-foreground">{event.title}</span> · {fmtEventShort(event.starts_at)}
          </p>
        )}
      </header>

      {error && <Notice tone="error">{error}</Notice>}

      <div className="card-static flex flex-col gap-4 p-4 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold tabular-nums text-foreground">{regs ? active : "…"}</span>
            <span className="text-sm font-semibold text-foreground/80">{active === 1 ? "iscritto" : "iscritti"}</span>
          </p>
          <Button
            type="button"
            size="sm"
            disabled={!regs || !event}
            onClick={() => event && regs && setExcelNote(downloadRegistrationsExcel(event, regs))}
          >
            <Download size={16} aria-hidden />
            Scarica Excel
          </Button>
        </div>
        {excelNote && <Notice tone="error">{excelNote}</Notice>}
        {listed.length > 6 && <SearchInput value={filter} onChange={setFilter} placeholder="Cerca per nome, telefono o email" />}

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
                onRemove={(reason) => r.user_id && act(r.user_id, () => adminRemoveRegistration(eventKey, r.user_id!, reason))}
                onRestore={() => r.user_id && act(r.user_id, () => adminRestoreRegistration(eventKey, r.user_id!))}
              />
            ))}
          </ul>
        )}
        <CancelledList regs={cancelled} />
      </div>
    </div>
  );
}
