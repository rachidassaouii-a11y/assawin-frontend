/* Protection des notes (comptes-rendus de chantier, observations de la fiche client) : bandeau « Annuler », corbeille de 30 jours
   et historique. La suppression part tout de suite au serveur, qui garde la note : fermer l'application n'annule ni ne perd rien. */
let ntListe = [], ntCorb = null, ntHisto = null;
async function ntApi(chemin, methode, corps) {
    let r; try { r = await fetch(API_URL + "/api/v1/" + chemin, { method: methode || "GET", headers: authHeaders(), body: corps ? JSON.stringify(corps) : undefined }); }
    catch (e) { throw new Error("Pas de réseau" + (methode ? " : rien n'a été modifié." : ".")); }
    const d = await r.json().catch(() => null); if (!r.ok) throw new Error(msgErreur(d, "Action impossible", r.status)); return d;
}
const ntB = (texte, action, nom, cls) => '<button type="button" class="nt-b' + (cls ? " " + cls : "") + '" aria-label="' + tEsc(nom || texte) + '" onclick="' + action + '">' + texte + '</button>';
const ntQuand = d => d ? new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
const ntTexte = x => (x.titre ? '<b class="nt-t">' + tEsc(x.titre) + '</b>' : "") + (x.contenu ? '<p class="nt-c">' + tEsc(x.contenu) + '</p>' : "");

/* ---------- Bandeau « Annuler », 8 secondes ---------- */
function ntBandeau(annuler) {
    const ancien = ckEl("nt-toast"); if (ancien) ancien.remove();
    const t = document.createElement("div"); t.className = "doc-toast"; t.id = "nt-toast"; t.setAttribute("role", "status");
    t.innerHTML = '<span>Note supprimée</span><button type="button">Annuler</button>'; document.body.appendChild(t);
    const fin = setTimeout(() => t.remove(), 8000);
    t.querySelector("button").onclick = () => { clearTimeout(fin); t.remove(); annuler().then(() => toast("Note restaurée"), e => toast(e.message + " La note reste dans la corbeille.")); };
}

/* ---------- Notes d'un chantier ---------- */
async function loadComptesRendus(projetId) {
    const z = ckEl("cr-list"); z.innerHTML = "Chargement...";
    try {
        const l = await ntApi("comptes-rendus/projet/" + projetId); if (currentProjetId !== projetId) return;
        ntListe = l;
        z.innerHTML = (l.map(c => '<div class="cr-item"><div class="cr-titre">' + tEsc(c.titre) + '</div>' + (c.contenu ? '<div class="cr-contenu">' + tEsc(c.contenu) + '</div>' : "") +
            '<div class="nt-act">' + ntB("Modifier", "ntModifier('" + c.id + "')", "Modifier : " + c.titre) + ntB("Historique", "ntHistorique('chantier','" + c.id + "')", "Historique : " + c.titre) +
            ntB("Supprimer", "deleteCR('" + c.id + "')", "Supprimer : " + c.titre, "ko") + '</div></div>').join("") || '<p class="nt-vide">Aucun compte-rendu.</p>') +
            '<div class="nt-act">' + ntB("Corbeille", "ntCorbeille({projet_id:currentProjetId})", "Corbeille des notes du chantier") + '</div>';
    } catch (e) { if (currentProjetId === projetId) z.innerHTML = '<p class="nt-vide">' + tEsc(e.message) + '</p>'; }
}
const ntRecharger = pid => { if (currentProjetId && currentProjetId === pid) loadComptesRendus(pid); };
async function deleteCR(id) {
    const pid = currentProjetId;
    try { await ntApi("comptes-rendus/" + id, "DELETE"); } catch (e) { toast(e.message); return; }
    ntRecharger(pid); ntBandeau(() => ntApi("notes/chantier/" + id + "/restaurer", "POST").then(() => ntRecharger(pid)));
}
function ntModifier(id) {
    const c = ntListe.find(x => x.id === id); if (!c) return;
    ckModal("Modifier la note", '<div class="ck-champs"><label>Titre<input type="text" id="nt-titre" value="' + tEsc(c.titre) + '"></label><label>Contenu<textarea id="nt-contenu" rows="8">' + tEsc(c.contenu || "") + '</textarea></label></div>' +
        '<p class="hint-line" style="margin:0">Le texte actuel restera dans l\'historique.</p>', '<button type="button" class="btn-primary" onclick="ntEnregistrer(\'' + id + '\')">Enregistrer</button>');
}
function ntEnregistrer(id) {
    const titre = ckEl("nt-titre").value.trim(), contenu = ckEl("nt-contenu").value, pid = currentProjetId; if (!titre) { toast("Titre obligatoire."); return; }
    ckFaire(async () => { await ntApi("comptes-rendus/" + id, "PUT", { titre, contenu: contenu.trim() ? contenu : null }); ckFermer(); toast("Note enregistrée"); ntRecharger(pid); });
}

/* ---------- Observations d'un client ---------- */
const ntObsHtml = s => '<div class="nt-act">' + ntB("Historique", "ntHistorique('client','" + s.cid + "')", "Historique des observations") + ntB("Corbeille", "ntCorbeille({client_id:'" + s.cid + "'})", "Corbeille des observations") +
    '<button type="button" class="nt-b ko" id="nt-obs-x" aria-label="Supprimer les observations" onclick="ntObsSupprimer()"' + ((s.v.obs || "").trim() ? "" : " hidden") + '>Supprimer</button></div>';
/* Le texte change à l'écran avant l'appel : un enregistrement automatique parti entre-temps ne peut pas remettre l'ancien. */
function ntObsMettre(cid, texte) {
    if (!fcD || fcD.cid !== cid) return; fcD.v.obs = texte;
    const z = document.querySelector('#client-modal-content [data-k="obs"]'); if (z) z.value = texte; ntObsBouton();
}
function ntObsBouton() { const b = ckEl("nt-obs-x"); if (b && fcD) b.hidden = !(fcD.v.obs || "").trim(); }
/* À la suite des enregistrements de la fiche, jamais en même temps */
function ntObsEnvoyer(cid, texte, appel) {
    const avant = fcD && fcD.cid === cid ? fcD.v.obs || "" : null;
    if (fcD && fcD.cid === cid && fcT) fcEnvoyer();
    ntObsMettre(cid, texte);
    const p = fcFile.then(appel); fcFile = p.catch(() => {});
    return p.catch(e => { if (avant !== null && fcD && fcD.cid === cid && (fcD.v.obs || "") === texte) ntObsMettre(cid, avant); throw e; });
}
function ntObsSupprimer() {
    const cid = fcD.cid, texte = fcD.v.obs || "";
    ntObsEnvoyer(cid, "", () => ntApi("notes/client/" + cid + "/supprimer", "POST", { contenu: texte }))
        .then(n => { if (n.id) ntBandeau(() => ntRestaurerClient(cid, n.id, texte)); }, e => toast(e.message));
}
const ntRestaurerClient = (cid, id, texte) => ntObsEnvoyer(cid, texte, () => ntApi("notes/client/" + id + "/restaurer", "POST"));

/* ---------- Corbeille : d'un chantier, d'un client, ou de toute la société ---------- */
async function ntCorbeille(filtre) {
    const f = ntCorb = { filtre: filtre || {}, notes: [] };
    ckModal("Corbeille", '<div id="nt-corps"><p class="nt-vide">Chargement…</p></div>');
    try { if (f.filtre.client_id) { if (fcT) fcEnvoyer(); await fcFile; } const d = await ntApi("notes/corbeille?" + new URLSearchParams(f.filtre)); f.notes = d.notes; if (ntCorb === f) ntCorbRendre(); }
    catch (e) { if (ntCorb === f && ckEl("nt-corps")) ckEl("nt-corps").innerHTML = '<p class="nt-vide">' + tEsc(e.message) + '</p>'; }
}
function ntCorbRendre() {
    const z = ckEl("nt-corps"); if (!z) return;
    z.innerHTML = '<p class="hint-line" style="margin:0">Une note supprimée reste restaurable pendant 30 jours.</p>' + (ntCorb.notes.map((n, i) =>
        '<div class="ck-sec"><small>' + (n.type === "client" ? "Client" : "Chantier") + " · " + tEsc(n.parent || "") + '</small>' + ntTexte(n) +
        '<small>Supprimée le ' + ntQuand(n.supprimee_le) + " · encore " + ckS(n.jours_restants, "jour") + '</small>' +
        (n.restaurable ? '<button type="button" class="btn-primary" onclick="ntRestaurer(' + i + ')">Restaurer</button>'
            : '<small>La fiche de ce client a été supprimée : la note ne peut plus y retourner.</small><button type="button" class="chip-btn" onclick="ntCopier(' + i + ')">Copier le texte</button>') + '</div>').join("") || '<p class="nt-vide">La corbeille est vide.</p>');
}
function ntCopier(i) { const t = ntCorb.notes[i].contenu || ""; try { navigator.clipboard.writeText(t).then(() => toast("Texte copié"), () => toast("Copie impossible")); } catch (e) { toast("Copie impossible"); } }
function ntRestaurer(i) {
    const n = ntCorb.notes[i], f = ntCorb.filtre;
    ckFaire(async () => {
        const r = await (n.type === "client" ? ntRestaurerClient(n.parent_id, n.id, n.contenu) : ntApi("notes/chantier/" + n.id + "/restaurer", "POST"));
        const b = ckEl("nt-toast"); if (b) b.remove();
        toast(r.echange ? "Note restaurée. Le texte qui était en place est à la corbeille." : "Note restaurée");
        if (n.type === "chantier") ntRecharger(n.parent_id);
        if (ckEl("nt-corps") && ntCorb && ntCorb.filtre === f) await ntCorbeille(f);
    });
}

/* ---------- Historique : `id` est celui du client pour ses observations ---------- */
async function ntHistorique(type, id) {
    const h = ntHisto = { type, id, versions: [], pid: currentProjetId };
    ckModal("Historique", '<div id="nt-corps"><p class="nt-vide">Chargement…</p></div>');
    try {
        if (type === "client") { if (fcT) fcEnvoyer(); await fcFile; }
        const d = await ntApi("notes/" + type + "/" + id + "/historique"), z = ckEl("nt-corps"); if (ntHisto !== h || !z) return; h.versions = d.versions;
        z.innerHTML = (d.actuelle ? '<div class="ck-sec"><small>Version actuelle · ' + ntQuand(d.actuelle.date) + '</small>' + ntTexte(d.actuelle) + '</div>' : "") +
            (d.versions.map((v, i) => '<div class="ck-sec"><small>' + ntQuand(v.date) + '</small>' + ntTexte(v) + '<button type="button" class="chip-btn" onclick="ntReprendre(' + i + ')">Reprendre cette version</button></div>').join("") ||
            '<p class="nt-vide">Aucune version précédente.</p>');
    } catch (e) { if (ntHisto === h && ckEl("nt-corps")) ckEl("nt-corps").innerHTML = '<p class="nt-vide">' + tEsc(e.message) + '</p>'; }
}
function ntReprendre(i) {
    const h = ntHisto, v = h.versions[i], appel = () => ntApi("notes/versions/" + v.id + "/reprendre", "POST");
    ckFaire(async () => { await (h.type === "client" ? ntObsEnvoyer(h.id, v.contenu || "", appel) : appel()); toast("Version reprise"); if (h.type === "chantier") ntRecharger(h.pid); if (ckEl("nt-corps")) await ntHistorique(h.type, h.id); });
}
