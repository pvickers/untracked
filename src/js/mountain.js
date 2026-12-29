// The mountain: one height function sampled into grids. No rendering code here,
// so physics, crew and tests can all use it. +z is downhill, y is up, units are metres.
import { belt, onRoad, swell, settle, villageTrees, mapVillage, valley } from './village.js';
import { cleared, pads, LIFTS, buildLift, solids } from './layout.js';
import { needle, needleLine, shapeSecrets, secretClear, CAVE, FALL, local } from './secrets.js';
import { shapeNatural, naturalClear, bareRocks } from './natural.js';
import { shapeBack, backClear, islandTrees } from './backwoods.js';
import { shapeTows, buildTow, towAt, TOWS } from './tow.js';
import { parkAt, wildAt, shapeParks, shapeWild, furnish, wedge } from './park.js';
export const X0 = -800, Z0 = -1500, CELL = 2, NX = 801, NZ = 3001;   // playable grid
export const FAR = 24000, FN = 1024, FX0 = -12000, FZ0 = -8000;     // surrounding range
// START_Z: the top of the mountain. TOP_Z: the top of the resort, by the highest lift. Between them is heli country: nothing groomed, and past LINE no way up but by air
export const START_Z = -1160, TOP_Z = 6, LINE = -70, END_Z = 4120;

// Nobody gets above the line from below, on foot, on a board or on a machine. You ease to a stop at it. True when it's holding you back
export function holdLine(r, oz, dt, world) {
  if (oz < LINE || r.z >= oz || r.z > LINE + 25) return false; const most = Math.sqrt(2 * 5 * Math.max(0, r.z - LINE)), up = (oz - r.z) / dt; if (r.z > LINE && up <= most) return false;
  const z = Math.max(LINE + .01, oz - most * dt); r.z = Math.min(oz, z); const k = most / Math.max(up, .01); if (r.vz < 0) r.vz *= Math.min(1, k); if (r.vf) r.vf *= Math.min(1, .4 + .6 * k); if (!r.air) r.y = world.sample(r.x, r.z, r.snow).h; r.speed = Math.hypot(r.vx, r.vz); return r.z < LINE + 6;
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

export function rng(seed) {
  return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const P = new Uint8Array(512), GX = new Float32Array(512), GY = new Float32Array(512);
{ const r = rng(77), a = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) { P[i] = a[i & 255]; const t = P[i] / 256 * Math.PI * 2; GX[i] = Math.cos(t); GY[i] = Math.sin(t); } }
// Gradient noise, about -1..1
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = P[X] + Y, b = P[X + 1] + Y;
  const n00 = GX[a] * fx + GY[a] * fy, n10 = GX[b] * (fx - 1) + GY[b] * fy;
  const n01 = GX[a + 1] * fx + GY[a + 1] * (fy - 1), n11 = GX[b + 1] * (fx - 1) + GY[b + 1] * (fy - 1);
  return 1.5 * lerp(lerp(n00, n10, u), lerp(n01, n11, u), v);
}

// Fall-line gradient down the mountain (rise over run), integrated into a height profile.
const PROFILE = [[-3000, 0], [-1480, .02], [-1300, .10], [-1190, .25], [-1080, .46], [-900, .50], [-500, .50], [-120, .42], [0, .50], [500, .47], [900, .34], [1300, .31], [1800, .35],
  [2300, .28], [3000, .29], [3600, .22], [4000, .11], [4300, .03], [4700, 0], [16100, 0]];
const BASE0 = -3000, base = new Float32Array(19101);
{ let k = PROFILE.length - 2, h = 0;
  for (let i = base.length - 1; i >= 0; i--) { const z = BASE0 + i;
    while (k > 0 && z < PROFILE[k][0]) k--;
    const [a, ga] = PROFILE[k], [b, gb] = PROFILE[k + 1];
    h += lerp(ga, gb, smooth(a, b, z)); base[i] = h; } }
const baseH = z => { const t = clamp(z - BASE0, 0, base.length - 2), i = t | 0; return lerp(base[i], base[i + 1], t - i); };

// Up high there is one groomed way down, winding along the ridge
const upper = z => 62 * Math.sin(z / 118) * smooth(-1110, -940, z) * (1 - smooth(-230, -60, z));
// Two groomed runs: split below the bowl, cross mid-mountain, merge in the valley.
const sep = z => smooth(180, 850, z) * (1 - .97 * Math.exp(-(((z - 2150) / 330) ** 2))) * (1 - smooth(3450, 4000, z));
export const PISTES = [
  z => upper(z) + 30 * Math.sin(z / 260) * smooth(60, 400, z) + sep(z) * (165 + 75 * Math.sin(z / 300)),
  z => upper(z) + 30 * Math.sin(z / 260) * smooth(60, 400, z) - sep(z) * (185 + 85 * Math.sin(z / 350 + 1)),
];
export const halfW = z => 14 + 3 * Math.sin(z / 210);
// Towards the village the groomed snow fans out right across the valley floor, so nobody gets stuck in deep snow short of the finish
export const fan = z => 235 * smooth(3560, 3960, z);
// Gentle rollers on the groomed runs, in sets: [run, where the set starts, how many, height, length]. Run 2 is both. Fast riders go light over them
export const ROLLERS = [[0, 1290, 3, 1.25, 31], [1, 1610, 4, 1.25, 31], [2, 2140, 3, 1.25, 31], [0, 3340, 3, 1.0, 34], [1, 2560, 3, 1.25, 31]];
const roll = (run, z) => ROLLERS.reduce((a, [r, z0, n, h, l]) => a + (r === run || r === 2) * (z > z0 && z < z0 + n * l ? h * .5 * (1 - Math.cos((z - z0) / l * Math.PI * 2)) : 0), 0);
export function pisteDist(x, z) {
  let best = 1e9;
  for (const p of PISTES) { const s = (p(z + 2) - p(z - 2)) / 4, d = Math.abs(x - p(z)) / Math.sqrt(1 + s * s); if (d < best) best = d; }
  return best;
}

// Big shapes: valid everywhere, including the peaks you can never reach.
function macro(x, z) {
  const ax = Math.abs(x);
  let r = 0, a = .5, f = 1 / 2700, w = 1;
  for (let i = 0; i < 5; i++) { let n = 1 - Math.abs(noise(x * f + 11.3 * i, z * f + 4.7 * i)); n *= n * w; w = clamp(n * 1.5, 0, 1); r += n * a; a *= .43; f *= 2.13; }
  const side = smooth(360, 1500, ax), b = lerp(baseH(z), 380, smooth(1500, 5500, ax) * (z < 4300 ? 1 : 1 - smooth(4300, 6000, z)));
  const front = smooth(5800, 9800, z), back = smooth(-1350, -2800, z);
  const v = valley(x, z), m = Math.max(side * (1 - .75 * smooth(4300, 5600, z) * (1 - smooth(1500, 5000, ax))), front, back) * (1 - v);
  return b * (1 - v) + needle(x, z) + m * (150 + 1500 * r * r) + .00026 * Math.min(x * x, 4e5) * (1 - smooth(500, 1500, z));
}
const CLIFFS = [[-800, 5, 71], [-330, 6, 83], [600, 6, 3], [1230, 5, 17], [1690, 8, 31], [2480, 4.5, 43], [3040, 5.5, 59]];
// Rolls and gullies that the groomers follow, too
const rolls = (x, z) => 20 * noise(x / 370 + 3, z / 370) + 8 * noise(x / 150, z / 170 + 9)
  + 30 * Math.exp(-((x / 105) ** 2)) * smooth(950, 1250, z) * (1 - smooth(1650, 1980, z))
  + 24 * Math.exp(-((x / 115) ** 2)) * smooth(2380, 2650, z) * (1 - smooth(3000, 3450, z));
// Narrow winding valleys: c is the middle, f half the floor, w and D the width and height of the walls
export const GULLIES = [
  { name: 'The Slot', z0: -1020, z1: -20, f: 7, w: 35, D: 24, rim: 4, mouth: 1, c: z => 212 - 120 * (1 - smooth(-1010, -690, z)) + (40 + 12 * Math.sin(z / 137)) * smooth(-1000, -820, z) * Math.sin(z / 54 + 1.1 * Math.sin(z / 163)) },
  { name: 'Hut Gully', z0: 1000, z1: 1840, f: 6.5, w: 27, D: 17, rim: 3, c: z => 340 + (28 + 10 * Math.sin(z / 121)) * Math.sin(z / 51 + 1.2 * Math.sin(z / 148)) },
  { name: 'Creek', z0: 2470, z1: 3480, f: 7, w: 27, D: 17, rim: 3, c: z => -405 + 70 * smooth(2700, 3400, z) + (28 + 11 * Math.sin(z / 109)) * Math.sin(z / 54 + 1.2 * Math.sin(z / 171)) },
];
// Steep faces: a shelf builds from za to zb, then the ground falls away to zc
export const FACES = [
  { name: 'The Face', x: -330, w: 165, za: -1030, zb: -700, zc: -500, H: 57 }, { x: -300, w: 140, za: -455, zb: -250, zc: -120, H: 34 },
  { name: 'Hut Face', x: -355, w: 130, za: 1010, zb: 1480, zc: 1620, H: 45 }, { x: 420, w: 130, za: 2440, zb: 2890, zc: 3010, H: 32 },
];
// Height these add, and how far inside a valley floor you are
function steeps(x, z) {
  let h = 0, floor = 0;
  for (const g of GULLIES) { if (z < g.z0 || z > g.z1) continue; const s = (g.c(z + 1) - g.c(z - 1)) / 2, d = Math.abs(x - g.c(z)) / Math.hypot(1, s); if (d > g.f + g.w * 2.6 + 30) continue;
    const on = smooth(g.z0, g.z0 + (g.mouth ? 230 : 130), z) * (1 - smooth(g.z1 - 230, g.z1, z)), w = 1 - smooth(g.f, g.f + g.w * (1 + (g.mouth ? 1.1 * (1 - smooth(g.z0 + 60, g.z0 + 260, z)) - .42 * smooth(-740, -600, z) * (1 - smooth(-330, -210, z)) : 0) + .5 * noise((x > g.c(z) ? 9 : 3) + x / 90, z / 75)), d);
    h += on * (g.rim * Math.exp(-(((d - g.f - g.w) / 10) ** 2)) - g.D * (1 + .25 * noise(z / 130, g.D)) * w); floor = Math.max(floor, on * w); }
  for (const f of FACES) { if (z < f.za || z > f.zc + 40) continue; const e = 30 * noise(x / 85, f.H), m = 1 - smooth(f.w - 65, f.w + 70, Math.abs(x - f.x) + 28 * noise(z / 75, f.H + 5)); if (m > 0) h += f.H * m * smooth(f.za, f.zb + e, z) * (1 - smooth(f.zb + e, f.zc + e, z)); }
  return [h, floor];
}
// Clear of the valley floors, so there's room to ride them
export const inGully = (x, z, m = 2) => GULLIES.some(g => z > g.z0 && z < g.z1 + 30 && Math.abs(x - g.c(z)) < (g.f + m) * Math.hypot(1, (g.c(z + 1) - g.c(z - 1)) / 2));
// Terrain only found off the groomed runs
function wild(x, z) {
  const hi = 1 - smooth(1500, 2600, z);
  let h = 2.9 * noise(x / 56, z / 62) + .75 * noise(x / 23 + 7, z / 25) + .16 * noise(x / 9, z / 9 + 3);
  const lip = 1 - Math.abs(noise(x / 120 + 40, z / 230 + 12)); h += lip ** 6 * 5 * (.35 + .65 * hi);
  for (const [zc, H, s] of CLIFFS) { const e = zc + 70 * noise(x / 110 + s, s * 1.7); if (z < e - 90 || z > e + 8) continue;
    h += H * smooth(.02, .3, noise(x / 95 + s * 2.3, s)) * smooth(e - 90, e - 4, z) * (1 - smooth(e, e + 5, z)); }
  return h;
}
const inside = (x, z) => (1 - smooth(640, 780, Math.abs(x))) * smooth(Z0 + 10, Z0 + 130, z) * (1 - smooth(4250, 4480, z));

// Uneven snow. Mogul fields where a slope is steep enough to be skied into them, with smooth lines left between; light chop
// everywhere off the runs; long, low undulations on them. Returns how choppy each spot is, 0 to 255
function roughen(H, surf) {
  const chop = new Uint8Array(NX * NZ), old = H.slice(), S = 6;
  for (let j = S; j < NZ - S; j++) { const z = Z0 + j * CELL; for (let i = S; i < NX - S; i++) { const x = X0 + i * CELL, k = j * NX + i, ins = inside(x, z) * smooth(START_Z - 10, START_Z + 70, z) * (1 - smooth(4000, 4100, z)); if (ins <= 0) continue;
    const gr = surf[k * 4] / 255, grade = Math.hypot(old[k + S] - old[k - S], old[k + S * NX] - old[k - S * NX]) / (2 * S * CELL); let h = 0, m = 0;
    if (gr < 1) { if (grade > .2 && grade < .6) { m = smooth(.10, .34, noise(x / 125 + 80, z / 170 + 4)) * smooth(.2, .32, grade) * (1 - smooth(.44, .6, grade)) * (1 - gr) * smooth(LINE, LINE + 60, z); if (m > 0 && inGully(x, z, 7)) m = 0; }
      if (m > 0) { const wx = x + 2.2 * noise(x / 19, z / 23 + 6), wz = z + 2.6 * noise(x / 21 + 9, z / 18), a = Math.abs(Math.sin(wx * .33 + wz * .25) * Math.sin(wx * .33 - wz * .25)) ** .7;   // round mounds, narrow troughs
        surf[k * 4 + 2] = 110 * m * smooth(.42, .05, a) * ins; h = 2.1 * m * (a - .5) * (.55 + .45 * smooth(.3, .45, grade)); }
      if (grade < .8) h += (1 - gr) * (1 - smooth(.6, .8, grade)) * .10 * noise(x / 4.2, z / 5.1 + 30); }
    if (gr > 0) h += gr * (.05 * noise(x / 13, z / 7.5) + .05 * noise(x / 24 + 5, z / 17));
    H[k] += h * ins; chop[k] = 255 * m * ins; } }
  return chop;
}

export async function buildMountain(progress = () => {}, pause = () => Promise.resolve()) {
  const H = new Float32Array(NX * NZ), surf = new Uint8Array(NX * NZ * 4), canopy = new Float32Array(NX * NZ);
  // Smoothed heights along each groomed run
  const runs = PISTES.map((p, run) => { const raw = [], out = new Float32Array(NZ);
    for (let j = 0; j < NZ; j++) { const z = Z0 + j * CELL, x = p(z); raw.push(macro(x, z) + rolls(x, z) * inside(x, z)); }
    for (let j = 0; j < NZ; j++) { let s = 0, w = 0; for (let k = -10; k <= 10; k++) { const q = raw[j + k]; if (q === undefined || raw[j - k] === undefined) continue; const g = 11 - Math.abs(k); s += q * g; w += g; } out[j] = s / w + roll(run, Z0 + j * CELL); }
    return out; });
  for (let j = 0; j < NZ; j++) {
    const z = Z0 + j * CELL, hw = halfW(z), out = fan(z), c = PISTES.map(p => p(z)), sl = PISTES.map(p => 1 / Math.hypot(1, (p(z + 2) - p(z - 2)) / 4));
    const alive = smooth(START_Z - 100, START_Z - 20, z);
    for (let i = 0; i < NX; i++) {
      const x = X0 + i * CELL, k = j * NX + i, ins = inside(x, z);
      let h = macro(x, z), calm = 0; if (ins > 0) h += rolls(x, z) * ins;
      const d0 = Math.abs(x - c[0]) * sl[0], d1 = Math.abs(x - c[1]) * sl[1], d = Math.min(d0, d1);
      if (ins > 0) { const [cut, floor] = steeps(x, z), off = ins * smooth(hw + 1, hw + 24, d), high = 1 - smooth(LINE - 50, LINE + 45, z); h += wild(x, z) * (1 - .7 * floor) * (1 - .75 * (out > 0 ? 1 - smooth(hw + out - 10, hw + out + 25, d) : 0)) * (off + (ins - off) * high * .8) + cut * off; calm = floor; }
      const w0 = 1 - smooth(hw, hw + 30, d0), w1 = 1 - smooth(hw, hw + 30, d1), W = Math.max(w0, w1) * alive * smooth(LINE - 50, LINE + 45, z);
      if (W > 0) h = lerp(h, (w0 * runs[0][j] + w1 * runs[1][j]) / (w0 + w1), W);
      H[k] = h;
      const g = (1 - smooth(hw + out - 1.5 - out * .12, hw + out + 1.5, d)) * alive * smooth(LINE + 12, LINE + 34, z);
      const wn = smooth(.1, .42, noise(x / 140 + 60, z / 120) + .5 * (1 - Math.abs(noise(x / 120 + 40, z / 230 + 12))) ** 6) * (1 - smooth(1500, 2300, z)) * (1 - calm);
      surf[k * 4] = g * 255; surf[k * 4 + 1] = wn * (1 - g) * 255; surf[k * 4 + 3] = 0;
    }
    if (j % 60 === 0) { progress(.7 * j / NZ); await pause(); }
  }
  const chop = roughen(H, surf); shapeParks(H, surf, halfW, pisteDist); shapeWild(H, surf); shapeTows(H, surf, halfW, pisteDist); shapeSecrets(H, surf); shapeNatural(H, surf); shapeBack(H, surf);
  for (let k = 0; k < NX * NZ; k++) if (chop[k]) { const x = X0 + k % NX * CELL, z = Z0 + (k / NX | 0) * CELL; if (wildAt(x, z) || parkAt(x, z, 4) || towAt(x, z) || naturalClear(x, z) || backClear(x, z)) chop[k] = surf[k * 4 + 2] = 0; }   // smoothed out by the builders
  swell(H); const world = new World(H, surf); world.chop = chop;
  // Level ground for buildings and lift stations
  for (const p of pads()) { const y = world.sample(p.x, p.z, {}).h, q = p.r + 16; for (let j = Math.ceil((p.z - q - Z0) / CELL); j <= (p.z + q - Z0) / CELL; j++) for (let i = Math.ceil((p.x - q - X0) / CELL); i <= (p.x + q - X0) / CELL; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL, k = j * NX + i, w = 1 - smooth(p.r, q, Math.hypot(x - p.x, z - p.z)); if (w > 0 && (z > 4160 || z < LINE || pisteDist(x, z) > halfW(z) + 1.5)) H[k] = lerp(H[k], y, w); } }
  settle(H, surf, world);

  // Dig out under each lift where it leaves a station, so the chairs swing clear of the snow
  for (const l of LIFTS) { const L = Math.hypot(l.t[0] - l.b[0], l.t[1] - l.b[1]); for (const [a, b] of [[l.b, l.t], [l.t, l.b]]) { const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, y0 = world.sample(...a, {}).h, y1 = world.sample(a[0] + ux * 26, a[1] + uz * 26, {}).h + 7.5 - 3.55;
    for (let j = Math.ceil((a[1] - 40 - Z0) / CELL); j <= (a[1] + 40 - Z0) / CELL; j++) for (let i = Math.ceil((a[0] - 40 - X0) / CELL); i <= (a[0] + 40 - X0) / CELL; i++) { const dx = X0 + i * CELL - a[0], dz = Z0 + j * CELL - a[1], s = dx * ux + dz * uz, o = Math.abs(dx * uz - dz * ux), k = j * NX + i; if (s < 4 || s > 27 || o > 13 || pisteDist(X0 + i * CELL, Z0 + j * CELL) < halfW(Z0 + j * CELL) + 1.5) continue;
      const cap = y0 + (y1 - y0) * clamp((s - 9) / 17, 0, 1) - 1.3 * smooth(4, 11, s) - 1.4 * smooth(10, 17, s); if (H[k] > cap) H[k] = lerp(H[k], cap, (1 - smooth(5, 13, o)) * (1 - smooth(23, 27, s))); } } }

  // Bare rock where the face is too steep to hold snow
  for (let j = 2; j < NZ - 2; j++) for (let i = 2; i < NX - 2; i++) { const k = j * NX + i, g = Math.hypot(H[k + 1] - H[k - 1], H[k + NX] - H[k - NX]) / (2 * CELL); if (g < .85) continue; const x = X0 + i * CELL, z = Z0 + j * CELL; { const [u, v] = local(CAVE, x, z), [a, b] = local(FALL, x, z); if (Math.abs(u) < 50 && Math.abs(v) < 32 || Math.abs(a) < 12 && Math.abs(b) < 24) continue; if (naturalClear(x, z) || backClear(x, z)) continue; } surf[k * 4 + 3] = 255 * smooth(1.06, 1.3, g + .16 * noise(x / 9, z / 9) + .16 * noise(x / 60, z / 60 + 5)) * (1 - surf[k * 4] / 255) * (1 - .9 * needleLine(x, z)); }

  furnish(world);
  // Forest: clumps with open glades between them, thinning toward the treeline
  const R = rng(5), trees = [], rocks = [];
  for (let z = 1050; z < 4300; z += 6.5) for (let x = -770; x < 770; x += 6.5) {
    const px = x + (R() - .5) * 6, pz = z + (R() - .5) * 6, pick = R(), size = R(), lean = R();
    const d = pisteDist(px, pz); if (d < halfW(pz) + 5 + fan(pz) || cleared(px, pz) || secretClear(px, pz) || naturalClear(px, pz) || backClear(px, pz)) continue;
    const line = smooth(1150, 2300, pz), edge = smooth(300, 620, Math.abs(px));
    const n = noise(px / 120 + 20, pz / 150) + .45 * noise(px / 45, pz / 50 + 8);
    let den = smooth(.08, .55, n + .25 * edge - (1 - line) * .75) * .42 + edge * line * .22;
    den *= 1 - smooth(3900, 4150, pz) * (1 - smooth(160, 280, Math.abs(px)));
    if (pick > den) continue;
    const s = world.sample(px, pz, {}); if (Math.hypot(s.hx, s.hz) > .85) continue;
    trees.push({ x: px, z: pz, y: s.h, s: (.55 + .75 * size ** 1.3) * lerp(.6, 1.15, line), r: lean * 6.28, rad: .38 });
  }
  trees.push(...villageTrees(world), ...islandTrees(world));
  { const Q = rng(77); for (let z = 4299; z < 4496; z += 5.6) for (let x = -772; x < 772; x += 5.6) { const px = x + (Q() - .5) * 5.4, pz = z + (Q() - .5) * 5.4, pick = Q(), size = Q(), lean = Q(); if (Math.abs(px) < 432 || pick > .68 * belt(px, pz) || cleared(px, pz) || backClear(px, pz) || naturalClear(px, pz) || onRoad(px, pz) > -5) continue; const s = world.sample(px, pz, {}); if (Math.hypot(s.hx, s.hz) < .85) trees.push({ x: px, z: pz, y: s.h, s: .6 + .85 * size ** 1.3, r: lean * 6.28, rad: .38 }); } }
  for (const t of trees) t.tree = 1;
  for (let n = 0; n < 9000 && rocks.length < 520; n++) {
    const x = (R() - .5) * 1300, z = 150 + R() * 3300, s = world.sample(x, z, {}), g = Math.hypot(s.hx, s.hz);
    const a = R(), b = R(); if (pisteDist(x, z) < 26 || cleared(x, z) || secretClear(x, z) || naturalClear(x, z) || backClear(x, z) || z < 180 || g < .75 - .15 * a) continue;
    const sc = .7 + 2 * b * b; rocks.push({ x, z, y: s.h - sc * .25, s: sc, r: a * 6.28, rad: sc * .85 });
  }
  // Boulders on the upper mountain
  for (let n = 0, up = 0; n < 6000 && up < 170; n++) {
    const x = (R() - .5) * 1300, z = START_Z + 60 + R() * (180 - START_Z - 60), s = world.sample(x, z, {}), g = Math.hypot(s.hx, s.hz), a = R(), b = R();
    if (pisteDist(x, z) < 26 || cleared(x, z) || secretClear(x, z) || naturalClear(x, z) || g < .8 - .15 * a) continue;
    const sc = .7 + 2 * b * b; rocks.push({ x, z, y: s.h - sc * .25, s: sc, r: a * 6.28, rad: sc * .85 }); up++;
  }
  rocks.push(...bareRocks(world));
  const splat = (o, rad, put) => { const ci = (o.x - X0) / CELL, cj = (o.z - Z0) / CELL, q = rad / CELL;
    for (let j = Math.max(0, Math.ceil(cj - q)); j <= Math.min(NZ - 1, cj + q); j++) for (let i = Math.max(0, Math.ceil(ci - q)); i <= Math.min(NX - 1, ci + q); i++)
      put(j * NX + i, 1 - Math.hypot(i - ci, j - cj) / q); };
  for (const t of trees) { splat(t, 4 * t.s + 1.5, (k, f) => { if (f > 0) surf[k * 4 + 2] = Math.min(255, surf[k * 4 + 2] + 150 * f); });
    splat(t, 2.2 * t.s + 1, (k, f) => { if (f > 0) canopy[k] = Math.max(canopy[k], 11 * t.s * Math.min(1, f * 1.3)); }); }
  world.lifts = LIFTS.map(l => buildLift(l, world)); world.tows = TOWS.map((l, i) => buildTow(l, i, world)); world.setObstacles(trees, rocks, solids(world.lifts, world));
  progress(.78); await pause();

  const F = new Float32Array(FN * FN), fc = FAR / (FN - 1);
  for (let j = 0; j < FN; j++) { for (let i = 0; i < FN; i++) F[j * FN + i] = macro(FX0 + i * fc, FZ0 + j * fc); if (j % 80 === 0) { progress(.78 + .2 * j / FN); await pause(); } }
  world.far = F; world.canopy = canopy; mapVillage(world);
  progress(1); return world;
}

export class World {
  constructor(H, surf) { this.H = H; this.surf = surf; this.fresh = 0; this.grid = new Map(); this.trees = []; this.rocks = []; this.wedges = this.rails = []; this.parkZ = [0, 0]; }
  // Cubic B-spline height and gradient; the terrain shader uses the same weights
  sample(x, z, o) {
    const gx = clamp((x - X0) / CELL, 1, NX - 3.001), gz = clamp((z - Z0) / CELL, 1, NZ - 3.001), i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, H = this.H;
    const u2 = u * u, u3 = u2 * u, v2 = v * v, v3 = v2 * v;
    const a0 = (1 - 3 * u + 3 * u2 - u3) / 6, a1 = (4 - 6 * u2 + 3 * u3) / 6, a2 = (1 + 3 * u + 3 * u2 - 3 * u3) / 6, a3 = u3 / 6;
    const d0 = -.5 * (1 - u) * (1 - u), d1 = 1.5 * u2 - 2 * u, d2 = -1.5 * u2 + u + .5, d3 = .5 * u2;
    const bv = [(1 - 3 * v + 3 * v2 - v3) / 6, (4 - 6 * v2 + 3 * v3) / 6, (1 + 3 * v + 3 * v2 - 3 * v3) / 6, v3 / 6];
    const dv = [-.5 * (1 - v) * (1 - v), 1.5 * v2 - 2 * v, -1.5 * v2 + v + .5, .5 * v2];
    let h = 0, hx = 0, hz = 0;
    for (let r = 0; r < 4; r++) { const k = (j + r - 1) * NX + i - 1, p = H[k], q = H[k + 1], s = H[k + 2], t = H[k + 3], row = a0 * p + a1 * q + a2 * s + a3 * t;
      h += bv[r] * row; hz += dv[r] * row; hx += bv[r] * (d0 * p + d1 * q + d2 * s + d3 * t); }
    o.h = h; o.hx = hx / CELL; o.hz = hz / CELL; o.kick = o.ramp = o.wall = 0; o.big = o.pipe = false; if (z > this.parkZ[0] && z < this.parkZ[1]) wedge(this.wedgeAt[Math.floor(z / 16)], x, z, o);
    const s = this.surf, k = (j * NX + i) * 4, L = c => lerp(lerp(s[k + c], s[k + 4 + c], u), lerp(s[k + NX * 4 + c], s[k + NX * 4 + 4 + c], u), v) / 255;
    o.groom = L(0); o.wind = L(1); o.rock = L(3); o.powder = Math.max(0, 1 - o.groom - o.wind);
    if (this.fresh) { const f = .22 * this.fresh; o.powder += (o.groom + o.wind) * f; o.groom *= 1 - f; o.wind *= 1 - f; }   // new snow settling on everything
    // How much it shakes you: wind ridges and moguls most, fresh snow is soft, groomed is nearly smooth
    o.chop = this.chop ? this.chop[(v > .5 ? j + 1 : j) * NX + (u > .5 ? i + 1 : i)] / 255 * (1 - o.groom) : 0; o.rough = Math.min(1, .10 * o.groom + .55 * o.wind + .16 * o.powder + .45 * o.chop + .5 * o.rock);
    return o;
  }
  setObstacles(trees, rocks, more = []) { this.trees = trees; this.rocks = rocks; this.grid.clear();
    for (const o of [...trees, ...rocks, ...more]) { if (!o.rad) continue; const k = (o.x + 1000 >> 4) * 1000 + (o.z + 2000 >> 4); (this.grid.get(k) || this.grid.set(k, []).get(k)).push(o); } }
  near(x, z, rad, fn) {
    for (let i = x - rad + 1000 >> 4; i <= x + rad + 1000 >> 4; i++) for (let j = z - rad + 2000 >> 4; j <= z + rad + 2000 >> 4; j++) { const c = this.grid.get(i * 1000 + j); if (c) for (const o of c) fn(o); }
  }
}
