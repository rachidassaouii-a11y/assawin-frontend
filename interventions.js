/* Planning « Équipes & Chantiers » : périodes d'intervention d'une équipe sur un chantier.
   Direction : filtre dédié dans Planning, saisie et modification. Salarié : cartes dans « Mon planning ».
   Le serveur choisit qui reçoit quoi ; les rendez-vous de l'agenda sont dans une autre table et ne passent jamais ici. */
let ivD = null, ivJour = null, ivId = null, ivEtape = null, ivOuverts = new Set();
const IV_EQUIPES = ["#0D9488", "#DB2777", "#65A30D", "#EA580C", "#0891B2", "#9333EA"];   // équipes 1 à 6
const ivMode = () => agEtat.filtre === "equipes";
const ivD0 = iso => new Date(iso + "T12:00:00");
const ivCouleur = x => /^equipe:/.test(x.couleur) ? IV_EQUIPES[(+x.couleur.slice(7) - 1) % 6] : x.couleur === "tous" ? "#1A73E8" : EQ_COULEURS[x.couleur] || EQ_COULEURS.autres;
const ivTouche = (x, a, z) => x.date_debut <= z && x.date_fin >= a;
const ivNbJours = (a, z) => Math.round((ivD0(z) - ivD0(a)) / 86400000) + 1;

function ivPeriode(a, z) {   // « Du lun. 5 au ven. 16 janv. » ; l'année n'est écrite qu'à la fin, et seulement si elle change
    const an = new Date().getFullYear(), f = (iso, mois, annee) => ivD0(iso).toLocaleDateString("fr-FR", Object.assign({ weekday: "short", day: "numeric" }, mois ? { month: "short" } : {}, annee ? { year: "numeric" } : {}));
    return a === z ? "Le " + f(a, true, +a.slice(0, 4) !== an) : "Du " + f(a, a.slice(0, 7) !== z.slice(0, 7)) + " au " + f(z, true, +z.slice(0, 4) !== an);
}
function ivJours(a, z) { let n = 0; for (let d = a; d <= z; d = dlPlus(d, 1)) if (dlOuvre(d)) n++; return n || ivNbJours(a, z); }   // jours ouvrés ; à défaut (week-end seul), jours de présence
function ivCourt(iso) {   // « 28 déc. », avec l'année si la date est à plus de dix mois
    const d = ivD0(iso); return d.toLocaleDateString("fr-FR", Object.assign({ day: "numeric", month: "short" }, Math.abs(d - Date.now()) > 300 * 864e5 ? { year: "numeric" } : {}));
}
const ivDates = x => x.date_debut === x.date_fin ? ivCourt(x.date_debut) : ivCourt(x.date_debut) + " → " + ivCourt(x.date_fin);
const ivSec = (nom, j) => '<span class="sec">Séchage' + (nom ? " " + tEsc(nom) : "") + " ·\u00a0" + j + "\u00a0j</span>";
/* Étiquettes : le séchage qui précède, l'équipe et ses jours ouvrés, puis le séchage qui suit si aucune équipe ne l'attend encore */
function ivEtiquettes(x, l) {
    const s = x.sechage_avant, suit = x.sechage_jours && !(l || []).some(y => y.sechage_avant && y.sechage_avant.de === x.id);
    return '<div class="pl-b">' + (x.urgence_id ? '<span class="pl-u">Urgence</span>' : "") + (s ? ivSec(s.nom, s.jours) : "") + '<span' + (s ? ' class="attend"' : "") + '>' + tEsc(x.equipe) + " ·\u00a0" + ivJours(x.date_debut, x.date_fin) + '\u00a0j</span>' + (suit ? ivSec(x.sechage_nom, x.sechage_jours) : "") + '</div>';
}
const ivFait = x => x.taches && x.taches.length ? '<span class="pl-j' + (x.taches.every(t => t.fait) ? " ok" : "") + '">Tâches ' + x.taches.filter(t => t.fait).length + "/" + x.taches.length + '</span>' : "";
const ivJalon = x => x.jalon ? '<span class="pl-j' + (x.jalon_ok ? " ok" : "") + '">' + tEsc(x.jalon) + (x.jalon_ok ? " OK" : "") + '</span>' : "";
/* Une carte par chantier, une ligne par période */
function ivChantiers(l) {
    const g = new Map(), tout = ivD ? ivD.interventions : l; l.forEach(x => { const k = x.projet_id || "u-" + x.urgence_id; if (g.has(k)) g.get(k).push(x); else g.set(k, [x]); });
    const auj = agISO(new Date()), max = 4;
    return '<div class="iv-liste">' + [...g].map(([pid, v]) => {
        const vus = v.length > max + 1 && !ivOuverts.has(pid) ? v.slice(0, max) : v;
        return '<div class="pl-c' + (v.some(x => x.urgence_id && x.date_fin >= auj) ? " urgent" : v[0].sechage_avant && v[0].date_debut > auj ? " seche" : "") + '"><h3>' + tEsc(v[0].chantier) + (v.some(x => ivTouche(x, auj, auj)) ? "<small>En cours</small>" : "") + '</h3>' +
            vus.map(x => '<button type="button" class="pl-l" onclick="' + (x.urgence_id ? "urSuivi('" + x.urgence_id : "ivForm('" + x.id) + '\')">' + ivEtiquettes(x, tout) + '<div class="pl-d"><span>' + ivDates(x) + (x.etape ? " · " + tEsc(x.etape) : "") + '</span>' + ivFait(x) + ivJalon(x) + '</div></button>').join("") +
            (vus.length < v.length ? '<button type="button" class="pl-plus" onclick="ivOuverts.add(\'' + pid + '\');agRendre()">Voir les ' + (v.length - max) + ' autres périodes</button>' : "") + apDe(pid).map(apLigne).join("") + '</div>';
    }).join("") + '</div>';
}
function ivEtat(x) {
    const auj = agISO(new Date()), n = ivNbJours(auj, x.date_debut) - 1;
    return x.date_fin < auj ? "Terminée" : n <= 0 ? "En cours" : n === 1 ? "Demain" : "Dans " + n + " jours";
}
function ivCarte(x, vus) {   // salarié, dans « Mon planning »
    return '<div class="ag-carte iv-carte" style="--c:var(--c4-em)"><div class="ag-l1"><b class="iv-dates">' + ivPeriode(x.date_debut, x.date_fin) + '</b><span>' + ivEtat(x) + '</span></div>' +
        '<div class="ag-titre">' + tEsc(x.chantier) + '</div>' + ivEtiquettes(x) + '<div class="iv-adr">' + (x.etape ? tEsc(x.etape) + "<br>" : "") + (x.adresse ? tEsc(x.adresse) : "Adresse du chantier non renseignée") + '</div>' +
        (x.jalon ? '<div class="pl-d">' + ivJalon(x) + '</div>' : "") + (x.note ? '<div class="iv-note">' + tEsc(x.note) + '</div>' : "") +
        (x.adresse ? '<a class="chip-btn iv-iti" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(x.adresse) + '">Itinéraire</a>' : "") + apPour(x, vus) + '</div>';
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
const ivPoints = iso => ivDuJour(iso).length || (ivMode() || agEtat.filtre === "all") && apDuJour(iso).length ? '<i style="background:var(--c4-em-vif)"></i>' : "";
function ivRendre() {   // la semaine affichée et la suite ; un jour touché dans le semainier ne garde que ce jour
    const a = agISO(agEtat.lundi), l = ivD ? ivD.interventions.filter(x => ivJour ? ivTouche(x, ivJour, ivJour) : x.date_fin >= a) : [];
    agEl("ag-jourtitre").innerHTML = ivJour ? '<div>' + ivD0(ivJour).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + '</div><button type="button" class="ag-bascule" onclick="ivVoirTout()">Voir tout</button>' : "";
    const seuls = ivD ? apSeuls(new Set(l.map(x => x.projet_id || "u-" + x.urgence_id)), ivJour) : "";
    agEl("ag-frise").innerHTML = moDuJour(ivJour || agISO(new Date())) + (l.length || seuls ? (l.length ? ivChantiers(l) : "") + (seuls ? '<div class="iv-liste ap-seuls">' + seuls + '</div>' : "") : '<div class="ag-vide">' + (ivD ? "Aucune équipe programmée" + (ivJour ? " ce jour-là." : ". Touchez « + Programmer » pour placer la première.") : "Chargement…") + '</div>');
}
/* ---------- Départs et retours des équipes : vue du mois et détail du jour, une couleur par équipe ---------- */
let moT = [];   // une ligne par jour et par équipe, calculée par le serveur à partir des pointages
const moLundi = n => agEtat.mois ? agLundi(agEtat.mois = new Date(n.getFullYear(), n.getMonth(), 1)) : agLundi(n);
async function moCharger() {
    if (demoOn) { moT = []; return; }
    const z = new Date(agEtat.lundi); z.setDate(z.getDate() + 41);
    try { moT = await ptApi("/trajets?debut=" + agISO(agEtat.lundi) + "&fin=" + agISO(z)); } catch (e) { moT = []; }
}
function moVue(mois) {
    if (!agEtat.jour || !!agEtat.mois === mois) return;
    agEtat.mois = mois ? agEtat.jour : null; agEtat.lundi = moLundi(agEtat.jour); document.querySelectorAll(".mo-vue button").forEach(b => b.setAttribute("aria-pressed", (b.dataset.m === "1") === mois)); agCharger();
}
function moDecaler(n) {
    const m = agEtat.mois, d = new Date(m.getFullYear(), m.getMonth() + n, 1), auj = new Date();
    agEtat.lundi = moLundi(d); agEtat.jour = d.getFullYear() === auj.getFullYear() && d.getMonth() === auj.getMonth() ? new Date(auj.getFullYear(), auj.getMonth(), auj.getDate()) : d; agCharger();
}
const moVus = () => ivMode() || agEtat.filtre === "all" ? moT : [];
const moStyle = t => ' style="--e:' + ivCouleur({ couleur: t.cle }) + '"', moCourt = t => /^equipe:/.test(t.cle) ? "Éq." + t.cle.slice(7) : t.nom.slice(0, 4);
function moGrille(z) {
    const m = agEtat.mois.getMonth(), auj = agISO(new Date()), choisi = ivMode() ? ivJour || auj : agISO(agEtat.jour), l = moVus(); let h = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map(x => '<div class="mo-t">' + x + '</div>').join("");
    for (let i = 0; i < 42; i++) {
        const d = new Date(agEtat.lundi); d.setDate(d.getDate() + i); if (i && i % 7 === 0 && d.getMonth() !== m) break;
        const iso = agISO(d), e = l.filter(t => t.jour === iso), max = e.length > 3 ? 2 : 3, r = agDuJour(d).length;
        h += '<button type="button" class="mo-j' + (d.getMonth() !== m ? " hors" : "") + (iso === auj ? " auj" : "") + (iso === choisi ? " sel" : "") + '" aria-label="' + d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + (e.length ? ", " + tEsc(e.map(t => t.nom).join(", ")) : "") + (r ? ", " + r + " RDV" : "") + '" onclick="agChoisirJour(\'' + iso + '\')"><b>' + d.getDate() + '</b>' +
            e.slice(0, max).map(t => '<span class="mo-e"' + moStyle(t) + '>' + tEsc(moCourt(t)) + '</span>').join("") + (e.length > max ? '<small>+' + (e.length - max) + '</small>' : "") + '<span class="ag-points">' + [...new Set(agDuJour(d).map(agCat))].map(c => '<i class="' + c[0] + '"></i>').join("") + ivPoints(iso) + '</span></button>';
    }
    z.style.gridTemplateColumns = "repeat(7,minmax(0,1fr))"; z.innerHTML = h;
}
function moLegende() {
    const g = new Map(moVus().map(t => [t.cle, t])); agEl("ag-semaine").classList.toggle("mo", !!agEtat.mois);
    agEl("mo-leg").innerHTML = agEtat.mois ? [...g.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr")).map(t => '<span' + moStyle(t) + '><i></i>' + tEsc(t.nom) + '</span>').join("") : "";
}
const moDuJour = iso => moVus().filter(t => t.jour === iso).map(t => '<div class="mo-c"' + moStyle(t) + '><b>' + tEsc(t.nom) + '</b><small>' + tEsc((t.membres.length === 1 && t.membres[0] === t.nom ? [] : [t.membres.join(", ")]).concat(t.chantiers.join(", ")).join(" · ")) + '</small>' + ptHeures([{ debut: t.depart, fin: t.retour, depart_lieu: t.depart_lieu, retour_lieu: t.retour_lieu, oubli: t.oubli }]) + '</div>').join("");
function ivVoirTout() { ivJour = null; agRendre(); }

/* ---------- Saisie ---------- */
function ivVise(m, dest) {   // même règle que le serveur
    const v = dest.slice(dest.indexOf(":") + 1);
    return dest === "tous" ? true : /^corps:/.test(dest) ? (m.corps || "") === v : /^equipe:/.test(dest) ? String(m.equipe || "") === v : m.id === v;
}
function ivForm(id) {
    if (!ivD) { toast("Planning en cours de chargement, réessayez dans un instant."); return; }
    if (!id && !ivD.chantiers.length) { toast("Créez d'abord un chantier."); return; }
    const x = id ? ivD.interventions.find(y => y.id === id) : null, jour = ivJour || agISO(new Date()); ivId = id || null; ivEtape = x ? x.etape || null : null;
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
        '<div class="iv-deux"><label>Séchage ensuite<select id="iv-sec-nom">' + opt("", "Aucun", !(x && x.sechage_jours)) + [...new Set(["béton", "chape", "carrelage", "enduit", "peinture"].concat(x && x.sechage_nom || []))].map(n => opt(n, n[0].toUpperCase() + n.slice(1), x && x.sechage_jours && x.sechage_nom === n)).join("") + '</select></label><label id="iv-sec-l">Jours de séchage<input type="number" inputmode="numeric" id="iv-sec" min="1" max="60" value="' + (x && x.sechage_jours || 7) + '"></label></div>' +
        '<div class="iv-deux"><label>Jalon<select id="iv-jalon">' + ["", "Hors d'eau", "Hors d'air"].map(j => opt(j, j || "Aucun", (x && x.jalon || "") === j)).join("") + '</select></label><label id="iv-jok-l" class="iv-jok"><input type="checkbox" id="iv-jok"' + (x && x.jalon_ok ? " checked" : "") + '><span>Jalon atteint</span></label></div>' +
        '<label>Effectif voulu sur le chantier<select id="iv-effectif">' + opt("", "3 à 4 personnes", !(x && x.effectif)) + Array.from({ length: 12 }, (_, i) => opt(String(i + 1), (i + 1) + (i ? " personnes" : " personne") + (i < 2 ? ", équipe allégée" : ""), !!x && x.effectif === i + 1)).join("") + (x && x.effectif > 12 ? opt(String(x.effectif), x.effectif + " personnes", true) : "") + '</select></label>' +
        '<label>Consignes (facultatif)<textarea id="iv-note" rows="3" maxlength="1000" placeholder="Accès (Code : 4812B), matériel, horaires…">' + tEsc(x && x.note || "") + '</textarea></label>' +
        '<label>Tâches à cocher, une par ligne (facultatif)<textarea id="iv-taches" rows="3" maxlength="3000" placeholder="Pose des nourrices&#10;Raccordement de la colonne">' + tEsc((x && x.taches || []).map(t => t.t).join("\n")) + '</textarea></label>' + (x && x.taches && x.taches.some(t => t.fait) ? '<p class="hint-line">Déjà fait : ' + tEsc(x.taches.filter(t => t.fait).map(t => t.t + (t.par ? " (" + t.par + ")" : "")).join(", ")) + '</p>' : "") +
        '<label id="iv-lot-l">Lot du devis que ces tâches font avancer<select id="iv-lot"></select></label></div><div id="iv-bilan" aria-live="polite"></div>' +
        (x ? '<button type="button" class="chip-btn iv-suppr" onclick="ivSupprimer()">Supprimer cette intervention</button>' : ''),
        '<button type="button" class="btn-primary" id="iv-ok" onclick="ivEnregistrer()">' + (x ? "Enregistrer" : "Programmer") + '</button>');
    ivLots(x ? x.lot || "" : null); ivBilan();
}
function ivLots(choisi) {   // noms des lots signés du chantier ; pour une nouvelle période, le lot du même métier est proposé
    const s = ckEl("iv-lot"), l = (ivD.chantiers.find(c => c.id === ckEl("iv-projet").value) || {}).lots || [], net = t => t.toLowerCase().normalize("NFD").replace(/[^a-z ]/g, ""), d = ckEl("iv-dest").value, m = d.startsWith("membre:") ? (ivD.membres.find(y => y.id === d.slice(7)) || {}).corps : d.startsWith("corps:") ? d.slice(6) : "";
    const v = choisi !== null ? choisi : m ? l.find(n => net(n).includes(net(m).slice(0, 5))) || "" : "";
    s.innerHTML = '<option value="">Aucun</option>' + l.map(n => '<option value="' + tEsc(n) + '"' + (n === v ? " selected" : "") + '>' + tEsc(n) + '</option>').join(""); ckEl("iv-lot-l").style.display = l.length ? "" : "none";
}
function ivLire() {
    const s = ckEl("iv-dest").value, autre = ckEl("iv-autre").value.replace(/[:<>"]/g, " ").replace(/\s+/g, " ").trim(), connu = ivD.corps.find(c => c[1].toLowerCase() === autre.toLowerCase());
    return { projet_id: ckEl("iv-projet").value, dest: s === "__autre" ? (autre ? "corps:" + (connu ? connu[0] : autre) : "") : s, date_debut: ckEl("iv-debut").value, date_fin: ckEl("iv-fin").value, note: ckEl("iv-note").value.trim() || null,
        etape: ivEtape, sechage_nom: ckEl("iv-sec-nom").value || null, sechage_jours: ckEl("iv-sec-nom").value ? Math.min(60, Math.max(1, Math.round(+ckEl("iv-sec").value) || 1)) : 0, jalon: ckEl("iv-jalon").value || null, jalon_ok: !!ckEl("iv-jalon").value && ckEl("iv-jok").checked,
        taches: ckEl("iv-taches").value.split("\n").map(t => t.replace(/\s+/g, " ").trim().slice(0, 120)).filter(Boolean).slice(0, 30), lot: ckEl("iv-lot").value || null, effectif: +ckEl("iv-effectif").value || null };
}
function ivBilan(e) {
    if (e && (e.target.id === "iv-projet" || e.target.id === "iv-dest")) ivLots(null);
    if (e && e.target.id === "iv-debut" && ckEl("iv-debut").value > ckEl("iv-fin").value) ckEl("iv-fin").value = ckEl("iv-debut").value;
    ckEl("iv-autre-l").style.display = ckEl("iv-dest").value === "__autre" ? "" : "none";
    ckEl("iv-sec-l").style.visibility = ckEl("iv-sec-nom").value ? "" : "hidden"; ckEl("iv-jok-l").style.visibility = ckEl("iv-jalon").value ? "" : "hidden";
    const b = ivLire(), dates = b.date_debut && b.date_fin, ordre = dates && b.date_fin >= b.date_debut, l = (g, d) => '<div class="ck-dt"><span>' + g + '</span><span class="iv-dr">' + d + '</span></div>';
    const vus = b.dest ? ivD.membres.filter(m => ivVise(m, b.dest)).map(m => tEsc(m.nom)) : [], ch = (ivD.chantiers.find(c => c.id === b.projet_id) || ivD.interventions.find(x => x.projet_id === b.projet_id) || {});
    const deja = ordre && b.dest ? ivD.interventions.filter(x => x.id !== ivId && x.dest === b.dest && ivTouche(x, b.date_debut, b.date_fin)) : [];
    const seche = ordre ? ivD.interventions.filter(x => x.id !== ivId && x.projet_id === b.projet_id && x.sechage_jours && x.date_fin < b.date_debut && dlPlus(x.date_fin, x.sechage_jours) >= b.date_debut) : [];   // l'équipe arriverait avant la fin d'un séchage
    const rdvs = ordre ? agEtat.rdv.filter(r => r.source === "client" && r.debut.slice(0, 10) >= b.date_debut && r.debut.slice(0, 10) <= b.date_fin) : [];   // déjà promis à un client : à honorer ou à reporter
    ckEl("iv-ok").disabled = !(b.projet_id && b.dest && ordre);
    ckEl("iv-bilan").innerHTML = (dates && !ordre ? '<div class="ck-alerte">Le dernier jour est avant le premier.</div>' : '') + seche.map(x => '<div class="ck-alerte">Séchage' + (x.sechage_nom ? " " + tEsc(x.sechage_nom) : "") + " jusqu'au " + ivCourt(dlPlus(x.date_fin, x.sechage_jours)) + ' sur ce chantier. Vérifiez que cette équipe peut intervenir avant.</div>').join("") + (b.projet_id || b.dest ? '<div class="ck-sec">' +
        (ordre ? l("Durée", ivJours(b.date_debut, b.date_fin) + " j ouvrés") : '') + (b.projet_id ? l("Adresse", ch.adresse ? tEsc(ch.adresse) : "Non renseignée sur le chantier") : '') +
        (b.dest ? l("Dans le planning de", vus.length ? vus.join(", ") : "Personne : aucun salarié rattaché") : '') +
        deja.slice(0, 3).map(x => l("Déjà programmée", tEsc(x.chantier) + ", " + ivPeriode(x.date_debut, x.date_fin).toLowerCase())).join("") + rdvs.slice(0, 3).map(r => l("Déjà pris", tEsc(r.titre) + ", " + dmQuand(r.debut))).join("") + '</div>' : '');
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
const ivOuvHtml = l => l && l.length ? '<div class="iv-liste">' + (vus => l.map(x => ivCarte(x, vus)).join(""))(new Set()) + '</div>' : "";
if (window._ouvDonnees) ouvCharger();   // les données étaient arrivées avant ce script
