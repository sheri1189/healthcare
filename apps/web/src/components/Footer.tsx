import { Mail } from "lucide-react";
import Link from "next/link";
import type { Dictionary } from "@/dictionaries/en";
import { blogUi } from "@/dictionaries/blog-ui";
import { localePath, type Locale } from "@/lib/i18n";
import { Logo } from "./Logo";

export function Footer({
  locale,
  dict,
  email,
}: {
  locale: Locale;
  dict: Dictionary;
  email: string | null;
}) {
  const home = localePath(locale);
  const prefix = home === "/" ? "" : home;
  const product = [
    ["how", dict.nav.how],
    ["features", dict.nav.features],
    ["screens", dict.nav.screens],
    ["download", dict.nav.download],
    ["faq", dict.nav.faq],
  ] as const;
  return (
    <footer className="border-t border-line bg-surface-2/60">
      <div className="container-x grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link href={home} aria-label={dict.a11y.homeLink} className="inline-block rounded-xl">
            <Logo name={dict.meta.siteName} />
          </Link>
          <p className="mt-4 max-w-xs text-ink-2">{dict.footer.blurb}</p>
          <p className="mt-4 max-w-xs text-sm text-muted">{dict.footer.disclaimer}</p>
        </div>
        <div>
          <h2 className="font-sans text-sm font-bold uppercase tracking-wider text-muted">
            {dict.footer.productTitle}
          </h2>
          <ul className="mt-4 space-y-2.5">
            {product.map(([id, label]) => (
              <li key={id}>
                <a href={`${prefix}/#${id}`.replace("//", "/")} className="text-ink-2 transition hover:text-primary">
                  {label}
                </a>
              </li>
            ))}
            <li>
              <Link href={localePath(locale, "/blog")} className="text-ink-2 transition hover:text-primary">
                {blogUi[locale].nav}
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="font-sans text-sm font-bold uppercase tracking-wider text-muted">
            {dict.footer.legalTitle}
          </h2>
          <ul className="mt-4 space-y-2.5">
            <li>
              <Link href={localePath(locale, "/privacy")} className="text-ink-2 transition hover:text-primary">
                {dict.footer.privacy}
              </Link>
            </li>
            <li>
              <Link href={localePath(locale, "/terms")} className="text-ink-2 transition hover:text-primary">
                {dict.footer.terms}
              </Link>
            </li>
            <li>
              <Link
                href={localePath(locale, "/delete-account")}
                className="text-ink-2 transition hover:text-primary"
              >
                {dict.footer.deleteAccount}
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="font-sans text-sm font-bold uppercase tracking-wider text-muted">
            {dict.footer.contactTitle}
          </h2>
          {email ? (
            <a
              href={`mailto:${email}`}
              className="mt-4 inline-flex items-center gap-2 break-all font-semibold text-primary hover:underline"
            >
              <Mail className="size-5 shrink-0" aria-hidden="true" />
              {email}
            </a>
          ) : (
            <p className="mt-4 text-ink-2">{dict.footer.noEmail}</p>
          )}
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-6 text-sm text-muted sm:flex-row">
          <p>
            © 2026 {dict.meta.siteName}. {dict.footer.rights}
          </p>
          <p>{dict.meta.tagline}</p>
        </div>
      </div>
    </footer>
  );
}
