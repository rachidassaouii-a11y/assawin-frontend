/* « Optimiser au budget » : cherche comment tenir le budget du client sans toucher aux lignes verrouillées ni aux déboursés secs.
   A. gammes des articles catalogue (Premium → Standard → Éco) ; B. écart restant réparti au prorata sur les lignes déverrouillées ;
   C. si le seuil de marge bloque, postes de finition à proposer en option. Rien ne change dans le devis avant « Appliquer ». */
const OB_SEUIL = 0.2;            // marge brute minimale, la même que le contrôle du serveur
const OB_GAMMES = ["premium", "standard", "eco"];
const OB_POSTES = [
    ["Peinture", /peinture|papier peint|enduit de lissage|ratissage/, /peinture/, /sol|menuiserie|revetement/],
    ["Revêtements de sols et murs", /carrelage|parquet|stratifi|moquette|vinyle|\blvt\b|faience|tomette|beton cire|pierre naturelle|carreaux de ciment|revetement de sol|ragreage|plinthe/, /^lot\s*\d*\W*(revetements?|sols?|carrelage)\b/, /peinture|menuiserie/],
    ["Aménagements extérieurs", /\bterrasses?\b|carport|cloture|portail|gazon|paysag|enrobe|pergola/, /amenagements? exterieur|carport|espaces verts/, /^$/]];
const OB_JAMAIS = /depose|demolition|evacuation|curage|assainissement|raccordement|reseau/;   // jamais proposé en option : indispensable au chantier
let obBase = "ttc", obEtat = null;

function obBaseChoisir(b) { obBase = b; document.querySelectorAll("#budget-base button").forEach(x => { x.classList.toggle("on", x.dataset.b === b); x.setAttribute("aria-pressed", x.dataset.b === b); }); }
function obPoste(des, lot) {
    const d = normalizeForMatch(des), l = normalizeForMatch(lot); if (OB_JAMAIS.test(d)) return null;
    const p = OB_POSTES.find(x => x[1].test(d.slice(0, 80))) || OB_POSTES.find(x => x[2].test(l) && !x[3].test(l)); return p ? p[0] : null;
}
function obLire() {
    return Array.from(document.querySelectorAll("#lignes-container .ligne-block")).map(b => {
        const v = f => b.querySelector('[data-field="' + f + '"]').value, inverse = b.dataset.mode === "inverse", pu = round2(prixUnitaireLigne(b)), des = v("designation"), lot = lotDuBloc(b);
        const nom = normalizeForMatch(des).replace(/^fourniture et pose (de |d'|du )?/, ""), cat = b.dataset.split ? null : CATALOGUE_REVETEMENTS_2026[b.dataset.catalogue !== undefined ? +b.dataset.catalogue : CATALOGUE_REVETEMENTS_2026.findIndex(a => nom.startsWith(normalizeForMatch(a.designation)))] || null;
        const g = cat ? OB_GAMMES.find(k => cat.prix_gammes[k] === pu) : null;   // un prix hors catalogue n'a pas de gamme : l'étape A ne le concerne pas
        return { id: +b.id.replace("ligne-", ""), des: des || "(sans nom)", lot, unite: v("unite"), q: parseFloat(v("quantite")) || 1, pu, deb: parseFloat(v(inverse ? "debourse_sec_unitaire" : "debourse_sec_unitaire_direct")) || 0,
            tva: parseFloat(v("taux_tva")) || 20, verrou: b.dataset.prixVerrouille === "1", option: b.querySelector('[data-field="en_option"]').checked, cat: g ? cat : null, gamme: g || null, poste: obPoste(des, lot) };
    }).filter(l => l.pu > 0);
}
function obTotal(l, pu) {   // mêmes arrondis que le récapitulatif : chaque ligne au centime
    let ht = 0, tva = 0, cout = 0, sans = 0;
    l.forEach((x, i) => { const h = round2(x.q * (pu ? pu[i] : x.pu)); ht += h; tva += round2(h * x.tva / 100); cout += round2(x.q * x.deb); if (!(x.deb > 0)) sans++; });
    ht = round2(ht); tva = round2(tva); return { ht, tva, ttc: round2(ht + tva), cout: round2(cout), sans, marge: cout > 0 && ht > 0 ? (ht - cout) / ht : null };
}
const obVal = (t, base) => base === "ht" ? t.ht : t.ttc;

/* Calcul pur, sans écran. `sorties` : postes que l'on essaie de passer en option. */
function obPlan(toutes, cible, base, sorties) {
    const L = toutes.filter(l => !l.option && !(sorties.has(l.poste) && !l.verrou)), dep = toutes.filter(l => !l.option), avant = obTotal(dep), depart = obTotal(L), htMin = depart.cout > 0 ? depart.cout / (1 - OB_SEUIL) : 0;
    let pu = L.map(l => l.pu); const gam = L.map(l => l.gamme), libre = L.map(l => !l.verrou), v = p => obVal(obTotal(L, p), base);
    if (v(pu) > cible + 0.004) {
        // A. toutes les combinaisons de gammes des 8 plus gros articles catalogue ; on garde celle qui approche le plus le budget
        const c = L.map((l, i) => i).filter(i => libre[i] && gam[i] && gam[i] !== "eco").sort((a, b) => L[b].q * L[b].pu - L[a].q * L[a].pu).slice(0, 8);
        let best = { ecart: Math.abs(v(pu) - cible), pas: 0, pu, g: gam };
        const essai = (k, p, g, pas) => {
            if (k === c.length) {
                if (!pas) return; const t = obTotal(L, p), x = obVal(t, base), e = Math.abs(x - cible);
                if (t.ht >= htMin && x >= cible * 0.98 && (e < best.ecart - 0.004 || (e < best.ecart + 0.004 && pas < best.pas))) best = { ecart: e, pas, pu: p.slice(), g: g.slice() };
                return;
            }
            const i = c[k], l = L[i]; essai(k + 1, p, g, pas);
            for (let n = OB_GAMMES.indexOf(l.gamme) + 1; n < 3; n++) { const prix = l.cat.prix_gammes[OB_GAMMES[n]]; if (prix < l.deb) break; const p2 = p.slice(), g2 = g.slice(); p2[i] = prix; g2[i] = OB_GAMMES[n]; essai(k + 1, p2, g2, pas + n - OB_GAMMES.indexOf(l.gamme)); }
        };
        essai(0, pu, gam, 0); pu = best.pu.slice(); best.g.forEach((g, i) => { gam[i] = g; });
    }
    // B. même pourcentage sur les lignes déverrouillées. Une ligne ne descend jamais sous son déboursé ; après l'étape A, on ne remonte que les articles qui ont changé de gamme
    const x = v(pu), baisse = x > cible, hausse = !baisse && x < cible - 0.004, aGamme = gam.some((g, i) => g !== L[i].gamme);
    const vise = L.map((l, i) => libre[i] && (baisse || (aGamme ? gam[i] !== l.gamme : !sorties.size)));
    const applique = r => pu.map((p, i) => !vise[i] ? p : round2(baisse ? Math.max(Math.min(p, L[i].deb), p * r) : aGamme ? Math.min(L[i].pu, p * r) : p * r));
    let r = 1, bloque = false;
    if ((baisse || hausse) && vise.some(Boolean)) {
        const cherche = (f, but) => { let a = baisse ? 0 : 1, b = baisse ? 1 : 1000; for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if (f(m) > but) b = m; else a = m; } return (a + b) / 2; };
        r = cherche(m => v(applique(m)), cible);
        if (baisse && htMin) { const rs = depart.ht <= htMin ? 1 : cherche(m => obTotal(L, applique(m)).ht, htMin); if (rs > r) { r = rs; bloque = true; } }
        let p = r === 1 ? pu : applique(r);
        if (bloque) while (r < 1 && obTotal(L, p).ht < htMin) { r = Math.min(1, r + 0.0002); p = applique(r); }
        else if (Math.abs(v(p) - cible) > 0.004) {   // les arrondis au centime laissent un petit écart : une ou deux lignes l'absorbent, à quelques centimes près
            const ok = (k, x) => x > 0 && x >= Math.min(L[k].pu, L[k].deb) && (x <= L[k].pu || !baisse && !aGamme), ecart = cible - v(p), poids = k => L[k].q * (base === "ht" ? 1 : 1 + L[k].tva / 100);
            const idx = vise.map((o, k) => k).filter(k => vise[k]).sort((a, b) => L[a].q - L[b].q).slice(0, 14), essais = [];
            idx.forEach((i, n) => {
                const c = Math.round(ecart / poids(i) * 100); if (ok(i, round2(p[i] + c / 100))) essais.push([Math.abs(ecart - c * poids(i) / 100), [[i, c]]]);
                idx.slice(n + 1).forEach(j => { for (let a = -6; a <= 6; a++) { const b = Math.round((ecart - a * poids(i) / 100) / poids(j) * 100); if (Math.abs(b) <= 6 && ok(i, round2(p[i] + a / 100)) && ok(j, round2(p[j] + b / 100))) essais.push([Math.abs(ecart - a * poids(i) / 100 - b * poids(j) / 100), [[i, a], [j, b]]]); } });
            });
            const min = Math.min(htMin, obTotal(L, p).ht);
            for (const [, l] of essais.sort((a, b) => a[0] - b[0]).slice(0, 40)) { const p2 = p.slice(); l.forEach(([k, c]) => { p2[k] = round2(p[k] + c / 100); }); if (Math.abs(v(p2) - cible) < Math.abs(v(p) - cible) - 0.004 && obTotal(L, p2).ht >= min) p = p2; if (Math.abs(v(p) - cible) < 0.004) break; }
        }
        pu = p;
    }
    const apres = obTotal(L, pu), reste = round2(obVal(apres, base) - cible), htCible = base === "ht" ? cible : cible * apres.ht / apres.ttc;
    return { avant, apres, reste, bloque: bloque || (reste > 0.05 && htMin > 0 && apres.ht <= htMin * 1.001), verrous: L.filter(l => l.verrou).length, r: vise.some(Boolean) ? r : 1, nbB: vise.filter((ok, i) => ok && pu[i] !== (gam[i] !== L[i].gamme ? L[i].cat.prix_gammes[gam[i]] : L[i].pu)).length,
        margeForcee: apres.cout > 0 && htCible > 0 ? (htCible - apres.cout) / htCible : null, lignes: L.map((l, i) => ({ l, pu: pu[i], gamme: gam[i] })).filter(z => z.pu !== z.l.pu),
        sorties: dep.filter(l => !L.includes(l)), nb: L.length };
}

/* ---------- Fenêtre ---------- */
function optimiserAuBudget() {
    const cible = parseFrNumber(document.getElementById("budget-cible").value);
    if (!cible || cible <= 0) { toast("Saisissez d'abord le budget du client."); document.getElementById("budget-cible").focus(); return; }
    const L = obLire(); if (!L.some(l => !l.option)) { toast("Le devis n'a pas encore de ligne chiffrée."); return; }
    obEtat = { L, cible: round2(cible), base: obBase, sorties: new Set(), plan: null };
    ckModal("Optimiser au budget", '<div id="ob-vue" aria-live="polite"></div>', '<button type="button" class="chip-btn ob-non" onclick="ckFermer()">Annuler</button><button type="button" class="btn-primary" id="ob-ok" onclick="obAppliquer()">Appliquer l\'optimisation</button>');
    obRendre();
}
const obPct = m => (m * 100).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "\u00a0%";
const obMarge = t => t.marge === null ? "Inconnue" : (t.sans ? "au mieux " : "") + obPct(t.marge);
function obPostes() {   // postes de finition déverrouillés, avec ce que donnerait leur passage en option
    const e = obEtat, noms = [...new Set(e.L.filter(l => !l.option && !l.verrou && l.poste).map(l => l.poste))];
    return noms.map(nom => { const l = e.L.filter(x => !x.option && !x.verrou && x.poste === nom), t = obTotal(l), seul = new Set(e.sorties); seul.add(nom); return { nom, l, val: obVal(t, e.base), suffit: e.L.some(x => !x.option && !(seul.has(x.poste) && !x.verrou)) && obPlan(e.L, e.cible, e.base, seul).reste <= 0.05 }; }).sort((a, b) => b.suffit - a.suffit || a.val - b.val);
}
function obSortie(nom, oui) { oui ? obEtat.sorties.add(nom) : obEtat.sorties.delete(nom); obRendre(); }
function obRendre() {
    const e = obEtat, B = e.base.toUpperCase(), autre = e.base === "ht" ? "ttc" : "ht", ferme = e.L.some(l => !l.option && !(e.sorties.has(l.poste) && !l.verrou));
    const p = e.plan = ferme ? obPlan(e.L, e.cible, e.base, e.sorties) : null, z = ckEl("ob-vue"), dt = (a, b, c) => '<div class="ck-dt' + (c || "") + '"><span>' + a + '</span><span class="iv-dr">' + b + '</span></div>';
    if (!p) { z.innerHTML = '<div class="ck-alerte">Il doit rester au moins un poste hors option.</div>' + obHtmlPostes(obPostes()); ckEl("ob-ok").disabled = true; return; }
    const a = p.apres, val = obVal(a, e.base), change = p.lignes.length || p.sorties.length, tenu = Math.abs(p.reste) <= 0.05, sousSeuil = a.marge !== null && a.marge < OB_SEUIL - 0.0005, alertes = [], infos = [];
    if (p.reste > 0.05) {
        if (p.bloque) alertes.push("Descendre à " + eur(e.cible) + "\u00a0" + B + " ferait tomber la marge à " + obPct(p.margeForcee) + ", sous le seuil de 20 %." + (p.lignes.length ? " L'optimisation s'arrête avant." : ""));
        else alertes.push("Les lignes verrouillées et les déboursés empêchent d'atteindre ce budget.");
    }
    if (sousSeuil) alertes.push("La marge est à " + obPct(a.marge) + ", sous le seuil de 20 %.");
    if (a.marge === null) alertes.push("Aucun déboursé n'est renseigné : la marge ne peut pas être contrôlée. Vérifiez vos coûts avant d'accepter cette baisse.");
    else if (a.sans) alertes.push(ckS(a.sans, "ligne") + " sans déboursé : la vraie marge est plus basse que celle affichée.");
    if (p.reste < -0.05) infos.push("Il reste " + eur(-p.reste) + "\u00a0" + B + " disponibles dans le budget du client.");
    const g = p.lignes.filter(x => x.gamme !== x.l.gamme), pc = (p.r - 1) * 100;
    if (g.length) infos.push("Les déboursés ne changent pas : mettez-les à jour avec les prix fournisseurs de la nouvelle gamme.");
    const postes = obPostes(), montrer = e.sorties.size || p.reste > 0.05 || (a.marge === null && p.r < 0.9);
    z.innerHTML = '<div class="ck-sec ob-res">' + dt("Budget client cible", eur(e.cible) + "\u00a0" + B) + dt("Total actuel", eur(obVal(p.avant, e.base)) + "\u00a0" + B) +
        dt("<b>Nouveau total calculé</b>", '<b id="ob-total">' + eur(val) + "\u00a0" + B + '</b><small>' + eur(obVal(a, autre)) + "\u00a0" + autre.toUpperCase() + '</small>', " ob-gros") +
        dt("Écart final", '<span id="ob-ecart" class="' + (p.reste > 0.05 ? "ob-ko" : "ob-ok") + '">' + (tenu && Math.abs(p.reste) < 0.005 ? "0,00 €" : (p.reste > 0 ? "+ " : "− ") + eur(Math.abs(p.reste))) + '</span>') +
        dt("Marge brute préservée", '<span id="ob-marge" class="' + (a.marge === null || sousSeuil ? "ob-ko" : "ob-ok") + '">' + obMarge(a) + '</span>' + (p.avant.marge !== null ? '<small>avant : ' + obMarge(p.avant) + '</small>' : '')) + '</div>' +
        alertes.map(t => '<div class="ck-alerte" role="alert">' + tEsc(t) + '</div>').join("") +
        '<div class="ck-sec"><h3>Ce qui change</h3>' + (change ? "" : dt("Rien : " + (p.reste > 0.05 ? "aucune baisse possible dans ces limites" : "le devis est déjà à ce montant"), "")) +
        g.map(x => dt(tEsc(x.l.cat.designation) + '<small>' + GAMME_LIB[x.l.gamme] + " → " + GAMME_LIB[x.gamme] + '</small>', eur(x.l.pu) + " → " + eur(x.pu))).join("") +
        (p.nbB ? dt((pc < 0 ? "Baisse" : "Hausse") + " répartie sur " + ckS(p.nbB, "ligne") + (p.nbB > 1 ? " déverrouillées" : " déverrouillée"), (pc < 0 ? "−\u00a0" : "+\u00a0") + Math.abs(pc).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + "\u00a0%") : "") +
        p.sorties.map(l => dt(tEsc(l.des), "En option")).join("") + (p.verrous ? dt(ckS(p.verrous, "ligne") + (p.verrous > 1 ? " verrouillées 🔒" : " verrouillée 🔒"), "Inchangé" + (p.verrous > 1 ? "es" : "e")) : "") +
        (p.lignes.length ? '<details class="dp-avant"' + (e.ouvert ? " open" : "") + ' ontoggle="obEtat.ouvert=this.open"><summary>Voir les prix ligne par ligne</summary>' + p.lignes.map(x => dt(tEsc(x.l.des), eur(x.l.pu) + " → " + eur(x.pu))).join("") + '</details>' : "") + '</div>' +
        infos.map(t => '<p class="hint-line" style="margin:0">' + tEsc(t) + '</p>').join("") + (montrer ? obHtmlPostes(postes) : "");
    ckEl("ob-ok").disabled = !change;
}
function obHtmlPostes(l) {
    const B = obEtat.base.toUpperCase();
    return '<div class="ck-sec"><h3>Proposer des finitions en option</h3><p class="hint-line" style="margin:6px 0 4px">' + (l.length ? "Le client signe le lot principal. Les options restent sur le devis, hors du total." : "Aucun poste de peinture, de revêtement ou d'extérieur déverrouillé dans ce devis.") + '</p>' +
        l.map(x => '<label class="ob-poste"><input type="checkbox"' + (obEtat.sorties.has(x.nom) ? " checked" : "") + ' onchange="obSortie(\'' + x.nom + '\',this.checked)"><span><b>' + x.nom + '</b><small>' + ckS(x.l.length, "ligne") + (x.suffit && !obEtat.sorties.has(x.nom) && !(obEtat.plan && obEtat.plan.reste <= 0.05) ? " · suffit pour tenir le budget" : "") + '</small></span><b>' + eur(x.val) + "\u00a0" + B + '</b></label>').join("") + '</div>';
}
function obAppliquer() {
    const e = obEtat, p = e.plan; if (!p) return;
    p.lignes.forEach(({ l, pu, gamme }) => {
        const b = document.getElementById("ligne-" + l.id), f = n => b.querySelector('[data-field="' + n + '"]');
        if (b.dataset.mode === "inverse") f("debourse_sec_unitaire_direct").value = f("debourse_sec_unitaire").value;   // déboursé reporté tel quel
        f("prix_manuel").value = pu; f("prix_manuel").style.borderColor = ""; b.dataset.prixSaisi = "1"; setMode(l.id, "direct");
        const h = b.querySelector(".cat-hint"); if (h && l.cat) h.textContent = "Catalogue « " + l.cat.designation + " », gamme " + GAMME_LIB[gamme] + " (" + eur(l.cat.prix_gammes[gamme]) + " / " + l.cat.unite + ") : à valider.";
    });
    p.sorties.forEach(l => { document.querySelector("#ligne-" + l.id + ' [data-field="en_option"]').checked = true; ligneOption(l.id); });
    majRecapDevis(); ckFermer(); toast("Optimisation appliquée : relisez puis enregistrez le devis");
}
