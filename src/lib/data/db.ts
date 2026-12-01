// Lettura dei contenuti pubblici (tornei, series, news, classifiche) dal
// database Supabase, lato server.
//
// - Usa la chiave pubblica: il database restituisce solo i contenuti
//   pubblicati (le bozze le vedono solo gli admin, nel pannello).
// - Le risposte restano in cache con l'etichetta CONTENT_TAG: le pagine sono
//   statiche e veloci come prima. Quando un admin salva qualcosa, il pannello
//   chiama /api/admin/aggiorna-sito, che invalida l'etichetta e rigenera le
//   pagine alla visita successiva.

export const CONTENT_TAG = "contenuti";

export { romeDateTime } from "@/lib/today";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Righe di una tabella pubblica; `query` è la parte dopo "?" (sintassi PostgREST). */
export async function selectPublic<T>(table: string, query: string): Promise<T[]> {
  if (!url || !key) {
    throw new Error(
      "\n\nMancano NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: servono per leggere tornei, " +
        "series, news e classifiche dal database (vedi .env.example).\n"
    );
  }
  const res = await fetch(`${url}/rest/v1/${table}?${query}`, {
    headers: { apikey: key, Accept: "application/json" },
    cache: "force-cache",
    next: { tags: [CONTENT_TAG] },
  });
  if (!res.ok) {
    throw new Error(`Lettura di "${table}" dal database non riuscita (HTTP ${res.status}).`);
  }
  return (await res.json()) as T[];
}

/** Numero o null (le colonne numeric arrivano già come numeri). */
export function num(value: number | string | null): number | null {
  return value == null ? null : Number(value);
}
