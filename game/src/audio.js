// All the sounds are synthesized with WebAudio — no audio files, no network.
// The context is created lazily on the first user gesture, so browsers that
// block autoplay never see an error.
let context = null;

function audio() {
  if (context === null) {
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (AudioContextClass === undefined) return null;
    context = new AudioContextClass();
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

/** Unlock audio from a user gesture (called on keydown / mousedown). */
export function unlockAudio() {
  audio();
}

function tone(frequency, duration, type, gainValue, when = 0) {
  const ctx = audio();
  if (ctx === null) return;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  const start = ctx.currentTime + when;
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function noiseBurst(duration, gainValue) {
  const ctx = audio();
  if (ctx === null) return;
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = gainValue;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}

/** A short thump when the ball is kicked. */
export function playKick() {
  tone(140, 0.09, 'sine', 0.5);
  tone(70, 0.12, 'triangle', 0.4);
}

/** The referee's whistle: two blasts, or three at full time. */
export function playWhistle(blasts = 2) {
  for (let i = 0; i < blasts; i += 1) {
    tone(2350, 0.28, 'square', 0.12, i * 0.34);
    tone(2480, 0.28, 'square', 0.08, i * 0.34);
  }
}

/** The crowd roaring after a goal: noise plus a rising cheer tone. */
export function playGoalCheer() {
  noiseBurst(1.4, 0.5);
  tone(523, 0.5, 'sine', 0.12, 0.05);
  tone(659, 0.5, 'sine', 0.12, 0.15);
  tone(784, 0.7, 'sine', 0.14, 0.25);
}

/** A soft click for menu buttons and passes arriving. */
export function playClick() {
  tone(880, 0.05, 'sine', 0.2);
}
