import { ArrowRight, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Reveal } from "@/components/Reveal";
import { SectionHeader } from "@/components/SectionHeader";
import { blogUi } from "@/dictionaries/blog-ui";
import { posts, readingMinutes } from "@/content/posts";
import { getDictionary, isLocale, localePath } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  const ui = blogUi[locale];
  return buildMetadata(locale, "/blog", dict, ui.title, ui.sub);
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const ui = blogUi[locale];
  return (
    <div className="hero-bg">
      <div className="container-x py-14 sm:py-20">
        <SectionHeader kicker={ui.kicker} title={ui.title} sub={ui.sub} />
        {locale !== "en" ? (
          <p className="mx-auto mt-6 max-w-xl text-center text-sm font-semibold text-muted">
            {ui.englishOnly}
          </p>
        ) : null}
        <ul className="mx-auto mt-12 grid max-w-5xl gap-6 md:grid-cols-2">
          {posts.map((post, index) => (
            <li key={post.slug}>
              <Reveal delay={index * 0.06} className="h-full">
                <Link
                  href={localePath(locale, `/blog/${post.slug}`)}
                  data-accent={post.accent}
                  className="card group flex h-full flex-col p-6 transition hover:-translate-y-1 hover:shadow-lift sm:p-8"
                >
                  <span className="h-1.5 w-14 rounded-full bg-ac" aria-hidden="true" />
                  <h2
                    lang="en"
                    dir="ltr"
                    className="mt-5 text-2xl font-semibold leading-snug text-ink group-hover:text-primary"
                  >
                    {post.title}
                  </h2>
                  <p lang="en" dir="ltr" className="mt-3 flex-1 text-ink-2">
                    {post.excerpt}
                  </p>
                  <div className="mt-6 flex items-center justify-between gap-3 text-sm text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-4" aria-hidden="true" />
                      {ui.minRead.replace("{n}", String(readingMinutes(post)))}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                      {ui.readPost}
                      <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
