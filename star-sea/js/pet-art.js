'use strict';

// 守護者的插畫。pets/ 裡的檔名是「角色-階段[-表情].webp」，階段從 1 開始。
// 鯊鯊有 happy / sad 兩種表情（跟平常同一個姿勢）和專用的衝刺圖；其他五位目前只有平常的樣子。
const petSrc = (char, stage, mood = 'normal') => {
  const m = mood === 'eat' ? 'happy' : mood;
  return `pets/${char}-${stage + 1}${char === 'shark' && m !== 'normal' ? `-${m}` : ''}.webp`;
};
const petDash = (char, stage) => (char === 'shark' ? `pets/shark-dash${stage >= 6 ? '8' : ''}.webp` : petSrc(char, stage));
const petArt = (char, stage, mood) => `<img class="pet-svg" src="${petSrc(char, stage, mood)}" alt="" draggable="false">`;
