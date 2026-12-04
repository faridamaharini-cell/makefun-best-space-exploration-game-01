// audio.js — tiny WebAudio synth. No sound files: every effect is an
// oscillator shaped in code, so the game ships no audio assets at all.
export function createAudio() {
  return {
    ctx: null,
    muted: false,
    master: null,
  };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  audio.ctx = new Ctor();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = 0.22;
  audio.master.connect(audio.ctx.destination);
  return audio.ctx;
}

function blip(audio, freq, dur, type, slideTo, volume) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  gain.gain.setValueAtTime(volume || 0.5, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start();
  osc.stop(ctx.currentTime + dur + 0.02);
}

export function playScan(audio) {
  // A rising ping that answers the scan.
  blip(audio, 520, 0.55, "sine", 1240, 0.5);
  setTimeout(() => blip(audio, 1240, 0.3, "sine", 1800, 0.25), 90);
}

export function playHarvest(audio) {
  // A short metallic clink, one per ore tick.
  blip(audio, 1900, 0.07, "square", 1400, 0.14);
}

export function playDiscovery(audio) {
  // A three-note chime when a site is first surveyed.
  const notes = [523, 659, 784];
  notes.forEach((n, i) => setTimeout(() => blip(audio, n, 0.5, "triangle", null, 0.4), i * 110));
}

export function playDock(audio) {
  blip(audio, 330, 0.25, "triangle", 495, 0.4);
}

export function playDamage(audio) {
  blip(audio, 140, 0.3, "sawtooth", 70, 0.35);
}

export function playWin(audio) {
  const notes = [523, 659, 784, 1046, 1318];
  notes.forEach((n, i) => setTimeout(() => blip(audio, n, 0.6, "triangle", null, 0.4), i * 130));
}

export function playThrust(audio) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.value = 55;
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start();
  osc.stop(ctx.currentTime + 0.45);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
