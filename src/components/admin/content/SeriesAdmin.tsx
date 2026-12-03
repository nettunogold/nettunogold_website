"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice, Spinner } from "@/components/account/ui";
import {
  contentErrorMessage,
  deleteSeries,
  listEvents,
  listSeries,
  refreshSite,
  saveSeries,
  type EventRow,
  type SeriesRow,
} from "@/lib/admin/content";
import { romeDateTime, todayISO } from "@/lib/today";
import { cn, formatDateRangeShortIt } from "@/lib/utils";
import { Tag } from "../parts";
import {
  amountText,
  DateField,
  emptyDate,
  ImagesField,
  isoFromParts,
  parseAmount,
  partsFromIso,
  Section,
  TextArea,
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
  FilterChips,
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

// Series / festival su più giorni. I tornei (flight) si collegano dalla
// scheda del torneo nella sezione Tornei.

const BASE = "/admin/serie";

type Filter = "active" | "drafts" | "past";

export function SeriesAdmin() {
  const params = useSearchParams();
  const editKey = params.get("series");
  const isNew = params.get("nuovo") === "1";
  const loadSeries = useCallback(() => listSeries(), []);
  const loadEvents = useCallback(() => listEvents(), []);
  const series = useList(loadSeries);
  const events = useList(loadEvents);

  if (series.error) return <Notice tone="error">{series.error}</Notice>;
  if (!series.items || !events.items) return <Loading />;

  if (editKey || isNew) {
    const row = editKey ? series.items.find((s) => s.key === editKey) : null;
    if (editKey && !row) {
      return (
        <div className="flex flex-col gap-4">
          <Notice tone="error">Questa series non esiste più: forse è stata eliminata.</Notice>
          <Link href={BASE} className="text-sm font-semibold text-gold-light underline underline-offset-2">
            Torna alle series
          </Link>
        </div>
      );
    }
    return (
      <SeriesEditor
        key={editKey ?? "nuova"}
        row={row ?? null}
        flights={row ? events.items.filter((e) => e.series_key === row.key && !e.removed) : []}
        onSaved={series.reload}
      />
    );
  }
  return <SeriesList series={series.items} events={events.items} />;
}

function SeriesList({ series, events }: { series: SeriesRow[]; events: EventRow[] }) {
  const today = todayISO();
  const [filter, setFilter] = useState<Filter>("active");
  const groups = useMemo(() => {
    const g: Record<Filter, SeriesRow[]> = { active: [], drafts: [], past: [] };
    for (const s of series) g[!s.published ? "drafts" : s.end_date >= today ? "active" : "past"].push(s);
    g.active.reverse();
    return g;
  }, [series, today]);
  const flightCount = (key: string) => events.filter((e) => e.series_key === key && !e.removed).length;

  return (
    <>
      <ListHeader
        title="Series"
        subtitle="Festival e circuiti su più giorni, con la loro pagina. I tornei si collegano dalla sezione Tornei."
        newHref={`${BASE}?nuovo=1`}
        newLabel="Nuova series"
      />
      <div className="flex flex-col gap-4">
        <DeletedNotice list={BASE} />
        <FilterChips
          value={filter}
          onChange={setFilter}
          options={[
            { key: "active", label: "In corso e future", count: groups.active.length },
            { key: "drafts", label: "Bozze", count: groups.drafts.length },
            { key: "past", label: "Concluse", count: groups.past.length },
          ]}
        />
        {groups[filter].length === 0 ? (
          <EmptyList>{filter === "active" ? "Nessuna series in corso. Creala con «Nuova series»." : "Niente da mostrare."}</EmptyList>
        ) : (
          <ul className="card-static divide-y divide-white/[0.06] overflow-hidden p-0">
            {groups[filter].map((s) => {
              const n = flightCount(s.key);
              return (
                <li key={s.key}>
                  <Link
                    href={`${BASE}?series=${encodeURIComponent(s.key)}`}
                    className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-white/[0.03] sm:px-5"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span className="truncate text-sm font-semibold text-foreground">{s.title}</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-muted">{formatDateRangeShortIt(s.start_date, s.end_date)}</span>
                        {!s.published && <Tag tone="amber">Bozza</Tag>}
                        <Tag tone="muted">
                          {n} {n === 1 ? "torneo" : "tornei"}
                        </Tag>
                      </div>
                    </div>
                    <ChevronRight size={18} aria-hidden className="shrink-0 text-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

type SeriesForm = {
  title: string;
  start: DateParts;
  end: DateParts;
  guaranteed: string;
  images: string[];
  description: string;
  published: boolean;
};

const emptyForm: SeriesForm = { title: "", start: emptyDate, end: emptyDate, guaranteed: "", images: [], description: "", published: true };

const formFromRow = (row: SeriesRow): SeriesForm => ({
  title: row.title,
  start: partsFromIso(row.start_date),
  end: partsFromIso(row.end_date),
  guaranteed: amountText(row.guaranteed),
  images: row.images,
  description: row.description ?? "",
  published: row.published,
});

type Errors = Partial<Record<keyof SeriesForm, string>>;

function validate(form: SeriesForm): { errors: Errors; payload: Record<string, unknown> | null } {
  const errors: Errors = {};
  const title = form.title.trim();
  if (title.length < 3) errors.title = "Scrivi il nome (almeno 3 caratteri).";
  const start = isoFromParts(form.start);
  const end = isoFromParts(form.end);
  if (!start) errors.start = "Data non valida: GG / MM / AAAA.";
  if (!end) errors.end = "Data non valida: GG / MM / AAAA.";
  else if (start && end < start) errors.end = "La fine non può essere prima dell'inizio.";
  const guaranteed = parseAmount(form.guaranteed);
  if (guaranteed != null && Number.isNaN(guaranteed)) errors.guaranteed = "Scrivi solo un numero.";
  if (Object.keys(errors).length) return { errors, payload: null };
  return {
    errors,
    payload: {
      title,
      start_date: start,
      end_date: end,
      guaranteed,
      images: form.images,
      description: form.description.trim() || null,
      published: form.published,
    },
  };
}

function SeriesEditor({ row, flights, onSaved }: { row: SeriesRow | null; flights: EventRow[]; onSaved: () => Promise<void> }) {
  const router = useRouter();
  const initial = useMemo(() => (row ? formFromRow(row) : emptyForm), [row]);
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useSaveState(row?.key ?? null);
  // Versione aperta: se un altro admin la modifica nel frattempo, il database
  // rifiuta il salvataggio invece di sovrascrivere.
  const version = useRef(row?.updated_at ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedWarning(dirty);
  const set = <K extends keyof SeriesForm>(k: K, v: SeriesForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    const { errors: errs, payload } = validate(form);
    setErrors(errs);
    if (!payload) return setState({ kind: "error", message: "Ci sono campi da correggere (segnati in rosso)." });
    setState({ kind: "saving" });
    try {
      const { result, refreshed } = await saveAndRefresh(() =>
        saveSeries({ ...payload, key: row?.key ?? null, updated_at: version.current })
      );
      version.current = result.updated_at;
      const next: SaveState = { kind: "saved", href: form.published ? `/tornei/serie/${result.slug}` : null, refreshed };
      if (row) {
        setSaved(form);
        setState(next);
        void onSaved();
      } else {
        setFlash(result.key, next);
        await onSaved();
        router.replace(`${BASE}?series=${encodeURIComponent(result.key)}`, { scroll: false });
      }
    } catch (err) {
      setState({ kind: "error", message: contentErrorMessage(err) });
    }
  }

  async function remove() {
    if (!row) return;
    setBusy(true);
    try {
      await deleteSeries(row.key);
      setDeletedFlash(BASE, row.title, await refreshSite());
      await onSaved();
      router.push(BASE);
    } catch (err) {
      setState({ kind: "error", message: contentErrorMessage(err) });
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <EditorHeader
        backHref={BASE}
        backLabel="Series"
        title={row ? row.title : "Nuova series"}
        tags={row ? row.published ? <Tag tone="gold">Pubblicata</Tag> : <Tag tone="amber">Bozza</Tag> : undefined}
      />

      <Section title="Nome e date">
        <TextField label="Nome" value={form.title} onChange={(v) => set("title", v)} error={errors.title} maxLength={120} placeholder="Es. PGS Spring Edition" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <DateField label="Inizio" value={form.start} onChange={(v) => set("start", v)} error={errors.start} />
          <DateField label="Fine" value={form.end} onChange={(v) => set("end", v)} error={errors.end} />
        </div>
        <p className="text-xs leading-relaxed text-muted/80">
          Se un torneo della series cade dopo la data di fine, sul sito il periodo si allunga da solo.
        </p>
      </Section>

      <Section title="Dettagli">
        <TextField
          label="Garantito complessivo"
          optional
          value={form.guaranteed}
          onChange={(v) => set("guaranteed", v)}
          error={errors.guaranteed}
          inputMode="decimal"
          suffix="€"
          className="sm:max-w-xs"
        />
      </Section>

      <Section title="Locandina">
        <ImagesField label="Locandine" folder="serie" value={form.images} onChange={(v) => set("images", v)} hint="La prima è quella in copertina." />
      </Section>

      <Section title="Descrizione">
        <TextArea label="Descrizione" optional value={form.description} onChange={(v) => set("description", v)} maxLength={5000} />
      </Section>

      {row && (
        <Section title="Tornei della series">
          {flights.length === 0 ? (
            <p className="text-sm text-muted">
              Nessun torneo collegato. Per aggiungerne uno apri il torneo nella sezione{" "}
              <Link href="/admin/tornei" className="font-semibold text-gold-light underline underline-offset-2">
                Tornei
              </Link>{" "}
              e scegli questa series.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-white/[0.06]">
              {flights.map((e) => {
                const { date, time } = romeDateTime(e.starts_at);
                return (
                  <li key={e.key}>
                    <Link
                      href={`/admin/tornei?torneo=${encodeURIComponent(e.key)}`}
                      className="flex items-center gap-3 py-3 text-sm transition-colors hover:text-gold-light"
                    >
                      <span className="w-24 shrink-0 tabular-nums text-muted">
                        {date.slice(8)}/{date.slice(5, 7)} · {time}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-semibold">{e.title}</span>
                      {e.phase && <Tag tone="muted">{e.phase}</Tag>}
                      {!e.published && <Tag tone="amber">Bozza</Tag>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      )}

      <Section title="Pubblicazione">
        <Toggle
          label="Pubblicata sul sito"
          description="Spento = bozza: la vedete solo voi nel pannello."
          checked={form.published}
          onChange={(v) => set("published", v)}
        />
      </Section>

      <SaveNotice state={state} onRetried={(ok) => state.kind === "saved" && setState({ ...state, refreshed: ok })} />

      {confirmDelete && row && (
        <DeleteConfirm
          busy={busy}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={remove}
          message={
            <>
              Eliminare la series «{row.title}»?
              {flights.length > 0 && ` I suoi ${flights.length} tornei restano tra i tornei, come tornei singoli.`}
            </>
          }
        />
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
