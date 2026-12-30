/* Pôle Clients : demandes de devis reçues par la page publique (demande-devis.html), résumées et pré-chiffrées par le serveur.
   Aucun prix n'est calculé ici : le brouillon s'ouvre dans l'éditeur de devis habituel. */
let dmD = null, dmFiltre = null, dmProfil = null, dmVu = null, dmSuivi = null;
const DM_ICO = '<path d="M4 5h16v12H9l-5 4z"/><path d="M8 9h8M8 13h5"/>';
const DM_ST = { nouveau: ["Nouveau", "bleu"], en_etude: ["En étude", "mod"], converti: ["Converti", "ok"], archive: ["Archivé", "gris"] };
const DM_TYPE = { construction: "Construction", renovation_complete: "Rénovation complète", renovation_partielle: "Rénovation partielle", extension: "Extension", intervention: "Intervention rapide" };
const DM_BUD = { inconnu: "Non précisé", moins_20k: "Moins de 20 000 €", "20k_50k": "20 000 à 50 000 €", "50k_150k": "50 000 à 150 000 €", plus_150k: "Plus de 150 000 €" };
const DM_DEL = { des_que_possible: "Dès que possible", "3_mois": "Dans les 3 mois", "6_mois": "Dans les 6 mois", renseignement: "Simple renseignement" };
const DM_COH = { "cohérent": ["Budget cohérent", "ok"], "sous-estimé": ["Budget sous-estimé", "crit"], "à préciser": ["Budget à préciser", "mod"] };
const dmTitre = d => DM_TYPE[d.type_projet] + (d.surface_m2 ? ", " + Number(d.surface_m2).toLocaleString("fr-FR") + " m²" : ""), dmNom = d => d.prenom + " " + d.nom;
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
    z.innerHTML = '<div class="po sk"><div class="sk-tete"><div><h2>Demandes Clients</h2><p>Particuliers et investisseurs</p></div>' + (dmD.entreprise_id ? '<button type="button" class="btn-primary" onclick="dmPartager()">Partager mon lien</button>' : "") + '</div>' +
        (A.length ? '<div class="sk-puces" role="group" aria-label="Filtrer par statut">' + f(null, "Toutes") + f("nouveau", "Nouvelles") + f("en_etude", "En étude") + f("converti", "Converties") + f("archive", "Archivées") + '</div>' +
            '<div class="po-vue dm-prof" role="group" aria-label="Filtrer par profil">' + p(null, "Tous") + p("particulier", "Particuliers") + p("investisseur", "Investisseurs") + '</div>' +
            '<div class="sk-liste">' + (l.length ? l.map(dmLigne).join("") : '<p class="hint-line">Aucune demande avec ces filtres.</p>') + '</div>' :
            '<div class="po-carte sk-vide">' + urIco(DM_ICO, 40) + '<b>Aucune demande pour le moment</b><p>' + (dmD.entreprise_id ? "Partagez votre lien sur votre site, vos réseaux ou par message : le client décrit son projet, sans créer de compte." : "Enregistrez d'abord votre société dans l'onglet Entreprise.") + '</p></div>') +
        (dmD.entreprise_id && dmD.tarifs ? '<button type="button" class="sk-ajout" onclick="dmTarifs()">Main-d\'œuvre : ' + dmTx(dmD.tarifs.taux_standard_ht) + ' €/h, intervention ' + dmTx(dmD.tarifs.taux_intervention_ht) + ' €/h</button>' : "") + '</div>';
}
const dmEtat = d => dmEnCours(d) ? dmPuce("Analyse en cours…", "bleu") : d.analyse_statut === "erreur" ? dmPuce("Analyse à relancer", "crit") : d.score_coherence_budget ? dmPuce.apply(null, DM_COH[d.score_coherence_budget]) : "";
const dmLigne = d => '<button type="button" class="sk-c dm-l ' + DM_ST[d.statut][1] + '" onclick="dmVoir(\'' + d.id + '\')"><span><b>' + dmTitre(d) + '</b><small>' + tEsc(dmNom(d)) + (d.profil_client === "investisseur" ? ", investisseur" : "") + " · " + tEsc(d.ville) + '</small><small class="dm-puces">' + dmPuce(DM_ST[d.statut][0], DM_ST[d.statut][1]) + dmEtat(d) + '</small></span>' + urIco('<path d="m9.5 6 6 6-6 6"/>', 20) + '</button>';
function dmFiltrer(k) { dmFiltre = k; dmRendre(); }
function dmProfiler(k) { dmProfil = k; dmRendre(); }
function dmVoir(id) { dmVu = id; try { history.pushState({ v: 'demandes', m: 1, dm: id }, ""); } catch (e) {} dmRendre(); window.scrollTo(0, 0); }
function dmRetour() { if (dmVu) history.back(); else showView("entreprise"); }
/* Bouton retour du téléphone : l'historique dit quelle fiche était ouverte, même après une fenêtre ou l'éditeur de devis */
window.addEventListener("popstate", e => { const v = e.state && e.state.dm || null; if (dmVisible() && !ckEl("ck-modal") && v !== dmVu) { dmVu = v; dmRendre(); } });

/* ---------- Fiche ---------- */
function dmFiche(d) {
    const a = d.alertes_ia || {}, cours = dmEnCours(d), li = l => '<ul>' + l.map(x => '<li>' + tEsc(x) + '</li>').join("") + '</ul>', bloc = (t, h) => '<div class="po-carte"><h3>' + t + '</h3>' + h + '</div>';
    const info = (t, v) => '<dt>' + t + '</dt><dd>' + v + '</dd>', lien = (p, v) => '<a href="' + p + tEsc(v) + '">' + tEsc(v) + '</a>', aVerifier = (a.informations_manquantes || []).concat(a.questions_client || []);
    let ia = "";
    if (cours) ia = bloc("Analyse en cours", '<p role="status">Claude lit la demande et prépare le brouillon. Comptez environ une minute.</p>');
    else {
        if (d.analyse_statut === "erreur") ia = bloc("L'analyse n'a pas abouti", "<p>La demande est bien enregistrée. Relancez l'analyse, ou créez le devis vous-même.</p>");
        if (d.resume_ia.length) ia += bloc("Résumé IA", li(d.resume_ia) + (d.score_coherence_budget ? '<p class="dm-coh">' + dmPuce.apply(null, DM_COH[d.score_coherence_budget]) + " " + tEsc(a.motif_coherence || "") + '</p>' : ""));
        if (aVerifier.length) ia += bloc("Points à vérifier avec le client", (a.informations_manquantes.length ? '<h4>Il manque</h4>' + li(a.informations_manquantes) : "") + (a.questions_client.length ? '<h4>À demander</h4>' + li(a.questions_client) : ""));
    }
    const dv = d.devis_brouillon_id ? bloc("Brouillon de devis", '<p class="dm-tot"><b>' + eur(d.devis_total_ht || 0) + ' HT</b> ' + (d.lignes_a_chiffrer ? d.lignes_a_chiffrer + " ligne" + (d.lignes_a_chiffrer > 1 ? "s" : "") + " à chiffrer sur " + d.lignes_total : ckS(d.lignes_total, "ligne")) + '</p>' + ((a.chiffrage || []).length ? li(a.chiffrage) : "")) : "";
    const b = (t, f, c) => '<button type="button" class="' + (c || "pt-go2") + '" onclick="' + f + '">' + t + '</button>', st = (k, t) => d.statut === k ? "" : b(t, "dmStatut('" + d.id + "','" + k + "')");
    ckEl("dm-contenu").innerHTML = '<div class="po sk dm-f"><div class="sk-tete"><div><h2>' + dmTitre(d) + '</h2><p>' + tEsc(dmNom(d)) + ", " + d.profil_client + '</p></div>' + dmPuce(DM_ST[d.statut][0], DM_ST[d.statut][1]) + '</div>' + ia + dv +
        (cours ? "" : b(d.devis_brouillon_id ? "Ouvrir le brouillon pré-chiffré" : "Créer le devis", "dmDevis('" + d.id + "')", "pt-go")) +
        bloc("Sa demande", '<p class="dm-texte">' + tEsc(d.description_projet) + '</p><dl>' + info("Lieu", tEsc(d.code_postal + " " + d.ville)) + info("Budget", DM_BUD[d.budget_estime]) + info("Démarrage", DM_DEL[d.delai_souhaite]) + info("Téléphone", lien("tel:", d.telephone)) + info("E-mail", lien("mailto:", d.email)) + info("Reçue le", new Date(d.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })) + '</dl>') +
        '<div class="sk-act deux">' + st("en_etude", "En étude") + st("converti", "Converti") + st("archive", "Archiver") + (cours ? "" : b("Relancer l'analyse", "dmRelancer('" + d.id + "')")) + '</div><button type="button" class="sk-lien" onclick="dmSupprimer(\'' + d.id + '\')">Supprimer la demande</button></div>';
}
/* ---------- Tarifs horaires de la société ---------- */
const dmTx = v => Number(v).toLocaleString("fr-FR", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
function dmTarifs(avantLien) {
    const c = (id, t, v) => '<label>' + t + '<input id="' + id + '" inputmode="decimal" maxlength="7" value="' + dmTx(v).replace(/\s/g, "") + '"></label>';
    ckModal("Tarifs de main-d'œuvre", '<div class="ck-champs"><p>Prix facturé au client pour une heure, hors taxes. Aucun coefficient n\'est ajouté.' + (avantLien ? " Vérifiez ces deux prix avant de partager votre lien : le client qui demande une intervention rapide voit le second." : " Le client qui demande une intervention rapide voit le second prix.") + '</p>' + c("dm-t1", "Travaux courants (€ HT l'heure)", dmD.tarifs.taux_standard_ht) + c("dm-t2", "Intervention rapide, dépannage (€ HT l'heure)", dmD.tarifs.taux_intervention_ht) + '<p>Ces tarifs servent aux prochains brouillons. Les devis déjà créés ne changent pas.</p></div>', '<button type="button" class="btn-primary" onclick="dmTarifsOk()">' + (avantLien ? "Valider ces tarifs" : "Enregistrer") + '</button>');
}
const dmTarifsOk = () => dmFaire(async () => {
    const v = id => { const t = ckEl(id).value.replace(/[\s€]/g, "").replace(",", "."), n = /^\d+(\.\d+)?$/.test(t) ? Number(t) : 0; if (!(n > 0 && n <= 1000)) throw new Error("Indiquez un prix entre 1 et 1 000 €."); return n; };
    dmD.tarifs = await dmApi("/tarifs", "PUT", { taux_standard_ht: v("dm-t1"), taux_intervention_ht: v("dm-t2") }); ckFermer(); dmRendre(); toast("Tarifs enregistrés : vous pouvez partager votre lien");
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
(() => { const f = window.apresConnexion; window.apresConnexion = function (j, v) { f(j, v); dmD = null; dmCharger().catch(() => {}); }; if (typeof token !== "undefined" && token) dmCharger().catch(() => {}); })();
