/* ---------- Formules : le serveur vérifie l'accès, l'écran explique ---------- */
const FORMULES = { essentiel: "Essentiel", pro: "Pro", premium: "Premium" };
const FM_ICO = '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', fmRang = p => Object.keys(FORMULES).indexOf(p);
const formuleA = min => !company || !company.plan_abonnement || fmRang(company.plan_abonnement) >= fmRang(min);      // serveur plus ancien ou société pas encore lue : le serveur tranchera
const formuleVoir = () => window.open("tarifs.html" + (company && company.plan_abonnement ? "?f=" + company.plan_abonnement : ""), "_blank", "noopener");
const formuleMaj = () => { const z = document.getElementById("ma-formule"); if (z) z.textContent = company && company.plan_abonnement ? " : " + FORMULES[company.plan_abonnement] : "s"; };
function formuleOk(min, quoi) {
    if (formuleA(min)) return true;
    ckModal("Formule " + FORMULES[min], '<div class="po-carte sk-vide">' + urIco(FM_ICO, 40) + '<b>' + quoi + ' fait partie de la formule ' + FORMULES[min] + '</b><p>Votre société est en formule ' + FORMULES[company.plan_abonnement] + '. Vos données et vos devis restent accessibles.</p></div>', '<button type="button" class="btn-primary" onclick="ckFermer();formuleVoir()">Voir les formules</button>');
    return false;
}
/* Pôle Clients : demandes de devis reçues par la page publique (demande-devis.html), résumées et pré-chiffrées par le serveur.
   Aucun prix n'est calculé ici : le brouillon s'ouvre dans l'éditeur de devis habituel. */
let dmD = null, dmFiltre = null, dmProfil = null, dmVu = null, dmSuivi = null;
const DM_ICO = '<path d="M4 5h16v12H9l-5 4z"/><path d="M8 9h8M8 13h5"/>';
const DM_ST = { nouveau: ["Nouveau", "bleu"], en_etude: ["En étude", "mod"], converti: ["Converti", "ok"], archive: ["Archivé", "gris"] };
const DM_PROFIL = { particulier: "Particulier", investisseur: "Investisseur", entreprise: "Entreprise (pro)" }, DM_BIEN = { maison: "Maison", appartement: "Appartement", local_professionnel: "Local professionnel" }, DM_AGE = { oui: "Oui", non: "Non", inconnu: "Le client ne sait pas" };
const DM_TYPE = { construction: "Construction", renovation_complete: "Rénovation complète", renovation_partielle: "Rénovation partielle", extension: "Extension", intervention: "Intervention rapide" };
const DM_BUD = { inconnu: "Non précisé", moins_20k: "Moins de 20 000 €", "20k_50k": "20 000 à 50 000 €", "50k_150k": "50 000 à 150 000 €", plus_150k: "Plus de 150 000 €" };
const DM_DEL = { des_que_possible: "Dès que possible", "3_mois": "Dans les 3 mois", "6_mois": "Dans les 6 mois", renseignement: "Simple renseignement", inconnu: "Non précisé" };
const DM_COH = { "cohérent": ["Budget cohérent", "ok"], "sous-estimé": ["Budget sous-estimé", "crit"], "à préciser": ["Budget à préciser", "mod"] };
const dmTitre = d => DM_TYPE[d.type_projet] + (d.surface_m2 ? ", " + Number(d.surface_m2).toLocaleString("fr-FR") + "\u00a0m²" : ""), dmNom = d => (d.profil_client === "entreprise" && d.raison_sociale) || (d.prenom + " " + d.nom).trim();
const dmEnCours = d => d.analyse_statut === "en_attente" || d.analyse_statut === "en_cours", dmVisible = () => ckEl("view-demandes").classList.contains("active");
/* Décor : un tracé par type de projet, le même paysage de chantier en tête de liste et de fiche */
const DM_TI = { construction: '<path d="M7 21V4M4 21h6M4 7h16M7 4l9 3M17 7v5M14.500 12h5v4h-5z"/>', renovation_complete: '<path d="m3 11 9-7 9 7M6 9v11h12V9M10 20v-6h4v6"/>', renovation_partielle: '<rect x="4" y="4" width="13" height="5" rx="1.500"/><path d="M17 6.500h3V12h-8v3M10.500 15h3v6h-3z"/>', extension: '<path d="m2 11 6-6 6 6M4 9.500V20h16v-8h-8M16 14v3M14.500 15.500h3"/>', intervention: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>' };
const DM_IC = { lieu: '<path d="M12 21s7-6.200 7-11a7 7 0 0 0-14 0c0 4.800 7 11 7 11z"/><circle cx="12" cy="10" r="2.500"/>', budget: '<path d="M17.500 6.500a7 7 0 1 0 0 11M4 10.500h9M4 13.500h8"/>', delai: '<rect x="4" y="5" width="16" height="15" rx="2.500"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>', bien: '<path d="m3 11 9-7 9 7M6 9v11h12V9"/>', age: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>', recu: '<path d="M4 13v6h16v-6M4 13l2.500-8h11L20 13M4 13h5l1 2.500h4l1-2.500h5"/>', pro: '<rect x="4" y="8" width="16" height="11" rx="2"/><path d="M9 8V5h6v3M4 13h16"/>', tel: '<path d="M6 3h3l2 5-2.500 1.800a12 12 0 0 0 5.700 5.700L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="m4 7.500 8 6 8-6"/>', etude: '<path d="M6 3h8l4 4v5M6 3v18h5M9 9h5M9 13h3"/><circle cx="16" cy="17" r="3"/><path d="m18.500 19.500 2.500 2"/>', ok: '<circle cx="12" cy="12" r="8.500"/><path d="m8 12.500 2.800 2.800L16 9.500"/>', boite: '<path d="M3 5h18v4H3zM5 9v11h14V9M10 13h4"/>', ia: '<path d="M11 4c.8 4.500 2.500 6.200 7 7-4.500.8-6.200 2.500-7 7-.8-4.500-2.500-6.200-7-7 4.500-.8 6.200-2.500 7-7zM19 16v4M17 18h4"/>', question: '<path d="M4 5h16v12H9l-5 4zM10 9a2 2 0 1 1 2.500 2c-.4.200-.5.500-.5 1M12 14.200v.1"/>', devis: '<path d="M6 3h8l4 4v14H6zM9 11h6M9 15h6"/>' };
const DM_DECOR = '<svg class="dm-decor" viewBox="0 0 249.5 238.6" aria-hidden="true"><path class="dm-pd" d="M3 162.4L129.9 235.6M40.7 144.6L166.5 217.2M47.6 209.2L203.1 119.5M123 213.2L246.5 141.9M4.1 181.5L145.9 99.7M123 99.7L241.9 168.3"/><path class="dm-pf" d="M100.2 178.9L180.2 132.7L180.2 81.2L100.2 127.4z"/><path class="dm-pf" d="M54.4 152.5L100.2 178.9L100.2 127.4L77.3 82.5L54.4 101z"/><path class="dm-pv" d="M58.4 129.7L96.2 151.5L96.2 125.5L77.3 88.5L58.4 103.7zM108.2 141.9L117.3 136.6L117.3 122.8L108.2 128.1zM119.6 135.3L128.7 130L128.7 116.2L119.6 121.5zM149.3 118.2L158.5 112.9L158.5 99L149.3 104.3zM160.8 111.6L169.9 106.3L169.9 92.4L160.8 97.7z"/><path class="dm-pn" d="M65.9 134L65.9 97.7M72.2 137.6L72.2 92.6M77.3 140.6L77.3 88.5M82.4 143.6L82.4 98.6M88.7 147.2L88.7 110.9M58.4 109.9L96.2 131.7M112.7 139.3L112.7 125.4M124.2 132.7L124.2 118.8M153.9 115.5L153.9 101.7M165.3 108.9L165.3 95.1M44.2 108.1L134.5 56M44.2 108.1L72.2 85.5L162.5 33.4L134.5 56z"/><path class="dm-pm" d="M44.2 108.1L72.2 85.5"/><path class="dm-pf" d="M72.2 85.5L100.2 140.5L190.5 88.3L162.5 33.4z"/><path class="dm-pn" d="M75 87.8L100.7 134.9L185.3 86L159.6 39zM84.2 78.6L84.2 110.2M84.2 110.2L107 123.4M84.2 106.3L96.7 103.3M96.7 103.3L96.7 117.5M102.5 68L102.5 99.7M102.5 99.7L125.3 112.9M102.5 95.7L115 92.7M115 92.7L115 106.9M120.7 57.4L120.7 89.1M120.7 89.1L143.6 102.3M120.7 85.2L133.3 82.1M133.3 82.1L133.3 96.4M139 46.9L139 78.6M139 78.6L161.9 91.8M139 74.6L151.6 71.6M151.6 71.6L151.6 85.8M156.2 37L156.2 68.7M156.2 68.7L179 81.9M156.2 64.7L168.8 61.7M168.8 61.7L168.8 75.9M102.5 68L148.8 112.4M139 46.9L184.2 92M72.2 117.2L157.3 68"/><path class="dm-pm" d="M84.2 78.6L112.2 133.5M102.5 68L130.5 123M120.7 57.4L148.8 112.4M139 46.9L167 101.9M156.2 37L184.2 92"/><path class="dm-pf" d="M139 156.4L180.2 180.2L180.2 151.2L139 127.4z"/><path class="dm-pf" d="M180.2 180.2L221.3 156.4L221.3 127.4L180.2 151.2z"/><path class="dm-pf" d="M139 127.4L180.2 151.2L221.3 127.4L180.2 103.6z"/><path class="dm-pn" d="M144.8 127.4L180.2 147.9L215.6 127.4L180.2 106.9zM139 127.4L139 117.5M180.2 151.2L180.2 141.3M221.3 127.4L221.3 117.5M159.6 139.3L159.6 129.4M200.8 139.3L200.8 129.4M194.1 162.3L194.1 150.4M200.2 158.8L200.2 146.9M206.3 155.3L206.3 143.4M99 182.8L136.7 204.6L176.8 181.5M118.5 168.3L118.5 145.9M102.5 148.8L139 127.7M136.7 168.6L173.3 147.5"/><path class="dm-pm" d="M139 117.5L180.2 141.3M180.2 141.3L221.3 117.5M180.2 93.7L221.3 117.5M136.7 197.4L136.7 171M134.2 195.9L134.2 169.5M172.2 176.9L172.2 150.5M169.7 175.5L169.7 149.1M104.7 147.5L140.8 168.3M108.9 145.1L144.9 165.9M113 142.7L149 163.5M117.1 140.3L153.1 161.1M121.2 138L157.2 158.8M125.3 135.6L161.3 156.4M129.4 133.2L165.4 154M133.5 130.8L169.6 151.6M137.7 128.5L173.7 149.3"/><path class="dm-pv" d="M188.2 165.7L212.2 151.8L212.2 139.9L188.2 153.8zM102.5 177.6L136.7 197.4L173.3 176.2L139 156.4zM107 174.9L129.9 161.7L129.9 139.3L107 152.5zM102.5 151.2L136.7 171L173.3 149.8L139 130z"/><path class="dm-pf" d="M20.1 149.2L65.9 175.6L100.2 155.8L54.4 129.4z"/><path class="dm-pf" d="M20.1 153.8L65.9 180.2L65.9 175.6L20.1 149.2z"/><path class="dm-pf" d="M65.9 180.2L100.2 160.4L100.2 155.8L65.9 175.6z"/><path class="dm-pn" d="M27 149.2L65.9 171.6L96.7 153.8L57.9 131.4z"/><path class="dm-pf" d="M20.1 172.3L24.7 174.9L24.7 156.4L20.1 153.8z"/><path class="dm-pf" d="M24.7 174.9L29.3 172.3L29.3 153.8L24.7 156.4z"/><path class="dm-pf" d="M61.3 196L65.9 198.7L65.9 180.2L61.3 177.6z"/><path class="dm-pf" d="M65.9 198.7L70.4 196L70.4 177.6L65.9 180.2z"/><path class="dm-pm" d="M54.4 118.8L20.1 138.6M20.1 138.6L65.9 165M65.9 165L100.2 145.2"/><path class="dm-pn" d="M20.1 149.2L20.1 138.6M35.4 158L35.4 147.4M50.6 166.7L50.6 156.2M65.9 175.6L65.9 165M83 165.7L83 155.1M37.3 139.3L37.3 128.7M49.3 60.4L139.6 8.3M8.7 178.9L54.4 205.3M156.2 208.6L233.9 163.7M239.6 148.5L239.6 119.5M5.3 170.3L5.3 138.6"/><path class="dm-pa" d="M49.3 60.4L53 59.7L51.8 57.6zM139.6 8.3L137.1 11.1L135.9 9zM8.7 178.9L11.2 181.7L12.4 179.7zM54.4 205.3L50.7 204.5L51.9 202.5zM156.2 208.6L159.9 207.8L158.7 205.8zM233.9 163.7L231.4 166.5L230.2 164.5zM239.6 148.5L240.8 144.9L238.4 144.9zM239.6 119.5L240.8 123.1L238.4 123.1zM5.3 170.3L6.5 166.7L4.1 166.7zM5.3 138.6L6.5 142.2L4.1 142.2z"/><path class="dm-pd" d="M49.3 104L49.3 55.1M139.6 20.2L139.6 3"/><path class="dm-pn" d="M186.9 63.4A22 22 0 0 1 207.3 84.3"/><circle class="dm-pn" cx="3" cy="162.4" r="1.4"/><circle class="dm-pn" cx="166.5" cy="217.2" r="1.4"/><circle class="dm-pn" cx="47.6" cy="209.2" r="1.4"/><circle class="dm-pn" cx="246.5" cy="141.9" r="1.4"/><path class="dm-pw" transform="translate(-3 -4) scale(.5)" d="M77 140H172L183 166H122L177 268L257 127L318 238L301 265L256 187L177 327ZM340 140H435L307 381L256 295L207 384L191 352L256 235L307 323L391 166H328Z"/></svg>';
const dmPuce = (t, c) => '<em class="dm-puce ' + c + '">' + t + '</em>';
async function dmApi(chemin, methode, corps) {
    let r; try { r = await fetch(API_URL + "/api/v1/demandes" + chemin, { method: methode || "GET", headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()), body: corps ? JSON.stringify(corps) : undefined }); }
    catch (e) { throw new Error(methode ? "Pas de réseau : rien n'est enregistré." : "Pas de réseau."); }
    let d = null; try { d = await r.json(); } catch (e) {}
    if (!r.ok) { const e = new Error(msgErreur(d, "Action impossible", r.status)); e.status = r.status; throw e; }
    return d;
}
async function dmCharger() {
    dmD = await dmApi("/"); dmBadge(); if (window.acMaj) acMaj(); if (dmVisible()) dmRendre();
    clearTimeout(dmSuivi); if (dmD.demandes.some(dmEnCours)) dmSuivi = setTimeout(() => { if (!document.hidden && dmVisible()) dmCharger().catch(() => {}); }, 6000);   // l'analyse dure environ une minute
}
function dmOuvrir() {
    dmVu = null; if (dmD) dmRendre(); else ckEl("dm-contenu").innerHTML = '<div class="vide">Chargement…</div>';
    dmCharger().catch(e => { if (dmD && !e.status) toast(e.message); else ckEl("dm-contenu").innerHTML = '<div class="vide">' + tEsc(e.status === 404 ? "Le serveur n'a pas encore cette fonction." : e.message) + '</div>'; });
}
function dmBadge() { const n = dmD ? dmD.demandes.filter(d => d.statut === "nouveau").length : 0, z = ckEl("wl-demandes"); if (z) { z.textContent = ckS(n, "nouvelle"); z.style.display = n ? "" : "none"; } }
function dmAlertes() {
    const l = dmD ? dmD.demandes.filter(d => d.statut === "nouveau") : [], s = dmD ? dmD.demandes.filter(d => d.statut !== "archive" && d.rdv && (d.rdv.tel_plage || d.rdv.a_envoyer)) : [];
    const suivi = s.length ? [{ c: ckS(s.length, "client") + " à joindre", t: ckS(s.length, "client") + " à rappeler ou à prévenir", s: s.slice(0, 3).map(dmNom).join(", ") + (s.length > 3 ? " +" + (s.length - 3) : ""), f: "acAller('demandes')", i: DM_IC.tel }] : [];
    if (!l.length) return suivi;
    return [...suivi, { c: ckS(l.length, "demande") + " de devis", t: ckS(l.length, "demande") + " de devis à traiter", s: l.slice(0, 3).map(dmNom).join(", ") + (l.length > 3 ? " +" + (l.length - 3) : ""), f: "acAller('demandes')", i: DM_ICO }];
}

/* ---------- Liste ---------- */
function dmRendre() {
    const z = ckEl("dm-contenu"); if (!z || !dmD) return;
    ckEl("dm-retour").textContent = "‹ " + (dmVu ? "Toutes les demandes" : "Entreprise");
    if (dmVu) { const d = dmD.demandes.find(x => x.id === dmVu); if (d) { dmFiche(d); return; } dmVu = null; }
    const A = dmD.demandes, nb = k => A.filter(d => (k ? d.statut === k : d.statut !== "archive") && (!dmProfil || d.profil_client === dmProfil)).length;
    const f = (k, t) => '<button type="button" aria-pressed="' + (dmFiltre === k) + '" onclick="dmFiltrer(' + (k ? "'" + k + "'" : "null") + ')">' + (k ? '<i class="' + DM_ST[k][1] + '"></i>' : "") + t + " (" + nb(k) + ')</button>';
    const p = (k, t) => '<button type="button" aria-pressed="' + (dmProfil === k) + '" onclick="dmProfiler(' + (k ? "'" + k + "'" : "null") + ')">' + t + '</button>';
    const l = A.filter(d => (dmFiltre ? d.statut === dmFiltre : d.statut !== "archive") && (!dmProfil || d.profil_client === dmProfil));
    const nv = A.filter(d => d.statut === "nouveau").length, bouton = (t, g) => '<button type="button" class="btn-primary" onclick="' + g + '">' + t + '</button>';
    z.innerHTML = '<div class="po sk"><div class="dm-hero">' + DM_DECOR + '<h2>Demandes Clients</h2><p>' + (nv ? '<b>' + ckS(nv, "projet") + '</b> ' + (nv > 1 ? "attendent" : "attend") + ' votre réponse' : A.length ? "Tout est à jour, beau travail !" : "Particuliers, investisseurs et entreprises") + '</p>' + (!dmD.entreprise_id || !dmPremium() ? "" : dmOuvert() ? bouton("Partager mon lien", "dmPartager()") : bouton("Activer mon lien", "dmActiver()")) + '</div>' + dmOffre() +
        (A.length ? '<div class="sk-puces" role="group" aria-label="Filtrer par statut">' + f(null, "Toutes") + f("nouveau", "Nouvelles") + f("en_etude", "En étude") + f("converti", "Converties") + f("archive", "Archivées") + '</div>' +
            '<div class="po-vue dm-prof" role="group" aria-label="Filtrer par profil">' + p(null, "Tous") + p("particulier", "Particuliers") + p("investisseur", "Investisseurs") + p("entreprise", "Pros") + '</div>' +
            '<div class="sk-liste">' + (l.length ? l.map(dmLigne).join("") : '<p class="hint-line">Aucune demande avec ces filtres.</p>') + '</div>' :
            dmD.entreprise_id && !dmPremium() ? "" : '<div class="po-carte sk-vide">' + urIco(DM_ICO, 40) + '<b>Aucune demande pour le moment</b><p>' + (dmD.entreprise_id ? (dmOuvert() ? "Partagez" : "Activez puis partagez") + " votre lien sur votre site, vos réseaux ou par message : le client décrit son projet, sans créer de compte." : "Enregistrez d'abord votre société dans l'onglet Entreprise.") + '</p></div>') +
        (dmD.entreprise_id && dmD.tarifs ? '<button type="button" class="sk-ajout" onclick="dmTarifs()">Réglages IA : ' + dmTx(dmD.tarifs.taux_standard_ht) + ' €/h, intervention ' + dmTx(dmD.tarifs.taux_intervention_ht) + ' €/h</button>' : "") + (dmD.entreprise_id && dmPremium() ? '<button type="button" class="sk-ajout" onclick="dmChantiers()">Rendez-vous pendant mes chantiers</button>' : "") + (dmD.entreprise_id && dmD.is_premium && dmD.lien_actif ? '<button type="button" class="sk-lien" onclick="dmDesactiver()">Désactiver mon lien</button>' : "") + '</div>';
}
/* ---------- Lien public et réception des demandes : formule Premium ---------- */
const dmPremium = () => dmD.is_premium !== false, dmOuvert = () => dmPremium() && dmD.lien_actif !== false;   // serveur plus ancien : champs absents, lien ouvert comme avant
function dmOffre() {
    if (!dmD.entreprise_id || dmPremium()) return "";
    return '<div class="po-carte sk-vide">' + urIco(FM_ICO, 40) + '<b>Le Portail Clients fait partie de la formule Premium</b><p>Votre société a son propre lien public et reçoit ici les demandes de devis, résumées et pré-chiffrées.' + (dmD.demandes.length ? " Les demandes déjà reçues restent consultables." : "") + '</p><button type="button" class="btn-primary" onclick="formuleVoir()">Voir les formules</button></div>';
}
const dmLien = async actif => { Object.assign(dmD, await dmApi("/lien", "PUT", { actif })); dmRendre(); };
function dmActiver() {
    if (!dmD.tarifs.confirmes) { dmTarifs(true); return; }
    dmFaire(async () => { await dmLien(true); toast("Lien activé : vous pouvez le partager"); });
}
const dmDesactiver = () => { if (window.confirm("Désactiver votre lien ? Les personnes qui l'ouvrent ne pourront plus vous envoyer de demande. Vous pourrez le réactiver.")) dmFaire(async () => { await dmLien(false); toast("Lien désactivé"); }); };
const dmEtat = d => dmEnCours(d) ? dmPuce("Analyse en cours…", "bleu") : d.analyse_statut === "erreur" ? dmPuce("Analyse à relancer", "crit") : d.score_coherence_budget ? dmPuce.apply(null, DM_COH[d.score_coherence_budget]) : "";
const dmLigne = d => '<button type="button" class="sk-c dm-l ' + DM_ST[d.statut][1] + '" onclick="dmVoir(\'' + d.id + '\')"><i class="dm-ti">' + urIco(DM_TI[d.type_projet] || DM_IC.bien, 24) + '</i><span><b>' + dmTitre(d) + '</b><small>' + tEsc(dmNom(d)) + (d.profil_client === "investisseur" ? ", investisseur" : d.profil_client === "entreprise" ? ", pro" : "") + (d.ville ? " · " + tEsc(d.ville) : "") + '</small><small class="dm-puces">' + dmPuce(DM_ST[d.statut][0], DM_ST[d.statut][1]) + dmEtat(d) + dmPuceRdv(d) + '</small></span>' + urIco('<path d="m9.5 6 6 6-6 6"/>', 20) + '</button>';
function dmFiltrer(k) { dmFiltre = k; dmRendre(); }
function dmProfiler(k) { dmProfil = k; dmRendre(); }
function dmVoir(id) { dmVu = id; try { history.pushState({ v: 'demandes', m: 1, dm: id }, ""); } catch (e) {} dmRendre(); window.scrollTo(0, 0); }
function dmRetour() { if (dmVu) history.back(); else showView("entreprise"); }
/* Bouton retour du téléphone : l'historique dit quelle fiche était ouverte, même après une fenêtre ou l'éditeur de devis */
window.addEventListener("popstate", e => { const v = e.state && e.state.dm || null; if (dmVisible() && !ckEl("ck-modal") && v !== dmVu) { dmVu = v; dmRendre(); } });

/* Prix repris d'articles proches : la mention « À vérifier » quitte le devis quand l'entreprise les a relus */
const dmPrixVerifies = async id => { if (!window.confirm("Avez-vous relu ces prix ? La mention « À vérifier » sera retirée du devis.")) return null; const r = await dmApi("/" + id + "/prix-verifies", "POST"); toast("Prix vérifiés"); return r; };
const dmPrixOk = id => dmFaire(async () => { const r = await dmPrixVerifies(id); if (r) { dmD.demandes = dmD.demandes.map(d => d.id === id ? r : d); dmRendre(); } });

/* ---------- Fiche ---------- */
function dmFiche(d) {
    const a = d.alertes_ia || {}, cours = dmEnCours(d), li = l => '<ul>' + l.map(x => '<li>' + tEsc(x).replace(/(\d) (?=\d{3}(?!\d)|€|m²|%)/g, "$1\u00a0") + '</li>').join("") + '</ul>', bloc = (t, h, i) => '<div class="po-carte"><h3 class="dm-h">' + (i ? '<i class="dm-c-' + i + '">' + urIco(DM_IC[i], 20) + '</i>' : "") + t + '</h3>' + h + '</div>';
    const info = (i, t, v, l, g) => '<div class="dm-t-' + i + (l ? " large" : "") + '"><i>' + urIco(DM_IC[i], 20) + '</i><dt>' + t + '</dt><dd>' + v + '</dd>' + (g || "") + '</div>', geste = (h, i, t) => '<a class="dm-g" href="' + tEsc(h) + '">' + urIco(DM_IC[i], 18) + t + '</a>', aVerifier = (a.informations_manquantes || []).concat(a.questions_client || []);
    let ia = "";
    if (cours) ia = bloc("Analyse en cours", '<p role="status">Claude lit la demande et prépare le brouillon. Comptez environ une minute.</p>', "ia");
    else {
        if (d.analyse_statut === "erreur") ia = bloc("L'analyse n'a pas abouti", dmD.ia_active === false ? "<p>L'analyse automatique n'est pas activée sur le serveur : sa clé d'accès à Claude manque. La demande est bien enregistrée. En attendant, « Créer le devis » prépare un brouillon à chiffrer vous-même" + ((d.travaux || []).length ? ", avec vos lots" : "") + ".</p>" : "<p>La demande est bien enregistrée. Relancez l'analyse, ou créez le devis vous-même.</p>", "ia");
        if (d.resume_ia.length) ia += bloc("Résumé IA", li(d.resume_ia) + (d.score_coherence_budget ? '<p class="dm-coh">' + dmPuce.apply(null, DM_COH[d.score_coherence_budget]) + " " + tEsc(a.motif_coherence || "") + '</p>' : ""), "ia");
        if (aVerifier.length) ia += bloc("Points à vérifier avec le client", (a.informations_manquantes.length ? '<h4>Il manque</h4>' + li(a.informations_manquantes) : "") + (a.questions_client.length ? '<h4>À demander</h4>' + li(a.questions_client) : ""), "question");
    }
    const dv = d.devis_brouillon_id ? bloc("Brouillon de devis", '<p class="dm-tot"><b>' + eur(d.devis_total_ht || 0) + ' HT</b> ' + (d.lignes_a_chiffrer ? d.lignes_a_chiffrer + " ligne" + (d.lignes_a_chiffrer > 1 ? "s" : "") + " à chiffrer sur " + d.lignes_total : ckS(d.lignes_total, "ligne")) + (d.lignes_a_verifier ? ", " + d.lignes_a_verifier + " prix à vérifier" : "") + '</p>' + ((a.chiffrage || []).length ? li(a.chiffrage) : "") + (d.lignes_a_verifier ? '<button type="button" class="pt-go2" onclick="dmPrixOk(\'' + d.id + '\')">J\'ai vérifié les prix</button>' : ""), "devis") : "";
    const b = (t, f, c, i) => '<button type="button" class="' + (c || "pt-go2") + '" onclick="' + f + '">' + (i ? urIco(DM_IC[i], 20) : "") + t + '</button>', st = (k, t, i) => d.statut === k ? "" : b(t, "dmStatut('" + d.id + "','" + k + "')", "pt-go2 dm-st dm-" + k, i);
    const lieu = [d.adresse_chantier, ((d.code_postal || "") + " " + (d.ville || "")).trim()].filter(Boolean).join(", "), rang = { nouveau: 0, en_etude: 1, converti: 2 }[d.statut], client = d.profil_client === "client";
    const joindre = (h, i, t) => '<a href="' + tEsc(h) + '"' + (i === "lieu" ? ' target="_blank" rel="noopener"' : "") + '>' + urIco(DM_IC[i], 22) + t + '</a>', gestes = (d.telephone ? joindre("tel:" + d.telephone, "tel", "Appeler") : "") + (d.email ? joindre("mailto:" + d.email, "mail", "Écrire") : "") + (lieu ? joindre("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(lieu), "lieu", "Voir le lieu") : "");
    ckEl("dm-contenu").innerHTML = '<div class="po sk dm-f"><div class="dm-hero">' + DM_DECOR + '<span class="dm-chip">' + urIco(DM_TI[d.type_projet] || DM_IC.bien, 18) + (client ? "Depuis sa fiche client" : DM_PROFIL[d.profil_client]) + '</span><h2>' + dmTitre(d) + '</h2><p><b>' + tEsc(dmNom(d)) + '</b>' + (d.ville ? "<br>" + tEsc(d.ville) : "") + '</p>' +
        (rang == null ? '<p class="dm-arch">' + urIco(DM_IC.boite, 18) + 'Demande archivée</p>' : '<ol class="dm-etapes">' + [client ? "Créée" : "Reçue", "En étude", "Converti"].map((t, i) => '<li class="' + (i <= rang ? "fait" : "") + '"' + (i === rang ? ' aria-current="step"' : "") + '>' + t + '</li>').join("") + '</ol>') + '</div>' + (gestes ? '<div class="dm-gestes">' + gestes + '</div>' : "") + dmRdv(d) + ia + dv +
        (cours ? "" : b(d.devis_brouillon_id ? "Ouvrir le brouillon pré-chiffré" : "Créer le devis", "dmDevis('" + d.id + "')", "pt-go", "devis")) +
        bloc("Sa demande", ((d.travaux || []).length ? li(d.travaux.map(t => (t.nom || TV_NOM[t.lot]) + (t.note ? " : " + t.note : ""))) : "") + (d.description_projet ? '<p class="dm-texte">' + tEsc(d.description_projet) + '</p>' : "") + '<dl>' + info("lieu", "Lieu", tEsc(lieu || "Non renseigné"), true) + info("budget", "Budget", DM_BUD[d.budget_estime].replace(/(\d) (?=\d|€)/g, "$1\u00a0")) + info("delai", "Démarrage", DM_DEL[d.delai_souhaite]) + (DM_BIEN[d.type_bien] ? info("bien", "Bien", DM_BIEN[d.type_bien] + (d.occupation === "locataire" ? ", locataire" : d.occupation ? ", propriétaire" : "")) : "") + (d.type_bien && d.type_bien !== "local_professionnel" && d.type_projet !== "construction" ? info("age", "Plus de 2 ans", DM_AGE[d.plus_de_2_ans]) : "") + (d.raison_sociale && d.profil_client === "entreprise" ? info("pro", "Contact", tEsc((d.prenom + " " + d.nom).trim())) + (d.siret ? info("pro", "SIRET", tEsc(d.siret)) : "") : "") + info("tel", "Téléphone", tEsc(d.telephone || "Non renseigné"), true, d.telephone && geste("tel:" + d.telephone, "tel", "Appeler")) + info("mail", "E-mail", d.email ? '<span title="' + tEsc(d.email) + '">' + tEsc(d.email) + '</span>' : "Non renseigné", true, d.email && geste("mailto:" + d.email, "mail", "Écrire")) + info("recu", client ? "Créée le" : "Reçue le", new Date(d.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), true) + '</dl>', "bien") +
        '<div class="sk-act deux">' + st("en_etude", "En étude", "etude") + st("converti", "Converti" + urIco('<path d="M5 12h14M13 6l6 6-6 6"/>', 18), "ok") + st("archive", "Archiver", "boite") + (cours ? "" : b("Relancer l'analyse", "dmRelancer('" + d.id + "')", "pt-go2 dm-st", "ia")) + '</div><button type="button" class="sk-lien dm-suppr" onclick="dmSupprimer(\'' + d.id + '\')">' + urIco('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>', 20) + 'Supprimer la demande</button></div>';
}
/* ---------- Rendez-vous du client : le serveur tient le planning, prépare les messages et demande la confirmation 24 h avant ---------- */
const DM_PRES = { couple: "Le couple sera présent", seul_decideur: "Décide seul(e)", un_seul: "Une seule personne du couple présente" }, DM_RAPPEL = { asap: "dès que possible", matin: "le matin", debut_aprem: "en début d'après-midi", fin_aprem: "en fin d'après-midi" };
const dmQuand = iso => { const d = new Date(iso); return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + " à " + d.getHours() + "\u00a0h" + (d.getMinutes() ? "\u00a0" + String(d.getMinutes()).padStart(2, "0") : ""); };
const dmTelInter = t => { const n = String(t || "").replace(/[^\d+]/g, ""); return n.startsWith("+") ? n.slice(1) : n.startsWith("00") ? n.slice(2) : n.startsWith("0") ? "33" + n.slice(1) : n; };
function dmEnvois(d) {
    const m = encodeURIComponent(d.rdv.message), t = String(d.telephone || "").replace(/[^\d+]/g, ""), a = (h, x, ext) => '<a class="dm-g" href="' + tEsc(h) + '"' + (ext ? ' target="_blank" rel="noopener"' : "") + ' onclick="dmRdvEnvoye(\'' + d.id + '\')">' + x + '</a>';
    return '<p class="dm-texte dm-msg">' + tEsc(d.rdv.message) + '</p><div class="dm-envois">' + (t ? a("sms:" + t + "?body=" + m, "SMS") + a("https://wa.me/" + dmTelInter(t) + "?text=" + m, "WhatsApp", true) : "") + (d.email ? a("mailto:" + d.email + "?subject=" + encodeURIComponent("Votre rendez-vous") + "&body=" + m, "E-mail") : "") + '</div>';
}
function dmRdv(d) {
    if (d.statut === "archive" || d.rdv === undefined) return "";      // serveur plus ancien : champ absent
    const r = d.rdv, b = (t, f) => '<button type="button" class="pt-go2" onclick="' + f + '(\'' + d.id + '\')">' + t + '</button>'; let h = "";
    if (r && r.tel_plage) h += '<div class="dm-alerte"><b>À rappeler ' + DM_RAPPEL[r.tel_plage] + '</b>' + (r.tel_note ? '<p>« ' + tEsc(r.tel_note) + ' »</p>' : "") + '<div class="dm-envois">' + (d.telephone ? '<a class="dm-g" href="' + tEsc("tel:" + d.telephone) + '">Appeler</a>' : "") + '<button type="button" class="dm-g" onclick="dmRdvRappele(\'' + d.id + '\')">C\'est fait</button></div></div>';
    if (!r) h += '<p>Envoyez au client un lien pour choisir sa date selon votre planning.</p>' + b("Proposer un rendez-vous", "dmRdvLien");
    else if (r.etat === "a_choisir") h += '<p>Le client n\'a pas encore choisi de date. Vous pouvez lui envoyer son lien :</p>' + dmEnvois(d);
    else if (r.etat === "a_reporter") h += '<p><b>À replacer</b>' + (r.ancien ? " : était prévu le " + dmQuand(r.ancien) : "") + '. Votre planning se mettra à jour dès que le client aura choisi.</p>' + (r.a_envoyer ? '<p>Envoyez-lui le message :</p>' : '<p>Message envoyé. Pour le relancer :</p>') + dmEnvois(d);
    else {
        h += '<p class="dm-date">' + dmQuand(r.debut).replace(/^./, c => c.toUpperCase()) + '</p><p>' + [DM_PRES[r.presence], r.etat === "passe" ? "Rendez-vous passé" : r.present ? "Présence confirmée" : r.rappel_envoye ? "Confirmation demandée au client, en attente de sa réponse" : r.auto ? "Confirmation demandée au client par e-mail 24 h avant" : "24 h avant, vous recevez une alerte pour lui envoyer le rappel"].filter(Boolean).map(tEsc).join("<br>") + '</p>';
        if (r.a_envoyer) h += '<div class="dm-alerte"><b>' + (r.a_envoyer === "horaire" ? "Vous avez changé l'heure : prévenez le client" : "Rendez-vous dans moins de 24 h : envoyez le rappel") + '</b>' + dmEnvois(d) + '</div>';
        if (r.etat === "confirme") h += b("Un imprévu : reporter", "dmRdvReporter");
    }
    return '<div class="po-carte dm-rdv"><h3 class="dm-h"><i class="dm-c-question">' + urIco(DM_IC.delai, 20) + '</i>Rendez-vous</h3>' + h + '</div>';
}
const dmRdvAppel = (id, quoi, corps) => dmApi("/" + id + "/rdv/" + quoi, "POST", corps || {});
const dmRdvLien = id => dmFaire(async () => { dmPoser(await dmRdvAppel(id, "lien")); });
const dmRdvRappele = id => dmFaire(async () => { dmPoser(await dmRdvAppel(id, "rappele")); toast("Rappel noté comme fait"); });
const dmRdvEnvoye = id => { const d = dmD.demandes.find(x => x.id === id); if (d.rdv.a_envoyer) setTimeout(() => dmFaire(async () => dmPoser(await dmRdvAppel(id, "envoye"))), 400); };      // après l'ouverture des SMS
function dmRdvReporter(id) {
    const d = dmD.demandes.find(x => x.id === id);
    ckModal("Reporter le rendez-vous", '<div class="ck-champs"><p>' + tEsc(dmNom(d)) + ', ' + dmQuand(d.rdv.debut) + '. Ce créneau est fermé dans votre planning, et trois nouvelles dates selon vos disponibilités sont proposées au client.</p><label>Raison, pour votre planning seulement (facultatif)<input id="dm-motif" maxlength="200" placeholder="Urgence sur un chantier"></label></div>', '<button type="button" class="btn-primary" onclick="dmRdvReporterOk(\'' + id + '\')">Reporter</button>');
}
const dmRdvReporterOk = id => dmFaire(async () => { const n = await dmRdvAppel(id, "reporter", { motif: ckEl("dm-motif").value.trim() }); ckFermer(); dmPoser(n); toast(n.rdv.a_envoyer ? "Reporté : envoyez le message au client" : "Reporté : le client a reçu les nouvelles dates par e-mail"); });
/* Jours de chantier fermés aux clients : le serveur donne, pour chaque réponse, les jours des quatre prochaines semaines */
let dmCh = null;
const dmChantiers = () => dmFaire(async () => {
    try { dmCh = await dmApi("/reglages/rdv"); } catch (e) { throw e.status === 404 || e.status === 405 ? new Error("Le serveur n'a pas encore cette fonction.") : e; }
    ckModal("Rendez-vous et chantiers", '<div class="ck-champs" onchange="dmChBilan()"><p>Les jours où vous êtes en chantier ne sont plus proposés à vos clients. Les rendez-vous déjà pris ne bougent pas.</p><label>Quels chantiers vous empêchent de recevoir un client ?<select id="dm-ch">' + dmCh.choix.map(c => '<option value="' + tEsc(c.valeur) + '"' + (c.valeur === dmCh.chantiers ? " selected" : "") + '>' + tEsc(c.libelle) + '</option>').join("") + '</select></label><label class="ck-case" id="dm-ch-l"><input type="checkbox" id="dm-ch-fin" style="flex:none;width:22px"' + (dmCh.fin_journee ? " checked" : "") + '><span>Ces jours-là, garder un rendez-vous possible après 17 h</span></label></div><div id="dm-ch-bilan" aria-live="polite"></div>', '<button type="button" class="btn-primary" onclick="dmChOk()">Enregistrer</button>');
    dmChBilan();
});
function dmChBilan() {
    const v = ckEl("dm-ch").value, j = dmCh.choix.find(c => c.valeur === v).jours, fin = ckEl("dm-ch-fin").checked; ckEl("dm-ch-l").style.display = v === "aucun" ? "none" : "";
    const l = j.slice(0, 6).map(x => new Date(x + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })).join(", ") + (j.length > 6 ? " et " + (j.length - 6) + " autre" + (j.length > 7 ? "s" : "") : "");
    ckEl("dm-ch-bilan").innerHTML = '<div class="ck-sec"><p>' + (v === "aucun" ? "Les chantiers ne ferment aucun jour." : j.length ? '<b>' + ckS(j.length, "jour") + (fin ? " après 17 h seulement" : j.length > 1 ? " fermés" : " fermé") + '</b> dans les 4 prochaines semaines : ' + l.replace(/\.$/, "") + "." : "Aucun jour concerné dans les 4 prochaines semaines, d'après votre planning « Équipes & Chantiers ».") + '</p></div>';
}
const dmChOk = () => dmFaire(async () => { await dmApi("/reglages/rdv", "PUT", { chantiers: ckEl("dm-ch").value, fin_journee: ckEl("dm-ch-fin").checked }); ckFermer(); toast("Réglage enregistré"); });
const dmPuceRdv = d => { const r = d.rdv; return !r || d.statut === "archive" ? "" : (r.tel_plage ? dmPuce("À rappeler", "crit") : "") + (r.a_envoyer ? dmPuce("Message à envoyer", "crit") : "") + (r.etat === "confirme" ? dmPuce("RDV " + new Date(r.debut).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }), r.present ? "ok" : "bleu") : r.etat === "a_reporter" ? dmPuce("RDV à replacer", "mod") : ""); };
/* ---------- Tarifs horaires de la société ---------- */
const dmTx = v => Number(v).toLocaleString("fr-FR", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
function dmTarifs(avantLien) {
    if (!formuleOk("pro", "Le réglage du chiffrage IA")) return;
    const c = (id, t, v) => '<label>' + t + '<input id="' + id + '" inputmode="decimal" maxlength="7" value="' + dmTx(v).replace(/\s/g, "") + '"></label>';
    ckModal("Réglages du chiffrage IA", '<div class="ck-champs"><p>Prix facturé au client pour une heure, hors taxes. Aucun coefficient n\'est ajouté.' + (avantLien ? " Vérifiez ces deux prix avant d\'ouvrir votre lien : le client qui demande une intervention rapide voit le second." : " Le client qui demande une intervention rapide voit le second prix.") + '</p>' + c("dm-t1", "Travaux courants (€ HT l'heure)", dmD.tarifs.taux_standard_ht) + c("dm-t2", "Intervention rapide, dépannage (€ HT l'heure)", dmD.tarifs.taux_intervention_ht) + (dmD.tarifs.majoration_pct == null ? "" : '<p>Pour vos articles qui n\'ont qu\'un prix de revient, le prix de vente est : revient + frais généraux + majoration. Un article qui a déjà un prix de vente garde ce prix.</p>' + c("dm-t3", "Frais généraux (%)", dmD.tarifs.frais_generaux_pct) + c("dm-t4", "Majoration (%)", dmD.tarifs.majoration_pct)) + '<p>Ces réglages servent aux prochains brouillons. Les devis déjà créés ne changent pas.</p></div>', '<button type="button" class="btn-primary" onclick="dmTarifsOk()">' + (avantLien ? "Valider ces tarifs" : "Enregistrer") + '</button>');
}
const dmTarifsOk = () => dmFaire(async () => {
    const p = (id, max) => { const z = ckEl(id); if (!z) return undefined; const t = z.value.replace(/[\s%]/g, "").replace(",", "."), n = /^\d+(\.\d+)?$/.test(t) ? Number(t) : -1; if (!(n >= 0 && n <= max)) throw new Error("Indiquez un pourcentage entre 0 et " + max + "."); return n; };
    const v = id => { const t = ckEl(id).value.replace(/[\s€]/g, "").replace(",", "."), n = /^\d+(\.\d+)?$/.test(t) ? Number(t) : 0; if (!(n > 0 && n <= 1000)) throw new Error("Indiquez un prix entre 1 et 1 000 €."); return n; };
    dmD.tarifs = await dmApi("/tarifs", "PUT", { taux_standard_ht: v("dm-t1"), taux_intervention_ht: v("dm-t2"), frais_generaux_pct: p("dm-t3", 100), majoration_pct: p("dm-t4", 300) }); ckFermer(); dmRendre(); toast(!dmPremium() ? "Réglages enregistrés" : "Réglages enregistrés : vous pouvez " + (dmOuvert() ? "partager" : "activer") + " votre lien");
});
let dmOccupe = false;
async function dmFaire(f) { if (dmOccupe) return; dmOccupe = true; try { await f(); } catch (e) { toast(e.message); } finally { dmOccupe = false; } }
function dmPoser(n) { dmD.demandes = dmD.demandes.map(d => d.id === n.id ? n : d); dmBadge(); if (window.acMaj) acMaj(); if (dmVisible()) dmRendre(); }
const dmRdvAvenir = id => { const r = (dmD.demandes.find(x => x.id === id) || {}).rdv; return r && r.etat === "confirme" ? "Son rendez-vous du " + dmQuand(r.debut) + " sera retiré de votre planning. Le client n'est pas prévenu automatiquement : pensez à l'appeler.\n\n" : ""; };
const dmStatut = (id, statut) => { const v = statut === "archive" ? dmRdvAvenir(id) : ""; if (!v || window.confirm(v + "Archiver cette demande ?")) dmFaire(async () => { dmPoser(await dmApi("/" + id, "PATCH", { statut })); toast("Statut : " + DM_ST[statut][0].toLowerCase()); }); };
const dmDevis = id => dmFaire(async () => {
    const d = await dmApi("/" + id + "/convertir", "POST"); dmPoser(d);
    showView("devis"); await chargerDevisPourModification(d.devis_brouillon_id);
});
function dmRelancer(id) {
    if (!formuleOk("pro", "L'analyse par l'IA")) return;
    const d = dmD.demandes.find(x => x.id === id);
    if (!d.devis_brouillon_id) { dmLancer(id, false); return; }
    ckModal("Relancer l'analyse", '<p>Le résumé et les points à vérifier seront refaits. Que faire des lignes du brouillon ?</p>', '<div class="sk-act" style="width:100%"><button type="button" class="btn-primary" onclick="ckFermer();dmLancer(\'' + id + '\',false)">Garder mes lignes</button><button type="button" class="chip-btn" onclick="ckFermer();dmLancer(\'' + id + '\',true)">Remplacer toutes les lignes</button></div>');
}
const dmLancer = (id, refaire) => dmFaire(async () => { dmPoser(await dmApi("/" + id + "/relancer-ia", "POST", { refaire_brouillon: refaire })); dmCharger().catch(() => {}); });
const dmSupprimer = id => { if (window.confirm(dmRdvAvenir(id) + "Supprimer définitivement cette demande et ses coordonnées ? Le client, le chantier et le devis déjà créés sont conservés.")) dmFaire(async () => { await dmApi("/" + id, "DELETE"); dmD.demandes = dmD.demandes.filter(d => d.id !== id); dmBadge(); if (window.acMaj) acMaj(); toast("Demande supprimée"); if (dmVu) history.back(); }); };
async function dmPartager() {
    if (!dmD.tarifs.confirmes) { dmTarifs(true); return; }   // le client voit le tarif d'intervention : l'entreprise le valide avant de diffuser son lien
    const u = APP_URL + "demande-devis.html?e=" + encodeURIComponent(dmD.entreprise_id);
    if (navigator.share) { try { await navigator.share({ title: "Demande de devis", url: u }); return; } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(u); toast("Lien copié : collez-le où vous voulez"); } catch (e) { window.prompt("Copiez votre lien :", u); }
}
/* ---------- Onglet « Travaux » de la fiche client : enregistré au fil de la saisie, puis envoyé à l'analyse ---------- */
const TV_LOTS = [["isolation", "Isolation", "ITE, 135 m²"], ["menuiseries_ext", "Menuiseries extérieures", "10 fenêtres alu"], ["electricite", "Électricité & VMC", "Tableau, VMC"], ["maconnerie", "Maçonnerie / Gros œuvre", "Ouverture 3 m"], ["plomberie", "Plomberie / Chauffage", "Salle de bain"], ["peinture", "Peinture / Finitions", "Murs, 80 m²"]];
const TV_NOM = Object.fromEntries(TV_LOTS.map(l => [l[0], l[1]])), TV_MIC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/></svg>';
let tvD = null, tvT = null, tvFile = Promise.resolve(), tvRec = null;
function tvOnglet(o) {
    const t = o === "travaux", b = ckEl("client-onglets").children; b[0].classList.toggle("active", !t); b[1].classList.toggle("active", t);
    ckEl("client-modal-content").hidden = t; ckEl("client-actions").style.display = t ? "none" : ""; ckEl("client-travaux").hidden = !t;
    if (!t) { tvFermer(); fcCharger(currentClientId); return; }
    fcFermer();
    if (!tvD) tvCharger(currentClientId);
}
async function tvCharger(cid) {
    const z = ckEl("client-travaux"); z.innerHTML = '<div class="vide">Chargement…</div>';
    try {
        const d = await tvLire(cid); if (currentClientId !== cid || z.hidden) return;
        tvD = d; tvRendre();
    } catch (e) { if (currentClientId === cid) z.innerHTML = '<div class="vide">' + tEsc(e.message) + '</div>'; }
}
async function tvLire(cid) {
    await Promise.all([fcFile, tvFile]); const r = await dmApi("/client/" + cid); if (!dmD) await dmCharger().catch(() => {});
    return { cid, inter: r.intervention, tva: r.taux_tva, photos: r.photos, lots: TV_LOTS.map(([lot, nom, ex]) => { const x = r.travaux.find(t => t.lot === lot); return { lot, nom, ex, on: !!x, note: x ? x.note : "" }; }).concat(r.travaux.filter(t => t.lot === "autre").map(t => ({ lot: "autre", nom: t.nom, ex: "L'essentiel", on: true, note: t.note }))) };
}
function tvRendre() {
    if (pcActif()) { pcRendre(); return; }      // parcours en cartes (parcours.js)
    const sw = (id, on, f) => '<label class="switch"><input type="checkbox" role="switch" aria-labelledby="' + id + '"' + (on ? " checked" : "") + ' onchange="' + f + '"><i></i></label>', tx = dmD && dmD.tarifs ? " (" + dmTx(dmD.tarifs.taux_intervention_ht) + "\u00a0€\u00a0HT/h)" : "";
    ckEl("client-travaux").innerHTML = '<div class="tv-l tv-urg' + (tvD.inter ? " on" : "") + '"><b id="tv-u">Intervention rapide / Urgence' + tx + '</b>' + sw("tv-u", tvD.inter, "tvUrgence(this.checked)") + '</div>' +
        tvD.lots.map((l, i) => '<div class="tv-l' + (l.on ? " on" : "") + '"><b id="tv-n' + i + '">' + tEsc(l.nom) + '</b>' + (l.on ? '<span class="tv-s"><input id="tv-i' + i + '" maxlength="120" aria-labelledby="tv-n' + i + '" placeholder="' + tEsc(l.ex) + '" value="' + tEsc(l.note) + '" oninput="tvNote(' + i + ',this.value)"><button type="button" id="tv-m' + i + '" aria-label="Dicter : ' + tEsc(l.nom) + '" onclick="tvDicter(' + i + ')">' + TV_MIC + '</button></span>' : "") + sw("tv-n" + i, l.on, "tvBasculer(" + i + ",this.checked)") + (l.on ? tvPhotos(l, i) : "") + '</div>').join("") +
        '<div id="tv-plus"><button type="button" class="sk-lien" onclick="tvAjouter()">+ Ajouter un lot personnalisé</button></div><div class="tv-tva"><b id="tv-tva">TVA du devis</b><div class="po-vue" role="group" aria-labelledby="tv-tva">' + [null, 5.5, 10, 20].map(t => '<button type="button" aria-pressed="' + (tvD.tva === t) + '" onclick="tvTva(' + t + ')">' + (t ? dmTx(t).replace(",50", ",5") + ' %' : "Auto") + '</button>').join("") + '</div><p>' + (tvD.tva === 5.5 ? "5,5 % : travaux d'amélioration énergétique d'un logement de plus de 2 ans, sous conditions." : tvD.tva === 10 ? "10 % : rénovation d'un logement de plus de 2 ans." : tvD.tva === 20 ? "20 % : construction, extension, logement récent ou local professionnel." : "Calculée pour chaque ligne selon la préqualification de la fiche : logement d'habitation de plus de 2 ans, ou local professionnel.") + '</p></div><p id="tv-etat" role="status"></p><button type="button" class="btn" id="tv-go" onclick="tvGenerer()">Générer le devis IA →</button>';
}
const tvEtat = t => { const z = ckEl("pc-etat") || ckEl("tv-etat"); if (z) z.textContent = t; };
const tvCorps = d => ({ intervention: d.inter, taux_tva: d.tva, travaux: d.lots.filter(l => l.on).map(l => ({ lot: l.lot, nom: l.lot === "autre" ? l.nom : "", note: l.note.trim() })) });
/* Les envois se suivent dans l'ordre : une saisie ancienne n'écrase jamais la dernière */
function tvEnvoyer() {
    clearTimeout(tvT); tvT = null; const d = tvD, corps = tvCorps(d), n = d.n = (d.n || 0) + 1, ici = () => tvD === d && d.n === n;
    return tvFile = tvFile.then(() => dmApi("/client/" + d.cid, "PUT", corps)).then(() => { if (ici()) tvEtat("Enregistré"); }, e => { if (ici()) tvEtat(e.message); else toast("Travaux non enregistrés : " + e.message); });
}
function tvPlusTard() { tvEtat(""); clearTimeout(tvT); tvT = setTimeout(tvEnvoyer, 700); }
function tvFermer() { if (tvRec) try { tvRec.abort(); } catch (e) {} if (tvT) tvEnvoyer(); tvD = null; }
function tvNote(i, v) { tvD.lots[i].note = v; if (pcActif()) pcMaj(); tvPlusTard(); }
function tvUrgence(on) { tvD.inter = on; tvRendre(); tvPlusTard(); }
function tvTva(t) { tvD.tva = t; tvRendre(); tvPlusTard(); }
/* Photos d'un lot : réduites sur le téléphone, puis envoyées avec une miniature */
const tvCle = l => ({ lot: l.lot, nom: l.lot === "autre" ? l.nom : "" }), tvSiennes = l => { const c = tvCle(l); return tvD.photos.filter(p => p.lot === c.lot && p.nom.toLowerCase() === c.nom.toLowerCase()); };
function tvPhotos(l, i) {
    const s = tvSiennes(l);
    return '<div class="tv-ph">' + (s.length < 4 ? '<label>' + urIco('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>', 20) + (s.length ? "Photo" : "Ajouter une photo") + '<input type="file" accept="image/*" aria-label="Ajouter une photo : ' + tEsc(l.nom) + '" onchange="tvPhoto(' + i + ',this)"></label>' : "") + s.map((p, k) => '<button type="button" aria-label="Voir la photo ' + (k + 1) + ' : ' + tEsc(l.nom) + '" onclick="tvVoir(\'' + p.id + '\')"><img alt="" src="' + tEsc(p.miniature) + '"></button>').join("") + '</div>';
}
function tvPhoto(i, inp) {
    const f = inp.files && inp.files[0], d = tvD, l = d.lots[i]; if (!f) return; inp.value = ""; tvEtat("Envoi de la photo…");
    dpReduire(f, image => { const im = new Image(); im.onload = async () => {
        const k = Math.min(1, 160 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        try { const p = await dmApi("/client/" + d.cid + "/photos", "POST", Object.assign({ image, miniature: c.toDataURL("image/jpeg", .7) }, tvCle(l))); d.photos.push(p); if (tvD === d) { tvRendre(); tvEtat("Photo enregistrée"); } }
        catch (e) { if (tvD === d) tvEtat(e.message); else toast("Photo non enregistrée : " + e.message); }
    }; im.src = image; });
}
async function tvVoir(id) {
    const d = tvD, p = d.photos.find(x => x.id === id);
    ckModal("Photo du lot", '<img id="tv-grande" alt="Photo du lot" src="' + tEsc(p.miniature) + '">', '<button type="button" class="chip-btn" onclick="tvOter(\'' + id + '\')">Supprimer la photo</button>');
    try { const r = await dmApi("/client/" + d.cid + "/photos/" + id), z = ckEl("tv-grande"); if (z) z.src = r.image; } catch (e) { toast(e.message); }
}
const tvOter = id => { if (window.confirm("Supprimer cette photo ?")) dmFaire(async () => { const d = tvD; await dmApi("/client/" + d.cid + "/photos/" + id, "DELETE"); d.photos = d.photos.filter(p => p.id !== id); ckFermer(); if (tvD === d) tvRendre(); }); };
function tvBasculer(i, on) { if (tvRec) try { tvRec.abort(); } catch (e) {} tvD.lots[i].on = on; tvRendre(); tvPlusTard(); const z = on && ckEl("tv-i" + i); if (z) z.focus(); }
function tvAjouter() {
    ckEl("tv-plus").innerHTML = '<form class="tv-nouv" onsubmit="event.preventDefault();tvAjouterOk()"><span class="tv-s"><input id="tv-nom" maxlength="40" aria-label="Nom du lot" placeholder="Toiture, terrassement…"></span><button type="submit" class="chip-btn">Ajouter</button></form>'; ckEl("tv-nom").focus();
}
function tvAjouterOk() {
    const nom = ckEl("tv-nom").value.replace(/\s+/g, " ").trim(); if (!nom) { ckEl("tv-nom").focus(); return; }
    let i = tvD.lots.findIndex(l => l.nom.toLowerCase() === nom.toLowerCase());
    if (i < 0) { if (tvD.lots.length >= 20) { toast("20 lots au maximum."); return; } i = tvD.lots.push({ lot: "autre", nom, ex: "L'essentiel", on: true, note: "" }) - 1; }
    tvBasculer(i, true);
}
const tvUnites = t => t.trim().replace(/m[èe]tres? carr[ée]s?/gi, "m²").replace(/m[èe]tres? cubes?/gi, "m³").replace(/m[èe]tres? lin[ée]aires?/gi, "ml");
function tvDicter(i) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition, d = tvD; if (tvRec) { const meme = tvRec.i === i; try { tvRec.stop(); } catch (e) {} if (meme) return; }
    if (!SR) { toast("Dictée indisponible sur ce navigateur : utilisez Chrome."); return; }
    const r = tvRec = new SR(), base = d.lots[i].note.trim(), fini = () => { if (tvRec === r) tvRec = null; const m = ckEl("tv-m" + i); if (m) m.classList.remove("ecoute"); }; r.i = i; r.lang = "fr-FR"; r.continuous = false; r.interimResults = true;
    r.onresult = e => {
        if (tvD !== d) return; let t = ""; for (let k = 0; k < e.results.length; k++) t += e.results[k][0].transcript;
        t = tvUnites(t); if (!base) t = t.charAt(0).toUpperCase() + t.slice(1);
        const v = ((base ? base + " " : "") + t).slice(0, 120), z = ckEl("tv-i" + i); if (z) z.value = v; tvNote(i, v);
    };
    r.onerror = e => { if (e.error === "not-allowed" || e.error === "service-not-allowed") toast("Micro refusé : autorisez-le dans le navigateur."); }; r.onend = fini;
    try { r.start(); ckEl("tv-m" + i).classList.add("ecoute"); } catch (e) { fini(); }
}
const tvGenerer = () => formuleOk("pro", "Le devis IA") && dmFaire(async () => {
    const d = tvD, corps = tvCorps(d); if (!corps.travaux.length) { toast("Activez au moins un lot."); return; }
    if (tvRec) try { tvRec.abort(); } catch (e) {} clearTimeout(tvT); tvT = null; const b = ckEl("tv-go"); b.disabled = true; b.textContent = "Envoi…";
    try {
        await tvFile; const r = await dmApi("/client/" + d.cid + "/generer", "POST", corps); await dmCharger().catch(() => {});
        if (dmD && !dmD.demandes.some(x => x.id === r.id)) dmD.demandes.unshift(r);
        const pop = new Promise(ok => { window.addEventListener("popstate", ok, { once: true }); setTimeout(ok, 500); }); closeClientModal(); await pop;   // la fenêtre retire sa page de l'historique : l'attendre, sinon la fiche se referme
        clientsFermer(); showView("demandes"); dmVoir(r.id); if (!dmEnCours(r) && r.devis_brouillon_id) toast("Ces travaux ont déjà leur devis : le voici");
    } finally { if (b.isConnected) { b.disabled = false; b.textContent = "Générer le devis IA →"; } }
});
(() => { const f = window.apresConnexion; window.apresConnexion = function (j, v) { f(j, v); dmD = null; dmCharger().catch(() => {}); }; if (typeof token !== "undefined" && token) dmCharger().catch(() => {}); })();
