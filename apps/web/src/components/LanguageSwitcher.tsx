"use client";

import { Check, ChevronDown, Languages } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { localeMeta, localePath, locales, splitLocalePath, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/cn";

export function LanguageSwitcher({
  locale,
  label,
  chooseLabel,
}: {
  locale: Locale;
  label: string;
  chooseLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { rest } = splitLocalePath(pathname);
  const wrapper = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapper} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`${label}: ${localeMeta[locale].native}`}
        onClick={() => setOpen((value) => !value)}
        className="flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface/70 px-3 text-sm font-semibold text-ink backdrop-blur transition hover:border-primary hover:text-primary"
      >
        <Languages className="size-5" aria-hidden="true" />
        <span className="hidden sm:inline">{localeMeta[locale].native}</span>
        <ChevronDown className={cn("size-4 transition", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open ? (
        <ul
          id={listId}
          aria-label={chooseLabel}
          className="absolute end-0 top-12 z-50 w-56 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-lift"
        >
          {locales.map((code) => (
            <li key={code}>
              <Link
                href={localePath(code, rest)}
                lang={code}
                hrefLang={code}
                onClick={() => setOpen(false)}
                aria-current={code === locale ? "true" : undefined}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm transition hover:bg-primary-soft",
                  code === locale ? "bg-primary-soft font-semibold text-primary" : "text-ink",
                )}
              >
                <span>
                  <span className="block font-semibold">{localeMeta[code].native}</span>
                  <span className="block text-xs text-muted">{localeMeta[code].english}</span>
                </span>
                {code === locale ? <Check className="size-4" aria-hidden="true" /> : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
