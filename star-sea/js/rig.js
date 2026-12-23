'use strict';

// 軟骨架：把一張插畫鋪在網格上即時彎曲，讓靜態圖動起來。
// 頭部附近不變形，離頭越遠擺動越大，所以尾巴、披風、觸手會像水裡的波浪一樣連著動。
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
  'pets/shark-7.webp': { c: [0.425, 0.267], r: 0.14, eyes: [[0.207, 0.272, 0.036], [0.336, 0.255, 0.042]] },
  'pets/shark-8.webp': { c: [0.395, 0.315], r: 0.14, eyes: [[0.186, 0.363, 0.04], [0.321, 0.34, 0.046]] },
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
  const NX = 18, NY = 30;
  let gl = null, U = {}, n = 0, cell = [0, 0, 1, 1], scale = 1;
  const VS = `attribute vec2 p; uniform vec2 cell, head, ctr, s; uniform float asp, h, rot, r, sway, bend, ph, breath; varying vec2 uv; varying vec2 q;
    mat2 R(float a) { float c = cos(a), n = sin(a); return mat2(c, n, -n, c); }
    void main() {
      uv = p; q = vec2(p.x * asp, p.y);
      vec2 v = q - ctr; float d = max(0.0, length(v) - r);
      v = R(bend * d + sway * sin(ph - d * 6.0 + v.x * 1.6) * min(1.0, d * 2.4)) * v;
      v.y *= 1.0 + breath * smoothstep(0.0, 0.3, d);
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
    U = {}; for (const k of ['cell', 'head', 'ctr', 's', 'asp', 'h', 'rot', 'r', 'sway', 'bend', 'ph', 'breath', 'a', 'b', 'mixv', 'blink', 'w', 'glow', 'e1', 'e2']) U[k] = gl.getUniformLocation(pr, k);
    const v = [], ix = [];
    for (let y = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) v.push(x / NX, y / NY);
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const i = y * (NX + 1) + x; ix.push(i, i + 1, i + NX + 1, i + 1, i + NX + 2, i + NX + 1); }
    n = ix.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); // 各層依比重相加，重疊的地方剛好補滿
    gl.enable(gl.SCISSOR_TEST);
    gl.uniform1i(U.a, 0); gl.uniform1i(U.b, 1);
  }
  function upload(src) {
    const i = imgs[src], t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    tex[src] = { t, asp: i.naturalWidth / i.naturalHeight };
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
        if (window.PET_DATA?.[src]) i.src = window.PET_DATA[src]; // 試玩版把圖放在頁面裡
        else fetch(src).then((q) => (q.ok ? q.blob() : Promise.reject())).then((b) => (i.src = URL.createObjectURL(b)), () => (i.src = src));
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
      gl.uniform1f(U.sway, (o.sway || 0) * (m.k || 1)); gl.uniform1f(U.bend, (o.bend || 0) * (m.k || 1)); gl.uniform1f(U.ph, o.ph || 0); gl.uniform1f(U.breath, o.breath || 0);
      gl.uniform1f(U.mixv, o.mix > 0.01 ? o.mix : 0); gl.uniform1f(U.blink, o.mix > 0.01 ? 0 : o.blink || 0); gl.uniform1f(U.w, o.w ?? 1); gl.uniform1f(U.glow, o.glow || 0);
      gl.uniform3fv(U.e1, e ? e[0] : no); gl.uniform3fv(U.e2, e ? e[1] : no);
      gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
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
  let raf = 0, last = 0, t = 0, tok = 0;
  const open = () => box.offsetParent !== null && !state.diving && document.body.contains(view);
  function frame(now) {
    raf = 0;
    if (!open() || !rig.ok) return;
    const dt = Math.min(0.034, (now - last) / 1000 || 0.016), W = box.clientWidth, H = box.clientHeight, ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k));
    last = now; raf = requestAnimationFrame(frame);
    if (!rig.has(s.now) || !H) return;
    t += dt;
    const happy = s.mood === 'happy' || s.mood === 'eat', sad = s.mood === 'sad';
    s.m = Math.min(1, s.m + dt / 1.1);
    s.fm = ease(s.fm, s.mood !== 'normal' && s.face && rig.has(s.face) ? 1 : 0, 13);
    // 彈簧：被摸會壓扁再彈回，尾巴慢半拍跟上
    s.sv += (-s.sq * 170 - s.sv * 11) * dt; s.sq += s.sv * dt;
    s.hv += (-s.hop * 120 - s.hv * 9) * dt; s.hop += s.hv * dt;
    s.lean = ease(s.lean, s.leanTo + (sad ? 0.1 : 0), 6);
    s.bv += ((-s.lean * 1.1 + (sad ? -0.35 : 0) - s.bend) * 60 - s.bv * 7) * dt; s.bend += s.bv * dt;
    s.sway = ease(s.sway, happy ? 1.9 : sad ? 0.5 : 1, 4); s.ph += dt * (1.6 + s.sway * 1.3);
    s.glow = ease(s.glow, s.glowTo, s.glowTo ? 1.6 : 3);
    const pad = 1.3, w = W * 1.02, h = H * pad, k = Math.min(devicePixelRatio || 1, 2);
    if (view.width !== Math.ceil(w * k) || view.height !== Math.ceil(h * k)) { view.width = Math.ceil(w * k); view.height = Math.ceil(h * k); view.style.width = `${w}px`; view.style.height = `${h}px`; }
    rig.begin(w, h, 1, k);
    const e = s.m * s.m * (3 - 2 * s.m), shake = s.glowTo ? Math.sin(t * 60) * 1.6 : 0;
    const sx = 1 + s.sq * 0.6, sy = 1 - s.sq * 0.6, cx = w / 2 + shake, cy = h / 2 + Math.sin(t * 1.35) * 6 - s.hop * 60;
    const looks = [[s.now, e]]; if (e < 1 && rig.has(s.old)) looks.push([s.old, 1 - e]);
    const size = (st) => Math.min(H, (W * 0.94) / rig.aspect(st));
    const heads = looks.map(([st]) => rig.headAt(st, cx, cy, size(st), s.lean, sx, sy));
    const hx = looks.reduce((a, [, q], i) => a + heads[i][0] * q, 0), hy = looks.reduce((a, [, q], i) => a + heads[i][1] * q, 0), big = looks.reduce((a, [st, q]) => a + size(st) * q, 0);
    for (const [st, q] of looks) {
      rig.draw(st, { x: hx, y: hy, h: big, rot: s.lean + Math.sin(t * 0.9) * 0.025, sx, sy, sway: 0.17 * s.sway, bend: s.bend, ph: s.ph, breath: Math.sin(t * 2.1) * 0.016, w: q,
        glow: Math.min(1, s.glow + (looks.length > 1 ? Math.sin(e * Math.PI) * 0.7 : 0)), face: st === s.now ? s.face : null, mix: st === s.now ? s.fm : 0, closed: s.char === 'shark' && st === s.now ? petSrc('shark', s.stage, 'happy') : null, blink: blinkAt(t) });
    }
    ctx.clearRect(0, 0, view.width, view.height); ctx.drawImage(rig.cv, 0, 0);
    box.classList.add('live');
  }
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  return {
    kick,
    async set(char, stage, mood) {
      if (!view.parentNode) box.appendChild(view);
      const mine = ++tok, src = petSrc(char, stage), all = char === 'shark' ? [src, petSrc(char, stage, 'happy'), petSrc(char, stage, 'sad')] : [src];
      if (!(await Promise.all(all.map(rig.load)))[0]) { box.classList.remove('live'); return; }
      if (mine !== tok) return kick(); // 等圖的時候又換了
      if (src !== s.now) { s.old = s.now; s.m = s.old ? 0 : 1; s.now = src; s.char = char; s.stage = stage; s.fm = 0; }
      s.mood = mood;
      if (mood !== 'normal') s.face = char === 'shark' ? petSrc(char, stage, mood) : null;
      kick();
    },
    look(dx) { s.leanTo = Math.max(-0.2, Math.min(0.2, dx)); },
    poke() { s.sv += 2.8; s.hv += 2.2; },
    charge(on) { s.glowTo = on ? 0.85 : 0; },
    get s() { return s; },
  };
}
