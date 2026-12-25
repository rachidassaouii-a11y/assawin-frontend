# Assawin sur Android et iPhone

Identifiant : **com.assawin.app** · Enveloppe : **Capacitor 9** (cible Android 17, accepte Android 8 et plus). L'application web du dépôt n'est pas modifiée : elle est copiée dans l'application mobile à chaque compilation.

`README-PUBLICATION.md` garde les fiches des stores. Pour la partie technique, c'est le présent guide qui fait foi.

## Contenu
| Élément | Rôle |
|---|---|
| `capacitor.config.json`, `package.json` | Réglages et modules natifs |
| `scripts/sync-web.js` | Copie l'application web dans `www/`, avec tous les `.js`, et y ajoute le pont natif |
| `src/natif.js` | Barre d'état, empreinte et visage, rappels, notifications, photo, ouverture et partage des fichiers |
| `android/`, `ios/` | Projets natifs |
| `scripts/creer-cle-android.sh` | Crée la clé de signature, chez vous |
| `scripts/essai-emulateur.js` | Essai automatique dans un émulateur |
| `../.github/workflows/build-android.yml` | Compile l'APK de test et le `.aab` signé |

## Secrets GitHub
Dépôt > Settings > Secrets and variables > Actions.

| Secret | Contenu |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Contenu du fichier texte créé par `creer-cle-android.sh` |
| `ANDROID_KEYSTORE_PASSWORD` | Mot de passe choisi pour la clé |
| `ANDROID_KEY_ALIAS` | `assawin` |
| `GOOGLE_SERVICES_JSON` | Tout le contenu de `google-services.json` (Firebase) |

Sans la clé, seul l'APK de test est construit. Sans Firebase, tout fonctionne sauf les alertes et briefings sur téléphone verrouillé. Ces fichiers n'entrent jamais dans le dépôt : il est public.

Côté serveur (Render > Environment), `FIREBASE_SERVICE_ACCOUNT` reçoit le contenu de la clé privée du compte de service Firebase.

## Compiler sur un ordinateur (facultatif)
```bash
cd mobile && npm ci
npm run android     # Android Studio
npm run ios         # Mac avec Xcode
```
Node 24 ou plus, Java 21.

## Reste à faire
1. **iPhone** : projet prêt, jamais compilé. Il faut un compte Apple, un Mac ou un service de compilation, puis la clé APNs et le module Firebase iOS.
2. **Dictée vocale** : absente des vues web natives. Prévoir `@capacitor-community/speech-recognition`.
3. **Hébergement** : le serveur gratuit s'endort. Prévoir une offre sans veille avant les stores.
