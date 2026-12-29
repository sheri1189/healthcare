import type { Locale } from "@/lib/i18n";

export const notFoundStrings: Record<Locale, { title: string; text: string; home: string }> = {
  en: {
    title: "Page not found",
    text: "The page you are looking for does not exist or has moved.",
    home: "Back to home",
  },
  de: {
    title: "Seite nicht gefunden",
    text: "Die gesuchte Seite existiert nicht oder wurde verschoben.",
    home: "Zur Startseite",
  },
  ar: {
    title: "الصفحة غير موجودة",
    text: "الصفحة التي تبحث عنها غير موجودة أو تم نقلها.",
    home: "العودة إلى الرئيسية",
  },
  fr: {
    title: "Page introuvable",
    text: "La page que vous cherchez n'existe pas ou a été déplacée.",
    home: "Retour à l'accueil",
  },
  es: {
    title: "Página no encontrada",
    text: "La página que buscas no existe o se ha movido.",
    home: "Volver al inicio",
  },
  tr: {
    title: "Sayfa bulunamadı",
    text: "Aradığınız sayfa mevcut değil veya taşınmış.",
    home: "Ana sayfaya dön",
  },
};
