// Fiery the fire tiger, free to do whatever he wants in a land made of candy.
// See GAME.md for the design. Distances are world units, times are seconds.
import * as art from './art.js';
import { sounds } from './sound.js';
import { createWeather } from './weather.js';

const WORLD = { w: 3200, h: 2400 };
const VIEW = 720; // world units across the short side of the screen, at normal size
const EDGE = 90;
const COLORS = ['#ff5d8f', '#ffd23f', '#4ecdc4', '#a78bfa', '#ff9f1c', '#7ad67a'];

// Being big zooms out, so Fiery can look for the wolf. Being tiny hides him from it.
const SIZES = {
  normal: { scale: 1, zoom: 1, next: 'tiny', sound: 'normal' },
  tiny: { scale: 0.42, zoom: 1.35, next: 'big', sound: 'shrink' },
  big: { scale: 2.4, zoom: 0.55, next: 'normal', sound: 'grow' },
};

const FIERY_SPEED = 340;
const WOLF_SPEED = 170;
const WOLF_SEES = 480;
const TACKLE_REACH = 80;
const TACKLE_SECONDS = 2;
const FIERY_WINS = 0.85; // "Fiery normally wins"
const WOLF_RESTS = 9; // after a tackle, before it hunts again
const HOWL_EVERY = 16;
const REGROW = 10;
const BUTTON = 62;

const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createGame({ random = Math.random } = {}) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const spot = () => ({
    x: EDGE + random() * (WORLD.w - EDGE * 2),
    y: EDGE * 2 + random() * (WORLD.h - EDGE * 3),
  });

  const fiery = {
    x: WORLD.w / 2, y: WORLD.h / 2, facing: 1, walk: 0,
    size: 'normal', scale: 1, hasPower: false, dizzy: 0, chewing: 0,
  };
  const wolf = {
    x: fiery.x + 1000, y: fiery.y - 500, facing: -1, walk: 0,
    mode: 'wander', timer: 0, goal: null, howlIn: 10, howling: 0,
  };
  const weather = createWeather(random);

  const patches = Array.from({ length: 45 }, () => ({
    ...spot(), r: 80 + random() * 170, color: pick(['#d3f7e2', '#ffe0ee', '#fff3c4']),
  }));
  const decor = Array.from({ length: 75 }, () => ({
    ...spot(), kind: pick(['lollipop', 'gumdrop', 'gumdrop', 'iceCream']),
    color: pick(COLORS), size: 0.75 + random() * 0.6, wobble: 0, shaking: 0, touching: false,
  })).filter((d) => distance(d, fiery) > 220);
  const treats = Array.from({ length: 62 }, (_, i) => ({
    ...spot(), color: pick(COLORS), kind: Math.floor(random() * 3), special: i < 7, gone: 0,
  })).filter((t) => distance(t, fiery) > 150);
  // The first candy cane is close by, so it gets found right away.
  treats.push({ x: fiery.x + 270, y: fiery.y + 40, special: true, gone: 0 });

  const sparks = [];
  const camera = { x: fiery.x, y: fiery.y, zoom: 1 };
  let width = 1;
  let height = 1;
  let time = 0;
  let target = null; // where Fiery is going
  let finger = null; // the finger that steers: always the newest one
  let touched = false;
  let usedButton = false;

  const zoomFor = (size) => (Math.min(width, height) / VIEW) * SIZES[size].zoom;
  const button = () => ({ x: width - BUTTON - 34, y: height - BUTTON - 38 });
  const toWorld = (x, y) => ({
    x: camera.x + (x - width / 2) / camera.zoom,
    // Fiery stands on his spot, so aim lower to put his middle under the finger.
    y: camera.y + (y - height / 2) / camera.zoom + 35 * SIZES[fiery.size].scale,
  });

  function sparkle(x, y, count, colors = COLORS) {
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2;
      const speed = 80 + random() * 260;
      sparks.push({
        x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 120,
        life: 0.5 + random() * 0.5, r: 8 + random() * 10, color: pick(colors),
      });
    }
  }

  function changeSize(size) {
    fiery.size = size;
    sounds[SIZES[size].sound]();
    sparkle(fiery.x, fiery.y - 40, 18, ['#fff', '#ffd23f', '#ff9f1c']);
  }

  function run(who, goal, speed, dt) {
    const d = distance(who, goal);
    const step = Math.min(speed * dt, d);
    if (d < 1) return false;
    const dx = goal.x - who.x;
    who.x = clamp(who.x + (dx / d) * step, EDGE, WORLD.w - EDGE);
    who.y = clamp(who.y + ((goal.y - who.y) / d) * step, EDGE * 2, WORLD.h - EDGE);
    if (Math.abs(dx) > 4) who.facing = Math.sign(dx);
    who.walk += dt * 13;
    return d > 12;
  }

  function updateFiery(dt) {
    fiery.scale += (SIZES[fiery.size].scale - fiery.scale) * Math.min(1, dt * 7);
    fiery.chewing = Math.max(0, fiery.chewing - dt);
    fiery.dizzy = Math.max(0, fiery.dizzy - dt);
    if (wolf.mode === 'tackle' || fiery.dizzy) return;
    if (finger) target = toWorld(finger.x, finger.y);
    if (target && !run(fiery, target, FIERY_SPEED, dt) && !finger) target = null;

    const reach = 46 + 24 * fiery.scale;
    for (const t of treats) {
      if (t.gone > 0) {
        t.gone -= dt;
      } else if (distance(t, fiery) < reach) {
        t.gone = REGROW;
        fiery.chewing = 0.6;
        sparkle(t.x, t.y - 20, 10);
        if (t.special) {
          fiery.hasPower = true;
          sounds.power();
          changeSize('tiny');
        } else {
          sounds.munch();
        }
      }
    }
    for (const d of decor) {
      const touching = distance(d, fiery) < 50 * d.size + 15 * fiery.scale;
      if (touching && !d.touching) {
        d.shaking = 0.8;
        sounds.bounce();
      }
      d.touching = touching;
    }
  }

  function endTackle() {
    const fieryWon = random() < FIERY_WINS;
    wolf.mode = 'flee';
    wolf.timer = WOLF_RESTS;
    if (fieryWon) {
      sounds.win();
      sparkle(fiery.x, fiery.y - 60, 40);
    } else {
      sounds.dizzy();
      fiery.dizzy = 1.6;
    }
    target = null;
  }

  function updateWolf(dt) {
    wolf.howling = Math.max(0, wolf.howling - dt);
    wolf.timer = Math.max(0, wolf.timer - dt);
    const far = distance(wolf, fiery);

    if (wolf.mode === 'tackle') {
      if (random() < dt * 7) sounds.bonk();
      if (wolf.timer === 0) endTackle();
      return;
    }

    wolf.howlIn -= dt;
    if (wolf.howlIn <= 0) {
      wolf.howlIn = HOWL_EVERY;
      wolf.howling = 1.3;
      sounds.howl();
      weather.change();
    }
    if (wolf.howling) return;

    if (fiery.size === 'big' && far < WOLF_SEES) {
      wolf.mode = 'flee';
      wolf.timer = Math.max(wolf.timer, 1.5);
    } else if (wolf.mode === 'flee' && wolf.timer === 0) {
      wolf.mode = 'wander';
      wolf.goal = null;
    } else if (wolf.mode !== 'flee') {
      const sees = fiery.size === 'normal' && !fiery.dizzy && far < WOLF_SEES;
      if (wolf.mode === 'chase' && !sees) wolf.goal = null;
      wolf.mode = sees ? 'chase' : 'wander';
    }

    if (wolf.mode === 'chase') {
      run(wolf, fiery, WOLF_SPEED, dt);
      if (distance(wolf, fiery) < TACKLE_REACH) {
        wolf.mode = 'tackle';
        wolf.timer = TACKLE_SECONDS;
      }
    } else if (wolf.mode === 'flee') {
      if (far < 1100) {
        const away = Math.atan2(wolf.y - fiery.y, wolf.x - fiery.x);
        run(wolf, { x: wolf.x + Math.cos(away) * 200, y: wolf.y + Math.sin(away) * 200 }, 300, dt);
      }
    } else {
      // Wander around the area Fiery is in, so they keep meeting.
      wolf.goal ??= {
        x: clamp(fiery.x + (random() - 0.5) * 1400, EDGE, WORLD.w - EDGE),
        y: clamp(fiery.y + (random() - 0.5) * 1100, EDGE * 2, WORLD.h - EDGE),
      };
      if (!run(wolf, wolf.goal, WOLF_SPEED * 0.7, dt)) wolf.goal = null;
    }
  }

  function updateCamera(dt) {
    const ease = Math.min(1, dt * 4);
    camera.zoom += (zoomFor(fiery.size) - camera.zoom) * ease;
    camera.x += (fiery.x - camera.x) * ease;
    camera.y += (fiery.y - 40 * fiery.scale - camera.y) * ease;
    holdCamera();
  }

  function holdCamera() {
    const fit = (at, half, full) => (half * 2 >= full ? full / 2 : clamp(at, half, full - half));
    camera.x = fit(camera.x, width / 2 / camera.zoom, WORLD.w);
    camera.y = fit(camera.y, height / 2 / camera.zoom, WORLD.h);
  }

  function drawWorld(ctx) {
    art.drawGround(ctx, WORLD, patches);
    const margin = 260;
    const halfW = width / 2 / camera.zoom + margin;
    const halfH = height / 2 / camera.zoom + margin;
    const things = [];
    const add = (thing, scale, shadow, paint, facing = 1) => {
      if (Math.abs(thing.x - camera.x) > halfW || Math.abs(thing.y - camera.y) > halfH) return;
      things.push({ y: thing.y, x: thing.x, scale, shadow, paint, facing });
    };
    for (const d of decor) add(d, 1, 38 * d.size, () => art.drawDecor(ctx, d));
    for (const t of treats) {
      if (t.gone > 0) continue;
      add(t, 1, 18, () => (t.special ? art.drawCane(ctx, time) : art.drawTreat(ctx, t)));
    }
    if (wolf.mode === 'tackle') {
      add({ x: (fiery.x + wolf.x) / 2, y: Math.max(fiery.y, wolf.y) }, 1, 90,
        () => art.drawTackle(ctx, time));
    } else {
      add(wolf, 1, 44, () => art.drawWolf(ctx, {
        walk: wolf.walk, time, howling: wolf.howling > 0, scared: wolf.mode === 'flee',
      }), wolf.facing);
      add(fiery, fiery.scale, 42, () => art.drawFiery(ctx, {
        walk: fiery.walk, time, dizzy: fiery.dizzy > 0, chewing: fiery.chewing > 0,
      }), fiery.facing);
    }
    things.sort((a, b) => a.y - b.y);
    for (const t of things) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(t.scale * t.facing, t.scale);
      art.drawShadow(ctx, t.shadow);
      t.paint();
      ctx.restore();
    }
    if (fiery.dizzy) {
      for (let i = 0; i < 4; i++) {
        const a = time * 5 + (i * Math.PI) / 2;
        art.drawStar(ctx, fiery.x + 34 * fiery.facing + Math.cos(a) * 50,
          fiery.y - 125 + Math.sin(a) * 14, 12, '#ffd23f');
      }
    }
    for (const s of sparks) art.drawStar(ctx, s.x, s.y, s.r * Math.min(1, s.life * 2), s.color);
    if (!touched) drawHint(ctx);
  }

  // Before the first touch: rings that say "touch here".
  function drawHint(ctx) {
    const cane = treats[treats.length - 1];
    ctx.lineWidth = 8;
    for (const start of [0, 0.5]) {
      const grow = (time * 0.8 + start) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${1 - grow})`;
      ctx.beginPath();
      ctx.arc(cane.x, cane.y - 38, 45 + grow * 60, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // The size button shows Fiery the way he will look next.
  function drawButton(ctx) {
    const { x, y } = button();
    ctx.save();
    ctx.translate(x, y);
    if (!usedButton) ctx.scale(1 + Math.sin(time * 5) * 0.07, 1 + Math.sin(time * 5) * 0.07);
    ctx.fillStyle = '#e8264f';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, BUTTON, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const scale = { tiny: 0.32, normal: 0.6, big: 0.92 }[SIZES[fiery.size].next];
    ctx.scale(scale, scale);
    ctx.translate(-4, 52);
    art.drawFiery(ctx, { time });
    ctx.restore();
  }

  return {
    // For tests.
    state: { fiery, wolf, treats, weather, WORLD, button },

    resize(w, h) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      camera.zoom = zoomFor(fiery.size);
      holdCamera();
    },
    touch(x, y, id) {
      touched = true;
      const b = button();
      if (fiery.hasPower && Math.hypot(x - b.x, y - b.y) < BUTTON + 14) {
        usedButton = true;
        if (wolf.mode !== 'tackle') changeSize(SIZES[fiery.size].next);
        return;
      }
      finger = { x, y, id };
    },
    move(x, y, id) {
      if (finger?.id === id) finger = { x, y, id };
    },
    release(id) {
      if (finger?.id !== id) return;
      target = toWorld(finger.x, finger.y);
      finger = null;
    },
    update(dt) {
      time += dt;
      updateFiery(dt);
      updateWolf(dt);
      updateCamera(dt);
      weather.update(dt, width, height);
      for (const d of decor) {
        d.shaking = Math.max(0, d.shaking - dt);
        d.wobble = Math.sin(d.shaking * 28) * d.shaking * 0.22;
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 420 * dt;
        s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
    },
    draw(ctx) {
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);
      drawWorld(ctx);
      ctx.restore();
      weather.draw(ctx, width, height);
      if (fiery.hasPower) drawButton(ctx);
    },
  };
}
