import { cn } from "@/lib/cn";
import type { ScreenId } from "@/lib/screens";
import { outerWidthForHeight, PhoneFrame } from "./PhoneFrame";

export function PhoneH({
  screen,
  alt,
  height,
  priority,
  className,
}: {
  screen: ScreenId;
  alt: string;
  height: number;
  priority?: boolean;
  className?: string;
}) {
  const width = Math.round(outerWidthForHeight(height, screen));
  return (
    <div className={cn("shrink-0", className)} style={{ width }}>
      <PhoneFrame screen={screen} alt={alt} priority={priority} sizes={`${width}px`} />
    </div>
  );
}
