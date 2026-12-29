import { ArrowLeft, FileText } from "lucide-react";
import Link from "next/link";
import type { Dictionary } from "@/dictionaries/en";
import { localePath, type Locale } from "@/lib/i18n";

type LegalDoc = Dictionary["legal"]["privacy"];

export function LegalPage({
  locale,
  legal,
  doc,
}: {
  locale: Locale;
  legal: Dictionary["legal"];
  doc: LegalDoc;
}) {
  return (
    <div className="hero-bg">
      <article className="container-x max-w-3xl py-14 sm:py-20">
        <Link
          href={localePath(locale)}
          className="inline-flex items-center gap-2 font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
          {legal.back}
        </Link>
        <div
          className="card mt-8 flex items-start gap-3 p-4"
          role="note"
        >
          <FileText className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-bold text-ink">{legal.draft}</p>
            <p className="mt-1 text-sm text-ink-2">{legal.draftNote}</p>
          </div>
        </div>
        <h1 className="mt-8 text-[clamp(2.2rem,5vw,3.5rem)] font-semibold leading-tight text-ink">
          {doc.title}
        </h1>
        <p className="mt-4 text-lg text-ink-2">{doc.intro}</p>
        <div className="mt-10 space-y-8">
          {doc.sections.map((section, index) => (
            <section key={section.title} className="card p-6 sm:p-8">
              <h2 className="flex items-start gap-3 text-2xl font-semibold text-ink">
                <span
                  aria-hidden="true"
                  className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft font-sans text-sm font-bold text-primary"
                >
                  {index + 1}
                </span>
                {section.title}
              </h2>
              {section.body.map((paragraph) => (
                <p key={paragraph} className="mt-3 text-ink-2">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
