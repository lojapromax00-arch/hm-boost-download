// A cena 3D do site: um monitor aceso num salão escuro, e a câmera anda com a rolagem da página.
// Tudo é calculado num único retângulo (um raio por ponto da tela), sem biblioteca. Só desenha quando algo muda.

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
precision highp sampler2D;
out vec4 cor;
uniform vec2 uRes, uDesl;        // tamanho em pontos; deslocamento da lente (-1..1)
uniform vec3 uCam, uDir, uLado, uCima;
uniform float uModo, uSalto, uOnda; uniform vec4 uRato;   // mouse: x, y, tamanho, opacidade
uniform float uFoco, uRola, uTempo, uNome, uLimpo, uLuz, uLodFino, uNomeT;
uniform sampler2D uA, uB, uTxt, uDob;

const vec2 M = vec2(1.6, .9);          // metade da tela do monitor
const float CY = 1.34;                 // altura do centro da tela
const vec3 HALO = vec3(.072, .080, .100);  // luz atrás do monitor: grafite, sem azul

float alea(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(alea(i), alea(i+vec2(1,0)), f.x), mix(alea(i+vec2(0,1)), alea(i+vec2(1,1)), f.x), f.y); }

// as duas telas do app (antes e depois do clique), misturadas. Versão simples, para reflexo e luz
vec3 tela(vec2 uv, float lod){
  uv = clamp(uv, .001, .999);
  return mix(textureLod(uA, uv, lod).rgb, textureLod(uB, uv, lod).rgb, uRola);
}
float dentro(vec2 u){ vec2 d = abs(u - .5); return smoothstep(.5, .497, max(d.x, d.y)); }
// onde ler cada tela e quanto da segunda aparece, conforme o tipo de passagem
void passagem(vec2 uv, out vec2 ua, out vec2 ub, out float m){
  ua = ub = uv; m = uRola; float pag = step(.232, uv.x);
  if (uModo == 1.) ub.y -= (1. - uRola) * .03 * pag;                                   // troca de página
  else if (uModo == 2.) { float r = uRola * 2.2; m = smoothstep(r, r - .05, length((uv - uRato.xy) * vec2(1.778, 1.))) * step(.001, uRola); }   // luz que abre a partir do mouse
  else if (uModo == 3.) { ub = (uv - .5) / mix(.8, 1., uRola) + .5; m = uRola * max(dentro(ub), step(.999, uRola)); }      // janela abrindo
  else if (uModo == 4.) { ua = (uv - .5) / mix(1., .8, uRola) + .5; m = 1. - (1. - uRola) * max(dentro(ua), step(uRola, .001)); }   // janela fechando
  else if (uModo == 5.) {                                                              // a roda do mouse rolando a página
    float fixo = max(1. - pag, step(.9, uv.x) * step(uv.y, .075)); float y = uv.y + uRola * uSalto * (1. - fixo);
    ua.y = y; ub.y = y - uSalto * (1. - fixo); m = step(1., y) * (1. - fixo);
    float f = smoothstep(.93, 1., uRola); ub = mix(ub, uv, step(.999, uRola)); m = max(m, f * step(.999, uRola));
  }
}
float seta(vec2 p){
  const vec2 v[7] = vec2[7](vec2(0., 0.), vec2(0., .84), vec2(.195, .655), vec2(.32, .95), vec2(.455, .89), vec2(.33, .605), vec2(.60, .605));
  float d = dot(p - v[0], p - v[0]), s = 1.;
  for (int i = 0, j = 6; i < 7; j = i, i++) { vec2 e = v[j] - v[i], w = p - v[i]; vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.); d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s *= -1.; }
  return s * sqrt(d);
}
float caixa(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }

// o que fica atrás: parede com as dobras, luz em volta do monitor e o nome gigante
vec3 fundo(vec3 o, vec3 d, float borra, float ang){
  vec3 c = vec3(0.);
  // parede curva
  vec2 oc = o.xz - vec2(0., 1.5); float R = 9.5;
  float a = dot(d.xz, d.xz), b = dot(oc, d.xz), k = dot(oc, oc) - R*R;
  float t = (-b + sqrt(max(b*b - a*k, 0.))) / a;
  vec3 p = o + d * t;
  // as dobras do app (img/dobras.webp) forram a parede: a banda azul fica à direita, e à esquerda elas voltam sem o azul
  float th = atan(p.x, -(p.z - 1.5)), at = abs(th);
  vec2 ud = vec2(.40 + at * .74, clamp(1. - (p.y + .5) / 8.6, .002, .998));
  float lodD = log2(max(t * ang * 2048. * .74 / R, 1.)) + borra * 1.6;
  vec3 dob = textureLod(uDob, vec2(min(ud.x, .998), ud.y), lodD).rgb;
  float cinza = dot(dob, vec3(.25, .55, .2));
  dob = mix(vec3(cinza) * vec3(.98, 1., 1.05), dob, smoothstep(-.02, .06, th));
  c += dob * 1.15 * smoothstep(1.75, 1.05, at) * mix(.35, 1., smoothstep(-.2, 1.6, p.y)) * smoothstep(8., 5.2, p.y);
  // neblina clara em volta do monitor
  vec3 w = vec3(0., CY, -.35) - o; float tm = max(dot(w, d), 0.); float dist = length((w - d * tm) * vec3(.62, 1., 1.));
  c += HALO * .09 * exp(-dist * dist * .6) + HALO * .030 / (1. + dist * dist * 1.6);

  // o nome, de pé atrás do monitor
  if (d.z < -1e-3 && uNome > 0.) {
    float tn = (-1.9 - o.z) / d.z; vec3 q = o + d * tn;
    vec2 uv = vec2(q.x / (8.4 * uNomeT) + .5, (q.y - 2.80 + 1.30 * uNomeT) / (2.1 * uNomeT));
    if (tn > 0. && uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.) {
      float lod = log2(max(tn * ang * 2048. / (8.4 * uNomeT), 1.)) + borra;
      float m = textureLod(uTxt, vec2(uv.x, 1. - uv.y), lod).r;
      c = mix(c, mix(vec3(.40, .41, .44), vec3(.92, .92, .94), smoothstep(0., .9, uv.y)), m * uNome);
    }
  }
  return c;
}
// o pé do monitor em 3D (14/12, pedido dele): coluna e base de alumínio escuro, achadas por distância (só dentro da caixa delas)
float cxa(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float pe(vec3 p){
  float col = cxa(p - vec3(0., .66, -.21), vec3(.115, .64, .032), .028);
  vec2 q = abs(p.xz - vec2(0., -.13)) - vec2(.36, .12);
  float dxz = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .1;
  vec2 w = vec2(dxz, abs(p.y - .024) - .024);
  float base = min(max(w.x, w.y), 0.) + length(max(w + .014, 0.)) - .014;
  return min(col, base);
}
vec3 peNormal(vec3 p){ const vec2 k = vec2(1., -1.) * .0015;
  return normalize(k.xyy * pe(p + k.xyy) + k.yyx * pe(p + k.yyx) + k.yxy * pe(p + k.yxy) + k.xxx * pe(p + k.xxx)); }
vec3 peCor(vec3 p, vec3 d, vec3 n){
  vec3 alb = vec3(.22, .22, .235);
  vec3 r = reflect(d, n); float fr = .04 + .96 * pow(1. - max(dot(n, -d), 0.), 5.);
  // o que o metal reflete: chão escuro, parede acesa atrás, faixa clara em cima
  vec3 amb = mix(vec3(.006, .006, .007), HALO * .12, smoothstep(-.3, .45, r.y)) + vec3(.62, .64, .70) * .45 * smoothstep(.75, .98, r.y);
  amb += HALO * .5 * pow(max(-r.z, 0.), 2.) * smoothstep(-.2, .3, r.y);
  vec3 c = alb * (.2 + .8 * max(n.y, 0.)) * .05 + amb * mix(.35, 1., fr);
  // luz da tela que chega por cima na frente da base
  vec3 lt = vec3(0., CY - .5, .25) - p; float dl = length(lt); lt /= dl;
  vec3 tl = tela(vec2(.5), 6.) ;
  c += tl * (max(dot(n, lt), 0.) * .5 + pow(max(dot(reflect(-lt, n), -d), 0.), 40.) * 1.6) * step(-.02, p.z) / (1. + dl * dl * 2.);
  // contorno azul da parede de trás
  c += HALO * .55 * pow(1. - max(dot(n, -d), 0.), 3.) * smoothstep(-.4, .2, -n.z + n.y * .3);
  // escuro onde encosta no chão e onde a coluna encontra a base
  c *= mix(.45, 1., smoothstep(0., .07, p.y)) * mix(.6, 1., smoothstep(.04, .2, abs(p.y - .05) + length(p.xz - vec2(0., -.21)) * .3));
  return c;
}
// pé e corpo do monitor, por cima do que já foi desenhado
vec3 objetos(vec3 c, vec3 o, vec3 d, float borra, float ang){
  // o pé: raio contra a caixa que o envolve, e só lá dentro procura a superfície
  {
    vec3 bmin = vec3(-.47, -.01, -.37), bmax = vec3(.47, 1.32, .1);
    vec3 inv = 1. / (d + vec3(1e-6)), t0 = (bmin - o) * inv, t1 = (bmax - o) * inv;
    vec3 tn = min(t0, t1), tf = max(t0, t1); float ta = max(max(tn.x, tn.y), max(tn.z, 0.)), tb = min(min(tf.x, tf.y), tf.z);
    if (ta < tb) {
      // anda pela distância e guarda o ponto que passou mais perto (borda macia, sem serrilhado)
      float t = ta, eps = max(ang, .0004) * .8, perto = 1e9, tp = ta;
      for (int i = 0; i < 56; i++) { float h = pe(o + d * t); float k = h / (eps * t); if (k < perto) { perto = k; tp = t; } if (k < .2 || t > tb) break; t += max(h, eps * t * .5); }
      float cobre = smoothstep(1.2, .2, perto);
      if (cobre > 0.) { vec3 p = o + d * tp; c = mix(c, peCor(p, d, peNormal(p)), cobre); }
    }
  }
  if (abs(d.z) > 1e-4) {
    // corpo: várias fatias finas fazem a espessura
    for (int i = 4; i >= 0; i--) {
      float z = -.014 * float(i); float tc = (z - o.z) / d.z; if (tc <= 0.) continue;
      vec3 h = o + d * tc; float pc = tc * ang / max(abs(d.z), .25) * .8 + borra * .006;
      float s = caixa(h.xy - vec2(0., CY), M + .035, .07);
      vec3 cc = i == 0 ? vec3(.005, .005, .006) : vec3(.022, .022, .025);
      if (i == 0) cc += vec3(.075, .076, .085) * smoothstep(pc + .004, 0., abs(s + .003));
      c = mix(c, cc, smoothstep(pc, -pc, s));
    }
  }
  return c;
}

void main(){
  vec2 n = (gl_FragCoord.xy / uRes * 2. - 1.) - uDesl;
  vec3 d = normalize(uDir * uFoco + uLado * n.x + uCima * n.y * uRes.y / uRes.x);
  float ang = 2. / (uRes.x * uFoco);
  vec3 o = uCam, c;

  // tela do monitor vista de frente (fora de "if" para o navegador suavizar certo)
  float tz = -o.z / min(d.z, -1e-4);
  vec3 h = o + d * tz;
  vec2 uv = vec2((h.x / M.x) * .5 + .5, .5 - ((h.y - CY) / M.y) * .5);
  vec2 ua, ub; float mb; passagem(uv, ua, ub, mb);
  vec3 ta = texture(uA, clamp(ua, .0005, .9995), uLodFino).rgb, tb = texture(uB, clamp(ub, .0005, .9995), uLodFino).rgb;
  vec3 img = mix(ta, tb, mb);
  float px = tz * ang / max(-d.z, .25) * .75;

  bool chao = d.y < -1e-4; float tf = chao ? -o.y / d.y : 1e9;
  float sd = caixa(h.xy - vec2(0., CY), M, .035);
  float naTela = d.z < -1e-4 && h.y > 0. ? smoothstep(px, -px, sd) : 0.;

  if (chao && naTela < 1.) {
    vec3 p = o + d * tf;
    // se o raio bate na parede antes do chão, vale a parede
    float rr = length(p.xz - vec2(0., 1.5));
    if (rr < 9.5) {
      float n1 = ruido(p.xz * 1.3) * .6 + ruido(p.xz * 3.1 + 7.) * .28 + ruido(p.xz * 9. + 3.) * .12;
      float molhado = smoothstep(.36, .62, n1);
      // luz que a tela joga no chão
      vec3 E = vec3(0.);
      for (int i = 0; i < 3; i++) for (int j = 0; j < 2; j++) {
        vec2 s = vec2((float(i) + .5) / 3., (float(j) + .5) / 2.);
        vec3 q = vec3((s.x * 2. - 1.) * M.x, CY - (s.y * 2. - 1.) * M.y, 0.) - p; float q2 = dot(q, q);
        E += tela(s, 9.) * max(-q.z, 0.) * max(q.y, 0.) / (q2 * q2 + .02);
      }
      c = E * .20 * (.55 + .45 * n1);
      float atras = length(p - vec3(0., .4, -1.1)); c += HALO * .16 / (1. + atras * atras * 1.3);
      // reflexo: nítido perto do objeto, borrado longe
      vec3 r = normalize(vec3(d.x, -d.y, d.z) + vec3(ruido(p.xz * 6.) - .5, 0., ruido(p.zx * 6. + 5.) - .5) * .0035 * (1.4 - molhado));
      float fr = .05 + .95 * pow(1. - max(r.y, 0.), 5.); fr = mix(fr * .75, fr, molhado);
      float borra = mix(3.4, 1.4, molhado);
      float angr = ang * (tf + 4.) / 4.; vec3 rc = objetos(fundo(p, r, borra, angr), p, r, borra, angr);
      if (r.z < -1e-3) {
        float tr = -p.z / r.z; vec3 hr = p + r * tr;
        if (tr > 0.) {
          float sr = caixa(hr.xy - vec2(0., CY), M, .035); float br = .012 + tr * mix(.05, .018, molhado);
          vec2 ur = vec2(hr.x / M.x * .5 + .5, .5 - (hr.y - CY) / M.y * .5);
          rc = mix(rc, tela(clamp(ur, 0., 1.), borra + log2(1. + tr * 2.6)) * 1.15, smoothstep(br, -br, sr));
        }
      }
      c += rc * min(fr * 2.4 + .10, 1.);
      float sombra = smoothstep(.16, -.04, caixa(p.xz - vec2(0., -.13), vec2(.46, .22), .1));
      c *= 1. - sombra * .75;
      c *= smoothstep(9.5, 7.5, rr);
    } else c = fundo(o, d, 0., ang);
  } else if (naTela < 1.) c = fundo(o, d, 0., ang);
  if (naTela < 1.) c = objetos(c, o, d, 0., ang);

  // de muito perto a imagem fica fora de foco, só uma luz macia; ela entra em foco quando a câmera se afasta
  float tam = 2. * M.x / 640. / max(px / .75, 1e-6);
  float perto = smoothstep(3.2, 13., tam);
  if (perto > 0. && naTela > 0.) {
    vec3 m = vec3(0.); for (int i = 0; i < 12; i++) { float q = float(i) * 2.39996, r = sqrt((float(i) + .5) / 12.) * .075 * perto;
      m += tela(clamp(uv + vec2(cos(q) * .62, sin(q)) * r, 0., 1.), log2(1. + 78. * perto) + .4 * perto); }
    img = mix(img, m / 12., smoothstep(0., .25, perto));
  }
  // o mouse que usa o app
  if (uRato.w > 0. && naTela > 0.) {
    vec2 q = (uv - uRato.xy) * vec2(1.7778, 1.); float lp = px / (2. * M.y);
    if (uOnda > 0. && uOnda < 1.) { float rr = .012 + .062 * (1. - pow(1. - uOnda, 3.)), dq = length(q);
      float al = (1. - uOnda) * uRato.w; img = mix(img, vec3(.45, .70, 1.), al * .55 * smoothstep(lp, -lp, dq - rr));
      img = mix(img, vec3(1.), al * .9 * smoothstep(lp + .0035, 0., abs(dq - rr))); }
    vec2 k = q / uRato.z;
    if (abs(k.x - .3) < 1.2 && abs(k.y - .5) < 1.4) { float ls = lp / uRato.z;
      img *= 1. - .38 * uRato.w * smoothstep(.20, -.12, seta(k - vec2(.05, .09)));
      // seta azul de contorno branco com um círculo claro na ponta: não se confunde com o mouse de quem visita
      float hl = length(k), sd = seta(k);
      img = mix(img, vec3(1.), uRato.w * .07 * smoothstep(ls, -ls, hl - .46));
      img = mix(img, vec3(1.), uRato.w * .55 * smoothstep(ls * 1.4, 0., abs(hl - .46)));
      img = mix(img, vec3(1.), uRato.w * smoothstep(ls, -ls, sd - .075));
      img = mix(img, vec3(.003, .15, 1.), uRato.w * smoothstep(ls, -ls, sd)); }
  }
  img *= mix(1., uLuz * (1. - .42 * dot(n - vec2(.35, .5), n - vec2(.35, .5)) * .6), step(uLuz, .999));
  c = mix(c, img, naTela);
  c = mix(c, vec3(.930, .930, .939), uLimpo);

  c = clamp(c, 0., 1.);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
  c += (alea(gl_FragCoord.xy + fract(uTempo) * 61.) - .5) * .014 * (1. - naTela * .8) * (1. - uLimpo);
  cor = vec4(c, 1.);
}`;

export function criarCena(canvas, { forcar = false } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;
  if (!forcar) {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const placa = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    if (/swiftshader|llvmpipe|basic render|software/i.test(placa)) return null;   // sem placa de vídeo: vai a versão leve
  }
  const compilar = (tipo, src) => {
    const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const vs = compilar(gl.VERTEX_SHADER, VERT), fs = compilar(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return null; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const la = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
  const u = {}; for (const n of ["uRes", "uDesl", "uCam", "uDir", "uLado", "uCima", "uFoco", "uModo", "uSalto", "uOnda", "uRato", "uRola", "uTempo", "uNome", "uLimpo", "uLuz", "uLodFino", "uNomeT", "uA", "uB", "uTxt", "uDob"]) u[n] = gl.getUniformLocation(prog, n);
  gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1i(u.uTxt, 2); gl.uniform1i(u.uDob, 4);

  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const nova = () => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); // sempre na 3: criar textura não pode soltar a da parede
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  };
  const subir = (t, fonte, interno = gl.SRGB8_ALPHA8) => {
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, interno, gl.RGBA, gl.UNSIGNED_BYTE, fonte); gl.generateMipmap(gl.TEXTURE_2D);
  };
  const vazia = nova();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([15, 16, 18, 255])); gl.generateMipmap(gl.TEXTURE_2D);

  // o nome gigante é desenhado com a mesma letra do site
  const letreiro = document.createElement("canvas"); letreiro.width = 2048; letreiro.height = 512;
  { const x = letreiro.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, 2048, 512); x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "alphabetic";
    let tam = 480; const fonte = () => { x.font = `700 ${tam}px "Segoe UI Variable Display","Segoe UI",-apple-system,"SF Pro Display",system-ui,sans-serif`; };
    if ("letterSpacing" in x) x.letterSpacing = "-14px";
    fonte(); while (x.measureText("HM Boost").width > 1980 && tam > 200) { tam -= 8; fonte(); }
    x.fillText("HM Boost", 1024, 440); }
  const tNome = nova(); subir(tNome, letreiro, gl.RGBA8);
  // assim que a marca chega, o nome gigante passa a ser o desenho dela
  { const marca = new Image(); marca.onload = () => { const x = letreiro.getContext("2d"), l = 1960, a = l * marca.naturalHeight / marca.naturalWidth; x.fillStyle = "#000"; x.fillRect(0, 0, 2048, 512); x.drawImage(marca, (2048 - l) / 2, 440 - a, l, a); subir(tNome, letreiro, gl.RGBA8); dispatchEvent(new Event("hm-marca")); }; marca.src = "img/nome-3d.svg"; }

  // as dobras da parede ficam sempre ligadas na unidade 4
  const tDob = nova(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([15, 16, 18, 255])); gl.generateMipmap(gl.TEXTURE_2D);
  const prender = () => { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tDob); }; prender();

  const telas = [];
  const api = {
    gl, telas,
    async carregar(i, url) {
      const t = { tex: vazia, pronta: false }; telas[i] = t;
      const img = await (await fetch(url)).blob(); const bmp = await createImageBitmap(img, { colorSpaceConversion: "none" });
      t.tex = nova(); subir(t.tex, bmp); bmp.close(); t.pronta = true;
    },
    async parede(url) { const bmp = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: "none" }); subir(tDob, bmp); bmp.close(); prender(); },
    dinamica(i, fonte) { const t = telas[i] && telas[i].din ? telas[i] : (telas[i] = { tex: nova(), din: true, pronta: true }); subir(t.tex, fonte); },
    tamanho(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } gl.viewport(0, 0, w, h); },
    desenhar(v) {
      const { cam, alvo } = v;
      let dx = alvo[0] - cam[0], dy = alvo[1] - cam[1], dz = alvo[2] - cam[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      const lh = Math.hypot(dx, dz) || 1, lx = -dz / lh, lz = dx / lh;      // lado = dir x cima
      const cx = -lz * dy, cy = lz * dx - lx * dz, cz = lx * dy;
      gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform2f(u.uDesl, v.desl[0], v.desl[1]);
      gl.uniform3f(u.uCam, ...cam); gl.uniform3f(u.uDir, dx, dy, dz); gl.uniform3f(u.uLado, lx, 0, lz); gl.uniform3f(u.uCima, cx, cy, cz);
      gl.uniform1f(u.uFoco, v.foco); gl.uniform1f(u.uRola, v.rola); gl.uniform1f(u.uModo, v.modo || 0); gl.uniform1f(u.uSalto, v.salto || 0); gl.uniform1f(u.uOnda, v.onda || 0); gl.uniform4f(u.uRato, ...(v.rato || [0, 0, 1, 0])); gl.uniform1f(u.uTempo, v.tempo); gl.uniform1f(u.uNome, v.nome); gl.uniform1f(u.uLimpo, v.limpo); gl.uniform1f(u.uLuz, v.luz);
      gl.uniform1f(u.uLodFino, -.35); gl.uniform1f(u.uNomeT, v.nomeT);
      const A = telas[v.a], B = telas[v.b];
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A ? A.tex : vazia);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B ? B.tex : vazia);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tNome);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  return api;
}
