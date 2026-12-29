"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Dictionary } from "@/dictionaries/en";
import { blogUi } from "@/dictionaries/blog-ui";
import { localePath, splitLocalePath, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

const sections = ["how", "roles", "features", "screens", "safety", "faq"] as const;

export function Navbar({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Pick<Dictionary, "nav" | "a11y" | "meta">;
}) {
  const pathname = usePathname();
  const { rest } = splitLocalePath(pathname);
  const onHome = rest === "";
  const home = localePath(locale);
  const prefix = onHome ? "" : home;
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 12);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!onHome) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    for (const id of sections) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [onHome]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const links = [
    ["how", dict.nav.how],
    ["roles", dict.nav.roles],
    ["features", dict.nav.features],
    ["screens", dict.nav.screens],
    ["safety", dict.nav.safety],
    ["faq", dict.nav.faq],
  ] as const;

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-all duration-300",
        scrolled || open
          ? "border-b border-line bg-bg/85 shadow-soft backdrop-blur-xl"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="container-x flex h-[4.25rem] items-center justify-between gap-3">
        <Link href={home} aria-label={dict.a11y.homeLink} className="shrink-0 rounded-xl">
          <Logo name={dict.meta.siteName} />
        </Link>

        <nav aria-label={dict.a11y.mainNav} className="hidden items-center gap-1 xl:flex">
          {links.map(([id, label]) => (
            <a
              key={id}
              href={`${prefix}#${id}`}
              aria-current={active === id ? "location" : undefined}
              className={cn(
                "rounded-full px-3.5 py-2 text-sm font-semibold transition hover:bg-primary-soft hover:text-primary",
                active === id ? "bg-primary-soft text-primary" : "text-ink-2",
              )}
            >
              {label}
            </a>
          ))}
          <Link
            href={localePath(locale, "/blog")}
            aria-current={rest.startsWith("/blog") ? "page" : undefined}
            className={cn(
              "rounded-full px-3.5 py-2 text-sm font-semibold transition hover:bg-primary-soft hover:text-primary",
              rest.startsWith("/blog") ? "bg-primary-soft text-primary" : "text-ink-2",
            )}
          >
            {blogUi[locale].nav}
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitcher
            locale={locale}
            label={dict.a11y.language}
            chooseLabel={dict.a11y.chooseLanguage}
          />
          <ThemeToggle toLight={dict.a11y.toLight} toDark={dict.a11y.toDark} />
          <a
            href={`${prefix}#download`}
            className="btn btn-primary hidden !min-h-10 !px-5 !py-2 text-sm sm:inline-flex"
          >
            {dict.nav.download}
          </a>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? dict.a11y.closeMenu : dict.a11y.openMenu}
            onClick={() => setOpen((value) => !value)}
            className="grid size-10 place-items-center rounded-full border border-line bg-surface/70 text-ink backdrop-blur xl:hidden"
          >
            {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open ? (
        <div
          id="mobile-menu"
          className="absolute inset-x-0 top-full h-[calc(100dvh-4.25rem)] overflow-y-auto border-t border-line bg-bg/95 backdrop-blur-xl xl:hidden"
        >
          <nav aria-label={dict.a11y.mainNav} className="container-x flex flex-col gap-1 py-6">
            {links.map(([id, label]) => (
              <a
                key={id}
                href={`${prefix}#${id}`}
                onClick={() => setOpen(false)}
                className="rounded-2xl px-4 py-4 text-xl font-semibold text-ink transition hover:bg-primary-soft"
              >
                {label}
              </a>
            ))}
            <Link
              href={localePath(locale, "/blog")}
              onClick={() => setOpen(false)}
              className="rounded-2xl px-4 py-4 text-xl font-semibold text-ink transition hover:bg-primary-soft"
            >
              {blogUi[locale].nav}
            </Link>
            <a
              href={`${prefix}#download`}
              onClick={() => setOpen(false)}
              className="btn btn-primary mt-4 min-h-14 text-lg"
            >
              {dict.nav.download}
            </a>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
