/* Notes de dépenses journalières par équipe. Utilise la fenêtre et les outils de checking.js. */
let dpD = null, dpJour = null, dpPhoto = null;
const DP_ST = { attente: "À valider", validee: "Validée", refusee: "Refusée" };
const dpLibJour = j => new Date(j + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const dpDecale = (j, n) => { const d = new Date(j + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const dpSomme = l => l.reduce((s, d) => s + (d.statut === "refusee" ? 0 : d.montant_ttc), 0);

async function dpApi(chemin, methode, corps) {
    const h = { "Content-Type": "application/json" };
    if (ouvJeton) h["X-Ouvrier-Token"] = ouvJeton; else h["Authorization"] = "Bearer " + token;
    const r = await fetch(API_URL + "/api/v1/depenses" + (ouvJeton ? "/ouvrier" : "") + chemin, { method: methode || "GET", headers: h, body: corps ? JSON.stringify(corps) : undefined });
    let d = null; try { d = await r.json(); } catch (e) {}
    if (!r.ok) { const x = d && d.detail, e = new Error(x && x.message || msgErreur(d, r.status)); e.status = r.status; e.detail = x; throw e; }
    return d;
}
async function dpCharger() { dpD = await dpApi(ouvJeton ? "" : "/" + (dpJour ? "?jour=" + dpJour : "")); if (ouvJeton) dpOuvRendre(); else { dpJour = dpD.jour; dpRendre(); } }

function dpLigne(d) {
    const dir = !ouvJeton, mien = !dir && d.membre_id === dpD.moi;
    return '<div class="dm-item"><div class="item-top"><strong>' + tEsc(d.categorie) + '</strong><b class="dp-mt">' + eur(d.montant_ttc) + '</b></div><small>' +
        tEsc([dir || dpD.chef ? d.auteur : "", d.projet || d.chantier, d.paiement === "avance" ? (d.rembourse ? "avance remboursée" : "avancé par le salarié") : "", d.montant_tva ? "dont TVA " + eur(d.montant_tva) : "", d.note].filter(Boolean).join(" · ") || "Payé par la société") + '</small>' +
        (dir && d.statut === "validee" ? '<small class="dp-compte">' + (d.double ? "Ticket déjà dans Achats : non compté une 2e fois" : d.projet ? "Compté dans les coûts du chantier" : "Compté hors chantier") + '</small>' : '') +
        '<div class="actions-row" style="align-items:center"><span class="status-badge ' + (d.statut === "validee" ? "done" : d.statut === "refusee" ? "ck-ko" : "") + '">' + DP_ST[d.statut] + (d.motif ? " : " + tEsc(d.motif) : "") + '</span>' +
        (d.a_photo ? '<button type="button" class="chip-btn" onclick="dpVoirPhoto(\'' + d.id + '\')">Voir le ticket</button>' : '') +
        (dir && d.statut === "attente" ? '<button type="button" class="btn-primary" onclick="' + (d.projet_id ? 'dpVisa(\'' + d.id + '\',\'validee\')' : 'dpValider(\'' + d.id + '\')') + '">Valider</button><button type="button" class="chip-btn" onclick="dpRefuser(\'' + d.id + '\')">Refuser</button>' : '') +
        (dir && d.statut === "validee" && d.paiement === "avance" ? '<button type="button" class="chip-btn" onclick="dpRembourse(\'' + d.id + '\')">' + (d.rembourse ? "Non remboursé" : "Marquer remboursé") + '</button>' : '') +
        (dir && d.statut !== "attente" ? '<button type="button" class="chip-btn" onclick="dpVisa(\'' + d.id + '\',\'attente\')">Annuler</button>' : '') +
        (mien && d.statut === "attente" || dir && d.auteur === "Direction" && !d.membre_id ? '<button type="button" class="chip-btn" onclick="dpSuppr(\'' + d.id + '\')">Supprimer</button>' : '') + '</div></div>';
}

/* ---------- Direction : un jour, ses équipes, le total du mois ---------- */
function dpOuvrir() { ckEl("dp-contenu").innerHTML = '<div class="vide">Chargement…</div>'; dpAller(dpJour); }
function dpAller(j) { dpJour = j; dpCharger().catch(e => { ckEl("dp-contenu").innerHTML = '<div class="vide">' + tEsc(e.status === 404 ? "Le serveur n'a pas encore cette fonction." : e.message) + '</div>'; }); }
function dpRendre() {
    const g = {}; dpD.depenses.forEach(d => (g[d.equipe] = g[d.equipe] || []).push(d));
    const auj = dpD.jour === dpD.aujourdhui, autres = dpD.attente.filter(a => a.jour !== dpD.jour), mois = new Date(dpD.jour + "T12:00:00").toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    ckEl("dp-contenu").innerHTML =
        '<div class="dp-jour"><button type="button" class="chip-btn" aria-label="Jour précédent" onclick="dpAller(\'' + dpDecale(dpD.jour, -1) + '\')">‹</button><label><b>' + tEsc(dpLibJour(dpD.jour)) + '</b><input type="date" aria-label="Choisir un jour" value="' + dpD.jour + '" max="' + dpD.aujourdhui + '" onchange="if(this.value)dpAller(this.value)"></label><button type="button" class="chip-btn" aria-label="Jour suivant"' + (auj ? " disabled" : "") + ' onclick="dpAller(\'' + dpDecale(dpD.jour, 1) + '\')">›</button></div>' +
        '<div class="team-card dp-total"><span>Total du jour TTC</span><b>' + eur(dpSomme(dpD.depenses)) + '</b></div>' +
        (autres.length ? '<div class="team-card"><h3>Autres jours à valider</h3><div class="actions-row">' + autres.slice(0, 8).map(a => '<button type="button" class="chip-btn" onclick="dpAller(\'' + a.jour + '\')">' + tEsc(new Date(a.jour + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })) + ' (' + a.nb + ')</button>').join("") + '</div></div>' : '') +
        (Object.keys(g).length ? Object.keys(g).sort().map((e, i) => '<div class="team-card"><div class="ck-sec-t"><h3>' + tEsc(e) + '</h3><b class="dp-mt">' + eur(dpSomme(g[e])) + '</b></div>' + g[e].map(dpLigne).join("") +
            (g[e].filter(d => d.statut === "attente").length > 1 ? '<button type="button" class="btn-primary ck-large" data-eq="' + tEsc(e) + '" onclick="dpLot(this.dataset.eq)">Valider toute l\'équipe</button>' : '') + '</div>').join("") : '<div class="team-card"><div class="vide">Aucune dépense ce jour-là. Les équipes les saisissent depuis leur lien personnel.</div></div>') +
        '<button type="button" class="btn-primary ck-large" onclick="dpNouvelle()">Ajouter une dépense</button>' +
        '<div class="team-card"><h3>' + tEsc(mois.charAt(0).toUpperCase() + mois.slice(1)) + '</h3>' + dpD.mois.equipes.map(e => '<div class="ck-dt"><span>' + tEsc(e.equipe) + '</span><span class="ck-dr">' + eur(e.total) + '</span></div>').join("") +
        '<div class="ck-dt"><span><b>Total du mois TTC</b></span><span class="ck-dr"><b style="color:var(--c4-txt)">' + eur(dpD.mois.total) + '</b></span></div>' + (dpD.mois.avances ? '<div class="ck-dt"><span>Avances à rembourser aux salariés</span><span class="ck-dr">' + eur(dpD.mois.avances) + '</span></div>' : '') +
        (dpD.mois.equipes.length ? '<button type="button" class="chip-btn ck-large" onclick="dpExport()">Exporter le mois (tableur)</button>' : '') + '</div>';
}
const dpFait = (f, m) => ckFaire(async () => { await f(); if (m) toast(m); await dpCharger(); });
function dpVisa(id, statut, motif, plus) {
    ckFaire(async () => {
        let r; try { r = await dpApi("/" + id + "/visa", "POST", Object.assign({ statut, motif: motif || null }, plus)); }
        catch (e) { if (e.detail && e.detail.code) { dpValider(id, e.detail, plus); return; } throw e; }
        ckFermer(); toast(statut === "validee" ? (r.compte ? "Dépense validée et comptée" : "Dépense validée, sans double compte") : statut === "refusee" ? "Dépense refusée" : "Dépense remise à valider"); await dpCharger();
    });
}
/* Fenêtre de validation : chantier, TVA et, s'il y a un achat du même montant, choix « même ticket » ou « dépense différente » */
function dpValider(id, souci, deja) {
    const d = dpD.depenses.find(x => x.id === id); if (!d) return; deja = deja || {};
    const pid = deja.hors_chantier ? "hors" : deja.projet_id || d.projet_id || d.projet_propose || "", tva = deja.montant_tva != null ? deja.montant_tva : d.montant_tva, db = souci && souci.code === "doublon";
    ckModal("Valider la dépense", '<div class="dm-item"><div class="item-top"><strong>' + tEsc(d.categorie) + '</strong><b class="dp-mt">' + eur(d.montant_ttc) + '</b></div><small>' + tEsc([d.auteur, d.chantier, d.note].filter(Boolean).join(" · ")) + '</small></div>' +
        (db ? '<div class="ck-alerte">' + (souci.achats.length > 1 ? "Des achats du même montant existent" : "Un achat du même montant existe") + ' à une date proche. Est-ce le même ticket ?</div><div class="dp-db" role="group" aria-label="Doublon">' +
            souci.achats.map(a => '<button type="button" aria-pressed="false" data-id="' + tEsc(a.id) + '" onclick="dpChoix(this)"><b>Oui, même ticket : ne pas compter 2 fois</b><small>' + tEsc([a.fournisseur, a.description, a.date ? ckDate(a.date) : "", a.projet || "non rattaché à un chantier"].filter(Boolean).join(" · ")) + '</small></button>').join("") +
            '<button type="button" aria-pressed="false" data-id="" onclick="dpChoix(this)"><b>Non, dépense différente</b><small>Elle est ajoutée aux coûts</small></button></div>' : '') +
        '<div class="ck-champs"><label>Compter dans les coûts de<select id="dpv-projet"><option value="">Choisir le chantier…</option>' + dpD.projets.map(p => '<option value="' + tEsc(p.id) + '"' + (p.id === pid ? " selected" : "") + '>' + tEsc(p.nom) + '</option>').join("") + '<option value="hors"' + (pid === "hors" ? " selected" : "") + '>Hors chantier (frais généraux)</option></select></label>' +
        '<label>TVA récupérable (€), facultatif<input type="text" inputmode="decimal" id="dpv-tva" value="' + (tva != null ? String(tva).replace(".", ",") : "") + '"></label></div><p class="hint-line" style="margin:0">Sans TVA indiquée, le montant TTC entier est compté dans les coûts.</p>',
        '<button type="button" class="btn-primary" onclick="dpValiderOk(\'' + id + '\',' + !!db + ')">Valider la dépense</button>');
}
const dpNombre = v => { v = v.replace(/\s/g, "").replace(",", "."); return v === "" ? null : Number(v); };
function dpValiderOk(id, db) {
    const p = ckEl("dpv-projet").value, tva = dpNombre(ckEl("dpv-tva").value), c = document.querySelector(".dp-db [aria-pressed=true]");
    if (db && !c) { toast("Dites si c'est le même ticket."); return; }
    if (!p) { toast("Choisissez le chantier."); return; }
    if (tva !== null && !(tva >= 0)) { toast("Le montant de TVA n'est pas valable."); return; }
    dpVisa(id, "validee", null, { projet_id: p === "hors" ? null : p, hors_chantier: p === "hors", montant_tva: tva, double_de: c && c.dataset.id || null, distinct: !!c && !c.dataset.id });
}
function dpRembourse(id) { dpFait(() => dpApi("/" + id + "/rembourse", "POST"), "Avance mise à jour"); }
function dpRefuser(id) { const m = prompt("Motif du refus (visible par le salarié) :", ""); if (m !== null) dpVisa(id, "refusee", m.trim().slice(0, 200)); }
function dpLot(equipe) {
    ckFaire(async () => {
        const r = await dpApi("/valider-equipe", "POST", { jour: dpD.jour, equipe });
        toast(r.nb + (r.nb > 1 ? " validées" : " validée") + (r.reste ? " · " + r.reste + " à compléter (chantier ou doublon possible)" : "")); await dpCharger();
    });
}
function dpSuppr(id) { if (confirm("Supprimer cette dépense ?")) dpFait(() => dpApi("/" + id, "DELETE"), "Dépense supprimée"); }
function dpVoirPhoto(id) { ckFaire(async () => { const r = await dpApi("/" + id + "/photo"); ckModal("Ticket", '<img alt="Photo du ticket" style="width:100%;border-radius:12px" src="' + tEsc(r.justificatif || "") + '">'); }); }
function dpExport() {
    ckFaire(async () => {
        const [a, m] = dpD.jour.split("-"), r = await dpApi("/mois/" + a + "/" + parseInt(m, 10));
        /* un texte commençant par = + - @ serait lu comme une formule par le tableur : apostrophe devant */
        const c = v => '"' + String(v == null ? "" : v).replace(/^([=+\-@\t])/, "'$1").replace(/"/g, '""') + '"';
        const l = [["Date", "Équipe", "Salarié", "Catégorie", "Chantier", "Montant TTC", "TVA", "Payé par", "Statut", "Compté dans les coûts", "Note"].map(c).join(";")].concat(r.depenses.slice().reverse().map(d => [c(d.jour.split("-").reverse().join("/")), c(d.equipe), c(d.auteur), c(d.categorie), c(d.projet || d.chantier), d.montant_ttc.toFixed(2).replace(".", ","), d.montant_tva ? d.montant_tva.toFixed(2).replace(".", ",") : "", c(d.paiement === "avance" ? (d.rembourse ? "Salarié (remboursé)" : "Salarié (à rembourser)") : "Société"), c(DP_ST[d.statut]), c(d.compte ? "Oui" : d.double ? "Non, déjà dans Achats" : "Non"), c(d.note)].join(";")));
        const u = URL.createObjectURL(new Blob(["\ufeff" + l.join("\r\n")], { type: "text/csv;charset=utf-8" })), x = document.createElement("a"); x.href = u; x.download = "Depenses_" + a + "-" + m + ".csv"; document.body.appendChild(x); x.click(); x.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
    });
}

/* ---------- Saisie ---------- */
function dpNouvelle() {
    dpPhoto = null; const dir = !ouvJeton, auj = dir ? dpD.aujourdhui : dpD.jour;
    ckModal("Dépense du jour", '<div class="ck-champs"><label>Montant TTC (€)<input type="text" inputmode="decimal" id="dp-montant" placeholder="0,00" autocomplete="off"></label></div>' +
        '<div class="ck-choix dp-cat" role="group" aria-label="Catégorie">' + dpD.categories.map(c => '<button type="button" aria-pressed="false" onclick="dpChoix(this)">' + tEsc(c) + '</button>').join("") + '</div>' +
        '<div class="ck-choix ck-type dp-pay" role="group" aria-label="Payé par"><button type="button" aria-pressed="true" data-v="societe" onclick="dpChoix(this)">Payé par la société</button><button type="button" aria-pressed="false" data-v="avance" onclick="dpChoix(this)">' + (dir ? "Avancé, à rembourser" : "J'ai avancé l'argent") + '</button></div>' +
        '<div class="ck-champs">' + (dir ? '<label>Équipe<select id="dp-equipe">' + dpD.equipes.map(e => '<option>' + tEsc(e) + '</option>').join("") + '</select></label>' : '') +
        '<label>Date<input type="date" id="dp-date" value="' + (dir ? dpD.jour : auj) + '" max="' + auj + '"></label>' + (dir ? '<label>Chantier<select id="dp-projet"><option value="">À choisir plus tard</option>' + dpD.projets.map(p => '<option value="' + tEsc(p.id) + '">' + tEsc(p.nom) + '</option>').join("") + '</select></label>' : '<label>Chantier<input type="text" id="dp-chantier" maxlength="200" placeholder="Nom ou ville du chantier"></label>') + '<label>dont TVA (€), si elle est sur le ticket<input type="text" inputmode="decimal" id="dp-tva" autocomplete="off"></label><label>Note (facultatif)<input type="text" id="dp-note" maxlength="300"></label></div>' +
        '<label class="chip-btn dp-photo"><span id="dp-photo-t">Ajouter la photo du ticket</span><input type="file" accept="image/*" onchange="dpLirePhoto(this)"></label><img id="dp-apercu" alt="Aperçu du ticket" style="display:none">',
        '<button type="button" class="btn-primary" onclick="dpEnvoyer()">Enregistrer la dépense</button>');
}
function dpChoix(b) { b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); }
function dpReduire(f, suite) {   // photo du téléphone ramenée à moins de 900 Ko, puis passée à « suite »
    const u = URL.createObjectURL(f), im = new Image();
    im.onerror = () => { URL.revokeObjectURL(u); toast("Cette image ne peut pas être lue."); };
    im.onload = () => {
        let max = 1500, q = .78, d;
        do { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); d = c.toDataURL("image/jpeg", q); max *= .8; q -= .06; } while (d.length > 900000 && q > .4);
        URL.revokeObjectURL(u); suite(d);
    };
    im.src = u;
}
function dpLirePhoto(inp) {
    const f = inp.files && inp.files[0]; if (!f) return;
    dpReduire(f, d => { dpPhoto = d; const a = ckEl("dp-apercu"); if (a) { a.src = d; a.style.display = ""; ckEl("dp-photo-t").textContent = "Changer la photo du ticket"; } });
}
function dpEnvoyer() {
    const m = dpNombre(ckEl("dp-montant").value), tva = dpNombre(ckEl("dp-tva").value), c = document.querySelector(".dp-cat [aria-pressed=true]");
    if (!(m > 0)) { toast("Indiquez le montant."); ckEl("dp-montant").focus(); return; }
    if (!c) { toast("Choisissez une catégorie."); return; }
    if (tva !== null && !(tva >= 0)) { toast("Le montant de TVA n'est pas valable."); return; }
    const x = { montant_ttc: m, montant_tva: tva, categorie: c.textContent, paiement: document.querySelector(".dp-pay [aria-pressed=true]").dataset.v, jour: ckEl("dp-date").value || null, chantier: ckEl("dp-chantier") && ckEl("dp-chantier").value.trim() || null, projet_id: ckEl("dp-projet") && ckEl("dp-projet").value || null, note: ckEl("dp-note").value.trim() || null, justificatif: dpPhoto };
    if (ckEl("dp-equipe")) x.equipe = ckEl("dp-equipe").value;
    ckFaire(async () => { await dpApi(ouvJeton ? "" : "/", "POST", x); ckFermer(); toast("Dépense enregistrée"); if (!ouvJeton && x.jour) dpJour = x.jour; await dpCharger(); });
}

/* ---------- Côté Achats : ligne liée et verrouillée ---------- */
function dpAchatLie(a) {
    ckModal("Note de frais", '<div class="dm-item"><div class="item-top"><strong>' + tEsc(a.fournisseur) + '</strong><b class="dp-mt">' + eur(a.montant_ttc) + '</b></div><small>' + tEsc([a.description, ckDate(a.date_facture), a.projet || "Hors chantier"].filter(Boolean).join(" · ")) + '</small><small>Compté dans les coûts : ' + eur(a.montant_ht) + ' HT' + (a.statut === "A_PAYER" ? " · avance à rembourser au salarié" : "") + '</small></div>' +
        '<p class="hint-line" style="margin:0">Cette ligne est verrouillée : elle suit la dépense validée. Pour la corriger, annulez la validation dans Dépenses journalières.</p>',
        '<button type="button" class="btn-primary" onclick="ckFermer();dpJour=\'' + tEsc(a.note_jour) + '\';setTimeout(()=>showView(\'depenses\'),60)">Ouvrir la dépense</button>');
}

/* ---------- Salarié ---------- */
function dpOuvInit() { const f = () => dpCharger().catch(() => {}); f(); setInterval(() => { if (!document.hidden && !ckEl("ck-modal")) f(); }, 60000); }
function dpOuvRendre() {
    const z = ckEl("ouv-depenses"), auj = dpD.depenses.filter(d => d.jour === dpD.jour), av = dpD.depenses.filter(d => d.jour !== dpD.jour), g = {};
    av.forEach(d => (g[d.jour] = g[d.jour] || []).push(d)); z.style.display = "";
    z.innerHTML = '<div class="ck-sec-t"><h3>' + (dpD.chef ? "Dépenses du jour, " + tEsc(dpD.equipe) : "Mes dépenses du jour") + '</h3><b class="dp-mt">' + eur(dpD.total_jour) + '</b></div>' +
        (auj.length ? auj.map(dpLigne).join("") : '<div class="vide">Aucune dépense aujourd\'hui.</div>') + '<button type="button" class="btn-primary ck-large" onclick="dpNouvelle()">Ajouter une dépense</button>' +
        (av.length ? '<details class="dp-avant"><summary>Jours précédents</summary>' + Object.keys(g).slice(0, 10).map(j => '<div class="lot-titre" style="margin-top:10px">' + tEsc(dpLibJour(j)) + ' · ' + eur(dpSomme(g[j])) + '</div>' + g[j].map(dpLigne).join("")).join("") + '</details>' : '');
}
