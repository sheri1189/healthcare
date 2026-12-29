"use client";

import { ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { Dictionary } from "@/dictionaries/en";
import { cn } from "@/lib/cn";
import { screenIds, type ScreenId } from "@/lib/screens";
import { outerWidthForHeight } from "./PhoneFrame";
import { PhoneH } from "./PhoneH";
import { SectionHeader } from "./SectionHeader";

const GAP = 30;

export function Gallery({ dict, rtl }: { dict: Pick<Dictionary, "gallery" | "a11y">; rtl: boolean }) {
  const { gallery, a11y } = dict;
  const dirX = rtl ? -1 : 1;
  const uid = useId();
  const [active, setActive] = useState(0);
  const [stageWidth, setStageWidth] = useState(360);
  const stage = useRef<HTMLDivElement>(null);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const tablist = useRef<HTMLDivElement>(null);
  const last = screenIds.length - 1;

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    setStageWidth(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => setStageWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const list = tablist.current;
    const tab = tabs.current[active];
    if (!list || !tab) return;
    const listRect = list.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    const delta = tabRect.left + tabRect.width / 2 - (listRect.left + listRect.width / 2);
    if (Math.abs(delta) > 1) list.scrollBy({ left: delta, behavior: "smooth" });
  }, [active]);

  const height = stageWidth < 440 ? 470 : stageWidth < 780 ? 520 : 570;
  const widths = screenIds.map((id) => outerWidthForHeight(height, id));
  const centers: number[] = [];
  let cursor = 0;
  widths.forEach((width) => {
    centers.push(cursor + width / 2);
    cursor += width + GAP;
  });

  function go(index: number) {
    setActive(Math.max(0, Math.min(last, index)));
  }

  function onTabKey(event: KeyboardEvent<HTMLDivElement>) {
    const forward = rtl ? "ArrowLeft" : "ArrowRight";
    const backward = rtl ? "ArrowRight" : "ArrowLeft";
    let next = active;
    if (event.key === forward) next = Math.min(last, active + 1);
    else if (event.key === backward) next = Math.max(0, active - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else return;
    event.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  }

  const current = gallery.slides[screenIds[active]];

  return (
    <section id="screens" className="scroll-mt-20 overflow-hidden bg-surface-2/60 py-20 md:py-28">
      <div className="container-x">
        <SectionHeader kicker={gallery.kicker} title={gallery.title} sub={gallery.sub} />

        <div
          ref={tablist}
          role="tablist"
          aria-label={gallery.tablist}
          onKeyDown={onTabKey}
          className="no-scrollbar mx-auto mt-10 flex max-w-full snap-x gap-2 overflow-x-auto rounded-full border border-line bg-surface p-1.5 shadow-soft md:w-fit"
        >
          {screenIds.map((id, index) => (
            <button
              key={id}
              ref={(el) => {
                tabs.current[index] = el;
              }}
              role="tab"
              type="button"
              id={`${uid}-tab-${id}`}
              aria-selected={active === index}
              aria-controls={`${uid}-panel`}
              tabIndex={active === index ? 0 : -1}
              onClick={() => setActive(index)}
              className={cn(
                "relative shrink-0 snap-center whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold transition-colors",
                active === index ? "text-on-primary" : "text-ink-2 hover:text-ink",
              )}
            >
              {active === index ? (
                <motion.span
                  layoutId={`${uid}-pill`}
                  className="absolute inset-0 rounded-full bg-primary"
                  transition={{ type: "spring", stiffness: 400, damping: 34 }}
                />
              ) : null}
              <span className="relative">{gallery.slides[id].tab}</span>
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${screenIds[active]}`}>
          <motion.div
            ref={stage}
            dir="ltr"
            onPanEnd={(_, info) => {
              const delta = info.offset.x * dirX;
              if (delta < -50 || info.velocity.x * dirX < -450) go(active + 1);
              else if (delta > 50 || info.velocity.x * dirX > 450) go(active - 1);
            }}
            className="relative mx-auto mt-8 w-full max-w-6xl cursor-grab touch-pan-y select-none overflow-hidden active:cursor-grabbing"
            style={{
              height: height + 56,
              maskImage:
                "linear-gradient(90deg, transparent 0, #000 12%, #000 88%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(90deg, transparent 0, #000 12%, #000 88%, transparent 100%)",
            }}
          >
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 size-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-3xl"
            />
            {screenIds.map((id: ScreenId, index) => {
              const offset = (centers[index] - centers[active]) * dirX;
              const distance = Math.abs(index - active);
              return (
                <motion.button
                  key={id}
                  type="button"
                  tabIndex={-1}
                  aria-hidden={distance !== 0}
                  onClick={() => setActive(index)}
                  initial={false}
                  animate={{
                    x: offset - widths[index] / 2,
                    scale: distance === 0 ? 1 : 0.82,
                    opacity: distance === 0 ? 1 : distance === 1 ? 0.7 : distance === 2 ? 0.3 : 0,
                  }}
                  transition={{ type: "spring", stiffness: 190, damping: 24 }}
                  className="absolute left-1/2 top-7 block"
                  style={{
                    width: widths[index],
                    zIndex: 10 - distance,
                    pointerEvents: distance > 2 ? "none" : "auto",
                  }}
                >
                  <PhoneH
                    screen={id}
                    height={height}
                    alt={gallery.slides[id].alt}
                    priority={index < 2}
                  />
                </motion.button>
              );
            })}
          </motion.div>

          <div className="mx-auto mt-6 flex max-w-2xl items-start gap-3 sm:gap-6">
            <button
              type="button"
              aria-label={a11y.previous}
              disabled={active === 0}
              onClick={() => go(active - 1)}
              className="mt-2 grid size-12 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink shadow-soft transition enabled:hover:border-primary enabled:hover:text-primary disabled:opacity-40"
            >
              <ChevronRight className="size-6 rotate-180 rtl:rotate-0" aria-hidden="true" />
            </button>
            <div className="min-h-32 flex-1 text-center" aria-live="polite">
              <AnimatePresence mode="wait">
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                >
                  <h3 className="text-2xl font-semibold text-ink">{current.title}</h3>
                  <p className="mt-2 text-lg text-ink-2">{current.text}</p>
                </motion.div>
              </AnimatePresence>
            </div>
            <button
              type="button"
              aria-label={a11y.next}
              disabled={active === last}
              onClick={() => go(active + 1)}
              className="mt-2 grid size-12 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink shadow-soft transition enabled:hover:border-primary enabled:hover:text-primary disabled:opacity-40"
            >
              <ChevronRight className="size-6 rtl:rotate-180" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2 flex justify-center gap-2" aria-hidden="true">
            {screenIds.map((id, index) => (
              <span
                key={id}
                className={cn(
                  "h-2 rounded-full transition-all duration-300",
                  active === index ? "w-7 bg-primary" : "w-2 bg-line",
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
