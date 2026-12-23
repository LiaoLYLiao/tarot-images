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
const WORRY_NONE = '說不出的不安';
// 小夢魘身上的低語
const WHISPERS = ['萬一呢', '來不及了', '不夠好', '算了吧', '都怪你', '沒用的', '別人會笑', '再等等'];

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
      if (m.length < 3) return `每次帶走的約定都會記在這裡。再 ${3 - m.length} 次，就能看出你常煩什麼、習慣怎麼面對。`;
      const w = top(m.map((x) => x.worry !== WORRY_NONE && x.worry)), k = top(m.map((x) => WAY_KIND[x.el]));
      return `最近 30 天${w ? `，你最常煩的是「${w[0]}」` : ''}，最常選的方式是「${k[0]}」。${m.length} 個約定做到了 ${kept} 個。`;
    },
    all: () => list,
    clear() { list = []; save(); },
    age(ms) { list.forEach((x) => (x.t -= ms)); save(); }, // 校準工具用
  };
})();
