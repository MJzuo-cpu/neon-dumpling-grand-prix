// Neon Dumpling Grand Prix - boot, screens and input.
//
// Screens: title (over a live race backdrop), track select, how-to-play,
// the race itself, results with a podium, and a three-track cup mode with
// points. Keyboard drives; the mouse clicks menus. Everything renders on
// one canvas from the game's own code - no assets, no network.

import { TRACKS, trackOutline, buildTrack } from './tracks.js';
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

const CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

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
  if (app.cup && app.cup.round < TRACKS.length - 1) {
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
  ctx.fillText('3 tracks (+reverse) · 8 racers · 3 laps · items, shortcuts of nerve, cup mode', VIEW_W / 2, 302);

  // The whole grid parades under the title.
  RACERS.forEach((racer, i) => {
    const sprite = kartSprites[i];
    const w = 148;
    const h = w * sprite.height / sprite.width;
    const x = 118 + i * 150;
    const bob = Math.sin(app.time * 5 + i * 1.3) * 4;
    ctx.drawImage(sprite, x - w / 2, 468 - h / 2 + bob, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(racer.name, x, 468 + h / 2 + 12);
  });

  button(VIEW_W / 2 - 330, 556, 300, 64, 'SINGLE RACE', () => { app.screen = 'select'; });
  button(VIEW_W / 2 + 30, 556, 300, 64, 'DUMPLING CUP', startCup, '#ffb03a');
  button(VIEW_W / 2 - 150, 634, 300, 52, 'HOW TO PLAY', () => { app.screen = 'help'; }, '#40e0ff');
}

function drawSelect() {
  const backdrop = backdropRace();
  renderer.drawWorld(backdrop);
  dimOverlay(0.58);
  bigTitle('CHOOSE YOUR CIRCUIT', VIEW_W / 2, 74, 54, '#ffd94d');

  TRACKS.forEach((track, i) => {
    const cardW = 372;
    const cardH = 400;
    const x = 62 + i * (cardW + 26);
    const y = 132;
    const selected = i === app.trackIndex;
    ctx.fillStyle = selected ? 'rgba(58,22,110,0.94)' : 'rgba(18,8,42,0.88)';
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 20);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd94d' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = selected ? 5 : 2;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 20);
    ctx.stroke();

    // Circuit outline.
    const outline = trackOutline(buildTrack(i, app.reverse));
    ctx.strokeStyle = selected ? '#ffd94d' : '#9fe8ff';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    outline.forEach((p, j) => {
      const px = x + 36 + p.x * (cardW - 72);
      const py = y + 34 + p.y * 190;
      if (j === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    const start = outline[0];
    ctx.fillStyle = '#ff4fa3';
    ctx.beginPath();
    ctx.arc(x + 36 + start.x * (cardW - 72), y + 34 + start.y * 190, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 29px "Trebuchet MS", Verdana, sans-serif';
    wrapText(track.name + (app.reverse ? ' R' : ''), x + cardW / 2, y + 268, cardW - 36, 34);
    ctx.fillStyle = '#cdbcf5';
    ctx.font = '700 19px "Trebuchet MS", Verdana, sans-serif';
    wrapText(track.tagline, x + cardW / 2, y + 330, cardW - 44, 24);
    ctx.fillStyle = '#9fe8ff';
    ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(track.namedCorners.join(' · '), x + cardW / 2, y + 374);

    app.buttons.push({ x, y, w: cardW, h: cardH, action: () => { app.trackIndex = i; } });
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
    ['WIN', 'Three laps, eight racers. First across the line takes the dumpling.'],
    ['CUP', 'All three circuits back to back, points for every place.'],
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
  const cupFinal = app.cup && app.cup.round >= TRACKS.length - 1;
  let heading = playerPlace === 1 ? 'YOU WIN THE DUMPLING!' : `FINISHED ${playerPlace}${['st', 'nd', 'rd'][playerPlace - 1] || 'th'}`;
  if (cupFinal) {
    const champion = app.cup.points.indexOf(Math.max(...app.cup.points));
    heading = champion === 0 ? 'CUP CHAMPION!' : `CUP CHAMPION: ${RACERS[champion].name}`;
  }
  bigTitle(heading, VIEW_W / 2, 62, 52, '#ffd94d');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 23px "Trebuchet MS", Verdana, sans-serif';
  const cupLabel = app.cup ? `Dumpling Cup · Race ${app.cup.round + 1} of ${TRACKS.length} · ` : '';
  ctx.fillText(`${cupLabel}${race.track.def.name}${race.reverse ? ' R' : ''} · your time ${formatTime(race.player.finishTime)} · best lap ${formatTime(race.player.bestLap)} · ${race.player.dumplings} golden dumplings`, VIEW_W / 2, 104);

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
  const tableY = 478;
  renderer.panel(240, tableY - 26, 800, 196, 0.78);
  const rows = app.cup
    ? RACERS.map((r, i) => ({ name: r.name, index: i, points: app.cup.points[i], wins: app.cup.wins[i] }))
        .sort((a, b) => b.points - a.points || b.wins - a.wins)
    : sorted.map((r) => ({ name: r.name, index: r.index, racer: r }));
  rows.forEach((row, i) => {
    const col = i < 4 ? 0 : 1;
    const line = i % 4;
    const x = 282 + col * 400;
    const y = tableY + 8 + line * 42;
    ctx.textAlign = 'left';
    ctx.fillStyle = row.index === 0 ? '#ffd94d' : '#ffffff';
    ctx.font = '900 24px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`${i + 1}. ${row.name}`, x, y);
    ctx.textAlign = 'right';
    ctx.font = '700 22px "Trebuchet MS", Verdana, sans-serif';
    if (app.cup) {
      ctx.fillText(`${row.points} pts`, x + 330, y);
    } else if (row.racer.finished) {
      ctx.fillText(formatTime(row.racer.finishTime), x + 330, y);
    } else {
      const gap = (race.player.progress - row.racer.progress) / Math.max(1, row.racer.speed);
      ctx.fillText('+' + gap.toFixed(1) + 's', x + 330, y);
    }
  });
  if (app.cup) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fe8ff';
    ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('CUP STANDINGS', VIEW_W / 2, tableY - 44);
  }

  const nextLabel = app.cup && app.cup.round < TRACKS.length - 1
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
