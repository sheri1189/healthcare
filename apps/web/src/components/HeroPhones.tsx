"use client";

import { BellRing, Fingerprint, Languages, ScanLine } from "lucide-react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { useRef, type PointerEvent, type ReactNode } from "react";
import { PhoneFrame } from "./PhoneFrame";
import { cn } from "@/lib/cn";

const chipIcons = [BellRing, ScanLine, Languages, Fingerprint];
const chipAccents = ["primary", "orange", "indigo", "rose"] as const;
const chipPositions = [
  "left-0 top-[4%] sm:-left-6",
  "right-0 top-[34%] sm:-right-8",
  "left-0 bottom-[16%] sm:-left-4",
  "right-2 bottom-[3%] sm:right-0",
];

function Layer({
  children,
  className,
  x,
  y,
  rotate = 0,
  delay,
  floatClass,
}: {
  children: ReactNode;
  className?: string;
  x: ReturnType<typeof useTransform<number, number>>;
  y: ReturnType<typeof useTransform<number, number>>;
  rotate?: number;
  delay: number;
  floatClass: string;
}) {
  return (
    <motion.div className={cn("absolute", className)} style={{ x, y, rotate }}>
      <motion.div
        initial={{ opacity: 0, y: 70, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 70, damping: 16, delay }}
      >
        <div className={floatClass} style={{ animationDelay: `${delay * 2}s` }}>
          {children}
        </div>
      </motion.div>
    </motion.div>
  );
}

export function HeroPhones({
  chips,
  alts,
}: {
  chips: string[];
  alts: { home: string; medicines: string; clinics: string };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const k = reduce ? 0 : 1;
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 70, damping: 18 });
  const sy = useSpring(py, { stiffness: 70, damping: 18 });
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });

  const leftX = useTransform(sx, [-0.5, 0.5], [14 * k, -14 * k]);
  const centerX = useTransform(sx, [-0.5, 0.5], [-8 * k, 8 * k]);
  const rightX = useTransform(sx, [-0.5, 0.5], [-20 * k, 20 * k]);
  const scrollBack = useTransform(scrollYProgress, [0, 1], [30 * k, -30 * k]);
  const scrollFront = useTransform(scrollYProgress, [0, 1], [-18 * k, 40 * k]);
  const leftY = useTransform([sy, scrollBack], ([a, b]: number[]) => a * 18 * k + b);
  const centerY = useTransform([sy, scrollFront], ([a, b]: number[]) => a * -10 * k + b);
  const rightY = useTransform([sy, scrollBack], ([a, b]: number[]) => a * 26 * k + b);

  function onMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    px.set((event.clientX - rect.left) / rect.width - 0.5);
    py.set((event.clientY - rect.top) / rect.height - 0.5);
  }

  function onLeave() {
    px.set(0);
    py.set(0);
  }

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className="relative mx-auto aspect-[10/11] w-full max-w-[34rem]"
    >
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 size-[85%] -translate-x-1/2 -translate-y-1/2 animate-drift rounded-full bg-primary/25 blur-3xl"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 600 200"
        className="ecg absolute -left-[10%] top-[38%] w-[120%] text-primary opacity-40"
        fill="none"
      >
        <path
          className="animate-draw"
          pathLength={1}
          d="M0 110 H140 L165 110 L185 40 L215 170 L240 90 L258 110 H340 L360 110 L378 70 L398 140 L414 110 H600"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <Layer
        x={leftX}
        y={leftY}
        rotate={-8}
        delay={0.35}
        floatClass="animate-float-slow"
        className="left-[1%] top-[17%] z-10 w-[32%]"
      >
        <PhoneFrame screen="medicines" fit="crop" alt={alts.medicines} sizes="(max-width: 640px) 110px, 190px" priority />
      </Layer>
      <Layer
        x={rightX}
        y={rightY}
        rotate={8}
        delay={0.5}
        floatClass="animate-float-slow"
        className="right-[1%] top-[20%] z-10 w-[32%]"
      >
        <PhoneFrame screen="clinics" fit="crop" alt={alts.clinics} sizes="(max-width: 640px) 110px, 190px" priority />
      </Layer>
      <Layer
        x={centerX}
        y={centerY}
        delay={0.15}
        floatClass="animate-float"
        className="left-1/2 top-0 z-20 w-[43%] -translate-x-1/2"
      >
        <PhoneFrame screen="home" fit="crop" alt={alts.home} sizes="(max-width: 640px) 150px, 250px" priority />
      </Layer>

      {chips.map((text, index) => {
        const Icon = chipIcons[index];
        return (
          <motion.div
            key={text}
            data-accent={chipAccents[index]}
            initial={{ opacity: 0, scale: 0.8, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 90, damping: 14, delay: 0.9 + index * 0.12 }}
            className={cn("absolute z-30", chipPositions[index])}
          >
            <div
              className={cn(
                "flex items-center gap-2 rounded-2xl border border-line bg-surface/90 px-2.5 py-2 text-xs font-semibold text-ink shadow-lift backdrop-blur sm:gap-2.5 sm:px-3.5 sm:py-2.5 sm:text-sm",
                index % 2 ? "animate-float-slow" : "animate-float",
              )}
              style={{ animationDelay: `${index * 0.7}s` }}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-xl bg-ac-soft text-ac-fg sm:size-8">
                <Icon className="size-4 sm:size-[1.125rem]" aria-hidden="true" />
              </span>
              <span className="max-w-[9.5rem] leading-tight">{text}</span>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
