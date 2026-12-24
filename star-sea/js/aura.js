'use strict';

// 守護者的身形與法力。階段越高，在畫面裡越大，身邊的光也一層一層加上去：
// 1 微光 · 2 上升的光塵 · 3 身體邊緣發亮 · 4 腳下的光圈 · 5 繞著飛的星 · 6 星環與光芒 · 7 星盤法陣與兩道彗星 · 8 雙層法陣、月相、繞身飛行的塔羅牌
const PET_FORM = {
  big: [0.76, 0.82, 0.88, 0.95, 1.02, 1.09, 1.16, 1.24], // 以「看起來的面積」比大小，瘦高的造型才不會吃虧
  full: 0,                                               // 這一階灌注了幾成能量（0～1）：每灌注一點，就大一點點
  over: [10, 12, 16, 22, 30, 46, 60, 70],                  // 下襬可以伸到旁白後面多少
  grow: [0, 0, 8, 16, 28, 44, 60, 76],                  // 房間多讓出多少高度
  say: 68,                                               // 旁白占的高度
  dive: [104, 108, 113, 119, 126, 136, 147, 158],       // 走進牌裡時的身高
};
// 圖要畫多高、中心在哪裡（asp 是圖的寬／高）
function petFit(stage, asp, W, H, full = PET_FORM.full) {
  const F = PET_FORM, big = F.big[stage] + ((F.big[stage + 1] || F.big[stage]) - F.big[stage]) * full, room = Math.max(90, H - F.say), k = Math.min(1, room / 230), foot = room + F.over[stage] * k;
  // 先算最大的時候放不放得下，放不下就整條成長路一起縮，才不會後面幾天長不動
  const top = (room * F.big[7]) / Math.sqrt(asp / 0.75), fit = Math.min(1, (room + F.over[6] * k - F.grow[6] * 0.24 - 8) / top, (W * 0.98) / asp / top), h = ((top * big) / F.big[7]) * fit;
  return { h, y: Math.max(foot - h / 2 - Math.max(0, foot - h) * 0.4, h / 2 + F.grow[stage] * 0.24 + (stage < 7 ? 6 : 2)) }; // 頭不碰到上面的字，太高就縮一點
}

const AURA_RGB = { shark: '92,176,255', turtle: '96,226,190', manta: '158,132,255', whaleshark: '84,206,236', jelly: '232,142,240', seahorse: '255,168,120' };
const aura = (() => {
  const TAU = Math.PI * 2, GOLD = '255,222,140', memo = {}, back = new Image();
  back.src = 'cards/back.jpg';
  const make = (key, w, h, draw) => { if (!memo[key]) { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); draw(c.getContext('2d'), w, h); memo[key] = c; } return memo[key]; };
  const glow = (rgb) => make(`g${rgb}`, 128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [0.25, 0.5], [0.55, 0.14], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(${rgb},${a})`)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const star = (rgb) => make(`s${rgb}`, 96, 96, (x) => {
    x.globalAlpha = 0.7; x.drawImage(glow(rgb), 12, 12, 72, 72); x.globalAlpha = 1; x.translate(48, 48); x.fillStyle = '#fffbea';
    for (const [r, w] of [[44, 3.2], [24, 3]]) { x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + (r < 30 ? TAU / 8 : 0), q = i % 2 ? w : r; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.fill(); }
  });
  // 從身後透出來的光芒：長短不一，外緣淡掉
  const rays = (rgb) => make(`r${rgb}`, 512, 512, (x) => {
    x.translate(256, 256);
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + Math.sin(i * 7.3) * 0.07, r = 150 + 104 * Math.abs(Math.sin(i * 2.7)), w = 0.022 + 0.045 * Math.abs(Math.sin(i * 4.1)), g = x.createRadialGradient(0, 0, 30, 0, 0, r); g.addColorStop(0, `rgba(${i % 3 ? rgb : GOLD},.5)`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r, a - w, a + w); x.fill(); }
  });
  const dot = (x, a, r, s) => { x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, s, 0, TAU); x.fill(); };
  const ring = (x, r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); };
  // 內圈：七芒星與七顆行星
  const inner = () => make('inner', 720, 720, (x) => {
    x.translate(360, 360); x.strokeStyle = x.fillStyle = `rgb(${GOLD})`; x.shadowColor = `rgba(${GOLD},.9)`; x.shadowBlur = 10;
    ring(x, 250, 2.4); ring(x, 238, 1.2);
    for (const [step, al] of [[3, 0.95], [2, 0.45]]) { x.globalAlpha = al; x.lineWidth = 1.8; x.beginPath(); for (let i = 0; i <= 7; i++) { const a = ((i * step) / 7) * TAU - TAU / 4; x.lineTo(Math.cos(a) * 238, Math.sin(a) * 238); } x.stroke(); }
    x.globalAlpha = 1; for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU - TAU / 4; x.save(); x.shadowBlur = 0; x.drawImage(star(GOLD), Math.cos(a) * 244 - 26, Math.sin(a) * 244 - 26, 52, 52); x.restore(); }
  });
  // 外圈：二十二道刻度對應二十二張大牌；最後一階再加上月亮的圓缺
  const outer = (moons) => make(`outer${moons}`, 720, 720, (x) => {
    x.translate(360, 360); x.strokeStyle = x.fillStyle = `rgb(${GOLD})`; x.shadowColor = `rgba(${GOLD},.9)`; x.shadowBlur = 8;
    ring(x, 338, 2); ring(x, 288, 1.4); x.globalAlpha = 0.6; ring(x, 330, 1); x.globalAlpha = 1;
    for (let i = 0; i < 88; i++) { const a = (i / 88) * TAU, big = i % 4 === 0; x.lineWidth = big ? 2 : 1; x.globalAlpha = big ? 1 : 0.5; x.beginPath(); x.moveTo(Math.cos(a) * 288, Math.sin(a) * 288); x.lineTo(Math.cos(a) * (big ? 302 : 295), Math.sin(a) * (big ? 302 : 295)); x.stroke(); }
    x.globalAlpha = 1;
    if (!moons) { for (let i = 0; i < 22; i++) dot(x, (i / 22) * TAU, 316, i % 2 ? 2 : 3.6); return; }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, p = i / 4, k = Math.cos(p * Math.PI); x.save(); x.rotate(a); x.translate(314, 0); x.lineWidth = 1.4; x.beginPath(); x.arc(0, 0, 12, 0, TAU); x.stroke();
      x.beginPath(); x.arc(0, 0, 12, -TAU / 4, TAU / 4, p > 1); x.ellipse(0, 0, 12 * Math.abs(k), 12, 0, TAU / 4, -TAU / 4, p > 1 ? k > 0 : k > 0); if (i) x.fill(); x.restore();
      for (const o of [0.26, 0.39, 0.52]) dot(x, a + o, 314, o === 0.39 ? 3.4 : 1.8);
    }
  });

  return function makeAura() {
    const small = document.createElement('canvas'), sx = small.getContext('2d'), sparks = [], waves = [];
    const tiny = document.createElement('canvas'), tx = tiny.getContext('2d'); small.width = small.height = tiny.width = tiny.height = 112;
    let lite = false, lv = -1, t = 0, spin = 0, power = 0, orbit = 0, pulse = 3, due = 0;
    const on = (n) => Math.max(0, Math.min(1, lv - n + 1)); // 第 n 層開到幾成
    const put = (x, img, X, Y, w, h, a, al) => { x.save(); x.translate(X, Y); if (a) x.rotate(a); x.globalAlpha = al; x.drawImage(img, -w / 2, -h / 2, w, h); x.restore(); };
    const wave = (k = 1) => { if (waves.length < 3) waves.push({ l: 0, k }); };
    // 繞著身體飛的東西：先算好位置，後半圈畫在身後，前半圈畫在身前
    function orbiters(o, front) {
      const { x, h, cx, cy, w } = o, X = Math.min(h * 0.52, w * 0.43), Y = h * 0.085, mid = cy + h * 0.13, rgb = AURA_RGB[o.char];
      const at = (a, r = 1) => [cx + Math.cos(a) * X * r, mid + Math.sin(a) * Y * r - Math.cos(a) * h * 0.05];
      const cards = on(7), stars = on(4) * (1 - cards * 0.6);
      if (stars > 0.01) for (let i = 0; i < 5; i++) {
        const a = orbit * 1.5 + (i / 5) * TAU, s = Math.sin(a); if (s > 0 !== front) continue;
        const [px, py] = at(a, 0.92 + 0.1 * Math.sin(i * 5)), q = 0.75 + s * 0.25;
        x.globalCompositeOperation = 'lighter';
        for (let j = 5; j; j--) { const [tx, ty] = at(a - j * 0.075, 0.92 + 0.1 * Math.sin(i * 5)); put(x, glow(rgb), tx, ty, 17 * q, 17 * q, 0, stars * (0.42 - j * 0.07)); }
        put(x, star(GOLD), px, py, 24 * q, 24 * q, 0, stars * (0.65 + s * 0.35));
      }
      const comet = lite ? 0 : on(6);
      if (comet > 0.01) for (let i = 0; i < 2; i++) { // 兩道光交錯繞過身體
        x.globalCompositeOperation = 'lighter';
        for (let j = 0; j < 22; j++) { const a = -orbit * 2.3 + i * Math.PI - j * -0.055, s = Math.sin(a); if (s > 0 !== front) continue; const q = 1 - j / 22; put(x, glow(i ? GOLD : rgb), cx + Math.cos(a) * X * 0.86, cy + s * h * 0.11 * (i ? 1 : -1) + Math.cos(a) * h * (i ? 0.24 : -0.24), 20 * q + 4, 20 * q + 4, 0, comet * q * 0.75); }
      }
      if (cards > 0.01 && back.naturalWidth) for (let i = 0; i < 7; i++) {
        const a = orbit + (i / 7) * TAU, s = Math.sin(a); if (s > 0 !== front) continue;
        const [px, py] = at(a, 1.02), q = 0.72 + s * 0.28, H = h * 0.165 * q, W = H * 0.58 * Math.max(0.16, Math.abs(Math.sin(a * 0.5 + i * 0.4 + t * 0.35)));
        x.globalCompositeOperation = 'lighter'; put(x, glow(GOLD), px, py, H * 1.5, H * 1.9, 0, cards * 0.34 * q);
        x.globalCompositeOperation = 'source-over'; put(x, back, px, py + Math.sin(t * 1.1 + i) * 3, W, H, Math.cos(a) * 0.16, cards);
        if (s < 0) { x.save(); x.globalAlpha = cards * -s * 0.42; x.translate(px, py + Math.sin(t * 1.1 + i) * 3); x.rotate(Math.cos(a) * 0.16); x.fillStyle = '#0c0830'; x.fillRect(-W / 2, -H / 2, W, H); x.restore(); }
      }
    }
    return {
      get level() { return lv; },
      set lite(v) { lite = v; }, // 手機跟不上時，拿掉最吃力的幾層
      hit() { power = 1; wave(1.15); if (lv > 5) setTimeout(() => wave(0.8), 180); }, // 被碰到、得到力量：法力湧出來
      step(dt, stage, still) {
        lv = lv < 0 ? stage : lv + (stage - lv) * (1 - Math.exp(-dt * 1.8)); if (Math.abs(stage - lv) < 0.01) lv = stage;
        if (still) return;
        t += dt; power *= Math.exp(-dt * 1.5); spin += dt * (0.1 + power * 0.9); orbit += dt * (0.42 + power * 1.7);
        for (const s of sparks) { s.l += dt / s.d; s.y -= dt * s.v; s.x += Math.sin(t * 1.3 + s.p) * dt * 0.02; }
        for (let i = sparks.length; i--;) if (sparks[i].l >= 1) sparks.splice(i, 1);
        due += dt * (1.2 + lv * 1.9 + power * 26); while (due > 1) { due--; if (sparks.length < (lite ? 24 : 70)) sparks.push({ x: Math.random() - 0.5, y: 0.5 - Math.random() * 0.25, v: 0.1 + Math.random() * 0.17, l: 0, d: 1.8 + Math.random() * 1.8, s: 5 + Math.random() * 9, p: Math.random() * 9, g: Math.random() < 0.5, b: Math.random() < 0.55 }); }
        for (const q of waves) q.l += dt / 1.5; for (let i = waves.length; i--;) if (waves[i].l >= 1) waves.splice(i, 1);
        if (lv >= 5 && (pulse -= dt) < 0) { pulse = 5.5 + Math.random() * 2; wave(0.7); }
      },
      // o：{ x 畫布, w, h 身高, cx, cy, char, art 角色畫面, W, H 畫布大小 }
      back(o) {
        const { x, h, cx, cy, w } = o, rgb = AURA_RGB[o.char], br = 0.5 + 0.5 * Math.sin(t * 1.1), R = Math.min(h * 0.6, w * 0.53), up = cy - h * 0.06;
        x.save(); x.globalCompositeOperation = 'lighter';
        put(x, glow(rgb), cx, cy, h * (1.05 + lv * 0.08), h * (1.05 + lv * 0.08), 0, 0.15 + lv * 0.04 + power * 0.2);
        const rs = on(5), c1 = on(6), c2 = on(7), foot = on(3) * (1 - rs);
        if (foot > 0.01) for (const [k, a] of [[1, 0.75], [0.72, 0.4]]) { x.globalAlpha = foot * a * (0.7 + br * 0.3); x.strokeStyle = `rgb(${rgb})`; x.lineWidth = 1.6; x.beginPath(); x.ellipse(cx, cy + h * 0.47, h * 0.36 * k, h * 0.055 * k, 0, 0, TAU); x.stroke(); }
        if (rs > 0.01) { const q = R * (2.15 + br * 0.12 + power * 0.25); put(x, rays(rgb), cx, up, q, q, spin * 0.35, (o.char === 'jelly' ? 0.6 : 1) * rs * (0.42 + lv * 0.03 + power * 0.3)); if (!lite) put(x, rays(GOLD), cx, up, q * 0.9, q * 0.9, -spin * 0.5, rs * 0.32); }
        if (rs > 0.01) put(x, outer(c2 > 0.5), cx, up, R * 2 * (0.86 + c1 * 0.14), R * 2 * (0.86 + c1 * 0.14), spin, rs * (0.42 + c1 * 0.2 + br * 0.08 + power * 0.35));
        if (c1 > 0.01) put(x, inner(), cx, up, R * 2, R * 2, -spin * 1.4, c1 * (0.4 + c2 * 0.12 + power * 0.4));
        for (const q of waves) { const k = 1 - (1 - q.l) ** 3; x.globalAlpha = (1 - q.l) ** 1.6 * 0.8 * q.k; x.strokeStyle = `rgb(${lv > 4.5 ? GOLD : rgb})`; x.lineWidth = 7 * (1 - q.l) + 0.6; x.beginPath(); x.arc(cx, cy, h * (0.2 + 0.5 * k), 0, TAU); x.stroke(); }
        x.restore(); x.save(); orbiters(o, false); x.restore();
        // 身體邊緣的光：把角色縮小、往四周抹開再放大，就是一圈柔邊
        const rim = on(2);
        if (rim > 0.01) {
          tx.globalCompositeOperation = 'copy'; tx.imageSmoothingQuality = 'high'; tx.drawImage(o.art, 0, 0, 112, 112);
          sx.globalCompositeOperation = 'source-over'; sx.clearRect(0, 0, 112, 112); sx.globalAlpha = 0.085;
          for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 5.4 * Math.sqrt((i + 0.5) / 24); sx.drawImage(tiny, Math.cos(a) * r * (o.H / o.W), Math.sin(a) * r); }
          sx.globalAlpha = 1; sx.globalCompositeOperation = 'source-in'; sx.fillStyle = `rgb(${rgb})`; sx.fillRect(0, 0, 112, 112);
          x.save(); x.globalCompositeOperation = 'lighter';
          x.imageSmoothingQuality = 'high'; for (const k of lite ? [1.03] : [1.01, 1.06 + br * 0.025 + power * 0.05]) { x.globalAlpha = (o.char === 'jelly' ? 0.45 : 1) * rim * (0.24 + lv * 0.024 + power * 0.2); x.drawImage(small, cx - cx * k, cy - cy * k, o.W * k, o.H * k); }
          x.restore();
        }
      },
      front(o) {
        const { x, h, cx, cy } = o, rgb = AURA_RGB[o.char];
        x.save(); orbiters(o, true); x.globalCompositeOperation = 'lighter';
        for (const s of sparks) { const a = Math.sin(s.l * Math.PI) * (0.5 + lv * 0.06), z = s.s * (0.7 + lv * 0.08); put(x, s.b ? star(s.g ? GOLD : rgb) : glow(s.g ? GOLD : rgb), cx + s.x * h * (0.75 + lv * 0.045), cy + s.y * h, z * (s.b ? 1.5 : 1), z * (s.b ? 1.5 : 1), 0, a); }
        x.restore();
      },
      // 走進牌裡用的簡化版：光芒與法陣
      small(x, h, char, stage, now, al = 1) {
        al *= x.globalAlpha; const rgb = AURA_RGB[char]; x.save(); x.globalCompositeOperation = 'lighter';
        if (stage >= 5) put(x, rays(rgb), 0, 0, h * 1.5, h * 1.5, now * 0.2, 0.32 * al);
        if (stage >= 6) put(x, inner(), 0, 0, h * 1.28, h * 1.28, -now * 0.35, 0.22 * al);
        if (stage >= 7) put(x, outer(true), 0, 0, h * 1.28, h * 1.28, now * 0.25, 0.3 * al);
        if (stage >= 4) for (let i = 0; i < 5; i++) { const a = now * 1.2 + (i / 5) * TAU; put(x, star(GOLD), Math.cos(a) * h * 0.62, Math.sin(a) * h * 0.62, 20, 20, 0, 0.8 * al); }
        x.restore();
      },
    };
  };
})();
