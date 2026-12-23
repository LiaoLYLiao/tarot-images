'use strict';

// 故事：序章四幕、六位守護者的相遇、長大時的七章，以及它們的會動場景。
// 寫法和 pet-lines.js 一樣：只寫看得見的事，情緒留給讀的人。{n} 會換成守護者的名字
const STORY_OPEN = [
  { scene: 'sea', lines: ['很久以前，星海是整片宇宙最亮的地方。', '每一顆星，都是某個人說出口的心願。'] },
  { scene: 'dark', lines: ['有一天，主燈熄滅了。', '二十二顆主星散落四方，', '海裡暗得看不見自己的手。'] },
  { scene: 'mare', lines: ['夢魘從黑暗裡長出來，躲進七十八張牌。', '牠們的名字，就是人們心裡的煩惱。'] },
  { scene: 'come', lines: ['這時，一個小小的身影朝你游過來。', '牠看起來不太可靠。', '可是，牠游過來了。'] },
];
const STORY_MEET = {
  shark: ['有東西撞到你的腳，又立刻躲到石頭後面。', '石頭後面亮亮的。是一顆星，和一雙哭過的眼睛。', '牠想了很久，把那顆星往你這邊推了一點。'],
  turtle: ['前面有一座小島，上面點著一盞燈。', '你坐下來休息，小島打了一個呵欠。', '牠沒問你從哪裡來，只把燈往你那邊移了移。'],
  manta: ['你聽見鈴鐺聲，回頭卻什麼也沒有。', '走一步，響一聲。停下來，它也停下來。', '最後，有一片小小的影子，站到了你旁邊。'],
  whaleshark: ['一團海草停在路中間，後面露出好大的尾巴。', '你說看到了。海草抖了一下。', '牠端著一碗湯走出來，一滴都沒有灑。'],
  jelly: ['一盞粉紅色的燈飄過來，繞著你轉了三圈。', '「我只是路過。」說完，顏色又紅了一點。', '你往前走。牠一直路過，在你旁邊。'],
  seahorse: ['「站住！」你低頭找了很久，才看見聲音的主人。', '牠只有手掌那麼大，舉著一根珊瑚當作劍。', '你蹲下來。牠清了清喉嚨，把劍收了起來。'],
};
// 第 n 章在長到第 n+1 階時打開
const STORY_CHAPTERS = [
  { title: '沙地上的光', lines: ['{n}在沙裡踢到一個硬硬的東西。', '挖出來，是主燈的一片碎玻璃，還溫溫的。', '那天晚上，牠第一次走在你前面。'] },
  { title: '會說話的牌', lines: ['有一張牌漂過來，裡面傳出小小的聲音。', '「來不及了。」夢魘說。', '{n}聽了很久，才小聲回答：「那就慢慢來。」'] },
  { title: '夢魘的名字', lines: ['夢魘被叫出名字的時候，會變小一點。', '你每說出一個煩惱，海就亮一點。', '原來牠們一直在等，有人問牠們叫什麼。'] },
  { title: '守燈人的信', lines: ['沉船的抽屜裡，有一封濕掉的信。', '「燈沒有壞。只是太久沒有人許願，它睡著了。」', '信的最後，沒有寫名字。'] },
  { title: '很深的地方', lines: ['海溝底下，連星光都游不到。', '{n}回頭看了你一眼，先跳了下去。', '底下沒有怪物，只有一整片，沒人來領的心願。'] },
  { title: '最大的那一隻', lines: ['最大的夢魘，站在主燈前面。', '{n}沒有衝過去，在牠旁邊坐了下來。', '「你也怕黑吧。」夢魘過了很久，點了點頭。'] },
  { title: '主燈', lines: ['主燈亮起來的時候，沒有聲音。', '回到天上的每一顆星，都是你說出口的一句話。', '{n}靠在燈下，替你留了一個位子。'] },
];

// 場景：一張畫布，跟著 play(名稱) 換；關掉就完全停止，不耗電
const storyStage = (() => {
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  cv.className = 'story-cv'; cv.setAttribute('aria-hidden', 'true');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const pics = {};
  function pic(src) {
    if (!src) return null;
    if (!pics[src]) { const i = (pics[src] = new Image()); i.onerror = () => setTimeout(() => delete pics[src], 1500); i.src = src; } // 網路斷一下會再試
    const i = pics[src];
    return i.complete && i.naturalWidth ? i : null;
  }
  const P = Array.from({ length: 110 }, (_, i) => { const r = (k) => { const v = Math.sin(i * 91.7 + k * 37.3) * 43758.5; return v - Math.floor(v); }; return { x: r(1), y: r(2), s: r(3), p: r(4) * 6.28, v: r(5) }; });
  const MAIN = 22; // 主星的數目
  const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  let W = 0, H = 0, raf = 0, t0 = 0, now = '', opt = {};
  function fit() {
    const d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  function glow(x, y, r, rgb, a) {
    if (a <= 0.004 || r <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.35, `rgba(${rgb},${a * 0.35})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function star(x, y, r, a, rgb = '255,240,200') { glow(x, y, r * 6, rgb, a * 0.5); ctx.fillStyle = `rgba(${rgb},${a})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  function sea(light) {
    const g = ctx.createLinearGradient(0, 0, 0, H), c = (a, b) => a.map((v, i) => Math.round(v + (b[i] - v) * light));
    g.addColorStop(0, `rgb(${c([5, 4, 16], [26, 24, 84])})`); g.addColorStop(0.55, `rgb(${c([6, 6, 22], [28, 56, 118])})`); g.addColorStop(1, `rgb(${c([3, 3, 12], [10, 22, 58])})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function sky(t, a, n = P.length) { for (let i = 0; i < n; i++) { const p = P[i]; star(p.x * W, p.y * H * 0.9, 0.5 + p.s * 1.1, a * (0.35 + 0.65 * Math.abs(Math.sin(t * (0.5 + p.v) + p.p)))); } }
  // 主燈：一盞水晶燈，on 是亮度
  function lamp(x, y, r, on, t) {
    const b = on * (0.92 + 0.08 * Math.sin(t * 2));
    glow(x, y, r * 7, '255,214,130', b * 0.55); glow(x, y, r * 2.6, '255,244,210', b * 0.9);
    ctx.save(); ctx.translate(x, y);
    ctx.lineWidth = 1.4; ctx.strokeStyle = `rgba(232,200,119,${0.3 + on * 0.65})`; ctx.fillStyle = `rgba(255,236,180,${0.05 + b * 0.75})`;
    ctx.beginPath(); ctx.moveTo(0, -r * 1.35); ctx.lineTo(r * 0.8, -r * 0.3); ctx.lineTo(r * 0.5, r); ctx.lineTo(-r * 0.5, r); ctx.lineTo(-r * 0.8, -r * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -r * 1.35); ctx.lineTo(0, r); ctx.moveTo(-r * 0.8, -r * 0.3); ctx.lineTo(r * 0.8, -r * 0.3); ctx.moveTo(-r * 0.75, r * 1.25); ctx.lineTo(r * 0.75, r * 1.25); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -r * 1.7, r * 0.26, 0, 7); ctx.stroke(); ctx.restore();
  }
  const ring = (i, r) => { const a = (i / MAIN) * Math.PI * 2 - Math.PI / 2; return [W / 2 + Math.cos(a) * r * 1.25, H * 0.27 + Math.sin(a) * r * 0.92]; };
  // 影子：把圖塗成深色另存一張，疊上去就會變暗（iPhone 的畫布不支援濾鏡）
  const shades = new Map();
  function shade(img) {
    if (shades.has(img)) return shades.get(img);
    const c = document.createElement('canvas'), k = Math.min(1, 420 / img.naturalHeight), g = c.getContext('2d');
    c.width = img.naturalWidth * k; c.height = img.naturalHeight * k;
    g.drawImage(img, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#0a0820'; g.fillRect(0, 0, c.width, c.height);
    shades.set(img, c); return c;
  }
  function draw(img, x, y, h, a = 1, rot = 0, dark = 0) {
    if (!img || a <= 0) return;
    const w = (h * img.naturalWidth) / img.naturalHeight;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot);
    if (dark < 1) ctx.drawImage(img, -w / 2, -h / 2, w, h);
    if (dark > 0) { ctx.globalAlpha = a * dark; ctx.drawImage(shade(img), -w / 2, -h / 2, w, h); }
    ctx.restore();
  }
  const foe = (k) => pic(`pets/foe-${k}.webp`);
  const back = () => pic(getComputedStyle(document.documentElement).getPropertyValue('--back').match(/url\(["']?([^"')]+)/)?.[1] || '');
  let backImg = null;

  const SCENES = {
    sea(t) {
      sea(0.75 + 0.1 * Math.sin(t)); sky(t, 1);
      for (let i = 0; i < 34; i++) { const p = P[i], k = (t * (0.05 + p.v * 0.06) + p.s) % 1; star(p.x * W + Math.sin(t + p.p) * 12, H * (1.02 - k * 0.95), 1.6 + p.s * 1.6, Math.sin(k * Math.PI) * 0.95, '255,224,150'); }
      for (let i = 0; i < MAIN; i++) star(...ring(i, 98), 2.6, 0.75 + 0.25 * Math.sin(t * 2 + i));
      lamp(W / 2, H * 0.27, 30, 1, t);
    },
    dark(t) {
      const off = t < 1 ? 1 : t < 2 ? (Math.sin(t * 34) > -0.2 ? 1 - (t - 1) * 0.6 : 0.12) : Math.max(0, 0.4 - (t - 2) * 0.8), go = ease((t - 1.8) / 3.4);
      sea(0.06 + off * 0.7); sky(t, 0.12 + off * 0.88);
      for (let i = 0; i < MAIN; i++) { const [x, y] = ring(i, 98), p = P[i + 40], tx = p.x * W * 1.3 - W * 0.15, ty = H * (0.55 + p.y * 0.6); star(x + (tx - x) * go, y + (ty - y) * go * go - Math.sin(go * Math.PI) * 50, 2.6 - go * 1.2, 0.95 - go * 0.72); }
      lamp(W / 2, H * 0.27, 30, off, t);
    },
    mare(t) {
      sea(0.07); sky(t, 0.12, 50);
      backImg = backImg || back();
      const kinds = ['drift', 'dart', 'spit', 'drift', 'spit'];
      for (let i = 0; i < 5; i++) {
        const cx = W * (0.14 + i * 0.18), cy = H * (0.3 + (i % 2) * 0.1) + Math.sin(t * 0.9 + i) * 8, k = ease((t - 0.8 - i * 0.55) / 1.9), h = Math.min(118, W * 0.29);
        glow(cx, cy, h, '150,60,230', k * (0.32 + 0.12 * Math.sin(t * 3 + i)));
        draw(backImg, cx, cy, h, 0.9, (i - 2) * 0.07 + Math.sin(t * 0.7 + i) * 0.04, 0.35);
        const sx = W * (0.5 + (P[i].x - 0.5) * 1.5), sy = H * 0.02 + P[i].y * H * 0.12;
        draw(foe(kinds[i]), sx + (cx - sx) * k, sy + (cy - sy) * k + Math.sin(t * 2 + i) * 6, 84 - k * 42, Math.min(1, t * 0.9) * (1 - ease((k - 0.75) / 0.25) * 0.62), Math.sin(t * 1.4 + i) * 0.12);
      }
      ctx.textAlign = 'center'; ctx.font = '300 14px "Noto Serif TC", serif';
      ['想太多', '來不及了', '不夠好', '再等等', '萬一呢'].forEach((w, i) => { const a = Math.max(0, Math.sin(t * 0.7 - i * 1.1)) * 0.5; ctx.fillStyle = `rgba(214,190,255,${a})`; ctx.fillText(w, W * (0.14 + i * 0.18), H * (0.17 + ((i + 1) % 2) * 0.05)); });
    },
    come(t) {
      sea(0.1 + ease(t / 5) * 0.22); sky(t, 0.16, 60);
      const k = ease(t / 4.6), x = W / 2 + Math.sin(t * 1.5) * (70 - k * 52), y = H * (0.12 + k * 0.19), r = 5 + k * 34;
      for (let i = 1; i < 12; i++) { const q = t - i * 0.14, kk = ease(q / 4.6); if (q > 0) star(W / 2 + Math.sin(q * 1.5) * (70 - kk * 52) - i * 3, H * (0.12 + kk * 0.19) - i * 5, 1.6, 0.5 - i * 0.04, '190,225,255'); }
      glow(x, y, r * 5, '255,220,150', 0.5); glow(x, y, r * 2, '255,246,220', 0.55);
      // 還看不清是誰：六個影子輪流浮現
      const n = PET_CHARS.length, f = t * 0.55, i = Math.floor(f) % n, m = f - Math.floor(f);
      const h = 26 + k * 104;
      draw(pic(petSrc(PET_CHARS[i].key, 0)), x, y, h, Math.sin(m * Math.PI) * 0.92, Math.sin(t * 2) * 0.06, 1);
    },
    meet(t) {
      sea(0.2 + ease(t / 4) * 0.25); sky(t, 0.4, 70);
      const x = W / 2, y = H * 0.29;
      glow(x, y, W * 0.75, '255,216,140', ease((t - 1.2) / 2.4) * 0.4);
      const see = ease((t - 1.4) / 2.2), h = Math.min(H * 0.34, 250);
      draw(pic(petSrc(opt.who, 0)), x, y + Math.sin(t * 1.4) * 7, h, ease(t / 1.2), Math.sin(t * 1.1) * 0.02, 1 - see);
      if (see > 0) for (let i = 0; i < 14; i++) { const p = P[i + 20], a = p.p + t * 0.25; star(x + Math.cos(a) * h * (0.55 + p.s * 0.2), y + Math.sin(a) * h * (0.5 + p.v * 0.15), 1.3, see * (0.4 + 0.5 * Math.abs(Math.sin(t * 2 + p.p)))); }
    },
    // 七章共用一片海：每過一章，主燈亮一點、多三顆主星回到天上
    chapter(t) {
      const n = opt.n, on = n / 7, y = H * 0.27;
      sea(0.1 + on * 0.7); sky(t, 0.2 + on * 0.8);
      ctx.save(); ctx.translate(0, -H * 0.075); // 往上讓一點，不壓到標題
      const lit = n === 7 ? MAIN : n * 3;
      for (let i = 0; i < MAIN; i++) { const isNew = i < lit && i >= (n - 1) * 3, a = i < lit ? (isNew ? ease((t - 1 - (i % 3) * 0.4) / 1.2) : 1) : 0; star(...ring(i, 98), 2.6, 0.1 + a * (0.65 + 0.2 * Math.sin(t * 2 + i))); }
      lamp(W / 2, y, 30, on * ease(0.6 + t / 5), t);
      const gx = W * 0.32, gy = H * 0.47 + Math.sin(t * 1.3) * 5, gh = Math.min(H * 0.19, 140), px = W * 0.7, py = H * 0.47;
      if (n === 1) { glow(px, py + 26, 60, '255,220,140', 0.55 + 0.2 * Math.sin(t * 2)); ctx.fillStyle = 'rgba(255,240,196,.92)'; ctx.beginPath(); ctx.moveTo(px - 11, py + 32); ctx.lineTo(px + 2, py + 6); ctx.lineTo(px + 13, py + 26); ctx.lineTo(px + 3, py + 38); ctx.fill(); }
      if (n === 2) { backImg = backImg || back(); glow(px, py, 90, '150,70,230', 0.35); draw(backImg, px, py + Math.sin(t) * 5, 108, 1, 0.1 + Math.sin(t * 0.8) * 0.04); draw(foe('drift'), px, py + Math.sin(t) * 5, 44, 0.55 + 0.3 * Math.sin(t * 2), 0); }
      if (n === 3) { const k = ease((t - 1.2) / 3); draw(foe('spit'), px, py + Math.sin(t * 2) * 5, 96 - k * 52, 1, Math.sin(t * 2) * 0.08); glow(px, py, 70, '255,220,150', k * 0.5); }
      if (n === 4) { ctx.save(); ctx.translate(px, py + Math.sin(t * 1.2) * 5); ctx.rotate(-0.1); glow(0, 0, 80, '255,226,160', 0.35); ctx.fillStyle = '#efe3c4'; ctx.fillRect(-38, -26, 76, 52); ctx.strokeStyle = '#a98a4c'; ctx.lineWidth = 1.3; ctx.strokeRect(-38, -26, 76, 52); ctx.beginPath(); ctx.moveTo(-38, -26); ctx.lineTo(0, 6); ctx.lineTo(38, -26); ctx.stroke(); ctx.fillStyle = '#b4384a'; ctx.beginPath(); ctx.arc(0, 6, 7, 0, 7); ctx.fill(); ctx.restore(); }
      if (n === 5) for (let i = 0; i < 46; i++) { const p = P[i]; star(p.x * W, H * (0.5 + p.y * 0.48) - ease(t / 6) * 30 * p.v, 1.3 + p.s * 1.6, (0.25 + 0.6 * ease((t - p.v * 2) / 2)) * (0.6 + 0.4 * Math.sin(t * 1.6 + p.p)), '255,222,150'); }
      if (n === 6) draw(foe('boss'), px, py - 10 + Math.sin(t * 1.1) * 4, Math.min(H * 0.24, 176), 1, Math.sin(t) * 0.02, 0.15);
      if (n === 7) for (let i = 0; i < 30; i++) { const p = P[i], k = (t * (0.05 + p.v * 0.05) + p.s) % 1; star(p.x * W, H * (1 - k * 0.95), 1.6 + p.s * 1.4, Math.sin(k * Math.PI), '255,224,150'); }
      draw(pic(petSrc(opt.who, n)), n === 7 || n === 5 ? W / 2 : gx, gy, gh);
      ctx.restore();
    },
  };
  function frame(ms) {
    raf = 0;
    if (!now || !cv.isConnected || cv.closest('[hidden]')) { now = ''; return; }
    if (!t0) t0 = ms;
    const t = calm.matches ? 9 : (ms - t0) / 1000;
    SCENES[now](t);
    // 下半部壓暗，字才讀得清楚
    const g = ctx.createLinearGradient(0, H * 0.45, 0, H); g.addColorStop(0, 'rgba(4,3,16,0)'); g.addColorStop(0.4, 'rgba(4,3,16,.62)'); g.addColorStop(1, 'rgba(4,3,16,.86)');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.45, W, H * 0.55);
    raf = calm.matches ? setTimeout(() => requestAnimationFrame(frame), 400) : requestAnimationFrame(frame);
  }
  addEventListener('resize', () => now && fit());
  return {
    cv,
    play(name, o = {}) {
      if (name === 'sea') { back(); ['drift', 'dart', 'spit'].forEach(foe); PET_CHARS.forEach((c) => pic(petSrc(c.key, 0))); }
      opt = o; t0 = 0; const run = !!now; now = name; fit(); if (!run || !raf) raf = requestAnimationFrame(frame);
    },
    stop() { now = ''; },
    get now() { return now; },
  };
})();
