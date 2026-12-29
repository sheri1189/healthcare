import type { MetadataRoute } from "next";
import { localePath, locales, defaultLocale } from "@/lib/i18n";
import { siteUrl } from "@/lib/site";
import { posts } from "@/content/posts";

const paths = [
  "",
  "/blog",
  ...posts.map((post) => `/blog/${post.slug}`),
  "/privacy",
  "/terms",
  "/delete-account",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];
  for (const path of paths) {
    const languages: Record<string, string> = {};
    for (const l of locales) languages[l] = `${siteUrl}${localePath(l, path)}`.replace(/\/$/, "") || siteUrl;
    languages["x-default"] = `${siteUrl}${localePath(defaultLocale, path)}`.replace(/\/$/, "") || siteUrl;
    for (const l of locales) {
      entries.push({
        url: `${siteUrl}${localePath(l, path)}`.replace(/\/$/, "") || siteUrl,
        lastModified: new Date("2026-12-30"),
        changeFrequency: path === "" ? "monthly" : "yearly",
        priority: path === "" ? (l === defaultLocale ? 1 : 0.8) : 0.4,
        alternates: { languages },
      });
    }
  }
  return entries;
}
