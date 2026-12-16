# QR Sain Android Natif — Guide Technique, Modification & Debug (Kotlin + Jetpack Compose)

Ce dossier contient le projet Android Studio **100 % natif** de **QR Sain** (aucun navigateur intégré, aucun WebView, aucun serveur Node.js requis : tout tourne directement sur le téléphone).

---

## 1. Compiler, lancer et déboguer dans Android Studio

1. Ouvrir **Android Studio** (Ladybug / Meerkat ou plus récent, JDK 17 inclus).
2. Menu **File → Open…** → sélectionner ce dossier `android-native`.
3. Attendre la synchronisation Gradle (`compileSdk = 36`, `minSdk = 24`, `targetSdk = 36`, package `qr.sain.myapp`).
4. **Pour tester sur téléphone ou émulateur** : brancher l’appareil (Débogage USB activé) et cliquer sur **Run ▶**. *(Si le wrapper CLI `./gradlew` n’est pas présent dans l’export ZIP, passez directement par l’interface d’Android Studio).*
5. **Pour voir les journaux de debug** : dans Android Studio, ouvrir l’onglet **Logcat** et filtrer par `package:qr.sain.myapp`. *(Note : en build `release`, les `Log.d/v/i` sont automatiquement supprimés par `proguard-rules.pro` pour alléger l’APK).*
6. **Pour générer un APK ou App Bundle Play Store** :
   - Avant chaque nouvelle mise en ligne, penser à incrémenter `versionCode` (et `versionName`) dans `app/build.gradle.kts`.
   - **Build → Generate Signed App Bundle / APK…** → choisir **Android App Bundle (`.aab`)** pour Google Play (recommandé pour bénéficier du découpage par langue, processeur et densité).

---

## 2. Architecture complète du code Kotlin (`app/src/main/java/qr/sain/myapp/`)

| Fichier | Rôle et contenu |
|---|---|
| `MainActivity.kt` | Point d’entrée Compose : gère la barre haute, les 3 onglets (**Scanner**, **Historique**, **Créer**), le sélecteur de thème (`Auto`/`Sombre`/`Clair`), le mode confort de lecture, le menu des 24 langues, la direction d’écran (`LayoutDirection.Rtl` pour `ar` et `ur`), la détection hors ligne (`ConnectivityManager`), et la réception d’un lien partagé depuis une autre app (`Intent.ACTION_SEND`). |
| `model/AnalysisModels.kt` | Modèles de données (`AnalysisResult`, `SecurityCheck`, `VerdictLevel`, `PayloadKind`, `ThemePreference`) et l’enum `AppLanguage` (24 langues, drapeau `isRtl`, normalisation Android `"in"` → `ID`). |
| `security/SecurityAnalyzer.kt` | Moteur anti-phishing complet en Coroutines + OkHttp : anti-SSRF, suivi manuel des redirections (sans ouvrir la page), URLhaus, PhishStats, Cloudflare DoH (`1.1.1.2`), Quad9 DoH (`9.9.9.9`), DNS4EU Protective (UE), Control D Malware DNS, Google Public DNS en secours, RDAP IETF, détection des marques `protectedBrands`, calcul du score `0..100` et verdict (`SAFE < 25`, `SUSPICIOUS 25..59`, `MALICIOUS >= 60`). |
| `qr/QrStudioEngine.kt` | Moteur du Studio QR : 7 modèles (URL/Texte, Wi-Fi, E-mail, SMS/Appel, vCard, GPS, SEPA), encodage ZXing, rendu Canvas haute résolution (points, coins, logo bouclier ou image importée, cadre avec texte), export SVG échappé XML, rendu ASCII, vérification de contraste et export en lot CSV/TXT → ZIP. |
| `ui/components/QrCameraView.kt` | Scanner caméra CameraX + Play Services ML Kit avec **bascule automatique vers ZXing** (`decodeYPlaneWithZxing` pour la caméra, `decodeUriWithZxing` pour la galerie), torche, zoom pincer/boutons, bascule caméra avant/arrière. |
| `ui/components/QrGeneratorCard.kt` | Interface complète du Studio QR : aperçu temps réel, mode plein écran à luminosité maximale, partage PNG/JPG/SVG/ZIP via `FileProvider`, copie presse-papiers, presets intégrés & personnalisés, et bouton *Tester dans QR Sain*. |
| `ui/screens/ScannerScreen.kt` | Écran principal : onglets Caméra / Image (Photo Picker Android) / Lien manuel + exemples de test rapide. |
| `ui/components/AnalysisReportCard.kt` | Affichage du verdict, jauge de risque, chaîne de redirections, âge RDAP, liste des contrôles (en masquant automatiquement les DNS indisponibles régionalement), bouton *Partager le rapport* (avec neutralisation des liens suspects), synthèse vocale (`TextToSpeech`), et dialogue de confirmation obligatoire avant d’ouvrir un lien suspect/malveillant via Chrome Custom Tabs. |
| `ui/screens/HistoryScreen.kt` | Liste des scans enregistrés + export CSV via `FileProvider` (`res/xml/file_paths.xml`). |
| `ui/screens/SourcesScreen.kt` | Écran de l’onglet **Créer** : Studio QR complet en tête, liste des sources consultées, et carte À propos / Confidentialité. |
| `data/HistoryStore.kt` | Persistance locale sur l’appareil via `SharedPreferences` (`"qrsain_prefs_v1"`) pour l’historique JSON, la langue (`lang_pref`), le thème (`theme_mode`), le confort de lecture et les styles QR personnalisés (`qr_studio_presets_v1`). |
| `i18n/AppCopy*.kt` | Tous les textes d’interface (`data class AppCopy`) pour les 24 langues (`AppCopy`, `Western`, `Global`, `Asia`, `Extra`). |
| `i18n/QrGeneratorCopy.kt` | Textes du Studio QR (complets en `fr` et `en`, partiels pour `es`/`de`/`it`/`pt`, repli sur `en` pour les autres langues). |
| `i18n/AnalyzerLocales*.kt` | Tous les messages d’analyse de sécurité (`data class AnalyzerMessages`) pour les 24 langues. |
| `ui/theme/` | Palette et thème Material 3 Clair / Sombre + mode confort Atkinson Hyperlegible (`QRSainTheme`). |

---

## 3. Choix du scanner QR et optimisation du poids

### Fonctionnement actuel (Léger + Secours universel)
- L’app utilise **`com.google.android.gms:play-services-mlkit-barcode-scanning`** (client léger sans fichiers C++ `.so` embarqués dans l’APK, soit **8 à 15 Mo économisés**).
- Dans `app/src/main/AndroidManifest.xml`, la balise `<meta-data android:name="com.google.mlkit.vision.DEPENDENCIES" android:value="barcode" />` demande au Google Play Store de pré-télécharger le module ML Kit automatiquement dès l’installation.
- **Basculer automatiquement sur ZXing** (`QrCameraView.kt`) : si ML Kit échoue (`addOnFailureListener`, ex. appareil sans Services Google ou hors ligne avant téléchargement du module), la caméra bascule pendant 6 secondes sur `decodeYPlaneWithZxing()` puis retente ML Kit, et l’import d’image galerie passe lui aussi sur `decodeUriWithZxing()` en cas d’échec ou de QR non détecté.

### Comment changer de librairie de scan à la main (1 seule ligne)
Si vous distribuez un **APK direct hors Google Play** (ex. flotte sans Services Google) et souhaitez embarquer le moteur ML Kit complet dans l’APK :
1. Ouvrir `gradle/libs.versions.toml` :
2. Remplacer la ligne `mlkit-barcode-scanning` :
   ```toml
   # Version légère actuelle (Play Services, -8 à -15 Mo) :
   mlkit-barcode-scanning = { group = "com.google.android.gms", name = "play-services-mlkit-barcode-scanning", version.ref = "mlkitBarcode" }

   # Version autonome embarquée (si distribution hors Play Store, remplacer la ligne par) :
   # mlkit-barcode-scanning = { group = "com.google.mlkit", name = "barcode-scanning", version = "17.3.0" }
   ```
3. Cliquer sur **Sync Now** dans Android Studio. Aucun code Kotlin n’a besoin d’être modifié.

### Autres optimisations de poids actives
- **`gradle.properties`** : `android.enableR8.fullMode=true`, `android.enableResourceOptimizations=true`, désactivation de `aidl`/`renderscript`/`shaders`.
- **`app/build.gradle.kts`** :
  - `isMinifyEnabled = true` + `isShrinkResources = true` (supprime tout le code et les ressources inutilisées en `release`).
  - `androidResources.localeFilters` limité uniquement aux **24 langues** traduites (supprime les 70+ langues héritées d’AndroidX/Material).
  - `bundle { abi / density / language { enableSplit = true } }` pour le découpage automatique par Google Play (processeur, densité d’écran, langue).
  - Exclusion de `com.google.guava:guava` (2,8 Mo) au profit de `listenablefuture:1.0` (2 Ko) requis par CameraX.
  - Exclusion des métadonnées `META-INF/LICENSE*`, `DebugProbesKt.bin`, etc.

---

## 4. Modifications manuelles courantes & Debug Android

### Ajouter une marque protégée (anti-phishing)
Ouvrir `app/src/main/java/qr/sain/myapp/security/SecurityAnalyzer.kt`, chercher `protectedBrands` et ajouter une ligne `BrandRule(...)` avec les domaines officiels autorisés.

### Ajuster les seuils de verdict
À la fin de `SecurityAnalyzer.kt`, modifier les seuils :
- `clampedScore >= 60` → `VerdictLevel.MALICIOUS`
- `clampedScore >= 25` → `VerdictLevel.SUSPICIOUS`

### Débugger les problèmes fréquents dans Android Studio
| Problème | Cause & Solution |
|---|---|
| *Erreur de compilation `when expression must be exhaustive`* | Vous avez ajouté une langue dans `AppLanguage` (`AnalysisModels.kt`) : il faut aussi ajouter sa branche dans `Translations.get()` (`AppCopy.kt`) **et** dans `AnalyzerLocales.get()` (`AnalyzerLocales.kt`). |
| *La caméra affiche du noir ou ne scanne pas sur émulateur* | Dans les paramètres de l’émulateur AVD, vérifier que la caméra arrière est configurée sur *VirtualScene* ou *Webcam*, et que la permission Caméra a bien été accordée. |
| *`MlKitException: Waiting for the barcode module to be downloaded`* | Comportement normal au 1er lancement sur un téléphone sans module pré-installé : l’app utilise automatiquement ZXing en attendant que Google Play Services termine le téléchargement. Vérifier que le Play Store / Services Google sont à jour sur l’émulateur (image *Google Play* recommandée). |
| *Crash uniquement en build `release` (pas en `debug`)* | Causé par R8/minification. Tester `./gradlew assembleRelease` localement ; si une nouvelle bibliothèque ajoutée utilise la réflexion, ajouter sa règle `-keep` dans `app/proguard-rules.pro`. |
| *L’APK fait 25 Mo en local* | Vous avez compilé un `APK Debug` ou `APK universel` (sans R8 ni découpage). Utiliser `./gradlew bundleRelease` ou un appareil cible via `Build → Build Bundle(s)`. |
