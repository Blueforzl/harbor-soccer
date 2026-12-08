// Harbor Soccer — sounds, synthesised with WebAudio: no audio files to ship.
// Everything starts on the first user gesture, so browsers allow it.

let ctx = null;
let crowdGain = null;
let crowdSource = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    // A looped wash of filtered noise is the crowd bed; its gain follows excitement.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    crowdSource = ctx.createBufferSource();
    crowdSource.buffer = buffer;
    crowdSource.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.015;
    crowdSource.connect(filter).connect(crowdGain).connect(ctx.destination);
    crowdSource.start();
  } catch {
    ctx = null;
  }
}

export function setCrowdLevel(level) {
  if (!ctx || !crowdGain) return;
  const target = 0.015 + level * 0.11;
  crowdGain.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
}

function thump(freq, dur, vol) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.4), ctx.currentTime + dur);
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur + 0.02);
}

function whistleBlast(times) {
  if (!ctx) return;
  for (let i = 0; i < times; i++) {
    const t0 = ctx.currentTime + i * 0.28;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2350, t0);
    osc.frequency.setValueAtTime(2150, t0 + 0.09);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.06, t0 + 0.02);
    gain.gain.setValueAtTime(0.06, t0 + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.26);
  }
}

export const sounds = {
  kick() { thump(160, 0.09, 0.25); },
  pass() { thump(220, 0.07, 0.16); },
  shoot() { thump(120, 0.16, 0.3); },
  bounce() { thump(300, 0.05, 0.08); },
  goal() {
    whistleBlast(1);
    thump(90, 0.5, 0.3);
    if (!ctx) return;
    // A rising cheer: noise swells, then settles.
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = crowdSource.buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.exponentialRampToValueAtTime(0.22, t0 + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 2.2);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + 2.3);
  },
  whistleStart() { whistleBlast(1); },
  whistleEnd() { whistleBlast(3); },
};
