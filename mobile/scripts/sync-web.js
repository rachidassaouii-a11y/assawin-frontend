// Copie l'application web (dossier parent) dans mobile/www avant « cap sync ».
// Le service worker n'est pas utile dans l'application native : on ne le copie pas.
const fs = require("fs"), path = require("path");
const src = path.join(__dirname, "..", ".."), dst = path.join(__dirname, "..", "www");
const FICHIERS = ["index.html", "cockpit.html", "manifest.webmanifest", "confidentialite.html", "cgu.html", "suppression-compte.html", "Fiche_Contact_STS.pdf"];
fs.rmSync(dst, { recursive: true, force: true }); fs.mkdirSync(dst, { recursive: true });
for (const f of fs.readdirSync(src)) {
  if (FICHIERS.includes(f) || /\.(png|jpg|jpeg|svg|webp|ico)$/i.test(f)) fs.copyFileSync(path.join(src, f), path.join(dst, f));
}
// Dans l'application native, ne pas enregistrer le service worker (inutile et source de cache périmé).
const p = path.join(dst, "index.html"); let h = fs.readFileSync(p, "utf8");
h = h.replace(/navigator\.serviceWorker\.register\([^)]*\)/g, "Promise.resolve()");
fs.writeFileSync(p, h);
console.log("www prêt :", fs.readdirSync(dst).length, "fichiers");
