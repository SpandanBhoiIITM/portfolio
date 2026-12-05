// Generative ambient score — synthesised live with the Web Audio API.
// No audio files: an original, never-repeating soundtrack built from a slow chord
// progression, a sub bass, a pentatonic arpeggiator and a convolution reverb.
// Exposes a level/spectrum for audio-reactive visuals. Off until the visitor turns it on.

const midi = n => 440 * Math.pow(2, (n - 69) / 12);
// Am9 → Fmaj7(#11) → Cmaj9 → G6sus — voiced as MIDI notes
const CHORDS = [
  { root: 45, pad: [57, 60, 64, 67, 71] },
  { root: 41, pad: [57, 60, 64, 65, 71] },
  { root: 48, pad: [55, 59, 62, 64, 67] },
  { root: 43, pad: [55, 59, 62, 64, 69] }
];
const SCALE = [69, 72, 74, 76, 79, 81, 84, 86]; // A minor pentatonic, two octaves
const BPM = 84, STEP = 60 / BPM / 2;               // eighth notes
const BAR_STEPS = 16;                              // two bars per chord

export function createAudio() {
  let ctx = null, master, comp, analyser, verb, delay, fb, padBus, freq, wave, timer = 0;
  let on = false, step = 0, nextTime = 0, chordIdx = 0, seed = 7, level = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function impulse(sec = 3.2) {
    const len = ctx.sampleRate * sec, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    return buf;
  }
  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0;
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    analyser = ctx.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = 0.82;
    verb = ctx.createConvolver(); verb.buffer = impulse();
    const verbGain = ctx.createGain(); verbGain.gain.value = 0.55;
    delay = ctx.createDelay(1.5); delay.delayTime.value = STEP * 3;
    fb = ctx.createGain(); fb.gain.value = 0.38;
    const delayTone = ctx.createBiquadFilter(); delayTone.type = 'lowpass'; delayTone.frequency.value = 2400;
    delay.connect(delayTone); delayTone.connect(fb); fb.connect(delay); delayTone.connect(verb);
    padBus = ctx.createBiquadFilter(); padBus.type = 'lowpass'; padBus.frequency.value = 900; padBus.Q.value = 0.7;
    const lfo = ctx.createOscillator(), lfoAmt = ctx.createGain(); lfo.frequency.value = 0.05; lfoAmt.gain.value = 550;
    lfo.connect(lfoAmt); lfoAmt.connect(padBus.frequency); lfo.start();
    padBus.connect(master); padBus.connect(verb);
    verb.connect(verbGain); verbGain.connect(master);
    master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);
    freq = new Uint8Array(analyser.frequencyBinCount); wave = new Uint8Array(analyser.fftSize);
  }

  function pad(chord, t, dur) {
    chord.pad.forEach((n, i) => {
      [-6, 6].forEach(det => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = i % 2 ? 'triangle' : 'sawtooth'; o.frequency.value = midi(n); o.detune.value = det + (rnd() - 0.5) * 4;
        const peak = (i % 2 ? 0.05 : 0.022);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 2.2); g.gain.setValueAtTime(peak, t + dur - 1.2); g.gain.linearRampToValueAtTime(0, t + dur + 1.8);
        o.connect(g); g.connect(padBus); o.start(t); o.stop(t + dur + 2);
      });
    });
    // sub bass
    const b = ctx.createOscillator(), bg = ctx.createGain();
    b.type = 'sine'; b.frequency.value = midi(chord.root - 12);
    bg.gain.setValueAtTime(0, t); bg.gain.linearRampToValueAtTime(0.16, t + 0.8); bg.gain.setValueAtTime(0.16, t + dur - 0.6); bg.gain.linearRampToValueAtTime(0, t + dur + 0.4);
    b.connect(bg); bg.connect(master); b.start(t); b.stop(t + dur + 0.5);
  }
  function pluck(n, t, vel) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = midi(n); o2.frequency.value = midi(n + 12);
    f.type = 'lowpass'; f.frequency.setValueAtTime(4200, t); f.frequency.exponentialRampToValueAtTime(700, t + 0.5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09 * vel, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(master); g.connect(delay);
    o.start(t); o2.start(t); o.stop(t + 1.2); o2.stop(t + 1.2);
  }
  function tick(t, vel) {
    const len = 0.04, buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
    const s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 7000; g.gain.value = 0.05 * vel;
    s.connect(hp); hp.connect(g); g.connect(master); s.start(t);
  }
  function schedule() {
    while (nextTime < ctx.currentTime + 0.12) {
      const s = step % BAR_STEPS;
      if (s === 0) { pad(CHORDS[chordIdx % CHORDS.length], nextTime, STEP * BAR_STEPS); chordIdx++; }
      // arpeggio: euclid-ish pattern that evolves each cycle
      const hit = (s * 5 + Math.floor(step / 64)) % 8 < 3;
      if (hit && rnd() > 0.18) pluck(SCALE[Math.floor(rnd() * SCALE.length)] - (rnd() > 0.7 ? 12 : 0), nextTime + (rnd() - 0.5) * 0.012, 0.55 + rnd() * 0.45);
      if (step >= 32 && s % 2 === 1) tick(nextTime, s % 4 === 3 ? 1 : 0.5);
      nextTime += STEP; step++;
    }
  }

  async function start() {
    if (!ctx) build();
    if (ctx.state === 'suspended') await ctx.resume();
    on = true;
    if (!timer) { nextTime = ctx.currentTime + 0.1; timer = setInterval(schedule, 25); schedule(); }
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0.85, ctx.currentTime, 0.8);
  }
  function stop() {
    if (!ctx) return; on = false;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
    setTimeout(() => { if (!on) { clearInterval(timer); timer = 0; ctx.suspend(); } }, 1600);
  }
  // short interface cues, only while the score is playing
  function blip(kind = 'hover') {
    if (!on || !ctx) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(kind === 'click' ? 660 : 1320, t);
    if (kind === 'click') o.frequency.exponentialRampToValueAtTime(330, t + 0.12);
    g.gain.setValueAtTime(kind === 'click' ? 0.06 : 0.018, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'click' ? 0.18 : 0.06));
    o.connect(g); g.connect(master); g.connect(verb); o.start(t); o.stop(t + 0.2);
  }
  function getLevel() {
    if (!ctx || !on) { level *= 0.92; return level; }
    analyser.getByteTimeDomainData(wave);
    let sum = 0; for (let i = 0; i < wave.length; i++) { const v = (wave[i] - 128) / 128; sum += v * v; }
    level += (Math.min(1, Math.sqrt(sum / wave.length) * 4) - level) * 0.2;
    return level;
  }
  function getSpectrum() { if (!ctx) return null; analyser.getByteFrequencyData(freq); return freq; }

  return { start, stop, blip, getLevel, getSpectrum, get on() { return on; }, toggle() { return on ? (stop(), false) : (start(), true); } };
}
