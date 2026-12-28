// Tiny WebAudio synth: granite clack, sweep hiss, score chime. No audio files.
let ac = null, sweepGain = null;
export function ensureAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const len = ac.sampleRate * 1.2;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 2600; filter.Q.value = 0.7;
    sweepGain = ac.createGain(); sweepGain.gain.value = 0;
    src.connect(filter).connect(sweepGain).connect(ac.destination);
    src.start();
  } catch { ac = null; }
}
export function setSweep(level) {
  if (sweepGain && ac) sweepGain.gain.setTargetAtTime(level * 0.16, ac.currentTime, 0.05);
}
export function clack(force) {
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator(); osc.type = 'sine';
  osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.09);
  const g = ac.createGain();
  const vol = Math.min(0.5, 0.08 + force * 0.05);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  osc.connect(g).connect(ac.destination); osc.start(t); osc.stop(t + 0.16);
}
export function chime(good) {
  if (!ac) return;
  const notes = good ? [659, 880, 1318] : [440, 349];
  notes.forEach((f, i) => {
    const t = ac.currentTime + i * 0.13;
    const osc = ac.createOscillator(); osc.type = 'triangle'; osc.frequency.value = f;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(g).connect(ac.destination); osc.start(t); osc.stop(t + 0.4);
  });
}
