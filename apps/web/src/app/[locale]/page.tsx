import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Bento } from "@/components/Bento";
import { Cta } from "@/components/Cta";
import { Download } from "@/components/Download";
import { Faq } from "@/components/Faq";
import { Gallery } from "@/components/Gallery";
import { Hero } from "@/components/Hero";
import { HowSteps } from "@/components/HowSteps";
import { Languages } from "@/components/Languages";
import { RoleTabs } from "@/components/RoleTabs";
import { Safety } from "@/components/Safety";
import { getDictionary, isLocale, localeMeta, locales, type Locale } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo";
import { contactEmail, getApkInfo } from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return buildMetadata(locale, "", dict, dict.meta.title, dict.meta.description, true);
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = await getDictionary(locale);
  const apk = getApkInfo();
  const rtl = localeMeta[locale].dir === "rtl";
  const taglineEntries = await Promise.all(
    locales.map(async (code) => [code, (await getDictionary(code)).meta.tagline] as const),
  );
  const taglines = Object.fromEntries(taglineEntries) as Record<Locale, string>;

  return (
    <>
      <Hero dict={dict} apk={apk} />
      <HowSteps dict={{ how: dict.how, gallery: dict.gallery }} />
      <RoleTabs dict={{ roles: dict.roles, gallery: dict.gallery }} rtl={rtl} />
      <Bento dict={{ features: dict.features, gallery: dict.gallery }} />
      <Gallery dict={{ gallery: dict.gallery, a11y: dict.a11y }} rtl={rtl} />
      <Safety dict={{ safety: dict.safety, gallery: dict.gallery }} />
      <Languages
        dict={{ languages: dict.languages, gallery: dict.gallery }}
        locale={locale}
        taglines={taglines}
      />
      <Download dict={{ download: dict.download, gallery: dict.gallery }} apk={apk} />
      <Faq dict={{ faq: dict.faq }} email={contactEmail} />
      <Cta dict={{ cta: dict.cta, hero: dict.hero }} apk={apk} email={contactEmail} />
    </>
  );
}
