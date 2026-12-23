'use strict';

// 守護者養成：開場故事、選角色、星星、撫摸、餵食、心情、八階段成長

/* ================= 設定（要調整節奏改這裡就好） ================= */
// need：累計「用掉」多少星星會進到這個階段
const PET_STAGES = [
  { need: 0, name: '菜鳥青年' }, { need: 30, name: '見習守護者' }, { need: 100, name: '熱血特訓生' }, { need: 220, name: '轉骨期' },
  { need: 400, name: '星紋鬥士' }, { need: 700, name: '深海隊長' }, { need: 1100, name: '星海戰神' }, { need: 1700, name: '法力無邊' },
];
const PET_EARN = { daily: 1, vow: 1, kept: 2, mood: 1, touch: 1 }; // 每天各一次，一天最多 6 顆
const PET_FOODS = [
  { key: 'fire', name: '火星辣蝦', trait: '熱血', cost: 2, color: '#ff8a5c', say: '好辣！可是……我還要！' },
  { key: 'water', name: '月光果凍', trait: '黏人', cost: 2, color: '#7cc8ff', say: '涼涼的，像你摸我的頭。' },
  { key: 'air', name: '雲朵棉花糖', trait: '機靈', cost: 2, color: '#d9d4ff', say: '一碰到舌頭就不見了，是魔法嗎？' },
  { key: 'earth', name: '珊瑚餅乾', trait: '沉穩', cost: 2, color: '#ffd27a', say: '我留了一半，想跟你分。' },
];
const PET_MOODS = [
  { name: '很好', say: '真的嗎！那我今天也要很好！' },
  { name: '不錯', say: '嗯嗯，不錯的一天最棒了。' },
  { name: '普通', say: '普通也很好，我陪你一起普通。' },
  { name: '有點累', say: '那今天就慢慢來，我的小毯子借你。' },
  { name: '難過', say: '過來，我抱著你。不用說話也沒關係。' },
];
const PET_CHARS = [
  { key: 'shark', zh: '鯊鯊', line: '愛哭的勇者', open: true },
  { key: 'turtle', zh: '海龜', line: '走到哪睡到哪的賢者' }, { key: 'manta', zh: '魔鬼魟', line: '超級怕生的暗夜騎士' },
  { key: 'whaleshark', zh: '鯨鯊', line: '膽小的巨人' }, { key: 'jelly', zh: '水母', line: '藏不住心事的公主' }, { key: 'seahorse', zh: '海馬', line: '掌心大的騎士王' },
];
const PET_STORY = [
  ['很久以前，星海是整片宇宙最亮的地方。', '每一顆星，都是某個人說出口的心願。'],
  ['有一天，主燈熄滅了。', '二十二顆主星散落四方，海裡暗得看不見自己的手。'],
  ['夢魘從黑暗裡長出來，躲進七十八張牌。', '牠們的名字，就是人們心裡的煩惱。'],
  ['這時，一個小小的身影朝你游過來。', '牠想陪你把煩惱打碎，只是牠……還不太可靠。'],
];
// 每個階段的對話：身體越強，心越軟
const PET_LINES = {
  idle: [
    ['我、我不怕黑喔。我只是剛好想抱著毯子。', '你今天會待久一點嗎？'],
    ['你看，毯子變圍巾了，很帥吧？', '我今天練習了勇敢，大概三秒鐘。'],
    ['九十八、九十九……咦，剛剛數到哪？', '特訓完可以吃點心嗎？'],
    ['為什麼只有右手變大啊！', '穿不進衣服了……你不可以笑。'],
    ['我一拳可以打碎隕石。但是那顆有笑臉，我捨不得。', '披風上的補丁不能拆，那是最重要的地方。'],
    ['隊員都說我很可靠。你不要告訴他們我怕打雷。', '巡邏結束，可以摸頭了嗎？'],
    ['剛才召喚了流星雨，因為你說想看。', '星海的敵人看到我就逃。……其實我只是想打招呼。'],
    ['我能移動整片銀河。所以，今天想把月亮放在哪裡？', '力量再大，睡覺還是要蓋小毯子。'],
  ],
  touch: [
    ['嘿嘿，癢癢的。', '再、再一下下。'], ['圍巾要歪掉了啦，嘿嘿。', '充電中……'], ['流汗了還摸，你最好了。', '這也算特訓嗎？'], ['小力一點，右手還不習慣。', '左手也要摸，不然它會難過。'],
    ['戰士……不需要……好吧，需要。', '別停。這是命令。……拜託。'], ['本隊長批准你再摸五分鐘。', '不要被隊員看到就好。'], ['戰神的弱點就是下巴，你別說出去。', '呼嚕……剛剛那不是我的聲音。'], ['宇宙先暫停一下，我在被摸頭。', '法力無邊，但是抵抗不了這個。'],
  ],
  evolve: ['', '圍巾是你幫我綁的，我會努力配得上它！', '從今天開始特訓！目標是……先做完一下伏地挺身！', '身體好奇怪，右手不聽話……你還認得我嗎？', '小毯子變成披風了。你看，補丁還在喔。', '我有隊員了。可是第一個想告訴的還是你。', '整片海都在發光。你站近一點，我保護你。', '我做到了。……我可以哭一下嗎？'],
};

/* ================= 資料 ================= */
const PET_KEY = 'starSea.pet';
const pet = (() => {
  let data = store.get(PET_KEY, null);
  const save = () => store.set(PET_KEY, data);
  const stageOf = (spent) => PET_STAGES.reduce((s, x, i) => (spent >= x.need ? i : s), 0);
  const room = $('#pet'), stageEl = $('#petStage'), say = $('#petSay'), home1 = $('#petHome');
  const pickLine = (list) => list[Math.floor(rand() * list.length)];
  let moodTimer = 0, sayTimer = 0;
  const live = livePet(stageEl), still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 每天每種行為只給一次星星，抽再多牌也不會變多
  function earn(kind) {
    if (!data) return 0;
    const today = dayKey(Date.now());
    if (data.earned.day !== today) data.earned = { day: today };
    if (data.earned[kind]) return 0;
    data.earned[kind] = true;
    data.stars += PET_EARN[kind];
    save();
    toast(`得到 ${PET_EARN[kind]} 顆星星`);
    render();
    return PET_EARN[kind];
  }
  function toast(text) {
    const el = $('#petToast');
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }
  function speak(text) {
    clearTimeout(sayTimer);
    say.textContent = text;
    say.classList.remove('pop');
    void say.offsetWidth;
    say.classList.add('pop');
    sayTimer = setTimeout(() => state.screen === 'pet' && speak(pickLine(PET_LINES.idle[data.stage])), 14000);
  }
  function face(mood, ms) {
    if (!stageEl.querySelector('.pet-still')) stageEl.insertAdjacentHTML('afterbegin', '<div class="pet-still"></div>');
    stageEl.querySelector('.pet-still').innerHTML = petArt(data.char, data.stage, data.stage < 3 ? 'normal' : mood); // 不能動的手機看這張
    if (!still) live.set(data.stage, mood || 'normal');
    clearTimeout(moodTimer);
    if (ms) moodTimer = setTimeout(() => face(), ms);
  }

  function render() {
    home1.hidden = !data;
    if (!data) return;
    live.kick();
    const st = PET_STAGES[data.stage], next = PET_STAGES[data.stage + 1];
    home1.innerHTML = `${petArt(data.char, data.stage)}<span>${data.stars}</span>`;
    home1.setAttribute('aria-label', `去找${data.name}，有 ${data.stars} 顆星星`);
    $('#petName').textContent = data.name;
    $('#petStars').textContent = data.stars;
    const top = PET_FOODS.map((f) => [data.food[f.key] || 0, f.trait]).sort((a, b) => b[0] - a[0])[0];
    $('#petRank').textContent = `第 ${data.stage + 1} 階 · ${st.name}${top[0] >= 3 ? ` · ${top[1]}` : ''}`;
    $('#petBar i').style.width = `${next ? ((data.spent - st.need) / (next.need - st.need)) * 100 : 100}%`;
    $('#petNext').textContent = next ? `再用 ${next.need - data.spent} 顆星星，成為「${next.name}」` : '星海最亮的守護者';
    const today = todayDaily();
    const v = vow.pending(), ask = vow.asking();
    $('#petVow').hidden = !v;
    room.classList.toggle('has-vow', !!v);
    if (v) $('#petVow').innerHTML = `<small>${dayKey(v.t) === dayKey(Date.now()) ? '今天' : '之前'}的約定 · ${CARD_BY_FILE[v.file].zh}「${v.name}」</small><b>${v.act}</b><div><button data-kept="1">做到了</button><button data-kept="0.5">做了一點</button>${ask ? '<button data-kept="0">還沒</button>' : ''}</div>`;
    room.querySelector('.pet-panel').classList.toggle('asking', ask); // 牠在問你話時，先收起心情
    if (ask) home1.innerHTML += '<em>想問你一件事</em>';
    $('#diveBtn').innerHTML = today ? `跳進「${CARD_BY_FILE[today.picks[0].file].zh}」<small>用今天的牌，打碎現在的煩惱</small>` : '抽今天的牌<small>再跳進去打碎煩惱</small>';
    $('#mapBtn').textContent = `星圖 ${dive.lit()}/78`;
    const m = data.moods[dayKey(Date.now())];
    document.querySelectorAll('#petMoods button').forEach((b, i) => b.classList.toggle('on', m === i));
    document.querySelectorAll('#petFoods button').forEach((b, i) => (b.disabled = data.stars < PET_FOODS[i].cost));
  }

  // 關心：先看多久沒來，再看昨天抽到的牌
  function greeting() {
    const now = Date.now(), away = data.seen ? Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(data.seen).setHours(0, 0, 0, 0)) / 864e5) : 0;
    data.seen = now;
    save();
    const v = vow.pending();
    if (v && vow.asking()) return `你為「${v.worry}」選了「${v.name}」。後來有做到嗎？`;
    if (v) return `我們約好了喔：${v.act}。`;
    if (away >= 3) return '你來了！我沒有一直在等喔。……好啦，有一點想你。';
    const y = new Date(now); y.setDate(y.getDate() - 1);
    const past = store.get(HISTORY_KEY, []).find((h) => h.spread === 'one' && dayKey(h.t) === dayKey(y.getTime()));
    if (past) return `昨天抽到「${CARD_BY_FILE[past.picks[0].file].zh}」，後來還好嗎？`;
    if (data.moods[dayKey(y.getTime())] >= 3) return '昨天你說有點累，今天好一點了嗎？';
    return pickLine(PET_LINES.idle[data.stage]);
  }

  function open() {
    if (!data) return intro.open();
    if (state.phase !== 'idle') return;
    showScreen('pet');
    face();
    render();
    speak(greeting());
  }

  /* ---------- 撫摸 ---------- */
  let rub = null, rubbed = 0;
  stageEl.addEventListener('pointerdown', (e) => { rub = { x: e.clientX, y: e.clientY }; stageEl.setPointerCapture?.(e.pointerId); });
  stageEl.addEventListener('pointermove', (e) => {
    if (!rub) return;
    const mid = stageEl.getBoundingClientRect(); live.look((e.clientX - mid.left - mid.width / 2) / 500);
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
    stageEl.classList.remove('wiggle'); void stageEl.offsetWidth; stageEl.classList.add('wiggle');
    speak(pickLine(PET_LINES.touch[data.stage]));
    earn('touch');
  }

  /* ---------- 餵食 ---------- */
  let busy = false;
  async function feed(i, btn) {
    const f = PET_FOODS[i];
    if (busy || data.stars < f.cost) return;
    busy = true;
    data.stars -= f.cost;
    data.spent += f.cost;
    data.food[f.key] = (data.food[f.key] || 0) + 1;
    save();
    render();
    const a = btn.getBoundingClientRect(), b = stageEl.getBoundingClientRect();
    const dot = document.createElement('i');
    dot.className = 'pet-bite';
    dot.style.background = f.color;
    document.body.appendChild(dot);
    face('eat');
    const mx = b.left + b.width / 2, my = b.top + b.height * 0.4;
    await dot.animate([
      { transform: `translate(${a.left + a.width / 2}px, ${a.top}px) scale(1)` },
      { transform: `translate(${(a.left + a.width / 2 + mx) / 2}px, ${my - 70}px) scale(1.25)`, offset: 0.55 },
      { transform: `translate(${mx}px, ${my}px) scale(.35)` },
    ], { duration: 650, easing: 'ease-in-out' }).finished.catch(() => {});
    dot.remove();
    fx.burst(mx, my, 26, 4); live.poke();
    sound.unlock(); sound.chime(i);
    const to = stageOf(data.spent);
    if (to > data.stage) await evolve(to);
    else { face('happy', 1600); speak(f.say); }
    busy = false;
  }

  /* ---------- 成長 ---------- */
  async function evolve(to) {
    const b = stageEl.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    speak('咦？身體……熱熱的……');
    stageEl.classList.add('charging'); live.charge(true);
    sound.charge();
    await sleep(1500);
    const flash = $('#flash');
    flash.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 900 });
    data.stage = to;
    save();
    stageEl.classList.remove('charging'); live.charge(false);
    face(to === PET_STAGES.length - 1 ? 'sad' : 'happy', 4200);
    fx.burst(x, y, 90, 9);
    stageEl.classList.remove('grow'); void stageEl.offsetWidth; stageEl.classList.add('grow');
    render();
    toast(`成長為「${PET_STAGES[to].name}」`);
    speak(PET_LINES.evolve[to]);
  }

  $('#petFoods').innerHTML = PET_FOODS.map((f, i) => `<button data-i="${i}"><i style="background:${f.color}"></i><b>${f.name}</b><small>${f.cost} 顆 · ${f.trait}</small></button>`).join('');
  $('#petFoods').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) feed(+b.dataset.i, b); });
  $('#petMoods').innerHTML = PET_MOODS.map((m, i) => `<button data-i="${i}">${m.name}</button>`).join('');
  $('#petMoods').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    data.moods[dayKey(Date.now())] = +b.dataset.i;
    save();
    face(+b.dataset.i >= 3 ? 'sad' : 'happy', 2200);
    speak(PET_MOODS[b.dataset.i].say);
    earn('mood');
    render();
  });
  home1.addEventListener('click', open);
  room.querySelector('.pet-back').addEventListener('click', () => showHome());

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
      speak(done === 1 ? `你真的做到了！「${v.worry}」是不是小一點了？` : '一點也算數。我有看到你的努力。');
    } else speak('沒關係，今天已經很不容易了。明天我再問你。');
    render();
  });

  /* ---------- 校準工具（正式上線前移除） ---------- */
  $('#petTools').addEventListener('click', async (e) => {
    const act = e.target.dataset.t;
    if (!act || busy) return;
    if (act === 'stars') { data.stars += 50; save(); render(); }
    if (act === 'next' && data.stage < PET_STAGES.length - 1) { busy = true; data.spent = PET_STAGES[data.stage + 1].need; await evolve(data.stage + 1); busy = false; }
    if (act === 'prev' && data.stage > 0) { data.stage--; data.spent = PET_STAGES[data.stage].need; save(); face(); render(); speak(pickLine(PET_LINES.idle[data.stage])); }
    if (act === 'any') { const c = CARDS[Math.floor(rand() * CARDS.length)]; dive.open([{ card: c, reversed: rand() < 0.5 }]); }
    if (act === 'all') { dive.all(); dive.map(); }
    if (act === 'night') { vow.age(864e5); open(); }
    if (act === 'day') { data.earned = {}; save(); speak('新的一天！又可以拿星星了。'); }
    if (act === 'reset') { data = null; try { localStorage.removeItem(PET_KEY); } catch { /* 沒有儲存空間就不用清 */ } render(); showHome(); intro.open(); }
  });

  /* ================= 開場故事 ================= */
  const intro = (() => {
    const el = $('#petIntro'), body = el.querySelector('.pi-body');
    let step = 0;
    function draw() {
      if (step < PET_STORY.length) {
        body.innerHTML = `<div class="pi-story">${PET_STORY[step].map((l, i) => `<p style="animation-delay:${i * 0.9}s">${l}</p>`).join('')}</div>
          <button class="primary" data-n>${step === PET_STORY.length - 1 ? '你是誰？' : '繼續'}</button>${step === 0 ? '<button class="pi-skip" data-skip>略過故事</button>' : ''}`;
      } else if (step === PET_STORY.length) {
        body.innerHTML = `<h2>選擇你的守護者</h2><div class="pi-chars">${PET_CHARS.map((c) => `<button ${c.open ? 'data-n' : 'disabled'}>
          <span class="pi-pic">${petArt(c.key, 0)}${c.open ? '' : '<em>即將登場</em>'}</span><b>${c.zh}</b><small>${c.line}</small></button>`).join('')}</div>`;
      } else {
        body.innerHTML = `<div class="pi-meet">${petArt('shark', 0)}</div><h2>幫牠取個名字</h2>
          <form><input id="petNameInput" maxlength="8" placeholder="鯊鯊" autocomplete="off" aria-label="守護者的名字"><button class="primary" type="submit">一起出發</button></form>`;
      }
    }
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-skip]')) step = PET_STORY.length;
      else if (e.target.closest('[data-n]')) step++;
      else return;
      sound.unlock(); sound.tick();
      draw();
    });
    el.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#petNameInput').value.trim() || '鯊鯊';
      data = { char: 'shark', name, born: Date.now(), seen: Date.now(), stars: 4, spent: 0, stage: 0, food: {}, moods: {}, earned: {} };
      save();
      el.hidden = true;
      open();
      speak(`${name}……這是我的名字嗎？那……我們先抽一張牌，看看夢魘躲在哪裡？`);
      if (todayDaily()) earn('daily');
    });
    return { open() { step = 0; draw(); el.hidden = false; } };
  })();

  render();
  if (!data) intro.open();
  return { open, earn, get data() { return data; } };
})();
