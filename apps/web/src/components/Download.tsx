import { Download as DownloadIcon, FolderOpen, Languages, PackageCheck, Smartphone, type LucideIcon } from "lucide-react";
import QRCode from "qrcode";
import type { Dictionary } from "@/dictionaries/en";
import type { ApkInfo } from "@/lib/site";
import { DownloadButton } from "./DownloadButton";
import { PhoneH } from "./PhoneH";
import { Reveal } from "./Reveal";

function QrCodeImage({ target, label }: { target: string; label: string }) {
  const qr = QRCode.create(target, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const data = qr.modules.data;
  let path = "";
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (data[y * size + x]) path += `M${x} ${y}h1v1h-1z`;
    }
  }
  const pad = 3;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`${-pad} ${-pad} ${size + pad * 2} ${size + pad * 2}`}
      className="size-full"
      shapeRendering="crispEdges"
    >
      <rect x={-pad} y={-pad} width={size + pad * 2} height={size + pad * 2} fill="#ffffff" />
      <path d={path} fill="#0b2321" />
    </svg>
  );
}

const stepIcons: LucideIcon[] = [DownloadIcon, FolderOpen, PackageCheck, Languages];
const stepAccents = ["primary", "indigo", "gold", "rose"] as const;

export function Download({
  dict,
  apk,
}: {
  dict: Pick<Dictionary, "download" | "gallery">;
  apk: ApkInfo;
}) {
  const { download, gallery } = dict;
  const meta: Array<[string, string]> = [[download.platformLabel, download.platform]];
  if (apk.url) {
    meta.push([download.versionLabel, apk.version]);
    if (apk.size) meta.push([download.sizeLabel, apk.size]);
  }

  return (
    <section id="download" className="scroll-mt-20 py-20 md:py-28">
      <div className="container-x">
        <Reveal>
          <div className="band relative overflow-hidden rounded-[2.25rem] p-7 shadow-lift sm:p-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -end-24 -top-24 size-96 rounded-full border-[48px] border-white/5"
            />
            <div className="relative grid items-end gap-10 lg:grid-cols-[1.2fr_1fr]">
              <div>
                <span className="kicker bg-white/15 text-white">{download.kicker}</span>
                <h2 className="mt-5 text-[clamp(2rem,4.6vw,3.25rem)] font-semibold leading-[1.1] tracking-tight text-white">
                  {download.title}
                </h2>
                <p className="mt-4 max-w-xl text-lg text-white/85">{download.sub}</p>
                <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
                  <DownloadButton
                    apk={apk}
                    label={download.button}
                    comingSoon={download.comingSoon}
                    tone="light"
                    size="lg"
                    className="w-full sm:w-auto"
                  />
                  <dl className="flex flex-wrap gap-x-7 gap-y-2 text-white/85">
                    {meta.map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-xs font-semibold uppercase tracking-wider text-white/65">
                          {label}
                        </dt>
                        <dd className="text-lg font-semibold text-white">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                {!apk.url ? (
                  <p className="mt-5 flex items-start gap-2 text-white/85">
                    <Smartphone className="mt-1 size-5 shrink-0" aria-hidden="true" />
                    {download.comingSoonText}
                  </p>
                ) : null}
              </div>
              <div className="relative flex items-end justify-center gap-5">
                <div
                  aria-hidden="true"
                  className="absolute inset-x-8 bottom-0 top-8 rounded-full bg-white/10 blur-3xl"
                />
                {apk.qrTarget ? (
                  <div className="relative mb-10 w-40 shrink-0 self-center rounded-3xl bg-white p-3 text-center shadow-lift sm:w-44">
                    <div className="aspect-square w-full overflow-hidden rounded-2xl">
                      <QrCodeImage target={apk.qrTarget} label={download.qrAlt} />
                    </div>
                    <p className="mt-2 text-sm font-semibold text-[#0b2321]">{download.qrTitle}</p>
                    <p className="text-xs text-[#3d5654]">{download.qrText}</p>
                  </div>
                ) : null}
                <PhoneH
                  screen="home"
                  height={500}
                  alt={gallery.slides.home.alt}
                  className="relative -mb-[7rem] sm:-mb-[8.5rem]"
                />
              </div>
            </div>
          </div>
        </Reveal>

        <div className="mt-10">
          <Reveal>
            <h3 className="text-center text-2xl font-semibold text-ink">{download.stepsTitle}</h3>
          </Reveal>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {download.steps.map((step, index) => {
              const Icon = stepIcons[index];
              return (
                <li key={step} className="flex">
                  <Reveal delay={index * 0.07} className="flex w-full">
                    <div data-accent={stepAccents[index]} className="card relative w-full overflow-hidden p-6">
                      <span className="relative grid size-12 place-items-center rounded-2xl bg-ac-soft text-ac-fg">
                        <Icon className="size-6" aria-hidden="true" />
                      </span>
                      <p className="relative mt-4 text-ink-2">
                        <span className="sr-only">{index + 1}. </span>
                        {step}
                      </p>
                    </div>
                  </Reveal>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
