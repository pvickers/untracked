// Where the resort sits on the mountain. Pure numbers, shared by terrain, forest, crew and rendering.
import { lamps, villageSolids } from './village.js';
import { shelterSolids } from './backwoods.js';
import { postSolids } from './posts.js';
import { PISTES, pisteDist, clamp, rng, inGully, TOP_Z } from './mountain.js';
import { CABIN, DROPS, HELIPADS, secretSolids } from './secrets.js';
import { towAt, towSolids } from './tow.js';
import { parkAt, wayIn, wildAt, PARKS, lane, HALF } from './park.js';
// Lifts run bottom to top between the two runs, meeting at mid-mountain
export const LIFTS = [{ name: 'Summit', b: [-18, 2405], t: [-46, 2] }, { name: 'Valley', b: [70, 4072], t: [26, 2335] }];
// Level ground by the top lift, where the machines are parked
export const YARD = { x: 40, z: 56, r: 12 };
let S;
export function sites() {
  return S ??= [
    { kind: 'cafe', x: 74, z: 2205, rot: -Math.PI / 2 - .25, w: 15, d: 11, fl: 2, r: 17 },
    { kind: 'hut', x: PISTES[0](1180) + 41, z: 1180, rot: -Math.PI / 2, w: 9, d: 7.5, fl: 1, r: 12 },
    { kind: 'lodge', x: 4, z: 4232, rot: Math.PI, w: 26, d: 15, fl: 3, r: 23 },
    ...[[-58, 4205, 2.7], [-100, 4172, 2.3], [-128, 4238, 2.5], [66, 4212, 3.5], [108, 4168, 3.9], [138, 4232, 3.7], [-66, 4268, 3], [72, 4274, 3.3]].map(([x, z, rot], i) => ({ kind: 'chalet', x, z, rot, w: 9 + i % 3, d: 9 + (i * 2) % 3, fl: 2, r: 9 })),
  ];
}
export const pads = () => [...sites(), CABIN, YARD, ...DROPS, ...HELIPADS, ...LIFTS.flatMap(l => [l.b, l.t].map(([x, z]) => ({ x, z, r: 13 })))];
// Sun terraces you can walk on, in the building's own space: the floor runs from `front` to `end`
let D;
export const decks = () => D ??= sites().filter(s => s.kind !== 'chalet').map(s => { const hut = s.kind === 'hut', W = s.w + (hut ? 0 : 5), d = hut ? 5 : 8.5, z0 = s.d / 2 + 1.6, nx = Math.floor(W / 4.2), nz = Math.max(1, Math.floor(d / 3.6)), tables = []; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (Math.abs((i + .5) / nx - .5) * (W - 1) > 1.9) tables.push([(i + .5) / nx * (W - 1) - (W - 1) / 2, z0 + (j + .5) / nz * (d - .8) + .3]); return { x: s.x, z: s.z, rot: s.rot, W, front: s.d / 2, end: z0 + d, tables }; });
// Keep the forest and boulders off the lift lines and building plots
let ms;
export function cleared(x, z) {
  if (parkAt(x, z, 6) || wayIn(x, z) || wildAt(x, z) || inGully(x, z) || towAt(x, z, 4)) return true;
  for (const l of LIFTS) { const dx = l.t[0] - l.b[0], dz = l.t[1] - l.b[1], t = clamp(((x - l.b[0]) * dx + (z - l.b[1]) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(x - l.b[0] - dx * t, z - l.b[1] - dz * t) < 9) return true; }
  for (const p of pads()) if (Math.hypot(x - p.x, z - p.z) < p.r + 7) return true; for (const m of ms ??= masts()) if (Math.hypot(x - m.x, z - m.z) < 5) return true; return false;
}
export const SHEAVE = .62;   // from one tower wheel to the next
// Towers and rope for one lift: a closed loop of points a metre apart, up one side and down the other
export function buildLift(l, world) {
  const q = {}, gy = (x, z) => world.sample(x, z, q).h, dx = l.t[0] - l.b[0], dz = l.t[1] - l.b[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, at = s => [l.b[0] + ux * s, l.b[1] + uz * s];
  const n = [{ s: 0, st: 1, h: 3.55 }, { s: 26, h: 7.5 }], N = Math.round((L - 52) / 82);
  for (let i = 1; i < N; i++) for (const o of [0, 9, -9, 18, -18, 27, -27, 36, -36]) { const s = 26 + (L - 52) * i / N + o; if (pisteDist(...at(s)) > 22) { if (s - n.at(-1).s > 22 && s < L - 48) n.push({ s, h: 11 }); break; } }
  n.push({ s: L - 26, h: 7.5 }, { s: L, st: 1, h: 3.55 }); for (const t of n) { [t.x, t.z] = at(t.s); t.g = gy(t.x, t.z); }
  // The rope hangs between these: level through each station, over every tower, sagging in between
  const LV = 9, knots = [{ s: LV, t: n[0] }, ...n.slice(1, -1).map(t => ({ s: t.s, t })), { s: L - LV, t: n.at(-1) }], Y = k => k.t.g + k.t.h;
  const hang = s => { if (s <= LV) return Y(knots[0]); if (s >= L - LV) return Y(knots.at(-1)); let i = 0; while (i < knots.length - 2 && s > knots[i + 1].s) i++; const a = knots[i], b = knots[i + 1], w = b.s - a.s, t = (s - a.s) / w; return Y(a) + (Y(b) - Y(a)) * t - w * w / 7000 * 4 * t * (1 - t); };
  for (let k = 0; k < 14; k++) for (let i = 1; i < n.length - 2; i++) { let need = 0; for (let s = n[i].s; s < n[i + 1].s; s += 4) need = Math.max(need, 7 - (hang(s) - gy(...at(s)))); if (need > 0) { if (n[i].s > 30) n[i].h += need * .6; if (n[i + 1].s < L - 30) n[i + 1].h += need * .6; } }
  // At a tower it bends round the whole row of wheels, not over a point. More wheels where it bends more
  for (const k of knots) { const e = .02; k.m0 = (hang(k.s) - hang(k.s - e)) / e; k.m1 = (hang(k.s + e) - hang(k.s)) / e; k.t.st || (k.t.wheels = k.t.h > 12 || Math.abs(k.m1 - k.m0) > .28 ? 6 : 4, k.t.down = k.m1 > k.m0); k.W = k.t.st ? 1.8 : k.t.wheels * SHEAVE / 2 + .25; }
  const rope = s => { let y = hang(s); for (const k of knots) { const d = k.W - Math.abs(s - k.s); if (d > 0) y += (k.m1 - k.m0) / (4 * k.W) * d * d; } return y; };
  const G = 2.6, px = -uz, pz = ux, raw = [], put = (s, o) => { const [x, z] = at(s); raw.push([x + px * o, rope(clamp(s, 0, L)), z + pz * o]); }, S = []; for (let s = 0; s < L; s += knots.some(k => Math.abs(s - k.s) < k.W + 1) ? .4 : 2) S.push(s); S.push(L);
  for (const s of S) put(s, G); for (let a = 1; a < 12; a++) put(L + Math.sin(a / 12 * Math.PI) * G, Math.cos(a / 12 * Math.PI) * G); for (const s of S.reverse()) put(s, -G); for (let a = 1; a < 12; a++) put(-Math.sin(a / 12 * Math.PI) * G, -Math.cos(a / 12 * Math.PI) * G);
  const P = []; let left = 0; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); let t = left; for (; t < d; t += 1) P.push(a[0] + (b[0] - a[0]) * t / d, a[1] + (b[1] - a[1]) * t / d, a[2] + (b[2] - a[2]) * t / d); left = t - d; }
  return { ...l, L, ux, uz, px, pz, nodes: n, raw, path: new Float32Array(P), len: P.length / 3, G, rope, at };
}
// The race courses against the crew (race.js): which run, and where it starts and ends
export const COURSES = [
  { id: 'bowl', name: 'Bowl sprint', run: 0, z0: 160, z1: 835 },
  { id: 'larch', name: 'Larch mile', run: 0, z0: 1440, z1: 2370 },
  { id: 'skyline', name: 'Skyline dash', run: 1, z0: 2290, z1: 3390 },
];
// Where the arches stand: both ends of each course, just outside the groomed snow
export const arches = () => COURSES.flatMap(c => [c.z0, c.z1].map((z, end) => { const f = PISTES[c.run], yaw = Math.atan((f(z + 6) - f(z - 6)) / 12); return { c, end, x: f(z), z, yaw, half: hw(z) + 2.2 }; }));
// Floodlights along each park, on the side away from the run, and lamps by the buildings: x, z, height, how far they reach, strength
export const masts = () => [...PARKS.flatMap(p => { const n = Math.max(2, Math.round((p.len + 70) / 62)), out = []; for (let i = 0; i <= n; i++) { const z = p.z0 - 45 + (p.len + 95) * i / n, x = lane(p, z) + p.e * (HALF + 5.5); out.push({ x, z, h: 13, r: 74, k: 1, face: p.e > 0 ? -Math.PI / 2 : Math.PI / 2, park: 1 }); } return out; }),
  ...sites().map(s => ({ x: s.x + Math.cos(s.rot) * (s.w / 2 + 2.4) + Math.sin(s.rot) * (s.d / 2 + 1), z: s.z - Math.sin(s.rot) * (s.w / 2 + 2.4) + Math.cos(s.rot) * (s.d / 2 + 1), h: 5.5, r: 34, k: .42, face: s.rot })), ...lamps()];
// Torches down both edges of Larch run, top to bottom
export const torches = () => { const out = [], f = PISTES[0]; for (let z = TOP_Z + 30, i = 0; z < 4130; z += 13, i++) { const sl = (f(z + 4) - f(z - 4)) / 8, e = i & 1 ? 1 : -1; out.push({ x: f(z) + e * (hw(z) + .9) * Math.hypot(1, sl), z }); } return out; };
// Everything solid, as circles the physics already understands
export function solids(lifts, world) {
  const out = [], add = (x, z, rad) => out.push({ x, z, y: world.sample(x, z, {}).h, s: 9, rad, r: 0 });
  for (const l of lifts) for (const t of l.nodes) { if (!t.st) add(t.x, t.z, .7); else for (const o of [-4, 0, 4]) add(t.x + l.ux * o * .8, t.z + l.uz * o * .8, 1.1); if (t.st) for (const o of [-.7, .7]) add(t.x + l.px * 7.9 + l.ux * o, t.z + l.pz * 7.9 + l.uz * o, 1.35); }
  for (const s of sites()) { const c = Math.cos(s.rot), n = Math.sin(s.rot), w = s.w / 2 - .6, d = s.d / 2 - .6, p = (x, z) => { add(s.x + x * c + z * n, s.z - x * n + z * c, 1.1); out.at(-1).bld = true; }; for (let x = -w; x <= w + .01; x += 2 * w / Math.ceil(w)) { p(x, -d); p(x, d); } for (let z = -d; z <= d + .01; z += 2 * d / Math.ceil(d)) { p(-w, z); p(w, z); } const D = decks().find(q => q.x === s.x && q.z === s.z); if (D) for (let x = -D.W / 2 + .6; x <= D.W / 2; x += 2) for (let z = D.front + 1.5; z < D.end; z += 2.2) p(x, z); }
  for (const a of arches()) for (const e of [-1, 1]) add(a.x + Math.cos(a.yaw) * a.half * e, a.z - Math.sin(a.yaw) * a.half * e, .3);
  for (const m of masts()) add(m.x, m.z, m.lane ? .1 : .35); villageSolids(add); shelterSolids(add); postSolids(add); towSolids(world.tows, add);
  secretSolids((x, z, rad) => { add(x, z, rad); out.at(-1).bld = true; }, (x, z, rad) => { add(x, z, rad); return out.at(-1); }); return out;
}

// People sharing the groomed runs. They follow simple linked turns, give way when you come up behind, and are replaced out of sight.
const JACK = [0xb8382f, 0x2f6fae, 0xe07b39, 0x3a8f6d, 0xd9c14a, 0x8a4f9e, 0xe8e4da, 0x2a2f36, 0x4fa7b8, 0xc75b7a, 0x5d6b3a], PANT = [0x22262b, 0x3a3f45, 0x1f2f44, 0x6d5c45, 0x15171a, 0x54606a, 0x8b2f2a], HEAD = [0x1b1d20, 0xe6e6e2, 0x3a4048, 0x2f6fae, 0xb8382f];
export const dress = R => [JACK, PANT, HEAD].map(a => a[R() * a.length | 0]);
const hw = z => 14 + 3 * Math.sin(z / 210);
export class Traffic {
  constructor(world, n = 26) { this.w = world; this.R = rng(31); this.q = {}; this.p = [];
    for (let i = 0; i < n; i++) { const p = { c: dress(this.R), board: this.R() < .4, size: .93 + .12 * this.R() }; this.place(p, TOP_Z + 45 + this.R() * 560); this.p.push(p); }
    // Ski school: an instructor with five small followers on the gentle lower slope
    for (let i = 0; i < 6; i++) this.p.push({ school: i, c: i ? [0xe3b52a, PANT[i % 5], HEAD[i % 5]] : [0xb8382f, 0x15171a, 0xb8382f], board: false, size: i ? .68 + .05 * (i % 3) : 1, run: 0, z: 3560 - i * 4.2, off: 0, off0: 0, A: 7.5, k: 6.283 / 46, ph: 0, v0: 3.4, v: 3.4, stun: 0 });
    this.p.forEach(p => this.move(p, 0)); }
  place(p, z) { const R = this.R; p.z = z; p.run = R() < .5 ? 0 : 1; p.v0 = 5 + 7.5 * R(); p.v = p.v0; p.A = 2.2 + 5 * R(); p.off0 = p.off = (R() * 2 - 1) * Math.max(0, hw(z) - 2 - p.A); p.k = 6.283 / (26 + p.v0 * 4.2 + 14 * R()); p.ph = R() * 6.28; p.stun = 0; }
  move(p, dt) { const f = PISTES[p.run], z = p.z, dl = (f(z + 1.5) - f(z - 1.5)) / 3, t = z * p.k + p.ph, sl = dl + p.A * p.k * Math.cos(t); p.heading = Math.atan(sl); p.vx = p.v * Math.sin(p.heading); p.vz = p.v * Math.cos(p.heading); p.z += p.vz * dt; p.x = f(p.z) + p.off + p.A * Math.sin(p.z * p.k + p.ph); const kap = -p.A * p.k * p.k * Math.sin(t) / (1 + sl * sl) ** 1.5; p.lean = clamp(-Math.atan(p.v * p.v * kap / 9.81) * 1.25, -.9, .9); }
  // Where each one is drawn: between the last two steps, like everyone else, or they lurch along whenever steps and frames fall out of time.
  // Close by, a ski lies on what's under its whole length instead of tipping with each bump beneath the boots
  drawn(a, dt, eye) { const q = this.q, W = this.w, k = 1 - Math.exp(-dt * 16);
    for (const p of this.p) { const o = p.o ??= [0, 0, 0], new_ = p.gz === undefined || Math.abs(p.z - o[2]) > 6; if (p.pz === undefined || Math.abs(p.z - p.pz) > 3) { p.px = p.x; p.pz = p.z; p.ph0 = p.heading; }
      const x = p.px + (p.x - p.px) * a, z = p.pz + (p.z - p.pz) * a, h = p.ph0 + (p.heading - p.ph0) * a, s = Math.sin(h), c = Math.cos(h); W.sample(x, z, q); let y = q.h, gx = q.hx, gz = q.hz;
      if (Math.abs(z - eye.z) < 60) { const r = .62 * p.size; W.sample(x + s * r, z + c * r, q); const hf = q.h, ax = q.hx, az = q.hz; W.sample(x - s * r, z - c * r, q); const along = (hf - q.h) / (2 * r), side = ((gx + ax + q.hx) * c - (gz + az + q.hz) * s) / 3; y = Math.max(y, (hf + q.h) / 2); gx = along * s + side * c; gz = along * c - side * s; }
      p.gx = new_ ? gx : p.gx + (gx - p.gx) * k; p.gz = new_ ? gz : p.gz + (gz - p.gz) * k; o[0] = x; o[1] = y; o[2] = z; p.h = h; } }
  update(dt, pl, onHit, machines = []) {
    const up = pl.sled && Math.cos(pl.heading) < 0;   // riding up towards them: they see you from further off
    for (const p of this.p) { p.px = p.x; p.pz = p.z; p.ph0 = p.heading;
      if (p.school === undefined) { if (up ? p.z < pl.z - 800 : p.z < pl.z - 130) { const z = pl.z + 400 + this.R() * 240; if (z < 4040) this.place(p, z); } else if (up && p.z > pl.z + 200) { const z = pl.z - 420 - this.R() * 340; if (z > TOP_Z + 45) this.place(p, z); } else if (p.z > pl.z + 680 && pl.z > TOP_Z + 160) this.place(p, pl.z - (pl.sled ? 420 : 100)); }
      else if (p.z > 4010) p.z -= 460 * (Math.hypot(pl.x - p.x, pl.z - p.z) > 300 ? 1 : 0);
      const dx = p.x - pl.x, dz = p.z - pl.z, close = up ? dz < 2 && dz > -85 && Math.abs(dx) < 5.5 : dz > -2 && dz < 28 && Math.abs(dx) < 4; const lim = Math.max(0, hw(p.z) - 1.5 - p.A), side = close ? (Math.abs(p.off) < lim - .5 ? Math.sign(dx || 1) : -Math.sign(p.off)) : 0;
      p.off += (p.by ? .3 : 1) * clamp((close ? p.off0 + side * 4.5 : p.off0) - p.off, up ? -4 : -2.2, up ? 4 : 2.2) * dt; p.stun = Math.max(0, p.stun - dt);
      // Round a groomer or a parked snowmobile, and never through one
      let held = 1; for (const m of machines) { const x = m.x, z = m.z, w = m.K.wide + 1.1, ax = p.x - x, az = z - p.z; if (az < -6 || az > 48) { if (p.by === m) p.by = null; continue; }
        // Pick the side with more room and stay on it until past
        const wide = w + (az > 14 ? p.A + 1 : .8); if (p.by !== m) { if (Math.abs(ax) > wide) continue; p.by = m; const c = x - PISTES[p.run](z); p.way = Math.abs(c) < 4 ? Math.sign(ax) || 1 : -Math.sign(c); } const e = p.way; p.off += e * clamp(wide - ax * e, 0, 1.6) * (m.K.cat ? 3.6 : 2.4) * dt; if (m.K.cat && az < 11 && az > 0 && ax * e < w) held = 0; }
      const go = p.stun > 0 || p.z > 4125 ? 0 : held ? p.v0 : 1.2; p.v += clamp(go - p.v, -7, 1.6) * dt; if (p.z > 4040 && p.school === undefined) p.v = Math.max(0, p.v - 2 * dt);
      this.move(p, dt); if (pl.sled?.K.cat) continue; const d = Math.hypot(dx, dz); if (d < .85 && Math.abs(pl.y - this.w.sample(p.x, p.z, this.q).h) < 1.8 && !p.stun) { p.stun = 2.5; const rel = Math.hypot(pl.vx - p.vx, pl.vz - p.vz); onHit(rel, p); }
    }
  }
}

// Buildings, terraces, steps and ski racks as boxes, in each building's own space. What you hit on a board or a machine
let B;
// The hidden cabin, as a building
export const LODGING = { kind: 'home', x: CABIN.x, z: CABIN.z, rot: CABIN.yaw, w: CABIN.w, d: CABIN.d, fl: 1 };
export const blocks = () => B ??= [...sites(), LODGING].map(s => { const D = decks().find(q => q.x === s.x && q.z === s.z), hw = s.w / 2 + .15, hd = s.d / 2 + .15, list = [{ u: 0, w: 0, a: hw, b: hd, top: .5 + s.fl * 2.9 + s.w * .21 }]; if (D) { list.push({ u: 0, w: (hd + D.end) / 2, a: D.W / 2 + .05, b: (D.end - hd) / 2 + .05, top: 2.4, deck: true }, { u: 0, w: D.end + .5, a: 1.5, b: .6, top: .35, deck: true }); for (const e of [-1, 1]) list.push({ u: e * (D.W / 2 - 1.5), w: D.end + 2.80, a: 1.60, b: .34, top: 1.2, rack: true }); } else list.push({ u: 0, w: hd + .75, a: 1.2, b: .8, top: .35 }); return { s, c: Math.cos(s.rot), n: Math.sin(s.rot), list }; }).concat(parkedCat());
// The groomer under the gap jump
const parkedCat = () => { const p = PARKS.find(p => p.pipe), r = p.rows.find(r => r.jump?.[3]), z0 = p.z0 + r.d, rot = Math.atan((lane(p, z0 + 8) - lane(p, z0 - 8)) / 16), s = { x: lane(p, z0) + Math.sin(rot) * 5.6, z: z0 + Math.cos(rot) * 5.6, rot }; return [{ s, c: Math.cos(rot), n: Math.sin(rot), list: [{ u: -.4, w: 0, a: 3.4, b: 2.2, top: 3.0, cat: true }] }]; };
// Push r out of anything solid. `reach(nx, nz)` is how far it sticks out towards the wall; `hit(nx, nz, box)` is told which way the wall faces
export function bump(world, r, dt, reach, hit, skip) {
  for (const o of blocks()) { const { s, c, n } = o, dx = r.x - s.x, dz = r.z - s.z; if (Math.abs(dx) > 34 || Math.abs(dz) > 34) continue; o.y ??= world.sample(s.x, s.z, {}).h;
    for (const b of o.list) { if (skip?.(b) || r.y > o.y + b.top) continue; const X = r.x - s.x, Z = r.z - s.z, u = X * c - Z * n - b.u, w = X * n + Z * c - b.w, pu = Math.abs(u) - b.a, pw = Math.abs(w) - b.b; if (pu > 4 || pw > 4) continue;
      let du = Math.max(pu, 0), dw = Math.max(pw, 0), d = Math.hypot(du, dw); if (d > 0) { du /= d; dw /= d; } else if (pu > pw) { d = pu; du = 1; } else { d = pw; dw = 1; } du *= Math.sign(u) || 1; dw *= Math.sign(w) || 1;
      const nx = du * c + dw * n, nz = -du * n + dw * c, m = reach(nx, nz), deep = m - d; if (deep <= 0) continue; const go = Math.min(deep, (Math.hypot(r.vx, r.vz) * 1.1 + 2) * dt);   // as fast as it came in and no faster, so nothing jumps
      r.x += nx * go; r.z += nz * go; hit?.(nx, nz, b); } }
}
export const inBuilding = (x, z, pad = 0, not) => blocks().some(({ s, c, n, list }) => { const X = x - s.x, Z = z - s.z; if (Math.abs(X) > 34 || Math.abs(Z) > 34) return false; const u = X * c - Z * n, w = X * n + Z * c; return list.some(b => !not?.(b, s) && Math.abs(u - b.u) < b.a + pad && Math.abs(w - b.w) < b.b + pad); });
