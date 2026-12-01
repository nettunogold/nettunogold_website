import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { PageHero } from "@/components/sections/PageHero";
import { businessInfo } from "@/lib/site-config";

// Informativa privacy. Raggiungibile dal link nel footer e dal modulo del
// profilo: fuori dal menu, fuori dalla sitemap e nascosta ai motori di ricerca.
// Se cambiano i dati raccolti, i fornitori o i tempi di conservazione, va
// aggiornata insieme a LAST_UPDATE.
export const metadata: Metadata = {
  title: "Privacy",
  description: "Informativa sul trattamento dei dati personali del sito di Nettuno Gold.",
  robots: { index: false, follow: true },
};

const LAST_UPDATE = "1 dicembre 2026";

const { legalName, vatNumber, privacyEmail, address } = businessInfo;
const sede = `${address.street}, ${address.postalCode} Castenaso (${address.region})`;

const linkClass = "text-gold-light underline-offset-2 hover:underline";

function Mail() {
  return (
    <a href={`mailto:${privacyEmail}`} className={linkClass}>
      {privacyEmail}
    </a>
  );
}

function AccountLink() {
  return (
    <Link href="/account" className={linkClass}>
      Il mio account
    </Link>
  );
}

const sections: { title: string; body: React.ReactNode }[] = [
  {
    title: "Titolare del trattamento",
    body: (
      <p>
        {legalName}, con sede in {sede}, P.IVA {vatNumber}. Per qualsiasi richiesta sulla privacy puoi
        scrivere a <Mail />.
      </p>
    ),
  },
  {
    title: "Quali dati trattiamo",
    body: (
      <ul>
        <li>
          <strong>Dati di navigazione.</strong> Come avviene per qualsiasi sito, i server che lo ospitano registrano
          automaticamente alcuni dati tecnici: indirizzo IP, tipo di browser e dispositivo, pagine visitate, data e
          ora. Lo stesso vale per gli accessi all&apos;account. Servono solo a far funzionare il sito e a proteggerlo
          da abusi; non li usiamo per identificarti.
        </li>
        <li>
          <strong>Dati che ci invii tu.</strong> Se ci contatti via email, WhatsApp o telefono, usiamo i dati che ci
          comunichi (nome, recapito, contenuto del messaggio) solo per risponderti.
        </li>
        <li>
          <strong>Account giocatore.</strong> Se crei un account: email, nome, cognome, data di nascita e numero di
          telefono; la data e l&apos;ora in cui hai accettato questa informativa; la tua scelta sulle comunicazioni
          promozionali. Se accedi con Google, Google ci comunica il tuo nome, la tua email e, se c&apos;è,
          l&apos;immagine del profilo.
        </li>
        <li>
          <strong>Iscrizioni ai tornei.</strong> A quali tornei ti iscrivi, quando, se dal sito o dall&apos;app, ed
          eventuali annullamenti.
        </li>
        <li>
          <strong>Dati di gestione.</strong> Se serve, gli amministratori del club possono rimuovere
          un&apos;iscrizione, bloccare un account o aggiungere una nota interna. Ogni intervento viene registrato con
          data, ora e motivo.
        </li>
      </ul>
    ),
  },
  {
    title: "Perché e su quale base",
    body: (
      <>
        <ul>
          <li>
            Funzionamento e sicurezza del sito, compreso il controllo anti-bot all&apos;accesso: legittimo interesse
            del titolare (art. 6.1.f del Regolamento UE 2016/679, «GDPR»).
          </li>
          <li>Risposta alle tue richieste: esecuzione di misure richieste da te (art. 6.1.b GDPR).</li>
          <li>
            Gestione dell&apos;account, delle iscrizioni e delle liste dei partecipanti ai tornei: esecuzione del
            servizio che ci chiedi (art. 6.1.b GDPR).
          </li>
          <li>
            Data di nascita: serve a verificare che tu sia maggiorenne, perché i tornei sono riservati ai
            maggiorenni, e, insieme a nome e cognome, a riconoscerti al torneo (art. 6.1.b GDPR). Per questo, dopo
            il primo salvataggio, nome, cognome e data di nascita li può correggere solo il club, su tua richiesta.
          </li>
          <li>
            Prevenzione di account doppi e abusi, correttezza dei tornei e registro degli interventi degli
            amministratori: legittimo interesse del titolare (art. 6.1.f GDPR).
          </li>
          <li>
            Novità e promozioni del club: solo se hai dato il consenso, che è facoltativo (art. 6.1.a GDPR). Puoi
            revocarlo in qualsiasi momento dalla pagina <AccountLink />; la revoca non tocca quanto fatto prima.
          </li>
        </ul>
        <p>
          I dati del profilo sono necessari per iscriverti ai tornei online: senza, puoi comunque navigare il sito,
          ma non iscriverti.
        </p>
      </>
    ),
  },
  {
    title: "Cookie e memoria del browser",
    body: (
      <>
        <p>
          Il sito <strong>non usa cookie di profilazione né strumenti di statistica</strong>. La mappa della pagina
          Contatti è disegnata dal sito stesso e non si collega a servizi esterni.
        </p>
        <p>Nella memoria del tuo browser salviamo solo dati tecnici, necessari al funzionamento del sito, che non richiedono consenso:</p>
        <ul>
          <li>la conferma di maggiore età, così il messaggio non ricompare a ogni visita;</li>
          <li>
            se accedi all&apos;account, i dati della sessione, così resti collegato. Vengono cancellati quando premi
            «Esci».
          </li>
        </ul>
        <p>Puoi cancellarli in qualsiasi momento dalle impostazioni del browser.</p>
        <p>
          Nella pagina di accesso, il controllo anti-bot Cloudflare Turnstile verifica che a usare il sito sia una
          persona. Analizza alcuni dati tecnici del browser e non serve a profilarti.
        </p>
        <p>
          I link verso Instagram, Facebook, WhatsApp, Google Maps, Apple Mappe e Waze, e l&apos;accesso con Google,
          portano su siti esterni, che applicano le proprie informative privacy.
        </p>
      </>
    ),
  },
  {
    title: "Chi riceve i dati",
    body: (
      <>
        <p>
          I dati non vengono venduti né ceduti. Profili e iscrizioni li vedono solo gli amministratori del club,
          per gestire account e tornei; la lista degli iscritti a un torneo può essere scaricata o stampata per
          l&apos;accoglienza in sala.
        </p>
        <p>Possono inoltre trattarli, per nostro conto, solo i fornitori dei servizi tecnici che usiamo:</p>
        <ul>
          <li>Netlify, Inc., che ospita il sito;</li>
          <li>
            Supabase, Inc., che gestisce il database e l&apos;accesso agli account, con server nell&apos;Unione
            europea (Irlanda);
          </li>
          <li>Brevo (Francia), che invia le email con il codice di accesso;</li>
          <li>Cloudflare, Inc., per il controllo anti-bot all&apos;accesso;</li>
          <li>GitHub, Inc., che conserva in un archivio privato le copie di sicurezza cifrate del database;</li>
          <li>
            Google, per l&apos;accesso con Google se lo scegli, e i servizi di posta e messaggistica con cui ci scrivi
            (Google per l&apos;email, WhatsApp).
          </li>
        </ul>
        <p>
          Alcuni fornitori hanno sede negli Stati Uniti: il trasferimento avviene con le garanzie previste dal GDPR
          (decisione di adeguatezza «EU-US Data Privacy Framework» o clausole contrattuali standard).
        </p>
      </>
    ),
  },
  {
    title: "Per quanto tempo",
    body: (
      <ul>
        <li>Dati di navigazione: per il periodo limitato previsto dai fornitori per sicurezza e diagnostica.</li>
        <li>Messaggi: per il tempo necessario a gestire la tua richiesta.</li>
        <li>
          Account: finché non lo elimini. Puoi farlo da solo, in qualsiasi momento, dalla pagina <AccountLink />:
          profilo e iscrizioni vengono cancellati subito.
        </li>
        <li>
          Iscrizioni ai tornei: 12 mesi dopo il torneo vengono rese anonime. Resta solo il numero dei partecipanti,
          non chi erano.
        </li>
        <li>
          Registro degli interventi degli amministratori: quando elimini l&apos;account, le voci che ti riguardano
          non sono più collegate a te.
        </li>
        <li>
          Copie di sicurezza: i dati possono restare nelle copie cifrate già fatte, che servono solo a ripristinare
          il sistema in caso di guasto e non vengono usate per altro.
        </li>
      </ul>
    ),
  },
  {
    title: "I tuoi diritti",
    body: (
      <>
        <p>
          Puoi chiedere in ogni momento di accedere ai tuoi dati, correggerli, cancellarli, limitarne il trattamento,
          opporti al trattamento o riceverli in formato portabile (artt. 15–22 GDPR), scrivendo a <Mail />.
        </p>
        <p>
          Molte cose puoi farle da solo dalla pagina <AccountLink />: vedere i tuoi dati e le tue iscrizioni,
          cambiare telefono ed email, revocare il consenso alle promozioni, eliminare l&apos;account.
        </p>
        <p>
          Se ritieni che il trattamento non sia corretto, puoi presentare reclamo al Garante per la protezione dei dati
          personali (
          <a href="https://www.garanteprivacy.it" target="_blank" rel="noopener noreferrer" className={linkClass}>
            garanteprivacy.it
          </a>
          ).
        </p>
      </>
    ),
  },
  {
    title: "Minori",
    body: (
      <p>
        Il sito e gli account sono riservati ai maggiorenni: alla registrazione la data di nascita viene controllata
        e non si può creare un profilo con meno di 18 anni. Non raccogliamo consapevolmente dati di minori.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <>
      <PageHero title="Privacy" subtitle="Come trattiamo i dati personali di chi visita il sito e di chi crea un account." />
      <div className="pb-16 md:pb-24">
        <Container>
          <div className="card-static legal-text mx-auto flex max-w-3xl flex-col gap-8 p-6 sm:p-10">
            {sections.map((s) => (
              <section key={s.title} className="flex flex-col gap-3">
                <h2 className="font-display text-lg font-bold tracking-tight text-foreground sm:text-xl">{s.title}</h2>
                {s.body}
              </section>
            ))}
            <p className="border-t border-white/[0.06] pt-6 text-xs text-muted">Ultimo aggiornamento: {LAST_UPDATE}</p>
          </div>
        </Container>
      </div>
    </>
  );
}
