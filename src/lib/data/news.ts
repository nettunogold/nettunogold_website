import { cache } from "react";
import { DEFAULT_NEWS_IMAGE, type NewsPost } from "@/lib/schemas/news";
import { selectPublic } from "@/lib/data/db";

// News pubblicate, lette dal database (tabella news), dalla più recente.
// Si gestiscono dalla sezione News del pannello /admin.

type NewsRow = Omit<NewsPost, "category"> & { category: NewsPost["category"] };

const loadNews = cache(async (): Promise<NewsPost[]> => {
  const rows = await selectPublic<NewsRow>(
    "news",
    "select=title,slug,date,category,excerpt,body,images&published=is.true&order=date.desc,created_at.desc"
  );
  return rows.map((row) => ({
    title: row.title,
    slug: row.slug,
    date: row.date,
    category: row.category,
    excerpt: row.excerpt,
    body: row.body,
    images: row.images.length > 0 ? row.images : [DEFAULT_NEWS_IMAGE],
  }));
});

export async function getNews(): Promise<NewsPost[]> {
  return loadNews();
}

export async function getLatestNews(limit?: number): Promise<NewsPost[]> {
  const all = await loadNews();
  return typeof limit === "number" ? all.slice(0, limit) : all;
}

export async function getNewsBySlug(slug: string): Promise<NewsPost | undefined> {
  return (await loadNews()).find((post) => post.slug === slug);
}
