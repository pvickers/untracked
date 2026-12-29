// Hidden places: nothing marks them until you've been there. Pure numbers here; secretview.js draws them.
import { clamp, smooth, X0, Z0, CELL, NX, PISTES, GULLIES } from './mountain.js';
import { denClear, denSolids, shapeDen } from './den.js';
const at = o => ({ ...o, c: Math.cos(o.yaw), n: Math.sin(o.yaw) });
// yaw: which way you ride through it
export const CAVE = at({ id: 'cave', name: 'the ice cave', x: 372, z: 95, yaw: .22, half: 27 });
export const FALL = at({ id: 'fall', name: 'the frozen waterfall', x: -405, z: 1475, yaw: .10, drop: 7.5, w: 11 });
export const CABIN = at({ id: 'cabin', name: 'the old cabin', x: -478, z: 2255, yaw: .7, w: 7, d: 5.6, r: 8 });
export const LOGS = at({ id: 'logs', name: 'the log run', x: 425, z: 2790, yaw: .10, len: 190, list: [[14, 9, -1.6], [48, 12, 1.4], [86, 13, -1, 'over', .75], [128, 15, .8]] });   // [how far in, length, side, shape, bend]
export const SECRETS = [CAVE, FALL, CABIN, LOGS];
export const local = (s, x, z) => [(x - s.x) * s.n + (z - s.z) * s.c, (x - s.x) * s.c - (z - s.z) * s.n];
// Have you found it, being here?
export function here(s, r) {
  if (Math.abs(r.x - s.x) > 220 || Math.abs(r.z - s.z) > 220) return false; const [u, v] = local(s, r.x, r.z);
  return s === CAVE ? Math.abs(u) < 14 && Math.abs(v) < 6 : s === FALL ? u > 1 && u < 60 && Math.abs(v) < s.w : s === CABIN ? Math.hypot(u, v) < 14 : u > 50 && u < s.len && Math.abs(v) < 8;
}
// Trees and rocks keep out
export function secretClear(x, z) {
  if (needleLine(x, z) > .75 || denClear(x, z)) return true;
  for (const s of SECRETS) { if (Math.abs(x - s.x) > 230 || Math.abs(z - s.z) > 230) continue; const [u, v] = local(s, x, z), a = Math.abs(v); if (s === CAVE ? Math.abs(u) < 75 && a < 24 : s === FALL ? u > -75 && u < 110 && a < 14 : s === CABIN ? Math.hypot(u, v) < 11 : u > -25 && u < s.len + 20 && a < 6.5 + (u < 0 ? 2 : 0)) return true; } return false;
}
// Smooth the line you ride through each one, then shape the ground around it
// `mid` bends the line from side to side; `add` gets how far along you are, how far out, and which side
export function shaper(H, surf) {
  const h = (x, z) => { const gx = (x - X0) / CELL, gz = (z - Z0) / CELL, i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, k = j * NX + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + NX] * (1 - u) + H[k + NX + 1] * u) * v; };
  return (s, a, b, flat, wide, add, mid) => { const N = 12, raw = [], line = [], n = Math.ceil((b - a) / 2); for (let i = -N; i <= n + N; i++) { const u = a + i * 2; const m = mid ? mid(u) : 0; raw.push(h(s.x + s.n * u + s.c * m, s.z + s.c * u - s.n * m)); } for (let i = 0; i <= n; i++) { let t = 0, w = 0; for (let k = -N; k <= N; k++) { const g = N + 1 - Math.abs(k); t += raw[i + N + k] * g; w += g; } line.push(t / w); }
    const r = Math.max(-a, b) + wide; for (let j = Math.ceil((s.z - r - Z0) / CELL); j <= (s.z + r - Z0) / CELL; j++) for (let i = Math.ceil(Math.max(X0 + 4, s.x - r) - X0) / CELL | 0; i <= (Math.min(-X0 - 4, s.x + r) - X0) / CELL; i++) { const [u, v0] = local(s, X0 + i * CELL, Z0 + j * CELL), v = v0 - (mid ? mid(u) : 0), e = Math.abs(v); if (e > wide || u < a || u > b) continue; const k = j * NX + i, q = clamp((u - a) / 2, 0, n - .001), m = q | 0, ends = smooth(a, a + 26, u) * (1 - smooth(b - 26, b, u));
      H[k] += (line[m] + (line[m + 1] - line[m]) * (q - m) - H[k]) * ends * (1 - smooth(flat, wide, e)); H[k] += add(u, e, v, k); if (surf[k * 4] < 20 && e < flat) surf[k * 4 + 2] = 0; } };
}
export function shapeSecrets(H, surf) {
  const shape = shaper(H, surf);
  // A hump of old ice with a passage through it. The roof is a mesh; these are the walls
  shape(CAVE, -80, 80, 9, 34, (u, e) => { const on = 1 - smooth(CAVE.half - 3, CAVE.half + 11, Math.abs(u)); return on * 6.4 * smooth(3.6, 8.2, e) * (1 - smooth(9, 30, e)); });
  // Flat water, then nothing under it
  shape(FALL, -110, 120, 10, 26, (u, e) => (u < 0 ? FALL.drop * 1.9 * smooth(-108, -2, u) : FALL.drop * (.72 * (1 - smooth(0, 2.4, u)) + 1.18 * clamp(1 - u / 36, 0, 1))) * (1 - smooth(FALL.w - 1, FALL.w + 11, e)));
  // The Needle's own line: bumps and ribs blurred away, so it's one long clean sweep of powder
  { const R = 9, j0 = Math.round((-1080 - Z0) / CELL), j1 = Math.round((1080 - Z0) / CELL), I0 = Math.round((-756 - X0) / CELL), I1 = Math.round((-380 - X0) / CELL), wd = I1 - I0 + 1 + 2 * R, ht = j1 - j0 + 1 + 2 * R, S = new Float64Array((wd + 1) * (ht + 1)); for (let j = 0; j < ht; j++) { let row = 0; for (let i = 0; i < wd; i++) { row += H[(j + j0 - R) * NX + i + I0 - R]; S[(j + 1) * (wd + 1) + i + 1] = S[j * (wd + 1) + i + 1] + row; } }
    for (let j = j0; j <= j1; j++) for (let i = I0; i <= I1; i++) { const w = needleLine(X0 + i * CELL, Z0 + j * CELL); if (w <= 0) continue; const a = i - I0, b = j - j0, W1 = wd + 1, n = 2 * R + 1, m = (S[(b + n) * W1 + a + n] - S[b * W1 + a + n] - S[(b + n) * W1 + a] + S[b * W1 + a]) / (n * n), k = j * NX + i; H[k] += (m - H[k]) * w * .92; surf[k * 4 + 1] *= 1 - w; } }
  shape(LOGS, -40, LOGS.len + 40, 5.5, 15, () => 0); shapeDen(H, surf);
}
// A low pile of snow at the root end of each log, then the log itself: rails to the physics
export function plantLogs(world, W, R) {
  for (const [d, len, side, shape, bend = 0] of LOGS.list) layLog(world, W, R, LOGS, d, len, side, shape, bend);
}
export function layLog(world, W, R, LOGS, d, len, side, shape, bend = 0) {
  const g = (x, z) => world.sample(x, z, {}).h, { c, n, yaw } = LOGS; { const x = LOGS.x + n * d + c * side, z = LOGS.z + c * d - n * side, h = .42, ax = x + n * 1.5, az = z + c * 1.5, bx = ax + n * len, bz = az + c * len, ay = g(ax, az) + h, by = g(bx, bz) + h, L = Math.hypot(len, by - ay);
    W.push({ x, z, yaw, c, n, h: h + .2, L: 7, w: 2, kick: 0, log: true }); R.push({ ax, ay, az, dx: (bx - ax) / L, dy: (by - ay) / L, dz: (bz - az) / L, len: L, flat: len, yaw, c, n, h, half: .24, kind: 'log', shape, bend, log: true }); }
}
// What you can't ride through
export const secretSolids = (add, bare) => { denSolids(bare); for (const [u, v] of [-1.9, 0, 1.9].flatMap(u => [-2.6, -.9, .9, 2.6].map(v => [u, v]))) add(CABIN.x + CABIN.n * u + CABIN.c * v, CABIN.z + CABIN.c * u - CABIN.n * v, 1.1); };
// Where the helicopter lands: a pad by the highest lift, one in the valley, and six places up top. Which of those you get is the pilot's choice
export const NEEDLE = { x: -690, z: -1085, r: 9, name: 'the Needle' }, HELIPADS = [{ id: 'top', x: 84, z: 64, r: 9, yaw: 2.6, sign: -.9 }, { id: 'valley', x: -165, z: 4092, r: 9, yaw: 2.4, sign: 1.2 }];
// line: the way down the crew take
export const DROPS = [
  Object.assign(NEEDLE, { line: z => needleMid(z) + 6 }),
  { x: 0, z: -1150, r: 9, name: 'the Ridge', line: z => PISTES[0](z) },
  { x: 98, z: -1072, r: 9, name: 'the top of the Slot', line: z => { const t = smooth(-90, 420, z); return GULLIES[0].c(Math.min(z, -40)) * (1 - t) + PISTES[0](z) * t; } },
  { x: -330, z: -800, r: 9, name: 'the top of the Face', line: z => { const t = smooth(-420, 420, z); return -330 * (1 - t) + PISTES[1](z) * t; } },
  { x: 560, z: -1050, r: 9, name: 'the East Shoulder', line: z => { const t = smooth(-100, 700, z); return (560 - 270 * smooth(-1050, -350, z)) * (1 - t) + PISTES[0](z) * t; } },
  { x: 610, z: -500, r: 9, name: 'the Lookout', line: z => { const t = smooth(0, 750, z); return (610 - 330 * smooth(-500, 0, z)) * (1 - t) + PISTES[0](z) * t; } },
];
export const needleMid = z => -690 + 185 * smooth(-1100, -470, z) + 35 * smooth(-300, 500, z) + 22 * Math.sin(z / 150) * smooth(-900, -600, z);
export const needleLine = (x, z) => z < -1080 || z > 1080 ? 0 : (1 - smooth(26, 58, Math.abs(x - needleMid(z)))) * smooth(-1080, -1050, z) * (1 - smooth(940, 1080, z));
export const needle = (x, z) => { if (z < -1500 || z > 700) return 0; const d = x + 690, side = d > 0 ? 1 - smooth(8, 300, d) : 1 - smooth(8, 520, -d); return side <= 0 ? 0 : side * (74 + 2.4 * Math.sin(d / 9 + 2.2 * Math.sin(z / 70)) * smooth(15, 70, Math.abs(d))) * smooth(-1420, -1110, z) * (1 - smooth(-1060, 620, z)); };
