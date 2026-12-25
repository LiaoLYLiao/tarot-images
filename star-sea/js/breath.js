'use strict';

// 陪牠一起呼吸：說了有點累或難過之後，守護者房間裡多一個入口。約一分鐘，隨時可以停。
// 光跟著吸氣慢慢張開、吐氣慢慢收回，吐氣比較長。不數拍子、不計分、不給星星，也不說它能治好什麼。
const breath = (() => {
  const IN = 4000, OUT = 6000, ROUNDS = 6;
  const el = document.createElement('div');
  el.id = 'breath'; el.hidden = true;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '一起呼吸');
  document.body.appendChild(el);
  let timer = 0, from = null;
  const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(f, ms); };
  const word = (t) => { const b = el.querySelector('b'); if (b.textContent !== t) b.textContent = t; };
  function step(n) {
    if (n >= ROUNDS) return rest();
    el.className = 'in'; word('吸氣');
    later(() => { el.className = 'out'; word('慢慢吐氣'); later(() => step(n + 1), OUT); }, IN);
  }
  function rest() {
    el.className = 'rest'; word('就停在這裡，也很好。');
    el.querySelector('p').textContent = `${pet.data.name}還在旁邊。`;
    el.querySelector('div:last-child').innerHTML = '<button class="primary" data-end>回去</button><button data-again>再待一會兒</button>';
  }
  function open() {
    if (!pet.data) return;
    if (el.hidden) from = document.activeElement;
    el.innerHTML = `<div class="br-pic"><i></i>${petArt(pet.data.char, pet.data.stage)}</div><b role="status"></b><p>跟著光就好，跟不上也沒關係。<br>覺得喘或頭暈，就照平常的樣子呼吸。</p><div><button data-end>先停在這裡</button></div>`;
    el.className = 'out'; el.hidden = false;
    word('先讓肩膀放下來');
    later(() => step(0), 2600);
    el.querySelector('[data-end]').focus({ preventScroll: true });
  }
  function close() {
    if (el.hidden) return;
    clearTimeout(timer); el.hidden = true; el.innerHTML = '';
    from?.focus?.({ preventScroll: true });
  }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('again' in b.dataset) open(); else close();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  return { open, close };
})();
