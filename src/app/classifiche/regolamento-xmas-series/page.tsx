import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  CalendarDays,
  ListChecks,
  Percent,
  RefreshCw,
  Repeat,
  Scale,
  Trophy,
  Users,
  Watch,
} from "lucide-react";
import { Container } from "@/components/ui/Container";
import { PageHero } from "@/components/sections/PageHero";
import { Reveal } from "@/components/ui/Reveal";
import { Button } from "@/components/ui/Button";
import { XMAS_RANKING_SLUG } from "@/lib/ranking-rules";
import { cn } from "@/lib/utils";

// Regolamento della classifica generale (Leaderboard) delle Nettuno XMas
// Series. Il pulsante «Regolamento classifica» porta qui dalla classifica
// (vedi src/lib/ranking-rules.ts).

export const metadata: Metadata = {
  title: "Regolamento classifica Nettuno XMas Series",
  description:
    "Regolamento della Leaderboard delle Nettuno XMas Series: 9 eventi, migliori 7 risultati, punti a tutti i giocatori in base a piazzamento ed entries. Al vincitore un Tudor Black Bay GMT.",
};

const KEY_FACTS: { icon: LucideIcon; value: string; label: string }[] = [
  { icon: CalendarDays, value: "9", label: "eventi ufficiali validi" },
  { icon: ListChecks, value: "7 su 9", label: "migliori risultati che contano" },
  { icon: Trophy, value: "1", label: "vincitore finale" },
];

const RULES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: CalendarDays,
    title: "Eventi validi",
    text: "Tutti i 9 eventi ufficiali delle XMas Series valgono per la classifica generale.",
  },
  {
    icon: Users,
    title: "Punti a tutti",
    text: "Ogni giocatore riceve punti in base al piazzamento finale e alle entries totali del torneo, anche senza entrare in ITM.",
  },
  {
    icon: Repeat,
    title: "Una volta per evento",
    text: "I punti si ricevono una sola volta per ogni evento, qualunque sia il numero di re-entry.",
  },
  {
    icon: ListChecks,
    title: "Migliori 7 risultati",
    text: "Per la classifica finale contano i 7 risultati migliori sui 9 eventi in programma.",
  },
  {
    icon: Scale,
    title: "Parità di punteggio",
    text: "Vince chi ha più vittorie; se c'è ancora parità, chi ha più secondi posti, poi più terzi posti e così via.",
  },
  {
    icon: Percent,
    title: "1% alla Leaderboard",
    text: "L'1% del montepremi di ogni evento ufficiale è trattenuto e destinato alla Leaderboard.",
  },
  {
    icon: Ban,
    title: "Side Event esclusi",
    text: "I Side Event non contano per la classifica generale.",
  },
  {
    icon: RefreshCw,
    title: "Aggiornamenti",
    text: "La classifica viene aggiornata al termine di ogni evento.",
  },
];

// Punti per piazzamento. Le fasce 150–400 e oltre 400 entries valgono il
// 20% e il 40% in più della fascia sotto le 150 (stessa formula usata per
// calcolare la classifica).
const BANDS = ["Meno di 150", "Da 150 a 400", "Oltre 400"];
const POINTS: { place: string; base: number }[] = [
  { place: "1°", base: 110 },
  { place: "2°", base: 90 },
  { place: "3°", base: 75 },
  { place: "4°", base: 65 },
  { place: "5°", base: 55 },
  { place: "6°", base: 50 },
  { place: "7°–8°", base: 45 },
  { place: "9°–10°", base: 40 },
  { place: "11°–15°", base: 35 },
  { place: "16°–20°", base: 30 },
  { place: "21°–30°", base: 25 },
  { place: "31°–50°", base: 20 },
  { place: "51°–90°", base: 15 },
  { place: "91° e oltre", base: 10 },
];
const MULTIPLIERS = [1, 1.2, 1.4];

const PODIUM: Record<number, string> = {
  0: "bg-gold-gradient text-[#17130a]",
  1: "bg-gradient-to-br from-[#eef0f3] to-[#9aa1ab] text-[#17191d]",
  2: "bg-gradient-to-br from-[#e3a970] to-[#8a5a2b] text-[#1b1006]",
};

export default function RegolamentoXmasPage() {
  return (
    <>
      <PageHero
        eyebrow="Nettuno XMas Series · Leaderboard"
        title="Regolamento classifica"
        subtitle="Dal 18 dicembre al 24 gennaio le XMas Series hanno una classifica generale: 9 eventi, 1 vincitore."
      />

      <div className="pb-16 md:pb-24">
        <Container>
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 sm:gap-14">
            <Link
              href={`/classifiche/${XMAS_RANKING_SLUG}`}
              className="glass -mb-4 flex w-fit items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-muted transition-colors hover:text-gold-light sm:-mb-6"
            >
              <ArrowLeft size={16} /> Torna alla classifica
            </Link>

            {/* I numeri chiave */}
            <Reveal>
              <div className="grid grid-cols-3 gap-3 sm:gap-5">
                {KEY_FACTS.map((fact) => (
                  <div
                    key={fact.label}
                    className="card-static flex flex-col items-center gap-2 px-2 py-5 text-center sm:gap-3 sm:px-5 sm:py-7"
                  >
                    <span className="icon-orb hidden h-11 w-11 text-gold-light sm:inline-flex">
                      <fact.icon size={20} />
                    </span>
                    <span className="tabular bg-gradient-to-b from-[#fbe3a0] to-[#d9ab35] bg-clip-text whitespace-nowrap font-display text-[26px] font-bold leading-none text-transparent min-[360px]:text-3xl sm:text-5xl">
                      {fact.value}
                    </span>
                    <span className="text-xs leading-snug text-foreground/75 sm:text-sm">{fact.label}</span>
                  </div>
                ))}
              </div>
            </Reveal>

            {/* Premio */}
            <Reveal>
              <section className="card-static relative isolate overflow-hidden">
                <div className="grid items-center gap-0 md:grid-cols-[1fr_minmax(0,320px)]">
                  <div className="flex flex-col gap-4 p-6 sm:p-9">
                    <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold-light">
                      <Watch size={15} /> Premio al vincitore
                    </span>
                    <h2 className="font-display text-3xl font-bold leading-tight text-foreground sm:text-4xl">
                      Tudor Black Bay GMT
                    </h2>
                    <p className="text-base text-foreground/75">
                      Al primo classificato della Leaderboard un orologio Tudor Black Bay GMT, del valore di
                      listino di <strong className="tabular font-semibold text-gold-light">4.900</strong>.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-xs font-semibold text-gold-light">
                        18 dicembre → 24 gennaio
                      </span>
                      <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-xs font-semibold text-foreground/80">
                        9 eventi · 1 vincitore
                      </span>
                    </div>
                  </div>
                  <div className="relative h-72 md:h-full md:min-h-[380px]">
                    <Image
                      src="/images/xmas-series-leaderboard.jpg"
                      alt="Locandina della Leaderboard Nettuno XMas Series con il Tudor Black Bay GMT"
                      fill
                      sizes="(max-width: 768px) 100vw, 320px"
                      className="object-cover object-[center_45%]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d10] via-transparent to-transparent md:bg-gradient-to-r" />
                  </div>
                </div>
              </section>
            </Reveal>

            {/* Regole */}
            <section className="flex flex-col gap-5">
              <SectionTitle icon={ListChecks} title="Le regole" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                {RULES.map((rule, i) => (
                  <Reveal key={rule.title} delay={0.04 * (i % 2)} className="flex">
                    <div className="card-static flex w-full items-start gap-4 p-5 sm:p-6">
                      <span className="icon-orb h-11 w-11 shrink-0 text-gold-light">
                        <rule.icon size={20} />
                      </span>
                      <div className="flex min-w-0 flex-col gap-1.5">
                        <h3 className="font-display text-lg font-semibold leading-snug text-foreground">{rule.title}</h3>
                        <p className="text-sm leading-relaxed text-foreground/70">{rule.text}</p>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
            </section>

            {/* Tabella dei punti */}
            <section className="flex flex-col gap-5">
              <SectionTitle
                icon={Trophy}
                title="Attribuzione punteggi"
                subtitle="Punti a tutti i giocatori, in base al piazzamento e alle entries totali del torneo."
              />
              <Reveal>
                <div className="card-static overflow-hidden">
                  <table className="w-full text-center text-[13px] sm:text-base">
                    <thead>
                      <tr className="border-b border-white/[0.08]">
                        <th className="px-2 py-4 text-left text-[10px] font-semibold uppercase tracking-[0.12em] text-muted sm:px-6 sm:text-[11px] sm:tracking-[0.16em]">
                          <span className="sm:hidden">Pos.</span>
                          <span className="hidden sm:inline">Piazzamento</span>
                        </th>
                        {BANDS.map((band) => (
                          <th key={band} className="px-1.5 py-4 sm:px-4">
                            <span className="block text-[10px] font-semibold uppercase leading-tight tracking-[0.08em] text-gold-light sm:text-xs sm:tracking-[0.12em]">
                              {band}
                            </span>
                            <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
                              entries
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {POINTS.map((row, i) => (
                        <tr
                          key={row.place}
                          className={cn(
                            "border-t border-white/[0.05] transition-colors hover:bg-white/[0.03]",
                            i < 3 && "bg-gold/[0.03]"
                          )}
                        >
                          <td className="px-2 py-2.5 text-left sm:px-6 sm:py-3">
                            {i < 3 ? (
                              <span
                                className={cn(
                                  "inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold sm:h-8 sm:w-8 sm:text-sm",
                                  PODIUM[i]
                                )}
                              >
                                {row.place}
                              </span>
                            ) : (
                              <span className="font-semibold text-foreground/90">{row.place}</span>
                            )}
                          </td>
                          {MULTIPLIERS.map((m, j) => (
                            <td
                              key={j}
                              className={cn(
                                "tabular px-1.5 py-2.5 font-semibold sm:px-4 sm:py-3",
                                i < 3 ? "text-gold-light" : "text-foreground"
                              )}
                            >
                              {Math.round(row.base * m)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Reveal>
            </section>

            <Reveal className="flex flex-col items-center gap-4 text-center">
              <p className="max-w-xl text-sm text-muted">
                Per qualsiasi dubbio sul regolamento chiedi allo staff in sala.
              </p>
              <Button href={`/classifiche/${XMAS_RANKING_SLUG}`} size="lg">
                Vedi la classifica <ArrowRight size={18} />
              </Button>
            </Reveal>
          </div>
        </Container>
      </div>
    </>
  );
}

function SectionTitle({ icon: Icon, title, subtitle }: { icon: LucideIcon; title: string; subtitle?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h2 className="flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        <Icon size={22} className="text-gold" />
        {title}
      </h2>
      {subtitle ? <p className="text-sm text-foreground/70 sm:text-base">{subtitle}</p> : null}
    </div>
  );
}
