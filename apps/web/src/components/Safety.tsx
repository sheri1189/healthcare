import {
  Droplets,
  Fingerprint,
  HandHeart,
  ScanSearch,
  Pill,
  ShieldCheck,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";
import type { Dictionary } from "@/dictionaries/en";
import { Reveal } from "./Reveal";
import { PhoneH } from "./PhoneH";
import { SectionHeader } from "./SectionHeader";

const icons: LucideIcon[] = [ScanSearch, Pill, Fingerprint, ShieldCheck, HandHeart, Droplets];
const accents = ["primary", "orange", "indigo", "gold", "rose", "orange"] as const;

export function Safety({ dict }: { dict: Pick<Dictionary, "safety" | "gallery"> }) {
  const { safety, gallery } = dict;
  return (
    <section id="safety" className="scroll-mt-20 py-20 md:py-28">
      <div className="container-x">
        <SectionHeader kicker={safety.kicker} title={safety.title} sub={safety.sub} />
        <div className="mt-14 grid items-start gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-14">
          <div>
            <ul className="grid gap-4 sm:grid-cols-2">
              {safety.cards.map((card, index) => {
                const Icon = icons[index];
                return (
                  <li key={card.title} className="flex">
                    <Reveal delay={(index % 2) * 0.07} className="flex w-full">
                      <article data-accent={accents[index]} className="card w-full p-6">
                        <span className="grid size-11 place-items-center rounded-2xl bg-ac-soft text-ac-fg">
                          <Icon className="size-6" aria-hidden="true" />
                        </span>
                        <h3 className="mt-4 text-xl font-semibold text-ink">{card.title}</h3>
                        <p className="mt-2 text-ink-2">{card.text}</p>
                      </article>
                    </Reveal>
                  </li>
                );
              })}
            </ul>
            <Reveal className="mt-4">
              <div className="card flex items-start gap-4 p-6">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
                  <ShieldCheck className="size-6" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-xl font-semibold text-ink">{safety.dataTitle}</h3>
                  <p className="mt-1 text-ink-2">{safety.dataText}</p>
                </div>
              </div>
            </Reveal>
          </div>

          <Reveal className="lg:sticky lg:top-28">
            <div className="relative grid place-items-center overflow-hidden rounded-[2rem] bg-primary-soft px-6 pb-0 pt-10">
              <div
                aria-hidden="true"
                className="absolute -top-10 end-0 size-56 rounded-full bg-primary opacity-20 blur-3xl"
              />
              <PhoneH
                screen="settings-privacy"
                height={430}
                alt={gallery.slides["settings-privacy"].alt}
                className="relative -mb-24"
              />
            </div>
            <div role="note" className="card relative mt-4 flex items-start gap-4 p-6">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
                <Stethoscope className="size-6" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-xl font-semibold text-ink">{safety.disclaimerTitle}</h3>
                <p className="mt-1 text-ink-2">{safety.disclaimer}</p>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
