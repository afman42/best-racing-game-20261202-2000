import { createRace, startRace, stepRace, pauseRace, resumeRace, FIXED_STEP } from './race.mjs';
import { drawFrame, HIT_AREAS } from './draw.mjs';

const canvas = document.querySelector('#game');
const context = canvas.getContext('2d', { alpha: false });
const keys = new Set();
const pointerButtons = new Set();
const query = new URLSearchParams(location.search);
const shot = query.get('shot');
const staged = ['start', 'play', 'end'].includes(shot);
const seedValue = Number.parseInt(query.get('seed') ?? '1', 10);
const seed = Number.isFinite(seedValue) ? seedValue >>> 0 : 1;
let race = createRace(seed);
let mouseSteer = 0;
let pointer = { x: 640, y: 360 };
let view = { scale: 1, x: 0, y: 0, dpr: 1 };
let previous = 0;
let accumulator = 0;
let shotPaints = 0;
let audio = null;

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

function stageShot() {
  if (shot === 'play' || shot === 'end') {
    startRace(race);
    if (shot === 'play') {
      for (let i = 0; i < 240; i++) {
        stepRace(race, {
          throttle: 1,
          steer: Math.sin(i * .027) * .22,
          drift: i % 103 > 70 && i % 103 < 97,
          boost: i % 241 < 58,
        });
      }
    } else {
      for (let i = 0; i < 6000 && race.mode === 'racing'; i++) {
        const phase = i % 420;
        stepRace(race, {
          throttle: 1,
          steer: Math.sin(i * .021) * .18,
          drift: phase > 125 && phase < 178,
          boost: phase > 190 && phase < 255,
        });
      }
    }
  }
  window.__shotReady = false;
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.max(1, Math.round(width * dpr));
  canvas.height = Math.max(1, Math.round(height * dpr));
  const scale = Math.min(width / 1280, height / 720);
  view = { scale, x: (width - 1280 * scale) / 2, y: (height - 720 * scale) / 2, dpr };
}

function logicalPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left - view.x) / view.scale,
    y: (event.clientY - rect.top - view.y) / view.scale,
  };
}

function inside(point, box) {
  return point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h;
}

function beginRace() {
  startRace(race);
}

function restartToTitle() {
  race = createRace(seed);
}

function handleArea(point) {
  if (race.mode === 'title' && inside(point, HIT_AREAS.start)) {
    beginRace();
    return true;
  }
  if (race.mode === 'paused') {
    if (inside(point, HIT_AREAS.resume)) resumeRace(race);
    else if (inside(point, HIT_AREAS.restart)) beginRace();
    else return false;
    return true;
  }
  if (race.mode === 'results') {
    if (inside(point, HIT_AREAS.raceAgain)) beginRace();
    else if (inside(point, HIT_AREAS.title)) restartToTitle();
    else return false;
    return true;
  }
  return false;
}

function activateAudio() {
  if (audio) {
    if (audio.context.state === 'suspended') audio.context.resume().catch(() => {});
    return;
  }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    const audioContext = new AudioContextClass();
    const master = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 640;
    master.gain.value = 0;
    filter.connect(master);
    master.connect(audioContext.destination);
    const low = audioContext.createOscillator();
    low.type = 'sawtooth';
    low.frequency.value = 72;
    low.connect(filter);
    low.start();
    const high = audioContext.createOscillator();
    high.type = 'triangle';
    high.frequency.value = 144;
    const highGain = audioContext.createGain();
    highGain.gain.value = .21;
    high.connect(highGain);
    highGain.connect(filter);
    high.start();
    const tire = audioContext.createOscillator();
    tire.type = 'square';
    tire.frequency.value = 310;
    const tireGain = audioContext.createGain();
    tireGain.gain.value = 0;
    tire.connect(tireGain);
    tireGain.connect(master);
    tire.start();
    audio = { context: audioContext, master, low, high, tire, tireGain };
  } catch {
    audio = null;
  }
}

function updateAudio() {
  if (!audio) return;
  const now = audio.context.currentTime;
  const running = race.mode === 'racing';
  const speed = race.player.speed;
  audio.low.frequency.setTargetAtTime(61 + speed * .27, now, .045);
  audio.high.frequency.setTargetAtTime(123 + speed * .52, now, .05);
  audio.master.gain.setTargetAtTime(running ? .045 : 0, now, .08);
  audio.tireGain.gain.setTargetAtTime(running ? Math.min(.035, Math.abs(race.player.driftAngle) * .08) : 0, now, .06);
}

function currentInput() {
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  const throttle = keys.has('ArrowUp') || keys.has('KeyW') || pointerButtons.has(0);
  const brake = keys.has('ArrowDown') || keys.has('KeyS');
  const drift = keys.has('Space') || pointerButtons.has(2);
  const boost = keys.has('ShiftLeft') || keys.has('ShiftRight') || pointerButtons.has(2);
  return {
    throttle: throttle ? 1 : 0,
    brake: brake ? 1 : 0,
    steer: left ? -1 : right ? 1 : (pointerButtons.has(0) || pointerButtons.has(2) ? mouseSteer : 0),
    drift,
    boost,
  };
}

function draw() {
  const pixelWidth = canvas.width;
  const pixelHeight = canvas.height;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, pixelWidth, pixelHeight);
  context.fillStyle = '#071b26';
  context.fillRect(0, 0, pixelWidth, pixelHeight);
  context.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.x, view.dpr * view.y);
  drawFrame(context, race);
}

function frame(timestamp) {
  if (!previous) previous = timestamp;
  const frameDelta = Math.min(.08, Math.max(0, (timestamp - previous) / 1000));
  previous = timestamp;
  if (!staged && race.mode === 'racing') {
    accumulator += frameDelta;
    while (accumulator >= FIXED_STEP) {
      stepRace(race, currentInput(), FIXED_STEP);
      accumulator -= FIXED_STEP;
    }
  } else {
    accumulator = 0;
  }
  updateAudio();
  draw();
  if (staged && !window.__shotReady) {
    shotPaints++;
    if (shotPaints >= 2) window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter', 'Escape'].includes(event.key)) event.preventDefault();
  keys.add(event.code);
  activateAudio();
  if ((event.code === 'Enter' || event.code === 'Space') && race.mode === 'title') beginRace();
  else if ((event.code === 'Enter' || event.code === 'Space') && race.mode === 'results') beginRace();
  else if (event.code === 'Escape' || event.code === 'KeyP') {
    if (race.mode === 'racing') pauseRace(race);
    else if (race.mode === 'paused') resumeRace(race);
    else if (race.mode === 'results') restartToTitle();
  } else if (event.code === 'KeyR' && race.mode === 'paused') beginRace();
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
canvas.addEventListener('pointermove', (event) => {
  pointer = logicalPoint(event);
  mouseSteer = clamp((pointer.x - 640) / 310, -1, 1);
});
canvas.addEventListener('pointerdown', (event) => {
  activateAudio();
  pointer = logicalPoint(event);
  const handled = handleArea(pointer);
  if (!handled && race.mode === 'racing') {
    pointerButtons.add(event.button);
    try { canvas.setPointerCapture(event.pointerId); } catch {}
  }
  event.preventDefault();
});
canvas.addEventListener('pointerup', (event) => {
  pointerButtons.delete(event.button);
});
canvas.addEventListener('pointercancel', (event) => pointerButtons.delete(event.button));
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

resize();
stageShot();
window.__solstice = {
  get mode() { return race.mode; },
  get shotReady() { return window.__shotReady; },
  state: () => race,
  start: beginRace,
  pause: () => pauseRace(race),
  resume: () => resumeRace(race),
  step: (input) => stepRace(race, input),
};
requestAnimationFrame(frame);
