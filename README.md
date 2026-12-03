# Nettuno Gold — Sito Web

Sito vetrina della poker room **Nettuno Gold** (Villanova di Castenaso, Bologna).
Next.js (App Router) + TypeScript + Tailwind CSS. Contenuti (tornei, series,
classifiche, news), account e iscrizioni su Supabase, gestiti dal pannello
`/admin`.

---

## Avvio in locale

Requisiti: Node.js 20+ (consigliato) e npm.

```bash
npm install
npm run dev
```

Apri [http://localhost:3000](http://localhost:3000).

Altri comandi utili:

```bash
npm run build   # build di produzione (legge i contenuti dal database)
npm run start   # avvia la build di produzione
npm run lint    # controllo qualità del codice
```

---

## Come si gestiscono i contenuti

Tornei, series, news e classifiche si gestiscono dal **pannello admin**
(`/admin`), riservato ai 2 admin del club (tabella `admins` su Supabase): si
entra con l'account del sito.

| Sezione | Cosa si fa |
|---|---|
| **Panoramica** (pagina iniziale) | Tornei prossimi e passati; per ognuno iscritti, andamento, lista iscritti (pagina a parte) ed Excel |
| **Tornei** | Tornei del singolo giorno, con ricerca per nome: nuovo, modifica, duplica (una settimana dopo), bozza (solo prima della pubblicazione) o pubblicato, iscrizioni online, elimina |
| **Series** | Festival su più giorni, con i tornei collegati |
| **Classifiche** | Righe incollabili da Excel |
| **News** | Titolo, anteprima, testo e immagini |
| **Giocatori** | Ricerca, blocco, registro attività |

Il vecchio `/staff` rimanda qui.

**Dove stanno i dati.** I contenuti sono tabelle del database Supabase
(`events`, `series`, `news`, `rankings`, migrazione
`supabase/migrations/20261202100000_content.sql`); le nuove locandine e
immagini stanno nella cartella pubblica `media` di Supabase Storage. Le
locandine già pubblicate prima del passaggio restano in `public/eventi`.

**Come va online una modifica.** Le pagine pubbliche sono statiche e in cache.
Dopo ogni salvataggio il pannello chiama `/api/admin/aggiorna-sito` (solo
admin), che invalida l'etichetta di cache `contenuti`: la visita successiva
vede già i dati nuovi. Nessun deploy e nessun credito Netlify: si fa una
build solo quando cambia il codice.

**Trasferimento dei vecchi contenuti** (dai file `content/` del ramo `main`,
gestiti fino al passaggio con il vecchio pannello Decap):

```bash
npm run importa-contenuti               # mostra cosa farebbe
npm run importa-contenuti -- --applica  # trasferisce (serve SUPABASE_ACCESS_TOKEN)
```

Mantiene chiavi e indirizzi, non cancella niente e si può rilanciare: va
rilanciato subito prima del merge che porta online il nuovo pannello.

---

## Struttura del progetto

```
public/eventi/            Locandine pubblicate prima del passaggio al database
scripts/                  importa-contenuti.ts (trasferimento dai vecchi file)
supabase/migrations/      Struttura del database, una migrazione per passo

src/
  app/                    Route Next.js (App Router)
    admin/                Pannello admin unico (Panoramica, Tornei, Series, ...)
    api/admin/aggiorna-sito  Rigenera le pagine dopo un salvataggio (solo admin)
    (site)/               Pagine pubbliche (la cartella non compare negli URL)
    page.tsx              Home
    tornei/                Calendario tornei + tornei/serie/[slug]
    eventi/[slug]/          Scheda torneo
    il-club/, servizi/, classifiche/, news/, contatti/
    sitemap.ts, robots.ts, not-found.tsx
  components/
    ui/                   Componenti base (Button, Badge, SectionHeading...)
    layout/               Header, Footer, link di navigazione
    sections/             Blocchi di sezione della Home
    events/               Componenti specifici tornei (card, serie, calendario, filtri)
  lib/
    schemas/              Tipi dei contenuti; gli schemi Zod descrivono il vecchio
                          formato dei file, usato solo da importa-contenuti
    data/                 Lettura dei contenuti dal database (getEvents, getNews, ...)
    admin/                Funzioni del pannello (salvataggi, immagini, Excel)
    site-config.ts        Dati societari e di contatto
    calendar.ts, utils.ts  Helper
```

### Il layer dati

Le pagine **non leggono mai** il database direttamente: chiamano funzioni come
`getEvents()`, `getUpcomingEvents()`, `getEventBySlug(slug)` definite in
`src/lib/data/events.ts` (stesso schema per `series.ts`, `news.ts` e
`rankings.ts`). Leggono con la chiave pubblica, quindi vedono solo i contenuti
pubblicati, e mettono le risposte in cache con l'etichetta `contenuti`
(`src/lib/data/db.ts`).

---

## Colori e tema

Tutti i colori del brand sono definiti come CSS variable in
[`src/app/globals.css`](src/app/globals.css) (blocco `:root` e `@theme inline`,
sintassi Tailwind CSS v4):

- `--background` (#0A0A0A), `--surface` (#141414): sfondi
- `--gold`, `--gold-light`, `--gold-dark`: la palette oro del brand
- `--foreground` (avorio), `--muted` (grigio caldo): testo

Per cambiare un colore, modifica il valore lì: si applica automaticamente
a tutte le classi Tailwind (`bg-gold`, `text-gold-light`, ecc.) e alle utility
`text-gold-gradient` / `bg-gold-gradient` usate per titoli e bottoni.

I font sono caricati con `next/font` in `src/app/layout.tsx`: Cormorant
Garamond per i titoli (`font-display`), Inter per il corpo del testo.

---

## Placeholder da confermare col cliente

Questi contenuti sono segnaposto realistici, non dati reali — vanno
confermati prima della pubblicazione:

- **Orari di apertura** (`src/lib/site-config.ts`, `businessInfo.openingHours`)
- **Ragione sociale e P.IVA** (`src/lib/site-config.ts`, `legalName`, `vatNumber`)
- **Locandine tornei e immagini news**: al momento è usata un'unica immagine
  SVG generica (`public/eventi/placeholder-torneo.svg`,
  `public/news/placeholder-news.svg`); da sostituire con le locandine grafiche
  reali dei singoli eventi
- **Testi di storia/mission/staff** in `/il-club`: riscritti in stile
  Nettuno Gold ma senza dati specifici (nomi dello staff, tappe esatte della
  storia) che andranno raccolti dal cliente
- **Logo**: nel file `.ai` fornito non era presente/estraibile una versione
  SVG vettoriale pulita; gli asset in `public/logo/` sono stati esportati
  come PNG ad alta risoluzione con trasparenza a partire dal livello PDF
  del file `.ai`. Per un risultato ottimale (icone piccole, favicon nitida
  a ogni risoluzione) sarebbe utile un vero export SVG da Illustrator.

Tutto il resto (indirizzo, telefono, email, social, numeri del club) proviene
dai dati confermati nel prompt di progetto.

---

## SEO

- Metadata per pagina (title/description) impostati in ogni `page.tsx`
- Open Graph di base in `src/app/layout.tsx`
- `sitemap.xml` e `robots.txt` generati automaticamente (`src/app/sitemap.ts`,
  `src/app/robots.ts`), includono tutte le pagine statiche + tornei + news.
  `robots.txt` esclude `/admin` e `/api`
- `netlify.toml` contiene solo il rimando permanente di `nettunogold.com` e
  `www.nettunogold.com` a `www.nettunogold.it` (le impostazioni di build sono
  nel pannello Netlify)
- Dati strutturati `LocalBusiness` (schema.org) iniettati nel layout globale

Ricorda di impostare `NEXT_PUBLIC_SITE_URL` in produzione (vedi `.env.example`).
