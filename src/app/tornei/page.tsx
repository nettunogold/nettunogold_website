import type { Metadata } from "next";
import { getEvents, getUpcomingEvents } from "@/lib/data/events";
import { countFlights } from "@/lib/tornei-lista";
import { getActiveSeries, getAllSeries } from "@/lib/data/series";
import { Container } from "@/components/ui/Container";
import { TorneiExplorer } from "@/components/events/TorneiExplorer";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { Reveal } from "@/components/ui/Reveal";
import { PageBanner } from "@/components/ui/PageBanner";

// Le pagine sono generate in anticipo; questa impostazione le rigenera al
// massimo ogni ora, così i tornei che diventano passati spariscono da soli
// anche senza un nuovo salvataggio dal pannello.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Calendario Tornei",
  description:
    "Calendario dei prossimi tornei di poker sportivo a Nettuno Gold Bologna: date, buy-in, stack iniziale, formato e montepremi garantito.",
};

export default function TorneiPage() {
  const upcomingEvents = getUpcomingEvents();

  // Un'unica lista in ordine cronologico: tornei singoli e multi-day insieme
  // (questi ultimi alla loro data di inizio). I titoli delle serie servono
  // per l'etichetta dei flight di un multi-day non più in programma.
  const seriesTitles = Object.fromEntries(getAllSeries().map((series) => [series.slug, series.title]));

  const activeSeries = getActiveSeries();

  return (
    <>
      <PageBanner
        src="/sala/tavolo-nettuno-gold.jpg"
        alt="Giocatori al tavolo Nettuno Gold durante un torneo"
        title="Tornei"
      />
      <div className="pb-16 pt-10 sm:pt-14 md:pb-24">
        <Container className="flex flex-col gap-6">
          <Reveal y={10}>
            <Eyebrow>Tornei in Programma</Eyebrow>
          </Reveal>
          <TorneiExplorer
            events={upcomingEvents}
            series={activeSeries}
            seriesTitles={seriesTitles}
            flightCounts={countFlights(getEvents())}
          />
        </Container>
      </div>
    </>
  );
}
