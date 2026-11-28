"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, ChevronRight } from "lucide-react";
import { errorMessage } from "@/lib/account/profile";
import {
  cancelRegistration,
  fetchMyRegistrations,
  formatEventStart,
  registrationErrorMessage,
  type MyRegistration,
} from "@/lib/account/registrations";
import { Notice, Panel, Spinner } from "./ui";

// "Le mie iscrizioni" nella pagina Il mio account: prossimi tornei (con
// Annulla) e gli ultimi passati.

const PAST_LIMIT = 5;

function Item({ reg, onCancel, busy }: { reg: MyRegistration; onCancel?: () => void; busy?: boolean }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <li className="flex flex-col gap-3 border-b border-white/[0.06] py-3.5 last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <Link href={`/eventi/${reg.event.slug}`} className="group flex min-w-0 flex-col gap-0.5">
          <span className="truncate font-semibold text-foreground transition-colors group-hover:text-gold-light">
            {reg.event.title}
          </span>
          <span className="flex items-center gap-1.5 text-xs text-muted first-letter:uppercase">
            <CalendarDays size={13} className="shrink-0 text-gold" aria-hidden />
            {formatEventStart(reg.event.starts_at)}
          </span>
        </Link>
        {reg.status === "removed" ? (
          <span className="shrink-0 rounded-full border border-red-400/25 px-3 py-1 text-xs text-red-200">Annullata dal club</span>
        ) : onCancel && !confirm ? (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            className="shrink-0 text-sm text-muted underline-offset-2 transition-colors hover:text-gold-light hover:underline"
          >
            Annulla
          </button>
        ) : !onCancel ? (
          <ChevronRight size={16} className="shrink-0 text-muted/50" aria-hidden />
        ) : null}
      </div>
      {onCancel && confirm && (
        <div className="flex items-center gap-3 text-sm">
          <span className="text-foreground/90">Annullare l&apos;iscrizione?</span>
          <button type="button" onClick={onCancel} disabled={busy} className="inline-flex items-center gap-1.5 font-semibold text-gold-light">
            {busy && <Spinner />}
            Sì, annulla
          </button>
          <button type="button" onClick={() => setConfirm(false)} className="text-muted">
            No
          </button>
        </div>
      )}
    </li>
  );
}

export function MyRegistrations({ userId }: { userId: string }) {
  // "now": momento del caricamento, per dividere prossimi e passati.
  const [loaded, setLoaded] = useState<{ list: MyRegistration[]; now: number } | null>(null);
  const list = loaded?.list ?? null;
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchMyRegistrations(userId).then(
      (data) => !cancelled && setLoaded({ list: data, now: Date.now() }),
      (err) => !cancelled && setError(errorMessage(err))
    );
    return () => {
      cancelled = true;
    };
  }, [userId, reloadTick]);

  async function cancel(eventKey: string) {
    setBusyKey(eventKey);
    setError(null);
    try {
      await cancelRegistration(eventKey);
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(registrationErrorMessage(err) ?? errorMessage(err));
    }
    setBusyKey(null);
  }

  const now = loaded?.now ?? 0;
  const upcoming = (list ?? []).filter((r) => new Date(r.event.starts_at).getTime() > now);
  const past = (list ?? [])
    .filter((r) => new Date(r.event.starts_at).getTime() <= now && r.status === "registered")
    .reverse()
    .slice(0, PAST_LIMIT);

  return (
    <Panel title="Le mie iscrizioni">
      {error && <Notice tone="error">{error}</Notice>}
      {list === null && !error ? (
        <div className="flex justify-center py-4 text-gold-light">
          <Spinner className="h-5 w-5" />
        </div>
      ) : upcoming.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted">
          Nessuna iscrizione in programma. Trovi i tornei con iscrizione online nel{" "}
          <Link href="/tornei" className="text-gold-light underline underline-offset-2">
            calendario
          </Link>
          .
        </p>
      ) : (
        <ul className="-my-1 flex flex-col">
          {upcoming.map((reg) => (
            <Item
              key={reg.event.key}
              reg={reg}
              busy={busyKey === reg.event.key}
              onCancel={reg.status === "registered" ? () => void cancel(reg.event.key) : undefined}
            />
          ))}
        </ul>
      )}
      {past.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Tornei passati</h3>
          <ul className="flex flex-col opacity-75">
            {past.map((reg) => (
              <Item key={reg.event.key} reg={reg} />
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}
