# QR Sain — Scanner de QR codes sans clic (Gratuit & Open Source)

**QR Sain** vérifie la sécurité d’un QR code **avant d’ouvrir quoi que ce soit**.  
Contrairement à un appareil photo classique qui ouvre immédiatement la page web (au risque de tomber sur un faux site bancaire ou un téléchargement piégé), QR Sain lit le contenu localement et inspecte silencieusement la destination pour vous donner un verdict clair sur 100.

- 📱 **Télécharger sur Google Play** : [QR Sain sur Google Play](https://play.google.com/store/apps/details?id=qr.sain.myapp)
- 📦 **Code source (GNU GPL v3)** : [github.com/kisane8/QR-Sain-application](https://github.com/kisane8/QR-Sain-application)
- ☕ **Soutenir le projet (facultatif)** : [Offrir un petit café sur Ko-fi (`ko-fi.com/denisret`)](https://ko-fi.com/denisret)

---

## Pourquoi utiliser QR Sain ?

- **Zéro clic, zéro exécution** : la page cible n’est jamais affichée ni chargée dans votre navigateur pendant la vérification.
- **Photos & caméra 100 % privées** : le décodage se fait uniquement sur votre appareil. Aucune image n’est envoyée sur Internet.
- **Gratuit, sans pub, sans compte** : aucun traceur, aucune inscription, aucun abonnement caché.

---

## Fonctionnalités principales

### 🛡️ Inspection anti-phishing multi-sources
Chaque lien extrait d’un QR code est contrôlé en quelques secondes avec un **score de risque sur 100** et un verdict clair (**Fiable**, **Suspect** ou **Malveillant**) :
- **Déroulage des liens raccourcis** (`bit.ly`, `tinyurl`, etc.) pour révéler la vraie destination finale avant d’ouvrir.
- **Recoupement de bases publiques de cybersécurité** : *URLhaus (abuse.ch)*, *PhishStats*, *OpenPhish*, *Cloudflare Security DNS (1.1.1.2)*, *DNS4EU Protective (UE)*, *Quad9*, *Control D Malware DNS* et *RDAP* (vérifie la date exacte de création du site).
- **Détection locale instantanée** : repère les imitations de marques/services officiels (banques, impôts, Ameli, La Poste, opérateurs, etc.), les adresses trompeuses, les liens non chiffrés et les réseaux locaux piégés.
- **Alerte avant ouverture** : un lien fiable s’ouvre simplement ; un lien suspect ou dangereux demande une confirmation explicite.

### 📷 Scan polyvalent & tous types de QR codes
- **Caméra en direct** avec flash, zoom (pincement ou boutons) et changement de caméra.
- **Import d’image ou capture d’écran** depuis votre galerie.
- **Saisie manuelle ou partage** d’un lien reçu par SMS/WhatsApp.
- **Lecture sécurisée des QR non web** : réseaux **Wi-Fi** (alerte si réseau ouvert ou faible), **SMS**, **appels**, **paiements**, **e-mails**, **fiches contact (vCard)** et blocage des **scripts cachés** (`javascript:`, `intent://`).

### 🎨 Studio QR intégré (onglet « Créer »)
- Créez vos propres QR codes (**Lien/Texte**, **Wi-Fi**, **vCard**, **Virement SEPA**, **E-mail**, **SMS/Appel**, **Position GPS**).
- Personnalisez les couleurs, formes des points/coins, logo central et cadre texte, puis exportez en **PNG**, **JPG**, **SVG**, **ASCII** ou en **lot ZIP**.

### ♿ Accessibilité, confort & partage
- **24 langues** (détection automatique, dont arabe et ourdou RTL).
- **Mode Confort de lecture** (police *Atkinson Hyperlegible*, espacement aéré et fond crème doux en thème clair) + **Thème clair / sombre**.
- **Synthèse vocale** (*Écouter le verdict*).
- **Historique local hors ligne** avec filtres et export **CSV**.
- **Partager le rapport** : partagez le verdict en un clic (les liens dangereux sont automatiquement neutralisés en `hxxps://…[.]…` pour éviter tout clic accidentel).

---

## Confidentialité

- Aucun compte utilisateur, aucune publicité, aucun traceur.
- Votre historique reste uniquement sur votre téléphone.
- Seule l’adresse web scannée est vérifiée auprès des services publics de sécurité pour produire le rapport, puis oubliée.

---

## Pour les développeurs

Le dépôt contient les deux versions complètes sous licence **GNU GPL v3** ([`LICENSE`](./LICENSE)) :
- `android-native/` — Application Android 100 % native (Kotlin + Jetpack Compose, guide technique dans [`android-native/README.md`](./android-native/README.md)).
- `src/` & `server/` — Application Web / PWA (React + Vite + Node.js/Express).

Contact développeur : `ret84playstore@gmail.com` · Politique de sécurité : [`SECURITY.md`](./SECURITY.md)
