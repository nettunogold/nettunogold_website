// Trasferisce nel database i contenuti salvati come file dal vecchio pannello
// (content/eventi, serie, news, classifiche) — piano pannello admin, passo 2.
//
// USO (dal computer di sviluppo, serve SUPABASE_ACCESS_TOKEN in .env.local):
//   npm run importa-contenuti                 mostra cosa farebbe, senza toccare nulla
//   npm run importa-contenuti -- --applica    esegue il trasferimento
//
// DA DOVE LEGGE: dai file del ramo main su GitHub (origin/main, aggiornato
// con "git fetch" all'avvio), cioè da quello che è online in questo momento.
// Con "--ref <ramo>" si legge un altro ramo.
//
// COME FUNZIONA:
//   - ogni contenuto mantiene la sua chiave (nome del file) e il suo indirizzo
//     attuale: link condivisi e iscrizioni restano validi;
//   - se un contenuto c'è già nel database viene aggiornato con i dati dei
//     file, altrimenti viene creato. Tutto viene pubblicato;
//   - non cancella niente: i contenuti che sono nel database ma non nei file
//     (per esempio prove fatte dal nuovo pannello) vengono solo elencati;
//   - si può rilanciare quante volte serve: va rilanciato poco prima del merge,
//     così si prendono anche gli ultimi tornei inseriti dal vecchio pannello.
//   - le immagini restano dove sono (cartelle di /public): si copiano solo i
//     percorsi.

import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { eventSchema, DEFAULT_EVENT_IMAGE, LEGACY_PLACEHOLDER } from "@/lib/schemas/event";
import { seriesSchema, DEFAULT_SERIES_IMAGE } from "@/lib/schemas/series";
import { newsSchema, DEFAULT_NEWS_IMAGE } from "@/lib/schemas/news";
import { rankingSchema } from "@/lib/schemas/ranking";

function loadLocalEnv() {
  if (!fs.existsSync(".env.local")) return;
  for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (m && m[2] !== "" && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

function fail(message: string): never {
  console.error(`\n[importa-contenuti] ERRORE: ${message}\n`);
  process.exit(1);
}

const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

/** File .json di una cartella di content/ nel ramo indicato: [nome senza .json, contenuto]. */
function readFolder(ref: string, folder: string): [string, unknown][] {
  const list = git("ls-tree", "--name-only", `${ref}:content/${folder}`)
    .split("\n")
    .filter((name) => name.endsWith(".json"));
  return list.map((name) => {
    const text = git("show", `${ref}:content/${folder}/${name}`);
    try {
      return [name.replace(/\.json$/, ""), JSON.parse(text) as unknown];
    } catch {
      fail(`content/${folder}/${name} non è un JSON valido.`);
    }
  });
}

function parse<T>(folder: string, file: string, schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } }, raw: unknown): T {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues.map((i) => `  • ${i.path.map(String).join(".")}: ${i.message}`).join("\n");
    fail(`content/${folder}/${file}.json non è valido:\n${details}`);
  }
  return result.data;
}

const hasExplicitSlug = (raw: unknown) => Boolean((raw as { slug?: unknown } | null)?.slug);
const withoutPlaceholders = (images: string[], placeholders: string[]) => images.filter((src) => !placeholders.includes(src));

async function runSql<T = unknown>(query: string): Promise<T> {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!token || !supabaseUrl) fail("servono SUPABASE_ACCESS_TOKEN e NEXT_PUBLIC_SUPABASE_URL in .env.local.");
  const ref = new URL(supabaseUrl).hostname.split(".")[0];
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) fail(`il database ha risposto ${res.status}: ${text.slice(0, 500)}`);
  return JSON.parse(text) as T;
}

/** Testo SQL letterale sicuro (dollar quoting con un'etichetta che non compare nel testo). */
function sqlJson(value: unknown): string {
  const text = JSON.stringify(value);
  let tag = "ng";
  while (text.includes(`$${tag}$`)) tag += "x";
  return `$${tag}$${text}$${tag}$::jsonb`;
}

async function main() {
  loadLocalEnv();
  const args = process.argv.slice(2);
  const apply = args.includes("--applica");
  const refIndex = args.indexOf("--ref");
  const ref = refIndex >= 0 ? args[refIndex + 1] : "origin/main";
  if (!ref) fail("dopo --ref va indicato un ramo, es. --ref origin/main");

  if (ref.startsWith("origin/")) {
    console.log(`Aggiorno ${ref} da GitHub…`);
    git("fetch", "--quiet", "origin", ref.slice("origin/".length));
  }
  const commit = git("rev-parse", "--short", ref).trim();
  console.log(`Leggo i contenuti di ${ref} (commit ${commit}).\n`);

  // --- Series (prima dei tornei, che le richiamano) -------------------------
  const series = readFolder(ref, "serie").map(([file, raw]) => {
    const s = parse("serie", file, seriesSchema, raw);
    return {
      key: s.slug,
      slug: s.slug,
      title: s.title,
      start_date: s.startDate,
      end_date: s.endDate,
      guaranteed: s.guaranteed,
      description: s.description,
      images: withoutPlaceholders(s.images, [DEFAULT_SERIES_IMAGE, LEGACY_PLACEHOLDER]),
    };
  });
  const seriesKeys = new Set(series.map((s) => s.key));

  // --- Tornei: stesso indirizzo che hanno oggi sul sito ---------------------
  const parsedEvents = readFolder(ref, "eventi").map(([file, raw]) => ({
    file,
    event: parse("eventi", file, eventSchema, raw),
    explicitSlug: hasExplicitSlug(raw),
  }));
  // Come il sito: se due tornei hanno lo stesso indirizzo automatico
  // (stesso nome, stesso giorno, anni diversi), si aggiunge l'anno.
  const slugCount = new Map<string, number>();
  for (const { event } of parsedEvents) slugCount.set(event.slug, (slugCount.get(event.slug) ?? 0) + 1);
  const events = parsedEvents.map(({ file, event, explicitSlug }) => {
    if (event.seriesSlug && !seriesKeys.has(event.seriesSlug)) {
      fail(`il torneo ${file} appartiene alla series "${event.seriesSlug}", che non esiste.`);
    }
    return {
      key: file,
      slug: !explicitSlug && (slugCount.get(event.slug) ?? 0) > 1 ? `${event.slug}-${event.date.slice(0, 4)}` : event.slug,
      title: event.title,
      date: event.date,
      time: event.time,
      buy_in: event.buyIn,
      guaranteed: event.guaranteed,
      starting_stack: event.startingStack,
      first_prize: event.firstPrize,
      special_price: event.specialPrice,
      level_duration: event.levelDurationMinutes,
      series_key: event.seriesSlug,
      phase: event.seriesSlug ? event.phase : null,
      description: event.description,
      images: withoutPlaceholders(event.images, [DEFAULT_EVENT_IMAGE, LEGACY_PLACEHOLDER]),
      registrations_open: event.registrationsOpen,
    };
  });

  // --- News e classifiche ----------------------------------------------------
  const news = readFolder(ref, "news").map(([file, raw]) => {
    const n = parse("news", file, newsSchema, raw);
    return {
      key: file,
      slug: n.slug,
      title: n.title,
      date: n.date,
      category: n.category,
      excerpt: n.excerpt,
      body: n.body,
      images: withoutPlaceholders(n.images, [DEFAULT_NEWS_IMAGE]),
    };
  });
  const rankings = readFolder(ref, "classifiche").map(([file, raw]) => {
    const r = parse("classifiche", file, rankingSchema, raw);
    return {
      key: file,
      slug: r.slug,
      title: r.title,
      updated_on: r.updatedAt,
      series_active: r.seriesActive,
      standings: r.standings,
    };
  });

  // --- Confronto con il database ---------------------------------------------
  const existing = await runSql<{ t: string; key: string }[]>(
    "select 'events' t, key from public.events union all select 'series', key from public.series " +
      "union all select 'news', key from public.news union all select 'rankings', key from public.rankings"
  );
  const inDb = (t: string) => new Set(existing.filter((r) => r.t === t).map((r) => r.key));
  const report = (label: string, table: string, keys: string[]) => {
    const db = inDb(table);
    const fileKeys = new Set(keys);
    const added = keys.filter((k) => !db.has(k));
    const updated = keys.filter((k) => db.has(k));
    const onlyDb = [...db].filter((k) => !fileKeys.has(k));
    console.log(`${label}: ${keys.length} nei file → ${added.length} da creare, ${updated.length} da aggiornare`);
    for (const k of added) console.log(`   + ${k}`);
    if (onlyDb.length) {
      console.log(`   Nel database ma non nei file (restano come sono, controllali dal pannello):`);
      for (const k of onlyDb) console.log(`   ? ${k}`);
    }
  };
  report("Tornei", "events", events.map((e) => e.key));
  report("Series", "series", series.map((s) => s.key));
  report("News", "news", news.map((n) => n.key));
  report("Classifiche", "rankings", rankings.map((r) => r.key));

  if (!apply) {
    console.log("\nProva: nessuna modifica. Per eseguire: npm run importa-contenuti -- --applica\n");
    return;
  }

  const query = `
begin;

insert into public.series as t (key, slug, title, start_date, end_date, guaranteed, description, images, published)
select key, slug, title, start_date, end_date, guaranteed, description, images, true
  from jsonb_to_recordset(${sqlJson(series)}) as x(
    key text, slug text, title text, start_date date, end_date date, guaranteed numeric, description text, images text[])
on conflict (key) do update set
  slug = excluded.slug, title = excluded.title, start_date = excluded.start_date, end_date = excluded.end_date,
  guaranteed = excluded.guaranteed, description = excluded.description, images = excluded.images,
  published = true, updated_at = now();

insert into public.events as t (key, slug, title, starts_at, buy_in, guaranteed, starting_stack, first_prize,
  special_price, level_duration, series_key, phase, description, images, registrations_open, published, removed)
select key, slug, title, (date + time::time) at time zone 'Europe/Rome', buy_in, guaranteed, starting_stack,
       first_prize, special_price, level_duration, series_key, phase, description, images, registrations_open, true, false
  from jsonb_to_recordset(${sqlJson(events)}) as x(
    key text, slug text, title text, date date, time text, buy_in numeric, guaranteed numeric, starting_stack integer,
    first_prize numeric, special_price integer, level_duration text, series_key text, phase text, description text,
    images text[], registrations_open boolean)
on conflict (key) do update set
  slug = excluded.slug, title = excluded.title, starts_at = excluded.starts_at, buy_in = excluded.buy_in,
  guaranteed = excluded.guaranteed, starting_stack = excluded.starting_stack, first_prize = excluded.first_prize,
  special_price = excluded.special_price, level_duration = excluded.level_duration, series_key = excluded.series_key,
  phase = excluded.phase, description = excluded.description, images = excluded.images,
  registrations_open = excluded.registrations_open, published = true, removed = false, updated_at = now();

insert into public.news as t (key, slug, title, date, category, excerpt, body, images, published)
select key, slug, title, date, category, excerpt, body, images, true
  from jsonb_to_recordset(${sqlJson(news)}) as x(
    key text, slug text, title text, date date, category text, excerpt text, body text[], images text[])
on conflict (key) do update set
  slug = excluded.slug, title = excluded.title, date = excluded.date, category = excluded.category,
  excerpt = excluded.excerpt, body = excluded.body, images = excluded.images, published = true, updated_at = now();

insert into public.rankings as t (key, slug, title, updated_on, series_active, standings, published)
select key, slug, title, updated_on, series_active, standings, true
  from jsonb_to_recordset(${sqlJson(rankings)}) as x(
    key text, slug text, title text, updated_on date, series_active boolean, standings jsonb)
on conflict (key) do update set
  slug = excluded.slug, title = excluded.title, updated_on = excluded.updated_on,
  series_active = excluded.series_active, standings = excluded.standings, published = true, updated_at = now();

commit;`;

  await runSql(query);
  console.log("\nFatto: contenuti trasferiti e pubblicati.\n");
}

main().catch((err) => fail(err instanceof Error ? err.message : String(err)));
