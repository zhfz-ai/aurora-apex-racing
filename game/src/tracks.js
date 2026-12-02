// Three hand-shaped circuits. Each track is a list of road sections:
// [enter, hold, leave, curve, hill] in segments, so a corner eases in,
// bites, then releases — braking early is rewarded, coasting wide is not.

export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;
export const ROAD_WIDTH = 2100;

export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export const TRACKS = [
  {
    id: 'fjord',
    name: 'NEON FJORD',
    tagline: 'Aurora straights, lighthouse hairpin',
    laps: 3,
    skyTop: '#04122e', skyMid: '#0a2a52', skyLow: '#14606e',
    fog: '#0d3a52', sun: '#eaf6ff', sunX: 0.78, sunY: 0.16,
    farPeak: '#12283f', nearPeak: '#0a1a2c', snow: '#cfe8f5',
    groundLight: '#0d2b33', groundDark: '#0a232b',
    roadLight: '#2b3444', roadDark: '#262e3d',
    edgeA: '#00e5ff', edgeB: '#ff2e88', lane: '#d9f4ff',
    scenery: 'pine', ambient: 'aurora', seed: 1103,
    sections: [
      [25, 25, 25, 0, 12], [30, 30, 30, 2, 20], [25, 25, 25, 0, -14],
      [20, 25, 20, -3, 8], [18, 22, 18, 4, 26], [30, 30, 30, 0, -22],
      [22, 28, 22, -5, 6], [26, 26, 26, 3, 18], [20, 20, 20, 0, -10],
      [16, 20, 16, 6, 4], [28, 28, 28, -2, -18], [24, 24, 24, 0, 0],
    ],
  },
  {
    id: 'canyon',
    name: 'EMBER CANYON',
    tagline: 'Sunset mesas, dust-blind esses',
    laps: 3,
    skyTop: '#2b0f3a', skyMid: '#7a2348', skyLow: '#e86a3c',
    fog: '#8a4638', sun: '#ffd9a0', sunX: 0.24, sunY: 0.30,
    farPeak: '#5c2a3a', nearPeak: '#3d1c28', snow: '#e8a37c',
    groundLight: '#6e3a26', groundDark: '#63331f',
    roadLight: '#3a3238', roadDark: '#332b31',
    edgeA: '#ffb347', edgeB: '#ff4757', lane: '#ffe6c4',
    scenery: 'mesa', ambient: 'dust', seed: 2207,
    sections: [
      [22, 22, 22, 0, 6], [18, 24, 18, 5, 14], [18, 24, 18, -5, -8],
      [26, 26, 26, 2, 22], [16, 20, 16, -6, 4], [30, 30, 30, 0, -20],
      [20, 26, 20, 4, 10], [20, 26, 20, -4, 16], [24, 24, 24, 0, -12],
      [15, 18, 15, 7, 2], [26, 26, 26, -3, -6], [22, 22, 22, 0, 0],
    ],
  },
  {
    id: 'sakura',
    name: 'SAKURA CIRCUIT',
    tagline: 'Dawn petals, shrine-gate chicane',
    laps: 3,
    skyTop: '#1c2a5e', skyMid: '#5e4a8a', skyLow: '#f2a0b5',
    fog: '#7a5a7e', sun: '#fff1d6', sunX: 0.62, sunY: 0.24,
    farPeak: '#3a3468', nearPeak: '#28224e', snow: '#f5c8d8',
    groundLight: '#2e4a3a', groundDark: '#27402f',
    roadLight: '#33304a', roadDark: '#2c2942',
    edgeA: '#ff9ec6', edgeB: '#7ee8fa', lane: '#ffeef5',
    scenery: 'sakura', ambient: 'petals', seed: 3313,
    sections: [
      [24, 24, 24, 0, 10], [20, 26, 20, -4, 18], [24, 24, 24, 3, -16],
      [16, 20, 16, 6, 6], [16, 20, 16, -6, 12], [28, 28, 28, 0, -18],
      [22, 28, 22, 4, 20], [18, 22, 18, -3, -8], [26, 26, 26, 2, 8],
      [15, 18, 15, -7, 0], [24, 24, 24, 3, -10], [22, 22, 22, 0, 0],
    ],
  },
];

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    sprites: [],
    cars: [],
    boostPad: null,
    p1: { world: { x: 0, y: lastY(segments), z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
    fog: 0,
    clip: 0,
  });
}

function addRoad(segments, enter, hold, leave, curve, hill) {
  const startY = lastY(segments);
  const endY = startY + hill * SEGMENT_LENGTH;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, curve * (n / enter), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, curve * (1 - n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

function scatterScenery(segments, track) {
  const rand = seededRandom(track.seed);
  const kinds = {
    pine: ['pine', 'pine', 'pine', 'rock', 'lamp', 'pine'],
    mesa: ['cactus', 'rock', 'mesaRock', 'lamp', 'cactus', 'rock'],
    sakura: ['sakura', 'sakura', 'lantern', 'rock', 'lamp', 'sakura'],
  }[track.scenery];
  for (let i = 12; i < segments.length; i++) {
    const seg = segments[i];
    if (rand() < 0.72) {
      seg.sprites.push({ type: kinds[(rand() * kinds.length) | 0], offset: -(1.7 + rand() * 2.6), scale: 0.8 + rand() * 0.9 });
    }
    if (rand() < 0.72) {
      seg.sprites.push({ type: kinds[(rand() * kinds.length) | 0], offset: 1.7 + rand() * 2.6, scale: 0.8 + rand() * 0.9 });
    }
    if (Math.abs(seg.curve) >= 4 && i % 15 === 0) {
      seg.sprites.push({ type: 'chevron', offset: seg.curve > 0 ? -1.45 : 1.45, scale: 1, dir: seg.curve > 0 ? 1 : -1 });
    }
  }
  // Start-line furniture just ahead of the grid: gantry over the chequered
  // line, grandstands flanking the straight.
  const start = segments[17];
  start.sprites.push({ type: 'grandstand', offset: -3.6, scale: 1.15 });
  start.sprites.push({ type: 'grandstand', offset: 3.6, scale: 1.15 });
  segments[14].sprites.push({ type: 'gantry', offset: 0, scale: 1 });
  if (segments[46]) segments[46].sprites.push({ type: 'sign', offset: -2.1, scale: 0.9 });
  if (segments[210]) segments[210].sprites.push({ type: 'sign', offset: 2.1, scale: 0.9 });
  if (segments[430]) segments[430].sprites.push({ type: 'sign', offset: -2.1, scale: 0.9 });
  // Boost pads sit on corner exits: take the wide line, earn the flame.
  for (let i = 60; i < segments.length - 30; i += 95) {
    const seg = segments[i];
    seg.boostPad = { offset: seg.curve >= 0 ? 0.55 : -0.55, takenLap: -1 };
  }
}

export function buildTrack(track) {
  const segments = [];
  for (const [enter, hold, leave, curve, hill] of track.sections) {
    addRoad(segments, enter, hold, leave, curve, hill);
  }
  // Flatten the run back to the start line so lap crossings are clean.
  const flat = 30;
  const startY = lastY(segments);
  for (let n = 0; n < flat; n++) {
    addSegment(segments, 0, easeInOut(startY, 0, n / flat));
  }
  scatterScenery(segments, track);
  return { segments, trackLength: segments.length * SEGMENT_LENGTH };
}

export function segmentAt(segments, z) {
  const n = segments.length;
  const idx = Math.floor(z / SEGMENT_LENGTH) % n;
  return segments[(idx + n) % n];
}

// A closed 2D outline of the circuit for the minimap. Each track keeps a
// hand-drawn silhouette (fjord kidney, canyon switchbacks, sakura loop with
// a chicane notch) smoothed through its control points.
const OUTLINE_SHAPES = {
  fjord: [[0.30,0.96],[0.16,0.78],[0.20,0.52],[0.08,0.30],[0.24,0.10],[0.52,0.16],[0.66,0.34],[0.88,0.28],[0.94,0.52],[0.76,0.72],[0.82,0.92],[0.55,0.86]],
  canyon: [[0.24,0.94],[0.10,0.66],[0.34,0.54],[0.18,0.30],[0.40,0.08],[0.66,0.22],[0.58,0.44],[0.88,0.36],[0.92,0.64],[0.68,0.78],[0.74,0.94],[0.48,0.84]],
  sakura: [[0.36,0.94],[0.14,0.74],[0.18,0.42],[0.38,0.16],[0.64,0.10],[0.86,0.30],[0.72,0.50],[0.90,0.66],[0.74,0.90],[0.54,0.78]],
};

export function trackOutline(track) {
  const control = OUTLINE_SHAPES[track.id] || OUTLINE_SHAPES.fjord;
  const points = [];
  const n = control.length;
  for (let i = 0; i < n; i++) {
    const p0 = control[(i + n - 1) % n];
    const p1 = control[i];
    const p2 = control[(i + 1) % n];
    const p3 = control[(i + 2) % n];
    for (let step = 0; step < 14; step++) {
      const t = step / 14;
      const t2 = t * t;
      const t3 = t2 * t;
      const catmull = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      points.push({ x: catmull(p0[0], p1[0], p2[0], p3[0]), y: catmull(p0[1], p1[1], p2[1], p3[1]) });
    }
  }
  return points;
}
