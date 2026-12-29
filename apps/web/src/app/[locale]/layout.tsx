import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import "../globals.css";
import { Footer } from "@/components/Footer";
import { MotionProvider } from "@/components/MotionProvider";
import { Navbar } from "@/components/Navbar";
import { getDictionary, isLocale, localeMeta, locales } from "@/lib/i18n";
import { contactEmail, siteUrl } from "@/lib/site";

const figtree = localFont({
  src: "../../fonts/figtree.woff2",
  variable: "--font-figtree",
  weight: "400 800",
  display: "swap",
});

const fraunces = localFont({
  src: "../../fonts/fraunces.woff2",
  variable: "--font-fraunces",
  weight: "400 700",
  display: "swap",
});

const notoArabic = localFont({
  src: "../../fonts/noto-sans-arabic.woff2",
  variable: "--font-noto-arabic",
  weight: "400 700",
  display: "swap",
  preload: false,
});

const themeScript = `(function(){try{var t=localStorage.getItem('shifora-theme');var d=t!=='light';document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#061615",
  colorScheme: "dark light",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    metadataBase: new URL(siteUrl),
    applicationName: dict.meta.siteName,
    title: { default: dict.meta.title, template: `%s | ${dict.meta.siteName}` },
    description: dict.meta.description,
    formatDetection: { telephone: false, email: false, address: false },
  };
}

export default async function RootLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = await getDictionary(locale);
  const { dir } = localeMeta[locale];

  return (
    <html
      lang={locale}
      dir={dir}
      suppressHydrationWarning
      className={`dark ${figtree.variable} ${fraunces.variable} ${notoArabic.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <MotionProvider>
          <a
            href="#main"
            className="fixed start-4 top-4 z-[100] -translate-y-24 rounded-full bg-primary px-5 py-3 font-semibold text-on-primary transition focus:translate-y-0"
          >
            {dict.a11y.skip}
          </a>
          <Navbar locale={locale} dict={{ nav: dict.nav, a11y: dict.a11y, meta: dict.meta }} />
          <main id="main">{children}</main>
          <Footer locale={locale} dict={dict} email={contactEmail} />
        </MotionProvider>
      </body>
    </html>
  );
}
