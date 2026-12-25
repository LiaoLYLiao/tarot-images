'use strict';

// 心情日記：一句話就好，也可以多說一點（感受、和什麼有關、寫下來），之後能回顧。
// 只存在這台裝置；邊選邊存，中途離開也不會不見。每天最新的一筆同時寫進 pet.data.moods，給旅程和牠的日記用。
const FEELS = {
  good: ['開心', '平靜', '放鬆', '踏實', '感激', '期待', '有成就感', '被在乎', '好奇', '自由'],
  mid: ['平淡', '安穩', '放空', '猶豫', '有點悶', '想一個人', '心不在焉', '說不上來'],
  low: ['疲憊', '委屈', '焦慮', '生氣', '孤單', '失望', '自責', '害怕', '壓力大', '沒力氣', '羨慕', '想哭'],
};
const ABOUTS = ['工作', '課業', '感情', '家人', '朋友', '身體', '睡眠', '錢', '自己', '沒有原因'];
const MOOD_ASK = ['今天哪一刻，你最想留下來？', '是什麼讓今天還不錯？', '普通的一天裡，有沒有一件小事？', '今天最耗力氣的是哪一件？', '發生了什麼？寫多少都可以。'];

const moodLog = (() => {
  const KEY = 'starSea.journal', box = $('#moodBox'), DOW = '日一二三四五六';
  let list = store.get(KEY, []), cur = null, more = false, month = null, filter = '', told = false;
  const day = (e) => dayKey(e.t), today = () => dayKey(Date.now());
  const kind = (m) => (m < 2 ? 'good' : m < 3 ? 'mid' : 'low');
  const of = (k) => list.filter((e) => day(e) === k).sort((a, b) => b.t - a.t);
  function save() {
    list = list.slice(0, 2000);
    if (!store.set(KEY, list) && !told) { told = true; pet.toast('這台裝置的空間滿了，這一筆可能存不下來'); }
  }
  // 每天以最新的一筆為準
  function sync(k) { if (!pet.data) return; const e = of(k)[0]; if (e) pet.data.moods[k] = e.m; else delete pet.data.moods[k]; pet.keep(); }

  /* ----- 記錄 ----- */
  const chips = (name, all, on) => all.map((x) => `<button data-${name}="${x}" aria-pressed="${on.includes(x)}" class="${on.includes(x) ? 'on' : ''}">${x}</button>`).join('');
  function pick() {
    box.innerHTML = `<div class="mood-in"><h3>${cur && day(cur) !== today() ? '那天過得如何？' : '今天過得如何？'}</h3><p>說一聲就好，也可以多說一點。</p>
      <div id="petMoods" role="group" aria-label="心情">${PET_MOODS.map((m, i) => `<button data-i="${i}" class="${cur?.m === i ? 'on' : ''}">${m}</button>`).join('')}</div>
      <button data-x>${cur ? '不改了' : '先不說'}</button>${cur || !any() ? '' : '<button data-look>看以前的心情</button>'}</div>`;
  }
  function tell() {
    const k = kind(cur.m), rest = Object.keys(FEELS).filter((x) => x !== k).flatMap((x) => FEELS[x]);
    const open = more || cur.feel.some((x) => rest.includes(x));
    box.innerHTML = `<div class="mood-in tell"><h3>${PET_MOODS[cur.m]}<button data-level>改一下</button></h3>
      <h4>更像哪一種感覺？<small>可以選好幾個</small></h4><div class="mood-chips" role="group" aria-label="感受">${chips('feel', open ? [...FEELS[k], ...rest] : FEELS[k], cur.feel)}${open ? '' : '<button data-more class="more">其他感受</button>'}</div>
      <h4>和什麼有關？</h4><div class="mood-chips" role="group" aria-label="和什麼有關">${chips('about', ABOUTS, cur.about)}</div>
      <h4>想多說一點嗎？</h4><textarea id="moodNote" maxlength="500" rows="4" placeholder="${MOOD_ASK[cur.m]}" aria-label="寫下來">${esc(cur.note)}</textarea>
      <p>都不填也可以。只存在這台裝置，不會給別人看。</p>
      <button class="primary" data-done>記下來</button>
      <div class="mood-foot">${day(cur) === today() ? '<button data-new>另外記一筆</button>' : ''}<button data-look>看以前的心情</button></div></div>`;
  }
  function open(id) {
    cur = id ? list.find((e) => e.id === id) : of(today())[0] || null; more = false;
    // 舊版只記了一個心情，沒有內容：接著補成一筆
    if (!cur && !id && pet.data?.moods[today()] >= 0) { cur = make(pet.data.moods[today()]); save(); }
    cur ? tell() : pick();
    box.hidden = false; box.scrollTop = 0;
  }
  const make = (m) => { const e = { id: `${Date.now()}${Math.floor(Math.random() * 1e3)}`, t: Date.now(), m, feel: [], about: [], note: '' }; list.unshift(e); return e; };
  function close(say) {
    const e = cur, back = !sheet.hidden;
    if (e) { const n = $('#moodNote'); if (n) { e.note = n.value.trim(); save(); } }
    box.hidden = true; box.innerHTML = ''; cur = null;
    if (back) review(); // 從回顧頁來改的，回到回顧頁
    else if (e && say) pet.heard(e);
    if (e && gentle.risky(e.note)) gentle.care('talk');
  }
  box.addEventListener('input', (ev) => { if (cur && ev.target.id === 'moodNote') { cur.note = ev.target.value; save(); } });
  box.addEventListener('click', (ev) => {
    if (ev.target === box) return close(!!cur);
    const b = ev.target.closest('button'), d = b?.dataset;
    if (!b) return;
    if ('x' in d) { if (cur) return tell(); return close(false); }
    if ('done' in d) return close(true);
    if ('look' in d) { close(false); filter = ''; month = null; return review(); }
    if ('new' in d) { cur.note = $('#moodNote').value.trim(); save(); cur = null; return pick(); }
    sound.unlock(); sound.tick();
    if (d.i) {
      const first = !cur;
      if (cur) cur.m = +d.i; else cur = make(+d.i);
      save(); sync(day(cur)); more = false; box.scrollTop = 0; tell();
      if (first) pet.earn('mood');
      return;
    }
    if ('level' in d) { cur.note = $('#moodNote').value.trim(); return pick(); }
    if ('more' in d) { more = true; cur.note = $('#moodNote').value; const y = box.scrollTop; tell(); box.scrollTop = y; return; }
    for (const k of ['feel', 'about']) if (d[k]) {
      const on = !cur[k].includes(d[k]);
      cur[k] = on ? [...cur[k], d[k]] : cur[k].filter((x) => x !== d[k]);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); save();
    }
  });

  /* ----- 回顧 ----- */
  // 舊的紀錄只有心情，沒有內容，也一起列出來
  const all = () => {
    const has = new Set(list.map(day));
    return [...list, ...Object.entries(pet.data?.moods || {}).filter(([k]) => !has.has(k)).map(([k, m]) => ({ id: '', t: new Date(`${k}T12:00`).getTime(), m, feel: [], about: [], note: '' }))].sort((a, b) => b.t - a.t);
  };
  const any = () => list.length > 0 || Object.keys(pet.data?.moods || {}).length > 0;
  const count = (arr) => Object.entries(arr.reduce((o, x) => ((o[x] = (o[x] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1]);
  const avg = (a) => a.reduce((s, e) => s + e.m, 0) / a.length;
  // 只說數得出來的：至少三次才說，也不說誰造成誰
  function words(es) {
    const out = [], feel = count(es.flatMap((e) => e.feel))[0], mean = es.length ? avg(es) : 0;
    if (feel?.[1] > 1) out.push(`你最常說的感受是「${feel[0]}」，${feel[1]} 次。`);
    const tied = count(es.flatMap((e) => e.about)).filter(([, n]) => n >= 3).map(([a]) => [a, avg(es.filter((e) => e.about.includes(a))) - mean]);
    const hard = tied.filter((x) => x[1] >= 0.5).sort((a, b) => b[1] - a[1])[0], ease = tied.filter((x) => x[1] <= -0.5).sort((a, b) => a[1] - b[1])[0];
    if (hard) out.push(`提到「${hard[0]}」的時候，心情常常比較重。`);
    if (ease) out.push(`提到「${ease[0]}」的時候，心情常常比較輕。`);
    const kept = new Set(vow.all().filter((v) => v.done).map((v) => dayKey(v.t))), did = es.filter((e) => kept.has(day(e))), not = es.filter((e) => !kept.has(day(e)));
    if (did.length >= 3 && not.length >= 3 && avg(not) - avg(did) >= 0.4) out.push('做到約定的日子，心情比其他天好一點。');
    if (!out.length) out.push(es.length < 3 ? '再多記幾天，這裡會慢慢看出你的樣子。' : `心情最常是「${PET_MOODS[count(es.map((e) => e.m))[0][0]]}」。`);
    return out;
  }
  const tag = (x) => `<button data-tag="${x}">${x}</button>`;
  function entry(e, year) {
    const d = new Date(e.t), time = e.id ? ` ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '';
    return `<article class="mood-log" data-day="${day(e)}"><h4><i class="mood-dot m${e.m}"></i>${PET_MOODS[e.m]}<small>${year ? `${d.getFullYear()} 年 ` : ''}${d.getMonth() + 1} 月 ${d.getDate()} 日（${DOW[d.getDay()]}）${time}</small></h4>
      ${e.feel.length || e.about.length ? `<div class="mood-tags">${[...e.feel, ...e.about].map(tag).join('')}</div>` : ''}${e.note ? `<p>${esc(e.note)}</p>` : ''}
      ${e.id ? `<div class="mood-edit"><button data-edit="${e.id}">改一下</button><button data-drop="${e.id}">刪除</button></div>` : ''}</article>`;
  }
  function review(step = 0) {
    const now = new Date(), es = all();
    month = month || new Date(now.getFullYear(), now.getMonth(), 1);
    if (step) month = new Date(month.getFullYear(), month.getMonth() + step, 1);
    const y = month.getFullYear(), m = month.getMonth(), next = month < new Date(now.getFullYear(), now.getMonth(), 1);
    const mine = es.filter((e) => { const d = new Date(e.t); return d.getFullYear() === y && d.getMonth() === m; }), by = {};
    mine.forEach((e) => (by[day(e)] ||= e)); // 由新到舊，留下當天最新的
    let html;
    if (filter) {
      const hit = es.filter((e) => e.feel.includes(filter) || e.about.includes(filter));
      html = `<h2>「${filter}」</h2><p class="q">出現過 ${hit.length} 次。</p><button class="mood-back" data-all>← 看全部</button>${hit.map((e) => entry(e, true)).join('')}`;
    } else {
      const cells = [...DOW].map((x) => `<div class="cal-dow">${x}</div>`).join('') + '<div></div>'.repeat(month.getDay()) + Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => {
        const k = dayKey(new Date(y, m, i + 1)), e = by[k];
        return e ? `<button class="mood-day" data-jump="${k}" aria-label="${m + 1} 月 ${i + 1} 日，${PET_MOODS[e.m]}"><i class="mood-dot m${e.m}"></i><span>${i + 1}</span></button>` : `<div class="mood-day${k === today() ? ' now' : ''}"><i class="mood-dot"></i><span>${i + 1}</span></div>`;
      }).join('');
      const tags = count(mine.flatMap((e) => [...e.feel, ...e.about])).slice(0, 8);
      html = `<div class="cal-head"><button data-month="-1" aria-label="上個月">‹</button><h2>${y} 年 ${m + 1} 月</h2><button data-month="1" aria-label="下個月" ${next ? '' : 'disabled'}>›</button></div>
        <div class="mood-cal">${cells}</div><div class="mood-key">${PET_MOODS.map((x, i) => `<span><i class="mood-dot m${i}"></i>${x}</span>`).join('')}</div>
        ${mine.length ? `<h3>這個月的你</h3>${[`記了 ${Object.keys(by).length} 天。`, ...words(mine)].map((x) => `<p class="note-line">${x}</p>`).join('')}
        ${tags.length ? `<div class="mood-tags sum">${tags.map(([x, n]) => `<button data-tag="${x}">${x}<small>${n}</small></button>`).join('')}</div>` : ''}
        ${mine.some((e) => gentle.risky(e.note)) || Object.values(by).filter((e) => e.m === 4).length >= 4 ? '<button class="talk-strip" data-talk>如果心裡很難受，先找一個人說說話。1925，24 小時都有人在。</button>' : ''}
        <h3>每一天</h3>${mine.map((e) => entry(e)).join('')}` : `<p class="other">這個月還沒有記下心情。</p>`}
        ${pet.data && !next && !by[today()] ? '<button class="primary mood-add" data-add>說說今天的心情</button>' : ''}`;
    }
    sheetReading = null;
    sheet.querySelector('.sheet-content').innerHTML = `${tabsHTML('mood')}${html}`;
    if (sheet.hidden || step || filter) sheet.querySelector('.sheet-body').scrollTop = 0;
    sheet.hidden = false;
  }
  sheet.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'), d = b?.dataset;
    if (!b) return;
    if (d.month) review(+d.month);
    else if (d.jump) { const a = sheet.querySelector(`.mood-log[data-day="${d.jump}"]`); a?.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' }); a?.classList.add('look'); setTimeout(() => a?.classList.remove('look'), 1800); }
    else if (d.tag) { filter = d.tag; review(); }
    else if ('all' in d) { filter = ''; review(); sheet.querySelector('.sheet-body').scrollTop = 0; }
    else if (d.edit) open(d.edit);
    else if ('add' in d && b.classList.contains('mood-add')) open();
    else if (d.drop) {
      if (!d.sure) { d.sure = '1'; b.textContent = '再按一次刪除'; setTimeout(() => { if (b.isConnected) { delete d.sure; b.textContent = '刪除'; } }, 4000); return; }
      const e = list.find((x) => x.id === d.drop);
      list = list.filter((x) => x !== e); save(); if (e) sync(day(e)); review();
    }
  });
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    open, review: () => { filter = ''; month = null; review(); }, words,
    feelOf: (k) => [...new Set(of(k).flatMap((e) => e.feel))].slice(0, 3),
    clear() { list = []; save(); },
    all: () => list,
  };
})();
