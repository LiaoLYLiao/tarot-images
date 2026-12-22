'use strict';

// 鯊鯊的暫用造型（向量圖）：正式插畫完成後，把 PET_IMAGES 填上圖片路徑就會自動換掉。
// 八個階段的臉都一樣大、一樣圓：身體越來越壯，娃娃臉和小毯子永遠不變，這就是反差萌的核心。

const PET_IMAGES = { shark: [] }; // 例：shark: ['pets/shark-1.png', …, 'pets/shark-8.png']

// sw 肩寬、ww 腰寬、arm 手臂粗細、flex 手臂是否舉起、cape 披風長度、aura 光環數
const SHARK_LOOK = [
  { sw: 48, ww: 47, armL: 13, armR: 13 },
  { sw: 51, ww: 47, armL: 14, armR: 14, scarf: 1 },
  { sw: 55, ww: 46, armL: 16, armR: 16, band: 1, sweat: 1 },
  { sw: 60, ww: 47, armL: 15, armR: 32, flexR: 1, band: 1 }, // 轉骨期：只有一隻手練壯了
  { sw: 74, ww: 48, armL: 27, armR: 27, cape: 60, marks: 1, abs: 1 },
  { sw: 84, ww: 50, armL: 32, armR: 32, flexR: 1, cape: 100, marks: 2, abs: 1 },
  { sw: 94, ww: 52, armL: 37, armR: 37, flexR: 1, flexL: 1, cape: 135, marks: 3, abs: 1, aura: 1 },
  { sw: 102, ww: 54, armL: 42, armR: 42, flexR: 1, flexL: 1, cape: 150, marks: 4, abs: 1, aura: 2, crown: 1 },
];

function petStar(x, y, r, fill = '#ffe9a8') {
  const p = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(a) * k).toFixed(1)},${(y + Math.sin(a) * k).toFixed(1)}`;
  });
  return `<polygon points="${p.join(' ')}" fill="${fill}"/>`;
}

// mood: normal | happy（被摸）| eat | sad
function sharkSVG(stage, mood = 'normal') {
  const k = SHARK_LOOK[stage], C = 150, line = 'stroke="#12385c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  const sy = 188, wy = 262;
  const body = `M${C} 34 C${C + 34} 50 ${C + 62} 88 ${C + 60} 132 C${C + 59} 152 ${C + k.sw} 152 ${C + k.sw} ${sy}
    C${C + k.sw} 226 ${C + k.ww} 232 ${C + k.ww} ${wy} C${C + k.ww - 4} 296 ${C + 24} 312 ${C + 13} 322
    L${C - 13} 322 C${C - 24} 312 ${C - k.ww + 4} 296 ${C - k.ww} ${wy} C${C - k.ww} 232 ${C - k.sw} 226 ${C - k.sw} ${sy}
    C${C - k.sw} 152 ${C - 59} 152 ${C - 60} 132 C${C - 62} 88 ${C - 34} 50 ${C} 34 Z`;
  const bw = Math.min(k.sw - 16, 72);
  const belly = `M${C} 126 C${C + 32} 122 ${C + bw} 158 ${C + bw} ${sy + 6} C${C + bw - 4} 232 ${C + k.ww - 14} 240 ${C + k.ww - 16} ${wy}
    C${C + 26} 294 ${C + 10} 306 ${C} 310 C${C - 10} 306 ${C - 26} 294 ${C - k.ww + 16} ${wy} C${C - k.ww + 14} 240 ${C - bw + 4} 232 ${C - bw} ${sy + 6} C${C - bw} 158 ${C - 32} 122 ${C} 126 Z`;

  const arm = (side, w, flex) => {
    const x = C + side * (k.sw - 4 + w * 0.35), y = sy + 10;
    const bulge = `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * 1.2 + 10}" transform="rotate(${side * -14} ${x} ${y})" fill="#3f9bd0" ${line}/>`;
    if (!flex) {
      const fx2 = x + side * w * 0.45, fy = y + w * 1.2 + 20;
      return `<g class="pet-arm ${side > 0 ? 'r' : 'l'}"><ellipse cx="${fx2}" cy="${fy}" rx="${w * 0.72}" ry="${w * 0.8 + 12}" transform="rotate(${side * -8} ${fx2} ${fy})" fill="#3790c6" ${line}/>${bulge}</g>`;
    }
    const ex = x + side * w * 1.05, ey = y - w * 0.9 - 6;
    return `<g class="pet-arm ${side > 0 ? 'r' : 'l'}"><ellipse cx="${ex}" cy="${ey}" rx="${w * 0.68}" ry="${w * 0.8 + 14}" transform="rotate(${side * 12} ${ex} ${ey})" fill="#3790c6" ${line}/>${bulge}
      <path d="M${x - w * 0.45} ${y - w * 0.5} q${w * 0.45} ${-w * 0.5} ${w * 0.9} 0" fill="none" stroke="#bfe6fa" stroke-width="3" stroke-linecap="round" opacity=".8"/></g>`;
  };

  // 小毯子：從手上抓著、圍巾、頭帶，一路變成披風；橘色補丁永遠都在
  const patch = (x, y, r = 8) => `<rect x="${x - r}" y="${y - r}" width="${r * 2}" height="${r * 2}" rx="2" transform="rotate(8 ${x} ${y})" fill="#ef8f4a" stroke="#b65b22" stroke-width="1.6" stroke-dasharray="3 2"/>`;
  let cape = '', item = '';
  if (k.cape) {
    const cw = k.sw + 14 + k.cape * 0.28, by = Math.min(sy + 40 + k.cape * 0.72, 336);
    cape = `<g class="pet-cape"><path d="M${C - k.sw + 8} ${sy - 28} C${C - cw} ${sy + 20} ${C - cw - 8} ${by - 30} ${C - cw} ${by}
      q${cw * 0.25} -16 ${cw * 0.5} 0 t${cw * 0.5} 0 t${cw * 0.5} 0 t${cw * 0.5} 0 C${C + cw + 8} ${by - 30} ${C + cw} ${sy + 20} ${C + k.sw - 8} ${sy - 28} Z" fill="#e8b93e" stroke="#7a4b12" stroke-width="4" stroke-linejoin="round"/>
      ${patch(C + cw - 16, by - 22, 9)}${petStar(C - cw + 16, by - 26, 7, '#fff3c4')}${k.marks > 2 ? petStar(C + cw - 8, by - 56, 5, '#fff3c4') + petStar(C - cw + 8, by - 58, 5, '#fff3c4') : ''}</g>`;
    item = `<path d="M${C - k.sw + 10} ${sy - 30} Q${C} ${sy - 4} ${C + k.sw - 10} ${sy - 30}" fill="none" stroke="#7a4b12" stroke-width="13" stroke-linecap="round"/>
      <path d="M${C - k.sw + 10} ${sy - 30} Q${C} ${sy - 4} ${C + k.sw - 10} ${sy - 30}" fill="none" stroke="#e8b93e" stroke-width="7" stroke-linecap="round"/>
      <circle cx="${C}" cy="${sy - 16}" r="9" fill="#ffe08a" stroke="#7a4b12" stroke-width="3"/>`;
  } else if (k.scarf) {
    item = `<path d="M${C - 46} 156 Q${C} 182 ${C + 46} 156 L${C + 44} 170 Q${C} 196 ${C - 44} 170 Z" fill="#e8b93e" stroke="#7a4b12" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M${C + 18} 178 l14 46 l-26 4 l-4 -46 Z" fill="#e8b93e" stroke="#7a4b12" stroke-width="3.5" stroke-linejoin="round"/>${patch(C + 18, 210, 6)}`;
  } else if (k.band) {
    item = `<path d="M${C - 50} 82 Q${C} 66 ${C + 50} 82 L${C + 55} 96 Q${C} 78 ${C - 55} 96 Z" fill="#e8b93e" stroke="#7a4b12" stroke-width="3" stroke-linejoin="round"/>
      <path d="M${C + 53} 88 q22 -6 30 8 M${C + 53} 92 q16 6 18 20" fill="none" stroke="#e8b93e" stroke-width="7" stroke-linecap="round"/>${patch(C - 26, 84, 5)}`;
  } else {
    item = `<g class="pet-blanket"><path d="M${C + 44} 212 q26 -10 48 4 q6 34 -4 66 q-24 10 -46 -2 q6 -34 2 -68 Z" fill="#e8b93e" stroke="#7a4b12" stroke-width="3.5" stroke-linejoin="round"/>${patch(C + 74, 262, 8)}${petStar(C + 62, 236, 7, '#fff3c4')}</g>`;
  }

  const eyes = mood === 'happy'
    ? `<path d="M${C - 40} 112 q11 -13 22 0 M${C + 18} 112 q11 -13 22 0" fill="none" stroke="#12263c" stroke-width="5" stroke-linecap="round"/>`
    : [-29, 29].map((d) => `<g class="pet-eye"><ellipse cx="${C + d}" cy="110" rx="11" ry="13" fill="#12263c"/><circle cx="${C + d + 4}" cy="105" r="4.4" fill="#fff"/><circle cx="${C + d - 4}" cy="115" r="2.2" fill="#fff" opacity=".8"/></g>`).join('')
      + (mood === 'sad' ? `<path d="M${C - 42} 92 l18 -7 M${C + 42} 92 l-18 -7" stroke="#12385c" stroke-width="4" stroke-linecap="round"/><path class="pet-tear" d="M${C - 36} 126 q-7 11 0 14 q7 -3 0 -14" fill="#a9e3ff"/><path class="pet-tear" d="M${C + 36} 126 q-7 11 0 14 q7 -3 0 -14" fill="#a9e3ff"/>`
        : stage >= 4 ? `<path d="M${C - 44} 88 l24 7 M${C + 44} 88 l-24 7" stroke="#12385c" stroke-width="5" stroke-linecap="round"/>` : '');
  const mouth = mood === 'eat'
    ? `<ellipse cx="${C}" cy="142" rx="13" ry="12" fill="#a63a4a" ${line}/>`
    : mood === 'sad' ? `<path d="M${C - 12} 146 q12 -11 24 0" fill="none" ${line}/>`
      : `<path d="M${C - 17} 133 q17 22 34 0 Z" fill="#a63a4a" ${line}/><path d="M${C - 9} 135 l4 6 l4 -6 M${C + 2} 135 l4 6 l4 -6" fill="#fff"/>`;

  const muscles = k.abs ? `<g fill="none" stroke="#9fc4d6" stroke-width="3" stroke-linecap="round">
      <path d="M${C - bw + 14} ${sy + 8} q${bw * 0.45} 20 ${bw - 16} 4 M${C + bw - 14} ${sy + 8} q${-bw * 0.45} 20 ${-bw + 16} 4"/>
      <path d="M${C} ${sy + 18} V${wy + 16} M${C - 22} ${sy + 38} h16 M${C + 6} ${sy + 38} h16 M${C - 21} ${sy + 56} h15 M${C + 6} ${sy + 56} h15 M${C - 18} ${sy + 74} h12 M${C + 6} ${sy + 74} h12"/></g>` : '';
  const markPts = [[-1, 160], [1, 160], [-1, 222], [1, 222], [-1, 250], [1, 250], [-1, 180], [1, 180]].slice(0, (k.marks || 0) * 2);
  const marks = markPts.map(([s, y]) => petStar(C + s * (y < 200 ? k.sw - 9 : k.ww + 0), y + 4, 6, '#8fe9ff')).join('');
  const aura = Array.from({ length: k.aura || 0 }, (_, i) => {
    const r = 128 + i * 16, n = 8 + i * 4;
    return `<g class="pet-aura a${i}"><circle cx="150" cy="180" r="${r}" fill="none" stroke="#ffe08a" stroke-width="${2 - i * 0.6}" opacity=".6" ${i ? 'stroke-dasharray="4 10"' : ''}/>${
      Array.from({ length: n }, (_, j) => { const a = (j / n) * Math.PI * 2; return petStar(150 + Math.cos(a) * r, 180 + Math.sin(a) * r, j % 2 ? 4 : 7); }).join('')}</g>`;
  }).join('');
  const crown = k.crown ? `<g>${[-30, -15, 0, 15, 30].map((d, i) => petStar(C + d, 24 - (i === 2 ? 8 : i % 2 ? 3 : 0), i === 2 ? 11 : 7)).join('')}</g>` : '';
  const sweat = k.sweat ? `<path class="pet-tear" d="M${C + 66} 92 q-7 12 0 15 q7 -3 0 -15" fill="#a9e3ff"/>` : '';

  return `<svg class="pet-svg" viewBox="-30 0 360 360" role="img" aria-label="鯊鯊">${aura}${cape}
    <g class="pet-tail"><path d="M${C} 312 C${C - 14} 326 ${C - 46} 326 ${C - 54} 346 C${C - 30} 350 ${C - 10} 346 ${C} 334 C${C + 10} 346 ${C + 30} 350 ${C + 54} 346 C${C + 46} 326 ${C + 14} 326 ${C} 312 Z" fill="#3790c6" ${line}/></g>
    <path d="M${C + 30} 52 q42 -8 50 -30 q12 42 -20 74 Z" fill="#3790c6" ${line}/>
    ${arm(-1, k.armL, k.flexL)}${arm(1, k.armR, k.flexR)}
    <path d="${body}" fill="#4aa9dc" ${line}/><path d="${belly}" fill="#f6fbfb"/>${muscles}${marks}
    <path d="M${C - 57} 126 q8 4 8 12 M${C - 58} 138 q8 4 8 11 M${C + 57} 126 q-8 4 -8 12 M${C + 58} 138 q-8 4 -8 11" fill="none" stroke="#256a99" stroke-width="3" stroke-linecap="round"/>
    ${item}${eyes}<ellipse cx="${C - 44}" cy="130" rx="8" ry="5" fill="#ff9fae" opacity=".75"/><ellipse cx="${C + 44}" cy="130" rx="8" ry="5" fill="#ff9fae" opacity=".75"/>
    ${mouth}${crown}${sweat}</svg>`;
}

function petArt(char, stage, mood) {
  const src = PET_IMAGES[char]?.[stage];
  return src ? `<img class="pet-svg" src="${src}" alt="">` : sharkSVG(stage, mood);
}
