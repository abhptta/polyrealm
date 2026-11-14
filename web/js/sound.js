// ==========================================
// 6c. SOUND EFFECTS (synthesised with WebAudio: no audio files, all original)
// ==========================================
// Browsers only allow sound after the player touches the screen, so the audio
// context is created on the first tap. Before that, sfx() does nothing.
let audio = null;
function unlockAudio() {
  if (audio || !(window.AudioContext || window.webkitAudioContext)) return;
  audio = new (window.AudioContext || window.webkitAudioContext)();
  audio.master = audio.createGain();
  audio.master.connect(audio.destination);
  setVolume();
}
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, unlockAudio, { once: true, capture: true }));

function setVolume() {
  if (audio) audio.master.gain.value = prefs.sound ? prefs.volume : 0;
}

// One short note: oscillator type, start/end frequency, length, loudness, delay
function tone(type, f0, f1, dur, vol = 0.3, delay = 0) {
  const t = audio.currentTime + delay;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(audio.master);
  o.start(t); o.stop(t + dur + 0.02);
}

// Filtered noise burst (impacts, fire, rumble)
function noise(dur, freq, vol = 0.3, delay = 0, q = 1) {
  const t = audio.currentTime + delay;
  const buf = audio.createBuffer(1, Math.ceil(audio.sampleRate * dur), audio.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(audio.master);
  src.start(t);
}

const SOUNDS = {
  tap:     () => tone('sine', 660, 520, 0.06, 0.12),
  move:    () => { tone('triangle', 220, 180, 0.09, 0.18); tone('triangle', 260, 200, 0.08, 0.14, 0.09); },
  attack:  () => { noise(0.12, 1800, 0.35); tone('square', 180, 90, 0.12, 0.12); },
  bash:    () => { noise(0.18, 600, 0.5); tone('sine', 120, 50, 0.22, 0.4); },
  fire:    () => { noise(0.6, 900, 0.4, 0, 0.6); tone('sawtooth', 140, 60, 0.5, 0.1); },
  siege:   () => { tone('sine', 300, 900, 0.35, 0.08); noise(0.3, 300, 0.5, 0.38); tone('sine', 90, 40, 0.3, 0.35, 0.38); },
  capture: () => [523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.18, 0.2, i * 0.08)),
  levelup: () => [523, 659, 784, 1047].forEach((f, i) => tone('sine', f, f * 1.01, 0.3, 0.22, i * 0.09)),
  ruins:   () => [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.25, 0.18, i * 0.07)),
  turn:    () => { tone('sine', 392, 392, 0.12, 0.15); tone('sine', 523, 523, 0.2, 0.15, 0.1); },
  victory: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, 0.4, 0.22, i * 0.12)),
  defeat:  () => [392, 349, 311, 262].forEach((f, i) => tone('sine', f, f * 0.98, 0.45, 0.2, i * 0.18))
};

function sfx(name) {
  if (!audio || !prefs.sound || !prefs.volume || !SOUNDS[name]) return;
  if (audio.state === 'suspended') audio.resume();
  try { SOUNDS[name](); } catch (e) { /* audio is decoration: never break the game */ }
}
