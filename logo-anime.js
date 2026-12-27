/* Logo animé. Ouverture : une fois par lancement, le W se trace, le nom sort, « Droit au but. » s'affiche, puis l'écran s'efface (2,2 s, un toucher la passe).
   L'application se charge dessous pendant ce temps. En-tête : un reflet toutes les 6 s, ressort au toucher. Rien ne bouge si le téléphone demande moins d'animations. */
(() => {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const BLEU = "M77 140H172L183 166H122L177 268L257 127L318 238L301 265L256 187L177 327Z", BLANC = "M340 140H435L307 381L256 295L207 384L191 352L256 235L307 323L391 166H328Z";
    const racine = document.documentElement, style = document.createElement("style");
    style.textContent = `
@font-face{font-family:"Inter Assawin";font-weight:700;src:url(data:font/woff2;base64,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) format("woff2")}
@font-face{font-family:"Inter Assawin";font-weight:400;src:url(data:font/woff2;base64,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) format("woff2")}
#awo{position:fixed;inset:0;z-index:20000;display:grid;place-items:center;background:radial-gradient(80% 50% at 50% 50%,#1F2E3A,#10171B) #10171B;cursor:pointer}
#awo.fin{opacity:0;transition:opacity .25s ease-out;pointer-events:none}
.awo-l{font:700 min(11.2vw,58px)/1 "Inter Assawin",system-ui,sans-serif;width:7.72em;display:flex;align-items:center;color:#F3F6F8;visibility:hidden}
.va .awo-l{visibility:visible}
.awo-w{flex:none;width:2.05em;filter:drop-shadow(0 0 .17em rgba(26,115,232,.5))} .awo-w svg{display:block;width:100%;overflow:visible}
.awo-w *{transform-box:view-box;transform-origin:256px 256px}
.awo-t{fill:none;stroke:#fff;stroke-width:50;stroke-miterlimit:6;stroke-dasharray:1 1.2}
.awo-x{flex:none;width:4.75em;margin-left:.16em} .awo-n{display:flex;letter-spacing:-.015em;line-height:1.06;overflow:hidden}
.awo-d{font-size:.345em;font-weight:400;letter-spacing:.115em;color:#AAB5BD;margin-top:.35em}
.awo-s{flex:none;width:.76em;height:1.42em;background:linear-gradient(#4B97FF,#1A73E8 45%,transparent);clip-path:polygon(88% 0,100% 0,10% 100%,4% 100%)}
.va .awo-t1{animation:awo-trace .5s cubic-bezier(.6,0,.2,1) both} .va .awo-t2{animation:awo-trace .5s cubic-bezier(.6,0,.2,1) .18s both}
.va .awo-g{animation:awo-g .74s linear both} .va .awo-d2{animation:awo-d2 .74s linear both}
.va .awo-w{animation:awo-place .42s cubic-bezier(.7,0,.15,1) .84s both}
.va .awo-n i{font-style:normal;animation:awo-nom .38s cubic-bezier(.16,.9,.3,1) calc(1.08s + var(--n)*.03s) both}
.va .awo-s{animation:awo-file .3s cubic-bezier(.7,0,.2,1) 1.26s both} .va .awo-d{animation:awo-lit .36s ease-out 1.36s both}
@keyframes awo-trace{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes awo-g{0%,66%{transform:translate(-30px,0)}84%{transform:translate(5px,0)}93%{transform:translate(-1.5px,0)}100%{transform:none}}
@keyframes awo-d2{0%,66%{transform:translate(30px,0)}84%{transform:translate(-5px,0)}93%{transform:translate(1.5px,0)}100%{transform:none}}
@keyframes awo-place{from{transform:translateX(2.84em) scale(1.55)}to{transform:none}}
@keyframes awo-nom{from{transform:translateX(-.3em);opacity:0}to{transform:none;opacity:1}}
@keyframes awo-file{from{transform:translate(-.5em,.9em);opacity:0}to{transform:none;opacity:1}}
@keyframes awo-lit{from{opacity:0;clip-path:inset(0 100% 0 0)}to{opacity:1;clip-path:inset(0)}}
.aw-ouv .login-brand img.assawin-mark{animation:none}
.logo-aw{overflow:visible} .logo-aw .awo-e{animation:awo-reflet 6s cubic-bezier(.4,0,.3,1) infinite}
@keyframes awo-reflet{0%,82%{transform:none}100%{transform:translateX(270px)}}
.logo-aw.awo-r .l1{animation:awo-r1 .62s linear} .logo-aw.awo-r .l2{animation:awo-r2 .62s linear}
@keyframes awo-r1{22%{transform:translate(-10px,-4px)}52%{transform:translate(3px,1px)}72%{transform:translate(-1.5px,-.5px)}88%{transform:translate(.5px,0)}}
@keyframes awo-r2{22%{transform:translate(10px,4px)}52%{transform:translate(-3px,-1px)}72%{transform:translate(1.5px,.5px)}88%{transform:translate(-.5px,0)}}`;
    document.head.appendChild(style);

    let dejaVue = false;
    try { dejaVue = sessionStorage.getItem("assawin_ouverture") === "1"; sessionStorage.setItem("assawin_ouverture", "1"); } catch (e) {}
    if (!dejaVue) {
        const cadre = 'maskUnits="userSpaceOnUse" x="40" y="104" width="432" height="304"', o = document.createElement("div");
        racine.classList.add("aw-ouv");   // l'ancienne chute du logo de connexion ne se joue pas en plus
        o.id = "awo"; o.setAttribute("aria-hidden", "true");
        o.innerHTML = `<div class="awo-l"><div class="awo-w"><svg viewBox="70 120 372 272"><defs>
<mask id="awo-m1" ${cadre}><path class="awo-t awo-t1" pathLength="1" d="M190 153H100L177 297.5L256.5 157L318 266"/></mask><mask id="awo-m2" ${cadre}><path class="awo-t awo-t2" pathLength="1" d="M320 153H413L307 352L256 265L192 381"/></mask>
<linearGradient id="awo-b" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#4B97FF"/><stop offset=".5" stop-color="#1A73E8"/><stop offset="1" stop-color="#1560CC"/></linearGradient>
<linearGradient id="awo-c" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#F1F4F6"/><stop offset="1" stop-color="#C9D0D6"/></linearGradient></defs>
<g class="awo-g"><path fill="url(#awo-b)" mask="url(#awo-m1)" d="${BLEU}"/></g><g class="awo-d2"><path fill="url(#awo-c)" mask="url(#awo-m2)" d="${BLANC}"/></g></svg></div>
<div class="awo-x"><div class="awo-n">${[..."ASSAWIN"].map((c, n) => `<i style="--n:${n}">${c}</i>`).join("")}</div><div class="awo-d">DROIT AU BUT.</div></div><span class="awo-s"></span></div>`;
        const fermer = () => { if (o.classList.contains("fin")) return; o.classList.add("fin"); setTimeout(() => o.remove(), 300); };
        const lancer = () => { if (o.classList.contains("va")) return; o.classList.add("va"); setTimeout(fermer, 2000); };
        o.addEventListener("click", fermer);
        document.body.appendChild(o);
        document.addEventListener("DOMContentLoaded", () => requestAnimationFrame(() => requestAnimationFrame(lancer)));
        setTimeout(lancer, 1500); setTimeout(fermer, 4000);   // l'application n'attend jamais l'animation
    }

    document.addEventListener("DOMContentLoaded", () => {
        const s = document.querySelector("header .logo-aw"); if (!s) return;
        const pts = [...s.querySelectorAll("polygon")].map(p => `<polygon points="${p.getAttribute("points")}"/>`).join("");
        s.insertAdjacentHTML("beforeend", `<defs><clipPath id="awo-h">${pts}</clipPath><linearGradient id="awo-hg"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><g clip-path="url(#awo-h)"><g class="awo-e"><polygon fill="url(#awo-hg)" points="70,505 112,505 82,645 40,645"/></g></g>`);
        s.addEventListener("animationend", e => { if (e.animationName === "awo-r2") s.classList.remove("awo-r"); });
        s.parentNode.addEventListener("pointerdown", () => { s.classList.remove("awo-r"); void s.getBoundingClientRect(); s.classList.add("awo-r"); });
    });
})();
