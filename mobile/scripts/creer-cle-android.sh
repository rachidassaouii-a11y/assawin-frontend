#!/usr/bin/env bash
# Crée la clé de signature Android d'Assawin. À lancer chez vous : la clé et son mot de passe ne doivent passer par personne d'autre.
# Résultat, dans le dossier cle-android (ignoré par Git) : la clé, et sa version texte à coller dans le secret GitHub ANDROID_KEYSTORE_BASE64.
set -euo pipefail
command -v keytool >/dev/null || { echo "keytool est absent : installez Java (JDK 17 ou plus), puis relancez."; exit 1; }
dossier="${1:-cle-android}"; cle="$dossier/assawin-publication.p12"
[ -e "$cle" ] && { echo "Une clé existe déjà : $cle. Elle n'est pas remplacée."; exit 1; }
mkdir -p "$dossier"; chmod 700 "$dossier"
read -rsp "Choisissez un mot de passe (12 caractères au moins, il ne s'affiche pas) : " mdp; echo
[ "${#mdp}" -ge 12 ] || { echo "Mot de passe trop court."; exit 1; }
read -rsp "Retapez-le : " encore; echo
[ "$mdp" = "$encore" ] || { echo "Les deux mots de passe sont différents."; exit 1; }
CLE_MDP="$mdp" keytool -genkeypair -v -storetype PKCS12 -keystore "$cle" -alias assawin -keyalg RSA -keysize 4096 -validity 10950 -dname "CN=Assawin, C=FR" -storepass:env CLE_MDP >/dev/null 2>&1
base64 < "$cle" | tr -d '\n' > "$dossier/ANDROID_KEYSTORE_BASE64.txt"; chmod 600 "$dossier"/*
cat <<FIN

Clé créée : $cle

Dans GitHub, dépôt assawin-frontend > Settings > Secrets and variables > Actions, ajoutez :
  ANDROID_KEYSTORE_BASE64     tout le contenu de $dossier/ANDROID_KEYSTORE_BASE64.txt
  ANDROID_KEYSTORE_PASSWORD   le mot de passe que vous venez de choisir
  ANDROID_KEY_ALIAS           assawin

Gardez une copie de $cle et du mot de passe à deux endroits sûrs, puis supprimez le fichier texte.
FIN
