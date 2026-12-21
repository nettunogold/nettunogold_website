import { ArrowRight } from "lucide-react";
import { getEvents, getUpcomingEvents } from "@/lib/data/events";
import { getActiveSeries, getAllSeries } from "@/lib/data/series";
import { buildTorneiList, countFlights, torneoItemKey } from "@/lib/tornei-lista";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { EventCard, SeriesCard } from "@/components/events/EventCard";

// Nella home solo i primi 4 (griglia 2×2): tutti gli altri sono nella
// pagina Tornei.
const MAX_CARDS = 4;

export function ProssimiTornei() {
  // Tornei singoli e multi-day insieme, nello stesso ordine della pagina
  // Tornei (i multi-day alla data di inizio).
  const items = buildTorneiList(getUpcomingEvents(), getActiveSeries(), countFlights(getEvents())).slice(0, MAX_CARDS);
  const seriesTitles = Object.fromEntries(getAllSeries().map((series) => [series.slug, series.title]));

  return (
    <section className="relative py-14 sm:py-24 md:py-32">
      <Container className="flex flex-col gap-8 sm:gap-14">
        <SectionHeading
          title="Prossimi tornei"
          subtitle="I prossimi appuntamenti in sala."
        />

        {items.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:gap-6">
            {items.map((item, i) => (
              <Reveal key={torneoItemKey(item)} delay={0.06 * (i % 2)} className="flex">
                {item.kind === "series" ? (
                  <SeriesCard series={item.series} flightCount={item.flightCount} priority={i === 0} />
                ) : (
                  <EventCard
                    event={item.event}
                    priority={i === 0}
                    seriesTitle={item.event.seriesSlug ? seriesTitles[item.event.seriesSlug] : undefined}
                  />
                )}
              </Reveal>
            ))}
          </div>
        ) : (
          <p className="card-static mx-auto max-w-md px-6 py-8 text-center text-muted">
            Nessun torneo programmato al momento. Torna a trovarci presto.
          </p>
        )}

        <Reveal className="flex justify-center">
          <Button href="/tornei" variant="secondary" size="lg">
            Vedi il calendario completo <ArrowRight size={18} />
          </Button>
        </Reveal>
      </Container>
    </section>
  );
}
