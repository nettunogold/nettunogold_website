import type { MetadataRoute } from "next";
import { getEvents } from "@/lib/data/events";
import { getNews } from "@/lib/data/news";
import { getAllSeries } from "@/lib/data/series";
import { SITE_URL } from "@/lib/site-config";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/tornei",
    "/il-club",
    "/classifiche",
    "/classifiche/regolamento",
    "/classifiche/regolamento-xmas-series",
    "/xmas-series",
    "/news",
    "/contatti",
  ].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "/tornei" ? "daily" : "weekly",
    priority: path === "" ? 1 : path === "/tornei" ? 0.9 : 0.6,
  }));

  const eventRoutes: MetadataRoute.Sitemap = getEvents().map((event) => ({
    url: `${SITE_URL}/eventi/${event.slug}`,
    lastModified: new Date(event.date),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const newsRoutes: MetadataRoute.Sitemap = getNews().map((post) => ({
    url: `${SITE_URL}/news/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: "monthly",
    priority: 0.4,
  }));

  const seriesRoutes: MetadataRoute.Sitemap = getAllSeries().map((series) => ({
    url: `${SITE_URL}/tornei/serie/${series.slug}`,
    lastModified: new Date(series.endDate),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...eventRoutes, ...seriesRoutes, ...newsRoutes];
}
