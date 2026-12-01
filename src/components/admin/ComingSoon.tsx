import { ExternalLink } from "lucide-react";
import { PageHeader } from "./PageHeader";

// Sezione non ancora spostata nel nuovo pannello: per ora si usa il vecchio
// pannello contenuti (Decap CMS su /cms).
export function ComingSoon({ title, what }: { title: string; what: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="card-static flex max-w-2xl flex-col items-start gap-4 p-5 sm:p-7">
        <p className="text-sm leading-relaxed text-foreground/85">
          Questa sezione arriva nei prossimi passi del nuovo pannello. Nel frattempo {what} si gestiscono dal vecchio
          pannello contenuti, come sempre.
        </p>
        {/* Link normale, non di Next: /cms è una pagina a parte. */}
        <a
          href="/cms"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 px-5 text-sm font-semibold text-foreground transition-colors hover:border-gold/40 hover:text-gold-light"
        >
          <ExternalLink size={16} aria-hidden /> Apri il vecchio pannello contenuti
        </a>
      </div>
    </>
  );
}
