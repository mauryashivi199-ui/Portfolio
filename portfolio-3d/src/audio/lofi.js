// Live 80 BPM nocturnal lo-fi music engine with beat-sync pulse export
const CHORDS = [
  [220.0, 261.63, 329.63, 392.0],
  [174.61, 220.0, 261.63, 329.63],
  [196.0, 246.94, 293.66, 329.63],
  [164.81, 196.0, 246.94, 329.63]
];
const MELODY = [523.25, 0, 659.25, 587.33, 0, 523.25, 440.0, 0, 392.0, 0, 440.0, 523.25, 0, 493.88, 392.0, 0];

let ctx = null;
let master = null;
let timer = null;
let step = 0;

// Shared live beat state read by Three.js useFrame
export const beatState = {
  playing: false,
  lastBeatAt: 0,
  bpm: 80,
  getPulse() {
    if (!this.playing) return 0;
    const elapsed = (performance.now() - this.lastBeatAt) / 1000;
    return Math.max(0, Math.exp(-elapsed * 5.2));
  }
};

function chord(freqs, t, dur) {
  freqs.forEach((f, i) => {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = i === 0 ? "triangle" : "sine";
    osc.frequency.setValueAtTime(f, t);
    osc.detune.setValueAtTime((i - 1.5) * 4, t);
    filt.type = "lowpass";
    filt.frequency.value = 620;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16 / freqs.length, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  });
}

function bell(freq, t) {
  if (!freq) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  osc.connect(g);
  g.connect(master);
  osc.start(t);
  osc.stop(t + 0.9);
}

function kick(t) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.frequency.setValueAtTime(125, t);
  osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
  g.gain.setValueAtTime(0.38, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  osc.connect(g);
  g.connect(master);
  osc.start(t);
  osc.stop(t + 0.24);
}

function hat(t) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 0.04, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 5200;
  const g = ctx.createGain();
  g.gain.value = 0.075;
  src.connect(hp);
  hp.connect(g);
  g.connect(master);
  src.start(t);
}

export function startLofi() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  master.gain.setTargetAtTime(1.0, ctx.currentTime, 0.2);
  beatState.playing = true;
  beatState.lastBeatAt = performance.now();
  stopLoop();
  const tick = () => {
    const now = ctx.currentTime;
    const b = step % 8;
    if (b === 0) chord(CHORDS[Math.floor(step / 8) % CHORDS.length], now, 3.1);
    if (b === 0 || b === 5) {
      kick(now);
      beatState.lastBeatAt = performance.now();
    }
    if (b === 2 || b === 6) hat(now);
    bell(MELODY[step % MELODY.length], now);
    step++;
  };
  tick();
  timer = window.setInterval(tick, 375);
}

function stopLoop() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

export function stopLofi() {
  beatState.playing = false;
  if (master && ctx) master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
  stopLoop();
}
