# Guide de publication sur Google Play Console (QR Sain — TWA)

Ce guide explique comment transformer la PWA **QR Sain** en fichier `.aab` (Android App Bundle) signé et le publier sur votre compte Google Play Console.

---

## Prérequis inclus dans le projet

- **Manifeste PWA & icônes Android** : `public/manifest.webmanifest`, `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/pwa-maskable-512x512.png`
- **Page publique de politique de confidentialité** : accessible sur `/privacy` (fichier `public/privacy.html`) et directement depuis l’application
- **Endpoint Digital Asset Links** : `/.well-known/assetlinks.json` (configurable via variables d’environnement `ANDROID_PACKAGE_NAME` et `ANDROID_SHA256_CERT_FINGERPRINTS` ou en éditant `public/.well-known/assetlinks.json`)
- **Configuration de départ Bubblewrap** : `twa-manifest.json`

---

## Étape 1 — Héberger QR Sain sur votre propre URL HTTPS permanente

L’URL d’aperçu AI Studio est destinée au développement. Pour le Play Store, déployez l’application complète (frontend + serveur Express `/api/analyze`) sur **votre propre hébergement Node.js HTTPS** (ex. Cloud Run, Railway, Render, Fly.io ou VPS avec nom de domaine).

Commandes de build et démarrage en production :

```bash
npm install
npm run build
NODE_ENV=production npm start
```

Vérifiez ensuite que ces trois URL répondent en `200 OK` sur votre domaine :
- `https://VOTRE_DOMAINE/manifest.webmanifest`
- `https://VOTRE_DOMAINE/privacy`
- `https://VOTRE_DOMAINE/.well-known/assetlinks.json`

---

## Étape 2 — Générer le paquet Android `.aab` avec Bubblewrap

Sur votre ordinateur (avec Node.js 18+, Java JDK 17 et Android SDK installés — Bubblewrap peut aussi installer le JDK/SDK automatiquement) :

1. Remplacez `REMPLACER_PAR_VOTRE_DOMAINE_HTTPS` dans `twa-manifest.json` par votre domaine (ex. `qrsain.votredomaine.fr`), **ou** initialisez un nouveau projet dans un dossier séparé :

```bash
mkdir qrsain-android && cd qrsain-android
npx @bubblewrap/cli init --manifest https://VOTRE_DOMAINE/manifest.webmanifest
```

2. Générez la clé de signature (`android.keystore`) lorsque Bubblewrap le propose, puis construisez le bundle :

```bash
npx @bubblewrap/cli build
```

Bubblewrap produit le fichier **`app-release-bundle.aab`** (et `app-release-signed.apk` pour tester sur votre téléphone).

> Conservez précieusement votre fichier `android.keystore` et ses mots de passe : ils seront nécessaires pour toutes les futures mises à jour.

---

## Étape 3 — Configurer `assetlinks.json` (plein écran sans barre Chrome)

Une fois le `.aab` importé en test fermé/interne sur **Google Play Console** :

1. Allez dans **Configuration → Intégrité de l’application → Signature d’application par Google Play** (*Play App Signing*).
2. Copiez l’**empreinte du certificat SHA-256** (*SHA-256 certificate fingerprint*) fournie par Google Play (au format `AA:BB:CC:...`).
3. Configurez ces variables d’environnement sur votre serveur de production (recommandé) :

```env
ANDROID_PACKAGE_NAME="qr.sain.myapp"
ANDROID_SHA256_CERT_FINGERPRINTS="AA:BB:CC:..."
```

*(Vous pouvez séparer plusieurs empreintes SHA-256 par des virgules — utile si vous voulez ajouter aussi l’empreinte locale de `android.keystore` pour vos tests APK.)*

4. Vérifiez dans votre navigateur que `https://VOTRE_DOMAINE/.well-known/assetlinks.json` renvoie bien la bonne empreinte et le bon `package_name`.

---

## Étape 4 — Remplir les formulaires obligatoires sur Google Play Console

### 1. Politique de confidentialité
Indiquez l’URL :
```text
https://VOTRE_DOMAINE/privacy
```

### 2. Sécurité des données (*Data Safety*)
- **L’app collecte-t-elle ou partage-t-elle des données utilisateur ?**
  - **Caméra / Photos** : les images sont traitées **uniquement en local** sur l’appareil pour décoder le QR code ; rien n’est transmis ni stocké.
  - **Navigation / URL analysées** : si vous déclarez l’envoi éphémère de l’URL scannée au serveur `/api/analyze` pour vérification anti-phishing, cochez *Traitement éphémère uniquement* / *Chiffré en transit (HTTPS)* / *Aucune conservation*.
  - **Publicité et traceurs** : aucun.

### 3. Accès de test & captures
- **Permissions** : expliquez que la caméra sert uniquement au scan de QR codes (et que l’import d’image ou la saisie manuelle fonctionnent sans caméra).
- **Icônes et visuels** : utilisez `public/pwa-512x512.png` pour l’icône Play Store (512×512), ajoutez une bannière 1024×500 et 2 à 4 captures d’écran téléphone.
- **Compte personnel récent** : si votre compte Play Console personnel a été créé après novembre 2023, prévoyez la phase obligatoire de **test fermé avec 12 testeurs pendant 14 jours** avant d’activer la publication en production.
