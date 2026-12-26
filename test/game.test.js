import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../public/src/game.js';

// Repeatable "random" numbers, so a test always plays out the same way.
function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function start(seed = 1) {
  const game = createGame({ random: seeded(seed) });
  game.resize(1180, 820);
  const play = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) game.update(1 / 60);
  };
  return { game, play, ...game.state };
}

function eatFirstCane({ game, play }) {
  game.touch(590 + 270 * (820 / 720), 410, 1);
  game.release(1);
  play(1.5);
}

function pressButton({ game, button }) {
  const { x, y } = button();
  game.touch(x, y, 9);
  game.release(9);
}

test('touching a spot sends Fiery there', () => {
  const s = start();
  const x = s.fiery.x;
  s.game.touch(300, 410, 1);
  s.game.release(1);
  s.play(1);
  assert.ok(s.fiery.x < x - 100);
});

test('a candy cane gives the size power, and the button changes size', () => {
  const s = start();
  pressButton(s);
  assert.equal(s.fiery.size, 'normal', 'no power yet');
  eatFirstCane(s);
  assert.equal(s.fiery.hasPower, true);
  assert.equal(s.fiery.size, 'tiny');
  pressButton(s);
  assert.equal(s.fiery.size, 'big');
  pressButton(s);
  assert.equal(s.fiery.size, 'normal');
});

test('tapping anywhere on a candy cane picture gets it', () => {
  const scale = 820 / 720;
  for (const up of [0, 30, 62]) {
    const s = start();
    const x = 590 + 270 * scale;
    const feet = 410 + (40 + 40) * scale; // the camera looks 40 above Fiery's feet
    s.play(1);
    s.game.touch(x, feet - up * scale, 1);
    s.game.release(1);
    s.play(1.5);
    assert.ok(s.fiery.hasPower, `${up} up the cane`);
  }
});

test('the wolf tackles normal Fiery, not tiny Fiery, and runs from big Fiery', () => {
  for (const [size, expected] of [['normal', 'tackle'], ['tiny', 'wander'], ['big', 'flee']]) {
    const s = start();
    s.fiery.size = size;
    s.wolf.x = s.fiery.x + 200;
    s.wolf.y = s.fiery.y;
    const seen = new Set();
    for (let i = 0; i < 90; i++) {
      s.game.update(1 / 60);
      seen.add(s.wolf.mode);
    }
    assert.ok(seen.has(expected), `${size}: ${[...seen]}`);
    if (size !== 'normal') assert.ok(!seen.has('tackle'), size);
  }
});

test('Fiery normally wins, but not always', () => {
  let wins = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const s = start(seed * 7919);
    s.wolf.x = s.fiery.x + 60;
    s.wolf.y = s.fiery.y;
    s.play(2.2);
    assert.equal(s.wolf.mode, 'flee');
    if (!s.fiery.dizzy) wins++;
  }
  assert.ok(wins > 140 && wins < 200, `${wins} of 200`);
});

test('ten minutes of wild tapping stays in the world, with changing weather', () => {
  const s = start(5);
  const random = seeded(99);
  const kinds = new Set();
  const modes = new Set();
  for (let i = 0; i < 600; i++) {
    s.game.touch(random() * 1180, random() * 820, i % 4);
    s.play(0.3);
    s.game.release(i % 4);
    s.play(0.7);
    kinds.add(s.weather.kind);
    modes.add(s.wolf.mode);
    for (const who of [s.fiery, s.wolf]) {
      assert.ok(who.x > 0 && who.x < s.WORLD.w && who.y > 0 && who.y < s.WORLD.h);
    }
  }
  assert.ok(kinds.size >= 6, [...kinds].join());
  assert.ok(modes.has('tackle') && modes.has('chase'), [...modes].join());
});

function holdFire({ game, play, fireButton }, seconds) {
  const { x, y } = fireButton();
  game.touch(x, y, 7);
  play(seconds);
  game.release(7);
}

test('a tap on the fire button is one short puff', () => {
  const s = start();
  holdFire(s, 0);
  s.play(0.2);
  assert.ok(s.fiery.fire > 0);
  s.play(1);
  assert.equal(s.fiery.fire, 0);
});

test('fire makes the wolf run away', () => {
  const s = start();
  s.wolf.x = s.fiery.x - 220;
  s.wolf.y = s.fiery.y;
  holdFire(s, 0.6);
  assert.equal(s.wolf.mode, 'flee');
});

test('ice needs fire; melting and collecting every candy wins, then play again', () => {
  for (const size of ['normal', 'tiny', 'big']) {
    const s = start();
    s.wolf.mode = 'flee';
    s.wolf.timer = 999;
    s.fiery.size = size;
    s.play(1);
    for (const p of s.prizes) {
      assert.equal(s.fiery.crowned, false);
      Object.assign(s.fiery, { x: p.x, y: p.y });
      s.play(0.2);
      assert.equal(p.got, false, 'still frozen');
      s.fiery.x = p.x - 100;
      holdFire(s, 1.3);
      assert.equal(p.melted, 1, size);
      s.fiery.x = p.x;
      s.play(0.1);
      assert.equal(p.got, true);
    }
    assert.equal(s.fiery.crowned, true);
    const again = s.againButton();
    s.game.touch(again.x, again.y, 3);
    assert.ok(s.prizes.every((p) => !p.got && p.melted === 0));
  }
});

test('ice cream makes Fiery invisible to the wolf, and wears off', () => {
  const s = start();
  const cone = s.decor.find((d) => d.kind === 'iceCream' && s.fiery.y - d.y === 190);
  s.play(1);
  // Tap the scoops: the camera looks 40 above Fiery's feet.
  const scale = 820 / 720;
  s.game.touch(590 + 60 * scale, 410 + (40 - 190 - 110) * scale, 1);
  s.game.release(1);
  s.play(1.5);
  assert.ok(s.fiery.invisible > 0);
  assert.ok(cone.eaten > 0);
  Object.assign(s.fiery, { x: 1000, y: 1500 });
  Object.assign(s.wolf, { x: 1090, y: 1500, mode: 'wander' });
  for (let i = 0; i < 120; i++) {
    s.game.update(1 / 60);
    assert.equal(s.wolf.mode, 'wander');
  }
  s.play(10);
  assert.equal(s.fiery.invisible, 0);
});

function wolfNear(s, gap) {
  Object.assign(s.wolf, { x: s.fiery.x + gap, y: s.fiery.y, howlIn: 99, throwIn: 0 });
}

test('the wolf throws a storm ball that makes Fiery dizzy, but not twice in a row', () => {
  const s = start();
  wolfNear(s, 400);
  s.play(0.5);
  assert.ok(s.wolf.charging > 0, 'a warning first');
  assert.equal(s.storms.length, 0);
  s.play(0.5);
  assert.equal(s.storms.length, 1);
  s.play(1.3);
  assert.ok(s.fiery.dizzy > 0);
  assert.ok(s.fiery.shield > s.fiery.dizzy);
  assert.equal(s.storms.length, 0);
});

test('Fiery can run away from a storm ball, or burn it up', () => {
  const runner = start();
  wolfNear(runner, 400);
  runner.play(1);
  runner.game.touch(590, 780, 1);
  runner.play(1.5);
  assert.equal(runner.fiery.shield, 0, 'dodged');

  const burner = start();
  wolfNear(burner, 460);
  burner.play(1);
  assert.equal(burner.storms.length, 1);
  holdFire(burner, 1.5);
  assert.equal(burner.storms.length, 0);
  assert.equal(burner.fiery.shield, 0, 'burned before it hit');
});

test('the wolf does not throw at tiny or invisible Fiery', () => {
  for (const change of [{ size: 'tiny' }, { invisible: 5 }]) {
    const s = start();
    Object.assign(s.fiery, change);
    wolfNear(s, 400);
    s.play(3);
    assert.equal(s.storms.length + s.wolf.charging + s.fiery.shield, 0);
  }
});
