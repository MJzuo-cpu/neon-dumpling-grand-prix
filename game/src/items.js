// Items for Neon Dumpling Grand Prix: what drops from the glowing boxes,
// how the roulette weights them by race position (comeback-friendly), and
// the little painted icons the HUD and the road use.

export const ITEMS = {
  chili: {
    id: 'chili',
    name: 'Chili Boost',
    blurb: 'A mouthful of fire. Hold on.',
    color: '#ff4a2e',
  },
  shield: {
    id: 'shield',
    name: 'Bubble Shield',
    blurb: 'A tapioca bubble that eats one hit.',
    color: '#40e0ff',
  },
  slick: {
    id: 'slick',
    name: 'Vinegar Slick',
    blurb: 'Drop it behind you. Sorry, not sorry.',
    color: '#8a6bff',
  },
  magnet: {
    id: 'magnet',
    name: 'Scallion Magnet',
    blurb: 'Pulls in dumplings and boxes nearby.',
    color: '#37d67a',
  },
  rocket: {
    id: 'rocket',
    name: 'Lantern Rocket',
    blurb: 'Homes in on the kart ahead. Spin time.',
    color: '#ffb03a',
  },
  steamer: {
    id: 'steamer',
    name: 'Triple Steamer',
    blurb: 'Three boosts, stacked and steaming.',
    color: '#ffd94d',
  },
};

// Roulette weights by position band: leaders get defence, the back of the
// pack gets the fireworks. Rows are [1st-3rd, 4th-9th, 10th-16th].
const WEIGHTS = {
  chili: [26, 30, 26],
  shield: [30, 20, 10],
  slick: [28, 18, 6],
  magnet: [10, 16, 16],
  rocket: [4, 12, 22],
  steamer: [2, 4, 20],
};

export function rollItem(position, rand = Math.random) {
  const band = position <= 3 ? 0 : position <= 9 ? 1 : 2;
  let total = 0;
  for (const id of Object.keys(ITEMS)) total += WEIGHTS[id][band];
  let pick = rand() * total;
  for (const id of Object.keys(ITEMS)) {
    pick -= WEIGHTS[id][band];
    if (pick <= 0) return id;
  }
  return 'chili';
}

// Paints a 96x96 icon for one item: bold shapes that read at HUD size and
// shrunk inside a screenshot.
export function paintItemIcon(id) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  const item = ITEMS[id];

  const glow = ctx.createRadialGradient(48, 48, 6, 48, 48, 46);
  glow.addColorStop(0, item.color + 'cc');
  glow.addColorStop(1, item.color + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 96, 96);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (id === 'chili') {
    ctx.strokeStyle = '#37d67a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(62, 14);
    ctx.quadraticCurveTo(72, 8, 80, 14);
    ctx.stroke();
    const grad = ctx.createLinearGradient(30, 20, 70, 84);
    grad.addColorStop(0, '#ff7a3c');
    grad.addColorStop(1, '#d61f06');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(64, 16);
    ctx.quadraticCurveTo(30, 30, 28, 58);
    ctx.quadraticCurveTo(27, 82, 48, 86);
    ctx.quadraticCurveTo(38, 66, 46, 46);
    ctx.quadraticCurveTo(54, 28, 70, 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(42, 40);
    ctx.quadraticCurveTo(36, 56, 40, 70);
    ctx.stroke();
  } else if (id === 'shield') {
    const grad = ctx.createRadialGradient(34, 30, 6, 48, 48, 42);
    grad.addColorStop(0, 'rgba(220,250,255,0.95)');
    grad.addColorStop(0.55, 'rgba(64,224,255,0.45)');
    grad.addColorStop(1, 'rgba(64,224,255,0.08)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(48, 48, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#aef3ff';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.ellipse(34, 32, 11, 7, -0.6, 0, Math.PI * 2);
    ctx.fill();
    for (const [x, y, r] of [[40, 66, 7], [56, 70, 6], [48, 58, 5]]) {
      ctx.fillStyle = '#2b1a3e';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'slick') {
    ctx.fillStyle = '#241243';
    ctx.beginPath();
    ctx.ellipse(48, 62, 36, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a2a8f';
    ctx.beginPath();
    ctx.ellipse(40, 56, 24, 13, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b79bff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(26, 58);
    ctx.quadraticCurveTo(44, 48, 66, 56);
    ctx.stroke();
    ctx.fillStyle = '#8a6bff';
    ctx.beginPath();
    ctx.moveTo(48, 12);
    ctx.quadraticCurveTo(62, 32, 62, 42);
    ctx.arc(48, 42, 14, 0, Math.PI);
    ctx.quadraticCurveTo(34, 32, 48, 12);
    ctx.fill();
  } else if (id === 'magnet') {
    ctx.strokeStyle = '#37d67a';
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.arc(48, 44, 27, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#eaffea';
    ctx.fillRect(12, 40, 17, 26);
    ctx.fillRect(67, 40, 17, 26);
    ctx.fillStyle = '#37d67a';
    ctx.fillRect(12, 58, 17, 8);
    ctx.fillRect(67, 58, 17, 8);
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 4;
    for (const x of [20, 48, 76]) {
      ctx.beginPath();
      ctx.moveTo(x, 78);
      ctx.lineTo(x, 90);
      ctx.stroke();
    }
  } else if (id === 'rocket') {
    ctx.fillStyle = '#ff9f2e';
    ctx.beginPath();
    ctx.ellipse(48, 42, 26, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c2185b';
    ctx.lineWidth = 4;
    for (const dx of [-16, 0, 16]) {
      ctx.beginPath();
      ctx.moveTo(48 + dx, 12);
      ctx.quadraticCurveTo(48 + dx * 1.5, 42, 48 + dx, 72);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a3b12';
    ctx.fillRect(34, 6, 28, 9);
    ctx.fillRect(34, 70, 28, 9);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(38, 80);
    ctx.lineTo(48, 94);
    ctx.lineTo(58, 80);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'steamer') {
    for (let i = 0; i < 3; i++) {
      const y = 66 - i * 20;
      const w = 62 - i * 6;
      ctx.fillStyle = i % 2 === 0 ? '#d9a45b' : '#c48f45';
      ctx.beginPath();
      ctx.ellipse(48, y, w / 2, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a97a38';
      ctx.fillRect(48 - w / 2, y, w, 9);
      ctx.fillStyle = '#fff7e8';
      ctx.beginPath();
      ctx.ellipse(48, y - 3, 17, 8, 0, Math.PI, 0);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    for (const x of [34, 48, 62]) {
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.quadraticCurveTo(x - 5, 10, x, 3);
      ctx.stroke();
    }
  }
  return c;
}

export function paintAllItemIcons() {
  const icons = {};
  for (const id of Object.keys(ITEMS)) icons[id] = paintItemIcon(id);
  return icons;
}
