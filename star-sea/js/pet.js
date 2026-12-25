'use strict';

// 守護者養成：開場故事、選角色、星星、觸碰、給予力量、心情、八階段成長

/* ================= 設定（要調整節奏改這裡就好） ================= */
// need：累計「用掉」多少星星會進到這個階段
const PET_STAGES = [0, 30, 100, 220, 400, 700, 1100, 1700].map((need) => ({ need }));
const rankOf = (char, n) => PET_CHARS.find((c) => c.key === char).ranks[n]; // 每位守護者的階段名稱都不同
const PET_EARN = { daily: 1, vow: 1, kept: 2, mood: 1, touch: 1, eve: 1, night: 1, game: 3 }; // 每天各一次
const PET_GAME = { gift: 3, veil: 2 }; // 走進牌裡：正向的牌把光分給你；被夢魘罩住的牌，陪牠走一段也有
const PET_BONUS = { trip: 2, light: 1 }; // 每週旅程第一次讀；每張牌第一次點亮（一共 78 張）
const PET_EVE = { from: 18, wait: 36e5 }; // 幾點以後、抽完牌多久，牠會問今天像不像那張牌
// 寶石只能儲值得到。第一位守護者免費；再邀請一位要 invite 顆，已經認識的換回來要 back 顆（0 是免費）
const PET_GEM = { invite: 300, back: 0 };
const PET_PACKS = [{ gems: 300, price: 150, note: '邀請一位' }, { gems: 900, price: 420, note: '邀請三位' }, { gems: 1500, price: 650, note: '五位全部到齊' }]; // 價格是示意，上架前再定
const GEM_ICON = '<svg class="gem" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10l4 5.5L12 21 3 9.5z"/><path d="M3 9.5h18M9 9.5 12 21l3-11.5M7 4l2 5.5L12 4l3 5.5L17 4"/></svg>';
// 一次給 1 顆星星，按住可以一直給。四種力量＝塔羅四元素（權杖、聖杯、寶劍、錢幣），名字跟對決裡的能力一致。存檔欄位沿用 data.food
const PET_HOLD = { wait: 380, slow: 170, fast: 60 }; // 按住多久開始連續給；一顆接一顆，從慢到快（毫秒）
const PET_POWERS = [
  { key: 'fire', name: '烈焰', trait: '熱血', rgb: '255,120,50', icon: '<path d="M12.4 2.5c.6 3.6 5.6 5.7 5.6 11a6 6 0 0 1-12 .2c0-2.4 1.2-3.9 2.4-5.2.2 1.7.8 2.6 1.8 3.1-.4-3.5.4-6.6 2.2-9.1z"/>' },
  { key: 'water', name: '湧泉', trait: '溫柔', rgb: '80,190,255', icon: '<path d="M12 2.8c3.2 4.3 5.8 7.3 5.8 11a5.8 5.8 0 0 1-11.6 0c0-3.7 2.6-6.7 5.8-11z"/>' },
  { key: 'air', name: '風刃', trait: '聰慧', rgb: '190,170,255', icon: '<path class="ln" d="M3.5 9.5h10.2a2.8 2.8 0 1 0-2.7-3.6M3.5 13.2h14.2a2.7 2.7 0 1 1-2.6 3.5M5.5 16.9h5.6"/>' },
  { key: 'earth', name: '晶岩', trait: '沉穩', rgb: '255,205,90', icon: '<path d="M12 2.5 17.5 9 15.2 20.5H8.8L6.5 9z"/><path class="cut" d="M6.5 9 12 11.5 17.5 9M12 11.5v9"/>' },
];
const powerOrb = (f) => `<i class="pw" style="--c:${f.rgb}"><svg viewBox="0 0 24 24" aria-hidden="true">${f.icon}</svg></i>`;
const STAGE_ZH = (n) => `第${'一二三四五六七八'[n]}階`;
const PET_MOODS = ['很好', '不錯', '普通', '有點累', '難過'];
const PET_GIFT = { meet: 10, back: 3, days: 7 }; // 邀請新守護者的見面禮；隔 days 天以上回來時，牠替你留的星星
/* ================= 資料 ================= */
const PET_KEY = 'starSea.pet';
const pet = (() => {
  let data = store.get(PET_KEY, null);
  const save = () => store.set(PET_KEY, data);
  const stageOf = (spent) => PET_STAGES.reduce((s, x, i) => (spent >= x.need ? i : s), 0);
  const room = $('#pet'), stageEl = $('#petStage'), say = $('#petSay'), home1 = $('#petHome');
  const info = () => petInfo(data.char), idleLine = () => pickLine([info().tale[data.stage], info().idle[data.stage], night.hint(data)].filter(Boolean));
  const touchLine = () => pickLine(data.stage < 4 ? info().young : info().late);
  const pickLine = (list) => list[Math.floor(rand() * list.length)];
  let moodTimer = 0, sayTimer = 0;
  const live = livePet(stageEl), still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 每天每種行為只給一次星星，抽再多牌也不會變多
  function earn(kind, sort) {
    if (!data) return 0;
    const today = dayKey(Date.now());
    if (data.earned.day !== today) data.earned = { day: today };
    if (data.earned[kind]) return 0;
    data.earned[kind] = true;
    return give(kind === 'game' ? PET_GAME[sort] : PET_EARN[kind]);
  }
  function give(n, why = '') {
    if (!data) return 0;
    data.stars += n;
    save();
    toast(`${why}得到 ${n} 顆星星`);
    render();
    return n;
  }
  // 晚上問一次：今天像不像早上那張牌。不問準不準，也不追問昨天的
  const EVE_SAY = ['牠把這張牌，貼在今天的旁邊。', '一點點，也算。牠替你畫了一個小記號。', '牠點點頭。牌是牌，今天是你自己過的。'];
  function evening() {
    const d = todayDaily(), now = Date.now();
    return d && data.eve?.day !== dayKey(now) && new Date(now).getHours() >= PET_EVE.from && now - d.t > PET_EVE.wait ? d : null;
  }
  // 今天還能拿幾顆：只算現在真的拿得到的
  const got = (k) => data.earned.day === dayKey(Date.now()) && !!data.earned[k];
  // 走進牌裡能拿幾顆，看今天的牌
  const worth = (k) => { const d = k === 'game' && dive.today(); return d && !isGift(d.picks[0]) ? PET_GAME.veil : PET_EARN[k]; };
  const canGet = (k) => !got(k) && (k === 'kept' ? !!vow.pending() : k === 'night' ? !!night.ready(data) : k in PET_EARN);
  const left = () => Object.keys(PET_EARN).reduce((s, k) => s + (canGet(k) ? worth(k) : 0), 0);
  function toast(text) {
    const el = $('#petToast');
    // 在守護者房間裡，借用「再給幾顆星星」那一行的位置，不擋到任何按鈕
    const line = $('#petNext'), free = line.offsetParent; // 那一行收起來時，改放在名字上
    el.style.top = state.screen === 'pet' ? `${(free ? line : $('#petName')).getBoundingClientRect().top - (free ? 5 : -3)}px` : '';
    el.classList.toggle('wide', state.screen === 'pet' && !!free); el.classList.toggle('solid', state.screen === 'pet');
    el.textContent = text;
    el.classList.remove('show');
    el.classList.toggle('low', state.screen === 'table'); // 牌桌上放低一點，不蓋住牌位名稱
    void el.offsetWidth;
    el.classList.add('show');
  }
  function speak(text) {
    clearTimeout(sayTimer);
    // 只在標點後面換行，句子才不會從中間斷開
    say.innerHTML = `<span>${(text.match(/[^，。？！]+[，。？！]*」?/g) || [text]).map((t) => `<i>${esc(t)}</i>`).join('')}</span>`;
    say.classList.remove('pop');
    void say.offsetWidth;
    say.classList.add('pop'); say.classList.toggle('talk', text.startsWith('「') && text.endsWith('」'));
    sayTimer = setTimeout(() => state.screen === 'pet' && speak(idleLine()), 14000);
  }
  // 這一階灌注了幾成能量
  const fullness = () => { const a = PET_STAGES[data.stage].need, b = PET_STAGES[data.stage + 1]?.need; return b ? Math.max(0, Math.min(1, (data.spent - a) / (b - a))) : 0; };
  function face(mood, ms) {
    PET_FORM.full = fullness();
    if (!stageEl.querySelector('.pet-still')) stageEl.insertAdjacentHTML('afterbegin', '<div class="pet-still"></div>');
    room.style.setProperty('--grow', `${PET_FORM.grow[data.stage]}px`);
    const pic = stageEl.querySelector('.pet-still'), place = () => { const i = pic.firstElementChild; if (!i.naturalWidth || !stageEl.clientHeight) return; const f = petFit(+i.dataset.s, i.naturalWidth / i.naturalHeight, stageEl.clientWidth, stageEl.clientHeight); Object.assign(i.style, { height: `${f.h}px`, top: `${f.y - f.h / 2}px` }); };
    pic.innerHTML = petArt(data.char, data.stage, mood); pic.firstElementChild.dataset.s = data.stage; // 不能動的手機看這張
    pic.firstElementChild.onload = place; place();
    if (!still) live.set(data.char, data.stage, mood || 'normal');
    clearTimeout(moodTimer);
    if (ms) moodTimer = setTimeout(() => face(), ms);
  }

  // 星星數和進度條：連續給的時候每顆都要更新，所以跟整個畫面分開
  function gauge() {
    PET_FORM.full = fullness();
    const st = PET_STAGES[data.stage], next = PET_STAGES[data.stage + 1];
    $('#petStars').textContent = data.stars; $('#petLeft').textContent = left() ? `今天還有 ${left()} 顆` : '今天拿完了';
    $('#petBar i').style.width = `${next ? Math.min(1, (data.spent - st.need) / (next.need - st.need)) * 100 : 100}%`;
    $('#petNext').innerHTML = next ? `<i>${data.spent}</i><span>下一階<b>${rankOf(data.char, data.stage + 1)}</b></span><i>${next.need}</i>` : `<span>照亮整片星海</span>`;
  }
  function render() {
    home1.hidden = !data;
    if (!data) return;
    live.kick();
    const st = PET_STAGES[data.stage], next = PET_STAGES[data.stage + 1];
    home1.style.setProperty('--big', (0.84 + (data.stage + fullness()) * 0.06).toFixed(2));
    home1.innerHTML = `${petArt(data.char, data.stage)}<span>${data.stars}</span>`;
    home1.setAttribute('aria-label', `去找${data.name}，有 ${data.stars} 顆星星`);
    $('#petName').textContent = data.name;
    const top = PET_POWERS.map((f) => [data.food[f.key] || 0, f.trait]).sort((a, b) => b[0] - a[0])[0];
    $('#petRank').innerHTML = `<i>${STAGE_ZH(data.stage)}</i>${rankOf(data.char, data.stage)}${top[0] >= 6 ? `<i>${top[1]}</i>` : ''}`;
    gauge();
    room.classList.toggle('is-top', !next);
    const today = todayDaily();
    const back = night.ready(data), v = !back && vow.pending(), old = !back && !v && recall.next(), ask = !back && (vow.asking() || !!old); // 出巡回來的話先說，說完再問別的
    const eve = !back && !ask && evening();
    $('#petVow').hidden = !back && !v && !old && !eve;
    const act = (x) => (METHODS[x.how] ? `<button class="act" data-how aria-label="看怎麼做：${x.act}">${x.when && x.when !== '現在' ? `<i>${x.when}</i>` : ''}${x.act}</button>` : `<b>${x.act}</b>`);
    const slim = v && !ask && !back && !old && !eve; // 還沒到問的時候，約定只占一行，高度留給守護者
    room.classList.toggle('has-vow', !!(back || v || old || eve) && !slim); $('#petVow').classList.toggle('slim', !!slim);
    if (back) { $('#petVow').innerHTML = `<small>${night.when(back)}，牠去巡星海</small><b>牠帶了一段見聞回來</b><div><button data-night>聽牠說</button></div>`; home1.innerHTML += '<em>牠巡星海回來了</em>'; }
    if (old) $('#petVow').innerHTML = `<small>${recall.when(old)}，你問過</small><b class="clip">${esc(recall.what(old))}</b><small>後來怎麼樣了？</small><div><button data-after="2">好一點了</button><button data-after="1">差不多</button><button data-after="0">更難了</button><button data-after="-1">先不說</button></div>`;
    if (eve) $('#petVow').innerHTML = `<small>今天的牌 · ${CARD_BY_FILE[eve.picks[0].file].zh}</small><b>今天，有像這張牌嗎？</b><div><button data-eve="0">很像</button><button data-eve="1">有一點</button><button data-eve="2">不太像</button></div>`;
    else if (slim) $('#petVow').innerHTML = `${METHODS[v.how] ? `<button class="act" data-how aria-label="${v.name}，看怎麼做">${v.when && v.when !== '現在' ? `${v.when} · ` : ''}${v.name}</button>` : `<b>${v.act}</b>`}<button data-kept="1">做到了</button><button data-kept="0.5">做了一點</button>`;
    else if (v) $('#petVow').innerHTML = `<small>${dayKey(v.t) === dayKey(Date.now()) ? '今天' : '之前'}的約定 · ${CARD_BY_FILE[v.file].zh}「${v.name}」</small>${act(v)}<div><button data-kept="1">做到了</button><button data-kept="0.5">做了一點</button>${ask ? '<button data-kept="0">還沒</button>' : ''}</div>`;
    room.querySelector('.pet-panel').classList.toggle('asking', ask); // 牠在問你話時，先收起心情
    if (ask) home1.innerHTML += '<em>想問你一件事</em>';
    $('#diveBtn').innerHTML = today ? `今天可以怎麼做<small>${CARD_BY_FILE[today.picks[0].file].zh}給你三個建議</small>` : '抽今天的牌<small>再看看今天可以怎麼做</small>';
    $('#petStory').classList.toggle('new', !!intro.unread() || trip.fresh(data));
    $('#mapBtn').innerHTML = `星圖<b>${dive.lit()} / 78</b>`;
    const m = data.moods[dayKey(Date.now())];
    document.querySelectorAll('#petMoods button').forEach((b, i) => b.classList.toggle('on', m === i));
    $('#petTalk').hidden = m !== 4;
    $('#breathBtn').hidden = !(m >= 3); $('#breathBtn').textContent = `和${data.name}一起呼吸`;
    $('#moodAsk').innerHTML = m >= 0 ? `今天的你，<b>${PET_MOODS[m]}</b><small>再說一點</small>` : `今天過得如何？<b>說給牠聽</b><small>＋${PET_EARN.mood} 顆星</small>`;
    const none = data.stars < 1; $('#petPowers').classList.toggle('empty', none);
    if (none) $('#petEmpty').innerHTML = left() ? '星星用完了<small>看看還能怎麼拿</small>' : '今天的星星都拿到了<small>明天還會有</small>';
    document.querySelectorAll('#petPowers [data-i]').forEach((b, i) => { b.disabled = data.stars < 1; const k = PET_POWERS[i].key, now = todayPower()?.key === k, fav = info().fav === k;
      b.classList.toggle('fav', fav); b.classList.toggle('now', now); b.dataset.tag = now ? (fav ? '今天共鳴' : '今天') : fav ? '共鳴' : ''; });
  }

  // 關心：先看多久沒來，再看昨天抽到的牌
  function greeting() {
    const now = Date.now(), away = data.seen ? Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(data.seen).setHours(0, 0, 0, 0)) / 864e5) : 0;
    data.seen = now;
    if (away >= PET_GIFT.days) { data.stars += PET_GIFT.back; render(); toast(`${data.name}替你留了 ${PET_GIFT.back} 顆星星`); }
    save();
    if (night.ready(data)) return `${data.name}回來了，身上帶著一點沒見過的光。`;
    const v = vow.pending();
    if (v && vow.asking()) return `那天為了「${v.worry}」，你選了「${v.name}」。後來呢？`;
    if (!v && recall.next()) return PET_VOICE[data.char].ask;
    const day = todayDaily();
    if (day && data.told !== day.id) { // 今天的牌，第一次回來找牠時說一句
      data.told = day.id; save();
      return `「${cardLine(data.char, readingFromHistory(day).picks[0], day.t)}」`;
    }
    if (v) return METHODS[v.how] ? `${v.act}。` : `牠替你記著：${v.act}。`;
    if (away >= 3) return info().away;
    const y = new Date(now); y.setDate(y.getDate() - 1);
    const past = store.get(HISTORY_KEY, []).find((h) => h.spread === 'one' && dayKey(h.t) === dayKey(y.getTime()));
    if (past) return `昨天的「${CARD_BY_FILE[past.picks[0].file].zh}」，還在水面上微微發亮。`;
    if (data.moods[dayKey(y.getTime())] >= 3) return '你昨天說有點累。牠把光調暗了一點。';
    return idleLine();
  }

  // 守護者在首頁的小圖和房間之間直接游過去，讓兩個畫面接得起來
  let flying = null;
  function swim(from, to) {
    if (still || !from.width || !to.width) return;
    flying?.cancel();
    const el = document.createElement('div'), a = (r) => [r.left + r.width / 2, r.top + r.height / 2], [x, y] = a(from), [X, Y] = a(to), big = to.height > from.height ? to : from, k = (r) => Math.min(r.width, r.height) / Math.min(big.width, big.height);
    el.className = 'pet-swim';
    el.innerHTML = petArt(data.char, data.stage);
    Object.assign(el.style, { width: `${big.width}px`, height: `${big.height}px`, left: `${-big.width / 2}px`, top: `${-big.height / 2}px` });
    document.body.appendChild(el);
    document.body.classList.add('pet-moving');
    const m = (flying = el.animate([{ transform: `translate(${x}px,${y}px) scale(${k(from)})` }, { transform: `translate(${X}px,${Y}px) scale(${k(to)})` }], { duration: 620, easing: 'cubic-bezier(.35,0,.15,1)', fill: 'both' }));
    const end = () => { el.remove(); if (flying === m) { flying = null; document.body.classList.remove('pet-moving'); } };
    m.finished.then(end, end);
  }
  function open() {
    if (!data) return intro.open();
    if (state.phase !== 'idle') return;
    const from = state.screen === 'home' && !home1.hidden && home1.firstElementChild.getBoundingClientRect();
    showScreen('pet');
    face();
    trip.note(); if (night.leave(data)) save();
    render();
    speak(greeting());
    if (from) swim(from, live.rect());
    if (!data.starTip) setTimeout(() => { if (state.screen === 'pet' && !data.starTip && sheet.hidden && $('#petIntro').hidden) { data.starTip = true; save(); point('#petPurse'); toast('按一下星星，看今天還能怎麼拿'); } }, 5200);
  }
  function leave() {
    const from = live.rect();
    showHome();
    swim(from, home1.firstElementChild.getBoundingClientRect());
  }

  /* ---------- 觸碰 ---------- */
  let rub = null, rubbed = 0;
  stageEl.addEventListener('pointerdown', (e) => { rub = { x: e.clientX, y: e.clientY }; stageEl.setPointerCapture?.(e.pointerId); });
  stageEl.addEventListener('pointermove', (e) => {
    if (!rub) return;
    const mid = stageEl.getBoundingClientRect(); live.look((e.clientX - mid.left - mid.width / 2) / 500, (e.clientY - mid.top - mid.height * 0.4) / 500);
    rubbed += Math.hypot(e.clientX - rub.x, e.clientY - rub.y);
    rub = { x: e.clientX, y: e.clientY };
    if (rand() < 0.35) fx.sparkle(e.clientX, e.clientY, 1);
    if (rubbed > 170) { rubbed = 0; touched(); }
  });
  const endRub = () => { live.look(0); if (rub && rubbed < 12) touched(); rub = null; rubbed = 0; };
  stageEl.addEventListener('pointerup', endRub);
  stageEl.addEventListener('pointercancel', () => { live.look(0); rub = null; rubbed = 0; });
  let lastTouch = 0;
  function touched() {
    if (Date.now() - lastTouch < 900) return;
    lastTouch = Date.now();
    sound.unlock(); sound.tick();
    navigator.vibrate?.(10);
    face('happy', 1800); live.poke();
    speak(touchLine());
    earn('touch');
  }

  /* ---------- 給予力量 ---------- */
  // 今天的牌是哪個元素，那種力量今天就特別亮。只改反應，不改星星和成長的數字
  const todayPower = () => { const d = todayDaily(); return d && PET_POWERS.find((f) => f.key === CARD_BY_FILE[d.picks[0].file].element); };
  let busy = false;
  const chest = () => { const b = stageEl.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height * 0.4]; };
  function spend(f) { data.gave = dayKey(Date.now()); data.stars--; data.spent++; data.food[f.key] = (data.food[f.key] || 0) + 1; save(); }
  // 一顆光從按鈕飛進牠的胸口
  function fly(f, btn, ms, drift = 0) {
    const a = btn.getBoundingClientRect(), [mx, my] = chest(), x0 = a.left + a.width / 2;
    document.body.insertAdjacentHTML('beforeend', powerOrb(f));
    const dot = document.body.lastElementChild;
    dot.classList.add('pet-gift');
    return dot.animate([
      { transform: `translate(${x0}px, ${a.top}px) scale(1)` },
      { transform: `translate(${(x0 + mx) / 2 + drift}px, ${my - 70 + Math.abs(drift)}px) scale(${drift ? 0.8 : 1.25})`, offset: 0.55 },
      { transform: `translate(${mx}px, ${my}px) scale(.35)` },
    ], { duration: ms, easing: 'ease-in-out' }).finished.catch(() => {}).then(() => dot.remove());
  }
  // 光到了：牠的反應、今天的牌那句話，夠了就突破
  async function receive(f, i, big) {
    const [mx, my] = chest(), now = todayPower() === f, first = now && data.lit !== dayKey(Date.now()), fav = info().fav === f.key;
    fx.burst(mx, my, big ? 44 : 26, big ? 6 : 4); live.gain();
    sound.unlock(); sound.chime(i);
    if (now) { fx.magic(mx, my, 100 + data.stage * 10, f.rgb); setTimeout(() => { if (state.screen === 'pet') { fx.burst(mx, my, 60, 7); sound.chime(4); } }, 320); }
    const to = stageOf(data.spent);
    if (to > data.stage) {
      await evolve(to);
      // 看完牠長大的樣子，接著翻開新的一章
      setTimeout(() => { if (state.screen === 'pet' && !busy && $('#petIntro').hidden && sheet.hidden && intro.unread()) intro.chapter(to); }, 6600);
      return;
    }
    face('happy', now ? 2800 : 1600);
    if (first) { data.lit = dayKey(Date.now()); save(); toast(`「${CARD_BY_FILE[todayDaily().picks[0].file].zh}」帶來${f.name}`); }
    speak(first ? info().today[f.key] : info().gain[fav ? 0 : 1]);
    if (fav) fx.burst(mx, my, 40, 6);
    setOut();
  }
  // 今天抽了牌、也給過力量：今晚牠就出門。等牠把話說完，再告訴你
  function setOut() {
    if (!night.leave(data)) return;
    save();
    setTimeout(() => { if (state.screen === 'pet' && $('#petIntro').hidden) speak(night.hint(data)); }, 3600);
  }
  let taps = [];
  async function empower(i, btn) {
    const f = PET_POWERS[i];
    if (busy || data.stars < 1) return;
    busy = true;
    spend(f); render();
    await fly(f, btn, 650);
    await receive(f, i);
    busy = false;
    // 連點三次，就提醒一次可以按住
    taps = [...taps.filter((t) => Date.now() - t < 6000), Date.now()];
    if (taps.length > 2 && !data.holdTip && data.stars > 2) { data.holdTip = true; save(); toast('按住不放，可以一直灌注'); }
  }
  // 按住：一顆接一顆，越來越快。放開、星星用完、離開畫面，或剛好夠突破時就停
  let hold = null, held = false;
  async function pour(i, btn) {
    const f = PET_POWERS[i], me = hold;
    if (!me || busy || data.stars < 1) return;
    busy = held = true;
    btn.classList.add('pouring'); live.charge(0.22);
    let n = 0, last;
    while (hold === me && data.stars > 0 && stageOf(data.spent) === data.stage && state.screen === 'pet') {
      spend(f); gauge();
      last = fly(f, btn, 480, (n % 2 ? 1 : -1) * (14 + (n * 17) % 40));
      if (n % 3 === 0) { sound.unlock(); sound.chime(Math.min(4, (n / 3) | 0)); }
      await sleep(Math.max(PET_HOLD.fast, PET_HOLD.slow - n * 6)); n++;
    }
    btn.classList.remove('pouring'); live.charge(0);
    await last;
    render();
    if (state.screen === 'pet') { const up = stageOf(data.spent) > data.stage; await receive(f, i, true); if (!up && n > 1) setTimeout(() => state.screen === 'pet' && toast(`灌注了 ${n} 點能量`), 900); } // 在光還在飛的時候離開：星星已經算好，不演後面的
    busy = false;
  }
  const letGo = () => { if (hold) clearTimeout(hold.timer); hold = null; if (held) setTimeout(() => (held = false), 60); }; // 放開後緊接著的那次點擊不算

  // 登場：光聚起來，牠從光裡走出來
  function arrive() {
    const b = stageEl.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    $('#flash').animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 1100, easing: 'ease-out' });
    stageEl.classList.remove('grow'); void stageEl.offsetWidth; stageEl.classList.add('grow');
    fx.burst(x, y, 80, 8); setTimeout(() => fx.burst(x, y, 40, 5), 420);
    sound.chime(4);
    face('happy', 3200);
  }

  /* ---------- 成長 ---------- */
  async function evolve(to) {
    const mid = () => { const b = live.rect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, rgb = AURA_RGB[data.char];
    const grow = () => { data.stage = to; (data.log ||= []).push({ t: Date.now(), who: data.char, n: to }); save(); };
    if (still) { // 手機設定了「減少動態效果」：只換樣子，不閃不飛
      grow(); face('happy', 4200); render(); toast(rankOf(data.char, to)); speak(info().tale[to]);
      return;
    }
    speak('光從牠的身體裡，慢慢透出來。');
    stageEl.classList.add('charging'); live.charge(true);
    [petSrc(data.char, to), petSrc(data.char, to, 'happy')].forEach((p) => rig.load(p)); // 先把新的樣子備好，炸開時才不會等圖
    await rise.gather(mid, to, rgb);
    grow();
    stageEl.classList.remove('charging'); live.charge(false);
    live.s.jump = 0.5; // 直接從最亮的時候換，不留舊的影子
    face('happy', 5200); render();
    const [x, y] = mid(), s = say.getBoundingClientRect();
    rise.burst(STAGE_ZH(to), rankOf(data.char, to), s.top + s.height / 2);
    stageEl.classList.remove('grow'); void stageEl.offsetWidth; stageEl.classList.add('grow');
    setTimeout(() => state.screen === 'pet' && live.joy(), 900);
    if (to >= 4) setTimeout(() => state.screen === 'pet' && fx.magic(x, y, 90 + to * 12, '255,222,140'), 1300);
    const who = data.char;
    setTimeout(() => state.screen === 'pet' && data.char === who && data.stage === to && speak(info().tale[to]), RISE.back - 250);
  }

  $('#petPowers').innerHTML = '<span>灌注能量<i>按住不放，可以連續灌注</i></span>' + PET_POWERS.map((f, i) => `<button data-i="${i}" data-tag="" style="--c:${f.rgb}">${powerOrb(f)}<b>${f.name}</b></button>`).join('') + '<button id="petEmpty" data-tag=""></button>';
  $('#petPowers').addEventListener('click', (e) => { const b = e.target.closest('button'); if (held) { held = false; return; } if (b?.id === 'petEmpty') $('#petPurse').click(); else if (b) empower(+b.dataset.i, b); });
  $('#petPowers').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button'); held = false; letGo();
    if (!b || b.disabled || e.button || !b.dataset.i) return;
    hold = { timer: setTimeout(() => pour(+b.dataset.i, b), PET_HOLD.wait) };
  });
  ['pointerup', 'pointercancel', 'blur'].forEach((k) => addEventListener(k, letGo));
  document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
  $('#petPowers').addEventListener('contextmenu', (e) => e.preventDefault());
  $('#petStory').addEventListener('click', () => { if (busy) return; sound.unlock(); sound.tick(); intro.book(); });
  $('#petTalk').addEventListener('click', () => gentle.care('talk'));
  const askMood = () => { sound.unlock(); sound.tick(); moodLog.open(); };
  $('#moodAsk').addEventListener('click', () => busy || askMood());
  $('#breathBtn').addEventListener('click', () => busy || breath.open());
  home1.addEventListener('click', open);
  $('#petSwap').addEventListener('click', () => busy || intro.open(true));
  room.querySelector('.pet-back').addEventListener('click', leave);

  $('#diveBtn').addEventListener('click', () => {
    const today = dive.today();
    if (today) return dive.open(today.picks, today);
    showHome('daily');
    selectScene('daily');
    $('#startBtn').click(); // 直接開始，不用再按一次一樣的按鈕
  });
  $('#mapBtn').addEventListener('click', () => dive.map());

  // 回答約定：做到就給星星；還沒也不責怪，明天再問
  $('#petVow').addEventListener('click', (e) => {
    if (e.target.closest('[data-how]')) return dive.recall(vow.pending());
    if (e.target.closest('[data-night]')) { if (!busy) { sound.unlock(); sound.chime(3); intro.night(); } return; }
    const a = e.target.closest('[data-after]'), h = a && recall.next();
    if (h) {
      const n = +a.dataset.after;
      recall.answer(h, n);
      sound.unlock(); sound.tick();
      if (n === 2) { const r = stageEl.getBoundingClientRect(); fx.burst(r.left + r.width / 2, r.top + r.height / 2, 50); sound.chime(2); }
      face(n === 2 ? 'happy' : n ? 'normal' : 'sad', 2600);
      speak(n < 0 ? '牠點點頭，沒有再問。' : PET_VOICE[data.char].after[2 - n]);
      render();
      if (!n) $('#petTalk').hidden = false; // 更難了：旁邊放一個找人說話的入口
      return;
    }
    const ev = e.target.closest('[data-eve]');
    if (ev) {
      if (!evening()) return render();
      data.eve = { day: dayKey(Date.now()), a: +ev.dataset.eve };
      sound.unlock(); sound.tick(); face('happy', 2200);
      earn('eve'); speak(EVE_SAY[data.eve.a]);
      return;
    }
    const b = e.target.closest('[data-kept]');
    if (!b) return;
    const done = +b.dataset.kept, v = vow.pending();
    vow.answer(done);
    if (done) {
      const r = stageEl.getBoundingClientRect();
      fx.burst(r.left + r.width / 2, r.top + r.height / 2, 60);
      sound.unlock(); sound.chime(2);
      face('happy', 2600);
      earn('kept');
      speak(done === 1 ? `「${v.worry}」的邊緣，透進了一點光。` : '一點光，也是光。牠替你收好了。');
    } else speak('不急。潮水明天還會再來。');
    render();
  });

  /* ---------- 星星面板：今天怎麼得到；下半部是試玩版才有的調整（正式上線前移除） ---------- */
  const sheet = $('#petSheet');
  const EARN_WAYS = [['daily', '抽今天的每日一牌'], ['game', '走進今天的牌，收下它的光'], ['mood', '說說今天的心情'], ['touch', '摸摸牠'], ['vow', '選一件今天要做的事'], ['kept', '做到約定，回來告訴牠'], ['eve', '晚上回來，說今天像不像那張牌'], ['night', '聽牠說昨晚巡星海的見聞']];
  // 指給你看：那一塊亮一下
  function point(sel) { const el = $(sel), t = el.offsetParent ? el : $('#petVow'); t.classList.remove('look'); void t.offsetWidth; t.classList.add('look'); setTimeout(() => t.classList.remove('look'), 2600); }
  const GO = {
    daily: () => $('#diveBtn').click(),
    vow: () => $('#diveBtn').click(),
    game: () => $('#diveBtn').click(),
    mood: () => askMood(),
    touch: () => { point('#petStage'); speak('把手放在牠身上，輕輕摸一下。'); },
    kept: () => (vow.pending() ? point('#petVow') : speak('先抽今天的牌，選一件要做的事。')),
    eve: () => (evening() ? point('#petVow') : speak(todayDaily() ? '晚上六點以後再來。牠會問你，今天像不像那張牌。' : '先抽今天的牌。晚上，牠會問你像不像。')),
    night: () => (night.ready(data) ? intro.night() : speak(night.hint(data) || '抽了今天的牌，再給牠一次力量，牠晚上就會出門。')),
    trip: () => intro.trips(),
    light: () => dive.map(),
  };
  const starMax = 9999;
  function drawSheet() {
    const next = PET_STAGES[data.stage + 1];
    sheet.innerHTML = `<div class="ps-box"><button class="ps-x" data-x aria-label="關閉">✕</button>
      <h3>今天的星星</h3><ul>${EARN_WAYS.filter(([k]) => k !== 'night' || got(k) || night.count(data) < 22).map(([k, t]) => `<li class="${got(k) ? 'got' : ''}"><button data-go="${k}" ${got(k) ? 'disabled' : ''}><span>${t}</span><b>${got(k) ? '已得到' : `＋${worth(k)}`}</b></button></li>`).join('')}</ul>
      <p>一天各一次，按一下就帶你過去。</p>
      <h3>慢慢累積</h3><ul><li><button data-go="trip"><span>讀完上週的「你的旅程」</span><b>＋${PET_BONUS.trip}</b></button></li><li><button data-go="light"><span>在星圖點亮一張新的牌</span><b>＋${PET_BONUS.light}</b></button></li></ul>
      <p>新的守護者來的時候，會帶 ${PET_GIFT.meet} 顆。隔 ${PET_GIFT.days} 天以上沒來，牠也會替你留 ${PET_GIFT.back} 顆。</p>
      <h3>怎麼用</h3><p>1 顆星星，化成 1 點能量。每灌注一點，牠就長大一點，光也更強一點。每天來一下，牠就一天比一天強壯。</p><p>按住不放，可以一直灌注。能量灌注了就不會減少，星星也不會過期。</p>
      <h3>自己調整<small>只有試玩版有</small></h3>
      <div class="ps-num"><button data-add="-10">−10</button><button data-add="-1">−1</button><input type="number" inputmode="numeric" min="0" max="${starMax}" value="${data.stars}" aria-label="星星數"><button data-add="1">＋1</button><button data-add="10">＋10</button></div>
      <div class="ps-stages">${PET_STAGES.map((_, i) => `<button data-stage="${i}" class="${i === data.stage ? 'on' : ''}"><b>${i + 1}</b>${rankOf(data.char, i)}</button>`).join('')}</div>
      ${next ? '<button class="ps-near" data-near>跳到快突破的時候，再灌注一次就會突破</button>' : ''}</div>`;
  }
  // 寶石商店。試玩版只是示意：不收費，按了直接給。正式版要改成 App Store 購買，數量由伺服器記
  const gems = () => data?.gems || 0;
  function openShop(need = 0) {
    sheet.innerHTML = `<div class="ps-box"><button class="ps-x" data-x aria-label="關閉">✕</button><h3>寶石<small>現在有 ${gems()} 顆</small></h3>
      <p class="ps-lead">${need > gems() ? `還差 ${need - gems()} 顆，就能邀請牠。` : '用來邀請新的守護者。'}</p>
      <div class="ps-packs">${PET_PACKS.map((k, i) => `<button data-pack="${i}">${GEM_ICON}<span><b>${k.gems.toLocaleString()} 顆</b><small>${k.note}</small></span><em>NT$${k.price}</em></button>`).join('')}</div>
      <p class="ps-demo">試玩版不會收費，按了就直接得到寶石。</p></div>`;
    sheet.hidden = false;
  }
  const setStars = (n) => { data.stars = Math.min(starMax, Math.max(0, Math.floor(n) || 0)); save(); render(); };
  $('#petPurse').addEventListener('click', () => { if (data && !busy) { drawSheet(); sheet.hidden = false; sound.unlock(); sound.tick(); } });
  sheet.addEventListener('change', (e) => { if (e.target.matches('input')) { setStars(+e.target.value); e.target.value = data.stars; } });
  sheet.addEventListener('click', async (e) => {
    if (e.target === sheet || e.target.closest('[data-x]')) { sheet.hidden = true; return; }
    const b = e.target.closest('button');
    if (!b || busy) return;
    if (b.dataset.go) { sheet.hidden = true; sound.unlock(); sound.tick(); GO[b.dataset.go](); return; }
    if (b.dataset.pack) { const k = PET_PACKS[b.dataset.pack]; data.gems = gems() + k.gems; save(); sheet.hidden = true; intro.redraw(); toast(`得到 ${k.gems.toLocaleString()} 顆寶石`); sound.chime(2); }
    if (b.dataset.add) { setStars(data.stars + +b.dataset.add); sheet.querySelector('input').value = data.stars; }
    if ('near' in b.dataset) { data.spent = PET_STAGES[data.stage + 1].need - 1; data.stars = Math.max(data.stars, 1); save(); render(); sheet.hidden = true; toast('再灌注一次能量'); }
    if (b.dataset.stage) {
      const to = +b.dataset.stage, up = to > data.stage;
      sheet.hidden = true;
      if (to === data.stage) return;
      data.spent = PET_STAGES[to].need; // 星星數不動
      if (up) { busy = true; await evolve(to); busy = false; } else { data.stage = to; save(); face(); render(); speak(info().tale[to]); }
    }
  });

  /* ---------- 校準工具（正式上線前移除） ---------- */
  $('#petBoss').innerHTML = `<option value="">直接見魔王…</option>${Object.keys(BOSS_INFO).filter(Boolean).map((k) => { const [f, r] = k.split('-'); return `<option value="${k}">${CARD_BY_FILE[f].zh}${r ? '逆位' : '正位'}</option>`; }).join('')}`;
  $('#petBoss').addEventListener('change', (e) => {
    const [f, r] = e.target.value.split('-'); e.target.value = '';
    if (f && data) dive.open([{ card: CARD_BY_FILE[f], reversed: !!r }], { fast: true }); // 跳過小夢魘
  });
  $('#petTools').addEventListener('click', async (e) => {
    const act = e.target.dataset.t;
    if (!act || busy) return;
    if (act === 'any') { const c = CARDS[Math.floor(rand() * CARDS.length)]; dive.open([{ card: c, reversed: rand() < 0.5 }]); }
    if (act === 'all') { dive.all(); dive.map(); }
    if (act === 'night') { vow.age(864e5); open(); }
    if (act === 'ask') { if (recall.force()) open(); else toast('先用牌陣占卜一次'); }
    if (act === 'map') demoMonthMap();
    if (act === 'trip') { trip.makeDemo(); intro.trip('demo'); }
    if (act === 'again') again.demo();
    if (act === 'patrol') { if (night.skip(data)) { save(); open(); } else toast('二十二顆主星都找到了'); }
    if (act === 'day') { data.earned = {}; save(); speak('新的一天。'); }
    if (act === 'reset') { data = null; try { localStorage.removeItem(PET_KEY); } catch { /* 沒有儲存空間就不用清 */ } render(); showHome(); intro.open(); }
  });

  /* ================= 開場故事 ================= */
  const intro = (() => {
    const el = $('#petIntro'), body = el.querySelector('.pi-body');
    let step = 0, who = 'shark', swap = false, chap = 0;
    const PICK = STORY_OPEN.length, NAME = PICK + 1, MEET = -1, CHAPTER = -2, BOOK = -3, OWN = -4, TRIP_PAGE = -5, NIGHT_PAGE = -6; // step 的特別頁
    let tab = 'own', of = '', home = false, week = '', star = 0; // 故事書翻到哪一頁、正在看誰的書、關上後要不要回到故事書
    const NUM = '一二三四五六七';
    el.prepend(storyStage.cv);
    const linesHTML = (list, name = '') => `<div class="pi-story">${list.map((l, i) => `<p style="animation-delay:${0.4 + i * 1.1}s">${(l.match(/[^，。？！：]+[，。？！：]*」?/g) || [l]).map((x) => `<i>${esc(x.replace('{n}', name))}</i>`).join('')}</p>`).join('')}</div>`;
    const later = (n) => `style="animation-delay:${0.4 + n * 1.1}s"`;
    // 讀到第幾章：看長得最高的那一位
    const reached = () => (data ? Math.max(data.stage, ...Object.values(data.friends || {}).map((f) => f.stage)) : 0);
    const missing = (n, read = []) => { for (let i = 1; i <= n; i++) if (!read.includes(i)) return i; return 0; };
    const newMain = () => missing(reached(), data?.read), newOwn = (key = data?.char) => { const g = grown(key); return g ? missing(g.stage, g.own) : 0; };
    const unread = () => newOwn() || newMain();
    const mark = (list, n) => [...new Set([...(list || []), n])];
    const finish = () => { el.hidden = true; storyStage.stop(); };
    // 每位守護者各自成長；星星、心情與約定是共用的
    const grown = (key) => (data?.char === key ? data : data?.friends?.[key]);
    const cost = (key) => (!data || data.char === key ? 0 : grown(key) ? PET_GEM.back : PET_GEM.invite);
    const pay = (key) => { const n = cost(key); if (n > gems()) { openShop(n); return false; } if (n) data.gems = gems() - n; return true; };
    function draw() {
      const scene = step < PICK && step !== BOOK;
      el.classList.toggle('scene', scene);
      el.scrollTop = 0;
      if (!still) { body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' }); if (scene) storyStage.cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' }); }
      if (!scene) storyStage.stop();
      if (step === BOOK) {
        const g = grown(of), n = tab === 'own' ? g.stage : reached(), read = (tab === 'own' ? g.own : data.read) || [], list = tab === 'own' ? STORY_OWN[of].list : STORY_CHAPTERS;
        home = true;
        const tabs = [['trip', '你的旅程'], ['own', '牠的故事'], ['diary', '牠的日記'], ['main', '星海故事'], ['more', '其他夥伴']];
        body.innerHTML = `<div class="pi-tabs">${tabs.map(([k, t]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div>${tab === 'trip' ? trip.list() : tab === 'more' ? `<div class="pi-book pi-more">${PET_CHARS.filter((c) => c.key !== of).map((c) => { const f = grown(c.key); return `<button data-of="${c.key}" class="${f && newOwn(c.key) ? 'new' : ''}"><span>${petArt(c.key, f ? f.stage : 0)}</span><span><b>${f ? esc(f.name) : c.name}</b>${STORY_OWN[c.key].hook}<em>${!f ? '還沒認識牠' : f.stage ? `讀到第 ${f.stage} 章` : '才剛認識'}</em></span></button>`; }).join('')}</div>` : tab === 'diary' ? `<div class="pi-diary"><h3>${esc(g.name)}的日記</h3>${petDiary(of, g)}</div>` : `<div class="pi-book">${tab === 'own' ? `<p class="pi-hook"><small>${esc(g.name)}</small>${STORY_OWN[of].hook}</p><button data-open="meet"><small>相遇</small>第一次見到${esc(g.name)}</button>` : '<button data-open="0"><small>序章</small>主燈熄滅的那一天</button>'}
          ${list.map((c, i) => (i < n ? `<button data-open="${i + 1}" class="${read.includes(i + 1) ? '' : 'new'}"><small>第${NUM[i]}章</small>${c.title}</button>` : `<button disabled><small>第${NUM[i]}章</small>長到第 ${i + 2} 階時打開</button>`)).join('')}</div>${tab === 'main' ? night.grid(data) : ''}`}<button class="pi-skip" data-shut>回去</button>`;
      } else if (step === TRIP_PAGE) {
        const read = data.trips?.[week]?.read; // 第一次讀完整的一週，送星星
        body.innerHTML = `${trip.page(week)}<button class="primary" data-shut>${home ? '翻回目錄' : '回去'}</button>`;
        save(); render();
        if (!read && data.trips?.[week]?.read) give(PET_BONUS.trip, '走完一週，');
      } else if (step === NIGHT_PAGE) {
        body.innerHTML = `${night.page(data, star)}<button class="primary" data-shut>${home ? '翻回目錄' : `回到${esc(data.name)}身邊`}</button>`;
        save(); render();
      } else if (step === OWN) {
        const g = grown(of), c = STORY_OWN[of].list[chap - 1];
        g.own = mark(g.own, chap); save(); render();
        // 剛長大時：讀完牠的故事，如果星海也往前走了一章，就接著翻
        const on = !home && chap <= reached() && !(data.read || []).includes(chap);
        storyStage.play('own', { n: chap, who: of });
        body.innerHTML = `<h3 class="pi-chap"><small>${esc(g.name)}・第${NUM[chap - 1]}章</small>${c.title}</h3>${linesHTML(c.lines, g.name)}<button class="primary" ${on ? 'data-main' : 'data-shut'} ${later(c.lines.length)}>${on ? '抬頭看，星海也亮了一點' : home ? '翻回目錄' : `回到${esc(g.name)}身邊`}</button>`;
      } else if (step === CHAPTER) {
        const c = STORY_CHAPTERS[chap - 1];
        data.read = mark(data.read, chap); save(); render();
        storyStage.play('chapter', { n: chap, who: data.char });
        body.innerHTML = `<h3 class="pi-chap"><small>第${NUM[chap - 1]}章</small>${c.title}</h3>${linesHTML(c.lines, data.name)}<button class="primary" data-shut ${later(c.lines.length)}>${home ? '翻回目錄' : `回到${esc(data.name)}身邊`}</button>`;
      } else if (step === MEET) {
        storyStage.play('meet', { who });
        body.innerHTML = `${linesHTML(STORY_MEET[who])}<button class="primary" ${grown(who) ? 'data-shut' : 'data-hi'} ${later(3)}>${grown(who) ? '闔上故事' : '你好'}</button>${grown(who) ? '' : '<button class="pi-skip" data-back>換一位</button>'}`;
      } else if (step < PICK) {
        const s = STORY_OPEN[step], end = step === PICK - 1;
        storyStage.play(s.scene);
        body.innerHTML = `${linesHTML(s.lines)}<button class="primary" ${end && data ? 'data-shut' : 'data-n'} ${later(s.lines.length)}>${!end ? '繼續' : data ? '闔上故事' : '你是誰？'}</button>${step === 0 && !data ? '<button class="pi-skip" data-skip>先跳過，之後在「故事」裡看</button>' : ''}`;
      } else if (step === PICK) {
        body.innerHTML = `${swap ? `<button class="pi-gems" data-gems aria-label="寶石 ${gems()} 顆，前往儲值">${GEM_ICON}${gems().toLocaleString()}<i>＋</i></button>` : ''}<h2>${swap ? '今天想找誰？' : '選擇你的守護者'}</h2>${swap ? '' : '<p class="pi-note">第一位守護者，免費陪你出發。</p>'}<div class="pi-chars">${PET_CHARS.map((c) => { const g = grown(c.key); return `<button data-who="${c.key}" class="${swap && data.char === c.key ? 'on' : ''}">
          <span class="pi-pic">${petArt(c.key, g ? g.stage : 0)}${swap && cost(c.key) ? `<em>${GEM_ICON}${cost(c.key)}</em>` : ''}</span><b>${g ? esc(g.name) : c.name}<i>${c.zh}</i></b><small>${g ? `${STAGE_ZH(g.stage)} · ${rankOf(c.key, g.stage)}` : swap ? STORY_OWN[c.key].hook : c.line}</small></button>`; }).join('')}</div>${swap ? '<button class="pi-skip" data-shut>回去</button>' : ''}`;
      } else {
        const c = petInfo(who), n = cost(who);
        body.innerHTML = `<div class="pi-meet">${petArt(who, 0)}</div><p class="pi-hello">${c.hello}</p><h2>你要怎麼叫牠？</h2>
          <form><input id="petNameInput" maxlength="8" placeholder="${c.name}" autocomplete="off" aria-label="守護者的名字"><button class="primary" type="submit">${n ? `用 ${n} 顆寶石邀請牠` : '一起出發'}</button></form>${n ? `<p class="pi-note">現在有 ${gems().toLocaleString()} 顆。邀請一次，牠就永遠都在。</p>` : ''}<button class="pi-skip" data-back>換一位</button>`;
      }
    }
    // 換人：把現在這位的成長收好，再把另一位叫出來
    function become(key, name) {
      const mine = ({ name, stage, spent, food, born, own = [] }) => ({ name, stage, spent, food, born, own }), fresh = { name, stage: 0, spent: 0, food: {}, born: Date.now(), own: [] };
      if (!data) data = { char: key, ...fresh, seen: Date.now(), stars: 4, moods: {}, earned: {} };
      else if (data.char !== key) {
        const friends = { ...data.friends, [data.char]: mine(data) }, next = { own: [], ...(friends[key] || fresh) };
        delete friends[key];
        Object.assign(data, next, { char: key, friends });
      }
      save();
    }
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-gems]')) { openShop(); return; }
      if (e.target.closest('[data-care]')) return gentle.care('talk');
      if (e.target.closest('[data-trip]')) { week = e.target.closest('[data-trip]').dataset.trip; step = TRIP_PAGE; }
      else if (e.target.closest('[data-star]')) { star = +e.target.closest('[data-star]').dataset.star; step = NIGHT_PAGE; }
      else if (e.target.closest('[data-reply]')) { night.answer(data, star, +e.target.closest('[data-reply]').dataset.reply); sound.chime(2); earn('night'); }
      else if (e.target.closest('[data-skip]')) step = PICK;
      else if (e.target.closest('[data-n]')) step++;
      else if (e.target.closest('[data-back]')) step = PICK;
      else if (e.target.closest('[data-hi]')) step = NAME;
      else if (e.target.closest('[data-open]')) {
        const k = e.target.closest('[data-open]').dataset.open;
        if (k === 'meet') { who = of; step = MEET; } else if (k === '0') step = 0; else { chap = +k; step = tab === 'own' ? OWN : CHAPTER; }
      }
      else if (e.target.closest('[data-shut]')) {
        if (!home || step === BOOK || step === PICK) { const told = step === NIGHT_PAGE; home = false; finish(); if (told) speak(greeting()); return; }
        step = BOOK; // 從故事書打開的，看完翻回目錄
      }
      else if (e.target.closest('[data-main]')) step = CHAPTER;
      else if (e.target.closest('[data-tab]')) { tab = e.target.closest('[data-tab]').dataset.tab; if (tab === 'main' || tab === 'more') of = data.char; }
      else if (e.target.closest('[data-of]')) {
        of = e.target.closest('[data-of]').dataset.of;
        if (grown(of)) tab = 'own'; else { who = of; of = data.char; home = false; step = MEET; }
      }
      else if (e.target.closest('[data-who]')) {
        who = e.target.closest('[data-who]').dataset.who;
        if (grown(who)) { if (!pay(who)) return; become(who); finish(); face(); render(); speak(idleLine()); return; }
        step = MEET;
      }
      else return;
      sound.unlock(); sound.tick();
      draw();
      if (e.target.closest?.('[data-reply]')) el.scrollTop = 9999; // 回答後，停在牠的反應
    });
    el.addEventListener('change', (e) => {
      if (!e.target.matches('[data-title]')) return;
      const text = e.target.value.trim();
      if (gentle.risky(text)) return gentle.care('talk'); // 求助的話不當成標題存
      trip.rename(e.target.dataset.title, text); save();
      body.querySelector('.pi-chap').lastChild.textContent = trip.titleOf(e.target.dataset.title);
    });
    el.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#petNameInput').value.trim() || petInfo(who).name, first = !data;
      if (!first && grown(who)) return; // 連點兩次
      if (!pay(who)) return; // 寶石不夠時打開商店，名字會留著
      become(who, name);
      if (!first) data.stars += PET_GIFT.meet;
      save();
      finish();
      open();
      arrive();
      speak(first ? `從今天起，牠叫${name}。先抽一張牌，看看今天。` : `${name}從身後拿出 ${PET_GIFT.meet} 顆星星。牠說，路上撿的。`);
      if (todayDaily()) earn('daily');
    });
    return { unread, open(change) { swap = !!change; home = false; step = change ? PICK : 0; el.hidden = false; draw(); },
      book() { swap = true; of = data.char; tab = newOwn() ? 'own' : trip.fresh(data) ? 'trip' : newMain() ? 'main' : 'own'; step = BOOK; el.hidden = false; draw(); },
      trips() { swap = true; of = data.char; tab = 'trip'; step = BOOK; el.hidden = false; draw(); },
      trip(key) { swap = true; home = false; of = data.char; tab = 'trip'; week = key; step = TRIP_PAGE; el.hidden = false; draw(); },
      night() { const s = night.hear(data); if (s < 0) return; swap = true; home = false; of = data.char; tab = 'main'; star = s; step = NIGHT_PAGE; el.hidden = false; draw(); },
      chapter(n) { swap = true; home = false; of = data.char; chap = n; step = OWN; el.hidden = false; draw(); },
      redraw() { if (el.hidden) return; const v = $('#petNameInput')?.value; draw(); if (v && $('#petNameInput')) $('#petNameInput').value = v; } };
  })();

  render();
  if (!data) intro.open();
  // 心情說完了：有說出感受，牠就重複那個詞，讓你知道牠聽見的是哪一個
  function heard(e) {
    face(e.m >= 3 ? 'sad' : 'happy', 2200);
    speak(e.feel.length ? `「${e.feel[e.feel.length - 1]}」。\n牠聽見了，替你收好。` : info().moods[e.m]);
    if (e.m >= 3 && dayKey(e.t) === dayKey(Date.now())) setTimeout(() => state.screen === 'pet' && !$('#breathBtn').hidden && point('#breathBtn'), 1600); // 先讓身體緩一緩，不急著給建議
    render();
  }
  return { open, earn, info, heard, toast, keep: () => { save(); render(); }, light: (zh) => give(PET_BONUS.light, `點亮${zh}，`), forget() { if (data) { data.moods = {}; delete data.trips; delete data.eve; night.forget(data); save(); } }, // 清除紀錄時，旅程的標題一起刪
    get data() { return data; } };
})();
