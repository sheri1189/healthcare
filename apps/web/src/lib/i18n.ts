import type { Dictionary } from "@/dictionaries/en";

export const locales = ["en", "de", "ar", "fr", "es", "tr"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export const localeMeta: Record<
  Locale,
  { native: string; english: string; dir: "ltr" | "rtl"; og: string }
> = {
  en: { native: "English", english: "English", dir: "ltr", og: "en_US" },
  de: { native: "Deutsch", english: "German", dir: "ltr", og: "de_DE" },
  ar: { native: "العربية", english: "Arabic", dir: "rtl", og: "ar_AR" },
  fr: { native: "Français", english: "French", dir: "ltr", og: "fr_FR" },
  es: { native: "Español", english: "Spanish", dir: "ltr", og: "es_ES" },
  tr: { native: "Türkçe", english: "Turkish", dir: "ltr", og: "tr_TR" },
};

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

const loaders: Record<Locale, () => Promise<Dictionary>> = {
  en: () => import("@/dictionaries/en").then((m) => m.en),
  de: () => import("@/dictionaries/de").then((m) => m.de),
  ar: () => import("@/dictionaries/ar").then((m) => m.ar),
  fr: () => import("@/dictionaries/fr").then((m) => m.fr),
  es: () => import("@/dictionaries/es").then((m) => m.es),
  tr: () => import("@/dictionaries/tr").then((m) => m.tr),
};

export function getDictionary(locale: Locale) {
  return loaders[locale]();
}

export function localePath(locale: Locale, path = "") {
  const clean = path === "/" ? "" : path;
  const prefix = locale === defaultLocale ? "" : `/${locale}`;
  return `${prefix}${clean}` || "/";
}

export function splitLocalePath(pathname: string): { locale: Locale; rest: string } {
  const [, first, ...others] = pathname.split("/");
  if (first && isLocale(first) && first !== defaultLocale) {
    const rest = others.length ? `/${others.join("/")}` : "";
    return { locale: first, rest };
  }
  return { locale: defaultLocale, rest: pathname === "/" ? "" : pathname };
}
