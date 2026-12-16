# Politique de sécurité — QR Sain

## Signaler une vulnérabilité

Si vous découvrez une faille de sécurité (contournement SSRF, XSS, exposition de données, erreur d'analyse critique sur Web ou Android), merci de ne pas publier d'issue publique contenant un exploit actif et d'écrire directement à :

- **E-mail de contact :** `ret84playstore@gmail.com`

## Bonnes pratiques pour les contributeurs

- Ne commitez **jamais** de fichier de signature Android (`*.keystore`, `*.jks`, `keystore.properties`), de configuration locale (`local.properties`, `google-services.json`) ni de fichier `.env` contenant des secrets.
- Toutes les vérifications de sécurité externes utilisées par QR Sain (URLhaus, PhishStats, Cloudflare DoH `1.1.1.2`, Quad9 DoH `9.9.9.9`, RDAP) sont publiques et sans clé API secrète.
