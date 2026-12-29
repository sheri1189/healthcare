import type { Locale } from "@/lib/i18n";

export type BlogUi = {
  nav: string;
  kicker: string;
  title: string;
  sub: string;
  englishOnly: string;
  minRead: string;
  readPost: string;
  back: string;
  published: string;
  by: string;
  author: string;
  note: string;
  ctaTitle: string;
  ctaText: string;
  ctaButton: string;
  more: string;
};

export const blogUi: Record<Locale, BlogUi> = {
  en: {
    nav: "Blog",
    kicker: "Blog",
    title: "Notes on everyday care",
    sub: "Practical reading for patients and families. Organisation tips, not medical advice.",
    englishOnly: "Articles are currently available in English only.",
    minRead: "{n} min read",
    readPost: "Read article",
    back: "All articles",
    published: "Published",
    by: "By",
    author: "The Shifora team",
    note: "This article is general information about staying organised. It is not medical advice. Shifora does not replace a doctor, so follow the advice of your doctor, dentist or pharmacist.",
    ctaTitle: "Keep your family's care in one place",
    ctaText: "Medicines, reminders, documents and follow-up in one calm app.",
    ctaButton: "See how Shifora works",
    more: "More articles",
  },
  de: {
    nav: "Blog",
    kicker: "Blog",
    title: "Notizen zum Versorgungsalltag",
    sub: "Praktische Lektüre für Patienten und Familien. Tipps zur Organisation, keine medizinische Beratung.",
    englishOnly: "Die Artikel sind derzeit nur auf Englisch verfügbar.",
    minRead: "{n} Min. Lesezeit",
    readPost: "Artikel lesen",
    back: "Alle Artikel",
    published: "Veröffentlicht",
    by: "Von",
    author: "Das Shifora-Team",
    note: "Dieser Artikel enthält allgemeine Informationen zur Organisation. Er ist keine medizinische Beratung. Shifora ersetzt keinen Arzt, befolge also den Rat deines Arztes, Zahnarztes oder Apothekers.",
    ctaTitle: "Die Versorgung deiner Familie an einem Ort",
    ctaText: "Medikamente, Erinnerungen, Dokumente und Nachsorge in einer ruhigen App.",
    ctaButton: "So funktioniert Shifora",
    more: "Weitere Artikel",
  },
  ar: {
    nav: "المدونة",
    kicker: "المدونة",
    title: "ملاحظات عن الرعاية اليومية",
    sub: "قراءات عملية للمرضى والعائلات. نصائح للتنظيم وليست نصيحة طبية.",
    englishOnly: "المقالات متاحة حاليًا بالإنجليزية فقط.",
    minRead: "القراءة: {n} د",
    readPost: "اقرأ المقال",
    back: "كل المقالات",
    published: "نُشر",
    by: "بقلم",
    author: "فريق شيفورا",
    note: "هذا المقال معلومات عامة عن التنظيم وليس نصيحة طبية. شيفورا لا يحل محل الطبيب، لذا اتبع نصيحة طبيبك أو طبيب أسنانك أو الصيدلي.",
    ctaTitle: "أبقِ رعاية عائلتك في مكان واحد",
    ctaText: "الأدوية والتذكيرات والمستندات والمتابعة في تطبيق واحد هادئ.",
    ctaButton: "شاهد كيف يعمل شيفورا",
    more: "مقالات أخرى",
  },
  fr: {
    nav: "Blog",
    kicker: "Blog",
    title: "Notes sur les soins au quotidien",
    sub: "Des lectures pratiques pour les patients et les familles. Des conseils d'organisation, pas des conseils médicaux.",
    englishOnly: "Les articles sont pour l'instant disponibles en anglais uniquement.",
    minRead: "{n} min de lecture",
    readPost: "Lire l'article",
    back: "Tous les articles",
    published: "Publié le",
    by: "Par",
    author: "L'équipe Shifora",
    note: "Cet article donne des informations générales sur l'organisation. Ce n'est pas un avis médical. Shifora ne remplace pas un médecin : suivez les conseils de votre médecin, dentiste ou pharmacien.",
    ctaTitle: "Gardez les soins de votre famille au même endroit",
    ctaText: "Médicaments, rappels, documents et suivi dans une appli apaisante.",
    ctaButton: "Voir comment fonctionne Shifora",
    more: "Autres articles",
  },
  es: {
    nav: "Blog",
    kicker: "Blog",
    title: "Notas sobre el cuidado diario",
    sub: "Lecturas prácticas para pacientes y familias. Consejos de organización, no consejos médicos.",
    englishOnly: "Por ahora, los artículos solo están disponibles en inglés.",
    minRead: "{n} min de lectura",
    readPost: "Leer el artículo",
    back: "Todos los artículos",
    published: "Publicado",
    by: "Por",
    author: "El equipo de Shifora",
    note: "Este artículo ofrece información general sobre cómo organizarse. No es un consejo médico. Shifora no sustituye a un médico, así que sigue las indicaciones de tu médico, dentista o farmacéutico.",
    ctaTitle: "Mantén el cuidado de tu familia en un solo lugar",
    ctaText: "Medicamentos, recordatorios, documentos y seguimiento en una app tranquila.",
    ctaButton: "Ver cómo funciona Shifora",
    more: "Más artículos",
  },
  tr: {
    nav: "Blog",
    kicker: "Blog",
    title: "Günlük bakım üzerine notlar",
    sub: "Hastalar ve aileler için pratik okumalar. Düzen önerileri, tıbbi tavsiye değil.",
    englishOnly: "Makaleler şu anda yalnızca İngilizce olarak sunuluyor.",
    minRead: "{n} dk okuma",
    readPost: "Makaleyi oku",
    back: "Tüm makaleler",
    published: "Yayın tarihi",
    by: "Yazan",
    author: "Shifora ekibi",
    note: "Bu makale düzenli kalmaya dair genel bilgidir. Tıbbi tavsiye değildir. Shifora doktorun yerini tutmaz, bu yüzden doktorunuzun, diş hekiminizin ya da eczacınızın tavsiyesine uyun.",
    ctaTitle: "Ailenizin bakımını tek yerde tutun",
    ctaText: "İlaçlar, hatırlatmalar, belgeler ve takip, sakin tek bir uygulamada.",
    ctaButton: "Shifora nasıl çalışır?",
    more: "Diğer makaleler",
  },
};
