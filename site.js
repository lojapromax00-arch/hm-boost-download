import { criarCena } from "./cena.js";

const $ = (id) => document.getElementById(id);
const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const macio = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const raiz = document.documentElement;

// Versão mais nova direto do GitHub, para o botão baixar o instalador na hora.
fetch("https://api.github.com/repos/lojapromax00-arch/hm-boost-download/releases/latest")
  .then((r) => r.ok ? r.json() : Promise.reject(r.status))
  .then((rel) => {
    const exe = (rel.assets || []).find((a) => /\.exe$/i.test(a.name));
    if (!exe) return;
    document.querySelectorAll(".baixar").forEach((a) => { a.href = exe.browser_download_url; });
    $("info-baixar").textContent = `Versão ${String(rel.tag_name || "").replace(/^v/, "")} · ${(exe.size / 1048576).toFixed(1).replace(".", ",")} MB · Windows 10 e 11`;
  }).catch(() => {});

/* ───── títulos em palavras ───── */
document.querySelectorAll(".sobe").forEach((el) => {
  const txt = el.textContent.trim(); el.setAttribute("aria-label", txt);
  el.innerHTML = txt.split(" ").map((p) => `<span class="pal" aria-hidden="true"><span>${p}</span></span>`).join(" ");
});
const subir = (el, v) => {
  const ps = el._p || (el._p = [...el.querySelectorAll(".pal > span")]), n = ps.length;
  ps.forEach((s, i) => { const t = calmo ? 1 : macio(lim((v * (1 + n * .16) - i * .16))); s.style.transform = `translateY(${((1 - t) * 118).toFixed(2)}%)`; });
};

/* ───── roteiro: onde a câmera fica em cada parada ─────
   x, y: ponto da tela do monitor que ela olha (0,0 = meio) · w: quanto do mundo cabe na largura (menor = mais perto)
   g, e: graus para o lado e para cima · sx, sy: onde esse ponto aparece na janela (-1 a 1) · tela: qual foto está no monitor */
const PC = [
  { x: .55, y: .11, w: .17, g: 0, e: 0, sx: 0, sy: 0, tela: 0, luz: .42 },
  { x: 0, y: .30, w: 7.3, g: 0, e: 2.5, sx: 0, sy: .17, tela: 0, nome: 1 },
  { x: 0, y: 0, w: 4.75, g: -24, e: 3, sx: .43, sy: 0, tela: 0 },
  { x: 0, y: 0, w: 4.6, g: 22, e: 1, sx: -.43, sy: 0, tela: 1 },
  { x: 0, y: -.08, w: 4.9, g: -30, e: -6, sx: .43, sy: -.02, tela: 2 },
  { x: 0, y: 0, w: 4.7, g: 26, e: 7, sx: -.43, sy: 0, tela: 3 },
  { x: 0, y: 0, w: 3.72, g: 0, e: 0, sx: 0, sy: -.07, tela: 4 },
  { x: 0, y: 0, w: 4.6, g: -20, e: 9, sx: .43, sy: 0, tela: 5 },
  { x: 0, y: -.04, w: 4.9, g: 30, e: -5, sx: -.43, sy: 0, tela: 6 },
  { x: .90, y: -.372, w: .10, g: 0, e: 0, sx: 0, sy: 0, tela: 7, limpo: 1 },
];
const emPe = (s, i) => i === 0 ? { ...s, w: .085 } : i === 9 ? { ...s, w: .06 }
  : i === 1 ? { ...s, w: 4.3, y: .25, sy: .12 }
  : { ...s, x: 0, y: 0, w: i === 6 ? 3.35 : 3.9, g: s.g * .8, sx: 0, sy: .40 };
const FIM = [{ x: 0, y: .2, w: 10.5, g: -16, e: 5, sx: 0, sy: .16, tela: 0, nome: 1 }, { x: 0, y: .26, w: 7.2, g: 0, e: 1.5, sx: 0, sy: .30, tela: 0, nome: 1 }];
const FIMPE = [{ ...FIM[0], w: 6.2, sy: .3 }, { ...FIM[1], w: 4.3, sy: .36 }];

// quanto de rolagem cada parte usa, em alturas de janela: [parada, viagem até a próxima]
const TEMPO = [[.12, 1.35], [.35, .9], [.75, .85], [.75, .85], [.75, .85], [.85, .95], [.8, .95], [.75, .85], [.75, 1.25], [.12, 0]];
const INI = []; let TOTAL = 0; for (const [p, v] of TEMPO) { INI.push(TOTAL); TOTAL += p + v; }
const filme = $("filme"), fim = $("fim"), claro = $("claro"), recursos = $("recursos"), trilho = $("trilho");
filme.style.height = `${(TOTAL + 1) * 100}vh`;
$("app").style.top = `${(INI[2] + .25) * 100}vh`;

/* ───── cena ───── */
const pequeno = Math.min(innerWidth, innerHeight) < 600;
const FOTOS = ["f-inicio", "f-diagnostico", "f-modo-jogo", "f-fallen", null, "f-partida", "f-drivers", "f-inicio-claro"].map((n) => n && `img/${n}${pequeno ? "-m" : ""}.webp`);
const q = new URLSearchParams(location.search);
let cena = q.has("leve") ? null : criarCena($("cena"), { forcar: q.has("3d") });
let sujo = true;
const marcar = () => { sujo = true; };

// a tela do jogo: o vídeo do CS2 com a pastilha de FPS do overlay por cima
const jogo = document.createElement("canvas"); jogo.width = 1280; jogo.height = 720;
const jx = jogo.getContext("2d", { alpha: false });
const foto = new Image(), video = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, preload: "none", src: "img/cs2-overlay.mp4" });
let fpsJogo = 302, trocaFps = 0, quadroNovo = false;
const aoQuadro = () => { quadroNovo = true; if (video._on) video.requestVideoFrameCallback(aoQuadro); };   // o vídeo tem menos quadros que a tela: só copia quando chega um novo
function pintarJogo(t) {
  const f = video.readyState >= 2 ? video : foto.complete && foto.naturalWidth ? foto : null;
  if (!f) return false;
  const w = f.videoWidth || f.naturalWidth, h = f.videoHeight || f.naturalHeight, e = Math.max(1280 / w, 720 / h);
  jx.drawImage(f, (1280 - w * e) / 2, (720 - h * e) / 2, w * e, h * e);
  if (t > trocaFps) { trocaFps = t + 500; fpsJogo = Math.round(302 + Math.sin(t / 900) * 7 + Math.random() * 4); }
  jx.fillStyle = "rgba(14,16,22,.82)"; jx.beginPath(); jx.roundRect(1112, 26, 142, 58, 18); jx.fill();
  jx.fillStyle = "#fff"; jx.font = '600 33px "Segoe UI Variable Display","Segoe UI",system-ui'; jx.textBaseline = "alphabetic"; jx.textAlign = "left"; jx.fillText(fpsJogo, 1129, 66);
  jx.fillStyle = "rgba(235,235,245,.6)"; jx.font = '600 14px "Segoe UI",system-ui'; jx.fillText("FPS", 1194, 66);
  return true;
}
foto.onload = () => { if (pintarJogo(0) && cena) { cena.dinamica(4, jogo); marcar(); } };

const leve = $("leve-tela"); let imgs = [];
function modoLeve() {
  cena = null; raiz.classList.remove("com3d"); raiz.classList.add("sem3d");
  imgs = FOTOS.map((f, i) => { const im = f ? new Image() : jogo; if (f) { im.alt = ""; im.src = f; } else foto.src = "img/cs2-mirage.jpg"; im.style.visibility = i ? "hidden" : ""; leve.append(im); return im; });
  marcar();
}
if (cena) {
  cena.carregar(0, FOTOS[0]).then(() => {
    raiz.classList.add("com3d"); marcar();
    foto.src = "img/cs2-mirage.jpg";
    // as outras telas entram uma de cada vez, sem travar a primeira
    return FOTOS.reduce((p, f, i) => p.then(() => i && f ? cena && cena.carregar(i, f).then(marcar).then(() => new Promise((r) => setTimeout(r, 60))) : 0), Promise.resolve());
  }).then(() => { aquecer(); }).catch(() => { if (!raiz.classList.contains("com3d")) modoLeve(); });
  $("cena").addEventListener("webglcontextlost", (e) => { e.preventDefault(); modoLeve(); });
} else modoLeve();

// desenha cada tela uma vez, escondido pelo quadro seguinte, para a placa de vídeo já ter tudo pronto
function aquecer() {
  video.preload = "auto"; video.load();
  let i = 0; const um = () => { if (!cena || i >= FOTOS.length) { precarregar(); return; } esquenta = i++; marcar(); setTimeout(um, 120); }; um();
}
let esquenta = -1, precarregou = false;
function precarregar() {
  if (precarregou) return; precarregou = true;
  [...document.querySelectorAll(".trilho img")].reduce((p, im) => p.then(() => { im.loading = "eager"; return im.decode().catch(() => {}); }), Promise.resolve());
}

/* ───── câmera ───── */
let LJ = innerWidth, AJ = innerHeight, retrato = false, qualidade = 1;
function medir() {
  LJ = raiz.clientWidth; AJ = $("palco").clientHeight; retrato = LJ / AJ < .9 || LJ <= 760;
  if (cena) {
    const teto = Math.sqrt(2.3e6 / (LJ * AJ)), e = Math.min(devicePixelRatio || 1, 1.5, teto) * qualidade;
    cena.tamanho(Math.max(2, Math.round(LJ * e)), Math.max(2, Math.round(AJ * e)));
  }
  marcar();
}
function entre(A, B, t) {
  const k = macio(t), w = Math.exp(mix(Math.log(A.w), Math.log(B.w), k));
  // ao afastar ou aproximar muito, o ponto olhado acompanha o zoom: a câmera parece recuar em linha reta
  const r = B.w / A.w, pe = r > 3 || r < 1 / 3 ? (w - A.w) / (B.w - A.w) : k;
  const m = (c, d = 0) => mix(A[c] ?? d, B[c] ?? d, k);
  return { x: mix(A.x, B.x, pe), y: mix(A.y, B.y, pe), w, g: m("g"), e: m("e"), sx: mix(A.sx, B.sx, pe), sy: mix(A.sy, B.sy, pe), nome: m("nome"), luz: m("luz", 1),
    limpo: (B.limpo || 0) * lim((k - .86) / .14), a: A.tela, b: B.tela, rola: A.tela === B.tela ? 0 : macio(lim(B.limpo ? t / .34 : (t - .18) / .64)) };
}
let mx = 0, my = 0, mxs = 0, mys = 0;
if (matchMedia("(hover: hover)").matches && !calmo) addEventListener("pointermove", (e) => { mx = e.clientX / LJ * 2 - 1; my = e.clientY / AJ * 2 - 1; marcar(); }, { passive: true });

function fotografar(s, t) {
  const foco = retrato ? 2.3 : 1.95;
  // em janela muito larga e baixa, afasta para a tela caber na altura
  const asp = LJ / AJ, w = s.w > 1 && !retrato ? s.w * Math.max(1, asp / 1.86) : s.w;
  const dist = w * foco / 2, solto = lim((w - .5) / 3);
  const g = (s.g + mxs * 3.2 * solto) * Math.PI / 180, e = (s.e - mys * 1.8 * solto) * Math.PI / 180;
  const ay = 1.34 + s.y;
  const cam = [s.x + Math.sin(g) * Math.cos(e) * dist, Math.max(.16, ay + Math.sin(e) * dist), Math.cos(g) * Math.cos(e) * dist];
  if (cena) {
    if (esquenta >= 0) { cena.desenhar({ cam: [0, 1.5, 7], alvo: [0, 1.4, 0], desl: [0, 0], foco, rola: 0, a: esquenta, b: esquenta, nome: 1, limpo: 0, luz: 1, tempo: 0, nomeT: 1 }); esquenta = -1; }
    cena.desenhar({ cam, alvo: [s.x, ay, 0], desl: [s.sx, s.sy], foco, rola: s.rola, a: s.a, b: s.b, nome: s.nome, limpo: s.limpo, luz: s.luz, tempo: t / 1000, nomeT: retrato ? .48 : 1 });
  } else {
    const px = LJ * 3.2 / w, esc = Math.min(px / 1000, 7), perto = px / 1000 > 7 ? 7 : esc;
    leve.style.transform = `translate(${(s.sx * LJ / 2).toFixed(1)}px, ${(-s.sy * AJ / 2).toFixed(1)}px) scale(${perto.toFixed(4)}) rotateY(${(-s.g * .8).toFixed(2)}deg) translate(${(-s.x / 3.2 * 1000).toFixed(1)}px, ${(s.y / 3.2 * 1000).toFixed(1)}px)`;
    leve.style.setProperty("--limpo", s.limpo ? lim(s.limpo * 1.2) : 0);
    imgs.forEach((im, i) => { const on = i === s.a || i === s.b; im.style.visibility = on ? "" : "hidden"; if (on) im.style.transform = `translateY(${i === s.a ? -s.rola * 104 : (1 - s.rola) * 104}%)`; });
    if (s.a === s.b) imgs[s.a].style.transform = "none";
  }
}

/* ───── textos presos à rolagem ───── */
const caps = [...document.querySelectorAll(".quadro > [data-cap]")].map((el) => ({ el, i: +el.dataset.cap, t: el.querySelector(".sobe"), resto: [...el.children].filter((c) => !c.classList.contains("sobe")) }));
const sombra = $("sombra"), conta = $("conta-fps"); let capAgora = "";
function textos(p) {
  let sob = 0, nome = "O app";
  for (const c of caps) {
    const [parada, viagem] = TEMPO[c.i], antes = c.i ? TEMPO[c.i - 1][1] : 1, ini = INI[c.i];
    const entra = c.i ? lim((p - (ini - antes * .42)) / (antes * .42 + parada * .25)) : 1;
    const sai = lim((p - (ini + parada)) / (viagem * (c.i ? .34 : .3)));
    const vis = entra > 0 && sai < 1;
    c.el.style.visibility = vis ? "visible" : "hidden";
    if (!vis) continue;
    if (c.i > 1 && sai < .5 && entra > .3) nome = c.el.dataset.nome;
    c.el.style.opacity = (1 - macio(sai)).toFixed(3);
    c.el.style.transform = `translateY(${(-macio(sai) * 12).toFixed(2)}vh)`;
    if (c.t) subir(c.t, c.i ? entra : 1);
    c.resto.forEach((r) => { const k = c.i ? macio(lim((entra - .35) / .65)) : 1; r.style.opacity = k.toFixed(3); r.style.transform = `translateY(${((1 - k) * 34).toFixed(1)}px)`; });
    if (c.i === 5) conta.textContent = Math.round(mix(281, 306, macio(lim((p - ini + .1) / (parada * .8)))));
    if (c.i === 6) sob = Math.max(sob, Math.min(entra * 1.4, 1) * (1 - sai));
    else if (retrato && c.i > 0) sob = Math.max(sob, Math.min(entra * 1.4, 1) * (1 - sai));
  }
  sombra.style.opacity = sob.toFixed(3);
  if (nome !== capAgora) { capAgora = nome; document.body.dataset.cap = nome; }
}

/* ───── parte clara ───── */
const man = $("manifesto"); man.setAttribute("aria-label", man.textContent);
man.innerHTML = man.textContent.trim().split(" ").map((w) => `<span aria-hidden="true">${w}</span>`).join(" ");
const pals = [...man.children], figs = [...trilho.querySelectorAll("figure")], itens = [...document.querySelectorAll(".intocados li")];
let larguraTrilho = 0;
function medirTrilho() { larguraTrilho = Math.max(0, trilho.scrollWidth - LJ); recursos.style.height = `${larguraTrilho * (retrato ? .8 : .72) + AJ * 1.25}px`; figs.forEach((f) => { f._x = f.offsetLeft; f._w = f.offsetWidth; }); }
function partesClaras() {
  const r = recursos.getBoundingClientRect();
  if (r.top < AJ && r.bottom > 0) {
    const x = lim(-r.top / (r.height - innerHeight)) * larguraTrilho;
    trilho.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`;
    if (!calmo) figs.forEach((f) => { const d = lim((f._x - x - LJ * .18) / (LJ * .82), 0, 1); f.style.transform = `translateY(${(d * 11).toFixed(2)}vh) rotate(${(d * 5).toFixed(2)}deg) scale(${(1 - d * .12).toFixed(3)})`; });
  }
  const m = man.getBoundingClientRect();
  if (m.top < AJ && m.bottom > 0) {
    const k = lim((AJ * .82 - m.top) / (m.height + AJ * .34)) * pals.length;
    pals.forEach((s, i) => { const t = lim(k - i); s.style.color = t >= 1 ? "#0b1020" : t <= 0 ? "#c9d1e2" : `rgb(${mix(201, 11, t) | 0},${mix(209, 16, t) | 0},${mix(226, 32, t) | 0})`; });
  }
  if (!calmo) itens.forEach((li) => { const b = li.getBoundingClientRect(); if (b.top < AJ * 1.05 && b.bottom > 0) li.style.setProperty("--x", `${(macio(lim((b.top - AJ * .55) / (AJ * .5))) * 16).toFixed(2)}vw`); });
}
const visto = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visto"); visto.unobserve(e.target); } }), { threshold: .12 });
document.querySelectorAll(".surge").forEach((el) => visto.observe(el));

/* ───── navegação ───── */
const links = [...document.querySelectorAll("#barra nav a")];
function navegacao(y) {
  const c = claro.getBoundingClientRect();
  raiz.classList.toggle("dia", c.top < 60 && c.bottom > 60 || (c.top > 0 && pAlvo > INI[9] - .74));
  raiz.classList.toggle("solto", recursos.getBoundingClientRect().bottom < innerHeight);
  let at = "topo";
  for (const l of links) { const a = $(l.dataset.p); if (a.getBoundingClientRect().top <= AJ * .45) at = l.dataset.p; }
  links.forEach((l) => { const on = l.dataset.p === at; l.classList.toggle("on", on); on ? l.setAttribute("aria-current", "true") : l.removeAttribute("aria-current"); });
}

/* ───── um quadro por vez, e só quando algo mudou ───── */
let pAlvo = 0, p = -1, fAlvo = 0, f = 0, ultT = 0, ultY = -1, lentos = 0, vistos = 0;
const fimTit = fim.querySelector(".sobe");
function quadro(t) {
  requestAnimationFrame(quadro);
  const dt = Math.min(64, t - ultT); ultT = t;
  const y = scrollY, rolou = y !== ultY;
  if (rolou) {
    ultY = y; marcar();
    pAlvo = lim(y / innerHeight, 0, TOTAL);
    const r = fim.getBoundingClientRect(); fAlvo = lim((innerHeight - r.top) / (r.height * .86));
    const ab = calmo ? 1 : macio(lim((pAlvo - TOTAL + .30) / .28)); claro.style.setProperty("--abre", ab.toFixed(3)); claro.classList.toggle("cheio", y >= filme.offsetHeight - innerHeight - 1);
    partesClaras(); navegacao(y);
  }
  if (!sujo && !video._on) return;
  const k = calmo ? 1 : 1 - Math.exp(-dt / 95);
  if (p < 0) { p = pAlvo; f = fAlvo; }
  p = Math.abs(pAlvo - p) < .0006 || Math.abs(pAlvo - p) > 3 ? pAlvo : p + (pAlvo - p) * k;
  f = Math.abs(fAlvo - f) < .0006 ? fAlvo : f + (fAlvo - f) * k;
  mxs += (mx - mxs) * k * .5; mys += (my - mys) * k * .5;
  const parado = p === pAlvo && f === fAlvo && Math.abs(mx - mxs) + Math.abs(my - mys) < .004;

  const noFilme = filme.getBoundingClientRect().bottom > 0, noFim = fim.getBoundingClientRect().top < innerHeight;
  let s = null;
  if (noFilme) {
    let i = INI.length - 1; while (i > 0 && p < INI[i]) i--;
    const [parada, viagem] = TEMPO[i], cena_ = retrato ? PC.map(emPe) : PC;
    let l = viagem ? lim((p - INI[i] - parada) / viagem) : 0; if (calmo) l = l < .5 ? 0 : 1;
    s = entre(cena_[i], cena_[Math.min(i + 1, PC.length - 1)], l);
    if (i === PC.length - 1) s.limpo = 1;
    textos(p);
  } else if (noFim) {
    const F = retrato ? FIMPE : FIM; s = entre(F[0], F[1], calmo ? 1 : f); subir(fimTit, lim((f - .45) / .45));
  }
  // o vídeo do jogo só toca enquanto está no monitor
  const comJogo = !!s && noFilme && (s.a === 4 || s.b === 4) && !(s.a === 4 && s.rola === 1) && !(s.b === 4 && s.a !== 4 && s.rola === 0);
  if (comJogo !== !!video._on) { video._on = comJogo; if (comJogo && !calmo) { video.play().catch(() => {}); if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(aoQuadro); } else video.pause(); }
  if (s && cena) {
    if (comJogo && (quadroNovo || !video.requestVideoFrameCallback)) { quadroNovo = false; if (pintarJogo(t)) cena.dinamica(4, jogo); }
    // se o PC não acompanha, a cena perde resolução; se nem assim, vira a versão leve
    vistos++; if (dt > 26) lentos++;
    if (vistos >= 40) {
      if (lentos > 22) { if (qualidade > .5) { qualidade *= .78; medir(); } else if (dt > 45) { modoLeve(); } }
      vistos = lentos = 0;
    }
  }
  if (s) fotografar(s, t);
  sujo = !parado;
}
addEventListener("resize", () => { medir(); medirTrilho(); ultY = -1; });
addEventListener("load", () => { medirTrilho(); ultY = -1; });
medir(); medirTrilho(); textos(0); raiz.classList.add("pronto");
requestAnimationFrame(quadro);
if (q.has("3d")) window.hm = { PC, FIM, INI, TEMPO, marcar, get cena() { return cena; } };
