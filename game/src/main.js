// Neon Dumpling Grand Prix - boot, screens and input.
//
// Screens: title (over a live race backdrop), track select, how-to-play,
// the race itself, results with a podium, and a 20-round cup mode with
// points and 120 layout medals. Keyboard drives; the mouse clicks menus.
// one canvas from the game's own code - no assets, no network.

import { TRACKS, trackOutline, buildTrack, LAYOUTS, NAMED_CORNERS, CUP_ROUNDS, TOTAL_MEDALS } from './tracks.js';
import { RACERS, paintAllKarts } from './karts.js';
import { ITEMS, paintAllItemIcons } from './items.js';
import { SoundBank } from './audio.js';
import { Renderer, VIEW_W, VIEW_H, formatTime } from './render.js';
import { createRace, updateRace, updatePositions, useItem, stageScene, confettiBurst } from './race.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const renderer = new Renderer(ctx);
const sound = new SoundBank();
const kartSprites = paintAllKarts();
const itemIcons = paintAllItemIcons();

const CUP_POINTS = [25, 21, 18, 15, 13, 11, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];

// Medals: gold/silver/bronze for a top-3 finish on each of the 40 layouts
// (120 to collect), kept in localStorage so the hunt survives reloads.
const MEDAL_KEY = 'neon-dumpling-medals';
function loadMedals() {
  try { return JSON.parse(localStorage.getItem(MEDAL_KEY) || '{}'); } catch { return {}; }
}
const medals = loadMedals();
function medalCount() {
  return Object.values(medals).reduce((sum, tier) => sum + (4 - tier), 0);
}
function awardMedal(trackIndex, reverse, place) {
  if (place > 3) return null;
  const key = `${trackIndex}${reverse ? 'R' : 'F'}`;
  if (!medals[key] || place < medals[key]) {
    medals[key] = place;
    try { localStorage.setItem(MEDAL_KEY, JSON.stringify(medals)); } catch { /* private mode */ }
    return ['GOLD', 'SILVER', 'BRONZE'][place - 1];
  }
  return null;
}

const app = {
  screen: 'title',
  trackIndex: 0,
  reverse: false,
  cup: null,
  race: null,
  backdrop: null,
  buttons: [],
  mouse: { x: 0, y: 0 },
  time: 0,
  resultsShownAt: 0,
};

function newRace(trackIndex, reverse) {
  app.race = createRace({ trackIndex, reverse, kartSprites, itemIcons, sound });
  app.screen = 'race';
  sound.ensure();
  sound.startEngine();
}

function backdropRace() {
  if (!app.backdrop) {
    app.backdrop = createRace({ trackIndex: 0, reverse: false, kartSprites, itemIcons, sound });
    stageScene(app.backdrop, 'race');
    app.backdrop.announcement = '';
    app.backdrop.announcementTime = 0;
    app.backdrop.raceTime = 0;
  }
  return app.backdrop;
}

const keys = {};
const input = { left: false, right: false, up: false, down: false, drift: false };

function refreshInput() {
  input.left = !!(keys.ArrowLeft || keys.KeyA);
  input.right = !!(keys.ArrowRight || keys.KeyD);
  input.up = !!(keys.ArrowUp || keys.KeyW);
  input.down = !!(keys.ArrowDown || keys.KeyS);
  input.drift = !!(keys.ShiftLeft || keys.ShiftRight);
}

window.addEventListener('keydown', (event) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
  if (event.repeat) return;
  keys[event.code] = true;
  refreshInput();
  sound.ensure();
  if (event.code === 'KeyM') sound.toggleMute();
  if (app.screen === 'race' && app.race) {
    if (event.code === 'Space') useItem(app.race, app.race.player);
    if (event.code === 'KeyP' && app.race.phase === 'racing') app.race.paused = !app.race.paused;
    if (event.code === 'KeyR') newRace(app.race.trackIndex, app.race.reverse);
    if (event.code === 'Escape') {
      sound.stopEngine();
      app.screen = 'title';
      app.cup = null;
    }
  } else if (event.code === 'Enter' || event.code === 'Space') {
    if (app.screen === 'title') app.screen = 'select';
    else if (app.screen === 'select') startSelected();
    else if (app.screen === 'results') advanceAfterResults();
    else if (app.screen === 'help') app.screen = 'title';
  } else if (app.screen === 'select') {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') app.trackIndex = (app.trackIndex + TRACKS.length - 1) % TRACKS.length;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') app.trackIndex = (app.trackIndex + 1) % TRACKS.length;
    if (event.code === 'KeyX') app.reverse = !app.reverse;
    if (event.code === 'Escape') app.screen = 'title';
  } else if (event.code === 'Escape') {
    app.screen = 'title';
  }
});

window.addEventListener('keyup', (event) => {
  keys[event.code] = false;
  refreshInput();
});

canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  app.mouse.x = (event.clientX - rect.left) / rect.width * VIEW_W;
  app.mouse.y = (event.clientY - rect.top) / rect.height * VIEW_H;
});

canvas.addEventListener('click', () => {
  sound.ensure();
  for (const button of app.buttons) {
    if (app.mouse.x >= button.x && app.mouse.x <= button.x + button.w &&
        app.mouse.y >= button.y && app.mouse.y <= button.y + button.h) {
      sound.uiClick();
      button.action();
      return;
    }
  }
});

function startSelected() {
  app.cup = null;
  newRace(app.trackIndex, app.reverse);
}

function startCup() {
  app.cup = { round: 0, points: RACERS.map(() => 0), wins: RACERS.map(() => 0) };
  newRace(0, false);
}

function recordCupResult() {
  if (!app.cup || !app.race || app.race.cupRecorded) return;
  app.race.cupRecorded = true;
  const sorted = updatePositions(app.race);
  sorted.forEach((racer, i) => {
    app.cup.points[racer.index] += CUP_POINTS[i];
    if (i === 0) app.cup.wins[racer.index] += 1;
  });
}

function advanceAfterResults() {
  if (app.cup && app.cup.round < CUP_ROUNDS - 1) {
    app.cup.round += 1;
    newRace(app.cup.round, false);
  } else {
    app.cup = null;
    app.screen = 'title';
  }
}

// ---------- drawing helpers ----------

function bigTitle(text, x, y, size, color, align = 'center') {
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.lineWidth = Math.max(4, size / 9);
  ctx.strokeStyle = 'rgba(16,5,38,0.92)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function button(x, y, w, h, label, action, accent = '#ff4fa3') {
  const hover = app.mouse.x >= x && app.mouse.x <= x + w && app.mouse.y >= y && app.mouse.y <= y + h;
  ctx.fillStyle = hover ? accent : 'rgba(20,8,46,0.86)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  app.buttons.push({ x, y, w, h, action });
}

function dimOverlay(alpha = 0.45) {
  ctx.fillStyle = `rgba(10,3,26,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// ---------- screens ----------

function drawTitle(dt) {
  const backdrop = backdropRace();
  updateRace(backdrop, { up: true, left: Math.sin(app.time * 0.4) > 0.55, right: Math.sin(app.time * 0.4) < -0.55, drift: false }, dt);
  if (backdrop.phase === 'finished' || backdrop.raceTime > 34) {
    app.backdrop = null;
    return;
  }
  renderer.drawWorld(backdrop);
  dimOverlay(0.34);

  bigTitle('NEON DUMPLING', VIEW_W / 2, 118, 92, '#ffd94d');
  bigTitle('GRAND PRIX', VIEW_W / 2, 202, 92, '#ff4fa3');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 27px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Drift to fill the spice meter — then breathe fire', VIEW_W / 2, 268);
  ctx.fillStyle = '#9fe8ff';
  ctx.font = '700 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${TRACKS.length} circuits ×2 = ${LAYOUTS} layouts · ${RACERS.length} racers · ${NAMED_CORNERS} named corners · ${CUP_ROUNDS}-round cup · ${TOTAL_MEDALS} medals`, VIEW_W / 2, 302);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`★ MEDALS ${medalCount()} / ${TOTAL_MEDALS} ★`, VIEW_W / 2, 334);

  // The whole 16-kart grid parades under the title, two rows of eight.
  RACERS.forEach((racer, i) => {
    const sprite = kartSprites[i];
    const row = Math.floor(i / 8);
    const col = i % 8;
    const w = row === 0 ? 104 : 132;
    const h = w * sprite.height / sprite.width;
    const x = 118 + col * 150 + (row === 0 ? 34 : 0);
    const y = row === 0 ? 404 : 486;
    const bob = Math.sin(app.time * 5 + i * 1.3) * 4;
    ctx.drawImage(sprite, x - w / 2, y - h / 2 + bob, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(racer.name, x, y + h / 2 + 10);
  });

  button(VIEW_W / 2 - 330, 556, 300, 64, 'SINGLE RACE', () => { app.screen = 'select'; });
  button(VIEW_W / 2 + 30, 556, 300, 64, 'DUMPLING CUP', startCup, '#ffb03a');
  button(VIEW_W / 2 - 150, 634, 300, 52, 'HOW TO PLAY', () => { app.screen = 'help'; }, '#40e0ff');
}

function drawSelect() {
  const backdrop = backdropRace();
  renderer.drawWorld(backdrop);
  dimOverlay(0.62);
  bigTitle('CHOOSE YOUR CIRCUIT', VIEW_W / 2, 52, 48, '#ffd94d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fe8ff';
  ctx.font = '800 21px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`${TRACKS.length} circuits ×2 directions = ${LAYOUTS} layouts · ${NAMED_CORNERS} named corners · ★ medals ${medalCount()}/${TOTAL_MEDALS}`, VIEW_W / 2, 92);

  // Left: the featured circuit, big outline and its named corners.
  const track = TRACKS[app.trackIndex];
  const cardX = 48, cardY = 116, cardW = 520, cardH = 428;
  ctx.fillStyle = 'rgba(58,22,110,0.94)';
  ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, cardH, 20); ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, cardH, 20); ctx.stroke();
  const outline = trackOutline(buildTrack(app.trackIndex, app.reverse));
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 8; ctx.lineJoin = 'round';
  ctx.beginPath();
  outline.forEach((p, j) => {
    const px = cardX + 44 + p.x * (cardW - 88);
    const py = cardY + 30 + p.y * 210;
    if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#ff4fa3';
  ctx.beginPath();
  ctx.arc(cardX + 44 + outline[0].x * (cardW - 88), cardY + 30 + outline[0].y * 210, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px "Trebuchet MS", Verdana, sans-serif';
  wrapText(`${app.trackIndex + 1}. ${track.name}${app.reverse ? ' R' : ''}`, cardX + cardW / 2, cardY + 286, cardW - 40, 36);
  ctx.fillStyle = '#cdbcf5';
  ctx.font = '700 20px "Trebuchet MS", Verdana, sans-serif';
  wrapText(track.tagline, cardX + cardW / 2, cardY + 338, cardW - 48, 25);
  ctx.fillStyle = '#9fe8ff';
  ctx.font = '700 16px "Trebuchet MS", Verdana, sans-serif';
  wrapText(track.namedCorners.join(' · '), cardX + cardW / 2, cardY + 392, cardW - 40, 21);

  // Right: all twenty circuits in a clickable grid, medal tier shown.
  const gridX = 592, gridY = 116, cellW = 320, cellH = 37;
  TRACKS.forEach((t, i) => {
    const col = Math.floor(i / 10);
    const row = i % 10;
    const x = gridX + col * (cellW + 12);
    const y = gridY + row * (cellH + 6);
    const selected = i === app.trackIndex;
    ctx.fillStyle = selected ? 'rgba(255,217,77,0.92)' : 'rgba(18,8,42,0.88)';
    ctx.beginPath(); ctx.roundRect(x, y, cellW, cellH, 14); ctx.fill();
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = selected ? 4 : 2;
    ctx.beginPath(); ctx.roundRect(x, y, cellW, cellH, 14); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = selected ? '#241842' : '#ffd94d';
    ctx.font = '900 19px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(String(i + 1), x + 12, y + cellH / 2);
    ctx.fillStyle = selected ? '#241842' : '#ffffff';
    ctx.font = '900 17px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(t.name, x + 48, y + cellH / 2);
    const tier = medals[`${i}${app.reverse ? 'R' : 'F'}`];
    if (tier) {
      ctx.fillStyle = selected ? '#7a4a00' : '#ffd94d';
      ctx.font = '900 17px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('★', x + cellW - 12, y + cellH / 2);
    }
    app.buttons.push({ x, y, w: cellW, h: cellH, action: () => { app.trackIndex = i; } });
  });

  button(VIEW_W / 2 - 360, 566, 340, 60, app.reverse ? 'REVERSE (X)' : 'FORWARD (X)',
    () => { app.reverse = !app.reverse; }, '#40e0ff');
  button(VIEW_W / 2 + 20, 566, 340, 60, 'START RACE →', startSelected);
  ctx.fillStyle = '#cdbcf5';
  ctx.font = '700 19px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('← → choose · X reverse · Enter start · Esc back', VIEW_W / 2, 664);
}

function wrapText(text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + (i - (lines.length - 1) / 2) * lineHeight));
}

function drawHelp() {
  const backdrop = backdropRace();
  renderer.drawWorld(backdrop);
  dimOverlay(0.66);
  bigTitle('HOW TO PLAY', VIEW_W / 2, 66, 54, '#ffd94d');

  renderer.panel(120, 116, 1040, 470, 0.82);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const lines = [
    ['DRIVE', 'Arrow keys or WASD. Up is throttle, Down is brake.'],
    ['DRIFT + SPICE', 'Hold SHIFT while steering in corners. The spice meter fills through'],
    ['', 'three tiers — release SHIFT to fire the boost. Full meter = INFERNO.'],
    ['ITEMS', 'Drive through glowing ? boxes, then press SPACE. Leaders get shields'],
    ['', 'and slicks; the back of the pack gets rockets and triple steamers.'],
    ['DUMPLINGS', 'Golden dumplings charge your spice meter. Grab the racing line.'],
    ['WIN', 'Three laps, sixteen racers. First across the line takes the dumpling.'],
    ['CUP + MEDALS', `${CUP_ROUNDS} rounds across ${TRACKS.length} circuits, points for every place. Top-3 on any of`],
    ['', `${LAYOUTS} layouts earns a medal — ${TOTAL_MEDALS} to collect.`],
  ];
  lines.forEach(([head, body], i) => {
    const y = 158 + i * 34;
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(head, 168, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 21px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(body, 392, y);
  });

  // Item catalogue.
  Object.values(ITEMS).forEach((item, i) => {
    const x = 168 + i * 172;
    const y = 452;
    ctx.drawImage(itemIcons[item.id], x, y, 76, 76);
    ctx.textAlign = 'center';
    ctx.fillStyle = item.color;
    ctx.font = '900 17px "Trebuchet MS", Verdana, sans-serif';
    wrapText(item.name, x + 38, y + 96, 160, 20);
    ctx.textAlign = 'left';
  });

  button(VIEW_W / 2 - 150, 622, 300, 56, '← BACK', () => { app.screen = 'title'; }, '#40e0ff');
}

function drawCountdown(race) {
  const n = Math.ceil(race.countdown);
  if (n <= 0) return;
  const frac = race.countdown - Math.floor(race.countdown);
  const scale = 1.6 - frac * 0.6;
  ctx.save();
  ctx.translate(VIEW_W / 2, 300);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, frac * 2.4);
  bigTitle(String(n), 0, 0, 150, n === 1 ? '#37d67a' : '#ffd94d');
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(race.track.def.name + (race.reverse ? ' — REVERSE' : ''), VIEW_W / 2, 156);
  ctx.fillStyle = '#9fe8ff';
  ctx.font = '700 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Hold ↑ to launch · SHIFT drifts · SPACE fires your item', VIEW_W / 2, 190);
}

function drawRace(dt) {
  const race = app.race;
  if (!race.paused && !app.frozen) updateRace(race, input, dt);
  renderer.drawWorld(race);
  renderer.drawHud(race);
  if (race.phase === 'countdown') drawCountdown(race);
  if (race.paused) {
    dimOverlay(0.55);
    bigTitle('PAUSED', VIEW_W / 2, 300, 84, '#ffffff');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cdbcf5';
    ctx.font = '700 24px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('P resume · R restart · Esc quit to title', VIEW_W / 2, 372);
  }
  if (race.phase === 'finished' && app.time - race.finishedAt > 2.6) {
    recordCupResult();
    if (!race.medalAwarded) {
      race.medalAwarded = true;
      race.newMedal = awardMedal(race.trackIndex, race.reverse, race.player.position);
    }
    app.screen = 'results';
    app.resultsShownAt = app.time;
  }
}

function drawResults() {
  const race = app.race;
  updateRace(race, { up: true }, 1 / 60);
  renderer.drawWorld(race);
  dimOverlay(0.52);

  const sorted = updatePositions(race);
  const playerPlace = race.player.position;
  const cupFinal = app.cup && app.cup.round >= CUP_ROUNDS - 1;
  let heading = playerPlace === 1 ? 'YOU WIN THE DUMPLING!' : `FINISHED ${playerPlace}${['st', 'nd', 'rd'][playerPlace - 1] || 'th'}`;
  if (cupFinal) {
    const champion = app.cup.points.indexOf(Math.max(...app.cup.points));
    heading = champion === 0 ? 'CUP CHAMPION!' : `CUP CHAMPION: ${RACERS[champion].name}`;
  }
  bigTitle(heading, VIEW_W / 2, 62, 52, '#ffd94d');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 23px "Trebuchet MS", Verdana, sans-serif';
  const cupLabel = app.cup ? `Dumpling Cup · Round ${app.cup.round + 1} of ${CUP_ROUNDS} · ` : '';
  ctx.fillText(`${cupLabel}${race.track.def.name}${race.reverse ? ' R' : ''} · your time ${formatTime(race.player.finishTime)} · best lap ${formatTime(race.player.bestLap)} · ${race.player.dumplings} golden dumplings${race.newMedal ? ` · ★ ${race.newMedal} MEDAL (${medalCount()}/${TOTAL_MEDALS})` : ''}`, VIEW_W / 2, 104);

  // Podium: top three karts, winner raised.
  const podium = [sorted[1], sorted[0], sorted[2]];
  const podiumX = [VIEW_W / 2 - 300, VIEW_W / 2, VIEW_W / 2 + 300];
  const podiumY = [330, 286, 348];
  const podiumH = [86, 130, 68];
  podium.forEach((racer, i) => {
    if (!racer) return;
    const sprite = kartSprites[racer.index];
    const w = i === 1 ? 250 : 205;
    const h = w * sprite.height / sprite.width;
    const bob = Math.sin(app.time * 4 + i * 2) * 5;
    ctx.fillStyle = ['#c0c8e8', '#ffd94d', '#e8a06a'][i];
    ctx.beginPath();
    ctx.roundRect(podiumX[i] - 105, podiumY[i], 210, podiumH[i], 10);
    ctx.fill();
    ctx.fillStyle = '#241842';
    ctx.font = '900 52px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String([2, 1, 3][i]), podiumX[i], podiumY[i] + podiumH[i] / 2);
    ctx.drawImage(sprite, podiumX[i] - w / 2, podiumY[i] - h + 8 + bob, w, h);
    ctx.fillStyle = racer.isPlayer ? '#ffd94d' : '#ffffff';
    ctx.font = '900 25px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(racer.name, podiumX[i], podiumY[i] - h - 16 + bob);
  });

  // Full classification (or cup standings) under the podium.
  const tableY = 462;
  renderer.panel(140, tableY - 26, 1000, 196, 0.78);
  const rows = app.cup
    ? RACERS.map((r, i) => ({ name: r.name, index: i, points: app.cup.points[i], wins: app.cup.wins[i] }))
        .sort((a, b) => b.points - a.points || b.wins - a.wins)
    : sorted.map((r) => ({ name: r.name, index: r.index, racer: r }));
  rows.forEach((row, i) => {
    const col = Math.floor(i / 4);
    const line = i % 4;
    const x = 172 + col * 248;
    const y = tableY + 8 + line * 42;
    ctx.textAlign = 'left';
    ctx.fillStyle = row.index === 0 ? '#ffd94d' : '#ffffff';
    ctx.font = '900 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`${i + 1}. ${row.name}`, x, y);
    ctx.textAlign = 'right';
    ctx.font = '700 18px "Trebuchet MS", Verdana, sans-serif';
    if (app.cup) {
      ctx.fillText(`${row.points} pts`, x + 228, y);
    } else if (row.racer.finished) {
      ctx.fillText(formatTime(row.racer.finishTime), x + 228, y);
    } else {
      const gap = (race.player.progress - row.racer.progress) / Math.max(1, row.racer.speed);
      ctx.fillText('+' + gap.toFixed(1) + 's', x + 228, y);
    }
  });
  if (app.cup) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fe8ff';
    ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('CUP STANDINGS', VIEW_W / 2, tableY - 44);
  }

  const nextLabel = app.cup && app.cup.round < CUP_ROUNDS - 1
    ? `NEXT: ${TRACKS[app.cup.round + 1].name.toUpperCase()} →`
    : 'BACK TO TITLE';
  button(VIEW_W / 2 - 230, 656, 460, 52, nextLabel, advanceAfterResults);
}

// ---------- main loop ----------

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  app.time += dt;
  app.buttons = [];
  if (app.screen === 'title') drawTitle(dt);
  else if (app.screen === 'select') drawSelect();
  else if (app.screen === 'help') drawHelp();
  else if (app.screen === 'race') drawRace(dt);
  else if (app.screen === 'results') drawResults();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Screenshot / demo staging: ?shot=grid|race|drift|finish|title|select|help
// puts the real game into that moment so captures show genuine gameplay.
const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'title' || shot === 'select' || shot === 'help') {
  app.screen = shot;
} else if (shot) {
  newRace(0, false);
  stageScene(app.race, shot);
  app.frozen = true;
  sound.stopEngine();
}
window.__dumplingGP = { app, stageScene, newRace };
