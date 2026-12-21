import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Gift, Snowflake, Trophy } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { SnowCanvas } from "@/components/theme/SnowCanvas";
import { Stars } from "@/components/theme/XmasBackdrop";
import { formatNumberIt } from "@/lib/utils";
import { XMAS_FACTS, XMAS_PAGE, XMAS_RANKING_HREF } from "@/lib/xmas-series";

// Sezione della home che presenta la Nettuno XMas Series, tra l'apertura
// con il logo e i prossimi tornei. Solo dati delle locandine. Sul telefono:
// niente sfocature dello sfondo, meno neve, anello del logo fermo.
export function XmasSeriesTeaser({ officialCount, sideCount }: { officialCount: number; sideCount: number }) {
  const { leaderboard, promo } = XMAS_FACTS;
  const tiles: { icon: LucideIcon; label: string; title: string; text: string }[] = [
    {
      icon: Trophy,
      label: "Leaderboard",
      title: leaderboard.prize,
      text: `Valore di listino ${formatNumberIt(leaderboard.listPrice)} · ${leaderboard.events} eventi, ${leaderboard.winners} vincitore`,
    },
    {
      icon: Gift,
      label: "Promo Series",
      title: `Giochi ${promo.tiers[0].play} eventi, ${promo.tiers[0].free} in omaggio`,
      text: `Giochi ${promo.tiers[1].play} eventi, ${promo.tiers[1].free} in omaggio`,
    },
    {
      icon: CalendarDays,
      label: "Programma",
      title: `${officialCount} eventi ufficiali`,
      text: sideCount > 0 ? `più ${sideCount} side event` : XMAS_FACTS.dates,
    },
  ];

  return (
    <section aria-labelledby="xmas-teaser-title" className="relative py-6 sm:py-10">
      <Container>
        <Reveal>
          <div className="xmas-frame relative isolate overflow-hidden rounded-[2rem] shadow-[0_40px_120px_-50px_rgba(70,120,220,0.55)]">
            {/* Cielo, stelle, neve */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
              <div className="absolute inset-0 bg-[linear-gradient(160deg,#0d2652_0%,#081a3a_38%,#050d22_75%,#060915_100%)]" />
              <div className="absolute inset-0 bg-[radial-gradient(640px_420px_at_12%_30%,rgba(150,190,255,0.24),transparent_65%),radial-gradient(560px_360px_at_100%_0%,rgba(110,150,230,0.18),transparent_60%),radial-gradient(520px_300px_at_85%_110%,rgba(201,162,39,0.14),transparent_65%)]" />
              <div className="absolute inset-0 opacity-80">
                <Stars />
              </div>
              <SnowCanvas density={0.55} className="absolute inset-0 h-full w-full" />
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#050b1c]/80 to-transparent" />
            </div>

            <div className="grid items-center gap-5 px-5 py-7 sm:gap-10 sm:px-10 sm:py-12 lg:grid-cols-[auto_minmax(0,1fr)] lg:px-14 lg:py-14 xl:grid-cols-[auto_minmax(0,1fr)_auto]">
              {/* Logo della serie */}
              <div className="relative mx-auto flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="absolute h-[115%] w-[115%] rounded-full bg-[radial-gradient(circle,rgba(160,200,255,0.35),transparent_65%)]"
                />
                <Image
                  src="/images/xmas-series/logo-xmas-series.webp"
                  alt="Logo Nettuno XMas Series"
                  width={720}
                  height={928}
                  sizes="(max-width: 640px) 128px, 224px"
                  className="relative h-auto w-32 drop-shadow-[0_0_36px_rgba(150,190,255,0.35)] sm:w-44 lg:w-52"
                />
              </div>

              {/* Testo */}
              <div className="flex min-w-0 flex-col items-center gap-4 text-center sm:gap-5 lg:items-start lg:text-left">
                <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                  <span className="hidden items-center gap-2 rounded-full border border-[#a9c4ff]/30 bg-[#a9c4ff]/10 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#dbe7ff] sm:inline-flex sm:text-xs">
                    <Snowflake size={13} className="text-[#bcd3ff]" /> Nettuno XMas Series
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-light sm:text-xs">
                    {XMAS_FACTS.dates}
                  </span>
                </div>

                <h2 id="xmas-teaser-title" className="flex flex-col items-center gap-1 lg:items-start">
                  <span className="text-ice tabular font-display text-[3.4rem] font-extrabold leading-[0.95] tracking-tight min-[380px]:text-6xl sm:text-7xl lg:text-8xl">
                    {formatNumberIt(XMAS_FACTS.gtdOverall)}
                  </span>
                  <span className="font-display text-lg font-bold uppercase tracking-[0.32em] text-[#dbe7ff] sm:text-2xl">
                    GTD overall
                  </span>
                </h2>

                <p className="max-w-xl text-[15px] leading-relaxed text-[#dbe4f5]/85 sm:text-base">
                  {officialCount} eventi ufficiali{sideCount > 0 ? ` e ${sideCount} side event` : ""}, una Leaderboard con in
                  palio un {leaderboard.prize} e la Promo Series che premia la tua fedeltà.
                </p>

                <ul className="grid w-full gap-2 sm:grid-cols-3 sm:gap-3">
                  {tiles.map((tile) => (
                    <li
                      key={tile.label}
                      className="flex items-center gap-3 rounded-2xl border border-[#a9c4ff]/15 bg-[#0b1a3a]/70 px-3.5 py-2.5 text-left sm:px-4 sm:py-3 md:bg-white/[0.04] md:backdrop-blur-md sm:flex-col sm:items-start sm:gap-2"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center sm:h-9 sm:w-9 justify-center rounded-xl bg-gradient-to-br from-[#bcd3ff]/25 to-[#bcd3ff]/5 text-[#dbe7ff] ring-1 ring-inset ring-[#bcd3ff]/25">
                        <tile.icon size={17} />
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-light">{tile.label}</span>
                        <span className="text-sm font-semibold leading-snug text-foreground">{tile.title}</span>
                        <span className="hidden text-xs leading-snug text-[#c6d3ea]/75 sm:block">{tile.text}</span>
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                  <Button href={XMAS_PAGE} size="lg" className="w-full sm:w-auto">
                    Scopri le XMas Series <ArrowRight size={18} />
                  </Button>
                  <Link
                    href={XMAS_RANKING_HREF}
                    className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-full border border-[#a9c4ff]/30 bg-[#a9c4ff]/[0.08] px-7 text-base font-semibold text-[#e3ecff] transition-colors hover:border-[#a9c4ff]/60 hover:bg-[#a9c4ff]/15"
                  >
                    <Trophy size={17} className="text-gold-light" /> Classifica
                  </Link>
                </div>
              </div>

              {/* Orologio in palio (solo schermi larghi) */}
              <Link
                href={`${XMAS_PAGE}#leaderboard`}
                aria-label={`${leaderboard.prize}, premio della Leaderboard`}
                className="group relative hidden flex-col items-center gap-3 xl:flex"
              >
                <div
                  aria-hidden="true"
                  className="absolute top-6 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(201,162,39,0.28),transparent_65%)]"
                />
                <Image
                  src="/images/xmas-series/orologio-tudor.webp"
                  alt=""
                  width={528}
                  height={854}
                  sizes="170px"
                  className="xmas-float relative h-auto w-[170px] drop-shadow-[0_28px_36px_rgba(0,0,0,0.55)]"
                />
                <span className="relative text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-light">
                  In palio nella Leaderboard
                </span>
              </Link>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
