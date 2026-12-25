// Prépare mobile/www à partir de l'application web (dossier parent), sans rien changer à celle-ci.
// Ajoute le pont natif (src/natif.js) et embarque la bibliothèque PDF, pour ne dépendre d'aucun site au démarrage.
const fs = require("fs"), path = require("path"), esbuild = require("esbuild");
const racine = path.join(__dirname, ".."), src = path.join(racine, ".."), dst = path.join(racine, "www");
const PAGES = ["index.html", "cockpit.html", "confidentialite.html", "cgu.html", "suppression-compte.html"], EXCLUS = ["sw.js"];
fs.rmSync(dst, { recursive: true, force: true }); fs.mkdirSync(path.join(dst, "lib"), { recursive: true });
for (const f of fs.readdirSync(src)) if (PAGES.includes(f) || (!EXCLUS.includes(f) && /\.(js|css|png|jpg|jpeg|svg|webp|ico)$/i.test(f))) fs.copyFileSync(path.join(src, f), path.join(dst, f));

const page = path.join(dst, "index.html"); let h = fs.readFileSync(page, "utf8");
const change = (motif, par, quoi) => { if (!motif.test(h)) throw new Error("sync-web : « " + quoi + " » introuvable dans index.html"); h = h.replace(motif, par); };
fs.copyFileSync(path.join(racine, "node_modules/jspdf/dist/jspdf.umd.min.js"), path.join(dst, "lib/jspdf.umd.min.js"));
change(/<script src="https:\/\/cdnjs\.cloudflare\.com\/[^"]*jspdf[^>]*><\/script>/, '<script src="lib/jspdf.umd.min.js"></script>', "jsPDF");
change(/<script>try\{if\("serviceWorker"in navigator\)[\s\S]*?<\/script>\n?/, "", "service worker");   // inutile dans l'application, et source de cache périmé
change(/<link rel="manifest"[^>]*>\n?/, "", "manifeste");
// Sans google-services.json, demander un jeton Firebase ferait planter Android : le pont natif ne le demande alors pas.
const natif = { push: fs.existsSync(path.join(racine, "android/app/google-services.json")), version: process.env.VERSION_NAME || require("../package.json").version };
const fin = h.lastIndexOf("</body>"); if (fin < 0) throw new Error("sync-web : </body> introuvable");
h = h.slice(0, fin) + "<script>window.ASSAWIN_NATIF=" + JSON.stringify(natif) + "</script>\n<script src=\"natif.js\"></script>\n" + h.slice(fin);
fs.writeFileSync(page, h);

const manquants = [...h.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1].split("?")[0]).filter(f => /^https?:/.test(f) || (f !== "natif.js" && !fs.existsSync(path.join(dst, f))));
if (manquants.length) throw new Error("sync-web : scripts absents de l'application : " + manquants.join(", "));
esbuild.buildSync({ entryPoints: [path.join(racine, "src/natif.js")], outfile: path.join(dst, "natif.js"), bundle: true, format: "iife", target: ["chrome108", "safari16"], minify: true, legalComments: "none" });
console.log("www prêt : " + fs.readdirSync(dst).length + " fichiers, notifications Firebase " + (natif.push ? "actives" : "inactives (google-services.json absent)"));
