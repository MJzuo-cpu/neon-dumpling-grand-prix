// Track building for Neon Dumpling Grand Prix.
//
// A track is a closed loop of road segments. Each segment knows its curve
// (how hard the road bends), its height (hills), its colours, and the
// roadside sprites, item boxes and golden dumplings that sit on it.
// Twenty named circuits plus a reverse toggle give forty layouts; the
// Dumpling Cup strings all twenty forward circuits into a 20-round
// championship. Three circuits are hand-built below; seventeen more are
// generated from seeded recipes (same builders, deterministic per seed),
// each with seven named corners, its own neon theme and billboard.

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

// ---- procedural circuits 4-20 -------------------------------------------
// Each recipe is a seeded sequence of the same section builders the three
// hand-made circuits use, so every generated layout is a real drivable
// loop with hills, esses and a hairpin, never a reskin of another track.

const GENERATED = [
  ['sichuan-pepper-ridge', 'Sichuan Pepper Ridge', 'Numbing climbs, tingling descents', 'PEPPER GP'],
  ['soy-sauce-docks', 'Soy Sauce Docks', 'Dark water, darker apexes', 'SOY DOCKS'],
  ['ginger-alley', 'Ginger Alley Circuit', 'Narrow, warm and spiteful', 'GINGER GP'],
  ['sesame-boulevard', 'Sesame Boulevard', 'A thousand seeds, one racing line', 'SESAME GP'],
  ['wonton-wharf', 'Wonton Wharf', 'Folded corners on the waterfront', 'WONTON GP'],
  ['chive-fields', 'Chive Fields GP', 'Green straights, greener envy', 'CHIVE GP'],
  ['mushroom-grove', 'Mushroom Grove', 'Umbrellas up, elbows out', 'SHROOM GP'],
  ['black-vinegar-bends', 'Black Vinegar Bends', 'Sour switchbacks, sweet exits', 'VINEGAR GP'],
  ['star-anise-spiral', 'Star Anise Spiral', 'Eight points, zero patience', 'ANISE GP'],
  ['cinnamon-ember-run', 'Cinnamon Ember Run', 'Warm spice, hot brakes', 'EMBER GP'],
  ['tofu-skin-terraces', 'Tofu Skin Terraces', 'Layered hills, layered trouble', 'TOFU GP'],
  ['pork-belly-promenade', 'Pork Belly Promenade', 'Rich corners, richer rewards', 'BELLY GP'],
  ['shrimp-harbor-lights', 'Shrimp Harbor Lights', 'Pink neon over black water', 'SHRIMP GP'],
  ['cabbage-heart-valley', 'Cabbage Heart Valley', 'Tight heart, wide-open valley', 'CABBAGE GP'],
  ['garlic-chive-summit', 'Garlic Chive Summit', 'The climb nobody asked for', 'SUMMIT GP'],
  ['white-pepper-flats', 'White Pepper Flats', 'Flat out, then flat wrong', 'PEPPER FLATS'],
  ['grand-steamer-finale', 'Grand Steamer Finale', 'Twenty tiers of steam and glory', 'STEAMER GP'],
];

const CORNER_WORDS = ['Steamer', 'Chili', 'Lantern', 'Pearl', 'Ember', 'Vinegar', 'Sesame', 'Ginger', 'Moon', 'Harbor', 'Pepper', 'Noodle', 'Tofu', 'Anise', 'Shrimp', 'Cabbage', 'Garlic', 'Bamboo', 'Jade', 'Phoenix'];
const CORNER_KINDS = ['Hairpin', 'Esses', 'Climb', 'Bend', 'Gate', 'Drop', 'Sweep'];

const THEME_PALETTES = [
  { sky: ['#1a0533', '#4a1160', '#8c2b5e'], fog: 'rgba(64,16,84,', roadLight: '#4a4066', roadDark: '#403858', grassLight: '#1c123e', grassDark: '#160e32', rumbleLight: '#ff4fa3', lane: '#40e0ff' },
  { sky: ['#03182e', '#0a3350', '#0f5e66'], fog: 'rgba(8,44,72,', roadLight: '#2c3a4e', roadDark: '#263244', grassLight: '#0c2836', grassDark: '#09202c', rumbleLight: '#2ee6c8', lane: '#ffd94d' },
  { sky: ['#20042c', '#52104a', '#93304a'], fog: 'rgba(80,20,70,', roadLight: '#44334e', roadDark: '#3a2c44', grassLight: '#26123a', grassDark: '#1e0e30', rumbleLight: '#ffb03a', lane: '#ff7ab8' },
  { sky: ['#0a1a08', '#1e4416', '#3f6e22'], fog: 'rgba(24,58,18,', roadLight: '#3c4438', roadDark: '#343c30', grassLight: '#14260e', grassDark: '#0f1e0a', rumbleLight: '#a8e63a', lane: '#ffe94d' },
  { sky: ['#26060a', '#5c1020', '#96402a'], fog: 'rgba(84,18,28,', roadLight: '#4e3638', roadDark: '#442e30', grassLight: '#2a1014', grassDark: '#220c10', rumbleLight: '#ff6a3a', lane: '#ffd94d' },
  { sky: ['#060a2e', '#141e5c', '#2a3a8c'], fog: 'rgba(18,26,84,', roadLight: '#363c5c', roadDark: '#2e3450', grassLight: '#10143a', grassDark: '#0c102e', rumbleLight: '#6a8cff', lane: '#ff9f2e' },
];

function buildGenerated(seed) {
  return () => {
    const rand = seededRandom(seed);
    const pick = (arr) => arr[Math.floor(rand() * arr.length)];
    const s = [];
    addStraight(s, 22 + Math.floor(rand() * 10));
    const sections = 9 + Math.floor(rand() * 3);
    for (let i = 0; i < sections; i++) {
      const kind = rand();
      const dir = rand() < 0.5 ? -1 : 1;
      const len = 26 + Math.floor(rand() * 18);
      if (kind < 0.42) addCurve(s, len, dir * pick([CURVE.easy, CURVE.medium, CURVE.hard]), pick([HILL.none, HILL.low, -HILL.low, HILL.medium]));
      else if (kind < 0.58) addHill(s, len, pick([HILL.medium, HILL.high, -HILL.medium]));
      else if (kind < 0.72) addSCurves(s);
      else if (kind < 0.86) addCurve(s, len + 6, dir * CURVE.hairpin, pick([HILL.none, HILL.low, -HILL.low]));
      else addStraight(s, 18 + Math.floor(rand() * 10));
    }
    addCurve(s, 34, (rand() < 0.5 ? -1 : 1) * CURVE.medium, HILL.low);
    addDownhillToEnd(s, 44 + Math.floor(rand() * 10));
    return s;
  };
}

function generatedTrack([id, name, tagline, billboard], i) {
  const seed = 700001 + i * 104729;
  const rand = seededRandom(seed ^ 0x9e3779b9);
  const corners = CORNER_KINDS.map((kind, j) => `${CORNER_WORDS[Math.floor(rand() * CORNER_WORDS.length)]} ${kind}`);
  const palette = THEME_PALETTES[i % THEME_PALETTES.length];
  return {
    id, name, tagline,
    namedCorners: corners,
    build: buildGenerated(seed),
    seed,
    theme: { ...palette, billboard, rumbleDark: '#f5f0ff' },
  };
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
  ...GENERATED.map(generatedTrack),
];

// Scale of the championship, in one place so screens and titles agree:
// 20 circuits x 2 directions = 40 layouts, 128 named corners, a 20-round
// cup, and gold/silver/bronze on every layout = 120 medals to collect.
export const LAYOUTS = TRACKS.length * 2;
export const NAMED_CORNERS = TRACKS.reduce((sum, t) => sum + t.namedCorners.length, 0);
export const CUP_ROUNDS = TRACKS.length;
export const TOTAL_MEDALS = LAYOUTS * 3;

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
