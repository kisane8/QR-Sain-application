export type Language =
  | 'fr'
  | 'en'
  | 'es'
  | 'de'
  | 'it'
  | 'pt'
  | 'nl'
  | 'ar'
  | 'tr'
  | 'zh'
  | 'ja'
  | 'hi'
  | 'km'
  | 'ko'
  | 'vi'
  | 'th'
  | 'id'
  | 'ms'
  | 'bn'
  | 'ur'
  | 'ru'
  | 'uk'
  | 'pl'
  | 'sw';

export type LanguagePreference = 'auto' | Language;
export type ThemeMode = 'auto' | 'light' | 'dark';

export interface LanguageMeta {
  code: Language;
  nativeName: string;
  shortCode: string;
  dir: 'ltr' | 'rtl';
  intlLocale: string;
}

export const SUPPORTED_LANGUAGES: LanguageMeta[] = [
  { code: 'fr', nativeName: 'Français', shortCode: 'FR', dir: 'ltr', intlLocale: 'fr-FR' },
  { code: 'en', nativeName: 'English', shortCode: 'EN', dir: 'ltr', intlLocale: 'en-US' },
  { code: 'es', nativeName: 'Español', shortCode: 'ES', dir: 'ltr', intlLocale: 'es-ES' },
  { code: 'de', nativeName: 'Deutsch', shortCode: 'DE', dir: 'ltr', intlLocale: 'de-DE' },
  { code: 'it', nativeName: 'Italiano', shortCode: 'IT', dir: 'ltr', intlLocale: 'it-IT' },
  { code: 'pt', nativeName: 'Português', shortCode: 'PT', dir: 'ltr', intlLocale: 'pt-BR' },
  { code: 'nl', nativeName: 'Nederlands', shortCode: 'NL', dir: 'ltr', intlLocale: 'nl-NL' },
  { code: 'pl', nativeName: 'Polski', shortCode: 'PL', dir: 'ltr', intlLocale: 'pl-PL' },
  { code: 'uk', nativeName: 'Українська', shortCode: 'UK', dir: 'ltr', intlLocale: 'uk-UA' },
  { code: 'ru', nativeName: 'Русский', shortCode: 'RU', dir: 'ltr', intlLocale: 'ru-RU' },
  { code: 'tr', nativeName: 'Türkçe', shortCode: 'TR', dir: 'ltr', intlLocale: 'tr-TR' },
  { code: 'ar', nativeName: 'العربية', shortCode: 'AR', dir: 'rtl', intlLocale: 'ar-SA' },
  { code: 'ur', nativeName: 'اردو', shortCode: 'UR', dir: 'rtl', intlLocale: 'ur-PK' },
  { code: 'hi', nativeName: 'हिन्दी', shortCode: 'HI', dir: 'ltr', intlLocale: 'hi-IN' },
  { code: 'bn', nativeName: 'বাংলা', shortCode: 'BN', dir: 'ltr', intlLocale: 'bn-BD' },
  { code: 'km', nativeName: 'ភាសាខ្មែរ', shortCode: 'KM', dir: 'ltr', intlLocale: 'km-KH' },
  { code: 'th', nativeName: 'ไทย', shortCode: 'TH', dir: 'ltr', intlLocale: 'th-TH' },
  { code: 'vi', nativeName: 'Tiếng Việt', shortCode: 'VI', dir: 'ltr', intlLocale: 'vi-VN' },
  { code: 'id', nativeName: 'Bahasa Indonesia', shortCode: 'ID', dir: 'ltr', intlLocale: 'id-ID' },
  { code: 'ms', nativeName: 'Bahasa Melayu', shortCode: 'MS', dir: 'ltr', intlLocale: 'ms-MY' },
  { code: 'zh', nativeName: '中文', shortCode: 'ZH', dir: 'ltr', intlLocale: 'zh-CN' },
  { code: 'ja', nativeName: '日本語', shortCode: 'JA', dir: 'ltr', intlLocale: 'ja-JP' },
  { code: 'ko', nativeName: '한국어', shortCode: 'KO', dir: 'ltr', intlLocale: 'ko-KR' },
  { code: 'sw', nativeName: 'Kiswahili', shortCode: 'SW', dir: 'ltr', intlLocale: 'sw-KE' },
];

export const LANGUAGE_META_MAP: Record<Language, LanguageMeta> = Object.fromEntries(
  SUPPORTED_LANGUAGES.map((item) => [item.code, item])
) as Record<Language, LanguageMeta>;

export function isSupportedLanguage(code: string | null | undefined): code is Language {
  return Boolean(code && code in LANGUAGE_META_MAP);
}

export function detectSystemLanguage(): Language {
  if (typeof navigator === 'undefined') return 'en';
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language];
  for (const raw of candidates) {
    const base = String(raw || '').toLowerCase().split(/[-_]/)[0];
    const normalized = base === 'in' ? 'id' : base;
    if (isSupportedLanguage(normalized)) return normalized;
  }
  return 'en';
}

export interface TranslationBundle {
  nav: {
    scanner: string;
    history: string;
    sources: string;
    newScan: string;
    mainNavLabel: string;
    mobileNavLabel: string;
  };
  toolbar: {
    tagline: string;
    languageLabel: string;
    languageAuto: string;
    autoMode: string;
    darkMode: string;
    lightMode: string;
    themeAria: string;
    readingComfort: string;
    readingComfortAria: string;
  };
  offlineBanner: string;
  pwa: {
    installAndroid: string;
    addToScreen: string;
    modalTitle: string;
    close: string;
    iosStep1: string;
    iosStep2: string;
    understood: string;
  };
  scanner: {
    title: string;
    subtitle: string;
    modeAria: string;
    tabCamera: string;
    tabImage: string;
    tabLink: string;
    cameraPrompt: string;
    cameraDenied: string;
    cameraNotFound: string;
    cameraUnavailable: string;
    cameraGenericError: string;
    retryCamera: string;
    enableCamera: string;
    importImageBtn: string;
    flash: string;
    flashOnLabel: string;
    flashOffLabel: string;
    switchCamera: string;
    switchCameraLabel: string;
    zoomInLabel: string;
    zoomOutLabel: string;
    zoomResetLabel: string;
    stop: string;
    dropTitle: string;
    dropSubtitle: string;
    chooseImage: string;
    invalidFile: string;
    pixelError: string;
    noQrFound: string;
    unreadableImage: string;
    manualLabel: string;
    manualPlaceholder: string;
    analyzeBtn: string;
    samplesHeading: string;
    samplesHint: string;
    scanSuccessBadge: string;
    scanSuccessAnalyzing: string;
    cancelAnalyzeBtn: string;
    samples: {
      safeAmeliTitle: string;
      safeAmeliSub: string;
      phishAmeliTitle: string;
      phishAmeliSub: string;
      wifiTitle: string;
      wifiSub: string;
      scriptTitle: string;
      scriptSub: string;
    };
  };
  report: {
    analyzingBadge: string;
    analyzingTitle: string;
    analyzingDesc: string;
    analyzingPayloadLabel: string;
    analyzingLiveLabel: string;
    cancelAnalyzeBtn: string;
    analyzingSteps: Array<{ label: string; source: string }>;
    errorTitle: string;
    retry: string;
    idleTitle: string;
    idleDesc: string;
    idleSources: string;
    idleSteps: Array<{ code: string; title: string; detail: string }>;
    verdictMalicious: string;
    verdictSuspicious: string;
    verdictSafe: string;
    riskLabel: string;
    rawPayloadLabel: string;
    unknownAge: string;
    daysAge: (n: number) => string;
    monthsAge: (n: number) => string;
    yearsAge: (n: number) => string;
    redirectDetected: (hops: number) => string;
    finalDestination: string;
    wifiNetwork: string;
    wifiSecurity: string;
    wifiHidden: string;
    newScan: string;
    copyText: string;
    copied: string;
    openLink: string;
    openDespiteAlert: string;
    checksHeading: string;
    checksCount: (n: number) => string;
    sourcePrefix: string;
    statusPass: string;
    statusWarn: string;
    statusFail: string;
    statusUnavailable: string;
    modalTitle: string;
    modalClose: string;
    modalDescBefore: string;
    modalDescAfter: string;
    stayProtected: string;
    openAnyway: string;
    listenVerdict: string;
    stopListening: string;
    shareReport?: string;
    reportCopied?: string;
  };
  history: {
    title: string;
    subtitle: (n: number) => string;
    exportCsv: string;
    clearHistory: string;
    deleteItem: (label: string) => string;
    filterAll: (n: number) => string;
    filterMalicious: (n: number) => string;
    filterSuspicious: (n: number) => string;
    filterSafe: (n: number) => string;
    emptyTitle: string;
    emptyDesc: string;
    emptyFilter: string;
    verdictMalicious: string;
    verdictSuspicious: string;
    verdictSafe: string;
    scoreLabel: (score: number) => string;
    csvHeaders: string[];
    csvFilenamePrefix: string;
  };
  sources: {
    title: string;
    subtitle: string;
    androidTitle: string;
    androidDescBefore: string;
    androidDescBold: string;
    androidDescMiddle: string;
    androidDescItalic: string;
    androidDescAfter: string;
    nativeAndroidTitle: string;
    nativeAndroidDesc: string;
    nativeAndroidBtn: string;
    openSourceBtn?: string;
    generatorTitle: string;
    generatorDesc: string;
    generatorAria: string;
    generateBtn: string;
    downloadPng: string;
    generatedAlt: string;
    tapToExpand: string;
    expandAria: string;
    tapOutsideToReturn: string;
    list: Array<{ name: string; role: string; cost: string }>;
  };
  errors: {
    genericAnalysis: string;
    networkAnalysis: string;
  };
  about: {
    buttonLabel: string;
    footerNote: string;
    title: string;
    close: string;
    paragraph1: string;
    paragraph2: string;
    kofiCta: string;
    privacyLabel: string;
  };
}

export const TRANSLATIONS: Record<'fr' | 'en', TranslationBundle> = {
  fr: {
    nav: {
      scanner: 'Scanner',
      history: 'Historique',
      sources: 'Créer',
      newScan: 'Nouveau scan',
      mainNavLabel: 'Navigation principale',
      mobileNavLabel: 'Navigation mobile',
    },
    toolbar: {
      tagline: 'Inspection QR sans clic',
      languageLabel: 'Langue',
      languageAuto: 'Auto (système)',
      autoMode: 'Auto',
      darkMode: 'Sombre',
      lightMode: 'Clair',
      themeAria: 'Changer le thème (Auto / Clair / Sombre)',
      readingComfort: 'Confort',
      readingComfortAria: 'Mode confort de lecture (police Atkinson Hyperlegible et espacement aéré)',
    },
    offlineBanner:
      'Mode hors ligne — Le décodage QR et votre historique restent disponibles, mais la vérification en direct nécessite Internet.',
    pwa: {
      installAndroid: 'Installer sur Android',
      addToScreen: 'Ajouter à l’écran',
      modalTitle: 'Installer QR Sain',
      close: 'Fermer',
      iosStep1: 'Appuyez sur le bouton Partager dans Safari.',
      iosStep2: 'Faites défiler et sélectionnez Sur l’écran d’accueil.',
      understood: 'Compris',
    },
    scanner: {
      title: 'Scanner sans cliquer',
      subtitle: 'Le lien extrait est inspecté côté serveur avant toute ouverture.',
      modeAria: 'Mode d’entrée du QR code',
      tabCamera: 'Caméra',
      tabImage: 'Image',
      tabLink: 'Lien',
      cameraPrompt: 'Pointez votre appareil Android vers un QR code pour l’inspecter sans l’ouvrir.',
      cameraDenied:
        'Autorisation caméra refusée. Autorisez la caméra dans les réglages ou importez une capture d’écran.',
      cameraNotFound:
        'Aucune caméra détectée sur cet appareil. Importez une image contenant un QR code.',
      cameraUnavailable:
        'La caméra n’est pas accessible depuis ce navigateur. Utilisez l’import d’image ou la saisie directe.',
      cameraGenericError: 'Impossible de démarrer la caméra. Importez une image QR ou collez un lien.',
      retryCamera: 'Réessayer la caméra',
      enableCamera: 'Activer la caméra',
      importImageBtn: 'Importer une image',
      flash: 'Flash',
      flashOnLabel: 'Éteindre le flash',
      flashOffLabel: 'Allumer le flash',
      switchCamera: 'Pivoter',
      switchCameraLabel: 'Changer de caméra',
      zoomInLabel: 'Zoomer',
      zoomOutLabel: 'Dézoomer',
      zoomResetLabel: 'Réinitialiser le zoom',
      stop: 'Arrêter',
      dropTitle: 'Importer une photo ou capture d’écran de QR code',
      dropSubtitle: 'Décodage 100 % local dans votre navigateur avant l’analyse réseau.',
      chooseImage: 'Choisir une image',
      invalidFile: 'Sélectionnez un fichier image (PNG, JPG ou WebP).',
      pixelError: 'Impossible de lire les pixels de cette image.',
      noQrFound: 'Aucun QR code détecté dans cette image. Essayez une image plus nette ou recadrée.',
      unreadableImage: 'Fichier image illisible.',
      manualLabel: 'Collez un lien ou le texte brut d’un QR code (sans l’ouvrir)',
      manualPlaceholder: 'https://exemple-suspect.xyz/connexion',
      analyzeBtn: 'Analyser',
      samplesHeading: 'Exemples de QR codes à tester immédiatement',
      samplesHint: 'Appuyez pour analyser',
      scanSuccessBadge: 'QR code détecté',
      scanSuccessAnalyzing: 'Analyse de sécurité en cours sans ouvrir le lien…',
      cancelAnalyzeBtn: 'Annuler l’analyse',
      samples: {
        safeAmeliTitle: 'Site officiel Ameli',
        safeAmeliSub: 'Domaine officiel français',
        phishAmeliTitle: 'Faux remboursement Vitale',
        phishAmeliSub: 'Imitation typique de phishing',
        wifiTitle: 'Wi-Fi ouvert aéroport',
        wifiSub: 'Configuration sans mot de passe',
        scriptTitle: 'Script caché dans QR',
        scriptSub: 'Charge exécutable bloquée',
      },
    },
    report: {
      analyzingBadge: 'Scan réussi · Analyse en cours',
      analyzingTitle: 'Inspection en cours sans ouvrir le lien',
      analyzingDesc: 'Vérification parallèle auprès de 7 sources publiques ouvertes…',
      analyzingPayloadLabel: 'Contenu capturé (bloqué pendant l’inspection)',
      analyzingLiveLabel: 'En cours',
      cancelAnalyzeBtn: 'Annuler l’analyse',
      analyzingSteps: [
        { label: 'Réputation des liens & malwares', source: 'URLhaus' },
        { label: 'Signalements de phishing actifs', source: 'PhishStats' },
        { label: 'Filtrage DNS sécurité & Europe', source: 'Cloudflare 1.1.1.2 · DNS4EU' },
        { label: 'Intelligence de menace DNS', source: 'Quad9 · Control D' },
        { label: 'Chaîne de redirections & âge du domaine', source: 'RDAP' },
      ],
      errorTitle: 'Échec de l’analyse',
      retry: 'Réessayer',
      idleTitle: 'Rapport d’inspection prêt',
      idleDesc:
        'Scannez un QR code avec la caméra, importez une capture ou choisissez un exemple. Le contenu est lu localement sans jamais ouvrir la page cible.',
      idleSources: 'URLhaus · PhishStats · Cloudflare · DNS4EU · Quad9 · Control D · RDAP',
      idleSteps: [
        {
          code: '01',
          title: 'Extraction locale sans clic',
          detail: 'Le QR code est décodé dans votre navigateur sans déclencher de visite ni de suivi.',
        },
        {
          code: '02',
          title: 'Chaîne de redirections & RDAP',
          detail: 'Les raccourcisseurs sont déroulés côté serveur et l’âge du domaine est contrôlé.',
        },
        {
          code: '03',
          title: 'Recoupement multi-sources gratuit',
          detail: 'Interrogation en parallèle de URLhaus, PhishStats, Cloudflare, DNS4EU, Quad9 et Control D.',
        },
      ],
      verdictMalicious: 'Malveillant · Phishing probable',
      verdictSuspicious: 'Suspect · Prudence requise',
      verdictSafe: 'Fiable · Faible risque',
      riskLabel: 'Risque',
      rawPayloadLabel: 'Contenu brut du QR code (désactivé)',
      unknownAge: 'Âge inconnu',
      daysAge: (n) => `${n} j d’ancienneté`,
      monthsAge: (n) => `${n} mois d’ancienneté`,
      yearsAge: (n) => `${n} an${n > 1 ? 's' : ''} d’ancienneté`,
      redirectDetected: (hops) => `Redirection détectée (${hops} saut${hops > 1 ? 's' : ''})`,
      finalDestination: 'Destination finale',
      wifiNetwork: 'Réseau',
      wifiSecurity: 'Sécurité',
      wifiHidden: ' · Réseau masqué',
      newScan: 'Nouveau scan',
      copyText: 'Copier le texte',
      copied: 'Copié',
      openLink: 'Ouvrir le lien',
      openDespiteAlert: 'Ouvrir malgré l’alerte',
      checksHeading: 'Détail des vérifications gratuites',
      checksCount: (n) => `${n} contrôles effectués`,
      sourcePrefix: 'Source',
      statusPass: 'Sûr',
      statusWarn: 'Prudence',
      statusFail: 'Alerte',
      statusUnavailable: 'Indisponible',
      modalTitle: 'Lien potentiellement dangereux',
      modalClose: 'Fermer',
      modalDescBefore: 'Ce QR code présente un score de risque de',
      modalDescAfter: '. Voulez-vous vraiment ouvrir cette destination dans votre navigateur ?',
      stayProtected: 'Rester protégé',
      openAnyway: 'Ouvrir quand même',
      listenVerdict: 'Écouter le verdict',
      stopListening: 'Arrêter l’écoute',
      shareReport: 'Partager le rapport',
      reportCopied: 'Rapport copié',
    },
    history: {
      title: 'Historique local',
      subtitle: (n) => `Conservé uniquement sur cet appareil (${n} analyse${n > 1 ? 's' : ''}).`,
      exportCsv: 'Exporter CSV',
      clearHistory: 'Effacer l’historique',
      deleteItem: (label) => `Supprimer « ${label} » de l’historique`,
      filterAll: (n) => `Tous (${n})`,
      filterMalicious: (n) => `Malveillants (${n})`,
      filterSuspicious: (n) => `Suspects (${n})`,
      filterSafe: (n) => `Sûrs (${n})`,
      emptyTitle: 'Aucun scan enregistré',
      emptyDesc: 'Vos prochaines analyses de QR codes apparaîtront ici pour consultation hors ligne.',
      emptyFilter: 'Aucune analyse dans cette catégorie.',
      verdictMalicious: 'Phishing / Danger',
      verdictSuspicious: 'Suspect',
      verdictSafe: 'Sûr',
      scoreLabel: (score) => `Score ${score}/100`,
      csvHeaders: [
        'Date',
        'Type',
        'Verdict',
        'Score de risque (/100)',
        'Domaine final',
        'URL finale',
        'Contenu brut QR',
        'Résumé',
      ],
      csvFilenamePrefix: 'qrsain-historique',
    },
    sources: {
      title: 'Sources',
      subtitle:
        'QR Sain ne dépend d’aucun abonnement payant. Chaque QR code est inspecté en parallèle via des services publics ouverts.',
      androidTitle: 'Utiliser comme app Android',
      androidDescBefore: 'Ouvrez QR Sain dans Chrome sur Android puis appuyez sur ',
      androidDescBold: 'Installer sur Android',
      androidDescMiddle: ' (ou menu ⋮ → ',
      androidDescItalic: 'Ajouter à l’écran d’accueil',
      androidDescAfter: ') pour l’utiliser en plein écran avec accès direct à la caméra.',
      nativeAndroidTitle: 'Projet Android 100 % natif (Kotlin + Jetpack Compose)',
      nativeAndroidDesc:
        'Téléchargez le code source complet pour Android Studio (CameraX + Google ML Kit + OkHttp) afin de compiler un véritable APK / AAB sans navigateur ni serveur Node.js.',
      nativeAndroidBtn: 'Télécharger le projet Android (.zip)',
      openSourceBtn: 'Dépôt Git Open Source (.zip)',
      generatorTitle: 'Générer un QR de test',
      generatorDesc:
        'Créez un QR code image pour tester la caméra de votre téléphone Android ou l’import d’image.',
      generatorAria: 'Texte ou URL pour générer un QR code',
      generateBtn: 'Créer le QR code',
      downloadPng: 'Télécharger l’image PNG',
      generatedAlt: 'QR code généré pour test',
      tapToExpand: 'Appuyez sur le QR pour l’afficher en plein écran',
      expandAria: 'Agrandir le QR code en plein écran',
      tapOutsideToReturn: 'Appuyez en dehors du QR code pour revenir',
      list: [
        {
          name: 'URLhaus (abuse.ch)',
          role: 'Base communautaire gratuite de liens et domaines malveillants',
          cost: '100 % gratuit',
        },
        {
          name: 'PhishStats Public Feed',
          role: 'Flux public de signalements d’hameçonnage vérifiés',
          cost: '100 % gratuit',
        },
        {
          name: 'DNS4EU Protective (UE)',
          role: 'Résolveur DNS européen conforme RGPD bloquant phishing et malwares',
          cost: '100 % gratuit · UE',
        },
        {
          name: 'Control D Malware DNS',
          role: 'Résolveur DoH sans journaux filtrant les malwares et sites frauduleux',
          cost: '100 % gratuit · DoH',
        },
        {
          name: 'Cloudflare Security DNS (1.1.1.2)',
          role: 'Résolveur DNS filtrant bloquant les domaines de phishing et malwares',
          cost: '100 % gratuit',
        },
        {
          name: 'Quad9 Threat DNS (9.9.9.9)',
          role: 'Intelligence de menace DNS à but non lucratif (masqué si bloqué localement)',
          cost: '100 % gratuit',
        },
        {
          name: 'RDAP (Registre IETF)',
          role: 'Vérifie la date exacte de création d’un domaine (les faux sites sont souvent très récents)',
          cost: '100 % gratuit · Protocole ouvert',
        },
        {
          name: 'Inspecteur de redirections & heuristiques',
          role: 'Suit les liens raccourcis côté serveur sans exécuter la page et repère les imitations de marques',
          cost: '100 % gratuit · Local serveur',
        },
      ],
    },
    errors: {
      genericAnalysis: 'Erreur lors de l’analyse.',
      networkAnalysis: 'Impossible de joindre le service d’analyse. Vérifiez votre connexion.',
    },
    about: {
      buttonLabel: 'À propos',
      footerNote: 'Application gratuite et sans publicité par Denis Ret',
      title: 'À propos',
      close: 'Fermer',
      paragraph1:
        "Je m'appelle Denis Ret. J'ai créé cette application sur mon temps personnel, par plaisir et par curiosité. Ce n'est pas une entreprise, et il n'y aura pas de publicité.",
      paragraph2:
        "Elle est gratuite et le restera. Si elle t'est utile et que tu as envie de me remercier, tu peux m'offrir un petit café. C'est complètement facultatif, et rien n'est débloqué en échange : tout le monde a accès à la même chose.",
      kofiCta: 'Offrir un petit café',
      privacyLabel: 'Confidentialité',
    },
  },
  en: {
    nav: {
      scanner: 'Scanner',
      history: 'History',
      sources: 'Create',
      newScan: 'New scan',
      mainNavLabel: 'Primary navigation',
      mobileNavLabel: 'Mobile navigation',
    },
    toolbar: {
      tagline: 'Zero-click QR inspection',
      languageLabel: 'Language',
      languageAuto: 'Auto (system)',
      autoMode: 'Auto',
      darkMode: 'Dark',
      lightMode: 'Light',
      themeAria: 'Switch theme (Auto / Light / Dark)',
      readingComfort: 'Reading',
      readingComfortAria: 'Reading comfort mode (Atkinson Hyperlegible font and airy spacing)',
    },
    offlineBanner:
      'Offline mode — Local QR decoding and scan history remain available, but live threat lookups require Internet access.',
    pwa: {
      installAndroid: 'Install on Android',
      addToScreen: 'Add to Home Screen',
      modalTitle: 'Install QR Sain',
      close: 'Close',
      iosStep1: 'Tap the Share button in Safari.',
      iosStep2: 'Scroll down and tap Add to Home Screen.',
      understood: 'Got it',
    },
    scanner: {
      title: 'Scan without clicking',
      subtitle: 'The decoded link is inspected server-side before opening anything.',
      modeAria: 'QR code input mode',
      tabCamera: 'Camera',
      tabImage: 'Image',
      tabLink: 'Link',
      cameraPrompt: 'Point your Android camera at a QR code to inspect it without opening the link.',
      cameraDenied:
        'Camera permission denied. Allow camera access in browser settings or upload a screenshot instead.',
      cameraNotFound: 'No camera detected on this device. Upload an image containing a QR code.',
      cameraUnavailable:
        'Camera access is unavailable in this browser. Use image upload or paste a link directly.',
      cameraGenericError: 'Unable to start the camera. Upload a QR image or paste a link.',
      retryCamera: 'Retry camera',
      enableCamera: 'Enable camera',
      importImageBtn: 'Upload image',
      flash: 'Flash',
      flashOnLabel: 'Turn off flash',
      flashOffLabel: 'Turn on flash',
      switchCamera: 'Flip',
      switchCameraLabel: 'Switch camera',
      zoomInLabel: 'Zoom in',
      zoomOutLabel: 'Zoom out',
      zoomResetLabel: 'Reset zoom',
      stop: 'Stop',
      dropTitle: 'Upload a QR code photo or screenshot',
      dropSubtitle: 'Decoded 100% locally in your browser before running network checks.',
      chooseImage: 'Choose image',
      invalidFile: 'Please select an image file (PNG, JPG, or WebP).',
      pixelError: 'Unable to read pixel data from this image.',
      noQrFound: 'No QR code detected in this image. Try a sharper or cropped image.',
      unreadableImage: 'Unreadable image file.',
      manualLabel: 'Paste a link or raw QR payload (without opening it)',
      manualPlaceholder: 'https://suspicious-example.xyz/login',
      analyzeBtn: 'Analyze',
      samplesHeading: 'Sample QR codes to test right away',
      samplesHint: 'Tap to inspect',
      scanSuccessBadge: 'QR code detected',
      scanSuccessAnalyzing: 'Running security inspection without opening link…',
      cancelAnalyzeBtn: 'Cancel inspection',
      samples: {
        safeAmeliTitle: 'Official Ameli site',
        safeAmeliSub: 'Verified French public domain',
        phishAmeliTitle: 'Fake Vitale refund',
        phishAmeliSub: 'Typical phishing impersonation',
        wifiTitle: 'Open airport Wi-Fi',
        wifiSub: 'Unencrypted network payload',
        scriptTitle: 'Hidden QR script',
        scriptSub: 'Blocked executable payload',
      },
    },
    report: {
      analyzingBadge: 'Scan complete · Analyzing',
      analyzingTitle: 'Inspecting without opening the link',
      analyzingDesc: 'Running parallel threat checks across 7 open public feeds…',
      analyzingPayloadLabel: 'Captured payload (blocked during inspection)',
      analyzingLiveLabel: 'Checking',
      cancelAnalyzeBtn: 'Cancel inspection',
      analyzingSteps: [
        { label: 'Malware & malicious URL feed', source: 'URLhaus' },
        { label: 'Active phishing reports', source: 'PhishStats' },
        { label: 'Security & EU DNS filtering', source: 'Cloudflare 1.1.1.2 · DNS4EU' },
        { label: 'DNS threat intelligence', source: 'Quad9 · Control D' },
        { label: 'Redirect chain & domain age', source: 'RDAP' },
      ],
      errorTitle: 'Analysis failed',
      retry: 'Retry',
      idleTitle: 'Inspection report ready',
      idleDesc:
        'Scan a QR code with your camera, upload a screenshot, or pick a sample. Payloads are decoded locally without ever opening the destination.',
      idleSources: 'URLhaus · PhishStats · Cloudflare · DNS4EU · Quad9 · Control D · RDAP',
      idleSteps: [
        {
          code: '01',
          title: 'Zero-click local extraction',
          detail: 'The QR payload is decoded directly in your browser without triggering any request.',
        },
        {
          code: '02',
          title: 'Redirect chain & RDAP age',
          detail: 'Shortened links are unrolled server-side and domain registration age is verified.',
        },
        {
          code: '03',
          title: 'Free multi-feed threat checks',
          detail: 'Cross-checked in parallel against URLhaus, PhishStats, Cloudflare, DNS4EU, Quad9, and Control D.',
        },
      ],
      verdictMalicious: 'Malicious · Likely phishing',
      verdictSuspicious: 'Suspicious · Use caution',
      verdictSafe: 'Safe · Low risk',
      riskLabel: 'Risk',
      rawPayloadLabel: 'Raw QR payload (non-clickable)',
      unknownAge: 'Age unknown',
      daysAge: (n) => `${n}d old`,
      monthsAge: (n) => `${n} mo old`,
      yearsAge: (n) => `${n} yr${n > 1 ? 's' : ''} old`,
      redirectDetected: (hops) => `Redirect chain detected (${hops} hop${hops > 1 ? 's' : ''})`,
      finalDestination: 'Final destination',
      wifiNetwork: 'Network',
      wifiSecurity: 'Security',
      wifiHidden: ' · Hidden network',
      newScan: 'New scan',
      copyText: 'Copy text',
      copied: 'Copied',
      openLink: 'Open link',
      openDespiteAlert: 'Open despite warning',
      checksHeading: 'Free security check breakdown',
      checksCount: (n) => `${n} checks completed`,
      sourcePrefix: 'Source',
      statusPass: 'Safe',
      statusWarn: 'Caution',
      statusFail: 'Alert',
      statusUnavailable: 'Unavailable',
      modalTitle: 'Potentially dangerous link',
      modalClose: 'Close',
      modalDescBefore: 'This QR code has a risk score of',
      modalDescAfter: '. Are you sure you want to open this destination in your browser?',
      stayProtected: 'Stay protected',
      openAnyway: 'Open anyway',
      listenVerdict: 'Listen to verdict',
      stopListening: 'Stop audio',
      shareReport: 'Share report',
      reportCopied: 'Report copied',
    },
    history: {
      title: 'Local history',
      subtitle: (n) => `Stored only on this device (${n} scan${n > 1 ? 's' : ''}).`,
      exportCsv: 'Export CSV',
      clearHistory: 'Clear history',
      deleteItem: (label) => `Remove "${label}" from history`,
      filterAll: (n) => `All (${n})`,
      filterMalicious: (n) => `Malicious (${n})`,
      filterSuspicious: (n) => `Suspicious (${n})`,
      filterSafe: (n) => `Safe (${n})`,
      emptyTitle: 'No scans recorded',
      emptyDesc: 'Your upcoming QR code analyses will appear here for offline review.',
      emptyFilter: 'No analyses in this category.',
      verdictMalicious: 'Phishing / Danger',
      verdictSuspicious: 'Suspicious',
      verdictSafe: 'Safe',
      scoreLabel: (score) => `Score ${score}/100`,
      csvHeaders: [
        'Date',
        'Type',
        'Verdict',
        'Risk score (/100)',
        'Final domain',
        'Final URL',
        'Raw QR payload',
        'Summary',
      ],
      csvFilenamePrefix: 'qrsain-history',
    },
    sources: {
      title: 'Sources',
      subtitle:
        'QR Sain requires zero paid subscriptions. Every QR code is checked in parallel using open public threat feeds.',
      androidTitle: 'Use as an Android app',
      androidDescBefore: 'Open QR Sain in Chrome on Android, then tap ',
      androidDescBold: 'Install on Android',
      androidDescMiddle: ' (or ⋮ menu → ',
      androidDescItalic: 'Add to Home screen',
      androidDescAfter: ') to run full-screen with direct camera access.',
      nativeAndroidTitle: '100% Native Android Project (Kotlin + Jetpack Compose)',
      nativeAndroidDesc:
        'Download the complete Android Studio source code (CameraX + Google ML Kit + OkHttp) to build a pure native APK / AAB with no WebView or Node.js server required.',
      nativeAndroidBtn: 'Download Android Project (.zip)',
      openSourceBtn: 'Open Source Git Repo (.zip)',
      generatorTitle: 'Generate a test QR',
      generatorDesc:
        'Create a QR code image to test your Android camera or local image upload.',
      generatorAria: 'Text or URL to encode into a QR code',
      generateBtn: 'Create QR code',
      downloadPng: 'Download PNG image',
      generatedAlt: 'Generated test QR code',
      tapToExpand: 'Tap the QR code to open full-screen',
      expandAria: 'Open QR code full-screen',
      tapOutsideToReturn: 'Tap outside the QR code to return',
      list: [
        {
          name: 'URLhaus (abuse.ch)',
          role: 'Free community database of malicious URLs and malware hosts',
          cost: '100% free',
        },
        {
          name: 'PhishStats Public Feed',
          role: 'Public feed of verified phishing reports',
          cost: '100% free',
        },
        {
          name: 'DNS4EU Protective (EU)',
          role: 'GDPR-compliant European threat DNS blocking phishing and malware',
          cost: '100% free · EU',
        },
        {
          name: 'Control D Malware DNS',
          role: 'Zero-log DoH resolver blocking malware and malicious hosts',
          cost: '100% free · DoH',
        },
        {
          name: 'Cloudflare Security DNS (1.1.1.2)',
          role: 'Filtering DNS resolver blocking known phishing and malware domains',
          cost: '100% free',
        },
        {
          name: 'Quad9 Threat DNS (9.9.9.9)',
          role: 'Non-profit threat DNS (hidden if unreachable in your country)',
          cost: '100% free',
        },
        {
          name: 'RDAP (IETF Registry)',
          role: 'Checks exact domain registration age (phishing domains are often brand-new)',
          cost: '100% free · Open protocol',
        },
        {
          name: 'Redirect tracer & heuristics',
          role: 'Unshortens links server-side without loading pages and detects brand impersonation',
          cost: '100% free · Local server',
        },
      ],
    },
    errors: {
      genericAnalysis: 'Analysis failed.',
      networkAnalysis: 'Unable to reach the analysis service. Check your connection.',
    },
    about: {
      buttonLabel: 'About',
      footerNote: 'Free, ad-free app created by Denis Ret',
      title: 'About',
      close: 'Close',
      paragraph1:
        "My name is Denis Ret. I built this app in my personal time, for fun and out of curiosity. It isn't a company, and there will never be any ads.",
      paragraph2:
        "It is free and always will be. If you find it useful and feel like saying thanks, you can buy me a small coffee. It's completely optional, and nothing extra is unlocked in return: everyone gets access to the exact same features.",
      kofiCta: 'Buy me a coffee',
      privacyLabel: 'Privacy',
    },
  },
};

export async function loadTranslationBundle(lang: Language): Promise<TranslationBundle> {
  switch (lang) {
    case 'fr':
      return TRANSLATIONS.fr;
    case 'en':
      return TRANSLATIONS.en;
    case 'es':
      return (await import('./locales/es.ts')).es;
    case 'de':
      return (await import('./locales/de.ts')).de;
    case 'it':
      return (await import('./locales/it.ts')).it;
    case 'pt':
      return (await import('./locales/pt.ts')).pt;
    case 'nl':
      return (await import('./locales/nl.ts')).nl;
    case 'ar':
      return (await import('./locales/ar.ts')).ar;
    case 'tr':
      return (await import('./locales/tr.ts')).tr;
    case 'zh':
      return (await import('./locales/zh.ts')).zh;
    case 'ja':
      return (await import('./locales/ja.ts')).ja;
    case 'hi':
      return (await import('./locales/hi.ts')).hi;
    case 'km':
      return (await import('./locales/km.ts')).km;
    case 'ko':
      return (await import('./locales/ko.ts')).ko;
    case 'vi':
      return (await import('./locales/vi.ts')).vi;
    case 'th':
      return (await import('./locales/th.ts')).th;
    case 'id':
      return (await import('./locales/id.ts')).id;
    case 'ms':
      return (await import('./locales/ms.ts')).ms;
    case 'bn':
      return (await import('./locales/bn.ts')).bn;
    case 'ur':
      return (await import('./locales/ur.ts')).ur;
    case 'ru':
      return (await import('./locales/ru.ts')).ru;
    case 'uk':
      return (await import('./locales/uk.ts')).uk;
    case 'pl':
      return (await import('./locales/pl.ts')).pl;
    case 'sw':
      return (await import('./locales/sw.ts')).sw;
  }
}
