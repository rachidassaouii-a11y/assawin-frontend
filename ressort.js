/* Bannières sur ressort : sous le doigt ou la souris, une bannière se détache de l'écran, bord droit vers l'avant, et vibre comme une planche fixée à gauche.
   Vrai ressort amorti (raideur, frottement) : la vibration dépend du geste, elle n'est pas enregistrée. Rien ne bouge si le téléphone demande moins d'animations. */
(() => {
    const CIBLES = ".po-liste > button, .po-tuiles > button, .po-r, button.pt-m, .ur-ban, .ac-lc, #ac-pilule, .ac-devis", RAIDEUR = 520, FROTTEMENT = 11, TENUE = 170;
    const calme = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false }, actifs = new Map();
    let tenue = null, image = 0, avant = 0;
    const cible = n => n && n.closest && !n.closest("input, textarea, select") ? n.closest(CIBLES) : null;   // on ne secoue pas un champ que l'on remplit
    function pas(t) {
        const dt = Math.min(.032, avant ? (t - avant) / 1000 : .016); avant = t;
        actifs.forEach((s, el) => {
            if (!el.isConnected) { actifs.delete(el); return; }
            const but = s.tenu || t < s.jusqua ? 1 : 0;
            for (let i = 0; i < 4; i++) { s.v += ((but - s.x) * RAIDEUR - s.v * FROTTEMENT) * dt / 4; s.x += s.v * dt / 4; }
            if (!but && Math.abs(s.x) < .004 && Math.abs(s.v) < .05) { el.classList.remove("rs"); el.style.transform = el.style.transition = ""; el.style.removeProperty("--rs"); actifs.delete(el); return; }
            const a = Math.min(1, 340 / (el.offsetWidth || 340));   // même débattement en bout de planche sur un grand écran
            el.style.transform = "perspective(900px) translate3d(" + (-7 * s.x).toFixed(2) + "px," + (-5 * s.x).toFixed(2) + "px," + (26 * s.x).toFixed(2) + "px) rotateY(" + (-5.5 * a * s.x).toFixed(3) + "deg) rotateZ(" + (-.9 * a * s.x).toFixed(3) + "deg)"; el.style.setProperty("--rs", Math.max(0, Math.min(1.4, s.x)).toFixed(3));
        });
        image = actifs.size ? requestAnimationFrame(pas) : 0; if (!image) avant = 0;
    }
    function tenir(el) {
        if (el === tenue) return; lacher(); if (!el || calme.matches) return;
        tenue = el; const s = actifs.get(el) || { x: 0, v: 0 }; s.tenu = true; s.jusqua = performance.now() + TENUE; actifs.set(el, s);
        el.classList.add("rs"); el.style.transition = "none"; if (!image) image = requestAnimationFrame(pas);
    }
    function lacher() { const s = tenue && actifs.get(tenue); if (s) s.tenu = false; tenue = null; }
    const doigt = e => { const t = e.touches[0]; if (t) tenir(cible(document.elementFromPoint(t.clientX, t.clientY))); }, o = { passive: true, capture: true };
    document.addEventListener("touchstart", doigt, o); document.addEventListener("touchmove", doigt, o); document.addEventListener("touchend", lacher, o); document.addEventListener("touchcancel", lacher, o);
    document.addEventListener("pointerover", e => { if (e.pointerType === "mouse") tenir(cible(e.target)); }, o); document.addEventListener("mouseleave", lacher, o);
    window.rsApres = f => calme.matches ? f() : setTimeout(f, 150);   // laisse voir la planche partir avant de changer d'écran
})();
