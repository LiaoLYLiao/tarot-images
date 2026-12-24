'use strict';

// 你的旅程：把一週的每日一牌、取過的名字、心情和約定，串成一篇以你為主角的小故事。
// 不用 AI：每句都是寫好的，只換上你自己的牌和字。只整理這台裝置上已經有的紀錄。
// 骨架：出發 → 同伴 → 難關 → 你做的事 → 抵達 → 牌留下的話。每一段都接著上一段，讀起來才是一個故事

const TRIP = { min: 3, keep: 12 }; // 一週抽滿幾天才寫得成；最多往回列幾週

// 大牌正位：路上看見的樣子，順序同愚者到世界
const TRIP_MAJOR = ['懸崖邊有風，你把行李減到只剩一個。', '桌上什麼都有。你伸手，先拿起一樣。', '簾子後面有光。你沒有掀開，坐下來聽。', '麥子長到腰那麼高。你躺下去，它們替你擋風。',
  '石椅很硬，你坐直了。遠處的路，一條一條看得清楚。', '有人把用舊的鑰匙交給你，說門一直都在。', '兩條路口都有花香。你停下來，問自己的手想牽誰。', '兩匹馬想去不同的地方。你收緊韁繩，牠們一起動了。',
  '獅子低下頭。你的手放在牠額上，沒有用力。', '山上只有一盞燈。燈是你提著的。', '輪子轉了半圈。昨天在下面的，今天到了上面。', '天秤停了下來。你看著指針，沒有替自己多加一點。',
  '你倒掛在樹上。原來從這裡看，河是往天上流的。', '一扇門在身後關上。灰塵落下來，很安靜。', '兩杯水倒來倒去，一滴也沒有灑。', '鍊子其實很鬆。你低頭看見了。',
  '塔頂掉下一塊石頭，接著是第二塊。露出來的，是天空。', '水邊只有你和星星。你捧起水，也捧起了一點光。', '路彎進霧裡，月亮只照得到前面三步。你走了三步。', '太陽出來了，影子短短地縮在腳邊。',
  '有人在遠處吹號。你認得，那是在叫你的名字。', '你繞了一大圈，站回一開始的地方。風景不一樣了。'];
// 其他的牌：照牌現在在說的處境（CARD_MOOD），每種兩句，同一篇裡不重複
const TRIP_ROAD = {
  start: ['門沒有鎖。你推開它，外面還很早。', '你在空白的紙上，畫下第一筆。'],
  wait: ['你在岸邊坐下。船還小小的，在很遠的地方。', '種子埋下去了，土面上什麼都還看不到。'],
  choose: ['路在這裡分成兩條，都看不到盡頭。', '你手上有兩把鑰匙，門只有一扇。'],
  tired: ['行李變重了。你把它放下來，靠著坐了一會。', '燈油快用完了，你把火轉小一點。'],
  worry: ['夜很長。你把同一件事想了好幾遍。', '風吹動門，你以為有人來了。'],
  hurt: ['杯子倒了，水流了一地。你蹲下來，沒有急著擦。', '下雨了。你沒有傘，慢慢走。'],
  heal: ['繃帶拆下來，底下的皮膚是新的。', '窗戶打開一條縫，悶了很久的空氣動了。'],
  joy: ['有人在路邊擺了桌子，多放了一副碗筷。', '遠處有燈，有笑聲，你走了進去。'],
  love: ['有人把水遞過來，杯子還是溫的。', '兩個影子靠得很近，走得一樣慢。'],
  alone: ['你坐在樹下，聽見葉子一片一片落下來。', '街上很亮。你站在窗外看了一會。'],
  fight: ['幾個聲音同時說話，誰也沒聽見誰。', '兩根竹竿撞在一起，手都麻了。'],
  brave: ['你站上高的地方，風很大，你沒有下來。', '你先踏了出去，腳才開始抖。'],
  rush: ['馬跑得太快，你差點握不住韁繩。', '你跑過頭了，回頭才看見路牌。'],
  stuck: ['輪子陷在泥裡，推了幾次都沒有動。', '你在原地繞圈，腳印疊著腳印。'],
  hold: ['你的手握得很緊，指節都白了。', '箱子太重，你還是不肯打開。'],
  give: ['你把麵包分成兩半，大的那半給了別人。', '你替人撐傘，自己的肩膀濕了一邊。'],
  work: ['你低著頭，一錘一錘地敲。天黑了才抬頭。', '石頭一塊一塊疊上去，今天比昨天高一點。'],
  steady: ['腳下的地很穩。你走得不快，也不用回頭看。', '果樹在院子裡結了果，你摘下一顆。'],
  truth: ['霧散開一點，你看見了本來就在那裡的東西。', '有句話放在桌上，等你把它翻過來。'],
  leave: ['你把椅子靠好，關了燈，往外走。', '船離開岸邊，水面分成兩半，又合起來。'],
};
// 走在你旁邊的那一位；每位兩句，隔週輪流
const TRIP_ALLY = {
  shark: ['{n}走在你前面半步，把星星舉得高高的。', '天暗下來的時候，{n}把毯子的一角塞進你手裡。'],
  turtle: ['{n}走得很慢。你走快了，牠就點一盞燈，在後面等你回頭。', '{n}把燈掛在殼上，說路會自己亮起來。'],
  manta: ['{n}沒有說要跟來。可是每次你回頭，鈴鐺就響一下。', '{n}走在你和風中間，一句話也沒說。'],
  whaleshark: ['{n}跟在後面，小心不讓影子蓋住你的路。', '{n}背著一鍋湯。你累的時候，湯剛好還是熱的。'],
  jelly: ['{n}說只是順路，光卻一直照在你腳邊。', '{n}走在前面，每隔幾步就停下來，假裝在整理緞帶。'],
  seahorse: ['{n}站在你肩上，替你看著前面的路。', '{n}說由牠開路。你放慢腳步，讓牠走在前面。'],
};

const trip = (() => {
  const DAY = 864e5, WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  // 一週從星期一開始。用日期往回推，不用毫秒相減，遇到日光節約時間才不會差一天
  const monday = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const keyOf = (t) => dayKey(monday(t));
  const wday = (t) => `星期${WEEK[new Date(t).getDay()]}`;
  const span = (key) => { const [y, m, d] = key.split('-').map(Number), e = new Date(y, m - 1, d + 6); return `${m} 月 ${d} 日～${e.getMonth() + 1} 月 ${e.getDate()} 日`; };
  const safe = (s) => s && !gentle.risky(s);

  // 每一週的原始紀錄，新的在前
  function weeks() {
    const map = {};
    Object.values(dailyByDay()).forEach((h) => { const p = readingFromHistory(h).picks[0]; if (p) (map[keyOf(h.t)] ||= []).push({ t: h.t, p }); });
    const now = keyOf(Date.now());
    return Object.entries(map).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, TRIP.keep)
      .map(([key, list]) => ({ key, live: key === now, cards: list.sort((a, b) => a.t - b.t), left: Math.max(0, TRIP.min - list.length) }));
  }
  // 把那一週的問題、煩惱、約定和心情找齊；危險的字句一律不寫進故事
  function gather(w) {
    const mine = (t) => keyOf(t) === w.key, vows = vow.all().filter((v) => mine(v.t)), saved = pet.data.trips?.[w.key] || {};
    const char = saved.char || pet.data.char, own = char === pet.data.char ? pet.data : pet.data.friends?.[char];
    const names = [...vows.map((v) => v.worry), ...Object.entries(dive.names()).filter(([, x]) => mine(x.t)).map(([n]) => n)];
    return {
      ...w, char, name: own?.name || petInfo(char).name, title: saved.title || '',
      question: store.get(HISTORY_KEY, []).find((h) => h.spread !== 'one' && mine(h.t) && safe(h.question))?.question || '',
      worry: names.find((n) => n !== WORRY_NONE && safe(n)) || '',
      vow: vows.find((v) => v.done === 1) || vows.find((v) => v.done) || vows[0] || null,
      moods: Object.entries(pet.data.moods).filter(([k]) => mine(new Date(`${k}T12:00`).getTime())).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map((x) => x[1]),
    };
  }
  // 純文字組合：同樣的紀錄，每次打開都是同一篇
  function compose(d) {
    const used = {}, C = d.cards, first = C[0], last = C[C.length - 1], mid = C.slice(1, -1);
    const road = ({ card, reversed }) => {
      if (card.major && !reversed) return TRIP_MAJOR[CARDS.filter((c) => c.major).indexOf(card)];
      const m = CARD_MOOD[card.file + (reversed ? '-r' : '')];
      used[m] = (used[m] ?? -1) + 1;
      return TRIP_ROAD[m][used[m]] || ''; // 同一種處境來第三次就不再形容
    };
    const card = (x) => `「${x.p.card.zh}」`, turn = mid.reduce((a, b) => (flowOf(b.p) < flowOf(a.p) ? b : a)), hard = flowOf(turn.p) < 0, out = [];
    out.push(`${wday(first.t)}，你從${card(first)}出發。${road(first.p)}${d.question ? `你心裡放著一個問題：「${d.question}」` : ''}`);
    out.push(TRIP_ALLY[d.char][Math.floor(monday(first.t).getTime() / (7 * DAY)) % 2].replace('{n}', d.name));
    out.push(`${hard ? `可是到了${wday(turn.t)}，路變得不好走。你遇上${turn.p.reversed ? '倒過來的' : ''}${card(turn)}` : `到了${wday(turn.t)}，你遇見${card(turn)}`}。${road(turn.p)}${d.worry ? `有個影子擋在路中間。你叫它「${d.worry}」。` : ''}`);
    const v = d.vow;
    out.push(v ? `${d.worry ? '你沒有繞開它。' : ''}你答應自己一件事：${v.act}。${v.done === 1 ? '這件事，你做到了。' : v.done ? '你做了一點。一點，也是往前。' : '它還放在口袋裡，不急。'}`
      : `你沒有停在那裡。這一週，你有 ${C.length} 天回來抽了牌，每一次都往前走了一點。`);
    const a = d.moods[0], b = d.moods[d.moods.length - 1];
    out.push(`${d.live ? '現在，你走到' : `${wday(last.t)}，你走到`}${card(last)}。${road(last.p)}${d.moods.length > 1 && a !== b ? `這週開頭，你說自己「${PET_MOODS[a]}」；後來，你說「${PET_MOODS[b]}」。` : ''}`);
    out.push(d.live ? '後面的路，還沒寫完。' : `牌留給你一句話：${adviceOf(last.p)}`);
    return { title: d.title || `從${card(first)}到${card(last)}`, lines: out, heavy: d.moods.filter((m) => m === 4).length > 1 };
  }

  const strip = (cards) => `<div class="tp-days">${cards.map((x) => `<figure><img src="${thumb(x.p.card)}" class="${x.p.reversed ? 'rev' : ''}" alt="${x.p.card.zh}${x.p.reversed ? '（逆位）' : ''}"><figcaption>${WEEK[new Date(x.t).getDay()]}</figcaption></figure>`).join('')}</div>`;
  const slot = (key) => ((pet.data.trips ||= {})[key] ||= {});
  let demo = null;
  return {
    weeks, gather, compose, keyOf,
    // 記下這週是誰陪著走，之後換了守護者，舊的故事也不會變
    note() { slot(keyOf(Date.now())).char = pet.data.char; },
    // 上一篇寫好了、還沒讀過
    // data 由外面傳進來：pet 剛載入時也會問
    fresh(data) { const w = weeks().find((x) => !x.live); return !!w && !w.left && Date.now() - monday(w.cards[0].t) < 15 * DAY && !data.trips?.[w.key]?.read; },
    list() {
      const all = weeks(), now = all.find((w) => w.live), left = now ? now.left : TRIP.min;
      return `<p class="pi-hook">每抽一天牌，路就往前一段。<br>一週走滿 ${TRIP.min} 天，就能寫成一篇故事。</p>
        <div class="pi-book pi-trip">${left ? `<button disabled><small>這一週</small>再抽 ${left} 天的每日一牌就能打開</button>` : ''}${all.filter((w) => !w.left).map((w) => { const s = pet.data.trips?.[w.key]; return `<button data-trip="${w.key}" class="${w.live || s?.read ? '' : 'new'}"><small>${w.live ? '這一週，還在寫' : span(w.key)}</small>${esc(compose(gather(w)).title)}</button>`; }).join('')}</div>`;
    },
    page(key) {
      const d = key === 'demo' ? demo : gather(weeks().find((w) => w.key === key)), s = compose(d), own = key === 'demo' ? null : slot(key);
      if (own && !d.live) own.read = true;
      return `<article class="tp"><h3 class="pi-chap"><small>${key === 'demo' ? '示範，不會存起來' : d.live ? '這一週，還在寫' : span(key)}</small>${esc(s.title)}</h3>${strip(d.cards)}
        ${s.lines.map((l) => `<p>${esc(l)}</p>`).join('')}
        ${own && !d.live ? `<label>替這一週取個名字<input data-title="${key}" maxlength="12" value="${esc(d.title)}" placeholder="像是「終於睡飽的那週」" autocomplete="off"></label>` : ''}
        ${s.heavy ? '<button class="pi-skip" data-care>這週很重。想找人說說話嗎？</button>' : ''}</article>`;
    },
    titleOf: (key) => compose(gather(weeks().find((w) => w.key === key))).title,
    rename(key, text) { const s = slot(key); if (text) s.title = text; else delete s.title; },
    // 試玩版的示範：隨機的一週，不會存進紀錄
    makeDemo() {
      const m = monday(Date.now() - 7 * DAY), pool = [...CARDS].sort(() => rand() - 0.5), at = [0, 1, 2, 3, 4, 5, 6].filter((i) => ![1, 4].includes(i));
      const cards = at.map((i, n) => ({ t: plus(m, i).getTime() + 9 * 36e5, p: { card: pool[n], reversed: rand() < 0.5 } })), w = waysOf(cards[2].p.card, cards[2].p.reversed)[0];
      demo = { key: 'demo', live: false, cards, char: pet.data.char, name: pet.data.name, title: '', question: '', worry: '明天的報告', vow: { act: w.act, done: 1 }, moods: [3, 1] };
    },
  };
})();
