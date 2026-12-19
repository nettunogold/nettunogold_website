import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getRankingBySlug, getRankings } from "@/lib/data/rankings";
import { Container } from "@/components/ui/Container";
import { PageHero } from "@/components/sections/PageHero";
import { Reveal } from "@/components/ui/Reveal";
import { RankingCard } from "@/components/rankings/RankingCard";
import { formatDateIt } from "@/lib/utils";

// Classifica completa: tutte le righe. Nella pagina /classifiche si vedono
// solo i primi posti, con «Mostra di più» che porta qui.

export function generateStaticParams() {
  return getRankings().map((ranking) => ({ slug: ranking.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const ranking = getRankingBySlug(slug);
  if (!ranking) return {};
  return {
    title: `Classifica ${ranking.title}`,
    description: `Classifica completa ${ranking.title} di Nettuno Gold: ${ranking.standings.length} giocatori, aggiornata al ${formatDateIt(ranking.updatedAt)}.`,
  };
}

export default async function ClassificaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ranking = getRankingBySlug(slug);
  if (!ranking) notFound();

  return (
    <>
      <PageHero eyebrow="Classifica completa" title={ranking.title} />
      <div className="pb-16 md:pb-24">
        <Container className="flex flex-col gap-6">
          <Link
            href="/classifiche"
            className="glass flex w-fit items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-muted transition-colors hover:text-gold-light"
          >
            <ArrowLeft size={16} /> Tutte le classifiche
          </Link>
          <Reveal>
            <RankingCard ranking={ranking} />
          </Reveal>
          <p className="card-static w-full p-5 text-center text-sm text-muted">
            I dati mostrati potrebbero non essere aggiornati in tempo reale.
          </p>
        </Container>
      </div>
    </>
  );
}
