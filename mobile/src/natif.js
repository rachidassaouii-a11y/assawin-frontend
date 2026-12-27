/* Pont natif d'Assawin : chargé seulement dans l'application mobile, après l'application web, qu'il ne modifie pas.
   Barre d'état, empreinte et visage, notifications, appareil photo, ouverture et partage des fichiers. */
import { Capacitor, SystemBars, registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";
import { BiometricAuth } from "@aparajita/capacitor-biometric-auth";
import { SecureStorage } from "@aparajita/capacitor-secure-storage";
import { Camera } from "@capacitor/camera";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { LocalNotifications } from "@capacitor/local-notifications";
import { PushNotifications } from "@capacitor/push-notifications";
import { Share } from "@capacitor/share";
import { SplashScreen } from "@capacitor/splash-screen";

const Ecran = registerPlugin("Ecran"), ANDROID = Capacitor.getPlatform() === "android", CONF = window.ASSAWIN_NATIF || {};
const dire = t => { try { toast(t); } catch (e) {} };
const garde = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; };
/* Remplace une fonction globale de l'application web en gardant l'originale */
const envelopper = (nom, f) => { const avant = window[nom]; if (typeof avant === "function") window[nom] = f(avant); };
async function api(chemin, corps, jetons) {
    const r = await fetch(API_URL + "/api/v1/appareils" + chemin, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, jetons), body: JSON.stringify(corps) });
    const d = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(typeof d.detail === "string" ? d.detail : "Action impossible"); e.statut = r.status; throw e; } return d;
}

/* ---------- Barre d'état et écran de démarrage ---------- */
function barre() {
    const clair = document.documentElement.dataset.terrain === "clair";
    SystemBars.setStyle({ style: clair ? "LIGHT" : "DARK" }).catch(() => {});
    if (ANDROID) Ecran.fond({ couleur: clair ? "#F8FAFC" : "#10171B" }).catch(() => {});
}
barre(); new MutationObserver(barre).observe(document.documentElement, { attributes: true, attributeFilter: ["data-terrain"] });
SplashScreen.hide().catch(() => {});

/* ---------- Connexion par empreinte ou visage ----------
   Le mot de passe n'est jamais gardé. Le téléphone conserve dans son coffre une clé révocable, que le serveur échange contre une session. */
const CLE = "connexion_rapide", biometrie = () => BiometricAuth.checkBiometry().then(b => b.isAvailable).catch(() => false);
const lireCle = () => SecureStorage.get(CLE).catch(() => null), montrerBouton = async () => { const b = document.getElementById("btn-bio"); if (b) b.style.display = (await biometrie()) && (await lireCle()) ? "flex" : "none"; };
window.bioDispo = biometrie;
window.proposerBiometrie = async () => { if (garde("assawin_bio_refus") || await lireCle() || !(await biometrie())) return; document.getElementById("bio-offre").style.display = "flex"; };
window.activerBiometrie = async () => {
    const boite = document.getElementById("bio-offre");
    try {
        await BiometricAuth.authenticate({ reason: "Activer la connexion rapide", cancelTitle: "Annuler", androidTitle: "Assawin", androidSubtitle: "Activer la connexion rapide" });
        const d = await api("/cle", { libelle: ANDROID ? "Téléphone Android" : "iPhone" }, { Authorization: "Bearer " + token });
        await SecureStorage.set(CLE, d.cle); dire("Connexion rapide activée");
    } catch (e) { if (!/cancel/i.test(e.code || "")) dire("Connexion rapide non activée. Réessayez à la prochaine connexion."); }
    boite.style.display = "none"; montrerBouton();
};
window.connexionBiometrique = async () => {
    const st = document.getElementById("status"), cle = await lireCle(); st.textContent = "";
    if (!cle) { st.textContent = "Connectez-vous une fois avec votre mot de passe, puis activez la connexion rapide."; return; }
    try { await BiometricAuth.authenticate({ reason: "Se connecter à Assawin", cancelTitle: "Annuler", androidTitle: "Assawin", androidSubtitle: "Connexion rapide" }); }
    catch (e) { st.textContent = /cancel/i.test(e.code || "") ? "" : "Non reconnu. Réessayez ou utilisez votre mot de passe."; return; }
    st.textContent = "Connexion…";
    try { const d = await api("/connexion", { cle }); st.textContent = ""; apresConnexion(d.access_token, false); }
    catch (e) { if (e.statut === 401) { await SecureStorage.remove(CLE).catch(() => {}); montrerBouton(); } st.textContent = e.statut ? e.message : "Pas de réseau. Réessayez."; }
};
montrerBouton(); setTimeout(montrerBouton, 1500);
const social = document.getElementById("oauth-zone"); if (social) social.remove();   // Google refuse la connexion dans une application enveloppée

/* ---------- Salarié : ouvrir son lien personnel dans l'application ---------- */
(() => {
    const ici = document.getElementById("to-register"); if (!ici) return;
    const d = document.createElement("div"); d.style.cssText = "max-width:390px;margin:18px auto 0;text-align:center";
    d.innerHTML = '<button type="button" class="btn btn-secondary" id="natif-lien">Salarié : coller mon lien d\'invitation</button>'; ici.after(d);
    const maj = () => { d.style.display = document.body.classList.contains("logged") ? "none" : ""; }; new MutationObserver(maj).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    d.firstChild.onclick = () => { const v = window.prompt("Collez le lien reçu par SMS ou WhatsApp :") || "", m = /[?&]o=([\w-]{16,})/.exec(v); if (m) ouvDemarrer(m[1]); else if (v) dire("Ce lien n'est pas un lien d'invitation Assawin."); };
})();

/* ---------- Notifications ---------- */
let jetonPush = null, profil = null;   // en-tête d'identification du profil ouvert
const lierTelephone = () => { if (jetonPush && profil) api(profil["X-Ouvrier-Token"] ? "/ouvrier" : "/", { jeton: jetonPush, plateforme: Capacitor.getPlatform() }, profil).catch(() => {}); };
const oublierTelephone = () => { profil = null; return jetonPush ? api("/oublier", { jeton: jetonPush, plateforme: Capacitor.getPlatform() }).catch(() => {}) : Promise.resolve(); };
const ouvrirVue = v => { try { if (ouvJeton) { ouvCharger(); window.scrollTo(0, 0); } else if (v && token) showView(v === "urgence" ? "home" : v); } catch (e) {} };
async function autoriser() {
    let p = await LocalNotifications.checkPermissions(); if (/^prompt/.test(p.display)) p = await LocalNotifications.requestPermissions();
    return p.display === "granted";
}
async function notifications(entete) {
    profil = entete; lierTelephone();
    if (!(await autoriser().catch(() => false))) return;
    if (ANDROID) for (const c of [{ id: "urgences", name: "Interventions urgentes", importance: 5 }, { id: "alertes", name: "Alertes, briefings et messages", importance: 4 }, { id: "pointage", name: "Rappels de pointage", importance: 4 }]) await LocalNotifications.createChannel(Object.assign({ visibility: 1, vibration: true }, c)).catch(() => {});
    if (CONF.push && ANDROID && !jetonPush) PushNotifications.register().catch(() => {});
    if (entete["X-Ouvrier-Token"]) rappels(ptD);
}
PushNotifications.addListener("registration", t => { jetonPush = t.value; lierTelephone(); });
PushNotifications.addListener("pushNotificationReceived", () => { try { if (ouvJeton) ouvCharger(); else if (typeof urCharger === "function") urCharger(); } catch (e) {} });   // application ouverte : l'écran se met à jour tout de suite
PushNotifications.addListener("pushNotificationActionPerformed", a => ouvrirVue(a.notification.data && a.notification.data.vue));
envelopper("apresConnexion", f => (j, v) => { f(j, v); notifications({ Authorization: "Bearer " + j }); });
envelopper("ouvDemarrer", f => j => { f(j); notifications({ "X-Ouvrier-Token": j }); });
envelopper("logout", f => () => oublierTelephone().finally(f));
envelopper("ouvQuitter", () => async () => {
    if (!confirm("Quitter ce profil salarié sur ce téléphone ? Vous pourrez le rouvrir avec votre lien d'invitation.")) return;
    await annulerRappels(); await oublierTelephone(); garde("assawin_ouvrier", null); location.reload();
});

/* ---------- Rappels de pointage ----------
   Programmés dans le téléphone : ils sonnent sans réseau, même si le serveur dort.
   07h00 ou 08h00, puis un second un quart d'heure plus tard si le poste n'est pas pris. Ni week-end, ni jour férié, ni absence prévue. */
let dernierPlan = "";
async function annulerRappels() { const p = await LocalNotifications.getPending().catch(() => null); if (p && p.notifications.length) await LocalNotifications.cancel({ notifications: p.notifications.map(n => ({ id: n.id })) }).catch(() => {}); dernierPlan = ""; }
function planRappels(d, maintenant) {
    if (!d || !d.regime || d.regime === "aucun") return [];
    const h = d.regime === "bureau" ? 8 : 7, auj = agISO(maintenant), out = [], absent = new Set(d.absences || []);
    for (let i = 0, n = 0; i < 45 && n < 20; i++) {   // 20 jours ouvrés d'avance ; iOS n'accepte que 64 rappels en attente
        const j = dlPlus(auj, i); if (!dlOuvre(j) || absent.has(j)) continue; n++;
        if (j === auj && !["attendu", "manquant"].includes(d.statut)) continue;
        const base = Math.round(new Date(j + "T00:00:00Z") / 864e5) * 10;
        [[0, "Prise de poste à 0" + h + "h00", "Pointez dès votre arrivée."], [15, "Vous n'avez pas encore pointé", "Votre prise de poste était prévue à 0" + h + "h00."]].forEach(([m, titre, texte], k) => {
            const at = new Date(j + "T0" + h + ":" + (m ? "15" : "00") + ":00"); if (at > maintenant) out.push({ id: base + k, title: titre, body: texte, channelId: "pointage", schedule: { at, allowWhileIdle: true } });
        });
    }
    return out;
}
async function rappels(d) {
    if (!d || !profil || !profil["X-Ouvrier-Token"]) return;
    const plan = planRappels(d, new Date()), signe = JSON.stringify(plan.map(x => x.id)); if (signe === dernierPlan) return;
    if ((await LocalNotifications.checkPermissions()).display !== "granted") return;
    await annulerRappels(); dernierPlan = signe; if (!plan.length) return;
    let exact = true;   // sans l'autorisation « Alarmes et rappels », Android peut décaler le rappel de quelques minutes
    if (ANDROID) {
        const lu = () => LocalNotifications.checkExactNotificationSetting().then(e => e.exact_alarm === "granted").catch(() => false); exact = await lu();
        if (!exact && !garde("assawin_exact")) { garde("assawin_exact", "1"); if (confirm("Pour sonner à l'heure exacte, les rappels de pointage ont besoin de l'autorisation « Alarmes et rappels ». L'activer maintenant ?")) { await LocalNotifications.changeExactNotificationSetting().catch(() => {}); exact = await lu(); } }
    }
    await LocalNotifications.schedule({ notifications: plan.map(n => Object.assign(n, { isExactNotification: exact })) }).catch(() => { dernierPlan = ""; });
}
envelopper("ptRecevoir", f => d => { f(d); rappels(d).catch(() => {}); });
App.addListener("resume", () => { if (ouvJeton && typeof ptApi === "function") ptApi("/ouvrier", "", null, ouvJeton).then(d => window.ptRecevoir(d)).catch(() => {}); });

/* ---------- Fichiers : PDF, CSV, calendriers ----------
   Une vue web Android ne sait ni télécharger ni afficher un PDF : on l'écrit dans le cache, puis on l'ouvre ou on le partage. */
const nomSur = n => (n || "document").normalize("NFC").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").slice(0, 120);
const EXT = { "application/pdf": ".pdf", "text/csv": ".csv", "text/calendar": ".ics", "text/html": ".html", "image/png": ".png", "image/jpeg": ".jpg", "application/zip": ".zip" };
const enBase64 = b => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => ko(new Error("Lecture impossible")); r.readAsDataURL(b); });
async function ecrire(blob, nom) {
    const type = (blob.type || "").split(";")[0]; nom = nomSur(nom); if (!/\.[a-z0-9]{2,5}$/i.test(nom)) nom += EXT[type] || "";
    return { uri: (await Filesystem.writeFile({ path: "partage/" + nom, data: await enBase64(blob), directory: Directory.Cache, recursive: true })).uri, type: type || "application/octet-stream", nom };
}
const annule = e => /cancel/i.test((e && e.message) || "");
async function partagerBlob(blob, nom) { const f = await ecrire(blob, nom); try { await Share.share({ title: f.nom, files: [f.uri], dialogTitle: "Envoyer ou enregistrer" }); } catch (e) { if (!annule(e)) throw e; } }
async function ouvrirBlob(blob, nom) {
    const f = await ecrire(blob, nom || "Assawin_" + agISO(new Date()));
    if (ANDROID) try { await Ecran.ouvrir({ uri: f.uri, type: f.type }); return; } catch (e) {}   // aucune application pour ce type : on propose le partage
    try { await Share.share({ title: f.nom, files: [f.uri] }); } catch (e) { if (!annule(e)) throw e; }
}
const lire = u => fetch(u).then(r => r.blob()), probleme = () => dire("Ce fichier n'a pas pu être ouvert.");
const local = u => /^(blob|data):/.test(u || "");
const cliquer = HTMLAnchorElement.prototype.click, emettre = HTMLAnchorElement.prototype.dispatchEvent;
const telecharge = a => a.hasAttribute("download") && local(a.href) && (lire(a.href).then(b => partagerBlob(b, a.download)).catch(probleme), true);
HTMLAnchorElement.prototype.click = function () { if (!telecharge(this)) cliquer.call(this); };
HTMLAnchorElement.prototype.dispatchEvent = function (e) { return e.type === "click" && !this.isConnected && telecharge(this) ? true : emettre.call(this, e); };   // jsPDF
document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("a[href]"); if (a && e.isTrusted && telecharge(a)) e.preventDefault(); }, true);
const ouvrirFenetre = window.open.bind(window);
window.open = (u, ...reste) => {
    u = String(u || ""); if (local(u)) { lire(u).then(b => ouvrirBlob(b)).catch(probleme); return { close() {}, focus() {} }; }
    if (u && u !== "about:blank") return ouvrirFenetre(u, ...reste);
    let html = ""; const loc = { set href(v) { window.open(v); } };   // fenêtre remplie après coup : l'adresse ou la page arrive ensuite
    return { closed: false, close() {}, focus() {}, print() {}, get location() { return loc; }, set location(v) { window.open(v); }, document: { open() {}, write(t) { html += t; }, close() { if (html) ouvrirBlob(new Blob([html], { type: "text/html" })).catch(probleme); html = ""; } } };
};
navigator.canShare = d => !!d;
navigator.share = async d => {
    const files = []; for (const f of (d && d.files) || []) files.push((await ecrire(f, f.name)).uri);
    try { await Share.share(Object.assign({ title: d.title, dialogTitle: "Envoyer avec" }, d.text ? { text: d.text } : {}, d.url ? { url: d.url } : {}, files.length ? { files } : {})); }
    catch (e) { const x = new Error(e.message); x.name = annule(e) ? "AbortError" : "Error"; throw x; }
};

/* ---------- Retour vocal ----------
   La page web d'une application Android n'a pas de synthèse vocale : voix.js passe par celle du téléphone. Sur iPhone, celle de la page suffit. */
if (ANDROID) {
    const Voix = registerPlugin("Voix");
    window.vxNatif = { parler: (texte, debit, volume) => Voix.parler({ texte, debit, volume }), couper: () => Voix.couper().catch(() => {}) };
}

/* ---------- Appareil photo ----------
   Les champs « photo » de l'application ouvrent l'appareil natif ; l'image est remise dans le champ, l'application la traite comme avant. */
async function photo(champ, source) {
    const reglages = { quality: 85, targetWidth: 2000, targetHeight: 2000, correctOrientation: true };
    let l; try { l = source === "photo" ? [await Camera.takePhoto(reglages)] : (await Camera.chooseFromGallery(Object.assign({ mediaType: 0, allowMultipleSelection: champ.multiple }, reglages))).results; }
    catch (e) { if (!annule(e)) dire("Appareil photo indisponible. Vérifiez l'autorisation dans les réglages du téléphone."); return; }
    const t = new DataTransfer(); for (const [i, x] of l.entries()) { const b = await (await fetch(x.webPath || Capacitor.convertFileSrc(x.uri))).blob(); t.items.add(new File([b], "photo-" + Date.now() + "-" + i + ".jpg", { type: b.type || "image/jpeg" })); }
    if (!t.files.length) return; champ.files = t.files; champ.dispatchEvent(new Event("change", { bubbles: true }));
}
function choixPhoto(champ) {
    if (champ.hasAttribute("capture")) { photo(champ, "photo"); return; }
    const f = document.createElement("div"); f.setAttribute("role", "dialog"); f.setAttribute("aria-label", "Ajouter une photo"); f.style.cssText = "position:fixed;inset:0;z-index:20000;display:flex;align-items:flex-end;background:rgba(0,0,0,.6)";
    const b = "display:block;width:100%;min-height:54px;margin-top:8px;border-radius:12px;border:1px solid var(--c4-trait2);background:var(--c4-surf);color:var(--c4-txt);font:inherit;font-size:1.02rem;font-weight:600";
    f.innerHTML = '<div style="width:100%;padding:14px;background:var(--c4-fond);border-radius:16px 16px 0 0"><button type="button" data-s="photo" style="' + b + ';background:var(--c4-em);border:0;color:#fff">Prendre une photo</button><button type="button" data-s="galerie" style="' + b + '">Choisir dans la galerie</button><button type="button" style="' + b + ';border:0;background:transparent">Annuler</button></div>';
    f.onclick = e => { const x = e.target.closest("button"); if (x || e.target === f) f.remove(); if (x && x.dataset.s) photo(champ, x.dataset.s); }; document.body.appendChild(f);
}
document.addEventListener("click", e => {
    const c = e.target; if (c instanceof HTMLInputElement && c.type === "file" && (c.accept || "").trim() === "image/*") { e.preventDefault(); e.stopPropagation(); choixPhoto(c); }
}, true);
const cliquerChamp = HTMLInputElement.prototype.click;
HTMLInputElement.prototype.click = function () { if (this.type === "file" && (this.accept || "").trim() === "image/*") choixPhoto(this); else cliquerChamp.call(this); };

/* ---------- Divers ---------- */
const v = document.getElementById("app-version"); if (v) v.textContent = CONF.version || "";
window.majApp = () => dire("L'application se met à jour depuis le Play Store ou l'App Store.");
/* Un profil salarié déjà enregistré s'ouvre avant ce fichier */
if (typeof ouvJeton !== "undefined" && ouvJeton) notifications({ "X-Ouvrier-Token": ouvJeton });
window.__natif = { planRappels };
