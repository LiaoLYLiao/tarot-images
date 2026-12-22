'use strict';

// 牌中冒險：跳進抽到的牌裡，用「衝刺」撞碎夢魘，把這張牌點亮。
// 牌決定三件事：元素＝能力、數字＝難度、逆位＝暗潮（只看得見鯊鯊身邊）。
// 手感的份量集中在 feel()：小、中、大三級，震動、停格、粒子、聲音一起給。

const DIVE = {
  dash: { speed: 1750, min: 0.17, max: 0.34, energy: 3, regen: 0.95 },
  fever: 6.5,
  waves: [11, 20],
};
const DIVE_POWER = {
  fire: { zh: '烈焰', line: '撞碎敵人會爆炸，還會連鎖', rgb: '255,120,50' },
  water: { zh: '湧泉', line: '撞碎敵人會噴出追蹤水彈', rgb: '80,190,255' },
  air: { zh: '風刃', line: '每次衝刺射出風刃', rgb: '190,170,255' },
  earth: { zh: '晶岩', line: '多一顆心，停下時震碎四周', rgb: '255,205,90' },
};

const dive = (() => {
  const root = $('#dive'), cv = $('#diveCanvas'), panel = $('#divePanel'), ultBtn = $('#diveUlt');
  const KEY = 'starSea.dive';
  const rec = Object.assign({ open: [], best: {}, lose: 0, seen: false }, store.get(KEY, {}));
  const save = () => store.set(KEY, rec);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const CARD = Object.fromEntries(CARDS.map((c) => [c.file, c]));
  const R = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
  let ctx, W, H, dpr, raf = 0, last = 0, g = null, setup = null, bg, dark, art = {}, inks = {}, motes = [];

  /* ================= 聲音：合成器與會跟著戰況變厚的配樂 ================= */
  const au = (() => {
    let ac, out, mus, lp, nb, timer = 0, next = 0, step = 0;
    function init() {
      ac = sound.unlock();
      if (out) return;
      out = ac.createGain(); out.connect(ac.destination);
      lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 16000; lp.connect(out);
      mus = ac.createGain(); mus.gain.value = 0.5; mus.connect(lp);
      nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    function osc(f, dur, vol, type = 'sine', to = f, at = ac.currentTime, bus = out) {
      const o = ac.createOscillator(), a = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + dur);
      a.gain.setValueAtTime(vol, at); a.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(a).connect(bus); o.start(at); o.stop(at + dur + 0.02);
    }
    function nz(dur, f0, f1, vol, at = ac.currentTime, bus = out) {
      const s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain();
      s.buffer = nb; b.type = 'bandpass'; b.Q.value = 0.8;
      b.frequency.setValueAtTime(f0, at); b.frequency.exponentialRampToValueAtTime(f1, at + dur);
      a.gain.setValueAtTime(vol, at); a.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      s.connect(b).connect(a).connect(bus); s.start(at, Math.random() * 0.5, dur + 0.02);
    }
    const SCALE = [0, 3, 5, 7, 10], hz = (n) => 440 * 2 ** ((n - 69) / 12);
    const note = (i) => hz(57 + 12 * Math.floor(i / 5) + SCALE[i % 5]);
    function tickMusic() {
      if (!g || state.muted) { next = ac.currentTime + 0.05; return; }
      const s16 = 60 / 132 / 4;
      while (next < ac.currentTime + 0.18) {
        const s = step % 16, bar = Math.floor(step / 16) % 4, rootN = [45, 41, 48, 43][bar], hot = g.boss || g.S.fever > 0;
        if (s % 4 === 0) { osc(130, 0.2, 0.5, 'sine', 42, next, mus); }
        if (s % 4 === 2) nz(0.04, 8000, 9000, 0.1, next, mus);
        if (s % 8 === 4 && (g.wave > 0 || hot)) nz(0.14, 1900, 900, 0.24, next, mus);
        if ([0, 3, 6, 10, 12].includes(s)) osc(hz(rootN - 12), 0.2, 0.2, 'sawtooth', hz(rootN - 12), next, mus);
        if (g.combo > 3 || hot) osc(hz(rootN + 24 + [0, 7, 12, 15, 12, 7, 15, 19][s % 8]), 0.12, 0.05, 'triangle', undefined, next, mus);
        next += s16; step++;
      }
    }
    return {
      init, note,
      play() { init(); next = ac.currentTime + 0.05; step = 0; clearInterval(timer); timer = setInterval(tickMusic, 60); },
      stop() { clearInterval(timer); },
      muffle(on) { if (lp) lp.frequency.setTargetAtTime(on ? 420 : 16000, ac.currentTime, 0.05); },
      osc(...a) { if (!state.muted && out) osc(...a); }, nz(...a) { if (!state.muted && out) nz(...a); },
    };
  })();

  /* ================= 圖：鯊鯊、夢魘、背景 ================= */
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const loadImg = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  async function bakeShark(stage, mood) {
    const key = `${stage}${mood}`;
    if (art[key]) return;
    const src = PET_IMAGES.shark[stage] || `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sharkSVG(stage, mood).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" '))}`;
    const img = await loadImg(src), c = canvas(300, 300);
    if (img) c.getContext('2d').drawImage(img, 0, 0, 300, 300);
    art[key] = c;
  }
  // 夢魘：墨色身體、發光邊緣、生氣的眼睛
  function ink(kind, rgb) {
    const c = canvas(160, 160), x = c.getContext('2d');
    x.translate(80, 80);
    const halo = x.createRadialGradient(0, 0, 20, 0, 0, 78);
    halo.addColorStop(0, `rgba(${rgb},.75)`); halo.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = halo; x.fillRect(-80, -80, 160, 160);
    const n = { drift: 9, dart: 3, spit: 14 }[kind], amp = { drift: 5, dart: 17, spit: 9 }[kind];
    x.beginPath();
    for (let i = 0; i <= 90; i++) { const a = (i / 90) * TAU, r = 42 + Math.cos(a * n) * amp; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    x.closePath();
    const b = x.createRadialGradient(-12, -16, 4, 0, 0, 58);
    b.addColorStop(0, '#4a3a86'); b.addColorStop(0.5, '#1c1244'); b.addColorStop(1, '#070316');
    x.fillStyle = b; x.fill(); x.lineWidth = 4; x.strokeStyle = `rgb(${rgb})`; x.stroke();
    x.fillStyle = '#fff6c8';
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * 5, -2); x.lineTo(s * 25, -15); x.quadraticCurveTo(s * 27, 8, s * 12, 8); x.closePath(); x.fill(); }
    x.fillStyle = '#c22a4b';
    for (const s of [-1, 1]) { x.beginPath(); x.arc(s * 14, -1, 4, 0, TAU); x.fill(); }
    x.strokeStyle = '#fff6c8'; x.lineWidth = 3; x.beginPath(); x.moveTo(-13, 22); x.lineTo(-6, 17); x.lineTo(0, 22); x.lineTo(6, 17); x.lineTo(13, 22); x.stroke();
    return c;
  }
  function glow(rgb) {
    const c = canvas(64, 64), x = c.getContext('2d'), f = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, '#fff'); f.addColorStop(0.2, `rgba(${rgb},.9)`); f.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = f; x.fillRect(0, 0, 64, 64);
    return c;
  }
  const GLOW = Object.fromEntries([...Object.entries(DIVE_POWER).map(([k, v]) => [k, glow(v.rgb)]), ['bad', glow('255,60,120')], ['gold', glow('255,215,120')]]);
  // 用縮小再放大做出柔焦背景（不用 filter，舊 iPhone 也能跑）
  function bakeBg(img, el, rev) {
    const s = canvas(96, 168), x = s.getContext('2d');
    if (img) x.drawImage(img, 0, 0, 96, 168);
    bg = canvas(Math.ceil(W / 2), Math.ceil(H / 2));
    const b = bg.getContext('2d'), bw = bg.width, bh = bg.height;
    b.imageSmoothingQuality = 'high';
    if (rev) { b.translate(bw, bh); b.rotate(Math.PI); }
    b.drawImage(s, 0, 0, bw, bh); b.setTransform(1, 0, 0, 1, 0, 0);
    b.fillStyle = 'rgba(8,5,34,.7)'; b.fillRect(0, 0, bw, bh);
    const v = b.createRadialGradient(bw / 2, bh * 0.45, 20, bw / 2, bh / 2, bh * 0.62);
    v.addColorStop(0, `rgba(${DIVE_POWER[el].rgb},.24)`); v.addColorStop(1, 'rgba(3,2,16,.8)');
    b.fillStyle = v; b.fillRect(0, 0, bw, bh);
  }
  function fit() {
    W = VW(); H = VH(); dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr;
    ctx = cv.getContext('2d', { alpha: false });
    dark = canvas(Math.ceil(W / 4), Math.ceil(H / 4));
    motes = Array.from({ length: 46 }, () => ({ x: R(0, W), y: R(0, H), z: R(0.3, 1), s: R(4, 14) }));
  }

  /* ================= 進場：選要闖的牌 ================= */
  async function open(picks) {
    const p0 = pet.data;
    if (!p0 || state.diving) return p0 ? undefined : pet.open();
    state.diving = true;
    root.hidden = false; ultBtn.hidden = true;
    fit();
    const main = Math.max(0, picks.findIndex((p) => p.card.major));
    setup = { picks, at: main };
    const stages = [p0.stage, PET_STAGES.length - 1];
    await Promise.all(stages.flatMap((s) => ['normal', 'happy', 'sad'].map((m) => bakeShark(s, m))));
    if (state.diving) intro();
  }
  function powers() {
    const n = { fire: 0, water: 0, air: 0, earth: 0 };
    setup.picks.forEach((p) => n[p.card.element]++);
    if (setup.picks.length === 1) n[setup.picks[0].card.element] = 2;
    Object.keys(n).forEach((k) => (n[k] = Math.min(n[k], 3)));
    return n;
  }
  function intro() {
    cancelAnimationFrame(raf); g = null; au.stop();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#07061a'; ctx.fillRect(0, 0, cv.width, cv.height);
    const p = setup.picks[setup.at], pw = powers(), c = p.card, best = rec.best[c.file];
    panel.className = 'dv-intro'; panel.hidden = false;
    panel.innerHTML = `<div class="dv-card${p.reversed ? ' rev' : ''}" style="--rgb:${DIVE_POWER[c.element].rgb}"><img src="${full(c)}" alt=""></div>
      <h2>${c.zh}<small>${p.reversed ? '逆位 · 暗潮' : '正位'}</small></h2>
      <p>${p.reversed ? '燈熄了，只看得見鯊鯊身邊。牠很怕黑。' : '夢魘把這張牌的光吞掉了。撞碎牠們，把光搶回來。'}</p>
      ${setup.picks.length > 1 ? `<div class="dv-picks">${setup.picks.map((q, i) => `<button data-at="${i}" class="${i === setup.at ? 'on' : ''}" aria-label="${q.card.zh}"><img src="${thumb(q.card)}" alt=""></button>`).join('')}</div>` : ''}
      <ul>${Object.entries(pw).filter(([, v]) => v).map(([k, v]) => `<li style="--rgb:${DIVE_POWER[k].rgb}"><b>${DIVE_POWER[k].zh} ${v}</b>${DIVE_POWER[k].line}</li>`).join('')}</ul>
      <button class="primary" data-go>跳進牌裡</button>${best ? `<small class="dv-best">最佳 ${best.score.toLocaleString()} · ${best.rank}</small>` : ''}<button class="dv-text" data-close>先不要</button>`;
  }
  async function enter() {
    au.init();
    const p = setup.picks[setup.at], c = p.card, box = panel.querySelector('.dv-card');
    au.nz(0.9, 200, 5000, 0.3); au.osc(110, 0.9, 0.12, 'sawtooth', 880);
    panel.classList.add('going');
    const img = box.querySelector('img');
    bakeBg(img.naturalWidth ? img : await loadImg(thumb(c)), c.element, p.reversed);
    const b = box.getBoundingClientRect(), k = Math.max(W / b.width, H / b.height) * 1.5;
    await box.animate([{ transform: 'none', filter: 'brightness(1)' }, { transform: 'scale(.88) rotate(-4deg)', offset: 0.28 }, { transform: `translate(${W / 2 - b.left - b.width / 2}px,${H / 2 - b.top - b.height / 2}px) scale(${k}) rotate(5deg)`, filter: 'brightness(2.6)' }],
      { duration: calm.matches ? 200 : 820, easing: 'cubic-bezier(.6,0,.9,.4)', fill: 'forwards' }).finished.catch(() => {});
    if (state.diving) start(p);
  }

  function start(p) {
    const c = p.card, pw = powers(), heat = rec.best[c.file]?.wins || 0, lv = (c.major ? 5 : c.rank * 0.4) + Math.min(heat, 9) * 1.5;
    for (const k of ['drift', 'dart', 'spit']) inks[k] = ink(k, { drift: '150,110,255', dart: '255,90,130', spit: '90,230,210' }[k]);
    const hp = 3 + (pw.earth ? 1 : 0);
    g = {
      p, c, pw, lv, heat, t: 0, wave: 0, left: DIVE.waves[0] + Math.round(lv), spawnT: 0.4, score: 0, shown: 0, combo: 0, maxCombo: 0, comboT: 0, hits: 0, kills: 0, dashes: 0,
      scale: 1, stop: 0, slow: 0, trauma: 0, zoom: 1, flash: 0, flashRgb: '255,255,255', pulse: 0, over: 0, banner: null, tutor: !rec.seen, aim: null, paused: false, boss: null,
      E: [], O: [], F: [], P: [], G: [], N: [], B: [], T: [],
      S: { x: W / 2, y: H * 0.66, vx: 0, vy: 0, dash: 0, dx: 0, dy: -1, ang: 0, r: 24, hp, max: hp, inv: 1.2, en: DIVE.dash.energy, maxEn: DIVE.dash.energy, ult: 0, fever: 0, sq: 0, face: 'normal', faceT: 0, say: '', sayT: 0, low: 0 },
    };
    g.thumb = new Image(); g.thumb.src = thumb(c);
    panel.hidden = true; ultBtn.hidden = false; ultBtn.classList.remove('ready');
    ultBtn.style.setProperty('--rgb', DIVE_POWER[c.element].rgb);
    g.flash = 1;
    if (g.tutor) { spawn('drift', W / 2, H * 0.32, true); g.left--; } else banner('第一波', heat ? `夢魘 ${heat + 1} 級` : '');
    speak(p.reversed ? '好黑……你要抓緊我喔' : '我、我準備好了！', 2.4);
    au.play();
    last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }

  /* ================= 手感 ================= */
  const still = () => calm.matches;
  function feel(tier, x, y, rgb = '255,220,140') {
    const t = [{ tr: 0.14, st: 0, n: 5 }, { tr: 0.3, st: 0.045, n: 13 }, { tr: 0.8, st: 0.12, n: 40 }][tier];
    if (!still()) g.trauma = Math.min(1, g.trauma + t.tr);
    if (g.stop <= 0) g.stop = t.st;
    sparks(x, y, t.n, 160 + tier * 190, rgb);
    if (tier) ring(x, y, 40 + tier * 70, rgb, 0.35 + tier * 0.12);
    if (tier === 2 && !still()) { g.flash = 0.7; g.flashRgb = rgb; }
    g.pulse = Math.max(g.pulse, tier * 0.5);
    navigator.vibrate?.([5, 12, 40][tier]);
  }
  function sparks(x, y, n, v, rgb) {
    for (let i = 0; i < n && g.P.length < 260; i++) { const a = R(0, TAU), s = v * R(0.25, 1.2); g.P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, d: R(1.5, 3.2), s: R(2, 5), rgb }); }
  }
  const ring = (x, y, r, rgb, d = 0.4) => g.G.push({ x, y, r, rgb, t: 0, d });
  const pop = (x, y, text, size = 18, rgb = '255,240,200') => { if (g.N.length < 14) g.N.push({ x, y, text, size, rgb, t: 0 }); };
  const banner = (text, sub = '') => (g.banner = { text, sub, t: 0 });
  const speak = (s, t = 1.8) => { g.S.say = s; g.S.sayT = t; };
  const look = (f, t) => { g.S.face = f; g.S.faceT = t; };

  /* ================= 敵人 ================= */
  function spawn(kind, x, y, dummy = false) {
    if (x == null) {
      const side = Math.floor(R(0, 4)), m = 34;
      [x, y] = side === 0 ? [R(m, W - m), 96] : side === 1 ? [m, R(100, H * 0.7)] : side === 2 ? [W - m, R(100, H * 0.7)] : [R(m, W - m), H * 0.8];
      if (Math.hypot(x - g.S.x, y - g.S.y) < 130) { x = W - x; y = 96 + (H * 0.8 - y); }
    }
    g.E.push({ kind, x, y, vx: 0, vy: 0, r: kind === 'spit' ? 25 : 21, hp: kind === 'spit' ? 2 : 1, born: 0.55, t: R(0.6, 1.8), mode: 0, dummy, seed: R(0, 9), hit: 0 });
  }
  function hurtEnemy(e, dmg, rgb, how) {
    if (e.dead || e.born > 0) return false;
    e.hp -= dmg; e.hit = 0.12;
    if (e.hp > 0) { if (how === 'dash') feel(1, e.x, e.y, rgb); return false; }
    e.dead = true; g.kills++; g.combo++; g.comboT = 2.4; g.maxCombo = Math.max(g.maxCombo, g.combo);
    const pts = 100 * Math.min(g.combo, 20);
    g.score += pts;
    pop(e.x, e.y - 20, `+${pts}`, 15 + Math.min(g.combo, 14));
    feel(1, e.x, e.y, rgb);
    au.osc(au.note(Math.min(g.combo, 16) + 2), 0.28, 0.16, 'triangle'); au.osc(170, 0.13, 0.35, 'sine', 45); au.nz(0.12, 2400, 500, 0.2);
    for (let i = 0; i < 3; i++) g.T.push({ x: e.x, y: e.y, vx: R(-220, 220), vy: R(-260, 80), t: 0 });
    const S = g.S;
    S.en = Math.min(S.maxEn, S.en + 0.6);
    if (S.fever <= 0) S.ult = Math.min(1, S.ult + 0.075);
    if (g.pw.fire) g.B.push({ x: e.x, y: e.y, r: 52 + g.pw.fire * 22, t: 0.09, dmg: 1, rgb: DIVE_POWER.fire.rgb });
    for (let i = 0; i < g.pw.water; i++) if (g.F.length < 30) { const a = R(0, TAU); g.F.push({ kind: 'water', x: e.x, y: e.y, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, l: 1.6, r: 9 }); }
    if (g.combo === 8) { speak('哇！我是不是很厲害！'); look('happy', 1.2); }
    if (g.combo === 16) speak('停、停不下來啊啊啊');
    return true;
  }
  function hurtShark(x, y) {
    const S = g.S;
    if (S.inv > 0 || S.dash > 0 || S.fever > 0 || g.over) return;
    S.hp--; S.inv = 1.5; g.hits++; g.combo = 0; look('sad', 1.4);
    const a = Math.atan2(S.y - y, S.x - x); S.vx = Math.cos(a) * 420; S.vy = Math.sin(a) * 420;
    feel(2, S.x, S.y, '255,70,100'); au.osc(220, 0.35, 0.3, 'sawtooth', 60); au.nz(0.25, 900, 200, 0.4);
    if (S.hp > 0) speak(['好痛……才沒有哭！', '嗚，是海水啦'][g.hits % 2]);
    else end(false);
  }
  function hurtBoss(dmg, rgb, x, y) {
    const b = g.boss;
    if (!b || b.dead || b.born > 0) return;
    b.hp -= dmg; b.hit = 0.14; g.combo++; g.comboT = 2.8; g.maxCombo = Math.max(g.maxCombo, g.combo);
    g.score += 150 * dmg * Math.min(g.combo, 20);
    pop(x, y - 26, `${dmg * 150 * Math.min(g.combo, 20)}`, 22, rgb);
    au.osc(120, 0.2, 0.45, 'square', 40); au.osc(au.note(Math.min(g.combo, 16) + 4), 0.3, 0.14, 'triangle');
    if (g.S.fever <= 0) g.S.ult = Math.min(1, g.S.ult + 0.05);
    if (b.hp <= 0) { b.dead = true; end(true); }
  }

  /* ================= 衝刺與覺醒 ================= */
  function dash(dx, dy, power) {
    const S = g.S, D = DIVE.dash, len = Math.hypot(dx, dy) || 1;
    if (g.over) return;
    if (S.en < 1 && S.fever <= 0) { S.low = 0.4; au.osc(150, 0.12, 0.15, 'square', 90); return; }
    if (S.fever <= 0) S.en--;
    let a = Math.atan2(dy, dx), best = 0.24;
    // 輕微吸附：手指偏一點點也打得到
    for (const e of g.boss ? [...g.E, g.boss] : g.E) {
      if (e.dead) continue;
      const q = Math.atan2(e.y - S.y, e.x - S.x), d = Math.abs(Math.atan2(Math.sin(q - a), Math.cos(q - a)));
      if (d < best && Math.hypot(e.x - S.x, e.y - S.y) < 460) { best = d; dx = e.x - S.x; dy = e.y - S.y; }
    }
    a = Math.atan2(best < 0.24 ? dy : dy / len, best < 0.24 ? dx : dx / len);
    S.dx = Math.cos(a); S.dy = Math.sin(a); S.dash = D.min + (D.max - D.min) * clamp(power, 0, 1); S.sq = 1; S.bossHit = false; g.dashes++;
    S.inv = Math.max(S.inv, S.dash + 0.06);
    au.nz(0.22, 700, 4200, 0.28); au.osc(260, 0.16, 0.1, 'sawtooth', 700);
    sparks(S.x, S.y, 8, 240, '190,235,255');
    for (let i = 0; i < g.pw.air; i++) for (const s of [-1, 1]) {
      const b = a + s * (0.28 + i * 0.3);
      if (g.F.length < 30) g.F.push({ kind: 'air', x: S.x, y: S.y, vx: Math.cos(b) * 820, vy: Math.sin(b) * 820, l: 0.55, r: 18, seen: new Set() });
    }
  }
  function ult() {
    const S = g?.S;
    if (!S || S.ult < 1 || g.over || g.paused) return;
    S.ult = 0; S.fever = DIVE.fever; S.hp = Math.min(S.max, S.hp + 1); look('happy', 0.9);
    feel(2, S.x, S.y, '255,215,120'); g.stop = 0.2; g.slow = 0.5; g.O = [];
    for (let i = 0; i < 4; i++) ring(S.x, S.y, 200 + i * 170, i % 2 ? '255,255,255' : DIVE_POWER[g.c.element].rgb, 0.6 + i * 0.13);
    g.E.forEach((e) => { e.born = 0; hurtEnemy(e, 3, '255,215,120', 'ult'); });
    if (g.boss) hurtBoss(3, '255,215,120', g.boss.x, g.boss.y);
    banner('覺醒', '法力無邊');
    au.osc(110, 1.2, 0.3, 'sawtooth', 880); [0, 4, 7, 12].forEach((n, i) => au.osc(au.note(10) * 2 ** (n / 12), 1.4, 0.1, 'triangle', undefined, sound.unlock().currentTime + i * 0.06));
    au.nz(1, 300, 6000, 0.35);
  }

  /* ================= 每一格 ================= */
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.034); last = now;
    if (!g) return;
    if (!g.paused) update(dt);
    draw(now / 1000);
  }
  function update(rt) {
    const S = g.S;
    if (g.aim) { g.aim.t += rt; if (g.aim.t > 1.5) release(); }
    g.slow = Math.max(0, g.slow - rt);
    const want = g.aim && S.dash <= 0 ? 0.2 : g.slow > 0 ? 0.28 : 1;
    g.scale += (want - g.scale) * Math.min(1, rt * 22);
    let dt = rt * g.scale;
    if (g.stop > 0) { g.stop -= rt; dt = 0; }
    g.trauma = Math.max(0, g.trauma - rt * 1.7); g.flash = Math.max(0, g.flash - rt * 2.6); g.pulse = Math.max(0, g.pulse - rt * 3);
    g.zoom += ((g.aim ? 1.05 : 1) - g.zoom) * rt * 10;
    g.shown += (g.score - g.shown) * Math.min(1, rt * 12);
    S.faceT -= rt; if (S.faceT <= 0) S.face = S.fever > 0 ? 'happy' : 'normal';
    S.sayT -= rt; S.low = Math.max(0, S.low - rt); S.sq = Math.max(0, S.sq - rt * 3);
    if (g.banner && (g.banner.t += rt) > 1.5) g.banner = null;
    for (const n of g.N) n.t += rt;
    g.N = g.N.filter((n) => n.t < 0.8);
    for (const r of g.G) r.t += rt;
    g.G = g.G.filter((r) => r.t < r.d);
    for (const p of g.P) { p.x += p.vx * rt * 0.9; p.y += p.vy * rt * 0.9; p.vx *= 0.95; p.vy *= 0.95; p.l -= p.d * rt; }
    g.P = g.P.filter((p) => p.l > 0);
    ultBtn.style.setProperty('--k', S.fever > 0 ? S.fever / DIVE.fever : S.ult);
    ultBtn.classList.toggle('ready', S.ult >= 1); ultBtn.classList.toggle('on', S.fever > 0);
    if (!dt) return;
    g.t += dt;

    // 鯊鯊
    const D = DIVE.dash, big = S.fever > 0 ? 1.7 : 1, rad = S.r * big;
    S.inv = Math.max(0, S.inv - dt);
    if (S.fever > 0 && (S.fever -= dt) <= 0) { S.inv = 1.2; look('sad', 2); speak('變回來了……剛剛有看到嗎？', 2.2); au.osc(500, 0.5, 0.1, 'sine', 180); }
    if (!g.over) S.en = Math.min(S.maxEn, S.en + dt * D.regen);
    if (S.dash > 0) {
      S.dash -= dt;
      S.x += S.dx * D.speed * dt; S.y += S.dy * D.speed * dt;
      g.trailT = (g.trailT || 0) - dt;
      if (g.trailT <= 0) { g.trailT = 0.014; (S.trail ||= []).push({ x: S.x, y: S.y, a: Math.atan2(S.dy, S.dx), l: 1 }); }
      let wall = false;
      if (S.x < rad || S.x > W - rad) { S.dx *= -1; S.x = clamp(S.x, rad, W - rad); wall = true; }
      if (S.y < 70 + rad || S.y > H - 40 - rad) { S.dy *= -1; S.y = clamp(S.y, 70 + rad, H - 40 - rad); wall = true; }
      if (wall) { feel(0, S.x, S.y, '190,235,255'); au.osc(300, 0.08, 0.12, 'square', 160); }
      if (S.dash <= 0) {
        S.vx = S.dx * 150; S.vy = S.dy * 150;
        if (g.pw.earth) { g.B.push({ x: S.x, y: S.y, r: 62 + g.pw.earth * 22, t: 0, dmg: 1, rgb: DIVE_POWER.earth.rgb }); }
      }
    } else {
      S.x = clamp(S.x + S.vx * dt, rad, W - rad); S.y = clamp(S.y + S.vy * dt, 70 + rad, H - 40 - rad);
      S.vx *= 1 - 4 * dt; S.vy *= 1 - 4 * dt;
    }
    if (S.trail) { S.trail.forEach((q) => (q.l -= dt * 4.2)); S.trail = S.trail.filter((q) => q.l > 0); }

    // 夢魘
    for (const e of g.E) {
      e.hit -= dt;
      if (e.born > 0) { e.born -= dt; continue; }
      const dx = S.x - e.x, dy = S.y - e.y, d = Math.hypot(dx, dy) || 1;
      e.t -= dt;
      if (e.dummy) { /* 教學用，不會動 */ } else if (e.kind === 'drift') { const v = 78 + g.lv * 6 + g.wave * 14; e.x += (dx / d) * v * dt + Math.cos(g.t * 3 + e.seed) * 22 * dt; e.y += (dy / d) * v * dt; }
      else if (e.kind === 'dart') {
        if (e.mode === 0) { e.x += (dx / d) * 26 * dt; e.y += (dy / d) * 26 * dt; if (e.t <= 0) { e.mode = 1; e.t = 0.62; } }
        else if (e.mode === 1) { if (e.t > 0.22) { e.ax = dx / d; e.ay = dy / d; } if (e.t <= 0) { e.mode = 2; e.t = 0.55; au.nz(0.2, 500, 1600, 0.1); } }
        else { e.x += e.ax * 680 * dt; e.y += e.ay * 680 * dt; if (e.t <= 0) { e.mode = 0; e.t = R(0.6, 1.4); } }
        e.x = clamp(e.x, 22, W - 22); e.y = clamp(e.y, 90, H - 60);
      } else {
        const v = d < 190 ? -36 : 24; e.x = clamp(e.x + (dx / d) * v * dt, 26, W - 26); e.y = clamp(e.y + (dy / d) * v * dt, 96, H - 80);
        if (e.t <= 0) { e.t = 2.1 - Math.min(0.9, g.lv * 0.1); g.O.push({ x: e.x, y: e.y, vx: (dx / d) * 175, vy: (dy / d) * 175, r: 8 }); }
      }
      const near = Math.hypot(S.x - e.x, S.y - e.y);
      if (S.dash > 0 && near < e.r + rad + 12) { if (!hurtEnemy(e, S.fever > 0 ? 3 : 1, S.fever > 0 ? '255,215,120' : '170,225,255', 'dash') && !e.dead) { S.dx *= -1; S.dy *= -1; } }
      else if (near < e.r + rad * 0.62) { if (S.fever > 0) hurtEnemy(e, 3, '255,215,120', 'dash'); else hurtShark(e.x, e.y); }
    }
    g.E = g.E.filter((e) => !e.dead);
    if (g.boss) bossStep(g.boss, dt, rad);

    // 夢魘的光彈：衝刺可以撞碎
    for (const o of g.O) {
      o.x += o.vx * dt; o.y += o.vy * dt;
      const near = Math.hypot(S.x - o.x, S.y - o.y);
      if (S.dash > 0 && near < o.r + rad + 8) { o.dead = true; g.score += 20; sparks(o.x, o.y, 4, 160, '255,120,170'); S.en = Math.min(S.maxEn, S.en + 0.2); }
      else if (near < o.r + rad * 0.5) { o.dead = true; hurtShark(o.x, o.y); }
      if (o.x < -20 || o.x > W + 20 || o.y < 40 || o.y > H + 20) o.dead = true;
    }
    g.O = g.O.filter((o) => !o.dead);

    // 牌的能力：水彈、風刃、爆炸
    for (const f of g.F) {
      f.l -= dt;
      if (f.kind === 'water') {
        let t = null, m = 1e9;
        for (const e of g.boss && !g.boss.dead ? [...g.E, g.boss] : g.E) { if (e.born > 0) continue; const d = Math.hypot(e.x - f.x, e.y - f.y); if (d < m) { m = d; t = e; } }
        if (t) { const k = Math.min(1, dt * 7); f.vx += (((t.x - f.x) / m) * 620 - f.vx) * k; f.vy += (((t.y - f.y) / m) * 620 - f.vy) * k; }
      }
      f.x += f.vx * dt; f.y += f.vy * dt;
      for (const e of g.E) if (!e.dead && e.born <= 0 && !f.seen?.has(e) && Math.hypot(e.x - f.x, e.y - f.y) < e.r + f.r) { hurtEnemy(e, 1, DIVE_POWER[f.kind].rgb, 'power'); f.seen ? f.seen.add(e) : (f.l = 0); }
      const b = g.boss;
      if (b && !b.dead && b.born <= 0 && !f.seen?.has(b) && Math.hypot(b.x - f.x, b.y - f.y) < b.r + f.r) { hurtBoss(0.5, DIVE_POWER[f.kind].rgb, f.x, f.y); f.seen ? f.seen.add(b) : (f.l = 0); }
    }
    g.F = g.F.filter((f) => f.l > 0);
    for (const b of g.B) if ((b.t -= dt) <= 0) {
      b.dead = true; ring(b.x, b.y, b.r * 1.15, b.rgb, 0.36); sparks(b.x, b.y, 12, 330, b.rgb); g.P.push({ x: b.x, y: b.y, vx: 0, vy: 0, l: 1, d: 4.5, s: b.r * 0.55, rgb: b.rgb, soft: b.rgb === DIVE_POWER.fire.rgb ? 'fire' : 'earth' });
      au.osc(110, 0.22, 0.3, 'sine', 34);
      for (const e of g.E) if (Math.hypot(e.x - b.x, e.y - b.y) < b.r + e.r) hurtEnemy(e, b.dmg, b.rgb, 'power');
      if (g.boss && Math.hypot(g.boss.x - b.x, g.boss.y - b.y) < b.r + g.boss.r) hurtBoss(0.5, b.rgb, b.x, b.y);
    }
    g.B = g.B.filter((b) => !b.dead);
    // 光的碎片飛回鯊鯊身上
    for (const t of g.T) { t.t += dt; if (t.t > 0.28) { const dx = S.x - t.x, dy = S.y - t.y, d = Math.hypot(dx, dy) || 1, v = 380 + t.t * 900; t.vx = (dx / d) * v; t.vy = (dy / d) * v; if (d < 26) { t.dead = true; g.score += 10; } } t.x += t.vx * dt; t.y += t.vy * dt; }
    g.T = g.T.filter((t) => !t.dead && t.t < 3);
    if (g.combo && (g.comboT -= dt) <= 0) g.combo = 0;
    if (g.over) return;

    // 出怪節奏：場上少的時候補得快，最後一隻不會讓人乾等
    if (g.tutor) { if (!g.E.length) { g.tutor = false; rec.seen = true; save(); banner('就是這樣'); } return; }
    if (g.wave < 2) {
      g.spawnT -= dt;
      const cap = [6, 10][g.wave] + Math.floor(g.lv / 4) - Math.min(2, rec.lose);
      if (g.left > 0 && g.E.length < cap && (g.spawnT <= 0 || !g.E.length)) {
        const n = Math.min(g.left, g.wave ? 4 : 3);
        for (let i = 0; i < n; i++) spawn(Math.random() < 0.45 ? 'drift' : Math.random() < (g.wave || g.lv > 2 ? 0.55 : 1) ? 'dart' : 'spit');
        g.left -= n; g.spawnT = g.wave ? 1.15 : 1.4;
      }
      if (!g.left && !g.E.length) boon();
    }
  }

  /* ================= 魔王：把牌吞進肚子裡的夢魘 ================= */
  function bossIn() {
    const hp = Math.round(((g.c.major ? 22 : 15 + g.c.rank * 0.5) + g.heat * 2) * (1 - 0.15 * Math.min(2, rec.lose)));
    g.wave = 2; g.boss = { x: W / 2, y: 190, r: 54, hp, max: hp, born: 1.3, t: 1.6, n: 0, hit: 0, mode: 0 };
    banner(`吞下「${g.c.zh}」的夢魘`, '把牌撞出來'); au.osc(70, 1.4, 0.4, 'sawtooth', 40);
    if (!still()) g.trauma = 0.8;
  }
  function bossStep(b, dt, rad) {
    const S = g.S; b.hit -= dt;
    if (b.born > 0) { b.born -= dt; return; }
    if (b.dead) return;
    const rage = b.hp < b.max / 2;
    b.t -= dt;
    if (b.mode === 1) { if (b.t > 0.25) { const d = Math.hypot(S.x - b.x, S.y - b.y) || 1; b.ax = (S.x - b.x) / d; b.ay = (S.y - b.y) / d; } if (b.t <= 0) { b.mode = 2; b.t = 0.5; au.nz(0.4, 300, 1500, 0.3); } }
    else if (b.mode === 2) { b.x = clamp(b.x + b.ax * 620 * dt, 60, W - 60); b.y = clamp(b.y + b.ay * 620 * dt, 130, H - 110); if (b.t <= 0) { b.mode = 0; b.t = 1.4; } }
    else {
      b.x += (W / 2 + Math.sin(g.t * 0.9) * W * 0.27 - b.x) * dt * 1.3; b.y += (H * 0.3 + Math.sin(g.t * 1.3) * 40 - b.y) * dt * 1.3;
      if (b.t <= 0) {
        const k = b.n++ % 3;
        if (k === 0) { const n = rage ? 14 : 9, o = R(0, 1); for (let i = 0; i < n; i++) { const a = o + (i / n) * TAU; g.O.push({ x: b.x, y: b.y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, r: 9 }); } au.osc(330, 0.3, 0.15, 'square', 110); b.t = rage ? 1.5 : 2; }
        else if (k === 1) { b.mode = 1; b.t = 0.95; }
        else { for (let i = 0; i < (rage ? 4 : 3); i++) spawn('drift'); b.t = rage ? 1.6 : 2.2; }
      }
    }
    const d = Math.hypot(S.x - b.x, S.y - b.y);
    if (d < b.r + rad * 0.8) {
      if (S.dash > 0 && !S.bossHit) {
        S.bossHit = true; feel(2, (S.x + b.x) / 2, (S.y + b.y) / 2, S.fever > 0 ? '255,215,120' : '170,225,255'); g.flash = 0.25;
        const a = Math.atan2(S.y - b.y, S.x - b.x); S.dx = Math.cos(a); S.dy = Math.sin(a); S.dash = Math.max(0.1, S.dash * 0.5); b.x -= S.dx * 16; b.y -= S.dy * 16;
        S.en = Math.min(S.maxEn, S.en + 0.7); hurtBoss(S.fever > 0 ? 3 : 1, S.fever > 0 ? '255,215,120' : '170,225,255', b.x, b.y);
      } else if (S.dash <= 0) hurtShark(b.x, b.y);
    }
  }

  /* ================= 祝福：每波之後三選一 ================= */
  const BOONS = [
    ...Object.keys(DIVE_POWER).map((k) => ({ rgb: DIVE_POWER[k].rgb, name: () => `${DIVE_POWER[k].zh} ${g.pw[k] + 1}`, line: DIVE_POWER[k].line, ok: () => g.pw[k] < 4, go: () => { g.pw[k]++; if (k === 'earth') { g.S.max++; g.S.hp++; } } })),
    { rgb: '255,130,160', name: () => '抱抱', line: '回復兩顆心', ok: () => g.S.hp < g.S.max, go: () => (g.S.hp = Math.min(g.S.max, g.S.hp + 2)) },
    { rgb: '170,225,255', name: () => '大口深呼吸', line: '衝刺多一格', ok: () => g.S.maxEn < 5, go: () => { g.S.maxEn++; g.S.en = g.S.maxEn; } },
    { rgb: '255,215,120', name: () => '勇氣', line: '覺醒立刻集滿一半', ok: () => g.S.ult < 0.6, go: () => (g.S.ult += 0.5) },
  ];
  let offer = [];
  function boon() {
    g.paused = true; g.aim = null; au.muffle(true); g.O = [];
    offer = shuffled(BOONS.filter((b) => b.ok())).slice(0, 3);
    panel.className = 'dv-boon'; panel.hidden = false;
    panel.innerHTML = `<h2>選一個祝福</h2><div class="dv-boons">${offer.map((b, i) => `<button data-boon="${i}" style="--rgb:${b.rgb};animation-delay:${i * 0.08}s"><i></i><b>${b.name()}</b><small>${b.line}</small></button>`).join('')}</div>`;
    au.osc(au.note(9), 0.5, 0.1, 'triangle');
  }
  function takeBoon(i) {
    offer[i].go(); panel.hidden = true; g.paused = false; au.muffle(false); last = performance.now();
    au.osc(au.note(12), 0.6, 0.14, 'triangle'); feel(1, g.S.x, g.S.y, offer[i].rgb); g.S.inv = 1; g.S.en = g.S.maxEn;
    if (g.wave === 0) { g.wave = 1; g.left = DIVE.waves[1] + Math.round(g.lv); g.spawnT = 0.6; banner('第二波'); } else bossIn();
  }

  /* ================= 結束 ================= */
  function end(win) {
    const run = g, S = g.S;
    g.over = 1; g.aim = null; g.slow = win ? 1.6 : 1.1; g.O = [];
    if (win) {
      const b = g.boss; feel(2, b.x, b.y, '255,235,180'); g.stop = 0.28; g.flash = still() ? 0 : 1; g.flashRgb = '255,255,255';
      for (let i = 0; i < 5; i++) ring(b.x, b.y, 130 + i * 120, i % 2 ? '255,255,255' : DIVE_POWER[g.c.element].rgb, 0.7 + i * 0.16);
      sparks(b.x, b.y, 120, 720, '255,225,150'); g.E.forEach((e) => sparks(e.x, e.y, 10, 260, '150,110,255')); g.E = [];
      au.osc(60, 1.4, 0.6, 'sine', 24); au.nz(1.2, 3000, 120, 0.5); [0, 2, 4, 7, 9].forEach((n, i) => au.osc(au.note(n + 7), 1.5, 0.12, 'triangle', undefined, sound.unlock().currentTime + 0.25 + i * 0.1));
      look('happy', 9); speak('我們做到了！', 3);
    } else { look('sad', 9); speak('嗚……再、再一次好不好', 3); }
    au.muffle(!win);
    setTimeout(() => { if (g === run && state.diving) result(win); }, win ? 2100 : 1300);
  }
  function result(win) {
    au.stop(); au.muffle(false); ultBtn.hidden = true;
    const c = g.c, old = rec.best[c.file], bonus = win ? (g.S.hp * 1500) + (g.p.reversed ? 3000 : 0) : 0, score = Math.round(g.score + bonus);
    const rank = !win ? '' : g.hits === 0 ? 'S' : g.hits <= 2 ? 'A' : 'B', best = !old || score > old.score;
    if (win) { rec.lose = 0; rec.best[c.file] = { score: best ? score : old.score, rank: old && 'SAB'.indexOf(old.rank) < 'SAB'.indexOf(rank) ? old.rank : rank, wins: g.heat + 1 }; } else rec.lose++;
    save(); g.paused = true;
    const lit = Object.keys(rec.best).length, b = g.boss;
    panel.className = `dv-result ${win ? 'win' : 'lose'}`; panel.hidden = false;
    panel.innerHTML = win
      ? `<div class="dv-card" style="--rgb:${DIVE_POWER[c.element].rgb}"><img src="${full(c)}" alt=""></div><h2>${old ? c.zh : `點亮「${c.zh}」`}<em>${rank}</em></h2>
        <strong>${score.toLocaleString()}</strong><p>${best && old ? '新紀錄！' : ''}最高連擊 ${g.maxCombo} · ${g.hits ? `被撞到 ${g.hits} 次` : '毫髮無傷'} · 星圖 ${lit}/78</p>`
      : `<div class="dv-sad">${petArt('shark', pet.data.stage, 'sad')}</div><h2>牠躲進毯子裡了</h2><p>${b ? `夢魘只剩 ${Math.max(1, Math.round((b.hp / b.max) * 100))}% 了` : `最高連擊 ${g.maxCombo}`}</p>`;
    panel.innerHTML += `<button class="primary" data-again>${win ? `挑戰夢魘 ${g.heat + 2} 級` : '再闖一次'}</button><button class="dv-text" data-close>回去</button>`;
    if (win) pet.earn('dive');
  }
  function close() {
    cancelAnimationFrame(raf); au.stop(); au.muffle(false); g = null;
    state.diving = false; root.hidden = true; panel.innerHTML = '';
    cv.width = cv.height = 1; bg = dark = null; // 把記憶體還給手機
    if (state.screen === 'pet') pet.open();
  }

  /* ================= 畫面 ================= */
  function blob(img, x, y, s, a = 1) { ctx.globalAlpha = a; ctx.drawImage(img, x - s / 2, y - s / 2, s, s); }
  function draw(now) {
    const S = g.S, el = DIVE_POWER[g.c.element], sh = still() ? 0 : g.trauma * g.trauma;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const z = g.zoom + g.pulse * 0.02, fx0 = W / 2 + (S.x - W / 2) * 0.35, fy0 = H / 2 + (S.y - H / 2) * 0.35;
    ctx.translate(fx0 + Math.sin(now * 51) * sh * 17, fy0 + Math.sin(now * 69) * sh * 14); ctx.rotate(Math.sin(now * 33) * sh * 0.035); ctx.scale(z, z); ctx.translate(-fx0, -fy0);
    const px = (W / 2 - S.x) * 0.05, py = (H / 2 - S.y) * 0.05;
    ctx.drawImage(bg, px - W * 0.08, py - H * 0.08, W * 1.16, H * 1.16);

    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) { // 從海面照下來的光
      const a = Math.sin(now * 0.23 + i * 1.7) * 0.25 + (i - 2.5) * 0.2, x0 = W / 2 + (i - 2.5) * 34;
      ctx.fillStyle = `rgba(${el.rgb},${(0.035 + 0.02 * Math.sin(now + i) + g.pulse * 0.03) * (g.p.reversed ? 0.4 : 1)})`;
      ctx.beginPath(); ctx.moveTo(x0 - 12, -30); ctx.lineTo(x0 + 12, -30); ctx.lineTo(x0 + Math.sin(a) * H + 90, H + 30); ctx.lineTo(x0 + Math.sin(a) * H - 90, H + 30); ctx.fill();
    }
    for (const m of motes) { m.y -= m.z * 0.5 * g.scale; if (m.y < -10) { m.y = H + 10; m.x = R(0, W); } blob(GLOW[g.c.element], m.x + px * m.z * 5, m.y, m.s, 0.28 * m.z); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;

    // 預警線
    for (const e of [...g.E, g.boss]) if (e && e.mode === 1 && e.ax != null) {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(now * 30); ctx.strokeStyle = '#ff5a82'; ctx.lineWidth = e === g.boss ? 26 : 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + e.ax * 310, e.y + e.ay * 310); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const e of g.E) {
      if (e.born > 0) { ctx.globalAlpha = 0.8; ctx.strokeStyle = '#c9a8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, 10 + e.born * 60, 0, TAU); ctx.stroke(); blob(GLOW.bad, e.x, e.y, 40 * (1 - e.born), 0.7); continue; }
      const w = Math.sin(now * 6 + e.seed) * 0.08, k = e.mode === 1 ? 1.2 : 1, s = e.r * 3.6 * k;
      ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1 + w, 1 - w); ctx.globalAlpha = 1; ctx.drawImage(inks[e.kind], -s / 2, -s / 2, s, s);
      if (e.hit > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(GLOW.gold, -s / 2, -s / 2, s, s); } ctx.restore();
    }
    if (g.boss && !g.boss.dead) drawBoss(g.boss, now);
    if (g.boss?.dead) { const b = g.boss, h = 150; ctx.save(); ctx.translate(b.x, b.y); blob(GLOW.gold, 0, 0, 420, 0.8); ctx.globalAlpha = 1; if (g.thumb.naturalWidth) ctx.drawImage(g.thumb, -h * 0.29, -h / 2, h * 0.58, h); ctx.restore(); }

    // 逆位的暗潮：只留下鯊鯊與亮光附近
    if (g.p.reversed && !g.over && S.fever <= 0) {
      const d = dark.getContext('2d'); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, dark.width, dark.height); d.fillStyle = 'rgba(3,1,16,.9)'; d.fillRect(0, 0, dark.width, dark.height); d.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, a = 1) => { d.globalAlpha = a; d.drawImage(GLOW.gold, (x - r) / 4, (y - r) / 4, r / 2, r / 2); d.drawImage(GLOW.gold, (x - r) / 4, (y - r) / 4, r / 2, r / 2); };
      hole(S.x, S.y, 270 + Math.min(g.combo, 12) * 12); g.E.forEach((e) => hole(e.x, e.y, 52, 0.55)); g.F.forEach((f) => hole(f.x, f.y, 90)); g.G.forEach((r) => hole(r.x, r.y, r.r * 1.3)); if (g.boss) hole(g.boss.x, g.boss.y, 170, 0.8);
      ctx.globalAlpha = 1; ctx.drawImage(dark, 0, 0, W, H);
    }

    ctx.globalCompositeOperation = 'lighter';
    for (const o of g.O) { blob(GLOW.bad, o.x, o.y, 46, 1); blob(GLOW.gold, o.x, o.y, 16, 1); }
    for (const t of g.T) blob(GLOW.gold, t.x, t.y, 17, 1);
    for (const f of g.F) {
      if (f.kind === 'water') { blob(GLOW.water, f.x, f.y, 40); blob(GLOW.water, f.x - f.vx * 0.03, f.y - f.vy * 0.03, 26, 0.6); }
      else { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(Math.atan2(f.vy, f.vx)); ctx.globalAlpha = Math.min(1, f.l * 4); ctx.strokeStyle = '#dcd2ff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(-16, 0, 26, -1, 1); ctx.stroke(); ctx.strokeStyle = `rgba(${DIVE_POWER.air.rgb},.5)`; ctx.lineWidth = 13; ctx.stroke(); ctx.restore(); }
    }
    drawShark(now);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of g.P) {
      if (p.soft) { blob(GLOW[p.soft], p.x, p.y, p.s * 5 * (1.3 - p.l * 0.3), p.l); continue; }
      ctx.globalAlpha = Math.min(1, p.l * 1.5); ctx.strokeStyle = `rgb(${p.rgb})`; ctx.lineWidth = p.s * p.l; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke();
    }
    for (const r of g.G) { const k = r.t / r.d, e = 1 - (1 - k) ** 3; ctx.globalAlpha = (1 - k) * 0.9; ctx.strokeStyle = `rgb(${r.rgb})`; ctx.lineWidth = 12 * (1 - k) + 1; ctx.beginPath(); ctx.arc(r.x, r.y, r.r * e, 0, TAU); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
    if (g.aim) drawAim(now);
    ctx.textAlign = 'center';
    for (const n of g.N) { const k = n.t / 0.8, b = 1 + Math.max(0, 0.5 - k * 3); text(n.text, n.x, n.y - k * 46, n.size * b, `rgba(${n.rgb},${1 - k * k})`); }
    hud(now);
  }
  function text(s, x, y, size, color, w = 700) {
    ctx.globalAlpha = 1; ctx.font = `${w} ${size}px "Noto Serif TC", "Songti TC", serif`; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = 'rgba(8,4,30,.75)'; ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
  }
  function drawBoss(b, now) {
    const k = b.born > 0 ? 1 - b.born / 1.3 : 1, hpk = clamp(b.hp / b.max, 0, 1), r = b.r * (0.5 + 0.5 * k) * (b.mode === 1 ? 1.12 : 1);
    ctx.save(); ctx.translate(b.x, b.y); ctx.globalAlpha = k;
    blob(GLOW.bad, 0, 0, r * 5, 0.55 * k); ctx.globalAlpha = k;
    ctx.fillStyle = '#0a0420'; ctx.strokeStyle = b.hit > 0 ? '#fff' : '#ff5a96'; ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) { const a = (i / 72) * TAU, q = r * (1.25 + 0.13 * Math.sin(a * 7 + now * 4) + 0.07 * Math.sin(a * 13 - now * 6)); ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // 肚子裡的牌：血越少越亮
    if (g.thumb.naturalWidth) { const h = r * 1.75, w = h * 0.58; ctx.save(); if (g.p.reversed) ctx.rotate(Math.PI); ctx.rotate(Math.sin(now * 2) * 0.06); ctx.drawImage(g.thumb, -w / 2, -h / 2, w, h); ctx.fillStyle = `rgba(14,4,40,${0.35 + 0.35 * hpk})`; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore(); }
    const ex = (g.S.x - b.x) * 0.03, ey = (g.S.y - b.y) * 0.02;
    for (const s of [-1, 1]) { ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.moveTo(s * r * 0.16, -r * 0.18); ctx.lineTo(s * r * 0.78, -r * 0.56); ctx.quadraticCurveTo(s * r * 0.84, r * 0.12, s * r * 0.36, r * 0.12); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#c21a48'; ctx.beginPath(); ctx.arc(s * r * 0.46 + ex, -r * 0.14 + ey, r * 0.11, 0, TAU); ctx.fill(); }
    if (b.hit > 0) { ctx.globalCompositeOperation = 'lighter'; blob(GLOW.gold, 0, 0, r * 3.4, 0.8); }
    ctx.restore();
  }
  function drawShark(now) {
    const S = g.S, fever = S.fever > 0, img = art[`${fever ? PET_STAGES.length - 1 : pet.data.stage}${S.face}`], size = fever ? 158 : 92;
    if (!img) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const q of S.trail || []) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a + Math.PI / 2); ctx.globalAlpha = q.l * 0.4; ctx.drawImage(img, -size * 0.42, -size * 0.6, size * 0.84, size * 1.2); ctx.restore(); blob(fever ? GLOW.gold : GLOW[g.c.element], q.x, q.y, size * q.l * 1.1, q.l * 0.55); }
    blob(fever ? GLOW.gold : GLOW.water, S.x, S.y, size * (fever ? 2.6 : 1.7), 0.42 + 0.12 * Math.sin(now * 5));
    ctx.globalCompositeOperation = 'source-over';
    if (S.inv > 0 && S.dash <= 0 && !fever && Math.sin(now * 40) > 0.2) return;
    ctx.save(); ctx.translate(S.x, S.y + (S.dash > 0 ? 0 : Math.sin(now * 3) * 4)); ctx.globalAlpha = 1;
    if (S.dash > 0) { ctx.rotate(Math.atan2(S.dy, S.dx) + Math.PI / 2); ctx.scale(0.78, 1.28); }
    else if (g.aim) { ctx.rotate(Math.sin(now * 50) * 0.03); ctx.scale(1.14, 0.86); }
    else { const w = Math.sin(S.sq * 9) * S.sq * 0.25; ctx.rotate(clamp(S.vx * 0.0008, -0.3, 0.3)); ctx.scale(1 + w, 1 - w); }
    ctx.drawImage(img, -size / 2, -size / 2, size, size); ctx.restore();
    if (S.sayT > 0 && !g.aim) { ctx.textAlign = 'center'; const w = Math.min(W - 24, S.say.length * 15 + 26), x = clamp(S.x, w / 2 + 10, W - w / 2 - 10), y = S.y - size * 0.72; ctx.globalAlpha = Math.min(1, S.sayT * 3); ctx.fillStyle = 'rgba(248,242,226,.95)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y - 19, w, 29, 14) : ctx.rect(x - w / 2, y - 19, w, 29); ctx.fill(); ctx.fillStyle = '#2a2146'; ctx.font = '400 14px "Noto Serif TC", serif'; ctx.fillText(S.say, x, y); }
  }
  function drawAim(now) {
    const S = g.S, { dx, dy } = g.aim, d = Math.hypot(dx, dy);
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(6,3,28,.28)'; ctx.fillRect(-60, -60, W + 120, H + 120);
    if (d < 12) return;
    const a = Math.atan2(dy, dx), D = DIVE.dash, len = D.speed * (D.min + (D.max - D.min) * clamp(d / 150, 0, 1)), low = S.en < 1 && S.fever <= 0, col = low ? '255,90,110' : '255,232,170';
    ctx.save(); ctx.translate(S.x, S.y); ctx.rotate(a);
    const gr = ctx.createLinearGradient(30, 0, len, 0); gr.addColorStop(0, `rgba(${col},.75)`); gr.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(34, -5); ctx.lineTo(len, -20); ctx.lineTo(len, 20); ctx.lineTo(34, 5); ctx.fill();
    ctx.strokeStyle = `rgba(${col},.95)`; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const x = 60 + ((i * 60 + now * 260) % 240); ctx.globalAlpha = 1 - (x - 60) / 240; ctx.beginPath(); ctx.moveTo(x - 9, -11); ctx.lineTo(x, 0); ctx.lineTo(x - 9, 11); ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function hud(now) {
    const S = g.S, top = g.top ||= parseFloat(getComputedStyle(panel).getPropertyValue('--sat')) || 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = 'left';
    for (let i = 0; i < S.max; i++) heart(24 + i * 25, 32 + top, i < S.hp ? (S.hp === 1 ? 1 + Math.sin(now * 9) * 0.14 : 1) : 0.9, i < S.hp);
    ctx.textAlign = 'right'; text(Math.round(g.shown).toLocaleString(), W - 62, 40 + top, 22, '#fff3cf');
    // 衝刺格：跟著鯊鯊走，眼睛不用離開牠
    if (S.fever <= 0 && !g.over) for (let i = 0; i < S.maxEn; i++) { const k = clamp(S.en - i, 0, 1), x = S.x + (i - (S.maxEn - 1) / 2) * 15 + (S.low > 0 ? Math.sin(now * 70) * 4 : 0), y = S.y + 56; ctx.globalAlpha = 0.95; ctx.fillStyle = 'rgba(8,4,30,.7)'; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill(); ctx.fillStyle = S.low > 0 ? '#ff6a86' : k >= 1 ? '#8fe9ff' : 'rgba(143,233,255,.45)'; ctx.beginPath(); ctx.arc(x, y, 4.4 * k, 0, TAU); ctx.fill(); }
    // 連擊放左上，不擋住魔王和血條
    if (g.combo > 1) {
      const pop1 = clamp((g.comboT - 2.1) * 2, 0, 0.45), k = clamp(g.comboT / 2.4, 0, 1), y = (g.boss && !g.boss.dead ? 114 : 90) + top;
      ctx.textAlign = 'left';
      text(`${g.combo} 連擊`, 16, y, (24 + Math.min(g.combo, 20) * 0.6) * (1 + pop1), g.combo >= 16 ? '#ff9a5c' : g.combo >= 8 ? '#ffd76e' : '#e9f6ff');
      ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.fillRect(16, y + 9, 90 * k, 3);
    }
    ctx.textAlign = 'center';
    if (g.boss && !g.boss.dead) { const w = W * 0.62; ctx.fillStyle = 'rgba(8,4,30,.7)'; ctx.fillRect(W / 2 - w / 2 - 2, 56 + top, w + 4, 9); ctx.fillStyle = '#ff5a96'; ctx.fillRect(W / 2 - w / 2, 58 + top, w * clamp(g.boss.hp / g.boss.max, 0, 1), 5); }
    if (g.banner) { const t = g.banner.t, k = Math.min(1, t * 6), a = t > 1.1 ? 1 - (t - 1.1) / 0.4 : 1; const s = Math.min(46, (W - 40) / g.banner.text.length); ctx.save(); ctx.globalAlpha = a; text(g.banner.text, W / 2, H * 0.42, s * (2 - k), `rgba(255,243,207,${a})`); if (g.banner.sub) text(g.banner.sub, W / 2, H * 0.42 + 34, 18, `rgba(255,200,150,${a})`); ctx.restore(); }
    if (g.tutor && !g.aim) { const k = (now * 0.7) % 1; text('按住，拖向夢魘，放開', W / 2, H * 0.84, 20, '#fff3cf'); blob(GLOW.gold, S.x, S.y - k * 170, 54, 1 - k); }
    if (g.flash > 0) { ctx.globalAlpha = g.flash; ctx.fillStyle = `rgba(${g.flashRgb},.8)`; ctx.fillRect(0, 0, W, H); }
    if (S.hp === 1 && !g.over) { const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.62); v.addColorStop(0, 'rgba(255,40,80,0)'); v.addColorStop(1, `rgba(255,40,80,${0.26 + 0.1 * Math.sin(now * 6)})`); ctx.globalAlpha = 1; ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); }
    ctx.globalAlpha = 1;
  }
  function heart(x, y, k, on) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-16, -3, -8, -13, 0, -5); ctx.bezierCurveTo(8, -13, 16, -3, 0, 8);
    ctx.fillStyle = on ? '#ff5f86' : 'rgba(10,5,34,.6)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = on ? '#ffd0dc' : 'rgba(255,255,255,.35)'; ctx.stroke(); ctx.restore();
  }

  /* ================= 操作 ================= */
  function release() {
    const a = g?.aim; if (!a) return;
    g.aim = null; au.muffle(false);
    const d = Math.hypot(a.dx, a.dy);
    if (d >= 12) dash(a.dx, a.dy, d / 150);
    else dash(a.x - g.S.x, a.y - g.S.y, (Math.hypot(a.x - g.S.x, a.y - g.S.y) / DIVE.dash.speed - DIVE.dash.min) / (DIVE.dash.max - DIVE.dash.min) + 0.15); // 點一下：衝到那裡
  }
  cv.addEventListener('pointerdown', (e) => { if (!g || g.paused || g.over || g.aim) return; e.preventDefault(); cv.setPointerCapture?.(e.pointerId); g.aim = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: 0 }; au.muffle(true); });
  cv.addEventListener('pointermove', (e) => { const a = g?.aim; if (a && a.id === e.pointerId) { a.dx = e.clientX - a.x; a.dy = e.clientY - a.y; } });
  cv.addEventListener('pointerup', (e) => { if (g?.aim?.id === e.pointerId) release(); });
  cv.addEventListener('pointercancel', () => { if (g) { g.aim = null; au.muffle(false); } });
  ultBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); ult(); });
  ultBtn.addEventListener('click', (e) => { if (!e.detail) ult(); }); // 鍵盤操作
  $('#diveClose').addEventListener('click', close);
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if ('close' in b.dataset) return close();
    if (b.dataset.at) { setup.at = +b.dataset.at; return intro(); }
    if ('go' in b.dataset) { b.disabled = true; return enter(); }
    if (b.dataset.boon) return takeBoon(+b.dataset.boon);
    if ('again' in b.dataset) start(setup.picks[setup.at]);
    if (b.dataset.play) { mapEl.hidden = true; open([{ card: CARD[b.dataset.play], reversed: rec.open.find((o) => o.f === b.dataset.play)?.r || false }]); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { au.stop(); if (g) g.aim = null; } else if (g && !g.paused) au.play(); });
  addEventListener('resize', () => { if (!g) return; const ow = W, oh = H; fit(); g.S.x *= W / ow; g.S.y *= H / oh; g.E.forEach((e) => { e.x *= W / ow; e.y *= H / oh; }); });

  /* ================= 星圖：78 張牌 ================= */
  const mapEl = $('#diveMap');
  function map() {
    const lit = Object.keys(rec.best).length;
    mapEl.hidden = false;
    mapEl.innerHTML = `<button class="dv-text" data-x>← 回去</button><h2>星圖</h2><p>點亮 ${lit}/78。抽到的牌才能闖，點亮後隨時可以再玩。</p><div>${CARDS.map((c) => { const o = rec.open.some((q) => q.f === c.file), b = rec.best[c.file]; return `<button data-play="${c.file}" class="${b ? 'lit' : o ? 'open' : ''}" ${o ? '' : 'disabled'} aria-label="${c.zh}">${o ? `<img loading="lazy" src="${thumb(c)}" alt="">` : ''}<span>${b ? b.rank : o ? '可以闖' : ''}</span><small>${c.zh}</small></button>`; }).join('')}</div>`;
  }
  mapEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if ('x' in b.dataset) mapEl.hidden = true; else if (b.dataset.play) { mapEl.hidden = true; open([{ card: CARD[b.dataset.play], reversed: rec.open.find((o) => o.f === b.dataset.play).r }]); } });

  // 每天只有「每日一牌」和「第一次占卜」會開新關卡，免得為了玩而一直重抽
  function unlock(r, list) {
    if (r.spread === 'quick') return false;
    const day = dayKey(r.t), same = list.filter((h) => dayKey(h.t) === day && h.spread !== 'quick' && (h.spread === 'one') === (r.spread === 'one'));
    if (same.length > 1) return false;
    r.picks.forEach((p) => { rec.open = rec.open.filter((o) => o.f !== p.card.file); rec.open.push({ f: p.card.file, r: p.reversed }); });
    save(); return true;
  }
  return {
    open, map, close, unlock,
    today() { const d = todayDaily(); return d && [{ card: CARD[d.picks[0].file], reversed: d.picks[0].reversed }]; },
    lit: () => Object.keys(rec.best).length,
    all() { CARDS.forEach((c) => { if (!rec.open.some((o) => o.f === c.file)) rec.open.push({ f: c.file, r: Math.random() < 0.5 }); }); save(); },
    get game() { return g; },
  };
})();
