// 把抽到的牌組合成解讀文字。p = { card, reversed, slot }
const POS_LENS = {
  主題: (kw) => `這次問題真正的核心課題是「${kw}」，其他三張牌都在描述這個課題如何在你的生活中展開`,
  過去: (kw) => `過去的「${kw}」形塑了你今天的處境，這股能量至今仍在影響你`,
  現在: (kw) => `你此刻正處在「${kw}」的狀態中，這是你最需要正視的現實`,
  未來: (kw) => `照目前的方向走下去，事情可能朝「${kw}」發展；未來並非注定，你的選擇仍能改變它`,
  今日指引: (kw) => `今天的關鍵字是「${kw}」，留意生活中與它呼應的小事`,
  現況: (kw) => `問題的核心落在「${kw}」`,
  阻礙: (kw) => `橫在面前的挑戰是「${kw}」，這是你需要跨越的課題`,
  根基: (kw) => `整件事的深層根源與「${kw}」有關，可能是你還沒意識到的部分`,
  目標: (kw) => `你有意識在追求的是「${kw}」`,
  近未來: (kw) => `接下來不久，你將會遇到「${kw}」`,
  自我: (kw) => `你面對這件事的態度是「${kw}」`,
  環境: (kw) => `周遭的人事物為你帶來「${kw}」的影響`,
  希望與恐懼: (kw) => `你心中既期待又害怕的是「${kw}」`,
  結果: (kw) => `綜合所有能量，最可能的走向是「${kw}」`,
  關係現況: (kw) => `你們的關係目前處在「${kw}」的狀態`,
  你的心意: (kw) => `你在這段關係裡的感受是「${kw}」`,
  對方的心意: (kw) => `對方心裡的感受是「${kw}」`,
  未來發展: (kw) => `照目前的相處方式，關係可能朝「${kw}」發展`,
  優勢: (kw) => `你可以好好發揮的長處是「${kw}」`,
  挑戰: (kw) => `需要克服的課題是「${kw}」`,
  建議: (kw) => `接下來的行動方向是「${kw}」`,
  目前狀態: (kw) => `你現在的學習狀態是「${kw}」`,
  學習優勢: (kw) => `你可以依靠的學習優勢是「${kw}」`,
  需要加強: (kw) => `讓你卡住、需要加強的是「${kw}」`,
  方法建議: (kw) => `適合你的學習方式與「${kw}」有關`,
  可能結果: (kw) => `持續努力下去，成果會朝「${kw}」發展`,
  'A 的發展': (kw) => `選擇 A 之後，過程會經歷「${kw}」`,
  'A 的結果': (kw) => `選擇 A 最後的結果是「${kw}」`,
  'B 的發展': (kw) => `選擇 B 之後，過程會經歷「${kw}」`,
  'B 的結果': (kw) => `選擇 B 最後的結果是「${kw}」`,
  他怎麼看你: (kw) => `在對方眼中，你給人「${kw}」的感覺`,
  真正的感受: (kw) => `對方心裡真正的感受是「${kw}」`,
  接下來的打算: (kw) => `對方接下來可能會朝「${kw}」的方向行動`,
  你的位置: (kw) => `你在職場中正處於「${kw}」的狀態`,
  周遭的人: (kw) => `周遭同事與主管帶來「${kw}」的能量`,
  相處之道: (kw) => `改善關係的關鍵在於「${kw}」`,
  準備狀態: (kw) => `你目前的準備狀態是「${kw}」`,
  需要注意: (kw) => `考前最需要留意的是「${kw}」`,
  考試結果: (kw) => `照目前的努力，結果會朝「${kw}」發展`,
  現在的情緒: (kw) => `你此刻真實的感受是「${kw}」`,
  情緒的根源: (kw) => `這份感受的根源與「${kw}」有關`,
  療癒的方法: (kw) => `照顧自己的方式是「${kw}」`,
  核心課題: (kw) => `你現在最重要的成長功課是「${kw}」`,
  身體: (kw) => `身體與生活狀態在提醒你「${kw}」`,
  心理: (kw) => `你的情緒與想法正處在「${kw}」`,
  靈性: (kw) => `內在與信念層面給你的指引是「${kw}」`,
};

// 某張牌在某個面向（love／work／self）的意思；逆位時用逆位的寫法（建議沒有分正逆位）
const aspectOf = (p, field) => (p.reversed && p.card[`${field}Rev`]) || p.card[field];
const kwOf = (p) => (p.reversed ? p.card.rev : p.card.up);
const textOf = (p) => (p.reversed ? p.card.revText : p.card.upText);
const orientOf = (p) => (p.reversed ? '逆位' : '正位');
const firstKw = (p) => kwOf(p).split('、')[0];

function rankLabel(card) {
  return card.rank < 10 ? `數字${RANKS[card.rank][1]}` : `宮廷牌「${RANKS[card.rank][1]}」`;
}

// 牌在這個牌位上的意義，加上數字與花色的能量
function positionText(p, spread) {
  const pos = spread.positions[p.slot], c = p.card, kw = kwOf(p), lens = POS_LENS[pos.name];
  const head = `${lens ? lens(kw) : `這個位置說的是「${kw}」`}。`;
  if (c.major) return `${head}這是一張大牌，說的通常是影響比較久的事。`;
  const [rm, rd] = RANK_MEANING[c.rank], sd = SUIT_DOMAIN[c.suit];
  return `${head}${sd.zh}談的是${sd.area}；${rankLabel(c)}帶著「${rm}」：${rd}。`;
}

// 一張牌的走向：看這張牌在這個方向上的意思，不是只看正逆位（聖杯五正位是失落，逆位反而是釋懷）
const flowOf = (p) => QUICK_SCORE[p.card.file][p.reversed ? 1 : 0];
const flowText = (p) => (flowOf(p) > 0 ? '走向是順的，照自己的步調往前就好。'
  : flowOf(p) < 0 ? '這條路走起來會有點吃力，不是你不夠好。現在調整還來得及，先從一件小事開始。'
  : '走向還沒有定下來，你接下來的選擇會影響它。');
// 二選一：結果牌比過程牌重要
const choiceScore = (mid, end) => flowOf(mid) + flowOf(end) * 2;

// 整體能量分析
function overviewNotes(picks, spreadKey) {
  const notes = [];
  const n = picks.length;
  if (n < 2) return notes;

  const counts = {};
  picks.forEach((p) => (counts[p.card.element] = (counts[p.card.element] || 0) + 1));
  const [topEl, topN] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  if (topN > 1) notes.push(`主導元素是「${ELEMENTS[topEl].zh}」（${topN} 張），這次的關鍵在於${ELEMENTS[topEl].desc}。`);

  const minors = picks.filter((p) => !p.card.major);
  if (minors.length >= 2) {
    const suits = {};
    minors.forEach((p) => (suits[p.card.suit] = (suits[p.card.suit] || 0) + 1));
    if (minors.length >= 3) {
      Object.keys(SUIT_DOMAIN).filter((s) => !suits[s]).forEach((s) => notes.push(SUIT_DOMAIN[s].lack));
    }
  }

  if (spreadKey !== 'theme') {
    const majors = n - minors.length;
    if (majors / n >= 0.5) notes.push(`大阿爾克那佔了 ${majors} 張，這件事牽動著深層的人生課題，不只是一時的狀況。`);
    else if (majors === 0) notes.push('全是小阿爾克那，這是日常層面的事，主導權在你自己手上。');
  }

  const revs = picks.filter((p) => p.reversed).length;
  if (revs === 0) notes.push('全部是正位，牌說的都是看得見、正在發生的事。');
  else if (revs / n > 0.5) notes.push(`逆位有 ${revs} 張，比較多。有些事還放在心裡，沒有說出來。`);

  const pips = minors.filter((p) => p.card.rank < 10);
  if (pips.length >= 2) {
    if (pips.every((p) => p.card.rank <= 2)) notes.push('數字牌都偏小，事情還在早期階段，有很大的發展空間。');
    else if (pips.every((p) => p.card.rank >= 6)) notes.push('數字牌都偏大，事情已進入後期，接近收尾或轉換的時刻。');
  }
  const ranks = {};
  minors.forEach((p) => (ranks[p.card.rank] = (ranks[p.card.rank] || 0) + 1));
  Object.entries(ranks).filter(([, v]) => v >= 2).forEach(([r, v]) => {
    notes.push(`出現 ${v} 張「${RANKS[r][1]}」，「${RANK_MEANING[r][0]}」的主題被特別強調。`);
  });
  const courts = minors.filter((p) => p.card.rank >= 10).length;
  if (courts) notes.push(`出現 ${courts} 張宮廷牌，可能代表參與其中的某個人，或是你需要扮演的角色。`);
  return notes.slice(0, 4);
}

// 把牌串成一段故事
function storyParagraphs(picks, spreadKey, spread) {
  const at = (name) => picks.find((p) => spread.positions[p.slot].name === name);
  const out = [];
  if (spreadKey === 'theme') {
    const T = at('主題'), past = at('過去'), now = at('現在'), fut = at('未來');
    out.push(`這次的核心課題是「${T.card.zh}」（${orientOf(T)}）。${textOf(T)}`);
    out.push(`從過去的「${past.card.zh}」（${kwOf(past)}）出發，走到現在的「${now.card.zh}」（${kwOf(now)}）。若順著目前的方向前進，未來將迎來「${fut.card.zh}」（${kwOf(fut)}）。`);
    let trend = flowText(fut);
    if (fut.card.element === T.card.element) trend += `未來牌與主題同屬「${ELEMENTS[T.card.element].zh}」元素，這個課題將在未來得到最直接的展現。`;
    out.push(trend);
  } else if (spreadKey === 'celtic') {
    const now = at('現況'), block = at('阻礙'), root = at('根基'), goal = at('目標'), res = at('結果'), fear = at('希望與恐懼');
    out.push(`問題的核心是「${now.card.zh}」（${kwOf(now)}），而「${block.card.zh}」（${kwOf(block)}）橫在面前，成為你必須跨越的挑戰。`);
    out.push(`你有意識在追求的是「${goal.card.zh}」（${kwOf(goal)}），但整件事的深層根源其實是「${root.card.zh}」（${kwOf(root)}）。你心中的期待與擔憂，則化身為「${fear.card.zh}」。`);
    out.push(`最後的「結果」是「${res.card.zh}」：${textOf(res)}${flowText(res)}`);
  } else if (spreadKey === 'quick') {
    const p = picks[0], v = quickVerdict(p.card, p.reversed);
    out.push(`抽到「${p.card.zh}」（${orientOf(p)}），答案是「${v.zh}」。${v.line}`);
    out.push(textOf(p));
  } else if (spreadKey === 'choice') {
    const now = at('現況'), aMid = at('A 的發展'), aEnd = at('A 的結果'), bMid = at('B 的發展'), bEnd = at('B 的結果');
    out.push(`你站在「${now.card.zh}」（${kwOf(now)}）的處境上做選擇。`);
    out.push(`選擇 A：過程是「${aMid.card.zh}」（${kwOf(aMid)}），最後走向「${aEnd.card.zh}」（${kwOf(aEnd)}）。`);
    out.push(`選擇 B：過程是「${bMid.card.zh}」（${kwOf(bMid)}），最後走向「${bEnd.card.zh}」（${kwOf(bEnd)}）。`);
    const a = choiceScore(aMid, aEnd), b = choiceScore(bMid, bEnd);
    out.push(a === b
      ? '兩個選項的能量相當，沒有哪一邊明顯比較順。這時候不妨回到你心裡真正在乎的事，它會比牌更清楚地告訴你答案。'
      : `整體來看，選擇 ${a > b ? 'A' : 'B'} 的能量比較順暢。不過這只是參考，牌呈現的是此刻的趨勢，真正做決定的永遠是你。`);
  } else if (picks.length > 1) {
    // 關係、職涯、學業、身心靈：依牌位順序串成一段，再看最後一張牌的走向
    out.push(picks.map((p) => `「${spread.positions[p.slot].name}」是「${p.card.zh}」（${kwOf(p)}）`).join('；') + '。');
    const core = picks[0], end = picks.find((p) => END_POS.includes(spread.positions[p.slot].name));
    out.push(`這一切的核心是「${core.card.zh}」：${textOf(core)}`);
    if (end) out.push(`「${spread.positions[end.slot].name}」是「${end.card.zh}」：${textOf(end)}${flowText(end)}`);
  } else {
    const p = picks[0];
    out.push(`今天的指引是「${p.card.zh}」（${orientOf(p)}）。${textOf(p)}`);
  }
  return out;
}

// 小牌與主題牌之間的關係（只用在一大三小）
function themeLink(p, picks, spreadKey) {
  if (spreadKey !== 'theme' || p.slot === 0) return '';
  const T = picks.find((q) => q.slot === 0);
  if (!T) return '';
  const rel = relationOf(T, p);
  return `與主題牌「${T.card.zh}」：${rel.text}${rel.notes.join('')}`;
}

// ---------- 問題分類 ----------
const TOPICS = {
  general: { zh: '綜合' },
  love: { zh: '感情', field: 'love' },
  career: { zh: '事業', field: 'work' },
  study: { zh: '學業', field: 'work' },
  self: { zh: '自我成長', field: 'self' },
};

// 逆位有自己的建議（取自 ways.js），不能沿用正位的那句
const adviceOf = (p) => (p.reversed ? `${WAYS[p.card.file].rev[0].act}。` : p.card.advice);

function topicLine(p, topic) {
  const t = TOPICS[topic];
  if (!t.field) return '';
  return aspectOf(p, t.field);
}

// 每張牌一句話：說別人的牌位只給關鍵字，免得把「你」和對方弄混
const OTHER_POS = ['對方的心意', '真正的感受', '他怎麼看你', '接下來的打算', '周遭的人'];
const firstLine = (text) => text.match(/^[^。]*。?/)[0];
const peekLine = (p, spread, topic) => (OTHER_POS.includes(spread.positions[p.slot].name) ? kwOf(p) : topicLine(p, topic) || firstLine(textOf(p)));

// 問題靈感：用開放式問法（「如何」「什麼」），比「會不會」的是非題更適合塔羅
const QUESTION_IDEAS = {
  general: ['我現在最需要知道的是什麼？', '接下來三個月，我該把重心放在哪裡？', '眼前的困境要怎麼突破？', '我忽略了什麼重要的事？', '這個選擇會帶我走向哪裡？', '宇宙現在想提醒我什麼？'],
  love: ['我們的關係接下來會如何發展？', '對方現在對我的感覺是什麼？', '我該怎麼做，才能讓這段感情更好？', '我在感情裡需要學習的課題是什麼？', '我要怎麼做才能遇到對的人？', '這段感情值得我繼續投入嗎？'],
  career: ['我目前的工作方向適合我嗎？', '換工作對我來說是好的選擇嗎？', '我該如何在職場上更進一步？', '這個專案或合作會怎麼發展？', '我的天賦適合往哪個方向發展？', '職場上的人際問題該怎麼處理？'],
  study: ['我該怎麼準備，才能考出好成績？', '這個科系或方向適合我嗎？', '我讀書效率不好的原因是什麼？', '要不要繼續進修或出國念書？', '我該如何平衡課業與生活？'],
  self: ['我現在最需要放下的是什麼？', '我內心真正渴望的是什麼？', '我該如何更愛自己？', '阻礙我成長的模式是什麼？', '接下來我該培養什麼能力？'],
};

// ---------- 總結：放在完整解讀最前面的一段話 ----------
const CORE_POS = ['主題', '核心課題', '現況', '關係現況', '目前狀態', '今日指引', '真正的感受', '你的位置', '準備狀態', '現在的情緒'];
const END_POS = ['未來', '結果', '未來發展', '可能結果', '接下來的打算', '考試結果'];
const HOW_POS = ['建議', '方法建議', '相處之道', '療癒的方法'];
const MIND_POS = ['對方的心意', '真正的感受', '他怎麼看你'];
const WHY_POS = ['阻礙', '挑戰', '需要加強', '需要注意', '情緒的根源', '周遭的人', '根基', '過去', '心理'];

// 看問題在問什麼，才知道該由哪個牌位來回答
function askKind(q) {
  if (!q) return '';
  if (/為什麼|為何|為啥|怎麼會|怎麼突然|原因|幹嘛/.test(q)) return 'why';
  if (/什麼時候|何時|多久|幾時|哪一天/.test(q)) return 'when';
  if (/喜歡我|愛我|在乎|在想什麼|怎麼想|怎麼看我|對我.*(感覺|意思|感情)|心意|想我/.test(q)) return 'mind';
  if (/該不該|要不要|適合|可不可以|能不能|值得|是不是該|好嗎|該.*嗎|選擇嗎|可以.*嗎/.test(q)) return 'should';
  if (/會不會|會.*嗎|能.*嗎|考得上|考上|會過|順利嗎|成功嗎|結果|未來|(怎麼|如何|怎樣|會有什麼)發展/.test(q)) return 'will';
  if (/怎麼|如何|怎樣|該做什麼|方法|才能/.test(q)) return 'how';
  return '';
}

// 開頭的短版回答：先回應問題，再說走向。走向只看一張牌，前後才不會打架
function summaryReading(picks, spreadKey, spread, topic, question = '') {
  const posOf = (p) => spread.positions[p.slot].name;
  const at = (names) => names.map((n) => picks.find((p) => posOf(p) === n)).find(Boolean);
  const core = at(CORE_POS) || picks.find((p) => p.card.major) || picks[0];
  const end = at(END_POS), how = at(HOW_POS);
  const name = (p) => `「${posOf(p)}」是${p.card.zh}${orientOf(p)}`;
  const mean = (p) => topicLine(p, topic) || textOf(p);
  const say = (p) => (OTHER_POS.includes(posOf(p)) ? `${name(p)}，比較接近「${kwOf(p)}」。` : `${name(p)}。${mean(p)}`);
  const parts = [];
  let used = null;
  if (spreadKey === 'quick') {
    const v = quickVerdict(core.card, core.reversed);
    parts.push(`答案是「${v.zh}」：${v.line}`);
  } else if (picks.length === 1) {
    parts.push(`今天的關鍵字是「${kwOf(core)}」。`, textOf(core));
  } else if (spreadKey === 'choice') {
    const a = choiceScore(at(['A 的發展']), at(['A 的結果'])), b = choiceScore(at(['B 的發展']), at(['B 的結果']));
    parts.push(a === b ? '兩個選項的牌面差不多，沒有哪一邊明顯比較順。回到你真正在乎的事來決定。' : `比較起來，選擇 ${a > b ? 'A' : 'B'} 走起來會順一點。`);
    parts.push(say(core));
  } else {
    const kind = askKind(question), mind = at(MIND_POS), why = at(WHY_POS);
    if (kind === 'why') {
      used = (/[他她]|對方|男友|女友|老公|老婆|前任|曖昧/.test(question) && mind) || why || core;
      parts.push(`${used === mind ? '牌看不見對方沒說出口的理由，但給了一個方向。' : '牌把原因指向這裡：'}${say(used)}`);
    } else if (kind === 'mind' && mind) {
      used = mind;
      parts.push(`對方現在的心裡，${say(used)}`.replace('心裡，「', '心裡：「'));
    } else if (kind === 'should') {
      used = end || core;
      const f = flowOf(used);
      parts.push(`${f > 0 ? '牌面偏向支持。' : f < 0 ? '牌面偏向先等一等。' : '牌面還沒有給出明確的答案。'}${say(used)}`);
    } else if (kind === 'when' || kind === 'will') {
      used = end || core;
      parts.push(`${kind === 'when' ? '牌說不出確切的日子，但看得出走向。' : ''}${say(used)}${flowText(used)}`);
    } else if (kind === 'how') {
      used = how || core;
      parts.push(used === how ? `牌給的方法在這裡：「${posOf(how)}」是${how.card.zh}${orientOf(how)}。${adviceOf(how)}` : `先看清楚現在：${say(core)}`);
    } else {
      used = core;
      parts.push(`這件事的核心在這裡：${say(core)}`);
    }
    if (end && used !== end) parts.push(`${posOf(end).startsWith('接下來') ? '再往後看' : '接下來'}，${say(end)}${flowText(end)}`);
    else if (used !== core) parts.push(`現在的關鍵，${say(core)}`);
  }
  const adviceCard = how && used !== how ? how : end || core;
  return { text: parts.join(''), parts, advice: adviceOf(adviceCard), core, end };
}

// ---------- 隨手一抽：用一張牌回答「要不要做」 ----------
// 每張牌的正位、逆位各自評分：+2 強烈支持、+1 支持、0 中性（還看不清楚）、-1 時機未到、-2 不支持。
// 正逆位不一定相反：例如惡魔逆位是掙脫束縛（支持），命運之輪逆位是運勢低潮（時機未到）。
const QUICK_SCORE = {
  Fool: [2, -1], Magician: [2, -1], HighPriestess: [0, 0], Empress: [2, 0], Emperor: [1, -1], Hierophant: [1, 0],
  Lovers: [2, 0], Chariot: [2, -1], Strength: [2, 0], Hermit: [0, -1], WheelOfFortune: [2, -1], Justice: [1, 0],
  HangedMan: [-1, 1], Death: [0, -1], Temperance: [1, -1], Devil: [-2, 1], Tower: [-2, -1], Star: [2, 0],
  Moon: [-1, 1], Sun: [2, 1], Judgement: [2, -1], World: [2, -1],
  AceWands: [2, -1], TwoWands: [1, 0], ThreeWands: [2, -1], FourWands: [2, 0], FiveWands: [-1, 0], SixWands: [2, -1],
  SevenWands: [1, -1], EightWands: [2, -1], NineWands: [0, -1], TenWands: [-1, 1], PageWands: [1, -1], KnightWands: [1, -2],
  QueenWands: [2, -1], KingWands: [2, -1],
  AceCups: [2, -1], TwoCups: [2, -1], ThreeCups: [2, -1], FourCups: [-1, 1], FiveCups: [-2, 1], SixCups: [0, 0],
  SevenCups: [-1, 1], EightCups: [0, 0], NineCups: [2, 0], TenCups: [2, 0], PageCups: [1, 0], KnightCups: [1, -1],
  QueenCups: [1, 0], KingCups: [1, 0],
  AceSwords: [2, -1], TwoSwords: [0, 0], ThreeSwords: [-2, 0], FourSwords: [-1, 1], FiveSwords: [-2, 0], SixSwords: [1, -1],
  SevenSwords: [-2, 0], EightSwords: [-1, 1], NineSwords: [-2, 0], TenSwords: [-2, 0], PageSwords: [0, 0], KnightSwords: [1, -2],
  QueenSwords: [1, 0], KingSwords: [1, -1],
  AcePentacles: [2, -1], TwoPentacles: [0, 0], ThreePentacles: [2, -1], FourPentacles: [-1, 0], FivePentacles: [-2, 0],
  SixPentacles: [1, -1], SevenPentacles: [-1, -1], EightPentacles: [1, -1], NinePentacles: [2, 0], TenPentacles: [2, -1],
  PagePentacles: [1, -1], KnightPentacles: [1, -1], QueenPentacles: [1, -1], KingPentacles: [2, -1],
};
const VERDICTS = {
  2: { key: 'yes', en: 'Yes', zh: '去做吧', line: '牌面的能量很順，相信自己，放手去做吧。' },
  1: { key: 'lean', en: 'Go gently', zh: '可以試試', line: '整體是支持的，做好準備、一步一步來就好。' },
  0: { key: 'think', en: 'Think again', zh: '再想想', line: '現在還看不清楚，拿不定主意很正常。多知道一點，再決定也不遲。' },
  '-1': { key: 'wait', en: 'Not yet', zh: '時機未到', line: '你等著一個答案，牌卻說再等一下。方向不一定錯，先多準備一點。' },
  '-2': { key: 'no', en: 'No', zh: '先不要', line: '這個答案也許不是你想聽的。先停一下，不做也是一種選擇，決定權還是在你手上。' },
};
function quickVerdict(card, reversed) {
  const score = QUICK_SCORE[card.file][reversed ? 1 : 0];
  return { ...VERDICTS[score], score };
}

// ---------- 給 AI 的提問：讓使用者自己貼到 ChatGPT、Claude、Gemini 等聊天機器人 ----------
function aiPrompt(reading) {
  const sp = SPREADS[reading.spread];
  const picks = [...reading.picks].sort((a, b) => a.slot - b.slot);
  const topic = TOPICS[reading.topic] || TOPICS.general;
  const lines = [];
  lines.push('你是一位溫柔、專業的塔羅解牌師。請根據我抽到的牌，針對我的問題給我解讀。');
  lines.push('');
  lines.push(`我的問題：${reading.question || '（請在這裡寫下你的問題）'}`);
  if (reading.spread === 'quick') lines.push('問題類型：要不要做某件事（隨手一抽，一張牌）');
  else lines.push(`問題類型：${topic.zh}`);
  lines.push(`牌陣：${sp.name}（${sp.positions.length} 張）`);
  lines.push('');
  lines.push('抽到的牌：');
  picks.forEach((p, i) => {
    const pos = sp.positions[p.slot];
    lines.push(`${i + 1}. ${pos.name}（${pos.desc}）：${p.card.zh} ${p.card.en}，${p.reversed ? '逆位' : '正位'}`);
  });
  lines.push('');
  lines.push('請這樣回答我：');
  lines.push('1. 先用兩三句話給我總結和明確的方向。');
  lines.push('2. 再逐張說明每張牌在它的牌位上，和我的問題有什麼關係。遇到沉重的牌，先說出我可能的心情，再說它的轉機；不要嚇我，也不要假裝沒事。');
  lines.push('3. 最後給我一到三個具體、做得到的建議。');
  lines.push('請用繁體中文，語氣溫柔但直接，不要過度保證結果，也不要替我診斷身心狀況。');
  return lines.join('\n');
}
