'use strict';

// 魔王戰的內容：每張大牌有自己的招式、封印與破綻、牌陣的援手，以及場景和打擊的圖。
// dive.js 管規則與操作，這裡管「這隻魔王會做什麼、看起來怎麼樣」。

// 招式名稱（出招時顯示在左下角）
const MOVE_ZH = {
  mirage: '水中月', crescent: '月牙', flare: '日冕', embers: '餘燼', starfall: '墜星', twinkle: '碎星', bolt: '落雷', rubble: '崩石',
  chains: '鎖鏈', fan: '低語', claws: '巨鉗', bloom: '荊棘開花', twin: '雙生', four: '四象', bounce: '亂步', rush: '衝撞', blades: '風刃', tide: '漲潮', coins: '落金',
};
// 每張大牌兩個招牌招；小牌照元素
const BOSS_MOVES = {
  Fool: ['bounce', 'rush'], Magician: ['four', 'chains'], HighPriestess: ['mirage', 'tide'], Empress: ['bloom', 'twin'], Emperor: ['claws', 'embers'],
  Hierophant: ['coins', 'bolt'], Lovers: ['twin', 'mirage'], Chariot: ['rush', 'flare'], Strength: ['claws', 'rush'], Hermit: ['starfall', 'mirage'],
  WheelOfFortune: ['four', 'flare'], Justice: ['blades', 'chains'], HangedMan: ['chains', 'tide'], Death: ['blades', 'bloom'], Temperance: ['tide', 'twin'],
  Devil: ['chains', 'fan'], Tower: ['bolt', 'rubble'], Star: ['starfall', 'twinkle'], Moon: ['mirage', 'crescent'], Sun: ['flare', 'embers'],
  Judgement: ['starfall', 'blades'], World: ['four', 'twin'],
  fire: ['flare', 'embers'], water: ['tide', 'crescent'], air: ['blades', 'bounce'], earth: ['claws', 'coins'],
};

const makeClash = (d) => {
  const { R, canvas, au } = d, TAU = Math.PI * 2, cache = {}, FOE = '255,70,130';
  const once = (k, f) => (cache[k] ??= f());
  const spr = (w, h, f) => { const c = canvas(w, h), x = c.getContext('2d'); x.translate(w / 2, h / 2); f(x); return c; };
  const at = (img, x, y, w, h = w, rot = 0, a = 1) => { const c = d.ctx; c.save(); c.globalAlpha *= a; c.translate(x, y); if (rot) c.rotate(rot); c.drawImage(img, -w / 2, -h / 2, w, h); c.restore(); };

  /* ================= 圖：只畫一次，之後都用貼的 ================= */
  const SHAPE = {
    orb: 'M0-11A11 11 0 1 1 0 11A11 11 0 1 1 0-11Z', flame: 'M14 0C6 11-4 11-10 6C-6 4-7 2-15 2C-10-1-12-4-16-7C-6-6-4-11 2-10C8-9 11-5 14 0Z',
    drop: 'M15 0C8 4 4 10-4 10A10 10 0 0 1-4-10C4-10 8-4 15 0Z', blade: 'M17 0L-6 6L-14 0L-6-6Z', coin: 'M0-11A11 11 0 1 1 0 11A11 11 0 1 1 0-11ZM0-5L5 0L0 5L-5 0Z',
    star: 'M0-15L3.6-4.4L15 0L3.6 4.4L0 15L-3.6 4.4L-15 0L-3.6-4.4Z', moon: 'M5-14A14.5 14.5 0 1 0 5 14A16 16 0 0 1 5-14Z', petal: 'M15 0C8 10-6 9-13 0C-6-9 8-10 15 0Z',
    spike: 'M0-14L4-5L13-6L6 1L11 10L1 7L-6 13L-6 4L-14 0L-6-4L-7-12Z', heart: 'M0 12C-16 1-12-12-3-9C-1-8 0-6 0-5C0-6 1-8 3-9C12-12 16 1 0 12Z', rock: 'M-9-10L5-13L13-3L10 8L-1 13L-12 6Z',
  };
  const TINT = { orb: '#ffd1e2', flame: '#ffc27a', drop: '#a9dcff', blade: '#e2d8ff', coin: '#ffe08a', star: '#fff1b0', moon: '#fff0c4', petal: '#ffb1cf', spike: '#ffd48c', heart: '#ff9ab8', rock: '#a8674a' }, DEEP = { flame: '#e2401a', rock: '#4a1f2c', drop: '#2f6fd0', blade: '#6a4fd0', coin: '#c47a1c', star: '#e08a2c', moon: '#d9923c', spike: '#c4541c' };
  // 所有敵彈都有同一圈紅邊：形狀屬於那張牌，紅邊代表要躲
  const bulletImg = (k) => once(`b${k}`, () => spr(120, 120, (x) => {
    const g = x.createRadialGradient(0, 0, 8, 0, 0, 58); g.addColorStop(0, `rgba(${FOE},.85)`); g.addColorStop(0.45, `rgba(${FOE},.3)`); g.addColorStop(1, `rgba(${FOE},0)`);
    x.fillStyle = g; x.fillRect(-60, -60, 120, 120); x.scale(1.75, 1.75);
    const p = new Path2D(SHAPE[k]), f = x.createLinearGradient(-8, -14, 8, 14); f.addColorStop(0, k === 'rock' ? '#ffd0a8' : '#fff'); f.addColorStop(k === 'flame' ? 0.4 : 0.5, TINT[k]); f.addColorStop(1, DEEP[k] || '#b0386e');
    x.lineJoin = 'round'; x.strokeStyle = '#3a0630'; x.lineWidth = 5; x.stroke(p); x.strokeStyle = `rgb(${FOE})`; x.lineWidth = 2.6; x.stroke(p); x.fillStyle = f; x.fill(p, 'evenodd');
  }));
  const ringImg = (rgb) => once(`r${rgb}`, () => spr(256, 256, (x) => {
    const g = x.createRadialGradient(0, 0, 60, 0, 0, 127); g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(0.7, `rgba(${rgb},.05)`); g.addColorStop(0.89, `rgba(${rgb},.5)`); g.addColorStop(0.925, 'rgba(255,255,255,.8)'); g.addColorStop(0.95, `rgba(${rgb},.35)`); g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g; x.fillRect(-128, -128, 256, 256);
  }));
  // 撞擊的瞬間：十字星芒
  const flareImg = (rgb) => once(`f${rgb}`, () => spr(256, 256, (x) => {
    x.globalCompositeOperation = 'lighter';
    for (const [len, w, a] of [[124, 9, 0], [124, 9, Math.PI / 2], [64, 6, Math.PI / 4], [64, 6, -Math.PI / 4]]) {
      x.save(); x.rotate(a); const g = x.createLinearGradient(-len, 0, len, 0); g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(0.5, '#fff'); g.addColorStop(1, `rgba(${rgb},0)`);
      x.fillStyle = g; x.beginPath(); x.moveTo(-len, 0); x.quadraticCurveTo(0, -w, len, 0); x.quadraticCurveTo(0, w, -len, 0); x.fill(); x.restore();
    }
    const c = x.createRadialGradient(0, 0, 0, 0, 0, 60); c.addColorStop(0, 'rgba(255,255,255,.9)'); c.addColorStop(0.3, `rgba(${rgb},.55)`); c.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = c; x.fillRect(-60, -60, 120, 120);
  }));
  // 魔法陣：魔王腳下的大圈（金）、預警與出現的小圈（紅、紫）
  const sigil = (rgb, n = 12) => once(`s${rgb}${n}`, () => spr(512, 512, (x) => {
    x.strokeStyle = `rgba(${rgb},1)`; x.fillStyle = `rgba(${rgb},1)`; const circ = (r, w, a) => { x.globalAlpha = a; x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); };
    circ(250, 3, 0.9); circ(240, 1, 0.6); circ(206, 1.5, 0.8); circ(146, 1, 0.55); circ(138, 2.5, 0.7);
    x.globalAlpha = 0.55; x.lineWidth = 1.2; for (let k = 0; k < 2; k++) { x.beginPath(); for (let i = 0; i <= n; i++) { const a = ((i * (k ? 5 : 4)) / n) * TAU; x.lineTo(Math.cos(a) * 206, Math.sin(a) * 206); } x.stroke(); }
    for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU, r = i % 6 ? 232 : 224; x.globalAlpha = 0.7; x.lineWidth = i % 6 ? 1 : 2.4; x.beginPath(); x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a) * 240, Math.sin(a) * 240); x.stroke(); }
    for (let i = 0; i < 8; i++) { // 八個月相
      const a = (i / 8) * TAU, r = 176; x.save(); x.rotate(a); x.translate(0, -r); x.globalAlpha = 0.9; x.beginPath(); x.arc(0, 0, 13, 0, TAU); x.lineWidth = 1.5; x.stroke();
      const f = i / 4 - 1; x.beginPath(); x.arc(0, 0, 11, -Math.PI / 2, Math.PI / 2); x.ellipse(0, 0, Math.abs(f) * 11, 11, 0, Math.PI / 2, -Math.PI / 2, f > 0); x.fill(); x.restore();
    }
  }));
  const beamImg = () => once('beam', () => { const c = canvas(4, 64), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); [[0, `rgba(${FOE},0)`], [0.22, `rgba(${FOE},.55)`], [0.36, 'rgba(255,170,120,.95)'], [0.44, '#fff'], [0.56, '#fff'], [0.64, 'rgba(255,170,120,.95)'], [0.78, `rgba(${FOE},.55)`], [1, `rgba(${FOE},0)`]].forEach(([p, s]) => g.addColorStop(p, s)); x.fillStyle = g; x.fillRect(0, 0, 4, 64); return c; });
  const chainImg = () => once('chain', () => spr(48, 40, (x) => {
    for (const [w, c] of [[11, '#2b0a2c'], [7.5, '#a86a1e'], [4, '#ffdf8a']]) { x.lineWidth = w; x.strokeStyle = c; x.beginPath(); x.ellipse(0, 0, 14, 9, 0, 0, TAU); x.stroke(); x.beginPath(); x.moveTo(-24, 0); x.lineTo(-12, 0); x.moveTo(12, 0); x.lineTo(24, 0); x.stroke(); }
  }));
  // 前景：暗色的礁石與海草，讓畫面有遠近
  const reef = (W, rgb, seed) => { const H = 190, c = canvas(W, H), x = c.getContext('2d'); let s = seed; const r = (a, b) => { s = (s * 16807) % 2147483647; return a + (s / 2147483647) * (b - a); };
    const edge = (q) => 26 + 74 * Math.abs(q * 2 - 1) ** 1.8;
    const kelp = (px, h, w) => { const lean = r(-26, 26); for (let i = 0; i <= 26; i++) { const k = i / 26, y = H - 16 - h * k, X = px + Math.sin(k * 5 + seed) * 9 * k + lean * k * k, l = w * (1 - k * 0.75); for (const m of [-1, 1]) { x.beginPath(); x.moveTo(X, y + 5); x.quadraticCurveTo(X + m * l * 0.7, y + 2, X + m * l, y - l * 0.8); x.quadraticCurveTo(X + m * l * 0.3, y - 3, X, y - 5); x.fill(); } } };
    const coral = (px, py, l, a, w) => { if (l < 5) return; const X = px + Math.cos(a) * l, Y = py + Math.sin(a) * l; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + 0.4) * l * 0.5, py + Math.sin(a + 0.4) * l * 0.5, X, Y); x.stroke(); coral(X, Y, l * r(0.66, 0.82), a - r(0.2, 0.6), w * 0.72); coral(X, Y, l * r(0.66, 0.82), a + r(0.2, 0.6), w * 0.72); };
    x.lineCap = 'round'; x.fillStyle = x.strokeStyle = '#06051c';
    [0.03, 0.09, 0.9, 0.97].forEach((q) => kelp(W * q, r(70, 140), r(9, 13))); [0.17, 0.82].forEach((q) => coral(W * q, H - edge(q) * 0.7, r(17, 22), -Math.PI / 2 + r(-0.2, 0.2), 6));
    x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= 40; i++) { const q = i / 40; x.lineTo(W * q, H - edge(q) * 0.8 - Math.sin(q * 23 + seed) * 5 - Math.sin(q * 51) * 3); } x.lineTo(W, H); x.fill();
    x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgba(${rgb},.42)`); g.addColorStop(0.75, `rgba(${rgb},.06)`); x.fillStyle = g; x.fillRect(0, 0, W, H); return c; };
  let front = null;
  const scene = (W, rgb) => { front = reef(Math.ceil(W * 1.12), rgb, 11); };

  /* ================= 招式 ================= */
  const g = () => d.g, S = () => d.g.S, later = (t, f) => g().Q.push({ t, f });
  const shoot = (k, x, y, a, v, o = {}) => { if (g().O.length < 90) g().O.push({ k, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 9, rot: a, ...o }); };
  const spot = (kind, x, y, r, warn = 0.9, o = {}) => g().Z.push({ kind, x: clamp(x, 24, d.W - 24), y: clamp(y, 110, d.H - 50), r, warn, w0: warn, live: 0.28, ...o });
  const beam = (kind, x, y, a, w, warn, live, o = {}) => g().Z.push({ kind, beam: true, x, y, a, w, warn, w0: warn, live, l0: live, ...o });
  const face = (b) => Math.atan2(S().y - b.y, S().x - b.x);
  const circle = (k, x, y, n, v, off = 0, o) => { for (let i = 0; i < n; i++) shoot(k, x, y, off + (i / n) * TAU, v, o); };
  const puff = () => au.osc(330, 0.28, 0.13, 'square', 120);
  // 回傳：多久以後出下一招。p 是第幾階段（0–2），越後面越密
  const MOVES = {
    mirage(b, p, m) { b.ghost = 2.4; for (let i = 0; i < 3 + p; i++) later(0.5 + i * 0.42, () => { const s = [-1, 1, 0][i % 3]; circle('moon', clamp(b.x + s * d.W * 0.3, 30, d.W - 30), b.y, 7, 125, i * 0.4, { curve: 0.5 * m * (s || 1), spin: 3 }); puff(); }); return 2.7; },
    crescent(b, p, m) { const a0 = face(b); for (let i = 0; i < 9 + p * 3; i++) later(i * 0.1, () => { for (const s of [-1, 1]) shoot('moon', b.x, b.y, a0 + s * (1.5 - i * 0.12), 175, { curve: -s * 0.35 * m, spin: 4 }); if (i % 3 === 0) puff(); }); return 2.2; },
    flare(b, p, m) { const n = 3 + (p > 1), a0 = face(b) + Math.PI / n; for (let i = 0; i < n; i++) beam('sun', b.x, b.y, a0 + (i / n) * TAU, 34, 0.95, 1.7, { spin: 0.42 * m, on: b }); return 3; },
    embers(b, p) { for (let i = 0; i < 2 + (p > 0); i++) later(i * 0.45, () => { circle('flame', b.x, b.y, 10 + p, 150, i * 0.31); puff(); }); return 2.1; },
    starfall(b, p) { for (let i = 0; i < 5 + p * 2; i++) later(i * 0.24, () => spot('star', i % 2 ? R(40, d.W - 40) : S().x + R(-20, 20), i % 2 ? R(d.H * 0.4, d.H - 80) : S().y + R(-20, 20), 46, 0.95)); return 2.7; },
    twinkle(b, p) { for (let i = 0; i < 3; i++) later(i * 0.35, () => { circle('star', b.x, b.y, 5 + p, 60, i * 0.42 + R(0, 0.4), { acc: 1.9, spin: 3 }); puff(); }); return 2.2; },
    bolt(b, p) { for (let i = 0; i < 3 + p; i++) later(i * 0.42, () => { const x = i % 2 ? R(50, d.W - 50) : S().x; beam('bolt', x, 40, Math.PI / 2, 58, 0.8, 0.26); }); return 2.4; },
    rubble(b, p) { for (let i = 0; i < 8 + p * 3; i++) later(i * 0.13, () => shoot('rock', R(20, d.W - 20), 62, Math.PI / 2 + R(-0.2, 0.2), R(60, 120), { r: 11, fall: 190, spin: R(-5, 5) })); return 2.3; },
    chains(b, p) { for (let i = 0; i < 3 + (p > 1); i++) later(i * 0.32, () => { const a = (i % 2 ? 0.5 : -0.5) + R(-0.25, 0.25), l = 900; beam('chain', S().x - Math.cos(a) * l / 2, S().y - Math.sin(a) * l / 2, a, 30, 0.85, 0.7); }); return 2.5; },
    fan(b, p) { for (let i = 0; i < 2 + (p > 0); i++) later(i * 0.5, () => { const a = face(b), n = 5 + p; for (let j = 0; j < n; j++) shoot('orb', b.x, b.y, a + (j - (n - 1) / 2) * 0.24, 185); puff(); }); return 2; },
    claws(b, p) { for (let i = 0; i < 3 + p; i++) later(i * 0.5, () => spot('claw', S().x, S().y, 68, 0.72)); return 2.4 + p * 0.4; },
    bloom(b, p) { for (let i = 0; i < 3 + p; i++) later(i * 0.3, () => spot('bloom', R(60, d.W - 60), R(d.H * 0.42, d.H - 100), 40, 1.1, { seed: 6 })); return 2.7; },
    twin(b, p, m) { for (let i = 0; i < 12 + p * 3; i++) later(i * 0.12, () => { for (const s of [-1, 1]) shoot(b.key.startsWith('Empress') ? 'petal' : 'heart', b.x + s * 70, b.y, Math.PI / 2 + s * (0.2 + Math.sin(i * 0.55 * m) * 0.85), 165, { keep: true }); if (i % 4 === 0) puff(); }); return 2.4; },
    four(b, p) { ['flame', 'drop', 'blade', 'coin'].forEach((k, i) => later(i * 0.42, () => { puff(); const a = face(b); if (i === 0) circle(k, b.x, b.y, 8 + p, 150); else if (i === 1) circle(k, b.x, b.y, 7 + p, 130, 0.3, { curve: 0.5 }); else if (i === 2) for (let j = -1; j < 2; j++) shoot(k, b.x, b.y, a + j * 0.2, 300); else circle(k, b.x, b.y, 5, 140, a, { bounce: 1 }); })); return 2.8; },
    bounce(b, p) { circle('spike', b.x, b.y, 5 + p, 185, face(b) + 0.3, { bounce: 2, spin: 6, r: 10 }); puff(); return 2.4; },
    rush(b, p) { b.mode = 1; b.t = 0.85; b.rush = 1 + (p > 0) + (p > 1); return 0; },
    blades(b, p) { for (let i = 0; i < 3 + p; i++) later(i * 0.36, () => { const a = face(b); for (let j = -1; j < 2; j++) shoot('blade', b.x, b.y, a + j * 0.34, 90, { acc: 2.4 }); au.nz(0.2, 900, 3600, 0.12); }); return 2.4; },
    tide(b, p) { for (let i = 0; i < 2 + (p > 1); i++) later(i * 1, () => { const gap = R(70, d.W - 70); for (let x = 16; x < d.W; x += 34) if (Math.abs(x - gap) > 58) shoot('drop', x, 66 + Math.sin(x * 0.03) * 12, Math.PI / 2, 135); au.nz(0.6, 300, 1400, 0.16); }); return 2.7; },
    coins(b, p) { for (let i = 0; i < 6 + p * 2; i++) later(i * 0.15, () => shoot('coin', b.x + R(-60, 60), b.y, R(0.3, Math.PI - 0.3), R(60, 130), { fall: 220, bounce: 1, spin: 4 })); return 2.4; },
  };
  function attack(b) {
    const own = BOSS_MOVES[g().c.file] || BOSS_MOVES[g().c.element], order = [own[0], own[1], 'rush', own[0], own[1], 'call'], k = order[b.n++ % order.length], m = g().p.reversed ? -1 : 1;
    if (k === 'call') { for (let i = 0; i < 2 + b.phase; i++) d.spawn('drift'); b.t = 1.6; return; }
    b.move = { zh: MOVE_ZH[k], t: 0 }; b.cast = 0.4; g().slow = 0;
    const wait = MOVES[k](b, b.phase, m); if (wait) b.t = wait * (g().lv < 4 ? 1.15 : 1);
  }

  /* ================= 封印、破綻、援手 ================= */
  function seal(b) {
    const G = g(), n = 3 + b.phase - 1; b.shield = true; b.mode = 0; b.ghost = 0; G.O = []; G.Z = []; G.Q = []; G.E = [];
    const words = [...WHISPERS].sort(() => Math.random() - 0.5);
    for (let i = 0; i < n; i++) G.E.push({ kind: 'seal', slot: i / n, x: b.x, y: b.y, vx: 0, vy: 0, r: 25, hp: 1, born: 0.6, t: 0, mode: 0, word: words[i], seed: i, hit: 0 });
    b.orb = 0; b.t = 1.8; d.feel(1, b.x, b.y, '160,200,255'); au.osc(90, 0.9, 0.35, 'sawtooth', 240);
    d.banner('撞碎牠說的話', '這幾句封住了牌', 1);
  }
  function helper() {
    const s = d.setup, others = s.picks.filter((_, i) => i !== s.at), b = g().boss, p = others.length ? others[(b.phase - 1) % others.length] : null;
    const h = p ? { img: new Image(), name: p.card.zh, el: p.card.element, rev: p.reversed } : { name: s.way.name, el: s.way.el };
    if (p) h.img.src = thumb(p.card);
    g().help = { ...h, t: 0, side: b.phase % 2 ? -1 : 1 };
    d.banner('破綻', p ? `「${h.name}」從牌陣裡游過來` : `「${h.name}」照亮了裂縫`, 1);
  }
  function help(h) { // 援手依元素：火攻擊、水補心、風橫掃、土護身
    const G = g(), b = G.boss, s = G.S, rgb = DIVE_POWER[h.el].rgb; if (!b || b.dead) return;
    d.ring(b.x, b.y, 210, rgb, 0.6);
    if (h.el === 'water') { s.hp < s.max ? s.hp++ : (s.ult = Math.min(1, s.ult + 0.3)); d.sparks(s.x, s.y, 24, 200, rgb); d.ring(s.x, s.y, 90, rgb, 0.6); }
    else if (h.el === 'earth') { s.guard = 1; d.ring(s.x, s.y, 90, rgb, 0.6); }
    for (let i = 0; i < 3; i++) later(i * 0.14, () => { if (h.el === 'fire') G.B.push({ x: b.x + R(-50, 50), y: b.y + R(-50, 50), r: 74, t: 0, dmg: 1, rgb }); else { G.X.push({ k: 'cut', x: b.x, y: b.y, a: i * 1.05 + 0.4, t: 0, rgb }); d.hurtBoss(0.5, rgb, b.x, b.y); } });
  }

  /* ================= 每一格：規則 ================= */
  function step(dt, rt, rad) {
    const G = g(), s = G.S, b = G.boss;
    for (const q of G.Q) if ((q.t -= dt) <= 0) { q.done = true; q.f(); }
    G.Q = G.Q.filter((q) => !q.done);
    for (const e of G.X) e.t += rt; G.X = G.X.filter((e) => e.t < (e.d || 0.34));
    if (G.help && (G.help.t += rt) > 0.55 && !G.help.hit) { G.help.hit = true; help(G.help); }
    if (G.help?.t > 1.9) G.help = null;
    for (const z of G.Z) {
      if (z.on) { z.x = z.on.x; z.y = z.on.y; }
      if (z.warn > 0) { if ((z.warn -= dt) <= 0) { au.osc(z.beam ? 180 : 130, 0.3, 0.3, 'sawtooth', 50); au.nz(0.25, 1800, 300, 0.22); if (!z.beam) { d.sparks(z.x, z.y, 14, 300, '255,190,150'); if (!d.still()) G.trauma = Math.min(1, G.trauma + 0.2); if (z.seed) circle('petal', z.x, z.y, z.seed, 115, R(0, 1), { keep: true }); } else if (z.kind === 'bolt' && !d.still()) G.trauma = Math.min(1, G.trauma + 0.3); } continue; }
      z.live -= dt; if (z.spin) z.a += z.spin * dt;
      if (z.live <= 0.06) continue;
      const dx = s.x - z.x, dy = s.y - z.y, cos = Math.cos(z.a), sin = Math.sin(z.a), along = cos * dx + sin * dy; // 光束：看離中線多遠；圓圈：看離圓心多遠
      if (z.beam) { if (along > 0 && Math.abs(cos * dy - sin * dx) < z.w * 0.32 + rad * 0.4) d.hurtShark(z.x + cos * along, z.y + sin * along); } else if (Math.hypot(dx, dy) < z.r * 0.8 + rad * 0.35) d.hurtShark(z.x, z.y);
    }
    G.Z = G.Z.filter((z) => z.warn > 0 || z.live > 0);
    if (!b || b.dead) return;
    b.lag = Math.max(b.hp, (b.lag ?? b.hp) - rt * b.max * 0.35); b.ghost = Math.max(0, (b.ghost || 0) - dt); b.cast = Math.max(0, (b.cast || 0) - rt); b.clang = Math.max(0, (b.clang || 0) - rt); if (b.move && (b.move.t += rt) > 1.7) b.move = null;
    if (b.down > 0 && (b.down -= dt) <= 0) b.t = 0.5;
    if (!b.shield) return;
    const live = G.E.filter((e) => e.kind === 'seal'); b.orb += dt * (b.phase % 2 ? 0.75 : -0.95);
    const ry = Math.min(150, d.H * 0.21), cy = Math.max(b.y, 142 + ry);
    for (const e of live) { const a = b.orb + e.slot * TAU, k = 1 - Math.max(0, e.born) / 0.6; e.x = clamp(b.x + Math.cos(a) * Math.min(d.W * 0.4, 180) * k, 32, d.W - 32); e.y = cy + Math.sin(a) * ry * k; }
    if (!live.length) { b.shield = false; b.down = 3.2; G.O = []; G.Z = []; G.Q = []; d.feel(2, b.x, b.y, '180,215,255'); au.nz(0.7, 5000, 900, 0.4); [0, 3, 5].forEach((n) => au.osc(au.note(n + 9), 0.9, 0.1, 'triangle')); shatter(b.x, b.y, 26, '190,220,255'); helper(); }
  }
  // 子彈的轉彎、加速、落下、反彈
  function bullet(o, dt) {
    if (o.curve) { const c = Math.cos(o.curve * dt), n = Math.sin(o.curve * dt); [o.vx, o.vy] = [o.vx * c - o.vy * n, o.vx * n + o.vy * c]; }
    if (o.acc) { const v = Math.hypot(o.vx, o.vy); if (v < 330) { const k = 1 + o.acc * dt; o.vx *= k; o.vy *= k; } }
    if (o.fall) o.vy += o.fall * dt;
    if (o.bounce > 0) { let hit = false; if ((o.x < 14 && o.vx < 0) || (o.x > d.W - 14 && o.vx > 0)) { o.vx *= -1; hit = true; } if ((o.y < 74 && o.vy < 0) || (o.y > d.H - 46 && o.vy > 0)) { o.vy *= -0.9; hit = true; } if (hit) o.bounce--; }
    o.rot = o.spin ? (o.rot || 0) + o.spin * dt : Math.atan2(o.vy, o.vx);
  }
  const shatter = (x, y, n, rgb) => { const P = g().P; for (let i = 0; i < n && P.length < 280; i++) { const a = R(0, TAU), v = R(120, 460); P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, l: 1, d: R(0.9, 1.7), s: R(5, 13), rgb, tri: R(0, TAU), vr: R(-9, 9), k: R(0.4, 1) }); } };
  const hit = (tier, x, y, rgb) => { const G = g(); if (!tier || G.X.length > 14) return; G.X.push({ k: 'flare', x, y, a: R(-0.4, 0.4), t: 0, rgb, s: tier > 1 ? 190 : 120 }); shatter(x, y, tier > 1 ? 12 : 5, rgb); };

  /* ================= 畫面 ================= */
  // 魔王身後的魔法陣；階段越後面越亮、越紅
  function back(now) {
    const b = g().boss, c = d.ctx; if (!b) return;
    const k = b.born > 0 ? 1 - b.born / b.b0 : 1, a = b.dead ? Math.max(0, 1 - (g().overT || 0)) : Math.min(1, k * 2), size = Math.max(d.W * 1.18, 440) * (0.6 + 0.4 * (1 - (1 - Math.min(1, k * 2)) ** 3));
    c.globalCompositeOperation = 'lighter'; if (!d.eco) d.blob(d.GLOW[b.phase > 1 ? 'bad' : g().c.element], b.x, b.y, size * 1.25, 0.34 * a);
    at(sigil('255,214,130'), b.x, b.y, size, size, now * 0.09 * (g().p.reversed ? -1 : 1), (0.34 + 0.1 * Math.sin(now * 1.4) + 0.3 * (b.cast || 0)) * a);
    if (!d.eco) at(sigil(b.phase > 1 ? '255,110,140' : DIVE_POWER[g().c.element].rgb, 7), b.x, b.y, size * 0.74, size * 0.74, -now * 0.16, 0.4 * a);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }
  function fore(now, px) { if (!front) return; const c = d.ctx, w = d.W * 1.12, h = 190; c.globalAlpha = 1; c.save(); c.translate(d.W / 2 + px * 1.7 + Math.sin(now * 0.5) * 3, d.H + 26); c.drawImage(front, -w / 2, -h, w, h); c.restore(); }
  function portal(e, now) { const k = 1 - e.born / 0.55, c = d.ctx; c.globalCompositeOperation = 'lighter'; at(sigil('190,140,255', 7), e.x, e.y, 40 + 60 * Math.sin(Math.min(1, k * 1.2) * Math.PI * 0.6), undefined, now * 3, 0.9); d.blob(d.GLOW.bad, e.x, e.y, 54 * k, 0.8); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
  function zones(now) {
    const c = d.ctx;
    for (const z of g().Z) {
      const k = 1 - Math.max(0, z.warn) / z.w0;
      if (z.beam) {
        c.save(); c.translate(z.x, z.y); c.rotate(z.a); const L = 1000;
        if (z.warn > 0) { c.globalAlpha = 0.14 + 0.12 * k; c.fillStyle = `rgb(${FOE})`; c.fillRect(0, -z.w * 0.42 * k, L, z.w * 0.84 * k); c.globalAlpha = 0.85; c.strokeStyle = `rgb(${FOE})`; c.lineWidth = 1.6; c.setLineDash([14, 9]); c.lineDashOffset = -now * 90; c.beginPath(); c.moveTo(0, -z.w * 0.42); c.lineTo(L, -z.w * 0.42); c.moveTo(0, z.w * 0.42); c.lineTo(L, z.w * 0.42); c.stroke(); }
        else {
          const q = Math.min(1, (z.l0 - z.live) * 9) * Math.min(1, z.live * 8);
          if (z.kind === 'chain') { c.globalAlpha = q; for (let x = ((now * 260) % 48) - 48; x < L; x += 47) c.drawImage(chainImg(), x, -20 * q, 48, 40 * q); }
          else if (z.kind === 'bolt') { c.globalCompositeOperation = 'lighter'; c.globalAlpha = q * 0.6; c.drawImage(beamImg(), 0, -z.w * 0.8, L, z.w * 1.6); c.globalAlpha = q; for (const [w, s] of [[9, `rgba(${FOE},.7)`], [4, '#fff']]) { c.strokeStyle = s; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, 0); for (let x = 40, i = 0; x < L; x += 40, i++) c.lineTo(x, Math.sin(i * 7.3 + Math.floor(now * 24) * 2.1) * 17); c.stroke(); } }
          else { c.globalCompositeOperation = 'lighter'; c.globalAlpha = q; const w = z.w * (1.5 + 0.14 * Math.sin(now * 40)) * q; const o = z.on ? 62 : 0; c.drawImage(beamImg(), o, -w / 2, L, w); if (o) at(flareImg('255,170,120'), o, 0, w * 2.6, undefined, now * 3, 0.8); }
        }
        c.restore();
      } else {
        if (z.warn > 0) { // 紅圈從外往內收，收滿就落下
          at(sigil(FOE, 7), z.x, z.y, z.r * 2.1, undefined, now * 0.8, 0.9); c.globalAlpha = 0.95; c.strokeStyle = '#ff7ba6'; c.lineWidth = 2.4; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.stroke(); c.globalAlpha = 0.16 + 0.26 * k; c.fillStyle = `rgb(${FOE})`; c.beginPath(); c.arc(z.x, z.y, z.r * k, 0, TAU); c.fill();
          if (z.kind === 'star' && z.warn < 0.4) { const q = z.warn / 0.4, X = z.x + q * 190, Y = z.y - q * 460; c.save(); c.globalCompositeOperation = 'lighter'; c.translate(X, Y); c.rotate(Math.atan2(460, -190)); c.globalAlpha = 0.9; c.drawImage(beamImg(), -170, -15, 170, 30); c.restore(); at(bulletImg('star'), X, Y, 84, undefined, now * 9); }
        } else {
          const q = z.live / 0.28; c.globalCompositeOperation = 'lighter';
          if (z.kind === 'claw') { c.globalCompositeOperation = 'source-over'; for (const s of [-1, 1]) claw(z.x + s * z.r * (0.95 * Math.min(1, q * 1.3) - 0.2), z.y, s, Math.min(1, q * 1.6), z.r); c.globalCompositeOperation = 'lighter'; }
          at(flareImg('255,170,130'), z.x, z.y, z.r * (4.4 - q), undefined, 0.3, q); at(ringImg(FOE), z.x, z.y, z.r * 2.5 * (1.3 - q * 0.6), undefined, 0, q);
          if (z.kind === 'bloom') for (let i = 0; i < 6; i++) at(bulletImg('petal'), z.x + Math.cos(i / 6 * TAU) * 24 * (1.4 - q), z.y + Math.sin(i / 6 * TAU) * 24 * (1.4 - q), 78, undefined, i / 6 * TAU, q);
        }
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      }
    }
  }
  // 兩道彎月形的爪痕往中間夾
  function claw(x, y, s, a, r) { const c = d.ctx, k = r / 60; c.save(); c.translate(x, y); c.scale(s * k, k); c.globalAlpha = a; for (const [o, w] of [[0, 1], [17, 0.72]]) { c.save(); c.translate(o, 0); c.scale(1, w); c.beginPath(); c.moveTo(-24, -72); c.quadraticCurveTo(44, 0, -24, 72); c.quadraticCurveTo(20, 0, -24, -72); const f = c.createLinearGradient(-20, 0, 14, 0); f.addColorStop(0, '#fff'); f.addColorStop(0.55, '#ffb060'); f.addColorStop(1, '#e0304c'); c.fillStyle = f; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#5c0d33'; c.stroke(); c.restore(); } c.restore(); }
  function bullets() { for (const o of g().O) at(bulletImg(o.k || 'orb'), o.x, o.y, o.r * 5.4, undefined, o.rot || 0); }
  // 封印：一張張背面的牌，繞著魔王轉
  function seals(now) {
    const G = g(), b = G.boss, c = d.ctx, L = G.E.filter((e) => e.kind === 'seal'); if (!L.length || !b) return;
    c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(150,200,255,.5)'; c.lineWidth = 1.5; L.forEach((e) => { c.globalAlpha = 0.5 + 0.3 * Math.sin(now * 6 + e.seed); c.beginPath(); c.moveTo(b.x, b.y); c.quadraticCurveTo((b.x + e.x) / 2 + 20 * Math.sin(now * 2 + e.seed), (b.y + e.y) / 2 - 20, e.x, e.y); c.stroke(); }); c.restore();
    for (const e of L) {
      const k = 1 - Math.max(0, e.born) / 0.6, h = 66 * k, w = h * 0.583; c.globalCompositeOperation = 'lighter'; d.blob(d.GLOW.water, e.x, e.y, 120 * k, 0.7); at(sigil('170,210,255', 7), e.x, e.y, 100 * k, undefined, now * 1.2 + e.seed, 0.8); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      c.save(); c.translate(e.x, e.y); c.rotate(Math.sin(now * 2 + e.seed * 2) * 0.12); if (backImg.naturalWidth) c.drawImage(backImg, -w / 2, -h / 2, w, h); c.strokeStyle = '#ffe2a0'; c.lineWidth = 1.5; c.strokeRect(-w / 2, -h / 2, w, h); c.restore();
      c.textAlign = 'center'; d.text(e.word, e.x, e.y + h / 2 + 17, 15, '#dce9ff', 600);
    }
  }
  function effects() {
    const c = d.ctx; c.globalCompositeOperation = 'lighter';
    for (const e of g().X) {
      const k = e.t / (e.d || 0.34);
      if (e.k === 'flare') at(flareImg(e.rgb), e.x, e.y, e.s * (0.5 + 0.8 * (1 - (1 - k) ** 3)), undefined, e.a + k * 0.3, 1 - k * k);
      else if (e.k === 'cut') { c.save(); c.translate(e.x, e.y); c.rotate(e.a); c.globalAlpha = 1 - k; c.drawImage(flareImg(e.rgb), -230, -34 * (1 - k), 460, 68 * (1 - k)); c.restore(); }
      else if (e.k === 'word') { c.globalCompositeOperation = 'source-over'; c.textAlign = 'center'; const q = Math.min(1, k * 8) * Math.min(1, (1 - k) * 3); d.text(e.text, e.x, e.y - 26 * (1 - (1 - k) ** 2), 16, `rgba(255,236,190,${q})`, 500, q); c.globalCompositeOperation = 'lighter'; }
    }
    c.globalAlpha = 1;
  }
  const rings = () => { for (const r of g().G) { const k = r.t / r.d, e = 1 - (1 - k) ** 3; if (r.t >= 0) at(ringImg(r.rgb), r.x, r.y, r.r * e * 2.2, undefined, 0, (1 - k) * 0.8); } };
  // 封印時的水晶殼
  function shell(b, now) { const c = d.ctx, r = b.h * 0.56; c.save(); c.globalCompositeOperation = 'lighter'; at(ringImg('130,190,255'), b.x, b.y, r * 2.15, undefined, 0, 0.55 + 0.12 * Math.sin(now * 3) + (b.clang || 0) * 2); at(sigil('150,205,255', 7), b.x, b.y, r * 1.9, undefined, now * 0.5, 0.3 + (b.clang || 0) * 2.5); c.restore(); }
  // 牌面的裂痕：血越少越多，光從裂縫漏出來
  const lines = (() => { // 從一個撞擊點往外裂，途中分岔
    let q = 77; const r = (a, b) => { q = (q * 16807) % 2147483647; return a + (q / 2147483647) * (b - a); }, out = [];
    const go = (x, y, a, n, l) => { const pts = [[x, y]]; for (let i = 0; i < n; i++) { a += r(-0.38, 0.38); x += Math.cos(a) * l; y += Math.sin(a) * l; pts.push([x, y]); if (i > 0 && r(0, 1) < 0.42) out.push([[x, y], [x + Math.cos(a + 0.8) * l * 0.9, y + Math.sin(a + 0.8) * l * 0.9]]); } out.push(pts); };
    for (const i of [0, 4, 2, 6, 1, 5, 3, 7]) go(0.1, -0.08, (i / 8) * TAU + r(-0.2, 0.2), 6, 0.2);
    return out;
  })();
  function cracks(rx, ry, k, now, a = 1) {
    const c = d.ctx, n = Math.ceil(lines.length * k); if (n <= 0) return;
    c.beginPath(); for (let i = 0; i < n; i++) lines[i].forEach(([x, y], j) => (j ? c.lineTo(x * rx, y * ry) : c.moveTo(x * rx, y * ry)));
    c.lineJoin = 'round'; c.globalAlpha = 0.75 * a; c.strokeStyle = '#1a0833'; c.lineWidth = 3; c.stroke();
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = (0.55 + 0.35 * Math.sin(now * 5)) * a; c.strokeStyle = '#ffdf92'; c.lineWidth = 1.7; c.stroke(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }
  // 魔王碎掉：切成三角形的玻璃，往外散成光
  function breakUp(b) {
    const nx = 5, ny = 6, w = (b.h * b.img.width) / b.img.height, sc = b.img.height / b.h, V = [], out = []; if (b.img.width < 9) return (b.bits = []);
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) V.push([(i + (i && i < nx ? R(-0.3, 0.3) : 0)) / nx * w, (j + (j && j < ny ? R(-0.3, 0.3) : 0)) / ny * b.h]);
    const id = (i, j) => V[j * (nx + 1) + i];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (const T of [[id(i, j), id(i + 1, j), id(i, j + 1)], [id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)]]) {
      const xs = T.map((q) => q[0]), ys = T.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0, H = Math.max(...ys) - y0, c = canvas(Math.ceil(W * 1.5), Math.ceil(H * 1.5)), x = c.getContext('2d');
      x.scale(1.5, 1.5); x.translate(-x0, -y0); x.beginPath(); T.forEach((q) => x.lineTo(...q)); x.closePath(); x.save(); x.clip(); x.drawImage(b.img, 0, 0, b.img.width, b.img.height, 0, 0, b.img.width / sc, b.h); x.restore(); x.globalCompositeOperation = 'source-atop'; x.strokeStyle = 'rgba(255,240,200,.8)'; x.lineWidth = 1.4; x.stroke();
      const cx = x0 + W / 2 - b.info[0] * w, cy = y0 + H / 2 - b.info[1] * b.h, l = Math.hypot(cx, cy) || 1, v = R(130, 330); out.push({ c, w: W, h: H, x: cx, y: cy, vx: (cx / l) * v, vy: (cy / l) * v - 40, vr: R(-3, 3), late: R(0, 0.25) });
    }
    b.bits = out;
  }
  function finale(b, now) {
    const c = d.ctx, G = g(), t = G.overT || 0, img = G.thumb, e = clamp((t - 0.55) / 0.8, 0, 1), q = 1 - (1 - e) ** 3, cy = b.y + (Math.max(d.H * 0.31, 170) - b.y) * q;
    c.globalCompositeOperation = 'lighter'; at(flareImg('255,225,150'), b.x, cy, 520 * (0.5 + 0.5 * q), undefined, now * 0.12, 0.7); d.blob(d.GLOW.gold, b.x, cy, 460, 0.6); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    if (img.naturalWidth) { // 牌從碎片裡浮出來，裂痕合上；逆位的牌轉正
      const h = 150 + 95 * q, w = h * 0.583; c.save(); c.translate(b.x + (d.W / 2 - b.x) * q, cy); if (G.p.reversed) c.rotate(Math.PI * (1 - q)); c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, w * 0.05); c.clip(); c.drawImage(img, -w / 2, -h / 2, w, h); cracks(w * 0.75, h * 0.6, 1, now, 1 - e); c.restore();
    }
    for (const s of b.bits || []) { const u = Math.max(0, t - 0.12 - s.late * 0.4), a = clamp(1 - u / 1.1, 0, 1); if (a <= 0) continue; const z = 1 - Math.exp(-u * 2.4); c.save(); c.globalAlpha = a; c.translate(b.x + s.x + s.vx * z, b.y + s.y + s.vy * z + 60 * u * u); c.rotate(s.vr * u); c.drawImage(s.c, -s.w / 2, -s.h / 2, s.w, s.h); c.restore(); }
    c.globalAlpha = 1;
  }
  function helperDraw(now) {
    const h = g().help; if (!h?.img?.naturalWidth) return;
    const c = d.ctx, t = h.t, inn = 1 - (1 - clamp(t / 0.45, 0, 1)) ** 3, out = clamp((t - 1.4) / 0.5, 0, 1), H = 128, w = H * 0.583, x = d.W / 2 + h.side * (d.W * 0.34 + (1 - inn) * 170), y = d.H * 0.6 - out * 50;
    c.save(); c.translate(x, y); c.globalCompositeOperation = 'lighter'; d.blob(d.GLOW[h.el], 0, 0, 300, 0.75 * inn * (1 - out)); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1 - out; c.rotate(h.side * (0.1 + (1 - inn) * 0.8)); c.scale(1 + 0.12 * Math.sin(clamp((t - 0.45) * 5, 0, 1) * Math.PI), 1);
    c.save(); if (h.rev) c.rotate(Math.PI); c.drawImage(h.img, -w / 2, -H / 2, w, H); c.restore(); c.strokeStyle = '#ffe2a0'; c.lineWidth = 2; c.strokeRect(-w / 2, -H / 2, w, H); c.restore(); c.globalAlpha = 1;
  }
  // 魔王的血條：三段，每段末端一顆菱形；煩惱的字寫在下面，打掉一段就看清幾個字
  function bar(b, now, top) {
    const c = d.ctx, w = Math.min(d.W * 0.74, 420), x = (d.W - w) / 2, y = 60 + top, k = clamp(b.hp / b.max, 0, 1), lag = clamp((b.lag ?? b.hp) / b.max, 0, 1), a = b.born > 0 ? clamp(1 - b.born / 0.5, 0, 1) : 1;
    c.save(); c.globalAlpha = a; c.beginPath(); c.moveTo(x - 7, y + 4); c.lineTo(x, y - 2); c.lineTo(x + w, y - 2); c.lineTo(x + w + 7, y + 4); c.lineTo(x + w, y + 10); c.lineTo(x, y + 10); c.closePath(); c.fillStyle = 'rgba(8,4,30,.82)'; c.fill(); c.strokeStyle = 'rgba(232,200,119,.85)'; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = 'rgba(255,240,220,.85)'; c.fillRect(x, y, w * lag, 8);
    const f = c.createLinearGradient(0, y, 0, y + 8); if (b.shield) { f.addColorStop(0, '#dff0ff'); f.addColorStop(1, '#5c8fd6'); } else { f.addColorStop(0, '#ff9ab0'); f.addColorStop(0.5, '#f0447c'); f.addColorStop(1, '#8c1b5a'); } c.fillStyle = f; c.fillRect(x, y, w * k, 8);
    for (let i = 1; i < 3; i++) { const X = x + (w * i) / 3, on = k > i / 3 + 0.001; c.save(); c.translate(X, y + 4); c.rotate(Math.PI / 4); c.fillStyle = on ? '#ffe2a0' : '#2a1c4a'; c.fillRect(-4.5, -4.5, 9, 9); c.strokeStyle = '#e8c877'; c.strokeRect(-4.5, -4.5, 9, 9); c.restore(); }
    c.restore();
  }
  const backImg = new Image(); backImg.src = 'cards/back.jpg';

  return { attack, seal, step, bullet, hit, shatter, breakUp, scene, back, fore, portal, zones, bullets, seals, effects, rings, shell, cracks, finale, helperDraw, bar, sigil, at };
};
