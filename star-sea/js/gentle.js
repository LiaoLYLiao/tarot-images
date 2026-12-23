'use strict';

// 兩件溫柔的事：看到想傷害自己的字句時先不解牌；同一題剛問過時，先拿出上次的答案
const gentle = (() => {
  const RISK = /不想活(?![在成得])|想死(?![你妳他她它])|我去死|想去死|讓我死|自殺|自杀|輕生|了結自己|了結生命|結束(我|自己|這條|我自己)?的?(生命|性命)|結束這?一切|活不下去|不如死|死了算|活著(好累|很累|沒意思|沒有?意義|幹嘛)|從這個世界消失|想要?消失$|傷害自己|自殘|割腕|燒炭|kill myself|suicid|want to die/i;
  const DAY = 864e5;
  const el = document.createElement('div');
  el.id = 'softSheet'; el.hidden = true;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  document.body.appendChild(el);
  let done = null;
  function show(html) {
    done?.('');
    el.innerHTML = `<div class="ps-box soft"><button class="ps-x" data-r="" aria-label="關閉">✕</button>${html}</div>`;
    el.hidden = false; el.scrollTop = 0;
    return new Promise((ok) => (done = ok));
  }
  function finish(r) { el.hidden = true; const f = done; done = null; f?.(r); }
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b || e.target === el) finish(b ? b.dataset.r : ''); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.hidden) finish(''); });

  const risky = (text) => !!text && RISK.test(text.replace(/\s+/g, ' '));
  // mode：ask 是抽牌前（可以繼續）；talk 是自己想找人說話
  const care = (mode) => show(`<h3>${mode === 'ask' ? '先不抽牌，好嗎' : '找一個人說說話'}</h3>
    <p class="ps-lead">${mode === 'ask' ? '牠看見你寫的這句話，把牌輕輕放下了。如果你或身邊的人正想著傷害自己，現在最需要的不是牌，是一個能聽你說話的人。' : '難受的時候，不用一個人撐著。下面都有人在聽，不用先想好要說什麼。'}</p>
    <a class="call" href="tel:1925"><b>1925</b><span>安心專線<small>24 小時，免付費</small></span></a>
    <a class="call" href="tel:1995"><b>1995</b><span>生命線<small>24 小時</small></span></a>
    <p>有立即的危險，請打 119 或 110。人不在台灣，可以到 findahelpline.com 找當地的專線。</p>
    ${mode === 'ask' ? '<button data-r="sit" class="wide">先陪我坐一下</button><button data-r="go" class="plain">我不是這個意思，繼續</button>' : ''}`);

  // 只差標點或幾個字也算同一題
  const norm = (q) => q.replace(/[\s\p{P}\p{S}]/gu, '').replace(/[嗎呢啊呀吧]+$/, '').toLowerCase();
  const pairs = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; };
  function same(a, b) {
    a = norm(a); b = norm(b);
    if (!a || !b) return false;
    if (a === b) return true;
    if (Math.min(a.length, b.length) < 5) return false;
    const x = pairs(a), y = pairs(b); let hit = 0;
    x.forEach((n, k) => (hit += Math.min(n, y.get(k) || 0)));
    return (2 * hit) / (a.length + b.length - 2) >= 0.75;
  }
  const last = (q) => store.get(HISTORY_KEY, []).find((h) => h.question && SPREADS[h.spread] && Date.now() - h.t < 7 * DAY && same(h.question, q));

  // 抽牌前看一眼問題；回傳 true 才開始洗牌
  async function check(q) {
    if (risky(q)) {
      const r = await care('ask');
      if (r === 'sit') { $('#question').value = ''; pet.open(); }
      return r === 'go';
    }
    const h = q && last(q);
    if (!h) return true;
    const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(h.t).setHours(0, 0, 0, 0)) / DAY);
    const picks = readingFromHistory(h).picks.sort((a, b) => a.slot - b.slot);
    const r = await show(`<h3>這一題，牌回答過了</h3>
      <p class="ps-lead">${days > 1 ? `${days} 天前` : days ? '昨天' : '今天'}你問過「${esc(h.question)}」。短時間內再問一次，答案容易互相打架。</p>
      <div class="soft-cards">${picks.slice(0, 5).map((p) => `<img class="${p.reversed ? 'rev' : ''}" src="${thumb(p.card)}" alt="${p.card.zh}">`).join('')}</div>
      <button data-r="look" class="wide">看上次的解讀</button><button data-r="edit" class="wide thin">換個問法</button><button data-r="go" class="plain">還是想再抽一次</button>`);
    if (r === 'look') openSheet(readingFromHistory(h), 'history');
    if (r === 'edit') $('#question').focus();
    return r === 'go';
  }
  return { risky, care, check, same };
})();
