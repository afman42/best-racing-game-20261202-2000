import test from 'node:test';
import assert from 'node:assert/strict';

async function raceApi() {
  try {
    return await import('../game/src/race.mjs');
  } catch {
    return null;
  }
}

test('a seeded race creates the same rival grid every time', async () => {
  const api = await raceApi();
  assert.ok(api, 'race simulation module should exist');
  assert.equal(typeof api.createRace, 'function');
  assert.deepEqual(api.createRace(17).rivals, api.createRace(17).rivals);
});

test('the player finishes exactly three timed laps and enters results', async () => {
  const api = await raceApi();
  assert.ok(api, 'race simulation module should exist');
  const race = api.createRace(1);
  api.startRace(race);
  for (let i = 0; i < 6000 && race.mode === 'racing'; i++) {
    api.stepRace(race, { throttle: 1, brake: 0, steer: 0, drift: false, boost: false });
  }
  assert.equal(race.mode, 'results');
  assert.equal(race.lapsCompleted, 3);
  assert.equal(race.lapTimes.length, 3);
  assert.equal(race.lap, 3);
  assert.ok(race.bestLap > 0);
  assert.equal(race.bestLap, Math.min(...race.lapTimes));
});

test('paused races do not advance the player or lap timer', async () => {
  const api = await raceApi();
  assert.ok(api, 'race simulation module should exist');
  const race = api.createRace(9);
  api.startRace(race);
  api.stepRace(race, { throttle: 1 });
  api.pauseRace(race);
  const snapshot = structuredClone({ distance: race.player.distance, elapsed: race.elapsed });
  for (let i = 0; i < 120; i++) api.stepRace(race, { throttle: 1 });
  assert.deepEqual({ distance: race.player.distance, elapsed: race.elapsed }, snapshot);
});
