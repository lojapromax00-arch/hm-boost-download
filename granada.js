// A flash do CS2 em 3D, desenhada numa tela própria por cima da página (WebGL2, sem biblioteca).
// Modelo: "Flashbang" por The Blyat man (sketchfab.com/davidthe19th), licença CC BY 4.0; o modelo é o do jogo, da Valve.
// img/flash.bin (gerado do FBX): por vértice posição int16 x3, normal int8 x3 + peça u8 (0 corpo, 1 alavanca, 2 pino, 3 anel),
// tangente int8 x4, uv u16 x2; depois os índices u16. Texturas: cor, relevo (normal map) e material (R metal, G aspereza).

const VERT = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in float aPeca;
layout(location=3) in vec4 aTan; layout(location=4) in vec2 aUV;
uniform mat4 uProj, uModel; uniform vec3 uMeia; uniform vec4 uAlav; uniform vec3 uAlavDir; uniform float uPino;
out vec3 vP, vN, vT; out float vS; out vec2 vUV;
mat3 giro(vec3 e, float a){ float c = cos(a), s = sin(a), t = 1. - c;
  return mat3(t*e.x*e.x + c, t*e.x*e.y + s*e.z, t*e.x*e.z - s*e.y, t*e.x*e.y - s*e.z, t*e.y*e.y + c, t*e.y*e.z + s*e.x, t*e.x*e.z + s*e.y, t*e.y*e.z - s*e.x, t*e.z*e.z + c); }
void main(){
  vec3 p = aPos * uMeia, n = aNor, t = aTan.xyz; int peca = int(aPeca + .5);
  // a alavanca solta: gira em volta da dobradiça e voa para fora e para cima
  if (peca == 1 && uAlav.w > 0.) {
    float k = uAlav.w; vec3 eixo = normalize(cross(vec3(0., 1., 0.), uAlavDir));
    mat3 R = giro(eixo, k * 2.6) * giro(vec3(0., 1., 0.), k * 1.4);
    p = uAlav.xyz + R * (p - uAlav.xyz) + (uAlavDir * 1.2 + vec3(0., .9, 0.)) * k + vec3(0., -.9, 0.) * k * k;
    n = R * n; t = R * t;
  }
  if (peca >= 2 && uPino < .5) p = vec3(0.);   // sem o pino e o anel (já puxados): triângulos somem
  vec4 w = uModel * vec4(p, 1.); vP = w.xyz;
  mat3 M = mat3(uModel); vN = M * n; vT = M * t; vS = aTan.w < 0. ? -1. : 1.; vUV = vec2(aUV.x, 1. - aUV.y);
  gl_Position = uProj * w;
}`;

const FRAG = `#version 300 es
precision highp float;
in vec3 vP, vN, vT; in float vS; in vec2 vUV; out vec4 cor;
uniform sampler2D uCor, uRel, uMat; uniform float uLuz, uSobe;
const float PI = 3.14159265;
// o salão do site refletido no metal: escuro embaixo, azul em volta, uma faixa clara em cima
vec3 salao(vec3 r){
  vec3 c = mix(vec3(.004, .008, .03), vec3(.03, .11, .42), smoothstep(-.35, .5, r.y));
  c += vec3(.55, .7, 1.) * smoothstep(.72, .97, r.y) * 1.4;
  c += vec3(.08, .3, 1.) * pow(max(0., -r.z), 3.) * .9;
  c += vec3(.7, .8, 1.) * pow(max(0., dot(r, normalize(vec3(-.6, .55, .6)))), 24.) * 2.5;
  return c;
}
float ggx(float nh, float a){ float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d); }
vec3 luz(vec3 n, vec3 v, vec3 l, vec3 cl, vec3 alb, float metal, float a, vec3 f0){
  vec3 h = normalize(l + v); float nl = max(dot(n, l), 0.), nv = max(dot(n, v), 1e-3), nh = max(dot(n, h), 0.), vh = max(dot(v, h), 0.);
  vec3 F = f0 + (1. - f0) * pow(1. - vh, 5.); float k = (a + 1.) * (a + 1.) / 8., G = nl / (nl * (1. - k) + k) * nv / (nv * (1. - k) + k);
  vec3 spec = ggx(nh, a * a) * G * F / max(4. * nl * nv, 1e-3);
  return ((1. - F) * (1. - metal) * alb / PI + spec) * cl * nl;
}
void main(){
  vec3 alb = pow(texture(uCor, vUV).rgb, vec3(2.2));
  vec3 m = texture(uMat, vUV).rgb; float metal = m.r, a = clamp(mix(.18, .85, m.g), .08, 1.);
  vec3 tn = texture(uRel, vUV).xyz * 2. - 1.;
  vec3 N = normalize(vN), T = normalize(vT - N * dot(N, vT)), B = cross(N, T) * vS, n = normalize(T * tn.x + B * tn.y + N * tn.z);
  vec3 v = normalize(-vP), f0 = mix(vec3(.04), alb, metal);
  vec3 c = vec3(0.);
  c += luz(n, v, normalize(vec3(-.55, .75, .7)), vec3(1., .96, .9) * 3.4, alb, metal, a, f0);     // principal, de cima à esquerda
  c += luz(n, v, normalize(vec3(.8, .25, -.55)), vec3(.25, .5, 1.) * 5.5, alb, metal, a, f0);      // contorno azul, de trás
  c += luz(n, v, normalize(vec3(-.9, .1, -.4)), vec3(.15, .35, 1.) * 3., alb, metal, a, f0);       // contorno azul do outro lado
  c += luz(n, v, normalize(vec3(.2, -.7, .7)), vec3(.06, .12, .35) * 2., alb, metal, a, f0);       // de baixo, fraca
  // reflexo do salão e luz ambiente
  vec3 r = reflect(-v, n), F = f0 + (max(vec3(1. - a), f0) - f0) * pow(1. - max(dot(n, v), 0.), 5.);
  c += salao(r) * F * mix(.6, 1.6, 1. - a) + salao(n) * alb * (1. - metal) * .25;
  // quando estoura, ela mesma fica branca
  c = mix(c, vec3(4.), uLuz);
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);   // curva de cinema (ACES)
  cor = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.);
}`;

export function criarGranada(canvas, base = "img/") {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: "high-performance" });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  const u = {}; for (const n of ["uProj", "uModel", "uMeia", "uAlav", "uAlavDir", "uPino", "uCor", "uRel", "uMat", "uLuz"]) u[n] = gl.getUniformLocation(prog, n);
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  let nIdx = 0, meia = [1, 1, 1], dobradica = [0, 0, 0], alavDir = [1, 0, 0], pronta = false;
  const vao = gl.createVertexArray();

  const textura = async (arq, unidade) => {
    const bmp = await createImageBitmap(await (await fetch(base + arq)).blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unidade); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bmp); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  };
  const carregar = (async () => {
    const buf = await (await fetch(base + "flash.bin")).arrayBuffer(), dv = new DataView(buf);
    const nv = dv.getUint32(0, true); nIdx = dv.getUint32(4, true);
    const m = [0, 1, 2].map((i) => dv.getFloat32(8 + i * 4, true)), alto = m[1];
    meia = m.map((x) => x / (2 * alto));                                   // altura total = 1
    // a dobradiça da alavanca: a ponta de cima dela; e para que lado ela sai
    let topo = -2, soma = [0, 0, 0], cont = 0, cent = [0, 0, 0], nc = 0;
    for (let i = 0; i < nv; i++) {
      const o = 32 + i * 18; if (dv.getUint8(o + 9) !== 1) continue;
      const p = [0, 1, 2].map((k) => dv.getInt16(o + k * 2, true) / 32767 * meia[k]);
      cent = cent.map((x, k) => x + p[k]); nc++;
      if (p[1] > topo + .01) { topo = p[1]; soma = [0, 0, 0]; cont = 0; }
      if (p[1] > topo - .02) { soma = soma.map((x, k) => x + p[k]); cont++; }
    }
    dobradica = soma.map((x) => x / Math.max(1, cont)); cent = cent.map((x) => x / Math.max(1, nc));
    const l = Math.hypot(cent[0], cent[2]) || 1; alavDir = [cent[0] / l, 0, cent[2] / l];
    gl.bindVertexArray(vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, 32, nv * 18), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 18, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 18, 6);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 18, 9);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.BYTE, true, 18, 10);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.UNSIGNED_SHORT, true, 18, 14);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(buf, 32 + nv * 18, nIdx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    await Promise.all([textura("flash-cor.webp", 0), textura("flash-relevo.webp", 1), textura("flash-material.webp", 2)]);
    pronta = true;
  })();

  let W = 1, H = 1, cssH = 1, cssW = 1;
  function tamanho() {
    cssW = canvas.clientWidth || innerWidth; cssH = canvas.clientHeight || innerHeight;
    const e = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (cssW * cssH)));
    W = Math.max(2, Math.round(cssW * e)); H = Math.max(2, Math.round(cssH * e));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  }
  const FOV = 30 * Math.PI / 180, TG = Math.tan(FOV / 2);
  function limpar() { gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
  /** e: x, y = centro na janela (px da página); alt = altura na janela (px); rx, ry, rz em radianos; alav 0..1; pino; luz 0..1 */
  function desenhar(lista) {
    tamanho(); limpar();
    if (!pronta) return false;
    gl.useProgram(prog); gl.bindVertexArray(vao); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const asp = W / H, near = .005, far = 200, f = 1 / TG;
    gl.uniformMatrix4fv(u.uProj, false, [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
    gl.uniform3fv(u.uMeia, meia); gl.uniform3fv(u.uAlavDir, alavDir); gl.uniform1i(u.uCor, 0); gl.uniform1i(u.uRel, 1); gl.uniform1i(u.uMat, 2);
    for (const e of [].concat(lista)) {
      if (!e || e.alt <= 0) continue;
      const d = cssH / (2 * e.alt * TG), wx = (e.x - cssW / 2) / (cssH / 2) * d * TG, wy = -(e.y - cssH / 2) / (cssH / 2) * d * TG;
      const [cx, sx] = [Math.cos(e.rx || 0), Math.sin(e.rx || 0)], [cy, sy] = [Math.cos(e.ry || 0), Math.sin(e.ry || 0)], [cz, sz] = [Math.cos(e.rz || 0), Math.sin(e.rz || 0)];
      // R = Rz * Rx * Ry (gira no próprio eixo comprido, depois inclina)
      const ry = [cy, 0, -sy, 0, 1, 0, sy, 0, cy], rx = [1, 0, 0, 0, cx, sx, 0, -sx, cx], rz = [cz, sz, 0, -sz, cz, 0, 0, 0, 1];
      const mul = (a, b) => { const o = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o; };
      const R = mul(rz, mul(rx, ry));
      gl.uniformMatrix4fv(u.uModel, false, [R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, wx, wy, -d, 1]);
      gl.uniform4f(u.uAlav, dobradica[0], dobradica[1], dobradica[2], e.alav || 0); gl.uniform1f(u.uPino, e.pino === false ? 0 : 1); gl.uniform1f(u.uLuz, e.luz || 0);
      gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
    }
    return true;
  }
  return { carregar, desenhar, limpar: () => { tamanho(); limpar(); }, get pronta() { return pronta; } };
}
