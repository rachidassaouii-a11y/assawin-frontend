/* Facturation et Factur-X : feuille « Facturer » (choix définitifs), options figées d'une facture émise, téléchargement du PDF/A-3.
   Le serveur construit le XML et le range dans le PDF de l'application : ici, on ne fait qu'envoyer ce PDF. */
const FX_CATEGORIES = [["SERVICES", "Prestation de services"], ["BIENS", "Livraison de biens"], ["MIXTE", "Biens et services"]];
const fxCategorie = c => (FX_CATEGORIES.find(x => x[0] === c) || FX_CATEGORIES[0])[1];
const fxDate = d => new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString("fr-FR");   // midi : jamais la veille selon le fuseau
const fxEcheance = det => !det.date_echeance || !det.date_facture || det.date_echeance === det.date_facture.slice(0, 10) ? "à réception de facture" : "le " + fxDate(det.date_echeance);

let fxApres = null, fxOccupe = false;
function ouvrirFacturation(id, numero, apres, det) {
    fxApres = apres || null; det = det || {};
    ckModal("Facturer" + (numero ? " le devis " + numero : ""), '<div class="ck-champs">' +
        '<p class="hint-line" style="margin:0">Une facture émise ne se modifie plus et ne se supprime plus. Vérifiez le devis et ces choix avant de valider.</p>' +
        '<label>Catégorie de l\'opération<select id="fx-cat">' + FX_CATEGORIES.map(([v, l]) => '<option value="' + v + '"' + (det.categorie_operation === v ? ' selected' : '') + '>' + l + '</option>').join("") + '</select></label>' +
        '<label>Échéance de paiement<input type="date" id="fx-ech" min="' + agISO(new Date()) + '"></label>' +
        '<p class="hint-line" style="margin:-6px 0 0">Laissez vide pour un paiement à réception de facture.</p>' +
        '<label class="ck-case"><input type="checkbox" id="fx-auto" style="width:22px;flex:none"' + (det.autoliquidation ? ' checked' : '') + '> Sous-traitance : TVA autoliquidée par le client</label>' +
        '<p class="hint-line" style="margin:0">Travaux immobiliers : « Prestation de services » en principe ; autoliquidation seulement pour la sous-traitance. À valider avec votre expert-comptable.</p>' +
        '<p id="fx-err" role="alert" style="margin:0;color:var(--c4-alerte)"></p></div>',
        '<button type="button" class="btn-primary" id="fx-ok" onclick="validerFacturation(\'' + id + '\')">Émettre la facture</button>');
}
async function validerFacturation(id) {
    if (fxOccupe) return;
    const b = ckEl("fx-ok"), err = ckEl("fx-err"); fxOccupe = true; b.disabled = true; err.textContent = "";
    try {
        const r = await fetch(API_URL + "/api/v1/devis/" + id + "/facturer", { method: "PUT", headers: authHeaders(),
            body: JSON.stringify({ categorie_operation: ckEl("fx-cat").value, autoliquidation: ckEl("fx-auto").checked, date_echeance: ckEl("fx-ech").value || null }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) { err.textContent = msgErreur(j, "facturation impossible", r.status); return; }
        ckFermer(); toast("Facture " + j.numero_facture + " créée"); loadDashboard();
        if (document.getElementById("view-devis").classList.contains("active")) loadDevisList();
        if (fxApres) fxApres(j);
    } catch (e) { err.textContent = msgReseau(e); }
    finally { fxOccupe = false; b.disabled = false; }
}

/* Options et boutons d'une facture émise (détail et fiche facturation) */
function blocFacture(d) {
    return '<div class="result-line"><span>Catégorie de l\'opération</span><span>' + fxCategorie(d.categorie_operation) + '</span></div>' +
        '<div class="result-line"><span>Échéance</span><span>' + fxEcheance(d) + '</span></div>' +
        (d.autoliquidation ? '<div class="result-line"><span>TVA</span><span>Autoliquidée par le client</span></div>' : d.franchise_tva ? '<div class="result-line"><span>TVA</span><span>Non applicable (art. 293 B)</span></div>' : '');
}
const boutonFacturx = id => '<button class="btn btn-secondary fx-btn" style="width:100%;margin-top:10px" onclick="telechargerFacturx(\'' + id + '\', this)">Télécharger en Factur-X (PDF/A-3)</button>';

async function telechargerFacturx(id, bouton) {
    if (window.ESSAI) { toast("Démonstration : le Factur-X se télécharge dans l'application."); return; }
    if (bouton) bouton.disabled = true;
    try {
        toast("Préparation du Factur-X…");
        const f = await fabriquerPdfDevis(id, true), corps = new FormData();
        corps.append("pdf", f.res.doc.output("blob"), "facture.pdf");
        const r = await fetch(API_URL + "/api/v1/devis/" + id + "/facturx", { method: "POST", headers: { "Authorization": "Bearer " + token }, body: corps });
        if (!r.ok) { fxProbleme(msgErreur(await r.json().catch(() => ({})), "Factur-X impossible", r.status)); return; }
        const u = URL.createObjectURL(await r.blob()), a = document.createElement("a");
        a.href = u; a.download = f.nom.replace(/\.pdf$/, "_factur-x.pdf"); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
        toast("Factur-X téléchargé");
    } catch (e) { fxProbleme(msgReseau(e)); signalerErreur("pdf", "Factur-X : " + e.message, e.stack); }
    finally { if (bouton) bouton.disabled = false; }
}
/* « À compléter avant le Factur-X : a ; b » devient une liste lisible */
function fxProbleme(message) {
    const debut = "À compléter avant le Factur-X : ", l = message.startsWith(debut) ? message.slice(debut.length).split(" ; ") : null;
    ckModal("Factur-X", l ? '<p style="margin:0 0 10px">Il manque ces informations obligatoires :</p><ul class="fx-manques" style="margin:0;padding-left:20px;line-height:1.7">' + l.map(x => "<li>" + tEsc(x) + "</li>").join("") + '</ul><p class="hint-line">Complétez la fiche société ou la fiche client, puis relancez le téléchargement.</p>' : '<p style="margin:0">' + tEsc(message) + '</p>');
}
