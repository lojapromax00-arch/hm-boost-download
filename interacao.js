// O que a pessoa pode mexer no site (pedido dele em 14/12: "uma flash bang do cs sendo tacada na cara... faça o site todo interativo"):
// - a flash: na troca do app para o modo claro (no lugar do círculo de luz) e na tecla F, que é o bind da flash na config do FalleN;
// - a mira do FalleN como cursor na parte dele, com marcador de acerto no clique;
// - as telas de "Mais telas" inclinam com o mouse, e os botões de baixar puxam um pouco para o cursor;
// - a pastilha de FPS vai para qualquer canto arrastando, como o overlay do app (menos em cima à esquerda, onde fica o radar do CS2).
// Tudo só com transform e opacity (nada de filter nem backdrop-filter, que pesavam no site). Quem pede menos movimento no Windows não vê flash.

import { criarGranada } from "./granada.js";

const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
const $ = (id) => document.getElementById(id);
if (mouse) document.documentElement.classList.add("com-mouse");

/* ───── a flash ─────
   A granada é o modelo 3D da flash do CS2 (granada.js), desenhada numa tela própria por cima da página.
   Ela sai pequena do meio, já sem o pino, solta a alavanca, sobe girando e vem para a cara de quem visita;
   ao chegar fica branca e o clarão cobre tudo e some devagar, como no jogo. Um clarão só por vez, com intervalo.
   O modelo (~0,6 MB) só é baixado quando a página fica parada um pouco, ou na primeira flash. */
const camada = document.createElement("div");
camada.id = "flash"; camada.setAttribute("aria-hidden", "true");
camada.innerHTML = `<canvas class="fb-tela"></canvas><div class="fb-luz"></div>`;
document.body.append(camada);
const tela3d = camada.querySelector(".fb-tela"), luz = camada.querySelector(".fb-luz");
let g3 = null;
function granada3d() {
  if (g3 === null) {
    try { g3 = criarGranada(tela3d) || false; } catch { g3 = false; }
    if (g3) g3.carregar.catch(() => { g3 = false; });
  }
  return g3;
}
if (!calmo) {
  const cedo = () => granada3d();
  addEventListener("load", () => setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(cedo, { timeout: 4000 }) : cedo()), 2500), { once: true });
}
let ultimaFlash = -1e9, voando = 0;
const VOO = 720;
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function voar(lado) {
  const g = granada3d(), ini = performance.now();
  if (!g || !g.pronta) return false;
  cancelAnimationFrame(voando);
  const passo = (agora) => {
    const t = Math.min(1, (agora - ini) / VOO), W = innerWidth, H = innerHeight;
    // sobe num arco e depois vem direto para a câmera (o tamanho cresce como perspectiva de verdade)
    const sobe = Math.sin(Math.min(t / .62, 1) * Math.PI / 2), desce = suave(.5, 1, t);
    const x = W / 2 + lado * W * .09 * Math.sin(t * Math.PI * .9) - lado * W * .02 * desce;
    const y = H * .5 - H * .24 * sobe + H * .3 * desce * desce;
    const alt = H * .1 * Math.pow(20, Math.pow(t, 2.2));
    g.desenhar({
      x, y, alt,
      rx: lado * (.5 + t * 7.2), ry: t * 5.4 + .6, rz: lado * .35,
      alav: suave(.04, .5, t), pino: false, luz: suave(.86, 1, t),
    });
    if (t < 1) voando = requestAnimationFrame(passo); else g.limpar();
  };
  voando = requestAnimationFrame(passo);
  return true;
}
/** Joga a flash. Devolve quantos ms faltam para o clarão cobrir a tela, ou -1 se não jogou (pouco movimento ou outra no ar). */
export function flash() {
  const agora = performance.now();
  if (calmo || agora - ultimaFlash < 2800) return -1;
  ultimaFlash = agora;
  luz.getAnimations().forEach((a) => a.cancel());
  camada.classList.add("on");
  // sem o modelo pronto (ainda baixando ou sem WebGL2), vai só o clarão, mais cedo
  const voo = voar(Math.random() < .5 ? -1 : 1) ? VOO - 40 : 160;
  // o clarão: chega de uma vez, segura um pouco e some devagar (rápido no começo, arrastado no fim)
  const total = 2600 + voo, a = voo / total;
  luz.animate([
    { opacity: 0 }, { opacity: 0, offset: a }, { opacity: 1, offset: a + .03 }, { opacity: 1, offset: a + .16 },
    { opacity: .55, offset: a + .32 }, { opacity: .2, offset: a + .5 }, { opacity: 0 },
  ], { duration: total, fill: "forwards" }).finished.then(() => {
    camada.classList.remove("on");
    luz.getAnimations().forEach((x) => x.cancel());
  }).catch(() => {});
  return voo;
}

// F joga a flash, como no bind dele (fora de campo de texto e sem Ctrl/Alt)
addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || (e.key !== "f" && e.key !== "F")) return;
  if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]")) return;
  if (flash() >= 0) dicaF?.classList.add("usou");
});
const dicaF = $("tecla-f");
dicaF?.addEventListener("click", () => { if (flash() >= 0) dicaF.classList.add("usou"); });
if (calmo && dicaF) dicaF.hidden = true;

/* ───── a mira do FalleN como cursor, na parte dele ───── */
if (mouse && !calmo) {
  addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || document.body.dataset.cap !== "Config do FalleN" || e.target.closest("a, button, #barra")) return;
    const m = document.createElement("i"); m.className = "acerto"; m.style.left = `${e.clientX}px`; m.style.top = `${e.clientY}px`;
    document.body.append(m); m.animate([{ transform: "translate(-50%, -50%) scale(.6)", opacity: 1 }, { transform: "translate(-50%, -50%) scale(1.15)", opacity: 1, offset: .35 }, { transform: "translate(-50%, -50%) scale(1.25)", opacity: 0 }],
      { duration: 380, easing: "ease-out" }).finished.then(() => m.remove());
  });
}

/* ───── telas que inclinam e botões que puxam ───── */
if (mouse && !calmo) {
  document.querySelectorAll(".trilho figure").forEach((f) => {
    const img = f.querySelector("img"); if (!img) return;
    f.addEventListener("pointermove", (e) => {
      const r = f.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      img.style.transform = `perspective(1100px) rotateY(${(x * 9).toFixed(2)}deg) rotateX(${(-y * 7).toFixed(2)}deg) scale(1.025)`;
      f.classList.add("inclina");
    });
    f.addEventListener("pointerleave", () => { img.style.transform = ""; f.classList.remove("inclina"); });
  });
  document.querySelectorAll(".botao.baixar, .pegar").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      b.style.translate = `${(x * .18).toFixed(1)}px ${(y * .3).toFixed(1)}px`;
    });
    b.addEventListener("pointerleave", () => { b.style.translate = ""; });
  });
}

/* ───── a pastilha de FPS vai para o canto que a pessoa quiser ───── */
const ov = $("hmov");
if (ov) {
  const CANTO = "hm-site-canto", aviso = document.createElement("span");
  aviso.className = "hmov-aviso"; ov.append(aviso);
  const porCanto = (c) => { if (c === "sd" || c === "id" || c === "ie") ov.dataset.canto = c; };
  porCanto(localStorage.getItem(CANTO) || "id");
  let ini = null, arrastou = false, semClique = false, avisoT = 0;
  const avisar = (txt) => { aviso.textContent = txt; aviso.classList.add("on"); clearTimeout(avisoT); avisoT = setTimeout(() => aviso.classList.remove("on"), 3600); };
  ov.addEventListener("pointerdown", (e) => { if (e.button !== 0) return; ini = [e.clientX, e.clientY]; arrastou = false; });
  ov.addEventListener("pointermove", (e) => {
    if (!ini) return;
    const dx = e.clientX - ini[0], dy = e.clientY - ini[1];
    if (!arrastou && Math.hypot(dx, dy) < 7) return;
    if (!arrastou) { arrastou = true; ov.setPointerCapture(e.pointerId); ov.classList.add("arrasta"); }
    ov.style.translate = `${dx}px ${dy}px`;
  });
  const soltar = (e) => {
    if (!ini) return; ini = null;
    if (!arrastou) return;
    semClique = true; ov.classList.remove("arrasta"); ov.style.translate = "";
    const cima = e.clientY < innerHeight / 2, esq = e.clientX < innerWidth / 2;
    if (cima && esq) { porCanto("sd"); avisar("No CS2 o radar fica aí. O overlay do app vai para a direita."); }
    else { porCanto(`${cima ? "s" : "i"}${esq ? "e" : "d"}`); avisar(ov.dataset.canto === "sd" ? "Aqui é onde o overlay do app fica no jogo." : "Pronto. No app você escolhe o canto também."); }
    localStorage.setItem(CANTO, ov.dataset.canto);
  };
  ov.addEventListener("pointerup", soltar); ov.addEventListener("pointercancel", soltar);
  // depois de arrastar, o clique que vem junto não abre o painel
  addEventListener("click", (e) => { if (semClique && ov.contains(e.target)) { e.stopPropagation(); e.preventDefault(); } semClique = false; }, true);
}
