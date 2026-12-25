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
function lcOuvrir() {
    lcLignes = [];
    ckModal("Coller des lignes", '<p class="hint-line" style="margin:0">Copiez vos lignes depuis un tableur, une ligne par ouvrage, dans cet ordre : ' + LC_COLS.join(", ") + '. Le déboursé est facultatif.</p>' +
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
