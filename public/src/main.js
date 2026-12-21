// Runs the screen, the clock and the fingers. The game itself is a "scene":
//   { resize(w, h), touch(x, y, id), move(x, y, id), release(id), update(dt), draw(ctx) }
// Positions are in CSS pixels; `id` tells fingers apart.
import { unlockSound } from './sound.js';
import { createGame } from './game.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scene = createGame();

function resize() {
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  scene.resize(w, h);
}
new ResizeObserver(resize).observe(canvas);
resize();

canvas.addEventListener('pointerdown', (e) => {
  unlockSound();
  scene.touch(e.clientX, e.clientY, e.pointerId);
});
canvas.addEventListener('pointermove', (e) => scene.move(e.clientX, e.clientY, e.pointerId));
for (const type of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (e) => {
    unlockSound(); // iPad only allows sound to start when a finger lifts
    scene.release(e.pointerId);
  });
}
for (const type of ['contextmenu', 'gesturestart', 'dblclick']) {
  document.addEventListener(type, (e) => e.preventDefault());
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05); // no big jump after a pause
  last = now;
  scene.update(dt);
  scene.draw(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('No offline mode:', err));
}
