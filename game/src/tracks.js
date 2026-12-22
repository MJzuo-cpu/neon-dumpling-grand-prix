// Track building for Neon Dumpling Grand Prix.
//
// A track is a closed loop of road segments. Each segment knows its curve
// (how hard the road bends), its height (hills), its colours, and the
// roadside sprites, item boxes and golden dumplings that sit on it.
// Three named circuits plus a reverse toggle give six layouts; the cup
// mode strings the three forward layouts together.

export const SEGMENT_LENGTH = 200;
export const RUMBLE_LENGTH = 3;
export const ROAD_WIDTH = 1500;
export const LANES = 3;

const CURVE = { none: 0, easy: 2, medium: 4, hard: 6, hairpin: 8 };
const HILL = { none: 0, low: 22, medium: 44, high: 70 };

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { y: lastY(segments), z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
    sprites: [],
    boxes: [],
    dumplings: [],
    slicks: [],
    cars: [],
    fog: 0,
    clip: 0,
    looped: false,
    color: Math.floor(n / RUMBLE_LENGTH) % 2 === 0 ? 'light' : 'dark',
  });
}

function easeIn(a, b, t) { return a + (b - a) * t * t; }
function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

function addRoad(segments, enter, hold, leave, curve, hill) {
  const startY = lastY(segments);
  const endY = startY + hill * SEGMENT_LENGTH;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

function addStraight(segments, length = 30) {
  addRoad(segments, length, length, length, CURVE.none, HILL.none);
}

function addCurve(segments, length, curve, hill = HILL.none) {
  addRoad(segments, length, length, length, curve, hill);
}

function addHill(segments, length, hill) {
  addRoad(segments, length, length, length, CURVE.none, hill);
}

function addSCurves(segments) {
  addRoad(segments, 28, 28, 28, -CURVE.easy, HILL.none);
  addRoad(segments, 28, 28, 28, CURVE.medium, HILL.medium);
  addRoad(segments, 28, 28, 28, CURVE.easy, -HILL.low);
  addRoad(segments, 28, 28, 28, -CURVE.easy, HILL.medium);
  addRoad(segments, 28, 28, 28, -CURVE.medium, -HILL.medium);
}

function addDownhillToEnd(segments, length = 60) {
  addRoad(segments, length, length, length, -CURVE.easy, -lastY(segments) / SEGMENT_LENGTH);
}

// Deterministic pseudo-random generator so every run of a track decorates
// identically (screenshots and replays match, no Math.random in layout).
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const SIGNS = ['DUMPLING', 'NOODLE BAR', 'CHILI!', 'BUBBLE TEA', 'NEON GP', 'STEAMER', 'LANTERNS', 'HOT POT', 'SPRING ROLL', 'TOFU'];

function decorate(segments, theme, seed) {
  const rand = seededRandom(seed);
  const total = segments.length;
  for (let n = 12; n < total; n++) {
    const seg = segments[n];
    const side = n % 2 === 0 ? -1 : 1;
    // Lantern poles march along both edges so speed reads at a glance.
    if (n % 6 === 0) {
      seg.sprites.push({ kind: 'lantern', offset: -1.55, scale: 1.3 });
      seg.sprites.push({ kind: 'lantern', offset: 1.55, scale: 1.3 });
    }
    // Food stalls, steamers and neon signs fill the mid-ground.
    if (n % 9 === 4) {
      seg.sprites.push({ kind: 'stall', offset: side * (2.6 + rand() * 0.9), scale: 1.55, sign: SIGNS[Math.floor(rand() * SIGNS.length)], hue: Math.floor(rand() * 6) });
    } else if (n % 13 === 7) {
      seg.sprites.push({ kind: 'steamer', offset: -side * (2.3 + rand() * 0.7), scale: 1.4 });
    } else if (n % 17 === 9) {
      seg.sprites.push({ kind: 'billboard', offset: side * 3.1, scale: 1.6, sign: theme.billboard, hue: Math.floor(rand() * 6) });
    } else if (n % 5 === 2) {
      seg.sprites.push({ kind: 'chiliPlant', offset: side * (1.9 + rand() * 0.6), scale: 1.25 });
    }
    // Item box rows: five boxes across the road, twice a lap-ish.
    if (n % 85 === 40) {
      for (const off of [-0.72, -0.36, 0, 0.36, 0.72]) seg.boxes.push({ offset: off, taken: 0 });
    }
    // Golden dumpling trails on the racing line reward clean curves.
    if (n % 47 >= 20 && n % 47 < 26) {
      seg.dumplings.push({ offset: Math.sin(n * 0.55) * 0.55, taken: false });
    }
  }
  // The start/finish straight: checker line, grid slots and the arch.
  for (let n = 0; n < 6; n++) segments[n].color = n % 2 === 0 ? 'startLight' : 'startDark';
  segments[6].sprites.push({ kind: 'arch', offset: 0, scale: 1 });
  segments[14].sprites.push({ kind: 'billboard', offset: -3.2, scale: 1.25, sign: theme.billboard, hue: 0 });
  segments[14].sprites.push({ kind: 'billboard', offset: 3.2, scale: 1.25, sign: 'NEON GP', hue: 1 });
}

function buildNightMarket() {
  const s = [];
  addStraight(s, 26);
  addCurve(s, 34, CURVE.medium, HILL.low);
  addSCurves(s);
  addCurve(s, 36, -CURVE.hard, HILL.medium);
  addHill(s, 26, HILL.high);
  addCurve(s, 30, CURVE.easy, -HILL.medium);
  addCurve(s, 40, CURVE.hairpin, HILL.none);
  addStraight(s, 22);
  addCurve(s, 34, -CURVE.medium, -HILL.low);
  addHill(s, 24, -HILL.high);
  addCurve(s, 38, CURVE.hard, HILL.low);
  addDownhillToEnd(s, 46);
  return s;
}

function buildBubbleTeaHarbor() {
  const s = [];
  addStraight(s, 30);
  addCurve(s, 42, -CURVE.easy, HILL.low);
  addCurve(s, 42, CURVE.medium, HILL.medium);
  addHill(s, 30, HILL.high);
  addCurve(s, 34, -CURVE.hard, -HILL.low);
  addSCurves(s);
  addCurve(s, 44, CURVE.hairpin, HILL.medium);
  addStraight(s, 18);
  addCurve(s, 36, -CURVE.medium, -HILL.high);
  addCurve(s, 36, CURVE.easy, HILL.none);
  addDownhillToEnd(s, 52);
  return s;
}

function buildLanternFestival() {
  const s = [];
  addStraight(s, 24);
  addHill(s, 24, HILL.medium);
  addCurve(s, 38, CURVE.hard, HILL.low);
  addCurve(s, 38, -CURVE.hard, HILL.medium);
  addSCurves(s);
  addCurve(s, 46, CURVE.hairpin, -HILL.low);
  addHill(s, 28, HILL.high);
  addCurve(s, 32, -CURVE.medium, -HILL.medium);
  addStraight(s, 26);
  addCurve(s, 40, CURVE.medium, HILL.low);
  addDownhillToEnd(s, 48);
  return s;
}

export const TRACKS = [
  {
    id: 'night-market',
    name: 'Dumpling Night Market',
    tagline: 'Steam, neon and one very rude hairpin',
    namedCorners: ['Steamer Straight', 'Chili Hairpin', 'Lantern Esses'],
    build: buildNightMarket,
    seed: 20261223,
    theme: {
      sky: ['#160636', '#3b0f63', '#7a1e6e'],
      fog: 'rgba(58,16,92,',
      billboard: 'DUMPLING GP',
      roadLight: '#4b4570', roadDark: '#423c63',
      grassLight: '#1a113d', grassDark: '#150d33',
      rumbleLight: '#ff4fa3', rumbleDark: '#f5f0ff',
      lane: '#40e0ff',
    },
  },
  {
    id: 'bubble-tea-harbor',
    name: 'Bubble Tea Harbor',
    tagline: 'Pearl-slick quays and a harbour climb',
    namedCorners: ['Pearl Quay', 'Tapioca Climb', 'Straw Bend'],
    build: buildBubbleTeaHarbor,
    seed: 11235813,
    theme: {
      sky: ['#041a33', '#0b3a5c', '#14666e'],
      fog: 'rgba(10,52,80,',
      billboard: 'BUBBLE TEA',
      roadLight: '#2e3d52', roadDark: '#28364a',
      grassLight: '#0d2b3a', grassDark: '#0a2331',
      rumbleLight: '#2ee6c8', rumbleDark: '#f5f0ff',
      lane: '#ffd94d',
    },
  },
  {
    id: 'lantern-festival',
    name: 'Lantern Festival GP',
    tagline: 'A thousand lanterns, zero mercy',
    namedCorners: ['Festival Rise', 'Ember Esses', 'Moon Gate'],
    build: buildLanternFestival,
    seed: 987654,
    theme: {
      sky: ['#1d0530', '#4a0e4e', '#8c2b3f'],
      fog: 'rgba(74,18,66,',
      billboard: 'LANTERN GP',
      roadLight: '#40324e', roadDark: '#382b45',
      grassLight: '#241239', grassDark: '#1d0e30',
      rumbleLight: '#ffb03a', rumbleDark: '#f5f0ff',
      lane: '#ff7ab8',
    },
  },
];

export function buildTrack(trackIndex, reverse = false) {
  const def = TRACKS[trackIndex % TRACKS.length];
  let segments = def.build();
  if (reverse) {
    segments = segments.slice().reverse().map((seg, i) => ({
      ...seg,
      index: i,
      curve: -seg.curve,
      p1: { world: { y: seg.p2.world.y, z: i * SEGMENT_LENGTH }, camera: {}, screen: {} },
      p2: { world: { y: seg.p1.world.y, z: (i + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
      sprites: [], boxes: [], dumplings: [], slicks: [], cars: [],
      color: Math.floor(i / RUMBLE_LENGTH) % 2 === 0 ? 'light' : 'dark',
    }));
  }
  decorate(segments, def.theme, def.seed + (reverse ? 777 : 0));
  return {
    def,
    reverse,
    segments,
    length: segments.length * SEGMENT_LENGTH,
    totalSegments: segments.length,
  };
}

export function findSegment(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEGMENT_LENGTH) % n;
  return track.segments[(idx + n) % n];
}

// A flat outline of the circuit for the minimap, integrated from curves.
export function trackOutline(track) {
  const points = [];
  let angle = -Math.PI / 2;
  let x = 0;
  let y = 0;
  const step = 6;
  for (let i = 0; i < track.segments.length; i += step) {
    angle += track.segments[i].curve * 0.0042 * step;
    x += Math.cos(angle) * step;
    y += Math.sin(angle) * step;
    points.push({ x, y });
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);
  return points.map((p) => ({ x: (p.x - minX) / w, y: (p.y - minY) / h }));
}
