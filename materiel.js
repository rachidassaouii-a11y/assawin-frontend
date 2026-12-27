/* Matériel de l'entrepôt : échafaudage, étais, bétonnières, groupes, engins… Il part, il revient : on suit où il est et quand il doit rentrer.
   Second onglet de l'écran Stock entrepôt ; utilise les outils de stock.js et checking.js. */
let mtD = null, mtFiltre = null, mtTexte = "", mtM = null, skOnglet = "stock";
const MT_ICO = {
    echafaudage: '<path d="M5 3v18M19 3v18M5 8h14M5 15h14M5 15 19 8M3 21h4M17 21h4"/>', etais: '<path d="M8 3v18M16 3v18M5.500 3h5M13.500 3h5M5.500 21h5M13.500 21h5M6.500 12h3M14.500 12h3"/>', coffrage: '<rect x="3" y="6" width="18" height="12" rx="1"/><path d="M9 6v12M15 6v12M3 12h18"/>',
    betonniere: '<path d="m6 5 9-2 3 8-7 4-5-3z"/><path d="m10 15-3 6M13 14l4 7M5 21h14"/>', vibreur: '<rect x="3" y="4" width="8" height="6" rx="1.500"/><path d="M11 7h3a4 4 0 0 1 4 4v3M16.500 14h3v6.500h-3z"/>', groupe: '<rect x="3" y="7" width="18" height="11" rx="2"/><path d="M6 18v2.500M18 18v2.500M12.500 9 10 13h4l-2.500 3.500"/>',
    minipelle: '<path d="M3 20h11M4 17h9a1.500 1.500 0 0 1 0 3H4a1.500 1.500 0 0 1 0-3zM5 17v-6h6v6M11 13l4-8 5 5-1 4M17 14h4l-1.500 3z"/>', camiongrue: '<path d="M2 17V9h5v8M7 15h15v2M7 12l13-8v5M18.800 9h2.400"/><circle cx="6" cy="18.500" r="2"/><circle cx="17" cy="18.500" r="2"/>', basevie: '<path d="M3 7h18v12H3zM2 7l2-3h16l2 3M7 19v-7h4v7M14 11h4v3h-4z"/>', autre: '<path d="M14.500 6.500a4 4 0 0 0-5 5L4 17l3 3 5.500-5.500a4 4 0 0 0 5-5L15 12l-3-3z"/>' };
const mtIco = (m, t) => urIco(MT_ICO[m.famille] || MT_ICO.autre, t || 22), mtQ = (n, m) => m.unite === "u" ? Number(n).toLocaleString("fr-FR") : skQ(n, m.unite), mtSeul = m => m.unite === "u" && m.quantite === 1;
const mtT = v => Number(v).toLocaleString("fr-FR") + "\u00a0t", mtJ = d => new Date(d + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }), mtDe = id => mtD.materiels.find(m => m.id === id);
const mtSort = m => m.places.filter(p => p.lieu === "chantier"), mtPanne = m => m.places.filter(p => p.lieu === "reparation"), mtRetard = m => m.places.some(p => p.retard), mtRouge = m => mtRetard(m) || m.controle === "echu";
async function mtApi(chemin, methode, corps) {
    let r; try { r = await fetch(API_URL + "/api/v1/materiel" + chemin, { method: methode || "GET", headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()), body: corps ? JSON.stringify(corps) : undefined }); }
    catch (e) { throw new Error(methode ? "Pas de réseau : rien n'est enregistré." : "Pas de réseau."); }
    let d = null; try { d = await r.json(); } catch (e) {}
    if (!r.ok) { const e = new Error(msgErreur(d, "Action impossible", r.status)); e.status = r.status; throw e; }
    return d;
}
async function mtCharger() { mtD = await mtApi("/"); if (window.acMaj) acMaj(); if (skOnglet === "materiel" && ckEl("view-stock").classList.contains("active")) mtRendre(); }

/* ---------- Onglets de l'écran ---------- */
function skOngletChoisir(o) { skOnglet = o; ckEl("sk-onglets").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.o === o)); if (o === "stock") skOuvrir(); else mtOuvrir(); }
function skNouveau() { if (skOnglet === "stock") { if (skD) skEditer(); } else if (mtD) mtEditer(); }
function mtOuvrir() {
    if (!mtD) ckEl("sk-contenu").innerHTML = '<div class="vide">Chargement…</div>'; else mtRendre();
    mtCharger().catch(e => { if (skOnglet !== "materiel") return; if (!mtD || e.status) ckEl("sk-contenu").innerHTML = '<div class="vide">' + tEsc(e.status === 404 ? "Le serveur n'a pas encore cette fonction." : e.message) + '</div>'; else toast(e.message); });
}
const MT_F = { depot: [m => m.disponible > 0, "ok", "À l'entrepôt", "Disponible"], chantier: [m => mtSort(m).length > 0, "bleu", "Sur chantier", "Sorti"], panne: [m => mtPanne(m).length > 0, "mod", "En réparation", "Indisponible"] };
function mtRendre() {
    const L = mtD.materiels;
    if (!L.length) { ckEl("sk-contenu").innerHTML = '<div class="po"><div class="po-carte sk-vide">' + urIco(MT_ICO.echafaudage, 40) + '<b>Aucun matériel enregistré</b><p>Échafaudage, étais, bétonnières, groupes électrogènes, mini-pelles : ajoutez-les pour savoir où ils sont.</p><button type="button" class="btn-primary ck-large" onclick="mtEditer()">Ajouter un matériel</button></div></div>'; return; }
    const tuile = k => { const n = L.filter(MT_F[k][0]).length; return '<button type="button" aria-pressed="' + (mtFiltre === k) + '" onclick="mtFiltrer(\'' + k + '\')"><small>' + MT_F[k][2] + '</small><b>' + n + '</b><i class="' + MT_F[k][1] + '"><u style="width:' + n / L.length * 100 + '%"></u></i><small>' + MT_F[k][3] + '</small></button>'; }, g = new Map();
    L.forEach(m => mtSort(m).forEach(p => { const k = p.projet_id; if (!g.has(k)) g.set(k, { nom: p.nom, l: [] }); g.get(k).l.push([m, p]); }));
    ckEl("sk-contenu").innerHTML = '<div class="po sk"><div class="sk-act deux"><button type="button" class="btn-primary" onclick="mtBouger(null,null,\'chantier\')">Envoyer sur chantier</button><button type="button" class="pt-go2" onclick="mtRetours()">Retour entrepôt</button></div>' +
        '<div class="po-tuiles">' + ["depot", "chantier", "panne"].map(tuile).join("") + '</div><input type="search" class="sk-rech" aria-label="Chercher un matériel" placeholder="Chercher : nom, chantier, immatriculation" value="' + tEsc(mtTexte) + '" oninput="mtTexte=this.value;mtLister()">' +
        '<div class="po-bande"><span id="sk-titre"></span><button type="button" class="po-tout" id="sk-tout" onclick="mtFiltrer(null)">Tout afficher</button></div><div class="po-liste" id="sk-liste"></div>' +
        [...g.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr")).map(c => '<div class="po-carte"><div class="pt-tete"><b>' + tEsc(c.nom) + '</b><small>' + ckS(c.l.length, "matériel") + ' sur place</small></div>' + c.l.map(([m, p]) => '<div class="ck-dt sk-m"><span><b>' + tEsc(m.nom) + '</b><small' + (p.retard ? ' class="mt-tard"' : "") + '>' + mtQuand(p) + '</small></span><b>' + mtQ(p.quantite, m) + '</b></div>').join("") + '</div>').join("") + '</div>';
    mtLister();
}
const mtQuand = p => "Depuis le " + mtJ(p.depuis) + (p.retour_prevu ? (p.retard ? " · devait revenir le " : " · retour le ") + mtJ(p.retour_prevu) : "");
function mtFiltrer(k) { mtFiltre = mtFiltre === k ? null : k; mtRendre(); }
function mtLister() {
    const t = normalizeForMatch(mtTexte), l = mtD.materiels.filter(m => (!mtFiltre || MT_F[mtFiltre][0](m)) && (!t || normalizeForMatch([m.nom, m.famille_nom, m.identifiant, m.emplacement, ...m.places.map(p => p.nom)].filter(Boolean).join(" ")).includes(t))).sort((a, b) => mtRouge(b) - mtRouge(a) || a.nom.localeCompare(b.nom, "fr"));
    const ou = m => m.places.length ? m.places.map(p => tEsc(p.nom) + (mtSeul(m) ? "" : " : " + mtQ(p.quantite, m))).join("<br>") : m.emplacement ? tEsc(m.emplacement) : "À l'entrepôt";   // ce qui est dehors ; le disponible est à droite
    const etat = m => mtRetard(m) ? ["En retard", ""] : m.controle === "echu" ? ["Contrôle", "dépassé"] : mtSeul(m) ? m.disponible ? ["Disponible", "", "ok"] : mtPanne(m).length ? ["Réparation", "", "mod"] : ["Sorti", mtSort(m)[0].retour_prevu ? "retour " + mtJ(mtSort(m)[0].retour_prevu) : ""] : [mtQ(m.disponible, m), "dispo sur " + Number(m.quantite).toLocaleString("fr-FR"), m.disponible ? "ok" : ""];
    ckEl("sk-titre").textContent = (mtFiltre ? MT_F[mtFiltre][2] : "Matériel") + " • " + l.length; ckEl("sk-tout").style.display = mtFiltre ? "" : "none";
    ckEl("sk-liste").innerHTML = l.length ? l.map(m => { const e = etat(m); return '<button type="button"' + (mtRouge(m) ? ' class="po-rouge"' : "") + ' onclick="rsApres(()=>mtFiche(\'' + m.id + '\'))"><s class="' + (mtRouge(m) ? "crit" : mtPanne(m).length ? "mod" : "ok") + '" aria-hidden="true">' + mtIco(m) + '</s><span><b>' + tEsc(m.nom) + (m.tonnage ? ' <q class="mt-t">' + mtT(m.tonnage) + '</q>' : "") + '</b><small>' + ou(m) + '</small>' + (m.controle === "proche" ? '<small class="mt-proche">Contrôle le ' + mtJ(m.controle_le) + '</small>' : "") + '</span><span class="sk-q mt-e ' + (e[2] || "") + '"><b>' + e[0] + '</b>' + (e[1] ? '<small>' + e[1] + '</small>' : "") + '</span></button>'; }).join("") : '<div class="vide">Aucun matériel trouvé.</div>';
}

/* ---------- Fiche ---------- */
function mtFiche(id) { ckFaire(() => mtFicheLire(id)); }
async function mtFicheLire(id) {
    const m = await mtApi("/" + id), dt = (n, v) => v ? '<div class="ck-dt"><span>' + n + '</span><span class="sk-dr">' + v + '</span></div>' : "", b = (t, de, vers, c) => '<button type="button" class="' + (c || "chip-btn") + '" onclick="mtBouger(\'' + id + "'," + (de ? "'" + de + "'" : "null") + ",'" + vers + '\')">' + t + '</button>';
    ckModal(m.nom, '<div class="sk-fiche"><div class="sk-gros ' + (m.disponible ? "" : "mod") + '"><small>À l\'entrepôt</small><b>' + (mtSeul(m) ? m.disponible ? "Disponible" : "Sorti" : mtQ(m.disponible, m) + ' <span>sur ' + mtQ(m.quantite, m) + '</span>') + '</b>' + (m.emplacement ? '<small>' + tEsc(m.emplacement) + '</small>' : "") + '</div>' +
        (m.controle ? '<div class="ck-alerte">' + (m.controle === "echu" ? "Contrôle dépassé depuis le " : "Contrôle à faire avant le ") + mtJ(m.controle_le) + '.</div>' : "") +
        (m.disponible ? '<div class="sk-act deux">' + b("Envoyer sur chantier", null, "chantier", "btn-primary") + b("En réparation", null, "reparation", "pt-go2") + '</div>' : "") +
        m.places.map(p => '<div class="ck-sec' + (p.retard ? " mt-retard" : "") + '"><div class="pt-tete"><b>' + tEsc(p.nom) + '</b><b>' + (mtSeul(m) ? "" : mtQ(p.quantite, m)) + '</b></div><small' + (p.retard ? ' class="mt-tard"' : "") + '>' + mtQuand(p) + '</small>' + (p.note ? '<p>' + tEsc(p.note) + '</p>' : "") + '<div class="actions-row">' + b("Retour entrepôt", p.id, "entrepot") + b(p.lieu === "chantier" ? "Autre chantier" : "Sur chantier", p.id, "chantier") + (p.lieu === "chantier" ? b("En panne", p.id, "reparation") : "") + '</div></div>').join("") +
        '<div class="ck-sec"><h3>Fiche</h3>' + dt("Type", tEsc(m.famille_nom)) + dt("Tonnage", m.tonnage ? mtT(m.tonnage) : "") + dt("N° de série ou plaque", tEsc(m.identifiant || "")) + dt("Prochain contrôle", m.controle_le ? new Date(m.controle_le + "T12:00").toLocaleDateString("fr-FR") : "") + '</div>' +
        (m.historique.length ? '<div class="ck-sec"><h3>Historique</h3>' + m.historique.map(p => dt(tEsc(p.nom) + '<small>Du ' + mtJ(p.depuis) + " au " + mtJ(p.fini_le) + '</small>', mtSeul(m) ? " " : mtQ(p.quantite, m))).join("") + '</div>' : "") + '<button type="button" class="chip-btn ck-large" onclick="mtEditer(\'' + id + '\')">Modifier la fiche</button></div>');
}

/* ---------- Déplacer ---------- */
function mtRetours() {   // tout ce qui est dehors, un appui pour le faire rentrer
    const l = mtD.materiels.flatMap(m => m.places.map(p => [m, p])).sort((a, b) => b[1].retard - a[1].retard || a[1].nom.localeCompare(b[1].nom, "fr"));
    ckModal("Retour à l'entrepôt", l.length ? '<p class="hint-line" style="margin:0">Touchez le matériel qui rentre.</p><div class="ck-sec">' + l.map(([m, p]) => '<button type="button" class="pt-m" onclick="mtBouger(\'' + m.id + "','" + p.id + '\',\'entrepot\',true)"><span><b>' + tEsc(m.nom) + '</b><br><small' + (p.retard ? ' class="mt-tard"' : "") + '>' + tEsc(p.nom) + " · " + mtQuand(p).replace("Depuis", "depuis") + '</small></span><b>' + (mtSeul(m) ? "" : mtQ(p.quantite, m)) + '</b></button>').join("") + '</div>' : '<div class="vide">Tout le matériel est à l\'entrepôt.</div>');
}
function mtBouger(id, de, vers, liste) {
    const m = id ? mtDe(id) : null, p = m && de ? m.places.find(x => x.id === de) : null, L = mtD.materiels.filter(x => x.disponible > 0), ch = mtD.chantiers.filter(c => !p || c.id !== p.projet_id);
    if (!id && !L.length) { toast("Tout le matériel est déjà sorti."); return; } if (vers === "chantier" && !ch.length) { toast("Aucun autre chantier en cours."); return; }
    mtM = { id, de, vers, fiche: !!id && !liste };
    ckModal({ chantier: "Envoyer sur chantier", entrepot: "Retour à l'entrepôt", reparation: "Mettre en réparation" }[vers], '<div class="ck-champs" oninput="mtMaj(event.target)">' +
        (id ? '<div class="mt-qui">' + mtIco(m, 26) + '<span><b>' + tEsc(m.nom) + '</b><small>' + (p ? tEsc(p.nom) : "À l'entrepôt") + '</small></span></div>' : '<label>Matériel<select id="mt-id"><option value="">Choisir…</option>' + L.map(x => '<option value="' + x.id + '">' + tEsc(x.nom) + (mtSeul(x) ? "" : " (" + mtQ(x.disponible, x) + " disponibles)") + '</option>').join("") + '</select></label>') +
        (vers === "chantier" ? '<label>Chantier<select id="mt-ch"><option value="">Choisir…</option>' + ch.map(c => '<option value="' + tEsc(c.id) + '"' + (ch.length === 1 ? " selected" : "") + '>' + tEsc(c.nom) + '</option>').join("") + '</select></label>' : "") +
        '<div class="sk-qte" id="mt-bq"><label for="mt-q">Quantité <span id="mt-max"></span></label><div><button type="button" aria-label="Moins un" onclick="mtPas(-1)">−</button><input type="text" inputmode="decimal" id="mt-q" autocomplete="off"><button type="button" aria-label="Plus un" onclick="mtPas(1)">+</button></div></div>' +
        (vers === "entrepot" ? "" : '<label>Retour prévu, facultatif<input type="date" id="mt-ret" min="' + agISO(new Date()) + '"></label><label>Note, facultatif<input type="text" id="mt-note" maxlength="200" autocomplete="off" placeholder="' + (vers === "chantier" ? "Ex. monté par l'équipe 1" : "Ex. démarreur en panne") + '"></label>') + '</div><div id="mt-al" aria-live="polite"></div>',
        '<button type="button" class="btn-primary" id="mt-ok" onclick="mtValider()">' + { chantier: "Envoyer sur le chantier", entrepot: "Confirmer le retour", reparation: "Mettre en réparation" }[vers] + '</button>'); mtMaj(null, true);
}
const mtCourant = () => mtDe(mtM.id || skVal("mt-id")), mtMax = m => mtM.de ? m.places.find(p => p.id === mtM.de).quantite : m.disponible;
function mtPas(n) { const i = ckEl("mt-q"), v = dpNombre(i.value) || 0; i.value = String(Math.max(0, Math.round((v + n) * 1000) / 1000)).replace(".", ","); mtMaj(i); }
function mtMaj(z, debut) {
    const m = mtCourant(), q = dpNombre(skVal("mt-q")); if (m && (debut || z && z.id === "mt-id")) { ckEl("mt-q").value = mtM.de || mtSeul(m) ? String(mtMax(m)).replace(".", ",") : ""; ckEl("mt-max").textContent = "(" + (m.unite === "u" ? "" : m.unite + ", ") + mtQ(mtMax(m), m) + " au maximum)"; return mtMaj(null); }
    ckEl("mt-bq").style.display = !m || mtMax(m) === 1 && m.unite === "u" ? "none" : ""; const trop = m && q > mtMax(m), h = trop ? '<div class="ck-alerte" role="alert">Il n\'y en a que ' + mtQ(mtMax(m), m) + ' à cet endroit.</div>' : m && m.controle === "echu" && mtM.vers === "chantier" ? '<div class="ck-alerte">Le contrôle de ce matériel est dépassé depuis le ' + mtJ(m.controle_le) + '.</div>' : "", a = ckEl("mt-al");
    if (a.dataset.h !== h) { a.dataset.h = h; a.innerHTML = h; } ckEl("mt-ok").disabled = !m || !(q > 0) || trop || !!(ckEl("mt-ch") && !skVal("mt-ch"));
}
function mtValider() {
    const m = mtCourant(), v = mtM.vers, corps = { de: mtM.de, vers: v, projet_id: skVal("mt-ch") || null, quantite: dpNombre(skVal("mt-q")), retour_prevu: skVal("mt-ret") || null, note: skVal("mt-note") || null };
    ckFaire(async () => { await mtApi("/" + m.id + "/deplacer", "POST", corps); toast({ chantier: "Matériel envoyé sur le chantier", entrepot: "Matériel rentré à l'entrepôt", reparation: "Matériel en réparation" }[v]); if (mtM.fiche) await mtFicheLire(m.id); else ckFermer(); await mtCharger(); });
}

/* ---------- Ajouter, modifier, retirer ---------- */
function mtEditer(id) {
    const m = id ? mtDe(id) : { famille: "echafaudage", unite: "m²" }, ch = (i, t, v, p, x) => '<label>' + t + '<input type="text" id="' + i + '" autocomplete="off" value="' + tEsc(v == null ? "" : String(v).replace(/^(\d+)\.(\d+)$/, "$1,$2")) + '" placeholder="' + (p || "") + '" ' + x + '></label>', nb = 'inputmode="decimal"';
    ckModal(id ? "Modifier le matériel" : "Nouveau matériel", '<div class="ck-champs"><label>Type<select id="mt-fam" onchange="mtType(' + !id + ')">' + mtD.familles.map(f => '<option value="' + f.code + '"' + (f.code === m.famille ? " selected" : "") + '>' + tEsc(f.nom) + '</option>').join("") + '</select></label>' + ch("mt-nom", "Nom", m.nom, "Ex. échafaudage de façade", 'maxlength="120"') +
        '<div class="iv-deux">' + ch("mt-qt", "Quantité possédée", id ? m.quantite : "", "1", nb) + '<label>Unité<select id="mt-un">' + mtD.unites.map(u => '<option value="' + u + '"' + (u === m.unite ? " selected" : "") + '>' + (u === "u" ? "pièce" : u) + '</option>').join("") + '</select></label></div><div id="mt-tb">' + ch("mt-to", "Tonnage (tonnes)", m.tonnage, "Ex. 19", nb) + '</div>' +
        ch("mt-idt", "N° de série ou plaque, facultatif", m.identifiant, "", 'maxlength="60"') + ch("mt-em", "Emplacement à l'entrepôt, facultatif", m.emplacement, "Ex. cour, zone 2", 'maxlength="60"') + '<label>Prochain contrôle, facultatif<input type="date" id="mt-co" value="' + (m.controle_le || "") + '"></label></div>' + (id ? '<button type="button" class="chip-btn iv-suppr" onclick="mtRetirer(\'' + id + '\')">Retirer ce matériel</button>' : ""),
        '<button type="button" class="btn-primary" onclick="mtEnregistrer(' + (id ? "'" + id + "'" : "") + ')">' + (id ? "Enregistrer" : "Ajouter le matériel") + '</button>'); mtType();
}
function mtType(neuf) { const f = skVal("mt-fam"); ckEl("mt-tb").style.display = ["camiongrue", "minipelle"].includes(f) || skVal("mt-to") ? "" : "none"; if (neuf) ckEl("mt-un").value = f === "echafaudage" || f === "coffrage" ? "m²" : "u"; }
function mtEnregistrer(id) {
    const nom = skVal("mt-nom"), q = dpNombre(skVal("mt-qt")), t = dpNombre(skVal("mt-to")); if (nom.length < 2) { toast("Indiquez le nom du matériel."); ckEl("mt-nom").focus(); return; } if (q !== null && !(q > 0) || t !== null && !(t > 0)) { toast("Un des nombres n'est pas valable."); return; }
    const c = { nom, famille: skVal("mt-fam"), quantite: q === null ? 1 : q, unite: skVal("mt-un"), tonnage: t, identifiant: skVal("mt-idt") || null, emplacement: skVal("mt-em") || null, controle_le: skVal("mt-co") || null };
    ckFaire(async () => { await mtApi(id ? "/" + id : "/", id ? "PUT" : "POST", c); toast(id ? "Fiche mise à jour" : "Matériel ajouté"); if (id) await mtFicheLire(id); else ckFermer(); await mtCharger(); });
}
function mtRetirer(id) { if (!confirm("Retirer ce matériel de la liste ?")) return; ckFaire(async () => { await mtApi("/" + id, "DELETE"); ckFermer(); toast("Matériel retiré"); await mtCharger(); }); }

/* ---------- Alertes de l'accueil ---------- */
function mtAlertes() {
    if (!mtD) return []; const r = mtD.materiels.filter(mtRetard), c = mtD.materiels.filter(m => m.controle), o = [], n = l => l.slice(0, 3).map(m => m.nom).join(", ") + (l.length > 3 ? " +" + (l.length - 3) : ""), f = "skOnglet='materiel';acAller('stock')";
    if (r.length) o.push({ c: "Matériel à récupérer", t: ckS(r.length, "matériel") + " à faire revenir", s: n(r), f, i: AP_CAMION }); if (c.length) o.push({ c: "Contrôle à faire", t: ckS(c.length, "contrôle") + " de matériel à faire", s: n(c), f, i: MT_ICO.autre }); return o;
}
(() => { const f = window.apresConnexion; window.apresConnexion = function (j, v) { f(j, v); mtCharger().catch(() => {}); }; if (typeof token !== "undefined" && token) mtCharger().catch(() => {}); })();
