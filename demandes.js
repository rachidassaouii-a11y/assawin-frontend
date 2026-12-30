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
const dmTitre = d => DM_TYPE[d.type_projet] + (d.surface_m2 ? ", " + Number(d.surface_m2).toLocaleString("fr-FR") + " m²" : ""), dmNom = d => (d.profil_client === "entreprise" && d.raison_sociale) || (d.prenom + " " + d.nom).trim();
const dmEnCours = d => d.analyse_statut === "en_attente" || d.analyse_statut === "en_cours", dmVisible = () => ckEl("view-demandes").classList.contains("active");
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
    const l = dmD ? dmD.demandes.filter(d => d.statut === "nouveau") : []; if (!l.length) return [];
    return [{ c: ckS(l.length, "demande") + " de devis", t: ckS(l.length, "demande") + " de devis à traiter", s: l.slice(0, 3).map(dmNom).join(", ") + (l.length > 3 ? " +" + (l.length - 3) : ""), f: "acAller('demandes')", i: DM_ICO }];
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
    z.innerHTML = '<div class="po sk"><div class="sk-tete"><div><h2>Demandes Clients</h2><p>Particuliers, investisseurs et entreprises</p></div>' + (!dmD.entreprise_id || !dmPremium() ? "" : dmOuvert() ? '<button type="button" class="btn-primary" onclick="dmPartager()">Partager mon lien</button>' : '<button type="button" class="btn-primary" onclick="dmActiver()">Activer mon lien</button>') + '</div>' + dmOffre() +
        (A.length ? '<div class="sk-puces" role="group" aria-label="Filtrer par statut">' + f(null, "Toutes") + f("nouveau", "Nouvelles") + f("en_etude", "En étude") + f("converti", "Converties") + f("archive", "Archivées") + '</div>' +
            '<div class="po-vue dm-prof" role="group" aria-label="Filtrer par profil">' + p(null, "Tous") + p("particulier", "Particuliers") + p("investisseur", "Investisseurs") + p("entreprise", "Pros") + '</div>' +
            '<div class="sk-liste">' + (l.length ? l.map(dmLigne).join("") : '<p class="hint-line">Aucune demande avec ces filtres.</p>') + '</div>' :
            dmD.entreprise_id && !dmPremium() ? "" : '<div class="po-carte sk-vide">' + urIco(DM_ICO, 40) + '<b>Aucune demande pour le moment</b><p>' + (dmD.entreprise_id ? (dmOuvert() ? "Partagez" : "Activez puis partagez") + " votre lien sur votre site, vos réseaux ou par message : le client décrit son projet, sans créer de compte." : "Enregistrez d'abord votre société dans l'onglet Entreprise.") + '</p></div>') +
        (dmD.entreprise_id && dmD.tarifs ? '<button type="button" class="sk-ajout" onclick="dmTarifs()">Réglages IA : ' + dmTx(dmD.tarifs.taux_standard_ht) + ' €/h, intervention ' + dmTx(dmD.tarifs.taux_intervention_ht) + ' €/h</button>' : "") + (dmD.entreprise_id && dmD.is_premium && dmD.lien_actif ? '<button type="button" class="sk-lien" onclick="dmDesactiver()">Désactiver mon lien</button>' : "") + '</div>';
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
const dmLigne = d => '<button type="button" class="sk-c dm-l ' + DM_ST[d.statut][1] + '" onclick="dmVoir(\'' + d.id + '\')"><span><b>' + dmTitre(d) + '</b><small>' + tEsc(dmNom(d)) + (d.profil_client === "investisseur" ? ", investisseur" : d.profil_client === "entreprise" ? ", pro" : "") + (d.ville ? " · " + tEsc(d.ville) : "") + '</small><small class="dm-puces">' + dmPuce(DM_ST[d.statut][0], DM_ST[d.statut][1]) + dmEtat(d) + '</small></span>' + urIco('<path d="m9.5 6 6 6-6 6"/>', 20) + '</button>';
function dmFiltrer(k) { dmFiltre = k; dmRendre(); }
function dmProfiler(k) { dmProfil = k; dmRendre(); }
function dmVoir(id) { dmVu = id; try { history.pushState({ v: 'demandes', m: 1, dm: id }, ""); } catch (e) {} dmRendre(); window.scrollTo(0, 0); }
function dmRetour() { if (dmVu) history.back(); else showView("entreprise"); }
/* Bouton retour du téléphone : l'historique dit quelle fiche était ouverte, même après une fenêtre ou l'éditeur de devis */
window.addEventListener("popstate", e => { const v = e.state && e.state.dm || null; if (dmVisible() && !ckEl("ck-modal") && v !== dmVu) { dmVu = v; dmRendre(); } });

/* ---------- Fiche ---------- */
function dmFiche(d) {
    const a = d.alertes_ia || {}, cours = dmEnCours(d), li = l => '<ul>' + l.map(x => '<li>' + tEsc(x) + '</li>').join("") + '</ul>', bloc = (t, h) => '<div class="po-carte"><h3>' + t + '</h3>' + h + '</div>';
    const info = (t, v) => '<dt>' + t + '</dt><dd>' + v + '</dd>', lien = (p, v) => !v ? "Non renseigné" : '<a href="' + p + tEsc(v) + '">' + tEsc(v) + '</a>', aVerifier = (a.informations_manquantes || []).concat(a.questions_client || []);
    let ia = "";
    if (cours) ia = bloc("Analyse en cours", '<p role="status">Claude lit la demande et prépare le brouillon. Comptez environ une minute.</p>');
    else {
        if (d.analyse_statut === "erreur") ia = bloc("L'analyse n'a pas abouti", dmD.ia_active === false ? "<p>L'analyse automatique n'est pas activée sur le serveur : sa clé d'accès à Claude manque. La demande est bien enregistrée. En attendant, « Créer le devis » prépare un brouillon à chiffrer vous-même" + ((d.travaux || []).length ? ", avec vos lots" : "") + ".</p>" : "<p>La demande est bien enregistrée. Relancez l'analyse, ou créez le devis vous-même.</p>");
        if (d.resume_ia.length) ia += bloc("Résumé IA", li(d.resume_ia) + (d.score_coherence_budget ? '<p class="dm-coh">' + dmPuce.apply(null, DM_COH[d.score_coherence_budget]) + " " + tEsc(a.motif_coherence || "") + '</p>' : ""));
        if (aVerifier.length) ia += bloc("Points à vérifier avec le client", (a.informations_manquantes.length ? '<h4>Il manque</h4>' + li(a.informations_manquantes) : "") + (a.questions_client.length ? '<h4>À demander</h4>' + li(a.questions_client) : ""));
    }
    const dv = d.devis_brouillon_id ? bloc("Brouillon de devis", '<p class="dm-tot"><b>' + eur(d.devis_total_ht || 0) + ' HT</b> ' + (d.lignes_a_chiffrer ? d.lignes_a_chiffrer + " ligne" + (d.lignes_a_chiffrer > 1 ? "s" : "") + " à chiffrer sur " + d.lignes_total : ckS(d.lignes_total, "ligne")) + '</p>' + ((a.chiffrage || []).length ? li(a.chiffrage) : "")) : "";
    const b = (t, f, c) => '<button type="button" class="' + (c || "pt-go2") + '" onclick="' + f + '">' + t + '</button>', st = (k, t) => d.statut === k ? "" : b(t, "dmStatut('" + d.id + "','" + k + "')");
    ckEl("dm-contenu").innerHTML = '<div class="po sk dm-f"><div class="sk-tete"><div><h2>' + dmTitre(d) + '</h2><p>' + tEsc(dmNom(d)) + (d.profil_client === "client" ? ", depuis sa fiche client" : ", " + DM_PROFIL[d.profil_client].toLowerCase()) + '</p></div>' + dmPuce(DM_ST[d.statut][0], DM_ST[d.statut][1]) + '</div>' + ia + dv +
        (cours ? "" : b(d.devis_brouillon_id ? "Ouvrir le brouillon pré-chiffré" : "Créer le devis", "dmDevis('" + d.id + "')", "pt-go")) +
        bloc("Sa demande", ((d.travaux || []).length ? li(d.travaux.map(t => (t.nom || TV_NOM[t.lot]) + (t.note ? " : " + t.note : ""))) : "") + (d.description_projet ? '<p class="dm-texte">' + tEsc(d.description_projet) + '</p>' : "") + '<dl>' + (DM_BIEN[d.type_bien] ? info("Bien", DM_BIEN[d.type_bien] + (d.occupation === "locataire" ? ", locataire" : d.occupation ? ", propriétaire" : "")) : "") + (d.type_bien && d.type_bien !== "local_professionnel" && d.type_projet !== "construction" ? info("Plus de 2 ans", DM_AGE[d.plus_de_2_ans]) : "") + info("Lieu", tEsc([d.adresse_chantier, (d.code_postal + " " + d.ville).trim()].filter(Boolean).join(", ") || "Non renseigné")) + info("Budget", DM_BUD[d.budget_estime]) + info("Démarrage", DM_DEL[d.delai_souhaite]) + (d.raison_sociale && d.profil_client === "entreprise" ? info("Contact", tEsc((d.prenom + " " + d.nom).trim())) + (d.siret ? info("SIRET", tEsc(d.siret)) : "") : "") + info("Téléphone", lien("tel:", d.telephone)) + info("E-mail", lien("mailto:", d.email)) + info(d.profil_client === "client" ? "Créée le" : "Reçue le", new Date(d.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })) + '</dl>') +
        '<div class="sk-act deux">' + st("en_etude", "En étude") + st("converti", "Converti") + st("archive", "Archiver") + (cours ? "" : b("Relancer l'analyse", "dmRelancer('" + d.id + "')")) + '</div><button type="button" class="sk-lien" onclick="dmSupprimer(\'' + d.id + '\')">Supprimer la demande</button></div>';
}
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
const dmStatut = (id, statut) => dmFaire(async () => { dmPoser(await dmApi("/" + id, "PATCH", { statut })); toast("Statut : " + DM_ST[statut][0].toLowerCase()); });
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
const dmSupprimer = id => { if (window.confirm("Supprimer définitivement cette demande et ses coordonnées ? Le client, le chantier et le devis déjà créés sont conservés.")) dmFaire(async () => { await dmApi("/" + id, "DELETE"); dmD.demandes = dmD.demandes.filter(d => d.id !== id); dmBadge(); if (window.acMaj) acMaj(); toast("Demande supprimée"); if (dmVu) history.back(); }); };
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
        await Promise.all([fcFile, tvFile]); const r = await dmApi("/client/" + cid); if (!dmD) await dmCharger().catch(() => {});
        if (currentClientId !== cid || z.hidden) return;
        tvD = { cid, inter: r.intervention, tva: r.taux_tva, photos: r.photos, lots: TV_LOTS.map(([lot, nom, ex]) => { const x = r.travaux.find(t => t.lot === lot); return { lot, nom, ex, on: !!x, note: x ? x.note : "" }; }).concat(r.travaux.filter(t => t.lot === "autre").map(t => ({ lot: "autre", nom: t.nom, ex: "L'essentiel", on: true, note: t.note }))) };
        tvRendre();
    } catch (e) { if (currentClientId === cid) z.innerHTML = '<div class="vide">' + tEsc(e.message) + '</div>'; }
}
function tvRendre() {
    const sw = (id, on, f) => '<label class="switch"><input type="checkbox" role="switch" aria-labelledby="' + id + '"' + (on ? " checked" : "") + ' onchange="' + f + '"><i></i></label>', tx = dmD && dmD.tarifs ? " (" + dmTx(dmD.tarifs.taux_intervention_ht) + "\u00a0€\u00a0HT/h)" : "";
    ckEl("client-travaux").innerHTML = '<div class="tv-l tv-urg' + (tvD.inter ? " on" : "") + '"><b id="tv-u">Intervention rapide / Urgence' + tx + '</b>' + sw("tv-u", tvD.inter, "tvUrgence(this.checked)") + '</div>' +
        tvD.lots.map((l, i) => '<div class="tv-l' + (l.on ? " on" : "") + '"><b id="tv-n' + i + '">' + tEsc(l.nom) + '</b>' + (l.on ? '<span class="tv-s"><input id="tv-i' + i + '" maxlength="120" aria-labelledby="tv-n' + i + '" placeholder="' + tEsc(l.ex) + '" value="' + tEsc(l.note) + '" oninput="tvNote(' + i + ',this.value)"><button type="button" id="tv-m' + i + '" aria-label="Dicter : ' + tEsc(l.nom) + '" onclick="tvDicter(' + i + ')">' + TV_MIC + '</button></span>' : "") + sw("tv-n" + i, l.on, "tvBasculer(" + i + ",this.checked)") + (l.on ? tvPhotos(l, i) : "") + '</div>').join("") +
        '<div id="tv-plus"><button type="button" class="sk-lien" onclick="tvAjouter()">+ Ajouter un lot personnalisé</button></div><div class="tv-tva"><b id="tv-tva">TVA du devis</b><div class="po-vue" role="group" aria-labelledby="tv-tva">' + [null, 5.5, 10, 20].map(t => '<button type="button" aria-pressed="' + (tvD.tva === t) + '" onclick="tvTva(' + t + ')">' + (t ? dmTx(t).replace(",50", ",5") + ' %' : "Auto") + '</button>').join("") + '</div><p>' + (tvD.tva === 5.5 ? "5,5 % : travaux d'amélioration énergétique d'un logement de plus de 2 ans, sous conditions." : tvD.tva === 10 ? "10 % : rénovation d'un logement de plus de 2 ans." : tvD.tva === 20 ? "20 % : construction, extension, logement récent ou local professionnel." : "Calculée pour chaque ligne selon la préqualification de la fiche : logement d'habitation de plus de 2 ans, ou local professionnel.") + '</p></div><p id="tv-etat" role="status"></p><button type="button" class="btn" id="tv-go" onclick="tvGenerer()">Générer le devis IA →</button>';
}
const tvEtat = t => { const z = ckEl("tv-etat"); if (z) z.textContent = t; };
const tvCorps = d => ({ intervention: d.inter, taux_tva: d.tva, travaux: d.lots.filter(l => l.on).map(l => ({ lot: l.lot, nom: l.lot === "autre" ? l.nom : "", note: l.note.trim() })) });
/* Les envois se suivent dans l'ordre : une saisie ancienne n'écrase jamais la dernière */
function tvEnvoyer() {
    clearTimeout(tvT); tvT = null; const d = tvD, corps = tvCorps(d), n = d.n = (d.n || 0) + 1, ici = () => tvD === d && d.n === n;
    return tvFile = tvFile.then(() => dmApi("/client/" + d.cid, "PUT", corps)).then(() => { if (ici()) tvEtat("Enregistré"); }, e => { if (ici()) tvEtat(e.message); else toast("Travaux non enregistrés : " + e.message); });
}
function tvPlusTard() { tvEtat(""); clearTimeout(tvT); tvT = setTimeout(tvEnvoyer, 700); }
function tvFermer() { if (tvRec) try { tvRec.abort(); } catch (e) {} if (tvT) tvEnvoyer(); tvD = null; }
function tvNote(i, v) { tvD.lots[i].note = v; tvPlusTard(); }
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
function tvBasculer(i, on) { if (tvRec) try { tvRec.abort(); } catch (e) {} tvD.lots[i].on = on; tvRendre(); tvPlusTard(); if (on) ckEl("tv-i" + i).focus(); }
function tvAjouter() {
    ckEl("tv-plus").innerHTML = '<form class="tv-nouv" onsubmit="event.preventDefault();tvAjouterOk()"><span class="tv-s"><input id="tv-nom" maxlength="40" aria-label="Nom du lot" placeholder="Toiture, terrassement…"></span><button type="submit" class="chip-btn">Ajouter</button></form>'; ckEl("tv-nom").focus();
}
function tvAjouterOk() {
    const nom = ckEl("tv-nom").value.replace(/\s+/g, " ").trim(); if (!nom) { ckEl("tv-nom").focus(); return; }
    let i = tvD.lots.findIndex(l => l.nom.toLowerCase() === nom.toLowerCase());
    if (i < 0) { if (tvD.lots.length >= 20) { toast("20 lots au maximum."); return; } i = tvD.lots.push({ lot: "autre", nom, ex: "L'essentiel", on: true, note: "" }) - 1; }
    tvBasculer(i, true);
}
function tvDicter(i) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition, d = tvD; if (tvRec) { const meme = tvRec.i === i; try { tvRec.stop(); } catch (e) {} if (meme) return; }
    if (!SR) { toast("Dictée indisponible sur ce navigateur : utilisez Chrome."); return; }
    const r = tvRec = new SR(), base = d.lots[i].note.trim(), fini = () => { if (tvRec === r) tvRec = null; const m = ckEl("tv-m" + i); if (m) m.classList.remove("ecoute"); }; r.i = i; r.lang = "fr-FR"; r.continuous = false; r.interimResults = true;
    r.onresult = e => {
        if (tvD !== d) return; let t = ""; for (let k = 0; k < e.results.length; k++) t += e.results[k][0].transcript;
        t = t.trim().replace(/m[èe]tres? carr[ée]s?/gi, "m²").replace(/m[èe]tres? cubes?/gi, "m³").replace(/m[èe]tres? lin[ée]aires?/gi, "ml"); if (!base) t = t.charAt(0).toUpperCase() + t.slice(1);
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
