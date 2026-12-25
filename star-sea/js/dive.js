'use strict';

// 牌中冒險：替現在的煩惱取名字，它就是魔王；選這張牌給的一種面對方式看清它，再帶走一件今天做得到的事。
// 元素＝能力、數字＝難度、逆位＝暗潮。輸贏不影響解牌，不玩也可以直接選一個約定。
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
  let ctx, W, H, dpr, raf = 0, last = 0, g = null, setup = null, bg, dark, art = {}, inks = {}, ready = null, motes = [];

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
  // 先縮到剛好的大小再畫，手機才順
  async function bake(src, max) {
    const img = await loadImg(src);
    if (!img) return canvas(1, 1);
    const k = max / Math.max(img.width, img.height), c = canvas(Math.round(img.width * k), Math.round(img.height * k)), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  async function loadArt(stage) {
    const top = PET_STAGES.length - 1, who = pet.data.char, body = (s, m) => petSrc(who, s, m);
    const jobs = [stage, top].flatMap((s) => ['normal', 'happy', 'sad'].map((m) => [art, `${s}${m}`, body(s, m), 420]));
    jobs.push([art, 'dash', petDash(who, stage), 420], [art, 'dashTop', petDash(who, top), 480]);
    if (!calm.matches) [...new Set([stage, top].flatMap((q) => [body(q), body(q, 'happy'), body(q, 'sad'), petDash(who, q), petBlink(who, q)].filter(Boolean)))].forEach((s) => rig.load(s)); // 會動的版本
    ['drift', 'dart', 'spit'].forEach((k) => jobs.push([inks, k, `pets/foe-${k}.webp`, 220]));
    await Promise.all(jobs.map(async ([to, key, src, max]) => { if (to[key]?.src !== src) { to[key] = await bake(src, max); to[key].src = src; } }));
  }
  // 這張牌的魔王；選牌時就先載
  async function loadBoss(p) {
    const src = bossSrc(bossKey(p));
    if (!calm.matches) rig.load(src);
    if (!inks[src]) { const c = await bake(src, 640); if (c.width > 1) inks[src] = c; }
  }
  // 以中心點、指定高度畫圖
  const put = (img, h, w = (h * img.width) / img.height) => ctx.drawImage(img, -w / 2, -h / 2, w, h);
  function glow(rgb) {
    const c = canvas(64, 64), x = c.getContext('2d'), f = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, '#fff'); f.addColorStop(0.2, `rgba(${rgb},.9)`); f.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = f; x.fillRect(0, 0, 64, 64);
    return c;
  }
  const GLOW = Object.fromEntries([...Object.entries(DIVE_POWER).map(([k, v]) => [k, glow(v.rgb)]), ['bad', glow('255,60,120')], ['gold', glow('255,215,120')]]);
  // 用縮小再放大做出柔焦背景（不用 filter，舊 iPhone 也能跑）
  function bakeBg(img, el, rev) {
    // 只取牌的畫面（不要邊框和牌名），遠處保持柔焦，四周壓暗
    const s = canvas(150, 250), x = s.getContext('2d');
    x.imageSmoothingQuality = 'high';
    if (img) x.drawImage(img, img.naturalWidth * 0.12, img.naturalHeight * 0.1, img.naturalWidth * 0.76, img.naturalHeight * 0.76, 0, 0, 150, 250);
    bg = canvas(Math.ceil(W / 2), Math.ceil(H / 2));
    const b = bg.getContext('2d'), bw = bg.width, bh = bg.height, k = Math.max(bw / 150, bh / 250);
    b.imageSmoothingQuality = 'high'; b.translate(bw / 2, bh / 2);
    if (rev) b.rotate(Math.PI);
    for (const [ox, oy, a] of [[0, 0, 1], [6, 2, 0.5], [-6, -2, 0.34], [2, 7, 0.25], [-2, -7, 0.2], [8, -6, 0.17], [-8, 6, 0.14]]) { b.globalAlpha = a; b.drawImage(s, -75 * k + ox, -125 * k + oy, 150 * k, 250 * k); }
    b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1;
    b.fillStyle = 'rgba(7,5,32,.68)'; b.fillRect(0, 0, bw, bh);
    const v = b.createRadialGradient(bw / 2, bh * 0.42, 20, bw / 2, bh * 0.45, bh * 0.66);
    v.addColorStop(0, `rgba(${DIVE_POWER[el].rgb},.2)`); v.addColorStop(0.45, 'rgba(6,4,30,.25)'); v.addColorStop(1, 'rgba(3,2,16,.95)');
    b.fillStyle = v; b.fillRect(0, 0, bw, bh);
    clash.scene(W, DIVE_POWER[el].rgb);
  }
  function fit() {
    W = VW(); H = VH(); dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr;
    ctx = cv.getContext('2d', { alpha: false });
    dark = canvas(Math.ceil(W / 4), Math.ceil(H / 4));
    motes = Array.from({ length: 46 }, () => ({ x: R(0, W), y: R(0, H), z: R(0.3, 1), s: R(4, 14) }));
  }

  const clash = makeClash({
    R, canvas, au, blob, GLOW, text: (...a) => text(...a), feel: (...a) => feel(...a), sparks: (...a) => sparks(...a), ring: (...a) => ring(...a), banner: (...a) => banner(...a),
    spawn: (...a) => spawn(...a), hurtShark: (...a) => hurtShark(...a), hurtBoss: (...a) => hurtBoss(...a), still: () => calm.matches,
    get g() { return g; }, get W() { return W; }, get H() { return H; }, get ctx() { return ctx; }, get setup() { return setup; }, get eco() { return eco; },
  });

  const light = makeGift({ R, au, blob, GLOW, clash, still: () => calm.matches, ring: (...a) => ring(...a), sparks: (...a) => sparks(...a), feel: (...a) => feel(...a),
    get g() { return g; }, get W() { return W; }, get H() { return H; }, get ctx() { return ctx; }, get eco() { return eco; } });

  /* ================= 進場：選要闖的牌 ================= */
  async function open(picks, from = {}) {
    const p0 = pet.data;
    if (!p0 || state.diving) return p0 ? undefined : pet.open();
    state.diving = true;
    root.hidden = false; ultBtn.hidden = true;
    fit();
    const main = Math.max(0, picks.findIndex((p) => p.card.major));
    setup = { picks, at: main, topic: from.topic || 'general', id: from.id, worry: '', way: null, question: from.question || '', fast: from.fast };
    ready = loadArt(p0.stage); // 先顯示煩惱，圖在背後載入
    intro();
  }
  // 從守護者房間再看一次怎麼做
  function recall(v) {
    if (!v || state.diving) return;
    state.diving = true; root.hidden = false; ultBtn.hidden = true;
    ctx = ctx || cv.getContext('2d'); g = null;
    panel.className = 'dv-how'; panel.hidden = false;
    panel.innerHTML = `<h2>${v.name}<small>${CARD[v.file].zh}給你的建議</small></h2><div class="dv-vow" style="--rgb:${DIVE_POWER[v.el].rgb}"><small>${v.when || '今天'}，</small><b>${phrase(v.act)}</b></div>${howTo(v.how)}<button class="primary" data-close>好</button>`;
    panel.scrollTop = 0;
  }
  function powers() {
    const n = { fire: 0, water: 0, air: 0, earth: 0 };
    setup.picks.forEach((p) => n[p.card.element]++);
    Object.keys(n).forEach((k) => (n[k] = Math.min(n[k], 3)));
    return n;
  }
  // 取過的名字：n 是見過幾天。同一天再見不重複算；只存在這台裝置，清除紀錄時一起刪
  const isOwn = (w) => !Object.values(WORRIES).flat().includes(w);
  const myNames = () => Object.entries(rec.names || {}).filter(([w]) => isOwn(w)).sort((a, b) => b[1].t - a[1].t).slice(0, 2).map(([w]) => w);
  function nameIt() {
    const w = setup.worry, now = Date.now();
    if (!w || gentle.risky(w)) return;
    const old = {}.hasOwnProperty.call(rec.names ||= {}, w) ? rec.names[w] : { n: 0, t: 0 };
    rec.names[w] = { n: old.n + (dayKey(old.t) !== dayKey(now) ? 1 : 0), t: now };
    rec.names = Object.fromEntries(Object.entries(rec.names).sort((a, b) => b[1].t - a[1].t).slice(0, 60));
    save();
  }
  const metLine = () => { const n = rec.names?.[setup.worry]?.n || 0; return n > 1 ? `第 ${n} 次想起這件事` : ''; };
  function intro() {
    cancelAnimationFrame(raf); g = null; au.stop();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#07061a'; ctx.fillRect(0, 0, cv.width, cv.height);
    const p = setup.picks[setup.at], c = p.card, gift = isGift(p);
    panel.className = 'dv-intro'; panel.hidden = false;
    if (gift) setup.worry = ''; else loadBoss(p);
    setup.way = null;
    const list = [...new Set([...myNames(), ...(WORRIES[setup.topic] || WORRIES.general)])].slice(0, 4), own = list.includes(setup.worry) ? '' : setup.worry;
    panel.innerHTML = `<div class="dv-card${p.reversed ? ' rev' : ''}" style="--rgb:${DIVE_POWER[c.element].rgb}"><img src="${full(c)}" alt=""></div>
      <h2>${c.zh}<small>${p.reversed ? '逆位' : '正位'}・${kwOf(p)}</small></h2>
      ${setup.picks.length > 1 ? `<div class="dv-picks">${setup.picks.map((q, i) => `<button data-at="${i}" class="${i === setup.at ? 'on' : ''}" aria-label="${q.card.zh}"><img src="${thumb(q.card)}" alt=""></button>`).join('')}</div>` : ''}
      ${gift ? `<p>這張牌醒著。<br>游過去，把它的光收下來。</p>` : `<p>${setup.question ? `你問了「${esc(setup.question)}」。<br>看看這張牌建議你怎麼做。` : '夢魘罩住了這張牌的光，一起把它撥開。<br>最近最讓你掛心的是什麼？<small>不選也可以</small>'}</p>`}
      ${setup.question || gift ? '' : `<div class="dv-worry"><input maxlength="8" placeholder="或自己寫，像「明天的報告」" aria-label="掛心的事" value="${esc(own)}">${list.map((w) => `<button data-worry="${esc(w)}" class="${w === setup.worry ? 'on' : ''}">${esc(w)}</button>`).join('')}</div>`}
      <button class="primary" data-go>開始<small>小遊戲，和${esc(pet.data.name)}一起</small></button><button class="dv-text" data-skip>不玩，直接看可以怎麼做</button>`;
  }
  async function enter() {
    au.init();
    const p = setup.picks[setup.at], c = p.card, box = panel.querySelector('.dv-card');
    au.nz(0.9, 200, 1400, 0.12); au.osc(au.note(4), 0.9, 0.08, 'sine', au.note(9));
    panel.classList.add('going');
    const img = box.querySelector('img');
    bakeBg(img.naturalWidth ? img : await loadImg(thumb(c)), c.element, p.reversed);
    const b = box.getBoundingClientRect(), k = Math.max(W / b.width, H / b.height) * 1.5;
    await box.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.55 }, { transform: `translate(${W / 2 - b.left - b.width / 2}px,${H / 2 - b.top - b.height / 2}px) scale(${k})`, opacity: 0 }],
      { duration: calm.matches ? 200 : 1000, easing: 'cubic-bezier(.5,0,.4,1)', fill: 'forwards' }).finished.catch(() => {});
    if (state.diving) start(p);
  }

  async function start(p) {
    const gift = isGift(p) && !setup.fast;
    await Promise.all([ready, gift || loadBoss(p)]);
    if (!state.diving || (g && !g.over)) return; // 等圖時關掉了，或連點兩次
    const c = p.card, pw = powers(), heat = rec.best[c.file]?.wins || 0, lv = (c.major ? 5 : c.rank * 0.4) + Math.min(heat, 9) * 1.5;
    const hp = 3 + (pw.earth ? 1 : 0);
    g = {
      p, c, pw, lv, heat, worry: setup.worry || WORRY_NONE, t: 0, wave: 0, left: setup.fast ? 0 : DIVE.waves[0] + Math.round(lv), spawnT: 0.4, score: 0, shown: 0, combo: 0, maxCombo: 0, comboT: 0, hits: 0, kills: 0, dashes: 0,
      scale: 1, stop: 0, slow: 0, trauma: 0, zoom: 1, flash: 0, flashRgb: '255,255,255', pulse: 0, over: 0, banner: null, gift: gift ? light.start() : null, tutor: !rec.seen && !gift, aim: null, paused: false, boss: null,
      E: [], O: [], F: [], P: [], G: [], N: [], B: [], T: [], Z: [], Q: [], X: [], help: null, overT: 0,
      S: { x: W / 2, y: H * 0.66, vx: 0, vy: 0, dash: 0, dx: 0, dy: -1, ang: 0, r: 24, hp, max: hp, inv: 1.2, en: DIVE.dash.energy, maxEn: DIVE.dash.energy, ult: 0, fever: 0, sq: 0, face: 'normal', faceT: 0, say: '', sayT: 0, low: 0 },
    };
    g.thumb = new Image(); g.thumb.src = thumb(c);
    panel.hidden = true; ultBtn.hidden = false; ultBtn.classList.remove('ready');
    ultBtn.style.setProperty('--rgb', DIVE_POWER[c.element].rgb);
    g.flash = 1;
    if (gift) banner('拾光', `${c.zh}把光分給你`);
    else if (g.tutor && !setup.fast) { spawn('drift', W / 2, H * 0.32, true); g.left--; } else banner(`「${g.worry}」`, metLine());
    setup.way = null;
    speak(gift ? '「有光。我們過去。」' : pet.info().dive.in, 3);
    au.play();
    last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }

  /* ================= 手感 ================= */
  const still = () => calm.matches;
  function feel(tier, x, y, rgb = '255,220,140') {
    const t = [{ tr: 0.14, st: 0, n: 5 }, { tr: 0.3, st: 0.045, n: 13 }, { tr: 0.8, st: 0.12, n: 40 }][tier];
    if (!still()) g.trauma = Math.min(1, g.trauma + t.tr);
    if (g.stop <= 0) g.stop = t.st;
    sparks(x, y, t.n, 160 + tier * 190, rgb); clash.hit(tier, x, y, rgb);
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
  const banner = (text, sub = '', low = 0) => (g.banner = { text, sub, t: 0, low });
  const speak = (s, t = 1.8) => { g.S.say = s; g.S.sayT = t; };
  const look = (f, t) => { g.S.face = f; g.S.faceT = t; };

  /* ================= 敵人 ================= */
  function spawn(kind, x, y, dummy = false) {
    if (x == null) {
      const side = Math.floor(R(0, 4)), m = 34;
      [x, y] = side === 0 ? [R(m, W - m), 96] : side === 1 ? [m, R(100, H * 0.7)] : side === 2 ? [W - m, R(100, H * 0.7)] : [R(m, W - m), H * 0.8];
      if (Math.hypot(x - g.S.x, y - g.S.y) < 130) { x = W - x; y = 96 + (H * 0.8 - y); }
    }
    g.E.push({ kind, x, y, vx: 0, vy: 0, r: kind === 'spit' ? 25 : 21, hp: kind === 'spit' ? 2 : 1, born: 0.55, t: R(0.6, 1.8), mode: 0, dummy, word: kind === 'drift' && Math.random() < 0.7 ? WHISPERS[Math.floor(R(0, WHISPERS.length))] : '', seed: R(0, 9), hit: 0 });
  }
  function hurtEnemy(e, dmg, rgb, how) {
    if (e.dead || e.born > 0) return false;
    e.hp -= dmg; e.hit = 0.12;
    if (e.hp > 0) { if (how === 'dash') feel(1, e.x, e.y, rgb); return false; }
    e.dead = true; g.kills++; g.combo++; g.comboT = 2.4; g.maxCombo = Math.max(g.maxCombo, g.combo);
    if (e.word) g.X.push({ k: 'word', x: clamp(e.x, 70, W - 70), y: e.y - 34, text: WHISPER_BACK[e.word], t: 0, d: 1.5 });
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
    if (g.combo === 8) { look('happy', 1.2); }
    return true;
  }
  function hurtShark(x, y) {
    const S = g.S;
    if (S.inv > 0 || S.dash > 0 || S.fever > 0 || g.over) return;
    if (S.guard) { S.guard = 0; S.inv = 1.2; feel(1, S.x, S.y, DIVE_POWER.earth.rgb); return; } // 土的援手替牠擋了一下
    S.hp--; S.inv = 1.5; g.hits++; g.combo = 0; look('sad', 1.4); actor.flinch();
    const a = Math.atan2(S.y - y, S.x - x); S.vx = Math.cos(a) * 420; S.vy = Math.sin(a) * 420;
    feel(2, S.x, S.y, '255,70,100'); au.osc(220, 0.35, 0.3, 'sawtooth', 60); au.nz(0.25, 900, 200, 0.4);
    if (S.hp <= 0) end(false);
  }
  function hurtBoss(dmg, rgb, x, y) {
    const b = g.boss;
    if (!b || b.dead || b.born > 0) return;
    if (b.shield) { b.clang = 0.2; au.osc(1400, 0.16, 0.08, 'triangle', 900); return; } // 要先撞碎封印
    if (b.down > 0) dmg *= g.S.fever > 0 ? 1.5 : 2;
    // 血分三段，每打完一段就封印一次，不會一口氣跳過去
    const floor = (b.max * (2 - b.phase)) / 3, seal = b.phase < 2 && b.hp - dmg <= floor + 0.01;
    b.hp = seal ? floor : b.hp - dmg; b.hit = 0.14; g.combo++; g.comboT = 2.8; g.maxCombo = Math.max(g.maxCombo, g.combo);
    g.score += 150 * dmg * Math.min(g.combo, 20);
    pop(x + R(-24, 24), y - 26, `${Math.round(dmg * 150 * Math.min(g.combo, 20))}`, b.down > 0 ? 26 : 20, b.down > 0 ? '255,214,110' : '255,244,214');
    au.osc(120, 0.2, 0.45, 'square', 40); au.osc(au.note(Math.min(g.combo, 16) + 4), 0.3, 0.14, 'triangle');
    if (g.S.fever <= 0) g.S.ult = Math.min(1, g.S.ult + 0.05);
    if (seal) { b.phase++; b.down = 0; clash.seal(b); } else if (b.hp <= 0) { b.dead = true; end(true); }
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
    S.dx = Math.cos(a); S.dy = Math.sin(a); S.dash = D.min + (D.max - D.min) * clamp(power, 0, 1); S.sq = 1; S.bossHit = false; g.dashes++; if (g.gift && !rec.giftSeen) { rec.giftSeen = true; save(); }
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
    S.ult = 0; S.fever = DIVE.fever; S.hp = Math.min(S.max, S.hp + 1); look('happy', 0.9); g.Z = [];
    banner(rankOf(pet.data.char, PET_STAGES.length - 1)); // 先顯示，若這一擊打倒魔王，最後的字才不會被蓋掉
    feel(2, S.x, S.y, '255,215,120'); g.stop = 0.2; g.slow = 0.5; g.O = [];
    for (let i = 0; i < 4; i++) ring(S.x, S.y, 200 + i * 170, i % 2 ? '255,255,255' : DIVE_POWER[g.c.element].rgb, 0.6 + i * 0.13);
    g.E.forEach((e) => { e.born = 0; hurtEnemy(e, 3, '255,215,120', 'ult'); });
    if (g.boss) hurtBoss(3, '255,215,120', g.boss.x, g.boss.y);
    au.osc(110, 1.2, 0.3, 'sawtooth', 880); [0, 4, 7, 12].forEach((n, i) => au.osc(au.note(10) * 2 ** (n / 12), 1.4, 0.1, 'triangle', undefined, sound.unlock().currentTime + i * 0.06));
    au.nz(1, 300, 6000, 0.35);
  }

  /* ================= 每一格 ================= */
  function loop(now) {
    raf = requestAnimationFrame(loop);
    // 很慢的手機：連續卡頓就改用靜態圖，玩起來順比較重要
    if (live) { slowT = clamp(slowT + (now - last > 34 ? 1 : -2), 0, 120); if (slowT >= 120) { if (eco) liveOff = true; else { eco = true; slowT = 0; } } } // 先收掉大片的光，還是慢才停用會動的身體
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
    motion(S, rt);
    S.sayT -= rt; S.low = Math.max(0, S.low - rt); S.sq = Math.max(0, S.sq - rt * 3);
    if (g.banner && (g.banner.t += rt) > 1.5) g.banner = null;
    if (g.over) { g.overT = (performance.now() - g.overAt) / 1000; if (g.boss?.dead) { const k = 1 - Math.exp(-rt * 3.2); S.x += (W / 2 - S.x) * k; S.y += (H * 0.74 - S.y) * k; S.vx = S.vy = 0; } } // 收尾時游回中間，一起看牌亮起來
    for (const n of g.N) n.t += rt;
    g.N = g.N.filter((n) => n.t < 0.8);
    for (const r of g.G) r.t += rt;
    g.G = g.G.filter((r) => r.t < r.d);
    for (const p of g.P) { p.x += p.vx * rt * 0.9; p.y += p.vy * rt * 0.9; p.vx *= 0.95; p.vy *= 0.95; p.l -= p.d * rt; if (p.tri != null) { p.tri += p.vr * rt; p.vy += 520 * rt; } }
    g.P = g.P.filter((p) => p.l > 0);
    ultBtn.style.setProperty('--k', S.fever > 0 ? S.fever / DIVE.fever : S.ult);
    if (S.ult >= 1 && !rec.ult && !g.paused && !g.over) { rec.ult = true; save(); g.slow = 1.2; banner('按一下「星光」', '右下角的光滿了'); }
    ultBtn.classList.toggle('ready', S.ult >= 1); ultBtn.classList.toggle('on', S.fever > 0);
    if (!dt) return;
    g.t += dt;

    // 鯊鯊
    const D = DIVE.dash, big = S.fever > 0 ? 1.7 : 1, rad = S.r * big;
    S.inv = Math.max(0, S.inv - dt);
    if (S.fever > 0 && (S.fever -= dt) <= 0) { S.inv = 1.2; look('sad', 2); au.osc(500, 0.5, 0.1, 'sine', 180); }
    if (!g.over) S.en = Math.min(S.maxEn, S.en + dt * D.regen);
    if (S.dash > 0) {
      S.dash -= dt;
      S.x += S.dx * D.speed * dt; S.y += S.dy * D.speed * dt;
      g.trailT = (g.trailT || 0) - dt;
      if (g.trailT <= 0) { g.trailT = 0.014; (S.trail ||= []).push({ x: S.x, y: S.y, a: S.th == null ? Math.atan2(S.dy, S.dx) : S.th - Math.PI / 2, l: 1 }); }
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
      if (e.dummy || e.kind === 'seal') { /* 教學用的不會動；封印由魔王帶著轉 */ } else if (e.kind === 'drift') { const v = 78 + g.lv * 6 + g.wave * 14; e.x += (dx / d) * v * dt + Math.cos(g.t * 3 + e.seed) * 22 * dt; e.y += (dy / d) * v * dt; }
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
      else if (e.kind !== 'seal' && near < e.r + rad * 0.62) { if (S.fever > 0) hurtEnemy(e, 3, '255,215,120', 'dash'); else hurtShark(e.x, e.y); }
    }
    g.E = g.E.filter((e) => !e.dead);
    if (g.boss) bossStep(g.boss, dt, rad);
    clash.step(dt, rt, rad);

    // 夢魘的光彈：衝刺可以撞碎
    for (const o of g.O) {
      clash.bullet(o, dt); o.x += o.vx * dt; o.y += o.vy * dt;
      const near = Math.hypot(S.x - o.x, S.y - o.y);
      if (S.dash > 0 && near < o.r + rad + 8) { o.dead = true; g.score += 20; sparks(o.x, o.y, 4, 160, '255,120,170'); S.en = Math.min(S.maxEn, S.en + 0.2); }
      else if (near < o.r + rad * 0.5) { o.dead = true; hurtShark(o.x, o.y); }
      if (o.keep ? o.y > H + 20 || o.x < -60 || o.x > W + 60 : o.x < -20 || o.x > W + 20 || o.y < 40 || o.y > H + 20) o.dead = true;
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
    if (g.gift) { const r = light.step(dt); if (r === 'ways') ways(); else if (r) end(true); return; }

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
      if (!g.left && !g.E.length) { if (g.wave === 0) ways(); else bossIn(); }
    }
  }

  /* ================= 魔王：把牌吞進肚子裡的夢魘 ================= */
  function bossIn() {
    const hp = Math.round(((g.c.major ? 33 : 21 + g.c.rank * 0.5) + g.heat * 2) * (1 - 0.15 * Math.min(2, rec.lose)));
    g.wave = 2;
    // 洞口大小盡量一致，牌才看得清楚；圖太高或太寬時縮一點
    const key = bossKey(g.p), src = bossSrc(key), info = BOSS_INFO[key], img = inks[src] || canvas(1, 1), h = Math.min(76 / info[3], 300, H * 0.42, (W * 0.88 * img.height) / img.width), y = Math.max(H * 0.3, info[1] * h + 102);
    g.boss = { src, img, info, h, home: y, x: W / 2, y, r: 66, hp, max: hp, born: 2.6, b0: 2.6, t: 0.9, n: 0, hit: 0, mode: 0, phase: 0, key }; g.O = [];
    g.S.hp = Math.min(g.S.max, g.S.hp + 1);
    g.banner = null; g.S.sayT = 0; au.osc(70, 1.4, 0.4, 'sawtooth', 40);
    if (!still()) g.trauma = 0.4;
  }
  function bossStep(b, dt, rad) {
    const S = g.S; b.hit -= dt;
    if (b.born > 0) {
      // 牌落下、裂開、魔王衝出來，最後才出字
      const was = 1 - b.born / b.b0; b.born -= dt; const k = 1 - b.born / b.b0;
      if (was < 0.3 && k >= 0.3) { au.nz(0.5, 2600, 400, 0.25); if (!still()) g.trauma = 0.45; }
      if (was < 0.56 && k >= 0.56) { feel(2, b.x, b.y, DIVE_POWER[g.c.element].rgb); clash.shatter(b.x, b.y, 34, '255,226,150'); g.stop = 0.06; au.osc(90, 1.1, 0.5, 'sawtooth', 34); banner(g.c.zh, `「${g.worry}」`, 1); g.banner.t = -0.3; }
      return;
    }
    if (b.dead) return;
    if (b.down > 0) { b.y += (b.home + 16 - b.y) * dt * 3; b.x += (W / 2 - b.x) * dt * 2; } else {
    b.t -= dt;
    if (b.mode === 1) { if (b.t > 0.25) { const d = Math.hypot(S.x - b.x, S.y - b.y) || 1; b.ax = (S.x - b.x) / d; b.ay = (S.y - b.y) / d; } if (b.t <= 0) { b.mode = 2; b.t = 0.5; au.nz(0.4, 300, 1500, 0.3); } }
    else if (b.mode === 2) { b.x = clamp(b.x + b.ax * 620 * dt, 60, W - 60); b.y = clamp(b.y + b.ay * 620 * dt, 130, H - 110); if (b.t <= 0) { b.mode = --b.rush > 0 ? 1 : 0; b.t = b.mode ? 0.6 : 1.3; } }
    else {
      b.x += (W / 2 + Math.sin(g.t * 0.9) * W * 0.17 - b.x) * dt * 1.3; b.y += (b.home + Math.sin(g.t * 1.3) * 30 - b.y) * dt * 1.3;
      if (b.t <= 0) { if (b.shield) { b.t = 2.4; for (let i = 0; i < 6; i++) g.O.push({ k: 'orb', x: b.x, y: b.y, vx: Math.cos(g.t + (i / 6) * TAU) * 130, vy: Math.sin(g.t + (i / 6) * TAU) * 130, r: 8 }); } else clash.attack(b); }
    }
    }
    const d = Math.hypot(S.x - b.x, S.y - b.y);
    if (d < b.r + rad * 0.8) {
      if (S.dash > 0 && !S.bossHit) {
        S.bossHit = true; feel(2, (S.x + b.x) / 2, (S.y + b.y) / 2, S.fever > 0 ? '255,215,120' : '170,225,255'); g.flash = 0.25;
        const a = Math.atan2(S.y - b.y, S.x - b.x); S.dx = Math.cos(a); S.dy = Math.sin(a); S.dash = Math.max(0.1, S.dash * 0.5); b.x -= S.dx * 16; b.y -= S.dy * 16;
        S.en = Math.min(S.maxEn, S.en + 0.7); hurtBoss(S.fever > 0 ? 3 : 1, S.fever > 0 ? '255,215,120' : '170,225,255', b.x, b.y);
      } else if (S.dash <= 0 && !(b.down > 0)) hurtShark(b.x, b.y);
    }
  }

  /* ================= 這張牌給的三種面對方式 ================= */
  // 冒險中選：變成招式；不玩遊戲直接選：馬上帶走約定
  let offer = [];
  function ways() {
    const p = setup.picks[setup.at];
    if (g) { g.paused = true; g.aim = null; au.muffle(true); g.O = []; }
    offer = waysOf(p.card, p.reversed);
    panel.className = 'dv-boon'; panel.hidden = false;
    panel.innerHTML = `<h2>你可以這樣做<small>${p.card.zh}的三個建議，選一個就好</small></h2><p class="dv-see">${phrase(seeOf(p.card, p.reversed))}</p><div class="dv-boons">${offer.map((w, i) => `<button data-way="${i}" style="--rgb:${DIVE_POWER[w.el].rgb};animation-delay:${i * 0.08}s"><i></i><b>${w.name}</b><span>${phrase(w.act)}</span>${g ? `<small>${DIVE_POWER[w.el].zh}：${g.gift ? GIFT_LINE[w.el] : DIVE_POWER[w.el].line}</small>` : ''}</button>`).join('')}</div>${g ? '' : '<button class="dv-text" data-back>回上一頁</button>'}`;
    if (g) au.osc(au.note(9), 0.5, 0.1, 'triangle');
  }
  function takeWay(i) {
    const w = (setup.way = offer[i]), rgb = DIVE_POWER[w.el].rgb;
    if (!g) return detail();
    g.pw[w.el] += 2;
    if (w.el === 'earth') { g.S.max++; g.S.hp++; }
    panel.hidden = true; g.paused = false; au.muffle(false); last = performance.now();
    au.osc(au.note(12), 0.6, 0.14, 'triangle'); feel(2, g.S.x, g.S.y, rgb); ring(g.S.x, g.S.y, 420, rgb, 0.8);
    g.S.inv = 1; g.S.en = g.S.maxEn; g.S.ult = Math.min(1, g.S.ult + 0.3);
    g.wave = 1; g.left = setup.fast ? 0 : DIVE.waves[1] + Math.round(g.lv); g.spawnT = 0.6; banner(w.name, `${DIVE_POWER[w.el].zh}的力量`);
  }
  // 選好之後：為什麼有用、怎麼做、卡住的時候，再約一個時刻
  function detail() {
    const w = setup.way;
    setup.when = '';
    panel.className = 'dv-how'; panel.hidden = false; panel.scrollTop = 0;
    panel.innerHTML = `<h2>${w.name}</h2>${promise(w)}${howTo(w.how)}
      <div class="dv-when"><h4>什麼時候做？<small>約好時刻，比較不會忘。不選也可以</small></h4><div>${vow.times().map((t) => `<button data-when="${t}" aria-pressed="false">${t}</button>`).join('')}</div></div>
      <button class="primary" data-save>記下來</button>${g ? '' : '<button class="dv-text" data-other>換一個建議</button>'}`;
  }
  const promise = (w) => `<div class="dv-vow" style="--rgb:${DIVE_POWER[w.el].rgb}"><small>${setup.when || '今天'}，</small><b>${phrase(w.act)}</b></div>`;
  function take() {
    const w = setup.way, p = setup.picks[setup.at];
    vow.take({ id: setup.id, file: p.card.file, rev: p.reversed, worry: setup.worry || WORRY_NONE, name: w.name, el: w.el, act: w.act, how: w.how, when: setup.when || '' });
    pet.earn('vow');
    refresh();
    panel.className = 'dv-result'; panel.hidden = false;
    panel.innerHTML = `<div class="dv-sad">${petArt(pet.data.char, pet.data.stage, 'happy')}</div><h2>記下了</h2>${promise(w)}<p>${esc(pet.data.name)}會替你記著。夜裡，牠會輕輕問一聲。</p><button class="primary" data-close>好</button>`;
  }

  /* ================= 結束 ================= */
  function end(win) {
    const run = g, S = g.S;
    g.over = 1; g.overAt = performance.now(); g.aim = null; g.slow = win ? 1.2 : 1.1; g.O = []; g.Z = []; g.Q = []; g.help = null;
    if (win && g.gift) {
      const c = light.home(); S.dash = 0; S.trail = []; g.gift.seeds = []; feel(2, S.x, S.y, '255,230,160'); g.trauma = 0;
      for (let i = 0; i < 6; i++) ring(S.x, S.y, 120 + i * 90, i % 2 ? '255,255,255' : DIVE_POWER[g.c.element].rgb, 0.8 + i * 0.16);
      for (let i = 0; i < 26; i++) g.T.push({ x: c.x + R(-40, 40), y: c.y + R(-60, 60), vx: R(-160, 160), vy: R(-120, 60), t: -i * 0.03 });
      [0, 2, 4, 7, 9].forEach((n, i) => au.osc(au.note(n + 7), 1.5, 0.12, 'triangle', undefined, sound.unlock().currentTime + 0.1 + i * 0.1));
      look('happy', 9); setTimeout(() => g === run && actor.joy(pet.data.char), 500); banner('都收下了', setup.way.name); g.banner.low = 2; g.banner.t = -1; ultBtn.hidden = true;
    } else if (win) {
      const b = g.boss; clash.breakUp(b); feel(2, b.x, b.y, '255,235,180'); g.stop = 0.28; g.flash = still() ? 0 : 1; g.flashRgb = '255,255,255';
      for (let i = 0; i < 5; i++) ring(b.x, b.y, 130 + i * 120, i % 2 ? '255,255,255' : DIVE_POWER[g.c.element].rgb, 0.7 + i * 0.16);
      sparks(b.x, b.y, 120, 720, '255,225,150'); g.E.forEach((e) => sparks(e.x, e.y, 10, 260, '150,110,255')); g.E = [];
      au.osc(60, 1.4, 0.6, 'sine', 24); au.nz(1.2, 3000, 120, 0.5); [0, 2, 4, 7, 9].forEach((n, i) => au.osc(au.note(n + 7), 1.5, 0.12, 'triangle', undefined, sound.unlock().currentTime + 0.25 + i * 0.1));
      look('happy', 9); setTimeout(() => g === run && actor.joy(pet.data.char), 750); banner(setup.way.name, `「${g.worry}」，先放下一會`); g.banner.low = 2; g.banner.t = -1; ultBtn.hidden = true; S.dash = 0; S.trail = [];
    } else { look('sad', 9); }
    au.muffle(!win);
    setTimeout(() => { if (g === run && state.diving) result(win); }, win ? 2900 : 1300);
  }
  function result(win) {
    au.stop(); au.muffle(false); ultBtn.hidden = true;
    const c = g.c, old = rec.best[c.file], bonus = win ? (g.S.hp * 1500) + (g.p.reversed ? 3000 : 0) : 0, score = Math.round(g.score + bonus);
    const rank = !win ? '' : g.hits === 0 ? 'S' : g.hits <= 2 ? 'A' : 'B', best = !old || score > old.score;
    if (win) { rec.lose = 0; rec.best[c.file] = { score: best ? score : old.score, rank: old && 'SAB'.indexOf(old.rank) < 'SAB'.indexOf(rank) ? old.rank : rank, wins: g.heat + 1 }; } else rec.lose++;
    save(); g.paused = true;
    if (win && !old) pet.light(c.zh); // 每張牌第一次點亮
    const got = pet.earn('game', g.gift ? 'gift' : 'veil'), plus = got ? `<p class="dv-got">得到 ${got} 顆星星，可以化成${esc(pet.data.name)}的能量</p>` : ''; // 一天一次；沒走完也有
    const b = g.boss, w = setup.way;
    panel.className = `dv-result ${win ? 'win' : 'lose'}`; panel.hidden = false;
    panel.innerHTML = win
      ? `<div class="dv-card${g.p.reversed ? ' turned' : ''}" style="--rgb:${DIVE_POWER[c.element].rgb}"><img src="${full(c)}" alt=""></div><h2>你點亮了${c.zh}</h2>
        <p>${g.gift ? '這些光是你的了。<br>今天做一件小事，讓它留久一點。' : `「${esc(g.worry)}」也許還會再想起。<br>今天先做這一件就好。`}</p>${plus}${promise(w)}<button class="primary" data-take>記下來</button>
        <button class="dv-text" data-again>再玩一次</button><small class="dv-best">${score.toLocaleString()} 分 · 最高連擊 ${g.maxCombo}${best && old ? ' · 新紀錄' : ''}</small>`
      : `<div class="dv-sad">${petArt(pet.data.char, pet.data.stage, 'sad')}</div><h2>今天先到這裡</h2><p>${b ? `光已經露出來 ${Math.min(99, Math.round((1 - b.hp / b.max) * 100))}%。<br>` : ''}${pet.info().dive.lose}<br>輸贏不影響牌的意思。</p>${plus}
        <button class="primary" data-again>再玩一次</button><button class="dv-text" ${w ? 'data-take' : 'data-skip'}>${w ? `不玩了，就做「${w.name}」` : '不玩了，直接看可以怎麼做'}</button>`;
  }
  // 帶走約定後，抽牌頁的「跳進牌裡」就功成身退
  function refresh() {
    const call = $('#diveCall');
    if (vow.of(state.readingId)) call.hidden = true;
    $('#shareBtn').hidden = !call.hidden;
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
    live = pose(now);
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
    if (g.gift) light.back(now); clash.back(now); clash.fore(now, px); if (g.gift) light.seeds(now);

    // 預警線
    for (const e of [...g.E, g.boss]) if (e && e.mode === 1 && e.ax != null) {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(now * 30); ctx.strokeStyle = '#ff5a82'; ctx.lineWidth = e === g.boss ? 26 : 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + e.ax * 310, e.y + e.ay * 310); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const e of g.E) {
      if (e.kind === 'seal') continue;
      if (e.born > 0) { clash.portal(e, now); continue; }
      const w = Math.sin(now * 6 + e.seed) * 0.08, k = e.mode === 1 ? 1.2 : 1, s = e.r * 3.6 * k;
      ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1 + w, 1 - w); ctx.globalAlpha = 1;
      if (e.kind === 'dart') { const a = e.mode && e.ax != null ? Math.atan2(e.ay, e.ax) : Math.atan2(S.y - e.y, S.x - e.x); ctx.rotate(a); if (Math.abs(a) > Math.PI / 2) ctx.scale(1, -1); } // 尖端朝著要衝的方向，臉不會顛倒
      // 夢魘也有自己的節奏：漂的扭、衝的抖尾、吐的鼓氣
      const wv = Math.sin(now * (e.kind === 'dart' ? 17 : 6) + e.x * 0.05);
      if (e.kind === 'drift') ctx.transform(1 + wv * 0.05, 0, wv * 0.13, 1 - wv * 0.05, 0, 0); else if (e.kind === 'dart') ctx.scale(1 + wv * 0.04, 1 - wv * 0.09); else ctx.scale(1 + wv * 0.05, 1 + wv * 0.05);
      put(inks[e.kind], s * (e.kind === 'dart' ? 0.82 : 0.92));
      if (e.hit > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(GLOW.gold, -s / 2, -s / 2, s, s); } ctx.restore();
      if (e.word) { ctx.textAlign = 'center'; text(e.word, e.x, e.y - 32, 14, '#d9c8ff', 400); }
    }
    if (g.boss && !g.boss.dead) drawBoss(g.boss, now);
    if (g.boss?.dead) clash.finale(g.boss, now);

    // 逆位的暗潮：只留下鯊鯊與亮光附近
    if (g.p.reversed && !g.gift && !g.over && S.fever <= 0) {
      const d = dark.getContext('2d'); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, dark.width, dark.height); d.fillStyle = 'rgba(3,1,16,.9)'; d.fillRect(0, 0, dark.width, dark.height); d.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r, a = 1) => { d.globalAlpha = a; d.drawImage(GLOW.gold, (x - r) / 4, (y - r) / 4, r / 2, r / 2); d.drawImage(GLOW.gold, (x - r) / 4, (y - r) / 4, r / 2, r / 2); };
      hole(S.x, S.y, 270 + Math.min(g.combo, 12) * 12); g.E.forEach((e) => hole(e.x, e.y, 52, 0.55)); g.F.forEach((f) => hole(f.x, f.y, 90)); g.G.forEach((r) => hole(r.x, r.y, r.r * 1.3)); if (g.boss) hole(g.boss.x, g.boss.y + (0.47 - g.boss.info[1]) * g.boss.h, g.boss.h * 0.95);
      ctx.globalAlpha = 1; ctx.drawImage(dark, 0, 0, W, H);
    }
    ctx.globalAlpha = 1; clash.zones(now); clash.seals(now); clash.helperDraw(now); ctx.globalAlpha = 1; clash.bullets();

    ctx.globalCompositeOperation = 'lighter';
    for (const t of g.T) blob(GLOW.gold, t.x, t.y, 17, 1);
    for (const f of g.F) {
      if (f.kind === 'water') { blob(GLOW.water, f.x, f.y, 40); blob(GLOW.water, f.x - f.vx * 0.03, f.y - f.vy * 0.03, 26, 0.6); }
      else { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(Math.atan2(f.vy, f.vx)); ctx.globalAlpha = Math.min(1, f.l * 4); ctx.strokeStyle = '#dcd2ff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(-16, 0, 26, -1, 1); ctx.stroke(); ctx.strokeStyle = `rgba(${DIVE_POWER.air.rgb},.5)`; ctx.lineWidth = 13; ctx.stroke(); ctx.restore(); }
    }
    drawShark(now);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of g.P) {
      if (p.soft) { blob(GLOW[p.soft], p.x, p.y, p.s * 5 * (1.3 - p.l * 0.3), p.l); continue; }
      if (p.tri != null) { const s = p.s * Math.min(1, p.l * 2), c = Math.cos(p.tri) * s, n = Math.sin(p.tri) * s; ctx.globalAlpha = Math.min(1, p.l * 1.6) * (0.45 + 0.55 * Math.abs(Math.cos(p.tri * 2))); ctx.fillStyle = `rgb(${p.rgb})`; ctx.beginPath(); ctx.moveTo(p.x + c, p.y + n); ctx.lineTo(p.x - n * p.k, p.y + c * p.k); ctx.lineTo(p.x - c * 0.5, p.y - n); ctx.fill(); continue; } // 玻璃碎片
      ctx.globalAlpha = Math.min(1, p.l * 1.5); ctx.strokeStyle = `rgb(${p.rgb})`; ctx.lineWidth = p.s * p.l; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke();
    }
    clash.rings(); clash.effects();
    ctx.globalCompositeOperation = 'source-over';
    if (g.aim) drawAim(now);
    ctx.textAlign = 'center';
    for (const n of g.N) { const k = n.t / 0.8, b = 1 + Math.max(0, 0.5 - k * 3); text(n.text, n.x, n.y - k * 46, n.size * b, `rgba(${n.rgb},${1 - k * k})`); }
    hud(now);
  }
  function text(s, x, y, size, color, w = 700, a = 1) {
    ctx.globalAlpha = a; ctx.font = `${w} ${size}px "Noto Serif TC", "Songti TC", serif`; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = 'rgba(8,4,30,.75)'; ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
  }
  // 旁白與標題：細字、拉開字距、上下淡淡的金線，慢慢浮現；a 是透明度
  function caption(s, x, y, size, color, a, gap = 0.14, w = 500) {
    const chars = [...s], step = size * (1 + gap), left = x - ((chars.length - 1) * step) / 2;
    ctx.font = `${w} ${size}px "Noto Serif TC", "Songti TC", serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.globalAlpha = a * 0.5; ctx.strokeStyle = '#080420'; ctx.lineWidth = Math.max(3, size / 7); chars.forEach((c, i) => ctx.strokeText(c, left + i * step, y));
    ctx.globalAlpha = a; ctx.fillStyle = color; chars.forEach((c, i) => ctx.fillText(c, left + i * step, y));
    return chars.length * step;
  }
  function veil(y, h, a) { // 文字後面的一抹暗，讓字從畫面裡浮出來
    const v = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2); v.addColorStop(0, 'rgba(6,4,24,0)'); v.addColorStop(0.5, 'rgba(6,4,24,.72)'); v.addColorStop(1, 'rgba(6,4,24,0)');
    ctx.globalAlpha = a; ctx.fillStyle = v; ctx.fillRect(0, y - h / 2, W, h);
  }
  function hair(x, y, w, a) {
    const v = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0); v.addColorStop(0, 'rgba(232,200,119,0)'); v.addColorStop(0.5, 'rgba(232,200,119,.9)'); v.addColorStop(1, 'rgba(232,200,119,0)');
    ctx.globalAlpha = a; ctx.fillStyle = v; ctx.fillRect(x - w / 2, y, w, 1);
  }
  function drawBoss(b, now) {
    const intro = b.born > 0 ? 1 - b.born / b.b0 : 1, k = clamp((intro - 0.54) / 0.2, 0, 1), hpk = clamp(b.hp / b.max, 0, 1), r = b.r * (intro < 1 ? 0.4 + 0.6 * (1 + 1.9 * (k - 1) ** 3 + 0.9 * (k - 1) ** 2) : 1) * (b.mode === 1 ? 1.1 : 1) * (1 + 0.07 * Math.sin(clamp((b.cast || 0) / 0.4, 0, 1) * Math.PI));
    if (k > 0) {
    ctx.save(); ctx.translate(b.x, b.y); ctx.globalAlpha = k;
    blob(b.src === bossSrc('') ? GLOW.bad : GLOW[g.c.element], 0, 0, r * 6, 0.5 * k); ctx.globalAlpha = k;
    // 肚子的洞口放在中心：先畫抽到的牌，再把魔王蓋上去，手和鰭才會在牌的前面
    const h = b.h * (r / b.r), [bx, by, rrx, rry] = b.info, w = (h * b.img.width) / b.img.height, rx = rrx * h + 1.5, ry = rry * h + 1.5, wob = Math.sin(now * 1.9) * 0.008;
    ctx.scale(1 + wob, 1 - wob); if (b.down > 0) ctx.rotate(Math.sin(now * 5) * 0.05); else if (b.hit > 0) ctx.translate(R(-4, 4), R(-3, 3));
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fillStyle = '#0c0329'; ctx.fill(); ctx.clip();
    if (g.thumb.naturalWidth) {
      const cw = Math.max(rx * 2.06, ry * 2.06 * 0.583), ch = cw / 0.583;
      ctx.save(); if (g.p.reversed) ctx.rotate(Math.PI);
      ctx.drawImage(g.thumb, -cw / 2, -ch / 2, cw, ch); ctx.restore();
    }
    // 只壓暗洞口邊緣，牌面保持清楚；血越少，邊緣的金光越亮
    clash.cracks(rx, ry, 1 - hpk, now); ctx.globalAlpha = k;
    ctx.scale(rx / ry, 1); const v = ctx.createRadialGradient(0, 0, ry * 0.74, 0, 0, ry);
    v.addColorStop(0, 'rgba(14,4,40,0)'); v.addColorStop(1, `rgba(14,4,40,${0.2 + 0.4 * hpk})`);
    ctx.fillStyle = v; ctx.fillRect(-ry, -ry, ry * 2, ry * 2);
    ctx.strokeStyle = `rgba(255,220,130,${0.95 - 0.8 * hpk})`; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, ry, 0, TAU); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.translate((0.5 - bx) * w, (0.5 - by) * h);
    if (bossCell) { const u = CELL * (h / 250); ctx.drawImage(rig.cv, CELL * RS, 0, CELL * RS, CELL * RS, -u / 2, -u / 2, u, u); } else put(b.img, h, w);
    ctx.restore();
    if (b.hit > 0) { ctx.globalCompositeOperation = 'lighter'; blob(GLOW.gold, 0, 0, r * 3.4, 0.28); }
    ctx.restore(); ctx.globalAlpha = 1;
    // 水中月：左右各一個影子
    if (b.ghost > 0) for (const s of [-1, 1]) { ctx.save(); ctx.globalAlpha = 0.4 * Math.min(1, b.ghost * 2, (2.4 - b.ghost) * 3); ctx.translate(b.x + s * W * 0.3 + (0.5 - bx) * w * 0.7, b.y + (0.5 - by) * h * 0.7 + Math.sin(now * 3 + s) * 8); put(b.img, h * 0.7); ctx.restore(); }
    if (b.shield) clash.shell(b, now);
    }
    // 出場：先亮出整張牌，再被吞進肚子裡
    if (b.born > 0 && g.thumb.naturalWidth) {
      const fall = 1 - (1 - clamp(intro / 0.24, 0, 1)) ** 3, q = clamp((intro - 0.54) / 0.1, 0, 1), ch = (190 + 80 * fall) * (1 - q * 0.45), cw = ch * 0.583, sh = clamp((intro - 0.3) / 0.24, 0, 1);
      if (q < 1) {
        const x = b.x + (still() ? 0 : Math.sin(now * 70) * 5 * sh), y = b.y + (1 - fall) * -260;
        ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter'; blob(GLOW.gold, 0, 0, 420, 0.35 + 0.5 * sh); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = fall * (1 - q);
        if (g.p.reversed) ctx.rotate(Math.PI);
        ctx.drawImage(g.thumb, -cw / 2, -ch / 2, cw, ch); ctx.beginPath(); ctx.rect(-cw / 2, -ch / 2, cw, ch); ctx.clip(); clash.cracks(cw * 0.7, ch * 0.6, sh, now); ctx.restore(); ctx.globalAlpha = 1;
      }
    }
  }
  // 煩惱的名字寫在血條下面，不擋住打鬥；每打掉一段血，就看清一個字
  function worryLine(b, now, top) {
    if (b.born > 0.5) return;
    const chars = [...g.worry], keep = Math.ceil(chars.length * clamp(b.hp / b.max, 0, 1)), size = 21, y0 = 93 + top, X = (i) => W / 2 + (i - (chars.length - 1) / 2) * size * 1.12;
    if (b.keep > keep) for (let i = chars.length - b.keep; i < chars.length - keep; i++) { sparks(X(i), y0 - 6, 16, 260, '255,220,140'); ring(X(i), y0 - 6, 46, '255,220,140', 0.5); }
    b.keep = keep; ctx.textAlign = 'center';
    chars.forEach((c, i) => {
      const lit = i < chars.length - keep;
      text(c, X(i) + (b.hit > 0 && !lit ? R(-2, 2) : 0), y0 + Math.sin(now * 2.4 + i) * 1.5, size, lit ? '#ffe08a' : b.shield ? '#9fb0d8' : '#b98aa6', lit ? 700 : 500);
    });
  }
  /* ---------- 連貫動作：角度、姿勢、變身都用追趕的，不直接跳 ---------- */
  const CELL = 330, RS = Math.min(devicePixelRatio || 1, 2);
  let live = false, bossCell = false, slowT = 0, liveOff = false, eco = false;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function motion(S, rt) {
    const ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-rt * k)), fly = S.dash > 0, aim = g.aim && Math.hypot(g.aim.dx, g.aim.dy) > 12;
    if (S.th == null) Object.assign(S, { th: 0, q: 0, fv: 0, fm: 0, ph: 0, bend: 0, lk: 'happy' });
    // 蓄力時先轉一點身體，衝出去時一口氣轉到位，結束後慢慢游正
    const goal = fly ? Math.atan2(S.dy, S.dx) + Math.PI / 2 : aim ? wrap(Math.atan2(g.aim.dy, g.aim.dx) + Math.PI / 2) * 0.3 : clamp(S.vx * 0.0008, -0.3, 0.3);
    const turn = wrap(goal - S.th), was = S.th;
    S.th = wrap(S.th + turn * (1 - Math.exp(-rt * (fly ? 34 : aim ? 12 : 9))));
    S.q = ease(S.q, fly ? 1 : aim ? 0.0 : 0, fly ? 30 : 8);
    S.fv = ease(S.fv, S.fever > 0 ? 1 : 0, 7);
    if (S.face !== 'normal') S.lk = S.face;
    S.fm = ease(S.fm, S.face !== 'normal' ? 1 : 0, 14);
    S.ph += rt * (2.2 + S.q * 13);
    // 尾巴慢半拍：身體轉多快，尾巴就往反方向甩多少
    const spin = clamp(wrap(S.th - was) / Math.max(rt, 0.004), -14, 14);
    S.bend = ease(S.bend, clamp(-spin * 0.035 - clamp(S.vx * 0.0006, -0.18, 0.18) * (1 - S.q), -0.32, 0.32), 9);
    // 身體的動作跟房間裡是同一套；衝刺、蓄力再疊上各自的姿勢
    S.aimK = ease(S.aimK || 0, aim ? 1 : 0, 12);
    actor.step(rt, pet.data.char, { mood: S.lk === 'sad' && S.face === 'sad' ? 'sad' : 'happy', look: clamp(S.vx * 0.002, -0.6, 0.6), idle: false });
    S.enter = Math.max(0, (S.enter ?? 1) - rt / 0.9); // 開場從下面游進來
  }
  // 把鯊鯊和魔王畫進軟骨架的畫布；回傳 false 就改用靜態圖
  const tall = (st) => PET_FORM.dive[st], mana = aura(), actor = makeActor();
  function pose(now) {
    const S = g.S, st = pet.data.stage, top = PET_STAGES.length - 1, who = pet.data.char, D1 = petDash(who, st), D8 = petDash(who, top), B = g.boss?.src;
    bossCell = false;
    if (liveOff || calm.matches || S.th == null || ![petSrc(who, st), petSrc(who, top), D1, D8].every(rig.has)) return false;
    rig.begin(CELL, CELL, 2, RS);
    S.sqz = (S.sqz || 0) + ((g.aim ? 0.07 : S.sq * 0.06 * (1 - S.q)) - (S.sqz || 0)) * 0.25;
    const sx = 1 - S.sqz * 0.5 + S.q * 0.04, sy = sx, // 等比例縮放，不壓扁也不拉長
       C = CELL / 2;
    const looks = [[petSrc(who, st), (1 - S.fv) * (1 - S.q), tall(st), st], [D1, (1 - S.fv) * S.q, tall(st) * 1.21, -1], [petSrc(who, top), S.fv * (1 - S.q), 190, top], [D8, S.fv * S.q, 230, -1]].filter((l) => l[1] > 0.012);
    const over = DASH_POSE[who](S.q, S.aimK || 0, S.ph * 1.3), calmK = 1 - S.q * 0.8;
    let hx = 0, hy = 0, hs = 0, sum = 0;
    for (const [src, w, h] of looks) { const p = rig.headAt(src, C, C, h, S.th, sx, sy); hx += p[0] * w; hy += p[1] * w; hs += h * RIG_INFO[src].r * w; sum += w; }
    for (const [src, w, h, i] of looks) {
      // 頭的位置與大小在兩個姿勢間平滑變化
      const k = 0.5 + 0.5 * (hs / sum / (h * RIG_INFO[src].r)), f = who === 'shark' && i >= 0 ? petSrc(who, i, S.lk) : i >= 0 && S.lk === 'happy' ? petBlink(who, i) : null;
      const m = actor.shape(src, over);
      rig.draw(src, { flap: m.flap, x: hx / sum + m.x * h * calmK, y: hy / sum - m.y * h * calmK, h: h * k, rot: S.th + m.rot * calmK, sx, sy, sway: 1.2 + S.q * 0.6, bend: clamp(S.bend * 0.6 + actor.v.bend * calmK, -0.2, 0.2), ph: S.ph, w: w / sum, face: f && f !== src ? f : null, mix: f && f !== src ? S.fm : 0, closed: i >= 0 ? petBlink(who, i) : null, blink: blinkAt(now), glow: Math.sin(S.fv * Math.PI) * 0.6 });
    }
    if (g.boss && rig.has(B)) {
      const b = g.boss; bossCell = true; rig.cell(1);
      const p = rig.headAt(B, C, C, 250); rig.draw(B, { x: p[0], y: p[1], h: 250, wave: 0.022, ph: now * 1.9 });
    }
    return true;
  }
  function drawShark(now) {
    const S = g.S, fever = S.fever > 0, stage = fever ? PET_STAGES.length - 1 : pet.data.stage, fly = art[fever ? 'dashTop' : 'dash'];
    const size = fever ? 190 : tall(stage), flyH = fever ? 230 : tall(stage) * 1.21;
    ctx.globalCompositeOperation = 'lighter';
    for (const q of S.trail || []) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a + Math.PI / 2); ctx.globalAlpha = q.l * 0.35; put(fly, flyH * 1.1); ctx.restore(); blob(fever ? GLOW.gold : GLOW[g.c.element], q.x, q.y, size * q.l * 1.1, q.l * 0.55); }
    blob(fever ? GLOW.gold : GLOW.water, S.x, S.y, size * (fever ? 2.2 : 1.6), 0.4 + 0.12 * Math.sin(now * 5));
    ctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.translate(S.x, S.y + Math.sin(now * 1.8) * 3 * (1 - (S.q || 0)) + (S.enter || 0) ** 3 * H * 0.5); ctx.globalAlpha = S.inv > 0 && S.dash <= 0 && !fever ? 0.65 + 0.35 * Math.cos(now * 22) : 1; // 無敵時柔和地閃，不整隻消失
    if (!calm.matches) mana.small(ctx, size, pet.data.char, stage, now, 1 - (S.q || 0) * 0.6);
    if (live) ctx.drawImage(rig.cv, 0, 0, CELL * RS, CELL * RS, -CELL / 2, -CELL / 2, CELL, CELL);
    else if (S.dash > 0) { ctx.rotate(Math.atan2(S.dy, S.dx) + Math.PI / 2); ctx.scale(0.92, 1.14); put(fly, flyH); }
    else {
      if (g.aim) { ctx.rotate(Math.sin(now * 50) * 0.03); ctx.scale(1.12, 0.88); }
      else { const w = Math.sin(S.sq * 9) * S.sq * 0.25; ctx.rotate(clamp(S.vx * 0.0008, -0.3, 0.3)); ctx.scale(1 + w, 1 - w); }
      put(art[`${stage}${S.face}`], size);
    }
    ctx.restore();
// 旁白在下面的抬頭顯示裡畫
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
    if (g.gift) light.bar(top); else for (let i = 0; i < S.max; i++) heart(24 + i * 25, 32 + top, i < S.hp ? (S.hp === 1 ? 1 + Math.sin(now * 9) * 0.14 : 1) : 0.9, i < S.hp);
    ctx.textAlign = 'right'; text(Math.round(g.shown).toLocaleString(), W - 62, 40 + top, 22, '#fff3cf');
    // 衝刺格：跟著鯊鯊走，眼睛不用離開牠
    if (S.fever <= 0 && !g.over) for (let i = 0; i < S.maxEn; i++) { const k = clamp(S.en - i, 0, 1), x = S.x + (i - (S.maxEn - 1) / 2) * 15 + (S.low > 0 ? Math.sin(now * 70) * 4 : 0), y = S.y + 56; ctx.globalAlpha = 0.95; ctx.fillStyle = 'rgba(8,4,30,.7)'; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill(); ctx.fillStyle = S.low > 0 ? '#ff6a86' : k >= 1 ? '#8fe9ff' : 'rgba(143,233,255,.45)'; ctx.beginPath(); ctx.arc(x, y, 4.4 * k, 0, TAU); ctx.fill(); }
    // 連擊放左上，不擋住魔王和血條
    if (g.combo > 1) {
      const pop1 = clamp((g.comboT - 2.1) * 2, 0, 0.45), k = clamp(g.comboT / 2.4, 0, 1), y = (g.boss && !g.boss.dead ? 128 : 90) + top;
      ctx.textAlign = 'left';
      text(g.combo, 16, y, (g.boss ? 26 : 28 + Math.min(g.combo, 20) * 0.6) * (1 + pop1), g.combo >= 16 ? '#ff9a5c' : g.combo >= 8 ? '#ffd76e' : '#e9f6ff');
      ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.fillRect(16, y + 9, 90 * k, 3);
    }
    ctx.textAlign = 'center';
    if (g.boss && !g.boss.dead) {
      const b = g.boss; clash.bar(b, now, top); worryLine(b, now, top);
      if (b.move) { const a = clamp(b.move.t * 6, 0, 1) * clamp((1.7 - b.move.t) * 3, 0, 1), x = 24 + [...b.move.zh].length * 11.5, y = H - 46; hair(x, y + 12, 120, a); caption(b.move.zh, x, y, 19, '#ffd3c4', a, 0.16); }
      if (b.down > 0) { ctx.textAlign = 'center'; text('裂開了，趁現在', b.x, b.y + (1 - b.info[1]) * b.h + 18, 15, `rgba(255,226,150,${0.7 + 0.3 * Math.sin(now * 9)})`, 600); }
    }
    if (g.banner) {
      const n = g.banner, by = H * (n.low === 2 ? 0.91 : n.low || (g.boss && !g.over) ? 0.8 : 0.42), a = clamp(n.t * 4, 0, 1) * (n.t > 1.1 ? 1 - (n.t - 1.1) / 0.4 : 1), size = Math.min(38, (W - 70) / ([...n.text].length * 1.16)), rise = (1 - clamp(n.t * 3, 0, 1)) * 8;
      if (a > 0) { ctx.save(); veil(by + 6, 170, a); const w = caption(n.text, W / 2, by + rise, size, '#fff3cf', a, 0.16); hair(W / 2, by + 16, Math.max(120, w * 0.8), a); if (n.sub) caption(n.sub, W / 2, by + 42 + rise, 15, '#e6dcf4', a, 0.12, 400); ctx.restore(); }
    }
    if (S.sayT > 0 && !g.aim) { const a = Math.min(1, S.sayT * 2), y = H * 0.77, size = Math.min(16, (W - 48) / ([...S.say].length * 1.1)); ctx.save(); veil(y - 5, 90, a); caption(S.say, W / 2, y, size, '#f4ecd8', a, 0.1, 400); ctx.restore(); }
    if (g.tutor && !g.aim) { const k = (now * 0.7) % 1; veil(H * 0.84 - 5, 90, 1); caption('按住，拖向黑影，再放開', W / 2, H * 0.84, 17, '#ffe9b0', 1, 0.12); blob(GLOW.gold, S.x, S.y - k * 170, 54, 1 - k); }
    if (g.gift?.tip && !rec.giftSeen && !g.aim && g.t > 1.6) { veil(H * 0.84 - 5, 90, 1); caption('按住，拖向光，再放開', W / 2, H * 0.84, 17, '#ffe9b0', 1, 0.12); }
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
  panel.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if ('close' in b.dataset) return close();
    if (b.dataset.at) { setup.at = +b.dataset.at; return intro(); }
    if (('go' in b.dataset || 'skip' in b.dataset) && gentle.risky(setup.worry)) {
      const r = await gentle.care('ask');
      if (r === 'sit') { close(); return pet.open(); }
      if (r !== 'go') return;
    }
    if ('go' in b.dataset || 'skip' in b.dataset) nameIt();
    if ('go' in b.dataset) { b.disabled = true; return enter(); }
    if (b.dataset.worry) { setup.worry = setup.worry === b.dataset.worry ? '' : b.dataset.worry; panel.querySelector('.dv-worry input').value = ''; panel.querySelectorAll('[data-worry]').forEach((x) => x.classList.toggle('on', x.dataset.worry === setup.worry)); return; }
    if ('skip' in b.dataset) { cancelAnimationFrame(raf); g = null; return ways(); }
    if ('back' in b.dataset) return intro();
    if (b.dataset.way) return takeWay(+b.dataset.way);
    if ('take' in b.dataset) return detail();
    if ('save' in b.dataset) return take();
    if ('other' in b.dataset) return ways();
    if (b.dataset.when) {
      setup.when = setup.when === b.dataset.when ? '' : b.dataset.when;
      panel.querySelectorAll('[data-when]').forEach((x) => { const on = x.dataset.when === setup.when; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
      panel.querySelector('.dv-vow small').textContent = `${setup.when || '今天'}，`;
      return;
    }
    if ('again' in b.dataset) start(setup.picks[setup.at]);
    if (b.dataset.play) { mapEl.hidden = true; open([{ card: CARD[b.dataset.play], reversed: rec.open.find((o) => o.f === b.dataset.play)?.r || false }]); }
  });
  panel.addEventListener('input', (e) => { setup.worry = e.target.value.trim(); panel.querySelectorAll('[data-worry]').forEach((x) => x.classList.remove('on')); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { au.stop(); if (g) g.aim = null; } else if (g && !g.paused) au.play(); });
  addEventListener('resize', () => { if (!g) return; const ow = W, oh = H; fit(); g.S.x *= W / ow; g.S.y *= H / oh; g.E.forEach((e) => { e.x *= W / ow; e.y *= H / oh; }); });

  /* ================= 星圖：78 張牌 ================= */
  const mapEl = $('#diveMap');
  function map() {
    const lit = Object.keys(rec.best).length;
    mapEl.hidden = false;
    mapEl.innerHTML = `<button class="dv-text" data-x>← 回去</button><h2>星圖</h2><p>點亮 ${lit}/78。金框是約定也做到的牌。</p><p class="dv-review">${esc(vow.review())}</p><div>${CARDS.map((c) => { const b = rec.best[c.file], o = b || rec.open.some((q) => q.f === c.file); return `<button data-play="${c.file}" class="${b ? 'lit' : o ? 'open' : ''}${vow.kept(c.file) ? ' kept' : ''}" ${o ? '' : 'disabled'} aria-label="${c.zh}">${o ? `<img loading="lazy" src="${thumb(c)}" alt="">` : ''}<span>${!b && o ? '可以闖' : ''}</span><small>${c.zh}</small></button>`; }).join('')}</div>`;
  }
  mapEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if ('x' in b.dataset) mapEl.hidden = true; else if (b.dataset.play) { mapEl.hidden = true; open([{ card: CARD[b.dataset.play], reversed: rec.open.find((o) => o.f === b.dataset.play)?.r || false }]); } });

  // 每天只有「每日一牌」和「第一次占卜」會開新關卡，免得為了玩而一直重抽
  function unlock(r, list) {
    if (r.spread === 'quick') return false;
    const day = dayKey(r.t), same = list.filter((h) => dayKey(h.t) === day && h.spread !== 'quick' && (h.spread === 'one') === (r.spread === 'one'));
    if (same.length > 1) return false;
    r.picks.forEach((p) => { rec.open = rec.open.filter((o) => o.f !== p.card.file); rec.open.push({ f: p.card.file, r: p.reversed }); });
    save(); return true;
  }
  return {
    open, recall, map, close, unlock, refresh,
    names: () => rec.names || {},
    forget() { delete rec.names; save(); }, // 清除紀錄時，取過的名字一起刪
    // 這次占卜能不能跳進牌裡：桌上這一次，或今天的每日一牌
    ready: (r) => !vow.of(r.id) && ((r.id === state.readingId && !$('#diveCall').hidden) || r.id === todayDaily()?.id),
    today() { const d = todayDaily(); return d && { id: d.id, topic: d.topic, picks: [{ card: CARD[d.picks[0].file], reversed: d.picks[0].reversed }] }; },
    lit: () => Object.keys(rec.best).length,
    all() { CARDS.forEach((c) => { if (!rec.open.some((o) => o.f === c.file)) rec.open.push({ f: c.file, r: Math.random() < 0.5 }); }); save(); },
    get game() { return g; },
  };
})();
