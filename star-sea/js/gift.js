'use strict';

// 拾光：正向的牌沒有夢魘，牌醒著，把光分給守護者。沒有敵人、不會受傷、也不會輸。
// 光一波一波從牌裡流出來，游過去就收下；大的光團衝過去會散成一串小的。收得慢，光會自己游過來。

// 走勢順的牌，以及中性但正位的牌，都是拾光；其他的牌，光被夢魘罩住，要先把它撥開
const isGift = (p) => { const f = flowOf(p); return f > 0 || (f === 0 && !p.reversed); };
const GIFT = { goal: [36, 100], rest: 26, cap: 44, every: 1.5 }; // goal：選建議前、結束時各收多少；rest：一段超過幾秒，光就自己過來
const GIFT_LINE = { fire: '大光團散出更多光', water: '光從更遠的地方游過來', air: '衝刺時，沿路的光都跟著走', earth: '停下來時，附近的光聚到身邊' };

const makeGift = (d) => {
  const TAU = Math.PI * 2, { R, au } = d;
  const home = () => ({ x: d.W / 2, y: d.H * 0.3 });
  const start = () => ({ t: 0, part: 0, n: 0, wave: 0, next: 0.9, open: 0, tip: true });
  function seed(x, y, tx, ty, big = false) { const q = d.g.gift; (q.seeds ||= []).push({ x, y, tx: clamp(tx, 26, d.W - 26), ty: clamp(ty, 116, d.H - 96), big, t: 0, s: R(0, 9), pull: 0 }); }
  // 光流出來的形狀：花、弧、螺旋、雙翼，輪流出現
  function pour() {
    const q = d.g.gift, c = home(), k = q.wave++ % 4, r = Math.min(d.W * 0.42, 210), low = d.H * 0.56;
    if (k === 0) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + q.wave; seed(c.x, c.y, d.W / 2 + Math.cos(a) * r * 0.78, low + Math.sin(a) * r * 0.62); }
    if (k === 1) for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5; seed(c.x, c.y, d.W / 2 + u * d.W * 0.84, low + 90 - Math.cos(u * Math.PI) * 120); }
    if (k === 2) for (let i = 0; i < 10; i++) { const a = i * 0.72 + q.wave; seed(c.x, c.y, d.W / 2 + Math.cos(a) * (24 + i * r * 0.09), low + Math.sin(a) * (24 + i * r * 0.07)); }
    if (k === 3) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) seed(c.x, c.y, d.W / 2 + s * (40 + i * r * 0.2), low - 50 + i * 40);
    if (q.wave % 2 === 0) seed(c.x, c.y, R(60, d.W - 60), R(d.H * 0.46, d.H * 0.76), true);
    q.open = 1; d.ring(c.x, c.y, 150, DIVE_POWER[d.g.c.element].rgb, 0.7); au.osc(au.note(4 + (q.wave % 5)), 0.9, 0.07, 'sine');
  }
  function take(o) {
    const g = d.g, q = g.gift, S = g.S; o.dead = true; q.n++;
    g.combo++; g.comboT = 2.4; g.maxCombo = Math.max(g.maxCombo, g.combo); g.score += 60 + Math.min(g.combo, 30) * 4;
    if (S.fever <= 0) S.ult = Math.min(1, S.ult + 0.022);
    au.osc(au.note(Math.min(g.combo, 18) % 15 + 4), 0.34, 0.09, 'triangle'); d.sparks(o.x, o.y, 4, 120, '255,230,160'); g.pulse = Math.max(g.pulse, 0.18);
    if (q.n % 12 === 0) { d.ring(S.x, S.y, 110, '255,225,150', 0.5); navigator.vibrate?.(8); }
  }
  function burst(o) {
    const g = d.g, n = 6 + (g.pw.fire ? 3 : 0); o.dead = true; d.feel(1, o.x, o.y, '255,225,150');
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; seed(o.x, o.y, o.x + Math.cos(a) * 78, o.y + Math.sin(a) * 78); }
  }
  // 回傳 'ways'：該選建議了；'done'：收滿了
  function step(dt) {
    const g = d.g, q = g.gift, S = g.S, fly = S.dash > 0, late = q.t > GIFT.rest;
    q.t += dt; q.open = Math.max(0, q.open - dt * 1.4); if (g.dashes) q.tip = false;
    const list = (q.seeds ||= []);
    if ((q.next -= dt) <= 0 && list.length < GIFT.cap) { pour(); q.next = GIFT.every + (q.part ? 0 : 0.3); }
    const reach = 74 + (g.pw.water ? 46 : 0) + (fly && g.pw.air ? 50 : 0) + (!fly && g.pw.earth ? 34 : 0) + (S.fever > 0 ? 900 : 0);
    for (const o of [...list]) {
      o.t += dt; const dx = S.x - o.x, dy = S.y - o.y, near = Math.hypot(dx, dy) || 1;
      if (o.big) { if (o.t > 0.5 && near < 58 && (fly || S.fever > 0 || late)) { burst(o); continue; } } else if (o.t > 0.35 && (near < reach || late)) o.pull = Math.min(1, o.pull + dt * 3.2);
      if (o.big && late) { o.tx = S.x; o.ty = S.y; }
      if (o.pull) { const v = (260 + o.t * 40) * o.pull + 90; o.x += (dx / near) * v * dt; o.y += (dy / near) * v * dt; if (near < 30) take(o); } else { const k = 1 - Math.exp(-dt * 2.4); o.x += (o.tx + Math.sin(q.t * 1.1 + o.s) * 9 - o.x) * k; o.y += (o.ty + Math.cos(q.t * 0.9 + o.s) * 9 - o.y) * k; }
    }
    q.seeds = list.filter((o) => !o.dead).concat(q.seeds.filter((o) => !list.includes(o) && !o.dead));
    if (q.n < GIFT.goal[q.part]) return '';
    q.t = 0; q.next = 0.7; return q.part++ ? 'done' : 'ways';
  }
  // 牌在中間發光，身後的星盤慢慢轉；收得越多越亮
  function back(now) {
    const g = d.g, q = g.gift, c = d.ctx, h = home(), k = Math.min(1, q.n / GIFT.goal[1]), el = DIVE_POWER[g.c.element].rgb, size = Math.max(d.W * 1.1, 420), H = Math.min(210, d.H * 0.27), w = H * 0.583, turn = d.still() ? 0 : now;
    c.globalCompositeOperation = 'lighter';
    d.blob(d.GLOW[g.c.element], h.x, h.y, size * 1.2, 0.3 + 0.25 * k); d.blob(d.GLOW.gold, h.x, h.y, H * 2.1, 0.28 + 0.3 * k + 0.25 * q.open);
    d.clash.at(d.clash.sigil('255,214,130'), h.x, h.y, size, size, turn * 0.07, 0.3 + 0.35 * k); d.clash.at(d.clash.sigil(el, 7), h.x, h.y, size * 0.72, size * 0.72, -turn * 0.12, 0.4);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    if (g.thumb.naturalWidth) {
      const s = 1 + 0.03 * q.open; c.save(); c.translate(h.x, h.y + Math.sin(turn * 1.1) * 4); c.scale(s, s); if (g.p.reversed) c.rotate(Math.PI);
      c.shadowColor = 'rgba(255,220,140,.9)'; c.shadowBlur = d.eco ? 0 : 22; c.drawImage(g.thumb, -w / 2, -H / 2, w, H); c.shadowBlur = 0;
      c.strokeStyle = 'rgba(255,226,150,.85)'; c.lineWidth = 1.5; c.strokeRect(-w / 2, -H / 2, w, H); c.restore();
    }
  }
  function seeds(now) {
    const g = d.g, c = d.ctx; c.globalCompositeOperation = 'lighter';
    for (const o of g.gift.seeds || []) { const a = Math.min(1, o.t * 3), tw = 0.85 + 0.15 * Math.sin(now * 4 + o.s), s = o.big ? 74 : 26; d.blob(o.big ? d.GLOW[g.c.element] : d.GLOW.gold, o.x, o.y, s * tw, a); if (o.big) d.blob(d.GLOW.gold, o.x, o.y, 40 * tw, a); star(c, o.x, o.y, (o.big ? 15 : 7.5) * tw, now * 0.6 + o.s, a); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  function star(c, x, y, r, rot, a) { c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(rot); c.fillStyle = '#fff6d8'; c.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * 0.3 : r, t = (i / 8) * TAU; c.lineTo(Math.cos(t) * q, Math.sin(t) * q); } c.fill(); c.restore(); }
  // 上方的光軌：收到的光慢慢填滿
  function bar(top) {
    const c = d.ctx, k = Math.min(1, d.g.gift.n / GIFT.goal[1]), w = Math.min(d.W * 0.5, 300), x = 22, y = 32 + top;
    c.globalAlpha = 1; c.fillStyle = 'rgba(232,200,119,.25)'; c.fillRect(x, y, w, 2); c.fillStyle = '#ffe2a0'; c.fillRect(x, y, w * k, 2);
    c.globalCompositeOperation = 'lighter'; d.blob(d.GLOW.gold, x + w * k, y + 1, 26, 1); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }
  return { start, step, back, seeds, bar, home };
};
