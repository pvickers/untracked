// The quiet side of the mountain: a road up through the trees to a turning circle, and one run of its own from there back to the valley.
// Also where the shuttle bus stops, at both ends, and the way it drives. Numbers only: backview.js draws the place, shuttle.js drives the bus.
import { X0, Z0, CELL, smooth, clamp, rng, noise } from './mountain.js';
import { roads } from './village.js';
export const TURN = { x: -634, z: 2536, r: 9 }, HUT = { x: -615.5, z: 2531, yaw: -1.45 }, GATE = { x: -609, z: 2555 }, WOODS = { name: 'Backwoods', z0: 2540, z1: 3790 };
const LINE = [[2505, -608], [2554, -609], [2700, -625], [2850, -572], [3000, -598], [3150, -530], [3300, -500], [3400, -470], [3490, -425], [3570, -330], [3650, -225], [3730, -110], [3800, -20], [3900, 5]];
// Where the run goes: x for each z
export const woods = z => { let i = 0; while (i < LINE.length - 2 && z > LINE[i + 1][0]) i++; const p = k => LINE[clamp(k, 0, LINE.length - 1)], [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)], h = c[0] - b[0], t = clamp((z - b[0]) / h, 0, 1), m0 = (c[1] - a[1]) / (c[0] - a[0]) * h, m1 = (d[1] - b[1]) / (d[0] - b[0]) * h; return b[1] * (2 * t ** 3 - 3 * t * t + 1) + m0 * (t ** 3 - 2 * t * t + t) + c[1] * (3 * t * t - 2 * t ** 3) + m1 * (t ** 3 - t * t); };
const lean = z => (woods(z + 3) - woods(z - 3)) / 6;
// Metres from the middle of the run, sideways
export const woodsDist = (x, z) => z < 2505 || z > WOODS.z1 + 40 ? 1e3 : Math.abs(x - woods(z)) / Math.hypot(1, lean(z));
export const onWoods = (x, z) => z > WOODS.z0 && z < WOODS.z1 - 20 && woodsDist(x, z) < 26;
const HALF = z => 4.6 + 1.3 * noise(z / 60, 7.7) + 2.5 * smooth(3560, 3760, z);

// --- The way the bus goes. Round the circle clockwise, keeping left
const turn = f => [TURN.x + TURN.r * Math.sin(f), TURN.z - TURN.r * Math.cos(f)], ROAD = [[-812, 2726], [-770, 2689], [-730, 2654], [-690, 2618], [-664, 2585]];
const smoothed = p => { let o = p; for (let k = 0; k < 3; k++) { const n = [o[0]]; for (let i = 0; i < o.length - 1; i++) { const a = o[i], b = o[i + 1]; n.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } n.push(o.at(-1)); o = n; } return o; };
class Way {
  constructor(p) { this.p = p; this.s = [0]; for (let i = 1; i < p.length; i++) this.s.push(this.s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.L = this.s.at(-1); }
  at(s) { s = clamp(s, 0, this.L); let a = 0, b = this.s.length - 1; while (b - a > 1) { const m = a + b >> 1; if (this.s[m] <= s) a = m; else b = m; } const t = (s - this.s[a]) / (this.s[b] - this.s[a] || 1), p = this.p[a], q = this.p[b]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
  near(x, z) { let d = 1e9, s = 0; for (let i = 0; i < this.p.length - 1; i++) { const [ax, az] = this.p[i], [bx, bz] = this.p[i + 1], X = bx - ax, Z = bz - az, t = clamp(((x - ax) * X + (z - az) * Z) / (X * X + Z * Z || 1), 0, 1), e = Math.hypot(x - ax - X * t, z - az - Z * t); if (e < d) { d = e; s = this.s[i] + (this.s[i + 1] - this.s[i]) * t; } } return [d, s]; }
}
const F0 = 224 * Math.PI / 180; let W; export const ways = () => { if (W) return W;
  const loop = []; for (let a = 58; a <= 302; a += 12) loop.push(turn(F0 + a * Math.PI / 180)); const home = new Way(smoothed([...ROAD, ...loop, ...[...ROAD].reverse()]));
  const main = roads()[0].p.filter(([x, z]) => z < 4470 && x < 200), left = main.map(([x, z], i) => { const a = main[Math.max(0, i - 1)], b = main[Math.min(main.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x + (b[1] - a[1]) / l * .95, z - (b[0] - a[0]) / l * .95]; }), town = new Way(left);
  // Each: the way, where it stops, where you first see it coming, and where it's gone from sight
  const top = home.near(...turn(100 * Math.PI / 180))[1], stop = town.near(12, 4292)[1]; return W = { lodge: { way: town, stop, from: town.near(-108, 4303)[1], to: town.near(118, 4336)[1] }, woods: { way: home, stop: top, from: top - 178, to: top + 158 } }; };
export const HALT = { x: 12, z: 4284.6, yaw: 0 };   // the shelter by the lodge road
// Trees and rocks keep off the run, the road and the turning circle; three old spruces stand in the middle of it
let RW; const road = () => RW ??= new Way(smoothed([...ROAD, [TURN.x - 6, TURN.z + 6]]));
const roadDist = (x, z) => x > -600 || z < 2490 || z > 2745 ? [1e3, 0] : road().near(x, z);
export const backClear = (x, z) => { if (x > 60 || z < 2480 || z > 3840) return false; return Math.hypot(x - TURN.x, z - TURN.z) < TURN.r + 7.5 || Math.hypot(x - HUT.x, z - HUT.z) < 8 || roadDist(x, z)[0] < 5.5 || woodsDist(x, z) < HALF(z) + 2.2 && z > 2532; };
export const islandTrees = world => { const R = rng(61); return [[-.6, -1.4, 1.15], [1.7, 1.2, .95], [-1.9, 1.6, .8]].map(([a, b, s]) => { const x = TURN.x + a, z = TURN.z + b; return { x, z, y: world.sample(x, z, {}).h, s, r: R() * 6.28, rad: .38 }; }); };

export function shapeBack(H, surf) {
  const h = (x, z) => { const gx = clamp((x - X0) / CELL, 0, 799), gz = (z - Z0) / CELL, i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, k = j * 801 + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + 801] * (1 - u) + H[k + 802] * u) * v; };
  const flat = (f, n, step, R) => { const raw = Array.from({ length: n + 1 }, (_, i) => f(i * step)); return raw.map((_, i) => { let t = 0, w = 0; for (let k = -R; k <= R; k++) { const q = raw[i + k]; if (q === undefined || raw[i - k] === undefined) continue; const g = R + 1 - Math.abs(k); t += q * g; w += g; } return t / w; }); }, read = (l, step, s) => { const u = clamp(s / step, 0, l.length - 1.001), i = u | 0; return l[i] + (l[i + 1] - l[i]) * (u - i); };
  const z0 = 2505, z1 = 3850, P = flat(s => h(woods(z0 + s), z0 + s), (z1 - z0) / 4, 4, 13), Q = flat(i => P[Math.round(i)], P.length - 1, 1, 34), rd = road(), Y = flat(s => h(...rd.at(s)), Math.ceil(rd.L / 4), 4, 14), pad = h(TURN.x, TURN.z) * .2 + read(Y, 4, rd.L) * .8, old = H.slice(0);
  const cells = (x0, x1, a, b, f) => { for (let j = Math.ceil((a - Z0) / CELL); j <= (b - Z0) / CELL; j++) for (let i = Math.max(1, Math.ceil((x0 - X0) / CELL)); i <= (x1 - X0) / CELL; i++) f(X0 + i * CELL, Z0 + j * CELL, j * 801 + i); };
  const on2 = z => .9 * smooth(3440, 3540, z) * (1 - smooth(3740, 3800, z));   // no long flat before it joins Skyline
  // The run: one easy sweep, rolling a little, with the bank cut back on the uphill side
  cells(-700, 60, 2532, WOODS.z1 + 30, (x, z, k) => { const n = lean(z), d = woodsDist(x, z); if (d > 26) return; const f = z + n * (x - woods(z)) / (1 + n * n), on = smooth(2534, 2572, z) * (1 - smooth(3740, WOODS.z1 + 24, z)), w = HALF(z), k0 = (1 - smooth(w + .5, w + 19, d)) * on;
    H[k] += (read(P, 4, f - z0) * (1 - on2(f)) + read(Q, 4, f - z0) * on2(f) + .55 * Math.sin(f / 17) * Math.sin(f / 61 + 1) - H[k]) * k0; const g = 255 * (1 - smooth(w - .8, w + 1.2, d)) * on; if (g > surf[k * 4]) { surf[k * 4] = g; surf[k * 4 + 1] *= 1 - g / 255; } if (d < w + 2) surf[k * 4 + 2] = 0; });
  // The road, ploughed, with what the plough threw up along both sides, and the circle at the end of it
  cells(X0 + 2, -590, 2494, 2750, (x, z, k) => { const c = Math.hypot(x - TURN.x, z - TURN.z), [d, s] = roadDist(x, z), a = 1 - smooth(4, 19, d), b = 1 - smooth(13.5, 31, c), hut = 1 - smooth(4, 15, Math.hypot(x - HUT.x, z - HUT.z)), e = Math.max(b, hut); if (Math.max(a, e) <= 0) return;
    let y = H[k]; y += (read(Y, 4, s) - y) * a; y += (pad - y) * e; const lane = Math.min(c < TURN.r + 9 ? Math.abs(c - TURN.r) : 99, c < TURN.r ? 99 : d), out = Math.max(0, lane - 3); y += .8 * (.7 + .5 * noise(x / 5, z / 5)) * Math.exp(-(((out - 1.7) / 1.0) ** 2)) * (1 - smooth(9, 12, Math.hypot(x - GATE.x, z - GATE.z))) * (1 - smooth(5, 8, Math.hypot(x - HUT.x, z - HUT.z))) * smooth(0, 2, x + 798); if (c < 6) y += .5 * smooth(6, 2, c);
    H[k] = y; const g = 255 * (1 - smooth(2.7, 3.7, lane)); if (g > surf[k * 4]) surf[k * 4] = g; if (lane < 5) surf[k * 4 + 1] = surf[k * 4 + 2] = 0; });
}
export const shelterSolids = add => { for (const s of [HALT, HUT]) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); for (const [u, w] of [[-1.65, -.5], [-1.65, .3], [1.65, -.5], [1.65, .3], [-.85, -.7], [0, -.7], [.85, -.7]]) add(s.x + c * u + n * w, s.z - n * u + c * w, .32); } for (const e of [5.6, 7.6]) add(GATE.x + e, GATE.z + 2, .14); };
