// Pictures, drawn in code. Everything stands on (0, 0) and faces right.
const TAU = Math.PI * 2;
const INK = '#4a2545';

function blob(ctx, x, y, rx, ry, color, angle = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.fill();
}

function line(ctx, points, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.stroke();
}

function shape(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.fill();
}

function legs(ctx, walk, color, spread) {
  [-1, -0.55, 0.55, 1].forEach((side, i) => {
    const step = Math.sin(walk + (i % 2) * Math.PI) * 9;
    line(ctx, [[side * spread, -24], [side * spread + step, -6]], 14, color);
  });
}

function eyes(ctx, x, y, gap, dizzy) {
  for (const ex of [x - gap, x + gap]) {
    if (dizzy) {
      line(ctx, [[ex - 5, y - 5], [ex + 5, y + 5]], 3, INK);
      line(ctx, [[ex + 5, y - 5], [ex - 5, y + 5]], 3, INK);
    } else {
      blob(ctx, ex, y, 6, 8, INK);
      blob(ctx, ex + 2, y - 3, 2.2, 2.6, '#fff');
    }
  }
}

export function drawShadow(ctx, r) {
  blob(ctx, 0, 0, r, r * 0.28, 'rgba(74,37,69,0.18)');
}

function flameMane(ctx, x, y, time) {
  for (const [radius, color] of [[47, '#ff3d2e'], [39, '#ffb01f']]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 22; i++) {
      const flicker = i % 2 ? 0.78 : 1 + Math.sin(time * 9 + i * 1.7) * 0.1;
      const a = (i / 22) * TAU;
      ctx.lineTo(x + Math.cos(a) * radius * flicker, y + Math.sin(a) * radius * flicker);
    }
    ctx.fill();
  }
}

export function drawFiery(ctx, {
  walk = 0, time = 0, dizzy = false, chewing = false, breathing = false, crowned = false,
}) {
  const bob = Math.abs(Math.sin(walk)) * 4;
  legs(ctx, walk, '#f0762b', 26);
  ctx.save();
  ctx.translate(0, -bob);
  const sway = Math.sin(time * 4) * 8;
  line(ctx, [[-34, -40], [-54, -50], [-62, -70 + sway]], 12, '#f0762b');
  line(ctx, [[-60, -62 + sway * 0.7], [-62, -70 + sway]], 12, '#8f1d2c');
  blob(ctx, 0, -38, 40, 25, '#ff8a3d');
  blob(ctx, 4, -26, 27, 11, '#ffe6c2');
  for (const x of [-24, -9, 6]) line(ctx, [[x, -60], [x + 3, -45]], 6, '#8f1d2c');
  flameMane(ctx, 34, -66, time);
  for (const x of [14, 54]) {
    blob(ctx, x, -91, 10, 11, '#ff8a3d');
    blob(ctx, x, -90, 5, 6, '#8f1d2c');
  }
  blob(ctx, 34, -66, 31, 28, '#ff8a3d');
  for (const x of [26, 34, 42]) line(ctx, [[x, -91], [34 + (x - 34) * 0.7, -82]], 4, '#8f1d2c');
  blob(ctx, 36, -55, 17, 12, '#ffe6c2');
  eyes(ctx, 35, -70, 13, dizzy);
  shape(ctx, [[31, -62], [41, -62], [36, -56]], INK);
  if (crowned) drawCrown(ctx, 34, -92, 1);
  if (breathing) blob(ctx, 38, -49, 9, 8, '#8f1d2c');
  else if (chewing) blob(ctx, 36, -49, 7, 4 + Math.sin(time * 25) * 3, '#8f1d2c');
  else line(ctx, [[29, -52], [33, -49], [36, -52], [39, -49], [43, -52]], 2.5, INK);
  ctx.restore();
}

export function drawCrown(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  shape(ctx, [[-22, 0], [-26, -28], [-11, -14], [0, -34], [11, -14], [26, -28], [22, 0]], '#ffcf24');
  for (const [px, py, color] of [[-26, -28, '#ff5d8f'], [0, -34, '#4ecdc4'], [26, -28, '#a78bfa']]) {
    blob(ctx, px, py, 5, 5, color);
  }
  ctx.restore();
}

// The picture on the fire button.
export function drawFireIcon(ctx) {
  for (const [size, color] of [[1, '#ff5a2e'], [0.68, '#ffb01f'], [0.36, '#fff3a8']]) {
    const s = size * 40;
    const floor = 38 - (1 - size) * 8;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(s * 0.1, floor - s * 2);
    ctx.bezierCurveTo(s * 0.2, floor - s * 1.4, s, floor - s * 1.2, s * 0.85, floor - s * 0.5);
    ctx.bezierCurveTo(s * 0.7, floor + s * 0.1, -s * 0.7, floor + s * 0.1, -s * 0.85, floor - s * 0.5);
    ctx.bezierCurveTo(-s * 0.95, floor - s, -s * 0.6, floor - s * 1.1, -s * 0.5, floor - s * 1.5);
    ctx.bezierCurveTo(-s * 0.2, floor - s * 1.2, s * 0.05, floor - s * 1.5, s * 0.1, floor - s * 2);
    ctx.fill();
  }
}

// One puff of fire: `age` goes from 0 (just breathed) to 1 (gone).
export function drawFlame(ctx, { x, y, r }, age) {
  const size = r * (0.5 + age * 0.9) * (1 - age ** 4);
  ctx.globalAlpha = 1 - age * 0.6;
  blob(ctx, x, y, size, size, age < 0.35 ? '#ffb01f' : '#ff5a2e');
  blob(ctx, x, y, size * 0.55, size * 0.55, age < 0.35 ? '#fff3a8' : '#ffb01f');
  ctx.globalAlpha = 1;
}

// The wolf's attack: a little ball of stormy weather, centered on (x, y).
export function drawStorm(ctx, x, y, size, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.rotate(time * 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    blob(ctx, Math.cos(a) * 20, Math.sin(a) * 20, 15, 15, i % 2 ? '#7f8fe0' : '#a3b1f5');
  }
  blob(ctx, 0, 0, 22, 22, '#6474cf');
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let a = 0; a < 9; a += 0.3) ctx.lineTo(Math.cos(a) * a * 2.2, Math.sin(a) * a * 2.2);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    blob(ctx, Math.cos(a) * 42, Math.sin(a) * 42, 4, 4, '#fff');
  }
  ctx.restore();
}

// The candy to rescue, centered on (x, y).
export function drawPrize(ctx, x, y, r) {
  ['#ff5d8f', '#ff9f1c', '#ffd23f', '#7ad67a', '#4ecdc4', '#a78bfa'].forEach((color, i) => {
    blob(ctx, x, y, r * (1 - i * 0.15), r * (1 - i * 0.15), color);
  });
  blob(ctx, x - r * 0.4, y - r * 0.45, r * 0.17, r * 0.12, '#fff', -0.6);
}

// `melted` goes from 0 (frozen solid) to 1 (free).
export function drawIce(ctx, melted, time) {
  const w = 54 - melted * 20;
  const h = 112 - melted * 45;
  if (melted) blob(ctx, 0, 0, 45 + melted * 35, 12 + melted * 6, '#9fdcff');
  drawPrize(ctx, 0, -48, 27);
  shape(ctx, [[-w, 0], [-w * 0.92, -h * 0.8], [-w * 0.5, -h], [w * 0.6, -h * 0.95], [w, -h * 0.7],
    [w * 0.95, 0]], 'rgba(120,205,255,0.55)');
  line(ctx, [[-w * 0.65, -h * 0.35], [-w * 0.6, -h * 0.72]], 6, 'rgba(255,255,255,0.9)');
  line(ctx, [[w * 0.5, -h * 0.8], [w * 0.7, -h * 0.65]], 5, 'rgba(255,255,255,0.9)');
  if (melted) {
    for (const x of [-30, 5, 32]) {
      const drop = (time * 1.5 + x * 0.13 + 9) % 1;
      blob(ctx, x, -h * 0.7 * (1 - drop), 4, 6, '#d8f2ff');
    }
  }
}

export function drawWolf(ctx, { walk = 0, time = 0, howling = false, scared = false }) {
  const puff = (x, y, r, color) => blob(ctx, x, y + Math.sin(time * 3 + x) * 1.5, r, r, color);
  legs(ctx, walk, '#b493e6', 27);
  // The tail is a stick, because this wolf is made of cotton candy.
  line(ctx, [[-34, -44], [-70, -62]], 7, '#fff6e3');
  puff(-62, -60, 16, '#9fdcff');
  puff(-72, -68, 12, '#ffb3dc');
  for (const [x, y, r, c] of [
    [-28, -42, 22, '#9fdcff'], [-8, -52, 24, '#ffb3dc'], [14, -44, 24, '#ff9dd2'],
    [-12, -34, 22, '#ffc9e8'], [10, -32, 19, '#b8e6ff'],
  ]) puff(x, y, r, c);
  ctx.save();
  ctx.translate(32, -66);
  if (howling) ctx.rotate(-0.7);
  for (const x of [-15, 11]) {
    shape(ctx, [[x - 11, -14], [x, -44], [x + 11, -14]], '#ff9dd2');
    shape(ctx, [[x - 5, -18], [x, -34], [x + 5, -18]], '#b493e6');
  }
  puff(-16, 4, 17, '#9fdcff');
  puff(0, -4, 25, '#ffb3dc');
  blob(ctx, 20, 6, 18, 11, '#ffd9ee');
  blob(ctx, 36, 1, 6, 5, INK);
  eyes(ctx, 4, -8, 9, false);
  if (howling || scared) blob(ctx, 22, 13, 7, 6, INK);
  else {
    line(ctx, [[12, 12], [24, 14], [32, 10]], 2.5, INK);
    line(ctx, [[-10, -20], [-1, -17]], 3.5, INK);
    line(ctx, [[17, -20], [9, -17]], 3.5, INK);
  }
  ctx.restore();
}

export function drawCane(ctx, time) {
  ctx.save();
  ctx.translate(0, -8 + Math.sin(time * 3) * 5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + time;
    blob(ctx, 6 + Math.cos(a) * 46, -38 + Math.sin(a) * 46, 4, 4, '#fff3a8');
  }
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(-6, -50);
    ctx.arc(9, -50, 15, Math.PI, TAU);
    ctx.lineTo(24, -44);
    ctx.stroke();
  };
  ctx.lineCap = 'round';
  ctx.lineWidth = 15;
  ctx.strokeStyle = '#fff';
  path();
  ctx.lineCap = 'butt';
  ctx.setLineDash([10, 10]);
  ctx.strokeStyle = '#e8264f';
  path();
  ctx.setLineDash([]);
  ctx.restore();
}

export function drawTreat(ctx, { color, kind }) {
  if (kind === 0) { // wrapped candy
    shape(ctx, [[-28, -26], [-28, -4], [28, -26], [28, -4]], '#fff');
    blob(ctx, 0, -15, 16, 14, color);
    line(ctx, [[-5, -24], [5, -6]], 4, 'rgba(255,255,255,0.7)');
  } else if (kind === 1) { // cupcake
    shape(ctx, [[-16, -20], [16, -20], [11, 0], [-11, 0]], '#c98a4b');
    blob(ctx, 0, -24, 19, 11, color);
    blob(ctx, 0, -33, 11, 8, color);
    blob(ctx, 0, -42, 5, 5, '#e8264f');
  } else { // jelly bean
    blob(ctx, 0, -12, 19, 12, color, -0.3);
    blob(ctx, -6, -17, 5, 3, 'rgba(255,255,255,0.7)', -0.3);
  }
}

export function drawDecor(ctx, { kind, color, size, wobble, eaten }) {
  ctx.save();
  ctx.scale(size * (1 + wobble), size * (1 - wobble));
  if (kind === 'lollipop') {
    line(ctx, [[0, 0], [0, -120]], 11, '#fff');
    blob(ctx, 0, -150, 50, 50, color);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    for (let a = 0; a < 15; a += 0.3) {
      ctx.lineTo(Math.cos(a) * a * 2.8, -150 + Math.sin(a) * a * 2.8);
    }
    ctx.stroke();
  } else if (kind === 'gumdrop') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-45, 0);
    ctx.bezierCurveTo(-42, -100, 42, -100, 45, 0);
    ctx.fill();
    for (const [x, y] of [[-20, -25], [5, -50], [22, -20], [-5, -15]]) {
      blob(ctx, x, y, 3, 3, 'rgba(255,255,255,0.8)');
    }
  } else { // ice cream tree
    shape(ctx, [[-32, -85], [32, -85], [0, 0]], '#e0a45c');
    line(ctx, [[-20, -82], [7, -18]], 3, '#b97b38');
    line(ctx, [[20, -82], [-7, -18]], 3, '#b97b38');
    if (eaten <= 0) {
      blob(ctx, -17, -98, 28, 26, '#fffaf0');
      blob(ctx, 17, -98, 28, 26, color);
      blob(ctx, 0, -128, 28, 26, '#ffc2d9');
      blob(ctx, 0, -157, 8, 8, '#e8264f');
    }
  }
  ctx.restore();
}

export function drawGround(ctx, world, patches) {
  ctx.fillStyle = '#bff0d4';
  ctx.fillRect(0, 0, world.w, world.h);
  for (const p of patches) blob(ctx, p.x, p.y, p.r, p.r * 0.45, p.color);
  // A chocolate river with a caramel edge.
  for (const [width, color] of [[150, '#e8b36a'], [118, '#7a4526'], [40, '#935a36']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(-100, world.h * 0.72);
    ctx.bezierCurveTo(world.w * 0.3, world.h * 0.5, world.w * 0.55, world.h * 1.05,
      world.w + 100, world.h * 0.68);
    ctx.stroke();
  }
}

// The tackle: a rolling cartoon dust cloud, with heads and paws popping out.
export function drawTackle(ctx, time) {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + time * 5;
    blob(ctx, Math.cos(a) * 62, -58 + Math.sin(a) * 42, 34, 32, i % 2 ? '#fff' : '#ffe3f3');
  }
  blob(ctx, 0, -58, 60, 46, '#fff');
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU - time * 7;
    const x = Math.cos(a) * 92;
    const y = -58 + Math.sin(a) * 66;
    blob(ctx, x, y, 13, 11, i % 2 ? '#ff8a3d' : '#ff9dd2');
    drawStar(ctx, Math.cos(a + 0.8) * 100, -58 + Math.sin(a + 0.8) * 76, 14, '#ffd23f');
  }
}

export function drawStar(ctx, x, y, r, color) {
  const points = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - Math.PI / 2;
    const d = i % 2 ? r * 0.5 : r;
    points.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
  }
  shape(ctx, points, color);
}
