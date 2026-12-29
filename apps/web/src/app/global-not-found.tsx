import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { NotFoundView } from "@/components/NotFoundView";

const figtree = localFont({
  src: "../fonts/figtree.woff2",
  variable: "--font-figtree",
  weight: "400 800",
  display: "swap",
});

const fraunces = localFont({
  src: "../fonts/fraunces.woff2",
  variable: "--font-fraunces",
  weight: "400 700",
  display: "swap",
});

const notoArabic = localFont({
  src: "../fonts/noto-sans-arabic.woff2",
  variable: "--font-noto-arabic",
  weight: "400 700",
  display: "swap",
  preload: false,
});

const themeScript = `(function(){try{var t=localStorage.getItem('shifora-theme');var d=t!=='light';document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export const metadata: Metadata = {
  title: "Page not found | Shifora",
  description: "The page you are looking for does not exist.",
};

export default function GlobalNotFound() {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${figtree.variable} ${fraunces.variable} ${notoArabic.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <NotFoundView />
      </body>
    </html>
  );
}
