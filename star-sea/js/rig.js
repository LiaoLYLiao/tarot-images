'use strict';

// 讓靜態插畫輕輕動起來。原則：身體是硬的、完全不變形，只有標出來的部位（尾巴、披風角、觸手）從根部往末端擺。
// 動作要慢、要小、停得下來；彈簧都設成不會來回晃。
// 換姿勢或換階段時，把兩張圖的頭對齊再依比重相加，中間不會跳。
// 沒有 WebGL2 或讀不到圖時 rig.ok 會是 false，畫面自動改用靜態圖。

// c：頭的中心（占寬、占高）；r：頭的半徑（以圖高為 1）；eyes：眼睛 [x, y, 半徑]（以圖高為 1，眨眼用）
const RIG_INFO = {
  'pets/shark-1.webp': { c: [0.46, 0.42], r: 0.24, eyes: [[0.193, 0.442, 0.07], [0.441, 0.34, 0.072]] },
  'pets/shark-2.webp': { c: [0.5, 0.33], r: 0.22, eyes: [[0.253, 0.38, 0.062], [0.477, 0.304, 0.062]] },
  'pets/shark-3.webp': { c: [0.4, 0.41], r: 0.22, eyes: [[0.173, 0.448, 0.064], [0.396, 0.37, 0.064]] },
  'pets/shark-4.webp': { c: [0.38, 0.42], r: 0.22, eyes: [[0.229, 0.488, 0.092], [0.429, 0.394, 0.098]] },
  'pets/shark-5.webp': { c: [0.405, 0.3], r: 0.23, eyes: [[0.179, 0.337, 0.066], [0.423, 0.279, 0.072]] },
  'pets/shark-6.webp': { c: [0.59, 0.195], r: 0.16, eyes: [[0.298, 0.249, 0.046], [0.455, 0.191, 0.05]] },
  'pets/shark-7.webp': { c: [0.425, 0.161], r: 0.137, eyes: [[0.202, 0.166, 0.035], [0.329, 0.149, 0.041]] },
  'pets/shark-8.webp': { c: [0.395, 0.26], r: 0.132, eyes: [[0.175, 0.305, 0.038], [0.303, 0.283, 0.043]] },
  'pets/shark-dash.webp': { c: [0.51, 0.15], r: 0.15 },
  'pets/shark-dash8.webp': { c: [0.503, 0.206], r: 0.13 },
};
// 其他五位：每階依序是 [頭 x, 頭 y, 頭半徑, 擺動倍率]；拿劍、扛石頭、踩書的擺小一點，硬的東西才不會軟掉
Object.entries({
  turtle: [[0.48, 0.55, 0.22], [0.48, 0.22, 0.2, 0.7], [0.73, 0.53, 0.2, 0.6], [0.5, 0.22, 0.2], [0.48, 0.35, 0.15], [0.58, 0.35, 0.14, 0.6], [0.8, 0.35, 0.13, 0.7], [0.35, 0.28, 0.14, 0.7]],
  manta: [[0.5, 0.42, 0.3], [0.55, 0.3, 0.2], [0.45, 0.33, 0.2], [0.5, 0.35, 0.22], [0.5, 0.25, 0.15, 0.5], [0.65, 0.25, 0.15, 0.5], [0.5, 0.16, 0.12, 0.22], [0.5, 0.28, 0.13]],
  whaleshark: [[0.42, 0.4, 0.28], [0.5, 0.36, 0.26], [0.5, 0.5, 0.26, 0.7], [0.47, 0.38, 0.26], [0.5, 0.3, 0.2, 0.7], [0.42, 0.3, 0.18, 0.8], [0.65, 0.2, 0.15], [0.47, 0.24, 0.15]],
  jelly: [[0.4, 0.4, 0.24], [0.55, 0.36, 0.22], [0.65, 0.32, 0.2, 0.8], [0.5, 0.32, 0.22], [0.55, 0.2, 0.13], [0.62, 0.22, 0.14], [0.5, 0.22, 0.16], [0.6, 0.2, 0.15]],
  seahorse: [[0.55, 0.26, 0.17, 0.8], [0.5, 0.33, 0.2], [0.5, 0.2, 0.16, 0.7], [0.45, 0.35, 0.18], [0.45, 0.22, 0.15], [0.6, 0.3, 0.15, 0.8], [0.55, 0.23, 0.1, 0.4], [0.42, 0.2, 0.12, 0.5]],
}).forEach(([who, list]) => list.forEach(([x, y, r, k], i) => (RIG_INFO[`pets/${who}-${i + 1}.webp`] = { c: [x, y], r, k })));

// 會動的部位（其他地方完全不變形）：[根部 x, y, 末端 x, y, 半寬, 幅度倍率]，x、y 是圖寬、圖高的十分之幾，半寬以圖高為 1。一張最多四處。
// 標的是尾巴、披風角、鈴鐺、燈籠、觸手；臉、手、肚子、拿著的硬東西都不標
const PINS = {
  shark: [
    [[9.2, 6, 8.2, 1, 0.17], [7.5, 5.5, 8.3, 8.8, 0.13], [2.5, 6.5, 0.6, 9, 0.12]],
    [[9.3, 5, 8, 0.5, 0.16], [2.5, 6, 1.5, 9.8, 0.13]],
    [[9.5, 6, 8.2, 0.8, 0.16], [5.6, 1.9, 7.5, 1.4, 0.07]],
    [[9.6, 5.5, 8.7, 0.8, 0.16], [7.5, 5, 8.8, 8.3, 0.14], [6, 2.1, 8, 2.8, 0.06]],
    [[9.6, 5.5, 8.4, 0.8, 0.17], [2.5, 6.5, 1, 8.3, 0.1], [7, 6.5, 8, 8.3, 0.1]],
    [[4, 7.5, 6, 9.3, 0.14, 1.3], [3, 4.2, 1.2, 6.5, 0.14], [8, 4, 8.8, 6.7, 0.13]],
    [[2.5, 6.885, 2.914, 9.6, 0.19, 1.2], [6.5, 4.669, 8.8, 6.625, 0.127], [3, 4.376, 1.2, 6.723, 0.098]],
    [[2.578, 7.184, 3.027, 9.6, 0.19, 1.2], [6.2, 4.814, 8, 7.737, 0.16], [2.5, 4.342, 0.5, 6.888, 0.113]],
  ],
  turtle: [
    [[8.5, 4.6, 8.4, 7.2, 0.07]],
    [[8.8, 3.3, 8.8, 6, 0.1]],
    [[1, 6.6, 0.7, 9, 0.08], [3.4, 6, 3.4, 9, 0.09]],
    [[2, 5.6, 1.7, 7.4, 0.09]],
    [[2, 6.3, 1, 9.3, 0.12], [8.5, 6.3, 8.4, 9.3, 0.11], [8.2, 2.3, 8.3, 4, 0.06]],
    [[7.8, 6.3, 8.6, 8.3, 0.1], [1.8, 5.6, 1.7, 7.3, 0.07], [6, 7.5, 6.2, 9, 0.05]],
    [[4, 5.5, 1, 9.7, 0.13], [8.7, 5.3, 8.4, 7.8, 0.11], [1.5, 4.3, 0.2, 6.5, 0.08]],
    [[5.5, 5, 9.3, 9.7, 0.13], [1.7, 5, 1.5, 9, 0.1], [7.5, 5, 9.5, 7.3, 0.08]],
  ],
  manta: [
    [[8.9, 4, 8.5, 1, 0.13]],
    [[7.5, 3.7, 9.6, 3, 0.16], [2.5, 6, 0.5, 6.8, 0.12], [7, 6, 8.8, 7.6, 0.13], [4, 7.6, 4, 9.5, 0.12]],
    [[4, 7, 3.3, 9.6, 0.12], [2.5, 5.5, 0.6, 8, 0.13], [7, 4.4, 9.4, 4, 0.13], [6.9, 6.2, 8, 9.3, 0.17]],
    [[8.5, 4.5, 8.8, 1, 0.09]],
    [[4.6, 7.6, 4, 9.6, 0.1], [3, 6.3, 0.8, 8.3, 0.13], [8, 5.5, 8.7, 8.3, 0.11]],
    [[4.8, 8, 5, 9.7, 0.1], [2.3, 5.5, 1, 8.4, 0.13], [8.5, 6, 8.6, 8.7, 0.1]],
    [[3.2, 6.5, 3.5, 9, 0.1], [2.5, 4.5, 0.7, 7, 0.12], [7.7, 4.5, 9.2, 7, 0.12]],
    [[4.6, 6, 5, 9.3, 0.12], [3, 5.5, 2, 8, 0.12], [7, 5.5, 8.5, 7.5, 0.12]],
  ],
  whaleshark: [
    [[9.3, 4.5, 8.3, 0.6, 0.13]],
    [[9.3, 4, 8.6, 0.6, 0.13], [1.5, 6.5, 0.3, 7.6, 0.09]],
    [[7, 7.6, 7, 8.8, 0.05]],
    [[9.2, 3.6, 8.4, 0.6, 0.13], [1.5, 6.7, 0.7, 9, 0.1]],
    [[9.3, 4, 8.3, 0.9, 0.13]],
    [[6, 9, 9, 8, 0.14, 1.3], [7, 5, 8.8, 6, 0.11], [2, 6.5, 1.3, 8.5, 0.12]],
    [[4.5, 8.5, 7.5, 8.7, 0.14, 1.3], [2, 4, 0.4, 6.5, 0.12]],
    [[5.5, 8.5, 8.3, 8.5, 0.14, 1.3], [2, 5, 0.6, 7, 0.14], [8, 5, 8.6, 7, 0.13], [3, 7.5, 4, 9.6, 0.1]],
  ],
  jelly: [
    [[3.5, 6.4, 3.5, 9.6, 0.17, 1.5], [5.8, 6.4, 6.4, 9.4, 0.14, 1.5], [8.2, 4, 8.8, 8, 0.12]],
    [[3, 6, 1.2, 9, 0.17, 1.5], [5.5, 6.3, 5, 9.8, 0.18, 1.5], [7.5, 6, 9.3, 8.7, 0.15, 1.5]],
    [[2.3, 1.8, 1.3, 5.8, 0.17, 1.4], [3.8, 5.5, 3, 7, 0.08, 1.4], [8, 5, 9, 6.6, 0.1, 1.4]],
    [[3, 7, 1.5, 9, 0.13, 1.5], [5, 7, 4.8, 9.7, 0.16, 1.5], [7.5, 7, 8.5, 8.7, 0.12, 1.5]],
    [[3.5, 5.5, 1.5, 8.5, 0.17, 1.3], [5.5, 6.3, 5.5, 9.7, 0.16, 1.5], [7.5, 5.5, 8.7, 8, 0.13, 1.3], [2, 1.7, 1, 4.4, 0.09]],
    [[3, 4.5, 2, 8, 0.17, 1.4], [5.5, 6, 5.3, 9.7, 0.15, 1.5], [7.5, 5, 8.7, 8.2, 0.13, 1.4], [2.7, 1.3, 0.6, 2.6, 0.1]],
    [[3, 6, 1.7, 9, 0.17, 1.5], [5, 6, 5, 9.7, 0.18, 1.5], [7, 6, 8.5, 9, 0.17, 1.5]],
    [[3, 6, 1.7, 9, 0.17, 1.5], [5, 6, 5, 9.7, 0.18, 1.5], [7, 6, 8.5, 9, 0.17, 1.5], [8, 3, 9.3, 6, 0.1]],
  ],
  seahorse: [
    [[7.8, 5.3, 9.5, 6.3, 0.1], [1.7, 3, 0.7, 4.6, 0.07]],
    [[6.3, 6, 8.5, 6.9, 0.09]],
    [[7, 5.8, 8.1, 6.9, 0.09]],
    [],
    [[6.5, 5, 9.3, 6.3, 0.13], [7.3, 6.7, 7.8, 8, 0.06]],
    [[8, 5.3, 9.2, 8, 0.14], [2.7, 5.5, 1, 8, 0.13]],
    [[7, 5, 8.8, 8.2, 0.14], [2.2, 5.5, 0.8, 7.3, 0.1], [1.5, 2.8, 0.5, 4.2, 0.07]],
    [[7, 4, 9, 7.5, 0.17], [2.3, 5, 0.8, 6.5, 0.09], [1.9, 2.8, 0.5, 4.4, 0.07]],
  ],
};
Object.entries(PINS).forEach(([who, list]) => list.forEach((p, i) => (RIG_INFO[`pets/${who}-${i + 1}.webp`].pins = p)));
// 衝刺時整條身體像魚一樣從胸口往尾巴擺
['shark-dash', 'shark-dash8'].forEach((f) => (RIG_INFO[`pets/${f}.webp`].pins = [[5, 4, 5, 10, 0.5, 2.2]]));

// 魔王：肚子是挖空的，牌畫在後面。belly：洞口橢圓 [中心占寬, 中心占高, 半寬, 半高]（後兩個以圖高為 1）；k 是擺動倍率
const BOSS_INFO = {
  '': [0.497, 0.548, 0.208, 0.326],
  Fool: [0.462, 0.626, 0.187, 0.261], 'Fool-r': [0.454, 0.64, 0.181, 0.255],
  Magician: [0.498, 0.637, 0.173, 0.252], 'Magician-r': [0.502, 0.632, 0.174, 0.253],
  Empress: [0.504, 0.615, 0.165, 0.242], 'Empress-r': [0.46, 0.567, 0.191, 0.277],
  Emperor: [0.499, 0.584, 0.176, 0.269, 0.5], 'Emperor-r': [0.486, 0.576, 0.179, 0.273, 0.5],
  Lovers: [0.521, 0.691, 0.169, 0.23, 0.7], 'Lovers-r': [0.492, 0.673, 0.169, 0.25, 0.7],
  Devil: [0.52, 0.597, 0.172, 0.271], 'Devil-r': [0.503, 0.596, 0.171, 0.276],
  Tower: [0.511, 0.713, 0.145, 0.214, 0.4], 'Tower-r': [0.502, 0.731, 0.145, 0.221, 0.4],
  Star: [0.501, 0.54, 0.161, 0.237], 'Star-r': [0.498, 0.545, 0.184, 0.266],
  Moon: [0.52, 0.563, 0.162, 0.243], 'Moon-r': [0.495, 0.55, 0.165, 0.25],
  Sun: [0.499, 0.616, 0.159, 0.24, 0.7], 'Sun-r': [0.504, 0.628, 0.176, 0.25, 0.7],
};
// 有專屬魔王的牌用自己的（逆位是另一個樣子），其他牌先用共用的夢魘
const bossKey = (p) => (BOSS_INFO[p.card.file] ? p.card.file + (p.reversed ? '-r' : '') : '');
const bossSrc = (key) => `pets/${key ? `boss-${key}` : 'foe-boss'}.webp`;
Object.entries(BOSS_INFO).forEach(([key, [x, y, , ry, k]]) => (RIG_INFO[bossSrc(key)] = { c: [x, y], r: ry + 0.04, k }));

const rig = (() => {
  const cv = document.createElement('canvas'), tex = {}, imgs = {};
  const NX = 28, NY = 40;
  let gl = null, U = {}, n = 0, full = null, cell = [0, 0, 1, 1], scale = 1;
  const VS = `attribute vec2 p; uniform vec2 cell, head, ctr, s, turn; uniform vec3 face; uniform vec4 pin[4]; uniform vec2 pw[4]; uniform float asp, h, rot, r, sway, bend, ph, wave, arch, flap; uniform vec3 pinch; varying vec2 uv; varying vec2 q;
    mat2 R(float a) { float c = cos(a), n = sin(a); return mat2(c, n, -n, c); }
    void main() {
      uv = p; q = vec2(p.x * asp, p.y);
      vec2 v = q - ctr;
      for (int i = 0; i < 4; i++) {
        vec2 a = pin[i].xy, d = pin[i].zw - a; float L = length(d);
        if (L < 0.001) continue;
        vec2 u = d / L, o = q - a; float t = dot(o, u) / L, side = abs(dot(o, vec2(-u.y, u.x)));
        float k = smoothstep(0.0, 1.1, t) * (1.0 - smoothstep(1.2, 1.7, t)) * (1.0 - smoothstep(pw[i].x * 0.55, pw[i].x * 1.1, side));
        v += R((sway * pw[i].y * sin(ph + float(i) * 0.9 - t * 1.2) + bend) * k) * o - o;
      }
      v += turn * (1.0 - smoothstep(face.z * 0.25, face.z, length(q - face.xy))); // 臉往旁邊移、輪廓不動，看起來就像轉頭
      // 整個身體的動作：收縮（傘面收、下襬放）、兩側抬起、從底部往頭彎。都是連續的，接縫不會裂
      vec2 z = v + ctr; float ax = asp * 0.5, dx = z.x - ax, g = exp(-pow((z.y - pinch.y) / 0.24, 2.0)), low = smoothstep(pinch.y + 0.2, 1.0, z.y);
      dx *= 1.0 - pinch.x * g + pinch.x * pinch.z * low;
      float e = smoothstep(0.3, 1.05, abs(dx) / ax); dx *= 1.0 - abs(flap) * 0.22 * e; z = vec2(ax + dx, z.y - flap * e * ax * 0.62);
      float up = clamp(1.0 - z.y, 0.0, 1.0); vec2 F = vec2(ax, 1.0); z = F + R(arch * up * up * (3.0 - 2.0 * up)) * (z - F); v = z - ctr;
      float far = max(0.0, length(v) - r); v = R(wave * sin(ph - far * 3.0) * min(1.0, far * 2.4)) * v;
      vec2 w = head + R(rot) * (s * v * h);
      gl_Position = vec4(w / cell * 2.0 - 1.0, 0.0, 1.0); gl_Position.y *= -1.0;
    }`;
  const FS = `precision mediump float; varying vec2 uv; varying vec2 q; uniform sampler2D a, b; uniform float mixv, blink, w, glow; uniform vec3 e1, e2;
    float eye(vec3 e) { return 1.0 - smoothstep(e.z, e.z * 1.35, length(q - e.xy)); }
    void main() {
      vec4 A = texture2D(a, uv, -0.6), B = texture2D(b, uv, -0.6);
      vec4 c = mix(A, B, max(mixv, blink * max(eye(e1), eye(e2))));
      c.rgb = mix(c.rgb, vec3(1.0, 0.95, 0.78) * c.a, glow);
      gl_FragColor = c * w;
    }`;
  function init() {
    gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) return;
    const pr = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pr, s); }
    gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl = null; return; }
    gl.useProgram(pr);
    U = {}; for (const k of ['cell', 'head', 'ctr', 's', 'asp', 'h', 'rot', 'r', 'sway', 'bend', 'ph', 'wave', 'pin', 'pw', 'turn', 'face', 'a', 'b', 'mixv', 'blink', 'w', 'glow', 'e1', 'e2', 'arch', 'flap', 'pinch']) U[k] = gl.getUniformLocation(pr, k);
    const v = [], ix = [];
    for (let y = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) v.push(x / NX, y / NY);
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const i = y * (NX + 1) + x; ix.push(i, i + 1, i + NX + 1, i + 1, i + NX + 2, i + NX + 1); }
    n = ix.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    full = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, full); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); // 各層依比重相加，重疊的地方剛好補滿
    gl.enable(gl.SCISSOR_TEST);
    gl.uniform1i(U.a, 0); gl.uniform1i(U.b, 1);
  }
  // 拆出來的圖層大多是空的：只留下有圖案的格子，手機少畫很多
  function trim(i) {
    try {
      const K = 8, W = NX * K, H = NY * K, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d', { willReadFrequently: true }), ix = [];
      x.drawImage(i, 0, 0, W, H);
      const a = x.getImageData(0, 0, W, H).data;
      for (let gy = 0; gy < NY; gy++) for (let gx = 0; gx < NX; gx++) {
        let hit = false;
        for (let y = Math.max(0, gy * K - 1); y < Math.min(H, gy * K + K + 1) && !hit; y++) for (let u = Math.max(0, gx * K - 1); u < Math.min(W, gx * K + K + 1); u++) if (a[(y * W + u) * 4 + 3]) { hit = true; break; }
        if (hit) { const q = gy * (NX + 1) + gx; ix.push(q, q + 1, q + NX + 1, q + 1, q + NX + 2, q + NX + 1); }
      }
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
      return { buf, n: ix.length };
    } catch { return {}; } // 讀不到像素就整張畫
  }
  function upload(src) {
    const i = imgs[src], t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    tex[src] = { t, asp: i.naturalWidth / i.naturalHeight, ...(src.includes('-part-') ? trim(i) : {}) };
  }
  const api = {
    cv, ok: true,
    has: (src) => api.ok && !!tex[src],
    load(src) {
      if (!api.ok) return Promise.resolve(false);
      if (!gl) { init(); if (!gl) { api.ok = false; return Promise.resolve(false); } }
      return (imgs[src]?.wait || new Promise((done) => {
        const i = (imgs[src] = new Image());
        i.onload = () => { if (i.src.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(i.src), 0); try { upload(src); done(true); } catch { done(false); } };
        i.onerror = () => { delete imgs[src]; done(false); };
        // 先抓成檔案再給畫布，避免有些環境不准畫布讀圖；抓不到就直接用網址
        const plain = () => fetch(src).then((q) => (q.ok ? q.blob() : Promise.reject())).then((b) => (i.src = URL.createObjectURL(b)), () => (i.src = src));
        if (window.PET_DATA?.[src]) i.src = window.PET_DATA[src]; // 試玩版把圖放在頁面裡
        else if (window.PET_PACK) window.PET_PACK(src).then((d) => (d ? (i.src = d) : plain())); // 其他角色各包成一個檔，用到才載
        else plain();
      })).then((r) => r);
    },
    // 開始畫一格；cells 是並排幾塊 w×h 的區域
    begin(w, h, cells = 1, k = 1) {
      const W = Math.ceil(w * cells * k), H = Math.ceil(h * k);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      scale = k; cell = [0, 0, w, h];
      gl.scissor(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      api.cell(0);
    },
    cell(i) { const [, , w, h] = cell; gl.viewport(i * w * scale, 0, w * scale, h * scale); gl.scissor(i * w * scale, 0, w * scale, h * scale); gl.uniform2f(U.cell, w, h); },
    over(on) { gl.blendFunc(gl.ONE, on ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE); }, // 圖層要蓋住後面的；整張圖交替時則是相加
    aspect: (src) => tex[src].asp,
    // 圖以 (x, y) 為中心、高 h、旋轉 rot 時，頭會在哪裡
    headAt(src, x, y, h, rot = 0, sx = 1, sy = 1) {
      const m = RIG_INFO[src], u = (m.c[0] - 0.5) * tex[src].asp * h * sx, v = (m.c[1] - 0.5) * h * sy, c = Math.cos(rot), s = Math.sin(rot);
      return [x + u * c - v * s, y + u * s + v * c];
    },
    draw(src, o) {
      const T = tex[src], m = RIG_INFO[src], B = tex[o.face] || T, no = [-9, -9, 0.01], e = m.eyes && o.closed && tex[o.closed] ? m.eyes : null;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (o.mix > 0.01 ? B : e ? tex[o.closed] : T).t);
      gl.uniform2f(U.head, o.x, o.y); gl.uniform2f(U.ctr, m.c[0] * T.asp, m.c[1]); gl.uniform2f(U.s, o.sx ?? 1, o.sy ?? 1);
      gl.uniform1f(U.asp, T.asp); gl.uniform1f(U.h, o.h); gl.uniform1f(U.rot, o.rot || 0); gl.uniform1f(U.r, m.r);
      const P = new Float32Array(16), Q = new Float32Array(8);
      (m.pins || []).forEach(([x, y, X, Y, w, amp = 1], i) => { P.set([x / 10 * T.asp, y / 10, X / 10 * T.asp, Y / 10], i * 4); Q.set([w, amp], i * 2); });
      gl.uniform4fv(U.pin, P); gl.uniform2fv(U.pw, Q);
      gl.uniform1f(U.sway, (o.sway || 0) * 0.075); gl.uniform1f(U.bend, o.bend || 0); gl.uniform1f(U.ph, o.ph || 0); gl.uniform1f(U.wave, (o.wave || 0) * (m.k || 1));
      gl.uniform2fv(U.turn, o.turn || [0, 0]); gl.uniform3fv(U.face, m.face || (o.turn ? [m.c[0] * T.asp, m.c[1], m.r * 1.1] : [-9, -9, 0.01]));
      gl.uniform1f(U.arch, o.arch || 0); gl.uniform1f(U.flap, o.flap || 0);
      gl.uniform3f(U.pinch, o.pinch || 0, src.includes('jelly') ? m.c[1] : 0.62, src.includes('jelly') ? 1.4 : 0); // 水母收的是傘面，其他人動的是肚子
      gl.uniform1f(U.mixv, o.mix > 0.01 ? o.mix : 0); gl.uniform1f(U.blink, o.mix > 0.01 ? 0 : o.blink || 0); gl.uniform1f(U.w, o.w ?? 1); gl.uniform1f(U.glow, o.glow || 0);
      gl.uniform3fv(U.e1, e?.[0] || no); gl.uniform3fv(U.e2, e?.[1] || no);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, T.buf || full);
      gl.drawElements(gl.TRIANGLES, T.buf ? T.n : n, gl.UNSIGNED_SHORT, 0);
    },
  };
  // 手機把畫面收到背景時可能會丟掉繪圖資料，回來時重建
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; for (const k in tex) delete tex[k]; });
  cv.addEventListener('webglcontextrestored', () => { init(); if (gl) Object.keys(imgs).forEach((s) => imgs[s].complete && imgs[s].naturalWidth && upload(s)); });
  return api;
})();

// 每隔幾秒眨一次眼；回傳 0（睜開）到 1（閉上）
const blinkAt = (t) => { const k = (t % 3.7) - 3.5; return k > 0 ? Math.sin((k / 0.2) * Math.PI) : 0; };

// 守護者房間裡的鯊鯊：呼吸、擺尾、眨眼、朝手指靠過去，成長時從舊的樣子長成新的樣子
function livePet(box) {
  const view = document.createElement('canvas'), ctx = view.getContext('2d');
  view.className = 'pet-live';
  const s = { char: '', stage: -1, now: '', old: '', m: 1, mood: 'normal', face: null, fm: 0, sq: 0, sv: 0, lean: 0, leanTo: 0, bend: 0, bv: 0, hop: 0, hv: 0, ph: 0, glow: 0, glowTo: 0, sway: 1 };
  const doll = makePuppet(), actor = makeActor(), mana = aura(), fit = (st, W, H) => petFit(stageNo(st), rig.aspect(st), W, H), stageNo = (st) => +st.match(/-(\d)/)[1] - 1;
  const dolls = (src) => PUPPETS[src] && PUPPETS[src].files.every(rig.has);
  let raf = 0, last = 0, t = 0, tok = 0, slow = 0, eco = 0;
  const open = () => box.offsetParent !== null && !state.diving && document.body.contains(view);
  function frame(now) {
    raf = 0;
    if (!open() || !rig.ok) return;
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016), W = box.clientWidth, H = box.clientHeight, ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k));
    const gap = (now - last) / 1000;
    last = now; raf = requestAnimationFrame(frame);
    if (!rig.has(s.now) || !H) return;
    t += dt;
    // 連續兩秒左右都畫不到每秒 40 格：先降細緻度，再拿掉幾層光，動作一定要順
    if (eco < 2) { slow = Math.max(0, slow + (gap > 0.025 && gap < 0.3 ? gap : -dt * 1.5)); if (slow > 2) { eco++; slow = 0; mana.lite = eco > 1; } }
    const happy = s.mood === 'happy' || s.mood === 'eat', sad = s.mood === 'sad';
    s.m = Math.min(1, s.m + dt / 1.1);
    s.fm = ease(s.fm, s.mood !== 'normal' && s.face && rig.has(s.face) ? 1 : 0, 13);
    // 被摸時輕輕壓一下、浮起來一點就回去，不來回彈；尾巴慢半拍跟上
    s.sv += (-s.sq * 110 - s.sv * 19) * dt; s.sq += s.sv * dt;
    s.hv += (-s.hop * 60 - s.hv * 14) * dt; s.hop += s.hv * dt;
    s.lean = ease(s.lean, s.leanTo + (sad ? 0.04 : 0), 4);
    s.bend = ease(s.bend, -s.lean * 0.5 + (sad ? -0.08 : 0), 2.5);
    s.sway = ease(s.sway, happy ? 1.6 : sad ? 0.5 : 1, 2.5); s.ph += dt * (0.7 + s.sway * 0.8);
    // 版面高度變了（例如問題卡收起來），滑過去，不用跳的
    const at = box.getBoundingClientRect(), mid = at.top + at.height / 2;
    if (s.H && Math.abs(s.H - H) > 6) view.animate([{ translate: `0 ${s.mid - mid}px`, scale: s.H / H }, { translate: '0 0', scale: 1 }], { duration: 480, easing: 'cubic-bezier(.3,0,.2,1)' });
    s.H = H; s.mid = mid;
    s.glow = ease(s.glow, s.glowTo, s.glowTo ? 1.6 : 3);
    const w = Math.max(W, box.parentNode.clientWidth), h = H + 190, k = Math.min(devicePixelRatio || 1, [2, 1.5, 1.25][eco]);
    if (view.width !== Math.ceil(w * k) || view.height !== Math.ceil(h * k)) { view.width = Math.ceil(w * k); view.height = Math.ceil(h * k); view.style.width = `${w}px`; view.style.height = `${h}px`; }
    rig.begin(w, h, 1, k);
    const smooth = (a, b, x) => { const q = Math.max(0, Math.min(1, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
    // 長大：先亮成一團光，最亮的時候才換樣子，再從光裡顯現，不會看到兩個影子疊在一起
    const e = smooth(0.42, 0.58, s.m), white = s.m < 1 ? Math.min(smooth(0, 0.4, s.m), 1 - smooth(0.6, 1, s.m)) : 0;
    const breath = Math.sin(t * 1.1) * 0.006, sx = 1 + s.sq * 0.6 - breath * 0.4 + s.glow * 0.03, sy = 1 - s.sq * 0.6 + breath + s.glow * 0.03, cx = w / 2, bob = (h - H) / 2 + Math.sin(t * 1.1 - 0.6) * 4 - s.hop * 90;
    if (!dolls(s.now)) actor.step(dt, s.char, { mood: sad ? 'sad' : happy ? 'happy' : 'normal', look: s.leanTo * 10, lookY: s.lookY || 0, idle: !s.held && s.m >= 1 });
    const looks = [[s.now, e]]; if (e < 1 && rig.has(s.old)) looks.push([s.old, 1 - e]);
    const fits = looks.map(([st]) => fit(st, W, H)), cy = bob + looks.reduce((a, [, q], i) => a + fits[i].y * q, 0), size = (st) => fits[looks.findIndex((l) => l[0] === st)].h;
    const heads = looks.map(([st]) => rig.headAt(st, cx, cy, size(st), s.lean, sx, sy));
    const hx = looks.reduce((a, [, q], i) => a + heads[i][0] * q, 0), hy = looks.reduce((a, [, q], i) => a + heads[i][1] * q, 0), big = looks.reduce((a, [st, q]) => a + size(st) * q, 0);
    const pup = dolls(s.now), part = (m) => partSrc(s.now, `head-${m}`);
    if (pup) doll.step(dt, { mood: sad ? 'sad' : happy ? 'happy' : 'normal', look: s.leanTo * 10, lookY: s.lookY || 0, held: s.held });
    for (const [st, q] of looks) {
      if (pup && st === s.now) {
        doll.draw(st, cx, cy, size(st), { sx, sy, w: q, glow: Math.max(s.glow, white), face: s.face ? part(s.face.includes('sad') ? 'sad' : 'happy') : null, mix: s.fm, closed: part('happy'), blink: blinkAt(t) });
        continue;
      }
      const m = actor.v, f = actor.shape(st);
      rig.draw(st, { ...f, x: hx + m.x * big, y: hy - m.y * big + (1 - f.sy) * big * 0.35, h: big, rot: s.lean * 0.5 + m.rot, sx: sx * f.sx, sy: sy * f.sy, sway: s.sway, bend: m.bend, ph: s.ph, w: q,
        glow: Math.max(s.glow, white), face: st === s.now ? s.face : null, mix: st === s.now ? s.fm : 0, closed: st === s.now ? petBlink(s.char, s.stage) : null, blink: blinkAt(t) });
    }
    mana.step(dt, s.stage, false);
    const o = { x: ctx, w, h: big, cx, cy, char: s.char, art: rig.cv, W: w, H: h };
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, w, h);
    mana.back(o); ctx.drawImage(rig.cv, 0, 0, w, h); mana.front(o);
    box.classList.add('live');
  }
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  return {
    kick,
    async set(char, stage, mood) {
      if (!view.parentNode) box.appendChild(view);
      const mine = ++tok, src = petSrc(char, stage), all = char === 'shark' ? [src, petSrc(char, stage, 'happy'), petSrc(char, stage, 'sad')] : [src, petBlink(char, stage)].filter(Boolean);
      if (!(await Promise.all(all.map(rig.load)))[0]) { box.classList.remove('live'); return; }
      if (PUPPETS[src]) await Promise.all(PUPPETS[src].files.map(rig.load));
      if (mine !== tok) return kick(); // 等圖的時候又換了
      if (src !== s.now) { s.old = s.now; s.m = s.old ? 0 : 1; s.now = src; s.char = char; s.stage = stage; s.fm = 0; }
      s.mood = mood;
      if (mood !== 'normal') s.face = char === 'shark' ? petSrc(char, stage, mood) : mood === 'sad' ? null : petBlink(char, stage);
      kick();
    },
    look(dx, dy = 0) { s.leanTo = Math.max(-0.1, Math.min(0.1, dx * 0.6)); s.lookY = Math.max(-1, Math.min(1, dy * 3)); s.held = !!(dx || dy); },
    poke() { if (!s.char) return; mana.hit(); if (dolls(s.now)) { if (!doll.busy || s.held) doll.play(['wave', 'cheer', 'dance'][Math.floor(Math.random() * 3)]); } else actor.poke(s.char); },
    eat() { if (!s.char) return; if (dolls(s.now)) this.poke(); else actor.eat(); },
    joy() { if (!s.char) return; if (dolls(s.now)) doll.play('cheer'); else actor.joy(s.char); },
    doll, actor,
    // 牠現在畫在螢幕的哪裡（在首頁和房間之間游的時候要對準）
    rect() {
      const r = box.getBoundingClientRect(); if (!rig.has(s.now)) return r;
      const f = fit(s.now, r.width, r.height), w = f.h * rig.aspect(s.now);
      return new DOMRect(r.left + (r.width - w) / 2, r.top + f.y - f.h / 2, w, f.h);
    },
    charge(on) { s.glowTo = on ? 0.85 : 0; },
    get s() { return s; },
  };
}
