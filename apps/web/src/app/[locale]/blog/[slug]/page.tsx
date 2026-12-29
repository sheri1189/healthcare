import { ArrowLeft, ArrowRight, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { blogUi } from "@/dictionaries/blog-ui";
import { formatDate, getPost, posts, readingMinutes } from "@/content/posts";
import { getDictionary, isLocale, locales, localePath } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";
import { siteUrl } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.flatMap((locale) => posts.map((post) => ({ locale, slug: post.slug })));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const post = getPost(slug);
  if (!isLocale(locale) || !post) return {};
  const dict = await getDictionary(locale);
  const base = buildMetadata(locale, `/blog/${slug}`, dict, post.title, post.excerpt);
  return {
    ...base,
    openGraph: { ...base.openGraph, type: "article", publishedTime: post.date },
  };
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const post = getPost(slug);
  if (!isLocale(locale) || !post) notFound();
  const ui = blogUi[locale];
  const others = posts.filter((p) => p.slug !== slug).slice(0, 2);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.date,
    inLanguage: "en",
    author: { "@type": "Organization", name: "Shifora" },
    publisher: { "@type": "Organization", name: "Shifora" },
    mainEntityOfPage: `${siteUrl}${localePath(locale, `/blog/${slug}`)}`.replace(/\/$/, ""),
  };

  return (
    <div className="hero-bg">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <article data-accent={post.accent} className="container-x max-w-3xl py-14 sm:py-20">
        <Link
          href={localePath(locale, "/blog")}
          className="inline-flex items-center gap-2 font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
          {ui.back}
        </Link>
        <div lang="en" dir="ltr" className="mt-8">
          <span className="block h-1.5 w-16 rounded-full bg-ac" aria-hidden="true" />
          <h1 className="mt-6 text-[clamp(2rem,5vw,3.25rem)] font-semibold leading-[1.12] text-ink">
            {post.title}
          </h1>
          <p className="mt-5 text-xl text-ink-2">{post.excerpt}</p>
          <p className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span>
              {ui.by} {ui.author}
            </span>
            <span>
              <time dateTime={post.date}>{formatDate(post.date, "en")}</time>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden="true" />
              {ui.minRead.replace("{n}", String(readingMinutes(post)))}
            </span>
          </p>
          <div className="mt-10 space-y-5 text-lg leading-relaxed text-ink-2">
            {post.blocks.map((block, index) => {
              if (block.type === "h2") {
                return (
                  <h2 key={index} className="!mt-10 text-2xl font-semibold text-ink">
                    {block.text}
                  </h2>
                );
              }
              if (block.type === "ul") {
                return (
                  <ul key={index} className="space-y-2.5 ps-1">
                    {block.items.map((item) => (
                      <li key={item} className="flex gap-3">
                        <span
                          className="mt-2.5 size-2 shrink-0 rounded-full bg-ac"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                );
              }
              return <p key={index}>{block.text}</p>;
            })}
          </div>
        </div>

        <aside className="mt-12 rounded-2xl border border-line bg-surface-2 p-5 text-sm text-ink-2" role="note">
          {ui.note}
        </aside>

        <div className="mt-12 rounded-3xl bg-primary p-8 text-center text-white sm:p-10">
          <h2 className="text-2xl font-semibold sm:text-3xl">{ui.ctaTitle}</h2>
          <p className="mx-auto mt-3 max-w-md text-white/85">{ui.ctaText}</p>
          <Link
            href={`${localePath(locale)}#how`.replace("//", "/")}
            className="btn btn-light mt-6 inline-flex"
          >
            {ui.ctaButton}
          </Link>
        </div>

        <section className="mt-16" aria-labelledby="more-posts">
          <h2 id="more-posts" className="text-2xl font-semibold text-ink">
            {ui.more}
          </h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {others.map((other) => (
              <li key={other.slug}>
                <Link
                  href={localePath(locale, `/blog/${other.slug}`)}
                  data-accent={other.accent}
                  className="card group flex h-full flex-col p-5 transition hover:-translate-y-1 hover:shadow-lift"
                >
                  <span className="h-1 w-10 rounded-full bg-ac" aria-hidden="true" />
                  <span lang="en" dir="ltr" className="mt-4 font-display text-lg font-semibold text-ink group-hover:text-primary">
                    {other.title}
                  </span>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary">
                    {ui.readPost}
                    <ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </article>
    </div>
  );
}
