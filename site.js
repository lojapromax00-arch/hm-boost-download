import { criarCena } from "./cena.js";
import { flash } from "./interacao.js";

const $ = (id) => document.getElementById(id);
const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const macio = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const raiz = document.documentElement;
let MB = 5.3;   // tamanho do instalador; o de verdade chega logo abaixo

// Versão mais nova direto do GitHub, para o botão baixar o instalador na hora.
fetch("https://api.github.com/repos/lojapromax00-arch/hm-boost-download/releases/latest")
  .then((r) => r.ok ? r.json() : Promise.reject(r.status))
  .then((rel) => {
    const exe = (rel.assets || []).find((a) => /\.exe$/i.test(a.name));
    if (!exe) return;
    document.querySelectorAll(".baixar").forEach((a) => { a.href = exe.browser_download_url; });
    const v = String(rel.tag_name || "").replace(/^v/, ""), mb = (exe.size / 1048576).toFixed(1); MB = +mb;
    $("info-baixar").textContent = `Versão ${v} · ${mb.replace(".", ",")} MB · Windows 10 e 11`;
    // a demonstração de instalar mostra a versão e o tamanho de hoje, sem precisar mexer no site a cada versão
    document.querySelectorAll(".v-num").forEach((e) => { e.textContent = v; });
    document.querySelectorAll(".v-mb").forEach((e) => { e.textContent = mb.replace(".", ","); });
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
   g, e: graus para o lado e para cima · sx, sy: onde esse ponto aparece na janela (-1 a 1) */
const PC = [
  { x: 0, y: .1, w: 6.3, g: -24, e: 5, sx: .47, sy: .05 },
  { x: 0, y: .30, w: 7.3, g: 0, e: 2.5, sx: 0, sy: .17, nome: 1 },
  { x: 0, y: 0, w: 4.75, g: -24, e: 3, sx: .43, sy: 0 },
  { x: 0, y: 0, w: 4.6, g: 22, e: 1, sx: -.43, sy: 0 },
  { x: 0, y: -.08, w: 4.9, g: -30, e: -6, sx: .43, sy: -.02 },
  { x: 0, y: 0, w: 4.7, g: 26, e: 7, sx: -.43, sy: 0 },
  { x: 0, y: 0, w: 3.72, g: 0, e: 0, sx: 0, sy: -.07 },
  { x: 0, y: 0, w: 4.6, g: -20, e: 9, sx: .43, sy: 0 },
  { x: 0, y: -.04, w: 4.9, g: 30, e: -5, sx: -.43, sy: 0 },
  { x: .90, y: -.372, w: .10, g: 0, e: 0, sx: 0, sy: 0, limpo: 1 },
];
const emPe = (s, i) => i === 0 ? { ...s, w: 4.7, g: -14, sx: 0, sy: .6 } : i === 9 ? { ...s, w: .06 }
  : i === 1 ? { ...s, w: 4.3, y: .25, sy: .12 }
  : { ...s, x: 0, y: 0, w: i === 6 ? 3.35 : 3.9, g: s.g * .8, sx: 0, sy: .40 };
const FIM = [{ x: 0, y: .2, w: 10.5, g: -16, e: 5, sx: 0, sy: .16, nome: 1 }, { x: 0, y: .26, w: 7.2, g: 0, e: 1.5, sx: 0, sy: .30, nome: 1 }];
const FIMPE = [{ ...FIM[0], w: 6.2, sy: .3 }, { ...FIM[1], w: 4.3, sy: .36 }];

// quanto de rolagem cada parte usa, em alturas de janela: [parada, viagem até a próxima]
const TEMPO = [[.12, .85], [.35, .9], [1.7, .85], [1.15, .85], [.75, .85], [.85, .95], [.8, .95], [.95, .85], [1, 1.3], [.12, 0]];
const INI = []; let TOTAL = 0; for (const [p, v] of TEMPO) { INI.push(TOTAL); TOTAL += p + v; }
const filme = $("filme"), fim = $("fim"), claro = $("claro"), recursos = $("recursos"), trilho = $("trilho");
filme.style.height = `${(TOTAL + 1) * 100}vh`;
$("app").style.top = `${(INI[2] + .25) * 100}vh`;

/* ───── o mouse que usa o app dentro do monitor ─────
   A rolagem leva o mouse até o botão; quando ele chega, o app responde como na vida real.
   Os pontos vêm das fotos (frações da tela), e cada passo diz qual foto o app mostra depois do clique. */
const PT = {"otimizar":[0.2935,0.6817],"confirmar":[0.2555,0.4917],"fechar-pronto":[0.2513,0.4917],"menu-diagnostico":[0.0926,0.5573],"corrigir":[0.9108,0.7096],"manter":[0.3725,0.6262],"menu-jogo":[0.0374,0.2341],"chave":[0.3361,0.493],"menu-fallen":[0.1314,0.3207],"aplicar":[0.3368,0.4578],"menu-partida":[0.0374,0.2988],"salto":0.4549,"menu-drivers":[0.0374,0.4927],"atualizar":[0.3481,0.4538],"menu-painel":[0.0374,0.1695]};
const T = { inicio: 0, confirma: 1, ot1: 2, ot2: 3, pronto: 4, inicio2: 5, diag: 6, diag1: 7, diag2: 8, jogo: 9, jogo2: 10, fallen: 11, fallen2: 12, cs2: 13, partida: 14, partida2: 15, drivers: 16, drivers2: 17, drivers3: 18, claro: 19 };
const naParada = (i, f) => INI[i] + TEMPO[i][0] * f, naViagem = (i, f) => INI[i] + TEMPO[i][0] + TEMPO[i][1] * f;
// modo: 0 só troca · 1 página nova · 2 luz que abre do mouse · 3 janela abre · 4 janela fecha · 6 flash do CS (na volta, só troca)
const PASSOS = [
  { p: naParada(2, .10), em: "otimizar", foto: T.confirma, ms: 240 },
  // O Otimizar: lê sozinho, mostra a lista com caixinhas, a pessoa clica em Otimizar e vê o que ligou.
  { p: naParada(2, .26), foto: T.ot1, ms: 320 },
  { p: naParada(2, .48), em: "confirmar", foto: T.ot2, ms: 240 },
  { p: naParada(2, .62), foto: T.pronto, ms: 320 },
  { p: naParada(2, .84), em: "fechar-pronto", foto: T.inicio2, ms: 320 },
  { p: naViagem(2, .36), em: "menu-diagnostico", foto: T.diag, modo: 1, ms: 340 },
  { p: naParada(3, .30), em: "corrigir", foto: T.diag1, ms: 240 },
  { p: naParada(3, .64), em: "manter", foto: T.diag2, ms: 320 },
  { p: naViagem(3, .36), em: "menu-jogo", foto: T.jogo, modo: 1, ms: 340 },
  { p: naParada(4, .45), em: "chave", foto: T.jogo2, ms: 200 },
  { p: naViagem(4, .36), em: "menu-fallen", foto: T.fallen, modo: 1, ms: 340 },
  { p: naParada(5, .32), em: "aplicar", foto: T.fallen2, ms: 360 },
  { p: naViagem(5, .34), foto: T.cs2, modo: 3, ms: 460 },
  { p: naViagem(6, .38), foto: T.partida, modo: 4, ms: 460 },
  { p: naViagem(7, .36), em: "menu-drivers", foto: T.drivers, modo: 1, ms: 340 },
  { p: naParada(8, .30), em: "atualizar", foto: T.drivers2, ms: 240 },
  { p: naParada(8, .66), foto: T.drivers3, ms: 320 },
  { p: naViagem(8, .13), em: "menu-painel", foto: T.claro, modo: 6, ms: 700 },
];
const RODA = [naParada(7, .28), naParada(7, .74)];                    // enquanto o mouse rola o relatório
// paradas do mouse: cada clique, mais os lugares onde ele só descansa
const RATO = [{ p: naViagem(1, .30), xy: [.66, .93] }, ...PASSOS.filter((s) => s.em).map((s) => ({ p: s.p, xy: PT[s.em], clica: 1 })),
  { p: naParada(5, .70), xy: [.70, .62] }, { p: naViagem(5, .26), xy: [.70, .62] }, { p: naViagem(6, .46), xy: [.60, .70] }, { p: RODA[0], xy: [.63, .60] }, { p: RODA[1], xy: [.63, .60] }].sort((a, b) => a.p - b.p);
const passoEm = (p) => { let n = -1; while (n + 1 < PASSOS.length && p >= PASSOS[n + 1].p) n++; return n; };
const app = { n: -1, a: 0, b: 0, r: 1, modo: 0, t0: 0, ms: 300, onda: 0 };
let mexendo = false;
function usarApp(p, t) {
  const n = passoEm(p), fotoDe = (k) => k < 0 ? T.inicio : PASSOS[k].foto;
  const roda = fotoDe(n) === T.partida ? lim((p - RODA[0]) / (RODA[1] - RODA[0])) : 0;
  if (n !== app.n) {
    const frente = n === app.n + 1, volta = n === app.n - 1, q = frente ? PASSOS[n] : volta ? PASSOS[app.n] : null;
    app.a = app.r < .5 ? app.a : app.b; app.b = fotoDe(n); app.t0 = t; app.ms = calmo ? 1 : q ? q.ms : 260;
    if (app.a === T.partida && app.rodou > .5) app.a = T.partida2;
    // na volta, janela que abriu fecha, e a que fechou abre
    app.modo = !q ? 0 : frente ? q.modo || 0 : ({ 1: 1, 3: 4, 4: 3 })[q.modo] || 0;
    // a flash: o app troca para o claro escondido pelo clarão; sem flash (pouco movimento, ou outra ainda no ar) vira a luz que abre do mouse
    if (app.modo === 6) { const cobre = flash(); if (cobre >= 0) { app.t0 = t + cobre + 60; app.ms = 240; app.modo = 0; } else app.modo = 2; }
    if (frente && q.em && !calmo) app.onda = t;
    app.n = n;
  }
  if (cena && !(cena.telas[app.b] && cena.telas[app.b].pronta)) app.t0 = t;    // a foto ainda está chegando: espera com a anterior
  const l = lim((t - app.t0) / app.ms); app.r = 1 - (1 - l) ** 3; app.rodou = roda;
  const onda = app.onda ? lim((t - app.onda) / 480) : 0; if (onda >= 1) app.onda = 0;
  mexendo = l < 1 || app.onda > 0;
  const s = { a: app.a, b: app.b, rola: app.r, modo: app.modo, onda };
  if (app.b === T.partida && roda > 0 && app.r === 1) Object.assign(s, { a: T.partida, b: T.partida2, rola: roda, modo: 5 });
  // o mouse
  let k = 0; while (k < RATO.length - 2 && p >= RATO[k + 1].p) k++;
  const A = RATO[k], B = RATO[k + 1], cheg = B.p - (B.clica ? .035 : 0), sai = Math.max(A.p + (A.clica ? .03 : 0), cheg - .62), m = macio(lim((p - sai) / Math.max(.01, cheg - sai)));
  const dx = B.xy[0] - A.xy[0], dy = B.xy[1] - A.xy[1], arco = Math.sin(Math.PI * m) * .07;
  const aperta = Math.max(0, ...RATO.map((c) => c.clica ? 1 - Math.abs(p - c.p) / .03 : 0));
  const some = Math.max(lim((naViagem(1, .34) - p) / .08), Math.min(lim((p - naViagem(5, .26)) / .06), lim((naViagem(6, .54) - p) / .06)), lim((p - naViagem(8, .24)) / .08));
  s.rato = [A.xy[0] + dx * m - dy * arco * .56, A.xy[1] + dy * m + dx * arco, (retrato ? .088 : .066) * (1 - .16 * aperta), 1 - some];
  return s;
}

/* ───── cena ───── */
const pequeno = Math.min(innerWidth, innerHeight) < 600;
const FOTOS = Object.keys(T).map((n) => n === "cs2" ? null : `img/u-${n}${pequeno ? "-m" : ""}.webp`);
const q = new URLSearchParams(location.search);
let cena = q.has("leve") ? null : criarCena($("cena"), { forcar: q.has("3d") });
let sujo = true;
const marcar = () => { sujo = true; };
addEventListener("hm-marca", marcar);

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
foto.onload = () => { if (pintarJogo(0) && cena) { cena.dinamica(T.cs2, jogo); marcar(); } };

const leve = $("leve-tela"); let imgs = [];
const setaLeve = document.createElement("div"); setaLeve.className = "seta"; setaLeve.innerHTML = '<svg viewBox="-12 -12 30 36"><circle r="10.5"/><path d="M0 0v17l4-3.7 2.5 6 2.7-1.2-2.5-5.7h5.5z"/></svg>';
function modoLeve() {
  cena = null; raiz.classList.remove("com3d"); raiz.classList.add("sem3d");
  imgs = FOTOS.map((f, i) => { const im = f ? new Image() : jogo; if (f) { im.alt = ""; im.src = f; } else foto.src = "img/cs2-mirage.jpg"; im.style.visibility = i ? "hidden" : ""; leve.append(im); return im; }); leve.append(setaLeve);
  marcar(); setTimeout(precarregar, 1500);
}
if (cena) {
  Promise.all([cena.carregar(0, FOTOS[0]), cena.parede("img/dobras.webp").catch(() => {})]).then(() => {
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
  [...document.querySelectorAll(".trilho img, .i-app img")].reduce((p, im) => p.then(() => { im.loading = "eager"; return im.decode().catch(() => {}); }), Promise.resolve());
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
    limpo: (B.limpo || 0) * lim((k - .86) / .14) };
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
    if (esquenta >= 0) { cena.desenhar({ cam: [0, 1.5, 7], alvo: [0, 1.4, 0], desl: [0, 0], foco, rola: 1, a: esquenta, b: esquenta, nome: 1, limpo: 0, luz: 1, tempo: 0, nomeT: 1 }); esquenta = -1; }
    cena.desenhar({ cam, alvo: [s.x, ay, 0], desl: [s.sx, s.sy], foco, rola: s.rola, modo: s.modo, salto: PT.salto, onda: s.onda, rato: s.rato, a: s.a, b: s.b, nome: s.nome, limpo: s.limpo, luz: s.luz, tempo: t / 1000, nomeT: retrato ? .48 : 1 });
  } else {
    const px = LJ * 3.2 / w, esc = Math.min(px / 1000, 7), perto = px / 1000 > 7 ? 7 : esc;
    leve.style.transform = `translate(${(s.sx * LJ / 2).toFixed(1)}px, ${(-s.sy * AJ / 2).toFixed(1)}px) scale(${perto.toFixed(4)}) rotateY(${(-s.g * .8).toFixed(2)}deg) translate(${(-s.x / 3.2 * 1000).toFixed(1)}px, ${(s.y / 3.2 * 1000).toFixed(1)}px)`;
    leve.style.setProperty("--limpo", s.limpo ? lim(s.limpo * 1.2) : 0);
    imgs.forEach((im, i) => { const on = i === s.a || i === s.b; im.style.visibility = on ? "" : "hidden"; if (on) { im.style.zIndex = i === s.b ? 1 : 0; im.style.opacity = i === s.b ? s.rola.toFixed(3) : 1; } });
    const [rx, ry, , ro] = s.rato || [0, 0, 0, 0]; setaLeve.style.opacity = ro; setaLeve.style.transform = `translate(${(rx * 1000).toFixed(1)}px, ${(ry * 562).toFixed(1)}px)`;
  }
}

/* ───── textos presos à rolagem ───── */
let noJogo = false;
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
    if (c.i === 5) conta.textContent = Math.round(mix(281, 306, macio(lim((p - naParada(5, .33)) / (parada * .4)))));
    if (c.i === 6) sob = Math.max(sob, Math.min(entra * 1.4, 1) * (1 - sai));
    else if (retrato && c.i > 0) sob = Math.max(sob, Math.min(entra * 1.4, 1) * (1 - sai));
  }
  sombra.style.opacity = sob.toFixed(3);
  // na tela do jogo o overlay já mostra o FPS: a pastilha do site sai para não ter dois números
  const jogoNaTela = p > naViagem(5, .1) && p < naViagem(6, .5);
  if (jogoNaTela !== noJogo) { noJogo = jogoNaTela; document.body.classList.toggle("no-jogo", noJogo); }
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
    pals.forEach((s, i) => { const t = lim(k - i); s.style.color = t >= 1 ? "#17181b" : t <= 0 ? "#cfd0d5" : `rgb(${mix(207, 23, t) | 0},${mix(208, 24, t) | 0},${mix(213, 27, t) | 0})`; });
  }
  if (!calmo) itens.forEach((li) => { const b = li.getBoundingClientRect(); if (b.top < AJ * 1.05 && b.bottom > 0) li.style.setProperty("--x", `${(macio(lim((b.top - AJ * .55) / (AJ * .5))) * 16).toFixed(2)}vw`); });
  instalar();
}
/* ───── instalar: a rolagem leva o mouse por baixar, abrir, "Executar assim mesmo" e "Sim" ───── */
const inst = $("inst"), instSec = $("instalar"), instCaixa = inst.parentElement, instPassos = [...$("inst-passos").children];
const iSeta = $("i-seta"), iOnda = $("i-onda"), iDown = $("i-down"), iMb = $("i-mb"), iProg = $("i-prog"), iPct = $("i-pct");
// k = quanto da parte já rolou (0 a 1); cada clique muda a fase, e o CSS faz a transição como no Windows
const CLIQUES = [{ k: .10, alvo: "i-baixar" }, { k: .31, alvo: "i-arquivo" }, { k: .42, alvo: "i-mais" }, { k: .53, alvo: "i-executar" }, { k: .66, alvo: "i-sim" }, { k: .87 }];
const BAIXA = [.11, .24], INSTALA = [.67, .85];
let instPos = null, instFase = -1, instMb = "", instPct = "";
function instMedir() {
  inst.style.transform = `scale(${(instCaixa.clientWidth / 1000).toFixed(4)})`;
  const pos = (id) => { let el = $(id), x = el.offsetWidth * .5, y = el.offsetHeight * .6; while (el && el !== inst) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; } return [x, y]; };
  instPos = [[690, 560], ...CLIQUES.map((c) => c.alvo ? pos(c.alvo) : [930, 590])];
}
function instalar() {
  const r = instSec.getBoundingClientRect();
  if (r.top > AJ || r.bottom < 0) return;
  if (!instPos) instMedir();
  const k = lim(-r.top / (r.height - innerHeight));
  let fase = 0; while (fase < CLIQUES.length && k >= CLIQUES[fase].k) fase++;
  if (fase !== instFase) {
    for (let i = 1; i <= CLIQUES.length; i++) inst.classList.toggle(`f${i}`, fase >= i);
    if (fase > instFase && instFase >= 0 && CLIQUES[fase - 1].alvo && !calmo) {
      const [x, y] = instPos[fase]; iOnda.style.transform = `translate(${x}px, ${y}px)`;
      iOnda.classList.remove("vai"); void iOnda.offsetWidth; iOnda.classList.add("vai");
    }
    instFase = fase;
  }
  // o mouse vai do clique anterior até o próximo e espera em cima do botão
  const i = Math.min(fase, CLIQUES.length - 1), de = i ? CLIQUES[i - 1].k : 0, ate = CLIQUES[i].k;
  const ini = i === 1 ? BAIXA[1] + .015 : de + .02, t = calmo ? 1 : macio(lim((k - ini) / Math.max(.01, ate - .02 - ini)));
  const [ax, ay] = instPos[i], [bx, by] = instPos[i + 1];
  iSeta.style.transform = `translate(${mix(ax, bx, t).toFixed(1)}px, ${mix(ay, by, t).toFixed(1)}px)`;
  const d = lim((k - BAIXA[0]) / (BAIXA[1] - BAIXA[0])), q = lim((k - INSTALA[0]) / (INSTALA[1] - INSTALA[0]));
  iDown.style.transform = `scaleX(${d.toFixed(3)})`; inst.classList.toggle("baixou", d >= 1);
  const mb = (d * MB).toFixed(1).replace(".", ","); if (mb !== instMb) iMb.textContent = instMb = mb;
  iProg.style.transform = `scaleX(${q.toFixed(3)})`; const pc = `${Math.round(q * 100)}%`; if (pc !== instPct) iPct.textContent = instPct = pc;
  const passo = k < BAIXA[1] ? 0 : fase < 4 ? 1 : 2;
  instPassos.forEach((li, j) => li.classList.toggle("on", j === passo));
}

/* ───── preparar o navegador ─────
   Na primeira vez que o navegador desenha certas coisas (o título saindo, a sombra atrás do texto, a parte clara)
   ele para uns 0,2 s. Aqui isso acontece escondido, um pedaço por vez, logo depois de abrir, antes de a pessoa rolar. */
let esquentou = false;
function esquentarHTML() {
  if (esquentou || scrollY > innerHeight * .5) return; esquentou = true;
  const caixa = document.createElement("div"); caixa.className = "esquenta"; caixa.setAttribute("aria-hidden", "true");
  const copia = (el) => { const c = el.cloneNode(true); c.removeAttribute("id"); c.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id")); c.querySelectorAll("img").forEach((im) => { im.loading = "eager"; }); return c; };
  const partes = [
    () => { const h = caps.find((c) => c.i === 0); if (h) { h.el.style.opacity = ".999"; h.el.style.transform = "translateY(-.01vh)"; } },
    () => { sombra.style.opacity = ".004"; const c = caps.find((x) => x.i === 6); if (c) { c.el.style.visibility = "visible"; c.el.style.opacity = ".004"; } },
    () => { const d = document.createElement("div"); d.className = "esq-claro"; const f = copia(figs[0]); f.style.transform = "translateY(6vh) rotate(3deg) scale(.94)"; d.append(copia(trilho.querySelector(".trilho-abre")), f, copia(figs[1]), copia(man.parentElement)); caixa.append(d); },
    // a área de trabalho do Instalar, em cada estado (navegador, aviso azul, "Sim", instalando, app aberto)
    ...["", "f1 baixou", "f1 f2 f3", "f1 f2 f3 f4", "f1 f2 f3 f4 f5", "f1 f2 f3 f4 f5 f6"].map((e) => () => {
      const w = instCaixa.clientWidth || 800, c = copia(instCaixa); c.style.width = `${w}px`;
      c.firstElementChild.className = `inst ${e}`; c.firstElementChild.style.transform = `scale(${(w / 1000).toFixed(4)})`; caixa.append(c);
    }),
  ];
  document.body.append(caixa);
  const quadros = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
  partes.reduce((pr, parte) => pr.then(() => new Promise((r) => setTimeout(r, 220))).then(async () => {
    if (scrollY > innerHeight * .5) return;
    parte(); await quadros(); caixa.replaceChildren(); textos(Math.max(0, p)); marcar();
  }), Promise.resolve()).then(() => caixa.remove());
}
const visto = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visto"); visto.unobserve(e.target); } }), { threshold: .12 });
document.querySelectorAll(".surge").forEach((el) => visto.observe(el));

/* ───── navegação ───── */
const links = [...document.querySelectorAll("#barra nav a")];
function navegacao(y) {
  const c = claro.getBoundingClientRect();
  raiz.classList.toggle("dia", c.top < 60 && c.bottom > 60 || (c.top > 0 && pAlvo > naViagem(8, .41)));
  raiz.classList.toggle("solto", recursos.getBoundingClientRect().bottom < innerHeight);
  let at = "topo";
  for (const l of links) { const a = $(l.dataset.p); if (a.getBoundingClientRect().top <= AJ * .45) at = l.dataset.p; }
  links.forEach((l) => { const on = l.dataset.p === at; l.classList.toggle("on", on); on ? l.setAttribute("aria-current", "true") : l.removeAttribute("aria-current"); });
}

/* ───── um quadro por vez, e só quando algo mudou ───── */
let pAlvo = 0, p = -1, fAlvo = 0, f = 0, ultT = 0, ultY = -1, lentos = 0, vistos = 0;
const fimTit = fim.querySelector(".sobe"), palco = $("palco"); let palcoSobe = 0;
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
    // no fim da página o rodapé empurra o texto para cima: a cena sobe junto, para o título não cobrir o monitor
    const sobe = Math.min(0, fim.getBoundingClientRect().bottom - innerHeight);
    if (sobe !== palcoSobe) { palcoSobe = sobe; palco.style.transform = sobe ? `translate3d(0,${sobe.toFixed(1)}px,0)` : ""; }
    // e a barra some quando o título chega nela: os dois se misturavam, e o botão Baixar grande está logo abaixo
    raiz.classList.toggle("sem-barra", sobe < 0 && fim.querySelector("h2").getBoundingClientRect().top < 84);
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
  if (s) Object.assign(s, noFilme ? usarApp(p, t) : { a: T.inicio2, b: T.inicio2, rola: 1, modo: 0 });
  const comJogo = !!s && noFilme && (s.b === T.cs2 || (s.a === T.cs2 && s.rola < 1));
  if (comJogo !== !!video._on) { video._on = comJogo; if (comJogo && !calmo) { video.play().catch(() => {}); if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(aoQuadro); } else video.pause(); }
  if (s && cena) {
    if (comJogo && (quadroNovo || !video.requestVideoFrameCallback)) { quadroNovo = false; if (pintarJogo(t)) cena.dinamica(T.cs2, jogo); }
    // se o PC não acompanha, a cena perde resolução; se nem assim, vira a versão leve
    vistos++; if (dt > 26) lentos++;
    if (vistos >= 40) {
      if (lentos > 22) { if (qualidade > .5) { qualidade *= .78; medir(); } else if (dt > 45) { modoLeve(); } }
      vistos = lentos = 0;
    }
  }
  if (s) fotografar(s, t);
  sujo = !parado || mexendo;
}
addEventListener("resize", () => { medir(); medirTrilho(); instPos = null; ultY = -1; });
addEventListener("load", () => { medirTrilho(); instPos = null; ultY = -1; });
medir(); medirTrilho(); textos(0); raiz.classList.add("pronto");
setTimeout(esquentarHTML, 900);
requestAnimationFrame(quadro);
if (q.has("3d")) window.hm = { PASSOS, RATO, app, PC, FIM, INI, TEMPO, marcar, get cena() { return cena; } };
