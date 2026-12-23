import Shark from './shark.js'; import { ACTS, actor } from './acts.js';
const $ = (q) => document.querySelector(q), cv = $('#c');
let s; try { s = new Shark(cv); } catch (e) { $('#no').hidden = false; throw e; }
const a = actor(s), fit = () => s.size(cv.clientWidth, cv.clientHeight); fit(); addEventListener('resize', fit);
let yaw = 0, vyaw = 0, pitch = 0.09, y = 0.95, down = null, moved = 0, idle = 0;
$('#acts').innerHTML = Object.keys(ACTS).map((n) => `<button>${n}</button>`).join('');
$('#acts').addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') a.play(e.target.textContent); });
cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); down = [e.clientX, e.clientY]; moved = 0; });
cv.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - down[0], dy = e.clientY - down[1]; moved += Math.abs(dx) + Math.abs(dy); yaw -= dx * 0.011; vyaw = -dx * 0.011; pitch = Math.max(-0.12, Math.min(0.7, pitch + dy * 0.005)); down = [e.clientX, e.clientY]; idle = 0; });
const up = () => { if (down && moved < 8) a.play(['揮手', '跳', '跳舞'][Math.floor(Math.random() * 3)]); down = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => (down = null));
$('#front').onclick = () => { idle = 99; };
let last = performance.now();
function draw(now) {
  const dt = Math.min(0.034, (now - last) / 1000); last = now; if (!down) { yaw += vyaw; vyaw *= 0.92; idle += dt; }
  yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); if (idle > 6) { yaw *= Math.exp(-dt * 2.5); pitch += (0.09 - pitch) * (1 - Math.exp(-dt * 2.5)); }
  a.look = [Math.max(-1, Math.min(1, yaw * 1.2)) * (Math.abs(yaw) < 1.6 ? 1 : 0), 0]; a.step(dt); y += ((0.95 + Math.max(0, s.root.position.y) * 0.25) - y) * (1 - Math.exp(-dt * 6));
  s.view(yaw, pitch, Math.max(7.6, 5.4 / s.cam.aspect), y); s.render(dt); document.querySelectorAll('#acts button').forEach((b) => b.classList.toggle('on', b.textContent === a.now));
  if (!window.__manual) requestAnimationFrame(draw);
}
window.__s = s; window.__a = a; window.__draw = draw; requestAnimationFrame(draw);
