/* Accueil : une pilule d'alertes, deux commandes, le suivi financier, les outils et les équipes sur site, sur un seul écran.
   Rien n'est calculé en double : les alertes viennent des urgences, du matériel, des pointages, des messages du terrain et des factures. */
let acTer = [], acPt = null, acIv = null, acJalons = [];
const acNom = n => { const p = String(n || "").replace(/\([^)]*\)/g, " ").trim().split(/\s+/);   // « Jean Exemple (essai) » donne « Jean E. »
    return p[0] + (p.length > 1 ? " " + p[p.length - 1][0].toUpperCase() + "." : ""); };
const acCouper = (t, n) => t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t;
const AC_MONTRE = '<circle cx="12" cy="13.500" r="7.500"/><path d="M12 9.500v4M9.500 3h5M12 3v3"/>', AC_BULLE = '<path d="M4 5h16v11H11l-4.500 4v-4H4z"/>', AC_EURO = '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4"/>', AC_CHEVRON = '<path d="m9.500 6 6 6-6 6"/>';
function acAlertes() {   // { c : texte court de la pilule, t, s : ligne détaillée, f : geste, i : icône }
    const l = [], liste = (n, max) => n.slice(0, max).join(", ") + (n.length > max ? " +" + (n.length - max) : "");
    urL.filter(u => u.statut === "ouverte").forEach(u => {
        const o = u.reponses.filter(r => r.reponse === "oui").map(r => acNom(r.nom)), a = u.reponses.filter(r => !r.reponse).length;
        l.push({ c: o.length ? liste(o, 1) + (o.length > 1 ? " interviennent" : " intervient") : a ? "Urgence sans réponse" : "Personne de disponible", t: "Urgence : " + u.lieu, s: o.length ? liste(o, 3) + (o.length > 1 ? " interviennent" : " intervient") : a ? a + (a > 1 ? " réponses attendues" : " réponse attendue") : "Tout le monde est indisponible", f: "urSuivi('" + u.id + "')", i: UR_CLOCHE });
    });
    acTer.forEach(a => l.push({ c: "Alerte de " + acNom(a.auteur), t: a.auteur, s: a.texte + (a.chantier ? " · " + a.chantier : ""), vu: a.id, i: AC_BULLE }));
    apD.appros.filter(a => a.alerte).forEach(a => l.push({ c: "Matériel en retard", t: a.alerte, s: acCouper(a.materiaux, 60) + (a.chantier ? " · " + a.chantier : ""), f: "apOuvrir('" + a.id + "')", i: AP_CAMION }));
    if (!demoOn) l.push(...dmAlertes(), ...skAlertes(), ...mtAlertes());
    if (acPt) {
        const m = acPt.membres.filter(x => ["manquant", "oubli"].includes(x.statut)).map(x => acNom(x.nom)), n = acPt.a_completer.length;
        if (m.length) l.push({ c: "Retard pointage", t: ckS(m.length, "pointage") + (m.length > 1 ? " manquants" : " manquant"), s: liste(m, 4), f: "acAller('alertes')", i: AC_MONTRE });
        if (n) l.push({ c: ckS(n, "sortie") + " à compléter", t: ckS(n, "sortie") + " à compléter", s: liste([...new Set(acPt.a_completer.map(p => acNom(p.nom)))], 4), f: "acPointages()", i: AC_MONTRE });
    }
    const f = !demoOn && dashDetails && dashDetails.retards || []; if (f.length) l.push({ c: ckS(f.length, "facture") + " en retard", t: ckS(f.length, "facture") + " en retard de paiement", s: eur(f.reduce((a, x) => a + (Number(x.total_ttc) || 0), 0)) + " TTC", f: "ckFermer();openDetail('retards')", i: AC_EURO });
    return l;
}
/* Pastille de la cloche : un message d'alerte du terrain non lu n'est pas compté deux fois */
const acNombre = () => { const l = acAlertes(), t = l.filter(x => x.vu).length; return l.length - t + Math.max(t, _nbMsg) + _nbNotif; };
function acMaj() {
    if (typeof token === "undefined" || !token) return; const z = ckEl("ac-pilule"), l = acAlertes(); if (!z) return;
    const h = l.length ? '<i></i><b>' + ckS(l.length, "alerte") + ' :</b><span>' + tEsc([...new Set(l.map(x => x.c))].join(" · ")) + '</span>' + urIco(AC_CHEVRON, 18) : ""; z.style.display = l.length ? "" : "none"; if (z.dataset.h !== h) { z.dataset.h = h; z.innerHTML = h; }
    majPastilles(); const m = ckEl("ac-liste"); if (m) m.innerHTML = acListeHtml(l);
}
const acLigne = x => '<div class="ac-l">' + (x.vu ? '<div class="ac-lc">' : '<button type="button" class="ac-lc" onclick="' + tEsc(x.f) + '">') + urIco(x.i, 20) + '<span><b>' + tEsc(x.t) + '</b><small>' + tEsc(x.s) + '</small></span>' + (x.vu ? '</div><button type="button" class="ac-vu" onclick="alConfirmerBoss(\'' + tEsc(x.vu) + '\')">Vu</button>' : urIco(AC_CHEVRON, 18) + '</button>') + '</div>';
const acListeHtml = l => (l.length ? l.map(acLigne).join("") : '<p class="hint-line">Aucune alerte active.</p>') + (_nbMsg ? acLigne({ t: ckS(_nbMsg, "message") + (_nbMsg > 1 ? " non lus" : " non lu"), s: "Messagerie de l'équipe", f: "acAller('equipe')", i: AC_BULLE }) : "");
function acOuvrir() {
    ckModal("Alertes", '<div id="ac-liste">' + acListeHtml(acAlertes()) + '</div><h3 class="ur-h">Notifications</h3><div id="ac-notifs"></div>'); const n = () => { const z = ckEl("ac-notifs"); if (z) z.innerHTML = ckEl("notif-list").innerHTML; }; n();
    loadNotifications().then(() => { n(); const l = (window._notifNonLues || []).slice(0, 40); if (!l.length) return; window._notifNonLues = []; _nbNotif = 0; majPastilles(); l.forEach(id => fetch(API_URL + "/api/v1/notifications/" + id + "/lu", { method: "PUT", headers: authHeaders() }).catch(() => {})); });   // lues dès qu'elles sont affichées
}
function acAller(v) { ckFermer(); showView(v); }
function acPointages() { acAller("equipe"); setTimeout(() => ckEl("pt-dir").scrollIntoView({ behavior: "smooth", block: "start" }), 450); }

/* ---------- Équipes sur site ---------- */
async function acCharger() {
    if (typeof token === "undefined" || !token) return;
    if (demoOn) { acPt = null; acMaj(); acSite(); return; }
    loadNotifications();   // un départ ou un retour d'équipe arrive dans la cloche sans recharger
    const l = agISO(agLundi(new Date()));
    const [p, i] = await Promise.all([ptApi("/jour").catch(() => acPt), ivApi("?debut=" + l).catch(() => null)]);
    acPt = p; if (i) acIv = i.interventions; if (i) acJalons = i.interventions.filter(x => x.jalon && x.jalon_ok); acMaj(); acSite();
}
function acSite() {
    efPoser(); const eff = efBilan(efCalcul());
    const z = ckEl("ac-site"); if (!z) return; const m = acPt ? acPt.membres : [], v = m.filter(x => ["en_poste", "en_pause"].includes(x.statut)), g = new Map();
    v.forEach(x => { const p = x.pointages.filter(y => !y.annule && y.debut).pop(), k = p ? p.lieu_libelle : "Lieu non précisé"; if (!g.has(k)) g.set(k, { noms: [], pid: p && p.projet_id }); g.get(k).noms.push(acNom(x.nom) + (x.statut === "en_pause" ? " (pause)" : "")); });
    const pids = new Set([...g.values()].map(x => x.pid).filter(Boolean)), j = acJalons.filter(x => pids.has(x.projet_id)).length, att = m.filter(x => x.statut === "attendu").length;
    const texte = demoOn ? "Indisponible pendant l'essai des chantiers fictifs." : !acPt ? "Pointages indisponibles pour le moment." : !m.length ? "Ajoutez vos salariés pour les voir pointer ici." : v.length ? [...g].map(([k, x]) => "<b>" + tEsc(k) + "</b> " + tEsc(x.noms.join(", "))).join(" · ") + (j ? " · " + ckS(j, "jalon") + " OK" : "") : att ? ckS(att, "salarié") + (att > 1 ? " attendus" : " attendu") + " aujourd'hui" : "Personne en poste en ce moment.";
    z.innerHTML = '<span class="ac-st"><i class="' + (v.length ? "on" : "") + '"></i>Équipes sur site (' + v.length + ')</span><span class="ac-sd">' + (eff ? tEsc(ptMaj1(eff)) + (j ? " · " + ckS(j, "jalon") + " OK" : "") : texte) + '</span>' + urIco(AC_CHEVRON, 18);
}
(() => { const f = window.apresConnexion; window.apresConnexion = function (j, v) { f(j, v); acCharger(); }; if (typeof token !== "undefined" && token) acCharger(); setInterval(() => { if (!document.hidden && (ckEl("view-home").classList.contains("active") || ckEl("view-chantiers").classList.contains("active"))) acCharger(); }, 60000); })();
