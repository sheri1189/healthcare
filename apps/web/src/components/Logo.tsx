import { HeartPulse } from "lucide-react";
import { cn } from "@/lib/cn";

export function Logo({ className, name = "Shifora" }: { className?: string; name?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className="grid size-9 place-items-center rounded-xl bg-primary text-on-primary shadow-[0_8px_18px_-8px_var(--primary)]"
      >
        <HeartPulse className="size-5" strokeWidth={2.2} />
      </span>
      <span className="font-display text-xl font-semibold tracking-tight text-ink">{name}</span>
    </span>
  );
}
