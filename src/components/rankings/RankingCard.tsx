import Link from "next/link";
import { ArrowRight, BookOpen, Trophy } from "lucide-react";
import type { Ranking } from "@/lib/schemas/ranking";
import { formatDateIt } from "@/lib/utils";
import { RANKING_RULES } from "@/lib/ranking-rules";

const MEDALS: Record<number, string> = {
  1: "bg-gold-gradient text-[#17130a] shadow-[0_0_16px_rgba(201,162,39,0.5)]",
  2: "bg-gradient-to-br from-[#eef0f3] to-[#9aa1ab] text-[#17191d]",
  3: "bg-gradient-to-br from-[#e3a970] to-[#8a5a2b] text-[#1b1006]",
};

// Riquadro di una classifica: intestazione (titolo, in corso/conclusa, data
// di aggiornamento) e tabella. "limit": mostra solo i primi N posti e, se ce
// ne sono altri, in fondo «Mostra di più», che porta alla pagina della
// classifica completa (/classifiche/<slug>). Se la classifica ha un
// regolamento (src/lib/ranking-rules.ts), nell'intestazione c'è il pulsante
// «Regolamento classifica».
export function RankingCard({ ranking, limit }: { ranking: Ranking; limit?: number }) {
  const rows = limit ? ranking.standings.slice(0, limit) : ranking.standings;
  const hasMore = rows.length < ranking.standings.length;
  const rulesHref = RANKING_RULES[ranking.slug];

  return (
    <section className="card-static overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-5 sm:px-7">
        <div className="flex items-center gap-3">
          <span className="icon-orb h-11 w-11">
            <Trophy size={20} />
          </span>
          <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">{ranking.title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span
            className={
              ranking.seriesActive
                ? "rounded-full border border-gold/35 bg-gold/10 px-3 py-1 text-gold-light"
                : "rounded-full border border-white/10 bg-white/5 px-3 py-1 text-muted"
            }
          >
            {ranking.seriesActive ? "In corso" : "Conclusa"}
          </span>
          <span className="text-muted">Aggiornata al {formatDateIt(ranking.updatedAt)}</span>
          {rulesHref ? (
            <Link
              href={rulesHref}
              className="group flex w-full items-center justify-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-2 text-sm font-semibold text-gold-light transition-colors hover:border-gold/70 hover:bg-gold/20 sm:ml-2 sm:w-auto"
            >
              <BookOpen size={15} className="shrink-0" />
              Regolamento classifica
              <ArrowRight size={14} className="shrink-0 transition-transform group-hover:translate-x-0.5" />
            </Link>
          ) : null}
        </div>
      </div>

      {/* Tutte e quattro le colonne stanno nello schermo anche sul telefono
          (niente scorrimento di lato): margini, cerchi e testo più piccoli
          sotto i 640 px, e i nomi lunghi vanno a capo. */}
      <table className="w-full text-left text-[13px] sm:text-sm">
        <thead className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted sm:text-[11px] sm:tracking-[0.16em]">
          <tr>
            <th className="py-3 pl-4 pr-1 sm:px-7">Pos.</th>
            <th className="px-2 py-3 sm:px-3">Giocatore</th>
            <th className="px-2 py-3 text-right sm:px-3">Punti</th>
            <th className="py-3 pl-2 pr-4 text-right sm:px-7">Tornei</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((entry) => (
            <tr key={entry.position} className="border-t border-white/[0.05] transition-colors hover:bg-white/[0.03]">
              <td className="py-2.5 pl-4 pr-1 sm:px-7 sm:py-3">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold sm:h-9 sm:w-9 sm:text-sm ${
                    MEDALS[entry.position] ?? "bg-white/[0.06] text-foreground/80"
                  }`}
                >
                  {entry.position}
                </span>
              </td>
              <td className="break-words px-2 py-2.5 font-semibold leading-snug text-foreground sm:px-3 sm:py-3">{entry.playerName}</td>
              <td className="tabular px-2 py-2.5 text-right font-bold text-gold-light sm:px-3 sm:py-3">{entry.points}</td>
              <td className="tabular py-2.5 pl-2 pr-4 text-right text-muted sm:px-7 sm:py-3">{entry.events}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {hasMore ? (
        <Link
          href={`/classifiche/${ranking.slug}`}
          className="group flex items-center justify-center gap-2 border-t border-white/[0.06] px-5 py-4 text-sm font-semibold text-gold-light transition-colors hover:bg-gold/[0.06]"
        >
          Mostra di più
          <span className="hidden font-medium text-muted sm:inline">· classifica completa, {ranking.standings.length} giocatori</span>
          <ArrowRight size={16} className="shrink-0 transition-transform duration-300 group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </section>
  );
}
