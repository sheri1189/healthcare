"use client";

import { Check, GraduationCap, HeartPulse, Pill, Stethoscope } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { Dictionary } from "@/dictionaries/en";
import { cn } from "@/lib/cn";
import type { ScreenId } from "@/lib/screens";
import { PhoneH } from "./PhoneH";
import { SectionHeader } from "./SectionHeader";

const roleMeta = [
  { icon: HeartPulse, accent: "primary", screen: "home" },
  { icon: Stethoscope, accent: "indigo", screen: "settings-roles" },
  { icon: Pill, accent: "gold", screen: "settings-roles" },
  { icon: GraduationCap, accent: "rose", screen: "settings-roles" },
] as const satisfies ReadonlyArray<{ icon: unknown; accent: string; screen: ScreenId }>;

export function RoleTabs({
  dict,
  rtl,
}: {
  dict: Pick<Dictionary, "roles" | "gallery">;
  rtl: boolean;
}) {
  const { roles, gallery } = dict;
  const [active, setActive] = useState(0);
  const uid = useId();
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = roles.tabs.length - 1;
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const backward = rtl ? "ArrowRight" : "ArrowLeft";
    let next = active;
    if (event.key === forward) next = active === last ? 0 : active + 1;
    else if (event.key === backward) next = active === 0 ? last : active - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else return;
    event.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  }

  const tab = roles.tabs[active];
  const meta = roleMeta[active];
  const Icon = meta.icon;

  return (
    <section id="roles" className="scroll-mt-20 bg-surface-2/60 py-20 md:py-28">
      <div className="container-x">
        <SectionHeader kicker={roles.kicker} title={roles.title} sub={roles.sub} />

        <div
          role="tablist"
          aria-label={roles.tablist}
          onKeyDown={onKeyDown}
          className="no-scrollbar mx-auto mt-10 flex max-w-full snap-x gap-2 overflow-x-auto rounded-full border border-line bg-surface p-1.5 shadow-soft md:w-fit"
        >
          {roles.tabs.map((item, index) => {
            const RoleIcon = roleMeta[index].icon;
            return (
              <button
                key={item.label}
                ref={(el) => {
                  tabs.current[index] = el;
                }}
                role="tab"
                type="button"
                id={`${uid}-tab-${index}`}
                aria-selected={active === index}
                aria-controls={`${uid}-panel`}
                tabIndex={active === index ? 0 : -1}
                data-accent={roleMeta[index].accent}
                onClick={() => setActive(index)}
                className={cn(
                  "relative flex shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold transition-colors sm:px-5",
                  active === index ? "text-ac-on" : "text-ink-2 hover:text-ink",
                )}
              >
                {active === index ? (
                  <motion.span
                    layoutId={`${uid}-pill`}
                    className="absolute inset-0 rounded-full bg-ac"
                    transition={{ type: "spring", stiffness: 400, damping: 34 }}
                  />
                ) : null}
                <RoleIcon className="relative size-4" aria-hidden="true" />
                <span className="relative">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`${uid}-panel`}
          aria-labelledby={`${uid}-tab-${active}`}
          data-accent={meta.accent}
          className="mx-auto mt-10 max-w-5xl"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="card grid overflow-hidden md:grid-cols-[1.15fr_0.85fr]"
            >
              <div className="p-7 sm:p-10">
                <span className="grid size-14 place-items-center rounded-2xl bg-ac-soft text-ac-fg">
                  <Icon className="size-7" aria-hidden="true" />
                </span>
                <h3 className="mt-6 text-3xl font-semibold leading-tight text-ink">{tab.title}</h3>
                <p className="mt-3 text-lg text-ink-2">{tab.text}</p>
                <ul className="mt-7 space-y-3.5">
                  {tab.points.map((point) => (
                    <li key={point} className="flex items-start gap-3 text-ink">
                      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-ac text-ac-on">
                        <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                      </span>
                      <span className="text-base sm:text-lg">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="relative grid min-h-[22rem] place-items-center overflow-hidden bg-ac-soft px-6 py-10">
                <div
                  aria-hidden="true"
                  className="absolute -end-10 -top-10 size-52 rounded-full bg-ac opacity-20 blur-2xl"
                />
                <div
                  aria-hidden="true"
                  className="absolute -bottom-16 -start-10 size-56 rounded-full border-[28px] border-ac opacity-15"
                />
                <PhoneH
                  screen={meta.screen}
                  height={400}
                  alt={gallery.slides[meta.screen].alt}
                  className="relative"
                />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
