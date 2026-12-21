// Sounds are made in code, so there are no audio files to load.
let audio;

export function unlockSound() {
  if (!audio) {
    // Play even when the iPad is set to silent, where Safari supports it.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    audio = new AudioContext();
  }
  if (audio.state !== 'running') audio.resume().catch(() => {});
}

function tone(from, to, seconds, { delay = 0, type = 'triangle', volume = 0.18 } = {}) {
  if (!audio || audio.state !== 'running') return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + seconds);
}

const tune = (notes, gap, seconds) =>
  notes.forEach((n, i) => tone(n, n, seconds, { delay: i * gap }));

export const sounds = {
  munch() {
    tone(320, 180, 0.08);
    tone(380, 200, 0.08, { delay: 0.1 });
    tone(520, 780, 0.12, { delay: 0.2 });
  },
  power: () => tune([392, 494, 587, 784, 988], 0.08, 0.3),
  shrink: () => tone(400, 1400, 0.35),
  grow: () => tone(300, 70, 0.6, { volume: 0.3 }),
  normal: () => tone(300, 520, 0.25),
  bounce: () => tone(200, 420, 0.15, { volume: 0.08 }),
  howl() {
    tone(330, 620, 0.5, { type: 'sine' });
    tone(620, 420, 0.8, { type: 'sine', delay: 0.45 });
  },
  bonk: () => tone(180, 60, 0.12, { type: 'square', volume: 0.07 }),
  win: () => tune([523, 659, 784, 1047], 0.11, 0.3),
  dizzy: () => tune([392, 349, 311, 262], 0.14, 0.25),
};
