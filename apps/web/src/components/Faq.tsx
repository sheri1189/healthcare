"use client";

import { Plus } from "lucide-react";
import { useId, useState } from "react";
import type { Dictionary } from "@/dictionaries/en";
import { cn } from "@/lib/cn";
import { Reveal } from "./Reveal";
import { SectionHeader } from "./SectionHeader";

export function Faq({ dict, email }: { dict: Pick<Dictionary, "faq">; email: string | null }) {
  const { faq } = dict;
  const [open, setOpen] = useState<number | null>(0);
  const uid = useId();

  return (
    <section id="faq" className="scroll-mt-20 py-20 md:py-28">
      <div className="container-x">
        <SectionHeader kicker={faq.kicker} title={faq.title} />
        <div className="mx-auto mt-12 max-w-3xl space-y-3">
          {faq.items.map((item, index) => {
            const isOpen = open === index;
            return (
              <Reveal key={item.q} delay={Math.min(index, 4) * 0.04}>
                <div
                  className={cn(
                    "card overflow-hidden transition-colors",
                    isOpen && "border-primary/60",
                  )}
                >
                  <h3>
                    <button
                      type="button"
                      id={`${uid}-q-${index}`}
                      aria-expanded={isOpen}
                      aria-controls={`${uid}-a-${index}`}
                      onClick={() => setOpen(isOpen ? null : index)}
                      className="flex w-full items-center justify-between gap-4 p-5 text-start text-lg font-semibold text-ink sm:p-6"
                    >
                      <span>{item.q}</span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "grid size-9 shrink-0 place-items-center rounded-full transition-all duration-300",
                          isOpen ? "rotate-45 bg-primary text-on-primary" : "bg-primary-soft text-primary",
                        )}
                      >
                        <Plus className="size-5" />
                      </span>
                    </button>
                  </h3>
                  <div
                    id={`${uid}-a-${index}`}
                    role="region"
                    aria-labelledby={`${uid}-q-${index}`}
                    data-open={isOpen}
                    className="faq-panel"
                  >
                    <div>
                      <p className="px-5 pb-6 text-ink-2 sm:px-6">{item.a}</p>
                    </div>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
        {email ? (
          <Reveal className="mx-auto mt-10 max-w-3xl text-center">
            <p className="text-lg font-semibold text-ink">{faq.moreTitle}</p>
            <a href={`mailto:${email}`} className="btn btn-ghost mt-4">
              {faq.moreButton}
            </a>
          </Reveal>
        ) : null}
      </div>
    </section>
  );
}
