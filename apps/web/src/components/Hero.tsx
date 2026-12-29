import { ArrowDown, ShieldCheck, Smartphone } from "lucide-react";
import type { Dictionary } from "@/dictionaries/en";
import type { ApkInfo } from "@/lib/site";
import { DownloadButton } from "./DownloadButton";
import { HeroPhones } from "./HeroPhones";

function Words({ text, start }: { text: string; start: number }) {
  const words = text.split(" ").filter(Boolean);
  return (
    <>
      {words.map((word, index) => (
        <span key={`${word}-${index}`}>
          <span
            className="inline-block animate-rise"
            style={{ animationDelay: `${(start + index) * 70}ms` }}
          >
            {word}
          </span>{" "}
        </span>
      ))}
    </>
  );
}

export function Hero({ dict, apk }: { dict: Dictionary; apk: ApkInfo }) {
  const { hero, gallery } = dict;
  const index = hero.title.indexOf(hero.highlight);
  const before = index >= 0 ? hero.title.slice(0, index) : hero.title;
  const after = index >= 0 ? hero.title.slice(index + hero.highlight.length) : "";
  const beforeCount = before.split(" ").filter(Boolean).length;

  return (
    <section className="hero-bg relative overflow-hidden pb-16 pt-10 sm:pt-14 lg:pb-24 lg:pt-16">
      <div className="dots pointer-events-none absolute inset-x-0 top-0 h-[42rem] opacity-70" aria-hidden="true" />
      <div className="container-x relative grid items-center gap-14 lg:grid-cols-[1.02fr_1fr] lg:gap-8">
        <div className="max-w-2xl">
          <p
            className="kicker animate-rise"
            style={{ animationDelay: "0ms" }}
          >
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping-soft rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-primary" />
            </span>
            {hero.eyebrow}
          </p>
          <h1 className="mt-6 text-[clamp(2.6rem,7vw,4.9rem)] font-semibold leading-[1.04] tracking-tight text-ink">
            <Words text={before} start={1} />
            {index >= 0 ? (
              <span
                className="relative inline-block animate-rise text-primary"
                style={{ animationDelay: `${(beforeCount + 1) * 70}ms` }}
              >
                {hero.highlight}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 200 14"
                  preserveAspectRatio="none"
                  className="underline-draw absolute inset-x-0 -bottom-2 h-3 w-full text-orange"
                >
                  <path
                    d="M2 9 C 40 2, 80 2, 100 7 S 160 12, 198 4"
                    pathLength={1}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            ) : null}{" "}
            <Words text={after} start={beforeCount + 2} />
          </h1>
          <p
            className="mt-7 max-w-xl animate-rise text-lg text-ink-2 sm:text-xl"
            style={{ animationDelay: "520ms" }}
          >
            {hero.sub}
          </p>
          <div
            className="mt-9 flex animate-rise flex-col gap-3 sm:flex-row sm:items-center"
            style={{ animationDelay: "640ms" }}
          >
            <DownloadButton
              apk={apk}
              label={hero.download}
              comingSoon={hero.comingSoon}
              size="lg"
              className="w-full sm:w-auto"
            />
            <a href="#how" className="btn btn-ghost min-h-14 w-full px-7 text-lg sm:w-auto">
              <ArrowDown className="size-5" aria-hidden="true" />
              {hero.how}
            </a>
          </div>
          <ul
            className="mt-7 flex animate-rise flex-wrap gap-x-6 gap-y-2 text-sm text-muted"
            style={{ animationDelay: "760ms" }}
          >
            <li className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
              {hero.note}
            </li>
            <li className="flex items-center gap-2">
              <Smartphone className="size-4 text-primary" aria-hidden="true" />
              {hero.apkNote}
            </li>
          </ul>
        </div>
        <HeroPhones
          chips={hero.chips}
          alts={{
            home: gallery.slides.home.alt,
            medicines: gallery.slides.medicines.alt,
            clinics: gallery.slides.clinics.alt,
          }}
        />
      </div>
    </section>
  );
}
