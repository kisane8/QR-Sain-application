import type { Language } from './translations.ts';

export interface QrGeneratorCopy {
  tabs: {
    content: string;
    style: string;
    logoFrame: string;
  };
  payloadTypes: {
    text: string;
    wifi: string;
    email: string;
    sms: string;
    vcard: string;
    geo: string;
    sepa: string;
  };
  fields: {
    textLabel: string;
    textPlaceholder: string;
    ssid: string;
    password: string;
    security: string;
    secWpa: string;
    secWep: string;
    secOpen: string;
    hiddenNetwork: string;
    emailTo: string;
    emailSubject: string;
    emailBody: string;
    smsMode: string;
    callMode: string;
    phone: string;
    message: string;
    firstName: string;
    lastName: string;
    org: string;
    website: string;
    latitude: string;
    longitude: string;
    sepaName: string;
    sepaIban: string;
    sepaBic: string;
    sepaAmount: string;
    sepaRef: string;
    encodedPreview: string;
    emptyWarning: string;
    tooLongWarning: string;
  };
  style: {
    presetsLabel: string;
    presets: {
      classic: string;
      emerald: string;
      midnight: string;
      ruby: string;
    };
    randomize: string;
    fgColor: string;
    bgColor: string;
    transparentBg: string;
    lowContrastWarning: string;
    dotShape: string;
    dotSquare: string;
    dotRounded: string;
    dotDots: string;
    dotDiamond: string;
    cornerShape: string;
    cornerSquare: string;
    cornerRounded: string;
    cornerDot: string;
    marginLabel: string;
    eccLabel: string;
    eccAutoHint: string;
  };
  logoFrame: {
    logoLabel: string;
    logoNone: string;
    logoQrSain: string;
    logoUpload: string;
    logoSize: string;
    frameEnable: string;
    frameTextLabel: string;
    frameTextPlaceholder: string;
    frameColor: string;
    frameTextColor: string;
    savedStylesLabel: string;
    presetNamePlaceholder: string;
    savePreset: string;
    deletePreset: string;
    batchTitle: string;
    batchHint: string;
    batchBtn: string;
    batchDone: (n: number) => string;
  };
  actions: {
    copyImage: string;
    copiedImage: string;
    copyAscii: string;
    copiedAscii: string;
    showAscii: string;
    hideAscii: string;
    downloadPng: string;
    downloadJpg: string;
    downloadSvg: string;
    inspectInQrSain: string;
  };
}

const FR_COPY: QrGeneratorCopy = {
  tabs: {
    content: 'Contenu',
    style: 'Style',
    logoFrame: 'Logo & Cadre',
  },
  payloadTypes: {
    text: 'URL / Texte',
    wifi: 'Wi-Fi',
    email: 'E-mail',
    sms: 'SMS / Tél',
    vcard: 'Contact',
    geo: 'GPS',
    sepa: 'Virement SEPA',
  },
  fields: {
    textLabel: 'Lien ou texte libre (UTF-8, émojis pris en charge)',
    textPlaceholder: 'https://www.service-public.fr',
    ssid: 'Nom du réseau (SSID)',
    password: 'Mot de passe',
    security: 'Chiffrement',
    secWpa: 'WPA / WPA2',
    secWep: 'WEP (faible)',
    secOpen: 'Ouvert (sans mot de passe)',
    hiddenNetwork: 'Réseau masqué',
    emailTo: 'Adresse e-mail',
    emailSubject: 'Objet',
    emailBody: 'Message',
    smsMode: 'SMS',
    callMode: 'Appel',
    phone: 'Numéro de téléphone',
    message: 'Texte du SMS',
    firstName: 'Prénom',
    lastName: 'Nom',
    org: 'Entreprise / Service',
    website: 'Site web',
    latitude: 'Latitude',
    longitude: 'Longitude',
    sepaName: 'Nom du bénéficiaire',
    sepaIban: 'IBAN',
    sepaBic: 'BIC (optionnel)',
    sepaAmount: 'Montant (EUR)',
    sepaRef: 'Libellé / Référence',
    encodedPreview: 'Contenu encodé',
    emptyWarning: 'Saisissez un contenu pour générer le QR code.',
    tooLongWarning: 'Contenu trop long pour un QR code standard.',
  },
  style: {
    presetsLabel: 'Styles rapides',
    presets: {
      classic: 'Classique',
      emerald: 'QR Sain',
      midnight: 'Minuit',
      ruby: 'Rubis',
    },
    randomize: 'Aléatoire',
    fgColor: 'Couleur points',
    bgColor: 'Fond',
    transparentBg: 'Fond transparent',
    lowContrastWarning: 'Contraste faible : la caméra risque d’avoir du mal à lire ce QR code.',
    dotShape: 'Forme des points',
    dotSquare: 'Carré',
    dotRounded: 'Arrondi',
    dotDots: 'Ronds',
    dotDiamond: 'Losange',
    cornerShape: 'Forme des coins',
    cornerSquare: 'Carré',
    cornerRounded: 'Arrondi',
    cornerDot: 'Cercle',
    marginLabel: 'Marge',
    eccLabel: 'Correction d’erreur',
    eccAutoHint: 'Niveau H (30 %) recommandé avec un logo central.',
  },
  logoFrame: {
    logoLabel: 'Logo au centre',
    logoNone: 'Aucun',
    logoQrSain: 'Bouclier QR Sain',
    logoUpload: 'Importer image',
    logoSize: 'Taille du logo',
    frameEnable: 'Ajouter un cadre avec texte',
    frameTextLabel: 'Texte du cadre',
    frameTextPlaceholder: 'Scannez-moi',
    frameColor: 'Couleur cadre',
    frameTextColor: 'Couleur texte',
    savedStylesLabel: 'Mes styles enregistrés',
    presetNamePlaceholder: 'Nom du style…',
    savePreset: 'Enregistrer',
    deletePreset: 'Supprimer',
    batchTitle: 'Export en lot (CSV / TXT → ZIP)',
    batchHint: '1 lien ou texte par ligne pour générer plusieurs PNG d’un coup.',
    batchBtn: 'Importer CSV / TXT',
    batchDone: (n) => `${n} QR codes exportés en ZIP`,
  },
  actions: {
    copyImage: 'Copier l’image',
    copiedImage: 'Image copiée',
    copyAscii: 'Copier texte',
    copiedAscii: 'Texte copié',
    showAscii: 'Aperçu ASCII',
    hideAscii: 'Masquer ASCII',
    downloadPng: 'PNG',
    downloadJpg: 'JPG',
    downloadSvg: 'SVG',
    inspectInQrSain: 'Tester dans QR Sain',
  },
};

const EN_COPY: QrGeneratorCopy = {
  tabs: {
    content: 'Content',
    style: 'Style',
    logoFrame: 'Logo & Frame',
  },
  payloadTypes: {
    text: 'URL / Text',
    wifi: 'Wi-Fi',
    email: 'Email',
    sms: 'SMS / Call',
    vcard: 'Contact',
    geo: 'Location',
    sepa: 'SEPA Pay',
  },
  fields: {
    textLabel: 'Link or plain text (full UTF-8 & emojis supported)',
    textPlaceholder: 'https://www.service-public.fr',
    ssid: 'Network name (SSID)',
    password: 'Password',
    security: 'Security',
    secWpa: 'WPA / WPA2',
    secWep: 'WEP (weak)',
    secOpen: 'Open (no password)',
    hiddenNetwork: 'Hidden network',
    emailTo: 'Email address',
    emailSubject: 'Subject',
    emailBody: 'Body',
    smsMode: 'SMS',
    callMode: 'Call',
    phone: 'Phone number',
    message: 'SMS text',
    firstName: 'First name',
    lastName: 'Last name',
    org: 'Organization',
    website: 'Website',
    latitude: 'Latitude',
    longitude: 'Longitude',
    sepaName: 'Recipient name',
    sepaIban: 'IBAN',
    sepaBic: 'BIC (optional)',
    sepaAmount: 'Amount (EUR)',
    sepaRef: 'Reference',
    encodedPreview: 'Encoded payload',
    emptyWarning: 'Enter content to generate a QR code.',
    tooLongWarning: 'Payload is too long for a standard QR code.',
  },
  style: {
    presetsLabel: 'Quick presets',
    presets: {
      classic: 'Classic',
      emerald: 'QR Sain',
      midnight: 'Midnight',
      ruby: 'Ruby',
    },
    randomize: 'Randomize',
    fgColor: 'Module color',
    bgColor: 'Background',
    transparentBg: 'Transparent background',
    lowContrastWarning: 'Low contrast: cameras may struggle to scan this QR code.',
    dotShape: 'Dot pattern',
    dotSquare: 'Square',
    dotRounded: 'Rounded',
    dotDots: 'Dots',
    dotDiamond: 'Diamond',
    cornerShape: 'Eye style',
    cornerSquare: 'Square',
    cornerRounded: 'Rounded',
    cornerDot: 'Circle',
    marginLabel: 'Margin',
    eccLabel: 'Error correction',
    eccAutoHint: 'Level H (30%) is recommended when using a center logo.',
  },
  logoFrame: {
    logoLabel: 'Center logo',
    logoNone: 'None',
    logoQrSain: 'QR Sain shield',
    logoUpload: 'Upload image',
    logoSize: 'Logo size',
    frameEnable: 'Add frame & label',
    frameTextLabel: 'Frame label',
    frameTextPlaceholder: 'Scan me',
    frameColor: 'Frame color',
    frameTextColor: 'Label color',
    savedStylesLabel: 'Saved custom styles',
    presetNamePlaceholder: 'Style name…',
    savePreset: 'Save',
    deletePreset: 'Delete',
    batchTitle: 'Batch export (CSV / TXT → ZIP)',
    batchHint: 'One URL or text per line to export multiple PNG QR codes at once.',
    batchBtn: 'Import CSV / TXT',
    batchDone: (n) => `Exported ${n} QR codes as ZIP`,
  },
  actions: {
    copyImage: 'Copy image',
    copiedImage: 'Copied',
    copyAscii: 'Copy text',
    copiedAscii: 'Copied',
    showAscii: 'ASCII text',
    hideAscii: 'Hide ASCII',
    downloadPng: 'PNG',
    downloadJpg: 'JPG',
    downloadSvg: 'SVG',
    inspectInQrSain: 'Test in QR Sain',
  },
};

const OVERRIDES: Partial<Record<Language, Partial<QrGeneratorCopy>>> = {
  es: {
    tabs: { content: 'Contenido', style: 'Estilo', logoFrame: 'Logo y marco' },
    actions: {
      copyImage: 'Copiar imagen',
      copiedImage: 'Copiada',
      copyAscii: 'Copiar texto',
      copiedAscii: 'Copiado',
      showAscii: 'Texto ASCII',
      hideAscii: 'Ocultar ASCII',
      downloadPng: 'PNG',
      downloadJpg: 'JPG',
      downloadSvg: 'SVG',
      inspectInQrSain: 'Probar en QR Sain',
    },
  },
  de: {
    tabs: { content: 'Inhalt', style: 'Stil', logoFrame: 'Logo & Rahmen' },
    actions: {
      copyImage: 'Bild kopieren',
      copiedImage: 'Kopiert',
      copyAscii: 'Text kopieren',
      copiedAscii: 'Kopiert',
      showAscii: 'ASCII-Text',
      hideAscii: 'ASCII ausblenden',
      downloadPng: 'PNG',
      downloadJpg: 'JPG',
      downloadSvg: 'SVG',
      inspectInQrSain: 'In QR Sain testen',
    },
  },
  it: {
    tabs: { content: 'Contenuto', style: 'Stile', logoFrame: 'Logo e cornice' },
    actions: {
      copyImage: 'Copia immagine',
      copiedImage: 'Copiata',
      copyAscii: 'Copia testo',
      copiedAscii: 'Copiato',
      showAscii: 'Testo ASCII',
      hideAscii: 'Nascondi ASCII',
      downloadPng: 'PNG',
      downloadJpg: 'JPG',
      downloadSvg: 'SVG',
      inspectInQrSain: 'Testa in QR Sain',
    },
  },
  pt: {
    tabs: { content: 'Conteúdo', style: 'Estilo', logoFrame: 'Logo e moldura' },
    actions: {
      copyImage: 'Copiar imagem',
      copiedImage: 'Copiada',
      copyAscii: 'Copiar texto',
      copiedAscii: 'Copiado',
      showAscii: 'Texto ASCII',
      hideAscii: 'Ocultar ASCII',
      downloadPng: 'PNG',
      downloadJpg: 'JPG',
      downloadSvg: 'SVG',
      inspectInQrSain: 'Testar no QR Sain',
    },
  },
};

export function getQrGeneratorCopy(lang: Language): QrGeneratorCopy {
  if (lang === 'fr') return FR_COPY;
  const ov = OVERRIDES[lang];
  if (!ov) return EN_COPY;
  return {
    ...EN_COPY,
    ...ov,
    tabs: { ...EN_COPY.tabs, ...ov.tabs },
    actions: { ...EN_COPY.actions, ...ov.actions },
  };
}
