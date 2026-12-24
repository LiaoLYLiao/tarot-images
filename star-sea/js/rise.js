'use strict';

// 突破的演出：星光往牠身上聚 → 全暗，只剩一點光 → 炸開 → 新的樣子從光柱裡走出來 → 階名登場
// 只畫光，不碰角色的身體。n 是新階段（1～7），越高越盛大：3 多一道衝擊波、5 有繞著光柱上升的彗星、7 有二十二張塔羅牌飛出來
const RISE = { gather: 1850, hush: 230, title: 620, back: 3300, end: 4300 }; // 毫秒；title 之後的都從炸開那一刻算起
const rise = (() => {
  const TAU = Math.PI * 2, GOLD = '255,222,140', cv = document.createElement('canvas'), name = document.createElement('div'), card = new Image();
  cv.id = 'rise'; name.id = 'riseName'; cv.hidden = name.hidden = true; name.setAttribute('role', 'status');
  document.body.append(cv, name);
  const clamp = (v) => Math.max(0, Math.min(1, v)), out = (v) => 1 - (1 - clamp(v)) ** 3, into = (v) => clamp(v) ** 3;
  let raf = 0, run = null;

  // 事先畫好的柔光，之後只要貼上去
  const memo = {};
  const glow = (rgb) => (memo[rgb] ||= (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, `rgba(255,255,255,1)`], [0.16, `rgba(${rgb},.85)`], [0.45, `rgba(${rgb},.22)`], [1, `rgba(${rgb},0)`]].forEach(([p, s]) => g.addColorStop(p, s));
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c;
  })());
  const put = (x, rgb, X, Y, w, h, a) => { if (a <= 0.004) return; x.globalAlpha = Math.min(1, a); x.drawImage(glow(rgb), X - w / 2, Y - h / 2, w, h); };

  // 法陣：線一筆一筆畫出來
  function seal(x, X, Y, R, spin, k, a, rgb, n) {
    if (a <= 0 || R < 2) return;
    x.save(); x.translate(X, Y); x.globalAlpha = a; x.lineCap = 'round';
    const arc = (r, w, dir, col) => { x.strokeStyle = `rgb(${col})`; x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, spin * dir, spin * dir + TAU * k * dir, dir < 0); x.stroke(); };
    arc(R, 2, 1, GOLD); arc(R * 0.92, 1, -1, rgb); arc(R * 0.62, 1.4, 1, rgb);
    x.strokeStyle = `rgb(${GOLD})`; x.lineWidth = 1.2; x.beginPath();
    for (let i = 0; i < 44 * k; i++) { const t = (i / 44) * TAU + spin, r = i % 2 ? 0.95 : 0.985; x.moveTo(Math.cos(t) * R * 0.92, Math.sin(t) * R * 0.92); x.lineTo(Math.cos(t) * R * r, Math.sin(t) * R * r); }
    x.stroke();
    const m = n > 4 ? 7 : n > 2 ? 6 : 5, step = m === 6 ? 2 : m === 7 ? 3 : 2; // 五芒、六芒、七芒
    for (const o of m === 6 ? [0, 1] : [0]) { x.beginPath(); const L = m === 6 ? 3 : m; for (let i = 0; i <= Math.floor(L * k); i++) { const t = ((i * step + o) / m) * TAU - spin * 0.8; x.lineTo(Math.cos(t) * R * 0.92, Math.sin(t) * R * 0.92); } x.stroke(); }
    x.restore();
  }

  function begin(at, n, rgb) {
    stop();
    const W = innerWidth, H = innerHeight, k = Math.min(devicePixelRatio || 1, 1.5), far = Math.hypot(W, H) * 0.6;
    cv.width = Math.ceil(W * k); cv.height = Math.ceil(H * k); cv.hidden = false;
    const r = Math.random, [X, Y] = at();
    run = {
      at, n, rgb, W, H, k, X, Y, far, t0: performance.now(), hit: 0, last: 0, slow: 0,
      flow: Array.from({ length: 54 + n * 12 }, () => ({ a: r() * TAU, d: far * (0.5 + r() * 0.6), w: r() * 0.62, s: 4 + r() * 8, g: r() < 0.55, c: 0.8 + r() * 1.3 })),
      shard: Array.from({ length: 60 + n * 14 }, () => ({ a: r() * TAU, v: 0.25 + r() ** 1.6, s: 5 + r() * 13, l: 0.55 + r() * 0.75, g: r() < 0.6 })),
      dust: Array.from({ length: 26 + n * 6 }, () => ({ x: r() * W, y: -r() * H * 0.5, v: 0.1 + r() * 0.16, s: 4 + r() * 8, p: r() * 9 })),
    };
    if (n > 6 && !card.src) card.src = 'cards/back.jpg';
    raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    const q = run; if (!q) return;
    raf = requestAnimationFrame(frame);
    if (state.screen !== 'pet' || state.diving) return stop();
    const gap = now - q.last; q.last = now; if (gap > 34 && gap < 400) q.slow += gap; // 手機畫不動時少畫一半
    const thin = q.slow > 700 ? 2 : 1, x = cv.getContext('2d'), { W, H, X, Y, n, rgb, far } = q, pw = 0.62 + n * 0.055;
    x.setTransform(q.k, 0, 0, q.k, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H);

    if (!q.hit) { // ---- 聚光 ----
      const t = now - q.t0, p = clamp(t / RISE.gather), end = clamp((t - RISE.gather) / RISE.hush), dark = out(p * 1.6) * 0.82;
      const g = x.createRadialGradient(X, Y, 0, X, Y, far), hole = 1 - end;
      g.addColorStop(0, `rgba(4,3,20,${dark * (1 - hole)})`); g.addColorStop(0.3, `rgba(4,3,20,${dark * (1 - hole * 0.92)})`); g.addColorStop(1, `rgba(4,3,20,${dark + end * 0.14})`);
      x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
      seal(x, X, Y, W * 0.46 * (0.8 + 0.2 * out(p * 2)) * (1 - into(end) * 0.96), t * 0.0005 + into(p) * 2.4, out(p * 1.5), 0.75 * out(p * 3) * (1 - end * 0.5), rgb, n);
      x.lineCap = 'round';
      for (let i = 0; i < q.flow.length; i += thin) { // 每一道都是帶著尾巴、轉著進來的光
        const f = q.flow[i], l = clamp((p - f.w) / 0.38); if (l <= 0 || l >= 1) continue;
        const e = into(l) * 0.8 + l * 0.2, pos = (u) => { const d = f.d * (1 - u), a = f.a + u * f.c; return [X + Math.cos(a) * d, Y + Math.sin(a) * d]; }, [hx, hy] = pos(e), [tx, ty] = pos(Math.max(0, e - 0.1 - e * 0.08)), c = f.g ? GOLD : rgb;
        x.globalAlpha = Math.sin(l * Math.PI) * 0.7; x.strokeStyle = `rgb(${c})`; x.lineWidth = 1.6; x.beginPath(); x.moveTo(tx, ty); x.lineTo(hx, hy); x.stroke();
        put(x, c, hx, hy, f.s * 2.4, f.s * 2.4, Math.sin(l * Math.PI));
      }
      const core = (90 + into(p) * 210) * (1 - into(end) * 0.86) * (1 + Math.sin(t * 0.03) * 0.05 * p);
      put(x, rgb, X, Y, core * 1.7, core * 1.7, into(p) * 0.6); put(x, GOLD, X, Y, core, core, into(p) * 0.9 + end);
      if (end > 0) { put(x, GOLD, X, Y, W * 0.9 * end, 7, end); put(x, GOLD, X, Y, 7, W * 0.6 * end, end); } // 最後剩一點十字星芒
      return;
    }

    // ---- 炸開之後 ----
    const t = now - q.hit, s = t / 1000, fade = 1 - clamp((t - RISE.back + 500) / 900);
    if (t > RISE.end) return stop();
    const g = x.createRadialGradient(X, Y, W * 0.2, X, Y, far); g.addColorStop(0, 'rgba(4,3,20,0)'); g.addColorStop(1, `rgba(4,3,20,${0.78 * fade})`);
    x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
    // 光芒
    const ray = (1 - clamp(s / 2.6)) * 0.3 * pw;
    if (ray > 0.005) {
      const R = far * (0.5 + out(s / 0.7) * 0.7), rg = x.createRadialGradient(X, Y, W * 0.1, X, Y, R); rg.addColorStop(0, `rgba(${GOLD},0)`); rg.addColorStop(0.22, `rgba(${GOLD},1)`); rg.addColorStop(1, `rgba(${rgb},0)`);
      x.fillStyle = rg; x.globalAlpha = ray; x.beginPath();
      for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + s * 0.16 + Math.sin(i * 5.1) * 0.12, w = 0.03 + 0.05 * Math.abs(Math.sin(i * 2.3)); x.moveTo(X, Y); x.lineTo(X + Math.cos(a - w) * R, Y + Math.sin(a - w) * R); x.lineTo(X + Math.cos(a + w) * R, Y + Math.sin(a + w) * R); x.closePath(); }
      x.fill();
    }
    // 光柱：衝上去，再慢慢收細
    const col = out(s / 0.18) * (1 - into((s - 0.25) / 1.5)), cw = W * (0.24 + n * 0.035) * col;
    if (cw > 1) for (const [w, c, a] of [[2.6, rgb, 0.42], [1.2, GOLD, 0.5], [0.4, '255,255,255', 0.6]]) {
      const lg = x.createLinearGradient(X - cw * w / 2, 0, X + cw * w / 2, 0); lg.addColorStop(0, `rgba(${c},0)`); lg.addColorStop(0.5, `rgba(${c},${a * col})`); lg.addColorStop(1, `rgba(${c},0)`);
      x.globalAlpha = 1; x.fillStyle = lg; x.fillRect(X - cw * w / 2, 0, cw * w, H);
    }
    // 衝擊波
    for (let i = 0; i < (n > 2 ? 3 : 2) + (n > 5 ? 1 : 0); i++) {
      const l = clamp((s - i * 0.17) / 1.15); if (l <= 0 || l >= 1) continue;
      const R = out(l) * far * (1.05 - i * 0.12); x.globalAlpha = (1 - l) ** 1.4 * 0.9; x.strokeStyle = `rgb(${i % 2 ? rgb : GOLD})`; x.lineWidth = (1 - l) * 13 + 0.6;
      x.beginPath(); x.arc(X, Y, R, 0, TAU); x.stroke();
    }
    seal(x, X, Y, W * (0.3 + out(s / 0.8) * 0.28), 2.4 + s * 0.5, 1, 0.6 * out(s / 0.3) * (1 - clamp((s - 1.5) / 1.2)), rgb, n);
    // 飛散的星：帶尾巴，越遠越大，像往你面前飛
    x.lineCap = 'round';
    for (let i = 0; i < q.shard.length; i += thin) {
      const f = q.shard[i], l = s / (f.l * 1.7); if (l >= 1) continue;
      const d = out(l) * far * f.v, b = out(Math.max(0, l - 0.07)) * far * f.v, C = Math.cos(f.a), S = Math.sin(f.a), a = (1 - l) ** 1.2, z = f.s * (1 + d / far * 1.6), c = f.g ? GOLD : rgb, drop = l * l * 46;
      x.globalAlpha = a * 0.75; x.strokeStyle = `rgb(${c})`; x.lineWidth = z * 0.16; x.beginPath(); x.moveTo(X + C * b, Y + S * b + drop); x.lineTo(X + C * d, Y + S * d + drop); x.stroke();
      put(x, c, X + C * d, Y + S * d + drop, z * 2, z * 2, a);
    }
    // 第六階起：彗星繞著光柱往上
    if (n > 4) for (let i = 0; i < 3; i++) for (let j = 0; j < 16; j += thin) {
      const u = s / 1.9 - j * 0.012 - i * 0.05; if (u <= 0 || u >= 1) continue;
      const a = u * 9 + (i / 3) * TAU, e = 1 - j / 16; put(x, i % 2 ? rgb : GOLD, X + Math.cos(a) * W * (0.36 - u * 0.1), H * (0.92 - u * 1.05) + Math.sin(a) * 16, 26 * e, 26 * e, e * Math.sin(u * Math.PI));
    }
    // 最後一階：二十二張塔羅牌從光裡飛出來
    if (n > 6 && card.naturalWidth) { x.globalCompositeOperation = 'source-over'; for (let i = 0; i < 22; i += thin) {
      const l = clamp((s - 0.12 - i * 0.03) / 2.2); if (l <= 0 || l >= 1) continue;
      const a = i * 2.4 + l * 1.7, d = out(l) * far * 0.95, h = 34 + d * 0.16, w = h * 0.58 * Math.cos(l * 7 + i);
      x.save(); x.translate(X + Math.cos(a) * d * 0.8, Y + Math.sin(a) * d); x.rotate(a * 0.4); x.globalAlpha = Math.min(1, l * 8) * (1 - l) ** 0.7; x.drawImage(card, -w / 2, -h / 2, w, h); x.restore();
    } x.globalCompositeOperation = 'lighter'; }
    // 星塵慢慢落下
    for (let i = 0; i < q.dust.length; i += thin) { const f = q.dust[i], y = f.y + s * H * f.v * 2; put(x, i % 3 ? GOLD : rgb, f.x + Math.sin(s * 1.3 + f.p) * 12, y, f.s * 2, f.s * 2, clamp(s - 0.6) * fade * (0.45 + 0.4 * Math.sin(s * 5 + f.p))); }
    // 閃光只有一下，馬上退掉
    const fl = (1 - clamp(s / 0.55)) ** 1.7; put(x, GOLD, X, Y, W * 3.4, 26 * fl + 2, fl);
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = fl * 0.94; x.fillStyle = '#fff8e2'; x.fillRect(0, 0, W, H);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; run = null; cv.hidden = name.hidden = true; name.innerHTML = ''; $('#pet').classList.remove('rising'); }

  return {
    get on() { return !!run; },
    stop,
    // at()：牠的中心在螢幕哪裡。等光聚完、暗下來才回來，這時候換上新的樣子
    async gather(at, n, rgb) {
      begin(at, n, rgb); $('#pet').classList.add('rising'); sound.rise(RISE.gather / 1000);
      await sleep(RISE.gather + RISE.hush);
    },
    burst(small, big, y) {
      const q = run; if (!q) return;
      q.hit = performance.now(); sound.boom(q.n);
      setTimeout(() => {
        if (run !== q) return;
        name.innerHTML = `<small>${small}</small><b>${[...big].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</b>`; name.style.top = `${y}px`; name.hidden = false;
      }, RISE.title);
      setTimeout(() => { if (run === q) { $('#pet').classList.remove('rising'); name.classList.add('bye'); setTimeout(() => { name.classList.remove('bye'); if (run === q || !run) name.hidden = true; }, 450); } }, RISE.back);
    },
  };
})();
