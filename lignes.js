/* Coller des lignes de devis depuis un tableur : une ligne par ouvrage, colonnes séparées par une tabulation ou une barre verticale.
   Colonnes : Lot | Désignation | Unité | Quantité | Prix unitaire HT | TVA % | Déboursé unitaire (facultatif).
   Rien n'est enregistré ici : les lignes remplissent le formulaire, à relire avant d'enregistrer le devis. */
const LC_COLS = ["Lot", "Désignation", "Unité", "Qté", "Prix unitaire HT", "TVA %", "Déboursé unitaire"];
let lcLignes = [];
function lcNombre(v) {
    let s = String(v == null ? "" : v).replace(/[\s\u00a0\u202f€%]/g, ""); if (s === "") return null;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
function lcAnalyser(texte) {
    const lignes = [], erreurs = []; let lot = "";
    texte.split(/\r?\n/).forEach((brut, i) => {
        if (!brut.trim()) return;
        const c = brut.split(brut.includes("\t") ? "\t" : "|").map(x => x.trim().replace(/^"([\s\S]*)"$/, "$1").replace(/""/g, '"')), n = "Ligne " + (i + 1) + " : ";
        if (!lignes.length && !erreurs.length && /^lot$/i.test(c[0]) && /^d[ée]signation$/i.test(c[1] || "")) return;   // en-têtes
        if (c.length < 6) { erreurs.push(n + "il manque des colonnes (" + c.length + " sur 6 au minimum)."); return; }
        if (c.length > 7 && c.slice(7).some(Boolean)) { erreurs.push(n + "trop de colonnes (" + c.length + ")."); return; }
        lot = c[0] || lot;
        const q = lcNombre(c[3]), p = lcNombre(c[4]), t = lcNombre(c[5]), d = lcNombre(c[6]);
        if (!lot) erreurs.push(n + "nom du lot manquant.");
        else if (!c[1]) erreurs.push(n + "désignation manquante.");
        else if (!(q > 0)) erreurs.push(n + "quantité non valable « " + c[3] + " ».");
        else if (p === null || !(p >= 0)) erreurs.push(n + "prix non valable « " + c[4] + " ».");
        else if (![5.5, 10, 20].includes(t)) erreurs.push(n + "TVA « " + c[5] + " » : 5,5, 10 ou 20 attendu.");
        else if (Number.isNaN(d)) erreurs.push(n + "déboursé non valable « " + c[6] + " ».");
        else lignes.push({ lot, designation: c[1], unite: c[2] || "u", quantite: q, prix: p, tva: t, debourse: d || 0 });
    });
    return { lignes, erreurs };
}
function lcTotaux(l) {
    const c = x => Math.round((x + Number.EPSILON) * 100) / 100, ht = l.reduce((s, x) => c(s + c(x.quantite * x.prix)), 0), tva = l.reduce((s, x) => c(s + c(c(x.quantite * x.prix) * x.tva / 100)), 0);
    return { ht, tva, ttc: c(ht + tva), lots: new Set(l.map(x => x.lot)).size, sans: l.filter(x => !x.debourse).length };
}
/* Charger un fichier au lieu de coller : certains téléphones coupent les longs collages. Le fichier est lu sur l'appareil, rien n'est envoyé. */
const lcBoutonFichier = (cible, voir) => '<div class="ck-champs"><button type="button" class="chip-btn" style="min-height:48px;font-size:1rem" onclick="this.nextElementSibling.click()">Choisir un fichier (.txt ou .csv)</button><input type="file" id="' + cible + '-fichier" accept="text/plain,text/csv,text/tab-separated-values,.txt,.csv,.tsv" style="display:none" onchange="lcFichier(this,\'' + cible + '\',' + voir + ')"></div>';
async function lcFichier(champ, cible, voir) {
    const f = champ.files && champ.files[0]; champ.value = ""; if (!f) return;
    if (f.size > 2e6) { toast("Fichier trop lourd : 2 Mo au maximum."); return; }
    if (/\.(xlsx?|ods|pdf|docx?)$/i.test(f.name)) { toast("Format non lu : enregistrez votre tableau en .csv ou en texte."); return; }
    const o = await f.arrayBuffer(); let t;
    try { t = new TextDecoder("utf-8", { fatal: true }).decode(o); } catch (e) { t = new TextDecoder("windows-1252").decode(o); }
    t = t.replace(/^\ufeff/, "");
    if (!/[\t|]/.test(t) && t.includes(";")) t = lcPointVirgule(t);
    if (!document.getElementById(cible)) return;   // fenêtre fermée entre-temps
    ckEl(cible).value = t; voir();
    ckEl(cible).parentNode.scrollIntoView({ block: "start" });
}
function lcPointVirgule(t) {   // .csv de tableur français : points-virgules, textes entre guillemets
    let r = "", dans = false;
    for (let i = 0; i < t.length; i++) { const c = t[i]; if (c === '"') { if (dans && t[i + 1] === '"') { r += '"'; i++; } else dans = !dans; } else if (dans && /[\r\n]/.test(c)) r += " "; else r += !dans && c === ";" ? "\t" : c; }
    return r;
}
function lcOuvrir() {
    lcLignes = [];
    ckModal("Coller des lignes", '<p class="hint-line" style="margin:0">Choisissez un fichier, ou copiez vos lignes depuis un tableur, une ligne par ouvrage, dans cet ordre : ' + LC_COLS.join(", ") + '. Le déboursé est facultatif.</p>' + lcBoutonFichier("lc-texte", "lcVoir") +
        '<div class="ck-champs"><label>Lignes du devis<textarea id="lc-texte" rows="9" spellcheck="false" oninput="lcVoir()"></textarea></label></div><div id="lc-bilan" aria-live="polite"></div>',
        '<button type="button" class="btn-primary" id="lc-ok" disabled onclick="lcRemplir()">Remplir le devis</button>');
}
function lcVoir() {
    const r = lcAnalyser(ckEl("lc-texte").value), t = lcTotaux(r.lignes); lcLignes = r.erreurs.length ? [] : r.lignes;
    ckEl("lc-ok").disabled = !lcLignes.length;
    ckEl("lc-bilan").innerHTML = r.erreurs.length ? '<div class="ck-alerte">' + r.erreurs.slice(0, 6).map(tEsc).join("<br>") + (r.erreurs.length > 6 ? "<br>et " + (r.erreurs.length - 6) + " de plus" : "") + '</div>' :
        r.lignes.length ? '<div class="ck-sec"><h3>' + ckS(r.lignes.length, "ligne") + ", " + ckS(t.lots, "lot") + '</h3><div class="ck-dt"><span>Total HT</span><span class="ck-dr" id="lc-ht">' + eur(t.ht) + '</span></div><div class="ck-dt"><span>TVA</span><span class="ck-dr">' + eur(t.tva) + '</span></div><div class="ck-dt"><span><b>Total TTC</b></span><span class="ck-dr" id="lc-ttc">' + eur(t.ttc) + '</span></div>' +
            (t.sans ? '<div class="ck-dt"><span>' + ckS(t.sans, "ligne") + ' sans déboursé : la marge ne pourra pas être juste.</span></div>' : '') + '</div>' : '';
}
function lcRemplir() {
    if (!lcLignes.length) return;
    const z = document.getElementById("lignes-container"), existe = collectLignes().filter(l => l.designation !== "(sans nom)");
    if (existe.length && !confirm("Remplacer " + (existe.length > 1 ? "les " + existe.length + " lignes actuelles" : "la ligne actuelle") + " du formulaire ? Le devis enregistré ne change pas tant que vous n'enregistrez pas.")) return;
    z.innerHTML = "";
    lcLignes.forEach(l => {
        addLigne(l.lot); setMode(ligneCounter, "direct");
        const b = document.getElementById("ligne-" + ligneCounter), set = (f, v) => { b.querySelector('[data-field="' + f + '"]').value = v; };
        set("designation", l.designation); set("unite", l.unite); set("quantite", l.quantite); set("prix_manuel", l.prix); set("debourse_sec_unitaire_direct", l.debourse); set("taux_tva", l.tva);
        b.dataset.prixSaisi = "1"; recalc(ligneCounter);
    });
    const n = lcLignes.length; ckFermer(); toast(ckS(n, "ligne") + " dans le formulaire : relisez puis enregistrez");
}

/* ---------- Coller des articles (tableur) ----------
   Colonnes : Catégorie | Désignation | Unité | Prix de vente HT | TVA % | Prix de revient HT (facultatif) | Note (facultatif).
   Un article déjà au catalogue (même désignation, même unité) est laissé tel quel, sauf case cochée ; une case vide n'efface jamais rien. */
const LA_COLS = ["Catégorie", "Désignation", "Unité", "Prix de vente HT", "TVA %", "Prix de revient HT", "Note"];
const LA_UNITES = { "m2": "m²", "m²": "m²", "ml": "ml", "m": "ml", "m3": "m³", "m³": "m³", "forfait": "forfait", "ft": "forfait", "ens": "forfait", "ensemble": "forfait", "u": "u", "unite": "u", "piece": "u", "jour": "jour", "jours": "jour", "j": "jour", "h": "h", "heure": "heure", "heures": "heure", "kg": "kg" };
let laArticles = [];
const laCle = (d, u) => normalizeForMatch(d).replace(/\u2019/g, "'").replace(/\s+/g, " ") + "|" + u;
function laAnalyser(texte) {
    const articles = [], erreurs = [], vus = new Set(); let cat = "", debut = true;
    texte.split(/\r?\n/).forEach((brut, i) => {
        if (!brut.trim()) return;
        const c = brut.split(brut.includes("\t") ? "\t" : "|").map(x => x.trim().replace(/^"([\s\S]*)"$/, "$1").replace(/""/g, '"')), n = "Ligne " + (i + 1) + " : ", entete = debut; debut = false;
        if (entete && normalizeForMatch(c[0]) === "categorie" && normalizeForMatch(c[1]) === "designation") return;   // en-têtes
        if (c.length < 5) { erreurs.push(n + "il manque des colonnes (" + c.length + " sur 5 au minimum)."); return; }
        if (c.length > 7 && c.slice(7).some(Boolean)) { erreurs.push(n + "trop de colonnes (" + c.length + ")."); return; }
        cat = c[0] || cat;
        const unite = LA_UNITES[normalizeForMatch(c[2]).replace(/\.$/, "")], pv = lcNombre(c[3]), t = lcNombre(c[4]), pr = lcNombre(c[5]);
        if (!c[1]) erreurs.push(n + "désignation manquante.");
        else if (!unite) erreurs.push(n + "unité « " + c[2] + " » : m², ml, m³, forfait, u, jour, heure ou kg attendu.");
        else if (Number.isNaN(pv)) erreurs.push(n + "prix de vente non valable « " + c[3] + " ».");
        else if (![0, 5.5, 10, 20].includes(t)) erreurs.push(n + "TVA « " + c[4] + " » : 0, 5,5, 10 ou 20 attendu.");
        else if (Number.isNaN(pr)) erreurs.push(n + "prix de revient non valable « " + c[5] + " ».");
        else if (vus.has(laCle(c[1], unite))) erreurs.push(n + "article présent deux fois dans la liste.");
        else { vus.add(laCle(c[1], unite)); articles.push({ designation: c[1], unite, prix_vente_ht: pv, prix_revient_ht: pr, tva_pct: t, categorie: cat || null, note: c[6] || null }); }
    });
    if (articles.length > 1000) erreurs.push("1 000 articles au maximum à la fois.");
    return { articles, erreurs };
}
function laOuvrir() {
    laArticles = [];
    ckModal("Coller des articles", '<p class="hint-line" style="margin:0">Choisissez un fichier, ou copiez vos articles depuis un tableur, un article par ligne, dans cet ordre : ' + LA_COLS.join(", ") + '. Le prix de revient et la note sont facultatifs.</p>' + lcBoutonFichier("la-texte", "laVoir") +
        '<div class="ck-champs"><label>Articles<textarea id="la-texte" rows="9" spellcheck="false" oninput="laVoir()"></textarea></label></div><div id="la-bilan" aria-live="polite"></div>' +
        '<div class="ck-champs" id="la-choix" style="display:none"><label class="ck-case"><input type="checkbox" id="la-maj" onchange="laVoir()"><span>Mettre à jour les articles déjà au catalogue</span></label></div>',
        '<button type="button" class="btn-primary" id="la-ok" disabled onclick="laEnregistrer()">Ajouter au catalogue</button>');
}
function laVoir() {
    const r = laAnalyser(ckEl("la-texte").value), la = new Set(articlesCache.map(a => laCle(a.designation, a.unite))); laArticles = r.erreurs.length ? [] : r.articles;
    const deja = laArticles.filter(a => la.has(laCle(a.designation, a.unite))).length, neufs = laArticles.length - deja, maj = ckEl("la-maj").checked;
    const sansPv = laArticles.filter(a => a.prix_vente_ht === null).length, sansPr = laArticles.filter(a => a.prix_revient_ht === null).length, l = (a, b) => '<div class="ck-dt"><span>' + a + '</span><span class="ck-dr">' + b + '</span></div>';
    ckEl("la-choix").style.display = deja ? "" : "none";
    ckEl("la-ok").disabled = !(neufs || (deja && maj));
    ckEl("la-ok").textContent = deja && maj ? "Enregistrer dans le catalogue" : "Ajouter au catalogue";
    ckEl("la-bilan").innerHTML = r.erreurs.length ? '<div class="ck-alerte">' + r.erreurs.slice(0, 6).map(tEsc).join("<br>") + (r.erreurs.length > 6 ? "<br>et " + (r.erreurs.length - 6) + " de plus" : "") + '</div>' :
        laArticles.length ? '<div class="ck-sec"><h3>' + ckS(laArticles.length, "article") + ' lu' + (laArticles.length > 1 ? "s" : "") + '</h3>' + l("Nouveaux", neufs) + (deja ? l("Déjà au catalogue", deja + (maj ? " à mettre à jour" : " laissé" + (deja > 1 ? "s" : "") + " tel" + (deja > 1 ? "s" : "") + " quel" + (deja > 1 ? "s" : ""))) : "") +
            (sansPv ? l("Sans prix de vente", sansPv) : "") + (sansPr ? l("Sans prix de revient", sansPr) : "") + (deja && maj ? '<div class="ck-dt"><span>Une case vide ne remplace jamais une valeur déjà enregistrée.</span></div>' : "") + '</div>' +
            '<div class="ck-sec" style="margin-top:12px"><h3>Aperçu</h3>' + laArticles.slice(0, 30).map(a => l(tEsc(a.designation) + '<small>' + tEsc([a.categorie, "TVA " + String(a.tva_pct).replace(".", ",") + " %"].filter(Boolean).join(" · ")) + '</small>', a.prix_vente_ht === null ? "—" : eur(a.prix_vente_ht) + " / " + tEsc(a.unite))).join("") + (laArticles.length > 30 ? l("et " + (laArticles.length - 30) + " de plus", "") : "") + '</div>' : '';
}
function laEnregistrer() {
    if (!laArticles.length) return;
    return ckFaire(async () => {
        const r = await fetch(API_URL + "/api/v1/articles/lot", { method: "POST", headers: authHeaders(), body: JSON.stringify({ articles: laArticles, maj_existants: ckEl("la-maj").checked }) }), d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error("Rien n'a été ajouté : " + msgErreur(d, "import impossible", r.status));
        ckFermer(); await loadArticles();
        toast([d.crees ? ckS(d.crees, "article") + " ajouté" + (d.crees > 1 ? "s" : "") : "", d.modifies ? ckS(d.modifies, "article") + " mis à jour" : "", d.ignores ? d.ignores + " déjà présent" + (d.ignores > 1 ? "s" : "") : ""].filter(Boolean).join(", "));
    });
}

/* ---------- Modifier le projet : budget initial HT ---------- */
let pjEdite = null;
async function pjOuvrir(id) {
    try {
        if (estDemo(id)) { const x = demoData.find(z => z.id_projet === id); pjEdite = { id, nom: x.nom, budget: x.budget_initial_ht, devis: x.budget.ca_total, nb: 1 }; }
        else {
            const r = await fetch(API_URL + "/api/v1/projets/" + id + "/detail", { headers: authHeaders() }), d = await r.json().catch(() => ({}));
            if (!r.ok) { toast(msgErreur(d, "chargement impossible", r.status)); return; }
            pjEdite = { id, nom: d.nom_projet, budget: d.budget_initial_ht, devis: d.chiffre_affaires, nb: d.nombre_devis };
        }
    } catch (e) { toast(msgReseau(e)); return; }
    const p = pjEdite, dt = (a, b) => '<div class="ck-dt"><span>' + a + '</span><span class="ck-dr">' + b + '</span></div>';
    ckModal("Modifier le projet", '<div class="ck-sec"><h3>' + tEsc(p.nom) + '</h3>' + dt("Budget actuel HT", eur(p.budget)) + dt("Total des devis HT (" + p.nb + ")", eur(p.devis)) + '</div>' +
        '<div class="ck-champs"><label>Budget initial HT (€)<input type="text" inputmode="decimal" id="pj-budget" maxlength="20" autocomplete="off" value="' + String(p.budget).replace(".", ",") + '" oninput="pjVoir()"></label></div>' +
        (p.devis > 0 && p.devis !== p.budget ? '<button type="button" class="chip-btn" style="min-height:44px" onclick="ckEl(\'pj-budget\').value=\'' + String(p.devis).replace(".", ",") + '\';pjVoir()">Reprendre le total des devis</button>' : '') +
        '<div id="pj-bilan" aria-live="polite"></div>', '<button type="button" class="btn-primary" id="pj-ok" disabled onclick="pjEnregistrer()">Enregistrer le budget</button>');
}
function pjVoir() {
    const v = lcNombre(ckEl("pj-budget").value), ok = v !== null && v >= 0 && v <= 1e9, change = ok && Math.round(v * 100) !== Math.round(pjEdite.budget * 100);
    ckEl("pj-ok").disabled = !change;
    ckEl("pj-bilan").innerHTML = !ok ? '<div class="ck-alerte">Indiquez un montant, par exemple 12 500,00.</div>' : change ? '<div class="ck-sec"><div class="ck-dt" style="border:0"><span><b>Nouveau budget HT</b></span><span class="ck-dr">' + eur(v) + '</span></div></div>' : '';
}
function pjEnregistrer() {
    const v = Math.round(lcNombre(ckEl("pj-budget").value) * 100) / 100, p = pjEdite; if (!(v >= 0)) return;
    return ckFaire(async () => {
        if (estDemo(p.id)) demoData.find(z => z.id_projet === p.id).budget_initial_ht = v;
        else {
            const r = await fetch(API_URL + "/api/v1/projets/" + p.id + "/budget", { method: "PUT", headers: authHeaders(), body: JSON.stringify({ budget_initial_ht: v }) }), d = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(msgErreur(d, "enregistrement impossible", r.status));
        }
        ckFermer(); toast("Budget enregistré : " + eur(v).replace(/ /g, "\u00a0") + "\u00a0HT");
        loadProjectsDetail(); if (currentProjetId === p.id) loadModalSynthese(p.id);
    });
}
