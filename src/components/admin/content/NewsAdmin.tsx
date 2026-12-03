"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice, Spinner } from "@/components/account/ui";
import {
  contentErrorMessage,
  deleteNews,
  listNews,
  NEWS_CATEGORIES,
  refreshSite,
  saveNews,
  type NewsCategory,
  type NewsRow,
} from "@/lib/admin/content";
import { todayISO } from "@/lib/today";
import { cn, formatDatePlainIt } from "@/lib/utils";
import { Tag } from "../parts";
import {
  DateField,
  ImagesField,
  isoFromParts,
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

const BASE = "/admin/news";

type Filter = "published" | "drafts";

export function NewsAdmin() {
  const params = useSearchParams();
  const editKey = params.get("news");
  const isNew = params.get("nuovo") === "1";
  const load = useCallback(() => listNews(), []);
  const news = useList(load);

  if (news.error) return <Notice tone="error">{news.error}</Notice>;
  if (!news.items) return <Loading />;

  if (editKey || isNew) {
    const row = editKey ? news.items.find((n) => n.key === editKey) : null;
    if (editKey && !row) {
      return (
        <div className="flex flex-col gap-4">
          <Notice tone="error">Questa news non esiste più: forse è stata eliminata.</Notice>
          <Link href={BASE} className="text-sm font-semibold text-gold-light underline underline-offset-2">
            Torna alle news
          </Link>
        </div>
      );
    }
    return <NewsEditor key={editKey ?? "nuova"} row={row ?? null} onSaved={news.reload} />;
  }
  return <NewsList news={news.items} />;
}

function NewsList({ news }: { news: NewsRow[] }) {
  const [filter, setFilter] = useState<Filter>("published");
  const groups = {
    published: news.filter((n) => n.published),
    drafts: news.filter((n) => !n.published),
  };
  return (
    <>
      <ListHeader title="News" subtitle="Notizie, risultati e comunicati del club." newHref={`${BASE}?nuovo=1`} newLabel="Nuova news" />
      <div className="flex flex-col gap-4">
        <DeletedNotice list={BASE} />
        <FilterChips
          value={filter}
          onChange={setFilter}
          options={[
            { key: "published", label: "Pubblicate", count: groups.published.length },
            { key: "drafts", label: "Bozze", count: groups.drafts.length },
          ]}
        />
        {groups[filter].length === 0 ? (
          <EmptyList>{filter === "published" ? "Nessuna news pubblicata. Scrivi la prima con «Nuova news»." : "Nessuna bozza."}</EmptyList>
        ) : (
          <ul className="card-static divide-y divide-white/[0.06] overflow-hidden p-0">
            {groups[filter].map((n) => (
              <li key={n.key}>
                <Link
                  href={`${BASE}?news=${encodeURIComponent(n.key)}`}
                  className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-white/[0.03] sm:px-5"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="truncate text-sm font-semibold text-foreground">{n.title}</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-muted">{formatDatePlainIt(n.date)}</span>
                      <Tag tone="muted">{n.category}</Tag>
                      {!n.published && <Tag tone="amber">Bozza</Tag>}
                    </div>
                  </div>
                  <ChevronRight size={18} aria-hidden className="shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

type NewsForm = {
  title: string;
  date: DateParts;
  category: NewsCategory;
  excerpt: string;
  body: string;
  images: string[];
  published: boolean;
};

// Il testo si scrive in un unico riquadro: una riga vuota separa i paragrafi.
const bodyToText = (body: string[]) => body.join("\n\n");
const textToBody = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

const formFromRow = (row: NewsRow): NewsForm => ({
  title: row.title,
  date: partsFromIso(row.date),
  category: row.category,
  excerpt: row.excerpt,
  body: bodyToText(row.body),
  images: row.images,
  published: row.published,
});

type Errors = Partial<Record<keyof NewsForm, string>>;

function validate(form: NewsForm): { errors: Errors; payload: Record<string, unknown> | null } {
  const errors: Errors = {};
  const title = form.title.trim();
  if (title.length < 3) errors.title = "Scrivi il titolo (almeno 3 caratteri).";
  const date = isoFromParts(form.date);
  if (!date) errors.date = "Data non valida: GG / MM / AAAA.";
  const excerpt = form.excerpt.trim();
  if (excerpt.length < 10) errors.excerpt = "Almeno 10 caratteri: è il riassunto che compare nell'elenco delle news.";
  const body = textToBody(form.body);
  if (body.length === 0) errors.body = "Scrivi il testo della news.";
  if (Object.keys(errors).length) return { errors, payload: null };
  return { errors, payload: { title, date, category: form.category, excerpt, body, images: form.images, published: form.published } };
}

function NewsEditor({ row, onSaved }: { row: NewsRow | null; onSaved: () => Promise<void> }) {
  const router = useRouter();
  const initial = useMemo<NewsForm>(
    () =>
      row
        ? formFromRow(row)
        : { title: "", date: partsFromIso(todayISO()), category: "Comunicato", excerpt: "", body: "", images: [], published: true },
    [row]
  );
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
  const set = <K extends keyof NewsForm>(k: K, v: NewsForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    const { errors: errs, payload } = validate(form);
    setErrors(errs);
    if (!payload) return setState({ kind: "error", message: "Ci sono campi da correggere (segnati in rosso)." });
    setState({ kind: "saving" });
    try {
      const { result, refreshed } = await saveAndRefresh(() =>
        saveNews({ ...payload, key: row?.key ?? null, updated_at: version.current })
      );
      version.current = result.updated_at;
      const next: SaveState = { kind: "saved", href: form.published ? `/news/${result.slug}` : null, refreshed };
      if (row) {
        setSaved(form);
        setState(next);
        void onSaved();
      } else {
        setFlash(result.key, next);
        await onSaved();
        router.replace(`${BASE}?news=${encodeURIComponent(result.key)}`, { scroll: false });
      }
    } catch (err) {
      setState({ kind: "error", message: contentErrorMessage(err) });
    }
  }

  async function remove() {
    if (!row) return;
    setBusy(true);
    try {
      await deleteNews(row.key);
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
        backLabel="News"
        title={row ? row.title : "Nuova news"}
        tags={row ? row.published ? <Tag tone="gold">Pubblicata</Tag> : <Tag tone="amber">Bozza</Tag> : undefined}
      />

      <Section title="Titolo e data">
        <TextField label="Titolo" value={form.title} onChange={(v) => set("title", v)} error={errors.title} maxLength={160} />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-[auto_minmax(0,220px)]">
          <DateField label="Data" value={form.date} onChange={(v) => set("date", v)} error={errors.date} />
          <SelectField
            label="Categoria"
            value={form.category}
            onChange={(v) => set("category", v as NewsCategory)}
            options={NEWS_CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
        </div>
      </Section>

      <Section title="Testo">
        <TextArea
          label="Anteprima"
          value={form.excerpt}
          onChange={(v) => set("excerpt", v)}
          error={errors.excerpt}
          rows={3}
          maxLength={300}
          hint="Due righe che compaiono nell'elenco delle news."
        />
        <TextArea
          label="Testo completo"
          value={form.body}
          onChange={(v) => set("body", v)}
          error={errors.body}
          rows={12}
          hint="Lascia una riga vuota per andare a capo con un nuovo paragrafo."
        />
      </Section>

      <Section title="Immagini">
        <ImagesField label="Immagini" folder="news" value={form.images} onChange={(v) => set("images", v)} hint="La prima è quella in copertina. Se non carichi niente si usa l'immagine standard." />
      </Section>

      <Section title="Pubblicazione">
        <Toggle label="Pubblicata sul sito" description="Spento = bozza: la vedete solo voi nel pannello." checked={form.published} onChange={(v) => set("published", v)} />
      </Section>

      <SaveNotice state={state} onRetried={(ok) => state.kind === "saved" && setState({ ...state, refreshed: ok })} />

      {confirmDelete && row && (
        <DeleteConfirm busy={busy} onCancel={() => setConfirmDelete(false)} onConfirm={remove} message={<>Eliminare la news «{row.title}»? Non si può annullare.</>} />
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
