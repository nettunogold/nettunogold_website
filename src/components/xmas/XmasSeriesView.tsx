import Image from "next/image";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { it } from "date-fns/locale";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Clock,
  Gift,
  Layers,
  ListChecks,
  Percent,
  Snowflake,
  Trophy,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { XmasBackdrop } from "@/components/theme/XmasBackdrop";
import { cn, formatNumberIt } from "@/lib/utils";
import {
  XMAS_FACTS,
  XMAS_RANKING_HREF,
  XMAS_RULES_HREF,
  type XmasEntry,
  type XmasStatus,
} from "@/lib/xmas-series";

// Pagina della Nettuno XMas Series: tutto quello che c'è sulle locandine
// (400.000 GTD overall, programma, Promo Series, braccialetto, classifica),
// in forma di pagina. Il programma arriva dai tornei caricati sul sito.

const pad = (n: number) => String(n).padStart(2, "0");

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function dateLabel(entry: XmasEntry): string {
  const s = parseISO(entry.start);
  if (!entry.multiDay) return capitalize(format(s, "EEEE d MMMM", { locale: it }));
  const e = parseISO(entry.end);
  return s.getMonth() === e.getMonth()
    ? `${format(s, "d", { locale: it })} – ${format(e, "d MMMM", { locale: it })}`
    : `${format(s, "d MMMM", { locale: it })} – ${format(e, "d MMMM", { locale: it })}`;
}

const STATUS: Record<XmasStatus, { label: string; className: string } | null> = {
  concluso: { label: "Concluso", className: "border-white/15 bg-white/[0.06] text-foreground/75" },
  "in-corso": { label: "In corso", className: "border-emerald-300/30 bg-emerald-300/10 text-emerald-200" },
  "in-programma": null,
};

function StatusChip({ status }: { status: XmasStatus }) {
  const s = STATUS[status];
  if (!s) return null;
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase leading-none tracking-[0.12em]",
        s.className
      )}
    >
      {status === "in-corso" ? (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-60" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-300" />
        </span>
      ) : null}
      {s.label}
    </span>
  );
}

function SectionTitle({
  id,
  eyebrow,
  icon: Icon,
  title,
  text,
  center = false,
}: {
  id?: string;
  eyebrow: string;
  icon: LucideIcon;
  title: string;
  text?: string;
  center?: boolean;
}) {
  return (
    <Reveal className={cn("flex flex-col gap-3", center && "items-center text-center")}>
      <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#a9c4ff]/25 bg-[#a9c4ff]/10 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#dbe7ff] sm:text-xs">
        <Icon size={13} className="text-[#bcd3ff]" /> {eyebrow}
      </span>
      <h2 id={id} className="scroll-mt-28 font-display text-3xl font-bold leading-tight tracking-tight text-heading-gradient sm:text-4xl">
        {title}
      </h2>
      {text ? <p className={cn("max-w-2xl text-[15px] leading-relaxed text-[#d3deef]/80 sm:text-base", center && "mx-auto")}>{text}</p> : null}
    </Reveal>
  );
}

// Un evento ufficiale nella linea del tempo.
function OfficialRow({ entry }: { entry: XmasEntry }) {
  const past = entry.status === "concluso";
  return (
    <li className="relative pl-14 sm:pl-[4.5rem]">
      {/* Numero sulla linea */}
      <span
        className={cn(
          "absolute left-0 top-4 flex h-11 w-11 items-center justify-center rounded-full border font-display text-sm font-bold tabular sm:top-5 sm:h-14 sm:w-14 sm:text-base",
          past
            ? "border-white/10 bg-[#0b1426] text-foreground/45"
            : "border-[#bcd3ff]/40 bg-[radial-gradient(circle_at_35%_30%,#2a4c8f,#0b1a3a)] text-white shadow-[0_0_24px_-4px_rgba(150,190,255,0.6)]"
        )}
      >
        #{pad(entry.number ?? 0)}
      </span>

      <Link
        href={entry.href}
        className={cn(
          "card-soft group relative flex flex-col gap-4 overflow-hidden p-3.5 sm:flex-row sm:items-center sm:gap-5 sm:p-4",
          past && "opacity-60 grayscale-[0.6] hover:opacity-90"
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3.5 sm:gap-4">
          <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl ring-1 ring-inset ring-white/10 sm:h-20 sm:w-20">
            <Image
              src={entry.image}
              alt={`Locandina ${entry.title}`}
              fill
              sizes="80px"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {entry.multiDay ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-gold-light/90">
                  <Layers size={11} /> Multi-day{entry.flights > 0 ? ` · ${entry.flights} giornate` : ""}
                </span>
              ) : null}
              <StatusChip status={entry.status} />
            </div>
            <h3 className="line-clamp-2 break-words font-display text-[17px] font-semibold leading-snug text-foreground transition-colors duration-300 group-hover:text-gold-light sm:text-lg">
              {entry.title}
            </h3>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#c6d3ea]/80">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={13} className="shrink-0 text-gold/80" />
                <span>{dateLabel(entry)}</span>
              </span>
              {entry.time ? (
                <span className="tabular inline-flex items-center gap-1.5">
                  <Clock size={13} className="text-gold/80" />
                  {entry.time}
                </span>
              ) : null}
            </span>
          </div>
        </div>

        <div className="flex items-stretch gap-2 sm:shrink-0">
          {entry.guaranteed ? (
            <div className="flex flex-1 flex-col justify-center rounded-xl border border-gold/20 bg-gold/[0.07] px-3.5 py-2 sm:min-w-[9.5rem] sm:flex-none">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gold-light/80">Garantito</span>
              <span className="tabular font-display text-xl font-bold leading-tight text-gold-light">
                {formatNumberIt(entry.guaranteed)}
              </span>
              {entry.firstPrize ? (
                <span className="tabular text-xs font-semibold text-foreground/85">{formatNumberIt(entry.firstPrize)} al primo</span>
              ) : null}
            </div>
          ) : null}
          {entry.buyIn ? (
            <div className="flex flex-col justify-center rounded-xl border border-white/[0.08] bg-black/30 px-3.5 py-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Buy-in</span>
              <span className="tabular font-display text-xl font-bold leading-tight text-foreground">{formatNumberIt(entry.buyIn)}</span>
            </div>
          ) : null}
          <ChevronRight
            size={18}
            className="hidden shrink-0 self-center text-muted transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-gold-light sm:block"
          />
        </div>
      </Link>
    </li>
  );
}

function SideCard({ entry }: { entry: XmasEntry }) {
  const past = entry.status === "concluso";
  const d = parseISO(entry.start);
  return (
    <li>
      <Link
        href={entry.href}
        className={cn(
          "card-soft group flex h-full items-center gap-3.5 p-3.5",
          past && "opacity-60 grayscale-[0.6] hover:opacity-90"
        )}
      >
        <span className="flex w-14 shrink-0 flex-col items-center rounded-xl border border-gold/20 bg-gold/[0.06] py-2">
          <span className="text-[10px] font-semibold uppercase leading-none tracking-[0.12em] text-foreground/60">
            {format(d, "EEE", { locale: it })}
          </span>
          <span className="tabular mt-1 font-display text-2xl font-semibold leading-none text-foreground">{format(d, "d")}</span>
          <span className="mt-1 text-[10px] font-semibold uppercase leading-none tracking-[0.12em] text-gold-light">
            {format(d, "MMM", { locale: it })}
          </span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="truncate font-display text-base font-semibold text-foreground transition-colors group-hover:text-gold-light">
              {entry.title}
            </span>
            <StatusChip status={entry.status} />
          </span>
          <span className="tabular flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[#c6d3ea]/80">
            {entry.time ? <span>Ore {entry.time}</span> : null}
            {entry.buyIn ? <span>Buy-in {formatNumberIt(entry.buyIn)}</span> : null}
            {entry.specialPrice ? <span className="text-gold-light/90">Special price {formatNumberIt(entry.specialPrice)}</span> : null}
          </span>
        </span>
        {entry.guaranteed ? (
          <span className="flex shrink-0 flex-col items-end">
            <span className="tabular font-display text-lg font-bold leading-tight text-gold-light">{formatNumberIt(entry.guaranteed)}</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">GTD</span>
          </span>
        ) : null}
      </Link>
    </li>
  );
}

const POINTS_PREVIEW = [
  { place: "1°", values: [110, 132, 154] },
  { place: "2°", values: [90, 108, 126] },
  { place: "3°", values: [75, 90, 105] },
];

const POSTERS = [
  { src: "/images/xmas-series/locandina-400000-gtd.jpg", alt: "Locandina 400.000 GTD overall", w: 1672, h: 941, wide: true },
  { src: "/images/xmas-series/locandina-promo-series.jpg", alt: "Locandina Promo Series", w: 1254, h: 1254 },
  { src: "/images/xmas-series-leaderboard.jpg", alt: "Locandina della classifica con il Tudor Black Bay GMT", w: 941, h: 1672 },
  { src: "/images/xmas-series/locandina-punteggi.jpg", alt: "Locandina attribuzione punteggi della classifica", w: 1254, h: 1254 },
];

export function XmasSeriesView({ official, side }: { official: XmasEntry[]; side: XmasEntry[] }) {
  const { classifica, promo } = XMAS_FACTS;
  const nav = [
    { href: "#programma", label: "Programma" },
    { href: "#promo-series", label: "Promo Series" },
    { href: "#classifica", label: "Classifica" },
    { href: "#locandine", label: "Locandine" },
  ];
  const keyFacts = [
    { value: String(official.length), label: "eventi ufficiali" },
    ...(side.length > 0 ? [{ value: String(side.length), label: "side event" }] : []),
    { value: String(classifica.winners), label: "vincitore della classifica" },
  ];

  return (
    <div className="theme-xmas relative -mt-[var(--header-h)] pb-36 pt-[calc(var(--header-h)+3.25rem)] sm:pb-48 lg:pb-56">
      <XmasBackdrop />

      <Container className="relative flex flex-col gap-16 sm:gap-24">
        {/* Apertura */}
        <section className="grid items-center gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
          <Reveal className="relative mx-auto flex items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute h-[120%] w-[120%] rounded-full bg-[radial-gradient(circle,rgba(160,200,255,0.32),transparent_65%)]"
            />
            <Image
              src="/images/xmas-series/logo-xmas-series.webp"
              alt="Logo Nettuno XMas Series"
              width={720}
              height={928}
              priority
              sizes="(max-width: 640px) 208px, 320px"
              className="relative h-auto w-52 drop-shadow-[0_0_48px_rgba(150,190,255,0.35)] sm:w-64 lg:w-80"
            />
          </Reveal>

          <Reveal delay={0.1} className="flex flex-col items-center gap-6 text-center lg:items-start lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold-light">
              <CalendarDays size={14} /> {XMAS_FACTS.dates}
            </span>
            <h1 className="flex flex-col items-center font-brand font-bold uppercase leading-[1.02] lg:items-start">
              <span className="text-silver-ice -mr-[0.32em] block text-[1.4rem] tracking-[0.32em] lg:mr-0 min-[380px]:text-2xl sm:text-3xl">Nettuno</span>
              <span className="text-silver-ice block text-[2.2rem] tracking-[0.04em] min-[380px]:text-[2.5rem] sm:text-6xl lg:text-[4.25rem]">XMas Series</span>
            </h1>
            <div className="flex flex-col items-center gap-1 lg:items-start">
              <span className="text-ice tabular font-display text-[3.6rem] font-extrabold leading-[0.95] tracking-tight min-[380px]:text-7xl sm:text-8xl lg:text-[7.5rem]">
                {formatNumberIt(XMAS_FACTS.gtdOverall)}
              </span>
              <span className="font-display text-xl font-bold uppercase tracking-[0.32em] text-[#dbe7ff] sm:text-3xl">GTD overall</span>
            </div>
            <p className="max-w-xl text-base leading-relaxed text-[#d3deef]/85 sm:text-lg">
              {official.length} eventi ufficiali{side.length > 0 ? ` e ${side.length} side event` : ""}, la Promo Series e una
              classifica con in palio un {classifica.prize}: a Natale, Nettuno Gold premia la tua fedeltà.
            </p>
            <nav aria-label="Sezioni della pagina" className="flex flex-wrap justify-center gap-2 lg:justify-start">
              {nav.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="rounded-full border border-[#a9c4ff]/25 bg-[#a9c4ff]/[0.08] px-4 py-2 text-sm font-semibold text-[#e3ecff] transition-colors hover:border-[#a9c4ff]/55 hover:bg-[#a9c4ff]/15"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </Reveal>
        </section>

        {/* Numeri */}
        <Reveal>
          <div className={cn("grid gap-3 sm:gap-5", keyFacts.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
            {keyFacts.map((fact) => (
              <div key={fact.label} className="xmas-glass xmas-frame flex flex-col items-center gap-2 rounded-3xl px-2 py-5 text-center sm:py-7">
                <span className="text-ice tabular font-display text-4xl font-extrabold leading-none sm:text-6xl">{fact.value}</span>
                <span className="text-xs leading-snug text-[#d3deef]/80 sm:text-sm">{fact.label}</span>
              </div>
            ))}
          </div>
        </Reveal>

        {/* Programma */}
        <section className="flex flex-col gap-8">
          <SectionTitle
            id="programma"
            eyebrow="Programma"
            icon={CalendarDays}
            title="Gli eventi ufficiali"
            text={`${official.length} eventi, ${XMAS_FACTS.dates.toLowerCase()}. Tutti valgono per la classifica.`}
          />
          <ol className="relative flex flex-col gap-3 before:absolute before:bottom-6 before:left-[21px] before:top-6 before:w-px before:bg-gradient-to-b before:from-[#bcd3ff]/50 before:via-[#bcd3ff]/20 before:to-gold/40 sm:gap-4 sm:before:left-[27px]">
            {official.map((entry) => (
              <OfficialRow key={entry.href} entry={entry} />
            ))}
          </ol>

          {side.length > 0 ? (
            <div className="flex flex-col gap-4 pt-4">
              <Reveal className="flex flex-col gap-1">
                <h3 className="font-display text-2xl font-bold tracking-tight text-foreground">Side event</h3>
                <p className="text-sm text-[#c6d3ea]/75">Non valgono per la classifica generale.</p>
              </Reveal>
              <ul className="grid gap-3 md:grid-cols-2">
                {side.map((entry) => (
                  <SideCard key={entry.href} entry={entry} />
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        {/* Promo Series e braccialetto */}
        <section className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
          <div className="flex flex-col gap-6">
            <SectionTitle id="promo-series" eyebrow="Promo Series" icon={Gift} title={promo.title} />
            <Reveal className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              {promo.tiers.map((tier) => (
                <div key={tier.play} className="xmas-glass xmas-frame flex items-center gap-5 rounded-3xl p-5 sm:p-7">
                  <span className="text-gold-shine tabular font-display text-7xl font-extrabold leading-none sm:text-8xl">{tier.free}</span>
                  <span className="flex flex-col gap-1">
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#dbe7ff]">Giochi {tier.play} eventi</span>
                    <span className="font-display text-xl font-bold leading-tight text-foreground sm:text-2xl">
                      {tier.free === 1 ? "evento" : "eventi"} in omaggio
                    </span>
                  </span>
                </div>
              ))}
              <p className="text-sm text-[#c6d3ea]/75 sm:col-span-2">{XMAS_FACTS.dates}.</p>
            </Reveal>
          </div>

          <Reveal delay={0.1} className="flex">
            <div className="xmas-glass xmas-frame flex w-full flex-col items-center justify-center gap-4 rounded-[2rem] p-6 text-center sm:p-8">
              <Image
                src="/images/xmas-series/braccialetto.jpg"
                alt="Braccialetto Nettuno XMas Series 2026/2027, 1° classificato"
                width={460}
                height={262}
                sizes="(max-width: 640px) 280px, 340px"
                className="xmas-soft-mask h-auto w-[280px] sm:w-[340px]"
              />
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">Il braccialetto</span>
                <h3 className="font-display text-2xl font-bold text-foreground">1° classificato</h3>
                <p className="text-sm leading-relaxed text-[#d3deef]/80">
                  Nettuno XMas Series 2026/2027: il braccialetto per il vincitore di ogni evento ufficiale.
                </p>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Classifica */}
        <section className="flex flex-col gap-8">
          <SectionTitle id="classifica" eyebrow="Classifica" icon={Trophy} title={`${classifica.events} eventi · ${classifica.winners} vincitore`} />
          <Reveal>
            <div className="xmas-glass xmas-frame relative isolate overflow-hidden rounded-[2rem]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-24 top-1/2 -z-10 h-[30rem] w-[30rem] -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(201,162,39,0.22),transparent_65%)]"
              />
              <div className="grid items-center gap-6 p-5 sm:p-9 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12 lg:p-12">
                <div className="flex flex-col items-center gap-3">
                  <Image
                    src="/images/xmas-series/orologio-tudor.webp"
                    alt={classifica.prize}
                    width={528}
                    height={854}
                    sizes="(max-width: 768px) 180px, 240px"
                    className="xmas-float h-auto w-[180px] drop-shadow-[0_32px_40px_rgba(0,0,0,0.55)] sm:w-[210px] lg:w-[240px]"
                  />
                </div>
                <div className="flex flex-col gap-5">
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">Premio al vincitore</span>
                    <h3 className="font-display text-3xl font-bold leading-tight text-foreground sm:text-4xl">{classifica.prize}</h3>
                    <p className="text-base text-[#d3deef]/85">
                      Valore di listino <strong className="tabular font-semibold text-gold-light">{formatNumberIt(classifica.listPrice)}</strong>
                    </p>
                  </div>
                  <ul className="flex flex-col gap-2.5">
                    {(
                      [
                        { icon: Percent, text: classifica.share },
                        { icon: Users, text: "Punti a tutti i giocatori, in base al piazzamento e alle entries del torneo." },
                        { icon: ListChecks, text: "Contano i 7 risultati migliori sui 9 eventi ufficiali." },
                      ] as { icon: LucideIcon; text: string }[]
                    ).map((rule) => (
                      <li key={rule.text} className="flex items-start gap-3 text-sm leading-relaxed text-[#d3deef]/85 sm:text-[15px]">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gold/10 text-gold-light ring-1 ring-inset ring-gold/25">
                          <rule.icon size={14} />
                        </span>
                        {rule.text}
                      </li>
                    ))}
                  </ul>

                  {/* Anteprima dei punti */}
                  <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-black/25">
                    <div className="grid grid-cols-[1fr_repeat(3,minmax(0,1fr))] border-b border-white/[0.08] px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted sm:text-[11px]">
                      <span>Entries</span>
                      <span className="text-right">&lt; 150</span>
                      <span className="text-right">150–400</span>
                      <span className="text-right">&gt; 400</span>
                    </div>
                    {POINTS_PREVIEW.map((row, i) => (
                      <div
                        key={row.place}
                        className={cn(
                          "tabular grid grid-cols-[1fr_repeat(3,minmax(0,1fr))] px-3 py-2 text-sm",
                          i % 2 === 1 && "bg-white/[0.025]"
                        )}
                      >
                        <span className="font-semibold text-gold-light">{row.place}</span>
                        {row.values.map((v) => (
                          <span key={v} className="text-right font-semibold text-foreground">
                            {v}
                          </span>
                        ))}
                      </div>
                    ))}
                    <div className="border-t border-white/[0.08] px-3 py-2 text-xs text-muted">Punti per i primi tre posti. Tabella completa nel regolamento.</div>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Button href={XMAS_RANKING_HREF} size="md" className="w-full sm:w-auto">
                      <Trophy size={17} /> Classifica
                    </Button>
                    <Button href={XMAS_RULES_HREF} size="md" variant="secondary" className="w-full sm:w-auto">
                      <BookOpen size={17} /> Regolamento completo
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Locandine */}
        <section className="flex flex-col gap-8">
          <SectionTitle id="locandine" eyebrow="Locandine" icon={Snowflake} title="Le locandine ufficiali" />
          <Reveal className="grid grid-cols-3 gap-3 sm:gap-4">
            {POSTERS.map((poster) => (
              <a
                key={poster.src}
                href={poster.src}
                target="_blank"
                rel="noopener"
                className={cn(
                  "group relative overflow-hidden rounded-2xl ring-1 ring-white/10 transition-shadow hover:ring-[#bcd3ff]/40 hover:shadow-[0_20px_60px_-30px_rgba(150,190,255,0.6)]",
                  poster.wide ? "col-span-3 aspect-[16/9]" : "aspect-square"
                )}
              >
                <Image
                  src={poster.src}
                  alt={poster.alt}
                  fill
                  sizes={poster.wide ? "(max-width: 1280px) 100vw, 1200px" : "(max-width: 1280px) 33vw, 400px"}
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
                <span className="absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-black/80 to-transparent px-3 pb-2 pt-8 text-xs font-semibold text-foreground/90 sm:block">
                  {poster.alt}
                </span>
              </a>
            ))}
          </Reveal>
        </section>

        <Reveal className="flex flex-col gap-3 sm:flex-row">
          <Button href="/tornei" size="lg" className="w-full sm:w-auto">
            Calendario tornei <ArrowRight size={18} />
          </Button>
          <Button href={XMAS_RANKING_HREF} size="lg" variant="secondary" className="w-full sm:w-auto">
            <Trophy size={17} /> Classifica XMas Series
          </Button>
        </Reveal>
      </Container>
    </div>
  );
}
