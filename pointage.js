/* Pointage et suivi des heures.
   Salarié : bloc « Pointage du jour » en haut de son espace ; l'heure vient toujours du serveur, jamais du téléphone.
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
    const garde = ckEl("pt-lieu") && ptD && ptD.jour === d.jour && !ptD.courant ? ckEl("pt-lieu").value : null; ptD = d; ptRecu = performance.now(); ptOuvRendre();
    if (garde && ckEl("pt-lieu") && [...ckEl("pt-lieu").options].some(o => o.value === garde)) ckEl("pt-lieu").value = garde;
}
/* performance.now ne suit pas l'horloge du téléphone : la changer ne change pas le compteur */
const ptEcoule = () => ptD && ptD.statut === "en_poste" ? Math.floor((performance.now() - ptRecu) / 60000) : 0;
function ptTic() { if (!ptD || !ckEl("pt-net")) return; const n = ptEcoule(); ckEl("pt-net").textContent = ptH(ptD.minutes_jour + n).replace("h", "h ") + "m"; ckEl("pt-sem").textContent = ptH(ptD.minutes_semaine + n).replace("h", "h ") + "m"; }
function ptOuvRendre() {
    const z = ckEl("ouv-pointage"), d = ptD; if (d.regime === "aucun") { z.style.display = "none"; return; } z.style.display = "";
    const vus = d.pointages.filter(p => !p.annule), c = vus.find(p => p.id === d.courant), der = c || vus[vus.length - 1], bureau = d.regime === "bureau", fini = d.statut === "sorti" || d.statut === "oubli" || !der;
    const sortie = p => p.urgence ? "Fin d'intervention" : p.lieu === "rdv" ? "Fin de RDV" : p.lieu === "bureau" ? "Sortie de bureau" : p.lieu === "depot" ? "Sortie du dépôt" : "Sortie de chantier";
    const etape = (h, t, att) => '<li' + (h ? ' class="fait"' : "") + '><i>' + (h ? ptIco(PT_OK, 14) : "") + '</i><span>' + (h ? "<b>" + h + "</b> " : "") + t + (att ? '<small>' + att + '</small>' : "") + '</span></li>';
    const frise = p => '<ol class="pt-frise">' + etape(p.debut, "Prise de poste") + (p.pause || !p.fin ? etape(p.pause, "Prise de pause") + etape(p.reprise, "Reprise de poste") : "") + etape(p.fin, sortie(p), p.fin ? "" : p.oubli ? "Oubliée : la direction va compléter" : "En attente") + '</ol>' +
        (p.annule || p.corrige || p.saisi_direction ? '<p class="pt-note">' + (p.annule ? "Annulé" : p.saisi_direction ? "Saisi" : "Corrigé") + " par la direction : " + tEsc(p.motif || "") + '</p>' : "");
    const gros = (a, t) => '<button type="button" class="pt-go" onclick="ptPointer(\'' + a + '\')">' + ptIco(PT_HORLOGE) + t + '</button>', autre = (a, t) => '<button type="button" class="pt-go2" onclick="ptPointer(\'' + a + '\')">' + t + '</button>';
    const lieux = '<label class="pt-choix">' + (bureau ? "Où commencez-vous ?" : "Chantier du jour") + '<select id="pt-lieu">' + (bureau ? '<option value="bureau">Bureau</option><option value="rdv">RDV client</option>' : d.chantiers.some(x => x.prevu) ? "" : '<option value="">Choisir le chantier</option>') +
        d.chantiers.map(x => '<option value="' + tEsc(x.id) + '">' + tEsc(x.nom) + (x.prevu ? " (prévu)" : "") + '</option>').join("") + (bureau ? "" : '<option value="depot">Dépôt / atelier</option>') + '</select></label>';
    const action = !c ? lieux + gros("debut", vus.length ? "Nouvelle prise de poste" : "Prendre mon poste") : c.pause && !c.reprise ? gros("reprise", "Reprendre mon poste") + autre("sortie", sortie(c)) : c.reprise ? gros("sortie", "Pointer : " + sortie(c).toLowerCase()) : gros("pause", "Prendre ma pause") + autre("sortie", sortie(c));
    const alerte = d.statut === "manquant" ? "Vous n'avez pas encore pointé. Prise de poste prévue à " + d.debut_prevu + "." : d.retard ? "Prise de poste à " + ptHm((vus[0] || {}).debut) + " pour " + d.debut_prevu + " prévues." : "";
    z.innerHTML = '<div class="pt-tete"><h3>Pointage du jour</h3><span class="pt-badge' + (d.statut === "en_pause" ? " moyen" : d.statut === "manquant" ? " ko" : "") + '">' + (d.statut === "en_pause" ? "En pause" : (bureau ? "Bureau" : "Chantier") + " · " + d.debut_prevu) + '</span></div>' +
        '<div class="pt-carte"><div class="pt-haut"><div><b>' + tEsc(der ? (der.urgence ? "Urgence : " : "") + der.lieu_libelle : ptMaj1(ptJour(d.jour, { weekday: "long", day: "numeric", month: "long" }))) + '</b><small>' + tEsc(d.equipe) + '</small></div><div class="pt-cpt"><b id="pt-net"></b><small>Travaillé aujourd\'hui</small></div></div>' +
        (alerte ? '<p class="pt-alerte">' + alerte + '</p>' : "") + d.pointages.map((p, i) => (d.pointages.length > 1 ? '<div class="pt-lieu">' + tEsc(p.lieu_libelle) + '</div>' : "") + frise(p)).join("") + '</div>' +
        (d.oublis.filter(p => p.jour !== d.jour).map(p => '<p class="pt-alerte">Sortie oubliée ' + ptJour(p.jour, { weekday: "long", day: "numeric", month: "long" }) + ". Prévenez la direction de l'heure exacte." + '</p>').join("")) + action +
        '<div class="pt-carte pt-sem"><div><b>Semaine en cours : <span id="pt-sem"></span></b><small>Sur ' + String(d.contrat).replace(".", ",") + ' h, pauses déduites</small></div><div class="pt-barre"><i style="width:' + Math.min(100, d.minutes_semaine / d.contrat / 0.6) + '%"></i></div>' +
        '<details><summary>Détail par jour</summary>' + d.semaine.filter(x => x.minutes || new Date(x.jour + "T12:00:00").getDay() % 6).map(x => '<div class="ck-dt"><span>' + ptMaj1(ptJour(x.jour)) + '</span><b>' + (x.minutes ? ptH(x.minutes) : "—") + '</b></div>').join("") + '<button type="button" class="chip-btn" onclick="ptSignaler()">Signaler une erreur</button></details></div>';
    ptTic();
}
function ptPointer(action) {
    const c = ptD.pointages.find(p => p.id === ptD.courant), v = ckEl("pt-lieu") ? ckEl("pt-lieu").value : "";
    if (action === "debut" && !v) { toast("Choisissez votre chantier."); return; }
    if (action === "sortie" && c && !c.pause && ptD.minutes_jour >= 300 && !confirm("Aucune pause pointée. Terminer quand même ?")) return;
    const lieu = ["bureau", "rdv", "depot"].includes(v) ? v : "chantier";
    ckFaire(async () => { document.querySelectorAll("#ouv-pointage button").forEach(b => b.disabled = true); try { ptRecevoir(await ptApi("/ouvrier", "POST", { action, lieu, projet_id: action === "debut" && lieu === "chantier" ? v : null }, ouvJeton)); toast({ debut: "Prise de poste enregistrée", pause: "Bonne pause", reprise: "Reprise enregistrée", sortie: "Sortie enregistrée" }[action]); }
        catch (e) { ptOuvRendre(); throw e; } });
}
function ptSignaler() { const i = ckEl("ouv-texte"); i.value = "Erreur de pointage du " + ptJour(ptD.jour, { day: "numeric", month: "long" }) + " : "; i.scrollIntoView({ behavior: "smooth", block: "center" }); i.focus({ preventScroll: true }); }

/* ---------- Direction : horloge des retards, cadran arc-en-ciel du vert (à l'heure) au rouge ---------- */
const PT_TEINTES = [[0, 30, 158, 90], [.3, 150, 196, 60], [.5, 244, 200, 40], [.75, 240, 130, 40], [1, 214, 48, 38]];   // position, rouge, vert, bleu
const PT_TOUR_JOUR = 60, PT_TOUR_MOIS = 120;   // minutes à partir desquelles le rouge est plein : échelle fixe, un petit retard reste vert même s'il est le seul
function ptTeinte(x) {
    x = Math.max(0, Math.min(1, x)); const k = Math.max(1, PT_TEINTES.findIndex(c => c[0] >= x)), a = PT_TEINTES[k - 1], b = PT_TEINTES[k], r = (x - a[0]) / (b[0] - a[0]);
    return "rgb(" + [1, 2, 3].map(i => Math.round(a[i] + (b[i] - a[i]) * r)).join(",") + ")";
}
const ptDuree = n => n < 60 ? n + " min" : ptH(n);
const ptInit = nom => String(nom || "?").trim().split(/\s+/).slice(0, 2).map(x => x.charAt(0)).join("").toUpperCase();
/* l : [{ nom, minutes, detail, clic }] ; max : minutes du rouge plein ; heure : arrivée du plus en retard, pour la petite aiguille ; seuls : ne lister que les retards (la liste du jour montre déjà tout le monde) */
function ptHorloge(titre, l, max, heure, seuls) {
    l = l.slice().sort((a, b) => a.minutes - b.minutes || a.nom.localeCompare(b.nom, "fr"));
    const C = 160, R = 122, N = 90, pt = (x, r) => [C + r * Math.sin(2 * Math.PI * x), C - r * Math.cos(2 * Math.PI * x)].map(v => v.toFixed(1)).join(" "), trait = (x, r1, r2, c) => '<path class="' + c + '" d="M' + pt(x, r1) + "L" + pt(x, r2) + '"/>';
    const pos = n => Math.min(.92, n / max);   // un tour = max ; au-delà, la pastille s'arrête juste avant midi, réservé à ceux qui sont à l'heure
    let cadran = "", reperes = "";
    for (let i = 0; i < N; i++) cadran += '<path d="M' + pt(i / N, R) + "A" + R + " " + R + " 0 0 1 " + pt(Math.min(1, (i + 1.15) / N), R) + '" stroke="' + ptTeinte((i + .5) / N) + '"/>';
    for (let i = 0; i < 60; i++) reperes += trait(i / 60, i % 5 ? 103 : 98, 106, i % 5 ? "pt-hl-m" : "pt-hl-h");
    reperes += [0, 1, 2, 3].map(i => { const [x, y] = pt(i / 4, i % 2 ? 76 : 84).split(" "), n = max * i / 4; return '<text class="pt-hl-n" x="' + x + '" y="' + (+y + 5) + '">' + (n < 60 ? n : Math.floor(n / 60) + "h" + (n % 60 || "")) + '</text>'; }).join("");
    const g = []; l.forEach(m => { const x = pos(m.minutes), d = g[g.length - 1]; if (d && x - d.x < .045) d.m.push(m); else g.push({ x, m: [m] }); });   // trop proches pour deux pastilles : une seule, avec leur nombre
    const pastilles = g.map(z => { const [cx, cy] = pt(z.x, R).split(" "); return '<circle cx="' + cx + '" cy="' + cy + '" r="15" stroke="' + ptTeinte(z.m[z.m.length - 1].minutes / max) + '"/><text x="' + cx + '" y="' + (+cy + 4.5) + '">' + (z.m.length > 1 ? "×" + z.m.length : tEsc(ptInit(z.m[0].nom))) + '</text>'; }).join("");
    const pire = l.length ? l[l.length - 1].minutes : 0, h = heure ? heure.split(":").map(Number) : null;
    const aiguilles = (h ? trait((h[0] % 12 + h[1] / 60) / 12, -12, 46, "pt-hl-petite") : "") + '<g style="stroke:' + ptTeinte(pire / max) + '">' + trait(g.length ? g[g.length - 1].x : 0, -16, 66, "pt-hl-grande") + '</g><circle class="pt-hl-axe" cx="160" cy="160" r="6"/>';
    const nb = l.filter(m => m.minutes).length, tot = l.reduce((s, m) => s + m.minutes, 0);
    return '<h3>' + titre + '</h3><svg class="pt-hl" viewBox="0 0 320 320" aria-hidden="true"><circle class="pt-hl-fond" cx="160" cy="160" r="111"/><g fill="none" stroke-width="22">' + cadran + '</g>' + reperes + aiguilles + '<g class="pt-hl-p">' + pastilles + '</g></svg>' +
        '<div class="pt-hl-t"><b>' + (nb ? ptDuree(tot) : "Aucun retard") + '</b><small>' + (nb ? "de retard, " + nb + " sur " + l.length : ckS(l.length, "salarié") + " à l'heure") + " · tour complet : " + max / 60 + '\u00a0h</small></div>' +
        '<div class="pt-rts">' + l.filter(m => m.minutes || !seuls).map(m => '<button type="button" class="pt-rt" onclick="' + m.clic + '"><i style="background:' + ptTeinte(m.minutes / max) + '"></i><span><b>' + tEsc(m.nom) + '</b>' + (m.detail ? '<small>' + tEsc(m.detail) + '</small>' : "") + '</span><b>' + (m.minutes ? ptDuree(m.minutes) : "À l'heure") + '</b></button>').join("") + '</div>' +
        '<p class="hint-line">Un retard compte au-delà de 15 minutes après l\'heure prévue. Ce classement n\'est visible que de la direction.</p>';
}
function ptHorlogeMois(l) {
    const o = {}, vus = new Set(); l.forEach(x => { const m = o[x.membre_id] = o[x.membre_id] || { id: x.membre_id, nom: x.nom, minutes: 0, n: 0, j: 0 }, c = x.membre_id + x.jour; if (!vus.has(c)) { vus.add(c); m.j++; } m.minutes += x.retard || 0; m.n += x.retard > 0; });
    const v = Object.values(o); return v.length ? '<div class="ck-sec">' + ptHorloge("Retards du mois", v.map(m => ({ nom: m.nom, minutes: m.minutes, detail: (m.n ? ckS(m.n, "retard") + " sur " : "") + ckS(m.j, "jour") + (m.n ? "" : m.j > 1 ? " pointés" : " pointé"), clic: "ptF.s='" + m.id + "';ptMoisRendre()" })), PT_TOUR_MOIS) + '</div>' : "";
}

/* ---------- Direction : le jour en direct ---------- */
const ptPuce = st => '<span class="pt-st ' + PT_ST[st][1] + '">' + PT_ST[st][0] + '</span>';
async function ptDirCharger(jour) {
    if (demoOn) return;
    try { ptJ = await ptApi("/jour" + (jour ? "?jour=" + jour : "")); } catch (e) { const z = ckEl("pt-dir"); if (z && !ptJ) z.innerHTML = '<h3>Pointage</h3><div class="vide">' + tEsc(e.message) + '</div>'; return; }
    ptDirRendre();
}
function ptDirRendre() {
    const d = ptJ, auj = d.jour === d.aujourdhui, nb = s => d.membres.filter(m => s.includes(m.statut)).length, rang = { manquant: 0, oubli: 1, en_poste: 2, en_pause: 3, attendu: 4, sorti: 5 };
    const compte = [["En poste", nb(["en_poste"]), "ok"], ["En pause", nb(["en_pause"]), "moyen"], ["Sortis", nb(["sorti"]), ""], ["Manquants", nb(["manquant", "oubli"]), nb(["manquant", "oubli"]) ? "ko" : ""]].map(x => '<div class="' + x[2] + '"><b>' + x[1] + '</b><small>' + x[0] + '</small></div>').join("");
    const decal = n => { const x = new Date(d.jour + "T12:00:00"); x.setDate(x.getDate() + n); return agISO(x); };
    const ligne = m => { const v = m.pointages.filter(p => !p.annule && p.debut), der = v[v.length - 1]; return '<button type="button" class="pt-m" onclick="ptMembre(\'' + m.id + '\')"><span><b>' + tEsc(m.nom) + '</b><small>' + tEsc(der ? der.lieu_libelle + " · depuis " + ptHm(v[0].debut) : (m.regime === "bureau" ? "Bureau" : "Chantier") + " · " + m.debut_prevu) + (m.retard ? ' · <em>retard ' + ptDuree(m.retard) + '</em>' : "") + (m.jamais_connecte && m.statut === "manquant" ? " · lien jamais ouvert" : "") + '</small></span><span class="pt-md">' + ptPuce(m.statut) + (m.minutes ? '<b>' + ptH(m.minutes) + '</b>' : "") + '</span></button>'; };
    const z = ckEl("pt-dir"), pire = d.membres.reduce((a, m) => m.retard > a.retard ? m : a, { retard: 0 });
    if (z) z.innerHTML = '<div class="pt-tete"><h3>Pointage</h3><div class="ag-nav pt-nav"><button type="button" aria-label="Jour précédent" onclick="ptDirCharger(\'' + decal(-1) + '\')">' + ptIco('<path d="m14.5 6-6 6 6 6"/>') + '</button><button type="button" class="ag-auj" onclick="ptDirCharger()">' + (auj ? "Aujourd'hui" : ptJour(d.jour)) + '</button><button type="button" aria-label="Jour suivant"' + (auj ? " disabled" : "") + ' onclick="ptDirCharger(\'' + decal(1) + '\')">' + ptIco('<path d="m9.5 6 6 6-6 6"/>') + '</button></div></div>' +
        (d.membres.length ? '<div class="pt-nb">' + compte + '</div>' + (d.a_completer.length ? '<div class="pt-alerte"><b>' + ckS(d.a_completer.length, "sortie") + ' à compléter</b>' + d.a_completer.slice(0, 5).map(p => '<button type="button" class="pt-lien" onclick="ptCorriger(\'' + p.membre_id + '\',\'' + p.jour + '\',\'' + p.id + '\')">' + tEsc(p.nom) + ", " + ptJour(p.jour) + '</button>').join("") + '</div>' : "") +
            (pire.retard ? '<div class="pt-retards">' + ptHorloge("Retards du jour", d.membres.filter(m => m.pointages.some(p => p.debut && !p.annule)).map(m => ({ nom: m.nom, minutes: m.retard, detail: "Arrivée à " + ptHm(m.pointages.find(p => p.debut && !p.annule).debut) + " pour " + m.debut_prevu, clic: "ptMembre('" + m.id + "')" })), PT_TOUR_JOUR, pire.pointages.find(p => p.debut && !p.annule).debut, true) + '</div>' : "") +
            '<div class="pt-liste">' + d.membres.slice().sort((a, b) => (rang[a.statut] ?? 6) - (rang[b.statut] ?? 6)).map(ligne).join("") + '</div>' : '<div class="vide">Ajoutez vos salariés : ils pointeront depuis leur lien personnel.</div>') +
        '<button type="button" class="pt-go2" onclick="ptMois()">Heures, retards et exports du mois</button>';
    const a = ckEl("pt-alertes");
    if (a && auj) {
        const l = d.membres.filter(m => ["manquant", "oubli"].includes(m.statut) || m.retard); a.style.display = d.membres.length ? "" : "none";
        a.innerHTML = '<h3>Pointages du jour</h3><div class="pt-nb">' + compte + '</div>' + (l.length ? '<div class="pt-liste">' + l.map(m => '<div class="pt-m"><span><b>' + tEsc(m.nom) + '</b><small>' + (m.retard ? "Arrivé à " + ptHm(m.pointages[0].debut) + ", retard " + ptDuree(m.retard) : "Prise de poste prévue à " + m.debut_prevu) + '</small></span>' + (m.retard ? ptPuce(m.statut) : '<button type="button" class="chip-btn" onclick="ptRappeler(\'' + m.id + '\')">Rappeler</button>') + '</div>').join("") + '</div>' : '<div class="hint-line">Aucun oubli ni retard' + (d.ouvre ? "" : " (jour non travaillé)") + '.</div>');
    }
}
function ptRappeler(id) {
    const m = ptJ.membres.find(x => x.id === id); if (!confirm("Envoyer un rappel de pointage à " + m.nom + " ?")) return;
    ckFaire(async () => { await eqApi("/messages", "POST", { dest: "membre:" + id, texte: "Rappel : pensez à pointer votre prise de poste (prévue à " + m.debut_prevu + ")." }); toast("Rappel envoyé"); });
}
function ptMembre(id) {
    const m = ptJ.membres.find(x => x.id === id), l = m.pointages, dt = (a, b) => '<div class="ck-dt"><span>' + a + '</span><b>' + b + '</b></div>', fut = ptJ.jour > ptJ.aujourdhui;
    ckModal(m.nom, '<div class="pt-tete"><b>' + ptMaj1(ptJour(ptJ.jour, { weekday: "long", day: "numeric", month: "long" })) + '</b>' + ptPuce(m.statut) + '</div>' + l.map(p => p.lieu === "absence" ? '<div class="ck-sec"><h3>Absence prévue</h3><button type="button" class="chip-btn" onclick="ptAnnulerAbs(\'' + p.id + '\')">Retirer cette absence</button></div>' :
        '<div class="ck-sec' + (p.annule ? " pt-annule" : "") + '"><h3>' + tEsc(p.lieu_libelle) + (p.annule ? " (annulé)" : "") + '</h3>' + dt("Prise de poste", ptHm(p.debut)) + (p.pause ? dt("Pause", ptHm(p.pause) + " à " + ptHm(p.reprise)) : "") + dt("Sortie", p.fin ? ptHm(p.fin) : p.oubli ? "Oubliée" : "En cours") + (p.annule ? "" : dt("Temps net", ptH(p.minutes))) +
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
            sal.map(s => dt(s.nom, [ckS(s.jours, "jour"), s.supplementaires ? ptH(s.supplementaires) + " supplémentaires" : "", s.absences ? ckS(s.absences, "absence") : "", s.retards ? ckS(s.retards, "retard") : "", s.a_completer ? "<em>" + ckS(s.a_completer, "sortie") + " à compléter</em>" : ""].filter(Boolean).join(" · "), ptH(s.minutes))).join("")) + '</div>' +
            ptHorlogeMois(l) +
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
