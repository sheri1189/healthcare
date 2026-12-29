"use client";

import { SearchX } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { notFoundStrings } from "@/dictionaries/not-found";
import { localeMeta, localePath, splitLocalePath } from "@/lib/i18n";
import { Logo } from "./Logo";

export function NotFoundView() {
  const pathname = usePathname();
  const { locale } = splitLocalePath(pathname);
  const strings = notFoundStrings[locale];
  const { dir } = localeMeta[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  return (
    <main className="hero-bg relative grid min-h-dvh place-items-center overflow-hidden px-4 py-16">
      <div className="dots absolute inset-0 opacity-60" aria-hidden="true" />
      <div className="card relative w-full max-w-lg p-8 text-center sm:p-12">
        <Logo className="justify-center" />
        <div
          aria-hidden="true"
          className="mx-auto mt-8 grid size-20 place-items-center rounded-3xl bg-primary-soft text-primary"
        >
          <SearchX className="size-10" />
        </div>
        <p className="mt-6 font-display text-7xl font-semibold text-primary">404</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">{strings.title}</h1>
        <p className="mt-3 text-ink-2">{strings.text}</p>
        <Link href={localePath(locale)} className="btn btn-primary mt-8">
          {strings.home}
        </Link>
      </div>
    </main>
  );
}
