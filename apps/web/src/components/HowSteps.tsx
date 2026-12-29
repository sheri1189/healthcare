"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/dictionaries/en";
import { cn } from "@/lib/cn";
import type { ScreenId } from "@/lib/screens";
import { PhoneH } from "./PhoneH";
import { Reveal } from "./Reveal";
import { SectionHeader } from "./SectionHeader";

const stepScreens: ScreenId[] = ["add-medicine", "medicines", "clinics", "records"];
const stepAccents = ["primary", "orange", "indigo", "rose"] as const;

export function HowSteps({ dict }: { dict: Pick<Dictionary, "how" | "gallery"> }) {
  const { how, gallery } = dict;
  const [active, setActive] = useState(0);
  const items = useRef<Array<HTMLLIElement | null>>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const index = items.current.indexOf(entry.target as HTMLLIElement);
            if (index >= 0) setActive(index);
          }
        }
      },
      { rootMargin: "-42% 0px -42% 0px" },
    );
    for (const el of items.current) if (el) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="how" className="scroll-mt-20 py-20 md:py-28">
      <div className="container-x">
        <SectionHeader kicker={how.kicker} title={how.title} sub={how.sub} />
        <div className="mt-14 grid gap-10 lg:mt-20 lg:grid-cols-[1fr_20rem] lg:gap-24">
          <ol className="relative">
            <span
              aria-hidden="true"
              className="absolute bottom-6 start-6 top-6 hidden w-px bg-line lg:block"
            />
            <motion.span
              aria-hidden="true"
              className="absolute start-6 top-6 hidden w-px origin-top bg-primary lg:block"
              style={{ height: "calc(100% - 3rem)" }}
              animate={{ scaleY: how.steps.length > 1 ? active / (how.steps.length - 1) : 1 }}
              transition={{ type: "spring", stiffness: 90, damping: 20 }}
            />
            {how.steps.map((step, index) => (
              <li
                key={step.title}
                ref={(el) => {
                  items.current[index] = el;
                }}
                data-accent={stepAccents[index]}
                className="relative pb-10 last:pb-0 lg:flex lg:min-h-[24rem] lg:items-center lg:pb-0"
              >
                <Reveal className="w-full">
                  <div
                    className={cn(
                      "relative rounded-3xl border bg-surface p-6 transition-all duration-500 lg:ms-16 lg:p-8",
                      active === index
                        ? "border-ac shadow-lift lg:scale-100"
                        : "border-line shadow-soft lg:scale-[0.97] lg:opacity-70",
                    )}
                  >
                    <span
                      className={cn(
                        "absolute -start-0 top-0 hidden size-12 -translate-x-[calc(100%+1rem)] place-items-center rounded-2xl font-display text-xl font-semibold transition-all duration-500 lg:grid",
                        active >= index ? "bg-ac text-ac-on" : "bg-surface-2 text-muted",
                      )}
                      aria-hidden="true"
                    >
                      {index + 1}
                    </span>
                    <div className="flex items-center gap-3">
                      <span
                        className="grid size-10 place-items-center rounded-xl bg-ac text-ac-on font-display text-lg font-semibold lg:hidden"
                        aria-hidden="true"
                      >
                        {index + 1}
                      </span>
                      <p className="text-sm font-bold uppercase tracking-wider text-ac-fg">
                        {how.stepLabel} {index + 1}
                      </p>
                    </div>
                    <h3 className="mt-3 text-2xl font-semibold leading-snug text-ink lg:text-3xl">
                      {step.title}
                    </h3>
                    <p className="mt-3 text-lg text-ink-2">{step.text}</p>
                    <div className="mt-8 flex justify-center lg:hidden">
                      <PhoneH
                        screen={stepScreens[index]}
                        height={400}
                        alt={gallery.slides[stepScreens[index]].alt}
                      />
                    </div>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>

          <div className="relative hidden lg:block">
            <div className="sticky top-28 flex h-[36rem] items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute size-72 rounded-full bg-primary/20 blur-3xl"
              />
              {stepScreens.map((screen, index) => (
                <motion.div
                  key={screen}
                  className="absolute"
                  aria-hidden={active !== index}
                  animate={{
                    opacity: active === index ? 1 : 0,
                    scale: active === index ? 1 : 0.92,
                    y: active === index ? 0 : 24,
                  }}
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                >
                  <PhoneH screen={screen} height={540} alt={gallery.slides[screen].alt} />
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
