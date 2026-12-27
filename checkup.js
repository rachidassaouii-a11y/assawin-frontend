/* Check-up du matériel indispensable : ce que l'entreprise a, ce qui manque.
   Une case est cochée dès que le matériel existe dans « Matériel au Dépôt » ou dans le stock ; cocher une case l'y ajoute (famille « stock:unité » : dans Stock Entrepôt). Rien n'est tenu en double.
   Chaque ligne : code, nom, famille (materiel.js), mots reconnus, mots exclus, début du nom proposé. « *unité » : la quantité est demandée avant d'ajouter. */
const CU_LISTE = [
    ["Mesure et traçage", [["laser", "Niveau laser", "laser", /laser/, /telemetre/], ["telemetre", "Télémètre laser", "laser", /telemetre/], ["bulle", "Niveau à bulle", "regle", /niveau/, /laser|optique/], ["regle", "Règle aluminium", "regle", /regle/], ["equerre", "Équerre", "regle", /equerre/], ["metre", "Mètre ruban", "regle", /\bmetre\b|decametre/], ["cordeau", "Cordeau à tracer", "regle", /cordeau/]]],
    ["Outils à main", [["marteau", "Marteau", "outil", /marteau/, /piqueur|perforateur|demolisseur/], ["massette", "Massette", "outil", /massette|\bmasse\b/], ["truelle", "Truelle et taloche", "outil", /truelle|taloche|platoir/], ["pelle", "Pelle et pioche", "outil", /pelle\b|pioche/, /mini|pelleteuse/], ["pince", "Pied-de-biche", "outil", /pied.de.biche|decoffr/], ["cles", "Clés et tournevis", "outil", /tournevis|\bcles?\b|coffret d.outils|caisse a outils/], ["pistolet", "Pistolet à silicone", "outil", /pistolet/, /peinture|scellement|clou/], ["brouette", "Brouette", "outil", /brouette/]]],
    ["Électroportatif", [["perfo", "Perforateur", "electro", /perforateur|burineur/], ["visseuse", "Perceuse-visseuse", "electro", /visseuse|perceuse/], ["meuleuse", "Meuleuse", "electro", /meuleuse|disqueuse/], ["scie", "Scie électrique", "electro", /\bscie/, /placo|platre|egoine|a main/], ["malaxeur", "Malaxeur", "electro", /malaxeur/], ["aspirateur", "Aspirateur de chantier", "electro", /aspirateur/], ["enrouleur", "Enrouleur électrique", "electro", /enrouleur|rallonge/]]],
    ["Plaquiste", [["couteau", "Couteaux de plaquiste", "plaquiste", /couteau/], ["scieplaco", "Scie à placo", "plaquiste", /scie.*(placo|platre)/], ["cutter", "Cutters", "plaquiste", /cutt?(er|eur)/], ["ponceuse", "Ponceuse à plâtre (girafe)", "plaquiste", /ponceuse/], ["leveplaque", "Lève-plaque", "plaquiste", /leve.?plaque/]]],
    ["Carrelage", [["ventouse", "Ventouse vibrante", "carrelage", /ventouse/], ["coupe", "Coupe-carreaux", "carrelage", /coupe.?carreaux?|carrelette/]]],
    ["Béton et gros œuvre", [["betonniere", "Bétonnière", "betonniere", /betonniere/], ["vibreur", "Vibreur à béton", "vibreur", /vibreur|aiguille vibrante/], ["ligature", "Pinces à ligaturer", "outil", /(pince|tenaille).*(ligatur|attache|russe|ferrail)/], ["crochet", "Crochets tourne-fil", "outil", /crochet|tourne.?fil|ligatureu/], ["etais", "Étais", "etais*u", /\betais?\b|pieds? droits?/], ["coffrage", "Banches et coffrage", "coffrage*m²", /coffrage|\bbanches?\b/, /marteau|planche/], ["planche", "Planches à bancher", "coffrage*u", /planche|bastaing|madrier/]]],
    ["Travail en hauteur", [["echaf", "Échafaudage de façade", "echafaudage*m²", /echafaudage/, /roulant/], ["roulant", "Échafaudage roulant", "echafaudage", /roulant/], ["pir", "Plateforme individuelle", "echafaudage", /plateforme|\bpir\b|\bpirl\b/], ["harnais", "Harnais antichute", "securite", /harnais/], ["gc", "Garde-corps provisoires", "securite", /garde.?corps/]]],
    ["Levage et engins", [["minipelle", "Mini-pelle", "minipelle", /mini.?pelle/], ["grue", "Camion-grue", "camiongrue", /camion.?grue|grue auxiliaire/], ["elingue", "Élingues", "autre", /elingue/], ["transpalette", "Transpalette ou diable", "autre", /transpalette|\bdiable/]]],
    ["Énergie et base de vie", [["groupe", "Groupe électrogène", "groupe", /electrogene/], ["compresseur", "Compresseur", "autre", /compresseur/], ["projecteur", "Éclairage de chantier", "autre", /projecteur|eclairage|baladeuse/], ["pompe", "Pompe vide-cave", "autre", /pompe|vide.?cave/], ["basevie", "Base de vie", "basevie", /base de vie|bungalow/]]],
    ["Nettoyage", [["seau", "Seaux et auges", "nettoyage", /seau|auge/], ["balai", "Balais et raclettes", "nettoyage", /balai|raclette/], ["chiffon", "Chiffons", "stock:u", /chiffon|essuyage/], ["eponge", "Éponges", "stock:u", /eponge/], ["gravats", "Sacs à gravats", "stock:u", /sacs?.*gravats?/]]],
    ["Consommables, dans Stock Entrepôt", [["silicone", "Cartouches de silicone", "stock:cartouche", /silicone/, /pistolet/], ["filfer", "Fil de fer d'attache", "stock:bobine", /\bfil\b.*(attache|\bfer\b|recuit|ligatur)/, /pince|crochet|tourne|tenaille/], ["verre", "Papier de verre", "stock:u", /papier.*(verre|poncer|abrasif)|abrasif/, null, "Papier de verre grain "], ["bande", "Bandes à joints placo", "stock:rouleau", /bande.*(joint|placo|papier|armee)|calicot/, /adhesi/], ["polyane", "Polyane de protection", "stock:rouleau", /polyane|\bbaches?\b/], ["adhesif", "Bande adhésive de protection", "stock:rouleau", /adhesi|scotch/]]],
    ["Sécurité", [["casque", "Casques", "securite", /casque/], ["gants", "Gants de protection", "securite", /\bgants?\b/], ["lunettes", "Lunettes de protection", "securite", /lunettes/], ["masque", "Masques anti-poussière", "securite", /masque|ffp/], ["bruit", "Protections antibruit", "securite", /antibruit|anti.bruit|bouchons? d.oreille|auditi/], ["gilet", "Gilets haute visibilité", "securite", /gilet/], ["secours", "Trousse de secours", "securite", /secours/], ["extincteur", "Extincteur", "securite", /extincteur/], ["balisage", "Barrières et balisage", "securite", /balisage|barriere|panneau de chantier|\bcones?\b/]]]];
const CU_TOUT = CU_LISTE.flatMap(g => g[1]), CU_OK = '<path d="m5 12.500 4.500 4.500L19 7.500"/>', CU_ICO = '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.500h6V4M8.500 12l2.500 2.500 4.500-5"/>';
let cuVu = false, cuFiltre = null, cuNeufs = [];   // écran ouvert, filtre, matériels ajoutés d'un geste pendant ce check-up

/* ---------- Ce qui est déjà suivi ---------- */
const cuFam = x => x[2].split("*")[0];
function cuTrouve([code, , , oui, non]) {
    const va = n => { const t = normalizeForMatch(n); return oui.test(t) && !(non && non.test(t)); };
    return { m: mtD.materiels.filter(m => va(m.nom)), s: skD ? skD.articles.filter(a => va(a.designation)).sort((a, b) => b.quantite - a.quantite) : [], non: (mtD.non_concernes || []).includes(code) };
}
function cuEtats() { return CU_TOUT.map(x => { const t = cuTrouve(x); return Object.assign(t, { x, k: t.m.length || t.s.length && t.s[0].quantite > 0 ? "ok" : t.non ? "non" : "manque" }); }); }
function cuDetail(e) {
    if (e.k !== "ok") return e.k === "non" ? "Pas concerné" : e.s.length ? "Rupture de stock" : "Manquant";
    if (!e.m.length) return e.s.length > 1 ? "En stock : " + ckS(e.s.filter(a => a.quantite > 0).length, "article") : "En stock : " + skQ(e.s[0].quantite, e.s[0].unite);
    const echu = e.m.some(m => m.controle === "echu"), u = e.m[0].unite, l = e.m.filter(m => m.unite === u), n = l.reduce((s, m) => s + m.quantite, 0), d = l.reduce((s, m) => s + m.disponible, 0), sorti = Math.round((n - d) * 1000) / 1000;
    return (u === "u" ? ckS(n, "pièce") : skQ(n, u)) + (sorti ? sorti === n ? " • tout est sorti" : " • " + Number(sorti).toLocaleString("fr-FR") + (u === "u" ? "" : " " + u) + (sorti > 1 ? " sortis" : " sorti") : "") + (echu ? " • contrôle dépassé" : "");
}

/* ---------- Bannière de l'écran Matériel ---------- */
function cuBanniere() {
    const E = cuEtats(), n = E.filter(e => e.k === "manque").length, ok = E.filter(e => e.k === "ok").length, sur = Math.max(1, ok + n);
    return '<button type="button" class="sk-c cu-ban ' + (n ? "crit" : "ok") + '" onclick="cuOuvrir()">' + urIco(CU_ICO, 28) + '<span><b>Check-up matériel indispensable</b><small>' + (n ? '<em>' + n + (n > 1 ? " manquants" : " manquant") + '</em> sur ' + sur : "Rien ne manque") + '</small></span>' + urIco('<path d="m9.500 6 6 6-6 6"/>', 20) + '</button>';
}

/* ---------- Écran ---------- */
function cuOuvrir() { cuVu = true; cuFiltre = null; cuNeufs = []; window.scrollTo({ top: 0 }); cuRendre(); }
function cuFermer() { cuVu = false; window.scrollTo({ top: 0 }); mtRendre(); }
function cuRendre() {
    const E = cuEtats(), nb = k => E.filter(e => e.k === k).length, ok = nb("ok"), n = nb("manque"), par = new Map(E.map(e => [e.x[0], e])), puce = (k, t, q, c) => '<button type="button" aria-pressed="' + (cuFiltre === k) + '" onclick="cuFiltre=' + (k ? "'" + k + "'" : "null") + ';cuRendre()">' + (c ? '<i class="' + c + '"></i>' : "") + t + " (" + q + ')</button>';
    const blocs = CU_LISTE.map(([titre, l]) => {
        const v = l.map(x => par.get(x[0])).filter(e => !cuFiltre || e.k === cuFiltre), m = l.filter(x => par.get(x[0]).k === "manque").length; if (!v.length) return "";
        return '<section class="po-carte cu-bloc"><h3>' + titre + (m ? '<em>' + m + (m > 1 ? " manquants" : " manquant") + '</em>' : '<em class="ok">Complet</em>') + '</h3>' + v.map(cuLigne).join("") + '</section>';
    }).join("");
    ckEl("sk-contenu").innerHTML = '<div class="po sk cu"><button type="button" class="cu-ret" onclick="cuFermer()">' + urIco('<path d="m14.500 6-6 6 6 6"/>', 18) + 'Matériel au Dépôt</button><div class="sk-tete"><div><h2>Check-up matériel</h2><p>Cochez ce que vous avez : il s\'ajoute à la liste</p></div></div>' +
        '<div class="po-carte cu-bilan"><div><b>' + ok + '</b><span>sur ' + (ok + n) + ' indispensables</span><em class="' + (n ? "" : "ok") + '">' + (n ? n + (n > 1 ? " manquants" : " manquant") : "Complet") + '</em></div><i><u style="width:' + ok / Math.max(1, ok + n) * 100 + '%"></u></i></div>' +
        '<div class="sk-puces" role="group" aria-label="Filtrer">' + puce(null, "Tout", E.length) + puce("manque", "Manquants", n, "crit") + puce("ok", "Présents", ok, "ok") + '</div>' + (blocs || '<div class="vide">' + (cuFiltre === "manque" ? "Rien ne manque." : "Aucun matériel présent pour le moment.") + '</div>') +
        (n ? '<button type="button" class="btn-primary cu-env" onclick="cuEnvoyer()">Envoyer la liste des manquants</button>' : "") + '<p class="hint-line">Liste de base à adapter à vos métiers : touchez « Pas concerné » pour ce que vous n\'utilisez pas. Elle ne remplace pas votre évaluation des risques.</p></div>';
}
function cuLigne(e) {
    const c = e.x[0], coche = e.k === "ok", f = e.k === "non" ? "cuConcerner('" + c + "',true)" : "cuCocher('" + c + "')";
    return '<div class="cu-l ' + e.k + '"><button type="button" class="cu-c" role="checkbox" aria-checked="' + coche + '" onclick="' + f + '"><i>' + (coche ? urIco(CU_OK, 18) : "") + '</i><span><b>' + e.x[1] + '</b><small>' + cuDetail(e) + '</small></span></button>' + (e.k === "manque" ? '<button type="button" class="cu-non" onclick="cuConcerner(\'' + c + '\',false)">Pas concerné</button>' : e.k === "non" ? '<button type="button" class="cu-non" onclick="' + f + '">Remettre</button>' : "") + '</div>';
}
function cuCocher(c) {
    const x = CU_TOUT.find(y => y[0] === c), t = cuTrouve(x), neuf = t.m.length === 1 && cuNeufs.includes(t.m[0].id) ? t.m[0] : null;
    if (neuf) { ckFaire(async () => { await mtApi("/" + neuf.id, "DELETE"); cuNeufs = cuNeufs.filter(i => i !== neuf.id); await mtCharger(); toast("Retiré : " + x[1]); }); return; }   // coché par erreur à l'instant
    if (t.m.length) { mtFiche(t.m[0].id); return; } if (t.s.length) { skFiche(t.s[0].id); return; }
    if (x[2].startsWith("stock")) { skEditer(null, { designation: x[5] || x[1], unite: x[2].slice(6) }); return; }
    if (x[2].includes("*")) { mtEditer(null, { nom: x[1], famille: cuFam(x), unite: x[2].split("*")[1] }); return; }
    ckFaire(async () => { const m = await mtApi("/", "POST", { nom: x[1], famille: cuFam(x), quantite: 1, unite: "u" }); cuNeufs.push(m.id); await mtCharger(); toast("Ajouté : " + x[1] + ", 1 pièce"); });
}
function cuConcerner(c, oui) {
    const l = (mtD.non_concernes || []).filter(x => x !== c).concat(oui ? [] : [c]);
    ckFaire(async () => { const d = await mtApi("/checkup", "PUT", { non_concernes: l }); mtD.non_concernes = d.non_concernes; cuRendre(); if (!oui) toast("Retiré de votre check-up"); });
}
function cuEnvoyer() {
    const E = new Map(cuEtats().map(e => [e.x[0], e])), t = "Matériel manquant :\n" + CU_LISTE.map(([g, l]) => { const m = l.filter(x => E.get(x[0]).k === "manque"); return m.length ? "\n" + g + "\n" + m.map(x => "- " + x[1]).join("\n") : ""; }).filter(Boolean).join("\n");
    ckFaire(async () => {
        if (navigator.share) { try { await navigator.share({ text: t }); } catch (e) { if (e.name !== "AbortError") throw new Error("Le partage n'a pas pu s'ouvrir."); } }
        else { try { await navigator.clipboard.writeText(t); } catch (e) { throw new Error("La liste n'a pas pu être copiée."); } toast("Liste copiée : collez-la où vous voulez"); }
    });
}
