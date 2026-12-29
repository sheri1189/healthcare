import { ArrowLeft, Mail, Smartphone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, isLocale, localePath } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";
import { contactEmail } from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return buildMetadata(
    locale,
    "/delete-account",
    dict,
    dict.deleteAccount.title,
    dict.deleteAccount.intro,
  );
}

export default async function DeleteAccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = await getDictionary(locale);
  const page = dict.deleteAccount;
  const subject = encodeURIComponent(page.emailSubject);

  return (
    <div className="hero-bg">
      <article className="container-x max-w-3xl py-14 sm:py-20">
        <Link
          href={localePath(locale)}
          className="inline-flex items-center gap-2 font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
          {dict.legal.back}
        </Link>
        <h1 className="mt-8 text-[clamp(2.2rem,5vw,3.5rem)] font-semibold leading-tight text-ink">
          {page.title}
        </h1>
        <p className="mt-4 text-lg text-ink-2">{page.intro}</p>

        <section className="card mt-10 p-6 sm:p-8">
          <h2 className="flex items-center gap-3 text-2xl font-semibold text-ink">
            <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
              <Smartphone className="size-5" aria-hidden="true" />
            </span>
            {page.inAppTitle}
          </h2>
          <ol className="mt-6 space-y-4">
            {page.inAppSteps.map((step, index) => (
              <li key={step} className="flex items-start gap-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary font-display text-lg font-semibold text-on-primary">
                  {index + 1}
                </span>
                <span className="pt-1 text-lg text-ink">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="card mt-6 p-6 sm:p-8">
          <h2 className="flex items-center gap-3 text-2xl font-semibold text-ink">
            <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
              <Mail className="size-5" aria-hidden="true" />
            </span>
            {page.emailTitle}
          </h2>
          <p className="mt-4 text-ink-2">{page.emailText}</p>
          {contactEmail ? (
            <a
              href={`mailto:${contactEmail}?subject=${subject}`}
              className="btn btn-primary mt-6"
            >
              <Mail className="size-5" aria-hidden="true" />
              {page.emailButton}
            </a>
          ) : (
            <p className="mt-6 font-semibold text-ink">{page.noEmail}</p>
          )}
        </section>

        <p
          role="note"
          className="card mt-6 p-5 text-ink-2"
        >
          {page.note}
        </p>
      </article>
    </div>
  );
}
