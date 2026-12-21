// The wolf's weather. Each kind is a cloud of bits falling (or blowing) down the
// screen: { fall, wind, spin } in pixels and turns, a color wash, and how to draw one.
const PASTELS = ['#ff5d8f', '#ffd23f', '#4ecdc4', '#a78bfa', '#ff9f1c', '#6bd66b'];

function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export const WEATHER = {
  sunny: { count: 0 },
  sodaRain: {
    count: 90, fall: 700, wind: -60, spin: 0, wash: 'rgba(60,120,220,0.18)',
    draw(ctx, b) {
      ctx.fillStyle = 'rgba(90,190,255,0.85)';
      ctx.fillRect(-2, -14, 4, 28);
      if (b.color % 3 === 0) dot(ctx, 9, 0, 4, 'rgba(255,255,255,0.8)');
    },
  },
  iceCreamSnow: {
    count: 60, fall: 110, wind: 30, spin: 0.1, wash: 'rgba(225,240,255,0.3)',
    draw(ctx, b) {
      const color = ['#fffaf0', '#ffc2d9', '#c9f2df'][b.color % 3];
      dot(ctx, 0, 0, 11, color);
      dot(ctx, -8, 5, 6, color);
      dot(ctx, 8, 5, 6, color);
    },
  },
  sprinkleStorm: {
    count: 130, fall: 420, wind: 380, spin: 1, wash: 'rgba(255,170,220,0.18)',
    draw(ctx, b) {
      ctx.strokeStyle = PASTELS[b.color];
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();
    },
  },
  donutDrizzle: {
    count: 22, fall: 170, wind: 0, spin: 0.3, wash: 'rgba(255,200,120,0.15)',
    draw(ctx, b) {
      ctx.lineWidth = 17;
      ctx.strokeStyle = '#d9994f';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 11;
      ctx.strokeStyle = PASTELS[b.color];
      ctx.stroke();
    },
  },
  gummyWind: {
    count: 45, fall: 50, wind: 650, spin: 0.8, wash: 'rgba(150,255,190,0.15)',
    draw(ctx, b) {
      ctx.fillStyle = PASTELS[b.color];
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  bubbleFog: {
    count: 40, fall: -70, wind: 20, spin: 0, wash: 'rgba(255,225,245,0.38)',
    draw(ctx, b) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(0, 0, 12 + b.color * 4, 0, Math.PI * 2);
      ctx.stroke();
      dot(ctx, -5, -5, 3, '#fff');
    },
  },
};

export function createWeather(random) {
  let kind = 'sunny';
  let bits = [];
  return {
    get kind() { return kind; },
    change() {
      const others = Object.keys(WEATHER).filter((k) => k !== kind);
      kind = others[Math.floor(random() * others.length)];
      bits = Array.from({ length: WEATHER[kind].count }, () => ({
        x: random(), y: random(), turn: random(), speed: 0.7 + random() * 0.6,
        color: Math.floor(random() * PASTELS.length),
      }));
    },
    update(dt, width, height) {
      const { fall, wind, spin } = WEATHER[kind];
      const wrap = (n) => ((n % 1) + 1) % 1;
      for (const b of bits) {
        b.x = wrap(b.x + (wind * b.speed * dt) / width);
        b.y = wrap(b.y + (fall * b.speed * dt) / height);
        b.turn += spin * dt;
      }
    },
    draw(ctx, width, height) {
      const { wash, draw } = WEATHER[kind];
      if (!wash) return;
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, width, height);
      for (const b of bits) {
        ctx.save();
        ctx.translate(b.x * (width + 80) - 40, b.y * (height + 80) - 40);
        ctx.rotate(b.turn * Math.PI * 2);
        draw(ctx, b);
        ctx.restore();
      }
    },
  };
}
