'use strict';

// 守護者的插畫。pets/ 裡的檔名是「角色-階段[-表情].webp」。
// 第 1～3 階的全身圖還沒到，先用衝刺圖代替；被摸或難過時改用同階段的臉部特寫。
// 新圖到了：放進 pets/，再把下面的規則改掉就好。
const PET_FACE = { turtle: 'turtle-1', manta: 'manta-1', whaleshark: 'whaleshark-5', jelly: 'jelly-1', seahorse: 'seahorse-1' }; // 選角畫面用

function petSrc(stage, mood = 'normal') {
  const m = mood === 'eat' ? 'happy' : mood, n = stage + 1;
  if (n <= 3) return m === 'normal' ? 'pets/shark-dash.webp' : `pets/face-${n}-${m}.webp`;
  return `pets/shark-${n}${m === 'happy' || (m === 'sad' && n === 4) ? `-${m}` : ''}.webp`;
}
function petArt(char, stage, mood) {
  const src = char === 'shark' ? petSrc(stage, mood) : `pets/${PET_FACE[char]}.webp`;
  return `<img class="pet-svg${src.includes('/face-') ? ' pet-face' : ''}" src="${src}" alt="" draggable="false">`;
}
