// Emberfall: tiny synthesized sound effects (WebAudio, no audio files).
// One clear job: every blip, chop, howl and crackle the game makes.

const AudioSys = {
  ctx: null,
  muted: false,

  unlock() {
    if (!AudioSys.ctx) {
      try { AudioSys.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ }
    }
    if (AudioSys.ctx && AudioSys.ctx.state === 'suspended') AudioSys.ctx.resume();
  },

  tone(freq, dur, type, vol, slideTo) {
    if (AudioSys.muted || !AudioSys.ctx) return;
    const t = AudioSys.ctx.currentTime;
    const o = AudioSys.ctx.createOscillator();
    const g = AudioSys.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(AudioSys.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  },

  noise(dur, vol, lowpass) {
    if (AudioSys.muted || !AudioSys.ctx) return;
    const t = AudioSys.ctx.currentTime;
    const len = Math.max(1, Math.floor(AudioSys.ctx.sampleRate * dur));
    const buf = AudioSys.ctx.createBuffer(1, len, AudioSys.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = AudioSys.ctx.createBufferSource();
    src.buffer = buf;
    const f = AudioSys.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lowpass || 1200;
    const g = AudioSys.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(AudioSys.ctx.destination);
    src.start(t);
  },

  chop() { AudioSys.noise(0.09, 0.22, 900); AudioSys.tone(140, 0.08, 'triangle', 0.10, 70); },
  pickup() { AudioSys.tone(660, 0.09, 'sine', 0.10, 990); },
  craft() { AudioSys.tone(523, 0.12, 'triangle', 0.12); setTimeout(() => AudioSys.tone(784, 0.16, 'triangle', 0.12), 90); },
  eat() { AudioSys.tone(300, 0.08, 'sine', 0.10, 420); setTimeout(() => AudioSys.tone(360, 0.08, 'sine', 0.09, 480), 110); },
  hurt() { AudioSys.tone(180, 0.18, 'sawtooth', 0.14, 90); },
  wolfHit() { AudioSys.noise(0.12, 0.18, 700); AudioSys.tone(220, 0.12, 'square', 0.07, 110); },
  wolfDie() { AudioSys.tone(320, 0.4, 'sawtooth', 0.10, 60); },
  howl() { AudioSys.tone(620, 0.9, 'sine', 0.06, 380); setTimeout(() => AudioSys.tone(520, 0.7, 'sine', 0.045, 340), 250); },
  fire() { AudioSys.noise(0.25, 0.05, 500); },
  dawn() { AudioSys.tone(392, 0.25, 'triangle', 0.10, 523); setTimeout(() => AudioSys.tone(523, 0.3, 'triangle', 0.10, 659), 180); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => AudioSys.tone(f, 0.3, 'triangle', 0.12), i * 140)); },
  click() { AudioSys.tone(880, 0.05, 'sine', 0.07); },
};
