import { Check } from "lucide-react";
import Link from "next/link";
import type { Dictionary } from "@/dictionaries/en";
import { cn } from "@/lib/cn";
import { localeMeta, localePath, locales, type Locale } from "@/lib/i18n";
import { PhoneH } from "./PhoneH";
import { Reveal } from "./Reveal";
import { SectionHeader } from "./SectionHeader";

const accents = ["primary", "orange", "indigo", "gold", "rose", "primary"] as const;

export function Languages({
  dict,
  locale,
  taglines,
}: {
  dict: Pick<Dictionary, "languages" | "gallery">;
  locale: Locale;
  taglines: Record<Locale, string>;
}) {
  const { languages, gallery } = dict;
  return (
    <section id="languages" className="scroll-mt-20 bg-surface-2/60 py-20 md:py-28">
      <div className="container-x">
        <SectionHeader kicker={languages.kicker} title={languages.title} sub={languages.sub} />
        <div className="mt-14 grid items-center gap-12 lg:grid-cols-[1.4fr_1fr]">
          <ul className="grid gap-4 sm:grid-cols-2">
            {locales.map((code, index) => {
              const meta = localeMeta[code];
              const isCurrent = code === locale;
              return (
                <li key={code} className="flex">
                  <Reveal delay={(index % 2) * 0.07} className="flex w-full">
                    <Link
                      href={localePath(code)}
                      lang={code}
                      hrefLang={code}
                      dir={meta.dir}
                      aria-label={`${languages.open} ${meta.native}`}
                      aria-current={isCurrent ? "true" : undefined}
                      data-accent={accents[index]}
                      className={cn(
                        "bento-tile flex w-full flex-col p-6",
                        isCurrent && "border-ac",
                      )}
                    >
                      <span className="relative flex items-start justify-between gap-3">
                        <span>
                          <span className="block font-display text-3xl font-semibold text-ink">
                            {meta.native}
                          </span>
                          <span className="block text-sm text-muted" dir="ltr">
                            {meta.english}
                          </span>
                        </span>
                        {isCurrent ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-ac px-2.5 py-1 text-xs font-bold text-ac-on">
                            <Check className="size-3.5" aria-hidden="true" />
                            {languages.current}
                          </span>
                        ) : meta.dir === "rtl" ? (
                          <span className="rounded-full bg-ac-soft px-2.5 py-1 text-xs font-bold text-ac-fg">
                            {languages.rtl}
                          </span>
                        ) : null}
                      </span>
                      <span className="relative mt-5 block text-lg text-ink-2">{taglines[code]}</span>
                    </Link>
                  </Reveal>
                </li>
              );
            })}
          </ul>
          <Reveal className="relative grid place-items-center">
            <div
              aria-hidden="true"
              className="absolute size-72 rounded-full bg-primary/20 blur-3xl"
            />
            <PhoneH
              screen="settings-language"
              height={500}
              alt={gallery.slides["settings-language"].alt}
              className="relative"
            />
          </Reveal>
        </div>
      </div>
    </section>
  );
}
