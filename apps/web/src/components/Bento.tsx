import {
  BellRing,
  ClipboardCheck,
  Droplets,
  Fingerprint,
  GraduationCap,
  HeartPulse,
  Pill,
  QrCode,
  ScanLine,
  Stethoscope,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Dictionary } from "@/dictionaries/en";
import { cn } from "@/lib/cn";
import type { ScreenId } from "@/lib/screens";
import { PhoneFrame } from "./PhoneFrame";
import { Reveal } from "./Reveal";
import { SectionHeader } from "./SectionHeader";

type TileKey = keyof Dictionary["features"]["tiles"];

const tiles: Array<{
  key: TileKey;
  icon: LucideIcon;
  accent: "primary" | "orange" | "indigo" | "gold" | "rose";
  span: string;
  peek?: { screen: ScreenId; className: string; mobile: boolean };
}> = [
  {
    key: "reminders",
    icon: BellRing,
    accent: "primary",
    span: "md:col-span-2 lg:col-span-6 lg:row-span-2 min-h-[30rem]",
    peek: {
      screen: "medicines",
      mobile: true,
      className: "sm:top-[9.5rem] sm:end-8 sm:w-52 sm:rotate-[5deg]",
    },
  },
  {
    key: "scan",
    icon: ScanLine,
    accent: "orange",
    span: "md:col-span-2 lg:col-span-6 min-h-[15rem]",
    peek: {
      screen: "records",
      mobile: false,
      className: "sm:top-9 sm:end-8 sm:w-36 sm:-rotate-[4deg]",
    },
  },
  { key: "family", icon: Users, accent: "indigo", span: "lg:col-span-3" },
  { key: "vitals", icon: HeartPulse, accent: "rose", span: "lg:col-span-3" },
  { key: "emergency", icon: QrCode, accent: "orange", span: "lg:col-span-4" },
  { key: "followup", icon: ClipboardCheck, accent: "primary", span: "lg:col-span-4" },
  { key: "biometric", icon: Fingerprint, accent: "indigo", span: "lg:col-span-4" },
  { key: "clinics", icon: Stethoscope, accent: "indigo", span: "lg:col-span-3" },
  { key: "pharmacists", icon: Pill, accent: "gold", span: "lg:col-span-3" },
  { key: "community", icon: Droplets, accent: "orange", span: "lg:col-span-3" },
  { key: "students", icon: GraduationCap, accent: "rose", span: "lg:col-span-3" },
];

export function Bento({ dict }: { dict: Pick<Dictionary, "features" | "gallery"> }) {
  const { features, gallery } = dict;
  return (
    <section id="features" className="scroll-mt-20 py-20 md:py-28">
      <div className="container-x">
        <SectionHeader kicker={features.kicker} title={features.title} sub={features.sub} />
        <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-12 lg:auto-rows-[minmax(11rem,auto)]">
          {tiles.map((tile, index) => {
            const Icon = tile.icon;
            const text = features.tiles[tile.key];
            const big = tile.key === "reminders";
            return (
              <Reveal key={tile.key} delay={(index % 4) * 0.06} className={cn("flex", tile.span)}>
                <article data-accent={tile.accent} className="bento-tile w-full p-7">
                  <span className="relative grid size-12 place-items-center rounded-2xl bg-ac-soft text-ac-fg">
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <h3
                    className={cn(
                      "relative mt-5 font-semibold leading-snug text-ink",
                      big ? "text-3xl sm:max-w-[48%]" : "text-xl",
                    )}
                  >
                    {text.title}
                  </h3>
                  <p
                    className={cn(
                      "relative mt-2 text-ink-2",
                      big ? "text-lg sm:max-w-[48%]" : "max-w-md",
                      tile.peek && !big && "sm:max-w-[55%]",
                    )}
                  >
                    {text.text}
                  </p>
                  {tile.peek ? (
                    <div
                      className={cn(
                        "relative mt-6 h-56 justify-center overflow-hidden sm:absolute sm:mt-0 sm:block sm:h-auto sm:overflow-visible",
                        tile.peek.mobile ? "flex" : "hidden",
                        tile.peek.className,
                      )}
                    >
                      <div className="w-44 sm:w-full">
                        <PhoneFrame
                          screen={tile.peek.screen}
                          alt={gallery.slides[tile.peek.screen].alt}
                          sizes="220px"
                        />
                      </div>
                    </div>
                  ) : null}
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
