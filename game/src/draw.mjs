import { TRACK_SAMPLES, pointAtDistance } from './track.mjs';
import { formatTime, LAPS_TO_WIN } from './race.mjs';

const W = 1280;
const H = 720;
const TAU = Math.PI * 2;
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const CAR_COLORS = ['#ff735c', '#ffd166', '#a88bfa', '#61d4c8', '#f2f0df'];

function pathCenter(ctx) {
  ctx.beginPath();
  TRACK_SAMPLES.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
}

function pathOffset(ctx, offset) {
  ctx.beginPath();
  TRACK_SAMPLES.forEach(([x, y], index) => {
    // Track samples already describe the centerline; estimate the local normal from neighbors.
    const before = TRACK_SAMPLES[(index - 1 + TRACK_SAMPLES.length) % TRACK_SAMPLES.length];
    const after = TRACK_SAMPLES[(index + 1) % TRACK_SAMPLES.length];
    const angle = Math.atan2(after[1] - before[1], after[0] - before[0]);
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    if (index) ctx.lineTo(x + nx * offset, y + ny * offset);
    else ctx.moveTo(x + nx * offset, y + ny * offset);
  });
  ctx.closePath();
}

function strokeCenter(ctx, color, width, dash = []) {
  pathCenter(ctx);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function strokeOffset(ctx, offset, color, width, dash = []) {
  pathOffset(ctx, offset);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function label(ctx, value, x, y, size, color, weight = 600, align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function panel(ctx, x, y, w, h, radius = 15, color = 'rgba(9, 28, 39, .88)', edge = 'rgba(221,239,232,.16)') {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawOcean(ctx, time) {
  const gradient = ctx.createLinearGradient(0, 0, 1280, 720);
  gradient.addColorStop(0, '#0a3344');
  gradient.addColorStop(.48, '#14536a');
  gradient.addColorStop(1, '#0a2d41');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);
  for (let row = 0; row < 13; row++) {
    const y = 26 + row * 57;
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 8) {
      const wave = Math.sin(x * .013 + row * 1.7 + time * .42) * 3 + Math.sin(x * .006 - row + time * .22) * 2;
      if (x === -20) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.strokeStyle = row % 3 === 0 ? 'rgba(151,220,213,.11)' : 'rgba(80,175,190,.09)';
    ctx.lineWidth = row % 3 === 0 ? 2 : 1;
    ctx.stroke();
  }
  const sheen = ctx.createRadialGradient(1075, 110, 12, 1075, 110, 360);
  sheen.addColorStop(0, 'rgba(246, 196, 129, .21)');
  sheen.addColorStop(1, 'rgba(246, 196, 129, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(715, 0, 565, 420);
}

function trackDistanceTo(x, y) {
  let best = Infinity;
  for (let i = 0; i < TRACK_SAMPLES.length; i += 3) {
    const p = TRACK_SAMPLES[i];
    best = Math.min(best, Math.hypot(x - p[0], y - p[1]));
  }
  return best;
}

function drawPine(ctx, x, y, scale, tone) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(4, 24, 29, .22)';
  ctx.beginPath();
  ctx.ellipse(3, 10, 11, 5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#695d47';
  ctx.fillRect(-2, 0, 4, 11);
  for (let layer = 0; layer < 3; layer++) {
    ctx.beginPath();
    ctx.moveTo(0, -18 + layer * 8);
    ctx.lineTo(-10 + layer * 2, 3 + layer * 3);
    ctx.lineTo(10 - layer * 2, 3 + layer * 3);
    ctx.closePath();
    ctx.fillStyle = layer === 0 ? tone : (layer === 1 ? '#477052' : '#385d49');
    ctx.fill();
  }
  ctx.restore();
}

function drawLand(ctx, time) {
  pathOffset(ctx, -148);
  const island = ctx.createLinearGradient(220, 100, 1040, 620);
  island.addColorStop(0, '#8a9872');
  island.addColorStop(.45, '#657f63');
  island.addColorStop(1, '#4a705b');
  ctx.fillStyle = island;
  ctx.fill();
  strokeOffset(ctx, -148, '#d7c69b', 8);
  strokeOffset(ctx, -141, 'rgba(244,226,180,.55)', 2);

  pathOffset(ctx, 46);
  ctx.fillStyle = '#637e5d';
  ctx.fill();
  pathOffset(ctx, 51);
  ctx.strokeStyle = '#d8c498';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.save();
  pathOffset(ctx, 48);
  ctx.clip();
  const field = ctx.createLinearGradient(350, 160, 850, 600);
  field.addColorStop(0, 'rgba(167,173,112,.28)');
  field.addColorStop(1, 'rgba(24,69,60,.20)');
  ctx.fillStyle = field;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 92; i++) {
    const x = 222 + ((i * 137 + 61) % 842);
    const y = 158 + ((i * 83 + 29) % 432);
    if (trackDistanceTo(x, y) < 84) continue;
    const scale = .62 + ((i * 17) % 7) * .09;
    drawPine(ctx, x, y, scale, i % 4 === 0 ? '#74895f' : '#56765a');
  }
  // A sheltered lagoon, tiny pier and salt-marsh contour lines make the infield read as coast.
  ctx.beginPath();
  ctx.ellipse(645, 344, 118, 47, -.14, 0, TAU);
  const lagoon = ctx.createLinearGradient(540, 315, 740, 385);
  lagoon.addColorStop(0, '#3a8a91');
  lagoon.addColorStop(1, '#1c6475');
  ctx.fillStyle = lagoon;
  ctx.fill();
  ctx.strokeStyle = 'rgba(222, 213, 169, .62)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(230,235,194,.23)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(645, 344, 80 + i * 9, 29 + i * 4, -.14, .15, 2.7);
    ctx.stroke();
  }
  ctx.fillStyle = '#c6ae7f';
  ctx.fillRect(725, 338, 54, 7);
  ctx.fillRect(769, 333, 7, 19);
  ctx.fillStyle = '#776d50';
  ctx.fillRect(729, 347, 3, 10);
  ctx.fillRect(744, 347, 3, 10);
  ctx.fillRect(759, 347, 3, 10);

  // Wind-bent salt grass glints on the broad infield.
  for (let i = 0; i < 25; i++) {
    const x = 394 + (i * 71 % 470);
    const y = 226 + (i * 47 % 288);
    if (trackDistanceTo(x, y) < 112 || Math.hypot((x - 645) * .8, y - 344) < 120) continue;
    ctx.strokeStyle = i % 2 ? 'rgba(207,201,141,.22)' : 'rgba(29,74,58,.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.quadraticCurveTo(x + 5, y, x + 12, y - 3);
    ctx.stroke();
  }
  ctx.restore();

  // Coastal bluffs and a few whitecaps outside the racing surface.
  ctx.globalAlpha = .45;
  for (let i = 0; i < 12; i++) {
    const x = 78 + i * 103;
    const y = 660 - ((i * 47) % 85);
    ctx.fillStyle = i % 2 ? '#d6c398' : '#b7af87';
    ctx.beginPath();
    ctx.ellipse(x, y, 18 + i % 4 * 4, 7, -.2, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRoad(ctx) {
  strokeOffset(ctx, -44, 'rgba(9, 30, 36, .28)', 106);
  strokeCenter(ctx, '#aa9b79', 98);
  strokeCenter(ctx, '#d7c08e', 91);
  strokeCenter(ctx, '#303b40', 82);
  strokeCenter(ctx, '#263238', 76);
  strokeOffset(ctx, -36, '#f06d58', 7, [20, 13]);
  strokeOffset(ctx, -36, '#f5e8cf', 7, [9, 24]);
  strokeOffset(ctx, 36, '#f06d58', 7, [20, 13]);
  strokeOffset(ctx, 36, '#f5e8cf', 7, [9, 24]);
  strokeCenter(ctx, 'rgba(222,232,218,.38)', 1.5, [12, 18]);
}

function drawFinishLine(ctx) {
  const p = pointAtDistance(0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.heading);
  const tile = 8;
  for (let col = 0; col < 2; col++) {
    for (let row = -5; row <= 5; row++) {
      ctx.fillStyle = (col + row + 10) % 2 === 0 ? '#f5f3e8' : '#1b2529';
      ctx.fillRect(-tile + col * tile, row * tile, tile, tile);
    }
  }
  ctx.restore();
  const post = pointAtDistance(0, 56);
  ctx.fillStyle = '#f1e8d0';
  ctx.fillRect(post.x - 3, post.y - 25, 6, 50);
  ctx.fillStyle = '#ef7158';
  ctx.fillRect(post.x - 3, post.y - 25, 6, 10);
  const post2 = pointAtDistance(0, -56);
  ctx.fillStyle = '#f1e8d0';
  ctx.fillRect(post2.x - 3, post2.y - 25, 6, 50);
  ctx.fillStyle = '#ef7158';
  ctx.fillRect(post2.x - 3, post2.y + 15, 6, 10);
}

function drawCar(ctx, x, y, heading, color, options = {}) {
  const drift = options.drift || 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading + drift);
  ctx.fillStyle = 'rgba(3,15,20,.32)';
  ctx.beginPath();
  ctx.ellipse(-1, 4, 21, 12, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#10191d';
  for (const wheelX of [-9, 9]) {
    ctx.beginPath();
    ctx.roundRect(wheelX - 6, -11, 12, 5, 2);
    ctx.roundRect(wheelX - 6, 6, 12, 5, 2);
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.lineTo(13, -7.5);
  ctx.lineTo(-11, -8.5);
  ctx.lineTo(-17, -5.5);
  ctx.lineTo(-18, 5.5);
  ctx.lineTo(-11, 8.5);
  ctx.lineTo(13, 7.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = options.player ? '#fff0d8' : 'rgba(255,255,255,.77)';
  ctx.fillRect(-7, -7.5, 4, 15);
  ctx.fillStyle = '#f2e9d8';
  ctx.beginPath();
  ctx.moveTo(8, -5.6);
  ctx.lineTo(13, -4.4);
  ctx.lineTo(15, 0);
  ctx.lineTo(13, 4.4);
  ctx.lineTo(8, 5.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#173a45';
  ctx.beginPath();
  ctx.roundRect(-1, -5, 8, 10, 3);
  ctx.fill();
  ctx.fillStyle = options.player ? '#fff5e7' : '#fff4ce';
  ctx.fillRect(16, -3.5, 2.5, 2.2);
  ctx.fillRect(16, 1.3, 2.5, 2.2);
  if (options.boost) {
    ctx.fillStyle = 'rgba(255,190,91,.8)';
    ctx.beginPath();
    ctx.moveTo(-18, -4);
    ctx.lineTo(-28 - Math.sin(options.time * 24) * 4, 0);
    ctx.lineTo(-18, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCars(ctx, race) {
  for (const rival of race.rivals) {
    const p = pointAtDistance(rival.distance);
    const lane = rival.lane + Math.sin(race.elapsed * .35 + rival.phase) * 4;
    drawCar(ctx, p.x + p.normalX * lane, p.y + p.normalY * lane, p.heading, rival.color, { drift: rival.drift });
  }
  const p = pointAtDistance(race.player.distance);
  const player = race.player;
  drawCar(ctx, p.x + p.normalX * player.lane, p.y + p.normalY * player.lane, p.heading, '#f76e50', {
    player: true,
    drift: player.driftAngle,
    boost: player.speed > 100 && player.boost < 99.5,
    time: race.elapsed,
  });
}

function drawWorld(ctx, race) {
  drawOcean(ctx, race.elapsed);
  drawLand(ctx, race.elapsed);
  drawRoad(ctx);
  drawFinishLine(ctx);
  drawCars(ctx, race);
  // Tiny location labels are deliberately outside the HUD's sight lines.
  label(ctx, 'CAPE SOL', 1057, 471, 10, 'rgba(244,235,211,.7)', 700, 'center');
  label(ctx, 'NORTH SHORE', 478, 108, 9, 'rgba(239,231,203,.68)', 700, 'center');
}

function drawHeader(ctx, race) {
  panel(ctx, 28, 22, 1224, 78, 17, 'rgba(7, 24, 33, .91)', 'rgba(198,227,219,.22)');
  ctx.fillStyle = '#f17a5a';
  ctx.beginPath();
  ctx.arc(62, 61, 17, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#102c37';
  ctx.beginPath();
  ctx.arc(62, 61, 10, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#f4d79b';
  ctx.beginPath();
  ctx.arc(62, 61, 4, 0, TAU);
  ctx.fill();
  label(ctx, 'SOLSTICE', 91, 50, 23, '#f4f1e7', 850);
  label(ctx, 'COASTAL GRAND PRIX', 92, 75, 9, '#9db6b5', 750);

  ctx.strokeStyle = 'rgba(210,233,224,.18)';
  ctx.beginPath(); ctx.moveTo(328, 39); ctx.lineTo(328, 83); ctx.stroke();
  label(ctx, 'LAP', 360, 43, 9, '#9db6b5', 750);
  label(ctx, `${String(Math.min(race.lap, LAPS_TO_WIN)).padStart(2, '0')}  /  03`, 360, 69, 22, '#f5f0df', 760);

  ctx.beginPath(); ctx.moveTo(490, 39); ctx.lineTo(490, 83); ctx.stroke();
  label(ctx, 'RACE TIME', 520, 43, 9, '#9db6b5', 750);
  label(ctx, formatTime(race.elapsed), 520, 69, 20, '#f5f0df', 700);
  ctx.beginPath(); ctx.moveTo(682, 39); ctx.lineTo(682, 83); ctx.stroke();
  label(ctx, 'BEST LAP', 710, 43, 9, '#9db6b5', 750);
  label(ctx, formatTime(race.bestLap), 710, 69, 20, '#f5f0df', 700);

  const speed = Math.round(race.player.speed * .43);
  label(ctx, String(speed).padStart(3, '0'), 1112, 60, 34, '#f7f1df', 800, 'right');
  label(ctx, 'KM/H', 1120, 80, 9, '#a2bbb6', 750);
  panel(ctx, 1152, 42, 78, 37, 10, 'rgba(225,238,220,.08)', 'rgba(225,238,220,.10)');
  label(ctx, 'P' + (race.place || '—'), 1191, 61, 16, '#f4d79b', 800, 'center');
}

function drawBoost(ctx, race) {
  panel(ctx, 34, 630, 316, 57, 13, 'rgba(7,24,33,.82)', 'rgba(198,227,219,.15)');
  label(ctx, 'BOOST', 51, 648, 9, '#9bb6b2', 800);
  label(ctx, 'SHIFT', 324, 648, 8, '#829d9d', 700, 'right');
  ctx.fillStyle = 'rgba(225,239,225,.12)';
  ctx.beginPath(); ctx.roundRect(51, 661, 273, 7, 4); ctx.fill();
  ctx.fillStyle = race.player.boost > 15 ? '#f4d18e' : '#f17a5a';
  ctx.beginPath(); ctx.roundRect(51, 661, 273 * race.player.boost / 100, 7, 4); ctx.fill();
  label(ctx, 'W / ↑  ACCEL   ·   S / ↓  BRAKE   ·   SPACE  DRIFT', 386, 659, 10, 'rgba(243,240,222,.78)', 700);
  label(ctx, 'HOLD CLICK TO THROTTLE  ·  MOVE TO STEER  ·  RIGHT CLICK DRIFT', 386, 679, 9, 'rgba(189,211,202,.76)', 600);
}

function button(ctx, x, y, w, h, text, accent = false) {
  panel(ctx, x, y, w, h, 12, accent ? '#f27a59' : 'rgba(237,238,217,.09)', accent ? '#f7a37d' : 'rgba(237,238,217,.22)');
  label(ctx, text, x + w / 2, y + h / 2, 13, accent ? '#102a33' : '#f4f1e7', 850, 'center');
}

function drawTitle(ctx, race) {
  ctx.fillStyle = 'rgba(4,20,29,.27)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 48, 156, 437, 430, 21, 'rgba(7,25,34,.94)', 'rgba(219,235,219,.24)');
  label(ctx, 'A NEW COASTLINE. ONE LAST LIGHT.', 78, 193, 10, '#90b8ad', 800);
  label(ctx, 'SOLSTICE', 75, 250, 43, '#f3eee0', 850);
  label(ctx, 'GP', 77, 301, 48, '#f47b59', 850);
  label(ctx, 'TIDAL RUN  /  CIRCUIT 07', 80, 347, 12, '#f3d59b', 800);
  ctx.strokeStyle = 'rgba(217,232,216,.16)';
  ctx.beginPath(); ctx.moveTo(78, 371); ctx.lineTo(452, 371); ctx.stroke();
  label(ctx, 'Three laps between the cliffs and the sea.', 80, 395, 14, '#dce5d8', 500);
  label(ctx, 'Carry speed through the bends. Drift to charge.', 80, 419, 12, '#9ebbb2', 500);
  button(ctx, 78, 449, 211, 51, 'START RACE  ·  ENTER', true);
  label(ctx, 'ARROWS / WASD DRIVE    ·    P / ESC PAUSE', 80, 526, 10, '#d3dcca', 700);
  label(ctx, 'SPACE DRIFT    ·    SHIFT BOOST    ·    CLICK TO DRIVE', 80, 547, 9, '#92ada7', 650);
  label(ctx, 'SEASIDE GRAND PRIX   /   OPEN WHEEL  /   3 LAPS', 80, 573, 9, '#718e8d', 700);
  label(ctx, 'BEST', 1187, 616, 9, '#a9c1b7', 750, 'center');
  label(ctx, formatTime(race.bestLap), 1187, 638, 15, '#f5e7c4', 750, 'center');
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(2,14,21,.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 430, 222, 420, 286, 22, 'rgba(8,27,37,.97)', 'rgba(221,236,221,.24)');
  label(ctx, 'RACE PAUSED', 640, 273, 12, '#f3d59b', 800, 'center');
  label(ctx, 'Take a breath.', 640, 321, 27, '#f3eee0', 750, 'center');
  button(ctx, 492, 362, 296, 52, 'RESUME  ·  P / ESC', true);
  button(ctx, 492, 429, 296, 46, 'RESTART  ·  R');
  label(ctx, 'YOUR LINE IS STILL WAITING.', 640, 487, 9, '#95aaa3', 700, 'center');
}

function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(3,17,25,.34)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 388, 145, 504, 470, 22, 'rgba(7,25,34,.96)', 'rgba(222,235,220,.27)');
  label(ctx, 'TIDAL RUN  /  FINISH', 640, 183, 10, '#9cb8ad', 800, 'center');
  label(ctx, 'CHECKERED.', 640, 221, 31, '#f3eee0', 850, 'center');
  label(ctx, `P${race.place || 1}  ·  ${formatTime(race.finishTime)}`, 640, 258, 17, '#f3d59b', 750, 'center');
  ctx.strokeStyle = 'rgba(217,232,216,.16)';
  ctx.beginPath(); ctx.moveTo(430, 285); ctx.lineTo(850, 285); ctx.stroke();
  label(ctx, 'LAP', 443, 309, 9, '#89a7a4', 750);
  label(ctx, 'TIME', 836, 309, 9, '#89a7a4', 750, 'right');
  race.lapTimes.forEach((time, index) => {
    const y = 341 + index * 36;
    label(ctx, `0${index + 1}`, 447, y, 14, '#e6e5d4', 750);
    label(ctx, formatTime(time), 836, y, 15, '#f2eee0', 700, 'right');
    if (time === race.bestLap) {
      label(ctx, 'BEST', 754, y, 8, '#f3bd77', 800, 'right');
    }
  });
  panel(ctx, 430, 455, 420, 53, 12, 'rgba(237,238,217,.07)', 'rgba(237,238,217,.12)');
  label(ctx, `BEST LAP   ${formatTime(race.bestLap)}`, 640, 481, 12, '#f4d89b', 800, 'center');
  button(ctx, 430, 531, 202, 49, 'RACE AGAIN  ·  ENTER', true);
  button(ctx, 648, 531, 202, 49, 'BACK TO TITLE');
  label(ctx, 'THE SUN SETS. THE LAP TIME STAYS.', 640, 596, 9, '#8ba59e', 700, 'center');
}

export function drawFrame(ctx, race) {
  ctx.clearRect(0, 0, W, H);
  drawWorld(ctx, race);
  drawHeader(ctx, race);
  drawBoost(ctx, race);
  if (race.mode === 'title') drawTitle(ctx, race);
  else if (race.mode === 'paused') drawPause(ctx);
  else if (race.mode === 'results') drawResults(ctx, race);
}

export const HIT_AREAS = {
  start: { x: 78, y: 449, w: 211, h: 51 },
  resume: { x: 492, y: 362, w: 296, h: 52 },
  restart: { x: 492, y: 429, w: 296, h: 46 },
  raceAgain: { x: 430, y: 531, w: 202, h: 49 },
  title: { x: 648, y: 531, w: 202, h: 49 },
};
