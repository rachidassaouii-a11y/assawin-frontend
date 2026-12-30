/* Salarié : accueil en bannières tactiles pleine largeur.
   Avant le départ : chantier du jour, camion, « Commencer ma journée ». En poste : chantier et camion, mur des consignes, tâches du jour, puis pause, fin de journée, photo ou signalement, planning.
   Tout le reste (messages, heures, dépenses, profil…) se range sous une seule bannière. Les heures viennent toujours du serveur (pointage.js). */
const PS_CHEVRON = '<path d="m9.500 6 6 6-6 6"/>', PS_BAS = '<path d="m6 9.500 6 6 6-6"/>', PS_GPS = '<path fill="currentColor" d="M20.500 3.500 3.500 10.500l7 3 3 7z"/>', PS_LIEU = '<path d="M12 21s-7-6.200-7-11.500a7 7 0 0 1 14 0C19 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
    PS_CAMION = '<path fill="currentColor" stroke="none" d="M3 5.500h10.500v11H10a3 3 0 0 0-6 0H1.500V7A1.500 1.500 0 0 1 3 5.500zM15 8.500h3.500l3.500 4v4h-1.500a3 3 0 0 0-5.500-1.200z"/><circle fill="currentColor" stroke="none" cx="7" cy="17.200" r="2"/><circle fill="currentColor" stroke="none" cx="17.700" cy="17.200" r="2"/>', PS_PAUSE = '<path d="M9 6v12M15 6v12"/>', PS_REPRISE = '<path d="M8 5.500v13l10.500-6.500z"/>',
    PS_FIN = '<circle cx="12" cy="12" r="8.500"/><rect x="8.500" y="8.500" width="7" height="7" rx="1.500" fill="currentColor" stroke="none"/>', PS_PHOTO = '<path d="M4 7.500h3.500L9 5h6l1.500 2.500H20v11.500H4z"/><circle cx="12" cy="13" r="3.500"/>', PS_PLAN = '<rect x="4" y="5.500" width="16" height="15" rx="2"/><path d="M4 10.500h16M8.500 3v4M15.500 3v4"/>', PS_ALERTE = '<path d="M12 4 3 19.500h18zM12 10v4.500M12 17v.2"/>', PS_PERSONNE = '<circle cx="12" cy="8.500" r="4"/><path d="M4.500 20a7.500 7.500 0 0 1 15 0"/>', PS_TICKET = '<path d="M6 3.500h12v17l-2-1.500-2 1.500-2-1.500-2 1.500-2-1.500-2 1.500z"/><path d="M9 8.500h6M9 12.500h6"/>';
/* Rubriques repliées : [clé, titre, identifiants contenus dans les blocs à y ranger] */
const PS_RUBRIQUES = [["messages", "Messages", ["ouv-messages", "ouv-form"]], ["planning", "Mon planning", ["ouv-planning", "ouv-agenda"]], ["heures", "Mes heures", ["ouv-pointage"]], ["alerte", "Prévenir l'équipe", ["ouv-alertes", "ouv-alertes-liste-w"]],
    ["checking", "Checking matériel et véhicule", ["ouv-checking"]], ["depenses", "Mes dépenses", ["ouv-depenses"]], ["profil", "Mes informations et mon accès", ["vx-ouv", "ouv-acces"]]];
let psLieu = null, psJour = null, psPlus = false, psOuverte = null, psConfirme = 0, psDit = null;   // lieu choisi, jour de ce choix, rubriques dépliées, rubrique ouverte, instant du départ à confirmer, réponses rapides envoyées par consigne
const PS_REPONSES = [["place", "Sur place"], ["materiaux", "Manque matériel"], ["retard", "Retard"]];

(() => { const s = document.createElement("style"); s.textContent = `
body.ps-actif { padding-top:0 !important; padding-bottom:0 !important; } body.ps-actif > header, body.ps-actif .container, body.ps-actif #nav-bottom, #ouvrier-app.ps-ok > .login-brand, #ouvrier-app.ps-ok > #ouv-entete { display:none !important; }
#ouvrier-app.ps-ok { padding-top:calc(env(safe-area-inset-top) + 18px) !important; } #ps-urgent:not(:empty) { display:flex; flex-direction:column; gap:10px; } #ps-urgent #ouv-urgences { margin:0; } #ps-retraits { display:flex; flex-direction:column; gap:10px; } #ps-retraits:empty { display:none; }
.ps-logo { display:flex; align-items:center; justify-content:center; gap:10px; margin:6px 0 14px; font-size:1.9rem; line-height:1; font-weight:700; color:var(--c4-txt); } .ps-logo svg { width:58px; overflow:visible; fill:var(--c4-act); }
.ps-bande { display:flex; align-items:center; gap:10px; width:fit-content; max-width:100%; min-height:40px; box-sizing:border-box; margin:0 auto 14px; padding:5px 16px; border-radius:99px; background:var(--c4-surf); border:1px solid var(--c4-trait); } .ps-bande:has(.ps-p) { padding-right:6px; }
.ps-bande b { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:.96rem; font-weight:500; color:var(--c4-txt); }
.ps-p { flex:none; display:inline-flex; align-items:center; gap:6px; padding:5px 11px; border-radius:99px; font-size:.84rem; font-weight:600; background:var(--c4-ok-voile); color:var(--c4-ok); white-space:nowrap; font-variant-numeric:tabular-nums; } .ps-p::before { content:""; width:8px; height:8px; border-radius:50%; background:currentColor; }
.ps-p.moyen { background:rgba(240,190,90,.16); color:var(--c4-moyen); } .ps-p.ko { background:var(--c4-alerte-voile); color:var(--c4-alerte); } .ps-p.gris { background:var(--c4-surf2); color:var(--c4-txt2); }
body.ps-actif .toast { bottom:calc(env(safe-area-inset-bottom) + 176px); } .ps-b svg + span + .ps-p { padding:5px 9px; font-size:.8rem; } #ps-haut { display:flex; flex-direction:column; gap:10px; margin-bottom:12px; } #ps-haut button, #ps-suite button, .ps-choix { font-family:inherit; }
.ps-t { margin:0 0 6px; text-align:center; font-size:1.15rem; font-weight:600; color:var(--c4-txt); font-variant-numeric:tabular-nums; } .ps-note { margin:0 2px; font-size:.86rem; line-height:1.4; text-align:center; color:var(--c4-txt2); } .ps-note.ko { color:var(--c4-alerte); font-weight:600; }
.ps-b { position:relative; box-sizing:border-box; display:flex; align-items:center; gap:10px; width:100%; min-height:56px; padding:10px 13px; border:1px solid var(--c4-trait); border-radius:11px; background:var(--c4-surf); color:var(--c4-txt); font-size:.95rem; font-weight:600; text-align:left; text-decoration:none; cursor:pointer; }
.ps-b svg, .ps-gps svg { flex:none; } .ps-b > svg { color:var(--c4-txt2); } .ps-b > span:not(.ps-p) { flex:1 1 0; min-width:0; overflow-wrap:anywhere; line-height:1.35; } .ps-b small { display:block; margin-top:2px; font-size:.86rem; font-weight:400; color:var(--c4-txt2); } .ps-b u { text-decoration:none; font-size:.93em; font-weight:400; color:var(--c4-txt2); } .ps-b:disabled { opacity:.6; cursor:default; }
.ps-ch { display:block; padding:14px 16px 14px 18px; cursor:default; overflow:hidden; } .ps-ch::before { content:""; position:absolute; left:0; top:0; bottom:0; width:5px; background:var(--c4-act); } .ps-ch em { display:block; margin-bottom:5px; font-style:normal; font-size:.78rem; font-weight:500; letter-spacing:.04em; text-transform:uppercase; color:var(--c4-txt2); } .ps-ch h2 { margin:0; font-size:1.22rem; line-height:1.25; font-weight:700; color:var(--c4-txt); overflow-wrap:anywhere; }
.ps-ch p { margin:5px 0 0; font-size:.94rem; font-weight:400; line-height:1.4; color:var(--c4-txt2); } .ps-ch a { color:inherit; text-decoration:none; } .ps-code { white-space:nowrap; } .ps-code b { font-weight:700; color:var(--c4-txt); }
.ps-chg { position:absolute; top:5px; right:6px; display:flex; align-items:center; min-height:40px; padding:0 10px; border-radius:8px; font-size:.86rem; font-weight:600; color:var(--c4-em-txt); } .ps-ch.chg em { padding-right:84px; } .ps-ch.vide .ps-chg { position:static; padding:0; }
.ps-chg select { position:absolute; inset:0; width:100%; height:100%; margin:0; opacity:0; font-size:16px; cursor:pointer; } .ps-chg:focus-within { outline:2px solid var(--c4-em-vif); } .ps-ch.vide .ps-chg select { inset:-1px; }
.ps-carte { box-sizing:border-box; border:1px solid var(--c4-trait); border-radius:13px; background:var(--c4-surf); color:var(--c4-txt); overflow:hidden; } .ps-carte .ps-b { border:0; border-radius:0; background:transparent; } .ps-carte .ps-b + .ps-b { min-height:50px; border-top:1px solid var(--c4-trait); font-size:.94rem; font-weight:500; } .ps-carte .ps-b + .ps-b .ps-p { padding:0; background:transparent; }
.ps-site { cursor:default; } .ps-site b { display:block; font-size:1.12rem; font-weight:700; line-height:1.3; } .ps-gps { flex:none; display:flex; align-items:center; gap:8px; min-height:46px; padding:0 14px 0 16px; border-radius:9px; background:var(--c4-act); color:#FFFFFF; font-size:1rem; font-weight:700; text-decoration:none; box-shadow:0 4px 16px rgba(26,115,232,.35); }
.ps-ct { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:12px 14px; } .ps-ct h3 { margin:0; font-size:.86rem; font-weight:600; letter-spacing:.03em; text-transform:uppercase; color:var(--c4-txt2); }
.ps-msg { margin:0 14px 10px; padding:10px 12px; border-radius:9px; background:var(--c4-surf2); } .ps-msg small { display:flex; align-items:center; gap:7px; font-size:.86rem; color:var(--c4-txt2); } .ps-msg p { margin:5px 0 0; font-size:1rem; line-height:1.4; white-space:pre-line; overflow-wrap:anywhere; }
.ps-rep { display:flex; flex-wrap:wrap; gap:6px; padding:0 11px 12px; } #ps-haut .ps-rep button { flex:1 0 auto; min-height:44px; padding:0 7px; border:1px solid var(--c4-trait2); border-radius:99px; background:var(--c4-surf2); color:var(--c4-txt); font-size:.81rem; font-weight:500; white-space:nowrap; cursor:pointer; } #ps-haut .ps-rep button[aria-pressed="true"] { border-color:var(--c4-act); background:var(--c4-em-voile); color:var(--c4-em-txt); font-weight:600; } #ps-haut .ps-rep .vu { border-color:#34C98E; color:var(--c4-ok); font-weight:600; } #ps-haut .ps-rep .vu[aria-pressed="true"] { border-color:#34C98E; background:#34C98E; color:#06281B; }
.ps-av { flex:none; display:flex; align-items:center; gap:9px; font-size:.92rem; font-weight:600; color:var(--c4-ok); font-variant-numeric:tabular-nums; } .ps-ct:has(.ps-av) h3 { white-space:nowrap; } .ps-av i { width:clamp(36px,16vw,72px); height:8px; border-radius:99px; background:var(--c4-surf2); overflow:hidden; } .ps-av u { display:block; height:100%; border-radius:99px; background:#34C98E; }
.ps-ta { border-top:1px solid var(--c4-trait); padding:5px 0; } #ps-haut .ps-ta button { display:flex; align-items:center; gap:12px; width:100%; min-height:44px; padding:5px 14px; border:0; background:transparent; color:var(--c4-txt); font-size:1rem; font-weight:600; line-height:1.3; text-align:left; cursor:pointer; } .ps-ta i { flex:none; display:grid; place-items:center; width:22px; height:22px; box-sizing:border-box; border:2px solid var(--c4-em-vif); border-radius:6px; } .ps-ta i svg { display:none; stroke:#06281B; stroke-width:3; } .ps-ta span { min-width:0; overflow-wrap:anywhere; }
#ps-haut .ps-ta [aria-checked="true"] { color:var(--c4-txt2); font-weight:400; } .ps-ta [aria-checked="true"] span { text-decoration:line-through; } .ps-ta [aria-checked="true"] i { border-color:#34C98E; background:#34C98E; } .ps-ta [aria-checked="true"] i svg { display:block; }
.ps-dock { position:sticky; bottom:0; z-index:3; display:flex; flex-direction:column; gap:10px; margin:2px -14px 0; padding:12px 14px calc(env(safe-area-inset-bottom) + 12px); border-top:1px solid var(--c4-trait); background:var(--c4-fond); }
#ps-retraits .ur-pt { background:#FFFFFF; color:#8E1A14; } #ps-retraits .ur-ban a { margin-bottom:10px; }
#ps-haut .ps-go { justify-content:center; min-height:60px; margin-top:6px; border:0; background:var(--c4-act); color:#FFFFFF; font-size:clamp(.9rem,4.3vw,1.1rem); font-weight:700; white-space:nowrap; box-shadow:0 6px 24px rgba(26,115,232,.45); } #ps-haut .ps-go svg { color:#FFFFFF; } #ps-haut .ps-go.sec { background:transparent; border:1px solid var(--c4-trait2); color:var(--c4-txt); box-shadow:none; }
.ps-2 { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; } .ps-2 .ps-b { justify-content:center; gap:9px; padding:12px 8px; } #ps-haut .ps-2 .ps-b:not(.haut) > span { flex:0 1 auto; } .ps-2 .bleu { background:var(--c4-act); border-color:var(--c4-act); color:#FFFFFF; } #ps-haut .ps-2 .bleu svg { color:#FFFFFF; }
.ps-2 .rouge { background:var(--c4-alerte-voile); border-color:#C93A33; } #ps-haut .ps-2 .rouge svg { color:#F0564D; } .ps-2:has(.haut) { grid-template-columns:minmax(0,1.28fr) minmax(0,1fr); } .ps-2 .haut { flex-direction:column; min-height:64px; gap:2px; padding:9px 6px; text-align:center; } .ps-2 .haut > span { flex:none !important; display:flex; align-items:center; gap:8px; font-size:clamp(.88rem,4vw,1rem); } .ps-2 .haut > small { margin:0; font-size:clamp(.72rem,3vw,.8rem); } .ps-2 .haut svg { color:var(--c4-txt2); }
#ps-suite { display:flex; flex-direction:column; gap:10px; } #ps-suite > .ps-b { justify-content:center; min-height:48px; border-color:transparent; background:transparent; color:var(--c4-txt2); font-size:.92rem; font-weight:500; } #ps-suite > .ps-b > span { flex:0 1 auto; } #ps-suite .ps-b > svg:last-child { transition:transform .2s; } #ps-suite .ps-b[aria-expanded="true"] > svg:last-child { transform:rotate(180deg); }
.ps-r { display:flex; flex-direction:column; gap:10px; } .ps-r[hidden], .ps-c[hidden] { display:none; } .ps-c { padding:2px 0 8px; } .ps-nb { flex:none; min-width:24px; padding:3px 7px; border-radius:99px; background:#D93025; color:#FFFFFF; font-size:.8rem; font-weight:700; text-align:center; } .ps-nb:empty { display:none; }
.ps-tr { display:grid; grid-template-columns:auto 1fr 1fr; align-items:center; gap:8px; } .ps-tr span { padding:0 4px; font-size:.95rem; color:var(--c4-txt2); } #ps-haut .ps-tr button { min-height:48px; padding:0 6px; border:1px solid var(--c4-trait2); border-radius:11px; background:var(--c4-surf); color:var(--c4-txt); font-size:.98rem; font-weight:600; cursor:pointer; } #ps-haut .ps-tr button[aria-pressed="true"] { border-color:var(--c4-act); background:var(--c4-em-voile); color:var(--c4-em-txt); } .ps-tr button:disabled { opacity:.45; }
.ps-choix { display:flex; flex-direction:column; gap:12px; } .ps-choix .ps-b input { position:absolute; width:1px; height:1px; opacity:0; } .ps-choix .ps-b:focus-within { outline:2px solid var(--c4-em-vif); }
@media (prefers-reduced-motion: reduce) { #ps-suite .ps-b > svg:last-child { transition:none; } }`; document.head.appendChild(s); })();

/* ---------- Lecture ---------- */
function psDits() {   // réponses rapides du jour, gardées sur le téléphone : rouvrir l'application ne les renvoie pas
    if (!psDit || psDit.jour !== ptD.jour) { try { psDit = JSON.parse(localStorage.getItem("assawin_mur") || "null"); } catch (e) {} if (!psDit || psDit.jour !== ptD.jour) psDit = { jour: ptD.jour }; }
    return psDit;
}
const psHeure = () => { const d = new Date(Date.parse(ptD.maintenant) + performance.now() - ptRecu); return ptH(d.getHours() * 60 + d.getMinutes()); };   // heure du serveur, pas celle du téléphone
const psIv = f => ((window._ouvDonnees || {}).interventions || []).filter(f).sort((a, b) => a.date_debut < b.date_debut ? -1 : 1);
const psLe = (x, j) => x.date_debut <= j && x.date_fin >= j;
function psCode(note) {   // la direction écrit « Code : 4812B » dans les consignes du planning ; sans chiffre, ce n'est pas un code d'accès
    const m = /(?:^|[^\p{L}])(?:digi)?code(?:\s+(?:d['’]\s?acc[eè]s|du|de la|porte|portail|entr[ée]e|immeuble|r[ée]sidence)){0,3}\s*[:=]?\s*([a-z0-9#*][a-z0-9#*-]{1,11})/iu.exec(note || ""); return m && /\d/.test(m[1]) ? m[1].toUpperCase() : "";
}
function psInfos(v, nom) {   // adresse et code d'accès d'un chantier, d'après le planning du salarié puis la liste des chantiers
    const l = psIv(x => v ? x.projet_id === v : x.chantier === nom), x = l.find(y => psLe(y, ptD.jour)) || l[0] || {}, c = ptD.chantiers.find(y => y.id === v) || {}, adresse = x.adresse || c.adresse || "", d = /^(.*?)[\s,]+(\d{5}\s.+)$/.exec(adresse);
    return { adresse, rue: d ? d[1] : adresse, code: l.filter(y => psLe(y, ptD.jour)).concat(l).map(y => psCode(y.note)).find(Boolean) || "" };
}
function psChoix() {   // lieu proposé pour la prochaine prise de poste
    const d = ptD, bureau = d.regime === "bureau", l = (bureau ? [["bureau", "Bureau"], ["rdv", "RDV client"]] : []).concat(d.chantiers.map(x => [x.id, x.nom, x.prevu]), bureau ? [] : [["depot", "Dépôt / atelier"]]);
    if (psJour !== d.jour) { psJour = d.jour; psLieu = null; }
    if (!l.some(x => x[0] === psLieu)) psLieu = bureau ? "bureau" : (d.chantiers.find(x => x.prevu) || {}).id || "";
    return { l, v: psLieu, nom: (l.find(x => x[0] === psLieu) || [])[1] || "" };
}
function psReleves() {   // vérifications du camion faites aujourd'hui, la plus récente d'abord
    return ckD.releves.filter(r => r.fiche === "vehicule" && agISO(new Date(r.depart_le)) === ptD.jour).sort((a, b) => a.depart_le < b.depart_le ? 1 : -1);
}
function psVehicule() {
    const moi = (((window._ouvDonnees || {}).membre || {}).nom || "").toLowerCase(), eq = (ptD.equipe || "").toLowerCase(), r = ckD.releves.filter(x => x.vehicule_id).sort((a, b) => a.depart_le < b.depart_le ? 1 : -1)[0], ch = v => (v.chauffeur || "").trim().toLowerCase();
    return ckD.vehicules.find(v => r && v.id === r.vehicule_id) || ckD.vehicules.find(v => moi && ch(v) === moi) || ckD.vehicules.find(v => eq && ch(v) === eq) || null;
}
function psCamionEtat() {
    const l = psReleves(), sig = []; for (const r of l) { if (!r.nb_alertes) break; sig.push(...r.signales); }   // tout ce qui a été signalé depuis la dernière vérification sans défaut
    return { v: psVehicule(), sig, fait: l.length > 0 };
}

/* ---------- Affichage ---------- */
function psMonter() {
    const z = ckEl("ouvrier-app"), svg = document.querySelector("header .logo-aw"), h = document.createElement("div"), s = document.createElement("div"); h.id = "ps-haut"; s.id = "ps-suite";
    const logo = document.createElement("div"); logo.className = "ps-logo"; if (svg) { const c = svg.cloneNode(true); c.setAttribute("class", ""); logo.append(c); } logo.append("ASSAWIN");
    const bande = document.createElement("div"), urgent = document.createElement("div"), retraits = document.createElement("div"); bande.className = "ps-bande"; bande.id = "ps-bande"; urgent.id = "ps-urgent"; retraits.id = "ps-retraits";
    urgent.append(ckEl("ouv-urgences"), retraits, ckEl("ouv-bandeau")); z.prepend(urgent, logo, bande);   // une urgence passe avant tout le reste
    s.innerHTML = '<button type="button" class="ps-b" id="ps-plus" onclick="psDeplier()"><span>Messages, heures et profil</span><b class="ps-nb" id="ps-nb"></b>' + ptIco(PS_BAS, 20) + '</button><div class="ps-r" id="ps-r" hidden></div>';
    ckEl("ouv-erreur").after(h, s);
    PS_RUBRIQUES.forEach(([k, t, ids]) => {
        const b = document.createElement("button"), c = document.createElement("div"); b.type = "button"; b.className = "ps-b"; b.id = "ps-b-" + k; b.setAttribute("onclick", "psOuvrir('" + k + "')"); b.innerHTML = '<span>' + t + '</span>' + ptIco(PS_BAS, 20); c.className = "ps-c"; c.id = "ps-c-" + k;
        ids.forEach(i => { const e = ckEl(i); if (e) c.append(e.closest(".team-card") || e); }); ckEl("ps-r").append(b, c);
    });
    const q = z.querySelector('[onclick="ouvQuitter()"]'); if (q) ckEl("ps-c-profil").append(q.parentNode);
    z.classList.add("ps-ok"); document.body.classList.add("ps-actif"); psReplier();
}
function psReplier() {
    ckEl("ps-r").hidden = !psPlus; ckEl("ps-plus").setAttribute("aria-expanded", psPlus);
    PS_RUBRIQUES.forEach(([k]) => { ckEl("ps-c-" + k).hidden = k !== psOuverte; ckEl("ps-b-" + k).setAttribute("aria-expanded", k === psOuverte); });
}
function psDeplier() { psPlus = !psPlus; if (!psPlus) psOuverte = null; psReplier(); }
function psOuvrir(k) { psOuverte = psOuverte === k ? null : k; psReplier(); }
function psVoir(k) { if (!ckEl("ps-r")) return; psPlus = true; psOuverte = k; psReplier(); ckEl("ps-b-" + k).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }
const psMettre = (id, html) => { const z = ckEl(id); if (z.psHtml !== html) { z.psHtml = html; z.innerHTML = html; } };   // rien ne bouge sous le doigt tant que rien ne change
const psPas = (p, ton) => '<span class="ps-p' + (ton ? " " + ton : "") + '">' + p + '</span>';
function psIdentite(m, court) {   // « Marc Durand • Plombier » ; à côté de la pastille, un nom long devient « Marc D. »
    const n = m.nom.trim().split(/\s+/), t = (TEAM_CORPS.concat(TEAM_SERVICES).find(x => x[0] === m.corps_code) || [])[1] || m.corps || m.role || "", metier = t.replace(/ (chauffagiste|\/ Couvreur)$/, "");
    return (court && n.length > 1 && m.nom.length + metier.length > 16 ? prenomDe(m.nom) + " " + n[n.length - 1].charAt(0).toUpperCase() + "." : m.nom.trim()) + (metier ? " • " + metier : "");
}
function psRetraits(l) {   // matériel à retirer au comptoir : dès qu'il est prêt, le jour de la date butoir, ou en retard
    const j = ptD && ptD.jour || agISO(new Date());
    psMettre("ps-retraits", (l || []).filter(a => a.mode === "retrait" && !a.recu && (a.alerte || a.dispo_le && a.dispo_le.slice(0, 10) <= j || a.butoir && a.butoir.slice(0, 10) <= j)).map(a => '<div class="ur-ban" role="alert"><div class="pt-tete"><b>' + urIco(AP_SAC, 20) + 'Matériel à retirer</b>' + (a.butoir ? '<span>Avant ' + (a.butoir.slice(0, 10) === j ? "" : "le " + apJ(a.butoir) + " ") + apH(a.butoir) + '</span>' : "") + '</div><h3>' + tEsc(a.materiaux) + '</h3>' +
        (a.adresse ? '<a target="_blank" rel="noopener" href="' + tEsc(apGps(a.adresse)) + '">' + urIco(UR_LIEU, 16) + tEsc((a.fournisseur ? a.fournisseur + ", " : "") + a.adresse) + '</a>' : a.fournisseur ? '<p>' + tEsc(a.fournisseur) + '</p>' : "") + (a.horaires || a.commande_ref ? '<p>' + tEsc([a.commande_ref ? "Commande n° " + a.commande_ref : "", a.horaires].filter(Boolean).join(" • ")) + '</p>' : "") + '<button type="button" class="ur-pt" onclick="apRecu(\'' + a.id + '\',true)">Fait ✓</button></div>').join(""));
}
function psRendre() {
    const m = window._ouvDonnees; if (!m) return; if (!ckEl("ps-haut")) psMonter();
    const d = ptD, soumis = d && d.regime !== "aucun", c = soumis && d.pointages.find(p => p.id === d.courant), vus = soumis ? d.pointages.filter(p => !p.annule) : [], der = vus[vus.length - 1], pause = c && c.pause && !c.reprise;
    psRetraits(m.appros);
    psMettre("ps-bande", '<b>' + tEsc(psIdentite(m.membre, !!der)) + '</b>' + (pause ? psPas("En pause · " + ptHm(c.pause), "moyen") : c ? psPas('<span>En poste · <span id="ps-duree"></span></span>') : der && der.fin ? psPas("Terminé · " + ptHm(der.fin), "gris") : ""));
    ckEl("ps-nb").textContent = m.nb_non_lus || ""; ckEl("ps-b-heures").style.display = soumis ? "" : "none";
    ["checking", "depenses"].forEach(k => ckEl("ps-b-" + k).style.display = ckEl("ouv-" + k).style.display === "none" ? "none" : "");
    if (!d) return;
    if (!soumis) { psMettre("ps-haut", psTuiles()); return; }   // dirigeant : pas de pointage, donc ni prise de poste ni camion
    psMettre("ps-haut", (der ? '<div class="ps-ad">' + ptHeures(vus, d.regime === "bureau") + '</div>' : "") + (c ? psEnPoste(c, pause) : psAvant(der))); psTic();
    if (c && psConfirme && Date.now() - psConfirme < 30000 && ckD && d.regime === "chantier") { psConfirme = 0; const e = psCamionEtat(); if (!e.fait) psRelever([{ s: "Avant le départ", t: "Camion et outillage", e: "ok", n: null }], e.v && e.v.id).then(ckCharger).catch(() => {}); }   // le départ vaut vérification ; en cas d'échec, la pastille reste « À vérifier »
}
function psTic() {
    const t = ckEl("ps-heure"), g = ckEl("ps-go-h"), u = ckEl("ps-duree"); if (u && ptD) u.textContent = ptH(ptD.minutes_jour + ptEcoule()).replace("h", "h ") + "m"; if (!ptD || !ptD.maintenant || !t) return; const h = psHeure(); t.textContent = h;
    if (g) g.textContent = "(" + (h > ptD.debut_prevu ? h : ptD.debut_prevu) + ")";   // l'heure prévue, puis l'heure qui sera vraiment enregistrée
}
setInterval(psTic, 5000);
const psCodeHtml = i => i.code ? '<span class="ps-code">Code portail : <b>' + tEsc(i.code) + '</b></span>' : "";
function psAvant(der) {
    const d = ptD, x = psChoix(), i = psInfos(x.v, x.nom), fini = !!der, bureau = d.regime === "bureau", vrai = !["", "bureau", "rdv", "depot"].includes(x.v);
    const choix = '<label class="ps-chg">' + (x.v ? "Changer" : ptIco(PS_LIEU, 18) + "&nbsp;Toucher pour choisir") + '<select id="pt-lieu" aria-label="Lieu de travail" onchange="psLieu=this.value;psRendre()">' + (x.v ? "" : '<option value="">Choisir le chantier</option>') + x.l.map(o => '<option value="' + tEsc(o[0]) + '"' + (o[0] === x.v ? " selected" : "") + '>' + tEsc(o[1]) + (o[2] ? " (prévu)" : "") + '</option>').join("") + '</select></label>';
    return '<p class="ps-t">' + (fini ? "Journée terminée • " + ptH(d.minutes_jour).replace("h", "h ") + "m" : (bureau ? "Avant de commencer" : "Avant le départ") + ' • <span id="ps-heure"></span>') + '</p>' + psOublis() +
        (!fini && d.statut === "manquant" ? '<p class="ps-note ko">Vous n\'avez pas encore pointé. Prise de poste prévue à ' + d.debut_prevu + '.</p>' : "") +
        '<div class="ps-b ps-ch ' + (x.v ? "chg" : "vide") + '"><em>' + (bureau ? "Lieu du jour" : fini ? "Prochain chantier" : "Chantier du jour") + '</em><h2>' + tEsc(x.nom || "Aucun chantier prévu") + '</h2>' + (vrai ? '<p>' + (i.adresse ? '<a target="_blank" rel="noopener" href="' + tEsc(apGps(i.adresse)) + '">' + tEsc(i.rue) + '</a>' : "Adresse non renseignée") + (i.code ? " • " : "") + psCodeHtml(i) + '</p>' : "") + choix + '</div>' + (fini || bureau ? "" : psDepartHtml()) + (fini ? "" : psCamionHtml(false)) +
        '<button type="button" class="ps-b ps-go' + (fini ? " sec" : "") + '" onclick="psCommencer()">' + ptIco(PT_HORLOGE, 21) + '<div>' + (fini ? "Nouvelle prise de poste" : 'Commencer ma journée <span id="ps-go-h">(' + d.debut_prevu + ')</span>') + '</div></button>' +
        (!fini && ckD && d.regime === "chantier" && !psCamionEtat().sig.length ? '<p class="ps-note">En commençant, vous confirmez que le camion et l\'outillage sont prêts.</p>' : "") + (fini ? psTuiles() : "");
}
const psOublis = () => ptD.oublis.filter(p => p.jour !== ptD.jour).map(p => '<p class="ps-note ko">Sortie oubliée ' + ptJour(p.jour, { weekday: "long", day: "numeric", month: "long" }) + ". Prévenez la direction de l'heure exacte.</p>").join("");
function psEnPoste(c, pause) {
    const i = psInfos(c.projet_id, c.lieu_libelle), sous = i.adresse ? tEsc(i.rue) : c.lieu === "chantier" || c.urgence ? "Adresse non renseignée" : "";
    return psOublis() + '<div class="ps-carte"><div class="ps-b ps-site"><span><b>' + tEsc(c.lieu_libelle) + '</b><small>' + sous + (sous && i.code ? " • " : "") + (i.code ? '<span class="ps-code">Code <b style="display:inline;font-size:inherit">' + tEsc(i.code) + '</b></span>' : "") + '</small></span>' + (i.adresse ? '<a class="ps-gps" target="_blank" rel="noopener" aria-label="Ouvrir le GPS" href="' + tEsc(apGps(i.adresse)) + '">GPS' + ptIco(PS_CHEVRON, 16) + '</a>' : "") + '</div>' + psCamionHtml(true) + '</div>' + psMur(c) + psTaches(c) +
        '<div class="ps-dock"><div class="ps-2">' + (pause ? '<button type="button" class="ps-b bleu" onclick="psPointer(\'reprise\')">' + ptIco(PS_REPRISE, 19) + '<span>Reprendre</span></button>' : c.reprise ? '<button type="button" class="ps-b" disabled>' + ptIco(PT_OK, 19) + '<span>Pause prise<small>' + ptHm(c.pause) + " à " + ptHm(c.reprise) + '</small></span></button>' : '<button type="button" class="ps-b" onclick="psPointer(\'pause\')">' + ptIco(PS_PAUSE, 19) + '<span>Pause</span></button>') +
        '<button type="button" class="ps-b rouge" onclick="psFinir()">' + ptIco(PS_FIN, 19) + '<span>Fin de journée</span></button></div>' + psTuiles() + '</div>';
}
function psConsigne(c) {   // la dernière consigne reçue ; à défaut, celle du planning. Une alerte non confirmée reste dans la bannière rouge du haut
    const m = _ouvDonnees.messages.filter(x => x.type === "message" || x.fait)[0], j = ptD.jour, x = psIv(y => psLe(y, j) && y.note && (c.projet_id ? y.projet_id === c.projet_id : y.chantier === c.lieu_libelle))[0];
    return m && (!x || agISO(new Date(m.created_at)) === j) ? { id: m.id, qui: m.auteur || "Direction", quand: agISO(new Date(m.created_at)) === j ? ptHm(new Date(m.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })) : ptJour(agISO(new Date(m.created_at))), texte: m.texte, lu: m.lu, msg: true }
        : x ? { id: x.id + j, qui: "Direction", quand: "consigne du planning", texte: x.note } : { id: j, vide: true };
}
function psMur(c) {
    const k = psConsigne(c), d = psDits()[k.id] || {};
    return '<section class="ps-carte"><div class="ps-ct"><h3>Mur du chantier &amp; consignes</h3>' + (window.ouvHors ? psPas("Hors ligne", "moyen") : psPas("Direct", "gris")) + '</div><div class="ps-msg">' + (k.vide ? '<p style="margin:0">Aucune consigne pour le moment.</p>' : '<small>' + ptIco(PS_PERSONNE, 16) + tEsc(k.qui) + " • " + tEsc(k.quand) + '</small><p>' + tEsc(k.texte) + '</p>') + '</div>' +
        '<div class="ps-rep" role="group" aria-label="Répondre à la direction">' + (k.vide ? "" : '<button type="button" class="vu" aria-pressed="' + !!(k.lu || d.vu) + '" onclick="psRepondre(\'vu\')">Vu ✓</button>') + PS_REPONSES.map(x => '<button type="button" aria-pressed="' + !!d[x[0]] + '" onclick="psRepondre(\'' + x[0] + '\')">' + x[1] + '</button>').join("") + '</div></section>';
}
const psListe = c => psIv(x => psLe(x, ptD.jour) && (c.projet_id ? x.projet_id === c.projet_id : x.chantier === c.lieu_libelle)).flatMap(x => (x.taches || []).filter(t => !t.fait || agISO(new Date(t.le)) === ptD.jour).map(t => ({ iv: x, t })));   // ce qui reste à faire et ce qui a été fait aujourd'hui
function psTaches(c) {
    const l = psListe(c), n = l.filter(x => x.t.fait).length, p = l.length ? Math.floor(n / l.length * 100) : 0; if (!l.length) return "";
    return '<section class="ps-carte"><div class="ps-ct"><h3>Mes tâches du jour • ' + n + "/" + l.length + '</h3><span class="ps-av"><i><u style="width:' + p + '%"></u></i>' + p + '%</span></div><div class="ps-ta">' + l.map(x => '<button type="button" role="checkbox" aria-checked="' + x.t.fait + '" onclick="psCocher(\'' + x.iv.id + "','" + x.t.id + '\')"><i>' + ptIco(PT_OK, 16) + '</i><span>' + tEsc(x.t.t) + '</span></button>').join("") + '</div></section>';
}
const psTuiles = () => '<div class="ps-2"><button type="button" class="ps-b haut" onclick="psPhoto()"><span>' + ptIco(PS_PHOTO, 20) + 'Photo / Signaler</span><small>Ticket • Avancement • Blocage</small></button><button type="button" class="ps-b haut" onclick="psVoir(\'planning\')"><span>' + ptIco(PS_PLAN, 20) + 'Planning</span><small>Semaine</small></button></div>';
function psCamionHtml(poste) {
    if (!ckD || ptD.regime !== "chantier") return ""; const e = psCamionEtat(), v = e.v, nom = v ? tEsc([v.nom, v.immatriculation].filter(Boolean).join(" ")) : "", imm = v && v.immobilise;
    const [t, p, ton] = imm ? [nom + " • Ne pas utiliser", "Immobilisé", "ko"] : e.sig.length ? ["Camion • " + tEsc(e.sig.slice(0, 2).map(s => s.t + " : " + CK_ETATS[s.e].toLowerCase()).join(", ")) + (e.sig.length > 2 ? " et " + (e.sig.length - 2) + " de plus" : ""), "Signalé", "ko"]
        : e.fait ? ["Camion OK <u>• " + (v && tEsc(v.immatriculation || v.nom) || "Outillage complet") + "</u>", "Vérifié", ""] : ["Camion • " + (!poste && v && tEsc(v.immatriculation || "") || nom || "Outillage"), poste ? "À vérifier" : "À confirmer", "moyen"];
    return '<button type="button" class="ps-b" onclick="psCamion()">' + ptIco(PS_CAMION, 23) + '<span>' + t + '</span>' + psPas(p, ton) + (poste ? "" : ptIco(PS_CHEVRON, 17)) + '</button>';
}

/* ---------- Actions ---------- */
function psPointer(a, trajet) { if (ckOccupe) return; document.querySelectorAll("#ps-haut button").forEach(b => b.disabled = true); ckEl("ps-haut").psHtml = null; ptPointer(a, trajet); if (!ckOccupe) psRendre(); }   // un refus immédiat rend la main ; sinon la réponse du serveur redessine
function psCommencer() {
    if (!psChoix().v) { toast("Choisissez votre chantier."); return; }
    psConfirme = Date.now(); psPointer("debut", ckEl("ps-dep") ? psDepart() : null);
}
/* D'où part la journée : dernier choix gardé sur le téléphone, car il change rarement */
const psDepart = () => { if (psChoix().v === "depot") return "depot"; try { return localStorage.getItem("assawin_depart") === "depot" ? "depot" : "chantier"; } catch (e) { return "chantier"; } };
function psPartir(k) { bioSet("assawin_depart", k); psRendre(); }
const psDepartHtml = () => { const v = psDepart(), seul = psChoix().v === "depot"; return '<div class="ps-tr" id="ps-dep" role="group" aria-label="Lieu de départ"><span>Je pars du</span>' + ["depot", "chantier"].map(k => '<button type="button" aria-pressed="' + (v === k) + '"' + (seul && k !== "depot" ? " disabled" : "") + ' onclick="psPartir(\'' + k + '\')">' + PT_TRAJET[k] + '</button>').join("") + '</div>'; };
function psRetour(k) { ckFermer(); psPointer("sortie", k); }
function psFinir() {
    const c = ptD.pointages.find(p => p.id === ptD.courant); if (!c) return;
    if (ptD.regime !== "bureau") {   // le choix du lieu vaut confirmation
        ckModal("Fin de journée", '<p style="margin:0">Il est ' + psHeure() + '. Où terminez-vous ?</p><div class="ps-choix">' + [["depot", "Retour au dépôt", "Je suis revenu au dépôt"], ["chantier", "Depuis le chantier", "Je rentre directement"]].map(x => '<button type="button" class="ps-b" onclick="psRetour(\'' + x[0] + '\')">' + ptIco(PS_LIEU, 24) + '<span>' + x[1] + '<small>' + x[2] + '</small></span>' + ptIco(PS_CHEVRON, 19) + '</button>').join("") + '</div>');
        return;
    }
    if ((c.pause || ptD.minutes_jour < 300) && !confirm("Terminer la journée à " + psHeure() + " ?")) return;   // sans pause après 5 h, pointage.js pose déjà sa question
    psPointer("sortie");
}
const psRelever = (points, veh) => { const c = ptD.pointages.find(p => p.id === ptD.courant); return ckApi("/releves", "POST", { fiche: "vehicule", vehicule_id: veh || null, chantier: (c ? c.lieu_libelle : psChoix().nom) || null, km: null, points }); };
/* Réponse rapide, sans clavier : « Vu » marque la consigne lue ; « Sur place » écrit à la direction ; un manque ou un retard remonte en alerte, avec le chantier */
function psRepondre(r) {
    const c = ptD.pointages.find(p => p.id === ptD.courant); if (!c) return; const k = psConsigne(c), d = psDits()[k.id] = psDits()[k.id] || {}, ou = c.lieu_libelle;
    if (d[r] || r === "vu" && k.lu) { toast("Déjà envoyé à la direction"); return; }
    ckFaire(async () => {
        if (r === "vu" && k.msg) await eqApi("/ouvrier/messages/" + k.id + "/lu", "POST", null, ouvJeton);
        else if (r === "vu" || r === "place") await eqApi("/ouvrier/messages", "POST", { texte: (r === "vu" ? "Consigne vue" : "Sur place") + " • " + ou }, ouvJeton);
        else await eqApi("/ouvrier/alertes", "POST", { kind: "alerte", motif: r, texte: "", chantier: ou }, ouvJeton);
        d[r] = true; bioSet("assawin_mur", JSON.stringify(psDit)); psRendre(); toast(r === "vu" ? "La direction voit que vous avez lu" : PS_REPONSES.find(x => x[0] === r)[1] + " : envoyé à la direction"); ouvCharger();
    });
}
function psCocher(iv, id) {   // la case change tout de suite ; elle revient en arrière si le serveur refuse
    if (ckOccupe) return; const x = _ouvDonnees.interventions.find(y => y.id === iv), t = x.taches.find(y => y.id === id), avant = Object.assign({}, t); t.fait = !t.fait; t.le = t.fait ? new Date().toISOString() : null; psRendre();
    ckFaire(async () => {
        let r, d = null; try { r = await fetch(API_URL + "/api/v1/interventions/ouvrier/" + iv + "/taches/" + id, { method: "POST", headers: { "Content-Type": "application/json", "X-Ouvrier-Token": ouvJeton }, body: JSON.stringify({ fait: t.fait }) }); d = await r.json().catch(() => null); }
        catch (e) { Object.assign(t, avant); psRendre(); throw new Error("Pas de réseau : la tâche n'est pas enregistrée."); }
        if (!r.ok) { Object.assign(t, avant); psRendre(); throw new Error(msgErreur(d, "Action impossible", r.status)); }
        const y = _ouvDonnees.interventions.find(z => z.id === iv); if (y) y.taches = d.taches; psRendre();
    });
}
function psCamion() {
    const e = psCamionEtat(), revoir = e.sig.length || !e.fait;
    ckModal("Camion et outillage", (e.sig.length ? '<div class="ck-sec"><h3>Déjà signalé aujourd\'hui</h3>' + e.sig.map(s => '<div class="ck-dt"><span>' + tEsc(s.t) + '</span><span class="ck-dr"><b class="ko">' + CK_ETATS[s.e] + '</b></span></div>').join("") + '</div>' : "") +
        (revoir ? '<button type="button" class="chip-btn" style="min-height:52px" onclick="psToutPret()">' + (e.sig.length ? "C'est réglé, tout est prêt" : "Tout est prêt") + '</button>' : "") +
        '<div class="ck-champs"><label>Que voulez-vous signaler ?<input type="text" id="ps-quoi" maxlength="160" placeholder="Ex. perforateur, pneu avant" autocomplete="off"></label></div><div class="ck-choix" id="ps-etat" role="group" aria-label="État">' + ["manquant", "remplacer", "revoir"].map((k, i) => '<button type="button" data-e="' + k + '" aria-pressed="' + !i + '" onclick="psEtat(this)">' + CK_ETATS[k] + '</button>').join("") + '</div>' +
        (ckD.vehicules.length ? '<div class="ck-champs"><label>Véhicule<select id="ps-veh"><option value="">Non précisé</option>' + ckD.vehicules.map(v => '<option value="' + tEsc(v.id) + '"' + (e.v && e.v.id === v.id ? " selected" : "") + '>' + tEsc([v.nom, v.immatriculation].filter(Boolean).join(" · ")) + '</option>').join("") + '</select></label></div>' : "") +
        '<p class="hint-line">' + tEsc(ckD.reglages.responsable || "La direction") + ' reçoit le signalement tout de suite.</p><div class="lot-titre">Checking complet</div><div class="ck-gros">' + (ckD.ma_fiche && ckFiche(ckD.ma_fiche) ? '<button type="button" class="chip-btn" onclick="ckDepart(\'' + ckD.ma_fiche + '\')">Mon matériel<small>' + tEsc(ckFiche(ckD.ma_fiche).titre) + '</small></button>' : "") + '<button type="button" class="chip-btn" onclick="ckDepart(\'vehicule\')">Mon véhicule<small>Papiers, contrôle, sécurité</small></button></div>', '<button type="button" class="btn-primary" onclick="psSignaler()">Envoyer le signalement</button>');
}
function psEtat(b) { b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); }
const psVehChoisi = () => ckEl("ps-veh") ? ckEl("ps-veh").value : "";
function psToutPret() { ckFaire(async () => { await psRelever([{ s: "Avant le départ", t: "Camion et outillage", e: "ok", n: null }], psVehChoisi()); ckFermer(); toast("Camion et outillage vérifiés"); await ckCharger(); }); }
function psSignaler() {
    const t = ckEl("ps-quoi").value.trim(), e = ckEl("ps-etat").querySelector('[aria-pressed="true"]').dataset.e; if (!t) { toast("Écrivez ce qui manque ou ce qui ne va pas."); ckEl("ps-quoi").focus(); return; }
    ckFaire(async () => { await psRelever([{ s: "Signalement", t, e, n: null }], psVehChoisi()); ckFermer(); toast("Signalement envoyé à " + (ckD.reglages.responsable || "la direction")); await ckCharger(); ouvCharger(); });
}
function psPhoto() {
    const c = ptD.regime !== "aucun" && ptD.pointages.find(p => p.id === ptD.courant), x = c || ptD.regime === "aucun" ? null : psChoix(), v = c ? c.projet_id : x && ptD.chantiers.some(y => y.id === x.v) ? x.v : null, nom = c ? c.lieu_libelle : x ? x.nom : "";
    ckModal("Photo ou signalement", '<div class="ps-choix"><button type="button" class="ps-b" onclick="psTicket()">' + ptIco(PS_TICKET, 25) + '<span>Ticket<small>Dépense, plein, fournitures</small></span>' + ptIco(PS_CHEVRON, 19) + '</button>' +
        (v ? '<label class="ps-b">' + ptIco(PS_PHOTO, 25) + '<span id="ps-photo-t">Avancement<small>Photo du chantier ' + tEsc(nom) + '</small></span>' + ptIco(PS_CHEVRON, 19) + '<input type="file" accept="image/*" onchange="psEnvoyerPhoto(this,\'' + tEsc(v) + '\')"></label>' : '<p class="hint-line">Pour une photo de chantier, commencez d\'abord votre journée sur ce chantier.</p>') +
        '<button type="button" class="ps-b" onclick="psBlocage()">' + ptIco(PS_ALERTE, 25) + '<span>Blocage<small>Problème technique, sécurité, accès</small></span>' + ptIco(PS_CHEVRON, 19) + '</button></div>');
}
function psBlocage() {
    ckModal("Signaler un blocage", '<div class="ck-choix" id="ps-bl" role="group" aria-label="Type de blocage">' + AL_MOTIFS.slice(0, 3).map(x => '<button type="button" data-e="' + x[0] + '" aria-pressed="' + (x[0] === "securite") + '" onclick="psEtat(this)">' + x[1] + '</button>').join("") + '</div><div class="ck-champs"><label>Précision (facultatif)<input type="text" id="ps-bl-t" maxlength="300" autocomplete="off" placeholder="Ex. accès au sous-sol fermé"></label></div>', '<button type="button" class="btn-primary" onclick="psBloquer()">Prévenir la direction</button>');
}
function psBloquer() {
    const motif = ckEl("ps-bl").querySelector('[aria-pressed="true"]').dataset.e, texte = ckEl("ps-bl-t").value.trim(), c = ptD.regime !== "aucun" && ptD.pointages.find(p => p.id === ptD.courant);
    ckFaire(async () => { await eqApi("/ouvrier/alertes", "POST", { kind: "alerte", motif, texte, chantier: c ? c.lieu_libelle : null }, ouvJeton); ckFermer(); toast("La direction est prévenue"); ouvCharger(); });
}
function psTicket() { if (dpD) dpNouvelle(); else toast("Les dépenses ne sont pas encore chargées. Réessayez."); }
function psEnvoyerPhoto(inp, projet) {
    const f = inp.files && inp.files[0]; inp.value = ""; if (!f) return;
    dpReduire(f, img => ckFaire(async () => {
        ckEl("ps-photo-t").lastChild.textContent = "Envoi en cours…"; let r;
        try { r = await fetch(API_URL + "/api/v1/photos/ouvrier", { method: "POST", headers: { "Content-Type": "application/json", "X-Ouvrier-Token": ouvJeton }, body: JSON.stringify({ projet_id: projet, image_base64: img }) }); } catch (e) { psPhoto(); throw new Error("Pas de réseau : la photo n'est pas envoyée. Réessayez."); }
        if (!r.ok) { const d = await r.json().catch(() => null); psPhoto(); throw new Error(r.status === 404 && !(d && /chantier/i.test(d.detail)) || r.status === 405 ? "Le serveur n'a pas encore cette fonction." : msgErreur(d, "Photo refusée", r.status)); }
        ckFermer(); toast("Photo ajoutée au chantier");
    }));
}
if (window._ouvDonnees) psRendre();
