/* Protections individuelles : casque, chaussures, lunettes, gants, gilet. Qui a reçu quoi, à quelle taille, et qui doit encore être équipé.
   Elles viennent du stock : donner une protection à un salarié la retire de l'entrepôt (mouvement « dotation »), sans la compter sur un chantier.
   Une taille ou une pointure = un article du stock, avec sa quantité et son seuil d'alerte. */
const EP_LISTE = [["casque", "Casque"], ["chaussure", "Chaussures"], ["lunettes", "Lunettes"], ["gants", "Gants"], ["gilet", "Gilet"]], EP_ICO = '<path d="M4 16a8 8 0 0 1 16 0M2.500 16h19v2.500h-19zM10 8.500V5h4v3.500"/>';
let epVu = false;
const epEst = (code, nom) => { const x = CU_TOUT.find(y => y[0] === code), t = normalizeForMatch(nom); return x[3].test(t) && !(x[4] && x[4].test(t)); };
const epDots = (mid, code) => skD.dotations.filter(d => d.membre_id === mid && epEst(code, d.designation)), epManque = m => EP_LISTE.filter(([c]) => !epDots(m.id, c).length);

function epBanniere() {
    if (!skD.membres || !skD.membres.length) return ""; const n = skD.membres.filter(m => epManque(m).length).length;
    return '<button type="button" class="sk-c cu-ban ' + (n ? "crit" : "ok") + '" onclick="epOuvrir()">' + urIco(EP_ICO, 28) + '<span><b>Protections par salarié</b><small>' + (n ? '<em>' + n + (n > 1 ? " salariés" : " salarié") + '</em> à équiper sur ' + skD.membres.length : "Tout le monde est équipé") + '</small></span>' + urIco('<path d="m9.500 6 6 6-6 6"/>', 20) + '</button>';
}
function epOuvrir() { epVu = true; window.scrollTo({ top: 0 }); epRendre(); }
function epFermer() { epVu = false; window.scrollTo({ top: 0 }); skRendre(); }
function epRendre() {
    const l = skD.membres.map(m => ({ m, n: epManque(m).length })).sort((a, b) => b.n - a.n || a.m.nom.localeCompare(b.m.nom, "fr")), ok = l.filter(x => !x.n).length;
    ckEl("sk-contenu").innerHTML = '<div class="po sk cu"><button type="button" class="cu-ret" onclick="epFermer()">' + urIco('<path d="m14.500 6-6 6 6 6"/>', 18) + 'Stock Entrepôt</button><div class="sk-tete"><div><h2>Protections par salarié</h2><p>Touchez un nom pour donner une protection</p></div></div>' +
        '<div class="po-carte cu-bilan"><div><b>' + ok + '</b><span>sur ' + ckS(l.length, "salarié") + ' au complet</span></div><i><u style="width:' + ok / Math.max(1, l.length) * 100 + '%"></u></i></div>' +
        '<div class="sk-liste">' + l.map(({ m, n }) => '<button type="button" class="sk-c ep-m ' + (n ? "crit" : "ok") + '" onclick="epFiche(\'' + m.id + '\')"><span><b>' + tEsc(m.nom) + '</b><small class="ep-p">' + EP_LISTE.map(([c, t]) => { const a = epDots(m.id, c).length; return '<i class="' + (a ? "ok" : "ko") + '">' + urIco(a ? CU_OK : '<path d="m7 7 10 10M17 7 7 17"/>', 14) + t + '</i>'; }).join("") + '</small></span></button>').join("") + '</div></div>';
}
function epFiche(id) {
    const m = skD.membres.find(x => x.id === id);
    ckModal(m.nom, '<div class="sk-fiche">' + EP_LISTE.map(([c, t]) => {
        const l = epDots(id, c), d = l[0];
        return '<div class="ck-sec ep-l' + (d ? "" : " ko") + '"><div class="pt-tete"><b>' + t + '</b><button type="button" class="' + (d ? "sk-b2" : "btn-primary") + '" onclick="epDonner(\'' + id + "','" + c + '\')">' + (d ? "Renouveler" : "Donner") + '</button></div>' + (d ? l.slice(0, 3).map(x => '<div class="ck-dt"><span>' + tEsc(x.designation) + (x.quantite > 1 ? " × " + Number(x.quantite).toLocaleString("fr-FR") : "") + '<small>Remis le ' + new Date(x.date).toLocaleDateString("fr-FR") + '</small></span><button type="button" class="chip-btn" onclick="epAnnuler(\'' + x.id + "','" + id + '\')">Annuler</button></div>').join("") : '<small>Pas encore remis</small>') + '</div>';
    }).join("") + '</div>');
}
function epDonner(id, code) {
    const m = skD.membres.find(x => x.id === id), t = EP_LISTE.find(x => x[0] === code)[1], l = skD.articles.filter(a => epEst(code, a.designation)), dispo = l.filter(a => a.quantite > 0), der = (epDots(id, code)[0] || {}).article_id, sel = dispo.find(a => a.id === der) || (dispo.length === 1 ? dispo[0] : null), x = CU_TOUT.find(y => y[0] === code);
    const neuf = 'skEditer(null,{designation:\'' + tEsc(x[5] || x[1]).replace(/'/g, "\\'") + '\',unite:\'' + x[2].slice(6) + '\'})';
    ckModal(t + " : " + m.nom, dispo.length ? '<div class="ck-champs"><label>Modèle et taille<select id="ep-art" onchange="epMaj()">' + (sel ? "" : '<option value="">Choisir…</option>') + dispo.map(a => '<option value="' + a.id + '"' + (a === sel ? " selected" : "") + '>' + tEsc(a.designation) + " (reste " + skQ(a.quantite, a.unite) + ')</option>').join("") + '</select></label></div>' + (l.length > dispo.length ? '<div class="ck-alerte">En rupture : ' + tEsc(l.filter(a => a.quantite <= 0).map(a => a.designation).join(", ")) + '.</div>' : "") + '<button type="button" class="chip-btn ck-large" onclick="' + neuf + '">Autre taille : l\'ajouter au stock</button>' :
        '<div class="ck-alerte">Il n\'y en a pas dans le stock' + (l.length ? " : " + tEsc(l.map(a => a.designation).join(", ")) + " en rupture" : "") + '.</div><p class="hint-line">Ajoutez un article par taille, avec sa quantité et le niveau où il faut recommander.</p><button type="button" class="pt-go2 ck-large" onclick="' + neuf + '">Ajouter au stock</button>',
        dispo.length ? '<button type="button" class="chip-btn ob-non" onclick="epFiche(\'' + id + '\')">Retour</button><button type="button" class="btn-primary" id="ep-ok" onclick="epValider(\'' + id + '\')">Remettre au salarié</button>' : '<button type="button" class="chip-btn ob-non" onclick="epFiche(\'' + id + '\')">Retour</button>'); epMaj();
}
function epMaj() { const b = ckEl("ep-ok"); if (b) b.disabled = !skVal("ep-art"); }
function epValider(id) {
    const a = skArt(skVal("ep-art")), m = skD.membres.find(x => x.id === id);
    ckFaire(async () => { await skApi("/" + a.id + "/mouvements", "POST", { type: "dotation", quantite: 1, membre_id: id }); await skCharger(); vxConfirmer("Remis à " + m.nom + " : " + a.designation + ".", "Protection remise"); epFiche(id); });
}
function epAnnuler(mid, id) { if (!confirm("Annuler cette remise ? La protection revient dans le stock.")) return; ckFaire(async () => { await skApi("/mouvements/" + mid, "DELETE"); await skCharger(); toast("Remise annulée"); epFiche(id); }); }
