// Every sound is made here with Web Audio, no sound files: the drive's rumble, the scoop's hum, the
// scanner's rising tone, chimes for finds and docking, a thud for knocks, and a slow drone under it
// all. Starts on the first click or key, as browsers ask. N mutes.

let ctx = null;
let master = null;
let drive = null;
let scoop = null;
let scanner = null;
let muted = false;

function noiseBuffer() {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
  return buffer;
}

function loopVoice(source, filterType, frequency) {
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = frequency;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(master);
  source.start();
  return { gain, filter, source };
}

function drone() {
  for (const [frequency, level] of [[55, 0.05], [82.4, 0.03], [110.3, 0.02]]) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.value = level;
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 0.07 + frequency / 4000;
    const depth = ctx.createGain();
    depth.gain.value = level * 0.8;
    wobble.connect(depth).connect(gain.gain);
    osc.connect(gain).connect(master);
    osc.start();
    wobble.start();
  }
}

export function startAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  ctx = new Context();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer();
  noise.loop = true;
  drive = loopVoice(noise, 'lowpass', 300);
  const hum = ctx.createOscillator();
  hum.type = 'sawtooth';
  hum.frequency.value = 96;
  scoop = loopVoice(hum, 'lowpass', 500);
  const tone = ctx.createOscillator();
  tone.type = 'triangle';
  tone.frequency.value = 400;
  scanner = loopVoice(tone, 'bandpass', 900);
  drone();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function blip(frequency, start, length, type = 'sine', level = 0.18) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = frequency;
  const gain = ctx.createGain();
  const at = ctx.currentTime + start;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  osc.connect(gain).connect(master);
  osc.start(at);
  osc.stop(at + length + 0.05);
}

const CHIMES = {
  discovery: [[523.3, 0], [659.3, 0.09], [784, 0.18], [1046.5, 0.3]],
  land: [[392, 0], [523.3, 0.12]],
  dock: [[293.7, 0], [370, 0.12], [440, 0.24], [587.3, 0.4]],
  scanned: [[440, 0]],
  victory: [[523.3, 0], [659.3, 0.2], [784, 0.4], [987.8, 0.6], [1174.7, 0.85], [1568, 1.1]],
  ending: [[392, 0], [349.2, 0.3], [293.7, 0.6]],
};

/** Reacts to this step's survey events and sets the looping voices from the ship. */
export function updateAudio(ship, scanning, events) {
  if (!ctx) return;
  const now = ctx.currentTime;
  drive.gain.gain.setTargetAtTime(ship.thrust * 0.32 + (ship.retro ? 0.08 : 0), now, 0.05);
  drive.filter.frequency.setTargetAtTime(ship.boosting ? 900 : 320, now, 0.1);
  scoop.gain.gain.setTargetAtTime(ship.scoop * 0.05 + ship.heat * 0.06, now, 0.1);
  scoop.filter.frequency.setTargetAtTime(400 + ship.heat * 1600, now, 0.1);
  scanner.gain.gain.setTargetAtTime(scanning > 0 ? 0.05 : 0, now, 0.05);
  scanner.source.frequency.setTargetAtTime(300 + scanning * 700, now, 0.05);
  for (const event of events) {
    if (event.kind === 'knock') {
      blip(70, 0, 0.35, 'square', 0.2 * event.strength + 0.08);
      blip(45, 0, 0.5, 'sine', 0.3);
    }
    const notes = CHIMES[event.kind];
    if (notes) for (const [frequency, start] of notes) blip(frequency, start, 0.9, 'triangle', 0.12);
  }
}
