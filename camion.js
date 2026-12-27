/* Camion par corps de métier : onglet « Fiches » de Checking Matériel (checking.js). Une bannière par métier avec l'état du dernier contrôle, puis tout ce que le camion doit emporter. */
const CA_CORPS = { macon: "maconnerie", vrd: "vrd", plaquiste: "platrerie", peintre: "peinture", menuisier: "menuiserie", charpentier: "charpente", electricien: "electricite", plombier: "plomberie", carreleur: "carrelage", facadier: "facade", etancheur: "etancheite", agenceur: "agencement", paysagiste: "paysage", pisciniste: "piscine" };
const CA_ICO = { chauffagiste: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500"/>', metallier: '<circle cx="8" cy="8" r="4.500"/><path d="m11.200 11.200 8.300 8.300M16 16l2.500-2.500M18.500 18.500l2-2"/>' };
const caIco = cle => EQ_TUILE[CA_CORPS[cle]] || CA_ICO[cle] || PS_CAMION;
/* Dernier contrôle connu : le retour prime sur le départ pour un même point */
function caEtat(cle) {
    const r = ckD.releves.find(x => x.fiche === cle); if (!r) return { k: "non", t: "Pas encore vérifié" };
    const pts = [...new Map(r.signales.map(p => [p.t, p])).values()], m = pts.filter(p => p.e === "manquant").length, v = r.nb_vides || 0, le = " • " + new Date(r.depart_le).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
    if (pts.length) return { k: "ko", pts, t: (m ? ckS(m, "manquant") : pts.length + " à voir") + (m && pts.length > m ? ", " + (pts.length - m) + " à voir" : "") + le };
    return v ? { k: "moyen", t: v + (v > 1 ? " points non cochés" : " point non coché") + le } : { k: "ok", t: "Camion complet" + le };
}
function caLigne(f) {
    const e = caEtat(f.cle);
    return '<button type="button" class="sk-c cu-ban ca-b ' + ({ ko: "crit", ok: "ok" }[e.k] || "neutre") + '" onclick="caOuvrir(\'' + f.cle + '\')">' + urIco(caIco(f.cle), 28) + '<span><b>' + tEsc(f.titre) + '</b><small>' + (e.k === "ko" ? '<em>' + tEsc(e.t) + '</em>' : tEsc(e.t)) + '</small></span><i>' + ckTotal(f) + '</i>' + urIco('<path d="m9.500 6 6 6-6 6"/>', 20) + '</button>';
}
function caRendre() {
    const v = ckFiche("vehicule"), l = ckD.fiches.filter(f => f.cle !== "vehicule").sort((a, b) => a.titre.localeCompare(b.titre, "fr"));
    return '<div class="po sk cu"><div class="sk-tete"><div><h2>Camion par métier</h2><p>Touchez un métier : tout ce qu\'il faut à bord</p></div></div>' + (v ? caLigne(v) : "") + l.map(caLigne).join("") +
        '<p class="hint-line">Listes de base à faire relire par votre responsable technique, puis à adapter à vos chantiers et à la charge utile de chaque camion.</p></div>';
}
function caOuvrir(cle) {
    const f = ckFiche(cle), e = caEtat(cle), ko = new Map((e.pts || []).map(p => [p.t, p.e])); if (!f) return;
    ckModal((cle === "vehicule" ? "" : "Camion ") + f.titre, '<p class="hint-line" style="margin:0">' + tEsc(f.conseil) + ' • ' + ckTotal(f) + ' points</p>' +
        (ko.size ? '<div class="ck-sec ca-ko"><h3>À régler avant de partir</h3>' + e.pts.map(p => '<div class="ck-dt"><span>' + tEsc(p.t) + (p.n ? '<small>' + tEsc(p.n) + '</small>' : "") + '</span><span class="ck-dr"><b class="ko">' + CK_ETATS[p.e] + '</b></span></div>').join("") + '</div>' : "") +
        f.sections.map(s => '<div class="ck-sec"><h3>' + tEsc(s.titre) + '</h3><ul class="ca-l">' + s.points.map(t => '<li' + (ko.has(t) ? ' class="ko"' : "") + '>' + tEsc(t) + '</li>').join("") + '</ul></div>').join("") +
        '<div class="actions-row"><button type="button" class="chip-btn" onclick="ckAdapter(\'' + cle + '\')">Adapter la liste</button></div>',
        '<button type="button" class="btn-primary" onclick="ckDepart(\'' + cle + '\')">Vérifier ce camion</button>');
}
