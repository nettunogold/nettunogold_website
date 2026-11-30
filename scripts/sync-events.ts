// Copia l'elenco dei tornei (content/eventi/) nel database delle iscrizioni.
//
// QUANDO PARTE (audit C3):
//   - da sola DOPO una build riuscita ("postbuild" in package.json), ma SOLO
//     sul sito ufficiale: Netlify imposta CONTEXT=production. In locale, nelle
//     anteprime e nei branch deploy viene saltata. Se la build fallisce non
//     parte proprio, quindi il database non va mai avanti rispetto al sito;
//   - a mano: `npm run sync-events` mostra cosa cambierebbe SENZA toccare
//     nulla; `npm run sync-events -- --applica` la esegue davvero.
//     Usare solo dal ramo main aggiornato (`git pull`), mai da file vecchi.
//
// SICUREZZE:
//   - il database rifiuta elenchi vuoti, incompleti o che toglierebbero molti
//     tornei futuri (sync_events, migrazione 20261130100000). `--forza` salta
//     la sicura: solo se si è certi di cosa si sta facendo;
//   - «rimosso» non cancella niente: le iscrizioni restano e, se il file del
//     torneo torna, il torneo torna prenotabile con tutti i suoi iscritti.
//
// Se la copia fallisce sul sito ufficiale la build si ferma: Netlify non
// pubblica e sito e database restano allineati alla versione precedente.
//
// Serve la chiave segreta di Supabase (SUPABASE_SECRET_KEY), impostata solo
// su Netlify e, per le prove a mano, in .env.local.

import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { getEvents } from "@/lib/data/events";

// In locale legge .env.local (su Netlify le variabili arrivano dall'ambiente).
function loadLocalEnv() {
  if (!fs.existsSync(".env.local")) return;
  for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (m && m[2] !== "" && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

type SyncResult = {
  dry_run: boolean;
  upserted: number;
  added: string[];
  removed: string[];
  removed_with_registrations: string[];
};

function fail(message: string): never {
  console.error(`[sync-events] ERRORE: ${message}`);
  process.exit(1);
}

async function main() {
  const args = process.argv.slice(2);
  const manual = args.includes("--manuale");
  const apply = args.includes("--applica");
  const force = args.includes("--forza");
  const production = process.env.CONTEXT === "production" || process.env.SYNC_EVENTS === "1";

  if (!manual && !production) {
    console.log(
      `[sync-events] Copia dei tornei saltata: non è la build del sito ufficiale (CONTEXT=${process.env.CONTEXT ?? "non impostato"}).`
    );
    return;
  }

  loadLocalEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) {
    const msg = "SUPABASE_SECRET_KEY o NEXT_PUBLIC_SUPABASE_URL mancanti: tornei NON copiati nel database.";
    if (production) fail(`${msg} Impostale nelle variabili di Netlify.`);
    console.warn(`[sync-events] ${msg}`);
    return;
  }

  const events = getEvents().map((e) => ({
    key: e.key,
    slug: e.slug,
    title: e.title,
    date: e.date,
    time: e.time,
    registrationsOpen: e.registrationsOpen,
  }));

  // Sulla build ufficiale applica sempre; a mano solo con --applica.
  const dryRun = manual && !apply;

  const supabase = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.rpc("sync_events", {
    p_events: events,
    p_force: force,
    p_dry_run: dryRun,
  });
  if (error) fail(error.message);

  const r = data as SyncResult;
  const open = events.filter((e) => e.registrationsOpen).length;
  const list = (keys: string[]) => (keys.length ? keys.join(", ") : "nessuno");
  console.log(
    `[sync-events] ${dryRun ? "PROVA (nessuna modifica): " : ""}${events.length} tornei nei file (${open} con iscrizioni online).`
  );
  console.log(`[sync-events]   nuovi nel database: ${list(r.added)}`);
  console.log(`[sync-events]   segnati come rimossi: ${list(r.removed)}`);
  if (r.removed_with_registrations.length) {
    console.warn(
      `[sync-events]   ATTENZIONE: tornei rimossi con iscritti attivi (le iscrizioni restano salvate): ${list(r.removed_with_registrations)}`
    );
  }
  if (dryRun) console.log("[sync-events] Per eseguire davvero: npm run sync-events -- --applica");
}

main().catch((err) => fail(String(err)));
