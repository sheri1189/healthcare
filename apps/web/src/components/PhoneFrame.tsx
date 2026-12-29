import Image from "next/image";
import { cn } from "@/lib/cn";
import { screenFiles, type ScreenId } from "@/lib/screens";

export const CROP_RATIO = { width: 738, height: 1600 };

export function outerWidthForHeight(height: number, screen: ScreenId) {
  const file = screenFiles[screen];
  return height / (0.94 * (file.height / file.width) + 0.06);
}

export function PhoneFrame({
  screen,
  alt,
  fit = "natural",
  priority = false,
  sizes = "320px",
  className,
}: {
  screen: ScreenId;
  alt: string;
  fit?: "natural" | "crop";
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  const file = screenFiles[screen];
  const ratio =
    fit === "crop"
      ? `${CROP_RATIO.width} / ${CROP_RATIO.height}`
      : `${file.width} / ${file.height}`;
  return (
    <div className={cn("phone w-full", className)}>
      <span className="phone-key" style={{ top: "22%", height: "7%" }} aria-hidden="true" />
      <span className="phone-key" style={{ top: "33%", height: "12%" }} aria-hidden="true" />
      <div className="phone-body">
        <div className="phone-screen" style={{ aspectRatio: ratio }}>
          <Image
            src={file.src}
            alt={alt}
            fill
            sizes={sizes}
            priority={priority}
            quality={82}
            className={cn("object-cover", fit === "crop" && "object-top")}
          />
          <span className="phone-punch" aria-hidden="true" />
          <span className="phone-glare" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
