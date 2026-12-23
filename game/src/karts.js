// The sixteen racers of the Neon Dumpling Grand Prix and the procedural
// rear-view kart sprites they drive. Every kart is painted once onto an
// offscreen canvas (body, wheels, driver, spoiler, exhausts) so the race
// renderer only ever blits images - no per-frame path work, no shadowBlur.

export const RACERS = [
  { name: 'YOU',        title: 'The Hungry Challenger', body: '#ffcf3f', trim: '#ff4fa3', helmet: '#fff3d6', skill: 1.0,  aggression: 0.5 },
  { name: 'MOMO',       title: 'Pleat Perfectionist',   body: '#ff5d5d', trim: '#ffe9e9', helmet: '#ff8fa3', skill: 0.985, aggression: 0.8 },
  { name: 'BAO',        title: 'Steam-Powered Menace',  body: '#4dc9ff', trim: '#123a6e', helmet: '#dff6ff', skill: 0.975, aggression: 0.6 },
  { name: 'CHILI',      title: 'Scoville Royalty',      body: '#e8321e', trim: '#ffb03a', helmet: '#5c0d05', skill: 0.99,  aggression: 1.0 },
  { name: 'PEARL',      title: 'Bubble Tea Baroness',   body: '#b388ff', trim: '#40e0ff', helmet: '#f3e8ff', skill: 0.965, aggression: 0.4 },
  { name: 'SCALLION',   title: 'Green Lightning',       body: '#37d67a', trim: '#eaffea', helmet: '#0d5c2e', skill: 0.97,  aggression: 0.7 },
  { name: 'VINEGAR',    title: 'Sour Grapes, Fast Kart', body: '#3a3f8f', trim: '#ffd94d', helmet: '#14173d', skill: 0.955, aggression: 0.9 },
  { name: 'LANTERN',    title: 'Festival Favourite',    body: '#ff9f2e', trim: '#c2185b', helmet: '#fff0d6', skill: 0.98,  aggression: 0.55 },
  { name: 'WONTON',     title: 'Folded And Fearless',   body: '#ffd1dc', trim: '#8c2b5e', helmet: '#fff7fa', skill: 0.972, aggression: 0.65 },
  { name: 'GINGER',     title: 'Warm Spice, Cold Eyes', body: '#e8a06a', trim: '#5c2e0d', helmet: '#fff0d6', skill: 0.968, aggression: 0.75 },
  { name: 'SESAME',     title: 'Small Seed, Big Apex',  body: '#f5e6c8', trim: '#3a2c14', helmet: '#ffffff', skill: 0.96,  aggression: 0.45 },
  { name: 'SHRIMP',     title: 'Pink And Relentless',   body: '#ff8fab', trim: '#7a1030', helmet: '#ffe3ec', skill: 0.982, aggression: 0.85 },
  { name: 'TOFU',       title: 'Soft Outside, Steel Inside', body: '#f8f4e8', trim: '#40b8a8', helmet: '#e8fff8', skill: 0.958, aggression: 0.35 },
  { name: 'ANISE',      title: 'Eight Points Of Doom',  body: '#8c5a2b', trim: '#ffd94d', helmet: '#3a1e08', skill: 0.976, aggression: 0.7 },
  { name: 'CABBAGE',    title: 'Heart Of The Pack',     body: '#7ac74f', trim: '#1e4416', helmet: '#eaffd6', skill: 0.962, aggression: 0.5 },
  { name: 'STEAMER',    title: 'The Final Boss Of Brunch', body: '#c8b088', trim: '#ff4fa3', helmet: '#fff3d6', skill: 0.988, aggression: 0.95 },
];

function roundedRect(ctx, x, y, w, h, r) {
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

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
}

// Paints one kart from behind at 2x resolution: fat rear tyres, a wide
// spoiler carrying the racer's initial, twin exhausts, the driver's helmet
// with a little dumpling crest, and a glowing under-strip.
export function paintKart(racer) {
  const c = document.createElement('canvas');
  c.width = 360;
  c.height = 270;
  const ctx = c.getContext('2d');
  const cx = 180;

  // Ground shadow.
  ctx.fillStyle = 'rgba(5,2,16,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, 248, 150, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rear tyres with tread blocks and coloured rims.
  for (const side of [-1, 1]) {
    const tx = cx + side * 118;
    ctx.fillStyle = '#17141f';
    roundedRect(ctx, tx - 42, 158, 84, 92, 22);
    ctx.fill();
    ctx.fillStyle = '#262033';
    for (let i = 0; i < 5; i++) ctx.fillRect(tx - 42, 168 + i * 17, 84, 6);
    ctx.fillStyle = racer.trim;
    ctx.beginPath();
    ctx.arc(tx, 204, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#17141f';
    ctx.beginPath();
    ctx.arc(tx, 204, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Chassis and side pods.
  const bodyGrad = ctx.createLinearGradient(0, 110, 0, 240);
  bodyGrad.addColorStop(0, shade(racer.body, 1.18));
  bodyGrad.addColorStop(0.55, racer.body);
  bodyGrad.addColorStop(1, shade(racer.body, 0.62));
  ctx.fillStyle = bodyGrad;
  roundedRect(ctx, cx - 108, 150, 216, 84, 26);
  ctx.fill();
  ctx.fillStyle = shade(racer.body, 0.78);
  roundedRect(ctx, cx - 128, 186, 46, 44, 14);
  ctx.fill();
  roundedRect(ctx, cx + 82, 186, 46, 44, 14);
  ctx.fill();

  // Racing stripe and rear light bar.
  ctx.fillStyle = racer.trim;
  ctx.fillRect(cx - 16, 150, 32, 84);
  ctx.fillStyle = '#ff2e63';
  roundedRect(ctx, cx - 86, 214, 172, 13, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,120,160,0.85)';
  roundedRect(ctx, cx - 86, 214, 172, 5, 3);
  ctx.fill();

  // Twin exhausts.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#4a4358';
    roundedRect(ctx, cx + side * 58 - 13, 224, 26, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#0c0a14';
    ctx.beginPath();
    ctx.ellipse(cx + side * 58, 240, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Seat back and driver torso.
  ctx.fillStyle = '#241c38';
  roundedRect(ctx, cx - 52, 96, 104, 78, 20);
  ctx.fill();
  ctx.fillStyle = shade(racer.body, 0.9);
  roundedRect(ctx, cx - 40, 118, 80, 58, 18);
  ctx.fill();
  ctx.fillStyle = racer.trim;
  ctx.fillRect(cx - 40, 140, 80, 10);

  // Arms to the wheel.
  ctx.strokeStyle = shade(racer.body, 0.85);
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 38, 132);
  ctx.lineTo(cx - 58, 162);
  ctx.moveTo(cx + 38, 132);
  ctx.lineTo(cx + 58, 162);
  ctx.stroke();

  // Helmet with visor band and a pleated dumpling crest, proud of the wing.
  const helmGrad = ctx.createRadialGradient(cx - 18, 38, 8, cx, 66, 56);
  helmGrad.addColorStop(0, shade(racer.helmet, 1.12));
  helmGrad.addColorStop(1, shade(racer.helmet, 0.72));
  ctx.fillStyle = helmGrad;
  ctx.beginPath();
  ctx.arc(cx, 68, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = racer.trim;
  ctx.fillRect(cx - 44, 62, 88, 12);
  ctx.fillStyle = '#fff7e8';
  ctx.beginPath();
  ctx.ellipse(cx, 26, 29, 14, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#e8d9bd';
  ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 11, 26);
    ctx.quadraticCurveTo(cx + i * 12, 14, cx + i * 7, 12);
    ctx.stroke();
  }

  // Spoiler on struts, initial letter in the middle.
  ctx.fillStyle = '#241c38';
  ctx.fillRect(cx - 66, 96, 12, 56);
  ctx.fillRect(cx + 54, 96, 12, 56);
  const wingGrad = ctx.createLinearGradient(0, 62, 0, 100);
  wingGrad.addColorStop(0, shade(racer.body, 1.1));
  wingGrad.addColorStop(1, shade(racer.body, 0.7));
  ctx.fillStyle = wingGrad;
  roundedRect(ctx, cx - 112, 64, 224, 32, 12);
  ctx.fill();
  ctx.fillStyle = shade(racer.body, 0.55);
  roundedRect(ctx, cx - 124, 56, 20, 48, 7);
  ctx.fill();
  roundedRect(ctx, cx + 104, 56, 20, 48, 7);
  ctx.fill();
  ctx.fillStyle = racer.trim;
  roundedRect(ctx, cx - 112, 64, 224, 9, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(10,6,24,0.88)';
  ctx.font = '900 25px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(racer.name[0], cx, 84);

  // Neon under-glow strip.
  ctx.fillStyle = racer.trim;
  ctx.globalAlpha = 0.9;
  roundedRect(ctx, cx - 96, 236, 192, 7, 4);
  ctx.fill();
  ctx.globalAlpha = 1;

  return c;
}

export function paintAllKarts() {
  return RACERS.map((racer) => paintKart(racer));
}
