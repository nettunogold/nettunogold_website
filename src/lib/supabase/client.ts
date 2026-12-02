import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Unico punto di accesso a Supabase dal browser. Tutto il resto del sito passa
// da qui, così un domani si può cambiare fornitore toccando pochi file.
//
// Usa solo la chiave pubblica (publishable): cosa può leggere o scrivere ogni
// utente lo decidono le regole del database (Row Level Security), non il sito.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Falso se mancano le variabili d'ambiente (es. deploy senza configurazione). */
export const isSupabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

// --- Accesso scaduto: rinnovo automatico ------------------------------------
//
// Il «biglietto» di accesso (token) dura un'ora e la libreria lo rinnova poco
// prima della scadenza guardando l'orologio del dispositivo. Se l'orologio è
// indietro (successo il 2/12/2026 con un PC indietro di 7 minuti), per qualche
// minuto la libreria usa un biglietto che Supabase considera già scaduto e
// ogni richiesta fallisce. Qui, quando Supabase risponde «scaduto/non valido»,
// si rinnova il biglietto e si ripete la richiesta una volta. Se il rinnovo è
// impossibile (accesso revocato), si esce da questo dispositivo: la pagina
// torna da sola al riquadro di accesso invece di restare bloccata.

const EXPIRED_TOKEN = /PGRST30[123]|jwt expired|jwt.*invalid|invalid jwt|JWSError|exp" claim|token is expired|token has expired/i;

let refreshing: Promise<string | null> | null = null;

/** Un solo rinnovo alla volta, anche se più richieste falliscono insieme. */
function renewAccessToken(): Promise<string | null> {
  refreshing ??= (async () => {
    const auth = getSupabase().auth;
    const { data, error } = await auth.refreshSession();
    if (data.session) return data.session.access_token;
    // Errore di rete: non si esce, la richiesta fallisce e si potrà riprovare.
    const status = (error as { status?: number } | null)?.status ?? 0;
    if (status >= 400 && status < 500) await auth.signOut({ scope: "local" });
    return null;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

const authAwareFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  if (response.ok || response.status < 400 || response.status > 403) return response;
  const target = requestUrl(input);
  // Le chiamate di login e rinnovo non si toccano (eviterebbe giri a vuoto).
  if (!url || !target.startsWith(url) || target.includes("/auth/v1/")) return response;
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  const bearer = headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  // Solo se la richiesta usava il biglietto di un utente (non la chiave pubblica).
  if (!bearer || bearer === key || bearer.split(".").length !== 3) return response;
  const body = await response.clone().text().catch(() => "");
  if (!EXPIRED_TOKEN.test(body)) return response;
  const fresh = await renewAccessToken();
  if (!fresh) return response;
  headers.set("Authorization", `Bearer ${fresh}`);
  return fetch(input, { ...init, headers });
};

export function getSupabase(): SupabaseClient {
  if (!url || !key) throw new Error("Supabase non configurato: mancano le variabili NEXT_PUBLIC_SUPABASE_*");
  client ??= createClient(url, key, {
    auth: {
      flowType: "pkce",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
    global: { fetch: authAwareFetch },
  });
  return client;
}
