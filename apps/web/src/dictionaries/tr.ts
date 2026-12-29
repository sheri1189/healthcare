import type { Dictionary } from "./en";

export const tr: Dictionary = {
  meta: {
    siteName: "Shifora",
    title: "Shifora: Klinikten sonra da süren bakım",
    description:
      "Shifora; ilaçları, hatırlatmaları, belgeleri ve takibi hastalar ve aileler için bir araya getirir. Klinikler, diş hekimleri, eczacılar ve diş hekimliği öğrencileri için araçlar sunar. Android için indirin.",
    tagline: "Klinikten sonra da süren bakım.",
    ogAlt: "Shifora: Klinikten sonra da süren bakım",
  },
  a11y: {
    skip: "İçeriğe geç",
    openMenu: "Menüyü aç",
    closeMenu: "Menüyü kapat",
    mainNav: "Ana gezinme",
    toLight: "Açık temaya geç",
    toDark: "Koyu temaya geç",
    language: "Dil",
    chooseLanguage: "Dil seç",
    previous: "Önceki ekran",
    next: "Sonraki ekran",
    homeLink: "Shifora ana sayfa",
    draft: "Taslak",
  },
  nav: {
    how: "Nasıl çalışır",
    roles: "Kimler için",
    features: "Özellikler",
    screens: "Ekranlar",
    safety: "Güvenlik",
    faq: "SSS",
    download: "İndir",
  },
  hero: {
    eyebrow: "Sağlık bakımınız, sakin tek bir yerde.",
    title: "Klinikten sonra da süren bakım.",
    highlight: "süren",
    sub: "Shifora; ilaçları, hatırlatmaları, belgeleri ve takibi hastalar ve aileler için bir araya getirir. Klinikler, diş hekimleri, eczacılar ve diş hekimliği öğrencileri için araçlar sunar.",
    download: "Android için indir",
    comingSoon: "Çok yakında",
    how: "Nasıl çalıştığını gör",
    note: "Shifora doktorun yerini tutmaz.",
    apkNote: "Doğrudan Android indirmesi (APK)",
    chips: [
      "Hatırlatmalar çevrimdışı çalışır",
      "Yapay zekâ okumasını siz onaylarsınız",
      "Altı dil",
      "Biyometrik kilit",
    ],
  },
  how: {
    kicker: "Nasıl çalışır",
    title: "Reçeteden bir sonraki ziyarete",
    sub: "Tüm ailenin yolunda kalması için dört basit adım.",
    stepLabel: "Adım",
    steps: [
      {
        title: "İlaçlarınızı ekleyin",
        text: "Bir reçeteyi tarayın ya da her ilacı kendiniz girin. Kaydetmeden önce her alanı siz kontrol edersiniz. Shifora hiçbir zaman bir ilaç ya da doz önermez.",
      },
      {
        title: "Hatırlatma alın",
        text: "Her aile üyesi için saatleri ayarlayın. İlaç hatırlatmaları internet bağlantısı olmadan da çalışır.",
      },
      {
        title: "Kliniğe gidin",
        text: "Bir klinik bulun, randevu alın ve canlı sıra numaranızı takip edin.",
      },
      {
        title: "Her şeyi bir arada tutun",
        text: "Belgeler, yaşam bulguları ve her ziyaretten sonraki takip, tüm aile için tek bir yerde kalır.",
      },
    ],
  },
  roles: {
    kicker: "Kimler için",
    title: "Tek uygulama, dört kullanım",
    sub: "Shifora'nın sunduklarını görmek için bir rol seçin.",
    tablist: "Roller",
    tabs: [
      {
        label: "Hastalar ve aileler",
        title: "Tüm aile için sakin bir yer",
        text: "Her aile üyesinin ilaçlarını, belgelerini ve ölçümlerini tek uygulamada tutun, her ziyaretten sonra takibi aksatmayın.",
        points: [
          "Aile profilleri",
          "Çevrimdışı çalışan ilaç hatırlatmaları",
          "Belge ve reçete tarama. Yapay zekânın okuduğunu siz onaylarsınız",
          "Yaşam bulguları, QR kodlu acil durum kartı ve biyometrik kilit",
        ],
      },
      {
        label: "Klinikler ve diş hekimleri",
        title: "Randevular ve sıralar, daha kolay",
        text: "Klinik araçları, doktor ve diş hekimi hesapları doğrulandıktan sonra açılır.",
        points: [
          "Randevu alma",
          "Canlı sıra numarası",
          "Diş şeması",
          "Analizler",
        ],
      },
      {
        label: "Eczacılar",
        title: "Reçete doğrulama için bir sıra",
        text: "Eczacıların aynı uygulamada kendilerine ait bir alanı vardır.",
        points: ["Reçete doğrulama sırası", "Eczacıya özel bir alan"],
      },
      {
        label: "Diş hekimliği öğrencileri",
        title: "Denetimli vakalarla, onayla öğrenin",
        text: "Eşleştirme için doğrulanmış bir okul ve bir danışman gerekir. Hastalar bakım başlamadan önce onay verir.",
        points: [
          "Bölüm kotaları",
          "Vaka defteri",
          "Danışman onayı",
          "Denetimli, onaylı hasta eşleştirme",
          "PDF olarak defter",
        ],
      },
    ],
  },
  features: {
    kicker: "Özellikler",
    title: "Gerçek bakım rutinleri için tasarlandı",
    sub: "Aşağıdakilerin hepsi bugün uygulamada var.",
    tiles: {
      reminders: {
        title: "Çevrimdışı çalışan ilaç hatırlatmaları",
        text: "Dozlar telefonunuzda planlanır, bu yüzden bağlantı olmasa da hatırlatmalar gelir. Her dozu alındı olarak işaretleyin ya da atlayın.",
      },
      scan: {
        title: "Belge ve reçete tarama",
        text: "Yapay zekâ sayfayı okur ve bulduklarını size gösterir. Her ayrıntıyı siz gözden geçirip onaylarsınız.",
      },
      family: {
        title: "Aile profilleri",
        text: "Aile üyeleri arasında geçiş yapın, herkesin ilaçlarını ve kayıtlarını ayrı tutun.",
      },
      vitals: {
        title: "Yaşam bulguları",
        text: "Tansiyon, şeker ve kilo kaydedin.",
      },
      emergency: {
        title: "QR kodlu acil durum kartı",
        text: "Önemli bilgiler, gerektiğinde göstermeye hazır.",
      },
      followup: {
        title: "Ziyaret sonrası takip",
        text: "Her ziyaretin sonraki adımlarını kayıtlarınızın yanında tutun.",
      },
      biometric: {
        title: "Biyometrik kilit",
        text: "Shifora'yı açarken parmak izi, yüz ya da cihaz şifresi.",
      },
      clinics: {
        title: "Klinik araçları",
        text: "Klinikler ve diş hekimleri için randevu alma, canlı sıra numarası, diş şeması ve analizler.",
      },
      pharmacists: {
        title: "Reçete doğrulama",
        text: "Eczacıların reçeteleri doğruladığı bir sıra.",
      },
      community: {
        title: "Topluluk",
        text: "Kan bağışçıları, uyarılar ve yardım rehberi.",
      },
      students: {
        title: "Diş hekimliği öğrencileri için",
        text: "Bölüm kotaları, vaka defteri, danışman onayı ve PDF olarak defter.",
      },
    },
  },
  gallery: {
    kicker: "Uygulamanın içinde",
    title: "Shifora iş başında",
    sub: "Uygulamadan gerçek ekranlar. Kaydırın, bir sekmeye dokunun ya da oklarla gezinin.",
    tablist: "Uygulama ekranları",
    slides: {
      home: {
        tab: "Ana sayfa",
        title: "Gün bir bakışta",
        text: "Tarama, ilaçlar, yaşam bulguları, kayıtlar, sıra numarası ve acil durum için hızlı eylemleri olan sakin bir ana ekran.",
        alt: "Shifora ana ekranı: karşılama, hızlı eylemler ve bugünkü dozlar",
      },
      medicines: {
        tab: "İlaçlar",
        title: "İşaretlenecek dozlar",
        text: "Her aile üyesi için her dozu alındı olarak işaretleyin ya da atlayın.",
        alt: "Shifora ilaç ekranı: bugünkü dozlar ile Alındı ve Atla düğmeleri",
      },
      "add-medicine": {
        tab: "İlaç ekle",
        title: "Her ayrıntıyı siz kontrol edersiniz",
        text: "Her alanı kâğıttan kopyalayın ve onaylayın. Shifora hiçbir zaman bir ilaç ya da doz önermez.",
        alt: "Shifora ilaç ekleme formu: bilgileri reçeteyle karşılaştırıp onaylamak için bir onay kutusu",
      },
      records: {
        tab: "Kayıtlar",
        title: "Belgeler tek yerde",
        text: "Bir reçeteyi okutun, fotoğraf çekin ya da bir fotoğraf veya PDF seçin. Ada veya türe göre arayın.",
        alt: "Shifora kayıtlar ekranı: reçete okutma ve belge ekleme seçenekleri",
      },
      clinics: {
        tab: "Klinikler",
        title: "Klinik ve sıra numarası bulun",
        text: "Ada, semte ya da şehre göre arayın, randevularınızı açın ve canlı sıra numaranızı takip edin.",
        alt: "Shifora klinikler ekranı: arama alanları ile Randevularım ve Canlı sıra düğmeleri",
      },
      "settings-language": {
        tab: "Diller",
        title: "Altı dil, açık ve koyu tema",
        text: "İngilizce, Almanca, Arapça, Fransızca, İspanyolca ve Türkçe. Açık, koyu ya da sistem temasını seçin.",
        alt: "Shifora ayarları: görünüm ve altı dillik bir liste",
      },
      "settings-features": {
        tab: "Daha fazla",
        title: "Daha fazlası, bir dokunuş uzakta",
        text: "Biyometrik kilit, yaşam bulguları, aile profilleri ve diğer araçlar Daha fazla sekmesinde.",
        alt: "Shifora ayarları: biyometrik kilit anahtarı ve araç listesi",
      },
      "settings-roles": {
        tab: "Alanlar",
        title: "Her rol için alanlar",
        text: "Klinik, eczacı ve öğrenci alanları aynı uygulamada, kan bağışçıları ve yardım rehberinin yanında.",
        alt: "Shifora ayarları: klinik alanı, ilaç güvenliği, kan bağışçıları, yardım rehberi, eczacı alanı ve öğrenci alanı",
      },
      "settings-privacy": {
        tab: "Gizlilik",
        title: "Gizlilik ve kontrol",
        text: "Verileriniz, gizlilik politikası, kullanım koşulları ve onaylarınız kolayca bulunur.",
        alt: "Shifora ayarları: Verileriniz, gizlilik politikası, kullanım koşulları ve gizlilik ve onaylar",
      },
    },
  },
  safety: {
    kicker: "Güvenlik ve gizlilik",
    title: "Kontrol sizde",
    sub: "Shifora size destek olmak için tasarlandı, sizin yerinize karar vermek için değil.",
    cards: [
      {
        title: "Yapay zekâyı siz kontrol edersiniz",
        text: "Shifora reçeteleri ve belgeleri yapay zekâ ile okur. Okuduğunu siz gözden geçirip onaylarsınız.",
      },
      {
        title: "İlaç ya da doz tavsiyesi yok",
        text: "Shifora hiçbir zaman bir ilaç ya da doz önermez. Bilgileri reçetenizden siz kopyalarsınız.",
      },
      {
        title: "Biyometrik kilit",
        text: "Shifora'yı açarken parmak izi, yüz ya da cihaz şifresi isteyin.",
      },
      {
        title: "Doğrulanmış uzmanlar",
        text: "Doktor ve diş hekimi hesapları, klinik araçları açılmadan önce doğrulanır.",
      },
      {
        title: "Öğrenci bakımında onay",
        text: "Denetimli hasta eşleştirme sizin onayınızla çalışır ve doğrulanmış bir okul ile bir danışman gerektirir.",
      },
      {
        title: "Bağışçı gizliliği",
        text: "Kan bağışçılarının numaraları, bir bağışçı isteğinizi kabul edene kadar gizli kalır.",
      },
    ],
    dataTitle: "Verileriniz, kararınız",
    dataText:
      "Shifora'nın neler yapabileceğini Gizlilik ve onaylar bölümünden seçin, her şeyi veri ayarlarından dışa aktarın ya da silin.",
    disclaimerTitle: "Önemli",
    disclaimer:
      "Shifora doktorun yerini tutmaz. Yapay zekâ okumasını sizin kontrol etmeniz gerekir. Acil durumda yerel acil durum numarasını arayın.",
  },
  languages: {
    kicker: "Diller",
    title: "Kendi dilinizi konuşun",
    sub: "Shifora ve bu site altı dilde sunulur, Arapça için tam sağdan sola düzen vardır.",
    open: "Bu sayfayı şu dilde aç:",
    current: "Geçerli dil",
    rtl: "Sağdan sola",
  },
  download: {
    kicker: "İndir",
    title: "Shifora'yı Android için edinin",
    sub: "APK'yı doğrudan telefonunuza kurun. Yalnızca bu web sitesinden indirdiğiniz dosyayı kurun.",
    button: "APK'yı indir",
    comingSoon: "Çok yakında",
    comingSoonText: "Android dosyası henüz hazır değil. Lütfen yakında tekrar bakın.",
    versionLabel: "Sürüm",
    sizeLabel: "Dosya boyutu",
    platformLabel: "Platform",
    platform: "Android",
    qrTitle: "Telefonunuzla tarayın",
    qrText: "Dosyayı telefonunuza indirmek için kamerayı koda doğrultun.",
    qrAlt: "Shifora APK indirmesini açan QR kodu",
    stepsTitle: "Android'e kurulum",
    steps: [
      "APK dosyasını telefonunuza indirin.",
      "Dosyayı açın. Android sorarsa, tarayıcınız ya da dosya yöneticiniz için bu kaynaktan kuruluma izin verin.",
      "Yükle'ye dokunun ve bitmesini bekleyin.",
      "Shifora'yı açın ve dilinizi seçin.",
    ],
  },
  faq: {
    kicker: "SSS",
    title: "Sorularınız, yanıtlar",
    items: [
      {
        q: "Shifora doktorumun yerini tutar mı?",
        a: "Hayır. Shifora doktorun yerini tutmaz. İlaçlarınızı, belgelerinizi ve ziyaretlerinizi takip etmenize yardımcı olur. Her zaman doktorunuzun tavsiyesine uyun.",
      },
      {
        q: "Yapay zekâ ilaçlarımı ya da dozlarımı seçer mi?",
        a: "Hayır. Shifora hiçbir zaman bir ilaç ya da doz önermez. Yapay zekâ yalnızca taradığınız belgeyi okur, okuduğunu da sizin kontrol edip onaylamanız gerekir.",
      },
      {
        q: "Hatırlatmalar internet olmadan çalışır mı?",
        a: "Evet. İlaç hatırlatmaları çevrimdışı çalışır.",
      },
      {
        q: "Shifora'yı nereden indirebilirim?",
        a: "Şimdilik bu web sitesinden Android APK olarak. Uygulama Google Play'de ya da App Store'da yayınlanmış değildir.",
      },
      {
        q: "APK'yı nasıl kurarım?",
        a: "Dosyayı indirin, açın ve Android sorduğunda kuruluma izin verin. Adımlar yukarıdaki İndir bölümünde yer alır.",
      },
      {
        q: "Hangi diller var?",
        a: "İngilizce, Almanca, Arapça, Fransızca, İspanyolca ve Türkçe. Arapça sağdan sola düzen kullanır.",
      },
      {
        q: "Klinik, eczacı ve öğrenci hesapları nasıl doğrulanır?",
        a: "Doktor ve diş hekimi hesapları, klinik araçları açılmadan önce doğrulanır. Öğrenci eşleştirmesi için doğrulanmış bir okul ve bir danışman gerekir.",
      },
      {
        q: "Hesabımı nasıl silerim?",
        a: "Hesabınızı uygulamadan ya da e-postayla silebilirsiniz. Adımlar Hesabı sil sayfasında.",
      },
      {
        q: "Bilgilerim gizli mi?",
        a: "Shifora'nın neler yapabileceğini Gizlilik ve onaylar bölümünden siz seçersiniz, verilerinizi dışa aktarabilir ya da silebilirsiniz. Gizlilik politikamız şu an hukuki incelemeyi bekleyen bir taslaktır.",
      },
    ],
    moreTitle: "Başka bir sorunuz mu var?",
    moreButton: "Bize yazın",
  },
  cta: {
    title: "Klinikten sonra da süren bakım.",
    text: "Ailenizin ilaçlarını, belgelerini ve takibini bir araya getirin.",
    contact: "Bize yazın",
  },
  footer: {
    blurb: "Klinikten sonra da süren bakım.",
    productTitle: "Ürün",
    legalTitle: "Yasal",
    contactTitle: "İletişim",
    privacy: "Gizlilik",
    terms: "Kullanım koşulları",
    deleteAccount: "Hesabı sil",
    disclaimer: "Shifora doktorun yerini tutmaz. Yapay zekâ okumasını sizin kontrol etmeniz gerekir.",
    rights: "Tüm hakları saklıdır.",
    noEmail: "İletişim bilgileri yakında eklenecek.",
  },
  legal: {
    draft: "Taslak, hukuki inceleme bekleniyor",
    draftNote:
      "Bu metin bir taslaktır ve bir avukat tarafından incelenmemiştir. Hukuki tavsiye değildir ve yayından önce değişebilir.",
    back: "Ana sayfaya dön",
    privacy: {
      title: "Gizlilik politikası",
      intro: "Bu taslak, Shifora'nın bilgilerinizi nasıl ele aldığını sade bir dille anlatır.",
      sections: [
        {
          title: "Eklediğiniz bilgiler",
          body: [
            "Aile profilleri, ilaçlar, belgeler ve reçeteler, yaşam bulguları, randevular ve takip bilgileri ekleyebilirsiniz. Bu bilgiler uygulamanın sizin için çalışmasını sağlar.",
          ],
        },
        {
          title: "Belgelerin yapay zekâ ile okunması",
          body: [
            "Bir belgeyi ya da reçeteyi taradığınızda bir yapay zekâ onu okur ve bulduklarını gösterir. Yapay zekâ hata yapabilir, bu yüzden her ayrıntıyı kendiniz kontrol edip onaylamalısınız.",
          ],
        },
        {
          title: "Seçimleriniz",
          body: [
            "Shifora'nın neler yapabileceğini Gizlilik ve onaylar bölümünden seçersiniz. Verilerinizi uygulama içinden dışa aktarabilir ya da silebilirsiniz.",
          ],
        },
        {
          title: "Kliniklerle, öğrencilerle ve bağışçılarla paylaşım",
          body: [
            "Bilgiler yalnızca kullandığınız özellikler aracılığıyla paylaşılır; örneğin bir klinikte randevu almak ya da onayınızı gerektiren, öğrenciler tarafından denetimli bakım istemek gibi. Kan bağışçılarının telefon numaraları, bir bağışçı isteğinizi kabul edene kadar gizli kalır.",
          ],
        },
        {
          title: "Güvenlik",
          body: [
            "Uygulamayı parmak izi, yüz ya da cihaz şifresi ile kilitleyebilirsiniz. Telefonunuzu ve hesap bilgilerinizi güvende tutun.",
          ],
        },
        {
          title: "Hesabınızı silme",
          body: [
            "Hesabınızı uygulamadan ya da e-postayla silebilirsiniz. Adımlar için Hesabı sil sayfasına bakın.",
          ],
        },
        {
          title: "Çocuklar ve aileler",
          body: [
            "Aile profilleri çocukları içerebilir. Profili oluşturan yetişkin, eklenen bilgilerden sorumludur.",
          ],
        },
        {
          title: "Yayından önce tamamlanacaklar",
          body: [
            "Veri sorumlusunun adı ve adresi, hukuki dayanaklar, saklama yerleri, saklama süreleri ve yerel hukuka göre haklarınız, hukuki incelemeden sonra eklenecektir.",
          ],
        },
      ],
    },
    terms: {
      title: "Kullanım koşulları",
      intro: "Bu taslak, Shifora'yı kullanmak için temel kuralları belirler.",
      sections: [
        {
          title: "Tıbbi tavsiye değildir",
          body: [
            "Shifora doktorun yerini tutmaz. Teşhis koymaz ve hiçbir zaman bir ilaç ya da doz önermez. Her zaman doktorunuzun, diş hekiminizin ya da eczacınızın tavsiyesine uyun.",
          ],
        },
        {
          title: "Bilgileri siz kontrol edersiniz",
          body: [
            "Belgelerin yapay zekâ ile okunması yanlış olabilir. Kaydettiğiniz her şeyi kontrol etmek ve onaylamak sizin sorumluluğunuzdadır.",
          ],
        },
        {
          title: "Hesabınız",
          body: [
            "Giriş bilgilerinizi gizli tutun ve hesabınızı başkasının kullandığını düşünüyorsanız bize bildirin.",
          ],
        },
        {
          title: "Uzman hesapları",
          body: [
            "Doktor ve diş hekimi hesapları, klinik araçları açılmadan önce doğrulanır. Öğrenci eşleştirmesi için doğrulanmış bir okul ve bir danışman gerekir, hastaların da onay vermesi şarttır.",
          ],
        },
        {
          title: "Topluluk özellikleri",
          body: [
            "Kan bağışçısı, uyarı ve yardım rehberi özelliklerini dürüstçe ve saygıyla kullanın. Başkalarının iletişim bilgilerini kötüye kullanmayın.",
          ],
        },
        {
          title: "Acil durumlar",
          body: [
            "Shifora bir acil durum hizmeti değildir. Acil durumda yerel acil durum numarasını arayın.",
          ],
        },
        {
          title: "Değişiklikler ve kullanımı bırakma",
          body: [
            "Bu koşullar değişebilir. Shifora'yı istediğiniz zaman kullanmayı bırakabilir ve hesabınızı silebilirsiniz.",
          ],
        },
        {
          title: "Yayından önce tamamlanacaklar",
          body: [
            "Hizmet sağlayıcı bilgileri, sorumluluk, geçerli hukuk ve uyuşmazlık kuralları, hukuki incelemeden sonra eklenecektir.",
          ],
        },
      ],
    },
  },
  deleteAccount: {
    title: "Hesabınızı silin",
    intro: "Shifora hesabınızı istediğiniz zaman silebilirsiniz.",
    inAppTitle: "Uygulamada",
    inAppSteps: [
      "Shifora'yı açın ve Daha fazla sekmesine gidin.",
      "Verileriniz'i açın.",
      "Her şeyi silme seçeneğini seçin ve onaylayın.",
    ],
    emailTitle: "E-postayla",
    emailText:
      "Uygulamayı açamıyorsanız, hesabınızın e-posta adresinden bize yazın ve silmemizi isteyin.",
    emailButton: "E-posta gönder",
    emailSubject: "Shifora hesabımı sil",
    noEmail: "İletişim bilgileri yakında eklenecek.",
    note: "Hesabınızı silmek, eklediğiniz bilgileri kaldırır. Önce ihtiyacınız olanları dışa aktarın.",
  },
};
