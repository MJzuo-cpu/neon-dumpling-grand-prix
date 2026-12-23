// Race simulation for Neon Dumpling Grand Prix: player physics with drift
// and the spice meter, seven AI rivals with personalities and rubber-banding,
// item effects, lap counting, live positions and particle juice.

import { SEGMENT_LENGTH, ROAD_WIDTH, buildTrack, findSegment } from './tracks.js';
import { RACERS } from './karts.js';
import { rollItem } from './items.js';
import { PLAYER_Z } from './render.js';

export const MAX_SPEED = SEGMENT_LENGTH * 62;
const ACCEL = MAX_SPEED / 3.4;
const BRAKE = -MAX_SPEED * 0.92;
const DECEL = -MAX_SPEED / 6;
const OFFROAD_DECEL = -MAX_SPEED / 1.1;
const OFFROAD_LIMIT = MAX_SPEED / 3.4;
const CENTRIFUGAL = 0.185;
export const TOTAL_LAPS = 3;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function overlap(x1, w1, x2, w2, percent = 1) {
  const half = percent / 2;
  return !(x1 + w1 * half < x2 - w2 * half || x1 - w1 * half > x2 + w2 * half);
}

function makeRacer(index, gridSlot, trackLength) {
  const def = RACERS[index];
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2;
  const behindLine = row * SEGMENT_LENGTH * 4.4 + SEGMENT_LENGTH * 2.2;
  return {
    index,
    name: def.name,
    body: def.body,
    skill: def.skill,
    aggression: def.aggression,
    isPlayer: index === 0,
    // Grid: two columns behind the start line (near the end of the lap
    // coordinate), player starts 11th for a proper fight through the pack.
    x: col === 0 ? -0.34 : 0.34,
    z: trackLength - behindLine,
    speed: 0,
    steerVisual: 0,
    lap: 1,
    progress: -behindLine,
    position: gridSlot + 1,
    finished: false,
    finishTime: null,
    bestLap: null,
    lapStart: 0,
    item: null,
    itemCharges: 0,
    rouletteTime: 0,
    boostTime: 0,
    boostTier: 1,
    shieldTime: 0,
    magnetTime: 0,
    spinTime: 0,
    drifting: false,
    driftDir: 0,
    spice: 0,
    spiceTier: 0,
    offroad: false,
    dumplings: 0,
    aiTargetX: 0,
    aiThink: Math.random() * 0.6,
    aiItemTimer: 2 + Math.random() * 5,
    wobble: Math.random() * Math.PI * 2,
  };
}

export function createRace({ trackIndex = 0, reverse = false, kartSprites, itemIcons, sound }) {
  const track = buildTrack(trackIndex, reverse);
  // Grid order: fifteen rivals shuffled by skill, player in slot 11
  // (index 10) so most of the 16-kart field is ahead to chase.
  const gridOrder = [15, 3, 1, 13, 7, 2, 11, 5, 14, 4, 0, 9, 6, 12, 8, 10];
  const racers = gridOrder.map((racerIndex, slot) => makeRacer(racerIndex, slot, track.length));
  const player = racers.find((r) => r.isPlayer);
  const state = {
    track,
    trackIndex,
    reverse,
    racers,
    player,
    kartSprites,
    itemIcons,
    sound,
    phase: 'countdown',
    countdown: 3.999,
    raceTime: 0,
    totalLaps: TOTAL_LAPS,
    maxSpeed: MAX_SPEED,
    time: 0,
    skyOffset: 0,
    hillOffset: 0,
    fovPunch: 0,
    cameraShake: 0,
    particles: [],
    rockets: [],
    announcement: '',
    announcementTime: 0,
    positionFlash: 0,
    positionDelta: 0,
    lastPosition: player.position,
    paused: false,
    finishedAt: null,
  };
  updatePositions(state);
  return state;
}

function announce(state, text) {
  state.announcement = text;
  state.announcementTime = 2.1;
}

export function updatePositions(state) {
  const sorted = state.racers.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((racer, i) => { racer.position = i + 1; });
  return sorted;
}

function spawnParticles(state, x, y, count, colors, speed = 260, size = 6, shape = 'circle', gravity = 520) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - speed * 0.55,
      life: 0.7 + Math.random() * 0.8,
      maxLife: 1.5,
      size: size * (0.6 + Math.random() * 0.9),
      color: colors[Math.floor(Math.random() * colors.length)],
      shape,
      rotation: Math.random() * Math.PI,
      gravity,
    });
  }
}

export function confettiBurst(state) {
  const colors = ['#ff4fa3', '#40e0ff', '#ffd94d', '#37d67a', '#b388ff', '#ff9f2e'];
  for (let i = 0; i < 170; i++) {
    state.particles.push({
      x: Math.random() * 1280,
      y: -30 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 90,
      vy: 90 + Math.random() * 170,
      life: 2.6 + Math.random() * 1.6,
      maxLife: 4.2,
      size: 9 + Math.random() * 9,
      color: colors[i % colors.length],
      shape: 'rect',
      rotation: Math.random() * Math.PI,
      gravity: 60,
    });
  }
}

function giveItem(state, racer) {
  if (racer.item || racer.rouletteTime > 0) return;
  racer.rouletteTime = 1.05;
  if (racer.isPlayer) state.sound.pickup();
}

function finishRoulette(state, racer) {
  racer.item = rollItem(racer.position);
  racer.itemCharges = racer.item === 'steamer' ? 3 : 1;
  if (racer.isPlayer) state.sound.itemReady();
}

function applyBoost(state, racer, duration, tier) {
  racer.boostTime = Math.max(racer.boostTime, duration);
  racer.boostTier = tier;
  if (racer.isPlayer) {
    state.fovPunch = Math.min(1, 0.45 + tier * 0.22);
    state.sound.boost();
  }
}

function spinOut(state, racer) {
  if (racer.shieldTime > 0) {
    racer.shieldTime = 0;
    if (racer.isPlayer) state.sound.shieldPop();
    return false;
  }
  racer.spinTime = 1.15;
  racer.speed *= 0.32;
  racer.drifting = false;
  racer.spice = 0;
  racer.spiceTier = 0;
  if (racer.isPlayer) {
    state.cameraShake = 7;
    state.sound.spin();
  }
  return true;
}

export function useItem(state, racer) {
  if (!racer.item || racer.spinTime > 0 || state.phase !== 'racing') return;
  const item = racer.item;
  racer.itemCharges -= 1;
  if (racer.itemCharges <= 0) racer.item = null;
  if (item === 'chili' || item === 'steamer') {
    applyBoost(state, racer, item === 'steamer' ? 1.15 : 1.7, 2);
  } else if (item === 'shield') {
    racer.shieldTime = 9;
    if (racer.isPlayer) state.sound.shieldPop();
  } else if (item === 'magnet') {
    racer.magnetTime = 7;
    if (racer.isPlayer) state.sound.itemReady();
  } else if (item === 'slick') {
    const seg = findSegment(state.track, racer.z - SEGMENT_LENGTH * 1.6);
    seg.slicks.push({ offset: racer.x, owner: racer.index, age: 0 });
    if (racer.isPlayer) state.sound.bump();
  } else if (item === 'rocket') {
    const sorted = updatePositions(state);
    const ahead = sorted.filter((r) => r.position < racer.position && !r.finished)
      .sort((a, b) => b.progress - a.progress)[0];
    state.rockets.push({
      owner: racer.index,
      target: ahead ? ahead.index : null,
      z: racer.z + SEGMENT_LENGTH,
      x: racer.x,
      speed: MAX_SPEED * 1.55,
      life: 6,
    });
    if (racer.isPlayer) state.sound.rocketLaunch();
  }
}

function collectPickups(state, racer, segment) {
  for (const box of segment.boxes) {
    if (box.taken > 0) continue;
    if (overlap(racer.x, 0.34, box.offset, 0.3, 1) ||
        (racer.magnetTime > 0 && Math.abs(racer.x - box.offset) < 0.85)) {
      if (!racer.item && racer.rouletteTime <= 0) {
        box.taken = 6;
        giveItem(state, racer);
      }
    }
  }
  for (const dumpling of segment.dumplings) {
    if (dumpling.taken) continue;
    if (overlap(racer.x, 0.34, dumpling.offset, 0.26, 1) ||
        (racer.magnetTime > 0 && Math.abs(racer.x - dumpling.offset) < 0.9)) {
      dumpling.taken = true;
      racer.dumplings += 1;
      if (racer.isPlayer) {
        racer.spice = Math.min(100, racer.spice + 7);
        state.sound.dumpling();
        spawnParticles(state, 640 + (racer.x - state.player.x) * 300, 560, 7, ['#ffd94d', '#fff3d6'], 190, 5);
      }
    }
  }
}

function checkSlicks(state, racer, segment) {
  for (const slick of segment.slicks) {
    if (slick.owner === racer.index && slick.age < 1.2) continue;
    if (overlap(racer.x, 0.34, slick.offset, 0.34, 1) && racer.spinTime <= 0 && racer.speed > MAX_SPEED * 0.18) {
      if (spinOut(state, racer) && racer.isPlayer) announce(state, 'VINEGAR SLICK!');
    }
  }
}

function advanceRacer(state, racer, dt) {
  const track = state.track;
  const oldProgress = racer.progress;
  racer.z += racer.speed * dt;
  racer.progress += racer.speed * dt;
  if (racer.z >= track.length) racer.z -= track.length;
  if (racer.z < 0) racer.z += track.length;

  // Lap counting from total progress, so grid slots behind the line work.
  const lapFloat = racer.progress / track.length;
  const newLap = Math.floor(lapFloat) + 1;
  if (newLap > racer.lap && state.phase === 'racing') {
    const lapTime = state.raceTime - racer.lapStart;
    if (racer.lap >= 1 && lapTime > 8) {
      if (!racer.bestLap || lapTime < racer.bestLap) racer.bestLap = lapTime;
    }
    racer.lapStart = state.raceTime;
    racer.lap = newLap;
    if (racer.isPlayer) {
      if (racer.lap === state.totalLaps) {
        announce(state, 'FINAL LAP!');
        state.sound.lapBell(true);
      } else if (racer.lap < state.totalLaps) {
        announce(state, `LAP ${racer.lap}!`);
        state.sound.lapBell(false);
      }
    }
  }
  if (!racer.finished && racer.progress >= track.length * state.totalLaps) {
    racer.finished = true;
    racer.finishTime = state.raceTime;
    if (racer.isPlayer) {
      state.phase = 'finished';
      state.finishedAt = state.time;
      announce(state, racer.position === 1 ? 'YOU WIN!' : 'FINISH!');
      confettiBurst(state);
      state.sound.fanfare();
      state.sound.stopEngine();
    }
  }
  return oldProgress;
}

function updatePlayer(state, input, dt) {
  const player = state.player;
  const track = state.track;
  const segment = findSegment(track, player.z + PLAYER_Z);
  const speedRatio = player.speed / MAX_SPEED;
  const dx = dt * 2.55 * Math.min(1, Math.abs(speedRatio) * 1.6 + 0.12);
  const startX = player.x;

  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  player.steerVisual += (steer - player.steerVisual) * Math.min(1, dt * 10);

  // Drift: hold Shift while steering at speed. Spice fills by tier;
  // releasing fires the boost the meter paid for.
  const wantDrift = input.drift && steer !== 0 && player.speed > MAX_SPEED * 0.42 && player.spinTime <= 0;
  if (wantDrift && !player.drifting) {
    player.drifting = true;
    player.driftDir = steer;
  }
  if (player.drifting) {
    if (!input.drift || player.speed < MAX_SPEED * 0.3 || player.spinTime > 0) {
      player.drifting = false;
      if (player.spiceTier >= 1) {
        applyBoost(state, player, 0.65 + player.spiceTier * 0.5, player.spiceTier);
        announce(state, ['', 'SPICY BOOST!', 'EXTRA HOT!', 'INFERNO BOOST!'][player.spiceTier]);
      }
      player.spice = 0;
      player.spiceTier = 0;
    } else {
      player.spice = Math.min(100, player.spice + dt * 30 * (0.7 + Math.abs(segment.curve) * 0.09));
      const newTier = player.spice >= 78 ? 3 : player.spice >= 48 ? 2 : player.spice >= 22 ? 1 : 0;
      if (newTier > player.spiceTier) {
        player.spiceTier = newTier;
        state.sound.driftSpark(newTier);
      }
      player.x += player.driftDir * dx * 1.5;
      player.speed += DECEL * 0.1 * dt;
    }
  }
  if (!player.drifting) player.x += steer * dx;

  // Centrifugal push out of corners.
  player.x -= dx * speedRatio * segment.curve * CENTRIFUGAL;

  const boosting = player.boostTime > 0;
  const topSpeed = MAX_SPEED * (boosting ? 1.3 + player.boostTier * 0.05 : 1);
  if (player.spinTime > 0) {
    player.speed += DECEL * 1.6 * dt;
  } else if (input.up) {
    player.speed += ACCEL * (boosting ? 1.5 : 1) * dt;
  } else if (input.down) {
    player.speed += BRAKE * dt;
  } else {
    player.speed += DECEL * dt;
  }
  if (boosting && player.speed < topSpeed) player.speed += ACCEL * 1.25 * dt;

  player.offroad = Math.abs(player.x) > 1;
  if (player.offroad && player.speed > OFFROAD_LIMIT) {
    player.speed += OFFROAD_DECEL * dt;
    if (Math.random() < dt * 14) {
      spawnParticles(state, 640 + (Math.random() - 0.5) * 260, 672, 2, ['#8a7bd8', '#5b4a9e'], 130, 6);
    }
  }

  // Rival contact: nudge and scrub speed, never a hard wall.
  for (const racer of state.racers) {
    if (racer.isPlayer) continue;
    const relZ = ((racer.z - (player.z + PLAYER_Z)) % track.length + track.length) % track.length;
    if (relZ < SEGMENT_LENGTH * 1.1 && overlap(player.x, 0.42, racer.x, 0.42, 1)) {
      if (player.speed > racer.speed) {
        player.speed = racer.speed * 0.94;
        player.x += (player.x < racer.x ? -1 : 1) * dt * 1.4;
        racer.x += (racer.x < player.x ? -1 : 1) * dt * 0.7;
        state.cameraShake = Math.max(state.cameraShake, 3.2);
        state.sound.bump();
      }
    }
    // Roadside sprite collision only for solid stalls and steamers.
    if (Math.abs(player.x) > 1.12) {
      for (const sprite of segment.sprites) {
        if ((sprite.kind === 'stall' || sprite.kind === 'steamer' || sprite.kind === 'billboard') &&
            overlap(player.x, 0.4, sprite.offset, 0.9, 1) && player.speed > MAX_SPEED * 0.2) {
          player.speed *= 0.55;
          player.x = startX;
          state.cameraShake = Math.max(state.cameraShake, 5);
          state.sound.bump();
          break;
        }
      }
    }
  }

  player.x = clamp(player.x, -2.35, 2.35);
  player.speed = clamp(player.speed, 0, topSpeed);
  advanceRacer(state, player, dt);
  collectPickups(state, player, segment);
  checkSlicks(state, player, segment);

  state.skyOffset += segment.curve * speedRatio * dt * 62;
  state.hillOffset += ((segment.p2.world.y - segment.p1.world.y) / SEGMENT_LENGTH) * speedRatio * dt * 26;
  state.hillOffset = clamp(state.hillOffset, -46, 46);
  state.sound.updateEngine(Math.abs(speedRatio), boosting);
}

function updateAi(state, racer, dt) {
  const track = state.track;
  const segment = findSegment(track, racer.z + PLAYER_Z * 0.6);
  const ahead = findSegment(track, racer.z + SEGMENT_LENGTH * 14);

  racer.aiThink -= dt;
  if (racer.aiThink <= 0) {
    racer.aiThink = 0.35 + Math.random() * 0.5;
    // Racing line: lean into the coming curve, dodge slicks and rivals.
    let target = clamp(-ahead.curve * 0.085, -0.68, 0.68);
    target += Math.sin(state.time * 0.35 + racer.wobble) * 0.22;
    for (const slick of segment.slicks) {
      if (Math.abs(racer.x - slick.offset) < 0.5) target = slick.offset + (racer.x < slick.offset ? -0.75 : 0.75);
    }
    for (const other of state.racers) {
      if (other === racer) continue;
      const relZ = ((other.z - racer.z) % track.length + track.length) % track.length;
      if (relZ > 0 && relZ < SEGMENT_LENGTH * 5 && Math.abs(other.x - racer.x) < 0.45 && racer.speed > other.speed) {
        target = other.x + (racer.x <= other.x ? -0.72 : 0.72);
      }
    }
    racer.aiTargetX = clamp(target, -0.86, 0.86);
  }

  const steerRate = dt * (1.15 + racer.skill * 0.5);
  const deltaX = clamp(racer.aiTargetX - racer.x, -steerRate, steerRate);
  racer.x += deltaX;
  racer.steerVisual = clamp(deltaX / Math.max(dt, 0.001) * 0.5, -1, 1);
  racer.drifting = Math.abs(segment.curve) > 4.2 && racer.speed > MAX_SPEED * 0.55;
  racer.driftDir = Math.sign(segment.curve) || 1;

  // Rubber-banding keeps the pack honest but beatable: far ahead eases
  // off a touch, far behind finds a little extra steam.
  const gapToPlayer = (racer.progress - state.player.progress) / SEGMENT_LENGTH;
  let rubber = 1;
  if (gapToPlayer > 55) rubber = 0.94;
  else if (gapToPlayer < -120) rubber = 1.09;
  else if (gapToPlayer < -55) rubber = 1.05;

  const curveFactor = 1 - Math.min(0.36, Math.abs(ahead.curve) * 0.034);
  let targetSpeed = MAX_SPEED * (0.798 + (racer.skill - 0.95) * 1.0) * rubber * curveFactor;
  targetSpeed = Math.max(targetSpeed, MAX_SPEED * 0.5);
  if (racer.boostTime > 0) targetSpeed = MAX_SPEED * 1.22;
  if (racer.spinTime > 0) targetSpeed = MAX_SPEED * 0.12;
  if (racer.finished) targetSpeed = MAX_SPEED * 0.55;

  if (racer.speed < targetSpeed) racer.speed += ACCEL * (0.6 + racer.skill * 0.34) * dt;
  else racer.speed += BRAKE * 0.55 * dt;
  racer.speed = clamp(racer.speed, 0, MAX_SPEED * 1.38);
  racer.offroad = Math.abs(racer.x) > 1;

  // AI item use: rockets when someone is ahead, slicks when chased,
  // boosts on straights, shields and magnets whenever held a while.
  racer.aiItemTimer -= dt;
  if (racer.item && racer.aiItemTimer <= 0 && state.phase === 'racing') {
    const shouldUse =
      racer.item === 'shield' || racer.item === 'magnet' ||
      (racer.item === 'rocket' && racer.position > 1) ||
      (racer.item === 'slick' && racer.position < 16) ||
      ((racer.item === 'chili' || racer.item === 'steamer') && Math.abs(segment.curve) < 3.4);
    if (shouldUse && Math.random() < 0.35 + racer.aggression * 0.6) {
      useItem(state, racer);
      racer.aiItemTimer = 2.5 + Math.random() * 5;
    } else {
      racer.aiItemTimer = 0.8;
    }
  }

  advanceRacer(state, racer, dt);
  collectPickups(state, racer, segment);
  checkSlicks(state, racer, segment);
}

function updateRockets(state, dt) {
  const track = state.track;
  state.rockets = state.rockets.filter((rocket) => {
    rocket.life -= dt;
    rocket.z += rocket.speed * dt;
    if (rocket.z >= track.length) rocket.z -= track.length;
    const target = state.racers.find((r) => r.index === rocket.target);
    if (target) {
      rocket.x += clamp(target.x - rocket.x, -dt * 2.6, dt * 2.6);
      const relZ = ((target.z - rocket.z) % track.length + track.length) % track.length;
      if (relZ < SEGMENT_LENGTH * 1.2 && Math.abs(target.x - rocket.x) < 0.5) {
        const wasPlayer = target.isPlayer;
        if (spinOut(state, target)) {
          spawnParticles(state, 640, 470, 26, ['#ffb03a', '#ff4fa3', '#ffffff'], 340, 7);
          if (wasPlayer) announce(state, 'LANTERN ROCKET HIT!');
          else if (rocket.owner === 0) announce(state, `${target.name} SPUN OUT!`);
        } else if (rocket.owner === 0) {
          announce(state, `${target.name}'S SHIELD ATE IT!`);
        }
        return false;
      }
    }
    if (Math.random() < dt * 30) {
      const relZ = ((rocket.z - state.player.z) % track.length + track.length) % track.length;
      if (relZ < SEGMENT_LENGTH * 40) {
        spawnParticles(state, 640 + (rocket.x - state.player.x) * 240, 520 - relZ / SEGMENT_LENGTH * 6, 1, ['#ffb03a', '#ff7a3c'], 60, 5);
      }
    }
    return rocket.life > 0;
  });
}

export function updateRace(state, input, dt) {
  state.time += dt;
  if (state.announcementTime > 0) state.announcementTime -= dt;
  if (state.positionFlash > 0) state.positionFlash -= dt;
  state.fovPunch = Math.max(0, state.fovPunch - dt * 1.7);
  state.cameraShake = Math.max(0, state.cameraShake - dt * 26);

  // Particles always tick, even on the results screen.
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    p.rotation += dt * 5;
  }
  state.particles = state.particles.filter((p) => p.life > 0 && p.y < 780);

  // Item boxes respawn; slicks age out.
  for (const seg of state.track.segments) {
    for (const box of seg.boxes) if (box.taken > 0) box.taken -= dt;
    for (const slick of seg.slicks) slick.age += dt;
    seg.slicks = seg.slicks.filter((s) => s.age < 26);
  }

  if (state.phase === 'countdown') {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (after !== before && after >= 0) state.sound.countdownBeep(after === 0);
    // Engines rev on the grid.
    for (const racer of state.racers) {
      racer.steerVisual = Math.sin(state.time * 9 + racer.index) * 0.08;
    }
    state.sound.updateEngine(0.16 + 0.1 * Math.sin(state.time * 7), false);
    if (state.countdown <= 0) {
      state.phase = 'racing';
      announce(state, 'GO!');
      for (const racer of state.racers) racer.lapStart = 0;
    }
    return;
  }

  if (state.phase === 'racing' || state.phase === 'finished') {
    if (state.phase === 'racing') state.raceTime += dt;
    for (const racer of state.racers) {
      if (racer.rouletteTime > 0) {
        racer.rouletteTime -= dt;
        if (racer.isPlayer && Math.random() < dt * 12) state.sound.rouletteTick();
        if (racer.rouletteTime <= 0) finishRoulette(state, racer);
      }
      racer.boostTime = Math.max(0, racer.boostTime - dt);
      racer.shieldTime = Math.max(0, racer.shieldTime - dt);
      racer.magnetTime = Math.max(0, racer.magnetTime - dt);
      racer.spinTime = Math.max(0, racer.spinTime - dt);
    }
    updatePlayer(state, state.phase === 'finished' ? { up: true } : input, dt);
    for (const racer of state.racers) {
      if (!racer.isPlayer) updateAi(state, racer, dt);
    }
    updateRockets(state, dt);
    const before = state.lastPosition;
    updatePositions(state);
    if (state.phase === 'racing' && state.player.position !== before) {
      state.positionDelta = before - state.player.position;
      state.positionFlash = 1.4;
      state.lastPosition = state.player.position;
    }
  }
}

// Deterministic staging for screenshots and demos: puts the whole field
// into a named race moment using the real simulation state, then lets the
// normal renderer draw it. Nothing is composited or faked.
export function stageScene(state, scene) {
  const track = state.track;
  const place = (racer, progressSegments, x, speedRatio) => {
    racer.progress = progressSegments * SEGMENT_LENGTH;
    racer.z = ((racer.progress % track.length) + track.length) % track.length;
    racer.x = x;
    racer.speed = MAX_SPEED * speedRatio;
    racer.lap = Math.min(state.totalLaps, Math.floor(racer.progress / track.length) + 1);
  };
  const byIndex = (i) => state.racers.find((r) => r.index === i);

  if (scene === 'grid') {
    state.phase = 'countdown';
    state.countdown = 1.92;
    state.raceTime = 0;
    return;
  }
  state.phase = 'racing';
  if (scene === 'race') {
    // Lap 2, mid-pack, an item-box row just ahead, shield up, rocket in hand.
    const total = track.totalSegments;
    let boxSeg = Math.floor(total * 0.42);
    while (track.segments[boxSeg % total].boxes.length === 0) boxSeg += 1;
    const base = total + ((boxSeg - 16) % total);
    place(byIndex(3), base + 26, -0.3, 0.94);
    place(byIndex(1), base + 17, 0.38, 0.92);
    place(byIndex(7), base + 9, -0.55, 0.9);
    place(state.player, base, 0.08, 0.93);
    place(byIndex(2), base - 8, 0.52, 0.9);
    place(byIndex(5), base - 15, -0.44, 0.88);
    place(byIndex(4), base - 23, 0.2, 0.86);
    place(byIndex(6), base - 31, -0.2, 0.84);
    state.player.item = 'rocket';
    state.player.itemCharges = 1;
    state.player.shieldTime = 6;
    state.player.dumplings = 14;
    state.player.spice = 46;
    state.player.spiceTier = 1;
    state.raceTime = 74.6;
    announce(state, 'LAP 2!');
  } else if (scene === 'drift') {
    // Final-lap drift at full spice, flames ready, rival alongside.
    const base = track.totalSegments * 2.58;
    place(byIndex(1), base + 12, 0.5, 0.95);
    place(state.player, base, -0.18, 0.97);
    place(byIndex(3), base - 6, -0.62, 0.94);
    place(byIndex(7), base - 14, 0.34, 0.92);
    place(byIndex(2), base - 22, -0.3, 0.9);
    place(byIndex(5), base - 30, 0.58, 0.88);
    place(byIndex(4), base - 38, -0.5, 0.86);
    place(byIndex(6), base - 46, 0.12, 0.84);
    state.player.drifting = true;
    state.player.driftDir = 1;
    state.player.steerVisual = 0.85;
    state.player.spice = 88;
    state.player.spiceTier = 3;
    state.player.boostTime = 0.9;
    state.player.boostTier = 3;
    state.player.item = 'chili';
    state.player.itemCharges = 1;
    state.player.dumplings = 27;
    state.raceTime = 151.3;
    announce(state, 'INFERNO BOOST!');
    byIndex(3).boostTime = 1.2;
    byIndex(3).boostTier = 2;
  } else if (scene === 'finish') {
    // Crossing the line first at the end of lap 3, confetti falling.
    const base = track.totalSegments * 2.995;
    place(state.player, base, 0.02, 1.02);
    place(byIndex(3), base - 11, -0.42, 0.96);
    place(byIndex(1), base - 19, 0.4, 0.94);
    place(byIndex(7), base - 28, -0.15, 0.92);
    place(byIndex(2), base - 37, 0.55, 0.9);
    place(byIndex(5), base - 45, -0.58, 0.88);
    place(byIndex(4), base - 53, 0.22, 0.86);
    place(byIndex(6), base - 61, -0.3, 0.84);
    state.player.item = 'shield';
    state.player.itemCharges = 1;
    state.player.boostTime = 1.1;
    state.player.boostTier = 2;
    state.player.dumplings = 34;
    state.player.spice = 64;
    state.player.spiceTier = 2;
    state.player.bestLap = 58.4;
    state.raceTime = 179.8;
    state.announcement = '';
    state.announcementTime = 0;
    confettiBurst(state);
    for (const p of state.particles) p.y += 120 + Math.random() * 300;
  }
  updatePositions(state);
  state.lastPosition = state.player.position;
}
