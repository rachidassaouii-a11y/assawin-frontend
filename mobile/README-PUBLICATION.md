# Publier Assawin sur l'App Store et Google Play

Identifiant d'application : **com.assawin.app** · Nom : **Assawin** · Enveloppe : **Capacitor 6** (l'application web de ce dépôt dans une coque native).

## 1. Déjà prêt dans le dépôt
| Prérequis | Où |
|---|---|
| Politique de confidentialité | `../confidentialite.html` → https://rachidassaouii-a11y.github.io/assawin-frontend/confidentialite.html |
| Conditions d'utilisation | `../cgu.html` → …/cgu.html |
| Page « suppression du compte » (exigée par Google Play) | `../suppression-compte.html` → …/suppression-compte.html |
| Suppression de compte DANS l'application (exigée par Apple, guideline 5.1.1(v)) | Entreprise → « Supprimer mon compte » ; API `POST /api/v1/auth/supprimer-compte` |
| Liens légaux dans l'application | Écran de connexion + Entreprise |
| Configuration Capacitor | `capacitor.config.json`, `package.json`, `scripts/sync-web.js` |
| Icône 1024 + icône adaptative Android + écran de lancement | `resources/` (provisoires, générées depuis le logo 512 px : à refaire avec le logo source en haute définition) |

## 2. Générer les projets natifs (sur votre ordinateur)
```bash
cd mobile
npm install
npm run assets          # génère toutes les tailles d'icônes et d'écrans de lancement
npm run add:android     # nécessite Android Studio
npm run add:ios         # nécessite un Mac avec Xcode (ou un service de build cloud : Codemagic, GitHub Actions macOS)
npm run sync            # copie le web dans www puis « cap sync »
npm run android         # ouvre Android Studio  → Build > Generate Signed Bundle (.aab)
npm run ios             # ouvre Xcode           → Product > Archive > Distribute
```
À chaque modification de l'application web : `npm run sync`.

## 3. Comptes à créer
- **Apple Developer Program** : 99 €/an (pour une société : numéro D-U-N-S gratuit, délai de quelques jours).
- **Google Play Console** : 25 $ une fois (compte « organisation » : D-U-N-S aussi ; un compte « personnel » récent impose 12 testeurs pendant 14 jours avant la production).

## 4. Réglages natifs à ajouter après `cap add`
**iOS – `Info.plist`** (textes affichés à l'utilisateur) :
- `NSMicrophoneUsageDescription` : « Assawin utilise le micro pour dicter vos devis et vos messages. »
- `NSSpeechRecognitionUsageDescription` : « La dictée vocale transforme votre voix en texte. »
- `NSCameraUsageDescription` : « Assawin utilise l'appareil photo pour vos photos de chantier et le scan de factures. »
- `NSPhotoLibraryUsageDescription` : « Choisissez des photos de chantier ou des factures à importer. »
- `NSFaceIDUsageDescription` : « Connexion rapide et sécurisée à Assawin. »

**Android – `AndroidManifest.xml`** : `RECORD_AUDIO`, `CAMERA`, `POST_NOTIFICATIONS` (Android 13+), `VIBRATE`.

## 5. Points techniques à traiter AVANT l'envoi (risques de refus)
1. **Dictée vocale** : `SpeechRecognition` du navigateur n'existe pas dans la vue web iOS. Ajouter le plugin `@capacitor-community/speech-recognition` et l'appeler à la place sur mobile natif.
2. **Notifications** : l'API `Notification` web ne fonctionne pas dans la coque native. Passer aux notifications push natives (`@capacitor/push-notifications` + Firebase Cloud Messaging et APNs) : c'est le chantier « alertes push » déjà prévu (branche `alertes-push`).
3. **Face ID / empreinte (passkeys WebAuthn)** : limité dans une vue web ; prévoir le plugin `@capgo/capacitor-native-biometric` ou garder la connexion par mot de passe dans l'application native.
4. **Connexion avec Apple** : Apple l'impose dès qu'une connexion Google est proposée (guideline 4.8). Les boutons Google/Apple sont masqués tant que `GOOGLE_CLIENT_ID` / `APPLE_CLIENT_ID` ne sont pas configurés sur Render : soit configurer les deux, soit n'activer aucun.
5. **Guideline 4.2 (fonctionnalités minimales)** : Apple refuse les simples « sites dans une coque ». L'argumentaire : outil métier complet (devis, chantiers, équipe, scan, dictée, notifications) ; l'intégration des notifications natives, de l'appareil photo et du micro natif renforce le dossier.
6. **Compte de démonstration pour les relecteurs** : créer un compte test (jamais le compte propriétaire, qui n'est pas supprimable) avec quelques données, et fournir identifiant + mot de passe dans « Notes pour la révision ».
7. **Hébergement** : Render « gratuit » s'endort ; passer à une offre payante avant la mise en ligne, sinon le relecteur verra des écrans vides.

## 6. Fiches des stores
- **URL de confidentialité** : https://rachidassaouii-a11y.github.io/assawin-frontend/confidentialite.html
- **URL de suppression de compte** (Google) : https://rachidassaouii-a11y.github.io/assawin-frontend/suppression-compte.html
- **Support** : rachid.assaouii@gmail.com — **Catégorie** : Productivité / Professionnel — **Âge** : 4+ / Tous publics.
- **Apple « App Privacy »** : données collectées, liées à l'utilisateur, non utilisées pour le suivi publicitaire : coordonnées (nom, e-mail, téléphone), contenu utilisateur (photos, documents), identifiants. Aucun suivi (« Tracking » = non).
- **Google « Sécurité des données »** : collecte de nom, e-mail, téléphone, photos, fichiers ; chiffrées en transit ; suppression possible (lien ci-dessus) ; pas de partage à des fins publicitaires ; sous-traitants techniques : Render, Neon, Anthropic (IA).
- **Captures d'écran** : iPhone 6,7″ (1290×2796) et 6,5″, iPad 12,9″ si compatible ; Android téléphone (min. 2 par format). Visuel de présentation Google : 1024×500.
- **Texte de description, mots-clés** : à valider par vous (je peux les rédiger).

## 7. À confirmer par le dirigeant
- **Éditeur légal** : Rachid Assaoui, éditeur indépendant. E-mail reporté ; adresse postale et SIRET à ajouter dès qu'ils sont connus dans `cgu.html` et `confidentialite.html` avant l'envoi aux stores.
- La **région d'hébergement** (Render / Neon) à mentionner dans la politique de confidentialité si vous voulez la préciser (UE recommandé).
- Relecture des pages légales par un juriste : ce sont des modèles sérieux mais non des conseils juridiques.
