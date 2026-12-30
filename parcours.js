/* Parcours terrain : sur téléphone, la fiche client s'ouvre en cartes, une seule à l'écran (Client, Travaux, Devis IA).
   Mêmes données et mêmes enregistrements que la fiche (fcD, fiche-client.js) et l'onglet « Travaux » (tvD, demandes.js) : rien n'est calculé ici.
   La fiche complète (rendez-vous, dates, documents, impression, suppression) reste à un toucher. Sur ordinateur, rien ne change. */
let pc = null;
const pcEtroit = window.matchMedia("(max-width: 767px)"), pcCalme = window.matchMedia("(prefers-reduced-motion: reduce)");
const pcOuvert = () => ckEl("client-modal").classList.contains("open"), pcActif = () => !!pc && pc.cid === currentClientId && pcOuvert();
const PC_BIEN = [["Maison", "preq:MAISON INDIV."], ["Appart.", "preq:APPARTEMENT"], ["Local pro", "preq:LOCAL PROFESSIONNEL"]];
const PC_ICO = { isolation: '<path d="M4 4h4v16H4zM12 4c4 2 4 4 0 6s-4 4 0 6 4 3 0 4M18 4v16"/>', menuiseries_ext: '<path d="M5 3h14v18H5zM12 3v18M5 12h14"/>', electricite: '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>', maconnerie: '<path d="M3 5h18v14H3zM3 12h18M9 5v7M15 12v7"/>', plomberie: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11"/>', peinture: '<path d="M4 4h13v5H4zM17 6h3v6h-9v3M9.500 15h3v6h-3z"/>', autre: '<path d="M12 5v14M5 12h14"/>' };
const PC_MICRO = '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>', PC_SUITE = '<path d="m9.500 6 6 6-6 6"/>';

/* ---------- Ouverture et fermeture ---------- */
const pcOuvrirFiche = openClientModal, pcFermerFiche = closeClientModal, pcPoserStatut = setStatut;
openClientModal = function (id) { if (pcEtroit.matches) pcOuvrir(id); else { pcFin(); pcOuvrirFiche(id); } };
closeClientModal = function () { pcFin(); pcFermerFiche(); };
setStatut = async function (id, statut) { const ok = await pcPoserStatut(id, statut); if (pcActif()) await pcRafraichir(); return ok; };
function pcFin() { if (!pc) return; clearTimeout(pc.t); if (pc.rec) try { pc.rec.abort(); } catch (e) {} pc = null; ckEl("client-modal").classList.remove("pc"); const z = ckEl("pc"); if (z) z.innerHTML = ""; }
function pcOuvrir(id) {
    pcFin(); tvFermer(); fcFermer(); currentClientId = id;
    const m = ckEl("client-modal"), c = cachedClients.find(x => x.id === id); let z = ckEl("pc"), carte = null;
    if (!z) { z = document.createElement("div"); z.id = "pc"; m.querySelector(".modal-sheet").appendChild(z); z.addEventListener("touchstart", pcDoigt, { passive: true }); z.addEventListener("touchend", pcGlisse, { passive: true }); }
    try { carte = sessionStorage.getItem("pc:" + id); } catch (e) {}
    pc = { cid: id, nom: c ? c.nom : "Client", carte: carte || "client", nouveau: false, demande: null };
    ckEl("client-modal-titre").textContent = pc.nom; ckEl("client-modal-status").textContent = ""; m.classList.add("pc", "open"); pcRendre(); pcCharger();
}
async function pcCharger() {
    const p = pc; p.erreur = ""; pcRendre();
    try {
        const [, t, l] = await Promise.all([fcCharger(p.cid), tvLire(p.cid), dmApi("/")]); if (pc !== p) return;
        if (!fcD) throw new Error(ckEl("client-modal-content").textContent || "Fiche indisponible.");
        tvD = t; dmD = l; dmBadge(); p.demande = pcRetrouver(p.cid, l.demandes);
        if (p.demande && p.demande.devis_brouillon_id && !pcDevis()) { p.demande = null; await pcRafraichir(); if (pc !== p) return; p.demande = pcRetrouver(p.cid, l.demandes); if (!pcDevis()) p.demande = null; }   // analyse finie pendant le chargement
        if (pcEnCours()) pcSuivre(p);
    } catch (e) { if (pc !== p) return; p.erreur = e.message; }
    if (!p.erreur && !pcCartes().includes(p.carte)) p.carte = "client";
    pcRendre();
}
function pcComplete() { pcFin(); tvOnglet("fiche"); }          // les saisies en cours partent d'abord : fcCharger les attend
function pcRevenir() { const id = currentClientId; if (id) pcOuvrir(id); }
/* Quitter le parcours pour un autre écran : chaque fenêtre retire sa page de l'historique, il faut l'attendre */
async function pcQuitter(suite) {
    const attendre = f => { const pop = new Promise(ok => { window.addEventListener("popstate", ok, { once: true }); setTimeout(ok, 500); }); f(); return pop; };
    await attendre(closeClientModal); const l = ckEl("clients-sheet"); if (l && l.classList.contains("open")) await attendre(clientsFermer);
    suite();
}
ckEl("nav-bottom").addEventListener("click", e => { const b = e.target.closest("button"); if (!b || !pcActif()) return; e.preventDefault(); e.stopPropagation(); pcQuitter(() => b.click()); }, true);
(() => { const b = document.createElement("button"); b.type = "button"; b.className = "tab-btn pc-lien"; b.textContent = "Étapes"; b.onclick = pcRevenir; ckEl("client-onglets").appendChild(b); })();

/* ---------- Ce que dit la fiche ---------- */
const pcK = c => fcD.k.has(c), pcVal = k => (fcD.v[k] || "").trim(), pcInter = () => !!(tvD && tvD.inter);
const pcMeme = () => pcK("chantier:OUI") || (!pcK("chantier:NON") && !pcVal("chantier:VILLE"));
const pcLieu = () => { const a = pcMeme() ? [FC_ADR, "coord:C.P.", "coord:VILLE"] : ["chantier:ADRESSE DU CHANTIER", "chantier:C.P.", "chantier:VILLE"]; return { t: [pcVal(a[0]), (pcVal(a[1]) + " " + pcVal(a[2])).trim()].filter(Boolean).join(", "), ok: /^\d{5}$/.test(pcVal(a[1])) && !!pcVal(a[2]) }; };
const pcNom = () => fcClient(fcD).nom || pc.nom, pcLots = () => tvD.lots.map((l, i) => Object.assign({ i }, l)).filter(l => l.on);
const pcCartes = () => ["client"].concat(pcInter() ? [] : ["chantier", "bien"].concat(pcK("preq:APPARTEMENT") ? ["acces"] : []), "travaux", tvD ? pcLots().map(l => "lot:" + l.i) : [], "devis");
const pcEtape = c => c === "devis" ? 2 : c === "travaux" || c.startsWith("lot:") ? 1 : 0;
const pcTitre = c => c.startsWith("lot:") ? tvD.lots[+c.slice(4)].nom : { client: "Qui est le client ?", chantier: "Le chantier", bien: "Le logement", acces: "L'accès", travaux: pcInter() ? "Quel est le problème ?" : "Quels travaux ?" }[c];
const pcFait = () => { const l = pcLots(); return [!!pcNom() && pcLieu().ok, l.length > 0 && l.every(x => x.note.trim()), !!pcDevis()]; };
const pcVivants = () => (fcD.d.devis || []).filter(d => d.statut !== "ANNULEE" && d.statut !== "REFUSE");
/* Le devis à suivre : celui qui vient d'être créé, sinon le dernier du client */
function pcDevis() {
    if (pc.nouveau) return null; const l = (fcD.d.devis || []), id = pc.demande && pc.demande.devis_brouillon_id;
    return id ? l.find(d => d.id_devis === id) || null : pc.demande ? null : pcVivants().slice(-1)[0] || null;
}

/* À la réouverture : l'analyse en cours ou manquée, sinon celle du devis affiché (lignes à chiffrer, questions au client).
   Elle se reconnaît à son devis, à son numéro gardé sur l'appareil, ou au même client avec les mêmes lots. */
function pcRetrouver(cid, l) {
    const devis = pcVivants(), id = lsGet("pc-dem:" + cid), c = cachedClients.find(x => x.id === cid) || {}, lots = t => t.map(x => [x.lot, x.nom, x.note].join("|")).sort().join("#"), saisie = lots(tvCorps(tvD).travaux);
    const meme = d => d.profil_client === "client" && d.nom === (c.nom || "").slice(0, 80) && d.telephone === (c.telephone || "").slice(0, 20) && d.email === (c.email || "") && lots(d.travaux) === saisie;
    const a = l.filter(d => d.statut !== "archive" && (d.id === id || (d.devis_brouillon_id ? devis.some(v => v.id_devis === d.devis_brouillon_id) : meme(d)))).sort((x, y) => y.created_at.localeCompare(x.created_at));
    const n = a[0], der = devis.slice(-1)[0], sien = der && a.find(d => d.devis_brouillon_id === der.id_devis);
    if (n && (dmEnCours(n) || (n.analyse_statut === "erreur" && !n.devis_brouillon_id && (!der || sien)))) return n;
    return sien || (n && n.id === id && n.devis_brouillon_id && !(fcD.d.devis || []).some(v => v.id_devis === n.devis_brouillon_id) ? n : null);
}

/* ---------- Déplacements : la carte sort d'un côté, la suivante entre de l'autre ---------- */
function pcAller(c) {
    if (!pcActif() || c === pc.carte) return; const p = pc, l = pcCartes(), sens = l.indexOf(c) >= l.indexOf(p.carte) ? 1 : -1, m = p.mouv = (p.mouv || 0) + 1, z = ckEl("pc-carte");
    if (p.rec) try { p.rec.abort(); } catch (e) {} if (tvRec) try { tvRec.abort(); } catch (e) {} p.annul = null;
    const poser = () => { p.carte = c; try { sessionStorage.setItem("pc:" + p.cid, c); } catch (e) {} pcRendre(); const h = ckEl("pc-titre"); if (h) h.focus({ preventScroll: true }); };
    if (!z || !z.animate || pcCalme.matches) { poser(); return; }
    z.animate([{ transform: "none", opacity: 1 }, { transform: "translateX(" + -60 * sens + "%)", opacity: 0 }], { duration: 130, easing: "ease-in", fill: "forwards" });
    setTimeout(() => { if (pc !== p || p.mouv !== m) return; poser(); const n = ckEl("pc-carte"); if (n) n.animate([{ transform: "translateX(" + 100 * sens + "%)", opacity: .4 }, { transform: "none", opacity: 1 }], { duration: 270, easing: "cubic-bezier(.2,.8,.2,1)" }); }, 130);
}
function pcPas(k) { const l = pcCartes(), c = l[l.indexOf(pc.carte) + k]; if (c) pcAller(c); }
let pcX = null;
function pcDoigt(e) { const t = e.touches[0]; pcX = e.touches.length > 1 || e.target.closest("input, .tv-ph") || !e.target.closest("#pc-zone") ? null : [t.clientX, t.clientY]; }
function pcGlisse(e) { if (!pcX || !fcD || !tvD) return; const t = e.changedTouches[0], x = t.clientX - pcX[0], y = t.clientY - pcX[1]; pcX = null; if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) pcPas(x < 0 ? 1 : -1); }

/* ---------- Écran ---------- */
function pcRendre() {
    const z = ckEl("pc"); if (!pc || !z) return;
    const tete = '<div class="pc-hd"><div><b id="pc-nom">' + tEsc(fcD ? pcNom() : pc.nom) + '</b><small id="pc-etat" role="status"></small></div><button type="button" class="pc-l" onclick="pcComplete()">Fiche complète</button><button type="button" class="pc-x" aria-label="Fermer" onclick="closeClientModal()">' + urIco('<path d="M6 6l12 12M18 6 6 18"/>', 24) + '</button></div>';
    if (pc.erreur) { z.innerHTML = tete + '<div id="pc-zone"><div id="pc-carte"><h2>Fiche non chargée</h2><p>' + tEsc(pc.erreur) + '</p></div></div><div class="pc-bar"><button type="button" class="pc-go" onclick="pcCharger()">Réessayer</button></div>'; return; }
    if (!fcD || !tvD) { z.innerHTML = tete + '<div id="pc-zone"><div id="pc-carte"><p>Chargement…</p></div></div>'; return; }
    const l = pcCartes(); if (!l.includes(pc.carte)) pc.carte = pc.carte.startsWith("lot:") ? "travaux" : "client";
    const c = pc.carte, i = l.indexOf(c), e = pcEtape(c), miennes = l.filter(x => pcEtape(x) === e), foc = document.activeElement && z.contains(document.activeElement) ? document.activeElement.id : "", h = pcContenu(c), a = pcAction(c);
    z.innerHTML = tete + '<nav class="pc-st" aria-label="Étapes"></nav><div id="pc-zone"><div id="pc-carte"><div class="pc-tt"><h2 id="pc-titre" tabindex="-1">' + tEsc(h.titre || pcTitre(c)) + '</h2><span>' + (miennes.length > 1 ? miennes.indexOf(c) + 1 + " sur " + miennes.length : "") + '</span></div>' + h.html + (c === "devis" ? "" : '<p class="pc-fin">Ensuite : ' + tEsc(l[i + 1] === "devis" ? "Devis IA" : pcTitre(l[i + 1])) + '</p>') + '</div></div>' +
        '<div class="pc-bar">' + (i ? '<button type="button" class="pc-re" id="pc-re" aria-label="Carte précédente" onclick="pcPas(-1)">' + urIco('<path d="M19 12H5M11 6l-6 6 6 6"/>', 24) + '</button>' : "") + '<button type="button" class="pc-go" id="pc-go"' + (a.f ? ' onclick="' + a.f + '"' : " disabled") + '>' + a.t + '</button></div>';
    pcMaj(); if (foc && ckEl(foc)) ckEl(foc).focus({ preventScroll: true });
}
/* Sans redessiner la carte en cours de saisie : étapes, nom et rappel de quantité */
function pcMaj() {
    if (!pcActif() || !fcD || !tvD) return; const z = ckEl("pc").querySelector(".pc-st"); if (!z) return;
    const l = pcCartes(), e = pcEtape(pc.carte), miennes = l.filter(x => pcEtape(x) === e), f = pcFait();
    z.innerHTML = [["Client", "client"], ["Travaux", "travaux"], ["Devis IA", "devis"]].map(([t, c], n) => { const ici = n === e, ok = f[n]; return '<button type="button" class="' + (ok && !ici ? "ok" : "") + '"' + (ici ? ' aria-current="step"' : "") + ' aria-label="Étape ' + (n + 1) + " : " + t + (ok ? ", complète" : "") + '" style="--p:' + (ici ? Math.round(100 * (miennes.indexOf(pc.carte) + 1) / miennes.length) : ok ? 100 : 0) + '%" onclick="pcAller(\'' + c + '\')"><i aria-hidden="true">' + (ok && !ici ? "✓" : n + 1) + '</i>' + t + '</button>'; }).join("");
    ckEl("pc-nom").textContent = pcNom();
    const q = ckEl("pc-qte"), x = pc.carte.startsWith("lot:") && tvD.lots[+pc.carte.slice(4)]; if (q && x) { const ok = /\d/.test(x.note); q.className = ok ? "ok" : "man"; q.textContent = ok ? "Quantité notée : le lot pourra être chiffré." : "Ajoutez une quantité (m², nombre…), sinon le lot restera à chiffrer."; }
}
const pcEcrit = z => { fcVal(z); pcMaj(); };
function pcV(l, k, o) { o = o || {}; const v = k === "nom" ? fcD.nom : k === "siret" ? fcD.siret : fcD.v[k] || ""; return '<label class="pc-f' + (o.x2 ? " x2" : "") + '">' + l + '<input id="pc-' + (o.id || k.replace(/[^a-z]/gi, "")) + '" data-k="' + tEsc(k) + '" type="' + (o.t || "text") + '" maxlength="' + (o.max || 120) + '"' + (o.m ? ' inputmode="' + o.m + '"' : "") + ' autocomplete="off" value="' + tEsc(v) + '" oninput="pcEcrit(this)"></label>'; }
const pcR = (...a) => '<div class="pc-r">' + a.join("") + '</div>';
const pcB = (id, t, on, f) => '<button type="button" class="pc-ch" id="pc-' + id + '" aria-pressed="' + !!on + '" onclick="' + f + '">' + t + '</button>';
const pcCoche = (c, g) => 'fcCocher({dataset:{c:\'' + c.replace(/'/g, "\\'") + '\',g:\'' + g + '\'}})';
const pcLigne = (t, s, f, cls) => '<button type="button" class="pc-li ' + (cls || "") + '" onclick="' + f + '"><span><b>' + tEsc(t) + '</b><small>' + tEsc(s) + '</small></span>' + urIco(PC_SUITE, 20) + '</button>';

function pcContenu(c) {
    const pro = estPro(fcD.type), bien = PC_BIEN.map(b => b[1]).join("|");
    if (c === "client") {
        const inter = pcInter(), tx = dmD && dmD.tarifs ? ", " + dmTx(dmD.tarifs.taux_intervention_ht) + " € HT/h" : "", tel = pcVal(FC_TEL);
        return { html: '<button type="button" class="pc-sw" id="pc-urg" role="switch" aria-checked="' + inter + '" onclick="pcUrgence()"><span>Intervention rapide<small>Droit à l\'essentiel' + tx + '</small></span><i aria-hidden="true"></i></button>' +
            (inter ? "" : '<div class="pc-g2" role="group" aria-label="Type de client">' + Object.entries(TYPES_CLIENT).map(([k, t]) => pcB("t-" + k, t, fcD.type === k, "fcType('" + k + "')")).join("") + '</div>') +
            (pro ? pcV(fcD.type === "public" ? "Nom de l'organisme" : "Raison sociale", "nom", { id: "raison" }) : pcR(pcV("Prénom", "coord:PRÉNOM"), pcV("Nom", "coord:NOM", { id: "nomcli" }))) +
            '<div class="pc-r pc-tel">' + pcV("Téléphone", FC_TEL, { t: "tel", max: 20, id: "tel" }) + (tel ? '<a href="tel:' + tEsc(tel.replace(/[^\d+]/g, "")) + '">Appeler</a>' : "") + '</div>' + (inter ? pcAdresse("coord", FC_ADR) : pro ? pcV("SIRET", "siret", { m: "numeric", max: 20 }) : "") };
    }
    if (c === "chantier") { const m = pcMeme(), g = "chantier:OUI|chantier:NON"; return { html: '<b class="pc-s">Adresse du client</b>' + pcAdresse("coord", FC_ADR) + '<div class="pc-on" role="group" aria-label="Le chantier est à la même adresse"><span>Chantier à la même adresse ?</span>' + pcB("oui", "Oui", m, m ? "" : pcCoche("chantier:OUI", g)) + pcB("non", "Non", !m, m ? pcCoche("chantier:NON", g) : "") + '</div>' + (m ? "" : pcAdresse("chantier", "chantier:ADRESSE DU CHANTIER")) }; }
    if (c === "bien") {
        const loc = pcK("preq:LOCAL PROFESSIONNEL"), g = "preq:tva=OUI|preq:tva=NON", oui = pcK("preq:tva=OUI"), non = pcK("preq:tva=NON");
        return { html: '<span class="pc-q">Type de bien</span><div class="pc-g3" role="group" aria-label="Type de bien">' + PC_BIEN.map((b, i) => pcB("b" + i, b[0], pcK(b[1]), pcCoche(b[1], bien))).join("") + '</div>' + (loc ? "" : '<div class="pc-on" role="group" aria-label="Logement de plus de 2 ans"><span>Logement de plus de 2 ans ?</span>' + pcB("aoui", "Oui", oui, pcCoche("preq:tva=OUI", g)) + pcB("anon", "Non", non, pcCoche("preq:tva=NON", g)) + '</div>') +
            pcV("Surface (m²)", "chantier:SURFACE (m²)", { m: "decimal", max: 12 }) + '<p>' + (loc || non ? "TVA à 20 %." : oui ? "TVA réduite : 10 %, ou 5,5 % pour les économies d'énergie, sous conditions." : "TVA réduite à confirmer : indiquez si le logement a plus de 2 ans.") + '</p>' };
    }
    if (c === "acces") return { html: '<p>Demandé seulement pour un appartement.</p>' + pcR(pcV("Étage", "coord:ÉTAGE", { max: 20, id: "etage" }), pcV("Porte", "coord:PORTE", { max: 20 })) + pcV("Digicode", "coord:DIGICODE", { max: 20 }) };
    if (c === "travaux") return { html: (pc.annul ? '<div class="pc-dit"><span>« ' + tEsc(pc.annul.dit) + ' »</span><button type="button" onclick="pcAnnuler()">Annuler</button></div>' : '<p>Touchez les lots concernés, ou dictez tout d\'un coup.</p>') + '<div class="pc-g2 pc-tuiles">' + tvD.lots.map((l, i) => '<button type="button" class="pc-tu" id="pc-lot' + i + '" aria-pressed="' + l.on + '" onclick="tvBasculer(' + i + ',' + !l.on + ')">' + urIco(PC_ICO[l.lot] || PC_ICO.autre, 24) + '<span>' + tEsc(l.nom) + '</span></button>').join("") +
        '<button type="button" class="pc-tu" id="pc-plus" onclick="pcAutre()">' + urIco(PC_ICO.autre, 24) + '<span>Autre lot</span></button><button type="button" class="pc-tu pc-dic' + (pc.rec ? " ecoute" : "") + '" id="pc-dic" onclick="pcDicter()">' + urIco(PC_MICRO, 24) + '<span>' + (pc.rec ? "J'écoute… Terminer" : "Tout dicter") + '</span></button></div>' };
    if (c.startsWith("lot:")) {
        const i = +c.slice(4), l = tvD.lots[i];
        return { html: '<label class="pc-f" for="tv-i' + i + '">L\'essentiel, avec la quantité</label><span class="tv-s"><input id="tv-i' + i + '" maxlength="120" autocomplete="off" placeholder="' + tEsc(l.ex) + '" value="' + tEsc(l.note) + '" oninput="tvNote(' + i + ',this.value)"><button type="button" id="tv-m' + i + '" aria-label="Dicter : ' + tEsc(l.nom) + '" onclick="tvDicter(' + i + ')">' + TV_MIC + '</button></span><small id="pc-qte"></small>' + tvPhotos(l, i) + '<button type="button" class="pc-l pc-ret" onclick="pcRetirer(' + i + ')">Retirer ce lot</button>' };
    }
    return pcDevisCarte();
}
const pcAdresse = (p, k) => pcV("Rue", k, { id: p + "-rue" }) + pcR(pcV("Code postal", p + ":C.P.", { m: "numeric", max: 5, id: p + "-cp" }), pcV("Ville", p + ":VILLE", { x2: 1, id: p + "-ville" }));
function pcUrgence() { const on = !pcInter(); fcD.inter = on; tvUrgence(on); }
function pcRetirer(i) { pc.carte = "travaux"; tvBasculer(i, false); }
function pcAutre() {
    ckModal("Autre lot", '<div class="ck-champs"><label>Nom du lot<input id="tv-nom" maxlength="40" placeholder="Toiture, terrassement…"></label></div>', '<button type="button" class="btn-primary" onclick="pcAutreOk()">Ajouter</button>'); ckEl("tv-nom").focus();
}
function pcAutreOk() { const nom = ckEl("tv-nom").value.trim(); if (!nom) { ckEl("tv-nom").focus(); return; } tvAjouterOk(); ckFermer(); }

/* ---------- Tout dicter : chaque morceau de phrase va au lot dont il parle, mot pour mot ---------- */
const PC_MOTS = [["isolation", /isol|laine|\bite\b|combles|placo|doublage/], ["menuiseries_ext", /fenetre|menuiser|porte|volet|velux|vitr|baie/], ["electricite", /electri|prise|tableau|\bvmc\b|interrupteur|luminaire|eclairage|cable/], ["maconnerie", /macon|\bmurs? porteur|ouverture|dalle|beton|parpaing|gros oeuvre|cloison|demoli|fondation/], ["plomberie", /plomb|douche|lavabo|evier|\bwc\b|toilette|salle de bain|chauff|radiateur|chaudiere|robinet|fuite|baignoire/], ["peinture", /pein|enduit|papier peint|plafond|\bmurs?\b|lasure/]];
function pcRepartir(texte) {
    const net = t => t.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, ""), out = []; let suite = "";
    texte.split(/\s*(?:[.;,](?!\d)|\bpuis\b|\bensuite\b|\bet\b)\s*/i).filter(Boolean).forEach(m => {
        const t = net(m), x = PC_MOTS.find(([, r]) => r.test(t));
        if (x) { const d = out.find(o => o.lot === x[0]); m = (suite ? suite + ", " : "") + m; suite = ""; if (d) d.note += ", " + m; else out.push({ lot: x[0], note: m }); out.dernier = x[0]; }
        else if (out.dernier) out.find(o => o.lot === out.dernier).note += ", " + m; else suite = (suite ? suite + ", " : "") + m;
    });
    return out;
}
function pcDicter() {
    const p = pc, SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (p.rec) { try { p.rec.stop(); } catch (e) {} return; }
    if (!SR) { toast("Dictée indisponible sur ce navigateur : utilisez Chrome."); return; }
    const r = p.rec = new SR(); let dit = ""; r.lang = "fr-FR"; r.continuous = false; r.interimResults = true;
    r.onresult = e => { dit = Array.from(e.results).map(x => x[0].transcript).join("").trim(); const s = ckEl("pc-dic"); if (s && dit) s.querySelector("span").textContent = dit.slice(-34); };
    r.onerror = e => { if (e.error === "not-allowed" || e.error === "service-not-allowed") toast("Micro refusé : autorisez-le dans le navigateur."); };
    r.onend = () => { if (p.rec === r) p.rec = null; if (pc !== p || p.carte !== "travaux" || !pcActif()) return; if (dit) pcPoserDictee(dit); else pcRendre(); };
    try { r.start(); } catch (e) { p.rec = null; } pcRendre();
}
function pcPoserDictee(dit) {
    dit = tvUnites(dit); const l = pcRepartir(dit); if (!l.length) { toast("Aucun lot reconnu : « " + dit.slice(0, 60) + " »"); pcRendre(); return; }
    pc.annul = { dit, lots: tvD.lots.map(x => Object.assign({}, x)) };
    l.forEach(o => { const x = tvD.lots.find(y => y.lot === o.lot), n = o.note.charAt(0).toUpperCase() + o.note.slice(1); x.on = true; x.note = (x.note.trim() ? x.note.trim() + ", " + o.note : n).slice(0, 120); });
    pcRendre(); tvPlusTard();
}
function pcAnnuler() { if (!pc.annul) return; tvD.lots = pc.annul.lots; pc.annul = null; pcRendre(); tvPlusTard(); }

/* ---------- Devis ---------- */
const PC_ST = { BROUILLON: ["Brouillon, à relire", ""], ENVOYE: ["Envoyé, accord attendu", "o"], SIGNE: ["Accepté par le client", "v"], FACTURE: ["Facture émise", "v"], PAYEE: ["Facture payée", "v"], RETARD: ["Facture en retard", "o"], EXPIRE: ["Devis expiré", "o"] };
const pcEnCours = () => !!pc.demande && dmEnCours(pc.demande), pcRate = () => !!pc.demande && !pcEnCours() && !pc.demande.devis_brouillon_id;
function pcDevisCarte() {
    if (!pc.nouveau && pcEnCours()) return { titre: "Analyse du dossier", html: '<p class="pc-att" role="status"><i aria-hidden="true"></i>Claude lit les travaux et prépare le brouillon. Comptez environ une minute.</p><p>Vous pouvez fermer la fiche : le brouillon vous attendra ici.</p>' };
    if (!pc.nouveau && pcRate()) return { titre: "L'analyse n'a pas abouti", html: '<p>Vos lots sont bien enregistrés. Vous pouvez relancer l\'analyse, ou créer le devis et le chiffrer vous-même.</p><button type="button" class="pc-ch" onclick="pcGenerer()">Relancer l\'analyse</button>' };
    const d = pcDevis(), q = pc.demande;
    if (d) {
        const st = PC_ST[d.statut] || [d.statut, ""], reste = q && d.statut === "BROUILLON" ? q.lignes_a_chiffrer : 0, verif = q && d.statut === "BROUILLON" ? q.lignes_a_verifier || 0 : 0, v = q && q.alertes_ia ? (q.alertes_ia.informations_manquantes || []).concat(q.alertes_ia.questions_client || []) : [];
        return { titre: (/FACTURE|PAYEE|RETARD/.test(d.statut) ? "Facture du devis " : "Devis ") + (d.numero_devis || ""), html: '<em class="pc-et ' + (reste || verif ? "o" : st[1]) + '">' + (reste ? reste + (reste > 1 ? " lignes" : " ligne") + " à chiffrer sur " + q.lignes_total + (verif ? ", " + verif + " prix à vérifier" : "") : verif ? verif + " prix à vérifier" : tEsc(st[0])) + '</em><div class="pc-tot"><span>Total TTC</span><b>' + eur(d.total_ttc) + '</b></div><p>' + tEsc(d.projet || d.reference || "") + '</p>' + (v.length ? '<b class="pc-s">À demander au client</b><ul>' + v.slice(0, 3).map(x => '<li>' + tEsc(x) + '</li>').join("") + '</ul>' : "") +
            (verif ? '<button type="button" class="pc-ch" onclick="pcPrixOk()">J\'ai vérifié les prix</button>' : "") + '<div class="pc-g2 pc-bas">' + (d.statut === "BROUILLON" ? '<button type="button" class="pc-ch" onclick="pcEnvoye()">Marquer envoyé</button>' : /ENVOYE|SIGNE|EXPIRE/.test(d.statut) ? '<button type="button" class="pc-ch" onclick="pcEditer()">Ouvrir le devis</button>' : "") + '<button type="button" class="pc-ch" onclick="pc.nouveau=true;pcRendre()">Nouveau devis</button></div>' };
    }
    const l = pcLots(), lieu = pcLieu(), sans = l.filter(x => !/\d/.test(x.note)).length;
    return { titre: "Prêt pour le devis ?", html: '<p>Vérifiez, puis lancez l\'analyse. Touchez une ligne pour la corriger.</p>' + pcLigne(pcNom(), pcInter() ? "Intervention rapide" : TYPES_CLIENT[fcD.type], "pcAller('client')") + pcLigne(lieu.t || "Adresse à compléter", lieu.ok ? "Adresse du chantier" : "Code postal et ville manquants", "pcAller('" + (pcInter() ? "client" : "chantier") + "')", lieu.ok ? "" : "man") +
        pcLigne(l.length ? l.length + (l.length > 1 ? " lots" : " lot") + " : " + l.map(x => x.nom).join(", ") : "Aucun lot choisi", !l.length ? "Choisissez au moins un lot" : sans ? sans + (sans > 1 ? " lots sans quantité" : " lot sans quantité") : "Quantités notées", "pcAller('travaux')", l.length && !sans ? "" : "man") +
        '<div class="pc-tva" role="group" aria-label="TVA du devis"><span class="pc-q">TVA du devis</span><div>' + [null, 5.5, 10, 20].map(t => pcB("tva" + (t || 0), t ? dmTx(t).replace(",50", ",5") + " %" : "Auto", tvD.tva === t, "tvTva(" + t + ")")).join("") + '</div></div>' };
}
function pcAction(c) {
    if (c !== "devis") return { t: "Continuer →", f: c === "travaux" && !pcLots().length ? "toast('Activez au moins un lot.')" : "pcPas(1)" };
    if (!pc.nouveau && pcEnCours()) return { t: "Analyse en cours…" }; if (!pc.nouveau && pcRate()) return { t: "Créer le devis", f: "pcEditer()" };
    const d = pcDevis(); if (!d) return pcLots().length ? { t: "Générer le devis IA", f: "pcGenerer()" } : { t: "Choisir les travaux →", f: "pcAller('travaux')" };
    if (d.statut === "BROUILLON") return { t: "Relire le devis →", f: "pcEditer()" }; if (d.statut === "ENVOYE") return { t: "Faire signer le client", f: "pcSigner()" };
    if (d.statut === "SIGNE") return { t: "Émettre la facture", f: "pcFacturer()" }; if (/FACTURE|PAYEE|RETARD/.test(d.statut)) return { t: "Voir la facture", f: "telechargerPdfDevis('" + d.id_devis + "',true)" };
    return { t: "Ouvrir le devis", f: "pcEditer()" };
}
const pcGenerer = () => formuleOk("pro", "Le devis IA") && dmFaire(async () => {
    const p = pc, d = tvD, corps = tvCorps(d); if (!corps.travaux.length) { toast("Activez au moins un lot."); return; }
    clearTimeout(tvT); tvT = null; if (fcT) fcEnvoyer(); const b = ckEl("pc-go"); b.disabled = true; b.textContent = "Envoi…";
    try { await Promise.all([tvFile, fcFile]); const r = await dmApi("/client/" + d.cid + "/generer", "POST", corps); lsSet("pc-dem:" + d.cid, r.id); if (pc !== p) return; p.demande = r; p.nouveau = false; if (dmEnCours(r)) pcSuivre(p); else { await pcRafraichir(); if (r.devis_brouillon_id) toast("Ces travaux ont déjà leur devis : le voici"); } dmCharger().catch(() => {}); }
    finally { if (pc === p) pcRendre(); }
});
function pcSuivre(p) {
    clearTimeout(p.t); p.t = setTimeout(async () => {
        if (pc !== p || !pcActif()) return;
        if (!document.hidden) try { const l = await dmApi("/"); if (pc !== p) return; dmD = l; dmBadge(); const n = l.demandes.find(x => x.id === p.demande.id); if (n && !dmEnCours(n)) { p.demande = n; await pcRafraichir(); return; } } catch (e) {}
        if (pc === p) pcSuivre(p);
    }, 5000);
}
/* Le statut et le total viennent toujours du serveur */
async function pcRafraichir() { const p = pc, f = fcD; try { const d = await fcApi(p.cid + "/detail"); if (pc !== p || fcD !== f) return; ["devis", "nombre_projets", "nombre_devis", "ca_total"].forEach(k => { f.d[k] = d[k]; }); } catch (e) { toast(e.message); } if (pc === p) pcRendre(); }
function pcEditer() { const d = !pc.nouveau && pcDevis(), q = pc.demande; pcQuitter(() => { if (d) { showView("devis"); chargerDevisPourModification(d.id_devis); } else if (q) dmDevis(q.id); }); }
const pcPrixOk = () => dmFaire(async () => { const p = pc, r = await dmPrixVerifies(p.demande.id); if (r && pc === p) { p.demande = r; await pcRafraichir(); } });
const pcEnvoye = () => { const d = pcDevis(), n = pc.demande ? pc.demande.lignes_a_chiffrer : 0, k = pc.demande ? pc.demande.lignes_a_verifier || 0 : 0; if (d && window.confirm((k ? "Attention : " + k + " prix restent à vérifier dans ce devis.\n\n" : "") + (n ? "Attention : " + n + (n > 1 ? " lignes restent" : " ligne reste") + " à chiffrer dans ce devis.\n\n" : "") + "Le devis " + (d.numero_devis || "") + " a bien été envoyé au client ? Son statut passera à « Envoyé ».")) setStatut(d.id_devis, "ENVOYE"); };
async function pcSigner() { const d = pcDevis(), la = () => dashDetails && dashDetails.devis.some(x => x.id_devis === d.id_devis); if (!la()) await loadDashboard(); if (la()) openSign(d.id_devis); else toast("Devis introuvable : actualisez la liste."); }
function pcFacturer() { const d = pcDevis(); ouvrirFacturation(d.id_devis, d.numero_devis, () => { if (pcActif()) pcRafraichir(); }); }
