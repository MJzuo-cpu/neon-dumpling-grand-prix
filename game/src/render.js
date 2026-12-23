// Rendering for Neon Dumpling Grand Prix: a pseudo-3D segment road under a
// neon night sky. Roadside art (lanterns, food stalls, steamers, billboards,
// the great dumpling arch) is painted once onto offscreen canvases and then
// blitted with perspective scale; glow comes from pre-rendered radial
// gradients, never from per-frame shadowBlur.

import { SEGMENT_LENGTH, ROAD_WIDTH, findSegment, trackOutline } from './tracks.js';
import { ITEMS } from './items.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const CAMERA_HEIGHT = 1180;
export const CAMERA_DEPTH = 0.84;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
const DRAW_DISTANCE = 175;
const FOG_DENSITY = 3.1;

const HUES = ['#ff4fa3', '#40e0ff', '#ffd94d', '#37d67a', '#b388ff', '#ff9f2e'];

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function glowDot(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function paintLantern(color) {
  const c = makeCanvas(140, 340);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1c1430';
  ctx.fillRect(66, 90, 8, 250);
  ctx.fillRect(38, 332, 64, 8);
  glowDot(ctx, 70, 62, 68, color + 'aa');
  const grad = ctx.createRadialGradient(58, 44, 6, 70, 62, 46);
  grad.addColorStop(0, '#fff6e0');
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, '#8c1d4e');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(70, 62, 38, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,10,40,0.55)';
  ctx.lineWidth = 3;
  for (const dx of [-24, -12, 0, 12, 24]) {
    ctx.beginPath();
    ctx.moveTo(70 + dx * 0.4, 20);
    ctx.quadraticCurveTo(70 + dx, 62, 70 + dx * 0.4, 104);
    ctx.stroke();
  }
  ctx.fillStyle = '#2b1a12';
  ctx.fillRect(52, 12, 36, 10);
  ctx.fillRect(52, 102, 36, 10);
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(70, 112);
  ctx.lineTo(70, 140);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(60, 140);
  ctx.lineTo(80, 140);
  ctx.lineTo(70, 162);
  ctx.closePath();
  ctx.fill();
  return c;
}

function paintStall(sign, hue) {
  const c = makeCanvas(440, 330);
  const ctx = c.getContext('2d');
  const accent = HUES[hue % HUES.length];
  // Counter and body.
  ctx.fillStyle = '#2a1c44';
  ctx.fillRect(50, 190, 340, 130);
  ctx.fillStyle = '#3a2660';
  ctx.fillRect(50, 190, 340, 22);
  ctx.fillStyle = '#1c1233';
  ctx.fillRect(70, 232, 300, 88);
  // Warm interior with hanging bulbs and steamer stacks.
  const warm = ctx.createLinearGradient(0, 120, 0, 320);
  warm.addColorStop(0, '#5c2b12');
  warm.addColorStop(1, '#2b1408');
  ctx.fillStyle = warm;
  ctx.fillRect(76, 128, 288, 96);
  for (let i = 0; i < 6; i++) {
    glowDot(ctx, 104 + i * 46, 148, 26, 'rgba(255,190,90,0.85)');
    ctx.fillStyle = '#ffe6b0';
    ctx.beginPath();
    ctx.arc(104 + i * 46, 148, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const sx of [110, 300]) {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i % 2 ? '#c48f45' : '#d9a45b';
      ctx.beginPath();
      ctx.ellipse(sx, 208 - i * 17, 34, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx - 34, 208 - i * 17, 68, 8);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(sx, 150, 20, 9, 0, Math.PI, 0);
    ctx.fill();
  }
  // Striped awning.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#fff3f8' : accent;
    ctx.beginPath();
    ctx.moveTo(30 + i * 38, 128);
    ctx.lineTo(68 + i * 38, 128);
    ctx.lineTo(58 + i * 38, 84);
    ctx.lineTo(40 + i * 38, 84);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = accent;
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    ctx.arc(49 + i * 38, 130, 19, 0, Math.PI);
    ctx.fill();
  }
  // Neon sign.
  glowDot(ctx, 220, 46, 150, accent + '66');
  ctx.fillStyle = '#14082b';
  rounded(ctx, 70, 14, 300, 58, 14);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  rounded(ctx, 70, 14, 300, 58, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sign, 220, 45);
  // Posts.
  ctx.fillStyle = '#1c1430';
  ctx.fillRect(58, 128, 10, 196);
  ctx.fillRect(372, 128, 10, 196);
  return c;
}

function paintSteamer() {
  const c = makeCanvas(280, 330);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#241842';
  ctx.fillRect(40, 292, 200, 34);
  for (let i = 0; i < 5; i++) {
    const y = 282 - i * 44;
    const w = 210 - i * 10;
    ctx.fillStyle = i % 2 ? '#c48f45' : '#dfae63';
    ctx.beginPath();
    ctx.ellipse(140, y, w / 2, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a97a38';
    ctx.fillRect(140 - w / 2, y, w, 20);
    ctx.strokeStyle = 'rgba(90,55,15,0.6)';
    ctx.lineWidth = 3;
    for (let x = -3; x <= 3; x++) {
      ctx.beginPath();
      ctx.moveTo(140 + x * (w / 8), y - 16);
      ctx.lineTo(140 + x * (w / 8), y + 18);
      ctx.stroke();
    }
  }
  // The hero dumpling on top, steaming.
  ctx.fillStyle = '#fff7e8';
  ctx.beginPath();
  ctx.ellipse(140, 62, 62, 34, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#e8d9bd';
  ctx.lineWidth = 5;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(140 + i * 17, 62);
    ctx.quadraticCurveTo(140 + i * 18, 36, 140 + i * 10, 30);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const x of [104, 140, 176]) {
    ctx.beginPath();
    ctx.moveTo(x, 22);
    ctx.quadraticCurveTo(x - 10, 8, x, -4);
    ctx.stroke();
  }
  return c;
}

function paintBillboard(sign, hue) {
  const c = makeCanvas(480, 340);
  const ctx = c.getContext('2d');
  const accent = HUES[hue % HUES.length];
  ctx.fillStyle = '#1c1430';
  ctx.fillRect(96, 220, 22, 120);
  ctx.fillRect(362, 220, 22, 120);
  glowDot(ctx, 240, 118, 210, accent + '55');
  const panel = ctx.createLinearGradient(0, 20, 0, 220);
  panel.addColorStop(0, '#241050');
  panel.addColorStop(1, '#12062b');
  ctx.fillStyle = panel;
  rounded(ctx, 26, 18, 428, 204, 20);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 7;
  rounded(ctx, 26, 18, 428, 204, 20);
  ctx.stroke();
  // Dumpling mascot.
  ctx.fillStyle = '#fff7e8';
  ctx.beginPath();
  ctx.ellipse(118, 132, 58, 34, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#e8d9bd';
  ctx.lineWidth = 4;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(118 + i * 20, 132);
    ctx.quadraticCurveTo(118 + i * 21, 104, 118 + i * 12, 99);
    ctx.stroke();
  }
  ctx.fillStyle = '#241842';
  ctx.beginPath();
  ctx.arc(102, 122, 5, 0, Math.PI * 2);
  ctx.arc(134, 122, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#241842';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(118, 126, 12, 0.25, Math.PI - 0.25);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const words = sign.split(' ');
  if (words.length > 1 && sign.length > 9) {
    ctx.fillText(words[0], 196, 92);
    ctx.fillStyle = accent;
    ctx.fillText(words.slice(1).join(' '), 196, 146);
  } else {
    ctx.fillText(sign, 196, 118);
  }
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 24px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('EAT · RACE · REPEAT', 196, 188);
  return c;
}

function paintChiliPlant() {
  const c = makeCanvas(180, 210);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8c3b1d';
  ctx.beginPath();
  ctx.moveTo(48, 150);
  ctx.lineTo(132, 150);
  ctx.lineTo(120, 206);
  ctx.lineTo(60, 206);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a84a24';
  ctx.fillRect(42, 138, 96, 16);
  ctx.strokeStyle = '#1e7a3c';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (const [dx, dy] of [[-38, -52], [-16, -78], [8, -88], [32, -66], [44, -38]]) {
    ctx.beginPath();
    ctx.moveTo(90, 142);
    ctx.quadraticCurveTo(90 + dx * 0.5, 110, 90 + dx, 142 + dy);
    ctx.stroke();
    ctx.fillStyle = '#2fae57';
    ctx.beginPath();
    ctx.ellipse(90 + dx, 140 + dy, 20, 11, dx * 0.02, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [x, y] of [[58, 96], [92, 66], [122, 92], [76, 118], [110, 124]]) {
    ctx.fillStyle = '#e8321e';
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.quadraticCurveTo(x + 12, y + 4, x + 2, y + 20);
    ctx.quadraticCurveTo(x - 8, y + 4, x, y - 14);
    ctx.fill();
    ctx.fillStyle = '#37d67a';
    ctx.fillRect(x - 3, y - 20, 7, 8);
  }
  return c;
}

function paintArch() {
  const c = makeCanvas(1500, 560);
  const ctx = c.getContext('2d');
  // Pillars.
  for (const px of [70, 1360]) {
    const grad = ctx.createLinearGradient(px, 0, px + 70, 0);
    grad.addColorStop(0, '#3a2660');
    grad.addColorStop(0.5, '#5b3a8f');
    grad.addColorStop(1, '#2a1c44');
    ctx.fillStyle = grad;
    ctx.fillRect(px, 210, 70, 350);
    ctx.fillStyle = '#ff4fa3';
    ctx.fillRect(px, 210, 70, 14);
    ctx.fillRect(px, 520, 70, 14);
    for (let i = 0; i < 4; i++) {
      glowDot(ctx, px + 35, 270 + i * 70, 44, i % 2 ? 'rgba(64,224,255,0.8)' : 'rgba(255,79,163,0.8)');
      ctx.fillStyle = '#fff6e0';
      ctx.beginPath();
      ctx.ellipse(px + 35, 270 + i * 70, 17, 21, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Banner beam.
  const beam = ctx.createLinearGradient(0, 120, 0, 230);
  beam.addColorStop(0, '#2b1150');
  beam.addColorStop(1, '#170838');
  ctx.fillStyle = beam;
  rounded(ctx, 40, 118, 1420, 112, 26);
  ctx.fill();
  ctx.strokeStyle = '#ff4fa3';
  ctx.lineWidth = 7;
  rounded(ctx, 40, 118, 1420, 112, 26);
  ctx.stroke();
  ctx.strokeStyle = '#40e0ff';
  ctx.lineWidth = 3;
  rounded(ctx, 56, 132, 1388, 84, 18);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEON DUMPLING GRAND PRIX', 750, 176);
  // The great dumpling crowning the arch.
  glowDot(ctx, 750, 74, 190, 'rgba(255,207,63,0.55)');
  ctx.fillStyle = '#fff7e8';
  ctx.beginPath();
  ctx.ellipse(750, 118, 170, 86, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#e8d9bd';
  ctx.lineWidth = 8;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(750 + i * 36, 118);
    ctx.quadraticCurveTo(750 + i * 38, 52, 750 + i * 20, 40);
    ctx.stroke();
  }
  ctx.fillStyle = '#241842';
  ctx.beginPath();
  ctx.arc(700, 92, 10, 0, Math.PI * 2);
  ctx.arc(800, 92, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#241842';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(750, 98, 30, 0.3, Math.PI - 0.3);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,120,160,0.8)';
  ctx.beginPath();
  ctx.ellipse(668, 104, 20, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(832, 104, 20, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Checker flags on the pillars.
  for (const fx of [105, 1395]) {
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillStyle = (r + col) % 2 ? '#12062b' : '#ffffff';
        ctx.fillRect(fx - 36 + col * 18, 236 + r * 18, 18, 18);
      }
    }
  }
  return c;
}

function paintItemBox() {
  const c = makeCanvas(120, 120);
  const ctx = c.getContext('2d');
  glowDot(ctx, 60, 60, 58, 'rgba(255,217,77,0.75)');
  const grad = ctx.createLinearGradient(18, 18, 102, 102);
  grad.addColorStop(0, 'rgba(255,240,180,0.95)');
  grad.addColorStop(0.5, 'rgba(255,180,58,0.92)');
  grad.addColorStop(1, 'rgba(255,110,64,0.95)');
  ctx.fillStyle = grad;
  rounded(ctx, 20, 20, 80, 80, 16);
  ctx.fill();
  ctx.strokeStyle = '#fff6e0';
  ctx.lineWidth = 5;
  rounded(ctx, 20, 20, 80, 80, 16);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140,60,10,0.7)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(20, 60);
  ctx.lineTo(100, 60);
  ctx.moveTo(60, 20);
  ctx.lineTo(60, 100);
  ctx.stroke();
  ctx.fillStyle = '#7a2b05';
  ctx.font = '900 52px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 60, 64);
  return c;
}

function paintGoldenDumpling() {
  const c = makeCanvas(100, 80);
  const ctx = c.getContext('2d');
  glowDot(ctx, 50, 42, 48, 'rgba(255,217,77,0.8)');
  const grad = ctx.createLinearGradient(0, 12, 0, 68);
  grad.addColorStop(0, '#ffe98a');
  grad.addColorStop(1, '#e8a81c');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(50, 64, 40, 30, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#b57d10';
  ctx.lineWidth = 4;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(50 + i * 11, 64);
    ctx.quadraticCurveTo(50 + i * 12, 40, 50 + i * 7, 36);
    ctx.stroke();
  }
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath();
  ctx.ellipse(34, 46, 10, 6, -0.5, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function paintSkyline(seed, color, windowColor, heightBase) {
  const c = makeCanvas(2048, 360);
  const ctx = c.getContext('2d');
  let state = seed >>> 0;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  let x = 0;
  while (x < 2048) {
    const w = 70 + rand() * 130;
    const h = heightBase + rand() * 190;
    ctx.fillStyle = color;
    ctx.fillRect(x, 360 - h, w, h);
    if (rand() > 0.55) {
      // Pagoda-ish roof tier.
      ctx.beginPath();
      ctx.moveTo(x - 8, 360 - h);
      ctx.lineTo(x + w / 2, 360 - h - 34);
      ctx.lineTo(x + w + 8, 360 - h);
      ctx.closePath();
      ctx.fill();
    }
    for (let wy = 360 - h + 16; wy < 344; wy += 24) {
      for (let wx = x + 10; wx < x + w - 12; wx += 22) {
        if (rand() > 0.45) {
          ctx.fillStyle = rand() > 0.82 ? '#ff9fd0' : windowColor;
          ctx.globalAlpha = 0.55 + rand() * 0.45;
          ctx.fillRect(wx, wy, 10, 13);
        }
      }
    }
    ctx.globalAlpha = 1;
    x += w + 6 + rand() * 30;
  }
  return c;
}

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    this.lanterns = HUES.map((hue) => paintLantern(hue));
    this.stalls = new Map();
    this.billboards = new Map();
    this.steamer = paintSteamer();
    this.chiliPlant = paintChiliPlant();
    this.arch = paintArch();
    this.itemBox = paintItemBox();
    this.goldenDumpling = paintGoldenDumpling();
    this.skylineFar = paintSkyline(424242, '#1d0f42', '#ffd98a', 90);
    this.skylineNear = paintSkyline(777001, '#120830', '#ffe6b0', 40);
    this.stars = [];
    let state = 13579;
    const rand = () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
    for (let i = 0; i < 170; i++) {
      this.stars.push({ x: rand() * VIEW_W, y: rand() * 300, r: 0.7 + rand() * 1.7, tw: rand() * Math.PI * 2 });
    }
    this.outlineCache = new Map();
  }

  stallSprite(sign, hue) {
    const key = sign + '|' + hue;
    if (!this.stalls.has(key)) this.stalls.set(key, paintStall(sign, hue));
    return this.stalls.get(key);
  }

  billboardSprite(sign, hue) {
    const key = sign + '|' + hue;
    if (!this.billboards.has(key)) this.billboards.set(key, paintBillboard(sign, hue));
    return this.billboards.get(key);
  }

  drawSky(theme, skyOffset, hillOffset, time) {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
    grad.addColorStop(0, theme.sky[0]);
    grad.addColorStop(0.55, theme.sky[1]);
    grad.addColorStop(1, theme.sky[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Stars.
    for (const star of this.stars) {
      const alpha = 0.45 + 0.4 * Math.sin(time * 2 + star.tw);
      ctx.fillStyle = `rgba(255,244,214,${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc((star.x - skyOffset * 0.12 % VIEW_W + VIEW_W) % VIEW_W, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Moon with a dumpling-crater smile.
    const moonX = 952 - (skyOffset * 0.05 % 240);
    glowDot(ctx, moonX, 96, 120, 'rgba(255,230,170,0.5)');
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(moonX, 96, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0dcb2';
    for (const [dx, dy, r] of [[-16, -10, 9], [14, 12, 7], [18, -18, 5]]) {
      ctx.beginPath();
      ctx.arc(moonX + dx, 96 + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Parallax skylines.
    const horizon = VIEW_H * 0.525 + hillOffset;
    this.blitTiled(this.skylineFar, -(skyOffset * 0.22 % 2048), horizon - 252, 2048, 270);
    this.blitTiled(this.skylineNear, -(skyOffset * 0.45 % 2048), horizon - 196, 2048, 214);
  }

  blitTiled(img, x, y, w, h) {
    const ctx = this.ctx;
    let startX = x % w;
    if (startX > 0) startX -= w;
    for (let px = startX; px < VIEW_W; px += w) ctx.drawImage(img, px, y, w, h);
  }

  project(point, cameraX, cameraY, cameraZ, depth) {
    const dz = point.world.z - cameraZ;
    point.camera.x = (point.world.x || 0) - cameraX;
    point.camera.y = point.world.y - cameraY;
    point.camera.z = dz;
    point.screen.scale = depth / Math.max(1, dz);
    point.screen.x = Math.round(VIEW_W / 2 + point.screen.scale * point.camera.x * VIEW_W / 2);
    point.screen.y = Math.round(VIEW_H / 2 - point.screen.scale * point.camera.y * VIEW_H / 2);
    point.screen.w = Math.round(point.screen.scale * ROAD_WIDTH * VIEW_W / 2);
  }

  polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  drawSegment(theme, seg) {
    const ctx = this.ctx;
    const p1 = seg.p1.screen;
    const p2 = seg.p2.screen;
    const light = seg.color === 'light' || seg.color === 'startLight';
    // Ground.
    ctx.fillStyle = light ? theme.grassLight : theme.grassDark;
    ctx.fillRect(0, p2.y, VIEW_W, p1.y - p2.y);
    const r1 = p1.w / 7.5;
    const r2 = p2.w / 7.5;
    const l1 = p1.w / 34;
    const l2 = p2.w / 34;
    // Rumble strips.
    this.polygon(p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y,
      light ? theme.rumbleLight : theme.rumbleDark);
    this.polygon(p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y,
      light ? theme.rumbleLight : theme.rumbleDark);
    // Asphalt.
    let roadColor = light ? theme.roadLight : theme.roadDark;
    if (seg.color === 'startLight') roadColor = '#e8e4f5';
    if (seg.color === 'startDark') roadColor = '#17122b';
    this.polygon(p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, roadColor);
    // Neon edge lines.
    ctx.fillStyle = theme.lane;
    this.polygon(p1.x - p1.w + l1 * 2, p1.y, p1.x - p1.w + l1 * 3.4, p1.y, p2.x - p2.w + l2 * 3.4, p2.y, p2.x - p2.w + l2 * 2, p2.y, theme.lane);
    this.polygon(p1.x + p1.w - l1 * 3.4, p1.y, p1.x + p1.w - l1 * 2, p1.y, p2.x + p2.w - l2 * 2, p2.y, p2.x + p2.w - l2 * 3.4, p2.y, theme.lane);
    // Lane dashes.
    if (light && seg.color === 'light') {
      const laneW1 = (p1.w * 2) / 3;
      const laneW2 = (p2.w * 2) / 3;
      let lx1 = p1.x - p1.w + laneW1;
      let lx2 = p2.x - p2.w + laneW2;
      for (let lane = 1; lane < 3; lane++) {
        this.polygon(lx1 - l1 / 2, p1.y, lx1 + l1 / 2, p1.y, lx2 + l2 / 2, p2.y, lx2 - l2 / 2, p2.y, 'rgba(255,246,224,0.92)');
        lx1 += laneW1;
        lx2 += laneW2;
      }
    }
    // Vinegar slicks lie flat on the asphalt.
    for (const slick of seg.slicks) {
      const sx = p1.x + slick.offset * p1.w;
      const sw = p1.w * 0.34;
      const sh = Math.max(2, (p1.y - p2.y) * 1.6);
      ctx.fillStyle = 'rgba(36,16,74,0.92)';
      ctx.beginPath();
      ctx.ellipse(sx, p1.y - sh / 2, sw, sh / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(150,110,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(sx - sw * 0.25, p1.y - sh * 0.62, sw * 0.45, sh * 0.22, -0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSprite(img, scale, destX, destY, offsetX, offsetY, clipY) {
    const ctx = this.ctx;
    const destW = img.width * scale * VIEW_W / 2 * 1.62;
    const destH = img.height * scale * VIEW_W / 2 * 1.62;
    const x = destX + destW * offsetX;
    const y = destY + destH * offsetY;
    const clipH = clipY ? Math.max(0, y + destH - clipY) : 0;
    if (clipH >= destH) return;
    if (clipH > 0) {
      ctx.drawImage(img, 0, 0, img.width, img.height * (1 - clipH / destH), x, y, destW, destH - clipH);
    } else {
      ctx.drawImage(img, x, y, destW, destH);
    }
  }

  drawWorld(state) {
    const { track, player, racers, kartSprites, time } = state;
    const theme = track.def.theme;
    const baseSegment = findSegment(track, player.z);
    const basePercent = (player.z % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const playerSegment = findSegment(track, player.z + PLAYER_Z);
    const playerPercent = ((player.z + PLAYER_Z) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;
    const depth = CAMERA_DEPTH * (1 - state.fovPunch * 0.16);

    this.drawSky(theme, state.skyOffset, state.hillOffset, time);

    let x = 0;
    let dx = -(baseSegment.curve * basePercent);
    let maxY = VIEW_H;
    const segments = track.segments;
    const total = segments.length;
    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const seg = segments[(baseSegment.index + n) % total];
      seg.looped = seg.index < baseSegment.index;
      seg.fog = Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DISTANCE, 2));
      const cameraZ = player.z - (seg.looped ? track.length : 0);
      this.project(seg.p1, player.x * ROAD_WIDTH - x, playerY + CAMERA_HEIGHT, cameraZ, depth);
      this.project(seg.p2, player.x * ROAD_WIDTH - x - dx, playerY + CAMERA_HEIGHT, cameraZ, depth);
      x += dx;
      dx += seg.curve;
      seg.clip = maxY;
      if (seg.p1.camera.z <= depth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
      this.drawSegment(theme, seg);
      // Fog veil.
      if (seg.fog < 0.98) {
        this.ctx.fillStyle = theme.fog + (1 - seg.fog).toFixed(3) + ')';
        this.ctx.fillRect(0, seg.p2.screen.y, VIEW_W, seg.p1.screen.y - seg.p2.screen.y);
      }
      maxY = seg.p1.screen.y;
    }

    // Sprites, boxes, dumplings and rival karts, far to near.
    for (let n = DRAW_DISTANCE - 1; n > 0; n--) {
      const seg = segments[(baseSegment.index + n) % total];
      const scale = seg.p1.screen.scale;
      if (!scale || seg.p1.camera.z <= depth) continue;
      for (const sprite of seg.sprites) {
        let img = null;
        if (sprite.kind === 'lantern') img = this.lanterns[(seg.index / 6 | 0) % this.lanterns.length];
        else if (sprite.kind === 'stall') img = this.stallSprite(sprite.sign, sprite.hue);
        else if (sprite.kind === 'billboard') img = this.billboardSprite(sprite.sign, sprite.hue);
        else if (sprite.kind === 'steamer') img = this.steamer;
        else if (sprite.kind === 'chiliPlant') img = this.chiliPlant;
        else if (sprite.kind === 'arch') img = this.arch;
        if (!img) continue;
        const spriteScale = scale * (sprite.scale || 1) * (sprite.kind === 'arch' ? 2.05 : 1);
        const destX = seg.p1.screen.x + spriteScale * sprite.offset * ROAD_WIDTH * VIEW_W / 2 / (sprite.scale || 1) * (sprite.kind === 'arch' ? 0.49 : 1);
        this.drawSprite(img, spriteScale, destX, seg.p1.screen.y, -0.5, -1, seg.clip);
      }
      for (const box of seg.boxes) {
        if (box.taken > 0) continue;
        const bob = Math.sin(time * 3.4 + seg.index * 0.7 + box.offset * 4) * 0.06;
        const destX = seg.p1.screen.x + scale * box.offset * ROAD_WIDTH * VIEW_W / 2;
        const destY = seg.p1.screen.y - scale * VIEW_H * 0.55 + bob * scale * VIEW_H;
        this.drawSprite(this.itemBox, scale * 0.9, destX, destY, -0.5, -1, seg.clip);
      }
      for (const dumpling of seg.dumplings) {
        if (dumpling.taken) continue;
        const bob = Math.sin(time * 4 + seg.index) * 0.04;
        const destX = seg.p1.screen.x + scale * dumpling.offset * ROAD_WIDTH * VIEW_W / 2;
        const destY = seg.p1.screen.y - scale * VIEW_H * 0.3 + bob * scale * VIEW_H;
        this.drawSprite(this.goldenDumpling, scale * 0.72, destX, destY, -0.5, -1, seg.clip);
      }
      for (const racer of racers) {
        if (racer.isPlayer) continue;
        const relZ = ((racer.z - player.z) % track.length + track.length) % track.length;
        if (relZ > DRAW_DISTANCE * SEGMENT_LENGTH || relZ < 1) continue;
        const racerSeg = findSegment(track, racer.z);
        if (racerSeg !== seg) continue;
        const percent = (racer.z % SEGMENT_LENGTH) / SEGMENT_LENGTH;
        const spriteScale = scale * (0.92 + percent * 0.1);
        const destX = seg.p1.screen.x + scale * racer.x * ROAD_WIDTH * VIEW_W / 2;
        const destY = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * percent;
        this.drawRacerKart(state, racer, kartSprites[racer.index], spriteScale, destX, destY, seg.clip);
      }
    }

    this.drawParticles(state);
    this.drawPlayerKart(state);
  }

  drawRacerKart(state, racer, sprite, scale, destX, destY, clipY) {
    const ctx = this.ctx;
    const w = sprite.width * scale * VIEW_W / 2 * 1.62;
    const h = sprite.height * scale * VIEW_W / 2 * 1.62;
    if (w < 6) return;
    ctx.save();
    ctx.translate(destX, destY - h / 2);
    if (racer.spinTime > 0) ctx.rotate(Math.sin(state.time * 22) * 0.5);
    else ctx.rotate((racer.steerVisual || 0) * 0.06);
    const clipH = clipY ? Math.max(0, destY - clipY) : 0;
    if (clipH < h) {
      ctx.drawImage(sprite, 0, 0, sprite.width, sprite.height * (1 - clipH / h), -w / 2, -h / 2, w, h - clipH);
    }
    ctx.restore();
    if (racer.shieldTime > 0) this.drawShield(destX, destY - h * 0.48, w * 0.62);
    if (racer.boostTime > 0) this.drawFlames(destX, destY - h * 0.16, w * 0.24, state.time, racer.boostTier || 1);
    // Name tag once the kart is big enough to read.
    if (w > 74) {
      ctx.font = '800 17px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      const label = racer.name;
      const tw = ctx.measureText(label).width + 18;
      ctx.fillStyle = 'rgba(14,6,34,0.72)';
      rounded(ctx, destX - tw / 2, destY - h - 30, tw, 24, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, destX, destY - h - 17);
    }
  }

  drawShield(x, y, r) {
    const ctx = this.ctx;
    const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    grad.addColorStop(0, 'rgba(220,250,255,0.5)');
    grad.addColorStop(0.7, 'rgba(64,224,255,0.18)');
    grad.addColorStop(1, 'rgba(64,224,255,0.05)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(174,243,255,0.9)';
    ctx.lineWidth = Math.max(2, r * 0.045);
    ctx.stroke();
  }

  drawFlames(x, y, size, time, tier) {
    const ctx = this.ctx;
    const colors = ['#57c8ff', '#ffb03a', '#ff4fa3'];
    const color = colors[Math.min(2, Math.max(0, tier - 1))];
    for (const side of [-1, 1]) {
      const fx = x + side * size * 0.62;
      const flicker = 0.82 + 0.3 * Math.sin(time * 46 + side * 2.4);
      const len = size * 1.05 * flicker;
      const grad = ctx.createLinearGradient(fx, y, fx, y + len);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, color);
      grad.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - size * 0.24, y);
      ctx.quadraticCurveTo(fx, y + len, fx + size * 0.24, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawPlayerKart(state) {
    const ctx = this.ctx;
    const player = state.player;
    const sprite = state.kartSprites[0];
    const speedRatio = Math.abs(player.speed) / state.maxSpeed;
    const bounce = Math.sin(state.time * (6 + speedRatio * 22)) * (player.offroad ? 5 : 1.6) * speedRatio;
    const w = 336;
    const h = w * sprite.height / sprite.width;
    const x = VIEW_W / 2 + player.steerVisual * 26;
    const y = VIEW_H - 8 + bounce + state.cameraShake;
    ctx.save();
    ctx.translate(x, y - h / 2);
    ctx.rotate(player.steerVisual * 0.045 + (player.drifting ? player.driftDir * 0.13 : 0) +
      (player.spinTime > 0 ? Math.sin(state.time * 20) * 0.45 : 0));
    ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
    ctx.restore();
    if (player.shieldTime > 0) this.drawShield(x, y - h * 0.48, w * 0.47);
    if (player.boostTime > 0) this.drawFlames(x, y - h * 0.17, w * 0.24, state.time, player.boostTier || 1);
    if (player.drifting) {
      const tier = player.spiceTier;
      const colors = ['rgba(255,255,255,0.85)', '#57c8ff', '#ffb03a', '#ff4fa3'];
      ctx.fillStyle = colors[tier];
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const sx = x + side * w * 0.42 + Math.sin(state.time * 30 + i * 2 + side) * 16;
          const sy = y - 14 - i * 7 - Math.abs(Math.sin(state.time * 24 + i)) * 12;
          ctx.beginPath();
          ctx.arc(sx, sy, 3.5 + tier * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  drawParticles(state) {
    const ctx = this.ctx;
    for (const p of state.particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation || 0);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  panel(x, y, w, h, alpha = 0.62) {
    const ctx = this.ctx;
    ctx.fillStyle = `rgba(13,5,32,${alpha})`;
    rounded(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    rounded(ctx, x, y, w, h, 16);
    ctx.stroke();
  }

  drawHud(state) {
    const ctx = this.ctx;
    const player = state.player;
    ctx.textBaseline = 'middle';

    // Lap and race clock, top left.
    this.panel(22, 20, 252, 96);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 44px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`LAP ${Math.min(player.lap, state.totalLaps)}/${state.totalLaps}`, 40, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(formatTime(state.raceTime), 40, 92);
    if (player.bestLap) {
      ctx.fillStyle = '#9fe8ff';
      ctx.font = '700 19px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('BEST ' + formatTime(player.bestLap), 164, 92);
    }

    // Position, top right.
    this.panel(VIEW_W - 236, 20, 214, 96);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 58px "Trebuchet MS", Verdana, sans-serif';
    const suffix = ['st', 'nd', 'rd'][player.position - 1] || 'th';
    ctx.fillText(`${player.position}${suffix}`, VIEW_W - 158, 56);
    ctx.fillStyle = '#cdbcf5';
    ctx.font = '800 21px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('of 16 RACERS', VIEW_W - 129, 96);
    if (state.positionFlash > 0) {
      ctx.fillStyle = state.positionDelta > 0 ? '#37d67a' : '#ff5d5d';
      ctx.font = '900 30px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText(state.positionDelta > 0 ? '▲ UP!' : '▼ DOWN', VIEW_W - 129, 140);
    }

    // Item slot, bottom left.
    this.panel(22, VIEW_H - 148, 128, 128, 0.7);
    ctx.textAlign = 'center';
    if (player.rouletteTime > 0) {
      const ids = Object.keys(ITEMS);
      const shown = ids[Math.floor(state.time * 14) % ids.length];
      ctx.drawImage(state.itemIcons[shown], 42, VIEW_H - 140, 88, 88);
      ctx.fillStyle = '#ffd94d';
      ctx.font = '800 17px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('ROLLING…', 86, VIEW_H - 34);
    } else if (player.item) {
      ctx.drawImage(state.itemIcons[player.item], 42, VIEW_H - 142, 88, 88);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 14px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText(ITEMS[player.item].name.toUpperCase(), 86, VIEW_H - 34);
      if (player.itemCharges > 1) {
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath();
        ctx.arc(132, VIEW_H - 132, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#241842';
        ctx.font = '900 22px "Trebuchet MS", Verdana, sans-serif';
        ctx.fillText('×' + player.itemCharges, 132, VIEW_H - 131);
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.font = '900 54px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('?', 86, VIEW_H - 96);
      ctx.font = '800 16px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('NO ITEM', 86, VIEW_H - 34);
    }

    // Spice meter beside the item slot: drift fills it, release to boost.
    const meterX = 166;
    const meterY = VIEW_H - 78;
    const meterW = 252;
    this.panel(meterX - 12, meterY - 44, meterW + 24, 92, 0.62);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffb03a';
    ctx.font = '900 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('SPICE METER', meterX, meterY - 22);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    rounded(ctx, meterX, meterY, meterW, 24, 12);
    ctx.fill();
    const spiceColors = ['#57c8ff', '#ffb03a', '#ff4fa3'];
    const fillW = meterW * Math.min(1, player.spice / 100);
    if (fillW > 4) {
      const grad = ctx.createLinearGradient(meterX, 0, meterX + meterW, 0);
      grad.addColorStop(0, '#ffd94d');
      grad.addColorStop(0.55, '#ff7a3c');
      grad.addColorStop(1, spiceColors[Math.min(2, Math.max(0, player.spiceTier - 1))]);
      ctx.fillStyle = grad;
      rounded(ctx, meterX, meterY, fillW, 24, 12);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    for (const mark of [0.34, 0.67]) {
      ctx.beginPath();
      ctx.moveTo(meterX + meterW * mark, meterY + 2);
      ctx.lineTo(meterX + meterW * mark, meterY + 22);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(player.drifting ? 'RELEASE TO BOOST!' : 'SHIFT in corners = boost', meterX, meterY + 40);

    // Golden dumpling count.
    ctx.drawImage(this.goldenDumpling, 22, 128, 54, 43);
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 30px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('× ' + player.dumplings, 82, 150);

    // Speedometer, bottom right.
    const speedKmh = Math.round(Math.abs(player.speed) / state.maxSpeed * 168);
    this.panel(VIEW_W - 252, VIEW_H - 132, 230, 112, 0.62);
    ctx.textAlign = 'center';
    ctx.fillStyle = player.boostTime > 0 ? '#ffb03a' : '#ffffff';
    ctx.font = '900 62px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(String(speedKmh), VIEW_W - 150, VIEW_H - 88);
    ctx.fillStyle = '#cdbcf5';
    ctx.font = '800 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('km/h', VIEW_W - 62, VIEW_H - 62);
    // Speed bar.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    rounded(ctx, VIEW_W - 232, VIEW_H - 44, 190, 13, 7);
    ctx.fill();
    ctx.fillStyle = player.boostTime > 0 ? '#ff7a3c' : '#40e0ff';
    const speedW = 190 * Math.min(1, Math.abs(player.speed) / (state.maxSpeed * 1.35));
    if (speedW > 4) {
      rounded(ctx, VIEW_W - 232, VIEW_H - 44, speedW, 13, 7);
      ctx.fill();
    }

    this.drawMinimap(state);

    // Centre announcements.
    if (state.announcement && state.announcementTime > 0) {
      const scale = 1 + Math.max(0, state.announcementTime - 1.6) * 0.5;
      ctx.save();
      ctx.translate(VIEW_W / 2, 196);
      ctx.scale(scale, scale);
      ctx.textAlign = 'center';
      ctx.font = '900 64px "Trebuchet MS", Verdana, sans-serif';
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(18,6,43,0.9)';
      ctx.strokeText(state.announcement, 0, 0);
      ctx.fillStyle = '#ffd94d';
      ctx.fillText(state.announcement, 0, 0);
      ctx.restore();
    }
  }

  drawMinimap(state) {
    const ctx = this.ctx;
    const key = state.track.def.id + (state.track.reverse ? '-r' : '');
    if (!this.outlineCache.has(key)) this.outlineCache.set(key, trackOutline(state.track));
    const outline = this.outlineCache.get(key);
    const boxX = VIEW_W / 2 - 86;
    const boxY = 18;
    const boxW = 172;
    const boxH = 118;
    this.panel(boxX, boxY, boxW, boxH, 0.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    outline.forEach((p, i) => {
      const px = boxX + 14 + p.x * (boxW - 28);
      const py = boxY + 12 + p.y * (boxH - 24);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    for (const racer of state.racers) {
      const frac = ((racer.z % state.track.length) + state.track.length) % state.track.length / state.track.length;
      const p = outline[Math.floor(frac * outline.length) % outline.length];
      const px = boxX + 14 + p.x * (boxW - 28);
      const py = boxY + 12 + p.y * (boxH - 24);
      ctx.fillStyle = racer.isPlayer ? '#ffd94d' : racer.body;
      ctx.beginPath();
      ctx.arc(px, py, racer.isPlayer ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#12062b';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

export function formatTime(seconds) {
  if (!seconds && seconds !== 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
