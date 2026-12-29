import type { Metadata } from "next";
import type { Dictionary } from "@/dictionaries/en";
import { localeMeta, localePath, locales, defaultLocale, type Locale } from "./i18n";

export function buildMetadata(
  locale: Locale,
  path: string,
  dict: Dictionary,
  title: string,
  description: string,
  absoluteTitle = false,
): Metadata {
  const languages: Record<string, string> = {};
  for (const l of locales) languages[l] = localePath(l, path);
  languages["x-default"] = localePath(defaultLocale, path);
  const url = localePath(locale, path);
  const fullTitle = absoluteTitle ? title : `${title} | ${dict.meta.siteName}`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url, languages },
    openGraph: {
      type: "website",
      siteName: dict.meta.siteName,
      title: fullTitle,
      description,
      url,
      locale: localeMeta[locale].og,
      alternateLocale: locales.filter((l) => l !== locale).map((l) => localeMeta[l].og),
      images: [{ url: "/og.png", width: 1200, height: 630, alt: dict.meta.ogAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: ["/og.png"],
    },
  };
}
