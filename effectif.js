/* Effectif des équipes, chantier par chantier : une bannière dit d'un coup d'œil si l'équipe est au complet, renforcée, allégée ou en sous-effectif.
   Présents : ceux dont le dernier pointage du jour est sur ce chantier. Une équipe efficace compte 3 à 4 personnes ; la direction règle un autre nombre
   selon le planning et la quantité de travail (1 ou 2 : équipe allégée volontairement). */
const EF_CIBLE = [3, 4];
const EF = {   // rang d'affichage (le plus urgent d'abord), libellé, icône
    sous: [0, "Sous-effectif", '<path d="M12 4.500 21 19.500H3zM12 10v4.500M12 17v.2"/>'], allegee: [2, "Allégée", '<path d="M6 12h12"/>'], renforcee: [1, "Renforcée", '<path d="M12 6v12M6 12h12"/>'],
    attente: [3, "Attendue", PT_HORLOGE], complet: [4, "Au complet", PT_OK], hors: [5, "Non planifiée", '<path d="M5 5.500h14v14H5zM5 10h14M9 3.500v4M15 3.500v4"/>'], muet: [6, "Sans pointage", PT_HORLOGE] };
let efPlus = false, efVu = null;   // toutes les bannières de l'accueil dépliées, chantier affiché dans la fiche

(() => { const s = document.createElement("style"); s.textContent = `
.ef-b { --e:#8FA0A8; position:relative; box-sizing:border-box; display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:3px 10px; width:100%; min-height:58px; margin:0; padding:10px 13px 11px 17px; border:1px solid var(--c4-trait); border-radius:12px; background:linear-gradient(90deg, color-mix(in srgb, var(--e) 13%, var(--c4-surf)), var(--c4-surf) 70%); color:var(--c4-txt); font:inherit; text-align:left; cursor:pointer; overflow:hidden; transform-origin:0 50%; -webkit-tap-highlight-color:transparent; }
.ef-b::before { content:""; position:absolute; left:0; top:0; bottom:0; width:5px; background:var(--e); } .ef-b:focus-visible { outline:2px solid var(--c4-em-vif); outline-offset:2px; }
.ef-complet { --e:#34C77B; } .ef-renforcee { --e:#4C96FF; } .ef-allegee { --e:#E39A4E; } .ef-sous { --e:#F0564A; }
[data-terrain="clair"] .ef-complet { --e:#0A7A47; } [data-terrain="clair"] .ef-renforcee { --e:#1A66D0; } [data-terrain="clair"] .ef-allegee { --e:#9A5510; } [data-terrain="clair"] .ef-sous { --e:#C22A20; } [data-terrain="clair"] .ef-hors, [data-terrain="clair"] .ef-muet, [data-terrain="clair"] .ef-attente { --e:#5F6F78; }
.ef-b > b { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:1rem; font-weight:600; } .ef-n { justify-self:end; font-size:1.15rem; font-weight:700; line-height:1; color:var(--c4-txt); font-variant-numeric:tabular-nums; white-space:nowrap; } .ef-n small { font-size:.86rem; font-weight:500; color:var(--c4-txt2); }
.ef-e { display:inline-flex; align-items:center; gap:5px; font-size:.9rem; font-weight:700; color:var(--e); white-space:nowrap; } .ef-e svg { flex:none; stroke-width:2.4; } .ef-p { justify-self:end; display:flex; flex-wrap:wrap; justify-content:flex-end; gap:4px; max-width:130px; } .ef-p i { width:9px; height:9px; box-sizing:border-box; border-radius:50%; border:1.500px solid var(--e); } .ef-p i.p { background:var(--c4-txt2); border-color:var(--c4-txt2); } .ef-p i.r { background:var(--e); }
.ef-q { grid-column:1/-1; font-size:.88rem; line-height:1.35; color:var(--c4-txt2); overflow-wrap:anywhere; }
#ef-site { display:flex; flex-direction:column; gap:8px; margin:0 0 12px; } #ef-site:empty { display:none; } #ac-site:has(+ #ef-site:not(:empty)) { margin-bottom:8px; } .ef-tout { min-height:44px; border:0; background:transparent; color:var(--c4-em-txt); font:inherit; font-weight:600; cursor:pointer; }
.hm-ch, .projet-card { flex-wrap:wrap; } .hm-ch > .hm-ch-mid, .projet-card > .projet-info { flex:1 1 0; min-width:0; } .ef-z { flex:0 0 100%; min-width:0; } .ef-z:empty { display:none; } .ef-z .ef-b { min-height:46px; padding:8px 12px 9px 16px; } body #view-chantiers .projet-card > .ef-z:last-child { flex-shrink:1; }
.ef-gros { position:relative; padding:14px 16px 14px 20px; border:1px solid var(--c4-trait); border-radius:13px; background:color-mix(in srgb, var(--e) 13%, var(--c4-surf)); overflow:hidden; } .ef-gros::before { content:""; position:absolute; left:0; top:0; bottom:0; width:6px; background:var(--e); } .ef-gros .ef-e { font-size:1.2rem; } .ef-gros p { margin:4px 0 0; line-height:1.4; } .ef-gros .ef-p { justify-content:flex-start; width:fit-content; max-width:100%; margin-right:auto; margin-top:10px; gap:6px; } .ef-gros .ef-p i { width:13px; height:13px; }
.ef-g { display:flex; justify-content:space-between; gap:10px; margin:18px 0 2px; font-weight:600; color:var(--c4-em-txt); } .ef-l { display:flex; align-items:center; gap:10px; min-height:54px; padding:7px 0; border-bottom:1px solid var(--c4-trait); } .ef-l > span { flex:1; min-width:0; } .ef-l b { display:block; font-weight:600; overflow-wrap:anywhere; } .ef-l small { display:block; margin-top:1px; font-size:.88rem; color:var(--c4-txt2); } .ef-l.ko small { color:var(--c4-alerte); } .ef-l > i { flex:none; width:11px; height:11px; box-sizing:border-box; border-radius:50%; border:2px solid var(--c4-txt2); } .ef-l.la > i { background:#34C77B; border-color:#34C77B; } .ef-l.ko > i { border-color:var(--c4-alerte); }
.ef-l a, .ef-l button { flex:none; display:inline-flex; align-items:center; min-height:44px; box-sizing:border-box; padding:0 12px; border:1px solid var(--c4-trait2); border-radius:10px; background:transparent; color:var(--c4-txt); font:inherit; font-size:.9rem; font-weight:600; text-decoration:none; cursor:pointer; } .ef-l a { background:var(--c4-act); border-color:var(--c4-act); color:#FFFFFF; }
.ef-r { display:grid; grid-auto-flow:column; grid-auto-columns:minmax(0,1fr); grid-template-columns:minmax(0,1.6fr); gap:6px; margin:6px 0 12px; } .ef-r button { min-width:0; min-height:46px; padding:0 2px; border:1px solid var(--c4-trait2); border-radius:10px; background:transparent; color:var(--c4-txt); font:inherit; font-weight:600; white-space:nowrap; cursor:pointer; } .ef-r button[aria-pressed=true] { background:var(--c4-act); border-color:var(--c4-act); color:#FFFFFF; }
`; document.head.appendChild(s); })();

const efPoint = m => m.pointages.filter(p => !p.annule && p.debut).pop() || null;   // où il est, ou où il a fini sa journée
const efVise = (m, dest) => ivVise(m, dest) && (dest !== "tous" || m.regime === "chantier");   // « Toute l'équipe » ne fait pas attendre les bureaux sur le chantier
function efCalcul() {   // un état par chantier programmé ou occupé aujourd'hui
    if (typeof acPt === "undefined" || !acPt || !acIv || typeof demoOn !== "undefined" && demoOn) return [];
    const jour = acPt.jour, g = new Map(), de = (pid, nom) => { if (!g.has(pid)) g.set(pid, { pid, nom, iv: [] }); return g.get(pid); };
    acIv.filter(x => x.projet_id && ivTouche(x, jour, jour)).forEach(x => de(x.projet_id, x.chantier).iv.push(x));
    acPt.membres.forEach(m => { const p = efPoint(m); if (p && p.projet_id && m.regime === "chantier") de(p.projet_id, p.lieu_libelle); });
    return [...g.values()].map(c => {
        const ici = m => { const p = efPoint(m); return !!p && p.projet_id === c.pid; }, vises = acPt.membres.filter(m => c.iv.some(x => efVise(m, x.dest)));
        c.muets = vises.filter(m => m.jamais_connecte && !m.pointages.length);   // lien jamais ouvert : on ne peut pas dire qu'il manque
        c.prevus = vises.filter(m => !c.muets.includes(m) && (m.statut !== "repos" || ici(m))); c.la = c.prevus.filter(ici); c.renfort = acPt.membres.filter(m => ici(m) && !vises.includes(m) && m.regime === "chantier");
        c.manque = c.prevus.filter(m => !ici(m)); c.sans = c.manque.filter(m => !efPoint(m) && !["absent", "attendu"].includes(m.statut)); const att = c.manque.filter(m => m.statut === "attendu").length;
        c.n = c.la.length + c.renfort.length; const regle = Math.max(0, ...c.iv.map(x => x.effectif || 0)), urgence = c.iv.length && c.iv.every(x => x.urgence_id);
        c.regle = regle; c.cible = regle ? [regle, regle] : urgence ? [Math.max(1, c.prevus.length), Math.max(1, c.prevus.length)] : EF_CIBLE; const [min, max] = c.cible;   // une intervention rapide se fait avec ceux qui l'ont acceptée
        c.etat = !c.n && !c.prevus.length ? c.muets.length ? "muet" : "" : c.n > max ? "renforcee" : c.n >= min ? regle && regle < EF_CIBLE[0] ? "allegee" : "complet" : !c.iv.length ? "hors" : c.n + att >= min ? "attente" : "sous";
        c.equipes = [...new Set(c.iv.map(x => x.equipe))]; return c;
    }).filter(c => c.etat).sort((a, b) => EF[a.etat][0] - EF[b.etat][0] || a.nom.localeCompare(b.nom, "fr"));
}
const efCible = c => c.cible[0] === c.cible[1] ? String(c.cible[0]) : c.cible.join(" à ");
const efNoms = (l, max) => l.slice(0, max || 2).map(m => acNom(m.nom)).join(", ") + (l.length > (max || 2) ? " +" + (l.length - (max || 2)) : "");
function efOu(m) {   // pourquoi il n'est pas sur ce chantier
    const p = efPoint(m); return p ? "sur " + p.lieu_libelle : m.statut === "absent" ? "absence prévue" : m.statut === "attendu" ? "attendu à " + m.debut_prevu : "sans nouvelles";
}
function efPhrase(c) {
    const t = c.etat === "sous" ? ["Il manque " + ckS(c.cible[0] - c.n, "personne")] : c.etat === "allegee" ? ["Équipe réduite, peu de travail"] : [], abs = c.manque.filter(m => m.statut === "absent" && !efPoint(m)), ail = c.manque.filter(efPoint), att = c.manque.filter(m => m.statut === "attendu");
    const court = c.n < c.cible[0];   // les raisons ne servent que s'il manque du monde ; un salarié sans nouvelles est toujours nommé
    if (c.sans.length) t.push("Sans nouvelles\u00a0: " + efNoms(c.sans)); if (court && abs.length) t.push((abs.length > 1 ? "Absents prévus\u00a0: " : "Absence prévue\u00a0: ") + efNoms(abs)); if (court && ail.length) t.push("Sur un autre lieu\u00a0: " + efNoms(ail));
    if (att.length) t.push(ckS(att.length, "arrivée") + (att.length > 1 ? " attendues" : " attendue")); if (c.renfort.length) t.push((c.iv.length ? "Hors planning\u00a0: " : "Présents\u00a0: ") + efNoms(c.renfort)); if (c.etat === "muet") t.push("Lien personnel jamais ouvert\u00a0: " + efNoms(c.muets));
    return t.join(" · ") || c.equipes.join(", ");
}
const efPoints = c => '<span class="ef-p" aria-hidden="true">' + (c.n > 14 ? "" : '<i class="p"></i>'.repeat(Math.min(c.n, c.cible[1])) + '<i class="r"></i>'.repeat(Math.max(0, c.n - c.cible[1])) + (c.etat === "hors" ? "" : "<i></i>".repeat(Math.max(0, c.cible[0] - c.n)))) + '</span>';
const efEtat = (c, w) => '<span class="ef-e">' + ptIco(EF[c.etat][2], w || 16) + EF[c.etat][1] + '</span>';
const efNb = c => '<span class="ef-n">' + c.n + (c.etat === "hors" ? '<small> sur place</small>' : '<small> pour ' + efCible(c) + '</small>') + '</span>';
const efHtml = (c, carte) => '<button type="button" class="ef-b ef-' + c.etat + '" onclick="event.stopPropagation();efOuvrir(\'' + tEsc(c.pid) + '\')">' + (carte ? efEtat(c) + efNb(c) : '<b>' + tEsc(c.nom) + '</b>' + efNb(c) + efEtat(c) + efPoints(c)) + '<span class="ef-q">' + tEsc(efPhrase(c)) + '</span></button>';
const efBilan = l => ["sous", "renforcee", "allegee", "attente", "complet"].map(e => [l.filter(c => c.etat === e).length, EF[e][1].toLowerCase()]).filter(x => x[0]).map(x => x[0] + " " + x[1]).join(" · ");
function efPoser() {   // accueil, puis chaque carte de chantier affichée ; une bannière inchangée n'est pas redessinée
    const l = efCalcul(), met = (z, h) => { if (z.dataset.h !== h) { z.dataset.h = h; z.innerHTML = h; } }, z = ckEl("ef-site"), max = 4, vus = efPlus || l.length <= max + 1 ? l : l.slice(0, max);
    if (z) met(z, vus.map(c => efHtml(c)).join("") + (vus.length < l.length ? '<button type="button" class="ef-tout" onclick="efPlus=true;efPoser()">Voir les ' + (l.length - max) + ' autres équipes</button>' : ""));
    document.querySelectorAll(".ef-z").forEach(e => { const c = l.find(x => x.pid === e.dataset.ef); met(e, c ? efHtml(c, true) : ""); });
}
function efLigne(m, c) {
    const p = efPoint(m), la = !!p && p.projet_id === c.pid, ko = c.sans.includes(m);
    return '<div class="ef-l' + (la ? " la" : ko ? " ko" : "") + '"><i></i><span><b>' + tEsc(m.nom) + '</b><small>' + (la ? (m.statut === "en_pause" ? "En pause, arrivée à " : m.statut === "sorti" ? "Journée finie, arrivée à " : "Arrivée à ") + ptHm(p.debut) : c.muets.includes(m) ? "Lien personnel jamais ouvert" : tEsc(ptMaj1(efOu(m)))) + '</small></span>' +
        (ko ? '<button type="button" onclick="efAbsent(\'' + tEsc(m.id) + '\')">Absent</button>' + (m.tel ? '<a href="tel:' + tEsc(m.tel.replace(/[^\d+]/g, "")) + '">Appeler</a>' : "") : "") + '</div>';
}
function efOuvrir(pid) {
    const c = efCalcul().find(x => x.pid === pid); if (!c) return; efVu = pid; const vus = new Set();
    const groupe = (t, l) => { l = l.filter(m => !vus.has(m.id)); l.forEach(m => vus.add(m.id)); return l.length ? '<div class="ef-g"><span>' + tEsc(t) + '</span><span>' + l.filter(m => c.la.includes(m) || c.renfort.includes(m)).length + " / " + l.length + '</span></div>' + l.sort((a, b) => c.sans.includes(b) - c.sans.includes(a)).map(m => efLigne(m, c)).join("") : ""; };
    ckModal(c.nom, '<div class="ef-f ef-' + c.etat + '"><div class="ef-gros">' + efEtat(c, 22) + '<p><b>' + ckS(c.n, "présent") + '</b>' + (c.iv.length ? " sur " + efCible(c) + " voulus" : ", aucune équipe au planning aujourd'hui") + '</p><p>' + tEsc(efPhrase(c)) + '</p>' + efPoints(c) + '</div>' +
        c.iv.map(x => groupe(x.equipe, acPt.membres.filter(m => efVise(m, x.dest) && (c.prevus.includes(m) || c.muets.includes(m))))).join("") + (c.renfort.length ? '<div class="ef-g"><span>' + (c.iv.length ? "Hors planning" : "Sur place") + '</span><span>' + c.renfort.length + '</span></div>' + c.renfort.map(m => efLigne(m, c)).join("") : "") +
        (c.iv.length ? '<div class="ef-g"><span>Effectif voulu</span></div><div class="ef-r">' + [0, 1, 2, 3, 4, 5, 6].concat(c.regle > 6 ? c.regle : []).map(n => '<button type="button" aria-pressed="' + (c.regle === n) + '" onclick="efRegler(\'' + tEsc(pid) + "'," + n + ')">' + (n || "3 à 4") + '</button>').join("") + '</div>' : "") +
        '<p class="hint-line">Une équipe efficace compte 3 à 4 personnes. Choisissez 1 ou 2 quand il y a peu de travail (équipe allégée), 5 ou plus pour un gros travail. Le réglage vaut pour toute la période programmée.</p></div>',
        '<button type="button" class="btn-primary" onclick="ckFermer();ouvrirSuivi(\'' + tEsc(pid) + '\')">Ouvrir le chantier</button>');
}
function efRegler(pid, n) {
    ckFaire(async () => { await ivApi("effectif", "POST", { projet_id: pid, jour: acPt.jour, effectif: n || null }); acIv.forEach(x => { if (x.projet_id === pid && ivTouche(x, acPt.jour, acPt.jour)) x.effectif = n || null; }); acSite(); efOuvrir(pid); toast("Effectif voulu : " + (n || "3 à 4")); });
}
function efAbsent(id) { ptJ = acPt; ptAbsence(id); }   // même saisie que dans l'écran Équipe ; la bannière dit ensuite « Absence prévue »
