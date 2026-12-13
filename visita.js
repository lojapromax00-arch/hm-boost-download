const $ = (id) => document.getElementById(id);
/* ───────── overlay do site: mede de verdade os quadros que o navegador desenha, como o app faz no jogo ───────── */
{
  const caixa = $("hmov"), num = $("hmov-fps"), dica = $("hmov-dica");
  const HZ = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 160, 165, 170, 180, 200, 240, 280, 300, 360, 480, 500];
  const inicio = performance.now();
  // a placa de vídeo de quem visita, pelo nome que o próprio navegador dá (fica só aqui, não vai para lugar nenhum)
  const placa = (() => {
    try {
      const gl = document.createElement("canvas").getContext("webgl"), ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
      let n = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
      const angle = n.match(/^ANGLE \(([^,]+), (.+?)(?: \(0x[0-9a-f]+\))?(?: Direct3D| OpenGL| Vulkan|,|\)$)/i); if (angle) n = angle[2];
      n = n.replace(/\b(NVIDIA|AMD|Intel\(R\)|ATI Technologies Inc\.|Apple)\s+/gi, "").replace(/\s*\(TM\)|\s*\(R\)/g, "").replace(/\/PCIe.*$/, "").trim();
      return n && n.length < 40 && !/swiftshader|llvmpipe|basic render|microsoft/i.test(n) ? n : "";
    } catch { return ""; }
  })();
  let ult = 0, visto = 0, ruimAte = 0;
  const recentes = [];                    // intervalos dos últimos quadros (FPS de agora e mediana)
  const hist = new Uint32Array(1001);     // todos os intervalos da visita, em passos de 0,25 ms (para o 1% low)
  let nQuadros = 0, somaMs = 0;
  let qSeg = 0, msSeg = 0;
  const porSegundo = [];                  // FPS de cada segundo da visita
  const engasgos = [];                    // { t: segundo da visita, fps, onde }
  const leituras = [];                    // as últimas 60 leituras do overlay (30 s)

  // em que parte da página a pessoa estava
  const LUGARES = [["topo", "no começo da página"], ["app", ""], ["recursos", "nas outras telas"], ["seguro", "em Segurança"], ["instalar", "em Como instalar"], ["perguntas", "nas perguntas"], ["visita", "neste relatório"]];
  const onde = () => {
    let achou = LUGARES[0];
    for (const l of LUGARES) { const el = $(l[0]); if (el && el.getBoundingClientRect().top < innerHeight * 0.5) achou = l; }
    if (achou[0] !== "app") return achou[1];
    return "em " + (document.body.dataset.cap || "O app");
  };
  const mediana = () => { if (recentes.length < 10) return 1000 / 60; const s = recentes.slice(-120).sort((a, b) => a - b); return s[s.length >> 1]; };
  const hzDe = (ms) => { const f = 1000 / ms, perto = HZ.reduce((a, h) => Math.abs(h - f) < Math.abs(a - f) ? h : a); return Math.abs(perto - f) / perto < 0.04 ? perto : Math.round(f); };
  const fpsAgora = () => { let s = 0, n = 0; for (let i = recentes.length - 1; i >= 0 && s < 1000; i--) { s += recentes[i]; n++; } return s ? n * 1000 / s : 0; };
  const low1 = () => {
    if (nQuadros < 60) return 0;
    let falta = Math.max(1, Math.floor(nQuadros * 0.01));
    for (let i = 1000; i >= 0; i--) { falta -= hist[i]; if (falta <= 0) return 1000 / Math.max(i / 4, 0.25); }
    return 0;
  };
  const passo = (t) => {
    if (ult) {
      const dt = t - ult;
      // acima de 1 s é a aba que ficou parada, não o PC
      if (dt > 0 && dt < 1000) {
        visto += dt; qSeg++; msSeg += dt;
        recentes.push(dt); if (recentes.length > 600) recentes.splice(0, 300);
        if (t - inicio > 1500) {
          nQuadros++; somaMs += dt; hist[Math.min(1000, Math.round(dt * 4))]++;
          // engasgo = um quadro que demorou bem mais que o normal desta tela
          // nos primeiros 5 s o próprio site prepara a placa de vídeo (fotos, vídeo, 3D): parada do site, não do PC
          if (t - inicio > 5000 && dt > Math.max(mediana() * 2.5, 34)) {
            ruimAte = t + 700;
            const fps = 1000 / dt, seg = visto / 1000, ant = engasgos[engasgos.length - 1];
            if (ant && seg - ant.t < 1.5) ant.fps = Math.min(ant.fps, fps);
            else engasgos.push({ t: seg, fps, onde: onde() });
          }
        }
        if (msSeg >= 1000) { porSegundo.push(qSeg * 1000 / msSeg); qSeg = 0; msSeg = 0; }
      }
    }
    ult = t;
    requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
  document.addEventListener("visibilitychange", () => { ult = 0; });

  const desenharLinha = () => {
    const hz = recentes.length >= 30 ? hzDe(mediana()) : 0, topo = Math.max(hz || 60, ...leituras) * 1.08;
    $("hmov-linha").setAttribute("d", leituras.length < 2 ? "" : "M" + leituras.map((v, i) => `${i - leituras.length + 60},${(2 + (1 - v / topo) * 20).toFixed(2)}`).join("L"));
    const l = low1();
    $("hmov-low").textContent = l ? Math.round(l) : "--";
    $("hmov-ms").textContent = mediana().toFixed(1).replace(".", ",");
    $("hmov-hz").textContent = hz ? hz + " Hz" : "--";
    $("hmov-eng").textContent = engasgos.length;
  };
  setInterval(() => {
    if (!recentes.length) return;
    const f = fpsAgora();
    num.textContent = f ? Math.round(f) : "--";
    caixa.classList.toggle("ruim", performance.now() < ruimAte);
    leituras.push(f); if (leituras.length > 60) leituras.shift();
    if (caixa.classList.contains("aberto")) desenharLinha();
  }, 500);
  caixa.addEventListener("click", () => {
    const aberto = caixa.classList.toggle("aberto");
    caixa.setAttribute("aria-expanded", aberto);
    dica.classList.remove("on");
    if (aberto) desenharLinha();
  });
  // aparece quando o topo sai da tela; a primeira vez explica o que é
  let explicou = false;
  new IntersectionObserver(([e]) => {
    caixa.classList.toggle("on", !e.isIntersecting);
    if (!e.isIntersecting && !explicou) { explicou = true; setTimeout(() => dica.classList.add("on"), 700); setTimeout(() => dica.classList.remove("on"), 5200); }
  }, { threshold: 0.05 }).observe($("topo"));

  // relatório da visita, igual ao relatório da partida do app
  const W = 600, H = 160;
  const tempoTxt = (s) => s < 60 ? `${Math.floor(s)} s` : `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, "0")} s`;
  const relogio = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  let chave = "";
  const relatorio = () => {
    const seg = visto / 1000, hz = recentes.length >= 30 ? hzDe(mediana()) : 0;
    const media = nQuadros ? nQuadros * 1000 / somaMs : fpsAgora();
    const l = low1();
    $("vs-fps").textContent = media ? Math.round(media) : "--";
    $("vs-low").textContent = "1% low " + (l ? Math.round(l) : "--");
    $("vs-hz").textContent = "Tela " + (hz ? hz + " Hz" : "--");
    if (placa) $("vs-placa").textContent = placa;
    $("vs-tempo").textContent = tempoTxt(seg) + " aqui";
    $("vs-resumo").textContent = "ao vivo · " + relogio(seg);
    // a linha: FPS de cada segundo, com cada engasgo marcado no segundo em que aconteceu
    const serie = porSegundo.slice();
    for (const e of engasgos) { const i = Math.min(serie.length - 1, Math.floor(e.t)); if (i >= 0) serie[i] = Math.min(serie[i], e.fps); }
    if (serie.length < 2) return;
    const passoX = Math.max(1, Math.ceil(serie.length / 150)), pontos = [];
    for (let i = 0; i < serie.length; i += passoX) pontos.push(Math.min(...serie.slice(i, i + passoX)));
    const topo = Math.max(hz || 60, ...pontos) * 1.08;
    const x = (i) => i / (pontos.length - 1) * W, y = (v) => H - 8 - v / topo * (H - 16);
    const d = pontos.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
    $("vs-linha").setAttribute("d", d); $("vs-area").setAttribute("d", `${d} L${W} ${H} L0 ${H} Z`);
    $("vs-media").setAttribute("y1", y(media).toFixed(1)); $("vs-media").setAttribute("y2", y(media).toFixed(1));
    // os três piores engasgos, em ordem de tempo
    const piores = engasgos.slice().sort((a, b) => a.fps - b.fps).slice(0, 3).sort((a, b) => a.t - b.t);
    const posX = (t) => (Math.min(pontos.length - 1, Math.floor(t / passoX)) / (pontos.length - 1) * 100).toFixed(2) + "%";
    const nova = piores.map((e) => e.t.toFixed(1)).join() + "|" + engasgos.length;
    $("vs-marcas").querySelectorAll("i").forEach((m, k) => { m.style.left = posX(piores[k].t); m.style.top = (y(piores[k].fps) / H * 100).toFixed(2) + "%"; });
    if (nova === chave) return;
    chave = nova;
    const tit = $("vs-tit");
    if (!engasgos.length) tit.innerHTML = "Nenhum engasgo até agora";
    else tit.innerHTML = `<em>${engasgos.length}</em> ${engasgos.length === 1 ? "engasgo" : "engasgos"}: o pior foi ${piores.slice().sort((a, b) => a.fps - b.fps)[0].onde}`;
    $("vs-marcas").innerHTML = piores.map((e, k) => `<i style="left:${posX(e.t)};top:${(y(e.fps) / H * 100).toFixed(2)}%">${k + 1}</i>`).join("");
    $("vs-quedas").innerHTML = piores.length
      ? piores.map((e, k) => `<li><i>${k + 1}</i><div><b>${relogio(e.t)} · caiu para ${Math.round(e.fps)} FPS</b><small>você estava ${e.onde.replace(/^(\S+) (.*)$/, "$1 <em>$2</em>")}</small></div></li>`).join("")
      : `<li class="ok"><i>✓</i><div><b>Liso do começo ao fim</b><small>o navegador desenhou a página sem travar${hz ? `, a <em>${hz} Hz</em>` : ""}</small></div></li>`;
    requestAnimationFrame(() => { $("vs-marcas").querySelectorAll("i").forEach((m) => m.classList.add("on")); $("vs-quedas").querySelectorAll("li").forEach((li) => li.classList.add("on")); });
  };
  let vivoVs = 0;
  new IntersectionObserver(([e]) => {
    clearInterval(vivoVs);
    if (e.isIntersecting) { relatorio(); vivoVs = setInterval(relatorio, 1000); }
  }, { threshold: 0.15 }).observe($("vs"));
}
