import { getSupabase } from "@/lib/supabase/client";
import { adminErrorMessage } from "./admin";

// Contenuti del sito gestiti dal pannello /admin: tornei (sezione Tornei), series,
// news e classifiche. Si leggono direttamente dalle tabelle (gli admin vedono
// anche le bozze) e si salvano con le funzioni admin_save_* del database, che
// controllano i dati e scrivono nel registro. Dopo ogni modifica il sito
// rigenera le pagine (refreshSite).

export type EventRow = {
  key: string;
  slug: string;
  title: string;
  starts_at: string;
  buy_in: number;
  guaranteed: number | null;
  starting_stack: number | null;
  first_prize: number | null;
  special_price: number | null;
  level_duration: string | null;
  series_key: string | null;
  phase: string | null;
  description: string | null;
  images: string[];
  registrations_open: boolean;
  published: boolean;
  removed: boolean;
  updated_at: string;
  registrations: { count: number }[];
};

export type SeriesRow = {
  key: string;
  slug: string;
  title: string;
  start_date: string;
  end_date: string;
  guaranteed: number | null;
  description: string | null;
  images: string[];
  published: boolean;
  updated_at: string;
};

export const NEWS_CATEGORIES = ["Risultati", "Comunicato", "Evento speciale"] as const;
export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

export type NewsRow = {
  key: string;
  slug: string;
  title: string;
  date: string;
  category: NewsCategory;
  excerpt: string;
  body: string[];
  images: string[];
  published: boolean;
  updated_at: string;
};

export type Standing = { position: number; playerName: string; points: number; events: number };

export type RankingRow = {
  key: string;
  slug: string;
  title: string;
  updated_on: string;
  series_active: boolean;
  standings: Standing[];
  published: boolean;
  updated_at: string;
};

// updated_at: data dell'ultima modifica, da rimandare al salvataggio successivo
// (se nel frattempo un altro admin ha modificato il contenuto, il database
// rifiuta il salvataggio con "stale_content").
export type SaveResult = { key: string; slug: string; previous_slug: string | null; updated_at: string };

async function rows<T>(promise: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const { data, error } = await promise;
  if (error) throw error;
  return data ?? [];
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await getSupabase().rpc(fn, args);
  if (error) throw error;
  return data as T;
}

// --- Letture -----------------------------------------------------------------

export const listEvents = () =>
  rows<EventRow>(
    getSupabase()
      .from("events")
      .select("*, registrations(count)")
      .eq("registrations.status", "registered")
      .order("starts_at", { ascending: true })
  );

export const listSeries = () =>
  rows<SeriesRow>(getSupabase().from("series").select("*").order("start_date", { ascending: false }));

export const listNews = () =>
  rows<NewsRow>(getSupabase().from("news").select("*").order("date", { ascending: false }));

export const listRankings = () =>
  rows<RankingRow>(getSupabase().from("rankings").select("*").order("updated_on", { ascending: false }));

// --- Scritture ---------------------------------------------------------------

export const saveEvent = (data: Record<string, unknown>) => rpc<SaveResult>("admin_save_event", { p: data });
export const deleteEvent = (key: string) =>
  rpc<{ result: "deleted" | "hidden"; slug: string }>("admin_delete_event", { p_key: key });
export const restoreEvent = (key: string) => rpc<{ slug: string; updated_at: string }>("admin_restore_event", { p_key: key });

export const saveSeries = (data: Record<string, unknown>) => rpc<SaveResult>("admin_save_series", { p: data });
export const deleteSeries = (key: string) => rpc<{ slug: string }>("admin_delete_series", { p_key: key });

export const saveNews = (data: Record<string, unknown>) => rpc<SaveResult>("admin_save_news", { p: data });
export const deleteNews = (key: string) => rpc<{ slug: string }>("admin_delete_news", { p_key: key });

export const saveRanking = (data: Record<string, unknown>) => rpc<SaveResult>("admin_save_ranking", { p: data });
export const deleteRanking = (key: string) => rpc<{ slug: string }>("admin_delete_ranking", { p_key: key });

/**
 * Chiede al sito di rigenerare le pagine con i dati nuovi. Se non riesce il
 * contenuto è comunque salvato: il pannello propone di riprovare.
 */
export async function refreshSite(): Promise<boolean> {
  try {
    const { data } = await getSupabase().auth.getSession();
    const token = data.session?.access_token;
    if (!token) return false;
    const res = await fetch("/api/admin/aggiorna-sito", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

// --- Immagini ------------------------------------------------------------------

const MAX_SIDE = 2000;

/** Riduce le foto molto grandi (es. dal telefono) prima di caricarle. */
async function shrink(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("image_type");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= 1_500_000) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  return blob ?? file;
}

/** Carica un'immagine nella cartella pubblica "media" e ne restituisce l'indirizzo. */
export async function uploadImage(file: File, folder: "eventi" | "serie" | "news"): Promise<string> {
  const blob = await shrink(file);
  if (blob.size > 5 * 1024 * 1024) throw new Error("image_too_big");
  const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
  const path = `${folder}/${new Date().toISOString().slice(0, 10)}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const storage = getSupabase().storage.from("media");
  const { error } = await storage.upload(path, blob, { contentType: blob.type, cacheControl: "31536000", upsert: false });
  if (error) throw error;
  return storage.getPublicUrl(path).data.publicUrl;
}

// --- Messaggi d'errore -----------------------------------------------------------

const FIELD_LABELS: Record<string, string> = {
  title: "nome",
  date: "data",
  time: "orario",
  buy_in: "buy-in",
  guaranteed: "garantito",
  starting_stack: "stack iniziale",
  first_prize: "GTD primo",
  special_price: "special price",
  level_duration: "durata livelli",
  series_key: "series",
  phase: "fase",
  description: "descrizione",
  images: "immagini",
  start_date: "data di inizio",
  end_date: "data di fine",
  category: "categoria",
  excerpt: "anteprima",
  body: "testo",
  updated_on: "data di aggiornamento",
  standings: "righe della classifica",
};

export function contentErrorMessage(err: unknown): string {
  const message = (err as { message?: string } | null)?.message ?? "";
  const field = /^invalid:([a-z_]+)/.exec(message)?.[1];
  if (field) return `Controlla il campo «${FIELD_LABELS[field] ?? field}».`;
  if (message === "stale_content") {
    return (
      "Un altro admin (o tu da un'altra finestra) ha modificato questo contenuto dopo che l'hai aperto. " +
      "Ricarica la pagina per vedere la versione aggiornata: le modifiche non salvate qui andranno perse, se ti servono copiale prima."
    );
  }
  if (message === "cannot_unpublish") return "Un torneo già pubblicato non può tornare in bozza: per toglierlo dal sito usa «Elimina».";
  if (message === "image_type") return "Si possono caricare solo immagini JPG, PNG o WebP.";
  if (message === "image_too_big") return "L'immagine è troppo pesante anche dopo la riduzione (massimo 5 MB).";
  if (/_not_found$/.test(message)) return "Questo contenuto non esiste più: forse l'ha eliminato un altro admin. Ricarica la pagina.";
  if (/check constraint/.test(message)) return "Uno dei valori non è valido: controlla i numeri (niente valori negativi).";
  if (/duplicate key/.test(message)) return "Esiste già un contenuto con lo stesso indirizzo: riprova a salvare.";
  return adminErrorMessage(err);
}
