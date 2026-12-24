/* Télémètre laser Bluetooth (Leica DISTO, BLE) + saisie clavier + import de relevés CSV.
   UUID issus de la rétro-ingénierie publique du protocole DISTO (pas d'un SDK officiel). */
(function () {
    const SVC = "3ab10100-f831-4395-b29d-570977d5bf94";
    const CARS = ["3ab1010d-f831-4395-b29d-570977d5bf94", "3ab10101-f831-4395-b29d-570977d5bf94"];   // float32 LE, mètres
    const LIB = { L: "Longueur", l: "largeur", H: "Hauteur" };
    const cotes = { L: null, l: null, H: null };
    let file = [], historique = [], appareil = null, etat = "En attente : aucun télémètre connecté.", dernier = { v: 0, src: "", at: 0 }, ligneActive = null, importees = [];
    const $ = id => document.getElementById(id);
    const fmt = n => String(Math.round(n * 1000) / 1000).replace(".", ",");
    const arr = n => Math.round(n * 100) / 100;
    const el = (tag, props, parent) => { const e = Object.assign(document.createElement(tag), props || {}); if (parent) parent.appendChild(e); return e; };

    /* ----- interface (styles existants de l'application) ----- */
    const modal = el('div', { className: 'modal-overlay', id: 'laser-modal' }, document.body);
    modal.style.zIndex = "10001";
    modal.innerHTML = '<div class="modal-sheet"><div class="modal-header"><div class="modal-title">📡 Laser Leica</div><button type="button" class="modal-close" id="laser-fermer">&times;</button></div>' +
        '<div class="hint-line" id="laser-etat" style="margin-bottom:8px"></div>' +
        '<button type="button" class="btn-small" id="laser-connecter">Connecter le Leica DISTO</button>' +
        '<div class="hint-line" style="margin-top:6px">Mode clavier : appairez le DISTO dans le Bluetooth du téléphone, touchez la case à remplir, puis tirez.</div>' +
        '<label style="margin-top:10px">Saisie rapide (ou télémètre en mode clavier), en mètres</label>' +
        '<div class="gb-row"><input type="text" inputmode="decimal" id="laser-saisie" placeholder="Ex. 4,25" autocomplete="off" /><button type="button" class="mini-btn" id="laser-ok">OK</button></div>' +
        '<div class="unit-chips" id="laser-cotes"></div><div class="hint-line">Un tir = une nouvelle longueur. « × Largeur » ou « × Hauteur » avant le tir suivant pour enchaîner.</div>' +
        '<div id="laser-calculs" style="margin-top:8px"></div>' +
        '<label style="margin-top:12px">Import Plans (PDF ou CSV exportés de Magicplan)</label>' +
        '<input type="file" id="laser-fichier" accept=".pdf,.csv,application/pdf,text/csv" multiple />' +
        '<div id="laser-import"></div>' +
        '<label style="margin-top:8px">Chantier (onglet Documents)</label><select id="laser-chantier"></select>' +
        '<button type="button" class="btn-small" id="laser-verser" style="margin-top:6px">Ajouter aux documents du chantier</button>' +
        '<div class="hint-line" id="laser-verser-etat"></div></div>';

    const hudBtns = document.querySelector('#hud-lunettes-ar .hud-btns');
    const btnPhoto = document.querySelector('#hud-lunettes-ar button[onclick="declencherImportPhotoHud()"]');
    if (btnPhoto) btnPhoto.style.cssText = "width:100%;order:9;padding:16px;font-size:17px";
    if (hudBtns) el('button', { type: 'button', textContent: '📡 Laser Leica', onclick: ouvrir }, hudBtns);
    const blocCote = document.querySelector('#hud-lunettes-ar .hud-cote');
    const hudCalc = blocCote ? el('div', { className: 'hud-btns', id: 'laser-hud-calc' }, blocCote) : null;
    const lignes = $('lignes-container');
    if (lignes) {
        const b = el('button', { type: 'button', className: 'btn-small', textContent: '📡 Laser Leica', onclick: ouvrir });
        b.style.marginBottom = "6px";
        lignes.parentNode.insertBefore(b, $('devis-recap'));
        // mode clavier du télémètre : la valeur tirée remplace le contenu de la case au lieu de s'y ajouter
        lignes.addEventListener('focusin', e => { if (e.target.dataset.field === "quantite") setTimeout(() => e.target.select(), 0); });
        ['focusin', 'click'].forEach(t => lignes.addEventListener(t, e => { const l = e.target.closest('.ligne-block'); if (l) ligneActive = l; }));
    }

    function ouvrir() { majEtat(); rendre(); listerChantiers(); modal.classList.add('open'); }
    function fermer() { modal.classList.remove('open'); }
    modal.addEventListener('click', e => { if (e.target === modal) fermer(); });
    $('laser-fermer').onclick = fermer;

    function majEtat(t) {
        if (t) etat = t;
        const ok = !!navigator.bluetooth;
        $('laser-etat').textContent = ok ? etat : "Non pris en charge sur ce navigateur : utilisez la saisie rapide (Bluetooth direct : Chrome sur Android).";
        $('laser-connecter').style.display = ok ? "" : "none";
    }

    /* ----- Bluetooth Low Energy ----- */
    function valeurRecue(e) {
        const d = e.target.value; if (!d || d.byteLength < 4) return;
        recevoir(d.getFloat32(0, true), e.target.uuid);
    }
    async function connecter() {
        try {
            majEtat("Recherche du télémètre…");
            const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: [SVC] }, { namePrefix: "DISTO" }], optionalServices: [SVC, "device_information", "battery_service"] });
            if (appareil && appareil !== dev && appareil.gatt.connected) appareil.gatt.disconnect();
            appareil = dev;
            dev.ongattserverdisconnected = () => majEtat("En attente : déconnecté, touchez « Connecter » pour reprendre.");
            majEtat("Connexion…");
            const service = await (await dev.gatt.connect()).getPrimaryService(SVC);
            let abonnes = 0;
            for (const uuid of CARS) {
                try {
                    const c = await service.getCharacteristic(uuid);
                    c.addEventListener('characteristicvaluechanged', valeurRecue);
                    await c.startNotifications(); abonnes++;
                } catch (e) {}
            }
            if (!abonnes) { dev.gatt.disconnect(); majEtat("Appareil trouvé, mais aucune mesure lisible. Utilisez la saisie rapide."); return; }
            let modele = "";
            try { modele = new TextDecoder().decode(await (await service.getCharacteristic("3ab1010c-f831-4395-b29d-570977d5bf94")).readValue()); } catch (e) {}
            majEtat("Connecté — Leica DISTO" + (/X3/i.test(modele + " " + (dev.name || "")) ? " X3" : "") + " (" + (dev.name || "sans nom") + ")");
        } catch (e) {
            majEtat(e && e.name === "NotFoundError" ? "En attente : aucun appareil choisi." : "Connexion impossible : vérifiez que le Bluetooth du téléphone et du télémètre sont activés.");
        }
    }
    $('laser-connecter').onclick = connecter;

    /* ----- Réception d'une mesure ----- */
    function recevoir(v, source) {
        if (!(v > 0 && v <= 200)) return false;
        // le même tir arrive sur deux caractéristiques : on ne le compte qu'une fois
        if (source && dernier.src && source !== dernier.src && Math.abs(v - dernier.v) < 0.0005 && Date.now() - dernier.at < 1500) return true;
        dernier = { v, src: source || "", at: Date.now() };
        historique.push({ cotes: Object.assign({}, cotes), file: file.slice() });
        let k = file.shift();
        if (!k) { k = "L"; cotes.l = cotes.H = null; }   // tir non enchaîné : nouvelle mesure
        cotes[k] = v;
        rendre(); afficherHud();
        if (typeof toast === "function") toast(LIB[k] + " : " + fmt(v) + " m");
        annoncer(v);
        return true;
    }
    function resultat() {
        const { L, l, H } = cotes;
        return L && l && H ? [L * l * H, "m³", "Volume", "mètres cubes"] : L && l ? [L * l, "m²", "Surface", "mètres carrés"] : L ? [L, "ml", "", ""] : null;
    }
    function dite(v) {
        const c = Math.round(v * 100), m = Math.floor(c / 100), r = c % 100;
        if (!m) return r + " centimètres";
        return m + (m > 1 ? " mètres" : " mètre") + (r ? " " + String(r).padStart(2, "0") : "");
    }
    function annoncer(v) {
        if (!(typeof hudActif !== "undefined" && hudActif) || !hudVoix) return;
        const r = resultat();
        dire(dite(v) + "." + (r && r[2] ? " " + r[2] + " " + fmt(arr(r[0])) + " " + r[3] + "." : ""));
    }
    function afficherHud() {
        const c = $('hud-cote-surface'); if (!c) return;
        const t = ["L", "l", "H"].filter(k => cotes[k]).map(k => k + " " + fmt(cotes[k]) + " m").join(" × "), r = resultat();
        c.textContent = t ? "Laser : " + t + (cotes.l ? " = " + fmt(arr(r[0])) + " " + r[1] : "") : "En attente de mesure";
    }
    function enchainer(k) {
        if (!cotes.L || (k === "H" && !cotes.l)) { avertir(k === "H" ? "Tirez d'abord la longueur et la largeur." : "Tirez d'abord la longueur."); return; }
        file = [k]; rendre(); avertir("Tirez la " + LIB[k].toLowerCase() + ".");
    }
    function avertir(t) { if (typeof hudActif !== "undefined" && hudActif) dire(t); else if (typeof toast === "function") toast(t); }
    function effacer() { cotes.L = cotes.l = cotes.H = null; file = []; historique = []; rendre(); afficherHud(); }
    function annulerMesure() {
        const h = historique.pop();
        if (!h) { avertir("Aucune mesure à annuler."); return; }
        Object.assign(cotes, h.cotes); file = h.file; dernier = { v: 0, src: "", at: 0 }; rendre(); afficherHud(); avertir("Mesure annulée.");
    }
    /* +10 % de pertes sur carrelage et parquet (surface nette conservée pour ragréage, dépose, etc.) */
    function avecPertes(q, unite, designation) {
        const d = normalizeForMatch(designation || "");
        return unite === "m²" && /carrel|parquet/.test(d) && !/ragreage|depose|demolition|nettoyage|primaire|chape/.test(d);
    }

    function lireSaisie() {
        const champ = $('laser-saisie'), m = champ.value.trim().replace(",", ".").match(/^(\d+(?:\.\d+)?)\s*(mm|cm|m)?$/i);
        if (!champ.value.trim()) return;
        const v = m ? +m[1] * ({ mm: 0.001, cm: 0.01 }[(m[2] || "").toLowerCase()] || 1) : 0;
        if (recevoir(v)) champ.value = "";
        else if (typeof toast === "function") toast("Mesure non reconnue : saisissez une longueur en mètres (ex. 4,25).");
    }
    $('laser-ok').onclick = lireSaisie;
    $('laser-saisie').addEventListener('keydown', e => { if (e.key === "Enter" || (e.key === "Tab" && e.target.value.trim())) { e.preventDefault(); lireSaisie(); } });

    /* ----- Calculs et injection dans la ligne active ----- */
    function ligneCible() {
        const toutes = Array.from(document.querySelectorAll('#lignes-container .ligne-block'));
        const nommees = toutes.filter(b => b.querySelector('[data-field="designation"]').value.trim());
        const dansHud = typeof hudActif !== "undefined" && hudActif;
        if (!dansHud && ligneActive && toutes.includes(ligneActive)) return ligneActive;
        return nommees[nommees.length - 1] || (dansHud ? null : toutes[toutes.length - 1] || null);
    }
    function injecter(q, unite, vocal) {
        q = arr(q);
        const dansHud = typeof hudActif !== "undefined" && hudActif;
        let b = ligneCible();
        if (!b && dansHud) {   // aucune ligne encore : la cote sera reprise par la prochaine ligne dictée sans quantité
            mesureAREnAttente = { valeur: q, unite, zone: "" };
            avertir(fmt(q) + " " + unite + " en attente : dictez la prestation et le prix."); fermer(); return;
        }
        if (!b) { addLigne(); b = $('ligne-' + ligneCounter); }
        const champQ = b.querySelector('[data-field="quantite"]'), champU = b.querySelector('[data-field="unite"]'), id = +b.id.replace("ligne-", "");
        const nom = b.querySelector('[data-field="designation"]').value.trim();
        const provisoire = champU.value === "forfait" && +champQ.value === 1 && b.dataset.voiceBatch && !b.dataset.forfaitDit;   // ligne dictée sans quantité
        if (champU.value !== unite && !provisoire && prixUnitaireLigne(b) > 0) {
            if (vocal) { avertir("La dernière ligne est chiffrée à l'unité " + champU.value + " : je ne la modifie pas."); return; }
            if (!confirm("La ligne « " + (nom || "sans désignation") + " » est chiffrée à l'unité « " + champU.value + " ». La passer en " + unite + " au même prix unitaire ?")) return;
        }
        const pertes = avecPertes(q, unite, nom), finale = pertes ? arr(q * 1.1) : q;
        choisirUnite(id, unite); champQ.value = finale; recalc(id); majRecapDevis();
        ligneActive = b;
        const txt = fmt(finale) + " " + unite + (pertes ? " (net " + fmt(q) + " + 10 % de pertes)" : "");
        if (dansHud) { majHud(id); dire("Ajouté au devis : " + txt + ", " + (nom || "ligne sans désignation") + "."); }
        else if (typeof toast === "function") toast(txt + " → " + (nom || "ligne sans désignation"));
        fermer();
    }
    function calculs() {
        const { L, l, H } = cotes, r = [], x = resultat();
        if (x) r.push([x[1] === "ml" ? "Longueur" : x[2], x[0], x[1]]);
        if (L && l) r.push(["Périmètre", 2 * (L + l), "ml"]);
        if (L && l && H) r.push(["Surface au sol", L * l, "m²"], ["Murs (périmètre × H)", 2 * (L + l) * H, "m²"]);
        return r;
    }
    function bouton(parent, texte, classe, fn) { return el('button', { type: 'button', textContent: texte, className: classe || '', onclick: fn }, parent); }
    function rendre() {
        const z = $('laser-cotes'); z.textContent = "";
        ["L", "l", "H"].forEach(k => {
            const b = bouton(z, (file[0] === k ? "▸ " : "") + k + " : " + (cotes[k] ? fmt(cotes[k]) + " m" : "—"), '', () => { file = [k]; rendre(); });
            b.style.textTransform = "none";
        });
        bouton(z, "× Largeur (m²)", '', () => enchainer("l"));
        bouton(z, "× Hauteur (m³)", '', () => enchainer("H"));
        bouton(z, "Effacer", '', effacer);
        const c = $('laser-calculs'); c.textContent = "";
        const b = ligneCible(), nom = b ? b.querySelector('[data-field="designation"]').value.trim() : "";
        const libelle = (q, u) => avecPertes(q, u, nom) ? fmt(arr(arr(q) * 1.1)) + " " + u + " (+10 %)" : fmt(arr(q)) + " " + u;
        if (calculs().length) el('div', { className: 'hint-line', textContent: "Ligne active : " + (nom || (b ? "sans désignation" : "aucune pour l'instant")) }, c);
        calculs().forEach(([t, q, u]) => bouton(c, t + " = " + libelle(q, u) + " → devis", 'btn-small', () => injecter(q, u)).style.marginTop = "6px");
        if (hudCalc) {
            hudCalc.textContent = "";
            if (cotes.L) {
                bouton(hudCalc, "× Largeur (m²)", '', () => enchainer("l"));
                bouton(hudCalc, "× Hauteur (m³)", '', () => enchainer("H"));
                const x = resultat(); bouton(hudCalc, libelle(x[0], x[1]) + " → devis", '', () => injecter(x[0], x[1]));
            }
        }
    }

    /* ----- Mode clavier (HID) quand aucune case n'est sélectionnée (HUD ou fenêtre laser) ----- */
    let frappe = "", derniereTouche = 0, attente = null;
    function validerFrappe() {
        clearTimeout(attente); const t = frappe.trim().replace(",", "."); frappe = "";
        const m = t.match(/^(\d+(?:\.\d+)?)\s*(m)?$/i); if (m) recevoir(+m[1]);
    }
    window.addEventListener('keydown', e => {
        const actif = (typeof hudActif !== "undefined" && hudActif) || modal.classList.contains('open');
        if (!actif || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
        if (Date.now() - derniereTouche > 300) frappe = "";
        derniereTouche = Date.now();
        if (/^[0-9.,m ]$/.test(e.key)) {
            frappe += e.key; e.preventDefault(); clearTimeout(attente);
            attente = setTimeout(() => { if (/^\d+[.,]\d+\s*m?$/.test(frappe.trim())) validerFrappe(); }, 500);
        } else if ((e.key === "Enter" || e.key === "Tab") && frappe) { e.preventDefault(); validerFrappe(); }
    }, true);

    /* ----- Commandes vocales du HUD ----- */
    const phraseOrigine = window.traiterPhraseHud, ajoutOrigine = window.hudAjouterLignes;
    window.traiterPhraseHud = function (texte) {
        const n = normalizeForMatch(String(texte || "")).replace(/[.!?]+$/, "").trim();
        if (/^(multiplier|multiplie|multiplication)$/.test(n)) { effacer(); file = ["L", "l"]; rendre(); dire("Tirez la longueur, puis la largeur."); return; }
        if (/^(annuler?|effacer?|supprimer?) (la )?(derniere )?(mesure|cote|tir)$/.test(n)) { annulerMesure(); return; }
        if (/^ajouter? (au|a) devis$/.test(n)) {
            const x = resultat(); if (!x) { dire("Aucune mesure laser à ajouter."); return; }
            injecter(x[0], x[1], true); return;
        }
        window.laserPhrase = n;
        return phraseOrigine.apply(this, arguments);
    };
    window.hudAjouterLignes = function (parsed) {
        const x = parsed.lignes.length === 1 && parsed.lignes[0];
        if (mesureAREnAttente && x && x.quantite === 1 && x.unite === "forfait" && avecPertes(0, mesureAREnAttente.unite, x.designation)) mesureAREnAttente.valeur = arr(mesureAREnAttente.valeur * 1.1);
        const avant = ligneCounter;
        const r = ajoutOrigine.apply(this, arguments);
        if (/\bforfait\b/.test(window.laserPhrase || "")) for (let i = avant + 1; i <= ligneCounter; i++) { const b = $('ligne-' + i); if (b) b.dataset.forfaitDit = "1"; }
        return r;
    };

    /* ----- Plans vers l'onglet Documents d'un chantier ----- */
    function listerChantiers() {
        const s = $('laser-chantier'), liste = (typeof dashDetails !== "undefined" && dashDetails ? dashDetails.projets : []).filter(p => !estDemo(p.id_projet));
        s.textContent = "";
        el('option', { value: "", textContent: liste.length ? "Choisir un chantier" : "Aucun chantier disponible" }, s);
        liste.forEach(p => el('option', { value: p.id_projet, textContent: [p.projet || p.nom_projet, p.client].filter(Boolean).join(" — ") }, s));
    }
    $('laser-verser').onclick = async () => {
        const projet = $('laser-chantier').value, fichiers = Array.from($('laser-fichier').files || []), st = $('laser-verser-etat');
        if (!fichiers.length || !projet) { st.textContent = "Choisissez un fichier et un chantier."; return; }
        let ok = 0; const refus = [];
        for (const f of fichiers) {
            if (f.size > 8 * 1024 * 1024) { refus.push(f.name + " : trop lourd (8 Mo max)"); continue; }
            st.textContent = "Envoi de " + f.name + "…";
            try {
                const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
                const r = await fetch(API_URL + "/api/v1/documents/", { method: "POST", headers: authHeaders(),
                    body: JSON.stringify({ projet_id: projet, titre: f.name.replace(/\.[^.]+$/, "").replace(/_/g, " "), type_doc: "Plan", reference: null, date_doc: new Date().toISOString().slice(0, 10), nom_fichier: f.name, contenu_base64: data }) });
                if (r.ok) ok++; else { const d = await r.json().catch(() => ({})); refus.push(f.name + " : " + (typeof d.detail === "string" ? d.detail : "erreur " + r.status)); }
            } catch (e) { refus.push(f.name + " : erreur réseau"); }
        }
        st.textContent = (ok ? ok + " plan(s) ajouté(s) aux documents. " : "") + refus.join(" · ");
    };

    /* ----- Import d'un relevé CSV : on affiche les valeurs trouvées, l'utilisateur choisit ----- */
    function decouper(ligne, sep) {
        const r = []; let c = "", q = false;
        for (let i = 0; i < ligne.length; i++) {
            const x = ligne[i];
            if (x === '"') { if (q && ligne[i + 1] === '"') { c += '"'; i++; } else q = !q; }
            else if (x === sep && !q) { r.push(c.trim()); c = ""; } else c += x;
        }
        r.push(c.trim()); return r;
    }
    function nombre(s) {
        const m = String(s).replace(/[\s\u00a0\u202f]/g, "").replace(",", ".").match(/^(\d+(?:\.\d+)?)(m²|m2|ml|m)?$/i);
        return m ? { v: +m[1], u: m[2] ? (/2|²/.test(m[2]) ? "m²" : "ml") : "" } : null;
    }
    function uniteEntete(t) {
        if (/\((?:ft|ft²|sq|in)|pied|feet/i.test(t)) return "?";
        if (/volume|m³|m3/i.test(t)) return "?";
        if (/surface|superficie|area|m²|m2/i.test(t)) return "m²";
        if (/long|larg|haut|p[ée]rim|length|width|height|perimeter|\(m\)/i.test(t)) return "ml";
        return "";
    }
    function analyserCSV(texte) {
        const rows = texte.replace(/^\ufeff/, "").split(/\r?\n/).filter(x => x.trim());
        const compte = s => rows.slice(0, 20).join("\n").split(s).length;
        const sep = compte("\t") > 1 ? "\t" : compte(";") > 1 ? ";" : ",";
        let entete = []; const out = [];
        rows.forEach(r => {
            const cell = decouper(r, sep), vals = cell.map(nombre);
            if (!vals.some(Boolean)) { entete = cell; return; }
            const nom = cell.find((c, i) => c && !vals[i]) || "Ligne";
            cell.forEach((c, i) => {
                const n = vals[i]; if (!n || !(n.v > 0)) return;
                const h = entete[i] || "", u = n.u || uniteEntete(h);
                if (u === "m²" || u === "ml") out.push({ nom, h, v: n.v, u });
            });
        });
        return out.slice(0, 200);
    }
    function rendreImport(message) {
        const z = $('laser-import'); z.textContent = "";
        if (message) el('div', { className: 'hint-line', textContent: message }, z);
        importees.forEach(x => bouton(z, x.nom + (x.h ? " · " + x.h : "") + " : " + fmt(x.v) + " " + x.u + " → devis", 'btn-small', () => injecter(x.v, x.u)).style.marginTop = "6px");
    }
    $('laser-fichier').addEventListener('change', async e => {
        importees = []; $('laser-verser-etat').textContent = "";
        const csv = Array.from(e.target.files).find(f => /\.csv$/i.test(f.name) && f.size <= 2e6);
        if (csv) importees = analyserCSV(await csv.text());
        rendreImport(importees.length ? importees.length + " valeur(s) lue(s) dans le CSV : vérifiez l'unité avant de l'envoyer au devis." : "");
    });

    window.laserOuvrir = ouvrir;
})();
