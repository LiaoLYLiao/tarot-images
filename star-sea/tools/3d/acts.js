// 動作只寫「這時候身體各關節要去哪」，中間由彈簧帶，所以任何動作都能隨時接到下一個
// 骨頭名.軸：弧度；root.x/y/z 位置、root.rx/ry/rz 整隻轉；f.* 表情
const P = Math.PI, TAU = P * 2, S = Math.sin, C = Math.cos;
const K = { root: [60, 0.9], hips: [70, 0.8], spine: [75, 0.75], head: [70, 0.75], armL: [130, 0.7], armR: [130, 0.7], foreL: [130, 0.65], foreR: [130, 0.65], legL: [140, 0.75], legR: [140, 0.75], tail1: [40, 0.5], tail2: [34, 0.42], tail3: [30, 0.36], tail4: [28, 0.32], fin: [45, 0.3], f: [120, 1] };
const both = (up, fwd = 0) => ({ 'armL.z': -up, 'armR.z': up, 'armL.y': fwd, 'armR.y': -fwd });
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const ACTS = {
  揮手: { d: 2.6, f: (t) => ({ 'armR.z': 0.95, 'armR.y': -0.35, 'foreR.z': 0.35 + 0.55 * S(t * 11), 'spine.z': -0.05, 'head.z': -0.1, 'head.y': -0.12, 'legL.x': -0.1, 'f.smile': 1, 'f.mouth': 1 }) },
  跳: { d: 2.3, f: (t) => { const q = (t % 1.15) / 1.15, a = q < 0.22, h = q > 0.22 && q < 0.8 ? S(((q - 0.22) / 0.58) * P) : 0; return { hard: { 'root.y': h * 0.62 }, 'hips.sy': a ? -0.2 : h ? 0.1 : -0.14, ...(a ? both(-0.35, 0.3) : both(0.95 * h, 0.35)), 'legL.x': a ? 0 : -0.7 * h, 'legR.x': a ? 0 : 0.5 * h, 'legL.z': -0.3 * h, 'legR.z': 0.3 * h, 'head.x': a ? 0.18 : -0.2, 'tail1.x': h * 0.5, 'f.smile': 1, 'f.mouth': 1 }; } },
  轉圈: { d: 2.2, f: (t) => { const e = ease((t - 0.25) / 1.45); return { hard: { 'root.ry': e * TAU * 2, 'root.y': 0.12 * S(e * P) }, ...both(t < 0.25 ? -0.3 : 0.55, t < 0.25 ? 0.6 : 0), 'legL.x': -0.5 * S(e * P), 'legL.z': -0.2, 'head.y': t < 0.25 ? -0.4 : 0.25, 'hips.sy': t < 0.25 ? -0.12 : 0.05, 'f.smile': t > 1.5 ? 1 : 0, 'f.mouth': 0.7 }; } },
  翻跟斗: { d: 2.2, f: (t) => { const a = t < 0.35, q = Math.max(0, Math.min(1, (t - 0.35) / 0.95)), h = S(q * P); return { hard: { 'root.y': h * 0.85, 'root.rx': -ease(q) * TAU }, 'hips.sy': a ? -0.24 : q >= 1 && t < 1.55 ? -0.2 : 0.02, ...both(a ? -0.4 : h > 0.05 ? 0.1 : 0.8, a ? -0.3 : h * 1.1), 'legL.x': -1.1 * h, 'legR.x': -1.1 * h, 'head.x': 0.3 * h, 'f.smile': t > 1.3 ? 1 : 0, 'f.mouth': 1 }; } },
  走路: { d: 6.2, f: (t) => { const e = ease(t / 0.7) * (1 - ease((t - 5.4) / 0.8)), a = (Math.min(Math.max(t - 0.2, 0), 5.8) / 5.8) * TAU, R = 0.45, w = t * 9; return { hard: { 'root.x': S(a) * R, 'root.z': (C(a) - 1) * R * 0.9, 'root.ry': a + (P / 2) * e, 'root.y': Math.abs(S(w)) * 0.05 * e }, 'legL.x': S(w) * 0.75 * e, 'legR.x': -S(w) * 0.75 * e, 'armL.y': S(w) * 0.6 * e, 'armR.y': S(w) * 0.6 * e, 'hips.z': C(w) * 0.07 * e, 'spine.y': S(w) * 0.12 * e, 'head.z': -C(w) * 0.05 * e, 'tail1.y': S(w * 0.5) * 0.3 * e, 'tail3.y': S(w * 0.5 - 1) * 0.3 * e }; } },
  游泳: { d: 5.6, f: (t) => { const e = ease(t / 0.8) * (1 - ease((t - 4.7) / 0.9)), a = (Math.min(Math.max(t - 0.3, 0), 4.9) / 4.9) * TAU, w = t * 6.5; return { hard: { 'root.x': S(a) * 0.4, 'root.z': (C(a) - 1) * 0.7, 'root.ry': a + (P / 2) * e, 'root.rx': 1.05 * e, 'root.y': (0.42 + 0.16 * S(t * 2.2)) * e, 'root.rz': 0.22 * S(a * 2) * e }, ...both(0.1 + 0.55 * S(w * 0.5) * e, 0.5 * C(w * 0.5) * e), 'head.x': -0.75 * e, 'spine.x': S(w) * 0.1 * e, 'legL.x': (0.35 + 0.4 * S(w)) * e, 'legR.x': (0.35 - 0.4 * S(w)) * e, 'tail1.x': S(w - 0.6) * 0.45 * e, 'tail2.x': S(w - 1.4) * 0.4 * e, 'tail4.x': S(w - 2.2) * 0.4 * e, 'f.smile': 0, 'f.mouth': 0.8 }; } },
  跳舞: { d: 4.4, f: (t) => { const w = t * 7, a = S(w), b = Math.abs(C(w)); return { 'root.x': a * 0.16, 'root.y': b * 0.07, 'root.ry': a * 0.35, 'hips.z': a * 0.13, 'spine.z': -a * 0.18, 'head.z': a * 0.16, 'armL.z': -(0.3 + 0.75 * Math.max(0, -a)), 'armR.z': 0.3 + 0.75 * Math.max(0, a), 'armL.y': 0.4, 'armR.y': -0.4, 'foreL.z': -0.5 * b, 'foreR.z': 0.5 * b, 'legL.x': -0.8 * Math.max(0, a), 'legR.x': -0.8 * Math.max(0, -a), 'tail1.y': -a * 0.4, 'tail3.z': a * 0.3, 'f.smile': 1, 'f.mouth': 1 }; } },
  坐下: { d: 4.2, f: (t) => { const e = ease(t / 0.4) * (1 - ease((t - 3.5) / 0.5)), k = t * 5; return { 'root.y': -0.2 * e, 'root.rx': -0.06 * e, 'legL.x': (-1.35 + 0.22 * S(k)) * e, 'legR.x': (-1.35 - 0.22 * S(k)) * e, 'legL.y': -0.3 * e, 'legR.y': 0.3 * e, ...both(-0.35 * e, -0.2 * e), 'head.z': 0.12 * S(t * 2.2) * e, 'head.y': 0.35 * S(t * 1.1) * e, 'f.gx': S(t * 1.1) * e, 'tail1.x': 0.35 * e }; } },
  抱星星: { d: 3.6, f: (t) => { const e = ease(t / 0.4) * (1 - ease((t - 2.9) / 0.5)); return { 'armL.y': 0.95 * e, 'armR.y': -0.95 * e, 'armL.z': 0.02, 'armR.z': -0.02, 'foreL.y': 1.0 * e, 'foreR.y': -1.0 * e, 'head.x': 0.24 * e, 'head.z': 0.09 * S(t * 2) * e, 'spine.z': 0.05 * S(t * 2) * e, 'hips.sy': -0.05 * e, 'f.blink': t > 0.8 && t < 2.6 ? 1 : 0, 'f.gy': -0.8 * e, 'f.blush': e, 'f.glow': 0.9 * e }; } },
  鞠躬: { d: 2.4, f: (t) => { const e = ease(t / 0.45) * (1 - ease((t - 1.5) / 0.5)); return { 'hips.x': 0.35 * e, 'spine.x': 0.45 * e, 'head.x': 0.2 * e, 'legL.x': -0.35 * e, 'legR.x': -0.35 * e, 'armR.y': -1.1 * e, 'foreR.y': -0.8 * e, 'armL.z': -0.4 * e, 'tail1.x': -0.4 * e, 'f.blink': e > 0.6 ? 1 : 0, 'f.smile': t > 1.7 ? 1 : 0 }; } },
};
export function actor(sh) {
  const v = {}, d = {}, hard = {}; let act = null, at = 0, t = 0, wait = 1.5, last = '', want = 0; const names = Object.keys(ACTS), prev = { x: 0, y: 0, ry: 0 };
  Object.keys(sh.b).forEach((b) => ['x', 'y', 'z'].forEach((a) => { v[`${b}.${a}`] = 0; }));
  ['hips.sy', 'root.x', 'root.y', 'root.z', 'root.rx', 'root.ry', 'root.rz', 'f.blink', 'f.smile', 'f.mouth', 'f.blush', 'f.gx', 'f.gy', 'f.glow'].forEach((k) => (v[k] = 0)); Object.keys(v).forEach((k) => (d[k] = 0));
  return {
    look: [0, 0], auto: true, play(n) { act = ACTS[n] ? n : null; at = 0; }, get now() { return act; },
    step(dt) {
      t += dt; let g = {}, h = {};
      if (act) { at += dt; if (at > ACTS[act].d) { last = act; act = null; wait = 1.6 + Math.random() * 1.6; } else { g = ACTS[act].f(at); h = g.hard || {}; } }
      else if (this.auto && (wait -= dt) < 0) { const l = names.filter((n) => n !== last); this.play(l[Math.floor(Math.random() * l.length)]); }
      const br = S(t * 2), [lx, ly] = this.look, sp = Math.max(-6, Math.min(6, (h['root.ry'] || 0) - prev.ry)) / Math.max(dt, 0.008);
      const base = { 'hips.sy': br * 0.018, 'spine.x': br * 0.012, 'spine.y': S(t * 0.7) * 0.04 + lx * 0.18, 'head.y': S(t * 0.55) * 0.09 + lx * 0.5, 'head.x': S(t * 0.8) * 0.03 - ly * 0.3, 'head.z': S(t * 0.6 + 1) * 0.03, 'armL.z': 0.12 - br * 0.05, 'armR.z': -0.12 + br * 0.05, 'armL.y': 0.12, 'armR.y': -0.12, 'tail1.y': S(t * 1.5) * 0.16, 'tail2.y': S(t * 1.5 - 0.7) * 0.14, 'tail3.y': S(t * 1.5 - 1.4) * 0.14, 'tail4.z': S(t * 1.5 - 2) * 0.12, 'f.gx': lx * 1.2 + S(t * 0.55) * 0.3, 'f.gy': ly, 'f.blink': (t % 3.9) > 3.76 ? 1 : 0 };
      // 尾巴與背鰭被身體的速度拖著走
      const drag = Math.max(-1, Math.min(1, -sp * 0.05)), vy = ((h['root.y'] || 0) - prev.y) / Math.max(dt, 0.008); base['tail1.y'] += drag * 0.4; base['tail2.y'] += drag * 0.4; base['tail3.x'] = Math.max(-0.4, Math.min(0.4, vy * 0.12)); base['fin.z'] = -d['head.z'] * 0.06 + drag * 0.25; base['fin.x'] = -d['head.x'] * 0.05;
      prev.ry = h['root.ry'] || 0; prev.y = h['root.y'] || 0;
      for (let n = 0; n < 2; n++) for (const k in v) { const [k1, z] = K[k.slice(0, k.indexOf('.'))], s = dt / 2, abs = k[0] === 'f' && k[1] === '.' && g[k] != null, to = abs ? g[k] : (base[k] || 0) + (g[k] || 0); d[k] += ((to - v[k]) * k1 - d[k] * 2 * z * Math.sqrt(k1)) * s; v[k] += d[k] * s; }
      for (const n in sh.b) { const b = sh.b[n]; b.rotation.set(v[`${n}.x`], v[`${n}.y`], v[`${n}.z`]); }
      const q = v['hips.sy']; sh.b.hips.scale.set(1 - q * 0.5, 1 + q, 1 - q * 0.5); sh.b.head.scale.set(1 / (1 - q * 0.35), 1 / (1 + q * 0.6), 1 / (1 - q * 0.35)); sh.b.hips.position.y = sh.rest.hips.y + q * 0.35;
      const R = sh.root, r = (k) => v[`root.${k}`] + (h[`root.${k}`] || 0); R.rotation.set(r('rx'), r('ry'), r('rz'), 'YXZ'); const c = R.position.set(0, -0.85, 0).applyEuler(R.rotation); c.x += r('x'); c.y += r('y') + 0.85; c.z += r('z');
      const U = sh.u; U.blink.value = Math.min(1, Math.max(0, v['f.blink'])); U.smile.value = Math.min(1, Math.max(0, v['f.smile'])); U.mouth.value = Math.max(0, v['f.mouth']); U.blush.value = v['f.blush']; U.gaze.value.set(v['f.gx'], v['f.gy']); U.glowK.value = 1 + 0.12 * S(t * 2.2) + v['f.glow'];
      const up = Math.max(0, r('y')); sh.sh.position.x = r('x'); sh.sh.position.z = r('z'); sh.sh.material.opacity = Math.max(0.25, 1 - up * 0.8); sh.sh.scale.setScalar(1 + up * 0.25);
    },
  };
}
