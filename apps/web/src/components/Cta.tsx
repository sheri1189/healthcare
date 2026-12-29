import { Mail } from "lucide-react";
import type { Dictionary } from "@/dictionaries/en";
import type { ApkInfo } from "@/lib/site";
import { DownloadButton } from "./DownloadButton";
import { Reveal } from "./Reveal";

export function Cta({
  dict,
  apk,
  email,
}: {
  dict: Pick<Dictionary, "cta" | "hero">;
  apk: ApkInfo;
  email: string | null;
}) {
  const { cta, hero } = dict;
  return (
    <section className="pb-20 md:pb-28">
      <div className="container-x">
        <Reveal>
          <div className="band relative overflow-hidden rounded-[2.25rem] px-6 py-16 text-center shadow-lift sm:px-12 sm:py-20">
            <svg
              aria-hidden="true"
              viewBox="0 0 600 120"
              preserveAspectRatio="none"
              className="ecg pointer-events-none absolute inset-x-0 bottom-6 h-24 w-full text-white opacity-15"
              fill="none"
            >
              <path
                className="animate-draw"
                pathLength={1}
                d="M0 70 H160 L185 70 L205 20 L235 105 L260 55 L278 70 H400 L420 70 L438 40 L458 90 L474 70 H600"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div className="relative mx-auto max-w-3xl">
              <h2 className="text-[clamp(2.1rem,5.4vw,3.75rem)] font-semibold leading-[1.08] tracking-tight text-white">
                {cta.title}
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-lg text-white/85 sm:text-xl">{cta.text}</p>
              <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <DownloadButton
                  apk={apk}
                  label={hero.download}
                  comingSoon={hero.comingSoon}
                  tone="light"
                  size="lg"
                  className="w-full sm:w-auto"
                />
                {email ? (
                  <a
                    href={`mailto:${email}`}
                    className="btn btn-outline-light min-h-14 w-full px-7 text-lg sm:w-auto"
                  >
                    <Mail className="size-5" aria-hidden="true" />
                    {cta.contact}
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
