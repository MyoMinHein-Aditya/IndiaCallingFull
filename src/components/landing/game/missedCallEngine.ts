/* ---------------------------------------------------------------------------
   Tiny original pixel game. Logical canvas 240 x 80, scaled up with
   image-rendering: pixelated. A mini-robot hops over "missed call" phones.
--------------------------------------------------------------------------- */

export const W = 240;
export const H = 80;
const GROUND = 66;
const SPEED = 60;
const GRAVITY = 600;
export const JUMP_V = 190;
const PX = 28; // player x
const PW = 11;
const PH = 12;
const OW = 7;
const OH = 8;

const PALETTE: Record<string, string> = {
  w: '#FFFDF8',
  k: '#17150F',
  o: '#FF6A00',
  g: '#D6CCB9',
  r: '#C62828',
};

const ROBOT_TOP = [
  '.....o.....',
  '.....k.....',
  '.wwwwwwwww.',
  '.wkkkkkkkw.',
  '.wkokkkokw.',
  '.wkkoookkw.',
  '.wwwwwwwww.',
  '..wwwwwww..',
  '..wwwowww..',
  '..wwwwwww..',
];
const ROBOT_LEGS_A = ['..ww...ww..', '..kk...kk..'];
const ROBOT_LEGS_B = ['...ww.ww...', '...kk.kk...'];
const ROBOT_JUMP = ['..ww...ww..', '..kk...kk..'];

const PHONE = [
  '.kkkkk.',
  'kwwwwwk',
  'kwrwrwk',
  'kwwrwwk',
  'kwrwrwk',
  'kwwwwwk',
  'kkkkkkk',
  '.kkokk.',
];

function drawSprite(ctx: CanvasRenderingContext2D, rows: string[], x: number, y: number) {
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < rows[j].length; i++) {
      const c = rows[j][i];
      if (c === '.') continue;
      ctx.fillStyle = PALETTE[c] ?? '#000';
      ctx.fillRect(Math.round(x + i), Math.round(y + j), 1, 1);
    }
  }
}

export interface GameState {
  y: number; // height above ground
  vy: number;
  obstacles: number[]; // x positions
  nextSpawn: number;
  score: number;
  t: number;
  flash: number;
  lastInput: number;
}

export function freshState(): GameState {
  return { y: 0, vy: 0, obstacles: [150], nextSpawn: 260, score: 0, t: 0, flash: 0, lastInput: -99 };
}

export function render(ctx: CanvasRenderingContext2D, s: GameState) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#EDE6D8';
  ctx.fillRect(0, 0, W, H);
  // far hills
  ctx.fillStyle = '#E3D8C5';
  for (let x = 0; x < W; x += 2) {
    const h = 6 + Math.round(4 * Math.sin((x + s.t * 8) / 18));
    ctx.fillRect(x, GROUND - h - 8, 2, h);
  }
  // sun
  ctx.fillStyle = '#FF6A00';
  ctx.fillRect(196, 14, 8, 8);
  ctx.fillRect(194, 16, 12, 4);
  ctx.fillRect(198, 12, 4, 12);
  // ground
  ctx.fillStyle = '#17150F';
  ctx.fillRect(0, GROUND, W, 1);
  ctx.fillStyle = '#A3998A';
  const off = Math.floor(s.t * SPEED) % 16;
  for (let x = -off; x < W; x += 16) ctx.fillRect(x + 4, GROUND + 4, 5, 1);
  for (let x = -off; x < W; x += 16) ctx.fillRect(x + 11, GROUND + 9, 2, 1);
  // obstacles
  for (const ox of s.obstacles) drawSprite(ctx, PHONE, ox, GROUND - OH);
  // player
  const py = GROUND - PH - s.y;
  drawSprite(ctx, ROBOT_TOP, PX, py);
  const legs = s.y > 0 ? ROBOT_JUMP : Math.floor(s.t * 8) % 2 === 0 ? ROBOT_LEGS_A : ROBOT_LEGS_B;
  drawSprite(ctx, legs, PX, py + ROBOT_TOP.length);
  if (s.flash > 0) {
    ctx.fillStyle = 'rgba(198,40,40,0.18)';
    ctx.fillRect(0, 0, W, H);
  }
}

/** Advances the world by dt seconds and reports a collision and how many phones were cleared. */
export function step(s: GameState, dt: number): { hit: boolean; passed: number } {
  s.t += dt;
  if (s.flash > 0) s.flash -= dt;

  // autopilot: takes over when nobody has pressed anything for a few seconds
  if (s.t - s.lastInput > 4 && s.y === 0) {
    const next = s.obstacles.find((x) => x + OW > PX);
    if (next !== undefined && next - (PX + PW) <= 14 && next - (PX + PW) > -2) s.vy = JUMP_V;
  }

  if (s.y > 0 || s.vy > 0) {
    s.vy -= GRAVITY * dt;
    s.y = Math.max(0, s.y + s.vy * dt);
    if (s.y === 0) s.vy = 0;
  }

  for (let i = 0; i < s.obstacles.length; i++) s.obstacles[i] -= SPEED * dt;
  s.nextSpawn -= SPEED * dt;
  if (s.nextSpawn <= 0) {
    s.obstacles.push(W + 4);
    s.nextSpawn = 100 + Math.random() * 70;
  }

  // collision
  const hit = s.obstacles.find((ox) => ox < PX + PW - 2 && ox + OW > PX + 2 && s.y < OH - 1);
  if (hit !== undefined) {
    s.obstacles = s.obstacles.filter((o) => o !== hit);
    s.score = 0;
    s.flash = 0.35;
  }
  const passed = s.obstacles.filter((o) => o + OW < PX).length;
  s.obstacles = s.obstacles.filter((o) => o + OW >= PX);
  s.score += passed;
  return { hit: hit !== undefined, passed };
}
