"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ExternalLink, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice, Spinner } from "@/components/account/ui";
import { contentErrorMessage, refreshSite } from "@/lib/admin/content";
import { cn } from "@/lib/utils";
import { PageHeader } from "../PageHeader";

// Struttura comune delle sezioni contenuti del pannello: elenco con filtri,
// modulo di modifica con barra «Salva» sempre raggiungibile, avvisi.

/** Carica un elenco e permette di ricaricarlo dopo un salvataggio. */
export function useList<T>(load: () => Promise<T[]>) {
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(
    () =>
      load().then(
        (data) => {
          setItems(data);
          setError(null);
        },
        (err) => setError(contentErrorMessage(err))
      ),
    [load]
  );
  useEffect(() => {
    reload();
  }, [reload]);
  return { items, error, reload };
}

export function Loading() {
  return (
    <div className="flex justify-center py-16 text-gold-light">
      <Spinner className="h-5 w-5" />
    </div>
  );
}

export function ListHeader({
  title,
  subtitle,
  newHref,
  newLabel,
}: {
  title: string;
  subtitle?: string;
  newHref: string;
  newLabel: string;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between lg:mb-8">
      <PageHeader title={title} subtitle={subtitle} className="mb-0 lg:mb-0" />
      <Button href={newHref} size="sm" className="shrink-0 self-start sm:self-auto">
        <Plus size={16} aria-hidden /> {newLabel}
      </Button>
    </div>
  );
}

export function FilterChips<K extends string>({
  value,
  onChange,
  options,
}: {
  value: K;
  onChange: (v: K) => void;
  options: { key: K; label: string; count: number }[];
}) {
  return (
    <div role="tablist" aria-label="Filtra" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="tab"
          aria-selected={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors",
            value === o.key
              ? "border-gold/50 bg-gold/10 text-gold-light"
              : "border-white/10 text-foreground/75 hover:border-white/20 hover:text-foreground"
          )}
        >
          {o.label}
          <span className={cn("text-xs tabular-nums", value === o.key ? "text-gold-light/80" : "text-muted")}>{o.count}</span>
        </button>
      ))}
    </div>
  );
}

export function EmptyList({ children }: { children: React.ReactNode }) {
  return <p className="card-static px-5 py-10 text-center text-sm text-muted">{children}</p>;
}

export function EditorHeader({
  backHref,
  backLabel,
  title,
  tags,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  tags?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3">
      <Link
        href={backHref}
        className="inline-flex min-h-10 w-fit items-center gap-1 text-sm font-semibold text-muted transition-colors hover:text-gold-light"
      >
        <ChevronLeft size={16} aria-hidden /> {backLabel}
      </Link>
      <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1>
      {tags && <div className="flex flex-wrap gap-2">{tags}</div>}
    </div>
  );
}

/** Barra in fondo al modulo: su telefono resta attaccata al bordo dello schermo. */
export function ActionBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 -mx-4 mt-2 border-t border-white/[0.08] bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-4">
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved"; href: string | null; refreshed: boolean }
  | { kind: "error"; message: string };

// Dopo aver creato un contenuto il modulo si riapre sulla sua scheda (nuovo
// indirizzo): l'esito del salvataggio passa da qui per restare visibile.
let pendingFlash: { id: string; state: SaveState } | null = null;

export function setFlash(id: string, state: SaveState) {
  pendingFlash = { id, state };
}

/** Stato del salvataggio di un modulo; parte dall'avviso lasciato da setFlash, se c'è. */
export function useSaveState(id: string | null) {
  const result = useState<SaveState>(() => (id && pendingFlash?.id === id ? pendingFlash.state : { kind: "idle" }));
  useEffect(() => {
    if (id && pendingFlash?.id === id) pendingFlash = null;
  }, [id]);
  return result;
}

/** Esito del salvataggio, con link al sito e «Riprova» se il sito non si è aggiornato. */
export function SaveNotice({ state, onRetried }: { state: SaveState; onRetried: (ok: boolean) => void }) {
  const [retrying, setRetrying] = useState(false);
  if (state.kind === "error") return <Notice tone="error">{state.message}</Notice>;
  if (state.kind !== "saved") return null;
  if (!state.refreshed) {
    return (
      <Notice tone="error">
        Salvato, ma il sito non si è aggiornato.{" "}
        <button
          type="button"
          className="font-semibold underline underline-offset-2"
          disabled={retrying}
          onClick={async () => {
            setRetrying(true);
            onRetried(await refreshSite());
            setRetrying(false);
          }}
        >
          {retrying ? "Riprovo…" : "Riprova"}
        </button>
      </Notice>
    );
  }
  return (
    <Notice tone="success">
      Salvato. Il sito si aggiorna in pochi secondi.
      {state.href && (
        <>
          {" "}
          <a href={state.href} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-semibold underline underline-offset-2">
            Apri sul sito <ExternalLink size={13} aria-hidden />
          </a>
        </>
      )}
    </Notice>
  );
}

// Dopo un'eliminazione il pannello torna all'elenco: l'esito (e l'eventuale
// «Riprova» se il sito non si è aggiornato) passa da qui per restare visibile.
let pendingDeleted: { list: string; title: string; refreshed: boolean } | null = null;

export function setDeletedFlash(list: string, title: string, refreshed: boolean) {
  pendingDeleted = { list, title, refreshed };
}

/** Avviso in cima all'elenco dopo un'eliminazione. */
export function DeletedNotice({ list }: { list: string }) {
  const [state, setState] = useState(() => (pendingDeleted?.list === list ? pendingDeleted : null));
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    if (pendingDeleted?.list === list) pendingDeleted = null;
  }, [list]);
  if (!state) return null;
  if (!state.refreshed) {
    return (
      <Notice tone="error">
        Eliminazione fatta, ma il sito non si è aggiornato: la pagina di «{state.title}» potrebbe restare visibile.{" "}
        <button
          type="button"
          className="font-semibold underline underline-offset-2"
          disabled={retrying}
          onClick={async () => {
            setRetrying(true);
            const ok = await refreshSite();
            setRetrying(false);
            if (ok) setState({ ...state, refreshed: true });
          }}
        >
          {retrying ? "Riprovo…" : "Riprova"}
        </button>
      </Notice>
    );
  }
  return <Notice tone="success">Eliminazione fatta: «{state.title}» sparisce dal sito in pochi secondi.</Notice>;
}

/** Conferma in linea prima di eliminare. */
export function DeleteConfirm({
  message,
  confirmLabel = "Sì, elimina",
  onConfirm,
  onCancel,
  busy,
}: {
  message: React.ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy: boolean;
}) {
  return (
    <div role="alertdialog" aria-label="Conferma eliminazione" className="flex flex-col gap-3 rounded-2xl border border-red-400/25 bg-red-500/[0.06] p-4">
      <p className="text-sm leading-relaxed text-red-100">{message}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-red-500/80 px-5 text-sm font-bold text-white transition-colors hover:bg-red-500 disabled:opacity-50"
        >
          {busy && <Spinner />} {confirmLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="inline-flex min-h-11 items-center rounded-full border border-white/15 px-5 text-sm font-semibold text-foreground"
        >
          Annulla
        </button>
      </div>
    </div>
  );
}

export function SecondaryButton({
  onClick,
  children,
  danger,
  disabled,
}: {
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-40",
        danger ? "border-red-400/25 text-red-200 hover:bg-red-500/10" : "border-white/15 text-foreground hover:border-gold/40 hover:text-gold-light"
      )}
    >
      {children}
    </button>
  );
}

/** Esegue un salvataggio, poi aggiorna il sito. */
export async function saveAndRefresh<T>(save: () => Promise<T>): Promise<{ result: T; refreshed: boolean }> {
  const result = await save();
  const refreshed = await refreshSite();
  return { result, refreshed };
}
