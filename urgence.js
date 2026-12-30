/* Intervention rapide : la direction mobilise une équipe en quelques secondes, le salarié répond en un geste, l'accord s'inscrit au planning. */
let urD = null, urL = [], urVue = null, urTimer = null, urSonnees = new Set();
const UR_DELAIS = [["immediat", "Immédiat"], ["jour", "Aujourd'hui"], ["demain", "Demain 07h00"]];
const urIco = (d, w) => '<svg class="ic-t" width="' + (w || 18) + '" height="' + (w || 18) + '" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
const UR_TRI = '<path d="M12 4 3 19.500h18zM12 10v4.500M12 17v.2"/>', UR_CLOCHE = '<path d="M6 17v-6a6 6 0 0 1 12 0v6l1.500 2h-15zM10 21h4M3 8a8 8 0 0 1 2.500-4M21 8a8 8 0 0 0-2.500-4"/>', UR_OUI = '<path d="m5.500 12.500 4 4 9-10"/>', UR_NON = '<path d="m6.500 6.500 11 11M17.500 6.500l-11 11"/>', UR_LIEU = '<path d="M12 21c4-4.500 6.500-7.600 6.500-10.700a6.500 6.500 0 0 0-13 0C5.500 13.400 8 16.500 12 21z"/><circle cx="12" cy="10.300" r="2.300"/>';
async function urApi(chemin, methode, corps, jeton) {
    let r; try { r = await fetch(API_URL + "/api/v1/urgences" + chemin, { method: methode || "GET", headers: jeton ? { "Content-Type": "application/json", "X-Ouvrier-Token": jeton } : authHeaders(), body: corps ? JSON.stringify(corps) : undefined }); }
    catch (e) { throw new Error(methode ? "Pas de réseau : rien n'est parti. Appelez directement." : "Pas de réseau."); }
    let d = null; try { d = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error(msgErreur(d, "Action impossible", r.status));
    return d;
}

/* ---------- Direction : déclencher ---------- */
function urOuvrir(dest) {
    ckFaire(async () => {
        urD = await urApi("/choix"); urVue = null; const opt = (v, l) => '<option value="' + tEsc(v) + '">' + tEsc(l) + '</option>', gr = (t, l) => l.length ? '<optgroup label="' + t + '">' + l.join("") + '</optgroup>' : "";
        const sec = (t, h) => '<section class="ur-sec"><h3>' + t + '</h3>' + h + '</section>';
        ckModal("Intervention rapide", '<div class="ur-form ck-champs" oninput="apMaj(event);urMaj()">' + sec("Lieu et salariés à prévenir", '<label>Lieu de l\'intervention (client ou chantier)<select id="ur-lieu"><option value="">Choisir</option>' + opt("libre", "Autre adresse…") + gr("Chantiers", urD.chantiers.map(c => opt("p:" + c.id, c.nom))) + gr("Clients", urD.clients.map(c => opt("c:" + c.id, c.nom))) + '</select></label>' +
            '<div id="ur-adr" class="ur-adr"></div><label id="ur-libre-l" style="display:none">Adresse de l\'urgence<input type="text" id="ur-libre" maxlength="200" autocomplete="street-address" placeholder="N°, rue, ville"></label><label>Salariés à prévenir<select id="ur-dest"></select></label><div id="ur-qui" class="hint-line" aria-live="polite"></div>') +
            sec("Degré d'urgence et consigne", '<div class="ur-delais" role="group" aria-label="Degré d\'urgence">' + UR_DELAIS.map((d, i) => '<button type="button" data-d="' + d[0] + '" aria-pressed="' + !i + '" onclick="urDelai(this)">' + d[1] + '</button>').join("") + '</div><label>Consigne<textarea id="ur-consigne" rows="2" maxlength="500" placeholder="Ex. fuite d\'eau chaude, couper l\'arrivée"></textarea></label>') +
            sec("Matériel et appro", apChamps(null, true)) + '</div>',
            '<div class="ur-envoi"><div id="ur-reste" aria-live="polite"></div><button type="button" class="btn-primary ur-rouge" id="ur-ok" onclick="urDeclencher()">' + urIco(UR_TRI, 20) + 'Envoyer l\'alerte urgente</button></div>');
        apSite = null; urEquipes(); if (dest && [...ckEl("ur-dest").options].some(o => o.value === dest)) ckEl("ur-dest").value = dest; apMaj(); urMaj();
    });
}
const urDemain = () => ckEl("ck-modal").querySelector('.ur-delais [aria-pressed="true"]').dataset.d === "demain", urLibre = m => !(urDemain() ? m.absent_demain : m.absent), urVises = dest => urD.membres.filter(m => ivVise(m, dest) && (/^membre:/.test(dest) || urLibre(m)));
function urEquipes() {   // le nombre de salariés présents suit le jour choisi
    const s = ckEl("ur-dest"), garde = s.value, nb = d => urVises(d).length, opt = (v, l) => '<option value="' + tEsc(v) + '">' + tEsc(l) + '</option>', avec = (l, tous) => l.filter(x => tous || nb(x[0])).map(x => opt(x[0], x[1] + (nb(x[0]) ? " · " + nb(x[0]) + " dispo" : " · aucun")));
    const corps = urD.corps.map(c => ["corps:" + c[0], c[1]]).concat([...new Set(urD.membres.map(m => m.corps).filter(c => c && !teamConnu(c)))].map(c => ["corps:" + c, c])), eq = Array.from({ length: TEAM_NB }, (_, i) => ["equipe:" + (i + 1), "Équipe " + (i + 1)]), gr = (t, l) => l.length ? '<optgroup label="' + t + '">' + l.join("") + '</optgroup>' : "";
    s.innerHTML = '<option value="">' + (urD.membres.length ? "Choisir" : "Aucun salarié : ajoutez-en dans Entreprise, Équipe") + '</option>' + gr("Métiers", avec(corps, true)) + gr("Équipes", avec(eq)) + gr("Salariés", urD.membres.map(m => opt("membre:" + m.id, m.nom + (urLibre(m) ? "" : " (noté absent)")))) + (urD.membres.length ? opt("tous", "Toute l'équipe · " + nb("tous") + " dispo") : "");
    if ([...s.options].some(o => o.value === garde)) s.value = garde;
}
function urDelai(b) { b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); urEquipes(); urMaj(); }
function urMaj() {
    const l = ckEl("ur-lieu").value, d = ckEl("ur-dest").value, x = l && l !== "libre" ? (l[0] === "p" ? urD.chantiers : urD.clients).find(c => c.id === l.slice(2)) : null, v = d ? urVises(d) : [];
    ckEl("ur-libre-l").style.display = l === "libre" || (x && !x.adresse) ? "" : "none"; ckEl("ur-adr").innerHTML = x && x.adresse ? urIco(UR_LIEU, 16) + tEsc(x.adresse) : "";
    const site = l === "libre" ? ckEl("ur-libre").value.trim() : x ? x.adresse || ckEl("ur-libre").value.trim() : ""; if ((site || null) !== apSite) apChantierChange(site);
    const nc = new Set(urD.clients.map(c => urNom(c.nom))), dbl = v.filter(m => nc.has(urNom(m.nom)));   // un client inscrit par erreur dans l'équipe recevrait l'alerte
    ckEl("ur-qui").innerHTML = !d ? "Seuls les salariés choisis ici sont prévenus, pas le client." : v.length ? "Prévenus : " + tEsc(v.map(m => m.nom).join(", ")) + (dbl.length ? "" : ". Le client n'est pas prévenu.") + (dbl.length ? '<div class="ck-alerte">' + tEsc(dbl.map(m => m.nom).join(", ")) + " : ce nom est aussi dans vos clients. Si c'est le client, retirez-le de l'équipe avant d'envoyer.</div>" : "") + urSansTel(v) : "Aucun salarié disponible dans cette équipe.";
    const q = urManque(); ckEl("ur-reste").textContent = q.length ? "Il manque : " + q.map(x => x[1]).join(", ") : "";
    const e = ckEl("ur-err"), m = e && q.find(x => x[0] === e.dataset.pour); if (m) e.textContent = m[2]; else if (e) urErreur(null);
}
/* Sans l'application Android ouverte à son nom, un salarié ne reçoit aucune notification : la direction doit le savoir avant de compter dessus */
const urSansTel = l => {
    const s = l.filter(m => m.telephone === false), n = s.map(m => m.nom); if (!n.length) return "";
    return '<div class="ck-alerte">' + tEsc(n.length > 3 ? n.slice(0, 3).join(", ") + " et " + (n.length - 3) + (n.length > 4 ? " autres" : " autre") : n.join(", ")) + " : aucun téléphone relié, donc pas de notification. L'alerte s'affichera à l'ouverture de l'espace salarié. Appelez aussi." +
        (n.length === 1 && window.ASSAWIN_NATIF ? '<button type="button" class="chip-btn" style="display:block;width:100%;margin-top:10px;min-height:48px" onclick="urRelier(\'' + tEsc(s[0].membre_id || s[0].id) + '\')">Relier ce téléphone</button>' : "") + '</div>';
};
/* Application Android : ce téléphone passe à l'espace du salarié, sans lien à copier. Le redémarrage l'enregistre au nom du salarié. */
async function urRelier(id) {
    try {
        const m = (await eqApi("/")).membres.find(x => x.id === id); if (!m || !m.token) { toast("Ce salarié n'est plus dans l'équipe."); return; }
        if (!confirm("Relier ce téléphone à " + m.nom + " ?\n\nIl recevra ses alertes, et non plus celles de la direction. Pour revenir : « Messages, heures et profil », « Quitter ce profil », puis reconnectez-vous.")) return;
        bioSet(OUV_CLE, m.token); location.href = location.pathname;
    } catch (e) { toast(e.message); }
}
const urNom = n => (n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).sort().join(" ");
function urManque() {   // [case, nom court, phrase], dans l'ordre de l'écran
    const l = ckEl("ur-lieu").value, d = ckEl("ur-dest").value, q = [];
    if (!l) q.push(["ur-lieu", "le lieu", "Choisissez le client ou le chantier où intervenir."]);
    if (l === "libre" && ckEl("ur-libre").value.trim().length < 4) q.push(["ur-libre", "l'adresse", "Écrivez l'adresse de l'urgence."]);
    if (!d) q.push(["ur-dest", "les salariés à prévenir", urD.membres.length ? "Choisissez les salariés à prévenir." : "Aucun salarié : ajoutez-en dans Entreprise, Équipe."]);
    else if (!urVises(d).length) q.push(["ur-dest", "un salarié disponible", "Personne n'est disponible ici. Choisissez une autre équipe ou un salarié."]);
    if (ckEl("ur-consigne").value.trim().length < 3) q.push(["ur-consigne", "la consigne", "Écrivez ce qu'il faut faire, par exemple « Apporter l'enduit »."]);
    if (apAttendu() && !apValide()) q.push(["ap-adr", "l'adresse de retrait", "Écrivez où récupérer le matériel."]);
    return q;
}
function urErreur(m) {   // une seule case signalée à la fois, avec sa phrase juste au-dessus
    const v = ckEl("ur-err"); if (v) { const c = ckEl(v.dataset.pour); if (c) { c.removeAttribute("aria-invalid"); c.removeAttribute("aria-describedby"); } v.remove(); }
    if (!m) return; const c = ckEl(m[0]), e = document.createElement("span"); e.id = "ur-err"; e.dataset.pour = m[0]; e.setAttribute("role", "alert"); e.textContent = m[2];
    c.before(e); c.setAttribute("aria-invalid", "true"); c.setAttribute("aria-describedby", "ur-err"); c.focus({ preventScroll: true }); c.closest("label").scrollIntoView({ block: "center" });
}
function urDeclencher() {
    const q = urManque(); if (q.length) { urErreur(q[0]); return; }
    const l = ckEl("ur-lieu").value, id = l.slice(2);
    ckFaire(async () => {
        const u = await urApi("/", "POST", { projet_id: l[0] === "p" ? id : null, client_id: l[0] === "c" ? id : null, adresse: ckEl("ur-libre").value.trim() || null, dest: ckEl("ur-dest").value, delai: ckEl("ck-modal").querySelector('.ur-delais [aria-pressed="true"]').dataset.d, consigne: ckEl("ur-consigne").value.trim(), materiel: apAttendu() ? apLire() : null });
        urL = [u].concat(urL); const relies = u.reponses.filter(r => r.telephone !== false); vxConfirmer((relies.length ? "Alerte envoyée à " + (relies.length > 3 ? ckS(relies.length, "salarié") : relies.map(r => r.nom).join(", ")) : "Alerte enregistrée, mais aucun téléphone n'est relié : appelez") + (u.lieu ? ". Lieu : " + u.lieu : "") + "."); urSuivi(u.id); urBandeau(); urRythme(); apCharger();
    });
}

/* ---------- Direction : suivi en direct ---------- */
const urQuand = iso => new Date(iso).toLocaleString("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit" });
function urSuiviHtml(u) {
    const o = u.reponses.filter(r => r.reponse === "oui"), att = u.reponses.filter(r => !r.reponse), fin = u.statut !== "ouverte", l = r => '<div class="ur-rep ' + (r.reponse || "att") + '">' + urIco(r.reponse === "oui" ? UR_OUI : r.reponse === "non" ? UR_NON : '<circle cx="12" cy="12" r="8"/><path d="M12 8v4.500l2.500 1.500"/>') + '<b>' + tEsc(r.nom) + '</b><span>' + (r.reponse === "oui" ? "Intervient" : r.reponse === "non" ? "Indisponible" : fin ? "Sans réponse" : r.vu ? "Alerte reçue" : r.telephone === false ? "Téléphone non relié" : "En attente") + (r.minutes !== null ? (!r.reponse ? "" : r.minutes ? " · répondu en " + r.minutes + " min" : " · répondu en moins d'une minute") : "") + '</span></div>';
    return '<div class="ur-carte"><small>Lieu de l\'intervention</small><div class="pt-tete"><b>' + tEsc(u.lieu) + '</b><span class="pl-u">' + (u.statut === "annulee" ? "Annulée" : fin ? "Terminée" : tEsc(u.delai_libelle)) + '</span></div>' + (u.adresse && u.adresse !== u.lieu ? '<div class="ur-adr">' + urIco(UR_LIEU, 16) + tEsc(u.adresse) + '</div>' : "") + '<p>' + tEsc(u.consigne) + '</p><small>' + tEsc(u.equipe) + " · déclenchée " + urQuand(u.created_at) + '</small></div>' + (u.materiel || []).map(a => apCarte(a, u.statut === "annulee" ? "" : "dir")).join("") +
        '<h3 class="ur-h">' + (o.length ? ckS(o.length, "salarié") + (o.length > 1 ? " interviennent" : " intervient") : fin ? "Personne n'est intervenu" : "Salariés prévenus") + '</h3>' + u.reponses.map(l).join("") + (fin ? "" : urSansTel(att.filter(r => !r.vu))) + (!fin && !o.length && !att.length ? '<div class="ck-alerte">Tout le monde est indisponible. Mobilisez une autre équipe ou appelez.</div>' : "") + (o.length && u.statut !== "annulee" ? '<p class="hint-line">Inscrit au planning Équipes et chantiers.</p>' : "") +
        (u.statut !== "annulee" ? '<button type="button" class="chip-btn iv-suppr" onclick="urClore(\'' + u.id + '\',true)">Annuler l\'intervention</button>' : "");
}
function urSuivi(id) {
    const f = () => { const u = urL.find(x => x.id === id); if (!u) { toast("Cette intervention n'est plus dans la liste récente."); return; } urVue = id; ckModal("Intervention rapide", '<div id="ur-suivi">' + urSuiviHtml(u) + '</div>', u.statut === "ouverte" ? '<button type="button" class="pt-go2" onclick="urClore(\'' + id + '\')">Terminer l\'alerte</button>' : ""); };
    if (urL.some(x => x.id === id)) f(); else urCharger().then(f);
}
function urClore(id, annuler) {
    if (!confirm(annuler ? "Annuler cette intervention ? Elle sera retirée du planning et les salariés seront prévenus." : "Terminer l'alerte ? Ceux qui n'ont pas répondu ne seront plus sollicités.")) return;
    ckFaire(async () => { const u = await urApi("/" + id + "/clore", "POST", { annuler: !!annuler }); urL = urL.map(x => x.id === id ? u : x); ckFermer(); urBandeau(); toast(annuler ? "Intervention annulée" : "Alerte terminée"); apCharger(); if (ckEl("view-planning").classList.contains("active")) agCharger(); });
}
async function urCharger() {
    if (typeof token === "undefined" || !token) return; const avant = JSON.stringify(urL.map(u => u.reponses.map(r => r.reponse)));
    try { urL = (await urApi("/")).urgences; } catch (e) { return; }
    urBandeau(); const u = urVue && urL.find(x => x.id === urVue), z = ckEl("ur-suivi"); if (u && z) z.innerHTML = urSuiviHtml(u);
    if (avant !== JSON.stringify(urL.map(x => x.reponses.map(r => r.reponse))) && avant !== "[]" && ckEl("view-planning").classList.contains("active")) agCharger();
}
function urBandeau() { if (window.acMaj) acMaj(); }
function urRythme() {   // toutes les 5 s tant qu'une alerte attend une réponse et que l'écran est allumé, sinon chaque minute
    clearTimeout(urTimer); const vif = urL.some(u => u.statut === "ouverte" && u.reponses.some(r => !r.reponse));
    urTimer = setTimeout(async () => { if (!document.hidden) await urCharger(); urRythme(); }, vif ? 5000 : 60000);
}
(() => { const f = window.apresConnexion; window.apresConnexion = function (j, v) { f(j, v); urCharger().then(urRythme); }; if (typeof token !== "undefined" && token) urCharger().then(urRythme); })();

/* ---------- Salarié ---------- */
function urOuvRendre(l) {
    const z = ckEl("ouv-urgences"); if (!z) return; l = l || []; z.style.display = l.length ? "" : "none";
    const neuves = l.filter(u => !u.reponse && !urSonnees.has(u.id)); if (neuves.length) { neuves.forEach(u => urSonnees.add(u.id)); try { navigator.vibrate && navigator.vibrate([400, 150, 400, 150, 400]); } catch (e) {} try { msgBip(); } catch (e) {} }
    const html = l.map(u => {
        const enCours = ptD && ptD.pointages && ptD.pointages.some(p => p.id === ptD.courant && p.urgence);
        return '<div class="ur-ban' + (u.reponse ? " repondu" : "") + '" role="alert"><div class="pt-tete"><b>' + urIco(UR_CLOCHE, 20) + (u.reponse === "oui" ? "Vous intervenez" : "Urgence") + '</b><span>' + tEsc(u.delai_libelle) + '</span></div><h3>' + tEsc(u.lieu) + '</h3>' + (u.adresse ? '<a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(u.adresse) + '">' + urIco(UR_LIEU, 16) + (u.adresse === u.lieu ? "Itinéraire" : tEsc(u.adresse)) + '</a>' : "") + '<p>' + tEsc(u.consigne) + '</p>' + apResume(u.materiel) + (u.autres.length ? '<small>' + tEsc(u.autres.join(", ")) + (u.autres.length > 1 ? " interviennent" : " intervient") + ' déjà.</small>' : "") +
            (u.reponse === "oui" ? (u.pointee || enCours || ptD && ptD.regime === "aucun" || u.jour > (ptD ? ptD.jour : u.jour) ? "" : '<button type="button" class="ur-pt" onclick="urPointer(\'' + u.id + '\')">Pointer le début de l\'intervention</button>') + (u.pointee ? "" : '<button type="button" class="ur-txt" onclick="urRepondre(\'' + u.id + '\',\'non\')">Je ne peux plus intervenir</button>')
                : u.reponse === "non" ? '<button type="button" class="ur-txt" onclick="urRepondre(\'' + u.id + '\',\'oui\')">Finalement, j\'interviens</button>' : '<div class="ur-deux"><button type="button" class="oui" onclick="urRepondre(\'' + u.id + '\',\'oui\')">' + urIco(UR_OUI, 20) + 'J\'interviens</button><button type="button" class="non" onclick="urRepondre(\'' + u.id + '\',\'non\')">' + urIco(UR_NON, 20) + 'Indisponible</button></div>') + '</div>';
    }).join(""); if (z.dataset.h !== html) { z.dataset.h = html; z.innerHTML = html; }
}
function urRepondre(id, reponse) {
    ckFaire(async () => { document.querySelectorAll("#ouv-urgences button").forEach(b => b.disabled = true); try { urOuvRendre((await urApi("/ouvrier/" + id + "/reponse", "POST", { reponse }, ouvJeton)).urgences); toast(reponse === "oui" ? "La direction est prévenue. L'intervention est dans votre planning." : "La direction est prévenue."); ouvCharger(); }
        catch (e) { ckEl("ouv-urgences").dataset.h = ""; ouvCharger(); throw e; } });
}
function urPointer(id) {
    if (ptD && ptD.courant && !confirm("Votre pointage en cours sera arrêté maintenant, puis l'intervention commencera. Continuer ?")) return;
    ckFaire(async () => { ptRecevoir(await ptApi("/ouvrier", "POST", { action: "debut", urgence_id: id }, ouvJeton)); const p = ptD.pointages.filter(x => !x.annule).pop(); vxConfirmer("Début d'intervention enregistré" + (p && p.debut ? " à " + ptHm(p.debut) : "") + "."); ouvCharger(); });
}
if (window._ouvDonnees) urOuvRendre(_ouvDonnees.urgences);
