/* Approvisionnement et logistique : d'où vient le matériel, où le recevoir ou le retirer, et trois dates.
   L'alerte rouge vient du serveur : date confirmée après la date butoir, ou butoir passée sans matériel. Aucun prix ici, les salariés lisent ces cartes. */
let apD = { appros: [], points: [], depot: null }, apC = null, apSite = null;
const AP_CAMION = '<path d="M3 6.500h11v10H3zM14 10h4l3 3.200v3.300h-7z"/><circle cx="7.500" cy="17.500" r="2"/><circle cx="17" cy="17.500" r="2"/>', AP_SAC = '<path d="M5 8h14l-1 12.500H6zM9 8V6.500a3 3 0 0 1 6 0V8"/>';
async function apApi(chemin, methode, corps, jeton) {
    let r; try { r = await fetch(API_URL + "/api/v1/appros" + chemin, { method: methode || "GET", headers: jeton ? { "Content-Type": "application/json", "X-Ouvrier-Token": jeton } : authHeaders(), body: corps ? JSON.stringify(corps) : undefined }); }
    catch (e) { throw new Error(methode ? "Pas de réseau : rien n'est enregistré." : "Pas de réseau."); }
    let d = null; try { d = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error(msgErreur(d, "Action impossible", r.status));
    return d;
}
const apJ = iso => new Date(iso.length > 10 ? iso : iso + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }), apH = iso => iso.slice(11, 16).replace(":", "h");
const apGps = a => "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(a);

/* ---------- Carte, la même pour la direction et le salarié ---------- */
function apCarte(a, qui) {
    const r = a.mode === "retrait", col = (t, v, s, c) => '<div' + (c ? ' class="' + c + '"' : "") + '><small>' + t + '</small><b>' + v + '</b><span>' + s + '</span></div>', nom = a.fournisseur || (a.origine === "depot" ? "Réassort stock" : "");
    return '<div class="ap-carte' + (a.recu ? " recu" : a.alerte ? " alerte" : "") + '"><div class="ap-h">' + urIco(r ? AP_SAC : AP_CAMION, 18) + '<b>' + (r ? "À récupérer" : "Livraison sur chantier") + '</b>' + (a.recu ? '<span class="ap-ok">' + (r ? "Récupéré" : "Reçu") + (a.recu_par ? " par " + tEsc(a.recu_par) : "") + '</span>' : "") + '</div>' +
        '<p>' + tEsc(a.materiaux) + (a.commande_ref ? ' <span>· Cmd n° ' + tEsc(a.commande_ref) + '</span>' : "") + '</p>' +
        (a.recu ? "" : (nom || a.adresse || a.horaires ? '<div class="ap-lieu"><div>' + (nom ? '<b>' + tEsc(nom) + '</b>' : "") + (a.adresse ? tEsc(a.adresse) : "") + (a.horaires ? '<small>' + tEsc(a.horaires) + '</small>' : "") + '</div>' + (a.adresse ? '<a target="_blank" rel="noopener" href="' + apGps(a.adresse) + '" aria-label="Itinéraire vers ' + tEsc(a.adresse) + '">' + urIco(UR_LIEU, 16) + 'GPS</a>' : "") + '</div>' : "") +
        '<div class="ap-dates' + (a.commande_le || a.commande_ref ? "" : " deux") + '">' + col("Demandé pour", a.butoir ? apJ(a.butoir) : "—", a.butoir ? "Butoir " + apH(a.butoir) : "Sans butoir") + (a.commande_le || a.commande_ref ? col("Commandé le", a.commande_le ? apJ(a.commande_le) : "—", "Commandé") : "") +
        col(r ? "Retrait" : "Livraison", a.dispo_le ? apJ(a.dispo_le) : "—", a.dispo_le ? (r ? "Prêt à " : "Vers ") + apH(a.dispo_le) : "À confirmer", a.dispo_le ? (a.alerte ? "ko" : "ok") : "") + '</div>' + (a.alerte ? '<div class="ap-al" role="alert">' + tEsc(a.alerte) + '</div>' : "")) +
        (qui ? '<div class="ap-act">' + (qui === "dir" && !a.recu ? '<button type="button" onclick="event.stopPropagation();apOuvrir(\'' + a.id + '\')">Modifier</button>' : "") + '<button type="button" onclick="event.stopPropagation();apRecu(\'' + a.id + '\',' + !a.recu + ')">' + (a.recu ? "Annuler la réception" : r ? "Matériel récupéré" : "Matériel reçu") + '</button></div>' : "") + '</div>';
}

/* ---------- Champs, partagés par « Intervention rapide » et la fiche du chantier ---------- */
const apSeg = (id, t, l, v) => '<div role="group" aria-label="' + t + '"><span class="ur-t">' + t + '</span><div class="ap-seg" id="' + id + '">' + l.map(x => '<button type="button" data-v="' + x[0] + '" aria-pressed="' + (x[0] === v) + '" onclick="apChoix(this)">' + x[1] + '</button>').join("") + '</div></div>';
const apVal = id => ckEl(id).querySelector('[aria-pressed="true"]').dataset.v;
const apRang = (id, titre, type, v) => '<label class="ap-rang"><span' + (id === "ap-dispo" ? ' id="ap-dispo-t"' : "") + '>' + titre + '</span><input type="' + type + '" id="' + id + '" value="' + v + '"></label>';
function apChamps(a, leger) {   // leger : dans l'alerte urgente, la suite n'apparaît que si un matériel est écrit
    a = a || { origine: "fournisseur", mode: "livraison" }; const v = x => tEsc(x || "");
    return (leger ? '<label>Matériel<input type="text" id="ap-mat" maxlength="500" autocomplete="off" placeholder="Facultatif. Ex. raccords Ø20, vanne"></label>' : '<label>Matériel<textarea id="ap-mat" rows="2" maxlength="500" placeholder="Ex. raccords cuivre Ø20, vanne">' + v(a.materiaux) + '</textarea></label>') +
        '<div id="ap-suite"' + (leger ? ' style="display:none"' : "") + '>' + apSeg("ap-origine", "Origine", [["fournisseur", "Appro fournisseur"], ["depot", "Réassort stock"]], a.origine) + apSeg("ap-mode", "Mode", [["livraison", "Livraison chantier"], ["retrait", "À récupérer"]], a.mode) +
        '<div class="ap-adr"><label><span id="ap-adr-t"></span><input type="text" id="ap-adr" maxlength="200" autocomplete="off" list="ap-lieux" value="' + v(a.adresse_propre) + '"' + (a.adresse_propre ? "" : ' data-auto="1"') + '></label><a id="ap-gps" target="_blank" rel="noopener" aria-label="Voir l\'itinéraire">' + urIco(UR_LIEU, 17) + 'GPS</a></div>' +
        '<datalist id="ap-lieux">' + apD.points.map(p => '<option value="' + tEsc(p.adresse) + '">' + tEsc(p.nom || "Dépôt") + '</option>').join("") + '</datalist>' + apRang("ap-butoir", "Date butoir", "datetime-local", v(a.butoir)) + apRang("ap-dispo", "", "datetime-local", v(a.dispo_le)) + '<div id="ap-bilan" aria-live="polite"></div>' +
        (leger ? "" : '<details class="ap-plusinfo"' + (a.fournisseur || a.commande_ref || a.commande_le || a.horaires ? " open" : "") + '><summary>Fournisseur et commande</summary><label class="ap-f">Fournisseur<input type="text" id="ap-four" maxlength="120" list="ap-liste" autocomplete="off" value="' + v(a.fournisseur) + '"></label><datalist id="ap-liste">' + [...new Set(apD.points.map(p => p.nom).filter(Boolean))].map(n => '<option value="' + tEsc(n) + '">').join("") + '</datalist>' +
            '<label class="ap-r">Ouverture du comptoir<input type="text" id="ap-hor" maxlength="120" placeholder="Ex. ouvre à 07h00" value="' + v(a.horaires) + '"></label><div class="iv-deux ap-f"><label>Commandé le<input type="date" id="ap-cde" value="' + v(a.commande_le) + '"></label><label>N° de commande<input type="text" id="ap-ref" maxlength="60" autocomplete="off" value="' + v(a.commande_ref) + '"></label></div></details>') + '</div>';
}
function apChoix(b) { b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); const m = ckEl("ap-adr"); if (m.dataset.auto) m.value = ""; apMaj(); if (ckEl("ur-ok")) urMaj(); }
function apMaj(e) {
    if (!ckEl("ap-mode")) return; const r = apVal("ap-mode") === "retrait", dep = apVal("ap-origine") === "depot", adr = ckEl("ap-adr"), f = ckEl("ap-four"), hor = ckEl("ap-hor"), four = f ? f.value.trim().toLowerCase() : "";
    if (!f) ckEl("ap-suite").style.display = apAttendu() ? "" : "none";
    if (e && e.target === adr) { if (adr.value) delete adr.dataset.auto; else adr.dataset.auto = "1"; }
    if (adr.dataset.auto && !(e && e.target === adr)) {   // préremplie tant qu'elle n'a pas été corrigée à la main
        const p = r ? apD.points.find(x => dep ? x.origine === "depot" : x.origine === "fournisseur" && four && (x.nom || "").toLowerCase() === four) : null;
        adr.value = r ? p ? p.adresse : dep ? apD.depot || "" : "" : apSite || ""; if (p && hor && !hor.value) hor.value = p.horaires || "";
    }
    ckEl("ap-suite").querySelectorAll(".ap-f").forEach(x => x.style.display = dep ? "none" : ""); if (hor) hor.parentNode.style.display = r ? "" : "none"; const d3 = ckEl("ap-suite").querySelector(".ap-plusinfo"); if (d3) d3.style.display = dep && !r ? "none" : "";
    ckEl("ap-adr-t").textContent = r ? "Adresse de retrait" : "Adresse de livraison"; ckEl("ap-dispo-t").textContent = r ? "Prêt le" : "Livraison"; const g = ckEl("ap-gps"), ad = adr.value.trim(); g.classList.toggle("off", ad.length < 4); if (ad.length > 3) g.href = apGps(ad); else g.removeAttribute("href");
    const b = ckEl("ap-butoir").value, d = ckEl("ap-dispo").value; ckEl("ap-bilan").innerHTML = b && d && d > b ? '<div class="ck-alerte">Le matériel arrive après la date butoir.</div>' : ""; const ok = ckEl("ap-ok"); if (ok) ok.disabled = !apValide();
}
const apAttendu = () => ckEl("ap-mat").value.trim().length > 1, apValide = () => apAttendu() && (apVal("ap-mode") !== "retrait" || ckEl("ap-adr").value.trim().length > 3);
function apLire() {
    const r = apVal("ap-mode") === "retrait", dep = apVal("ap-origine") === "depot", t = id => ckEl(id) && ckEl(id).value.trim() || null, adr = t("ap-adr"), p = !ckEl("ap-four") && r && apD.points.find(x => x.adresse === adr && (x.origine === "depot") === dep) || {};   // lieu déjà connu : son nom et ses horaires suivent
    return { origine: apVal("ap-origine"), materiaux: t("ap-mat"), fournisseur: dep ? null : t("ap-four") || p.nom || null, mode: apVal("ap-mode"), adresse: !r && adr === apSite ? null : adr, horaires: r ? t("ap-hor") || p.horaires || null : null, butoir: t("ap-butoir"), commande_le: dep ? null : t("ap-cde"), commande_ref: dep ? null : t("ap-ref"), dispo_le: t("ap-dispo") };
}
function apChantierChange(adresse) { apSite = adresse || null; apMaj(); }

/* ---------- Direction : ajouter, modifier, recevoir ---------- */
function apOuvrir(id, pid) {
    const a = id ? apTous().find(x => x.id === id) : null; if (id && !a) { toast("Matériel introuvable, rechargez l'écran."); return; } apC = a ? a : { projet_id: pid };
    apSite = a ? (a.mode === "livraison" && !a.adresse_propre ? a.adresse : null) : suiviCourant && suiviCourant.id_projet === pid ? suiviCourant.adresse || null : null;
    if (a && !apSite) { const c = ivD && ivD.chantiers.find(x => x.id === a.projet_id); apSite = c ? c.adresse || null : suiviCourant && suiviCourant.id_projet === a.projet_id ? suiviCourant.adresse || null : null; }
    ckModal(a ? "Modifier le matériel" : "Matériel à prévoir", '<div class="ck-champs ap-form" oninput="apMaj(event)">' + apChamps(a) + '</div>' + (a ? '<button type="button" class="chip-btn iv-suppr" onclick="apSupprimer()">Supprimer ce matériel</button>' : ""), '<button type="button" class="btn-primary" id="ap-ok" onclick="apEnregistrer()">' + (a ? "Enregistrer" : "Ajouter le matériel") + '</button>'); apMaj();
}
function apEnregistrer() { ckFaire(async () => { await apApi(apC.id ? "/" + apC.id : "/", apC.id ? "PUT" : "POST", Object.assign(apLire(), { projet_id: apC.projet_id })); ckFermer(); toast(apC.id ? "Matériel mis à jour" : "Matériel ajouté"); await apRafraichir(); }); }
function apSupprimer() { if (!confirm("Supprimer ce matériel ? Il disparaîtra aussi du planning de l'équipe.")) return; ckFaire(async () => { await apApi("/" + apC.id, "DELETE"); ckFermer(); toast("Matériel supprimé"); await apRafraichir(); }); }
function apRecu(id, recu) {
    if (typeof ouvJeton !== "undefined" && ouvJeton) { ckFaire(async () => { await apApi("/ouvrier/" + id + "/recu", "POST", { recu }, ouvJeton); toast(recu ? "La direction est prévenue." : "Réception annulée"); ouvCharger(); }); return; }
    ckFaire(async () => { await apApi("/" + id + "/recu", "POST", { recu }); toast(recu ? "Matériel reçu" : "Réception annulée"); await apRafraichir(); });
}
let apCh = [];   // historique du chantier affiché
const apTous = () => apD.appros.concat(apCh, urL.flatMap(u => u.materiel || []));
async function apCharger() { if (typeof token === "undefined" || !token) return; try { apD = await apApi("/"); } catch (e) { return; } apRetards(); if (ckEl("view-planning").classList.contains("active") && agEtat.charge) agRendre(); }
async function apRafraichir() { await apCharger(); await urCharger(); if (ckEl("ap-chantier") && suiviCourant) apChantier(suiviCourant.id_projet); }
async function apChantier(pid) {   // carte de la fiche chantier
    const z = ckEl("ap-chantier"); if (!z) return; let l; try { l = await apApi("/?projet_id=" + pid); } catch (e) { z.querySelector(".ap-corps").innerHTML = '<p class="hint-line">' + tEsc(e.message) + '</p>'; return; }
    if (!suiviCourant || suiviCourant.id_projet !== pid || !ckEl("ap-chantier")) return; apCh = l.appros; apD.points = l.points; apD.depot = l.depot; const v = apCh.filter(a => !a.recu), r = apCh.filter(a => a.recu);
    ckEl("ap-chantier").querySelector(".ap-corps").innerHTML = (v.length ? v.map(a => apCarte(a, "dir")).join("") : '<p class="hint-line">Rien à recevoir sur ce chantier.</p>') + (r.length ? '<details class="ap-recus"><summary>Déjà reçu (' + r.length + ')</summary>' + r.map(a => apCarte(a, "dir")).join("") + '</details>' : "");
}
const apSection = d => estDemo(d.id_projet) ? "" : '<div class="sv-card" id="ap-chantier"><div class="sv-t">Approvisionnements</div><div class="ap-corps"><p class="hint-line">Chargement…</p></div><button type="button" class="btn btn-secondary ap-nouveau" onclick="apOuvrir(null,\'' + d.id_projet + '\')">Ajouter du matériel</button></div>';

/* ---------- Accueil et Planning ---------- */
function apRetards() { if (window.acMaj) acMaj(); }
const apLigne = a => '<button type="button" class="ap-l' + (a.alerte ? " alerte" : "") + '" onclick="apOuvrir(\'' + a.id + '\')">' + urIco(a.mode === "retrait" ? AP_SAC : AP_CAMION, 18) + '<span><b>' + (a.mode === "retrait" ? "Retrait" : "Livraison") + (a.dispo_le ? " " + apJ(a.dispo_le) + " à " + apH(a.dispo_le) : a.butoir ? " attendu" + (a.mode === "retrait" ? "" : "e") + " pour le " + apJ(a.butoir) : " à confirmer") + '</b><small>' + tEsc(a.materiaux) + (a.fournisseur ? " · " + tEsc(a.fournisseur) : "") + '</small>' + (a.alerte ? '<em>' + tEsc(a.alerte) + '</em>' : "") + '</span></button>';
const apDe = k => apD.appros.filter(a => (a.projet_id || "u-" + a.urgence_id) === k);
const apJour = a => (a.dispo_le || a.butoir || "").slice(0, 10), apDuJour = iso => apD.appros.filter(a => apJour(a) === iso);
function apSeuls(cles, iso) {   // matériel des chantiers sans équipe programmée sur la période affichée
    const g = new Map(); apD.appros.filter(a => !cles.has(a.projet_id || "u-" + a.urgence_id) && (!iso || apJour(a) === iso)).forEach(a => { const k = a.projet_id || "u-" + a.urgence_id; g.has(k) ? g.get(k).push(a) : g.set(k, [a]); });
    return [...g.values()].map(l => '<div class="pl-c seche"><h3>' + tEsc(l[0].chantier || "Chantier") + '</h3>' + l.map(apLigne).join("") + '</div>').join("");
}
(() => { const f = window.apresConnexion; window.apresConnexion = function (j, v) { f(j, v); apCharger(); }; if (typeof token !== "undefined" && token) apCharger(); })();

/* ---------- Salarié ---------- */
function apPour(x, vus) {   // chaque matériel une seule fois, sur la première intervention concernée
    const l = ((window._ouvDonnees || {}).appros || []).filter(a => !vus.has(a.id) && (a.urgence_id ? a.urgence_id === x.urgence_id : a.projet_id && a.projet_id === x.projet_id)); l.forEach(a => vus.add(a.id));
    return l.map(a => apCarte(a, "ouv")).join("");
}
const apResume = l => (l || []).filter(a => !a.recu).map(a => { const r = a.mode === "retrait"; return '<div class="ap-res">' + urIco(r ? AP_SAC : AP_CAMION, 18) + '<span><b>' + (r ? "À récupérer" : "Livré sur place") + ' :</b> ' + tEsc(a.materiaux) + (a.butoir ? " · Butoir " + apJ(a.butoir) + " " + apH(a.butoir) : "") + (a.dispo_le ? " · " + (r ? "Prêt " : "Livraison ") + (a.butoir && a.butoir.slice(0, 10) === a.dispo_le.slice(0, 10) ? "" : apJ(a.dispo_le) + " ") + apH(a.dispo_le) : "") + '</span></div>' + (r && a.adresse ? '<a target="_blank" rel="noopener" href="' + apGps(a.adresse) + '">' + urIco(UR_LIEU, 16) + tEsc((a.fournisseur ? a.fournisseur + ", " : "") + a.adresse) + '</a>' : ""); }).join("");
