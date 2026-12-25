/* Planning « Équipes & Chantiers » : périodes d'intervention d'une équipe sur un chantier.
   Direction : filtre dédié dans Planning, saisie et modification. Salarié : cartes dans « Mon planning ».
   Le serveur choisit qui reçoit quoi ; les rendez-vous de l'agenda sont dans une autre table et ne passent jamais ici. */
let ivD = null, ivJour = null, ivId = null;
const IV_EQUIPES = ["#0D9488", "#DB2777", "#65A30D", "#EA580C", "#0891B2", "#9333EA"];   // équipes 1 à 6
const IV_FAMILLES = { terrassement: ["terrassement", "vrd"], platrerie: ["platrerie", "isolation"] };
const ivMode = () => agEtat.filtre === "equipes";
const ivD0 = iso => new Date(iso + "T12:00:00");
const ivCouleur = x => /^equipe:/.test(x.couleur) ? IV_EQUIPES[(+x.couleur.slice(7) - 1) % 6] : x.couleur === "tous" ? "#1A73E8" : EQ_COULEURS[x.couleur] || EQ_COULEURS.autres;
const ivTouche = (x, a, z) => x.date_debut <= z && x.date_fin >= a;
const ivNbJours = (a, z) => Math.round((ivD0(z) - ivD0(a)) / 86400000) + 1;

function ivPeriode(a, z) {   // « Du lun. 5 au ven. 16 janv. » ; l'année n'est écrite qu'à la fin, et seulement si elle change
    const an = new Date().getFullYear(), f = (iso, mois, annee) => ivD0(iso).toLocaleDateString("fr-FR", Object.assign({ weekday: "short", day: "numeric" }, mois ? { month: "short" } : {}, annee ? { year: "numeric" } : {}));
    return a === z ? "Le " + f(a, true, +a.slice(0, 4) !== an) : "Du " + f(a, a.slice(0, 7) !== z.slice(0, 7)) + " au " + f(z, true, +z.slice(0, 4) !== an);
}
function ivEtat(x) {
    const auj = agISO(new Date()), n = ivNbJours(auj, x.date_debut) - 1;
    return x.date_fin < auj ? "Terminée" : n <= 0 ? "En cours" : n === 1 ? "Demain" : "Dans " + n + " jours";
}
function ivCarte(x, salarie) {
    return '<div class="ag-carte iv-carte" style="--c:' + ivCouleur(x) + '"' + (salarie ? '' : ' role="button" tabindex="0" onclick="ivForm(\'' + x.id + '\')" onkeydown="if(event.key===\'Enter\')this.click()"') + '>' +
        '<div class="ag-l1"><b class="iv-dates">' + ivPeriode(x.date_debut, x.date_fin) + '</b><span>' + ivEtat(x) + '</span></div>' +
        '<div class="ag-titre">' + tEsc(x.chantier) + '</div>' +
        '<div class="iv-eq"><i></i>' + tEsc(x.equipe) + '</div>' +
        '<div class="iv-adr">' + (x.adresse ? tEsc(x.adresse) : "Adresse du chantier non renseignée") + '</div>' +
        (x.note ? '<div class="iv-note">' + tEsc(x.note) + '</div>' : '') +
        (salarie && x.adresse ? '<a class="chip-btn iv-iti" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(x.adresse) + '">Itinéraire</a>' : '') +
        (!salarie && x.visible_par && !x.visible_par.length ? '<div class="iv-note">Aucun salarié rattaché : personne ne la voit dans son planning.</div>' : '') + '</div>';
}

/* ---------- Direction : onglet Planning ---------- */
async function ivApi(chemin, methode, corps) {
    const r = await fetch(API_URL + "/api/v1/interventions/" + chemin, { method: methode || "GET", headers: authHeaders(), body: corps ? JSON.stringify(corps) : undefined });
    let d = null; try { d = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error(msgErreur(d, "Action impossible", r.status));
    return d;
}
async function ivCharger() {
    const debut = new Date(agEtat.lundi); debut.setDate(debut.getDate() - 7);
    ivD = await ivApi("?debut=" + agISO(debut));
}
function ivDuJour(iso) { return ivD && (ivMode() || agEtat.filtre === "all") ? ivD.interventions.filter(x => ivTouche(x, iso, iso)) : []; }
const ivPoints = iso => [...new Set(ivDuJour(iso).map(ivCouleur))].slice(0, 4).map(c => '<i style="background:' + c + '"></i>').join("");
function ivRendre() {
    const z = new Date(agEtat.lundi); z.setDate(z.getDate() + 6);
    const a = ivJour || agISO(agEtat.lundi), fin = ivJour || agISO(z), fz = agISO(z), long = (iso, o) => ivD0(iso).toLocaleDateString("fr-FR", o);
    const l = ivD ? ivD.interventions.filter(x => ivTouche(x, a, fin)) : [], apres = ivD ? ivD.interventions.filter(x => x.date_debut > fz) : [];
    agEl("ag-jourtitre").innerHTML = '<div>' + (ivJour ? long(ivJour, { weekday: "long", day: "numeric", month: "long" }) : "Semaine du " + long(a, a.slice(0, 7) === fz.slice(0, 7) ? { day: "numeric" } : { day: "numeric", month: "long" }) + " au " + long(fz, { day: "numeric", month: "long" })) + '</div>' +
        (ivJour ? '<button type="button" class="ag-bascule" onclick="ivVoirSemaine()">Voir la semaine</button>' : '<span>' + (l.length ? ckS(l.length, "intervention") : "") + '</span>');
    agEl("ag-frise").innerHTML = '<div class="iv-liste">' + (l.length ? l.map(x => ivCarte(x)).join("") : '<div class="ag-vide">' + (ivD ? "Aucune équipe programmée " + (ivJour ? "ce jour-là." : "cette semaine.") : "Chargement…") + '</div>') +
        (apres.length ? '<div class="ag-jourtitre">À venir<span>' + ckS(apres.length, "intervention") + '</span></div>' + apres.map(x => ivCarte(x)).join("") : '') + '</div>';
}
function ivVoirSemaine() { ivJour = null; agRendre(); }

/* ---------- Saisie ---------- */
function ivVise(m, dest) {   // même règle que le serveur
    const v = dest.slice(dest.indexOf(":") + 1);
    return dest === "tous" ? true : /^corps:/.test(dest) ? (IV_FAMILLES[v] || [v]).includes(m.corps || "") : /^equipe:/.test(dest) ? String(m.equipe || "") === v : m.id === v;
}
function ivForm(id) {
    if (!ivD) { toast("Planning en cours de chargement, réessayez dans un instant."); return; }
    if (!id && !ivD.chantiers.length) { toast("Créez d'abord un chantier."); return; }
    const x = id ? ivD.interventions.find(y => y.id === id) : null, jour = ivJour || agISO(new Date()); ivId = id || null;
    const opt = (v, l, choisi) => '<option value="' + tEsc(v) + '"' + (choisi ? " selected" : "") + '>' + tEsc(l) + '</option>', dest = x ? x.dest : "";
    const ch = ivD.chantiers.slice(); if (x && !ch.some(c => c.id === x.projet_id)) ch.push({ id: x.projet_id, nom: x.chantier, adresse: x.adresse });
    const chefs = ivD.membres.filter(eqEstChef), autres = ivD.membres.filter(m => !eqEstChef(m)), m = l => l.map(y => opt("membre:" + y.id, y.nom + (y.role ? ", " + y.role : ""), dest === "membre:" + y.id)).join("");
    const groupes = '<optgroup label="Corps d\'état">' + ivD.corps.map(c => opt("corps:" + c[0], c[1], dest === "corps:" + c[0])).join("") + opt("__autre", "Autre désignation…") + '</optgroup>' +
        '<optgroup label="Équipes numérotées">' + Array.from({ length: TEAM_NB }, (_, i) => opt("equipe:" + (i + 1), "Équipe " + (i + 1), dest === "equipe:" + (i + 1))).join("") + '</optgroup>' +
        (chefs.length ? '<optgroup label="Chefs d\'équipe">' + m(chefs) + '</optgroup>' : '') + (autres.length ? '<optgroup label="Salariés">' + m(autres) + '</optgroup>' : '') + opt("tous", "Toute l'équipe", dest === "tous");
    ckModal(x ? "Modifier l'intervention" : "Programmer une équipe",
        '<div class="ck-champs" oninput="ivBilan(event)"><label>Chantier<select id="iv-projet">' + (x ? "" : opt("", "Choisir le chantier")) + ch.map(c => opt(c.id, c.nom, x && c.id === x.projet_id)).join("") + '</select></label>' +
        '<label>Équipe ou corps d\'état<select id="iv-dest">' + (x ? "" : opt("", "Choisir l'équipe")) + (x && !groupes.includes('value="' + tEsc(dest) + '"') ? opt(dest, x.equipe, true) : "") + groupes + '</select></label>' +
        '<label id="iv-autre-l" style="display:none">Désignation<input type="text" id="iv-autre" maxlength="40" placeholder="Ex. Ramoneur"></label>' +
        '<div class="iv-deux"><label>Premier jour<input type="date" id="iv-debut" value="' + (x ? x.date_debut : jour) + '"></label><label>Dernier jour<input type="date" id="iv-fin" value="' + (x ? x.date_fin : jour) + '"></label></div>' +
        '<label>Consignes (facultatif)<textarea id="iv-note" rows="3" maxlength="1000" placeholder="Accès, matériel, horaires…">' + tEsc(x && x.note || "") + '</textarea></label></div><div id="iv-bilan" aria-live="polite"></div>' +
        (x ? '<button type="button" class="chip-btn iv-suppr" onclick="ivSupprimer()">Supprimer cette intervention</button>' : ''),
        '<button type="button" class="btn-primary" id="iv-ok" onclick="ivEnregistrer()">' + (x ? "Enregistrer" : "Programmer") + '</button>');
    ivBilan();
}
function ivLire() {
    const s = ckEl("iv-dest").value, autre = ckEl("iv-autre").value.replace(/[:<>"]/g, " ").replace(/\s+/g, " ").trim(), connu = ivD.corps.find(c => c[1].toLowerCase() === autre.toLowerCase());
    return { projet_id: ckEl("iv-projet").value, dest: s === "__autre" ? (autre ? "corps:" + (connu ? connu[0] : autre) : "") : s, date_debut: ckEl("iv-debut").value, date_fin: ckEl("iv-fin").value, note: ckEl("iv-note").value.trim() || null };
}
function ivBilan(e) {
    if (e && e.target.id === "iv-debut" && ckEl("iv-debut").value > ckEl("iv-fin").value) ckEl("iv-fin").value = ckEl("iv-debut").value;
    ckEl("iv-autre-l").style.display = ckEl("iv-dest").value === "__autre" ? "" : "none";
    const b = ivLire(), dates = b.date_debut && b.date_fin, ordre = dates && b.date_fin >= b.date_debut, l = (g, d) => '<div class="ck-dt"><span>' + g + '</span><span class="iv-dr">' + d + '</span></div>';
    const vus = b.dest ? ivD.membres.filter(m => ivVise(m, b.dest)).map(m => tEsc(m.nom)) : [], ch = (ivD.chantiers.find(c => c.id === b.projet_id) || ivD.interventions.find(x => x.projet_id === b.projet_id) || {});
    const deja = ordre && b.dest ? ivD.interventions.filter(x => x.id !== ivId && x.dest === b.dest && ivTouche(x, b.date_debut, b.date_fin)) : [];
    ckEl("iv-ok").disabled = !(b.projet_id && b.dest && ordre);
    ckEl("iv-bilan").innerHTML = (dates && !ordre ? '<div class="ck-alerte">Le dernier jour est avant le premier.</div>' : '') + (b.projet_id || b.dest ? '<div class="ck-sec">' +
        (ordre ? l("Durée", ckS(ivNbJours(b.date_debut, b.date_fin), "jour")) : '') + (b.projet_id ? l("Adresse", ch.adresse ? tEsc(ch.adresse) : "Non renseignée sur le chantier") : '') +
        (b.dest ? l("Dans le planning de", vus.length ? vus.join(", ") : "Personne : aucun salarié rattaché") : '') +
        deja.slice(0, 3).map(x => l("Déjà programmée", tEsc(x.chantier) + ", " + ivPeriode(x.date_debut, x.date_fin).toLowerCase())).join("") + '</div>' : '');
}
function ivEnregistrer() {
    return ckFaire(async () => {
        const neuf = !ivId; await ivApi(ivId || "", neuf ? "POST" : "PUT", ivLire());
        ckFermer(); if (!ivMode()) agFiltre("equipes"); toast(neuf ? "Équipe programmée" : "Intervention modifiée"); await agCharger();
    });
}
function ivSupprimer() {
    if (!confirm("Supprimer cette intervention ? Elle disparaîtra aussi du planning des salariés.")) return;
    return ckFaire(async () => { await ivApi(ivId, "DELETE"); ckFermer(); toast("Intervention supprimée"); await agCharger(); });
}

/* ---------- Salarié : « Mon planning » (lien personnel) ---------- */
const ivOuvHtml = l => l && l.length ? '<div class="iv-liste">' + l.map(x => ivCarte(x, true)).join("") + '</div>' : "";
if (window._ouvDonnees) ouvCharger();   // les données étaient arrivées avant ce script
