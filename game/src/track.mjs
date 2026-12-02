export const TRACK_KNOTS = [
  [276, 129], [362, 94], [482, 82], [611, 91], [725, 108], [835, 112],
  [941, 103], [1034, 138], [1090, 203], [1102, 285], [1071, 356], [1018, 407],
  [944, 423], [886, 444], [861, 478], [887, 513], [932, 544], [956, 581],
  [927, 612], [851, 621], [771, 601], [690, 564], [601, 545], [505, 548],
  [410, 582], [326, 606], [248, 588], [180, 542], [139, 473], [133, 393],
  [157, 317], [201, 254], [252, 208], [270, 168],
];

const SAMPLES_PER_SEGMENT = 12;
const point = (index) => TRACK_KNOTS[(index + TRACK_KNOTS.length) % TRACK_KNOTS.length];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

const samples = [];
for (let i = 0; i < TRACK_KNOTS.length; i++) {
  for (let step = 0; step < SAMPLES_PER_SEGMENT; step++) {
    samples.push(catmull(point(i - 1), point(i), point(i + 1), point(i + 2), step / SAMPLES_PER_SEGMENT));
  }
}

const cumulative = [0];
for (let i = 0; i < samples.length; i++) {
  const a = samples[i];
  const b = samples[(i + 1) % samples.length];
  cumulative.push(cumulative[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
}
export const TRACK_LENGTH = cumulative[cumulative.length - 1];
export const TRACK_SAMPLES = samples;

export function pointAtDistance(distance) {
  const wrapped = ((distance % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  let lo = 0;
  let hi = cumulative.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cumulative[mid] <= wrapped) lo = mid;
    else hi = mid;
  }
  const span = cumulative[lo + 1] - cumulative[lo] || 1;
  const t = (wrapped - cumulative[lo]) / span;
  const a = samples[lo % samples.length];
  const b = samples[(lo + 1) % samples.length];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const heading = Math.atan2(dy, dx);
  return {
    x: a[0] + dx * t,
    y: a[1] + dy * t,
    heading,
    normalX: -Math.sin(heading),
    normalY: Math.cos(heading),
    progress: wrapped / TRACK_LENGTH,
  };
}

export function trackPointAt(distance, lane = 0) {
  const p = pointAtDistance(distance);
  return { ...p, x: p.x + p.normalX * lane, y: p.y + p.normalY * lane };
}
