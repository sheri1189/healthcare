import { Download, Smartphone } from "lucide-react";
import type { ApkInfo } from "@/lib/site";
import { cn } from "@/lib/cn";

export function DownloadButton({
  apk,
  label,
  comingSoon,
  className,
  size = "md",
  tone = "default",
}: {
  apk: ApkInfo;
  label: string;
  comingSoon: string;
  className?: string;
  size?: "md" | "lg";
  tone?: "default" | "light";
}) {
  const toneClass = tone === "light" ? "btn-light" : "btn-primary";
  const sizing = size === "lg" ? "min-h-14 px-7 text-lg" : "";
  if (apk.url) {
    return (
      <a
        href={apk.url}
        {...(/^https?:\/\//i.test(apk.url)
          ? { target: "_blank", rel: "noopener noreferrer" }
          : { download: true })}
        className={cn("btn", toneClass, sizing, className)}
      >
        <Download className="size-5" aria-hidden="true" />
        {label}
      </a>
    );
  }
  return (
    <button type="button" disabled className={cn("btn", toneClass, sizing, className)}>
      <Smartphone className="size-5" aria-hidden="true" />
      {comingSoon}
    </button>
  );
}
