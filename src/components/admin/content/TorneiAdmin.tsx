"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, Copy, RotateCcw, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice, Spinner } from "@/components/account/ui";
import {
  contentErrorMessage,
  deleteEvent,
  listEvents,
  listSeries,
  refreshSite,
  restoreEvent,
  saveEvent,
  type EventRow,
  type SeriesRow,
} from "@/lib/admin/content";
import { romeDateTime, todayISO } from "@/lib/today";
import { cn } from "@/lib/utils";
import { SearchInput, Tag } from "../parts";
import {
  amountText,
  DateField,
  emptyDate,
  ImagesField,
  isoFromParts,
  parseAmount,
  partsFromIso,
  Section,
  SelectField,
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

// Sezione «Tornei»: i tornei del singolo giorno. Elenco con ricerca e filtri,
// modulo di modifica nella stessa pagina (?torneo=<chiave>, ?nuovo=1,
// ?duplica=<chiave>). I tornei eliminati non compaiono qui: si ritrovano nella
// Panoramica (con le loro iscrizioni) e da lì si possono rimettere sul sito.
// Le bozze sono solo i tornei mai pubblicati: un torneo pubblicato non torna
// in bozza (lo impedisce anche il database), si toglie dal sito eliminandolo.

const BASE = "/admin/tornei";

type Filter = "upcoming" | "past" | "drafts";

const dayLabel = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", weekday: "short", day: "numeric", month: "short" });

function eventDay(row: EventRow) {
  return romeDateTime(row.starts_at).date;
}

function filterOf(row: EventRow, today: string): Filter | null {
  if (row.removed) return null;
  if (!row.published) return "drafts";
  return eventDay(row) >= today ? "upcoming" : "past";
}

/** Minuscole, senza accenti e punteggiatura: «Mid Week 8/MAX» → «mid week 8 max». */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Ricerca per nome non esatta: ogni parola scritta deve comparire nel nome,
 * anche solo in parte e in qualsiasi ordine («8», «max mid», «wee» trovano
 * «Mid Week 8/MAX»).
 */
function matchesQuery(title: string, words: string[]): boolean {
  if (words.length === 0) return true;
  const name = normalize(title);
  return words.every((w) => name.includes(w));
}

export function TorneiAdmin() {
  const params = useSearchParams();
  const editKey = params.get("torneo");
  const copyKey = params.get("duplica");
  const isNew = params.get("nuovo") === "1";

  const loadEvents = useCallback(() => listEvents(), []);
  const loadSeries = useCallback(() => listSeries(), []);
  const events = useList(loadEvents);
  const series = useList(loadSeries);

  if (events.error) return <Notice tone="error">{events.error}</Notice>;
  if (!events.items || !series.items) return <Loading />;

  if (editKey || copyKey || isNew) {
    const source = events.items.find((e) => e.key === (editKey ?? copyKey));
    if ((editKey || copyKey) && !source) {
      return (
        <div className="flex flex-col gap-4">
          <Notice tone="error">Questo torneo non esiste più: forse è stato eliminato.</Notice>
          <Link href={BASE} className="text-sm font-semibold text-gold-light underline underline-offset-2">
            Torna ai tornei
          </Link>
        </div>
      );
    }
    return (
      <EventEditor
        key={editKey ?? (copyKey ? `copia-${copyKey}` : "nuovo")}
        row={editKey ? source ?? null : null}
        copyFrom={copyKey ? source ?? null : null}
        series={series.items}
        onSaved={events.reload}
      />
    );
  }

  return <EventList events={events.items} />;
}

// --- Elenco -----------------------------------------------------------------------

function EventList({ events }: { events: EventRow[] }) {
  const today = todayISO();
  const [filter, setFilter] = useState<Filter>("upcoming");
  const [query, setQuery] = useState("");
  const words = useMemo(() => normalize(query).split(" ").filter(Boolean), [query]);
  const groups = useMemo(() => {
    const g: Record<Filter, EventRow[]> = { upcoming: [], past: [], drafts: [] };
    for (const e of events) {
      const f = filterOf(e, today);
      if (f && matchesQuery(e.title, words)) g[f].push(e);
    }
    g.past.reverse();
    return g;
  }, [events, today, words]);

  const shown = groups[filter];
  return (
    <>
      <ListHeader title="Tornei" newHref={`${BASE}?nuovo=1`} newLabel="Nuovo torneo" />
      <div className="flex flex-col gap-4">
        <DeletedNotice list={BASE} />
        <div className="sm:max-w-sm">
          <SearchInput value={query} onChange={setQuery} placeholder="Cerca un torneo per nome" />
        </div>
        <FilterChips
          value={filter}
          onChange={setFilter}
          options={[
            { key: "upcoming", label: "In programma", count: groups.upcoming.length },
            { key: "past", label: "Passati", count: groups.past.length },
            { key: "drafts", label: "Bozze", count: groups.drafts.length },
          ]}
        />
        {shown.length === 0 ? (
          <EmptyList>
            {words.length > 0
              ? `Nessun torneo trovato per «${query.trim()}» tra ${filter === "upcoming" ? "quelli in programma" : filter === "past" ? "i passati" : "le bozze"}.`
              : filter === "upcoming"
                ? "Nessun torneo in programma. Crea il prossimo con «Nuovo torneo»."
                : filter === "past"
                  ? "Nessun torneo passato."
                  : "Nessuna bozza."}
          </EmptyList>
        ) : (
          <ul className="card-static divide-y divide-white/[0.06] overflow-hidden p-0">
            {shown.map((e) => (
              <EventListRow key={e.key} row={e} />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function EventListRow({ row }: { row: EventRow }) {
  const { time } = romeDateTime(row.starts_at);
  const registered = row.registrations[0]?.count ?? 0;
  return (
    <li className="flex items-stretch">
      <Link
        href={`${BASE}?torneo=${encodeURIComponent(row.key)}`}
        className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3.5 transition-colors hover:bg-white/[0.03] sm:gap-4 sm:px-5"
      >
        <div className="flex w-16 shrink-0 flex-col text-xs sm:w-20">
          <span className="font-semibold capitalize text-foreground">{dayLabel.format(new Date(row.starts_at))}</span>
          <span className="tabular-nums text-muted">{time}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="truncate text-sm font-semibold text-foreground">{row.title}</span>
          <div className="flex flex-wrap gap-1.5">
            {!row.published && !row.removed && <Tag tone="amber">Bozza</Tag>}
            {row.removed && <Tag tone="red">Eliminato</Tag>}
            {row.registrations_open && !row.removed && <Tag tone="gold">Iscrizioni aperte</Tag>}
            {registered > 0 && (
              <Tag tone="muted">
                {registered} {registered === 1 ? "iscritto" : "iscritti"}
              </Tag>
            )}
          </div>
        </div>
        <ChevronRight size={18} aria-hidden className="shrink-0 text-muted" />
      </Link>
      {!row.removed && (
        <Link
          href={`${BASE}?duplica=${encodeURIComponent(row.key)}`}
          aria-label={`Duplica ${row.title}`}
          title="Duplica"
          className="flex w-14 shrink-0 items-center justify-center border-l border-white/[0.06] text-muted transition-colors hover:bg-white/[0.03] hover:text-gold-light"
        >
          <Copy size={17} aria-hidden />
        </Link>
      )}
    </li>
  );
}

// --- Modulo ----------------------------------------------------------------------

type EventForm = {
  title: string;
  date: DateParts;
  time: string;
  buyIn: string;
  specialPrice: string;
  startingStack: string;
  guaranteed: string;
  firstPrize: string;
  levelDuration: string;
  images: string[];
  seriesKey: string;
  phase: string;
  description: string;
  published: boolean;
  registrationsOpen: boolean;
};

const emptyForm: EventForm = {
  title: "",
  date: emptyDate,
  time: "",
  buyIn: "",
  specialPrice: "",
  startingStack: "",
  guaranteed: "",
  firstPrize: "",
  levelDuration: "",
  images: [],
  seriesKey: "",
  phase: "",
  description: "",
  published: true,
  registrationsOpen: false,
};

function formFromRow(row: EventRow): EventForm {
  const { date, time } = romeDateTime(row.starts_at);
  return {
    title: row.title,
    date: partsFromIso(date),
    time,
    buyIn: amountText(row.buy_in),
    specialPrice: amountText(row.special_price),
    startingStack: row.starting_stack == null ? "" : String(row.starting_stack),
    guaranteed: amountText(row.guaranteed),
    firstPrize: amountText(row.first_prize),
    levelDuration: row.level_duration ?? "",
    images: row.images,
    seriesKey: row.series_key ?? "",
    phase: row.phase ?? "",
    description: row.description ?? "",
    published: row.published,
    registrationsOpen: row.registrations_open,
  };
}

/** Stesso torneo una settimana dopo. */
function duplicateForm(row: EventRow): EventForm {
  const form = formFromRow(row);
  const iso = isoFromParts(form.date);
  if (iso) {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 7);
    form.date = partsFromIso(d.toISOString().slice(0, 10));
  }
  return form;
}

/** "20" → "20:00", "20.30" / "2030" → "20:30". Null se non valido. */
function normalizeTime(v: string): string | null {
  const s = v.trim().replace(/[.,h]/i, ":");
  const m = /^(\d{1,2})(?::?(\d{2}))?$/.exec(s);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2] ?? "0");
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

type Errors = Partial<Record<keyof EventForm, string>>;

function validate(form: EventForm): { errors: Errors; payload: Record<string, unknown> | null } {
  const errors: Errors = {};
  const title = form.title.trim();
  if (title.length < 3) errors.title = "Scrivi il nome del torneo (almeno 3 caratteri).";
  const date = isoFromParts(form.date);
  if (!date) errors.date = "Data non valida: scrivila come GG / MM / AAAA.";
  const time = normalizeTime(form.time);
  if (!time) errors.time = "Orario non valido, es. 20:00.";

  const amount = (field: keyof EventForm, value: string, opts: { required?: boolean; integer?: boolean; positive?: boolean }) => {
    const n = parseAmount(value);
    if (n == null) {
      if (opts.required) errors[field] = "Obbligatorio.";
      return null;
    }
    if (Number.isNaN(n)) errors[field] = "Scrivi solo un numero.";
    else if (opts.integer && !Number.isInteger(n)) errors[field] = "Scrivi un numero intero.";
    else if (opts.positive && n <= 0) errors[field] = "Deve essere maggiore di zero.";
    return n;
  };
  const buyIn = amount("buyIn", form.buyIn, { required: true });
  const specialPrice = amount("specialPrice", form.specialPrice, { integer: true });
  const startingStack = amount("startingStack", form.startingStack, { integer: true, positive: true });
  const guaranteed = amount("guaranteed", form.guaranteed, {});
  const firstPrize = amount("firstPrize", form.firstPrize, {});
  const level = form.levelDuration.replace(/\s+/g, "");
  if (level && !/^\d+(\/\d+)*$/.test(level)) errors.levelDuration = "In minuti, es. 20 oppure 20/25.";

  if (Object.keys(errors).length) return { errors, payload: null };
  return {
    errors,
    payload: {
      title,
      date,
      time,
      buy_in: buyIn,
      special_price: specialPrice,
      starting_stack: startingStack,
      guaranteed,
      first_prize: firstPrize,
      level_duration: level || null,
      images: form.images,
      series_key: form.seriesKey || null,
      phase: form.seriesKey ? form.phase.trim() || null : null,
      description: form.description.trim() || null,
      published: form.published,
      registrations_open: form.registrationsOpen,
    },
  };
}

function EventEditor({
  row,
  copyFrom,
  series,
  onSaved,
}: {
  row: EventRow | null;
  copyFrom: EventRow | null;
  series: SeriesRow[];
  onSaved: () => Promise<void>;
}) {
  const router = useRouter();
  const initial = useMemo(() => (row ? formFromRow(row) : copyFrom ? duplicateForm(copyFrom) : emptyForm), [row, copyFrom]);
  const [form, setForm] = useState<EventForm>(initial);
  const [saved, setSaved] = useState<EventForm>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useSaveState(row?.key ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  // Versione del torneo aperto (ultima modifica): se un altro admin lo cambia
  // nel frattempo, il database rifiuta il salvataggio invece di sovrascrivere.
  const version = useRef(row?.updated_at ?? null);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedWarning(dirty);

  const set = <K extends keyof EventForm>(k: K, v: EventForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const registered = row?.registrations[0]?.count ?? 0;
  // Un torneo pubblicato non torna in bozza: si può solo eliminare.
  const everPublished = row?.published ?? false;

  async function save() {
    const { errors: errs, payload } = validate(form);
    setErrors(errs);
    if (!payload) {
      setState({ kind: "error", message: "Ci sono campi da correggere (segnati in rosso)." });
      return;
    }
    setState({ kind: "saving" });
    try {
      const { result, refreshed } = await saveAndRefresh(() =>
        saveEvent({ ...payload, key: row?.key ?? null, updated_at: version.current })
      );
      version.current = result.updated_at;
      const next: SaveState = { kind: "saved", href: form.published ? `/eventi/${result.slug}` : null, refreshed };
      if (row) {
        setSaved(form);
        setState(next);
        void onSaved();
      } else {
        setFlash(result.key, next);
        await onSaved();
        router.replace(`${BASE}?torneo=${encodeURIComponent(result.key)}`, { scroll: false });
      }
    } catch (err) {
      setState({ kind: "error", message: contentErrorMessage(err) });
    }
  }

  async function remove() {
    if (!row) return;
    setBusy(true);
    try {
      await deleteEvent(row.key);
      setDeletedFlash(BASE, row.title, await refreshSite());
      await onSaved();
      router.push(BASE);
    } catch (err) {
      setState({ kind: "error", message: contentErrorMessage(err) });
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  async function restore() {
    if (!row) return;
    setBusy(true);
    try {
      const { result, refreshed } = await saveAndRefresh(() => restoreEvent(row.key));
      version.current = result.updated_at;
      setState({ kind: "saved", href: row.published ? `/eventi/${row.slug}` : null, refreshed });
      void onSaved();
    } catch (err) {
      setState({ kind: "error", message: contentErrorMessage(err) });
    }
    setBusy(false);
  }

  const title = row ? row.title : copyFrom ? `Copia di «${copyFrom.title}»` : "Nuovo torneo";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <EditorHeader
        backHref={BASE}
        backLabel="Tornei"
        title={title}
        tags={
          row ? (
            <>
              {row.removed ? <Tag tone="red">Eliminato</Tag> : row.published ? <Tag tone="gold">Pubblicato</Tag> : <Tag tone="amber">Bozza</Tag>}
              {registered > 0 && (
                <Link href={`/admin/iscritti?torneo=${encodeURIComponent(row.key)}`} className="inline-flex">
                  <Tag tone="muted">
                    <Users size={12} className="mr-1" aria-hidden /> {registered} {registered === 1 ? "iscritto" : "iscritti"} · vedi
                  </Tag>
                </Link>
              )}
            </>
          ) : undefined
        }
      />

      {copyFrom && !row && <Notice tone="success">Copia pronta, una settimana dopo l&apos;originale: controlla data e dettagli, poi salva.</Notice>}
      {row?.removed && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-red-400/25 bg-red-500/[0.06] p-4">
          <p className="text-sm leading-relaxed text-red-100">
            Questo torneo è stato eliminato: non compare sul sito, ma le sue iscrizioni sono conservate.
          </p>
          <SecondaryButton onClick={restore} disabled={busy}>
            <RotateCcw size={16} aria-hidden /> Rimetti sul sito
          </SecondaryButton>
        </div>
      )}

      <Section title="Nome e data">
        <TextField label="Nome" value={form.title} onChange={(v) => set("title", v)} error={errors.title} maxLength={120} placeholder="Es. Mid Week 8/MAX" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-[auto_minmax(0,160px)]">
          <DateField label="Data" value={form.date} onChange={(v) => set("date", v)} error={errors.date} />
          <TextField label="Orario" value={form.time} onChange={(v) => set("time", v)} error={errors.time} placeholder="20:00" inputMode="numeric" maxLength={5} />
        </div>
        {row && (
          <p className="text-xs leading-relaxed text-muted/80">
            Se cambi nome o data cambia anche l&apos;indirizzo della pagina: chi apre un link vecchio trova comunque il torneo.
          </p>
        )}
      </Section>

      <Section title="Dettagli">
        <p className="-mt-2 text-xs text-muted">Solo il buy-in è obbligatorio: i campi vuoti non compaiono sul sito.</p>
        <div className="grid grid-cols-2 items-end gap-4 sm:grid-cols-3">
          <TextField label="Buy-in" value={form.buyIn} onChange={(v) => set("buyIn", v)} error={errors.buyIn} inputMode="decimal" suffix="€" />
          <TextField label="Special price" value={form.specialPrice} onChange={(v) => set("specialPrice", v)} error={errors.specialPrice} inputMode="numeric" suffix="€" />
          <TextField label="Stack iniziale" value={form.startingStack} onChange={(v) => set("startingStack", v)} error={errors.startingStack} inputMode="numeric" />
          <TextField label="Garantito" value={form.guaranteed} onChange={(v) => set("guaranteed", v)} error={errors.guaranteed} inputMode="decimal" suffix="€" />
          <TextField label="GTD primo" value={form.firstPrize} onChange={(v) => set("firstPrize", v)} error={errors.firstPrize} inputMode="decimal" suffix="€" />
          <TextField label="Livelli" value={form.levelDuration} onChange={(v) => set("levelDuration", v)} error={errors.levelDuration} suffix="min" placeholder="20 o 20/25" />
        </div>
      </Section>

      <Section title="Locandina">
        <ImagesField
          label="Locandine"
          folder="eventi"
          value={form.images}
          onChange={(v) => set("images", v)}
          hint="La prima è quella in copertina. Se non carichi niente si usa la locandina standard del club."
        />
      </Section>

      <Section title="Series">
        <SelectField
          label="Fa parte di una series?"
          optional
          value={form.seriesKey}
          onChange={(v) => set("seriesKey", v)}
          options={[{ value: "", label: "No, torneo singolo" }, ...series.map((s) => ({ value: s.key, label: s.published ? s.title : `${s.title} (bozza)` }))]}
          hint={series.length === 0 ? "Nessuna series creata: si aggiungono dalla sezione Series." : undefined}
        />
        {form.seriesKey && (
          <TextField label="Fase" optional value={form.phase} onChange={(v) => set("phase", v)} maxLength={40} placeholder="Es. Day 1A, Final Day" />
        )}
      </Section>

      <Section title="Descrizione">
        <TextArea label="Descrizione" optional value={form.description} onChange={(v) => set("description", v)} maxLength={5000} hint="Compare nella pagina del torneo, sotto i dettagli." />
      </Section>

      <Section title="Pubblicazione">
        {everPublished ? (
          <p className="text-sm leading-relaxed text-muted">
            {row?.removed ? (
              <>
                <span className="font-semibold text-foreground">Eliminato:</span> non compare sul sito. Per rimetterlo usa
                «Rimetti sul sito» in alto.
              </>
            ) : (
              <>
                <span className="font-semibold text-foreground">Pubblicato sul sito.</span> Un torneo pubblicato non torna in
                bozza: per toglierlo dal sito usa «Elimina».
              </>
            )}
          </p>
        ) : (
          <Toggle
            label="Pubblicato sul sito"
            description="Spento = bozza: lo vedete solo voi nel pannello, sul sito non compare. Una volta pubblicato non potrà tornare in bozza: si potrà solo eliminare."
            checked={form.published}
            onChange={(v) => set("published", v)}
          />
        )}
        <div className="h-px bg-white/[0.06]" />
        <Toggle
          label="Iscrizioni online"
          description="Mostra «Iscriviti» nella pagina del torneo. Le iscrizioni si chiudono da sole all'orario di inizio."
          checked={form.registrationsOpen}
          onChange={(v) => set("registrationsOpen", v)}
        />
      </Section>

      <SaveNotice
        state={state}
        onRetried={(ok) => state.kind === "saved" && setState({ ...state, refreshed: ok })}
      />

      {confirmDelete && row && (
        <DeleteConfirm
          busy={busy}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={remove}
          message={
            registered > 0 ? (
              <>
                Eliminare «{row.title}»? Ha {registered} {registered === 1 ? "iscritto" : "iscritti"}: il torneo sparisce dal
                sito e da questo elenco, ma resta nella Panoramica con i suoi iscritti, e da lì si può rimettere sul sito.
              </>
            ) : (
              <>Eliminare «{row.title}»? Sparisce dal sito e dall&apos;elenco dei tornei.</>
            )
          }
        />
      )}

      <ActionBar>
        <Button type="button" size="sm" onClick={save} disabled={state.kind === "saving" || busy}>
          {state.kind === "saving" && <Spinner />}
          {everPublished ? "Salva modifiche" : form.published ? "Salva e pubblica" : "Salva bozza"}
        </Button>
        {row && !row.removed && (
          <>
            <SecondaryButton onClick={() => router.push(`${BASE}?duplica=${encodeURIComponent(row.key)}`)} disabled={dirty}>
              <Copy size={16} aria-hidden /> <span className="sr-only sm:not-sr-only">Duplica</span>
            </SecondaryButton>
            <SecondaryButton danger onClick={() => setConfirmDelete(true)} disabled={busy}>
              <Trash2 size={16} aria-hidden /> <span className="sr-only sm:not-sr-only">Elimina</span>
            </SecondaryButton>
          </>
        )}
        <span className={cn("ml-auto text-xs text-muted", !dirty && "invisible")} aria-live="polite">
          Modifiche non salvate
        </span>
      </ActionBar>
    </div>
  );
}
