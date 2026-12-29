// Small parks beside the groomed runs. Pure numbers: terrain, physics, crew and rendering all read them.
import { plantLogs } from './secrets.js';
import { plantTrees } from './natural.js';
import { PISTES, clamp, smooth, X0, Z0, CELL, NX } from './mountain.js';
// Each row is three lanes wide: something to slide, the main jump, and a second choice. d: metres into the park.
// jump: lip height, deck length. rail: length, height, round tube or flat box. alt: either kind
const J1 = [.42, 4], J2 = [.55, 6], J3 = [.68, 8], J4 = [.80, 10], HUGE = [2.4, 18, 'big'], B = (l, h = .32) => [l, h, 'box'], T = (l, h = .45) => [l, h, 'tube'];
// Shaped ones: how far each bends off the straight, up or sideways. t: 0 to 1 along it
const hump = (a, b, c, d) => t => smooth(a, b, t) * (1 - smooth(c, d, t)), SHAPES = {
  rainbow: { up: t => 4 * t * (1 - t) }, wave: { up: t => (1 - Math.cos(t * Math.PI * 4)) / 2 }, kink: { up: hump(.3, .62, .66, 1) }, over: { up: hump(0, .36, .64, 1) }, bend: { side: t => Math.sin(t * Math.PI * 2) * Math.sin(t * Math.PI) },
};
const Rainbow = (l, rise = 1.3) => [l, .4, 'box', 'rainbow', rise], Wave = l => [l, .4, 'tube', 'wave', .55], Kink = l => [l, .42, 'tube', 'kink', .9], Over = l => [l, .35, 'box', 'over', .95], Bend = l => [l, .4, 'tube', 'bend', 1.15];
// A point on a rail f metres along: position, and how fast it rises (gy) and swings left (gs) per metre
export function railAt(R, f) {
  const t = clamp(f / R.flat, 0, 1), S = SHAPES[R.shape], A = R.bend, e = .004, a = clamp(t - e, 0, 1), b = clamp(t + e, 0, 1), k = A / ((b - a) * R.flat);
  const up = S?.up ? S.up(t) * A : 0, side = S?.side ? S.side(t) * A : 0, q = clamp(f, 0, R.flat);
  return { x: R.ax + R.n * f + R.c * side, y: R.ay + R.dy * R.len / R.flat * q + up, z: R.az + R.c * f - R.n * side, side, gy: R.dy * R.len / R.flat + (S?.up ? (S.up(b) - S.up(a)) * k : 0), gs: S?.side ? (S.side(b) - S.side(a)) * k : 0 };
}
const rows = (d0, gap, list) => list.map(([rail, jump, alt], i) => ({ d: d0 + gap * i, rail, jump, alt }));
// The massive jump that ends a park: nothing beside it, a long run in and a long, steep place to land
const finale = d => ({ d, jump: HUGE });
export const PARKS = [
  { name: 'Larch Park', run: 0, e: 1, z0: 2885, len: 385, rows: [...rows(20, 62, [[B(9), J1, B(7, .25)], [Bend(13), J2, J1], [B(13, .4), J2, T(9, .4)], [Rainbow(16), J3, J1]]), finale(292)] },
  { name: 'Skyline Park', run: 1, e: 1, z0: 2860, len: 400, rows: [...rows(20, 67, [[B(11, .4), J2, J1], [T(12, .5), J3, Over(13)], [Kink(16), J4, J2], [B(16, .4), J3, Rainbow(16)]]), finale(307)] },
  { name: 'Hut Park', run: 0, e: 1, z0: 925, len: 95, rows: rows(14, 56, [[B(9), J1, B(7, .25)], [Wave(14), J2, J1]]) },
  { name: 'Bowl Park', run: 1, e: 1, z0: 730, len: 225, rows: rows(16, 62, [[B(10, .38), J1, B(8, .25)], [Kink(15), J2, J1], [B(13, .4), J3, Rainbow(14)]]) },
  { name: 'Ridge Park', run: 0, e: -1, z0: 500, len: 195, rows: rows(18, 62, [[B(10), J1, B(8, .25)], [T(11), J2, J1], [Over(13), J2, Bend(13)]]) },
  { name: 'Midway Park', run: 1, e: 1, z0: 1110, len: 320, rows: [...rows(18, 60, [[B(12), J1, J1], [Rainbow(16), J2, T(10, .4)], [Wave(15), J2, B(10)]]), finale(224)] },
  { name: 'Spruce Park', run: 0, e: 1, z0: 2440, len: 195, rows: rows(18, 62, [[B(8, .25), J1, J1], [B(10), J1, Rainbow(11, .8)], [Bend(13), J2, J1]]) },
  { name: 'Creek Park', run: 1, e: -1, z0: 3160, len: 335, rows: [...rows(18, 67, [[Wave(14), J2, J1], [B(16, .4), J3, Bend(13)], [Rainbow(18, 1.7), J4, J2]]), finale(242)] },
  // The odd ones out: a pole to jam, a container to land on, a hip, a wall, a groomer to clear and a halfpipe. `solo`: the crew leave it to you
  { name: 'Sawmill Park', run: 0, e: 1, z0: 1372, len: 436, solo: true, rows: [{ d: 24, pole: [7.5, 1.7], box: [12.2, 1.5] }, { d: 84, hip: [2.4, .75] }, { d: 146, wall: [15, 3.0] }, { d: 214, jump: [2.2, 12, 'big', 'gap'] }], pipe: { d0: 290, d1: 436 } },
];
export const HIP = -2, JUMP_SIDE = 0, RAIL_SIDE = -9, ALT_SIDE = 9, HALF = 14, OFF = 41;
const jumps = r => [...(r.jump ? [[r.jump, JUMP_SIDE]] : []), ...(r.alt?.length === 2 ? [[r.alt, ALT_SIDE]] : [])], slides = r => [...(r.rail ? [[r.rail, RAIL_SIDE]] : []), ...(r.alt?.length > 2 ? [[r.alt, ALT_SIDE]] : [])];
// The halfpipe: flat floor, walls that steepen all the way to the lip, a deck to stand on and a bank behind. Built on top of the slope, so its shape is exact
export const PIPE = { flat: 2.8, lip: 8.3, h: 3.0, deck: 3.2, back: 5.2 }, SAW = PARKS.find(p => p.pipe);
export const pipeH = v => { const { flat, lip, h, deck, back } = PIPE; return v < flat || v > lip + deck + back ? 0 : v < lip ? h * ((v - flat) / (lip - flat)) ** 2.8 : h * (1 - smooth(lip + deck, lip + deck + back, v)); };
export const pipeOn = d => smooth(SAW.pipe.d0, SAW.pipe.d0 + 16, d) * (1 - smooth(SAW.pipe.d1 - 16, SAW.pipe.d1, d));
function pipeUnder(w, x, z, o) {
  const p = SAW, c = lane(p, z); if (Math.abs(x - c) > 19) return; const d = z - p.z0, on = pipeOn(d); if (on <= 0) return; const sl = (lane(p, z + 4) - lane(p, z - 4)) / 8, k = 1 / Math.hypot(1, sl), v = (x - c) * k, a = Math.abs(v), f = pipeH(a); if (f <= 0) return;
  o.pipe = true; const e = .02, fv = (pipeH(a < PIPE.lip ? Math.min(PIPE.lip - 1e-6, a + e) : a + e) - pipeH(a > PIPE.lip ? Math.max(PIPE.lip, a - e) : a - e)) / (2 * e) * Math.sign(v) * on; o.h += f * on; o.hx += fv * k; o.hz += -fv * sl * k + f * (pipeOn(d + .1) - pipeOn(d - .1)) / .2;
}
// How far across the pipe you are (+ is away from the run) and which way it's heading, or null when you're not in it
export function pipeAt(x, z) { const p = SAW, d = z - p.z0; if (d < p.pipe.d0 + 8 || d > p.pipe.d1 - 8) return null; const c = lane(p, z); if (Math.abs(x - c) > 17) return null; const sl = (lane(p, z + 4) - lane(p, z - 4)) / 8, k = 1 / Math.hypot(1, sl); return { v: (x - c) * k, c: k, n: sl * k }; }
const into = (p, z) => smooth(p.z0 - 75, p.z0 - 5, z) * (1 - smooth(p.z0 + p.len, p.z0 + p.len + 85, z));
export const lane = (p, z) => PISTES[p.run](z) + p.e * (9 + (OFF - 9) * into(p, z));
export const parkAt = (x, z, m = 0) => PARKS.find(p => z > p.z0 - 75 && z < p.z0 + p.len + 85 && Math.abs(x - lane(p, z)) < HALF + m);
// A point `side` metres to the left of the lane's middle, with the direction of the lane there
function spot(p, z, side) { const yaw = Math.atan((lane(p, z + 8) - lane(p, z - 8)) / 16), c = Math.cos(yaw), n = Math.sin(yaw); return { x: lane(p, z) + c * side, z: z - n * side, yaw, c, n }; }

// The biggest jumps aren't in a park. They sit out in the open snow, wherever the hill below the heli-only line gives a run-in and a long steep landing: x, z, direction, size
export const WILD = [[-195, 98, -.03, 1.2], [355, 505, -.35, 1.1], [74, 767, -.38, 1], [-372, 980, .12, 1.2], [252, 1226, -.16, 1], [-159, 1924, -.12, 1.1], [312, 1974, .18, 1.2], [-325, 2607, .14, 1.1], [303, 3015, .4, 1.1], [-245, 3143, -.13, 1]]
  .map(([x, z, yaw, k]) => ({ x, z, yaw, k, c: Math.cos(yaw), n: Math.sin(yaw) }));
const RUN_IN = 95, RUN_OUT = 145, local = (w, x, z) => [(x - w.x) * w.n + (z - w.z) * w.c, (x - w.x) * w.c - (z - w.z) * w.n];
export const wildAt = (x, z) => WILD.some(w => { const [u, v] = local(w, x, z); return u > -RUN_IN - 10 && u < RUN_OUT && Math.abs(v) < 16; });
// How far to the side of one of their lines
export const wildSide = (x, z) => WILD.reduce((m, w) => { const [u, v] = local(w, x, z); return u > -RUN_IN - 10 && u < RUN_OUT ? Math.min(m, Math.abs(v)) : m; }, 99);
// Smooth the bumps out of the line, then build the ramp up to the lip and the long way down
export function shapeWild(H, surf) {
  const h = (x, z) => { const gx = (x - X0) / CELL, gz = (z - Z0) / CELL, i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, k = j * NX + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + NX] * (1 - u) + H[k + NX + 1] * u) * v; };
  for (const w of WILD) {
    const raw = [], N = 14, n = (RUN_IN + RUN_OUT) / 2; for (let i = -N; i <= n + N; i++) { const u = i * 2 - RUN_IN; raw.push(h(w.x + w.n * u, w.z + w.c * u)); }
    const line = []; for (let i = 0; i <= n; i++) { let s = 0, q = 0; for (let k = -N; k <= N; k++) { const g = N + 1 - Math.abs(k); s += raw[i + N + k] * g; q += g; } line.push(s / q); }
    const D = 6 * w.k, T = 22 * w.k, B = 78 * w.k, r = RUN_OUT + 30;
    for (let j = Math.ceil((w.z - r - Z0) / CELL); j <= (w.z + r - Z0) / CELL; j++) for (let i = Math.ceil((w.x - r - X0) / CELL); i <= (w.x + r - X0) / CELL; i++) {
      const [u, s] = local(w, X0 + i * CELL, Z0 + j * CELL), v = Math.abs(s); if (v > 28 || u < -RUN_IN || u > RUN_OUT) continue; const k = j * NX + i, a = clamp((u + RUN_IN) / 2, 0, n - .001), m = a | 0, ends = smooth(-RUN_IN, -RUN_IN + 25, u) * (1 - smooth(RUN_OUT - 30, RUN_OUT, u));
      H[k] += (line[m] + (line[m + 1] - line[m]) * (a - m) - H[k]) * ends * (1 - smooth(10, 26, v));
      H[k] += D * (u < 0 ? smooth(-52, 0, u) : 1 - smooth(T, T + B, u)) * (1 - smooth(7, 20, v));
      const pack = ends * (1 - smooth(2, 5, u)) * (1 - smooth(3.5, 7, v)) * 200; if (pack > surf[k * 4 + 1] && surf[k * 4] < 20) surf[k * 4 + 1] = pack; } }   // the run-in is packed by whoever built it
}
// Cut the lane into the hillside, then pile up each jump's approach, deck and landing
export function shapeParks(H, surf, halfW, pisteDist) {
  for (const p of PARKS) {
    const j0 = Math.floor((p.z0 - 80 - Z0) / CELL), j1 = Math.ceil((p.z0 + p.len + 90 - Z0) / CELL), raw = [], q = j => { const u = (lane(p, Z0 + j * CELL) - X0) / CELL, i = u | 0, k = j * NX + i; return H[k] + (H[k + 1] - H[k]) * (u - i); };
    for (let j = j0 - 30; j <= j1 + 30; j++) raw.push(q(j)); const prof = j => { let s = 0, w = 0; for (let k = -14; k <= 14; k++) { const g = 15 - Math.abs(k); s += raw[j - j0 + 30 + k] * g; w += g; } return s / w; };
    // Level across the lane, not across the hill, so it doesn't tip you off to one side
    const line = []; for (let j = j0 - 16; j <= j1 + 16; j++) line.push(prof(j)); const along = j => { const u = clamp(j - j0 + 16, 0, line.length - 1.001), i = u | 0; return line[i] + (line[i + 1] - line[i]) * (u - i); };
    const S = p.rows.flatMap(r => jumps(r).map(([[h, T, big, gap], side]) => ({ ...spot(p, p.z0 + r.d, side), D: gap ? 1.7 : big ? 4 : h * 1.5, T, big, gap, A: gap ? 20 : big ? 32 : 11, B: gap ? 40 : big ? 50 : 24, v: big ? 5 : 3, V: big ? 12 : 7 })));
    for (let j = j0; j <= j1; j++) { const z = Z0 + j * CELL, c = lane(p, z), sl = (lane(p, z + 6) - lane(p, z - 6)) / 12, on = into(p, z);
      for (let i = Math.ceil((c - 30 - X0) / CELL); i <= (c + 30 - X0) / CELL; i++) { const x = X0 + i * CELL, k = j * NX + i, d = Math.abs(x - c), off = pisteDist(x, z) - halfW(z);
        const w = (1 - smooth(HALF, HALF + 15, d)) * smooth(0, 11, off) * smooth(0, .5, on); if (w > 0) H[k] += (along(j + (x - c) * sl / (1 + sl * sl) / CELL) - H[k]) * w;
        const g = (1 - smooth(HALF - 1.5, HALF + 1.5, d)) * smooth(.02, .15, on) * 255; if (g > surf[k * 4]) { surf[k * 4] = g; surf[k * 4 + 1] *= 1 - g / 255; }
        for (const s of S) { const dx = x - s.x, dz = z - s.z, u = dx * s.n + dz * s.c, v = Math.abs(dx * s.c - dz * s.n); if (u < -s.A || u > s.T + s.B || v > s.V) continue; H[k] += s.D * (s.gap ? 1 - smooth(.2, 2, u) * (1 - smooth(s.T - 2.2, s.T, u)) : 1) * (u < 0 ? (s.big ? smooth(-s.A, 0, u) : ((u + 11) / 11) ** 2) : 1 - smooth(s.T, s.T + s.B, u)) * (1 - smooth(s.v, s.V, v)); if (s.gap && u > 0 && u < 12) H[k] += ((u - 6) * .36 - 1.9) * smooth(0, 2, u) * (1 - smooth(8.4, 10.4, u)) * (1 - smooth(6, 10, v)); }
        for (const r of p.rows) if (r.hip) { const s = r.at ??= spot(p, p.z0 + r.d, HIP), dx = x - s.x, dz = z - s.z, u = dx * s.n + dz * s.c, v = dx * s.c - dz * s.n; if (u > -15 && u < 34 && Math.abs(v) < 16) H[k] += r.hip[0] * (u < 0 ? ((u + 15) / 15) ** 2 * (1 - smooth(3, 8, Math.abs(v))) : (1 - smooth(13, 33, u)) * (v < 0 ? 1 - smooth(2.5, 8, -v) : 1 - smooth(1.5, 13, v))); }
      } }
  }
}
// Rails start a short hop after their kicker, sit a little below its lip, and run long enough to come down on
const GAP = 1.8, STRETCH = 1.65, LIP = .22;
// The crisp parts: snow lips and rail run-ups as wedges, and the rails themselves
export function furnish(world) {
  const W = [], R = [], g = (x, z) => world.sample(x, z, {}).h;
  for (const p of PARKS) {
    for (const r of p.rows) {
    for (const [[h, , big], side] of jumps(r)) W.push({ ...spot(p, p.z0 + r.d, side), h, L: big ? 11 : 5.5, w: big ? 4 : 2.4, kick: 1, big: !!big, p });
    for (const [[len0, rh, kind, shape, bend = 0], side] of slides(r)) { const len = len0 * STRETCH; const a = spot(p, p.z0 + r.d - 2, side), ax = a.x + a.n * GAP, az = a.z + a.c * GAP, bx = ax + a.n * len, bz = az + a.c * len, ay = g(ax, az) + rh, by = g(bx, bz) + rh, L = Math.hypot(len, by - ay);
    W.push({ ...a, h: rh + LIP, L: 7, w: 1.9, kick: 0 }); R.push({ ax, ay, az, dx: (bx - ax) / L, dy: (by - ay) / L, dz: (bz - az) / L, len: L, flat: len, yaw: a.yaw, c: a.c, n: a.n, h: rh, half: kind === 'box' ? .24 : .05, kind, shape, bend, p }); }
  }
    for (const r of p.rows) {
      if (r.pole) { const [len, rise] = r.pole, a = spot(p, p.z0 + r.d, RAIL_SIDE), bx = a.x + a.n * len, bz = a.z + a.c * len, ay = g(a.x, a.z) + .03, by = g(bx, bz) + rise, L = Math.hypot(len, by - ay); R.push({ ax: a.x, ay, az: a.z, dx: (bx - a.x) / L, dy: (by - ay) / L, dz: (bz - a.z) / L, len: L, flat: len, yaw: a.yaw, c: a.c, n: a.n, h: .03, half: .07, kind: 'tube', shape: 'pole', bend: 0, p }); }
      if (r.box) { const [len, h] = r.box, a = spot(p, p.z0 + r.d, ALT_SIDE - .5), ax = a.x + a.n * 1.3, az = a.z + a.c * 1.3, bx = ax + a.n * len, bz = az + a.c * len, ay = g(ax, az) + h, by = g(bx, bz) + h, L = Math.hypot(len, by - ay); W.push({ ...a, h: h + .12, L: 11, w: 1.7, kick: 0, flat: true }); R.push({ ax, ay, az, dx: (bx - ax) / L, dy: (by - ay) / L, dz: (bz - az) / L, len: L, flat: len, yaw: a.yaw, c: a.c, n: a.n, h, half: 1.2, kind: 'crate', shape: 'crate', bend: 0, wide: true, p }); }
      if (r.hip) { const a = r.at; W.push({ x: a.x, z: a.z, yaw: a.yaw, c: a.c, n: a.n, h: r.hip[1], L: 6.5, w: 2.8, kick: 1 }); }
      if (r.wall) { const [L, h] = r.wall; W.push({ ...spot(p, p.z0 + r.d + L, 7), h, L, w: 4.2, bank: true, back: 5.5, kick: 0 }); }
      if (r.jump?.[3]) { const a = spot(p, p.z0 + r.d, JUMP_SIDE), u = 5.6; world.parked = { x: a.x + a.n * u, z: a.z + a.c * u, yaw: a.yaw + Math.PI / 2, c: a.c, n: a.n, p }; world.parked.y = g(world.parked.x, world.parked.z); }
    }
  }
  W.push({ pipe: true, x: lane(SAW, SAW.z0 + SAW.pipe.d1), z: SAW.z0 + SAW.pipe.d1, L: SAW.pipe.d1 - SAW.pipe.d0 });
  plantLogs(world, W, R); plantTrees(world, W, R);
  for (const w of WILD) W.push({ x: w.x, z: w.z, yaw: w.yaw, c: w.c, n: w.n, h: 3.4 * w.k, L: 14 * w.k, w: 5, side: 2.4, kick: 1, big: true, wild: true });
  // Looked up in strips, 16 m deep, because the terrain is sampled thousands of times a second
  const near = world.wedgeAt = {}; for (const w of W) for (let k = Math.floor((w.z - w.L - 4) / 16); k <= Math.floor((w.z + 4) / 16); k++) (near[k] ||= []).push(w);
  world.wedges = W; world.rails = R; world.parkZ = [Math.min(...W.map(w => w.z - w.L)) - 4, Math.max(...W.map(w => w.z)) + 4];
}
// Adds the wedge under (x, z), if any, to a terrain sample
export function wedge(list, x, z, o) {
  if (list) for (const w of list) { const dz = z - w.z; if (w.pipe) { pipeUnder(w, x, z, o); if (Math.abs(x - lane(SAW, z)) < 19) return; continue; } if (w.bank) { if (bankAt(w, x, z, o)) return; continue; } if (dz > 4 || dz < -w.L - 4) continue; const SIDE = w.side || .8, dx = x - w.x, u = dx * w.n + dz * w.c, v = dx * w.c - dz * w.n, a = Math.abs(v); if (u > 0 || u < -w.L || a > w.w + SIDE) continue;
    const t = (u + w.L) / w.L, f = w.h * (w.flat ? t * t * (3 - 2 * t) : w.kick ? t * t : t * t * (1.6 - .6 * t)), fu = w.h * (w.flat ? 6 * t * (1 - t) : w.kick ? 2 * t : t * (3.2 - 1.8 * t)) / w.L, e = a > w.w ? (w.w + SIDE - a) / SIDE : 1, ev = a > w.w ? -Math.sign(v) / SIDE * f : 0;
    if (w.kick) { o.kick = t; o.big = w.big; } else o.ramp = t; o.h += f * e; o.hx += fu * e * w.n + ev * w.c; o.hz += fu * e * w.c - ev * w.n; return; }
}
// The wall ride: snow that curves up into boards, `v` out from its foot, and a bank of snow behind to hold it up
export const bankShape = (w, u, v) => (v < w.w ? w.h * (v / w.w) ** 2 : w.h * (1 - smooth(w.w + .4, w.w + w.back, v))) * smooth(-w.L, -w.L + 4.5, u) * (1 - smooth(-3.5, 0, u));
function bankAt(w, x, z, o) {
  const dx = x - w.x, dz = z - w.z, u = dx * w.n + dz * w.c, v = dx * w.c - dz * w.n; if (u > 0 || u < -w.L || v < 0 || v > w.w + w.back) return false;
  const e = .02, f = bankShape(w, u, v), fu = (bankShape(w, Math.min(0, u + e), v) - bankShape(w, Math.max(-w.L, u - e), v)) / (2 * e), fv = (bankShape(w, u, v + e) - bankShape(w, u, Math.max(0, v - e))) / (2 * e); o.h += f; o.hx += fu * w.n + fv * w.c; o.hz += fu * w.c - fv * w.n; o.wall = v > w.w * .36 && v < w.w ? smooth(.2, .8, f) : 0; return true;
}
// Mika's way through a park: across early, to be lined up well before the first lip
export const jumpLine = (p, z) => PISTES[p.run](z) + (p.e * OFF + JUMP_SIDE) * smooth(p.z0 - 105, p.z0 - 28, z) * (1 - smooth(p.z0 + p.len, p.z0 + p.len + 85, z));
export const parkShare = into;
// The way in, kept clear of trees so you can see the park and cut across to it
export const wayIn = (x, z) => PARKS.some(p => z > p.z0 - 115 && z < p.z0 + 10 && Math.abs(x - jumpLine(p, z)) < 13);
