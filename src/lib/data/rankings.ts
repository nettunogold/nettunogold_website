import { cache } from "react";
import type { Ranking, RankingEntry } from "@/lib/schemas/ranking";
import { selectPublic } from "@/lib/data/db";

// Classifiche pubblicate, lette dal database (tabella rankings): prima
// quelle in corso, poi le più aggiornate. Si gestiscono dalla sezione
// Classifiche del pannello /admin.

type RankingRow = {
  title: string;
  slug: string;
  series_active: boolean;
  updated_on: string;
  standings: RankingEntry[];
};

const loadRankings = cache(async (): Promise<Ranking[]> => {
  const rows = await selectPublic<RankingRow>(
    "rankings",
    "select=title,slug,series_active,updated_on,standings&published=is.true&order=series_active.desc,updated_on.desc,title.asc"
  );
  return rows.map((row) => ({
    title: row.title,
    slug: row.slug,
    seriesActive: row.series_active,
    updatedAt: row.updated_on,
    standings: row.standings,
  }));
});

export async function getRankings(): Promise<Ranking[]> {
  return loadRankings();
}

export async function getRankingBySlug(slug: string): Promise<Ranking | undefined> {
  return (await loadRankings()).find((ranking) => ranking.slug === slug);
}
