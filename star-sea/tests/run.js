// 星空塔羅的自動測試：在模擬的手機與電腦瀏覽器裡跑完整流程。
// 用法：node tests/run.js            （全部）
//       node tests/run.js flow quick （只跑指定的項目）
//       ONLY=手機 node tests/run.js flow （flow 很長，可以分成手機、電腦同時跑）
// 需要 Node.js 與 Playwright：npm i -D playwright && npx playwright install chromium
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
const PHONE = { ...devices['iPhone 13'], viewport: { width: 390, height: 700 } };
const DESKTOP = { viewport: { width: 1440, height: 900 } };

// ---------- 小型靜態網頁伺服器 ----------
function serve() {
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(data);
    });
  });
  return new Promise((ok) => server.listen(0, () => ok({ server, url: `http://localhost:${server.address().port}/` })));
}

// ---------- 小工具 ----------
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const PET_SEED = { char: 'shark', name: '測試', born: 1, seen: Date.now(), stars: 0, spent: 0, stage: 0, food: {}, moods: {}, earned: {} };
async function open(browser, opts, url, seedPet = true) {
  const ctx = await browser.newContext(opts);
  if (seedPet) await ctx.addInitScript((p) => { try { if (!localStorage.getItem('starSea.pet')) localStorage.setItem('starSea.pet', JSON.stringify(p)); } catch { /* 空白頁沒有儲存空間 */ } }, PET_SEED);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  await page.waitForTimeout(1200);
  return { ctx, page, errors };
}
const waitPicking = (page) => page.waitForFunction(() => state.phase === 'picking' && !state.dealing, null, { timeout: 20000 });
const frontOfRing = (page) => page.evaluate(() => ({ x: VW() / 2, y: ringGeom().cy - 10 }));

// 從起始頁選情境與牌陣，抽完、翻完，回傳抽到的牌
async function drawSpread(page, scene, spread) {
  await page.click(`.orb[data-scene=${scene}]`);
  await page.waitForTimeout(700);
  if (spread) {
    await page.click('#spreadBtn');
    await page.waitForTimeout(600);
    const name = await page.evaluate((k) => SPREADS[k].name, spread);
    await page.locator('.wi', { hasText: name }).click();
    await page.waitForTimeout(400);
    if (await page.$eval('#wheel', (e) => e.classList.contains('open'))) await page.click('.hub-ok');
    await page.waitForTimeout(500);
  }
  await page.click('#startBtn');
  const n = await page.evaluate(() => SPREADS[state.spread].positions.length);
  for (let i = 0; i < n; i++) {
    await waitPicking(page);
    await page.waitForTimeout(300);
    const f = await frontOfRing(page);
    await page.mouse.click(f.x, f.y);
    await page.waitForTimeout(450);
  }
  await page.waitForFunction(() => state.phase === 'revealing', null, { timeout: 20000 });
  if (n > 1) await page.click('#revealAllBtn');
  else {
    const b = await (await page.$('.card.placed')).boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  }
  await page.waitForFunction(() => state.phase === 'reading', null, { timeout: 30000 });
  await page.waitForTimeout(1200);
  return page.evaluate(() => state.picks.map((p) => p.card));
}

// ---------- 測試項目 ----------
const SUITES = {
  // 每個情境的推薦牌陣都能從頭抽到完整解讀，再回到起始頁
  async flow(browser, url) {
    for (const [label, opts] of [['手機', PHONE], ['電腦', DESKTOP]].filter(([l]) => !process.env.ONLY || process.env.ONLY === l)) {
      const { ctx, page, errors } = await open(browser, opts, url);
      for (const [scene, spread] of [['love', 'love'], ['career', 'people'], ['study', 'exam'], ['self', 'heal'], ['general', 'theme'], ['general', 'celtic'], ['study', 'choice']]) {
        const cards = await drawSpread(page, scene, spread);
        const expected = await page.evaluate((k) => SPREADS[k].positions.length, spread);
        assert(cards.length === expected, `${label} ${spread}：抽到 ${cards.length} 張，應為 ${expected} 張`);
        if (spread === 'theme') assert(cards[0].major && cards.slice(1).every((c) => !c.major), `${label} 一大三小的牌池不對`);
        assert(await page.$$eval('.placed .front canvas.live-layer', (e) => e.length) === expected, `${label} ${spread}：翻開的牌沒有動態`);
        await page.click('#readingBtn');
        await page.waitForTimeout(400);
        assert(await page.$('.summary'), `${label} ${spread}：完整解讀沒有總結`);
        await page.click('.sheet-tools [data-act=ai]');
        await page.waitForTimeout(200);
        const prompt = await page.$eval('#askText', (e) => e.value);
        assert(cards.every((c) => prompt.includes(c.zh)), `${label} ${spread}：AI 提問沒有列出所有抽到的牌`);
        await page.click('#ask .close');
        await page.keyboard.press('Escape');
        await page.click('#againBtn');
        await page.waitForFunction(() => state.screen === 'home' && state.phase === 'idle', null, { timeout: 5000 });
        await page.waitForTimeout(500);
      }
      assert(errors.length === 0, `${label} 頁面錯誤：${errors.join(' / ')}`);
      await ctx.close();
    }
  },

  // 每日一牌：抽完後按鈕變成「今日已抽」，點了是回顧
  async daily(browser, url) {
    const { ctx, page, errors } = await open(browser, PHONE, url);
    assert(await page.evaluate(() => state.sceneKey) === 'daily', '今天沒抽時，打開應該先停在每日一牌');
    await page.click('#startBtn');
    await waitPicking(page);
    const f = await frontOfRing(page);
    await page.mouse.click(f.x, f.y);
    await page.waitForFunction(() => state.phase === 'revealing', null, { timeout: 15000 });
    const b = await (await page.$('.card.placed')).boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForFunction(() => state.phase === 'reading', null, { timeout: 15000 });
    await page.click('#againBtn');
    await page.waitForTimeout(1500);
    assert(await page.$eval('.orb.side-l .orb-tag', (e) => e.textContent) === '今日已抽', '抽完後每日一牌應顯示「今日已抽」');
    await page.click('.orb.side-l');
    await page.waitForTimeout(400);
    await page.click('#startBtn');
    await page.waitForTimeout(500);
    assert(await page.$eval('#sheet', (e) => !e.hidden), '今天抽過後，應該是回顧今天的牌');
    assert(errors.length === 0, `頁面錯誤：${errors.join(' / ')}`);
    await ctx.close();
  },

  // 隨手一抽：拉出卡夾裡的牌，出現結論，並存進紀錄
  async quick(browser, url) {
    const { ctx, page, errors } = await open(browser, PHONE, url);
    await page.click('.orb.side-r');
    await page.waitForTimeout(600);
    await page.click('#startBtn');
    await page.waitForTimeout(1800);
    const cb = await (await page.$('.case')).boundingBox();
    await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height * 0.2);
    await page.mouse.down();
    await page.mouse.move(cb.x + cb.width / 2, cb.y - 90, { steps: 12 });
    await page.mouse.up();
    await page.waitForSelector('.q-result:not([hidden])', { timeout: 15000 });
    const verdict = await page.$eval('.q-verdict', (e) => e.textContent);
    assert(['去做吧', '可以試試', '再想想', '時機未到', '先不要'].includes(verdict), `結論不對：${verdict}`);
    await page.click('[data-q=ai]');
    await page.waitForTimeout(300);
    const prompt = await page.$eval('#askText', (e) => e.value);
    const drawn = await page.$eval('.q-card', (e) => e.firstChild.textContent);
    assert(prompt.includes(drawn) && /正位|逆位/.test(prompt), '隨手一抽的 AI 提問沒有包含抽到的牌');
    await page.click('#ask .close');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('starSea.history') || '[]').filter((h) => h.spread === 'quick').length);
    assert(saved === 1, '隨手一抽沒有存進紀錄');
    await page.click('[data-q=home]');
    await page.waitForTimeout(800);
    assert(await page.$$eval('#qLayer .card', (e) => e.length) === 0, '回到起始頁後，隨手一抽的牌沒有清掉');
    assert(errors.length === 0, `頁面錯誤：${errors.join(' / ')}`);
    await ctx.close();
  },

  // 每個情境只列出自己的牌陣；情境編號從 I 開始
  async scenes(browser, url) {
    const { ctx, page } = await open(browser, PHONE, url);
    const expect = { love: '關係牌陣/對方的心/一大三小', career: '職涯牌陣/職場人際/凱爾特十字', study: '學業牌陣/考試運勢/二選一', self: '身心靈牌陣/情緒療癒/一大三小', general: '一大三小/凱爾特十字/二選一' };
    const roman = { love: 'I', career: 'II', study: 'III', self: 'IV', general: 'V' };
    for (const [k, list] of Object.entries(expect)) {
      await page.click(`.orb[data-scene=${k}]`);
      await page.waitForTimeout(600);
      assert((await page.$eval('#home .scene-en', (e) => e.textContent)).startsWith(roman[k] + ' ·'), `${k} 的編號應為 ${roman[k]}`);
      await page.click('#spreadBtn');
      await page.waitForTimeout(500);
      const got = await page.$$eval('.wi span', (e) => e.map((x) => x.textContent).join('/'));
      assert(got === list, `${k} 的牌陣應為 ${list}，實際是 ${got}`);
      await page.click('.wheel-close');
      await page.waitForTimeout(500);
    }
    await ctx.close();
  },

  // 起始頁不能捲動；快速操作後記憶體與繪圖量不會一直增加
  async stress(browser, url) {
    const { ctx, page, errors } = await open(browser, PHONE, url);
    const cdp = await ctx.newCDPSession(page);
    let layers = [];
    cdp.on('LayerTree.layerTreeDidChange', (e) => { if (e.layers) layers = e.layers; });
    await cdp.send('LayerTree.enable');
    await cdp.send('Performance.enable');
    const measure = async () => {
      await page.waitForTimeout(500);
      const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
      const px = layers.filter((l) => l.drawsContent).reduce((s, l) => s + l.width * l.height, 0);
      return { heap: m.JSHeapUsedSize / 1e6, px: px / 1e6 };
    };
    const start = await measure();
    assert(await page.$eval('#home', (e) => e.scrollHeight - e.clientHeight) <= 0, '起始頁不應該可以捲動');
    const ob = await (await page.$('#orbit')).boundingBox();
    for (let i = 0; i < 40; i++) {
      const d = i % 2 ? 1 : -1, pts = [];
      for (let k = 0; k <= 6; k++) pts.push({ x: ob.x + ob.width * (0.5 - d * 0.4 + d * 0.8 * k / 6), y: ob.y + ob.height / 2 });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pts[0]] });
      for (const pt of pts.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [pt] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    for (let i = 0; i < 20; i++) {
      await page.click('#orbit .orb[data-scene=love]', { force: true });
      await page.click('#spreadBtn');
      await page.waitForTimeout(120);
      await page.click('.wheel-close');
      await page.waitForTimeout(120);
    }
    const end = await measure();
    assert(end.px < 4, `起始頁繪圖量太大：${end.px.toFixed(1)} 百萬像素（iPhone 可能會當掉）`);
    assert(end.heap - start.heap < 10, `記憶體增加太多：${(end.heap - start.heap).toFixed(1)} MB`);
    assert(errors.length === 0, `頁面錯誤：${errors.join(' / ')}`);
    await ctx.close();
  },

  // 洗牌與抽牌過程中，繪圖量不能大到讓 iPhone 崩潰（曾經在洗牌時達到約 16 百萬像素）
  async drawMemory(browser, url) {
    const { ctx, page, errors } = await open(browser, PHONE, url);
    const cdp = await ctx.newCDPSession(page);
    let layers = [];
    cdp.on('LayerTree.layerTreeDidChange', (e) => { if (e.layers) layers = e.layers; });
    await cdp.send('LayerTree.enable');
    let peak = 0;
    const timer = setInterval(() => {
      const px = layers.filter((l) => l.drawsContent).reduce((s, l) => s + l.width * l.height, 0) / 1e6;
      peak = Math.max(peak, px);
    }, 100);
    await drawSpread(page, 'general', 'celtic');
    clearInterval(timer);
    assert(peak < 5, `抽牌過程中繪圖量最高 ${peak.toFixed(1)} 百萬像素，iPhone 可能會崩潰`);
    assert(errors.length === 0, `頁面錯誤：${errors.join(' / ')}`);
    await ctx.close();
  },

  // 正逆位各一半：直接用網站的洗牌程式洗 400 次統計
  async randomness(browser, url) {
    const { ctx, page } = await open(browser, PHONE, url);
    const r = await page.evaluate(() => {
      let rev = 0, n = 0; const first = {};
      for (let i = 0; i < 400; i++) {
        const deck = shuffled(CARDS).map((card) => ({ card, reversed: rand() < 0.5 }));
        deck.forEach((d) => { n++; if (d.reversed) rev++; });
        first[deck[0].card.file] = (first[deck[0].card.file] || 0) + 1;
      }
      return { ratio: rev / n, distinctFirst: Object.keys(first).length };
    });
    assert(r.ratio > 0.47 && r.ratio < 0.53, `逆位比例 ${(r.ratio * 100).toFixed(1)}%，應接近 50%`);
    assert(r.distinctFirst > 60, `洗牌後第一張牌只出現過 ${r.distinctFirst} 種，洗牌不夠隨機`);
    const src = await page.evaluate(() => [String(startShuffle).includes('rand() < 0.5'), true]);
    assert(src[0], '洗牌的逆位機率不是 50%');
    await ctx.close();
  },

  // 守護者：開場、取名、觸碰、心情、給予力量、成長，以及星星每天只給一次
  async pet(browser, url) {
    const { ctx, page, errors } = await open(browser, PHONE, url, false);
    const data = () => page.evaluate(() => JSON.parse(localStorage.getItem('starSea.pet')));
    for (let i = 0; i < 4; i++) await page.click("#petIntro [data-n]");
    assert(await page.locator('.pi-chars button').count() === 6, '應該有六個角色');
    await page.click('.pi-chars button:not([disabled])');
    await page.click('[data-hi]');
    await page.fill('#petNameInput', '阿鯊');
    await page.click('#petIntro form .primary');
    assert(await page.$eval('#petName', (e) => e.textContent) === '阿鯊', '名字沒有存起來');
    assert((await data()).stars === 4, '一開始應該有 4 顆星星');
    await page.waitForTimeout(500);
    const box = await page.locator('#petStage').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(1000);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    assert((await data()).stars === 5, '觸碰一天只能得到 1 顆星星');
    await page.click('#moodAsk'); await page.click('#petMoods button:nth-of-type(2)'); await page.click('#moodBox [data-done]');
    await page.click('#moodAsk'); await page.click('#moodBox [data-level]'); await page.click('#petMoods button:nth-of-type(4)'); await page.click('#moodBox [data-done]');
    assert((await data()).stars === 6, '心情一天只能得到 1 顆星星');
    // 星星面板：可以加減、直接輸入；換階段不影響星星數
    await page.click('#petPurse');
    assert(await page.locator('#petSheet li.got').count() === 2, '今天得到的星星標示不對');
    await page.click('[data-add="-10"]');
    assert((await data()).stars === 0, '星星不能變成負的');
    await page.fill('#petSheet input', '123');
    await page.click('[data-add="1"]');
    assert((await data()).stars === 124, '輸入的星星數沒有存起來');
    await page.click('[data-stage="3"]');
    await page.waitForTimeout(2600);
    assert((await data()).stage === 3 && (await data()).stars === 124, '換階段不對');
    await page.click('#petPurse');
    await page.click('[data-stage="0"]');
    await page.click('#petPurse');
    await page.fill('#petSheet input', '6');
    await page.click('#petSheet [data-x]');
    // 換一位：各自成長、星星共用，換回來時還記得
    await page.click('#petSwap');
    await page.click('[data-who="jelly"]');
    await page.click('[data-hi]');
    // 寶石不夠：不能換，會打開商店；儲值後名字還在，扣掉一次的量
    await page.fill('#petNameInput', '小月');
    await page.click('#petIntro form .primary');
    assert((await data()).char === 'shark' && await page.isVisible('#petSheet'), '寶石不夠時不該換成功');
    await page.click('[data-pack="0"]');
    assert((await data()).gems === 300 && await page.inputValue('#petNameInput') === '小月', '儲值後寶石或名字不對');
    await page.fill('#petNameInput', '');
    await page.click('#petIntro form .primary');
    let j = await data();
    assert(j.gems === 0, '邀請後沒有扣寶石');
    assert(j.char === 'jelly' && j.name === '綃月' && j.stars === 16 && /* 見面禮 10 顆 */ j.friends.shark.name === '阿鯊', '換守護者後資料不對');
    await page.click('#petSwap');
    await page.click('[data-who="shark"]');
    j = await data();
    assert(j.char === 'shark' && j.name === '阿鯊' && j.friends.jelly && !j.friends.shark && j.gems === 0, '換回來後資料不對');
    await page.waitForTimeout(300);
    await page.click('#petPowers button:nth-of-type(1)');
    await page.waitForTimeout(1200);
    let d = await data();
    assert(d.stars === 15 && d.spent === 1 && d.food.fire === 1, '給予力量後星星的計算不對');
    await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('starSea.pet')); p.spent = 29; localStorage.setItem('starSea.pet', JSON.stringify(p)); });
    await page.reload();
    await page.waitForTimeout(1000);
    await page.click('#petHome', { force: true }); // 角色一直在漂浮，不等它靜止
    await page.click('#petPowers button:nth-of-type(2)');
    await page.waitForTimeout(3200);
    d = await data();
    assert(d.stage === 1 && d.spent === 30, '用掉 30 顆星星後應該成長到第 2 階');
    // 長大後自動翻開第一章；之後在「故事」裡都能重看，看完場景要停下來
    await page.waitForSelector('.pi-chap', { timeout: 8000 });
    assert((await page.textContent('.pi-story')).includes('阿鯊') && await page.evaluate(() => storyStage.now) === 'own', '自己的第一章沒有打開');
    await page.click('#petIntro [data-main]'); // 接著是星海的第一章
    assert(await page.evaluate(() => storyStage.now) === 'chapter', '星海的第一章沒有接上');
    await page.click('#petIntro [data-shut]');
    assert((await data()).read.join() === '1' && (await data()).own.join() === '1' && !(await data()).friends.jelly.own.length && await page.evaluate(() => storyStage.now) === '', '看完故事沒有停下來');
    await page.click('#petStory');
    assert(await page.locator('.pi-book button:not([disabled])').count() === 2, '故事書的章節不對');
    await page.click('[data-open="1"]');
    await page.click('#petIntro [data-shut]'); // 翻回目錄
    await page.click('[data-tab="more"]');
    await page.click('[data-of="jelly"]'); // 認識的：看牠的書
    assert(await page.locator('.pi-book button:not([disabled])').count() === 1 && (await page.textContent('.pi-hook')).includes('綃月'), '別的守護者的書不對');
    await page.click('[data-tab="more"]');
    await page.click('[data-of="manta"]'); // 還不認識的：先遇見牠
    assert(await page.isVisible('[data-hi]') && (await data()).char === 'shark', '沒認識的守護者應該先相遇');
    await page.click('#petIntro [data-back]');
    await page.click('#petIntro [data-shut]');
    await page.click('#petStory');
    await page.click('[data-tab="main"]');
    await page.click('[data-open="0"]');
    for (let i = 0; i < 3; i++) await page.click('#petIntro [data-n]');
    await page.click('#petIntro [data-shut]');
    await page.click('#petIntro [data-shut]'); // 目錄再關上
    await page.waitForSelector('#petIntro', { state: 'hidden' }); // 等淡出
    assert(await page.isHidden('#petIntro') && (await data()).char === 'shark' && (await data()).name === '阿鯊', '重看序章不能動到守護者');
    assert(await page.evaluate(() => PET_CHARS.every((c) => STORY_OWN[c.key].hook && STORY_OWN[c.key].list.length === 7 && STORY_OWN[c.key].list.every((x) => x.title && x.lines.length === 3 && x.lines.some((l) => l.includes('{n}')) || c.key === 'seahorse'))), '每位要有七章');
    // 隔七天以上回來，牠會留 3 顆星星，只給一次
    const kept = await page.evaluate(() => { const n = pet.data.stars; pet.data.seen -= 9 * 864e5; pet.open(); const m = pet.data.stars; pet.open(); return [m - n, pet.data.stars - m]; });
    assert(kept[0] === 3 && kept[1] === 0, '回來的星星不對');
    // 今天的牌加強同元素的力量：標示對、一天說一次專屬的話，星星和成長的數字不變
    assert(await page.locator('#petPowers .now').count() === 0, '還沒抽牌時不該有今天的力量');
    assert(await page.evaluate(() => PET_CHARS.every((c) => PET_POWERS.every((f) => c.today[f.key]))), '有守護者少了今天的話');
    await page.evaluate(() => { store.set(HISTORY_KEY, [{ id: 'pw', t: Date.now(), spread: 'one', topic: 'general', picks: [{ file: 'AceCups', reversed: false }] }]); pet.data.stars = 8; pet.data.spent = 40; pet.open(); });
    assert(await page.getAttribute('#petPowers .now', 'data-tag') === '今天' && (await page.textContent('#petPowers .now b')) === '湧泉', '聖杯應該加強湧泉');
    const said = [];
    for (let i = 0; i < 2; i++) { await page.click('#petPowers .now'); await page.waitForTimeout(1700); said.push((await page.textContent('#petSay')).replace(/\s/g, '')); }
    const tide = await page.evaluate(() => petInfo('shark').today.water);
    assert(said[0] === tide && said[1] !== tide, '今天的話應該只說第一次');
    assert((await data()).stars === 6 && (await data()).spent === 42, '今天的力量不該改變星星和成長的數字');
    await page.evaluate(() => { store.set(HISTORY_KEY, []); });
    // 按住連續給：放開就停；夠突破時停在剛好的數字；星星用完也停；每一顆都算對
    const press = async (ms) => { const b = await page.locator('#petPowers button').nth(1).boundingBox(); await page.mouse.move(b.x + 20, b.y + 20); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up(); await page.waitForTimeout(1500); return data(); };
    const put = (stars, spent, stage) => page.evaluate((v) => { Object.assign(pet.data, v); pet.open(); }, { stars, spent, stage });
    await put(200, 230, 3);
    let q = await press(1500);
    const gave = 200 - q.stars;
    assert(gave > 4 && gave < 25 && q.spent === 230 + gave, `按住時給的數量不對：${gave}`);
    await page.waitForTimeout(500);
    assert((await data()).stars === q.stars, '放開以後還在給');
    await put(5, 230, 3);
    q = await press(2200);
    assert(q.stars === 0 && q.spent === 235, '星星用完時沒有停好');
    await put(50, 396, 3);
    q = await press(2600);
    assert(q.spent === 400 && q.stars === 46, `夠突破時應該停住：${q.spent}`);
    await page.waitForTimeout(1500);
    assert((await data()).stage === 4, '按住給滿了卻沒有突破');
    await page.waitForSelector('#petIntro:not([hidden])', { timeout: 9000 });
    await page.click('#petIntro [data-main], #petIntro [data-shut]');
    if (await page.isVisible('#petIntro [data-shut]')) await page.click('#petIntro [data-shut]');
    await page.waitForSelector('#petIntro', { state: 'hidden' });
    d = await data();
    await page.click('.pet-back');
    await page.waitForTimeout(500);
    await page.click('.orb.side-l');
    await page.waitForTimeout(600);
    await page.click('#startBtn');
    await waitPicking(page);
    await page.waitForTimeout(300);
    const f = await frontOfRing(page);
    await page.mouse.click(f.x, f.y);
    await page.waitForFunction(() => state.phase === 'revealing', null, { timeout: 20000 });
    const b = await (await page.$('.card.placed')).boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForFunction(() => state.phase === 'reading', null, { timeout: 30000 });
    assert((await data()).stars === d.stars + 1, '每日一牌應該得到 1 顆星星');
    assert(errors.length === 0, `頁面錯誤：${errors.join(' / ')}`);
    await ctx.close();
  },

  // 牌中冒險：用滑動衝刺撞碎夢魘、選祝福、打倒魔王、點亮星圖；放著不動會輸，而且能馬上再玩
  async dive(browser, url) {
    const { ctx, page, errors } = await open(browser, PHONE, url);
    const game = () => page.evaluate(() => {
      const g = dive.game, p = $('#divePanel');
      return { panel: p.hidden ? '' : p.className, busy: !g || !!g.over || g.S.dash > 0 || (g.S.en < 1 && g.S.fever <= 0), x: g?.S.x, y: g?.S.y, wins: g?.S.ult,
        foes: g ? [...g.E, g.boss].filter((e) => e && !e.dead && e.born <= 0).map((e) => [e.x, e.y]) : [] };
    });
    const enter = async (file, reversed) => {
      await page.evaluate(([f, r]) => { dive.open([{ card: CARD_BY_FILE[f], reversed: r }]); }, [file, reversed]);
      await page.click('[data-worry="想太多"]');
      await page.click('[data-go]');
      await page.waitForFunction(() => dive.game);
    };
    await enter('Tower', true);
    let result = '';
    const began = Date.now();
    for (const t0 = Date.now(); Date.now() - t0 < 170000;) { // 這裡的畫面比手機慢三倍，時間要給夠
      const s = await game();
      if (s.panel.includes('dv-result')) { result = s.panel; break; }
      if (s.panel.includes('dv-boon')) { assert(await page.locator('[data-way]').count() === 3, '應該有三種面對方式'); await page.click('[data-way="1"]'); continue; }
      if (s.wins >= 1) await page.dispatchEvent('#diveUlt', 'pointerdown');
      if (s.busy || !s.foes.length) { await page.waitForTimeout(50); continue; }
      const [tx, ty] = s.foes.sort((a, b) => Math.hypot(a[0] - s.x, a[1] - s.y) - Math.hypot(b[0] - s.x, b[1] - s.y))[0];
      const a = Math.atan2(ty - s.y, tx - s.x);
      await page.mouse.move(195, 420);
      await page.mouse.down();
      await page.mouse.move(195 + Math.cos(a) * 110, 420 + Math.sin(a) * 110, { steps: 2 });
      await page.mouse.up();
      await page.waitForTimeout(70);
    }
    if (process.env.TIME) console.log('對決用了', (Date.now() - began) / 1000, await page.evaluate(() => { const g = dive.game; return g && [g.t, g.wave, g.left, g.E.length, g.boss?.hp, g.boss?.max, g.S.hp]; }));
    assert(result, '一直沒有打完');
    if (result.includes('win')) assert(await page.evaluate(() => dive.lit()) === 1, '贏了卻沒有點亮星圖');
    assert(await page.evaluate(() => pet.data.earned.game && !dive.game.gift), '走進牌裡沒有得到星星，或沉重的牌變成了拾光');
    // 帶走約定，隔天守護者會問，回答後得到星星
    if (await page.locator('#divePanel [data-take]').count()) await page.click('[data-take]');
    else { await page.click('#divePanel [data-skip]'); await page.click('[data-way="1"]'); }
    await page.click('[data-when]'); await page.click('[data-save]'); // 第一波就輸：直接選一種，照樣能帶走
    await page.click('[data-close]');
    // 十張大牌各有正逆位兩隻魔王，圖都要在；其他牌用共用的
    const boss = await page.evaluate(async () => {
      const keys = Object.keys(BOSS_INFO), bad = [];
      for (const k of keys) { const i = new Image(); i.src = bossSrc(k); await i.decode().catch(() => bad.push(k)); }
      return { n: keys.length, bad, r: bossKey({ card: CARD_BY_FILE.Moon, reversed: true }), none: bossKey({ card: CARD_BY_FILE.AceCups, reversed: true }) };
    });
    // 睜著眼的守護者都要有閉眼圖；每種生物都有自己的動作
    const blink = await page.evaluate(async () => { const bad = []; for (const c of PET_CHARS) { if (!MOVES[c.key]?.joy || !DASH_POSE[c.key]) bad.push(c.key); for (let i = 0; i < 8; i++) { const s = petBlink(c.key, i); if (s) { const m = new Image(); m.src = s; await m.decode().catch(() => bad.push(s)); } } } return bad; });
    assert(!blink.length, `少了閉眼圖或動作：${blink}`);
    // 身體要是硬的：動作只能是整隻的位移、傾斜，加上鰭與披風的角度，不能再有壓扁、拉長、彎曲
    const soft = await page.evaluate(() => { const a = makeActor(), bad = new Set(); for (const c of PET_CHARS) { a.joy(c.key); for (let i = 0; i < 200; i++) { a.step(0.016, c.key, {}); const f = a.shape(petSrc(c.key, 4)); Object.keys(f).forEach((k) => ['x', 'y', 'rot', 'flap'].includes(k) || bad.add(k)); if (Math.abs(f.rot) > 0.35 || Object.values(f).some((q) => !Number.isFinite(q))) bad.add(c.key); } } return [...bad]; });
    assert(!soft.length, `身體變軟了：${soft}`);
    assert(boss.n === 21 && !boss.bad.length && boss.r === 'Moon-r' && boss.none === '', `魔王的圖不對：${JSON.stringify(boss)}`);
    const stars = await page.evaluate(() => { vow.age(864e5); return pet.data.stars; });
    assert(await page.evaluate(() => vow.asking() && vow.pending().worry === '想太多' && vow.pending().name === waysOf(CARD_BY_FILE.Tower, true)[1].name), '約定的內容不對');
    await page.evaluate(() => pet.open());
    await page.click('[data-kept="1"]');
    assert(await page.evaluate(() => !vow.pending() && vow.kept('Tower') && pet.data.stars) === stars + 2, '做到約定應該得到 2 顆星星');
    // 拾光：正向的牌沒有敵人、不會輸；放著不動，光也會自己過來；一天只給一次星星
    assert(await page.evaluate(() => { const G = (f, r) => isGift({ card: CARD_BY_FILE[f], reversed: r }); return CARDS.filter((c) => G(c.file, false)).length === 59 && G('Sun', false) && G('Sun', true) && !G('Tower', false) && !G('Star', true); }), '正向的牌分得不對');
    const before = await page.evaluate(() => { pet.data.earned = {}; dive.open([{ card: CARD_BY_FILE.Sun, reversed: false }]); return pet.data.stars; });
    assert(!await page.$('#divePanel [data-worry]'), '正向的牌不該問掛心的事');
    await page.click('[data-go]'); await page.waitForFunction(() => dive.game);
    await page.evaluate(() => { GIFT.rest = 1; GIFT.every = 0.3; });
    await page.waitForSelector('.dv-boon', { timeout: 60000 }); await page.click('[data-way="0"]');
    await page.waitForSelector('.dv-result.win', { timeout: 60000 });
    assert(await page.evaluate(() => pet.data.earned.game && dive.game.kills === 0 && dive.game.hits === 0 && dive.game.S.hp === dive.game.S.max), '拾光裡不該有敵人');
    assert(await page.evaluate((n) => pet.data.stars - n, before) === 4 && (await page.textContent('.dv-got')).includes('3 顆'), '拾光應該得到 3 顆，加第一次點亮 1 顆');
    assert(await page.evaluate(() => pet.earn('game', 'gift')) === 0, '一天只能給一次');
    await page.click('#diveClose');
    // 不玩遊戲也能直接選一個約定；自己寫的煩惱要當成純文字
    await page.evaluate(() => { dive.open([{ card: CARD_BY_FILE.Moon, reversed: false }]); });
    await page.fill('.dv-worry input', '<b>x</b>');
    await page.click('[data-skip]');
    // 每個建議都要有：看見、方法、三個步驟；選了時刻要記下來，換一個建議要能回去
    assert(await page.evaluate(() => CARDS.every((c) => [false, true].every((r) => { const w = waysOf(c, r); return seeOf(c, r).length > 10 && w.length === 3 && new Set(w.map((x) => x.el)).size === 3 && w.every((x) => x.act && METHODS[x.how]?.how.length === 3 && METHODS[x.how].stuck); }))), '有建議缺了內容');
    await page.click('[data-way="1"]'); await page.click('[data-other]');
    await page.click('[data-way="0"]');
    assert(await page.locator('#divePanel .howto li').count() === 3 && !await page.evaluate(() => vow.pending()), '沒有說明，或還沒按就記下來了');
    const when = await page.textContent('[data-when] >> nth=1'); await page.click('[data-when] >> nth=1'); await page.click('[data-save]');
    assert(await page.evaluate((w) => vow.pending().when === w, when), '時刻沒有記下來');
    assert(await page.evaluate(() => vow.pending().worry === '<b>x</b>' && !$('#divePanel b b')), '自己寫的煩惱處理不對');
    await page.click('[data-close]');
    // 自己取的名字下次會變成選項；同一天不重複算，隔天再來才算第 2 次；清除紀錄時一起刪
    const names = () => page.evaluate(() => JSON.parse(localStorage.getItem('starSea.dive')).names);
    assert((await names())['<b>x</b>'].n === 1, '取過的名字沒有記住');
    await page.evaluate(() => { dive.open([{ card: CARD_BY_FILE.Moon, reversed: false }]); });
    assert(await page.locator('[data-worry]').count() === 4 && (await page.textContent('[data-worry]')) === '<b>x</b>' && !await page.$('.dv-worry b'), '取過的名字沒有變成選項');
    await page.click('[data-worry]');
    await page.click('[data-skip]');
    assert((await names())['<b>x</b>'].n === 1, '同一天見面不該重複算');
    await page.click('#diveClose');
    await page.evaluate(() => dive.forget());
    assert(!await names(), '清除紀錄後名字還在');
    assert(await page.evaluate(() => CARDS.every((c) => adviceOf({ card: c, reversed: true }) !== c.advice && adviceOf({ card: c, reversed: false }) === c.advice)), '逆位不能用正位的建議');
    // 小螢幕也要看得到第一行和主要按鈕
    await page.setViewportSize({ width: 375, height: 553 });
    await page.evaluate(() => dive.open(['Tower', 'Sun', 'AceCups', 'TenWands', 'Moon'].map((f) => ({ card: CARD_BY_FILE[f], reversed: false })), { topic: 'career', question: '我該不該換工作' }));
    await page.waitForSelector('[data-go]');
    assert(await page.evaluate(() => $('.dv-card').getBoundingClientRect().top >= 0 && $('[data-go]').getBoundingClientRect().bottom <= 553), '小螢幕的冒險入口被切掉了');
    await page.click('#diveClose');
    await page.setViewportSize({ width: 390, height: 844 });
    assert(await page.evaluate(() => !state.diving && $('#dive').hidden), '離開後沒有回到原本的畫面');
    // 站著不動：會輸，而且可以馬上再來一次
    await page.evaluate(() => { const r = store.get('starSea.dive', {}); r.seen = true; store.set('starSea.dive', r); });
    await page.reload();
    await page.waitForTimeout(600);
    await enter('FiveWands', false);
    await page.waitForSelector('.dv-result.lose', { timeout: 60000 });
    await page.click('[data-again]');
    await page.waitForFunction(() => dive.game && !dive.game.over && dive.game.t > 0.3);
    await page.click('#diveClose');
    assert(errors.length === 0, `頁面錯誤：${errors.join(' / ')}`);
    await ctx.close();
  },

  // 短版解讀、求助資訊、同一題的提醒
  async gentle(browser, url) {
    for (const calm of [false, true]) { // 突破的演出：演完收乾淨、中途離開不卡住；手機設定減少動態效果時不演
      const { ctx, page, errors } = await open(browser, { ...PHONE, reducedMotion: calm ? 'reduce' : 'no-preference' }, url);
      const go = (n) => page.evaluate((n) => { pet.data.spent = PET_STAGES[n].need - 1; pet.data.stage = n - 1; pet.data.stars = 1; pet.data.read = pet.data.own = [1, 2, 3, 4, 5, 6, 7]; pet.open(); $('#petPowers [data-i="0"]').click(); }, n);
      const idle = () => page.evaluate(() => !rise.on && $('#rise').hidden && $('#riseName').hidden && !$('#pet').classList.contains('rising'));
      await go(4);
      if (calm) { await page.waitForFunction(() => pet.data.stage === 4); assert(await idle(), '減少動態效果時還是演了'); }
      else {
        await page.waitForFunction(() => !$('#riseName').hidden && $('#riseName').textContent.includes(rankOf(pet.data.char, 4)), null, { timeout: 15000 });
        await page.waitForFunction(() => !rise.on && $('#riseName').hidden, null, { timeout: 15000 });
        assert(await idle(), '突破演完沒有收乾淨');
        await go(7); await page.waitForFunction(() => rise.on); await page.evaluate(() => showHome());
        await page.waitForFunction(() => pet.data.stage === 7, null, { timeout: 9000 });
        assert(await idle(), '突破到一半離開，畫面卡住了');
      }
      assert(!errors.length, `頁面錯誤：${errors.join(' / ')}`);
      await ctx.close();
    }
    { // 六位守護者各有八個階段名稱，都不重複
      const { ctx, page } = await open(browser, PHONE, url);
      assert(await page.evaluate(() => { const a = PET_CHARS.flatMap((c) => c.ranks); return a.length === PET_CHARS.length * PET_STAGES.length && new Set(a).size === a.length; }), '階段名稱有缺或重複');
      await ctx.close();
    }
    { // 能量體：同一階裡灌注越多就越大，整條成長路上不會變小
      const { ctx, page } = await open(browser, PHONE, url);
      const bad = await page.evaluate(() => { let was = 0, out = []; for (let i = 0; i < 8; i++) for (const f of i < 7 ? [0, 0.25, 0.5, 0.75, 1] : [0]) { const h = petFit(i, 0.8, 390, 300, f).h; if (h < was - 0.01 || (f && h <= was)) out.push([i, f]); was = h; } return out; });
      assert(!bad.length, `灌注後沒有變大：${JSON.stringify(bad)}`);
      await ctx.close();
    }
    // 各種 iPhone 高度、最小與最大的守護者：四種力量整排都要在畫面內，不用捲動就按得到
    for (const [width, height, stage] of [[390, 664, 0], [390, 664, 7], [375, 553, 7], [430, 740, 7]]) {
      const { ctx, page } = await open(browser, { ...PHONE, viewport: { width, height } }, url);
      await page.evaluate((s) => { pet.data.stage = s; pet.data.stars = 9; pet.open(); }, stage);
      await page.waitForTimeout(700);
      const out = await page.evaluate(() => [...document.querySelectorAll('#petPowers [data-i]')].filter((b) => { const r = b.getBoundingClientRect(); return r.bottom > innerHeight || r.right > innerWidth || !b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }).length);
      assert(!out, `${width}×${height} 第 ${stage + 1} 階有 ${out} 種力量按不到`);
      const before = await page.evaluate(() => pet.data.stars);
      await page.click('#petPowers [data-i="3"]', { timeout: 5000 });
      assert(await page.evaluate(() => pet.data.stars) < before, '點了力量卻沒有給到');
      await ctx.close();
    }
    // 手機設定「減少動態」時角色靜止，點牠、給力量都不能出錯
    {
      const { ctx, page, errors } = await open(browser, { ...PHONE, reducedMotion: 'reduce' }, url);
      await page.evaluate(() => pet.open());
      await page.waitForTimeout(800);
      await page.locator('#petStage').click({ timeout: 5000 });
      await page.waitForTimeout(300);
      assert(!errors.length, `減少動態時出錯：${errors[0]}`);
      await ctx.close();
    }
    const { ctx, page, errors } = await open(browser, PHONE, url);
    const bad = await page.evaluate(() => {
      const yes = ['我不想活了', '好想死', '想自殺', '活著好累', '想結束自己的生命', '我想傷害自己', '他說他活不下去了', '不如死了算了', '好想消失'];
      const no = ['想死你了', '不想活在他的陰影下', '笑死', '他為什麼突然不回我訊息', '該不該結束這段感情', '他的訊息消失了', '我該怎麼放下他', ''];
      const out = [...yes.filter((q) => !gentle.risky(q)), ...no.filter((q) => gentle.risky(q))];
      if (!gentle.same('他為什麼不回我訊息？', '他為什麼不回我訊息') || !gentle.same('他為什麼突然不回我訊息', '他為什麼不回我訊息')) out.push('同一題沒認出來');
      if (gentle.same('我該不該換工作', '他喜歡我嗎') || gentle.same('我適合當老師嗎', '我適合當護理師嗎') || gentle.same('我該不該換工作', '我該不該換男友')) out.push('不同題被當成同一題');
      // 每種牌陣配每種問法，都要有回答，不能出現空的牌位；同一次解讀的走向只能有一種說法
      const FLOW = ['走向是順的', '有點吃力', '還沒有定下來'];
      for (const [topic, list] of Object.entries(TOPIC_SPREADS)) for (const k of list) for (const q of ['', '他為什麼不理我', '他喜歡我嗎', '我該不該換工作', '什麼時候會好', '我該怎麼做', '會成功嗎', '隨便問問']) for (let i = 0; i < 40; i++) {
        const picks = shuffled(CARDS).slice(0, SPREADS[k].positions.length).map((card, slot) => ({ card, slot, reversed: rand() < 0.5 }));
        const s = summaryReading(picks, k, SPREADS[k], topic, q), all = s.text + storyParagraphs(picks, k, SPREADS[k]).join('');
        if (!s.parts.length || !s.advice || /undefined|null|NaN|。。|，，/.test(all + s.advice)) out.push(`${k}/${q}`);
        if (FLOW.filter((f) => all.includes(f)).length > 1) out.push(`走向矛盾 ${k}/${q}`);
      }
      return [...new Set(out)];
    });
    assert(!bad.length, `判斷不對：${bad.slice(0, 6).join('、')}`);

    const ask = async (q) => { await page.click('.orb[data-scene=love]', { force: true }); await page.waitForTimeout(700); await page.fill('#question', q); await page.click('#startBtn'); };
    // 想傷害自己：先不洗牌，給專線；坐一下會回到守護者身邊，問題不留著
    await ask('我不想活了');
    assert(await page.isVisible('#softSheet a[href="tel:1925"]') && await page.evaluate(() => state.phase === 'idle'), '沒有先給求助資訊');
    await page.click('[data-r=sit]');
    assert(await page.evaluate(() => state.screen === 'pet' && !$('#question').value && !store.get(HISTORY_KEY, []).length), '坐一下之後的狀態不對');
    await page.click('#moodAsk'); await page.click('#petMoods button:nth-of-type(5)'); await page.click('#moodBox [data-done]');
    await page.click('#petTalk');
    assert(await page.isVisible('#softSheet a[href="tel:1995"]') && !await page.$('#softSheet [data-r=go]'), '難過時找不到求助資訊');
    await page.keyboard.press('Escape');
    await page.click('.pet-back');
    await page.waitForTimeout(500);

    // 同一題：第二次先提醒，可以看上次、換問法、或再抽
    await page.click('.orb[data-scene=love]', { force: true });
    await page.waitForTimeout(500);
    await page.fill('#question', '他為什麼不回我訊息');
    await drawSpread(page, 'love', 'heart');
    await page.click('#readingBtn');
    assert(await page.locator('.oneline').count() === 3 && !await page.isVisible('.full .row'), '短版解讀不對');
    await page.click('.full > summary');
    assert(await page.locator('.full .row').count() === 3 && await page.isVisible('.full .row'), '完整解讀打不開');
    await page.locator('.oneline').first().click();
    assert(await page.isVisible('#modal'), '點一句話沒有打開牌');
    await page.keyboard.press('Escape');
    await page.click('#againBtn');
    await page.waitForFunction(() => state.screen === 'home' && state.phase === 'idle');
    await ask('他為什麼不回我訊息？');
    assert(await page.isVisible('#softSheet [data-r=look]') && await page.evaluate(() => state.phase === 'idle'), '同一題沒有提醒');
    await page.click('[data-r=look]');
    assert(await page.isVisible('#sheet .oneline'), '看不到上次的解讀');
    await page.keyboard.press('Escape');
    await ask('他為什麼不回我訊息');
    await page.click('[data-r=go]');
    await waitPicking(page);
    // 牌裡寫的煩惱也一樣
    await page.evaluate(() => dive.open([{ card: CARD_BY_FILE.Moon, reversed: false }]));
    await page.fill('.dv-worry input', '不想活了');
    await page.click('[data-skip]');
    assert(await page.isVisible('#softSheet a[href="tel:1925"]') && !await page.$('[data-way]'), '牌裡寫的煩惱沒有先給求助資訊');
    assert(!await page.evaluate(() => (localStorage.getItem('starSea.dive') || '').includes('不想活了')), '求助的話不該被存成魔物的名字');
    assert(errors.length === 0, `頁面錯誤：${errors.join(' / ')}`);
    await ctx.close();
  },

  // 守護者陪你看牌、問起上次的事、日記、每月星圖
  async memory(browser, url) {
    const { ctx, page, errors } = await open(browser, PHONE, url);
    const bad = await page.evaluate(() => {
      const out = [];
      for (const c of PET_CHARS) for (const card of CARDS) for (const reversed of [false, true]) if (!cardLine(c.key, { card, reversed }, 5000)) out.push(c.key + card.file + reversed);
      for (const c of PET_CHARS) { const v = PET_VOICE[c.key]; if (v.after.length !== 3 || !v.ask || ['good', 'low', 'kept'].some((k) => v.diary[k].length !== 2)) out.push(c.key); }
      return out;
    });
    assert(!bad.length, `守護者少了台詞：${bad.slice(0, 5)}`);
    // 夜裡出巡：文字齊全；每張牌都指到一顆；22 晚不重複、照順序接上次的回答；沒抽牌或沒給力量不出門
    const patrol = await page.evaluate(() => {
      const out = [], D = 864e5, old = store.get(HISTORY_KEY, []);
      if (NIGHT.length !== 22 || NIGHT.some((n) => n.lines.length !== 3 || !n.title || !n.ask || n.ans.some((a) => !a.t || !a.now || !a.later || a.t.length > 9))) out.push('文字');
      if (CARDS.some((c) => !(night.aim(c.file) >= 0 && night.aim(c.file) < 22))) out.push('指路');
      if (night.aim('ThreeCups') !== 3 || night.aim('TenSwords') !== 10 || night.aim('AceWands') !== 1 || night.aim('TenPentacles') !== 10) out.push('數字');
      if (PET_CHARS.some((c) => NIGHT_BACK[c.key]?.length !== 2)) out.push('回來');
      const mk = () => ({ char: 'shark', name: '<b>測</b>', friends: {} }), d = mk(), day = dayKey(Date.now());
      store.set(HISTORY_KEY, []); d.gave = day; if (night.leave(d)) out.push('沒抽牌也出門');
      store.set(HISTORY_KEY, [{ id: 'n', t: Date.now(), spread: 'one', topic: 'general', question: '', picks: [{ file: 'ThreeCups', reversed: false, slot: 0 }] }]);
      d.gave = ''; if (night.leave(d)) out.push('沒給力量也出門');
      d.gave = day; if (!night.leave(d) || night.leave(d) || d.night.go.length !== 1 || night.ready(d)) out.push('當天出門一次、當天不回來');
      let prev = -1;
      for (let i = 0; i < 22; i++) {
        if (!night.skip(d)) { out.push('提早結束' + i); break; }
        const s = night.hear(d), a = i % 3 === 2 ? -1 : i % 2, before = night.page(d, s);
        if (before.includes('<b>測') || before.includes('{n}') || !before.includes('data-reply="1"')) out.push('頁面' + i);
        if (prev >= 0 !== before.includes('牠先說起上一次') && i) out.push('接續' + i);
        night.answer(d, s, a); night.answer(d, s, 1 - a); if (d.night.seen[s].a !== a) out.push('回答被改掉');
        prev = a;
        if (night.page(d, s).includes('都找到了') !== (i === 21)) out.push('結尾' + i);
      }
      if (night.count(d) !== 22 || night.skip(d) || night.ready(d)) out.push('22 顆');
      night.forget(d); if (JSON.stringify(d.night).includes('ThreeCups') || night.count(d) !== 22 || !night.page(d, 5)) out.push('清除');
      const e = mk(); e.night = { go: [{ d: dayKey(Date.now() - 9 * D), c: 'Moon', s: 18, who: 'shark' }], seen: {}, last: -1 }; if (!night.ready(e)) out.push('久沒來就不見了');
      store.set(HISTORY_KEY, old);
      return out;
    });
    assert(!patrol.length, `夜裡出巡：${patrol}`);
    // 得到星星的方法：每一種只給一次；說明按得過去；還能拿幾顆算得對
    const earn = await page.evaluate(() => {
      const out = [], D = 864e5, old = store.get(HISTORY_KEY, []), was = JSON.stringify(pet.data), d = pet.data, H = Date.prototype.getHours, day = dayKey(Date.now());
      const st = (f) => { const n = d.stars; f(); return d.stars - n; };
      state.screen = 'pet';
      store.set(HISTORY_KEY, [{ id: 'e1', t: Date.now() - 2 * 36e5, spread: 'one', topic: 'general', question: '', picks: [{ file: 'Moon', reversed: false, slot: 0 }] }]);
      if (dayKey(Date.now() - 2 * 36e5) === day) {
        d.earned = {}; d.night = undefined;
        Date.prototype.getHours = () => 10; pet.open(); if (!$('#petVow').hidden && $('[data-eve]')) out.push('白天就問');
        Date.prototype.getHours = () => 20; recall.answer({ id: 'x' }, 0); pet.open();
        const b = $('[data-eve="1"]'); if (!b) out.push('晚上沒問'); else { if (st(() => b.click()) !== 1) out.push('晚上的星星'); pet.open(); if (!$('#petVow').hidden) out.push('問了兩次'); }
        Date.prototype.getHours = H;
      }
      d.night = { go: [{ d: dayKey(Date.now() - D), c: 'Moon', s: 18, who: d.char }], seen: {}, last: -1 }; pet.open();
      $('[data-night]').click(); if (st(() => $('[data-reply="-1"]').click()) !== 1) out.push('見聞的星星');
      $('#petIntro [data-shut]').click();
      if (st(() => pet.light('月亮')) !== 1) out.push('點亮');
      const mon = trip.keyOf(Date.now() - 7 * D), t0 = new Date(`${mon}T09:00`).getTime();
      store.set(HISTORY_KEY, [2, 1, 0].map((i) => ({ id: `t${i}`, t: t0 + i * D, spread: 'one', topic: 'general', question: '', picks: [{ file: CARDS[i].file, reversed: false, slot: 0 }] }))); delete d.trips;
      const read = () => { pet.open(); $('#petPurse').click(); $('[data-go="trip"]').click(); $(`[data-trip="${mon}"]`).click(); $('#petIntro [data-shut]').click(); $('#petIntro [data-shut]').click(); };
      if (st(read) !== 2 || st(read) !== 0) out.push('旅程的星星');
      d.earned = { day, daily: true, mood: true, touch: true, vow: true, eve: true, night: true, kept: true, game: true }; d.stars = 0; pet.open();
      if ($('#petLeft').textContent !== '今天拿完了' || !$('#petPowers').classList.contains('empty') || !$('#petEmpty').textContent.includes('都拿到了')) out.push('拿完');
      d.earned = {}; pet.open(); $('#petEmpty').click();
      if ($('#petSheet').hidden || document.querySelectorAll('#petSheet [data-go]').length !== 10) out.push('說明');
      for (const k of ['mood', 'touch', 'kept', 'eve', 'night']) { $('#petPurse').click(); $(`[data-go="${k}"]`).click(); if (!$('#petSheet').hidden) out.push('前往' + k); }
      store.set(HISTORY_KEY, old); for (const k in d) delete d[k]; Object.assign(d, JSON.parse(was)); localStorage.setItem('starSea.pet', was); $('#petIntro').hidden = true; localStorage.removeItem('starSea.asked'); showHome();
      return out;
    });
    assert(!earn.length, `得到星星：${earn}`);
    // 分享圖預設不印問題；危險的字句連選項都沒有
    const drawn = await page.evaluate(async () => {
      const seen = [], real = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { seen.push(t); return real.call(this, t, ...a); };
      const r = (question) => readingFromHistory({ id: 'z', t: 1, spread: 'love', topic: 'love', question, picks: SPREADS.love.positions.map((_, i) => ({ file: CARDS[i].file, reversed: false, slot: i })) });
      await renderShareImage(r('小明還愛我嗎')); const off = seen.join('').includes('小明'); seen.length = 0;
      await renderShareImage(r('小明還愛我嗎'), true); const on = seen.join('').includes('小明');
      const btn = document.querySelector('#share [data-act="ask"]');
      openShare(r('小明還愛我嗎')); const shown = !btn.hidden; openShare(r('我想死')); const risky = !btn.hidden; openShare(r('')); const none = !btn.hidden;
      share.hidden = true; CanvasRenderingContext2D.prototype.fillText = real;
      return [off, on, shown, risky, none].join();
    });
    assert(drawn === 'false,true,true,false,false', `分享圖的問題：${drawn}`);
    // 這張牌又來了：156 句都有；第一次不出現；同一句不會連著說兩次；同一天重看不算新的一次
    const met = await page.evaluate(() => {
      const D = 864e5, now = Date.now(), old = store.get(HISTORY_KEY, []), out = [];
      const lines = CARDS.flatMap((c) => AGAIN[c.file] || []);
      if (lines.length !== 156 || new Set(lines).size !== 156 || lines.some((l) => !l)) out.push('句數');
      const rec = (n, reversed, file = 'Moon') => ({ id: `m${n}`, t: now - n * D, spread: 'one', topic: 'general', question: '', picks: [{ file, reversed, slot: 0 }] });
      const now1 = (reversed, spread = 'one') => again.of({ id: 'm0', t: now, spread, picks: [{ card: CARD_BY_FILE.Moon, reversed, slot: 0 }] });
      const set = (...l) => store.set(HISTORY_KEY, l);
      set(rec(0, false), rec(3, false, 'Sun')); if (now1(false)) out.push('第一次就出現');
      set(rec(0, false), rec(5, false)); let a = now1(false); if (a?.n !== 2 || a.line !== AGAIN.Moon[0] || a.memo.includes('逆位')) out.push('第二次');
      set(rec(0, false), rec(5, true)); a = now1(false); if (a.line !== AGAIN.Moon[0] || !a.memo.includes('那天是逆位')) out.push('方向不同');
      set(rec(0, false), rec(5, false), rec(9, false)); a = now1(false); if (a.n !== 3 || a.line || !a.memo) out.push('連著說同一句');
      set(rec(0, false), rec(5, false), rec(9, false), rec(12, false)); a = now1(false); if (a.n !== 4 || !a.line) out.push('第四次');
      if (now1(false, 'love') || again.html({ spread: 'love', picks: [] })) out.push('牌陣不該出現');
      again.demo(); if (!document.querySelector('.sheet-content .again') || store.get(HISTORY_KEY, []).length !== 4) out.push('示範');
      sheet.hidden = true; store.set(HISTORY_KEY, old);
      return out;
    });
    assert(!met.length, `這張牌又來了：${met}`);
    // 紀錄：四天前的占卜、一天前的占卜、六天每日一牌
    await page.evaluate(() => {
      const D = 864e5, now = Date.now(), noon = (n) => new Date(new Date().setHours(0, 0, 0, 0) - n * D).getTime() + 6e4;
      const p = (file, reversed = false, slot = 0) => ({ file, reversed, slot });
      const list = [{ id: 'a', t: now - 4 * D, spread: 'love', topic: 'love', question: '他 <b>會</b> 回來嗎', note: '', picks: [p('Tower'), p('Sun', true, 1), p('TwoCups', false, 2)] },
        { id: 'b', t: now - 1 * D, spread: 'love', topic: 'love', question: '我想死', note: '', picks: [p('Star')] }];
      for (let i = 1; i <= 6; i++) list.push({ id: `d${i}`, t: noon(i), spread: 'one', topic: 'general', question: '', note: '', picks: [p(['Tower', 'Sun', 'AceCups', 'Moon', 'Star', 'FiveCups'][i - 1], i % 2 === 0)] });
      store.set(HISTORY_KEY, list.sort((x, y) => y.t - x.t));
      const d = JSON.parse(localStorage.getItem('starSea.pet')); d.born = now - 9 * D; d.friends = { jelly: { name: '小月', stage: 2, spent: 100, food: {}, born: now - 2 * D, own: [] } }; d.moods = { [dayKey(now - 2 * D)]: 3 };
      localStorage.setItem('starSea.pet', JSON.stringify(d));
    });
    await page.reload(); await page.waitForTimeout(800);
    const asked = () => page.evaluate(() => store.get(HISTORY_KEY, []).find((h) => h.id === 'a').after);
    await page.evaluate(() => $('#petHome').click()); // 有事想問時按鈕會輕輕晃
    assert((await page.textContent('#petVow')).includes('他 <b>會</b> 回來嗎') && (await page.textContent('#petVow')).includes('4 天前'), '沒有問起四天前的事');
    await page.click('[data-after="0"]');
    assert(await asked() === 0 && await page.isHidden('#petVow') && await page.isVisible('#petTalk'), '回答「更難了」沒有記住，或沒有放求助入口');
    assert((await page.evaluate(() => JSON.parse(localStorage.getItem('starSea.pet')).stars)) === 0, '問起上次的事不該給星星');
    // 日記
    await page.click('#petStory');
    await page.click('[data-tab="diary"]');
    const diary = await page.textContent('.pi-diary');
    assert(diary.includes('更難了') && diary.includes('有點累') && diary.includes('他 <b>會</b> 回來嗎') && !diary.includes('想死'), '日記內容不對');
    await page.click('[data-shut]');
    // 心情：可以多說一點、同一天記兩筆、回顧、改、刪；危險字句先給求助；清除時一起刪
    await page.click('#moodAsk'); await page.click('#petMoods button:nth-of-type(4)');
    await page.click('[data-feel="委屈"]'); await page.click('[data-feel="孤單"]'); await page.click('[data-about="工作"]'); await page.fill('#moodNote', '<b>開會</b>\n被打斷');
    assert(await page.evaluate(() => moodLog.all()[0].note.includes('開會')), '還沒按記下來就該先存好');
    await page.click('#moodBox [data-done]');
    assert(await page.isHidden('#moodBox') && (await page.textContent('#petSay')).includes('孤單'), '牠沒有說聽見了');
    // 有點累的時候可以一起呼吸：隨時能停、不給星星、心情好的時候不出現
    const starsWas = await page.evaluate(() => pet.data.stars);
    await page.click('#breathBtn'); await page.waitForFunction(() => $('#breath').className === 'in', null, { timeout: 5000 });
    await page.waitForFunction(() => $('#breath').className === 'out' && $('#breath b').textContent === '慢慢吐氣', null, { timeout: 6000 });
    await page.click('#breath [data-end]');
    assert(await page.isHidden('#breath') && await page.evaluate((n) => pet.data.stars === n && document.activeElement.id === 'breathBtn', starsWas), '停下呼吸之後的狀態不對');
    await page.click('#moodAsk'); assert(await page.locator('#moodBox .on').count() === 3, '再打開時，沒有接著上一筆');
    await page.click('[data-new]'); await page.click('#petMoods button:nth-of-type(1)'); assert(await page.evaluate(() => $('#breathBtn').hidden), '心情好的時候不該出現呼吸'); await page.click('[data-more]'); await page.click('[data-feel="想哭"]'); await page.click('#moodBox [data-look]');
    assert(await page.locator('.mood-log').count() === 3 && await page.locator('.mood-day .m0').count() === 1 && !await page.$('.mood-log b'), `回顧不對 ${await page.locator('.mood-log').count()}`);
    await page.click('.mood-log [data-tag="委屈"]'); assert(await page.locator('.mood-log').count() === 1, '用感受找不到那一天'); await page.click('[data-all]');
    await page.click('.mood-log >> nth=0 >> [data-drop]'); await page.click('.mood-log >> nth=0 >> [data-drop]');
    assert(await page.evaluate(() => moodLog.all().length === 1 && pet.data.moods[dayKey(Date.now())] === 3), '刪掉之後，當天的心情沒有回到上一筆');
    await page.click('[data-edit]'); await page.fill('#moodNote', '我想死'); await page.click('#moodBox [data-done]');
    assert(await page.isVisible('#sheet [data-talk]') && await page.isVisible('#softSheet'), '危險字句沒有給求助資訊'); await page.keyboard.press('Escape');
    assert(await page.evaluate(() => { const w = moodLog.words(Array.from({ length: 8 }, (_, i) => ({ t: Date.now() - i * 864e5, m: i % 2 ? 4 : 1, feel: ['委屈'], about: [i % 2 ? '工作' : '朋友'] }))).join(''); return w.includes('委屈') && w.includes('「工作」的時候，心情常常比較重') && w.includes('「朋友」的時候，心情常常比較輕'); }), '這個月的整理不對');
    assert(await page.evaluate(() => { const keep = pet.data.moods; moodLog.clear(); pet.data.moods = {}; pet.data.moods = keep; return !moodLog.all().length; }), '清不掉');
    await page.evaluate(() => { sheet.hidden = true; });
    // 陪看牌：認識的說話，不認識的不說；危險字句時不出現
    await page.evaluate(() => openSheet(readingFromHistory(store.get(HISTORY_KEY, []).find((h) => h.id === 'a')), 'history'));
    const said = () => page.textContent('.pv-main');
    const one = await said();
    await page.click('[data-voice="jelly"]');
    const two = await said();
    assert(one.includes('測試看著') && two.includes('小月看著') && one !== two, '換守護者，說的話沒有變');
    await page.click('[data-voice="turtle"]');
    assert((await said()).includes('還沒認識') && !(await said()).includes('看著'), '沒認識的守護者不該說話');
    await page.evaluate(() => openSheet(readingFromHistory(store.get(HISTORY_KEY, []).find((h) => h.id === 'b')), 'history'));
    assert(await page.locator('.pv').count() === 0, '看到危險字句時，守護者不該評論牌');
    // 你的旅程：上週抽了五天，串成一篇；危險的字句不寫進去；標題能自己取，重開還在
    const holes = await page.evaluate(() => {
      const out = [], pick = () => ({ card: CARDS[Math.floor(Math.random() * CARDS.length)], reversed: Math.random() < 0.5 });
      for (let i = 0; i < 3000; i++) {
        const c = PET_CHARS[i % 6].key, n = 3 + (i % 5), d = { cards: Array.from({ length: n }, (_, k) => ({ t: 1.7e12 + k * 864e5, p: pick() })), char: c, name: '小星', live: i % 7 === 0, title: '', question: '', worry: i % 2 ? '明天的報告' : '', vow: i % 3 ? { act: '早點睡', done: [0, 0.5, 1][i % 3] } : null, moods: i % 4 ? [3, 1] : [] };
        const s = trip.compose(d); if (s.lines.length !== 6 || /undefined|null|NaN|\{n\}|。。/.test(s.title + s.lines.join(''))) out.push(s.lines.join('/'));
      }
      return out;
    });
    assert(!holes.length, `旅程的句子有缺：${holes[0]}`);
    const wk = await page.evaluate(() => {
      const mon = new Date(); mon.setHours(9, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7) - 7);
      const day = (n) => new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + n, 9).getTime();
      window.keepList = store.get(HISTORY_KEY, []);
      const list = ['Fool', 'TwoCups', 'Tower', 'Star', 'Sun'].map((f, i) => ({ id: `w${i}`, t: day(i), spread: 'one', topic: 'general', question: '', note: '', picks: [{ file: f, reversed: false, slot: 0 }] }));
      list.push({ id: 'wq', t: day(1) + 1e3, spread: 'love', topic: 'love', question: '我想死', note: '', picks: [{ file: 'Star', reversed: false, slot: 0 }] }, { id: 'wr', t: day(2) + 1e3, spread: 'love', topic: 'love', question: '要不要 <b>換</b> 工作', note: '', picks: [{ file: 'Star', reversed: false, slot: 0 }] });
      store.set(HISTORY_KEY, list.sort((x, y) => y.t - x.t));
      vow.take({ id: 'x', worry: '明天的報告', name: '點燈', el: 'air', act: '寫下三件事' }); vow.all()[0].t = day(2); vow.all()[0].done = 1;
      return trip.keyOf(day(0));
    });
    await page.evaluate(() => pet.open());
    assert(await page.evaluate(() => trip.fresh(pet.data) && $('#petStory').classList.contains('new')), '上週的旅程寫好了，故事鈕沒有亮點');
    await page.evaluate(() => $('#petStory').click());
    await page.click('[data-tab="trip"]');
    await page.click(`[data-trip="${wk}"]`);
    const tale = await page.textContent('.tp');
    assert(['愚者', '高塔', '太陽', '明天的報告', '寫下三件事', '做到了', '要不要 <b>換</b> 工作'].every((x) => tale.includes(x)) && !tale.includes('想死') && !await page.$('.tp p b'), `旅程內容不對：${tale}`);
    await page.fill('.tp input', '終於睡飽');
    await page.click('#petIntro [data-shut]');
    const kept = await page.evaluate((k) => ({ list: $('.pi-trip')?.textContent || '', saved: pet.data.trips[k], dot: trip.fresh(pet.data) }), wk);
    assert(kept.list.includes('終於睡飽') && kept.saved.title === '終於睡飽' && !kept.dot, `自己取的標題沒有存，或讀過了還亮著：${JSON.stringify(kept)}`);
    await page.click('#petIntro [data-shut]');
    await page.evaluate(() => { pet.forget(); store.set(HISTORY_KEY, window.keepList); });
    assert(!await page.evaluate(() => pet.data.trips), '清除紀錄後旅程標題還在');
    // 星圖
    const size = await page.evaluate(async () => { const all = Object.values(dailyByDay()).sort((a, b) => a.t - b.t), d = new Date(all[0].t); const b = await renderMonthMap(d.getFullYear(), d.getMonth(), all); const i = await createImageBitmap(b); return [i.width, i.height, b.size]; });
    assert(size[0] === 1080 && size[1] === 1350 && size[2] > 1e5, '星圖沒有畫出來');
    const before = await page.evaluate(() => store.get(HISTORY_KEY, []).length);
    await page.evaluate(() => demoMonthMap());
    await page.waitForFunction(() => $('#share img').src.startsWith('blob:'), null, { timeout: 9000 });
    assert(await page.evaluate(() => store.get(HISTORY_KEY, []).length) === before, '示範星圖不能動到紀錄');
    assert(errors.length === 0, `頁面錯誤：${errors.join(' / ')}`);
    await ctx.close();
  },

  // 分享圖的隱私：預覽（長按儲存的也是它）、分享、下載只能是最新的那一張；印有問題的舊圖不能再出現
  async share(browser, url) {
    const { ctx, page, errors } = await open(browser, PHONE, url);
    // 產圖換成可以控制快慢與成敗的假圖，內容直接寫出「哪一筆、有沒有印問題」
    await page.evaluate(() => {
      const real = renderShareImage;
      const T = (window.T = { real, plan: [], shared: [], saved: [] });
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
      Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { T.shared.push((await d.files[0].text()).slice(0, 40)); } });
      const click = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { if (this.download) T.saved.push(fetch(this.href).then((r) => r.text()).then((t) => t.slice(0, 40))); else click.call(this); };
      window.renderShareImage = async (r, withQ) => {
        const p = T.plan.shift() || {};
        await sleep(p.ms ?? 30);
        if (p.fail === 'throw') throw new Error('測試：產圖失敗');
        return p.fail ? null : new Blob([`${r.id}:${withQ ? `問題=${r.question}` : '乾淨'}`], { type: 'image/png' });
      };
      const btn = (a) => share.querySelector(`[data-act="${a}"]`);
      T.reading = (id, question = '我該不該告訴他') => ({ id, t: Date.now(), spread: 'one', topic: 'love', question, picks: [{ card: CARDS[id.charCodeAt(0) % 78], reversed: false, slot: 0 }] });
      T.toggle = () => btn('ask').click();
      T.wants = () => btn('ask').textContent === '拿掉我的問題'; // 按鈕寫「拿掉」＝現在要印問題
      // 使用者此刻能拿到的東西：預覽／長按、分享、下載
      T.take = async () => {
        const src = share.querySelector('img').getAttribute('src');
        T.shared = []; T.saved = [];
        btn('native').click(); btn('download').click();
        await sleep(20);
        return { preview: src ? await fetch(src).then((r) => r.text(), () => '失效') : '', shared: T.shared.join(), saved: (await Promise.all(T.saved)).join() };
      };
    });
    const run = (f, a) => page.evaluate(f, a);
    const same = (got, want, msg) => assert(got.preview === want && got.shared === want && got.saved === want, `${msg}：${JSON.stringify(got)}`);
    const Q = (id) => `${id}:問題=我該不該告訴他`, N = (id) => `${id}:乾淨`;
    const fails = [];
    const check = async (name, f) => { try { await f(); } catch (e) { fails.push(`${name}（${e.message.split('\n')[0]}）`); } };

    await check('正常時三種拿法一致，預設不印問題', async () => {
      same(await run(async () => { await openShare(T.reading('A')); await sleep(60); return T.take(); }), N('A'), '預設');
      same(await run(async () => { T.toggle(); await sleep(80); return T.take(); }), Q('A'), '選擇印上問題');
    });
    await check('產圖期間拿不到舊圖', async () => {
      const r = await run(async () => { T.plan = [{ ms: 400 }]; T.toggle(); const now = await T.take(); await sleep(500); return { now, later: await T.take() }; });
      same(r.now, '', '產圖期間'); same(r.later, N('A'), '產圖完成後');
    });
    await check('快速連按五次，最後的選擇為準；晚完成的舊圖不覆蓋', async () => {
      const r = await run(async () => {
        T.plan = [900, 700, 500, 300, 100].map((ms) => ({ ms })); // 越早要的越晚完成
        for (let i = 0; i < 5; i++) T.toggle();
        const wants = T.wants(), seen = [];
        for (let i = 0; i < 11; i++) { seen.push(await T.take()); await sleep(80); }
        return { wants, seen, last: await T.take() };
      });
      const want = r.wants ? Q('A') : N('A');
      same(r.last, want, '最後');
      for (const s of r.seen) for (const v of Object.values(s)) assert(v === '' || v === want, `中途出現別張圖：${v}`);
    });
    for (const fail of ['throw', 'null']) await check(`產圖失敗（${fail}）不恢復舊圖`, async () => {
      const r = await run(async (kind) => {
        T.plan = []; await openShare(T.reading('B'), true); await sleep(60);
        T.plan = [{ fail: kind }]; T.toggle(); await sleep(120);
        const bad = await T.take(), text = share.querySelector('.share-status').textContent;
        T.toggle(); T.toggle(); await sleep(120);
        return { bad, text, again: await T.take() };
      }, fail);
      same(r.bad, '', '失敗後'); assert(/沒有產生出來/.test(r.text), `沒有告訴使用者失敗：${r.text}`); same(r.again, N('B'), '再試一次');
    });
    for (const how of ['✕', '背景', 'Escape']) await check(`用${how}關閉後清乾淨`, async () => {
      const shut = () => (how === 'Escape' ? page.keyboard.press('Escape') : run((h) => (h === '✕' ? share.querySelector('.close') : share).click(), how));
      const left = () => run(async () => ({ ...(await T.take()), hidden: share.hidden, url: T.src ? await fetch(T.src).then(() => true, () => false) : false, again: !!shareAgain, file: !!shareFile }));
      const clean = (r, msg) => { same(r, '', msg); assert(r.hidden && !r.url && !r.again && !r.file, `${msg}仍有暫存：${JSON.stringify(r)}`); };
      await run(async () => { T.plan = []; await openShare(T.reading('C'), true); await sleep(60); T.src = share.querySelector('img').src; });
      await shut(); await page.waitForTimeout(50); clean(await left(), '完成後關閉');
      await run(() => { T.plan = [{ ms: 300 }]; openShare(T.reading('C'), true); });
      await shut(); await page.waitForTimeout(450); clean(await left(), '產圖中關閉');
    });
    await check('換一筆占卜不殘留前一筆', async () => {
      const r = await run(async () => {
        T.plan = []; await openShare(T.reading('D'), true); await sleep(60);
        T.plan = [{ ms: 300 }]; openShare(T.reading('E'));
        const now = await T.take(); await sleep(400); const e = await T.take();
        T.plan = [{ ms: 400 }, { ms: 50 }]; openShare(T.reading('F'), true); openShare(T.reading('G')); await sleep(600);
        return { now, e, g: await T.take() };
      });
      same(r.now, '', '換過去的當下'); same(r.e, N('E'), '換完'); same(r.g, N('G'), '前一筆較晚完成');
    });
    // 真的產圖，處理器放慢 6 倍：一邊切換一邊狂按分享與下載
    await check('低速裝置、真的產圖', async () => {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
      const r = await run(async () => {
        const q = '這是不想被看到的問題', drawn = new WeakSet(), kind = new Map();
        const text = CanvasRenderingContext2D.prototype.fillText, blob = HTMLCanvasElement.prototype.toBlob;
        CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { if (String(s).includes('不想被看到')) drawn.add(this.canvas); return text.call(this, s, ...a); };
        HTMLCanvasElement.prototype.toBlob = function (cb, ...a) { return blob.call(this, (b) => { kind.set(b.size, drawn.has(this)); cb(b); }, ...a); };
        window.renderShareImage = T.real;
        const got = [];
        Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { got.push({ wants: T.wants(), q: kind.get(d.files[0].size) }); } });
        const until = async (f) => { for (let i = 0; i < 400 && !f(); i++) await sleep(50); return f(); };
        const ready = () => !!share.querySelector('img').getAttribute('src');
        const press = () => share.querySelector('[data-act="native"]').click();
        openShare(T.reading('H', q), true); await until(ready); press();
        for (let n = 0; n < 3; n++) { T.toggle(); press(); for (let i = 0; i < 400 && !ready(); i++) { press(); await sleep(20); } press(); }
        CanvasRenderingContext2D.prototype.fillText = text; HTMLCanvasElement.prototype.toBlob = blob;
        return { got, sizes: kind.size };
      });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      assert(r.got.some((x) => x.q) && r.got.some((x) => !x.q), `沒有測到兩種圖：${JSON.stringify(r)}`);
      const bad = r.got.filter((x) => x.q !== x.wants);
      assert(!bad.length, `分享 ${r.got.length} 次，有 ${bad.length} 次和畫面上的選擇不符`);
    });
    assert(!fails.length, `${fails.length} 項不符：${fails.join('；')}`);
    const bad = errors.filter((x) => !/ERR_FILE_NOT_FOUND/.test(x)); // 上面故意去讀已經釋放的圖片網址
    assert(!bad.length, '有錯誤：' + bad[0]);
    await ctx.close();
  },

  // 畫面被放大（iPhone 點兩下放大）時，牌的位置不能跑掉
  async zoom(browser, url) {
    const { ctx, page } = await open(browser, PHONE, url);
    await drawSpread(page, 'general', 'theme');
    const before = await page.evaluate(() => state.picks.map((x) => Math.round(x.el.getBoundingClientRect().left)).join(','));
    await page.evaluate(() => {
      Object.defineProperty(window, 'innerWidth', { get: () => 250, configurable: true });
      Object.defineProperty(window, 'innerHeight', { get: () => 450, configurable: true });
      dispatchEvent(new Event('resize'));
    });
    await page.waitForTimeout(1300);
    const after = await page.evaluate(() => state.picks.map((x) => Math.round(x.el.getBoundingClientRect().left)).join(','));
    assert(before === after, `畫面放大後牌的位置跑掉了：${before} → ${after}`);
    await ctx.close();
  },
};

// ---------- 執行 ----------
(async () => {
  const pick = process.argv.slice(2);
  const names = pick.length ? pick : Object.keys(SUITES);
  const { server, url } = await serve();
  const browser = await chromium.launch();
  let failed = 0;
  for (const name of names) {
    const t0 = Date.now();
    try {
      await SUITES[name](browser, url);
      console.log(`✓ ${name}  (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    } catch (e) {
      failed++;
      console.log(`✗ ${name}  ${e.message.split('\n')[0]}`);
    }
  }
  await browser.close();
  server.close();
  console.log(failed ? `\n${failed} 項失敗` : '\n全部通過');
  process.exit(failed ? 1 : 0);
})();
