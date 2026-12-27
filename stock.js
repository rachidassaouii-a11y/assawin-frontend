/* Stock de l'entrepôt : ce qu'il reste, ce qui entre, ce qui part sur chaque chantier, ce qu'il faut commander.
   La quantité n'est jamais modifiée à la main : elle vient des entrées, sorties, retours et inventaires, calculés par le serveur. */
let skD = null, skFiltre = null, skTexte = "", skM = null;
const SK_ICO = '<path d="m12 3 8 4.300v9.400L12 21l-8-4.300V7.300z"/><path d="m4 7.300 8 4.400 8-4.400M12 11.700V21M8 5.200l8 4.400"/>';
const SK_T = { entree: "Entrée", sortie: "Sortie", retour: "Retour de chantier", inventaire: "Inventaire" }, SK_CL = { ok: "ok", bas: "mod", rupture: "crit" };
const skU = (n, u) => Math.abs(n) >= 2 ? { sac: "sacs", rouleau: "rouleaux", palette: "palettes", "boîte": "boîtes" }[u] || u : u, skQ = (n, u) => Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 3 }) + "\u00a0" + tEsc(skU(n, u)), skPlus = (n, u) => (n > 0 ? "+\u00a0" : n < 0 ? "−\u00a0" : "") + skQ(Math.abs(n), u);
const skEur = v => Math.round(v).toLocaleString("fr-FR") + "\u00a0€", skVal = id => { const e = ckEl(id); return e ? e.value.trim() : ""; };
const skArt = id => skD.articles.find(a => a.id === id);
async function skApi(chemin, methode, corps) {
    let r; try { r = await fetch(API_URL + "/api/v1/stock" + chemin, { method: methode || "GET", headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()), body: corps ? JSON.stringify(corps) : undefined }); }
    catch (e) { throw new Error(methode ? "Pas de réseau : rien n'est enregistré." : "Pas de réseau."); }
    let d = null; try { d = await r.json(); } catch (e) {}
    if (!r.ok) { const e = new Error(msgErreur(d, "Action impossible", r.status)); e.status = r.status; throw e; }
    return d;
}
async function skCharger() { skD = await skApi("/"); if (window.acMaj) acMaj(); if (skOnglet === "stock" && ckEl("view-stock").classList.contains("active")) skRendre(); }
function skOuvrir() {
    if (!skD) ckEl("sk-contenu").innerHTML = '<div class="vide">Chargement…</div>'; else skRendre();
    skCharger().catch(e => { if (skOnglet !== "stock") return; if (!skD || e.status) ckEl("sk-contenu").innerHTML = '<div class="vide">' + tEsc(e.status === 404 ? "Le serveur n'a pas encore cette fonction." : e.message) + '</div>'; else toast(e.message); });
}

/* ---------- Écran principal ---------- */
function skRendre() {
    const A = skD.articles, n = k => A.filter(a => a.etat === k).length;
    if (!A.length) { ckEl("sk-contenu").innerHTML = '<div class="po"><div class="po-carte sk-vide">' + urIco(SK_ICO, 40) + '<b>Votre entrepôt est vide</b><p>Ajoutez une première marchandise avec sa quantité, son prix d\'achat et le niveau où il faut recommander.</p><button type="button" class="btn-primary ck-large" onclick="skEditer()">Ajouter une marchandise</button></div>' + skMvts() + '</div>'; return; }
    const tuile = (t, k, s) => '<button type="button" aria-pressed="' + (skFiltre === k) + '" onclick="skFiltrer(\'' + k + '\')"><small>' + t + '</small><b>' + n(k) + '</b><i class="' + SK_CL[k] + '"><u style="width:' + n(k) / A.length * 100 + '%"></u></i><small>' + s + '</small></button>';
    const max = Math.max(1, ...skD.mois.map(m => m.valeur));
    ckEl("sk-contenu").innerHTML = '<div class="po sk"><div class="po-carte sk-val"><small>Valeur de l\'entrepôt HT</small><b>' + skEur(skD.valeur) + '</b><small>' + ckS(A.length, "marchandise") + ' · au prix d\'achat moyen</small></div>' +
        '<div class="sk-act"><button type="button" class="btn-primary" onclick="skMouvoir(\'sortie\')">Sortie chantier</button><button type="button" class="pt-go2" onclick="skMouvoir(\'entree\')">Entrée</button><button type="button" class="pt-go2" onclick="skMouvoir(\'inventaire\')">Inventaire</button></div>' +
        '<div class="po-tuiles">' + tuile("En stock", "ok", "Niveau correct") + tuile("Stock bas", "bas", "À commander") + tuile("Rupture", "rupture", "Plus rien") + '</div>' +
        '<input type="search" id="sk-rech" class="sk-rech" aria-label="Chercher une marchandise" placeholder="Chercher : nom, référence, rayon" value="' + tEsc(skTexte) + '" oninput="skTexte=this.value;skLister()">' +
        '<div class="po-bande"><span id="sk-titre"></span><button type="button" class="po-tout" id="sk-tout" onclick="skFiltrer(null)">Tout afficher</button></div><div class="po-liste" id="sk-liste"></div>' +
        (skD.mois.length ? '<div class="po-carte"><div class="pt-tete"><b>Sorti par chantier</b><small>Ce mois-ci, HT</small></div>' + skD.mois.map(m => '<div class="sk-ch"><span>' + tEsc(m.nom) + '</span><b>' + skEur(m.valeur) + '</b><i><u style="width:' + Math.max(0, m.valeur / max * 100) + '%"></u></i></div>').join("") + '</div>' : "") + skMvts() +
        '<button type="button" class="pt-go2 sk-exp" onclick="skExport()">Exporter le stock (tableur)</button></div>';
    skLister();
}
const skMvts = () => skD.mouvements.length ? '<div class="po-carte"><div class="pt-tete"><b>Derniers mouvements</b></div>' + skD.mouvements.slice(0, 6).map(m => skLigne(m)).join("") + '</div>' : "";
function skLigne(m, fiche) {
    const quoi = SK_T[m.type] + (m.chantier ? " · " + m.chantier : "");
    return '<div class="ck-dt sk-m"><span><b>' + tEsc(fiche ? quoi : m.designation) + '</b><small>' + tEsc([fiche ? "" : quoi, ckHeure(m.date), m.note].filter(Boolean).join(" · ")) + '</small></span><span class="sk-mq ' + (m.ecart < 0 ? "moins" : m.ecart > 0 ? "plus" : "") + '"><b>' + (m.ecart ? skPlus(m.ecart, m.unite) : "Conforme") + '</b>' + (fiche ? '<button type="button" class="chip-btn" onclick="skAnnuler(\'' + m.id + '\')">Annuler</button>' : '<small>' + eur(Math.abs(m.valeur)) + '</small>') + '</span></div>';
}
function skFiltrer(k) { skFiltre = skFiltre === k ? null : k; skRendre(); }
function skLister() {   // la recherche ne redessine que la liste : le clavier reste ouvert
    const t = normalizeForMatch(skTexte), r = { rupture: 0, bas: 1, ok: 2 };
    const l = skD.articles.filter(a => (!skFiltre || a.etat === skFiltre) && (!t || normalizeForMatch([a.designation, a.reference, a.emplacement, a.fournisseur].filter(Boolean).join(" ")).includes(t))).sort((a, b) => r[a.etat] - r[b.etat] || a.designation.localeCompare(b.designation, "fr"));
    ckEl("sk-titre").textContent = (skFiltre ? { ok: "En stock", bas: "Stock bas", rupture: "Rupture" }[skFiltre] : "Marchandises") + " • " + l.length; ckEl("sk-tout").style.display = skFiltre ? "" : "none";
    ckEl("sk-liste").innerHTML = l.length ? l.map(a => '<button type="button"' + (a.etat === "rupture" ? ' class="po-rouge"' : "") + ' onclick="rsApres(()=>skFiche(\'' + a.id + '\'))"><s class="' + SK_CL[a.etat] + '" aria-hidden="true">' + urIco(SK_ICO, 22) + '</s><span><b>' + tEsc(a.designation) + '</b><small>' + tEsc([a.emplacement, a.seuil ? "alerte à " + Number(a.seuil).toLocaleString("fr-FR") : ""].filter(Boolean).join(" · ") || a.reference || "Sans emplacement") + '</small>' + skJauge(a) + '</span><span class="sk-q"><b>' + skQ(a.quantite, a.unite) + '</b><small>' + (a.etat === "ok" ? skEur(a.valeur) : "À commander") + '</small></span></button>').join("") : '<div class="vide">Aucune marchandise trouvée.</div>';
}
const skJauge = a => a.seuil ? '<em class="sk-j ' + SK_CL[a.etat] + '" aria-hidden="true"><u style="width:' + Math.min(100, a.quantite / (a.seuil * 3) * 100) + '%"></u><i></i></em>' : "";   // le repère marque le niveau d'alerte, au tiers

/* ---------- Fiche d'une marchandise ---------- */
function skFiche(id) { ckFaire(() => skFicheLire(id)); }
async function skFicheLire(id) {
    const a = await skApi("/" + id), t = (n, v) => '<div><small>' + n + '</small><b>' + v + '</b></div>', dt = (n, v) => v ? '<div class="ck-dt"><span>' + n + '</span><span class="sk-dr">' + tEsc(v) + '</span></div>' : "";
    ckModal(a.designation, '<div class="sk-fiche"><div class="sk-gros ' + SK_CL[a.etat] + '"><small>À l\'entrepôt</small><b>' + skQ(a.quantite, a.unite) + '</b><em>' + { ok: "Niveau correct", bas: "Stock bas, à commander", rupture: "Rupture, à commander" }[a.etat] + '</em></div>' +
        '<div class="sk-trois">' + t("Valeur HT", eur(a.valeur)) + t("Prix moyen HT", eur(a.prix_moyen)) + t("Alerte à", a.seuil ? skQ(a.seuil, a.unite) : "—") + '</div>' +
        '<div class="sk-act quatre"><button type="button" class="btn-primary" onclick="skMouvoir(\'sortie\',\'' + id + '\')">Sortie chantier</button><button type="button" class="pt-go2" onclick="skMouvoir(\'entree\',\'' + id + '\')">Entrée</button><button type="button" class="pt-go2" onclick="skMouvoir(\'retour\',\'' + id + '\')">Retour chantier</button><button type="button" class="pt-go2" onclick="skMouvoir(\'inventaire\',\'' + id + '\')">Inventaire</button></div>' +
        (a.emplacement || a.fournisseur || a.reference ? '<div class="ck-sec">' + dt("Emplacement", a.emplacement) + dt("Fournisseur", a.fournisseur) + dt("Référence", a.reference) + '</div>' : "") +
        '<div class="ck-sec"><h3>Mouvements</h3>' + (a.mouvements.length ? a.mouvements.map(m => skLigne(m, true)).join("") : '<p class="hint-line">Aucun mouvement.</p>') + '</div>' +
        '<button type="button" class="chip-btn ck-large" onclick="skEditer(\'' + id + '\')">Modifier la fiche</button></div>');
    ckEl("ck-modal").dataset.sk = id;
}
function skAnnuler(mid) { if (!confirm("Annuler ce mouvement ? Le stock et les coûts du chantier seront recalculés.")) return; ckFaire(async () => { const a = await skApi("/mouvements/" + mid, "DELETE"); toast("Mouvement annulé"); await skFicheLire(a.id); await skCharger(); }); }

/* ---------- Entrée, sortie, retour, inventaire ---------- */
function skMouvoir(type, id) {
    if (type === "sortie" && !id && !skD.articles.some(a => a.quantite > 0)) { toast("Il n'y a rien à sortir."); return; }
    if ((type === "sortie" || type === "retour") && !skD.chantiers.length) { toast("Créez d'abord un chantier en cours."); return; }
    skM = { type, retour: id || null }; const l = skD.articles.filter(a => type !== "sortie" || a.quantite > 0 || a.id === id), sel = (i, t, o) => '<label>' + t + '<select id="' + i + '" onchange="skMaj(this)"><option value="">Choisir…</option>' + o + '</select></label>';
    ckModal({ entree: "Entrée à l'entrepôt", sortie: "Sortie vers un chantier", retour: "Retour à l'entrepôt", inventaire: "Inventaire" }[type], '<div class="ck-champs" oninput="skMaj(event.target)">' +
        sel("sk-art", "Marchandise", l.map(a => '<option value="' + a.id + '"' + (a.id === id ? " selected" : "") + '>' + tEsc(a.designation) + " (" + skQ(a.quantite, a.unite) + ')</option>').join("")) +
        (type === "sortie" || type === "retour" ? sel("sk-chan", "Chantier", skD.chantiers.map(c => '<option value="' + tEsc(c.id) + '"' + (skD.chantiers.length === 1 ? " selected" : "") + '>' + tEsc(c.nom) + '</option>').join("")) : "") +
        '<div class="sk-qte"><label for="sk-qte">' + (type === "inventaire" ? "Quantité comptée" : "Quantité") + ' <span id="sk-u"></span></label><div><button type="button" aria-label="Moins un" onclick="skPas(-1)">−</button><input type="text" inputmode="decimal" id="sk-qte" autocomplete="off" placeholder="0"><button type="button" aria-label="Plus un" onclick="skPas(1)">+</button></div></div>' +
        (type === "entree" ? '<label><span id="sk-pt">Prix d\'achat HT à l\'unité (€)</span><input type="text" inputmode="decimal" id="sk-prix" autocomplete="off"></label>' : "") +
        '<label>Note, facultatif<input type="text" id="sk-note" maxlength="200" autocomplete="off" placeholder="' + { entree: "Ex. bon de livraison 4831", sortie: "Ex. pris par l'équipe 1", retour: "Ex. reste de fin de chantier", inventaire: "Ex. 2 sacs percés" }[type] + '"></label></div><div id="sk-bilan" aria-live="polite"></div>' +
        (type === "entree" ? '<p class="hint-line" style="margin:0">Dans Achats, laissez la facture de cette marchandise sans chantier : son coût sera compté quand elle sortira.</p>' : ""),
        '<button type="button" class="btn-primary" id="sk-ok" onclick="skValider()">' + { entree: "Enregistrer l'entrée", sortie: "Enregistrer la sortie", retour: "Enregistrer le retour", inventaire: "Valider le comptage" }[type] + '</button>'); skMaj(ckEl("sk-art"));
}
function skPas(n) { const i = ckEl("sk-qte"), v = dpNombre(i.value) || 0; i.value = String(Math.max(0, Math.round((v + n) * 1000) / 1000)).replace(".", ","); skMaj(i); }
function skMaj(z) {
    const a = skArt(skVal("sk-art")), v = skVal("sk-qte"), q = dpNombre(v), t = skM.type, b = ckEl("sk-bilan"), bon = q !== null && q >= 0 && (t === "inventaire" || q > 0); let h = "", ko = false;
    if (a && z && z.id === "sk-art") { ckEl("sk-u").textContent = "(" + a.unite + ")"; if (ckEl("sk-prix")) { ckEl("sk-prix").value = a.prix_moyen ? a.prix_moyen.toFixed(2).replace(".", ",") : ""; ckEl("sk-pt").textContent = "Prix d'achat HT par " + a.unite + " (€)"; } }
    if (v && !(q >= 0)) h = '<div class="ck-alerte">Cette quantité n\'est pas valable.</div>';
    else if (a && bon) {
        const r = Math.round((t === "inventaire" ? q : a.quantite + (t === "sortie" ? -q : q)) * 1000) / 1000, e = Math.round((r - a.quantite) * 1000) / 1000, dt = (n, x) => '<div class="ck-dt"><span>' + n + '</span><b>' + x + '</b></div>'; ko = r < 0;
        h = ko ? '<div class="ck-alerte" role="alert">Stock insuffisant : il reste ' + skQ(a.quantite, a.unite) + '.</div>' : '<div class="ck-sec">' + dt("Avant", skQ(a.quantite, a.unite)) + (t === "inventaire" ? dt("Écart", e ? skPlus(e, a.unite) + " · " + eur(Math.abs(e * a.prix_moyen)) : "Aucun") : "") + dt("Après", skQ(r, a.unite)) + (t === "sortie" ? dt("Coût pour le chantier HT", eur(q * a.prix_moyen)) : "") + '</div>' +
            (r <= 0 ? '<div class="ck-alerte">Ce sera la rupture : pensez à commander.</div>' : a.seuil && r <= a.seuil ? '<div class="ck-alerte">Sous le niveau d\'alerte (' + skQ(a.seuil, a.unite) + ') : à commander.</div>' : "");
    }
    if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h; } ckEl("sk-ok").disabled = !a || !bon || ko || !!(ckEl("sk-chan") && !skVal("sk-chan"));
}
function skValider() {
    const id = skVal("sk-art"), t = skM.type, prix = ckEl("sk-prix") ? dpNombre(skVal("sk-prix")) : null; if (t === "entree" && !(prix !== null && prix >= 0)) { toast("Indiquez le prix d'achat HT."); ckEl("sk-prix").focus(); return; }
    const corps = { type: t, quantite: dpNombre(skVal("sk-qte")), prix_unitaire: prix, projet_id: skVal("sk-chan") || null, note: skVal("sk-note") || null };
    ckFaire(async () => { await skApi("/" + id + "/mouvements", "POST", corps); toast(SK_T[t] + (t === "retour" || t === "inventaire" ? " enregistré" : " enregistrée")); if (skM.retour) await skFicheLire(id); else ckFermer(); await skCharger(); });
}

/* ---------- Ajouter, modifier, retirer ---------- */
function skEditer(id) {
    const a = id ? skArt(id) : { unite: "u" }, ch = (i, t, v, p, x) => '<label>' + t + '<input type="text" id="' + i + '" autocomplete="off" value="' + tEsc(v == null ? "" : v) + '" placeholder="' + (p || "") + '" ' + (x || 'maxlength="120"') + '></label>', nb = 'inputmode="decimal"';
    ckModal(id ? "Modifier la marchandise" : "Nouvelle marchandise", '<div class="ck-champs">' + ch("sk-des", "Désignation", a.designation, "Ex. plaque de plâtre BA13", 'maxlength="160"') + '<div class="iv-deux"><label>Unité<select id="sk-uni">' + skD.unites.map(u => '<option' + (u === a.unite ? " selected" : "") + '>' + tEsc(u) + '</option>').join("") + '</select></label>' + ch("sk-seuil", "M'alerter à", a.seuil ? String(a.seuil).replace(".", ",") : "", "Ex. 20", nb) + '</div>' +
        (id ? "" : '<div class="iv-deux">' + ch("sk-q0", "Quantité en stock", "", "0", nb) + ch("sk-p0", "Prix d'achat HT (€)", "", "Par unité", nb) + '</div>') + ch("sk-empl", "Emplacement, facultatif", a.emplacement, "Ex. allée A, rayon 2", 'maxlength="60"') + ch("sk-four", "Fournisseur, facultatif", a.fournisseur) + ch("sk-ref", "Référence, facultatif", a.reference, "", 'maxlength="60"') + '</div>' +
        (id ? '<button type="button" class="chip-btn iv-suppr" onclick="skRetirer(\'' + id + '\')">Retirer du stock</button>' : ""), '<button type="button" class="btn-primary" onclick="skEnregistrer(' + (id ? "'" + id + "'" : "") + ')">' + (id ? "Enregistrer" : "Ajouter au stock") + '</button>');
}
function skEnregistrer(id) {
    const n = i => dpNombre(skVal(i)), s = n("sk-seuil"), q = id ? null : n("sk-q0"), p = id ? null : n("sk-p0"), des = skVal("sk-des");
    if (des.length < 2) { toast("Indiquez la désignation."); ckEl("sk-des").focus(); return; }
    if ([s, q, p].some(v => v !== null && !(v >= 0))) { toast("Un des nombres n'est pas valable."); return; } if (q > 0 && p === null) { toast("Indiquez le prix d'achat HT."); ckEl("sk-p0").focus(); return; }
    const c = { designation: des, unite: skVal("sk-uni"), seuil: s || 0, emplacement: skVal("sk-empl") || null, fournisseur: skVal("sk-four") || null, reference: skVal("sk-ref") || null };
    ckFaire(async () => { await skApi(id ? "/" + id : "/", id ? "PUT" : "POST", id ? c : Object.assign(c, { quantite: q || 0, prix_unitaire: p })); toast(id ? "Fiche mise à jour" : "Marchandise ajoutée"); if (id) await skFicheLire(id); else ckFermer(); await skCharger(); });
}
function skRetirer(id) { if (!confirm("Retirer cette marchandise de la liste ? Les coûts déjà comptés sur les chantiers restent.")) return; ckFaire(async () => { await skApi("/" + id, "DELETE"); ckFermer(); toast("Marchandise retirée"); await skCharger(); }); }
function skExport() {
    const c = v => '"' + String(v == null ? "" : v).replace(/^([=+\-@\t])/, "'$1").replace(/"/g, '""') + '"', n = v => String(v).replace(".", ",");
    const l = [["Désignation", "Référence", "Emplacement", "Fournisseur", "Unité", "Quantité", "Niveau d'alerte", "Prix moyen HT", "Valeur HT", "À commander"].map(c).join(";")].concat(skD.articles.map(a => [c(a.designation), c(a.reference), c(a.emplacement), c(a.fournisseur), c(a.unite), n(a.quantite), n(a.seuil), n(a.prix_moyen.toFixed(2)), n(a.valeur.toFixed(2)), c(a.etat === "ok" ? "Non" : "Oui")].join(";")));
    const u = URL.createObjectURL(new Blob(["\ufeff" + l.join("\r\n")], { type: "text/csv;charset=utf-8" })), x = document.createElement("a"); x.href = u; x.download = "Stock_entrepot_" + agISO(new Date()) + ".csv"; document.body.appendChild(x); x.click(); x.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}

/* ---------- Alertes de l'accueil ---------- */
function skAlertes() {
    const l = skD ? skD.articles.filter(a => a.etat !== "ok" && (a.seuil || a.quantite <= 0)) : []; if (!l.length) return [];
    const r = l.filter(a => a.etat === "rupture").length; return [{ c: r ? ckS(r, "rupture") + " de stock" : "Stock bas", t: ckS(l.length, "marchandise") + " à commander", s: l.slice(0, 3).map(a => a.designation).join(", ") + (l.length > 3 ? " +" + (l.length - 3) : ""), f: "skOnglet='stock';acAller('stock')", i: SK_ICO }];
}
(() => { const f = window.apresConnexion; window.apresConnexion = function (j, v) { f(j, v); skCharger().catch(() => {}); }; if (typeof token !== "undefined" && token) skCharger().catch(() => {}); })();
