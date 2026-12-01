"use client";

import { useEffect, useState } from "react";
import { Ban, Mail, Phone, ShieldCheck } from "lucide-react";
import { Notice, Spinner } from "@/components/account/ui";
import { formatPhone } from "@/lib/account/profile";
import { adminErrorMessage, adminSearchPlayers, adminSetBlocked, fmtBirth, fmtDate, type AdminPlayer } from "@/lib/admin/admin";
import { cn } from "@/lib/utils";
import { SearchInput, Tag, TextAction } from "./parts";

// Scheda "Giocatori": ricerca per nome, email o telefono; blocco e sblocco.
// Un account bloccato non può iscriversi ai tornei.

function PlayerRow({
  player,
  isSelf,
  onChanged,
}: {
  player: AdminPlayer;
  isSelf: boolean;
  onChanged: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const blocked = player.account_status === "blocked";

  async function setBlocked(value: boolean) {
    setBusy(true);
    setError(null);
    try {
      await adminSetBlocked(player.user_id, value, note);
      setConfirm(false);
      setNote("");
      onChanged();
    } catch (err) {
      setError(adminErrorMessage(err));
    }
    setBusy(false);
  }

  const name = `${player.last_name ?? ""} ${player.first_name ?? ""}`.trim() || "Profilo incompleto";

  return (
    <li className="flex flex-col gap-3 border-b border-white/[0.06] py-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className={cn("font-semibold text-foreground", blocked && "text-red-200")}>{name}</span>
            {blocked && <Tag tone="red">Bloccato</Tag>}
            {player.possible_duplicate && <Tag tone="amber">Possibile doppione</Tag>}
            {player.active_registrations > 0 && (
              <Tag tone="gold">
                {player.active_registrations} {player.active_registrations === 1 ? "iscrizione" : "iscrizioni"}
              </Tag>
            )}
          </span>
          <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            {player.phone && (
              <a href={`tel:${player.phone}`} className="inline-flex items-center gap-1 hover:text-gold-light">
                <Phone size={12} aria-hidden />
                {formatPhone(player.phone)}
              </a>
            )}
            {player.email && (
              <a href={`mailto:${player.email}`} className="inline-flex items-center gap-1 break-all hover:text-gold-light">
                <Mail size={12} aria-hidden />
                {player.email}
              </a>
            )}
            {player.birth_date && <span>Nato il {fmtBirth(player.birth_date)}</span>}
            <span>Account dal {fmtDate(player.created_at)}</span>
          </span>
          {player.admin_note && <span className="text-xs italic text-muted/90">Nota: {player.admin_note}</span>}
        </div>
        {!isSelf && !confirm && (
          <div className="shrink-0">
            {blocked ? (
              <TextAction onClick={() => void setBlocked(false)} disabled={busy}>
                {busy ? <Spinner className="h-3 w-3" /> : <ShieldCheck size={13} aria-hidden />}
                Sblocca
              </TextAction>
            ) : (
              <TextAction onClick={() => setConfirm(true)} danger>
                <Ban size={13} aria-hidden />
                Blocca
              </TextAction>
            )}
          </div>
        )}
      </div>
      {confirm && (
        <div className="flex flex-col gap-2 rounded-2xl border border-red-400/20 bg-red-500/[0.05] p-3">
          <p className="text-xs leading-relaxed text-foreground/85">
            Un account bloccato non può più iscriversi ai tornei. Le iscrizioni già fatte restano: se serve, rimuovile dalla
            scheda Tornei.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              className="field min-h-[40px] flex-1 py-1.5 text-sm"
              placeholder="Nota (facoltativa, visibile solo agli admin)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
            />
            <div className="flex gap-2">
              <TextAction danger disabled={busy} onClick={() => void setBlocked(true)}>
                {busy ? <Spinner className="h-3 w-3" /> : null}
                Conferma blocco
              </TextAction>
              <TextAction onClick={() => setConfirm(false)}>Annulla</TextAction>
            </div>
          </div>
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </li>
  );
}

export function PlayersTab({ currentUserId }: { currentUserId: string }) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ query: string; players: AdminPlayer[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const q = query.trim();

  useEffect(() => {
    if (q.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      adminSearchPlayers(q).then(
        (players) => {
          if (cancelled) return;
          setResult({ query: q, players });
          setError(null);
        },
        (err) => !cancelled && setError(adminErrorMessage(err))
      );
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, reloadTick]);

  const current = result && q.length >= 2 ? result : null;

  return (
    <div className="card-static mx-auto flex w-full max-w-3xl flex-col gap-5 p-5 sm:p-7">
      <header className="flex flex-col gap-1">
        <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">Giocatori</h2>
        <p className="text-sm text-muted">Cerca per nome, cognome, email o telefono.</p>
      </header>
      <SearchInput value={query} onChange={setQuery} placeholder="Es. Rossi, mario@, 333 12…" autoFocus />
      {error && <Notice tone="error">{error}</Notice>}
      {q.length < 2 ? null : !current || current.query !== q ? (
        <div className="flex justify-center py-6 text-gold-light">
          <Spinner className="h-5 w-5" />
        </div>
      ) : current.players.length === 0 ? (
        <p className="text-sm text-muted">Nessun giocatore trovato.</p>
      ) : (
        <ul className="-my-2 flex flex-col">
          {current.players.map((p) => (
            <PlayerRow key={p.user_id} player={p} isSelf={p.user_id === currentUserId} onChanged={() => setReloadTick((t) => t + 1)} />
          ))}
        </ul>
      )}
      {current && current.players.length === 50 && (
        <p className="text-xs text-muted">Mostrati i primi 50 risultati: affina la ricerca.</p>
      )}
    </div>
  );
}
