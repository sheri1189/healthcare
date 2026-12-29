import type { Dictionary } from "./en";

export const fr: Dictionary = {
  meta: {
    siteName: "Shifora",
    title: "Shifora : des soins qui continuent après la clinique",
    description:
      "Shifora réunit médicaments, rappels, documents et suivi pour les patients et les familles, avec des outils pour les cliniques, les dentistes, les pharmaciens et les étudiants en dentaire. Téléchargement pour Android.",
    tagline: "Des soins qui continuent après la clinique.",
    ogAlt: "Shifora : des soins qui continuent après la clinique",
  },
  a11y: {
    skip: "Aller au contenu",
    openMenu: "Ouvrir le menu",
    closeMenu: "Fermer le menu",
    mainNav: "Navigation principale",
    toLight: "Passer au thème clair",
    toDark: "Passer au thème sombre",
    language: "Langue",
    chooseLanguage: "Choisir la langue",
    previous: "Écran précédent",
    next: "Écran suivant",
    homeLink: "Accueil Shifora",
    draft: "Brouillon",
  },
  nav: {
    how: "Comment ça marche",
    roles: "Pour qui",
    features: "Fonctionnalités",
    screens: "Écrans",
    safety: "Sécurité",
    faq: "FAQ",
    download: "Télécharger",
  },
  hero: {
    eyebrow: "Vos soins, au même endroit, au calme.",
    title: "Des soins qui continuent après la clinique.",
    highlight: "continuent",
    sub: "Shifora réunit médicaments, rappels, documents et suivi pour les patients et les familles, avec des outils pour les cliniques, les dentistes, les pharmaciens et les étudiants en dentaire.",
    download: "Télécharger pour Android",
    comingSoon: "Bientôt disponible",
    how: "Voir comment ça marche",
    note: "Shifora ne remplace pas un médecin.",
    apkNote: "Téléchargement Android direct (APK)",
    chips: [
      "Les rappels fonctionnent hors ligne",
      "Vous confirmez chaque lecture par IA",
      "Six langues",
      "Verrouillage biométrique",
    ],
  },
  how: {
    kicker: "Comment ça marche",
    title: "De l'ordonnance à la prochaine visite",
    sub: "Quatre étapes simples pour que toute la famille reste sur la bonne voie.",
    stepLabel: "Étape",
    steps: [
      {
        title: "Ajoutez vos médicaments",
        text: "Scannez une ordonnance ou saisissez chaque médicament vous-même. Vous vérifiez chaque champ avant l'enregistrement. Shifora ne suggère jamais un médicament ni une dose.",
      },
      {
        title: "Recevez des rappels",
        text: "Définissez des horaires pour chaque membre de la famille. Les rappels de médicaments continuent de fonctionner sans connexion internet.",
      },
      {
        title: "Rendez-vous à la clinique",
        text: "Trouvez une clinique, prenez rendez-vous et suivez votre ticket de file d'attente en direct.",
      },
      {
        title: "Gardez tout ensemble",
        text: "Les documents, les constantes et le suivi après chaque visite restent au même endroit pour toute la famille.",
      },
    ],
  },
  roles: {
    kicker: "Pour qui",
    title: "Une appli, quatre façons de l'utiliser",
    sub: "Choisissez un rôle pour voir ce que Shifora propose.",
    tablist: "Rôles",
    tabs: [
      {
        label: "Patients et familles",
        title: "Un endroit calme pour toute la famille",
        text: "Gardez les médicaments, les documents et les mesures de chaque membre de la famille dans une seule appli, et restez au fait du suivi après chaque visite.",
        points: [
          "Profils familiaux",
          "Rappels de médicaments qui fonctionnent hors ligne",
          "Scan de documents et d'ordonnances. Vous confirmez ce que l'IA a lu",
          "Constantes, carte d'urgence avec code QR et verrouillage biométrique",
        ],
      },
      {
        label: "Cliniques et dentistes",
        title: "Rendez-vous et files d'attente, simplifiés",
        text: "Les outils de clinique s'ouvrent une fois les comptes des médecins et des dentistes vérifiés.",
        points: [
          "Prise de rendez-vous",
          "Ticket de file d'attente en direct",
          "Schéma dentaire",
          "Statistiques",
        ],
      },
      {
        label: "Pharmaciens",
        title: "Une file pour la vérification des ordonnances",
        text: "Les pharmaciens ont leur propre espace dans la même appli.",
        points: ["File de vérification des ordonnances", "Un espace pharmacien dédié"],
      },
      {
        label: "Étudiants en dentaire",
        title: "Apprendre sur des cas supervisés, avec consentement",
        text: "La mise en relation exige un établissement vérifié et un superviseur, et les patients donnent leur accord avant le début des soins.",
        points: [
          "Quotas par département",
          "Carnet de cas",
          "Validation par le superviseur",
          "Mise en relation avec des patients, supervisée et avec consentement",
          "Carnet en PDF",
        ],
      },
    ],
  },
  features: {
    kicker: "Fonctionnalités",
    title: "Conçu autour des vraies routines de soins",
    sub: "Tout ce qui suit est dans l'appli aujourd'hui.",
    tiles: {
      reminders: {
        title: "Rappels de médicaments qui fonctionnent hors ligne",
        text: "Les prises sont programmées sur votre téléphone : les rappels arrivent même sans connexion. Marquez chaque prise comme prise ou passez-la.",
      },
      scan: {
        title: "Scannez documents et ordonnances",
        text: "L'IA lit la page et vous montre ce qu'elle a trouvé. Vous relisez et confirmez chaque détail.",
      },
      family: {
        title: "Profils familiaux",
        text: "Passez d'un membre de la famille à l'autre et gardez séparés les médicaments et dossiers de chacun.",
      },
      vitals: {
        title: "Constantes",
        text: "Enregistrez la tension, la glycémie et le poids.",
      },
      emergency: {
        title: "Carte d'urgence avec QR",
        text: "Les informations essentielles, prêtes à montrer quand il le faut.",
      },
      followup: {
        title: "Suivi après les visites",
        text: "Gardez les prochaines étapes de chaque visite à côté des dossiers.",
      },
      biometric: {
        title: "Verrouillage biométrique",
        text: "Empreinte, visage ou code de l'appareil à l'ouverture de Shifora.",
      },
      clinics: {
        title: "Outils de clinique",
        text: "Prise de rendez-vous, ticket de file d'attente en direct, schéma dentaire et statistiques pour les cliniques et les dentistes.",
      },
      pharmacists: {
        title: "Vérification des ordonnances",
        text: "Une file où les pharmaciens vérifient les ordonnances.",
      },
      community: {
        title: "Communauté",
        text: "Donneurs de sang, alertes et annuaire d'aide.",
      },
      students: {
        title: "Pour les étudiants en dentaire",
        text: "Quotas par département, carnet de cas, validation par le superviseur et carnet en PDF.",
      },
    },
  },
  gallery: {
    kicker: "Dans l'appli",
    title: "Shifora en action",
    sub: "De vrais écrans de l'appli. Faites glisser, touchez un onglet ou utilisez les flèches.",
    tablist: "Écrans de l'appli",
    slides: {
      home: {
        tab: "Accueil",
        title: "La journée d'un coup d'œil",
        text: "Un écran d'accueil apaisant avec des actions rapides pour scanner, les médicaments, les constantes, les dossiers, le ticket et l'urgence.",
        alt: "Écran d'accueil de Shifora avec un message de bienvenue, des actions rapides et les prises du jour",
      },
      medicines: {
        tab: "Médicaments",
        title: "Des prises à cocher",
        text: "Marquez chaque prise comme prise ou passez-la, pour chaque membre de la famille.",
        alt: "Écran des médicaments de Shifora avec les prises du jour et les boutons Pris et Passer",
      },
      "add-medicine": {
        tab: "Ajouter un médicament",
        title: "Vous vérifiez chaque détail",
        text: "Recopiez chaque champ depuis le papier et confirmez-le. Shifora ne suggère jamais un médicament ni une dose.",
        alt: "Formulaire d'ajout de médicament de Shifora avec une case pour confirmer les informations par rapport à l'ordonnance",
      },
      records: {
        tab: "Dossiers",
        title: "Les documents au même endroit",
        text: "Lisez une ordonnance, prenez une photo, ou choisissez une photo ou un PDF. Recherchez par nom ou type.",
        alt: "Écran des dossiers de Shifora avec les options pour lire une ordonnance et ajouter un document",
      },
      clinics: {
        tab: "Cliniques",
        title: "Trouvez une clinique et votre ticket",
        text: "Recherchez par nom, quartier ou ville, ouvrez vos rendez-vous et suivez votre ticket en direct.",
        alt: "Écran des cliniques de Shifora avec les champs de recherche et les boutons Mes rendez-vous et Ticket en direct",
      },
      "settings-language": {
        tab: "Langues",
        title: "Six langues, clair et sombre",
        text: "Anglais, allemand, arabe, français, espagnol et turc. Choisissez un thème clair, sombre ou celui du système.",
        alt: "Réglages de Shifora avec l'apparence et une liste de six langues",
      },
      "settings-features": {
        tab: "Plus",
        title: "Plus, à un geste de distance",
        text: "Le verrouillage biométrique, les constantes, les profils familiaux et d'autres outils se trouvent dans l'onglet Plus.",
        alt: "Réglages de Shifora avec l'interrupteur du verrouillage biométrique et une liste d'outils",
      },
      "settings-roles": {
        tab: "Espaces pro",
        title: "Des espaces pour chaque rôle",
        text: "Les espaces clinique, pharmacien et étudiant sont dans la même appli, à côté des donneurs de sang et de l'annuaire d'aide.",
        alt: "Réglages de Shifora listant l'espace clinique, la sécurité des médicaments, les donneurs de sang, l'annuaire d'aide, l'espace pharmacien et l'espace étudiant",
      },
      "settings-privacy": {
        tab: "Confidentialité",
        title: "Confidentialité et contrôle",
        text: "Vos données, la politique de confidentialité, les conditions et vos choix de consentement sont faciles à trouver.",
        alt: "Réglages de Shifora avec Vos données, politique de confidentialité, conditions d'utilisation et confidentialité et consentements",
      },
    },
  },
  safety: {
    kicker: "Sécurité et confidentialité",
    title: "Vous gardez la main",
    sub: "Shifora est conçu pour vous accompagner, pas pour décider à votre place.",
    cards: [
      {
        title: "Vous contrôlez l'IA",
        text: "Shifora lit les ordonnances et les documents avec l'IA. Vous relisez et confirmez ce qu'elle a lu.",
      },
      {
        title: "Aucun conseil de médicament ni de dose",
        text: "Shifora ne suggère jamais un médicament ni une dose. Vous recopiez les informations de votre ordonnance.",
      },
      {
        title: "Verrouillage biométrique",
        text: "Exigez l'empreinte, le visage ou le code de l'appareil à l'ouverture de Shifora.",
      },
      {
        title: "Professionnels vérifiés",
        text: "Les comptes des médecins et des dentistes sont vérifiés avant l'ouverture des outils de clinique.",
      },
      {
        title: "Consentement pour les soins par des étudiants",
        text: "La mise en relation supervisée se fait avec votre consentement et exige un établissement vérifié et un superviseur.",
      },
      {
        title: "Confidentialité des donneurs",
        text: "Les numéros des donneurs de sang restent masqués tant qu'un donneur n'a pas accepté votre demande.",
      },
    ],
    dataTitle: "Vos données, votre choix",
    dataText:
      "Choisissez ce que Shifora peut faire dans Confidentialité et consentements, et exportez ou supprimez tout depuis les réglages de vos données.",
    disclaimerTitle: "Important",
    disclaimer:
      "Shifora ne remplace pas un médecin. La lecture par IA doit être vérifiée par vous. En cas d'urgence, appelez le numéro d'urgence local.",
  },
  languages: {
    kicker: "Langues",
    title: "Parlez votre langue",
    sub: "Shifora et ce site sont disponibles en six langues, avec une mise en page complète de droite à gauche pour l'arabe.",
    open: "Ouvrir cette page en",
    current: "Langue actuelle",
    rtl: "De droite à gauche",
  },
  download: {
    kicker: "Télécharger",
    title: "Obtenez Shifora pour Android",
    sub: "Installez l'APK directement sur votre téléphone. N'installez que le fichier provenant de ce site.",
    button: "Télécharger l'APK",
    comingSoon: "Bientôt disponible",
    comingSoonText: "Le fichier Android n'est pas encore disponible. Revenez bientôt.",
    versionLabel: "Version",
    sizeLabel: "Taille du fichier",
    platformLabel: "Plateforme",
    platform: "Android",
    qrTitle: "Scannez avec votre téléphone",
    qrText: "Visez le code avec l'appareil photo pour télécharger sur votre téléphone.",
    qrAlt: "Code QR qui ouvre le téléchargement de l'APK Shifora",
    stepsTitle: "Installer sur Android",
    steps: [
      "Téléchargez le fichier APK sur votre téléphone.",
      "Ouvrez le fichier. Si Android le demande, autorisez les installations depuis cette source pour votre navigateur ou votre gestionnaire de fichiers.",
      "Touchez Installer et attendez la fin de l'installation.",
      "Ouvrez Shifora et choisissez votre langue.",
    ],
  },
  faq: {
    kicker: "FAQ",
    title: "Vos questions, nos réponses",
    items: [
      {
        q: "Shifora remplace-t-il mon médecin ?",
        a: "Non. Shifora ne remplace pas un médecin. Il vous aide à suivre vos médicaments, vos documents et vos visites. Suivez toujours les conseils de votre médecin.",
      },
      {
        q: "L'IA choisit-elle mes médicaments ou mes doses ?",
        a: "Non. Shifora ne suggère jamais un médicament ni une dose. L'IA lit uniquement le document que vous scannez, et vous devez vérifier et confirmer ce qu'elle a lu.",
      },
      {
        q: "Les rappels fonctionnent-ils sans internet ?",
        a: "Oui. Les rappels de médicaments fonctionnent hors ligne.",
      },
      {
        q: "Où puis-je télécharger Shifora ?",
        a: "Pour l'instant sous forme d'APK Android depuis ce site. L'appli n'est publiée ni sur Google Play ni sur l'App Store.",
      },
      {
        q: "Comment installer l'APK ?",
        a: "Téléchargez le fichier, ouvrez-le et autorisez l'installation quand Android le demande. Les étapes figurent dans la section Télécharger ci-dessus.",
      },
      {
        q: "Quelles langues sont disponibles ?",
        a: "Anglais, allemand, arabe, français, espagnol et turc. L'arabe utilise une mise en page de droite à gauche.",
      },
      {
        q: "Comment les comptes de clinique, de pharmacien et d'étudiant sont-ils vérifiés ?",
        a: "Les comptes des médecins et des dentistes sont vérifiés avant l'ouverture des outils de clinique. La mise en relation des étudiants exige un établissement vérifié et un superviseur.",
      },
      {
        q: "Comment supprimer mon compte ?",
        a: "Vous pouvez supprimer votre compte dans l'appli ou par e-mail. Les étapes sont sur la page Supprimer le compte.",
      },
      {
        q: "Mes informations sont-elles privées ?",
        a: "Vous choisissez ce que Shifora peut faire dans Confidentialité et consentements, et vous pouvez exporter ou supprimer vos données. Notre politique de confidentialité est actuellement un brouillon en attente de relecture juridique.",
      },
    ],
    moreTitle: "Une autre question ?",
    moreButton: "Écrivez-nous",
  },
  cta: {
    title: "Des soins qui continuent après la clinique.",
    text: "Réunissez médicaments, documents et suivi pour votre famille.",
    contact: "Écrivez-nous",
  },
  footer: {
    blurb: "Des soins qui continuent après la clinique.",
    productTitle: "Produit",
    legalTitle: "Mentions légales",
    contactTitle: "Contact",
    privacy: "Confidentialité",
    terms: "Conditions d'utilisation",
    deleteAccount: "Supprimer le compte",
    disclaimer: "Shifora ne remplace pas un médecin. La lecture par IA doit être vérifiée par vous.",
    rights: "Tous droits réservés.",
    noEmail: "Les coordonnées seront ajoutées prochainement.",
  },
  legal: {
    draft: "Brouillon, en attente de relecture juridique",
    draftNote:
      "Ce texte est un brouillon et n'a pas été relu par un juriste. Il ne constitue pas un avis juridique et peut changer avant la publication.",
    back: "Retour à l'accueil",
    privacy: {
      title: "Politique de confidentialité",
      intro: "Ce brouillon explique simplement comment Shifora traite vos informations.",
      sections: [
        {
          title: "Ce que vous ajoutez",
          body: [
            "Vous pouvez ajouter des profils familiaux, des médicaments, des documents et des ordonnances, des constantes, des rendez-vous et du suivi. Ces informations font fonctionner l'appli pour vous.",
          ],
        },
        {
          title: "Lecture des documents par IA",
          body: [
            "Lorsque vous scannez un document ou une ordonnance, une IA le lit et montre ce qu'elle a trouvé. L'IA peut se tromper : vous devez donc vérifier et confirmer chaque détail vous-même.",
          ],
        },
        {
          title: "Vos choix",
          body: [
            "Vous choisissez ce que Shifora peut faire dans Confidentialité et consentements. Vous pouvez exporter ou supprimer vos données depuis l'appli.",
          ],
        },
        {
          title: "Partage avec les cliniques, les étudiants et les donneurs",
          body: [
            "Les informations ne sont partagées que par les fonctions que vous utilisez, comme la prise de rendez-vous en clinique ou la demande de soins supervisés par des étudiants, qui nécessite votre consentement. Les numéros de téléphone des donneurs de sang restent masqués tant qu'un donneur n'a pas accepté votre demande.",
          ],
        },
        {
          title: "Sécurité",
          body: [
            "Vous pouvez verrouiller l'appli avec votre empreinte, votre visage ou le code de l'appareil. Protégez votre téléphone et les informations de votre compte.",
          ],
        },
        {
          title: "Suppression de votre compte",
          body: [
            "Vous pouvez supprimer votre compte dans l'appli ou par e-mail. Consultez la page Supprimer le compte pour les étapes.",
          ],
        },
        {
          title: "Enfants et familles",
          body: [
            "Les profils familiaux peuvent inclure des enfants. L'adulte qui crée le profil est responsable des informations ajoutées.",
          ],
        },
        {
          title: "À compléter avant la publication",
          body: [
            "Le nom et l'adresse du responsable du traitement, les bases légales, les lieux de stockage, les durées de conservation et vos droits selon la loi locale seront ajoutés après la relecture juridique.",
          ],
        },
      ],
    },
    terms: {
      title: "Conditions d'utilisation",
      intro: "Ce brouillon pose les règles de base pour utiliser Shifora.",
      sections: [
        {
          title: "Pas de conseil médical",
          body: [
            "Shifora ne remplace pas un médecin. Il ne pose pas de diagnostic et ne suggère jamais un médicament ni une dose. Suivez toujours les conseils de votre médecin, de votre dentiste ou de votre pharmacien.",
          ],
        },
        {
          title: "Vous vérifiez les informations",
          body: [
            "La lecture des documents par IA peut être erronée. Vous êtes responsable de vérifier et de confirmer tout ce que vous enregistrez.",
          ],
        },
        {
          title: "Votre compte",
          body: [
            "Gardez vos identifiants confidentiels et prévenez-nous si vous pensez que quelqu'un d'autre a utilisé votre compte.",
          ],
        },
        {
          title: "Comptes professionnels",
          body: [
            "Les comptes des médecins et des dentistes sont vérifiés avant l'ouverture des outils de clinique. La mise en relation des étudiants exige un établissement vérifié et un superviseur, et les patients doivent y consentir.",
          ],
        },
        {
          title: "Fonctions communautaires",
          body: [
            "Utilisez les fonctions de donneurs de sang, d'alertes et d'annuaire d'aide avec honnêteté et respect. N'utilisez pas à mauvais escient les coordonnées d'autrui.",
          ],
        },
        {
          title: "Urgences",
          body: [
            "Shifora n'est pas un service d'urgence. En cas d'urgence, appelez le numéro d'urgence local.",
          ],
        },
        {
          title: "Modifications et fin d'utilisation",
          body: [
            "Ces conditions peuvent changer. Vous pouvez cesser d'utiliser Shifora et supprimer votre compte à tout moment.",
          ],
        },
        {
          title: "À compléter avant la publication",
          body: [
            "Les informations sur l'éditeur, la responsabilité, le droit applicable et les règles de règlement des litiges seront ajoutées après la relecture juridique.",
          ],
        },
      ],
    },
  },
  deleteAccount: {
    title: "Supprimer votre compte",
    intro: "Vous pouvez supprimer votre compte Shifora quand vous le souhaitez.",
    inAppTitle: "Dans l'appli",
    inAppSteps: [
      "Ouvrez Shifora et allez dans l'onglet Plus.",
      "Ouvrez Vos données.",
      "Choisissez l'option pour tout supprimer et confirmez.",
    ],
    emailTitle: "Par e-mail",
    emailText:
      "Si vous ne pouvez pas ouvrir l'appli, écrivez-nous depuis l'adresse e-mail de votre compte et demandez-nous de le supprimer.",
    emailButton: "Nous écrire",
    emailSubject: "Supprimer mon compte Shifora",
    noEmail: "Les coordonnées seront ajoutées prochainement.",
    note: "La suppression de votre compte efface les informations que vous avez ajoutées. Exportez d'abord ce dont vous avez besoin.",
  },
};
