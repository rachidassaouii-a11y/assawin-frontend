/* Pointage et suivi des heures.
   Salarié : frise du jour et semaine dans « Mes heures », boutons dans les bannières de poste.js ; l'heure vient toujours du serveur, jamais du téléphone.
   Direction : statut en direct, régularisations motivées, absences, heures du mois, exports paie et feuille d'heures à signer. */
let ptD = null, ptRecu = 0, ptJ = null, ptM = null, ptF = { s: "", c: "" };
const PT_ST = { en_poste: ["En poste", "ok"], en_pause: ["En pause", "moyen"], sorti: ["Sorti", ""], manquant: ["Pointage manquant", "ko"], oubli: ["Sortie oubliée", "ko"], attendu: ["Attendu", ""], absent: ["Absent", ""], repos: ["Repos", ""], avant: ["Pas de pointage", ""] };
const PT_REGIMES = [["chantier", "Personnel de chantier, début 07h00"], ["bureau", "Bureau, commercial, conducteur, début 08h00"], ["aucun", "Non soumis au pointage (dirigeant)"]];
const PT_BUREAU = ["bureaux", "commercial", "conducteur", "achats", "planning"], ptRegimeDe = c => c === "direction" ? "aucun" : PT_BUREAU.includes(c) ? "bureau" : "chantier";
const ptH = n => String(Math.floor(n / 60)).padStart(2, "0") + "h" + String(n % 60).padStart(2, "0"), ptHm = h => h ? h.replace(":", "h") : "—";
const ptDec = n => (n / 60).toFixed(2).replace(".", ",");
const ptJour = (iso, o) => new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", o || { weekday: "short", day: "numeric", month: "short" });
const ptMaj1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const ptIco = (d, w) => '<svg class="ic-t" width="' + (w || 18) + '" height="' + (w || 18) + '" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
const PT_HORLOGE = '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', PT_OK = '<path d="m6.5 12.5 3.5 3.5 7.5-8"/>';
async function ptApi(chemin, methode, corps, jeton) {
    let r; try { r = await fetch(API_URL + "/api/v1/pointages" + chemin, { method: methode || "GET", headers: jeton ? { "Content-Type": "application/json", "X-Ouvrier-Token": jeton } : authHeaders(), body: corps ? JSON.stringify(corps) : undefined }); }
    catch (e) { throw new Error(methode ? "Pas de réseau : rien n'est enregistré. Réessayez." : "Pas de réseau."); }
    let d = null; try { d = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error(msgErreur(d, "Action impossible", r.status));
    return d;
}

/* ---------- Salarié ---------- */
function ptOuvInit() {
    const f = () => ptApi("/ouvrier", "", null, ouvJeton).then(ptRecevoir).catch(() => {}); f();
    setInterval(() => { if (!document.hidden) f(); }, 60000); setInterval(ptTic, 10000); document.addEventListener("visibilitychange", () => { if (!document.hidden) f(); });
}
function ptRecevoir(d) {
    ptD = d; ptRecu = performance.now(); ptOuvRendre(); if (typeof psRendre === "function") psRendre();   // les bannières (poste.js) portent les boutons de pointage
}
/* performance.now ne suit pas l'horloge du téléphone : la changer ne change pas le compteur */
const ptEcoule = () => ptD && ptD.statut === "en_poste" ? Math.floor((performance.now() - ptRecu) / 60000) : 0;
function ptTic() { if (!ptD || !ckEl("pt-net")) return; const n = ptEcoule(); ckEl("pt-net").textContent = ptH(ptD.minutes_jour + n).replace("h", "h ") + "m"; ckEl("pt-sem").textContent = ptH(ptD.minutes_semaine + n).replace("h", "h ") + "m"; }
function ptOuvRendre() {
    const z = ckEl("ouv-pointage"), d = ptD; if (d.regime === "aucun") { z.style.display = "none"; return; } z.style.display = "";
    const vus = d.pointages.filter(p => !p.annule), c = vus.find(p => p.id === d.courant), der = c || vus[vus.length - 1], bureau = d.regime === "bureau";
    const sortie = p => p.urgence ? "Fin d'intervention" : p.lieu === "rdv" ? "Fin de RDV" : p.lieu === "bureau" ? "Sortie de bureau" : p.lieu === "depot" ? "Sortie du dépôt" : "Sortie de chantier";
    const etape = (h, t, att) => '<li' + (h ? ' class="fait"' : "") + '><i>' + (h ? ptIco(PT_OK, 14) : "") + '</i><span>' + (h ? "<b>" + h + "</b> " : "") + t + (att ? '<small>' + att + '</small>' : "") + '</span></li>';
    const frise = p => '<ol class="pt-frise">' + etape(p.debut, "Prise de poste") + (p.pause || !p.fin ? etape(p.pause, "Prise de pause") + etape(p.reprise, "Reprise de poste") : "") + etape(p.fin, sortie(p), p.fin ? "" : p.oubli ? "Oubliée : la direction va compléter" : "En attente") + '</ol>' +
        (p.annule || p.corrige || p.saisi_direction ? '<p class="pt-note">' + (p.annule ? "Annulé" : p.saisi_direction ? "Saisi" : "Corrigé") + " par la direction : " + tEsc(p.motif || "") + '</p>' : "");
    z.innerHTML = '<div class="pt-tete"><h3>Pointage du jour</h3><span class="pt-badge' + (d.statut === "en_pause" ? " moyen" : d.statut === "manquant" ? " ko" : "") + '">' + (d.statut === "en_pause" ? "En pause" : (bureau ? "Bureau" : "Chantier") + " · " + d.debut_prevu) + '</span></div>' +
        '<div class="pt-carte"><div class="pt-haut"><div><b>' + tEsc(der ? (der.urgence ? "Urgence : " : "") + der.lieu_libelle : ptMaj1(ptJour(d.jour, { weekday: "long", day: "numeric", month: "long" }))) + '</b><small>' + tEsc(d.equipe) + '</small></div><div class="pt-cpt"><b id="pt-net"></b><small>Travaillé aujourd\'hui</small></div></div>' +
        (d.retard ? '<p class="pt-alerte">Prise de poste à ' + ptHm((vus[0] || {}).debut) + " pour " + d.debut_prevu + ' prévues.</p>' : "") + d.pointages.map((p, i) => (d.pointages.length > 1 ? '<div class="pt-lieu">' + tEsc(p.lieu_libelle) + '</div>' : "") + frise(p)).join("") + '</div>' +
        ptOuvRetards(d.retards || []) +
        '<div class="pt-carte pt-sem"><div><b>Semaine en cours : <span id="pt-sem"></span></b><small>Sur ' + String(d.contrat).replace(".", ",") + ' h, pauses déduites</small></div><div class="pt-barre"><i style="width:' + Math.min(100, d.minutes_semaine / d.contrat / 0.6) + '%"></i></div>' +
        '<details><summary>Détail par jour</summary>' + d.semaine.filter(x => x.minutes || new Date(x.jour + "T12:00:00").getDay() % 6).map(x => '<div class="ck-dt"><span>' + ptMaj1(ptJour(x.jour)) + '</span><b>' + (x.minutes ? ptH(x.minutes) : "—") + '</b></div>').join("") + '<button type="button" class="chip-btn" onclick="psVoir(\'messages\');ptSignaler()">Signaler une erreur</button></details></div>';
    ptTic();
}
const PT_JUSTIF = { a_valider: "En attente de la direction", accepte: "Justifié", refuse: "Refusé par la direction" };
function ptOuvRetards(l) {
    return l.length ? '<div class="pt-carte po-mes"><b>Mes retards récents</b>' + l.slice(0, 5).map(x => '<div class="ck-dt"><span>' + ptMaj1(ptJour(x.jour)) + " à " + ptHm(x.debut) + '<small>' + ptDuree(x.ecart) + " de retard" + (x.justif_statut ? " • " + PT_JUSTIF[x.justif_statut] : "") + '</small></span>' + (x.justif_statut ? "" : '<button type="button" class="chip-btn" onclick="ptJustifier(\'' + x.id + '\')">Justifier</button>') + '</div>').join("") + '</div>' : "";
}
function ptJustifier(id) {
    const x = ptD.retards.find(y => y.id === id);
    ckModal("Justifier un retard", '<div class="ck-champs"><p style="margin:0">' + ptMaj1(ptJour(x.jour, { weekday: "long", day: "numeric", month: "long" })) + ", arrivée à " + ptHm(x.debut) + '</p><label>Motif<input type="text" id="pt-justif" maxlength="200" placeholder="Ex. route barrée, panne du fourgon"></label></div><p class="hint-line">Votre responsable lira ce motif. N\'écrivez aucune information de santé.</p>', '<button type="button" class="btn-primary" onclick="ptJustifierEnvoyer(\'' + id + '\')">Envoyer</button>');
}
function ptJustifierEnvoyer(id) {
    const motif = ckEl("pt-justif").value.trim(); if (motif.length < 3) { toast("Indiquez le motif du retard."); return; }
    ckFaire(async () => { const d = await ptApi("/ouvrier/justifier", "POST", { id, motif }, ouvJeton); ckFermer(); ptRecevoir(d); toast("Motif envoyé à la direction"); });
}
function ptPointer(action, trajet) {
    const c = ptD.pointages.find(p => p.id === ptD.courant), v = ckEl("pt-lieu") ? ckEl("pt-lieu").value : "";
    if (action === "debut" && !v) { toast("Choisissez votre chantier."); return; }
    if (action === "sortie" && c && !c.pause && ptD.minutes_jour >= 300 && !confirm("Aucune pause pointée. Terminer quand même ?")) return;
    const lieu = ["bureau", "rdv", "depot"].includes(v) ? v : "chantier";
    ckFaire(async () => { document.querySelectorAll("#ouv-pointage button").forEach(b => b.disabled = true); try { ptRecevoir(await ptApi("/ouvrier", "POST", { action, lieu, projet_id: action === "debut" && lieu === "chantier" ? v : null, trajet: trajet || null }, ouvJeton)); ptDire(action); }
        catch (e) { ptOuvRendre(); psRendre(); throw e; } });
}
function ptDire(action) {   // prise de poste et sortie sont confirmées à voix haute (voix.js), avec l'heure du serveur
    const p = ptD.pointages.filter(x => !x.annule).pop(), t = { debut: "Prise de poste enregistrée", pause: "Bonne pause", reprise: "Reprise enregistrée", sortie: "Sortie enregistrée" }[action], h = p && (action === "debut" ? p.debut : action === "sortie" ? p.fin : null);
    if (h) vxConfirmer(t + " à " + ptHm(h) + (p.lieu_libelle ? " • " + p.lieu_libelle : "") + ".", t); else toast(t);
}
function ptSignaler() { const i = ckEl("ouv-texte"); i.value = "Erreur de pointage du " + ptJour(ptD.jour, { day: "numeric", month: "long" }) + " : "; i.scrollIntoView({ behavior: "smooth", block: "center" }); i.focus({ preventScroll: true }); }

/* ---------- Direction : ponctualité et retards ---------- */
const PO_FRANCHISE = 5, PO_CRITIQUE = 15, PO_ROUGE = 120;   // minutes : à l'heure, modéré jusqu'à, et cumul du mois à partir duquel un salarié passe au rouge
const PO_CL = ["ok", "mod", "crit"], PO_ENT = '<path d="M4 5h16l-6.2 7.4V19l-3.6-2v-4.6z"/>';
let po = null;   // { vue, date, l : arrivées de la période, avant : indice précédent, filtre : null, « r » (retards) ou classe 0 à 2, membre, neuf : à animer }
const ptDuree = n => n < 60 ? n + "\u00a0min" : Math.floor(n / 60) + "\u00a0h" + (n % 60 ? "\u00a0" + String(n % 60).padStart(2, "0") : "");   // « 2 h 06 » : une durée ne se confond pas avec une heure d'arrivée
const ptInit = nom => String(nom || "?").trim().split(/\s+/).slice(0, 2).map(x => x.charAt(0)).join("").toUpperCase();
const poJuge = x => x.ecart !== null && x.ecart !== undefined;
const poClasse = x => x.justif_statut === "accepte" || x.ecart <= PO_FRANCHISE ? 0 : x.ecart <= PO_CRITIQUE ? 1 : 2;   // un retard justifié est neutralisé
const poIndice = l => l.length ? l.filter(x => !poClasse(x)).length / l.length * 100 : null;
const poPct = (n, d) => n.toFixed(d === undefined ? 1 : d).replace(".", ",").replace(",0", "");
async function poLire(vue, date) {
    if (vue === "mois") { const [a, m] = date.split("-").map(Number); return (await ptApi("/mois/" + a + "/" + m)).lignes.filter(poJuge); }
    const d = await ptApi("/jour?jour=" + date); return d.membres.filter(poJuge).map(m => ({ ...m.pointages.find(p => p.debut && !p.annule), membre_id: m.id, nom: m.nom, ecart: m.ecart }));
}
function poDecal(vue, date, n) { const x = new Date(date + "T12:00:00"); if (vue === "mois") x.setMonth(x.getMonth() + n, 1); else do x.setDate(x.getDate() + n); while (x.getDay() % 6 === 0); return agISO(x); }
function poOuvrir(vue, date) {
    ckFaire(async () => {
        const v = vue || "mois", d = date || agISO(new Date()), l = await poLire(v, d); let avant = null;
        try { avant = poIndice(await poLire(v, poDecal(v, d, -1))); } catch (e) {}
        po = { vue: v, date: d, l, avant, filtre: null, membre: null, neuf: true }; poRendre();
    });
}
function poAnneau(parts) {   // parts en %, dans l'ordre vert, orange, rouge, à partir de midi
    const R = 88, T = 2 * Math.PI * R, v = parts.map((n, i) => [n, PO_CL[i]]).filter(x => x[0]), trou = v.length > 1 ? 4 : 0; let d = 0;
    return '<svg viewBox="0 0 200 200" aria-hidden="true"><circle class="po-piste" cx="100" cy="100" r="' + R + '"/>' + v.map(([n, c]) => { const L = T * n / 100, h = '<circle class="po-a ' + c + '" cx="100" cy="100" r="' + R + '" stroke-dasharray="' + Math.max(1.5, L - trou).toFixed(2) + " " + T.toFixed(2) + '" stroke-dashoffset="' + (-d - trou / 2).toFixed(2) + '"/>'; d += L; return h; }).join("") + '</svg>';
}
const poAlle = (id, vue, date) => rsApres(() => { if (vue) { poOuvrir(vue, date); return; } po.membre = id; poRendre(); });
const poRetour = () => { const c = ckEl("ck-modal"); if (!po || !po.membre || !c || !c.querySelector(".po")) return false; po.membre = null; navPoserCouche(); poRendre(); return true; };
const poFiltrer = f => { po.filtre = po.filtre === f ? null : f; poRendre(); if (po.filtre !== null) { const c = ckEl("ck-modal").querySelector(".ck-corps"), b = c.querySelector(".po-bande"); c.scrollTo({ top: c.scrollTop + b.getBoundingClientRect().top - c.getBoundingClientRect().top - 8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } };
function poJours() {   // jours de semaine du mois affiché
    const [a, m] = po.date.split("-").map(Number), l = []; for (let j = 1; j <= new Date(a, m, 0).getDate(); j++) { const x = new Date(a, m - 1, j, 12); if (x.getDay() % 6) l.push({ iso: agISO(x), j, s: x.getDay() }); } return l;
}
function poParJour(l) {   // retards de chaque jour, une colonne par jour ; un trait vert quand tout le monde est à l'heure
    const J = poJours().map(d => { const x = l.filter(y => y.jour === d.iso); return { ...d, n: x.length, mod: x.filter(y => poClasse(y) === 1).length, crit: x.filter(y => poClasse(y) === 2).length }; }), max = Math.max(2, ...J.map(d => d.mod + d.crit)), h = n => n / max * 52;
    const tot = J.reduce((t, d) => t + d.mod + d.crit, 0), sem = [1, 2, 3, 4, 5].map(k => [k, J.filter(d => d.s === k).reduce((t, d) => t + d.mod + d.crit, 0)]).sort((x, y) => y[1] - x[1]), pire = J.reduce((x, d) => d.mod + d.crit > x.mod + x.crit ? d : x, J[0]);
    const mot = !tot ? "Aucun retard ce mois-ci." : sem[0][1] >= 3 && sem[0][1] / tot >= .4 && sem[0][1] > sem[1][1] ? "Le " + ["lundi", "mardi", "mercredi", "jeudi", "vendredi"][sem[0][0] - 1] + " concentre " + sem[0][1] + " retards sur " + tot + "." : ckS(tot, "retard") + " sur " + l.length + " arrivées.";
    return '<div class="po-carte"><div class="pt-tete"><b>Retards par jour</b><small>' + (pire.mod + pire.crit > 1 ? "Maximum " + (pire.mod + pire.crit) + ", le " + pire.j : "") + '</small></div><div class="po-jours">' + J.map(d => { const n = d.mod + d.crit; return '<button type="button"' + (d.n ? ' onclick="poOuvrir(\'jour\',\'' + d.iso + '\')"' : " disabled") + ' title="' + ptMaj1(ptJour(d.iso)) + " : " + (d.n ? n ? ckS(n, "retard") : "tous à l'heure" : "aucune arrivée") + '" aria-label="' + ptMaj1(ptJour(d.iso)) + " : " + (d.n ? n ? ckS(n, "retard") : "tous à l'heure" : "aucune arrivée") + '"><span>' + (d.crit ? '<i class="crit" style="height:' + h(d.crit) + 'px"></i>' : "") + (d.mod ? '<i class="mod" style="height:' + h(d.mod) + 'px"></i>' : "") + (d.n && !n ? '<i class="ok" style="height:4px"></i>' : "") + '</span><small>' + (d.s === 1 ? d.j : "") + '</small></button>'; }).join("") + '</div><p>' + mot + '</p></div>';
}
function poAnimer(ind) {   // le chiffre monte avec l'anneau
    const z = ckEl("po-ind"); if (!z || matchMedia("(prefers-reduced-motion: reduce)").matches) return; const t0 = performance.now();
    (function f(t) { const k = Math.max(0, Math.min(1, (t - t0) / 900)), e = 1 - Math.pow(1 - k, 3); if (!z.isConnected) return; z.textContent = k < 1 ? poPct(Math.floor(ind * e * 10) / 10) : poPct(ind); if (k < 1) requestAnimationFrame(f); })(t0);
}
function poRendre() {
    if (po.membre) { poFiche(); return; }
    const mois = po.vue === "mois", dt = new Date(po.date + "T12:00:00"), auj = agISO(new Date()), fin = mois ? po.date.slice(0, 7) >= auj.slice(0, 7) : po.date >= auj, l = po.l, nb = [0, 1, 2].map(k => l.filter(x => poClasse(x) === k).length), part = nb.map(n => l.length ? n / l.length * 100 : 0);
    const ent = part.map(Math.floor); part.map((n, k) => [n - ent[k], k]).sort((a, b) => b[0] - a[0]).slice(0, l.length ? 100 - ent[0] - ent[1] - ent[2] : 0).forEach(x => ent[x[1]]++);   // arrondis dont la somme fait 100
    const ind = poIndice(l), ec = ind !== null && po.avant !== null ? Math.round((ind - po.avant) * 10) / 10 : null, prec = mois ? new Date(poDecal("mois", po.date, -1) + "T12:00:00").toLocaleDateString("fr-FR", { month: "long" }) : ptJour(poDecal("jour", po.date, -1), { weekday: "long" });
    const o = {}; l.forEach(x => { const m = o[x.membre_id] = o[x.membre_id] || { id: x.membre_id, nom: x.nom, j: 0, n: 0, min: 0, val: 0, sans: 0, debut: x.debut, c: [0, 0, 0], l: [] }, k = poClasse(x); m.j++; m.c[k]++; m.l.push(x); if (k) { m.n++; m.min += x.ecart; m.val += x.justif_statut === "a_valider"; m.sans += !x.justif_statut; } });
    const f = po.filtre, S = Object.values(o).filter(m => f === null || (f === "r" ? m.n : f ? m.c[f] : !m.n)).sort((a, b) => b.min - a.min || a.nom.localeCompare(b.nom, "fr"));
    const ton = m => m.c[2] ? "crit" : m.c[1] ? "mod" : "ok", rouge = m => mois ? m.min >= PO_ROUGE : m.c[2] > 0;   // la pastille suit le retard le plus fort, comme les cases ; la bannière rouge signale l'urgence
    const act = m => m.val ? '<span class="po-just po-val">À valider</span>' : m.sans ? '<span class="po-just">Justifier</span>' : '<span class="po-pc ' + (m.n ? "" : "ok") + '">' + (mois ? poPct((m.j - m.n) / m.j * 100, 0) + "\u00a0%" : m.n ? "Refusé" : "À l'heure") + '</span>';
    const detail = m => mois ? (m.n ? ckS(m.n, "retard") + " / " + m.j + " j • " + ptDuree(m.min) : m.j + " / " + m.j + " j • À l'heure") : "Arrivée à " + ptHm(m.debut) + (m.n ? " • " + ptDuree(m.min) : "");
    const fil = m => mois ? '<em aria-hidden="true">' + m.l.slice().sort((a, b) => a.jour < b.jour ? -1 : 1).slice(-16).map(x => '<u class="' + PO_CL[poClasse(x)] + '"></u>').join("") + '</em>' : "";
    const tuile = (t, k) => '<button type="button" aria-pressed="' + (f === k) + '" onclick="poFiltrer(' + k + ')"><small>' + t[0] + '</small><b>' + ent[k] + '\u00a0%</b><i class="' + PO_CL[k] + '"><u style="width:' + part[k] + '%"></u></i><small>' + t[1] + '</small></button>';
    const haut = ckEl("ck-modal") && ckEl("ck-modal").querySelector(".po") ? ckEl("ck-modal").querySelector(".ck-corps").scrollTop : 0, neuf = po.neuf; po.neuf = false;
    ckModal("Ponctualité & Retards", '<div class="po' + (neuf ? " po-neuf" : "") + '"><div class="po-haut"><div class="ag-nav pt-nav"><button type="button" aria-label="Période précédente" onclick="poOuvrir(\'' + po.vue + "','" + poDecal(po.vue, po.date, -1) + '\')">' + ptIco('<path d="m14.5 6-6 6 6 6"/>') + '</button><b>' + (mois ? ptMaj1(dt.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })) : ptMaj1(ptJour(po.date))) + '</b><button type="button" aria-label="Période suivante"' + (fin ? " disabled" : "") + ' onclick="poOuvrir(\'' + po.vue + "','" + poDecal(po.vue, po.date, 1) + '\')">' + ptIco('<path d="m9.5 6 6 6-6 6"/>') + '</button></div>' +
        '<div class="po-vue">' + [["jour", "Jour"], ["mois", "Mois"]].map(v => '<button type="button" aria-pressed="' + (po.vue === v[0]) + '" onclick="poOuvrir(\'' + v[0] + "'" + ",'" + (v[0] === "jour" && mois && l.length ? l.reduce((d, x) => x.jour > d ? x.jour : d, "") : po.date) + "'" + ')">' + v[1] + '</button>').join("") + '</div></div>' +
        (l.length ? '<div class="po-anneau">' + poAnneau(part) + '<div><b><q id="po-ind">' + poPct(ind) + '</q><span>\u00a0%</span></b><small>Indice de ponctualité</small>' + (ec === null ? "" : '<em class="' + (ec < 0 ? "crit" : "ok") + '">' + (ec ? (ec > 0 ? "▲ +" : "▼ −") + poPct(Math.abs(ec)) + " pt" : "Stable") + ' <span>vs ' + prec + '</span></em>') + '<u>' + nb[0] + " à l'heure sur " + ckS(l.length, "arrivée") + '</u></div></div>' +
            '<div class="po-tuiles">' + tuile(["À l'heure", "0 à " + PO_FRANCHISE + " min"], 0) + tuile(["Modéré", (PO_FRANCHISE + 1) + " à " + PO_CRITIQUE + " min"], 1) + tuile(["Critique", "Plus de " + PO_CRITIQUE + " min"], 2) + '</div>' + (mois ? poParJour(l) : "") +
            '<div class="po-bande"><span>' + (f === null ? "Salariés • " + (mois ? "cumul du mois" : "arrivées du jour") : (f === "r" ? "En retard" : f ? ["", "Retard modéré", "Retard critique"][f] : "Toujours à l'heure") + " • " + S.length + " sur " + Object.keys(o).length) + '</span>' + (f === null ? '<button type="button" aria-label="N\'afficher que les salariés en retard" onclick="poFiltrer(\'r\')">' + ptIco(PO_ENT, 20) + '</button>' : '<button type="button" class="po-tout" onclick="poFiltrer(null)">Tout afficher</button>') + '</div>' +
            '<div class="po-liste">' + (S.length ? S.map(m => '<button type="button"' + (rouge(m) ? ' class="po-rouge"' : "") + ' onclick="poAlle(\'' + m.id + '\')"><s class="' + ton(m) + '" aria-hidden="true">' + tEsc(ptInit(m.nom)) + '</s><span><b>' + tEsc(m.nom) + '</b><small>' + detail(m) + '</small>' + fil(m) + '</span>' + act(m) + '</button>').join("") : '<div class="vide">Personne dans cette catégorie.</div>') + '</div>' +
            '<p class="po-pied">Franchise de ' + PO_FRANCHISE + ' min. Un retard justifié ne compte plus. Bannière rouge : ' + (mois ? ptDuree(PO_ROUGE) + " de retard ou plus dans le mois. Petits traits : les 16 derniers jours pointés." : "plus de " + PO_CRITIQUE + " min de retard.") + '</p>' : '<div class="vide">Aucune arrivée à analyser ' + (mois ? "ce mois-ci" : "ce jour-là") + '.</div>') + '</div>');
    if (neuf) { if (ind !== null) poAnimer(ind); } else ckEl("ck-modal").querySelector(".ck-corps").scrollTop = po.haut || haut; po.haut = 0;
}
function poFiche() {
    const l = po.l.filter(x => x.membre_id === po.membre), r = l.filter(x => x.ecart > PO_FRANCHISE), nom = (l[0] || {}).nom || "", c = ckEl("ck-modal"), mois = po.vue === "mois", comptes = l.filter(x => poClasse(x)), just = r.length - comptes.length; if (!po.haut && c && c.querySelector(".po-liste")) po.haut = c.querySelector(".ck-corps").scrollTop;
    const carte = x => { const st = x.justif_statut, b = (t, ok, c) => '<button type="button" class="' + c + '" onclick="poRepondre(\'' + x.id + "'," + ok + ')">' + t + '</button>'; return '<div class="ck-sec po-r"><div class="pt-tete"><b>' + ptMaj1(ptJour(x.jour, { weekday: "long", day: "numeric", month: "long" })) + '</b><span class="po-et ' + (st === "accepte" ? "ok" : PO_CL[x.ecart > PO_CRITIQUE ? 2 : 1]) + '">' + ptDuree(x.ecart) + '</span></div><small>Arrivée à ' + ptHm(x.debut) + (x.lieu_libelle ? " • " + tEsc(x.lieu_libelle) : "") + '</small>' +
        (x.justif ? '<p>« ' + tEsc(x.justif) + ' »</p>' : "") + (st === "accepte" ? '<small class="po-ok">Justifié : ne compte plus dans la ponctualité</small>' : st === "refuse" ? '<small>Justification refusée</small>' : "") +
        (st === "a_valider" ? '<div class="po-act">' + b("Accepter", true, "btn-primary") + b("Refuser", false, "pt-go2") + '</div>' : st === "accepte" ? "" : '<div class="po-act"><input type="text" id="po-m-' + x.id + '" maxlength="200" aria-label="Motif du retard" placeholder="Motif, ex. route barrée">' + b("Justifier", true, "btn-primary") + '</div>') + '</div>'; };
    const J = mois ? poJours() : [], cal = !mois ? "" : '<div class="po-carte"><div class="po-cal"><small>L</small><small>M</small><small>M</small><small>J</small><small>V</small>' + "<span></span>".repeat(J.length ? J[0].s - 1 : 0) + J.map(d => { const x = l.find(y => y.jour === d.iso), k = x ? poClasse(x) : -1; return '<span class="' + (x ? PO_CL[k] : "vide-j") + '"><b>' + d.j + '</b><small>' + (!x ? "" : x.justif_statut === "accepte" ? "justifié" : x.ecart > PO_FRANCHISE ? "+" + ptDuree(x.ecart) : "à l'heure") + '</small></span>'; }).join("") + '</div></div>';
    ckModal(nom, '<div class="po"><button type="button" class="chip-btn po-ret" onclick="po.membre=null;poRendre()">Retour à la ponctualité</button>' +
        '<div class="po-tuiles po-res"><div><small>À l\'heure</small><b>' + poPct(poIndice(l) || 0, 0) + '\u00a0%</b></div><div><small>' + (comptes.length > 1 ? "Retards" : "Retard") + '</small><b>' + comptes.length + '</b></div><div><small>Cumul</small><b>' + ptDuree(comptes.reduce((t, x) => t + x.ecart, 0)) + '</b></div></div>' + cal +
        (r.length ? r.slice().reverse().map(carte).join("") + '<p class="hint-line">' + (just ? ckS(just, "retard") + (just > 1 ? " justifiés ne comptent" : " justifié ne compte") + " plus. " : "") + 'Le salarié voit le motif et votre réponse. N\'écrivez aucune information de santé. Les heures pointées et la paie ne changent pas.</p>' : '<div class="vide">Toujours à l\'heure sur la période.</div>') + '</div>');
}
function poRepondre(id, accepter) {
    const i = ckEl("po-m-" + id), motif = i ? i.value.trim() : null; if (i && motif.length < 3) { toast("Indiquez le motif du retard."); i.focus(); return; }
    ckFaire(async () => { const r = await ptApi("/" + id + "/justifier", "POST", { accepter, motif }), x = po.l.find(y => y.id === id); x.justif = r.justif; x.justif_statut = r.justif_statut; const y = ckEl("ck-modal").querySelector(".ck-corps").scrollTop; poRendre(); ckEl("ck-modal").querySelector(".ck-corps").scrollTop = y; toast(accepter ? "Retard justifié" : "Justification refusée"); });
}

/* ---------- Direction : le jour en direct ---------- */
/* Deux pastilles, « Départ 06h58 • Dépôt » et « Retour 16h31 • Chantier » : première prise de poste et dernière sortie du jour. Le retour reste vide tant que la personne travaille. */
const PT_TRAJET = { depot: "Dépôt", chantier: "Chantier" }, ptOu = x => PT_TRAJET[x] ? " • " + PT_TRAJET[x] : "";
function ptHeures(l, bureau) {
    const v = l.filter(p => p.debut && !p.annule), der = v[v.length - 1], fini = v.length && v.every(p => p.fin);
    return '<span class="pt-ad"><span class="' + (der ? "ok" : "") + '">' + (bureau ? "Arrivée" : "Départ") + ' <b>' + ptHm(der && v[0].debut) + '</b>' + ptOu(der && v[0].depart_lieu) + '</span><span class="' + (fini ? "fin" : v.some(p => p.oubli) ? "ko" : "") + '">' + (bureau ? "Sortie" : "Retour") + ' <b>' + (fini ? ptHm(der.fin) : v.some(p => p.oubli) ? "oublié" : "—") + '</b>' + ptOu(fini && der.retour_lieu) + '</span></span>';
}
const ptEquipe = m => m.couleur ? '<span class="pt-eq" style="--e:' + ivCouleur({ couleur: m.couleur }) + '"><i></i>' + tEsc(m.equipe ? "Équipe " + m.equipe : m.corps || "Sans équipe") + '</span>' : "";
function ptTeinteNotif(t) {   // « Équipe 2 : départ à 07h02 » reprend la couleur de l'équipe
    const n = (/^(.+?) : (?:départ|retour) à \d/.exec(t) || [])[1], m = n && acPt ? acPt.membres.find(x => (x.equipe ? "Équipe " + x.equipe : x.corps || x.nom) === n) : null, c = m ? m.couleur : /^Équipe \d+$/.test(n || "") ? "equipe:" + n.slice(7) : "";
    return c ? ' style="--e:' + ivCouleur({ couleur: c }) + '" data-eq="1"' : "";
}
const ptPuce = st => '<span class="pt-st ' + PT_ST[st][1] + '">' + PT_ST[st][0] + '</span>';
async function ptDirCharger(jour) {
    if (demoOn) return;
    try { ptJ = await ptApi("/jour" + (jour ? "?jour=" + jour : "")); } catch (e) { const z = ckEl("pt-dir"); if (z && !ptJ) z.innerHTML = '<h3>Pointage</h3><div class="vide">' + tEsc(e.message) + '</div>'; return; }
    ptDirRendre(); if (ptJ.jour === ptJ.aujourdhui && typeof acSite === "function") { acPt = ptJ; acMaj(); acSite(); }
}
function ptDirRendre() {
    const d = ptJ, auj = d.jour === d.aujourdhui, nb = s => d.membres.filter(m => s.includes(m.statut)).length, rang = { manquant: 0, oubli: 1, en_poste: 2, en_pause: 3, attendu: 4, sorti: 5 };
    const compte = [["En poste", nb(["en_poste"]), "ok"], ["En pause", nb(["en_pause"]), "moyen"], ["Sortis", nb(["sorti"]), ""], ["Manquants", nb(["manquant", "oubli"]), nb(["manquant", "oubli"]) ? "ko" : ""]].map(x => '<div class="' + x[2] + '"><b>' + x[1] + '</b><small>' + x[0] + '</small></div>').join("");
    const decal = n => { const x = new Date(d.jour + "T12:00:00"); x.setDate(x.getDate() + n); return agISO(x); };
    const ligne = m => { const v = m.pointages.filter(p => !p.annule && p.debut), der = v[v.length - 1]; return '<button type="button" class="pt-m" onclick="ptMembre(\'' + m.id + '\')"><span><b>' + tEsc(m.nom) + '</b><small>' + tEsc(der ? der.lieu_libelle : (m.regime === "bureau" ? "Bureau" : "Chantier") + " · " + m.debut_prevu) + (m.retard ? ' · <em>retard ' + ptDuree(m.retard) + '</em>' : "") + (m.jamais_connecte && m.statut === "manquant" ? " · lien jamais ouvert" : "") + '</small>' + ptEquipe(m) + (der ? ptHeures(v, m.regime === "bureau") : "") + '</span><span class="pt-md">' + ptPuce(m.statut) + (m.minutes ? '<b>' + ptH(m.minutes) + '</b>' : "") + '</span></button>'; };
    const z = ckEl("pt-dir");
    if (z) z.innerHTML = '<div class="pt-tete"><h3>Pointage</h3><div class="ag-nav pt-nav"><button type="button" aria-label="Jour précédent" onclick="ptDirCharger(\'' + decal(-1) + '\')">' + ptIco('<path d="m14.5 6-6 6 6 6"/>') + '</button><button type="button" class="ag-auj" onclick="ptDirCharger()">' + (auj ? "Aujourd'hui" : ptJour(d.jour)) + '</button><button type="button" aria-label="Jour suivant"' + (auj ? " disabled" : "") + ' onclick="ptDirCharger(\'' + decal(1) + '\')">' + ptIco('<path d="m9.5 6 6 6-6 6"/>') + '</button></div></div>' +
        (d.membres.length ? '<div class="pt-nb">' + compte + '</div>' + (d.a_completer.length ? '<div class="pt-alerte"><b>' + ckS(d.a_completer.length, "sortie") + ' à compléter</b>' + d.a_completer.slice(0, 5).map(p => '<button type="button" class="pt-lien" onclick="ptCorriger(\'' + p.membre_id + '\',\'' + p.jour + '\',\'' + p.id + '\')">' + tEsc(p.nom) + ", " + ptJour(p.jour) + '</button>').join("") + '</div>' : "") +
            '<div class="pt-liste">' + d.membres.slice().sort((a, b) => (rang[a.statut] ?? 6) - (rang[b.statut] ?? 6)).map(ligne).join("") + '</div>' : '<div class="vide">Ajoutez vos salariés : ils pointeront depuis leur lien personnel.</div>') +
        '<button type="button" class="pt-go2" onclick="po=null;poOuvrir()">Ponctualité et retards</button><button type="button" class="pt-go2" onclick="ptMois()">Heures du mois et exports</button>';
    const a = ckEl("pt-alertes");
    if (a && auj) {
        const vu = m => m.pointages.some(p => p.debut && !p.annule), l = d.membres.filter(m => ["manquant", "oubli"].includes(m.statut) || vu(m)).sort((x, y) => (rang[x.statut] ?? 6) - (rang[y.statut] ?? 6)); a.style.display = d.membres.length ? "" : "none";
        a.innerHTML = '<h3>Pointages du jour</h3><div class="pt-nb">' + compte + '</div>' + (l.length ? '<div class="pt-liste">' + l.map(m => '<div class="pt-m"><span><b>' + tEsc(m.nom) + '</b><small>' + (m.retard ? "<em>Retard " + ptDuree(m.retard) + "</em>" : vu(m) ? tEsc(m.pointages.filter(p => p.debut && !p.annule).pop().lieu_libelle) : "Prise de poste prévue à " + m.debut_prevu) + '</small>' + ptEquipe(m) + ptHeures(m.pointages, m.regime === "bureau") + '</span>' + (vu(m) ? ptPuce(m.statut) : '<button type="button" class="chip-btn" onclick="ptRappeler(\'' + m.id + '\')">Rappeler</button>') + '</div>').join("") + '</div>' : '<div class="hint-line">Aucun pointage pour le moment' + (d.ouvre ? "" : " (jour non travaillé)") + '.</div>');
    }
}
function ptRappeler(id) {
    const m = ptJ.membres.find(x => x.id === id); if (!confirm("Envoyer un rappel de pointage à " + m.nom + " ?")) return;
    ckFaire(async () => { await eqApi("/messages", "POST", { dest: "membre:" + id, texte: "Rappel : pensez à pointer votre prise de poste (prévue à " + m.debut_prevu + ")." }); toast("Rappel envoyé"); });
}
function ptMembre(id) {
    const m = ptJ.membres.find(x => x.id === id), l = m.pointages, dt = (a, b) => '<div class="ck-dt"><span>' + a + '</span><b>' + b + '</b></div>', fut = ptJ.jour > ptJ.aujourdhui;
    ckModal(m.nom, '<div class="pt-tete"><b>' + ptMaj1(ptJour(ptJ.jour, { weekday: "long", day: "numeric", month: "long" })) + '</b>' + ptPuce(m.statut) + '</div>' + l.map(p => p.lieu === "absence" ? '<div class="ck-sec"><h3>Absence prévue</h3><button type="button" class="chip-btn" onclick="ptAnnulerAbs(\'' + p.id + '\')">Retirer cette absence</button></div>' :
        '<div class="ck-sec' + (p.annule ? " pt-annule" : "") + '"><h3>' + tEsc(p.lieu_libelle) + (p.annule ? " (annulé)" : "") + '</h3>' + dt("Prise de poste", ptHm(p.debut) + ptOu(p.depart_lieu)) + (p.pause ? dt("Pause", ptHm(p.pause) + " à " + ptHm(p.reprise)) : "") + dt("Sortie", p.fin ? ptHm(p.fin) + ptOu(p.retour_lieu) : p.oubli ? "Oubliée" : "En cours") + (p.annule ? "" : dt("Temps net", ptH(p.minutes))) +
        (p.corrige ? '<p class="pt-note">' + (p.annule ? "Annulé" : p.saisi_direction ? "Saisi par la direction" : "Corrigé") + " le " + new Date(p.corrige_le).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " : " + tEsc(p.motif || "") + (p.avant ? "<br>Heures d'origine : " + [p.avant.debut, p.avant.pause, p.avant.reprise, p.avant.fin].map(ptHm).join(" · ") : "") + '</p>' : "") +
        (p.annule ? "" : '<button type="button" class="chip-btn" onclick="ptCorriger(\'' + id + '\',\'' + p.jour + '\',\'' + p.id + '\')">Corriger</button>') + '</div>').join("") + (l.length ? "" : '<div class="vide">Aucun pointage ce jour-là.</div>') +
        '<button type="button" class="pt-go2" onclick="ptCorriger(\'' + id + '\',\'' + ptJ.jour + '\')">Régulariser un oubli</button><button type="button" class="pt-go2" onclick="ptAbsence(\'' + id + '\')">Noter une absence prévue</button>');
}
function ptCorriger(mid, jour, id) {
    const m = ptJ.membres.find(x => x.id === mid), p = id ? ptJ.a_completer.concat(...ptJ.membres.map(x => x.pointages)).find(x => x.id === id) : null, nom = m ? m.nom : p ? p.nom : "", bureau = m && m.regime === "bureau", lieu = p ? (p.projet_id || p.lieu) : bureau ? "bureau" : "";
    const h = (c, l, v) => '<label>' + l + '<input type="time" id="pt-' + c + '" value="' + (v || "") + '"></label>', opt = (v, l) => '<option value="' + tEsc(v) + '"' + (v === lieu ? " selected" : "") + '>' + tEsc(l) + '</option>', ch = ptJ.chantiers.slice(); if (p && p.projet_id && !ch.some(c => c.id === p.projet_id)) ch.push({ id: p.projet_id, nom: p.lieu_libelle });
    ckModal((p ? "Corriger : " : "Régulariser : ") + nom, '<div class="ck-champs"><label>Jour<input type="date" id="pt-j" value="' + jour + '" max="' + ptJ.aujourdhui + '"' + (p ? " disabled" : "") + '></label><label>Lieu<select id="pt-l"><option value="">Choisir</option>' + ch.map(c => opt(c.id, c.nom)).join("") + opt("bureau", "Bureau") + opt("rdv", "RDV client") + opt("depot", "Dépôt / atelier") + (p && p.lieu === "urgence" ? opt("urgence", p.lieu_libelle) : "") + '</select></label>' +
        '<div class="iv-deux">' + h("debut", "Prise de poste", p ? p.debut : bureau ? "08:00" : "07:00") + h("fin", "Sortie", p && p.fin) + '</div><div class="iv-deux">' + h("pause", "Début de pause", p && p.pause) + h("reprise", "Fin de pause", p && p.reprise) + '</div><label>Motif, visible par le salarié<input type="text" id="pt-motif" maxlength="200" placeholder="Ex. téléphone déchargé"></label></div>' +
        '<p class="hint-line">La correction est horodatée. Les heures pointées à l\'origine restent gardées.</p>' + (p ? '<button type="button" class="chip-btn iv-suppr" onclick="ptAnnuler(\'' + id + '\')">Annuler ce pointage</button>' : ""), '<button type="button" class="btn-primary" onclick="ptSaisir(\'' + mid + '\',' + (id ? "'" + id + "'" : "null") + ')">Enregistrer</button>');
}
function ptSaisir(mid, id) {
    const v = x => ckEl("pt-" + x).value || null, l = v("l"), ch = l && !["bureau", "rdv", "depot", "urgence"].includes(l);
    if (!l || !v("debut") || !v("motif") || v("motif").trim().length < 3) { toast("Lieu, heure de prise de poste et motif sont obligatoires."); return; }
    ckFaire(async () => { await ptApi("/saisie", "POST", { id, membre_id: mid, jour: v("j"), lieu: ch ? "chantier" : l, projet_id: ch ? l : null, debut: v("debut"), pause: v("pause"), reprise: v("reprise"), fin: v("fin"), motif: v("motif").trim() }); ckFermer(); toast("Pointage enregistré"); await ptDirCharger(ptJ.jour === ptJ.aujourdhui ? null : ptJ.jour); });
}
function ptAnnuler(id) { const motif = ckEl("pt-motif").value.trim(); if (motif.length < 3) { toast("Indiquez d'abord le motif."); return; } if (!confirm("Annuler ce pointage ? Il ne comptera plus dans les heures.")) return; ckFaire(async () => { await ptApi("/" + id + "/annuler", "POST", { motif }); ckFermer(); toast("Pointage annulé"); await ptDirCharger(ptJ.jour); }); }
function ptAnnulerAbs(id) { ckFaire(async () => { await ptApi("/" + id + "/annuler", "POST", { motif: "" }); ckFermer(); toast("Absence retirée"); await ptDirCharger(ptJ.jour); }); }
function ptAbsence(id) {
    const m = ptJ.membres.find(x => x.id === id);
    ckModal("Absence : " + m.nom, '<div class="ck-champs"><div class="iv-deux"><label>Du<input type="date" id="pt-du" value="' + ptJ.jour + '"></label><label>Au<input type="date" id="pt-au" value="' + ptJ.jour + '"></label></div></div><p class="hint-line">Seuls les jours ouvrés sont notés. Aucune alerte ne partira ces jours-là. Le motif de l\'absence n\'est pas demandé : il est personnel.</p>',
        '<button type="button" class="btn-primary" onclick="ckFaire(async()=>{const r=await ptApi(\'/absence\',\'POST\',{membre_id:\'' + id + '\',du:ckEl(\'pt-du\').value,au:ckEl(\'pt-au\').value});ckFermer();toast(ckS(r.jours,\'jour\')+\' d’absence\');await ptDirCharger(ptJ.jour);})">Enregistrer</button>');
}

/* ---------- Direction : le mois ---------- */
function ptMois(a, m) {
    const t = new Date((ptJ ? ptJ.jour : agISO(new Date())) + "T12:00:00"); if (!a) ptF = { s: "", c: "" };
    ckFaire(async () => { ptM = await ptApi("/mois/" + (a || t.getFullYear()) + "/" + (m || t.getMonth() + 1)); ptMoisRendre(); });
}
const ptMoisNom = () => ptMaj1(new Date(ptM.annee, ptM.mois - 1, 15).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }));
const ptLieuCle = x => x.projet_id || x.lieu || x.nom, ptFiltre = () => ptM.lignes.filter(l => (!ptF.s || l.membre_id === ptF.s) && (!ptF.c || l.lieu_libelle === ptF.c));
function ptMoisRendre() {
    const d = ptM, l = ptFiltre(), tot = l.reduce((s, x) => s + x.minutes, 0), va = n => { const x = new Date(d.annee, d.mois - 1 + n, 15); return x.getFullYear() + "," + (x.getMonth() + 1); }, futur = new Date(d.annee, d.mois, 1) > new Date();
    const opt = (v, t, c) => '<option value="' + tEsc(v) + '"' + (v === c ? " selected" : "") + '>' + tEsc(t) + '</option>', dt = (g, s, v) => '<div class="ck-dt"><span>' + tEsc(g) + (s ? '<small>' + s + '</small>' : "") + '</span><b>' + v + '</b></div>';
    const sal = d.salaries.filter(s => !ptF.s || s.membre_id === ptF.s), ch = {}; l.forEach(x => ch[x.lieu_libelle] = (ch[x.lieu_libelle] || 0) + x.minutes);
    const cout = n => { const c = d.chantiers.find(x => x.nom === n); return !ptF.s && c && c.cout !== null ? eur(c.cout) + " de main-d'œuvre" + (c.minutes_sans_cout ? " (coût horaire manquant pour " + ptH(c.minutes_sans_cout) + ")" : "") : ""; }, urg = n => { const m = l.filter(x => x.urgence && x.lieu_libelle === n).reduce((s, x) => s + x.minutes, 0); return m ? "dont " + ptH(m) + " en urgence" : ""; };
    ckModal("Heures du mois", '<div class="pt-tete"><b>' + ptMoisNom() + '</b><div class="ag-nav pt-nav"><button type="button" aria-label="Mois précédent" onclick="ptMois(' + va(-1) + ')">' + ptIco('<path d="m14.5 6-6 6 6 6"/>') + '</button><button type="button" aria-label="Mois suivant"' + (futur ? " disabled" : "") + ' onclick="ptMois(' + va(1) + ')">' + ptIco('<path d="m9.5 6 6 6-6 6"/>') + '</button></div></div>' +
        '<div class="ck-champs"><div class="iv-deux"><label>Salarié<select onchange="ptF.s=this.value;ptMoisRendre()">' + opt("", "Tous", ptF.s) + d.salaries.map(s => opt(s.membre_id, s.nom, ptF.s)).join("") + '</select></label><label>Chantier<select onchange="ptF.c=this.value;ptMoisRendre()">' + opt("", "Tous", ptF.c) + d.chantiers.map(c => opt(c.nom, c.nom, ptF.c)).join("") + '</select></label></div></div>' +
        (d.salaries.length ? '<div class="ck-sec"><h3>Total ' + ptH(tot) + '</h3>' + (ptF.c ? Object.entries(l.reduce((o, x) => (o[x.nom] = (o[x.nom] || 0) + x.minutes, o), {})).map(([n, v]) => dt(n, "", ptH(v))).join("") :
            sal.map(s => dt(s.nom, [ckS(s.jours, "jour"), s.supplementaires ? ptH(s.supplementaires) + " supplémentaires" : "", s.absences ? ckS(s.absences, "absence") : "", s.retards ? ckS(s.retards, "retard") + " de plus de 15 min" : "", s.a_completer ? "<em>" + ckS(s.a_completer, "sortie") + " à compléter</em>" : ""].filter(Boolean).join(" · "), ptH(s.minutes))).join("")) + '</div>' +
            '<div class="ck-sec"><h3>Par chantier</h3>' + Object.keys(ch).sort().map(n => dt(n, [urg(n), cout(n)].filter(Boolean).join(" · "), ptH(ch[n]))).join("") + '</div>' +
            '<details class="ck-sec"><summary>Tous les pointages (' + l.length + ')</summary>' + l.map(x => dt(ptMaj1(ptJour(x.jour)) + (ptF.s ? "" : ", " + x.nom), tEsc(x.lieu_libelle) + " · " + ptHm(x.debut) + " à " + (x.fin ? ptHm(x.fin) : "?") + (x.pause_minutes ? ", pause " + ptH(x.pause_minutes) : "") + (x.retard ? " · <em>retard " + ptDuree(x.retard) + "</em>" : "") + (x.corrige ? " · corrigé" : ""), x.oubli ? "À compléter" : ptH(x.minutes))).join("") + '</details>' +
            '<p class="hint-line">Heures supplémentaires : au-delà de 35 h par semaine, du lundi au dimanche. Une semaine à cheval compte dans le mois où elle se termine. Les majorations restent à calculer par votre comptable.</p>' : '<div class="vide">Aucun pointage ce mois-ci.</div>'),
        d.salaries.length ? '<div class="pt-exp"><button type="button" class="btn-primary" onclick="ptCsv()">Excel Paie (CSV)</button><button type="button" class="pt-go2" onclick="ptPdf()">Feuille d\'heures PDF</button></div>' : "");
}
function ptCsv() {   // une ligne par salarié, puis le détail des journées ; s'ouvre dans Excel
    const c = v => '"' + String(v == null ? "" : v).replace(/^([=+\-@\t])/, "'$1").replace(/"/g, '""') + '"', L = [], j = iso => iso.split("-").reverse().join("/"), l = ptFiltre();
    const s0 = ptM.salaries.filter(s => (!ptF.s || s.membre_id === ptF.s) && l.some(x => x.membre_id === s.membre_id) || !ptF.c && !ptF.s);
    L.push(["Récapitulatif paie", ptMoisNom()].map(c).join(";"), ["Salarié", "Poste", "Jours travaillés", "Heures normales", "Heures supplémentaires", "Total heures", "Pauses déduites (h)", "Absences (jours)", "Retards", "Sorties à compléter"].map(c).join(";"));
    s0.forEach(s => L.push([c(s.nom), c(s.corps), s.jours, ptDec(s.normales), ptDec(s.supplementaires), ptDec(s.minutes), ptDec(s.pauses), s.absences, s.retards, s.a_completer].join(";")));
    L.push("", [c("Semaines"), c("Du lundi"), c("Total heures"), c("Dont supplémentaires")].join(";")); s0.forEach(s => s.semaines.forEach(w => L.push([c(s.nom), c(j(w.lundi)), ptDec(w.minutes), ptDec(w.supplementaires)].join(";"))));
    L.push("", ["Salarié", "Date", "Chantier ou lieu", "Prise de poste", "Début pause", "Fin pause", "Sortie", "Pause (h)", "Heures nettes", "Retard (min)", "Urgence", "Correction de la direction"].map(c).join(";"));
    l.forEach(x => L.push([c(x.nom), c(j(x.jour)), c(x.lieu_libelle), c(x.debut), c(x.pause), c(x.reprise), c(x.oubli ? "à compléter" : x.fin), ptDec(x.pause_minutes), ptDec(x.minutes), x.retard, c(x.urgence ? "Oui" : ""), c(x.corrige ? x.motif : "")].join(";")));
    const ch = {}; l.forEach(x => ch[x.lieu_libelle] = (ch[x.lieu_libelle] || 0) + x.minutes);
    L.push("", ["Chantier ou lieu", "Heures nettes"].map(c).join(";")); Object.keys(ch).sort().forEach(n => L.push([c(n), ptDec(ch[n])].join(";")));
    const u = URL.createObjectURL(new Blob(["\ufeff" + L.join("\r\n")], { type: "text/csv;charset=utf-8" })), a = document.createElement("a"); a.href = u; a.download = "Heures_" + ptM.annee + "-" + String(ptM.mois).padStart(2, "0") + ".csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}
async function ptPdf() {   // une feuille par salarié, à signer par les deux parties
    if (typeof company === "undefined" || !company) try { await loadCompany(); } catch (e) {}
    if (!window.jspdf) { toast("PDF indisponible hors ligne : réessayez avec du réseau."); return; }
    const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: "mm", format: "a4" }), soc = company || {}, M = 14, W = 210, CW = W - 2 * M, l = ptFiltre(), n = s => String(s == null ? "" : s).replace(/[\u202f\u00a0]/g, " ").replace(/’/g, "'").replace(/Œ/g, "OE").replace(/œ/g, "oe");
    const f = (t, g, c) => { doc.setFont("helvetica", g ? "bold" : "normal"); doc.setFontSize(t); doc.setTextColor(...(c || [16, 23, 27])); }, GRIS = [84, 99, 107], sal = ptM.salaries.filter(s => l.some(x => x.membre_id === s.membre_id));
    if (!sal.length) { toast("Aucune heure à imprimer."); return; }
    doc.setProperties({ title: "Feuilles d'heures " + ptMoisNom(), author: soc.nom || "", creator: soc.nom || "" });
    const X = [M, M + 22, M + 84, M + 101, M + 118, M + 135, M + 152, W - M], TT = ["Date", "Chantier ou lieu", "Prise", "Pause", "Reprise", "Sortie", "Net"];
    sal.forEach((s, k) => {
        if (k) doc.addPage(); let y = 16; const L = l.filter(x => x.membre_id === s.membre_id), corr = L.filter(x => x.corrige);
        const tete = () => { y = 16; f(13, 1); doc.text(n(soc.nom || "Entreprise"), M, y); f(9.5, 0, GRIS); const c = [soc.adresse, soc.siret ? "SIRET " + soc.siret : ""].filter(Boolean).join(" - "); if (c) doc.text(n(c), M, y + 5, { maxWidth: 105 }); f(15, 1); doc.text("Feuille d'heures", W - M, y, { align: "right" }); f(11, 0, GRIS); doc.text(n(ptMoisNom()), W - M, y + 6, { align: "right" }); y += 17; f(12, 1); doc.text(n(s.nom), M, y); f(10, 0, GRIS); if (s.corps) doc.text(n(s.corps), W - M, y, { align: "right" }); y += 5; };
        const entete = () => { doc.setFillColor(232, 236, 238); doc.rect(M, y, CW, 7, "F"); f(9.5, 1); TT.forEach((t, i) => i < 2 ? doc.text(t, X[i] + 1.5, y + 4.8) : doc.text(t, X[i + 1] - 2, y + 4.8, { align: "right" })); y += 7; };
        const place = h => { if (y + h > 280) { doc.addPage(); tete(); return true; } return false; };
        tete(); entete();
        L.forEach(x => {
            if (place(6)) entete(); f(9.5); const d = new Date(x.jour + "T12:00:00"); doc.text(n(d.toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit" })), X[0] + 1.5, y + 4.2);
            let t = n(x.lieu_libelle); while (doc.getTextWidth(t) > 58) t = t.slice(0, -2); doc.text(t === n(x.lieu_libelle) ? t : t.trim() + "…", X[1] + 1.5, y + 4.2); [x.debut, x.pause, x.reprise, x.fin].forEach((h, i) => doc.text(h ? ptHm(h) : "-", X[i + 3] - 2, y + 4.2, { align: "right" })); f(9.5, 1); doc.text((x.corrige ? "* " : "") + (x.oubli ? "?" : ptH(x.minutes)), X[7] - 2, y + 4.2, { align: "right" }); y += 6; doc.setDrawColor(205, 212, 216); doc.setLineWidth(.15); doc.line(M, y, W - M, y);
        });
        const tot = L.reduce((a, x) => a + x.minutes, 0), entier = !ptF.c, R = entier ? [["Heures normales", ptH(s.normales)], ["Heures supplémentaires (au-delà de 35 h par semaine)", ptH(s.supplementaires)], ["Pauses déduites", ptH(s.pauses)], ["Jours travaillés", String(s.jours)], ["Absences (jours ouvrés)", String(s.absences)]] : [];
        place(14 + R.length * 5.5); y += 6; f(11.5, 1); doc.text("Total du mois" + (entier ? "" : " sur ce chantier"), M, y); doc.text(ptH(tot), W - M, y, { align: "right" }); y += 6; R.forEach(r => { f(10); doc.text(r[0], M, y); doc.text(r[1], W - M, y, { align: "right" }); y += 5.5; });
        const ch = {}; L.forEach(x => ch[x.lieu_libelle] = (ch[x.lieu_libelle] || 0) + x.minutes); const C = Object.keys(ch).sort(); place(12); y += 4; f(11, 1); doc.text("Répartition par chantier", M, y); y += 6;
        C.forEach(c => { place(6); f(10); doc.text(n(c), M, y, { maxWidth: 140 }); doc.text(ptH(ch[c]), W - M, y, { align: "right" }); y += 5.5; });
        if (corr.length) { place(10); y += 3; f(9, 1); doc.text("* Corrections de la direction", M, y); y += 4.5; corr.forEach(x => { f(9, 0, GRIS); const t = doc.splitTextToSize(n(ptJour(x.jour, { day: "2-digit", month: "2-digit" }) + " : " + x.motif + (x.avant ? " (pointé à l'origine : " + [x.avant.debut, x.avant.pause, x.avant.reprise, x.avant.fin].map(h => h ? ptHm(h) : "-").join(", ") + ")" : " (saisi par la direction)")), CW); place(t.length * 4 + 1); doc.text(t, M, y); y += t.length * 4 + .8; }); }
        place(42); y += 5; const b = (CW - 8) / 2; ["Le salarié", "L'employeur"].forEach((t, i) => { const x = M + i * (b + 8); doc.setDrawColor(130); doc.setLineWidth(.25); doc.rect(x, y, b, 30); f(10, 1); doc.text(t, x + 3, y + 5.5); f(9, 0, GRIS); doc.text("Date et signature", x + 3, y + 10.5); });
    });
    const N = doc.getNumberOfPages(); for (let i = 1; i <= N; i++) { doc.setPage(i); f(8.5, 0, GRIS); doc.text("Heures relevées par pointage, horodatées par le serveur (heure de Paris). Pauses déduites.", M, 290); doc.text("Page " + i + "/" + N, W - M, 290, { align: "right" }); }
    doc.save("Feuilles_heures_" + ptM.annee + "-" + String(ptM.mois).padStart(2, "0") + (ptF.s ? "_" + sal[0].nom.normalize("NFD").replace(/[^A-Za-z0-9]+/g, "_") : "") + ".pdf"); return doc;
}

/* ---------- Direction : fiche du salarié ---------- */
const ptOptRegime = v => PT_REGIMES.map(r => '<option value="' + r[0] + '"' + (r[0] === v ? " selected" : "") + '>' + r[1] + '</option>').join("");
function ptFiche(id) {
    const m = teamState.membres.find(x => x.id === id), i = (c, l, v, t, plus) => '<label>' + l + '<input type="' + (t || "text") + '" id="mf-' + c + '" value="' + tEsc(v == null ? "" : v) + '" ' + (plus || "") + '></label>';
    ckModal("Modifier : " + m.nom, '<div class="ck-champs">' + i("nom", "Prénom et nom", m.nom) + i("role", "Fonction", m.role) + i("tel", "Téléphone", m.tel, "tel") + i("email", "E-mail" + (m.a_un_acces ? " (identifiant de connexion, non modifiable)" : ""), m.email, "email", m.a_un_acces ? "disabled" : "") +
        '<label>Corps d\'état ou service<select id="mf-corps" onchange="teamAutreSaisir(this)"><option value="">Non précisé</option>' + teamOptGroupes() + '</select></label><label>Équipe<select id="mf-equipe"><option value="">Sans équipe</option>' + Array.from({ length: TEAM_NB }, (_, k) => '<option value="' + (k + 1) + '">Équipe ' + (k + 1) + '</option>').join("") + '</select></label>' +
        '<label>Régime horaire<select id="mf-regime">' + ptOptRegime(m.regime) + '</select></label><div class="iv-deux">' + i("sem", "Heures par semaine", m.heures_semaine || 35, "number", 'min="1" max="60" step="0.5" inputmode="decimal"') + i("cout", "Coût horaire (€)", m.cout_horaire, "number", 'min="0" max="500" step="0.01" inputmode="decimal" placeholder="Facultatif"') + '</div></div>' +
        '<p class="hint-line">Le coût horaire chargé reste visible de vous seul. Une fois rempli, les heures pointées entrent dans la marge réelle du chantier.</p>', '<button type="button" class="btn-primary" onclick="ptFicheEnregistrer(\'' + id + '\')">Enregistrer</button>');
    ckEl("mf-corps").value = m.corps || ""; ckEl("mf-equipe").value = m.equipe || "";
}
function ptFicheEnregistrer(id) {
    const v = c => ckEl("mf-" + c).value.trim() || null, nb = c => { const x = parseFloat(String(v(c) || "").replace(",", ".")); return isNaN(x) ? null : x; }; if (!v("nom")) { toast("Le nom est obligatoire."); return; }
    ckFaire(async () => { await eqApi("/membres/" + id, "PUT", { nom: v("nom"), role: v("role"), tel: v("tel"), email: v("email"), corps: v("corps"), equipe: v("equipe"), regime: v("regime"), heures_semaine: nb("sem"), cout_horaire: nb("cout") }); ckFermer(); toast("Fiche enregistrée"); await equipeCharger(); });
}
if (window._ouvDonnees && ckEl("ouv-pointage") && !ptD) ptOuvInit();
