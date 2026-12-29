import { cn } from "@/lib/cn";
import { Reveal } from "./Reveal";

export function SectionHeader({
  kicker,
  title,
  sub,
  align = "center",
  className,
  light = false,
}: {
  kicker: string;
  title: string;
  sub?: string;
  align?: "center" | "start";
  className?: string;
  light?: boolean;
}) {
  return (
    <Reveal
      className={cn(
        "mx-auto max-w-3xl",
        align === "center" ? "text-center" : "text-start",
        className,
      )}
    >
      <span className={cn("kicker", light && "bg-white/15 text-white")}>{kicker}</span>
      <h2
        className={cn(
          "mt-5 text-[clamp(2rem,4.6vw,3.25rem)] font-semibold leading-[1.1] tracking-tight",
          light ? "text-white" : "text-ink",
        )}
      >
        {title}
      </h2>
      {sub ? (
        <p className={cn("mt-4 text-lg", light ? "text-white/80" : "text-ink-2")}>{sub}</p>
      ) : null}
    </Reveal>
  );
}
