import { TRACK_LENGTH } from './track.mjs';

export const LAPS_TO_WIN = 3;
export const FIXED_STEP = 1 / 60;
const MAX_SPEED = 510;
const BOOST_SPEED = 585;
const AI_COLORS = ['#ff735c', '#ffd166', '#a88bfa', '#61d4c8', '#f2f0df'];

function mulberry32(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createRace(seed = 1) {
  const random = mulberry32(seed || 1);
  const rivals = Array.from({ length: 5 }, (_, index) => ({
    id: index + 1,
    name: ['M. VEGA', 'N. SOL', 'K. PARK', 'A. REED', 'L. MOREAU'][index],
    color: AI_COLORS[index],
    lane: (index - 2) * 13,
    distance: -48 * (index + 1),
    pace: 405 + random() * 34,
    phase: random() * Math.PI * 2,
    drift: 0,
  }));
  return {
    seed: seed >>> 0,
    mode: 'title',
    elapsed: 0,
    countdown: 0,
    player: {
      distance: 0,
      speed: 0,
      lane: 0,
      lateralSpeed: 0,
      driftAngle: 0,
      boost: 100,
    },
    rivals,
    lapsCompleted: 0,
    lap: 1,
    lapTimes: [],
    lapMarker: 0,
    bestLap: 0,
    finishTime: 0,
    place: 0,
  };
}

export function startRace(race) {
  const fresh = createRace(race.seed);
  Object.assign(race, fresh, { mode: 'racing' });
  return race;
}

export function pauseRace(race) {
  if (race.mode === 'racing') race.mode = 'paused';
  return race;
}

export function resumeRace(race) {
  if (race.mode === 'paused') race.mode = 'racing';
  return race;
}

export function stepRace(race, input = {}, dt = FIXED_STEP) {
  if (race.mode !== 'racing' || dt <= 0) return race;
  const throttle = clamp(Number(input.throttle) || 0, 0, 1);
  const brake = clamp(Number(input.brake) || 0, 0, 1);
  const steer = clamp(Number(input.steer) || 0, -1, 1);
  const drifting = Boolean(input.drift) && Math.abs(steer) > 0.04;
  const boosting = Boolean(input.boost) && throttle > 0.1 && race.player.boost > 0;
  const player = race.player;

  race.elapsed += dt;
  const drag = throttle > 0.05 ? 18 : 66;
  const acceleration = throttle * 278 + (boosting ? 390 : 0) - brake * 720 - drag;
  player.speed = clamp(player.speed + acceleration * dt, 0, boosting ? BOOST_SPEED : MAX_SPEED);
  if (boosting) player.boost = Math.max(0, player.boost - 31 * dt);
  else player.boost = Math.min(100, player.boost + 11 * dt);

  const lateralAcceleration = steer * (drifting ? 500 : 330);
  const lateralDamping = drifting ? 2.3 : 6.2;
  player.lateralSpeed += lateralAcceleration * dt;
  player.lateralSpeed *= Math.max(0, 1 - lateralDamping * dt);
  player.lane = clamp(player.lane + player.lateralSpeed * dt, -43, 43);
  if (Math.abs(player.lane) > 34) player.speed = Math.max(0, player.speed - 115 * dt);
  player.driftAngle = clamp(player.lateralSpeed / 680, -0.38, 0.38);

  const oldDistance = player.distance;
  const oldElapsed = race.elapsed - dt;
  player.distance += player.speed * dt;
  while (race.lapsCompleted < LAPS_TO_WIN && player.distance >= (race.lapsCompleted + 1) * TRACK_LENGTH) {
    const finishDistance = (race.lapsCompleted + 1) * TRACK_LENGTH;
    const fraction = (finishDistance - oldDistance) / Math.max(0.0001, player.distance - oldDistance);
    const crossingTime = oldElapsed + dt * clamp(fraction, 0, 1);
    const lapTime = crossingTime - race.lapMarker;
    race.lapTimes.push(lapTime);
    race.bestLap = race.bestLap === 0 ? lapTime : Math.min(race.bestLap, lapTime);
    race.lapMarker = crossingTime;
    race.lapsCompleted++;
    race.lap = Math.min(LAPS_TO_WIN, race.lapsCompleted + 1);
  }

  for (const rival of race.rivals) {
    const pace = rival.pace + Math.sin(race.elapsed * 0.63 + rival.phase) * 9;
    rival.distance += pace * dt;
    rival.drift = Math.sin(race.elapsed * 1.7 + rival.phase) * 0.08;
  }

  if (race.lapsCompleted >= LAPS_TO_WIN) {
    race.mode = 'results';
    race.finishTime = race.lapTimes.reduce((sum, value) => sum + value, 0);
    player.speed = 0;
    const behind = race.rivals.filter((rival) => rival.distance > player.distance).length;
    race.place = behind + 1;
  }
  return race;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—:——.——';
  const minutes = Math.floor(seconds / 60);
  const wholeSeconds = Math.floor(seconds % 60);
  const centiseconds = Math.floor((seconds - Math.floor(seconds)) * 100);
  return `${minutes}:${String(wholeSeconds).padStart(2, '0')}.${String(centiseconds).padStart(2, '0')}`;
}
