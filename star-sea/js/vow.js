'use strict';

// 約定：從牌裡帶走一件今天做得到的小事，守護者之後會問你有沒有做到。只存在這台裝置。

// 現在最煩的事：依占卜類別給選項，也可以自己寫
const WORRIES = {
  general: ['怕做錯決定', '想太多', '好累', '沒有方向'],
  love: ['猜不透對方', '怕被拒絕', '怕失去對方', '還放不下'],
  career: ['事情做不完', '怕被換掉', '跟人處不來', '錢不夠用'],
  study: ['怕考不好', '讀不進去', '比不上別人', '時間不夠'],
  self: ['覺得不夠好', '一直拖延', '怕別人失望', '沒有方向'],
};
const WORRY_NONE = '心裡的事';
// 小夢魘身上的低語
// 每一句被撞散時，換成一句說得通的話；不喊口號，也不否認難處
const WHISPER_BACK = { 萬一呢: '也可能順利', 來不及了: '從這裡開始', 不夠好: '已經走到這了', 算了吧: '先做一點點', 都是我: '不全是你', 一個人: '有人在旁邊', 別人會笑: '他們也緊張過', 再等等: '現在就可以' };
const WHISPERS = Object.keys(WHISPER_BACK);

// 盡量在標點的地方換行，不把詞切開
const phrase = (s) => s.replace(/[^，。：；？]+[，。：；？]*[」]*/g, (x) => `<span class="ph">${x}</span>`);

// 一種方法的說明：為什麼有用、三個步驟、卡住的時候（舊約定沒有記方法，就不顯示）
const howTo = (k) => {
  const m = METHODS[k];
  return m ? `<div class="howto"><section><h4>${m.zh}</h4><p>${m.why}</p></section><section><h4>想做得完整一點，可以這樣</h4><ol>${m.how.map((x) => `<li>${x}</li>`).join('')}</ol></section><section><h4>卡住的時候</h4><p>${m.stuck}</p></section></div>` : '';
};

const vow = (() => {
  const KEY = 'starSea.vows', DAY = 864e5;
  let list = store.get(KEY, []);
  const save = () => store.set(KEY, (list = list.slice(0, 400)));
  const top = (arr) => {
    const n = {};
    arr.forEach((x) => x && (n[x] = (n[x] || 0) + 1));
    return Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  };
  return {
    // 同一天再選一次就換成新的約定；done：1 做到了、0.5 做了一點、0 還沒回答
    take(v) {
      list = list.filter((x) => !(dayKey(x.t) === dayKey(Date.now()) && !x.done));
      list.unshift({ ...v, t: Date.now(), done: 0 });
      save();
    },
    // 可以約的時刻：跟著現在幾點走，已經過去的不列
    times(h = new Date().getHours()) {
      return h < 5 ? ['現在', '睡前', '起床後'] : h < 11 ? ['現在', '午休時', '回到家後', '睡前'] : h < 17 ? ['現在', '回到家後', '晚餐後', '睡前'] : h < 21 ? ['現在', '洗完澡後', '睡前'] : ['現在', '睡前', '明天早上'];
    },
    // 三天沒回答就讓它過去，不追著問
    pending: () => list.find((x) => !x.done && Date.now() - x.t < 3 * DAY),
    // 晚上六點後，或隔天，守護者才會主動問；說了「還沒」當天就不再問
    asking() {
      const v = this.pending(), now = Date.now();
      return !!v && v.asked !== dayKey(now) && (dayKey(v.t) !== dayKey(now) || new Date(now).getHours() >= 18);
    },
    answer(done) {
      const v = this.pending();
      if (!v) return;
      if (done) v.done = done; else v.asked = dayKey(Date.now());
      save();
    },
    of: (id) => id && list.find((x) => x.id === id),
    kept: (file) => list.some((x) => x.file === file && x.done),
    review() {
      const m = list.filter((x) => Date.now() - x.t < 30 * DAY), kept = m.filter((x) => x.done).length;
      if (m.length < 3) return `每次記下的約定都會記在這裡。再 ${3 - m.length} 次，就能看出你常煩什麼、習慣怎麼面對。`;
      const w = top(m.map((x) => x.worry !== WORRY_NONE && x.worry)), k = top(m.map((x) => WAY_KIND[x.el]));
      return `最近 30 天${w ? `，你最常煩的是「${w[0]}」` : ''}，最常選的方式是「${k[0]}」。${m.length} 個約定做到了 ${kept} 個。`;
    },
    all: () => list,
    clear() { list = []; save(); },
    age(ms) { list.forEach((x) => (x.t -= ms)); save(); }, // 校準工具用
  };
})();
