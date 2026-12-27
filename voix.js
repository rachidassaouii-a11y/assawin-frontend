/* Retour vocal terrain : une phrase courte, dite et écrite, quand un geste important est bien enregistré.
   La voix est celle du téléphone. Sans voix disponible, la capsule s'affiche quand même. Préférence gardée sur l'appareil. */
const VX_DEBIT = 1.05, VX_ONDE = '<path d="M4 10v4M8 6.500v11M12 3.500v17M16 7.500v9M20 10.500v3"/>', VX_HP = '<path d="M4 9.500v5h3.500L12 18V6L7.500 9.500z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>', VX_MUET = '<path d="M4 9.500v5h3.500L12 18V6L7.500 9.500z"/><path d="m16 9.500 5 5M21 9.500l-5 5"/>';
let vxActif = lsGet("assawin_voix") !== "non", vxVolume = (v => v >= 0 && v <= 100 ? v : 80)(parseInt(lsGet("assawin_voix_volume"), 10)), vxT = null, vxPret = false, vxTour = 0;
const vxIci = () => !!window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined";
/* La voix française la plus naturelle installée sur l'appareil */
function vxVoix() {
    if (!vxIci()) return null; const n = v => (/natural|premium|enhanced|neural|siri|améliorée/i.test(v.name) ? 4 : 0) + (/google|amélie|audrey|aurélie|thomas|denise|henri/i.test(v.name) ? 2 : 0) + (/^fr[-_]FR/i.test(v.lang) ? 3 : 0) + (v.localService ? 1 : 0);   // sans réseau, seule une voix de l'appareil parle
    return speechSynthesis.getVoices().filter(v => /^fr\b/i.test(v.lang.replace("_", "-"))).sort((a, b) => n(b) - n(a))[0] || null;
}
/* Ce qui s'écrit n'est pas ce qui se dit : 07h02 devient « 7 heures 2 », 12 m² devient « 12 mètres carrés » */
const VX_U = { "m²": "mètres carrés", "m³": "mètres cubes", ml: "mètres linéaires", kg: "kilos", kVA: "kilovoltampères", L: "litres", t: "tonnes", m: "mètres", "€": "euros" };
function vxOral(t) {
    t = t.replace(/\u00a0|\u202f/g, " ").replace(/\b(\d{1,2})h(\d{2})\b/g, (_, h, m) => +h + (+h > 1 ? " heures" : " heure") + (+m ? " " + +m : "")).replace(/\s*•\s*/g, ", ").replace(/\s+:\s+/g, ", ");
    return t.replace(/(\d) ?(m²|m³|ml|kg|kVA|L|t|m|€)(?![\p{L}\d])/gu, (_, n, u) => n + " " + VX_U[u]).replace(/Ø/g, "diamètre");
}
const vxDe = m => (/^[aeiouyàâéèêëîïôöûùœ]/i.test(m) ? "d'" : "de ") + m;
const vxLibre = () => !(typeof hudActif !== "undefined" && hudActif) && !(typeof dictEtat !== "undefined" && dictEtat === "rec");   // jamais par-dessus une dictée : le micro s'entendrait
async function vxParler(t) {
    if (window.vxNatif) { await vxNatif.parler(vxOral(t), VX_DEBIT, vxVolume / 100); return true; }
    if (!vxIci()) return false;
    return new Promise(ok => {
        let dit = false; const u = new SpeechSynthesisUtterance(vxOral(t)), v = vxVoix(); u.lang = "fr-FR"; if (v) u.voice = v; u.rate = VX_DEBIT; u.volume = vxVolume / 100;
        u.onstart = () => { dit = true; }; u.onend = () => ok(true); u.onerror = e => ok(dit || e.error === "interrupted" || e.error === "canceled"); setTimeout(() => { if (!dit) ok(false); }, 3000);
        speechSynthesis.cancel(); speechSynthesis.speak(u); window._vxU = u;   // gardée, sinon certains navigateurs l'oublient avant la fin
    });
}
function vxTaire() { try { if (window.vxNatif) vxNatif.couper(); else if (vxIci()) speechSynthesis.cancel(); } catch (e) {} }
function vxCapsule(t) {
    let c = document.getElementById("vx-capsule");
    if (!c) { c = document.createElement("div"); c.id = "vx-capsule"; c.innerHTML = '<svg class="vx-onde" viewBox="0 0 24 24" aria-hidden="true">' + VX_ONDE + '</svg><p role="status"></p><button type="button" aria-label="Couper le retour vocal" onclick="vxMuet()"><svg viewBox="0 0 24 24" aria-hidden="true">' + VX_HP + '</svg></button>'; document.body.appendChild(c); void c.offsetWidth; }
    c.querySelector("p").textContent = t; c.classList.add("vu", "parle"); return c;
}
const vxRanger = ms => { clearTimeout(vxT); vxT = setTimeout(() => { const c = document.getElementById("vx-capsule"); if (c) c.classList.remove("vu", "parle"); }, ms); };
/* La fonction appelée partout : phrase dite et écrite si le retour vocal est actif, sinon le petit message habituel */
function vxConfirmer(phrase, simple) {
    if (!vxActif) { toast(simple || phrase); return Promise.resolve(null); }
    const n = ++vxTour, c = vxCapsule(phrase); vxRanger(9000); if (!vxLibre()) { vxRanger(3500); c.classList.remove("parle"); return Promise.resolve(null); }
    return vxParler(phrase).catch(() => false).then(ok => { if (n === vxTour) { c.classList.remove("parle"); vxRanger(ok ? 1400 : 3000); } return ok; });
}
function vxMaj() {
    document.querySelectorAll("[data-vx]").forEach(b => { b.setAttribute("aria-checked", vxActif); b.classList.toggle("vx-on", vxActif); b.querySelector("span").textContent = vxActif ? "oui" : "non"; });
    const c = document.getElementById("vx-carte"); if (c) c.style.display = vxActif ? "" : "none";
    const i = document.getElementById("vx-info"), v = vxVoix(); if (i) i.textContent = (v ? v.name.replace(/\s*\(.*\)$/, "") : "Voix du téléphone") + " • Débit " + String(VX_DEBIT).replace(".", ",") + "x";
    const r = document.getElementById("vx-vol"); if (r) { r.value = vxVolume; r.style.setProperty("--v", vxVolume + "%"); document.getElementById("vx-vol-n").textContent = vxVolume + "\u00a0%"; }
}
function vxRegler(on) { vxActif = on; lsSet("assawin_voix", on ? "oui" : "non"); vxMaj(); }
function vxBasculer() { vxRegler(!vxActif); if (vxActif) vxConfirmer("Retour vocal activé."); else { vxTaire(); vxRanger(0); toast("Retour vocal coupé"); } }
function vxMuet() { vxTour++; vxTaire(); vxRegler(false); vxRanger(0); toast("Retour vocal coupé : la pilule « Retour vocal » le remet"); }
function vxVolumer(v) { vxVolume = +v; lsSet("assawin_voix_volume", String(vxVolume)); vxMaj(); }
function vxTester() {
    const d = new Date(), h = String(d.getHours()).padStart(2, "0") + "h" + String(d.getMinutes()).padStart(2, "0");
    vxConfirmer("Prise de poste enregistrée à " + h + ".").then(ok => { if (ok === false) toast("Aucune voix française sur cet appareil : la phrase s'affiche seulement"); });
}
/* iPhone ne laisse parler qu'après un premier geste : on l'utilise pour préparer la voix, en silence */
document.addEventListener("click", () => { if (vxPret || !vxActif || window.vxNatif || !vxIci()) return; vxPret = true; try { if (!speechSynthesis.speaking) { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); } } catch (e) {} }, true);
if (vxIci() && speechSynthesis.addEventListener) speechSynthesis.addEventListener("voiceschanged", vxMaj);
vxMaj();
