/* Checking matériel et véhicules : fiches à cocher (départ / retour), flotte, carburant et entretien.
   Même écran pour la direction (compte) et pour le salarié (lien personnel) : ckOuv dit lequel des deux est actif. */
let ckD = null, ckOnglet = "releves", ckF = null, ckOuv = false, ckOccupe = false;
const ckEl = id => document.getElementById(id);
const CK_ETATS = { ok: "OK", revoir: "À revoir", remplacer: "À remplacer", manquant: "Manquant" };
const ckS = (n, mot) => n + " " + mot + (n > 1 ? "s" : "");
const ckNb = v => v == null ? "" : Number(v).toLocaleString("fr-FR");
const ckDate = d => d ? new Date(d.length > 10 ? d : d + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "";
const ckHeure = d => d ? new Date(d).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
const ckFiche = cle => ckD.fiches.find(f => f.cle === cle);
const ckTotal = f => f.sections.reduce((n, s) => n + s.points.length, 0);

async function ckApi(chemin, methode, corps) {
    const h = { "Content-Type": "application/json" };
    if (ckOuv) h["X-Ouvrier-Token"] = ouvJeton; else h["Authorization"] = "Bearer " + token;
    const r = await fetch(API_URL + "/api/v1/checking" + (ckOuv ? "/ouvrier" : "") + chemin, { method: methode || "GET", headers: h, body: corps ? JSON.stringify(corps) : undefined });
    let d = null; try { d = await r.json(); } catch (e) {}
    if (!r.ok) { const e = new Error(msgErreur(d, r.status)); e.status = r.status; throw e; }
    return d;
}
/* Une seule action à la fois : un double appui n'enregistre jamais deux fois */
async function ckFaire(f) {
    if (ckOccupe) return; ckOccupe = true;
    document.querySelectorAll("#ck-modal button.btn-primary").forEach(b => b.disabled = true);
    try { await f(); } catch (e) { toast(e.message === "Failed to fetch" ? "Pas de réseau : votre saisie est gardée sur ce téléphone." : e.message); }
    ckOccupe = false; document.querySelectorAll("#ck-modal button.btn-primary").forEach(b => b.disabled = false);
}
async function ckCharger() {
    ckD = await ckApi(ckOuv ? "" : "/");
    if (ckOuv) ckOuvRendre(); else ckRendre();
}

/* ---------- Fenêtre ---------- */
function ckModal(titre, html, bas) {
    let m = ckEl("ck-modal");
    if (!m) {
        m = document.createElement("div"); m.id = "ck-modal"; m.className = "team-module"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); document.body.appendChild(m);
        navPoserCouche();
    }
    m.innerHTML = '<div class="ck-tete"><h2>' + tEsc(titre) + '</h2><button type="button" class="chip-btn" onclick="ckFermer()">Fermer</button></div><div class="ck-corps">' + html + '</div>' + (bas ? '<div class="ck-bas">' + bas + '</div>' : '');
    document.body.style.overflow = "hidden"; m.querySelector(".ck-corps").scrollTop = 0;
}
function ckFermer(depuisRetour) {
    const m = ckEl("ck-modal"); if (!m) return; if (depuisRetour && poRetour()) return;
    m.remove(); ckF = null; document.body.style.overflow = "";
    if (!depuisRetour) navRetirerCouche();
}

/* ---------- Remplir une fiche ---------- */
const ckCle = () => "assawin_ck_" + (ckF.id || ckF.fiche);
function ckBrouillon(mode) {
    try {
        if (mode === "lire") return JSON.parse(localStorage.getItem(ckCle()) || "null");
        if (mode === "effacer") localStorage.removeItem(ckCle());
        else localStorage.setItem(ckCle(), JSON.stringify({ points: ckF.points, vehicule_id: ckF.vehicule_id, chantier: ckF.chantier, km: ckF.km }));
    } catch (e) {}
    return null;
}
function ckReprendre() {   /* saisie interrompue : reprise seulement si la liste n'a pas changé */
    const b = ckBrouillon("lire");
    if (b && b.points && b.points.length === ckF.points.length && b.points.every((p, i) => p.t === ckF.points[i].t)) { Object.assign(ckF, b); toast("Saisie en cours reprise"); }
}
function ckDepart(cle) {
    const f = ckFiche(cle); if (!f) return;
    ckF = { fiche: cle, titre: f.titre, quand: "départ", points: f.sections.flatMap(s => s.points.map(t => ({ s: s.titre, t, e: "", n: "" }))), vehicule_id: "", chantier: "", km: "" };
    ckReprendre();
    if (ckF.vehicule_id && !ckD.vehicules.some(v => v.id === ckF.vehicule_id)) ckF.vehicule_id = "";
    ckFormulaire(f.conseil);
}
function ckRetour(id) {
    ckFaire(async () => {
        const r = await ckApi("/releves/" + id);
        ckF = { id, fiche: r.fiche, titre: r.titre, quand: "retour", points: r.depart.map(p => ({ s: p.s, t: p.t, e: "", n: "", d: p.e })) };
        ckReprendre(); ckFormulaire([r.vehicule, r.chantier, "départ " + ckHeure(r.depart_le)].filter(Boolean).join(" · "));
    });
}
function ckFormulaire(sous) {
    const dep = ckF.quand === "départ", veh = ckF.fiche === "vehicule";
    let h = '<p class="hint-line" style="margin:0">' + tEsc(sous || "") + '</p>';
    if (dep) h += '<div class="ck-champs"><label>Véhicule<select id="ck-veh" onchange="ckChamp(\'vehicule_id\',this.value)"><option value="">' + (ckD.vehicules.length ? "Choisir…" : "Aucun véhicule dans la flotte") + '</option>' +
            ckD.vehicules.map(v => '<option value="' + tEsc(v.id) + '"' + (v.id === ckF.vehicule_id ? " selected" : "") + '>' + tEsc([v.nom, v.immatriculation].filter(Boolean).join(" · ")) + (v.immobilise ? " (immobilisé)" : "") + '</option>').join("") + '</select></label>' +
            '<div id="ck-veh-info"></div>' +
            (veh ? '<label>Kilométrage<input type="number" inputmode="numeric" min="0" id="ck-km" value="' + tEsc(ckF.km) + '" oninput="ckChamp(\'km\',this.value)"></label>' : '') +
            '<label>Chantier (facultatif)<input type="text" maxlength="200" id="ck-chantier" value="' + tEsc(ckF.chantier) + '" oninput="ckChamp(\'chantier\',this.value)"' + (ckOuv ? "" : ' list="ck-chantiers"') + '></label>' +
            (ckOuv ? "" : '<datalist id="ck-chantiers">' + (cachedProjects || []).map(p => '<option value="' + tEsc(p.nom_projet || "") + '">').join("") + '</datalist>') + '</div>';
    let s = null;
    ckF.points.forEach((p, i) => {
        if (p.s !== s) { h += (s === null ? "" : "</div>") + '<div class="ck-sec"><div class="ck-sec-t"><h3>' + tEsc(p.s) + '</h3><button type="button" class="chip-btn" onclick="ckToutOk(' + i + ')">Tout est OK</button></div>'; s = p.s; }
        h += '<div class="ck-pt" id="ck-p' + i + '"></div>';
    });
    ckModal("Checking " + ckF.titre + ", " + ckF.quand, h + "</div>", '<div id="ck-av" class="ck-av"></div><button type="button" class="btn-primary" onclick="ckEnregistrer()">Enregistrer le ' + ckF.quand + '</button>');
    ckF.points.forEach((_, i) => ckPoint(i)); ckAvance(); if (dep) ckVehInfo();
}
function ckChamp(k, v) { ckF[k] = v; ckBrouillon(); if (k === "vehicule_id") ckVehInfo(); }
function ckVehInfo() {
    const v = ckD.vehicules.find(x => x.id === ckF.vehicule_id), z = ckEl("ck-veh-info"); if (!z) return;
    z.innerHTML = v ? (v.immobilise ? '<div class="ck-alerte">Véhicule immobilisé : ne pas l\'utiliser sans l\'accord du responsable.</div>' : "") + ckEcheances(v) : "";
}
const ckEcheances = v => v.echeances.map(e => '<span class="ck-pastille ' + (e.retard ? "ko" : "moyen") + '">' + tEsc(e.texte) + '</span>').join("");
function ckPoint(i) {
    const p = ckF.points[i], sig = p.e && p.e !== "ok" || p.ouvert;
    ckEl("ck-p" + i).className = "ck-pt" + (p.e === "ok" ? " ok" : p.e ? " ko" : "");
    ckEl("ck-p" + i).innerHTML = '<div class="ck-l"><span>' + tEsc(p.t) + (p.d && p.d !== "ok" ? '<small>Au départ : ' + CK_ETATS[p.d].toLowerCase() + '</small>' : p.d === "" ? '<small>Non coché au départ</small>' : '') + '</span>' +
        '<button type="button" class="ck-b ok" aria-pressed="' + (p.e === "ok") + '" aria-label="OK : ' + tEsc(p.t) + '" onclick="ckEtat(' + i + ',\'ok\')"><svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg></button>' +
        '<button type="button" class="ck-b ko" aria-pressed="' + !!sig + '" aria-label="Signaler : ' + tEsc(p.t) + '" onclick="ckSignaler(' + i + ')"><svg viewBox="0 0 24 24"><path d="M12 6v7.500M12 17.500v.1"/></svg></button></div>' +
        (sig ? '<div class="ck-choix">' + ["revoir", "remplacer", "manquant"].map(e => '<button type="button" aria-pressed="' + (p.e === e) + '" onclick="ckEtat(' + i + ',\'' + e + '\')">' + CK_ETATS[e] + '</button>').join("") + '</div>' +
            '<input type="text" maxlength="300" placeholder="Précision (facultatif)" aria-label="Précision" value="' + tEsc(p.n || "") + '" oninput="ckF.points[' + i + '].n=this.value;ckBrouillon()">' : '');
}
function ckEtat(i, e) { const p = ckF.points[i]; p.e = p.e === e ? "" : e; p.ouvert = false; if (p.e === "ok" || !p.e) p.n = ""; ckPoint(i); ckAvance(); ckBrouillon(); }
function ckSignaler(i) { const p = ckF.points[i], etait = p.ouvert || p.e && p.e !== "ok"; p.e = ""; p.n = ""; p.ouvert = !etait; ckPoint(i); ckAvance(); ckBrouillon(); }
function ckToutOk(i) { const s = ckF.points[i].s; for (let k = i; k < ckF.points.length && ckF.points[k].s === s; k++) if (!ckF.points[k].e && !ckF.points[k].ouvert) { ckF.points[k].e = "ok"; ckPoint(k); } ckAvance(); ckBrouillon(); }
function ckAvance() {
    const n = ckF.points.filter(p => p.e).length, k = ckF.points.filter(p => p.e && p.e !== "ok").length;
    ckEl("ck-av").textContent = n + " / " + ckF.points.length + " cochés" + (k ? " · " + ckS(k, "signalé") : "");
}
function ckEnregistrer() {
    const vides = ckF.points.filter(p => !p.e).length, sig = ckF.points.filter(p => p.e && p.e !== "ok").length;
    if (vides === ckF.points.length) { toast("Cochez au moins un point."); return; }
    if (ckF.points.some(p => p.ouvert && !p.e)) { toast("Choisissez À revoir, À remplacer ou Manquant pour le point signalé."); return; }
    if (vides && !confirm(ckS(vides, "point") + (vides > 1 ? " ne sont pas cochés" : " n'est pas coché") + ". Enregistrer quand même ?")) return;
    ckFaire(async () => {
        if (ckF.id) await ckApi("/releves/" + ckF.id + "/retour", "POST", { points: ckF.points.map(p => ({ e: p.e, n: p.n || null })) });
        else await ckApi("/releves", "POST", { fiche: ckF.fiche, vehicule_id: ckF.vehicule_id || null, chantier: ckF.chantier || null, km: ckF.km ? parseInt(ckF.km, 10) : null, points: ckF.points.map(p => ({ s: p.s, t: p.t, e: p.e, n: p.n || null })) });
        ckBrouillon("effacer"); const q = ckF.quand; ckFermer();
        toast("Checking " + q + " enregistré" + (sig && ckOuv ? " · signalement envoyé à " + (ckD.reglages.responsable || "la direction") : ""));
        await ckCharger(); if (ckOuv) ouvCharger();
    });
}

/* ---------- Relevés ---------- */
function ckReleveHtml(r) {
    const attend = r.retour_prevu && !r.termine, mien = !ckOuv || ckD.releves.some(x => x.id === r.id);
    return '<div class="dm-item"><div class="item-top"><strong>' + tEsc(r.titre) + '</strong><span class="status-badge ' + (r.nb_alertes ? (r.vu_par ? "" : "ck-ko") : "done") + '">' + (r.nb_alertes ? ckS(r.nb_alertes, "signalé") : "RAS") + '</span></div>' +
        '<small>' + tEsc([r.depart_par, ckHeure(r.depart_le), r.vehicule, r.chantier].filter(Boolean).join(" · ")) + '</small>' +
        (r.signales.length ? '<ul class="ck-sig">' + r.signales.slice(0, 4).map(p => '<li>' + tEsc(p.t) + ' : <b>' + CK_ETATS[p.e].toLowerCase() + '</b> (' + p.quand + ')' + (p.n ? ' — ' + tEsc(p.n) : '') + '</li>').join("") + (r.signales.length > 4 ? '<li>et ' + (r.signales.length - 4) + ' de plus</li>' : '') + '</ul>' : '') +
        (r.vu_par ? '<small>Vu par ' + tEsc(r.vu_par) + ', ' + ckHeure(r.vu_le) + '</small>' : '') +
        '<div class="actions-row">' + (attend && mien ? '<button type="button" class="btn-primary" onclick="ckRetour(\'' + r.id + '\')">Faire le retour</button>' : '') +
        (r.nb_alertes && !r.vu_par && (!ckOuv || ckD.controle) ? '<button type="button" class="' + (attend && mien ? "chip-btn" : "btn-primary") + '" onclick="ckVisa(\'' + r.id + '\')">Marquer vu</button>' : '') +
        '<button type="button" class="chip-btn" onclick="ckDetail(\'' + r.id + '\')">Détail</button></div></div>';
}
function ckVisa(id) { ckFaire(async () => { await ckApi("/releves/" + id + "/visa", "POST"); toast("Signalement vu"); await ckCharger(); if (ckOuv) ouvCharger(); else alBandeauCharger(); }); }
function ckDetail(id) {
    ckFaire(async () => {
        const r = await ckApi("/releves/" + id); let s = null, h = '<div class="hint-line" style="margin:0">' + [r.vehicule, r.km ? ckNb(r.km) + " km" : "", r.chantier].filter(Boolean).map(tEsc).join(" · ") + '</div>' +
            '<div class="hint-line" style="margin:0">Départ : ' + tEsc(r.depart_par || "") + ', ' + ckHeure(r.depart_le) + (r.retour_prevu ? '<br>Retour : ' + (r.termine ? tEsc(r.retour_par || "") + ', ' + ckHeure(r.retour_le) : 'pas encore fait') : '') + (r.vu_par ? '<br>Vu par ' + tEsc(r.vu_par) + ', ' + ckHeure(r.vu_le) : '') + '</div>';
        const et = p => '<b class="' + (p.e === "ok" ? "ok" : p.e ? "ko" : "") + '">' + (p.e ? CK_ETATS[p.e] : "Non coché") + '</b>';
        r.depart.forEach((p, i) => {
            if (p.s !== s) { h += (s === null ? "" : "</div>") + '<div class="ck-sec"><h3>' + tEsc(p.s) + '</h3>'; s = p.s; }
            const q = r.retour && r.retour[i];
            h += '<div class="ck-dt"><span>' + tEsc(p.t) + (p.n ? '<small>' + tEsc(p.n) + '</small>' : '') + (q && q.n ? '<small>Retour : ' + tEsc(q.n) + '</small>' : '') + '</span><span class="ck-dr">' + et(p) + (q ? '<i>→</i>' + et(q) : '') + '</span></div>';
        });
        ckModal(r.titre, h + "</div>");
    });
}

/* ---------- Direction ---------- */
function ckOuvrir() {
    ckOuv = false; ckEl("ck-contenu").innerHTML = '<div class="vide">Chargement…</div>';
    ckCharger().catch(e => { ckEl("ck-contenu").innerHTML = '<div class="vide">' + tEsc(e.status === 404 ? "Le serveur n'a pas encore cette fonction." : e.message) + '</div>'; });
}
function ckVoir(o) { ckOnglet = o; if (ckEl("view-checking").classList.contains("active")) ckRendre(); else showView("checking"); }
/* Mêmes onglets sur l'écran Checking et sur les écrans de l'entrepôt (stock.js, materiel.js) */
const ckOnglets = (o, n) => [["stock", "Stock Entrepôt"], ["materiel", "Matériel au Dépôt"], ["releves", "Relevés"], ["fiches", "Fiches"], ["flotte", "Flotte"], ["reglages", "Réglages"]].map(([k, l], i) => '<button type="button" class="chip' + (k === o ? " active" : "") + '" aria-pressed="' + (k === o) + '" onclick="' + (i < 2 ? "skAller" : "ckVoir") + '(\'' + k + '\')">' + l + (k === "releves" && n ? " (" + n + ")" : "") + '</button>').join("");
function ckRendre() {
    if (!ckEl("view-checking")) return;
    const viser = ckD.releves.filter(r => r.nb_alertes && !r.vu_par);
    ckEl("ck-onglets").innerHTML = ckOnglets(ckOnglet, viser.length);
    let h = "";
    if (ckOnglet === "releves") {
        const autres = ckD.releves.filter(r => !viser.includes(r));
        h = (viser.length ? '<div class="team-card"><h3>Signalements à voir</h3>' + viser.map(ckReleveHtml).join("") + '</div>' : '') +
            '<div class="team-card"><h3>Derniers checkings</h3>' + (autres.length ? autres.map(ckReleveHtml).join("") : '<div class="vide">' + (viser.length ? "Aucun autre checking." : "Aucun checking pour le moment. Vos équipes remplissent leurs fiches depuis leur lien personnel ; vous pouvez aussi en faire un depuis l'onglet Fiches.") + '</div>') + '</div>';
    } else if (ckOnglet === "fiches") {
        h = '<div class="team-card"><h3>Fiches prêtes à cocher</h3><div class="hint-line" style="margin:0">Listes de base à faire relire par votre responsable technique, puis à adapter à votre matériel.</div>' + ckD.fiches.map(f => '<div class="dm-item"><div class="item-top"><strong>' + tEsc(f.titre) + '</strong><span class="status-badge ' + (f.adaptee ? "done" : "") + '">' + (f.adaptee ? "Adaptée" : ckTotal(f) + " points") + '</span></div><small>' + tEsc(f.conseil) + '</small><div class="actions-row"><button type="button" class="btn-primary" onclick="ckDepart(\'' + f.cle + '\')">Faire le checking</button><button type="button" class="chip-btn" onclick="ckAdapter(\'' + f.cle + '\')">Adapter la liste</button></div></div>').join("") + '</div>';
    } else if (ckOnglet === "flotte") {
        h = '<div class="team-card"><h3>Flotte véhicules</h3>' + (ckD.vehicules.length ? ckD.vehicules.map(v => '<div class="dm-item"><div class="item-top"><strong>' + tEsc(v.nom) + '</strong>' + (v.immobilise ? '<span class="status-badge ck-ko">Immobilisé</span>' : v.immatriculation ? '<span class="status-badge">' + tEsc(v.immatriculation) + '</span>' : '') + '</div><small>' + tEsc([v.chauffeur, v.km != null ? ckNb(v.km) + " km" : "", v.ct_echeance ? "contrôle technique " + ckDate(v.ct_echeance) : ""].filter(Boolean).join(" · ") || "À compléter") + '</small>' +
            (v.echeances.length ? '<div>' + ckEcheances(v) + '</div>' : '') + '<div class="actions-row"><button type="button" class="btn-primary" onclick="ckSuivi(\'' + v.id + '\')">Carburant et entretien</button><button type="button" class="chip-btn" onclick="ckVehicule(\'' + v.id + '\')">Modifier</button></div></div>').join("") : '<div class="vide">Aucun véhicule. Ajoutez votre premier fourgon, remorque ou engin.</div>') + '<button type="button" class="btn-primary ck-large" onclick="ckVehicule()">Ajouter un véhicule</button></div>';
    } else {
        h = '<div class="team-card"><h3>Responsable technique</h3><div class="hint-line" style="margin:0">Il est prévenu dès qu\'un point est à revoir, à remplacer ou manquant, et marque les signalements comme vus depuis son lien personnel.</div><div class="ck-champs"><label>Membre de l\'équipe<select id="ck-resp"><option value="">Aucun : la direction est prévenue</option>' + ckD.membres.map(m => '<option value="' + tEsc(m.id) + '"' + (m.id === ckD.reglages.responsable_id ? " selected" : "") + '>' + tEsc([m.nom, m.role].filter(Boolean).join(" · ")) + '</option>').join("") + '</select></label>' +
            '<label>Téléphone SAV affiché aux équipes<input type="tel" id="ck-sav" maxlength="30" value="' + tEsc(ckD.reglages.sav_tel || "") + '"></label></div><button type="button" class="btn-primary ck-large" onclick="ckRegler()">Enregistrer</button></div>';
    }
    ckEl("ck-contenu").innerHTML = h;
}
function ckRegler() { const c = { responsable_id: ckEl("ck-resp").value || null, sav_tel: ckEl("ck-sav").value.trim() || null }; ckFaire(async () => { await ckApi("/reglages", "PUT", c); toast("Réglages enregistrés"); await ckCharger(); }); }

function ckAdapter(cle) {
    const f = ckFiche(cle);
    ckModal("Adapter : " + f.titre, '<p class="hint-line" style="margin:0">Une ligne par point à cocher. Pour retirer une rubrique, videz sa liste. Les checkings déjà enregistrés ne changent pas.</p><div id="ck-secs">' + f.sections.map(ckSecHtml).join("") + '</div>' +
        '<div class="actions-row"><button type="button" class="chip-btn" onclick="ckEl(\'ck-secs\').insertAdjacentHTML(\'beforeend\',ckSecHtml({titre:\'\',points:[]}))">Ajouter une rubrique</button>' + (f.adaptee ? '<button type="button" class="chip-btn" onclick="ckBase(\'' + cle + '\')">Revenir à la liste de base</button>' : '') + '</div>',
        '<button type="button" class="btn-primary" onclick="ckAdapterOk(\'' + cle + '\')">Enregistrer la liste</button>');
}
const ckSecHtml = s => '<div class="ck-sec ck-ed ck-champs"><label>Rubrique<input type="text" maxlength="80" value="' + tEsc(s.titre) + '"></label><label>Points à cocher<textarea rows="' + Math.max(4, s.points.length + 2) + '">' + tEsc(s.points.join("\n")) + '</textarea></label></div>';
function ckAdapterOk(cle) {
    const secs = [...document.querySelectorAll("#ck-secs .ck-ed")].map(d => ({ titre: d.querySelector("input").value.trim(), points: d.querySelector("textarea").value.split("\n").map(x => x.trim().slice(0, 160)).filter(Boolean) })).filter(s => s.points.length);
    if (!secs.length) { toast("Gardez au moins un point."); return; }
    if (secs.some(s => !s.titre)) { toast("Donnez un titre à chaque rubrique."); return; }
    if (new Set(secs.map(s => s.titre)).size !== secs.length) { toast("Deux rubriques portent le même titre."); return; }
    ckFaire(async () => { await ckApi("/fiches/" + cle, "PUT", { sections: secs }); ckFermer(); toast("Liste enregistrée"); await ckCharger(); });
}
function ckBase(cle) { if (confirm("Revenir à la liste de base ? Vos modifications de cette fiche seront perdues.")) ckFaire(async () => { await ckApi("/fiches/" + cle, "DELETE"); ckFermer(); toast("Liste de base rétablie"); await ckCharger(); }); }

function ckVehicule(id) {
    const v = ckD.vehicules.find(x => x.id === id) || {}, t = (k, l, type, plus) => '<label>' + l + '<input type="' + (type || "text") + '" id="ckv-' + k + '" value="' + tEsc(v[k] == null ? "" : v[k]) + '" ' + (plus || "") + '></label>', km = 'inputmode="numeric" min="0"';
    ckModal(id ? v.nom : "Nouveau véhicule", '<div class="ck-champs">' + t("nom", "Nom (ex. Fourgon plomberie)", "", 'maxlength="120"') + t("immatriculation", "Immatriculation", "", 'maxlength="20" autocapitalize="characters"') + t("chauffeur", "Équipe ou chauffeur", "", 'maxlength="120"') +
        '<label>Carburant<select id="ckv-carburant">' + [["", "Non renseigné"], ["diesel", "Diesel"], ["essence", "Essence"], ["electrique", "Électrique"], ["autre", "Autre"]].map(o => '<option value="' + o[0] + '"' + ((v.carburant || "") === o[0] ? " selected" : "") + '>' + o[1] + '</option>').join("") + '</select></label>' +
        t("km", "Kilométrage actuel", "number", km) + t("ct_echeance", "Prochain contrôle technique", "date") + t("vidange_echeance", "Prochaine vidange (date)", "date") + t("vidange_km", "Prochaine vidange (km)", "number", km) + t("note", "Note", "", 'maxlength="500"') +
        '<label class="ck-case"><input type="checkbox" id="ckv-immobilise"' + (v.immobilise ? " checked" : "") + '> Véhicule immobilisé</label></div>' + (id ? '<div class="actions-row"><button type="button" class="chip-btn" onclick="ckVehSuppr(\'' + id + '\')">Retirer de la flotte</button></div>' : ''),
        '<button type="button" class="btn-primary" onclick="ckVehOk(' + (id ? "'" + id + "'" : "") + ')">Enregistrer</button>');
}
function ckVehOk(id) {
    const g = k => ckEl("ckv-" + k).value.trim(), n = k => g(k) ? parseInt(g(k), 10) : null;
    if (!g("nom")) { toast("Donnez un nom au véhicule."); return; }
    const c = { nom: g("nom"), immatriculation: g("immatriculation") || null, chauffeur: g("chauffeur") || null, carburant: g("carburant") || null, km: n("km"), ct_echeance: g("ct_echeance") || null, vidange_echeance: g("vidange_echeance") || null, vidange_km: n("vidange_km"), note: g("note") || null, immobilise: ckEl("ckv-immobilise").checked };
    ckFaire(async () => { await ckApi("/vehicules" + (id ? "/" + id : ""), id ? "PUT" : "POST", c); ckFermer(); toast("Véhicule enregistré"); await ckCharger(); });
}
function ckVehSuppr(id) { if (confirm("Retirer ce véhicule de la flotte ?")) ckFaire(async () => { await ckApi("/vehicules/" + id, "DELETE"); ckFermer(); toast("Véhicule retiré"); await ckCharger(); }); }

/* ---------- Carburant et entretien (direction et salarié) ---------- */
function ckSuivi(id) {
    ckFaire(async () => {
        const d = ckOuv ? null : await ckApi("/vehicules/" + id + "/suivis");
        ckModal("Carburant et entretien", (ckOuv ? '<div class="ck-champs"><label>Véhicule<select id="cks-veh">' + ckD.vehicules.map(v => '<option value="' + tEsc(v.id) + '">' + tEsc([v.nom, v.immatriculation].filter(Boolean).join(" · ")) + '</option>').join("") + '</select></label></div>' :
                '<p class="hint-line" style="margin:0">' + tEsc([d.vehicule.nom, d.vehicule.immatriculation].filter(Boolean).join(" · ")) + ' · cette année : ' + ckNb(d.litres_annee) + ' L, ' + eur(d.montant_annee) + ' TTC</p>') +
            '<div class="ck-choix ck-type"><button type="button" aria-pressed="true" onclick="ckSuiviType(this,\'plein\')">Plein</button><button type="button" aria-pressed="false" onclick="ckSuiviType(this,\'entretien\')">Entretien</button></div>' +
            '<div class="ck-champs" id="cks-form" data-type="plein"><label>Date<input type="date" id="cks-date" value="' + new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10) + '"></label>' +
            '<label data-pour="entretien">Opération<select id="cks-operation">' + ckD.operations.map(o => '<option>' + tEsc(o) + '</option>').join("") + '</select></label><label>Kilométrage<input type="number" inputmode="numeric" min="0" id="cks-km"></label>' +
            '<label data-pour="plein">Litres<input type="number" inputmode="decimal" step="0.01" min="0" id="cks-litres"></label><label data-pour="plein">AdBlue (litres)<input type="number" inputmode="decimal" step="0.01" min="0" id="cks-adblue"></label><label>Montant TTC (€)<input type="number" inputmode="decimal" step="0.01" min="0" id="cks-montant_ttc"></label>' +
            '<label data-pour="entretien">Prochaine échéance (date)<input type="date" id="cks-prochaine_date"></label><label data-pour="entretien">Prochaine échéance (km)<input type="number" inputmode="numeric" min="0" id="cks-prochain_km"></label><label>Note<input type="text" maxlength="300" id="cks-note"></label></div>' +
            (d ? '<div class="ck-sec"><h3>Historique</h3>' + (d.suivis.length ? d.suivis.map(s => '<div class="ck-dt"><span>' + tEsc(s.type === "plein" ? "Plein" + (s.litres ? " " + ckNb(s.litres) + " L" : "") : s.operation || "Entretien") + '<small>' + tEsc([ckDate(s.date), s.km ? ckNb(s.km) + " km" : "", s.auteur, s.note].filter(Boolean).join(" · ")) + '</small></span><span class="ck-dr">' + (s.montant_ttc ? eur(s.montant_ttc) : "") + '<button type="button" class="chip-btn" onclick="ckSuiviSuppr(\'' + s.id + '\',\'' + id + '\')">Supprimer</button></span></div>').join("") : '<div class="vide">Rien d\'enregistré pour ce véhicule.</div>') + '</div>' : ''),
            '<button type="button" class="btn-primary" onclick="ckSuiviOk(' + (id ? "'" + id + "'" : "") + ')">Enregistrer</button>');
    });
}
function ckSuiviType(b, t) { b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); ckEl("cks-form").dataset.type = t; }
function ckSuiviOk(id) {
    const type = ckEl("cks-form").dataset.type, g = k => ckEl("cks-" + k).value.trim(), n = k => g(k) ? parseFloat(g(k).replace(",", ".")) : null, e = type === "entretien", vid = id || ckEl("cks-veh").value;
    const c = { type, date: g("date") || null, km: n("km"), montant_ttc: n("montant_ttc"), note: g("note") || null };
    Object.assign(c, e ? { operation: g("operation"), prochaine_date: g("prochaine_date") || null, prochain_km: n("prochain_km") } : { litres: n("litres"), adblue: n("adblue") });
    if (!e && !c.litres && !c.montant_ttc) { toast("Indiquez les litres ou le montant."); return; }
    ckFaire(async () => { await ckApi("/vehicules/" + vid + "/suivis", "POST", c); toast(e ? "Entretien enregistré" : "Plein enregistré"); ckFermer(); await ckCharger(); });
}
function ckSuiviSuppr(sid, id) { if (confirm("Supprimer cette ligne ?")) ckFaire(async () => { await ckApi("/suivis/" + sid, "DELETE"); ckFermer(); toast("Ligne supprimée"); await ckCharger(); }); }

/* ---------- Salarié ---------- */
let ckOuvTimer = null;
function ckOuvInit() {
    ckOuv = true; const f = () => ckCharger().catch(e => { if (e.status === 404 && !ckD) { clearInterval(ckOuvTimer); ckEl("ouv-checking").style.display = "none"; } });
    f(); if (!ckOuvTimer) ckOuvTimer = setInterval(() => { if (!document.hidden && !ckEl("ck-modal")) f(); }, 60000);
}
function ckOuvRendre() {
    const z = ckEl("ouv-checking"), m = ckD.ma_fiche && ckFiche(ckD.ma_fiche), cours = ckD.releves.filter(r => r.retour_prevu && !r.termine), faits = ckD.releves.filter(r => !cours.includes(r)).slice(0, 3);
    z.style.display = "";
    z.innerHTML = '<h3>Checking matériel et véhicule</h3>' +
        (ckD.controle && ckD.a_viser.length ? '<div class="lot-titre">Signalements à voir (' + ckD.a_viser.length + ')</div>' + ckD.a_viser.map(ckReleveHtml).join("") : '') +
        (cours.length ? '<div class="lot-titre">Retour à faire</div>' + cours.filter(r => !ckD.a_viser.some(x => x.id === r.id)).map(ckReleveHtml).join("") : '') +
        '<div class="ck-gros">' + (m ? '<button type="button" class="btn-primary" onclick="ckDepart(\'' + m.cle + '\')">Ma fiche ' + tEsc(m.titre) + '<small>' + ckTotal(m) + ' points, avant de partir</small></button>' : '') +
        '<button type="button" class="' + (m ? "chip-btn" : "btn-primary") + '" onclick="ckDepart(\'vehicule\')">Mon véhicule<small>Papiers, contrôle, sécurité</small></button>' +
        (ckD.vehicules.length ? '<button type="button" class="chip-btn" onclick="ckSuivi()">Plein ou entretien<small>Litres, km, montant</small></button>' : '') + '</div>' +
        '<select aria-label="Autre fiche métier" onchange="if(this.value){ckDepart(this.value);this.value=\'\'}"><option value="">Autre fiche métier…</option>' + ckD.fiches.filter(f => f.cle !== "vehicule" && f.cle !== ckD.ma_fiche).map(f => '<option value="' + f.cle + '">' + tEsc(f.titre) + '</option>').join("") + '</select>' +
        (faits.length ? '<div class="lot-titre">Mes derniers checkings</div>' + faits.filter(r => !ckD.a_viser.some(x => x.id === r.id)).map(ckReleveHtml).join("") : '') +
        (ckD.reglages.sav_tel || ckD.reglages.responsable ? '<div class="ck-sav"><span><b>SAV matériel et véhicules</b>' + [ckD.reglages.responsable, ckD.reglages.sav_tel].filter(Boolean).map(x => '<i>' + tEsc(x) + '</i>').join("") + '</span>' + (ckD.reglages.sav_tel ? '<a class="btn-primary" href="tel:' + tEsc(ckD.reglages.sav_tel.replace(/[^\d+]/g, "")) + '">Appeler</a>' : '') + '</div>' : '');
    if (typeof psRendre === "function") psRendre();
}
