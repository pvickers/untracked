// The village at the bottom: where the road, the footpaths, the car park, the square, the lamps, the river and the trees go.
// Nothing here draws anything. villageview.js does that, and the snow shader reads the map made at the end.
import { X0, Z0, CELL, NX, NZ, FAR, FN, FX0, FZ0, clamp, smooth, noise, rng } from './mountain.js';
import { sites, decks, masts } from './layout.js';

// The river winds along the valley floor from one side to the other
export const riverZ = x => 4830 + 128 * Math.sin(x / 190 + 3.6) + 26 * Math.sin(x / 83) + 700 * smooth(600, 4200, Math.abs(x));
export const RIVER = 22;   // half its width
export const riverD = (x, z) => { const s = (riverZ(x + 2) - riverZ(x - 2)) / 4; return Math.abs(z - riverZ(x)) / Math.hypot(1, s); };
// The valley it runs in stays open where it leaves the basin: 1 on its floor
export const valley = (x, z) => { const ax = Math.abs(x); if (z < 4420 || ax > 7000) return 0; return smooth(4440, 4700, z) * (1 - smooth(90, 620, Math.abs(z - riverZ(x)))) * (1 - smooth(3600, 6800, ax)); };

export const SQUARE = { x: -27, z: 4196, r: 8.5 }, PARKING = { x: 38, z: 4262, a: 16, b: 12 }, MAP = { x: 25, z: 4177, yaw: Math.PI }, FLAGS = [-34, -27, -20, 20, 27, 34].map(x => [x, 4157]);
// A curve through the points, a step at a time
const curve = (p, step = 1.6) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let s = 0; s < n; s++) { const t = s / n; o.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))); } } o.push(p.at(-1).slice()); return o; };
// A spot in a building's own space: u along the front, w out of the front door
export const spot = (s, u, w) => { const c = Math.cos(s.rot), n = Math.sin(s.rot); return [s.x + u * c + w * n, s.z - u * n + w * c]; };
const local = (s, x, z) => { const c = Math.cos(s.rot), n = Math.sin(s.rot), X = x - s.x, Z = z - s.z; return [X * c - Z * n, X * n + Z * c]; };
const rect = (u, w, a, b) => { const p = Math.abs(u) - a, q = Math.abs(w) - b; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(0, Math.max(p, q)); };
let H0; export const homes = () => H0 ??= sites().filter(s => s.z > 4100);
export const chalets = () => homes().filter(s => s.kind === 'chalet');
export const wall = (x, z) => { let d = 1e9; for (const s of homes()) { const [u, w] = local(s, x, z); d = Math.min(d, rect(u, w, s.w / 2, s.d / 2)); const D = decks().find(q => q.x === s.x && q.z === s.z); if (D) d = Math.min(d, rect(u, w - (s.d / 2 + D.end) / 2, D.W / 2, (D.end - s.d / 2) / 2 + 4)); } return d; };

let RD, PT;
export const roads = () => { if (RD) return RD; const far = []; for (let x = 420; x <= 3000; x += 40) far.push([x, riverZ(x) - 58]);
  return RD = [{ hw: 3.5, p: curve([[-116, 4303], [-70, 4301], [-20, 4296], [38, 4291], [88, 4299], [119, 4338], [114, 4400], [122, 4450], [170, 4530], [270, 4590], [350, 4650], ...far], 3) },
    { hw: 2.6, p: curve([[38, 4292], [38, 4272]]) }, { hw: 2.1, p: curve([[-114, 4303], [-124, 4284], [-121, 4256]]) }, { hw: 2.1, p: curve([[112, 4322], [122, 4286], [146, 4256], [150, 4243]]) }]; };
// Trodden ways from every door to the square, the lodge and the lift
export const paths = () => { if (PT) return PT; const C = chalets(), door = i => { const s = C[i]; return [spot(s, 0, s.d / 2 + 1.9), spot(s, 0, s.d / 2 + 6)]; }, hub = [1, 4199], sq = [-20, 4196];
  return PT = [[hub, [1, 4176], [3, 4152], [16, 4134], [44, 4112], [64, 4086]], [hub, [-10, 4198], sq], [...door(0), [-40, 4196], [-33, 4196]], [...door(1), [-74, 4176], [-46, 4186], [-33, 4192]], [...door(2), [-104, 4214], [-80, 4194], [-46, 4192], [-33, 4194]], [...door(6), [-50, 4240], [-38, 4222], [-29, 4204]],
    [hub, [14, 4203], [28, 4210], [33, 4230], [36, 4252]], [...door(3), [40, 4200], [14, 4200], hub], [...door(4), [82, 4170], [50, 4186], [26, 4196], hub], [...door(5), [104, 4212], [92, 4196], [66, 4190], [40, 4194], [22, 4198]], [...door(7), [66, 4260], [52, 4260]], [hub, [12, 4186], [22, 4175]], [[33, 4230], [25, 4238], [18, 4250], [17.5, 4268], [14, 4281.5]]].map(p => curve(p)); };

// Metres inside the edge of a road or the car park (negative outside), and the same for a footpath
const grids = new Map(), G = 24;
const index = (name, list, hw) => { const g = new Map(); list.forEach((l, li) => { const p = l.p || l, h = l.hw || hw; for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1]; for (let a = Math.floor((Math.min(ax, bx) - 20) / G); a <= (Math.max(ax, bx) + 20) / G; a++) for (let b = Math.floor((Math.min(az, bz) - 20) / G); b <= (Math.max(az, bz) + 20) / G; b++) { const k = a * 5000 + b; (g.get(k) || g.set(k, []).get(k)).push([ax, az, bx - ax, bz - az, h, li, i]); } } }); grids.set(name, g); return g; };
const hit = { d: 0, li: 0, i: 0, t: 0 };
function within(name, x, z) { const g = grids.get(name) || index(name, name === 'road' ? roads() : paths(), .85), c = g.get(Math.floor(x / G) * 5000 + Math.floor(z / G)); let best = -20; if (c) for (const [ax, az, dx, dz, h, li, i] of c) { const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), s = h - Math.hypot(x - ax - dx * t, z - az - dz * t); if (s > best) { best = s; hit.li = li; hit.i = i; hit.t = t; } } return best; }
export const onRoad = (x, z) => Math.max(within('road', x, z), -rect(x - PARKING.x, z - PARKING.z, PARKING.a, PARKING.b));
export const onPath = (x, z) => within('path', x, z);
const square = (x, z) => SQUARE.r - Math.hypot(x - SQUARE.x, z - SQUARE.z);

// Rises and hollows, before the ground under the buildings is levelled
export function swell(H) {
  for (let j = Math.ceil((4124 - Z0) / CELL); j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL, m = smooth(4126, 4180, z); H[j * NX + i] += m * (.62 * noise(x / 34 + 4, z / 29) + .26 * noise(x / 14, z / 13 + 8) + 1.7 * noise(x / 88 + 2, z / 74) * smooth(4180, 4320, z)); }
}
// The road ploughed flat with the snow thrown up beside it, footpaths worn in, drifts against walls, heaps shovelled away from doors
export function settle(H, surf, world) {
  const q = {}, gy = (x, z) => world.sample(x, z, q).h, level = p => { const y = p.map(([x, z]) => z < 4490 ? gy(x, z) : 0); return y.map((_, i) => { let s = 0, n = 0; for (let k = -9; k <= 9; k++) if (y[i + k] !== undefined && p[i + k][1] < 4490) { s += y[i + k]; n++; } return n ? s / n : 0; }); };
  const RY = roads().map(r => level(r.p)), PY = gy(PARKING.x, PARKING.z), old = H.slice(), C = homes();
  for (let j = Math.ceil((4128 - Z0) / CELL); j < NZ - 1; j++) for (let i = 1; i < NX - 1; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL, k = j * NX + i; let h = old[k]; const pd = onPath(x, z), sq = square(x, z), pk = -rect(x - PARKING.x, z - PARKING.z, PARKING.a, PARKING.b), r = within('road', x, z), road = Math.max(r, pk);
    if (road > -7) { const y = pk > r ? PY : lerpAt(RY); h += (y - h) * smooth(-6, 0, road); h -= .14 * smooth(-.6, .8, road); h += .98 * (.72 + .55 * noise(x / 5.5, z / 5)) * Math.exp(-(((road + 1.9) / 1.15) ** 2)) * (1 - smooth(-2.2, -.2, pd)); }
    if (z > 4142) h -= .13 * smooth(-.7, .5, pd) * (1 - smooth(-3, 0, road)); if (sq > -3) h -= .10 * smooth(-1.5, 1, sq);
    for (const s of C) { if (Math.abs(x - s.x) > 26 || Math.abs(z - s.z) > 26) continue; const [u, w] = local(s, x, z), big = s.kind !== 'chalet', d = rect(u, w, s.w / 2, s.d / 2), front = w > s.d / 2 - 1; if (!big) { h += .85 * (.65 + .8 * noise(x / 6 + 3, z / 6)) * Math.exp(-((Math.max(d, 0) / 1.9) ** 2)) * (front ? smooth(1.4, 3, Math.abs(u)) * .45 : 1); for (const e of [-1, 1]) h += .95 * Math.exp(-(((u - e * 3.3) / 1.25) ** 2) - ((w - s.d / 2 - 3) / 1.35) ** 2); }
      else if (!front && d > .8) h += .75 * Math.exp(-(((d - 3.2) / 1.5) ** 2)); }
    H[k] = h; const g = surf[k * 4], v = smooth(4165, 4215, z), hard = Math.max(smooth(-1, .4, road), smooth(-.8, .3, pd), smooth(-1, .5, sq)); surf[k * 4] = g + (Math.max(150 * Math.min(1, g / 200), 255 * hard) - g) * v; }
  function lerpAt(Y) { const a = Y[hit.li], y = a[hit.i], b = a[hit.i + 1] ?? y; return y + (b - y) * hit.t; }
}

// --- Trees
// The forest behind the village, 0 to 1: thick behind the chalets, breaking up into stands and clearings to either side and out into the valley, with a track cut through
export const belt = (x, z) => { const ax = Math.abs(x), n = noise(x / 105 + 3, z / 78 + 1) + .5 * noise(x / 41, z / 36 + 5), home = 1 - smooth(130, 240, ax + 40 * noise(z / 30, 2)), south = smooth(4400, 4600, z + 95 * noise(x / 88 + 6, 4) + 40 * noise(x / 27, 9)); const cut = Math.abs(z - (4398 + 30 * Math.sin(x / 95) + 12 * Math.sin(x / 37))); return smooth(-.22, .16, n + .9 * home * (1 - smooth(4350, 4400, z)) - .15 * smooth(300, 760, ax) - .8 * south) * smooth(2.5, 5, cut); };
// Four or five old firs hung with lights, and one big one by each chalet
export const HUNG = [[-40, 4210], [-41, 4181], [30, 4217]];
const BIG = () => [...HUNG.map(([x, z]) => [x, z, 1.5]), ...chalets().flatMap((s, i) => { const e = i & 1 ? 1 : -1, out = [[...spot(s, e * (s.w / 2 + 5.2), -s.d / 2 + 1), 1.62], [...spot(s, -e * (s.w / 2 + 3), -s.d / 2 - 5), 1.45]]; return out; }), [-13, 4247, 1.6], [-20, 4243, 1.35], [22, 4245, 1.4]];
let ML; export function villageTrees(world) {
  const R = rng(505), out = [], q = {}, near = new Map(), free = (x, z, s, pad = 1) => { ML ??= masts().filter(m => m.z > 4100); if (onRoad(x, z) > -(2.6 + 1.5 * s) || onPath(x, z) > -(1.2 + 1.3 * s) || square(x, z) > -2 || wall(x, z) < 2.6 * s * pad || ML.some(m => Math.hypot(m.x - x, m.z - z) < 1.4 + 1.6 * s) || Math.hypot(x - MAP.x, z - MAP.z) < 8) return false; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of near.get((Math.floor(x / 8) + a) * 9999 + Math.floor(z / 8) + b) || []) if (Math.hypot(t.x - x, t.z - z) < 1.25 * (s + t.s)) return false; return true; };
  const put = (x, z, s, r) => { const t = { x, z, y: world.sample(x, z, q).h, s, r: r * 6.28, rad: .38 }, k = Math.floor(x / 8) * 9999 + Math.floor(z / 8); out.push(t); (near.get(k) || near.set(k, []).get(k)).push(t); };
  for (const [x, z, s] of BIG()) if (free(x, z, s, .8)) put(x, z, s, R());
  for (let z = 4150; z < 4494; z += 4.6) for (let x = -430; x < 430; x += 4.6) { const px = x + (R() - .5) * 4.4, pz = z + (R() - .5) * 4.4, pick = R(), size = R(), lean = R(), ax = Math.abs(px); if (pz < 4300 && ax > 262 - 70 * Math.abs(noise(pz / 27, 3)) - 30 * Math.abs(noise(pz / 9, 8)) || pz > 4494 || Math.hypot(px + 165, pz - 4092) < 72) continue;
    const back = 4309 + 9 * noise(px / 34, 7), glade = smooth(-.45, -.05, noise(px / 62 + 9, pz / 55)); let den = .80 * smooth(back, back + 9, pz) * (.30 + .70 * glade) * belt(px, pz);   // the belt behind it all
    den = Math.max(den, .62 * smooth(150, 200, ax) * smooth(4160, 4200, pz) * (.35 + .65 * glade)); if (pz > 4244 && pz < 4292 && ax < 160) den = Math.max(den, .62 * smooth(-.10, .22, noise(px / 21 + 3, pz / 17)));   // straight behind the lodge and the back row
    if (pz > 4182 && ax > 30) den = Math.max(den, .55 * smooth(.16, .42, noise(px / 17 + 5, pz / 16 + 2))); if (ax < 46 && pz < 4222) den = 0;   // clumps between the chalets, never in front of the lodge
    if (pick > den) continue; const s = .62 + .95 * size ** 1.25; if (free(px, pz, s)) put(px, pz, s, lean); }
  return out;
}
// How wooded the valley beyond is, 0 to 1. `y` is the height there
const woods = (x, z, y) => { const r = riverD(x, z), n = noise(x / 190 + 3, z / 150 + 9) + .4 * noise(x / 60, z / 55); let m = smooth(.10, .26, n) * smooth(4500, 4640, z + 60 * noise(x / 70, 2)); m = Math.max(m, smooth(25, 30, r) * (1 - smooth(42, 66, r)) * smooth(-.34, .02, noise(x / 85 + 7, z / 85))); if (z < riverZ(x)) m *= .10 + .9 * smooth(70, 150, r);   // open towards the resort, so you can see the ice
  m = Math.max(m, smooth(18, 60, y) * smooth(-.35, 0, n)); m = Math.max(m, .9 * belt(x, z) * smooth(4470, 4500, z)); return m * smooth(24, 29, r); };
// The map the snow shader reads, near half and far half one above the other: road, path, square, trees
export const VMAP = { n: 512, near: [-256, 4090, 1], far: [-1024, 4400, 4] };
export function mapVillage(world) {
  const n = VMAP.n, D = new Uint8Array(n * n * 2 * 4), F = world.far, fc = FAR / (FN - 1), b = t => [(1 - t) ** 3 / 6, (4 - 6 * t * t + 3 * t ** 3) / 6, (1 + 3 * t + 3 * t * t - 3 * t ** 3) / 6, t ** 3 / 6];
  const farH = (x, z) => { const u = (x - FX0) / fc, v = (z - FZ0) / fc, i = u | 0, j = v | 0, a = b(u - i), c = b(v - j); let h = 0; for (let r = 0; r < 4; r++) for (let s = 0; s < 4; s++) h += a[s] * c[r] * F[(j + r - 1) * FN + i + s - 1]; return h; };
  for (const [o, [ox, oz, st], span] of [[0, VMAP.near, 16], [1, VMAP.far, 48]]) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ox + (i + .5) * st, z = oz + (j + .5) * st, k = ((j + o * n) * n + i) * 4, e = v => clamp(Math.round((.5 + v / span) * 255), 0, 255); D[k] = e(onRoad(x, z)); D[k + 1] = e(onPath(x, z)); D[k + 2] = e(square(x, z)); D[k + 3] = o ? 255 * woods(x, z, farH(x, z)) * smooth(4480, 4520, z) : 0; }
  const R = rng(66), far = []; for (let z = 4490; z < 5600; z += 11) for (let x = -1010; x < 1010; x += 11) { const px = x + (R() - .5) * 10, pz = z + (R() - .5) * 10, pick = R(), s = R(), r = R(); if (pz < 4500 || onRoad(px, pz) > -7) continue; const thin = (1 - .6 * smooth(4900, 5400, pz)) * (1 - smooth(5380, 5600, pz + 90 * noise(px / 80, 6))) * (1 - smooth(840, 1000, Math.abs(px) + 70 * noise(pz / 60, 5))); const y = farH(px, pz); if (pick < .72 * thin * woods(px, pz, y)) far.push({ x: px, z: pz, y, s: .75 + .8 * s, r: r * 6.28 }); }
  // Up the slopes either side, past the edge of what you can ride: stands of trees, open glades, and avalanche paths running down through them
  const Q = rng(31), cell = 10.5; for (let z = 1500; z < 4700; z += cell) for (let a = 772; a < 1780; a += cell) for (const e of [-1, 1]) { const x = e * a + (Q() - .5) * 9, pz = z + (Q() - .5) * 9, pick = Q(), s = Q(), r = Q(), ax = Math.abs(x); if (pz > 4490 && ax < 1010) continue; const n = noise(x / 170 + 11, pz / 210) + .45 * noise(x / 58, pz / 64 + 3); let d = smooth(-.20, .22, n) * (1 - smooth(1480, 1760, ax + 90 * noise(pz / 80, 1))) * smooth(1500, 1950, pz + 120 * noise(x / 90, 7)) * (1 - smooth(4480, 4690, pz + 80 * noise(x / 70, 2))); if (pick > .80 * d) continue;
    const y0 = farH(x, pz), k = smooth(4, 60, -X0 - ax), y = k > 0 ? k * world.sample(x, pz, {}).h + (1 - k) * y0 : y0, gx = (farH(x + 12, pz) - farH(x - 12, pz)) / 24, gz = (farH(x, pz + 12) - farH(x, pz - 12)) / 24, g = Math.hypot(gx, gz); d = 1 - smooth(560, 1000, y + 110 * noise(x / 130, pz / 120 + 5)); d *= 1 - smooth(.8, 1.05, g); d *= 1 - .96 * smooth(.16, .34, noise(pz / 95 + 20, x / 900)) * smooth(.22, .42, g); if (pick < .80 * d) far.push({ x, z: pz, y, s: (.6 + .85 * s ** 1.2) * (1 - .35 * smooth(500, 950, y)), r: r * 6.28, wide: 1 }); }
  world.beyond = far; world.farH = farH; world.vmap = D;
}

// --- Lamps, lights and the things you can walk into
let LM; export const lamps = () => { if (LM) return LM; const out = [], ok = (x, z, gap) => onRoad(x, z) < -.4 && square(x, z) < 1 && wall(x, z) > 1.6 && !out.some(l => Math.hypot(l.x - x, l.z - z) < gap) && !HUNG.some(([a, b]) => Math.hypot(a - x, b - z) < 4);
  paths().forEach((p, n) => { for (let i = n ? 5 : 8, c = 0; i < p.length - 3; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i + 1], L = Math.hypot(bx - ax, bz - az), e = (n + c) & 1 ? 1 : -1, x = p[i][0] - (bz - az) / L * e * 1.75, z = p[i][1] + (bx - ax) / L * e * 1.75; if (z < 4150 || onPath(x, z) > -.6 || !ok(x, z, 15.5)) continue; out.push({ x, z, face: Math.atan2(p[i][0] - x, p[i][1] - z) }); c++; } });
  for (const [x, z, face] of [[20.4, 4251, 1.6], [55.6, 4268, -1.6], [-60, 4306.2, Math.PI], [-14, 4300.6, Math.PI], [84, 4294.3, -.4]]) out.push({ x, z, face }); return LM = out.map(l => ({ ...l, h: 3.4, r: 19, k: .30, lane: 1 })); };
// Strings of warm bulbs between the lodge, the old firs and two poles: [from, to], each x, z and height above the snow there
export const POLES = [[-15.5, 4183.5, 5], [-15.5, 4208.5, 5.2]];
export const strings = () => { const [a, b] = POLES, [t, u, v] = HUNG, W = [-8.6, 4223.6, 6.4], E = [16.6, 4223.6, 6.4]; return [[W, b], [b, [...t, 6]], [b, a], [a, [...u, 6]], [[...t, 6], [...u, 6]], [E, [...v, 6.2]]]; };
export const bulbs = world => { const gy = (x, z) => world.sample(x, z, {}).h; return strings().map(([a, b]) => { const y0 = gy(a[0], a[1]) + a[2], y1 = gy(b[0], b[1]) + b[2], L = Math.hypot(a[0] - b[0], a[1] - b[1]), n = Math.max(6, Math.round(L / .9)); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, y0 + (y1 - y0) * t - L * .20 * t * (1 - t), a[1] + (b[1] - a[1]) * t]; }); }); };
// Parked cars: x, z, which way they face, body, colour, and the bus
const PAINT = [0x8f2a24, 0x2c4f73, 0xb9bdbf, 0x23272b, 0x44604a, 0xd8d6cf, 0x6e7478, 0x9a6a2c];
export const cars = () => { const o = [], P = PARKING; for (const [z, f] of [[P.z - P.b + 2.9, 0], [P.z + P.b - 2.9, Math.PI]]) for (let i = 0; i < 6; i++) { const x = 32.4 + i * 3.4; if (f && Math.abs(x - 38) < 4.4 || !f && i === 1 || !f && i === 4) continue; const n = o.length; o.push({ x: x + .25 * Math.sin(n * 5.1), z: z + .3 * Math.sin(n * 3.7), yaw: f + .05 * Math.sin(n * 2.3), kind: [1, 0, 2, 0, 1, 0, 2][n % 7], col: PAINT[(n * 3 + 1) % 8], deep: .5 + .5 * Math.abs(Math.sin(n * 1.9)) }); } return o; };
export const benches = () => [0, 1, 2, 3, 4].map(i => { const a = i / 5 * 6.2832 + .35; return { x: SQUARE.x + Math.sin(a) * 3.3, z: SQUARE.z + Math.cos(a) * 3.3, yaw: a + Math.PI }; });
export const villageSolids = add => {
  for (const c of cars()) for (const o of [-1.35, 0, 1.35]) add(c.x + Math.sin(c.yaw) * o, c.z + Math.cos(c.yaw) * o, 1);
  add(SQUARE.x, SQUARE.z, 1); for (const b of benches()) for (const o of [-.6, 0, .6]) add(b.x + Math.cos(b.yaw) * o, b.z - Math.sin(b.yaw) * o, .24); for (const [x, z] of FLAGS) add(x, z, .12); for (const [x, z] of POLES) add(x, z, .14); for (const o of [-1.35, 0, 1.35]) add(MAP.x + o, MAP.z, .5);
  for (const w of woodpiles()) for (const o of [-.9, 0, .9]) add(w.x + Math.cos(w.yaw) * o, w.z - Math.sin(w.yaw) * o, .5);
};
// Firewood stacked against a side wall of each chalet
export const woodpiles = () => chalets().map((s, i) => { const e = i & 1 ? -1 : 1, [x, z] = spot(s, e * (s.w / 2 + .72), .4); return { x, z, yaw: s.rot + e * Math.PI / 2, rows: 4 + i % 3, i }; });
// Garden fences round the backs of the chalets, broken wherever something goes through
export const fences = () => chalets().map(s => { const a = s.w / 2 + 6.5, b = s.d / 2 + 7.5; return curveless([spot(s, -a, s.d / 2 + 2), spot(s, -a, -b), spot(s, a, -b), spot(s, a, s.d / 2 + 2)]); });
const curveless = p => { const o = []; for (let i = 0; i < p.length - 1; i++) { const [a, b] = p[i], [c, d] = p[i + 1], n = Math.round(Math.hypot(c - a, d - b) / 2.1); for (let k = 0; k < n; k++) o.push([a + (c - a) * k / n, b + (d - b) * k / n]); } o.push(p.at(-1)); return o; };
export const fenceable = (x, z) => onRoad(x, z) < -3.4 && onPath(x, z) < -.9 && wall(x, z) > 1;
