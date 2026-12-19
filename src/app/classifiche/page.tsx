import type { Metadata } from "next";
import { getRankings } from "@/lib/data/rankings";
import { Container } from "@/components/ui/Container";
import { PageHero } from "@/components/sections/PageHero";
import { Button } from "@/components/ui/Button";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { RankingCard } from "@/components/rankings/RankingCard";

// Quanti posti si vedono qui per ogni classifica: il resto è nella pagina
// della classifica completa (/classifiche/<slug>), con «Mostra di più».
const TOP = 10;

export const metadata: Metadata = {
  title: "Classifiche",
  description:
    "Classifica della Nettuno Gold Series e classifica generale annuale dei tornei di Nettuno Gold, Bologna.",
};

export default function ClassifichePage() {
  const rankings = getRankings();

  return (
    <>
      <PageHero
        title="Classifiche"
        subtitle="Classifiche aggiornate dopo ogni torneo valido."
      />
      <div className="pb-16 md:pb-24">
        <Container className="flex flex-col gap-10">
          {rankings.map((ranking) => (
            <Reveal key={ranking.slug}>
              <RankingCard ranking={ranking} limit={TOP} />
            </Reveal>
          ))}

          <Reveal className="flex flex-col items-center gap-6">
            <p className="card-static w-full p-5 text-center text-sm text-muted">
              I dati mostrati potrebbero non essere aggiornati in tempo reale.
            </p>
            {/*}
            <Button href="/classifiche/regolamento" variant="secondary" size="lg">
              Leggi il regolamento <ArrowRight size={18} />
            </Button>
            */}
          </Reveal>
        </Container>
      </div>
    </>
  );
}
