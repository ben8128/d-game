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
const THROW_EVERY = 4; // storm balls, while the wolf is chasing
const THROW_WARNING = 0.8; // the ball grows over his head first, so there is time to run
const THROW_FROM = 170; // closer than this, he tackles instead
const STORM_SPEED = 270; // slower than Fiery, so he can get away
const SHIELD_SECONDS = 3; // after a hit, before another ball can hit
const REGROW = 10;
const INVISIBLE_SECONDS = 10; // after eating ice cream; the wolf can't see him
const BUTTON = 62;

// How to win: melt the ice with fire and collect every rainbow candy inside.
const MELT_SECONDS = 1;
const SINGE_SECONDS = 0.3; // how much fire makes the wolf run away
const PUFF = 0.6; // the shortest breath of fire, for a quick tap
const FLAME_SPEED = 560;
const PARTY_SECONDS = 7;
const PRIZES = [[0.4, 0.51], [0.13, 0.22], [0.84, 0.2], [0.17, 0.85], [0.85, 0.86]];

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
    fire: 0, crowned: false, invisible: 0, shield: 0,
  };
  const wolf = {
    x: fiery.x + 1000, y: fiery.y - 500, facing: -1, walk: 0,
    mode: 'wander', timer: 0, goal: null, howlIn: 10, howling: 0, heat: 0,
    throwIn: 1.5, charging: 0,
  };
  const weather = createWeather(random);

  const prizes = PRIZES.map(([x, y]) => ({
    x: x * WORLD.w + (random() - 0.5) * 80, y: y * WORLD.h, melted: 0, got: false,
  }));
  const nearPrize = (thing, gap) => prizes.some((p) => distance(p, thing) < gap);

  const patches = Array.from({ length: 45 }, () => ({
    ...spot(), r: 80 + random() * 170, color: pick(['#d3f7e2', '#ffe0ee', '#fff3c4']),
  }));
  const decor = Array.from({ length: 75 }, () => ({
    ...spot(), kind: pick(['lollipop', 'gumdrop', 'gumdrop', 'iceCream']),
    color: pick(COLORS), size: 0.75 + random() * 0.6, wobble: 0, shaking: 0, touching: false, eaten: 0,
  })).filter((d) => distance(d, fiery) > 220 && !nearPrize(d, 230));
  // One ice cream is always close to the start.
  decor.push({
    x: fiery.x + 60, y: fiery.y - 190, kind: 'iceCream', color: '#4ecdc4',
    size: 1, wobble: 0, shaking: 0, touching: false, eaten: 0,
  });
  const treats = Array.from({ length: 62 }, (_, i) => ({
    ...spot(), color: pick(COLORS), kind: Math.floor(random() * 3), special: i < 7, gone: 0,
  })).filter((t) => distance(t, fiery) > 150 && !nearPrize(t, 110));
  // The first candy cane is close by, so it gets found right away.
  treats.push({ x: fiery.x + 270, y: fiery.y + 40, special: true, gone: 0 });

  const sparks = [];
  const flames = [];
  const storms = [];
  const camera = { x: fiery.x, y: fiery.y, zoom: 1 };
  let width = 1;
  let height = 1;
  let time = 0;
  let target = null; // where Fiery is going
  let finger = null; // the finger that steers: always the newest one
  let fireFinger = null; // the finger holding the fire button
  let nextWhoosh = 0;
  let party = 0;
  let touched = false;
  let usedFire = false;
  let usedButton = false;

  const zoomFor = (size) => (Math.min(width, height) / VIEW) * SIZES[size].zoom;
  const fireButton = () => ({ x: width - BUTTON - 34, y: height - BUTTON - 38 });
  const button = () => ({ x: fireButton().x, y: fireButton().y - 160 });
  const againButton = () => ({ x: BUTTON + 34, y: height - BUTTON - 38 });
  const pressed = (b, x, y) => Math.hypot(x - b.x, y - b.y) < BUTTON + 14;
  const won = () => prizes.every((p) => p.got);
  const reachOfFire = () => 120 + 130 * fiery.scale;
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
    fiery.shield = Math.max(0, fiery.shield - dt);
    if (fiery.invisible) {
      fiery.invisible = Math.max(0, fiery.invisible - dt);
      if (!fiery.invisible) sounds.appear();
    }
    if (wolf.mode === 'tackle' || fiery.dizzy) {
      fiery.fire = 0;
      return;
    }
    if (finger) target = toWorld(finger.x, finger.y);
    if (target && !run(fiery, target, FIERY_SPEED, dt) && !finger) target = null;

    breatheFire(dt);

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
    for (const p of prizes) {
      if (p.got || p.melted < 1 || distance(p, fiery) > reach) continue;
      p.got = true;
      fiery.chewing = 0.6;
      sparkle(p.x, p.y - 40, 30);
      if (won()) {
        party = PARTY_SECONDS;
        fiery.crowned = true;
        sounds.party();
      } else {
        sounds.prize();
      }
    }
    for (const d of decor) {
      const iceCream = d.kind === 'iceCream';
      // Ice cream has a long reach, so touching the scoops at the top works.
      const touching = distance(d, fiery) < (iceCream ? 95 : 50) * d.size + 15 * fiery.scale;
      if (iceCream && touching && !d.touching && d.eaten <= 0) {
        d.eaten = REGROW;
        fiery.chewing = 0.6;
        fiery.invisible = INVISIBLE_SECONDS;
        sounds.vanish();
        sparkle(d.x, d.y - 110 * d.size, 25, ['#fff', '#ffc2d9', '#c9f2df']);
      }
      if (touching && !d.touching) {
        d.shaking = 0.8;
        sounds.bounce();
      }
      d.touching = touching;
    }
  }

  // Fire aims itself at the closest ice, storm ball or wolf, so little fingers needn't.
  function fireTarget() {
    const all = [...prizes.filter((p) => p.melted < 1), ...storms];
    if (wolf.mode !== 'flee') all.push(wolf);
    return all
      .filter((t) => distance(t, fiery) < reachOfFire())
      .sort((a, b) => distance(a, fiery) - distance(b, fiery))[0];
  }

  function breatheFire(dt) {
    fiery.fire = Math.max(fireFinger === null ? 0 : 0.1, fiery.fire - dt);
    if (!fiery.fire) return;
    const aim = fireTarget();
    if (aim) fiery.facing = Math.sign(aim.x - fiery.x) || 1;
    const mouth = {
      x: fiery.x + 38 * fiery.scale * fiery.facing, y: fiery.y - 49 * fiery.scale,
    };
    const angle = aim
      ? Math.atan2(aim.y - 45 - mouth.y, aim.x - mouth.x)
      : (fiery.facing > 0 ? 0 : Math.PI);
    const a = angle + (random() - 0.5) * 0.4;
    flames.push({
      ...mouth, vx: Math.cos(a) * FLAME_SPEED, vy: Math.sin(a) * FLAME_SPEED,
      age: 0, life: reachOfFire() / FLAME_SPEED, r: 14 + 12 * fiery.scale,
    });
    nextWhoosh -= dt;
    if (nextWhoosh <= 0) {
      nextWhoosh = 0.3;
      sounds.fire();
    }
    if (aim === wolf) {
      wolf.heat += dt;
      if (wolf.heat > SINGE_SECONDS) {
        wolf.mode = 'flee';
        wolf.timer = WOLF_RESTS;
        sounds.shrink();
        sparkle(wolf.x, wolf.y - 50, 25, ['#ffb3dc', '#9fdcff', '#fff']);
      }
    } else if (prizes.includes(aim)) {
      aim.melted = Math.min(1, aim.melted + dt / MELT_SECONDS);
      if (aim.melted === 1) {
        sounds.melt();
        sparkle(aim.x, aim.y - 50, 25, ['#d8f2ff', '#9fdcff', '#fff']);
      }
    }
  }

  function playAgain() {
    for (const p of prizes) Object.assign(p, { melted: 0, got: false });
    fiery.crowned = false;
    party = 0;
    sounds.power();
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

  function updateStorms(dt) {
    for (let i = storms.length - 1; i >= 0; i--) {
      const s = storms[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      const burned = flames.some((f) => Math.hypot(f.x - s.x, f.y - (s.y - 45)) < 45);
      const hit = !burned && wolf.mode !== 'tackle' && !fiery.shield && !fiery.invisible
        && distance(s, fiery) < 38 + 14 * fiery.scale;
      if (burned) sounds.fizzle();
      if (hit) {
        fiery.dizzy = 1.2;
        fiery.shield = SHIELD_SECONDS;
        target = null;
        sounds.dizzy();
      }
      if (burned || hit || s.life <= 0) {
        sparkle(s.x, s.y - 45, 16, ['#fff', '#a3b1f5', '#d8f2ff']);
        storms.splice(i, 1);
      }
    }
  }

  // True while he is busy getting a storm ball ready.
  function throwStorm(dt, far) {
    if (wolf.charging) {
      wolf.charging = Math.max(0, wolf.charging - dt);
      if (wolf.charging) return true;
      const x = wolf.x + 30 * wolf.facing;
      const angle = Math.atan2(fiery.y - wolf.y, fiery.x - x);
      storms.push({
        x, y: wolf.y, life: 2.5,
        vx: Math.cos(angle) * STORM_SPEED, vy: Math.sin(angle) * STORM_SPEED,
      });
      wolf.throwIn = THROW_EVERY;
      sounds.throw();
      return false;
    }
    wolf.throwIn -= dt;
    if (wolf.throwIn > 0 || far < THROW_FROM) return false;
    wolf.charging = THROW_WARNING;
    wolf.facing = Math.sign(fiery.x - wolf.x) || 1;
    sounds.charge();
    return true;
  }

  function updateWolf(dt) {
    if (wolf.mode === 'flee') wolf.heat = 0;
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
      const sees = fiery.size === 'normal' && !fiery.dizzy && !fiery.invisible && far < WOLF_SEES;
      if (wolf.mode === 'chase' && !sees) wolf.goal = null;
      wolf.mode = sees ? 'chase' : 'wander';
    }

    if (wolf.mode !== 'chase') wolf.charging = 0;
    if (wolf.mode === 'chase') {
      if (!throwStorm(dt, far)) run(wolf, fiery, WOLF_SPEED, dt);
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
    for (const p of prizes) {
      if (p.got) continue;
      add(p, 1, 40, () => (p.melted < 1
        ? art.drawIce(ctx, p.melted, time)
        : art.drawPrize(ctx, 0, -42 + Math.sin(time * 4) * 7, 30)));
    }
    if (wolf.mode === 'tackle') {
      add({ x: (fiery.x + wolf.x) / 2, y: Math.max(fiery.y, wolf.y) }, 1, 90,
        () => art.drawTackle(ctx, time));
    } else {
      add(wolf, 1, 44, () => art.drawWolf(ctx, {
        walk: wolf.walk, time, howling: wolf.howling > 0 || wolf.charging > 0,
        scared: wolf.mode === 'flee',
      }), wolf.facing);
      const seeThrough = fiery.invisible > 0;
      add(fiery, fiery.scale, seeThrough ? 0 : 42, () => {
        // Just visible enough to steer; he flickers when it is about to end.
        const ending = fiery.invisible < 2 && Math.sin(time * 18) > 0;
        if (seeThrough) ctx.globalAlpha = ending ? 0.6 : 0.25;
        art.drawFiery(ctx, {
          walk: fiery.walk, time, dizzy: fiery.dizzy > 0, chewing: fiery.chewing > 0,
          breathing: fiery.fire > 0, crowned: fiery.crowned,
        });
      }, fiery.facing);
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
    for (const s of storms) art.drawStorm(ctx, s.x, s.y - 45, 1, time);
    if (wolf.charging) {
      const grown = 1 - wolf.charging / THROW_WARNING;
      art.drawStorm(ctx, wolf.x + 25 * wolf.facing, wolf.y - 165, 0.2 + grown * 0.8, time);
    }
    for (const f of flames) art.drawFlame(ctx, f, f.age / f.life);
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

  function drawButton(ctx, { x, y }, color, pulse, paint) {
    ctx.save();
    ctx.translate(x, y);
    if (pulse) ctx.scale(1 + Math.sin(time * 6) * 0.08, 1 + Math.sin(time * 6) * 0.08);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, BUTTON, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    paint();
    ctx.restore();
  }

  function drawButtons(ctx) {
    // Fire throbs until it has been tried, and whenever there is ice to melt.
    const icy = prizes.includes(fireTarget());
    drawButton(ctx, fireButton(), '#5b2a86', !usedFire || icy, () => art.drawFireIcon(ctx));
    if (fiery.hasPower) {
      drawButton(ctx, button(), '#e8264f', !usedButton, () => {
        // Shows Fiery the way he will look next.
        const scale = { tiny: 0.32, normal: 0.6, big: 0.92 }[SIZES[fiery.size].next];
        ctx.scale(scale, scale);
        ctx.translate(-4, 52);
        art.drawFiery(ctx, { time });
      });
    }
    if (won()) {
      drawButton(ctx, againButton(), '#2fae66', party <= 0, () => {
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 27, -0.4, Math.PI * 1.5);
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.moveTo(-2, -46);
        ctx.lineTo(22, -27);
        ctx.lineTo(-2, -8);
        ctx.fill();
      });
    }
  }

  // Along the top: one place for each rainbow candy.
  function drawTray(ctx) {
    const gap = 62;
    const left = width / 2 - (gap * (prizes.length - 1)) / 2;
    const found = prizes.filter((p) => p.got).length;
    prizes.forEach((_, i) => {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(left + i * gap, 58, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = i < found ? 1 : 0.18;
      art.drawPrize(ctx, left + i * gap, 58, 21);
      ctx.globalAlpha = 1;
    });
  }

  // An arrow at the edge of the screen, pointing to the closest rainbow candy.
  function drawArrow(ctx) {
    const next = prizes.filter((p) => !p.got)
      .sort((a, b) => distance(a, fiery) - distance(b, fiery))[0];
    if (!next) return;
    const x = (next.x - camera.x) * camera.zoom;
    const y = (next.y - 45 - camera.y) * camera.zoom;
    const halfW = width / 2 - 70;
    const halfH = height / 2 - 130;
    const shrink = Math.min(halfW / Math.abs(x), halfH / Math.abs(y));
    if (shrink >= 1) return;
    ctx.save();
    ctx.translate(width / 2 + x * shrink, height / 2 + y * shrink);
    art.drawPrize(ctx, 0, 0, 24);
    ctx.rotate(Math.atan2(y, x));
    ctx.translate(38 + Math.sin(time * 6) * 5, 0);
    ctx.fillStyle = '#5b2a86';
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(24, 0);
    ctx.lineTo(0, 17);
    ctx.fill();
    ctx.restore();
  }

  function drawParty(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, party);
    for (let i = 0; i < 60; i++) {
      const x = ((i * 0.618) % 1) * width + Math.sin(time * 2 + i) * 20;
      const y = ((i * 0.37 + time * (0.2 + (i % 5) * 0.04)) % 1) * height;
      art.drawStar(ctx, x, y, 10 + (i % 4) * 4, COLORS[i % COLORS.length]);
    }
    art.drawCrown(ctx, width / 2, height * 0.3, 2.6 + Math.sin(time * 6) * 0.2);
    ctx.font = `900 ${Math.min(96, width / 8)}px ui-rounded, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#e8264f';
    ctx.strokeText('YOU WIN!', width / 2, height * 0.3 + 100);
    ctx.fillText('YOU WIN!', width / 2, height * 0.3 + 100);
    ctx.restore();
  }

  return {
    // For tests.
    state: { fiery, wolf, treats, decor, storms, prizes, weather, WORLD, button, fireButton, againButton },

    resize(w, h) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      camera.zoom = zoomFor(fiery.size);
      holdCamera();
    },
    touch(x, y, id) {
      touched = true;
      if (fireFinger === id) fireFinger = null; // in case its release got lost
      if (pressed(fireButton(), x, y)) {
        usedFire = true;
        fireFinger = id;
        fiery.fire = PUFF;
        return;
      }
      if (fiery.hasPower && pressed(button(), x, y)) {
        usedButton = true;
        if (wolf.mode !== 'tackle') changeSize(SIZES[fiery.size].next);
        return;
      }
      if (won() && pressed(againButton(), x, y)) {
        playAgain();
        return;
      }
      finger = { x, y, id };
    },
    move(x, y, id) {
      if (finger?.id === id) finger = { x, y, id };
    },
    release(id) {
      if (fireFinger === id) fireFinger = null;
      if (finger?.id !== id) return;
      target = toWorld(finger.x, finger.y);
      finger = null;
    },
    update(dt) {
      time += dt;
      updateFiery(dt);
      updateWolf(dt);
      updateStorms(dt);
      updateCamera(dt);
      weather.update(dt, width, height);
      party = Math.max(0, party - dt);
      for (let i = flames.length - 1; i >= 0; i--) {
        const f = flames[i];
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.age += dt;
        if (f.age >= f.life) flames.splice(i, 1);
      }
      for (const d of decor) {
        d.shaking = Math.max(0, d.shaking - dt);
        d.eaten = Math.max(0, d.eaten - dt);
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
      drawArrow(ctx);
      drawTray(ctx);
      if (party) drawParty(ctx);
      drawButtons(ctx);
    },
  };
}
