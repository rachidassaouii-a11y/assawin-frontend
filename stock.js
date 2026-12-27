/* Stock de l'entrepôt : ce qu'il reste, ce qui entre, ce qui part sur chaque chantier, ce qu'il faut commander.
   La quantité n'est jamais modifiée à la main : elle vient des entrées, sorties, retours et inventaires, calculés par le serveur. */
let skD = null, skFiltre = null, skTexte = "", skM = null;
const SK_ICO = '<path d="m12 3 8 4.300v9.400L12 21l-8-4.300V7.300z"/><path d="m4 7.300 8 4.400 8-4.400M12 11.700V21M8 5.200l8 4.400"/>';
const SK_T = { entree: "Entrée", sortie: "Sortie", retour: "Retour de chantier", inventaire: "Inventaire", dotation: "Remis" }, SK_CL = { ok: "ok", bas: "mod", rupture: "crit" };
const skU = (n, u) => Math.abs(n) >= 2 ? { sac: "sacs", rouleau: "rouleaux", palette: "palettes", cartouche: "cartouches", paire: "paires", bobine: "bobines", "boîte": "boîtes" }[u] || u : u, skQ = (n, u) => Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 3 }) + "\u00a0" + tEsc(skU(n, u)), skPlus = (n, u) => (n > 0 ? "+\u00a0" : n < 0 ? "−\u00a0" : "") + skQ(Math.abs(n), u);
const skEur = v => Math.round(v).toLocaleString("fr-FR") + "\u00a0€", skVal = id => { const e = ckEl(id); return e ? e.value.trim() : ""; };
const skArt = id => skD.articles.find(a => a.id === id);
async function skApi(chemin, methode, corps) {
    let r; try { r = await fetch(API_URL + "/api/v1/stock" + chemin, { method: methode || "GET", headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()), body: corps ? JSON.stringify(corps) : undefined }); }
    catch (e) { throw new Error(methode ? "Pas de réseau : rien n'est enregistré." : "Pas de réseau."); }
    let d = null; try { d = await r.json(); } catch (e) {}
    if (!r.ok) { const e = new Error(msgErreur(d, "Action impossible", r.status)); e.status = r.status; throw e; }
    return d;
}
async function skCharger() { skD = await skApi("/"); skAjuste = null; skBadges(); if (window.acMaj) acMaj(); if (skOnglet === "stock" && ckEl("view-stock").classList.contains("active")) skRendre(); else if (cuVu && mtD) cuRendre(); }
function skOuvrir() {
    if (!skD) ckEl("sk-contenu").innerHTML = '<div class="vide">Chargement…</div>'; else skRendre();
    skCharger().catch(e => { if (skOnglet !== "stock") return; if (!skD || e.status) ckEl("sk-contenu").innerHTML = '<div class="vide">' + tEsc(e.status === 404 ? "Le serveur n'a pas encore cette fonction." : e.message) + '</div>'; else toast(e.message); });
}

/* ---------- Écran principal, d'après la maquette : une ligne par article, une couleur, un seul geste utile ---------- */
let skAjuste = null;   // { id, n } : quantité touchée avec − ou +, pas encore validée
const skCoul = a => a.etat === "rupture" || a.seuil && a.quantite <= a.seuil / 2 ? "crit" : a.etat === "bas" ? "mod" : "ok";
const skTete = (t, s, b, f) => '<div class="sk-tete"><div><h2>' + t + '</h2><p>' + s + '</p></div><button type="button" class="btn-primary" onclick="' + f + '"><span aria-hidden="true">+</span>' + b + '</button></div>';
const skLoupe = (v, f, p) => '<div class="sk-loupe">' + urIco('<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>', 20) + '<input type="search" aria-label="' + p + '" placeholder="' + p + '…" value="' + tEsc(v) + '" oninput="' + f + '"></div>';
function skRendre() {
    if (epVu) { epRendre(); return; }   // protections par salarié (epi.js)
    const A = skD.articles, bas = A.filter(a => a.etat !== "ok").length, max = Math.max(1, ...skD.mois.map(m => m.valeur)), puce = (k, t, n, c) => '<button type="button" aria-pressed="' + (skFiltre === k) + '" onclick="skFiltrer(' + (k ? "'" + k + "'" : "null") + ')">' + (c ? '<i class="' + c + '"></i>' : "") + t + " (" + n + ')</button>';
    ckEl("sk-contenu").innerHTML = '<div class="po sk">' + skTete("Stock Entrepôt", "Consommables &amp; Matériaux", "Mouvement", "skChoix()") + epBanniere() +
        (A.length ? '<div class="sk-puces" role="group" aria-label="Filtrer">' + puce(null, "Tout", A.length) + puce("bas", "À commander", bas, "crit") + puce("ok", "En stock", A.length - bas, "ok") + '</div>' + skLoupe(skTexte, "skTexte=this.value;skLister()", "Rechercher un article") + '<div class="sk-liste" id="sk-liste"></div>' :
            '<div class="po-carte sk-vide">' + urIco(SK_ICO, 40) + '<b>Votre entrepôt est vide</b><p>Ajoutez une première marchandise avec sa quantité, son prix d\'achat et le niveau où il faut recommander.</p></div>') +
        '<button type="button" class="sk-ajout" onclick="skEditer()">+ Ajouter un article</button>' +
        (A.length ? '<details class="po-carte sk-plus"' + (skPlie ? "" : " open") + ' ontoggle="skPlie=!this.open"><summary><span>Valeur du stock HT</span><b>' + skEur(skD.valeur) + '</b>' + urIco('<path d="m6 9.500 6 6 6-6"/>', 18) + '</summary>' +
            (skD.mois.length ? '<h3>Sorti par chantier ce mois-ci</h3>' + skD.mois.map(m => '<div class="sk-ch"><span>' + tEsc(m.nom) + '</span><b>' + skEur(m.valeur) + '</b><i><u style="width:' + Math.max(0, m.valeur / max * 100) + '%"></u></i></div>').join("") : "") +
            (skD.mouvements.length ? '<h3>Derniers mouvements</h3>' + skD.mouvements.slice(0, 6).map(m => skLigne(m)).join("") : "") + '<button type="button" class="pt-go2 sk-exp" onclick="skExport()">Exporter le stock (tableur)</button></details>' : "") + '</div>';
    if (A.length) skLister();
}
let skPlie = true;
function skLigne(m, fiche) {
    const quoi = SK_T[m.type] + (m.chantier ? " · " + m.chantier : "") + (m.salarie ? " · " + m.salarie : "");
    return '<div class="ck-dt sk-m"><span><b>' + tEsc(fiche ? quoi : m.designation) + '</b><small>' + tEsc([fiche ? "" : quoi, ckHeure(m.date), m.note].filter(Boolean).join(" · ")) + '</small></span><span class="sk-mq ' + (m.ecart < 0 ? "moins" : m.ecart > 0 ? "plus" : "") + '"><b>' + (m.ecart ? skPlus(m.ecart, m.unite) : "Conforme") + '</b>' + (fiche ? '<button type="button" class="chip-btn" onclick="skAnnuler(\'' + m.id + '\')">Annuler</button>' : '<small>' + eur(Math.abs(m.valeur)) + '</small>') + '</span></div>';
}
function skFiltrer(k) { skFiltre = k; skAjuste = null; skRendre(); }
function skLister() {   // la recherche ne redessine que la liste : le clavier reste ouvert
    const t = normalizeForMatch(skTexte), r = { crit: 0, mod: 1, ok: 2 };
    const l = skD.articles.filter(a => (!skFiltre || (a.etat === "ok") === (skFiltre === "ok")) && (!t || normalizeForMatch([a.designation, a.reference, a.emplacement, a.fournisseur].filter(Boolean).join(" ")).includes(t))).sort((a, b) => r[skCoul(a)] - r[skCoul(b)] || a.designation.localeCompare(b.designation, "fr"));
    ckEl("sk-liste").innerHTML = l.length ? l.map(skRang).join("") : '<div class="vide">Aucun article trouvé.</div>';
}
function skRang(a) {
    const c = skCoul(a), n = skAjuste && skAjuste.id === a.id ? skAjuste.n : 0, q = Math.round((a.quantite + n) * 1000) / 1000, id = "'" + a.id + "'";
    const mot = a.commande_le ? "Commandé le " + apJ(a.commande_le) : a.quantite <= 0 ? "Rupture" : c === "crit" ? "Seuil bas" : c === "mod" ? "Bas" : "OK";
    const droite = a.commande_le ? '<button type="button" class="sk-b2" onclick="skRecu(' + id + ')">Reçu</button>' : c === "crit" ? '<button type="button" class="btn-primary" onclick="skCommander(' + id + ')">Commander</button>' :
        '<span class="sk-pas"><button type="button" aria-label="Sortir un, ' + tEsc(a.designation) + '" onclick="skAjuster(' + id + ',-1)"' + (q <= 0 ? " disabled" : "") + '>−</button><b>' + Number(q).toLocaleString("fr-FR") + '</b><button type="button" aria-label="Entrer un, ' + tEsc(a.designation) + '" onclick="skAjuster(' + id + ',1)">+</button></span>';
    return '<div class="sk-r ' + c + '" id="sk-r-' + a.id + '"><button type="button" class="sk-n" onclick="skFiche(' + id + ')"><b>' + tEsc(a.designation) + '</b><small>' + (a.quantite > 0 ? skQ(a.quantite, a.unite) + " • " : "") + mot + '</small></button><span class="sk-a">' + droite + '</span>' +
        (n ? '<span class="sk-val2 sk-a"><button type="button" class="sk-b2" onclick="skAjuster(' + id + ',0)">Annuler</button><button type="button" class="btn-primary" onclick="skAjusteOk()">' + (n < 0 ? "Sortir " : "Entrer ") + skQ(Math.abs(n), a.unite) + '</button></span>' : "") + '</div>';
}
function skAjuster(id, n) {   // le chiffre bouge tout de suite, le bouton bleu enregistre : le chantier est demandé à la sortie
    const avant = skAjuste && skAjuste.id !== id ? skAjuste.id : null, v = n ? (skAjuste && skAjuste.id === id ? skAjuste.n : 0) + n : 0, a = skArt(id); if (a.quantite + v < 0) return; skAjuste = v ? { id, n: v } : null;
    [avant, id].filter(Boolean).forEach(i => { const z = ckEl("sk-r-" + i); if (z) z.outerHTML = skRang(skArt(i)); }); if (v) ckEl("sk-r-" + id).scrollIntoView({ block: "nearest", behavior: "smooth" });
}
function skAjusteOk() { const { id, n } = skAjuste; skMouvoir(n < 0 ? "sortie" : "entree", id, Math.abs(n)); skM.retour = null; }
function skChoix() {   // un seul bouton « + Mouvement » : on dit ce qui se passe, en clair
    const l = (t, s, f, c, i) => '<button type="button" class="sk-c ' + c + '" onclick="' + f + '">' + urIco(i, 26) + '<span><b>' + t + '</b><small>' + s + '</small></span></button>', vide = !skD.articles.length;
    ckModal("Mouvement de stock", '<div class="sk-choix">' + (vide ? "" : l("Sortie", "Je prends pour un chantier", "skMouvoir('sortie')", "mod", '<path d="M4 4v16M20 12H8M15 7l5 5-5 5"/>') + l("Entrée", "Une livraison arrive à l'entrepôt", "skMouvoir('entree')", "ok", '<path d="M20 4v16M4 12h12M11 7l5 5-5 5"/>') + l("Retour", "Un reste revient du chantier", "skMouvoir('retour')", "bleu", '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>') + l("Inventaire", "Je compte et je corrige", "skMouvoir('inventaire')", "gris", '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.500h6V4M8.500 12l2.500 2.500 4.500-5"/>')) + l("Nouvel article", "Je l'ajoute à la liste", "skEditer()", "gris", '<path d="M12 5v14M5 12h14"/>') + '</div>');
}

/* ---------- Commander ---------- */
function skCommander(id) {
    const a = skArt(id), q = Math.max(1, Math.ceil(a.seuil * 3 - a.quantite));
    ckModal("Commander", '<div class="ck-champs"><div class="mt-qui">' + urIco(SK_ICO, 26) + '<span><b>' + tEsc(a.designation) + '</b><small>' + tEsc([a.fournisseur || "Fournisseur non renseigné", "reste " + Number(a.quantite).toLocaleString("fr-FR") + " " + skU(a.quantite, a.unite)].join(" · ")) + '</small></span></div>' +
        '<div class="sk-qte"><label for="sk-qte">Quantité à commander (' + tEsc(a.unite) + ')</label><div><button type="button" aria-label="Moins un" onclick="skCdePas(-1)">−</button><input type="text" inputmode="decimal" id="sk-qte" autocomplete="off" value="' + q + '"><button type="button" aria-label="Plus un" onclick="skCdePas(1)">+</button></div></div></div><p class="hint-line" style="margin:0">Le message de commande s\'ouvre dans l\'application de votre choix (WhatsApp, SMS, e-mail). C\'est vous qui l\'envoyez.</p>',
        '<button type="button" class="chip-btn ob-non" onclick="skCdeOk(\'' + id + '\',false)">Déjà commandé</button><button type="button" class="btn-primary" onclick="skCdeOk(\'' + id + '\',true)">Envoyer la commande</button>');
}
function skCdePas(n) { const i = ckEl("sk-qte"); i.value = String(Math.max(1, (dpNombre(i.value) || 0) + n)).replace(".", ","); }
function skCdeOk(id, envoyer) {
    const a = skArt(id), q = dpNombre(skVal("sk-qte")); if (!(q > 0)) { toast("Indiquez une quantité."); return; }
    ckFaire(async () => {
        if (envoyer) {
            const n = Number(q).toLocaleString("fr-FR") + " " + skU(q, a.unite), t = "Bonjour,\nMerci de préparer cette commande :\n- " + a.designation + (a.reference ? " (réf. " + a.reference + ")" : "") + " : " + n + "\nPouvez-vous me confirmer le prix et la date de disponibilité ?";
            if (navigator.share) { try { await navigator.share({ text: t }); } catch (e) { if (e.name === "AbortError") return; throw new Error("Le partage n'a pas pu s'ouvrir."); } }
            else { try { await navigator.clipboard.writeText(t); } catch (e) { throw new Error("Le message n'a pas pu être copié."); } toast("Message copié : collez-le à votre fournisseur"); }
        }
        await skApi("/" + id + "/commande", "PUT", { quantite: q }); ckFermer(); if (!envoyer || navigator.share) toast("Noté : commandé"); await skCharger();
    });
}
function skRecu(id) { const a = skArt(id); skMouvoir("entree", id, a.commande_qte); skM.retour = null; }

/* ---------- Fiche d'une marchandise ---------- */
function skFiche(id) { ckFaire(() => skFicheLire(id)); }
async function skFicheLire(id) {
    const a = await skApi("/" + id), t = (n, v) => '<div><small>' + n + '</small><b>' + v + '</b></div>', dt = (n, v) => v ? '<div class="ck-dt"><span>' + n + '</span><span class="sk-dr">' + tEsc(v) + '</span></div>' : "";
    ckModal(a.designation, '<div class="sk-fiche"><div class="sk-gros ' + SK_CL[a.etat] + '"><small>À l\'entrepôt</small><b>' + skQ(a.quantite, a.unite) + '</b><em>' + { ok: "Niveau correct", bas: "Stock bas, à commander", rupture: "Rupture, à commander" }[a.etat] + '</em></div>' +
        '<div class="sk-trois">' + t("Valeur HT", eur(a.valeur)) + t("Prix moyen HT", eur(a.prix_moyen)) + t("Alerte à", a.seuil ? skQ(a.seuil, a.unite) : "—") + '</div>' +
        '<div class="sk-act quatre"><button type="button" class="btn-primary" onclick="skMouvoir(\'sortie\',\'' + id + '\')">Sortie chantier</button><button type="button" class="pt-go2" onclick="skMouvoir(\'entree\',\'' + id + '\')">Entrée</button><button type="button" class="pt-go2" onclick="skMouvoir(\'retour\',\'' + id + '\')">Retour chantier</button><button type="button" class="pt-go2" onclick="skMouvoir(\'inventaire\',\'' + id + '\')">Inventaire</button></div>' +
        (a.emplacement || a.fournisseur || a.reference ? '<div class="ck-sec">' + dt("Emplacement", a.emplacement) + dt("Fournisseur", a.fournisseur) + dt("Référence", a.reference) + '</div>' : "") +
        '<div class="ck-sec"><h3>Mouvements</h3>' + (a.mouvements.length ? a.mouvements.map(m => skLigne(m, true)).join("") : '<p class="hint-line">Aucun mouvement.</p>') + '</div>' +
        '<div class="actions-row">' + (a.commande_le ? '<button type="button" class="chip-btn" onclick="skCdeAnnuler(\'' + id + '\')">Annuler la commande du ' + apJ(a.commande_le) + '</button>' : '<button type="button" class="chip-btn" onclick="skCommander(\'' + id + '\')">Commander</button>') + '<button type="button" class="chip-btn" onclick="skEditer(\'' + id + '\')">Modifier la fiche</button></div></div>');
}
function skCdeAnnuler(id) { ckFaire(async () => { await skApi("/" + id + "/commande", "PUT", {}); toast("Commande annulée dans l'application"); await skFicheLire(id); await skCharger(); }); }
function skAnnuler(mid) { if (!confirm("Annuler ce mouvement ? Le stock et les coûts du chantier seront recalculés.")) return; ckFaire(async () => { const a = await skApi("/mouvements/" + mid, "DELETE"); toast("Mouvement annulé"); await skFicheLire(a.id); await skCharger(); }); }

/* ---------- Entrée, sortie, retour, inventaire ---------- */
function skMouvoir(type, id, qte) {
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
        '<button type="button" class="btn-primary" id="sk-ok" onclick="skValider()">' + { entree: "Enregistrer l'entrée", sortie: "Enregistrer la sortie", retour: "Enregistrer le retour", inventaire: "Valider le comptage" }[type] + '</button>'); if (qte) ckEl("sk-qte").value = String(qte).replace(".", ","); skMaj(ckEl("sk-art"));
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
    ckFaire(async () => { await skApi("/" + id + "/mouvements", "POST", corps); const a = skArt(id), c = corps.projet_id && skD.chantiers.find(x => x.id === corps.projet_id), fait = SK_T[t] + (t === "retour" || t === "inventaire" ? " enregistré" : " enregistrée"); if (t === "sortie") vxConfirmer("Sortie de stock : " + Number(corps.quantite).toLocaleString("fr-FR") + " " + (a.unite === "u" ? a.designation : skU(corps.quantite, a.unite) + " " + vxDe(a.designation)) + (c ? " • " + c.nom : "") + ".", fait); else toast(fait); if (skM.retour) await skFicheLire(id); else ckFermer(); await skCharger(); });
}

/* ---------- Ajouter, modifier, retirer ---------- */
function skEditer(id, neuf) {
    const a = id ? skArt(id) : neuf || { unite: "u" }, ch = (i, t, v, p, x) => '<label>' + t + '<input type="text" id="' + i + '" autocomplete="off" value="' + tEsc(v == null ? "" : v) + '" placeholder="' + (p || "") + '" ' + (x || 'maxlength="120"') + '></label>', nb = 'inputmode="decimal"';
    ckModal(id ? "Modifier la marchandise" : "Nouvelle marchandise", '<div class="ck-champs">' + ch("sk-des", "Désignation", a.designation, "Ex. plaque de plâtre BA13", 'maxlength="160"') + '<div class="iv-deux"><label>Unité<select id="sk-uni">' + skD.unites.map(u => '<option' + (u === a.unite ? " selected" : "") + '>' + tEsc(u) + '</option>').join("") + '</select></label>' + ch("sk-seuil", "M'alerter à", a.seuil ? String(a.seuil).replace(".", ",") : "", "Ex. 20", nb) + '</div>' +
        (id ? "" : '<div class="iv-deux">' + ch("sk-q0", "Quantité en stock", "", "0", nb) + ch("sk-p0", "Prix d'achat HT (€)", "", "Par unité", nb) + '</div>') + ch("sk-empl", "Emplacement, facultatif", a.emplacement, "Ex. travée 3, armoire B", 'maxlength="60"') + ch("sk-four", "Fournisseur, facultatif", a.fournisseur) + ch("sk-ref", "Référence, facultatif", a.reference, "", 'maxlength="60"') + '</div>' +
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

/* ---------- Bannières d'Entreprise et alertes de l'accueil ---------- */
function skBadges() {
    const p = (i, n, t) => { const z = ckEl(i); if (z) { z.textContent = n + t; z.style.display = n ? "" : "none"; } }; p("wl-stock", skD ? skD.articles.filter(a => a.etat !== "ok").length : 0, " à commander");
}
function skAlertes() {
    const l = skD ? skD.articles.filter(a => a.etat !== "ok" && (a.seuil || a.quantite <= 0)) : []; if (!l.length) return [];
    const r = l.filter(a => a.etat === "rupture").length; return [{ c: r ? ckS(r, "rupture") + " de stock" : "Stock bas", t: ckS(l.length, "marchandise") + " à commander", s: l.slice(0, 3).map(a => a.designation).join(", ") + (l.length > 3 ? " +" + (l.length - 3) : ""), f: "ckFermer();skAller('stock')", i: SK_ICO }];
}
(() => { const f = window.apresConnexion; window.apresConnexion = function (j, v) { f(j, v); skCharger().catch(() => {}); }; if (typeof token !== "undefined" && token) skCharger().catch(() => {}); })();
