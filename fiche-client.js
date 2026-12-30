/* Fiche client complète : mêmes informations que la fiche A4 (clés de ficheContactHtml), enregistrées au fil de la saisie.
   Nom, téléphone, e-mail, adresse et SIRET vont aussi dans le client, pour les devis et les factures. */
let fcD = null, fcT = null, fcFile = Promise.resolve();
const FC_ADR = "coord:ADRESSE ACTUELLE (DOMICILE)", FC_TEL = "coord:TÉL. PORTABLE", FC_MAIL = "coord:EMAIL";
const FC_NOM = ["coord:CIVILITÉ", "coord:NOM", "coord:PRÉNOM", "nom"], FC_LIEU = [FC_ADR, "coord:C.P.", "coord:VILLE"];
async function fcApi(chemin, methode, corps) {
    let r; try { r = await fetch(API_URL + "/api/v1/clients/" + chemin, { method: methode || "GET", headers: authHeaders(), body: corps ? JSON.stringify(corps) : undefined }); }
    catch (e) { throw new Error(methode ? "Pas de réseau : rien n'est enregistré." : "Pas de réseau."); }
    const d = await r.json().catch(() => null); if (!r.ok) throw new Error(msgErreur(d, "Action impossible", r.status)); return d;
}
async function fcCharger(cid) {
    const z = ckEl("client-modal-content"); z.innerHTML = '<div class="vide">Chargement…</div>'; fcD = null;
    try {
        await Promise.all([fcFile, tvFile]);      // une saisie encore en route arrive avant la relecture
        const [d, f, t] = await Promise.all([fcApi(cid + "/detail"), fcApi(cid + "/fiche-contact"), dmApi("/client/" + cid).catch(() => ({ travaux: [], intervention: false })), dmD ? 0 : dmCharger().catch(() => {})]);
        if (currentClientId !== cid) return;
        const v = Object.assign({}, f.fiche && f.fiche.vals), type = typeClient(d.type_client), m = (d.adresse || "").match(/^(.*?)[,\s]*\b(\d{5})\s+(.+)$/);
        if (d.adresse) { v[FC_ADR] = m ? m[1] : d.adresse; v["coord:C.P."] = m ? m[2] : ""; v["coord:VILLE"] = m ? m[3] : ""; }
        if (d.telephone) v[FC_TEL] = d.telephone; if (d.email) v[FC_MAIL] = d.email;
        if (!v["coord:NOM"] && !estPro(type)) { const n = d.nom.match(/^((?:M\.|Mr|Mme|Monsieur|Madame)(?: et (?:M\.|Mr|Mme|Monsieur|Madame))?)\s+(.+)$/i); v["coord:NOM"] = n ? n[2] : d.nom; if (n && !v["coord:CIVILITÉ"]) v["coord:CIVILITÉ"] = n[1]; }
        fcD = { cid, d, type, v, k: new Set(f.fiche && f.fiche.checks), nom: d.nom, siret: d.siret || "", travaux: t.travaux, inter: t.intervention, touche: {}, envoye: fcClient({ d, type, v, nom: d.nom, siret: d.siret || "", touche: {} }) };
        fcRendre();
    } catch (e) { if (currentClientId === cid) z.innerHTML = '<div class="vide">' + tEsc(e.message) + '</div>'; }
}
/* Ce qui part dans le client. Nom et adresse ne changent que si on y a touché : « M. et Mme Modèle » reste tel quel */
function fcClient(s) {
    const g = k => (s.v[k] || "").trim(), civ = g("coord:CIVILITÉ"), n = g("coord:NOM"), compose = [n.toLowerCase().startsWith(civ.toLowerCase() + " ") ? "" : civ, g("coord:PRÉNOM"), n].filter(Boolean).join(" ");
    return { nom: !s.touche.nom ? s.d.nom : estPro(s.type) ? s.nom.trim() || s.d.nom : n ? compose : s.d.nom, type_client: s.type, telephone: g(FC_TEL) || null, email: g(FC_MAIL) || null,
        adresse: s.touche.adr ? [g(FC_ADR), (g("coord:C.P.") + " " + g("coord:VILLE")).trim()].filter(Boolean).join(", ") || null : s.d.adresse, siret: s.siret.trim() || null };
}
const fcEtat = t => { const z = ckEl("pc-etat") || ckEl("fc-etat"); if (z) z.textContent = t; };
function fcEnvoyer() {
    clearTimeout(fcT); fcT = null; const s = fcD, client = fcClient(s), n = s.n = (s.n || 0) + 1, ici = () => fcD === s && s.n === n;
    const fiche = { vals: Object.fromEntries(Object.entries(s.v).filter(([, v]) => String(v).trim())), checks: Array.from(s.k) };
    return fcFile = fcFile.then(async () => {
        if (JSON.stringify(client) !== JSON.stringify(s.envoye)) {
            const r = await fcApi(s.cid, "PUT", client); s.envoye = client; cachedClients = cachedClients.map(c => c.id === s.cid ? r : c); renderClients(); refreshClientSelect(); if (currentClientId === s.cid) ckEl("client-modal-titre").textContent = r.nom;
        }
        await fcApi(s.cid + "/fiche-contact", "PUT", fiche);
    }).then(() => { if (ici()) fcEtat("Enregistré"); }, e => { if (ici()) fcEtat(e.message); else toast("Fiche non enregistrée : " + e.message); });
}
function fcPlusTard() { fcEtat(""); clearTimeout(fcT); fcT = setTimeout(fcEnvoyer, 700); }
function fcFermer() { if (fcT) fcEnvoyer(); fcD = null; }
/* ---------- Saisie ---------- */
function fcVal(z) {
    const k = z.dataset.k, v = z.type === "date" ? z.value.split("-").reverse().join("/") : z.value;
    if (k === "nom" || k === "siret") fcD[k] = v; else fcD.v[k] = v;
    if (FC_NOM.includes(k)) { fcD.touche.nom = 1; delete fcD.v["id:CLIENT"]; } if (FC_LIEU.includes(k)) fcD.touche.adr = 1;
    if (k === "obs") ntObsBouton();
    fcPlusTard();
}
function fcCocher(z) {
    const k = z.dataset.c, on = !fcD.k.has(k); (z.dataset.g || "").split("|").forEach(x => fcD.k.delete(x)); if (on) fcD.k.add(k); else fcD.k.delete(k);
    fcRendre(k); fcPlusTard();
}
function fcType(t) { fcD.type = t; fcRendre("type:" + t); fcPlusTard(); }
function fcUrgence(on) { const s = fcD; s.inter = on; tvFile = tvFile.then(() => dmApi("/client/" + s.cid + "/intervention", "PUT", { intervention: on })).then(() => { if (fcD === s) fcEtat("Enregistré"); }, e => { if (fcD !== s) return; s.inter = !on; fcRendre("urgence"); fcEtat(e.message); }); fcRendre("urgence"); }
/* ---------- Écran ---------- */
function fcRendre(cible) {
    if (pcActif()) { pcRendre(); return; }      // parcours en cartes (parcours.js)
    const s = fcD, z = ckEl("client-modal-content"), pro = estPro(s.type), feuille = z.closest(".modal-sheet"), haut = feuille.scrollTop;
    const V = (l, k, o) => { o = o || {}; let v = k === "nom" ? s.nom : k === "siret" ? s.siret : s.v[k] || "", t = o.t || "text";
        if (t === "date" && v) { const m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) v = m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0"); else t = "text"; }      // « mi-mars » reste lisible
        if (t === "time" && v) { const m = v.match(/^(\d{1,2})\s*[h:]\s*(\d{2})?$/i); if (m) v = m[1].padStart(2, "0") + ":" + (m[2] || "00"); else t = "text"; }
        return '<label class="fc-l' + (o.x2 ? " x2" : "") + '">' + l + (o.zone ? '<textarea data-k="' + k + '" maxlength="600" oninput="fcVal(this)">' + tEsc(v) + '</textarea>' : '<input data-k="' + tEsc(k) + '" type="' + t + '" maxlength="' + (o.max || 120) + '"' + (o.m ? ' inputmode="' + o.m + '"' : "") + ' autocomplete="off" value="' + tEsc(v) + '" oninput="fcVal(this)">') + '</label>'; };
    const R = (...a) => '<div class="fc-r">' + a.join("") + '</div>', C = (t, h) => '<div class="po-carte">' + (t ? '<h3>' + t + '</h3>' : "") + h + '</div>';
    const b = (l, k, g) => '<button type="button" data-c="' + tEsc(k) + '"' + (g ? ' data-g="' + tEsc(g) + '"' : "") + ' aria-pressed="' + s.k.has(k) + '" onclick="fcCocher(this)">' + l + '</button>', P = l => '<div class="fc-p">' + l.join("") + '</div>';
    const O = (t, k, a, c) => { a = a || ["Oui", "OUI"]; c = c || ["Non", "NON"]; const g = k + a[1] + "|" + k + c[1]; return '<div class="fc-on" role="group" aria-label="' + tEsc(t) + '"><b>' + tEsc(t) + '</b>' + b(a[0], k + a[1], g) + b(c[0], k + c[1], g) + '</div>'; };
    const occ = "preq:LOCATAIRE|preq:PROPRIÉTAIRE", bien = "preq:APPARTEMENT|preq:MAISON INDIV.|preq:LOCAL PROFESSIONNEL", d = s.d, tx = dmD && dmD.tarifs ? " (" + dmTx(dmD.tarifs.taux_intervention_ht) + "\u00a0€\u00a0HT/h)" : "";
    z.innerHTML = '<div class="fc"><div class="fc-p fc-type" role="group" aria-label="Type de client">' + Object.entries(TYPES_CLIENT).map(([k, t]) => '<button type="button" data-t="' + k + '" aria-pressed="' + (s.type === k) + '" onclick="fcType(\'' + k + '\')">' + t + '</button>').join("") + '</div>' +
        (d.telephone || d.email ? '<div class="fc-lien">' + (d.telephone ? '<a href="tel:' + tEsc(d.telephone.replace(/\s/g, "")) + '">Appeler</a>' : "") + (d.email ? '<a href="mailto:' + tEsc(d.email) + '">Écrire</a>' : "") + '</div>' : "") +
        (pro ? C(s.type === "public" ? "Organisme" : "Entreprise", V(s.type === "public" ? "Nom de l'organisme" : "Raison sociale", "nom") + R(V("SIRET", "siret", { m: "numeric", max: 20 }), V("N° de TVA", "pro:N° TVA", { max: 20 })) + V("Fonction du contact", "pro:FONCTION")) : "") +
        C(pro ? "Contact et coordonnées" : "Coordonnées", R(V("Civilité", "coord:CIVILITÉ", { max: 20 }), V("Prénom", "coord:PRÉNOM", { x2: 1 })) + V("Nom", "coord:NOM") + V("Adresse", FC_ADR) + R(V("Code postal", "coord:C.P.", { m: "numeric", max: 5 }), V("Ville", "coord:VILLE", { x2: 1 })) + R(V("Digicode", "coord:DIGICODE", { max: 20 }), V("Étage", "coord:ÉTAGE", { max: 20 }), V("Porte", "coord:PORTE", { max: 20 })) + R(V("Tél. portable", FC_TEL, { t: "tel", max: 20 }), V("Tél. fixe", "coord:TÉL. FIXE", { t: "tel", max: 20 })) + V("E-mail", FC_MAIL, { t: "email" })) +
        C("Chantier", O("Même adresse que le client", "chantier:") + (s.k.has("chantier:OUI") ? "" : V("Adresse du chantier", "chantier:ADRESSE DU CHANTIER") + R(V("Code postal", "chantier:C.P.", { m: "numeric", max: 5 }), V("Ville", "chantier:VILLE", { x2: 1 }))) + R(V("Accès / étage", "chantier:ACCÈS / ÉTAGE"), V("Surface (m²)", "chantier:SURFACE (m²)", { m: "decimal", max: 12 })) + R(V("Contact sur place", "chantier:NOM DU CONTACT SUR PLACE"), V("Son téléphone", "chantier:N° DE TÉLÉPHONE DU CONTACT", { t: "tel", max: 20 }))) +
        C("Préqualification", '<div class="tv-l tv-urg' + (s.inter ? " on" : "") + '"><b id="fc-u">Intervention rapide' + tx + '</b><label class="switch"><input type="checkbox" role="switch" data-u aria-labelledby="fc-u"' + (s.inter ? " checked" : "") + ' onchange="fcUrgence(this.checked)"><i></i></label></div>' +
            P([b("Propriétaire", "preq:PROPRIÉTAIRE", occ), b("Locataire", "preq:LOCATAIRE", occ), b("Ancien client", "preq:ANCIEN CLIENT")]) + P([b("Maison", "preq:MAISON INDIV.", bien), b("Appartement", "preq:APPARTEMENT", bien), b("Local professionnel", "preq:LOCAL PROFESSIONNEL", bien)]) +
            O("Logement d'habitation > 2 ans (TVA réduite)", "preq:tva=") + O("Niveau", "preq:niveau=", ["Plain-pied", "Plain-pied"], ["Étage", "Étage"]) + O("Copropriété", "preq:copro=")) +
        C("Rendez-vous", R(V("Date", "rdv:DATE", { t: "date" }), V("Heure", "rdv:HEURE", { t: "time" })) + O("À confirmer", "rdv:") + O("Couple présent", "rdv:couple=")) +
        C("Dates du chantier", R(V("Début", "preq:DATE DE DÉBUT DES TRAVAUX", { t: "date" }), V("Fin", "preq:DATE DE FIN DE CHANTIER", { t: "date" })) + R(V("Réception", "preq:DATE DE LA RÉCEPTION", { t: "date" }), V("Soldé le", "preq:SOLDÉ LE", { t: "date" }))) +
        C("Problèmes à résoudre", P([["Thermique", "THERMIQUE"], ["Phonique", "PHONIQUE"], ["Sécurité", "SÉCURITÉ"], ["Vétusté", "VÉTUSTÉ"]].map(x => b(x[0], "problemes:" + x[1])))) +
        C("Documents reçus", P(["Photos", "Plans / croquis", "Relevé de cotes", "Permis / DP", "Étude BET", "Devis tiers"].map(x => b(x, "docs:" + x)))) +
        C("", V("Source / apporteur", "info:SOURCE / APPORTEUR") + V("Observations", "obs", { zone: 1 }) + ntObsHtml(s)) +
        '<p id="fc-etat" role="status"></p><button type="button" class="btn btn-gold" onclick="fcImprimer()">Imprimer la fiche A4</button>' +
        '<div class="po-carte" style="margin-top:12px"><h3>Dossier ' + tEsc(d.numero_client || "") + '</h3><div class="result-line"><span>Chantiers</span><span>' + d.nombre_projets + '</span></div><div class="result-line"><span>Total des devis HT</span><span>' + formatMoney(d.ca_total) + '</span></div>' +
        (d.devis || []).map(x => '<div class="row-item" onclick="closeClientModal();clientsFermer();showView(\'devis\');chargerDevisPourModification(\'' + x.id_devis + '\')"><div class="row-main"><div class="row-title">' + tEsc(x.numero_devis || "Sans n°") + ' · ' + tEsc(x.reference || "") + '</div><div class="row-sub">' + tEsc(x.projet || "") + ' · ' + tEsc(x.statut || "") + '</div></div><div class="row-amount">' + eur(x.total_ttc) + '</div></div>').join("") +
        (d.nombre_projets ? '<button type="button" class="btn btn-secondary" style="margin-top:10px" onclick="nouveauDevisPourClient(\'' + s.cid + '\')">+ Nouveau devis</button>' : "") + '</div></div>';
    feuille.scrollTop = haut;
    if (cible) { const f = cible === "urgence" ? z.querySelector("[data-u]") : Array.from(z.querySelectorAll("button")).find(x => x.dataset.c === cible || "type:" + x.dataset.t === cible); if (f) f.focus({ preventScroll: true }); }
}
/* La fiche A4 reprend la fiche et les lots de l'onglet « Travaux » */
const FC_TRAV = { isolation: "Isolation/Plâtrerie", menuiseries_ext: "Menuiseries", electricite: "Électricité/VMC", maconnerie: "Maçonnerie/Gros œuvre", plomberie: "Plomberie", peinture: "Peinture" };
function fcImprimer() {
    const s = fcD; if (fcT) fcEnvoyer();
    const k = new Set(s.k), v = Object.assign({}, s.v), c = Object.assign({}, s.d, fcClient(s)), men = s.travaux.find(t => t.lot === "menuiseries_ext"), autres = s.travaux.filter(t => t.lot === "autre").map(t => t.nom);
    s.travaux.forEach(t => { if (FC_TRAV[t.lot]) k.add("travaux:" + FC_TRAV[t.lot]); });
    if (men && men.note && !v["menu:DÉTAILS"]) v["menu:DÉTAILS"] = men.note; if (autres.length && !v["info:AUTRES TRAVAUX / PROBLÈMES"]) v["info:AUTRES TRAVAUX / PROBLÈMES"] = autres.join(", "); if (s.inter) v.obs = ("Intervention rapide. " + (v.obs || "")).trim();
    const w = window.open(URL.createObjectURL(new Blob([ficheContactHtml(c, company || {}, { vals: v, checks: Array.from(k) })], { type: "text/html" })), "_blank");
    if (!w) toast("Autorisez l'ouverture de fenêtres pour imprimer la fiche.");
}
