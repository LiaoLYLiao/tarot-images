'use strict';

// 守護者的記性：陪你看牌說的話、問起上次的事、牠的日記、每月星座。文字在 js/pet-cards.js

/* ================= 陪你看牌 ================= */
// 同一次解讀每次打開都說同一句
function cardLine(char, p, t = 0) {
  const v = PET_VOICE[char];
  if (p.card.major && !p.reversed) return v.major[CARDS.filter((c) => c.major).indexOf(p.card)];
  const two = v.say[CARD_MOOD[p.card.file + (p.reversed ? '-r' : '')]];
  return two[Math.floor(t / 1000) % two.length];
}
const petVoice = (() => {
  const known = (key) => (pet.data.char === key ? pet.data : pet.data.friends?.[key]);
  function inner(key, p, t) {
    const g = known(key), c = petInfo(key);
    return `<div class="pv-main">${petArt(key, g ? g.stage : 0)}<p>${g ? `<small>${esc(g.name)}看著「${p.card.zh}」說</small>「${cardLine(key, p, t)}」` : `<small>還沒認識的${c.zh}</small>${STORY_OWN[key].hook}<br>等你們見過面，牠也會陪你看牌。`}</p></div>
      <div class="pv-who" role="group" aria-label="換一位守護者來看">${PET_CHARS.map((x) => `<button data-voice="${x.key}" class="${x.key === key ? 'on' : ''} ${known(x.key) ? '' : 'far'}" aria-label="${known(x.key) ? `聽${esc(known(x.key).name)}怎麼說` : `還沒認識的${x.zh}`}">${petArt(x.key, known(x.key)?.stage || 0)}</button>`).join('')}</div>`;
  }
  let now = null;
  $('#sheet').addEventListener('click', (e) => {
    const b = e.target.closest('[data-voice]');
    if (!b || !now) return;
    b.closest('.pv').innerHTML = inner(b.dataset.voice, now.p, now.t);
    sound.unlock(); sound.tick();
  });
  return {
    html(reading, p) {
      if (!pet.data || gentle.risky(reading.question)) return '';
      now = { p, t: reading.t || 0 };
      return `<section class="pv">${inner(pet.data.char, p, now.t)}</section>`;
    },
  };
})();

/* ================= 牠記得你問過的事 ================= */
// 占卜過了 from～to 天，守護者會問一次「後來怎麼樣」。一天最多問一件，不回答也沒關係，不給星星、不追問
const RECALL = { from: 3, to: 14 };
const recall = (() => {
  const DAY = 864e5, KEY = 'starSea.asked';
  const daysAgo = (t) => Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / DAY);
  let force = false; // 校準工具用：不用等三天
  return {
    WORDS: ['更難了', '差不多', '好一點了'],
    next() {
      if (!force && store.get(KEY, '') === dayKey(Date.now())) return null;
      return store.get(HISTORY_KEY, []).find((h) => {
        const d = daysAgo(h.t);
        return SPREADS[h.spread] && !['one', 'quick'].includes(h.spread) && h.after === undefined && (h.question || h.topic !== 'general')
          && !gentle.risky(h.question) && (force || (d >= RECALL.from && d <= RECALL.to));
      }) || null;
    },
    when(h) { const d = daysAgo(h.t); return d >= 14 ? '兩週前' : d >= 7 ? '上週' : d > 1 ? `${d} 天前` : d ? '昨天' : '今天'; },
    what: (h) => (h.question ? `「${h.question}」` : `${(TOPICS[h.topic] || TOPICS.general).zh}的事`),
    // n：2 好一點了、1 差不多、0 更難了、-1 先不說
    answer(h, n) { updateHistory(h.id, { after: n, afterT: Date.now() }); store.set(KEY, dayKey(Date.now())); force = false; },
    force() { force = true; if (this.next()) return true; force = false; return false; },
  };
})();

/* ================= 牠的日記 ================= */
// 只整理這台裝置上已經有的紀錄，從認識牠的那天寫起
function petDiary(char, g) {
  const days = {}, v = PET_VOICE[char].diary, from = new Date(g.born).setHours(0, 0, 0, 0), limit = Date.now() - 60 * 864e5;
  const put = (t, rank, text, tone) => { if (t < from || t < limit) return; const d = (days[dayKey(t)] ||= { list: [], tone: {} }); d.list.push([rank, text]); if (tone) d.tone[tone] = 1; };
  put(g.born, 0, '我們認識的第一天。');
  Object.values(dailyByDay()).forEach((h) => { const p = readingFromHistory(h).picks[0]; if (p) put(h.t, 1, `你抽到「${p.card.zh}」${p.reversed ? '，是倒著的' : ''}。`); });
  store.get(HISTORY_KEY, []).forEach((h) => {
    if (!SPREADS[h.spread] || h.spread === 'one' || gentle.risky(h.question)) return;
    if (h.question) put(h.t, 2, `你問牌：「${esc(h.question)}」`);
    if (h.after >= 0) put(h.afterT, 4, `我問起${h.question ? `「${esc(h.question)}」` : recall.what(h)}。你說，${recall.WORDS[h.after]}。`, h.after === 2 ? 'good' : h.after ? '' : 'low');
  });
  Object.entries(pet.data.moods).forEach(([k, m]) => put(new Date(`${k}T12:00`).getTime(), 3, `你說今天${PET_MOODS[m]}${moodLog.feelOf(k).length ? `，還說了${moodLog.feelOf(k).map((x) => `「${x}」`).join('')}` : ''}。`, m <= 1 ? 'good' : m >= 3 ? 'low' : ''));
  vow.all().filter((x) => x.done).forEach((x) => put(x.t, 5, `你答應過：${x.act}。${x.done === 1 ? '做到了' : '做了一點'}。`, 'kept'));
  (pet.data.log || []).filter((x) => x.who === char).forEach((x) => put(x.t, 6, `我長大了，走到「${rankOf(char, x.n)}」了。`));
  const keys = Object.keys(days).sort().reverse(), used = {}; // 同一種口氣的兩句輪流寫
  return `<p class="pi-hook">${v.in}</p>${keys.map((k) => {
    const d = days[k], [, m, day] = k.split('-').map(Number), tone = ['kept', 'low', 'good'].find((x) => d.tone[x]);
    return `<article><h4>${m} 月 ${day} 日</h4>${d.list.sort((a, b) => a[0] - b[0]).map((x) => `<p>${x[1]}</p>`).join('')}${tone ? `<p class="own">${v[tone][(used[tone] = (used[tone] || 0) + 1) % 2]}</p>` : ''}</article>`;
  }).join('')}`;
}

/* ================= 每月星座 ================= */
// 一天一顆星：角度是日期，離中心越遠，那天的牌越順；連起來就是這個月獨有的星座
const STARMAP_MIN = 3;
const monthDaily = (y, m) => Object.values(dailyByDay()).filter((h) => { const d = new Date(h.t); return d.getFullYear() === y && d.getMonth() === m; }).sort((a, b) => a.t - b.t);

function monthWords(entries, y, m) {
  const picks = entries.map((h) => readingFromHistory(h).picks[0]).filter(Boolean), out = [];
  const top = (arr) => Object.entries(arr.reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1])[0];
  const [card, n] = top(picks.map((p) => p.card.zh)), [el, en] = top(picks.map((p) => p.card.element));
  out.push(n > 1 ? `「${card}」來找過你 ${n} 次。` : `${picks.length} 天，${picks.length} 張不一樣的牌。`);
  if (en > 1) out.push(`${ELEMENTS[el].zh}元素最多，${ELEMENTS[el].desc}。`);
  const key = `${y}-${String(m + 1).padStart(2, '0')}-`, moods = Object.entries(pet.data?.moods || {}).filter(([k]) => k.startsWith(key)).sort().map((x) => x[1]);
  if (moods.length >= 6) {
    const half = moods.length >> 1, avg = (a) => a.reduce((s, x) => s + x, 0) / a.length, d = avg(moods.slice(0, half)) - avg(moods.slice(-half));
    out.push(d > 0.4 ? '後半個月，心情比前面輕了一點。' : d < -0.4 ? '後半個月比較累。辛苦了。' : `心情大多是「${PET_MOODS[top(moods)[0]]}」，很平穩。`);
  } else if (moods.length) out.push(`你說得最多的是「${PET_MOODS[top(moods)[0]]}」。`);
  const kept = vow.all().filter((x) => x.done && dayKey(x.t).startsWith(key)).length;
  if (kept) out.push(`做到了 ${kept} 個約定。`);
  return out;
}

async function renderMonthMap(y, m, entries) {
  const W = 1080, H = 1350, CX = W / 2, CY = 600, R = 400, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d'), SERIF = '"Noto Serif TC", serif', DISPLAY = '"Cinzel", serif';
  const words = monthWords(entries, y, m), g = pet.data, title = `${y} 年 ${m + 1} 月`;
  const foot = '一天一顆星，離中心越遠，那天的牌越順';
  try { await Promise.all([document.fonts.load(`40px ${SERIF}`, words.join('') + title + foot + (g?.name || '') + '的星座和你空塔羅·'), document.fonts.load(`500 40px ${DISPLAY}`, 'STAR TAROT 0123456789')]); } catch { /* 字型載入失敗就用系統字 */ }
  const bg = ctx.createRadialGradient(CX, CY, 60, CX, CY, 900);
  bg.addColorStop(0, '#241c5c'); bg.addColorStop(0.5, '#100c34'); bg.addColorStop(1, '#070518');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  let seed = y * 12 + m + 7; const prng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 280; i++) { const s = 3 + prng() * 11; ctx.globalAlpha = 0.12 + prng() * 0.5; ctx.drawImage(SPRITES.star, prng() * W, prng() * H, s, s); }
  ctx.globalCompositeOperation = 'source-over';
  // 守護者淡淡地在星座後面
  if (g) {
    const src = petSrc(g.char, g.stage), img = await loadImg(window.PET_DATA?.[src] || src);
    if (img) { const h = 460, w = (h * img.width) / img.height; ctx.globalAlpha = 0.34; ctx.drawImage(img, CX - w / 2, CY - h / 2, w, h); }
  }
  ctx.globalAlpha = 1;
  // 星盤
  const days = new Date(y, m + 1, 0).getDate(), at = (d, r) => { const a = ((d - 1) / days) * Math.PI * 2 - Math.PI / 2; return [CX + Math.cos(a) * r, CY + Math.sin(a) * r]; };
  [[R + 8, 0.55, 2], [R + 62, 0.35, 1.5], [R * 0.7, 0.14, 1], [R * 0.45, 0.12, 1]].forEach(([r, a, w]) => { ctx.strokeStyle = `rgba(232,200,119,${a})`; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(CX, CY, r, 0, 7); ctx.stroke(); });
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const has = new Set(entries.map((h) => new Date(h.t).getDate()));
  for (let d = 1; d <= days; d++) {
    const [x, yy] = at(d, R + 35);
    ctx.font = `500 24px ${DISPLAY}`; ctx.fillStyle = has.has(d) ? '#f3d88f' : 'rgba(200,190,230,.38)'; ctx.fillText(d, x, yy);
  }
  // 星與連線
  const pts = entries.map((h) => { const p = readingFromHistory(h).picks[0]; return p && { p, xy: at(new Date(h.t).getDate(), R * (0.42 + ((flowOf(p) + 2) / 4) * 0.52)) }; }).filter(Boolean);
  ctx.strokeStyle = 'rgba(255,236,190,.75)'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.shadowColor = 'rgba(255,220,140,.9)'; ctx.shadowBlur = 16;
  ctx.beginPath(); pts.forEach(({ xy }, i) => (i ? ctx.lineTo(...xy) : ctx.moveTo(...xy))); ctx.stroke();
  ctx.shadowBlur = 0;
  pts.forEach(({ p, xy: [x, yy] }) => {
    const r = p.card.major ? 17 : 10, col = ELEMENTS[p.card.element].color, halo = ctx.createRadialGradient(x, yy, 0, x, yy, r * 4);
    halo.addColorStop(0, col); halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.6; ctx.fillStyle = halo; ctx.fillRect(x - r * 4, yy - r * 4, r * 8, r * 8); ctx.globalAlpha = 1;
    ctx.fillStyle = '#fffaf0'; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, q = i % 2 ? r * 0.42 : r * 1.5; ctx.lineTo(x + Math.cos(a) * q, yy + Math.sin(a) * q); }
    ctx.closePath(); ctx.fill();
  });
  // 文字
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f3d88f'; ctx.font = `600 50px ${SERIF}`; ctx.letterSpacing = '6px'; ctx.fillText(title, CX, 92); ctx.letterSpacing = '0px';
  ctx.fillStyle = '#f4ecd8'; ctx.font = `36px ${SERIF}`;
  words.slice(0, 4).forEach((l, i) => ctx.fillText(l, CX, 1132 + i * 50));
  if (g) { ctx.fillStyle = '#c9bfe6'; ctx.font = `27px ${SERIF}`; ctx.fillText(`${g.name}和你的星座`, CX, 136); }
  ctx.fillStyle = '#9a92bb'; ctx.font = `22px ${SERIF}`; ctx.fillText(`${foot} · 星空塔羅`, CX, H - 28);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
const openMonthMap = (y, m, entries = monthDaily(y, m)) => showShare(() => renderMonthMap(y, m, entries), `star-map-${y}-${String(m + 1).padStart(2, '0')}.png`);
// 試玩版的示範：用隨機的牌畫一張，不會存進紀錄
function demoMonthMap() {
  const d = new Date(), y = d.getFullYear(), m = d.getMonth(), list = [];
  for (let i = 1; i <= new Date(y, m + 1, 0).getDate(); i++) if (rand() < 0.75) list.push({ t: new Date(y, m, i, 9).getTime(), spread: 'one', topic: 'general', picks: [{ file: CARDS[Math.floor(rand() * CARDS.length)].file, reversed: rand() < 0.5, slot: 0 }] });
  openMonthMap(y, m, list);
}
