"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, ClipboardPaste, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice, Spinner } from "@/components/account/ui";
import {
  contentErrorMessage,
  deleteRanking,
  listRankings,
  refreshSite,
  saveRanking,
  type RankingRow,
  type Standing,
} from "@/lib/admin/content";
import { todayISO } from "@/lib/today";
import { cn, formatDatePlainIt } from "@/lib/utils";
import { Tag } from "../parts";
import {
  amountText,
  DateField,
  isoFromParts,
  parseAmount,
  partsFromIso,
  Section,
  TextField,
  Toggle,
  useUnsavedWarning,
  type DateParts,
} from "./fields";
import {
  ActionBar,
  DeletedNotice,
  DeleteConfirm,
  EditorHeader,
  EmptyList,
  ListHeader,
  Loading,
  SaveNotice,
  saveAndRefresh,
  SecondaryButton,
  setDeletedFlash,
  setFlash,
  useList,
  useSaveState,
  type SaveState,
} from "./shell";

const BASE = "/admin/classifiche";

export function RankingsAdmin() {
  const params = useSearchParams();
  const editKey = params.get("classifica");
  const isNew = params.get("nuovo") === "1";
  const load = useCallback(() => listRankings(), []);
  const rankings = useList(load);

  if (rankings.error) return <Notice tone="error">{rankings.error}</Notice>;
  if (!rankings.items) return <Loading />;

  if (editKey || isNew) {
    const row = editKey ? rankings.items.find((r) => r.key === editKey) : null;
    if (editKey && !row) {
      return (
        <div className="flex flex-col gap-4">
          <Notice tone="error">Questa classifica non esiste più: forse è stata eliminata.</Notice>
          <Link href={BASE} className="text-sm font-semibold text-gold-light underline underline-offset-2">
            Torna alle classifiche
          </Link>
        </div>
      );
    }
    return <RankingEditor key={editKey ?? "nuova"} row={row ?? null} onSaved={rankings.reload} />;
  }

  return (
    <>
      <ListHeader
        title="Classifiche"
        subtitle="Le classifiche dei circuiti. Le righe si possono incollare direttamente da Excel."
        newHref={`${BASE}?nuovo=1`}
        newLabel="Nuova classifica"
      />
      <div className="mb-4 empty:hidden">
        <DeletedNotice list={BASE} />
      </div>
      {rankings.items.length === 0 ? (
        <EmptyList>Nessuna classifica. Creala con «Nuova classifica».</EmptyList>
      ) : (
        <ul className="card-static divide-y divide-white/[0.06] overflow-hidden p-0">
          {rankings.items.map((r) => (
            <li key={r.key}>
              <Link
                href={`${BASE}?classifica=${encodeURIComponent(r.key)}`}
                className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-white/[0.03] sm:px-5"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="truncate text-sm font-semibold text-foreground">{r.title}</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-muted">Aggiornata al {formatDatePlainIt(r.updated_on)}</span>
                    <Tag tone={r.series_active ? "gold" : "muted"}>{r.series_active ? "In corso" : "Conclusa"}</Tag>
                    {!r.published && <Tag tone="amber">Bozza</Tag>}
                    <Tag tone="muted">{r.standings.length} giocatori</Tag>
                  </div>
                </div>
                <ChevronRight size={18} aria-hidden className="shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// Le righe si modificano come testo e diventano numeri al salvataggio.
type Line = { position: string; playerName: string; points: string; events: string };

type RankingForm = {
  title: string;
  updatedOn: DateParts;
  seriesActive: boolean;
  lines: Line[];
  published: boolean;
};

const lineFrom = (s: Standing): Line => ({
  position: String(s.position),
  playerName: s.playerName,
  points: amountText(s.points),
  events: s.events ? String(s.events) : "",
});

const emptyLine = (position: number): Line => ({ position: String(position), playerName: "", points: "", events: "" });

/**
 * Righe copiate da Excel (colonne separate da tabulazione o punto e virgola):
 * posizione, giocatore, punti, tornei giocati. Con due colonne: giocatore e
 * punti, in ordine di posizione. Le righe d'intestazione vengono saltate.
 */
function parsePaste(text: string): Line[] {
  const lines: Line[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const cells = raw.split(/\t|;/).map((c) => c.trim());
    if (cells.every((c) => c === "")) continue;
    let line: Line;
    if (cells.length >= 3 && /^\d+\.?$/.test(cells[0])) {
      line = { position: cells[0].replace(".", ""), playerName: cells[1], points: cells[2], events: cells[3] ?? "" };
    } else if (cells.length >= 2 && !Number.isNaN(parseAmount(cells[1]) ?? NaN)) {
      line = { position: String(lines.length + 1), playerName: cells[0], points: cells[1], events: cells[2] ?? "" };
    } else {
      continue; // intestazione o riga non riconosciuta
    }
    lines.push(line);
  }
  return lines;
}

type LineErrors = Record<number, string>;

function validate(form: RankingForm): { titleError?: string; dateError?: string; lineErrors: LineErrors; payload: Record<string, unknown> | null } {
  const lineErrors: LineErrors = {};
  const title = form.title.trim();
  const titleError = title.length < 3 ? "Scrivi il titolo (almeno 3 caratteri)." : undefined;
  const updated = isoFromParts(form.updatedOn);
  const dateError = updated ? undefined : "Data non valida: GG / MM / AAAA.";
  const standings: Standing[] = [];
  form.lines.forEach((l, i) => {
    if (!l.playerName.trim() && !l.points.trim() && !l.events.trim()) return; // riga vuota: si ignora
    const position = Number(l.position);
    const points = parseAmount(l.points);
    const events = l.events.trim() === "" ? 0 : Number(l.events);
    if (!Number.isInteger(position) || position <= 0) lineErrors[i] = "Posizione non valida.";
    else if (l.playerName.trim().length < 2) lineErrors[i] = "Nome del giocatore mancante.";
    else if (points == null || Number.isNaN(points)) lineErrors[i] = "Punti non validi.";
    else if (!Number.isInteger(events) || events < 0) lineErrors[i] = "Tornei giocati non validi.";
    else standings.push({ position, playerName: l.playerName.trim(), points, events });
  });
  const ok = !titleError && !dateError && Object.keys(lineErrors).length === 0 && standings.length > 0;
  return {
    titleError,
    dateError,
    lineErrors,
    payload: ok
      ? { title, updated_on: updated, series_active: form.seriesActive, standings, published: form.published }
      : null,
  };
}

function RankingEditor({ row, onSaved }: { row: RankingRow | null; onSaved: () => Promise<void> }) {
  const router = useRouter();
  const initial = useMemo<RankingForm>(
    () =>
      row
        ? {
            title: row.title,
            updatedOn: partsFromIso(row.updated_on),
            seriesActive: row.series_active,
            lines: row.standings.map(lineFrom),
            published: row.published,
          }
        : { title: "", updatedOn: partsFromIso(todayISO()), seriesActive: true, lines: [emptyLine(1)], published: true },
    [row]
  );
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<ReturnType<typeof validate> | null>(null);
  const [state, setState] = useSaveState(row?.key ?? null);
  // Versione aperta: se un altro admin la modifica nel frattempo, il database
  // rifiuta il salvataggio invece di sovrascrivere.
  const version = useRef(row?.updated_at ?? null);
  const [paste, setPaste] = useState<string | null>(null);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedWarning(dirty);
  const set = <K extends keyof RankingForm>(k: K, v: RankingForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setLine = (i: number, patch: Partial<Line>) =>
    setForm((f) => ({ ...f, lines: f.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));

  function applyPaste() {
    const lines = parsePaste(paste ?? "");
    if (lines.length === 0) {
      setPasteError("Non ho trovato righe valide. Copia da Excel le colonne posizione, giocatore, punti (e tornei giocati).");
      return;
    }
    set("lines", lines);
    setPaste(null);
    setPasteError(null);
  }

  async function save() {
    const v = validate(form);
    setErrors(v);
    if (!v.payload) {
      const noRows = form.lines.every((l) => !l.playerName.trim());
      return setState({ kind: "error", message: noRows ? "La classifica deve avere almeno una riga." : "Ci sono campi da correggere (segnati in rosso)." });
    }
    setState({ kind: "saving" });
    try {
      const { result, refreshed } = await saveAndRefresh(() =>
        saveRanking({ ...v.payload, key: row?.key ?? null, updated_at: version.current })
      );
      version.current = result.updated_at;
      const next: SaveState = { kind: "saved", href: form.published ? "/classifiche" : null, refreshed };
      if (row) {
        setSaved(form);
        setState(next);
        void onSaved();
      } else {
        setFlash(result.key, next);
        await onSaved();
        router.replace(`${BASE}?classifica=${encodeURIComponent(result.key)}`, { scroll: false });
      }
    } catch (err) {
      setState({ kind: "error", message: contentErrorMessage(err) });
    }
  }

  async function remove() {
    if (!row) return;
    setBusy(true);
    try {
      await deleteRanking(row.key);
      setDeletedFlash(BASE, row.title, await refreshSite());
      await onSaved();
      router.push(BASE);
    } catch (err) {
      setState({ kind: "error", message: contentErrorMessage(err) });
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  const nextPosition = Math.max(0, ...form.lines.map((l) => Number(l.position) || 0)) + 1;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <EditorHeader
        backHref={BASE}
        backLabel="Classifiche"
        title={row ? row.title : "Nuova classifica"}
        tags={row ? row.published ? <Tag tone="gold">Pubblicata</Tag> : <Tag tone="amber">Bozza</Tag> : undefined}
      />

      <Section title="Nome e data">
        <TextField label="Titolo" value={form.title} onChange={(v) => set("title", v)} error={errors?.titleError} maxLength={120} placeholder="Es. Classifica PGS 2026" />
        <DateField label="Aggiornata al" value={form.updatedOn} onChange={(v) => set("updatedOn", v)} error={errors?.dateError} />
        <Toggle
          label="Circuito in corso"
          description="Sul sito compare «In corso»; spento compare «Conclusa»."
          checked={form.seriesActive}
          onChange={(v) => set("seriesActive", v)}
        />
      </Section>

      <Section title="Classifica">
        {paste === null ? (
          <SecondaryButton onClick={() => setPaste("")}>
            <ClipboardPaste size={16} aria-hidden /> Incolla da Excel
          </SecondaryButton>
        ) : (
          <div className="flex flex-col gap-3 rounded-2xl border border-gold/25 bg-gold/[0.04] p-4">
            <label htmlFor="incolla" className="text-sm font-semibold text-foreground">
              Incolla qui le righe copiate da Excel
            </label>
            <p className="text-xs leading-relaxed text-muted">
              Colonne: posizione, giocatore, punti, tornei giocati (facoltativa). Le righe incollate sostituiscono quelle sotto.
            </p>
            <textarea
              id="incolla"
              className="field min-h-[140px] py-3 font-mono text-xs"
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              placeholder={"1\tMario Rossi\t120\t5\n2\tLuca Bianchi\t95\t4"}
              autoFocus
            />
            {pasteError && <p className="text-xs text-red-300">{pasteError}</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={applyPaste}>
                Usa queste righe
              </Button>
              <SecondaryButton
                onClick={() => {
                  setPaste(null);
                  setPasteError(null);
                }}
              >
                <X size={16} aria-hidden /> Annulla
              </SecondaryButton>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <div className="hidden grid-cols-[3.5rem_minmax(0,1fr)_6rem_5rem_2.75rem] gap-2 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted sm:grid">
            <span>Pos.</span>
            <span>Giocatore</span>
            <span>Punti</span>
            <span>Tornei</span>
            <span />
          </div>
          {form.lines.map((l, i) => (
            <div key={i} className="flex flex-col gap-1">
              <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_2.75rem] gap-2 sm:grid-cols-[3.5rem_minmax(0,1fr)_6rem_5rem_2.75rem]">
                <input
                  className="field px-0 text-center tabular-nums"
                  inputMode="numeric"
                  aria-label={`Riga ${i + 1}: posizione`}
                  value={l.position}
                  onChange={(e) => setLine(i, { position: e.target.value.replace(/\D/g, "") })}
                />
                <input
                  className="field"
                  aria-label={`Riga ${i + 1}: giocatore`}
                  placeholder="Nome e cognome"
                  value={l.playerName}
                  maxLength={80}
                  onChange={(e) => setLine(i, { playerName: e.target.value })}
                />
                <div className="col-span-2 col-start-2 row-start-2 grid grid-cols-2 gap-2 sm:col-span-2 sm:col-start-auto sm:row-start-auto sm:grid-cols-[6rem_5rem]">
                  <label className="relative block">
                    <input
                      className="field pr-14 tabular-nums sm:pr-4"
                      inputMode="decimal"
                      aria-label={`Riga ${i + 1}: punti`}
                      value={l.points}
                      onChange={(e) => setLine(i, { points: e.target.value })}
                    />
                    <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted sm:hidden">
                      punti
                    </span>
                  </label>
                  <label className="relative block">
                    <input
                      className="field pr-14 tabular-nums sm:pr-4"
                      inputMode="numeric"
                      aria-label={`Riga ${i + 1}: tornei giocati`}
                      value={l.events}
                      onChange={(e) => setLine(i, { events: e.target.value.replace(/\D/g, "") })}
                    />
                    <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted sm:hidden">
                      tornei
                    </span>
                  </label>
                </div>
                <button
                  type="button"
                  aria-label={`Togli la riga ${i + 1}`}
                  onClick={() => set("lines", form.lines.filter((_, j) => j !== i))}
                  className="col-start-3 row-start-1 inline-flex h-12 w-11 items-center justify-center rounded-full border border-white/10 text-muted transition-colors hover:border-red-400/30 hover:text-red-200 sm:col-start-auto sm:row-start-auto"
                >
                  <Trash2 size={16} aria-hidden />
                </button>
              </div>
              {errors?.lineErrors[i] && <p className="pl-1 text-xs text-red-300">{errors.lineErrors[i]}</p>}
            </div>
          ))}
          <SecondaryButton onClick={() => set("lines", [...form.lines, emptyLine(nextPosition)])}>
            <Plus size={16} aria-hidden /> Aggiungi riga
          </SecondaryButton>
        </div>
      </Section>

      <Section title="Pubblicazione">
        <Toggle label="Pubblicata sul sito" description="Spento = bozza: la vedete solo voi nel pannello." checked={form.published} onChange={(v) => set("published", v)} />
      </Section>

      <SaveNotice state={state} onRetried={(ok) => state.kind === "saved" && setState({ ...state, refreshed: ok })} />

      {confirmDelete && row && (
        <DeleteConfirm busy={busy} onCancel={() => setConfirmDelete(false)} onConfirm={remove} message={<>Eliminare la classifica «{row.title}»? Non si può annullare.</>} />
      )}

      <ActionBar>
        <Button type="button" size="sm" onClick={save} disabled={state.kind === "saving" || busy}>
          {state.kind === "saving" && <Spinner />}
          {row ? "Salva modifiche" : form.published ? "Salva e pubblica" : "Salva bozza"}
        </Button>
        {row && (
          <SecondaryButton danger onClick={() => setConfirmDelete(true)} disabled={busy}>
            <Trash2 size={16} aria-hidden /> <span className="sr-only sm:not-sr-only">Elimina</span>
          </SecondaryButton>
        )}
        <span className={cn("ml-auto text-xs text-muted", !dirty && "invisible")} aria-live="polite">
          Modifiche non salvate
        </span>
      </ActionBar>
    </div>
  );
}
