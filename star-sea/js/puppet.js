'use strict';

// 會演戲的守護者：把插畫拆成頭、手、腳、尾巴、披風等圖層，各自有關節，像紙偶一樣真的動起來。
// 座標都用原圖的像素；有拆層的階段才列在這裡，其他階段照舊用 rig.js 的單張圖。
const PUPPETS = {
  'pets/shark-1.webp': {
    size: [566, 690], foot: [283, 610], face: [250, 275, 215], waist: [262, 610, 268, 385], // 腰：從底部彎到脖子
    // 由後往前畫。at：關節；pin：軟的部位從根部彎到末端 [x, y, 末端 x, y, 半寬]
    parts: [
      { n: 'tail', at: [535, 430], pin: [535, 410, 470, 40, 480] },
      { n: 'capeL', at: [140, 490], pin: [150, 480, 30, 640, 230] },
      { n: 'body' }, { n: 'footR', at: [342, 610] }, { n: 'head', at: [268, 385] }, { n: 'collar', at: [283, 400] },
      { n: 'capeR', at: [420, 380], pin: [425, 390, 490, 590, 230] },
      { n: 'star', at: [283, 402] }, { n: 'footL', at: [212, 585] }, { n: 'armL', at: [166, 474] }, { n: 'armR', at: [402, 446] },
    ],
  },
};
const partSrc = (src, n) => src.replace('.webp', `-part-${n}.webp`);
Object.entries(PUPPETS).forEach(([src, p]) => {
  const [W, H] = p.size, eyes = RIG_INFO[src].eyes;
  p.parts.forEach((q) => {
    const at = q.at || p.waist, info = { c: [at[0] / W, at[1] / H], r: 9 };
    if (q.pin) { const [x, y, X, Y, w] = q.pin; info.pins = [[(x / W) * 10, (y / H) * 10, (X / W) * 10, (Y / H) * 10, w / H]]; }
    if (q.n === 'body') { const [x, y, X, Y] = p.waist; Object.assign(info, { c: [x / W, y / H], pins: [[(x / W) * 10, (y / H) * 10, (X / W) * 10, (Y / H) * 10, 2]] }); }
    if (q.n === 'head') Object.assign(info, { eyes, face: p.face.map((v) => v / H) });
    RIG_INFO[partSrc(src, q.n)] = info;
  });
  p.files = [...p.parts.map((q) => q.n), 'head-happy', 'head-sad'].map((n) => partSrc(src, n));
});

// 動作：[開始秒數, 這時身體各處要去的位置]。只寫目標，中間由彈簧帶過去，所以動作可以隨時被下一個接走
// 身體：body 整隻傾斜、waist 腰往旁邊彎（正的往右）、x 重心左右移、y 跳起來的高度、up 拉長（負的是蹲下壓扁）
// 其他：head 頭歪、tx/ty 臉朝左右與上下、aL/aR 手（正的 aR、負的 aL 是舉高）、fL/fR 腳、arms 手往星星收
const ACTS = {
  wave: [[0, { waist: 0.1, up: -0.7, aR: -0.12, x: -6 }], [0.24, { aR: 1.75, head: 0.05, waist: -0.2, body: -0.05, tx: 0.5, up: 0.7, x: 10, fL: 0.2 }], [0.62, { aR: 1.2, waist: -0.08, up: -0.2 }], [0.86, { aR: 1.85, waist: -0.22, up: 0.5, x: 10, fL: 0.2 }], [1.1, { aR: 1.2, waist: -0.08, up: -0.2 }], [1.34, { aR: 1.85, waist: -0.22, up: 0.5, x: 10, fL: 0.2 }], [1.6, { aR: 1.2, up: -0.3 }], [1.9, {}], [2.4]],
  cheer: [[0, { up: -2, aL: 0.12, aR: -0.12, ty: 0.6 }], [0.24, { y: 62, up: 1.8, aL: -1.1, aR: 1.7, ty: -0.8, fL: 0.4, fR: -0.3 }], [0.52, { up: 0.4, aL: -1, aR: 1.5, ty: -0.4, fL: 0.1 }], [0.68, { up: -2.2, aL: -0.5, aR: 0.9, ty: 0.3 }], [0.86, { y: 48, up: 1.6, aL: -1.1, aR: 1.7, fL: 0.35, fR: -0.3, ty: -0.7, waist: 0.1 }], [1.12, { up: 0.3, aL: -0.8, aR: 1.2 }], [1.28, { up: -1.8 }], [1.5, {}], [2.2]],
  dance: [[0, { up: -0.8 }], ...[0, 1, 2, 3, 4, 5].map((i) => { const a = i % 2 ? 1 : -1; return [0.2 + i * 0.4, { waist: a * 0.22, x: a * 16, body: a * 0.05, head: a * -0.06, tx: a * 0.4, up: 0.5, y: 8, fL: a < 0 ? 0.35 : -0.05, fR: a > 0 ? -0.3 : 0.05, aL: a < 0 ? -0.6 : 0, aR: a > 0 ? 0.8 : 0 }]; }), [2.6, { up: -0.6 }], [2.8, {}], [3.3]],
  peekL: [[0, { tx: -0.4, waist: 0.05 }], [0.2, { tx: -1, waist: -0.14, x: -9, up: 0.5 }], [0.6, { tx: -1, head: -0.04, waist: -0.17, body: -0.05, x: -14, up: 0.7, fR: -0.25 }], [1.9, { tx: 0.2, waist: 0.07, up: -0.5 }], [2.2, {}], [2.8]],
  peekR: [[0, { tx: 0.4, waist: -0.05 }], [0.2, { tx: 1, waist: 0.14, x: 9, up: 0.5 }], [0.6, { tx: 1, head: 0.04, waist: 0.17, body: 0.05, x: 14, up: 0.7, fL: 0.3 }], [1.9, { tx: -0.2, waist: -0.07, up: -0.5 }], [2.2, {}], [2.8]],
  hug: [[0, { ty: 0.9, up: 0.5 }], [0.4, { ty: 1, head: -0.04, aL: 0.14, aR: -0.14, arms: 1, up: -1.4, waist: -0.08, fL: 0.2, fR: -0.12 }], [1, { ty: 1, aL: 0.14, aR: -0.14, arms: 1, up: -1.1, waist: 0.08, fL: 0.2, fR: -0.12 }], [1.6, { ty: 1, aL: 0.14, aR: -0.14, arms: 1, up: -1.4, waist: -0.08, fL: 0.2, fR: -0.12 }], [2.2, { ty: -0.4, arms: 0.4, up: 1 }], [2.7, {}], [3.3]],
  kick: [[0, { fL: -0.15, tx: -0.4, ty: 0.4, body: 0.05 }], ...[0, 1, 2].flatMap((i) => [[0.25 + i * 0.5, { fL: 0.5, body: -0.09, waist: 0.12, up: 0.5, x: 7, tx: -0.3, ty: 0.4 }], [0.5 + i * 0.5, { fL: -0.15, body: 0.05, waist: -0.07, up: -0.5, x: -4, tx: -0.3 }]]), [1.8, {}], [2.4]],
  stretch: [[0, { up: -1.2, ty: 0.5 }], [0.45, { up: 2.1, y: 10, ty: -0.9, aL: -1, aR: 1.6, waist: 0.14 }], [1.2, { up: 2.1, y: 10, ty: -0.9, aL: -1, aR: 1.6, waist: -0.14 }], [1.9, { up: -1.1, ty: 0.6 }], [2.4, {}], [3]],
};
const IDLE = ['peekL', 'peekR', 'hug', 'kick', 'stretch', 'wave', 'dance'];

function makePuppet() {
  // [勁度, 阻尼比]：頭手俐落，身體慢一點；尾巴披風星星是被帶著走的，所以留一點餘波
  const K = { head: [70, 0.85], body: [45, 0.8], waist: [60, 0.6], x: [55, 0.75], y: [95, 0.8], tx: [80, 0.95], ty: [70, 0.95], aL: [130, 0.72], aR: [130, 0.72], fL: [110, 0.75], fR: [90, 0.8], up: [150, 0.42], arms: [60, 1], tail: [38, 0.42], cape: [30, 0.4], star: [55, 0.32] };
  const v = {}, d = {};
  Object.keys(K).forEach((k) => (v[k] = d[k] = 0));
  let act = null, at = 0, wait = 1.2, lastAct = '', t = 0;
  const play = (n) => { act = ACTS[n]; at = 0; lastAct = n; };
  return {
    v, play,
    get busy() { return !!act; },
    step(dt, { mood = 'normal', look = 0, lookY = 0, held = false } = {}) {
      t += dt;
      let goal = {};
      if (act) {
        at += dt;
        if (at >= act[act.length - 1][0]) act = null;
        else for (const [s, g] of act) if (at >= s && g) goal = g;
        wait = 2.2 + Math.random() * 2.6;
      } else if (!held && mood === 'normal' && (wait -= dt) < 0) { const list = IDLE.filter((n) => n !== lastAct); play(list[Math.floor(Math.random() * list.length)]); }
      const br = Math.sin(t * 1.7), slow = Math.sin(t * 0.6), sad = mood === 'sad';
      const base = {
        head: slow * 0.018 + look * 0.09 + (sad ? -0.07 : 0), body: Math.sin(t * 0.8 - 0.7) * 0.035 + look * 0.05, waist: Math.sin(t * 0.8) * 0.06 + look * 0.16, x: Math.sin(t * 0.8 + 0.5) * 6 + look * 10, y: 4 + Math.sin(t * 1.7 - 0.8) * 5, tx: look * 1.1 + Math.sin(t * 0.43) * 0.12, ty: lookY * 0.9 - br * 0.05 + (sad ? 0.9 : 0),
        aL: br * -0.035 + (sad ? 0.08 : 0), aR: br * 0.035 - (sad ? 0.08 : 0), fL: 0.05 + Math.sin(t * 1.6) * 0.12, fR: Math.sin(t * 1.6 + 2.6) * 0.1, up: br * 0.32 + (sad ? -1 : 0), arms: 0,
      };
      // 尾巴等圖層由身體的速度拖著走，加上自己慢慢擺
      base.tail = Math.sin(t * 1.6) * (sad ? 0.06 : 0.15) - (d.body * 0.3 + d.waist * 0.12) - d.x * 0.0012;
      base.cape = Math.sin(t * 1.05 + 1.3) * 0.06 - d.body * 0.3 - d.waist * 0.08 - d.x * 0.0012 - d.y * 0.0009;
      base.star = -d.body * 0.25 - d.waist * 0.14 - d.x * 0.0016 + Math.sin(t * 1.3) * 0.02;
      for (let n = 0; n < 2; n++) for (const k in K) {
        const [k1, z] = K[k], h = dt / 2, to = base[k] + (goal[k] || 0);
        d[k] += ((to - v[k]) * k1 - d[k] * 2 * z * Math.sqrt(k1)) * h; v[k] += d[k] * h;
      }
    },
    // (cx, cy) 是整張圖的中心、h 是圖高；o 帶表情、眨眼、發光、壓扁
    draw(src, cx, cy, h, o) {
      const P = PUPPETS[src], [W, H] = P.size, k = h / H, sx = o.sx ?? 1, sy = o.sy ?? 1;
      const turn = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
      const [fx, fy] = P.foot, bs = [1 - v.up * 0.032, 1 + v.up * 0.045];
      // 身體上的一點，跟著呼吸、踮腳、傾斜之後會在哪裡
      const [wx, wy, , top] = P.waist, bendAt = (y) => { const q = Math.max(0, Math.min(1, (wy - y) / (wy - top) / 1.1)); return v.waist * q * q * (3 - 2 * q); };
      const on = ([x, y]) => {
        const [u, w] = turn(x - wx, y - wy, bendAt(y)), [a, b] = turn((u + wx - fx) * bs[0] * sx * k, (w + wy - fy) * bs[1] * sy * k, v.body + (o.rot || 0));
        return [cx + (fx - W / 2 + v.x) * k + a, cy + (fy - H / 2 - v.y) * k + b];
      };
      const rot = v.body + (o.rot || 0), S = { sx, sy };
      const own = {
        tail: { bend: v.tail }, capeL: { bend: v.cape }, capeR: { bend: -v.cape * 0.7 }, body: { sx: sx * bs[0], sy: sy * bs[1], bend: v.waist },
        collar: { sx: sx * bs[0], sy }, star: { rot: v.star, sx: sx * (1 + v.arms * 0.04), sy: sy * (1 + v.arms * 0.04) }, footL: { rot: v.fL }, footR: { rot: v.fR },
        head: { rot: v.head * 1.5, dx: v.tx * 8, dy: v.ty * 6, turn: [v.tx * 0.05, v.ty * 0.034], face: o.face, mix: o.mix, closed: o.closed, blink: o.blink },
        armL: { rot: v.aL, dx: v.arms * 7, dy: -v.arms * 3 }, armR: { rot: v.aR, dx: -v.arms * 7 },
      };
      rig.over(true);
      for (const q of P.parts) {
        const m = own[q.n], at = q.at || P.waist, [x, y] = on(at);
        rig.draw(partSrc(src, q.n), { ...S, ...m, x: x + (m.dx || 0) * k, y: y + (m.dy || 0) * k, h, rot: rot + (q.n === 'body' ? 0 : bendAt(at[1])) + (m.rot || 0), w: o.w, glow: o.glow });
      }
      rig.over(false);
    },
  };
}
