// T-bars beside the parks: where they run, one timetable for the bars, the people on them and you. No drawing here (towview.js).
import { clamp, smooth, rng, X0, Z0, CELL, NX, PISTES } from './mountain.js';
import { PARKS, lane, HALF, wildSide } from './park.js';
import { dress } from './layout.js';
import { floorAt } from './walk.js';
import { wrap } from './physics.js';
// The numbers to tune. Real T-bars run at 2.5 to 3 m/s
export const TOW = { v: 2.8, gap: 14, load: 6, lag: 4.2, off: 12, fast: 3.4, G: 1.5, wheel: 4.4, skate: 2.6 };
// Bottom and top of each, on the far side of the park from the run and clear of its floodlights. In the order of PARKS
export const TOWS = [
  { b: [158, 3292], t: [193, 2821] }, { b: [-47, 3282], t: [-167, 2796] }, { b: [185, 1042], t: [247, 861] }, { b: [-84, 977], t: [-95, 666] },
  { b: [142, 717], t: [52, 436] }, { b: [-54, 1452], t: [-72, 1046] }, { b: [252, 2657], t: [199, 2376] }, { b: [-138, 3517], t: [-222, 3136] }, { b: [196, 1822], t: [128, 1326] },
];
// [out from the cable towards the park, up along it]
let made; const frame = (l, i) => { const L = Math.hypot(l.t[0] - l.b[0], l.t[1] - l.b[1]), ux = (l.t[0] - l.b[0]) / L, uz = (l.t[1] - l.b[1]) / L, s = Math.sign(-uz * -PARKS[i].e) || 1; return { L, ux, uz, px: -uz * s, pz: ux * s }; }, frames = () => made ??= TOWS.map(frame);
const local = (l, f, x, z) => { const dx = x - l.b[0], dz = z - l.b[1]; return [dx * f.px + dz * f.pz, dx * f.ux + dz * f.uz]; };
// On a T-bar's track, or within m of it
export const towAt = (x, z, m = 0) => TOWS.some((l, i) => { if (z < l.t[1] - 30 || z > l.b[1] + 30) return false; const f = frames()[i], [o, s] = local(l, f, x, z), e = clamp(1 - Math.min(s, f.L - s) / 20, 0, 1); return s > -14 && s < f.L + 12 && Math.abs(o) < 4.5 + 5 * e + m; });
// A smooth groomed track up the hill, level from side to side, with flat ground to get on and off
export function shapeTows(H, surf, halfW, pisteDist) {
  const h = (x, z) => { const gx = (x - X0) / CELL, gz = (z - Z0) / CELL, i = gx | 0, j = gz | 0, u = gx - i, v = gz - j, k = j * NX + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + NX] * (1 - u) + H[k + NX + 1] * u) * v; };
  TOWS.forEach((l, i) => {
    const f = frames()[i], { L } = f, p = PARKS[i], A = 40, N = 13, n = Math.ceil((L + 2 * A) / 2), raw = [], y = []; for (let k = -N; k <= n + N; k++) { const s = k * 2 - A; const g = o => h(l.b[0] + f.ux * s + f.px * o, l.b[1] + f.uz * s + f.pz * o); const e = 4 * clamp(1 - (Math.min(s, L - s) - 14) / 16, 0, 1); raw.push((g(0) + g(3) + g(7) + e * g(15)) / (3 + e)); }
    for (let k = 0; k <= n; k++) { let a = 0, w = 0; for (let q = -N; q <= N; q++) { const g = N + 1 - Math.abs(q); a += raw[k + N + q] * g; w += g; } y.push(a / w); }
    const at = s => { const u = clamp((s + A) / 2, 0, n - .001), k = u | 0; return y[k] + (y[k + 1] - y[k]) * (u - k); }, SLOPE = .17, foot = s => at(2) + SLOPE * (s - 2), head = s => at(L - 5) + SLOPE * (s - L + 5), a0 = 14, b0 = L - 15, n1 = Math.ceil(b0 - a0), want = []; for (let k = 0; k <= n1; k++) { const s = a0 + (b0 - a0) * k / n1, a = 1 - smooth(a0, 44, s), b = 1 - smooth(15, 46, L - s), q = at(s); want.push(q + (foot(s) - q) * a + (head(s) - q) * b); }
    // Nowhere steeper than people can be towed: spread the steep bits out along the track
    const max = Math.max(.6, (head(b0) - foot(a0)) / (b0 - a0) + .1) * (b0 - a0) / n1; for (let r = 0; r < 700; r++) for (let k = 0; k < n1; k++) { const over = want[k + 1] - want[k] - max; if (over > 0) { const lo = k > 0, hi = k + 1 < n1; want[k] += lo ? over / (hi ? 2 : 1) : 0; want[k + 1] -= hi ? over / (lo ? 2 : 1) : 0; } }
    const soft = want.map((_, k) => { let t = 0, w = 0; for (let d = -5; d <= 5; d++) { const g = 6 - Math.abs(d), c = k + d; t += g * (c < 0 ? foot(a0 + c * (b0 - a0) / n1) : c > n1 ? head(a0 + c * (b0 - a0) / n1) : want[c]); w += g; } return t / w; }), line = s => { const u = clamp((s - a0) / (b0 - a0), 0, .99999) * n1, k = u | 0; return s < a0 ? foot(s) : s > b0 ? head(s) : soft[k] + (soft[k + 1] - soft[k]) * (u - k); };
    const [xa, xb] = [Math.min(l.b[0], l.t[0]) - 38, Math.max(l.b[0], l.t[0]) + 38];
    for (let j = Math.ceil((l.t[1] - 42 - Z0) / CELL); j <= (l.b[1] + 42 - Z0) / CELL; j++) { const z = Z0 + j * CELL, c = lane(p, z); for (let q = Math.ceil((xa - X0) / CELL); q <= (xb - X0) / CELL; q++) {
      const x = X0 + q * CELL, [o, s] = local(l, f, x, z), a = Math.abs(o), e = clamp(1 - (Math.min(s, L - s) - 14) / 16, 0, 1); if (s < -36 || s > L + 36 || a > 32) continue;
      const wide = 3.6 + 6.4 * e, ends = smooth(-34, -10, s) * (1 - smooth(L + 9, L + 34, s)), keep = smooth(1, 9, pisteDist(x, z) - halfW(z)) * smooth(HALF + 1, HALF + 7, Math.abs(x - c)) * smooth(8, 16, wildSide(x, z)), k = j * NX + q;
      const w = (1 - smooth(wide, wide + (o < 0 ? 20 : 12 + 6 * e), a)) * ends * keep; if (w > 0) H[k] += (line(s) - H[k]) * w;
      const g = (1 - smooth(3.4 + 5 * e, 5 + 6 * e, a)) * smooth(-14, -10, s) * (1 - smooth(L + 8, L + 12, s)) * keep * 255; if (g > surf[k * 4]) { surf[k * 4] = g; surf[k * 4 + 1] *= 1 - g / 255; } } }
  });
}
// Towers and cable for one T-bar
export function buildTow(l, i, world) {
  const q = {}, f = frames()[i], { L, ux, uz, px, pz } = f, at = (s, o = 0) => [l.b[0] + ux * s + px * o, l.b[1] + uz * s + pz * o], gy = (s, o = 0) => world.sample(...at(s, o), q).h, G = TOW.G, N = Math.round((L - 34) / 38);
  const n = [{ s: 0, st: 1, h: TOW.wheel }]; for (let k = 0; k <= N; k++) n.push({ s: 17 + (L - 34) * k / N, h: 5.5 }); n.push({ s: L, st: 1, h: TOW.wheel }); for (const t of n) { [t.x, t.z] = at(t.s); t.g = gy(t.s); }
  const Y = t => t.g + t.h, hang = s => { let k = 0; while (k < n.length - 2 && s > n[k + 1].s) k++; const a = n[k], b = n[k + 1], w = b.s - a.s, t = (s - a.s) / w; return Y(a) + (Y(b) - Y(a)) * t - w * w / 5600 * 4 * t * (1 - t); };
  // High enough everywhere for an empty bar to swing over your head
  for (let r = 0; r < 12; r++) for (let k = 1; k < n.length - 2; k++) { let need = 0; for (let s = n[k].s; s < n[k + 1].s; s += 3) need = Math.max(need, 4.5 - (hang(s) - gy(s, G))); if (need > 0) { n[k].h += need * .6; n[k + 1].h += need * .6; } }
  for (const t of n) { const e = .02; t.m0 = t.st && !t.s ? 0 : (hang(t.s) - hang(t.s - e)) / e; t.m1 = t.st && t.s ? 0 : (hang(t.s + e) - hang(t.s)) / e; t.down = t.m1 > t.m0; t.W = t.st ? .01 : .55; }
  const rope = s => { s = clamp(s, 0, L); let y = hang(s); for (const t of n) { const d = t.W - Math.abs(s - t.s); if (d > 0) y += (t.m1 - t.m0) / (4 * t.W) * d * d; } return y; };
  const raw = [], put = (s, o) => { const [x, z] = at(s, o); raw.push([x, rope(s), z]); }, S = []; for (let s = 0; s < L; s += n.some(t => !t.st && Math.abs(s - t.s) < t.W + .6) ? .3 : 2.4) S.push(s); S.push(L);
  for (const s of S) put(s, G); for (let a = 1; a < 10; a++) put(L + Math.sin(a / 10 * Math.PI) * G, Math.cos(a / 10 * Math.PI) * G); for (const s of S.reverse()) put(s, -G); for (let a = 1; a < 10; a++) put(-Math.sin(a / 10 * Math.PI) * G, -Math.cos(a / 10 * Math.PI) * G);
  return { ...l, ...f, i, name: PARKS[i].name, e: PARKS[i].e, nodes: n, rope, raw, at, G, y0: n[0].g, y1: n.at(-1).g };
}
// Towers, posts and the operators' huts, for the physics
export function towSolids(tows, add) { for (const l of tows) { for (const t of l.nodes) add(t.x, t.z, t.st ? .55 : .3); for (const a of [-.7, .7]) for (const b of [-.7, .7]) add(...l.at(HUT[1] + a, HUT[0] + b), .8); add(...l.at(-4.2), .25); add(...l.at(l.L + 4.2), .25); } }
export const HUT = [-6.2, 3.5], HOLD = [TOW.G + 2.3, 3.2];
const ease = t => t * t * (3 - 2 * t), TR = 2 * (TOW.lag - 1) / TOW.v;   // seconds it takes the bar to bring you up to speed

export class Tows {
  constructor(world) {
    this.w = world; this.t = this.was = this.now = 4000; this.rate = 1;
    this.list = world.tows.map((l, id) => { const C = 2 * l.L + 2 * Math.PI * l.G, n = Math.round(C / TOW.gap), rel = l.L - TOW.off; return { l, id, C, n, H: C / n / TOW.v, rel, T: (rel - TOW.load) / TOW.v + TR / 2, up: Math.atan2(l.ux, l.uz), groups: new Map() }; });
  }
  tick(dt, r) { const want = r?.lift?.tow ? r.lift.want : 1; this.rate += (want - this.rate) * (1 - Math.exp(-dt * 3)); this.was = this.t; this.t += dt * this.rate; }
  blend(a) { this.now = this.was + (this.t - this.was) * a; }
  // Bar e reaches the loading line at e × H. `q` is the seconds since. How far up the track its riders have come
  since(L, e, t) { return t - e * L.H; }
  along(q) { if (q <= 0) return TOW.load; if (q < TR) { const k = q / TR; return TOW.load + TOW.v * TR * (k * k * k - k * k * k * k / 2); } return TOW.load + TOW.v * (q - TR / 2); }
  // Its grip on the cable
  grip(L, q, o) { const { l } = L, G = l.G, arc = Math.PI * G; let u = (TOW.load + 1 + TOW.v * q) % L.C, s, w; if (u < 0) u += L.C; if (u < l.L) { s = u; w = G; } else if ((u -= l.L) < arc) { s = l.L + Math.sin(u / G) * G; w = Math.cos(u / G) * G; } else if ((u -= arc) < l.L) { s = l.L - u; w = -G; } else { u -= l.L; s = -Math.sin(u / G) * G; w = -Math.cos(u / G) * G; } [o.x, o.z] = l.at(s, w); o.y = l.rope(s); o.s = s; o.o = w; return o; }
  // How far the bar is pulled down to its riders
  drawn(L, q) { return smooth(-1.1, .1, q) * (1 - smooth(L.T, L.T + 1.4, q)); }
  // Who takes it: two on skis, one on their own, or nobody
  group(L, e) { const M = L.groups; let g = M.get(e); if (!g) { const R = rng(Math.abs(e) * 6151 + L.id * 977 + 11), k = R(), one = board => ({ c: dress(R), board, size: .94 + .1 * R() }); g = e % 3 === 0 || k < .2 ? [] : k < .68 ? [one(false), one(false)] : [one(R() < .7)]; M.set(e, g); if (M.size > 300) M.delete(M.keys().next().value); } return g; }
  // Where they stand in line: a pair steps up for each bar and the rest shuffle forward
  row(L, e, t) { const left = -this.since(L, e, t), u = (left - 2.4) / L.H; if (u < 0) return 3.4 + (TOW.load - 3.4) * ease(clamp((2.4 - left) / 1.9, 0, 1)); const a = Math.floor(u); return 3.4 - 2.2 * (a + ease(clamp((u - a - .66) / .34, 0, 1))); }
  local(L, x, z) { return local(L.l, L.l, x, z); }

  // --- Riding it
  near(r) { if (r.lift || r.sled || r.fall) return null; for (const L of this.list) { if (Math.abs(r.x - L.l.b[0]) > 26 || Math.abs(r.z - L.l.b[1]) > 26) continue; const [o, a] = this.local(L, r.x, r.z); if (o > -4 && o < 17 && a > -13 && a < 18) return L; } return null; }
  // Get in line, step out again, or let go part way up. Returns 'on', 'out', or what to do first
  toggle(r) {
    const R = r.lift; if (R) { if (R.phase === 'go' || R.phase === 'wait') { r.lift = null; r.vx = r.vz = 0; return 'out'; } if (R.phase === 'tow' && R.q > 3) { this.release(r, true); return 'out'; } return null; }
    const L = this.near(r); if (!L || r.air || r.rail) return null; if (r.walk) return 'You need your board on for the T-bar. Press F'; if (r.speed > 7) return 'Slow down for the T-bar';
    // Round behind the waiting spot, so you come up to it facing the hill
    const [o, a] = this.local(L, r.x, r.z), way = []; if (a > 1.5) { if (o < 5.8) way.push([6.2, Math.max(2.5, a - 1.5)]); way.push([HOLD[0] + 3, .6]); } else if (o < 3) way.push([Math.min(o, 1.5), -4.2], [HOLD[0], -2.5]); way.push(HOLD);
    r.lift = { L, tow: true, way, phase: 'go', v: Math.min(r.speed, TOW.skate + 1), want: 1, look: 0 }; Object.assign(r, { edge: 0, edgeRate: 0, brake: 0, tuck: 0, hold: 0, pop: 0, charge: 0, skid: 0, spin: 0, flip: 0, sw: false, aloft: false, jumpWait: true, crouch: 0 }); return 'on';
  }
  release(r, early) { const R = r.lift; [R.o, R.a] = this.local(R.L, r.x, r.z); R.phase = 'off'; R.early = early; R.d = 0; R.v = TOW.v; R.want = 1; R.since = R.q; }
  // Over the snow to (x, z), staying as far off it as you were, so nothing drags or snaps on the steep parts
  slide(r, x, z, yaw, dt, turn = 3.2) {
    const ox = r.x, oy = r.y, oz = r.z, off = (r.y - floorAt(this.w, ox, oz)) * Math.exp(-dt * 10); r.x = x; r.z = z; this.w.sample(x, z, r.snow); r.y = floorAt(this.w, x, z) + off; const d = clamp(wrap(yaw - r.heading), -turn * dt, turn * dt), k = 1 / dt; r.heading = wrap(r.heading + d); r.bars = -d * k / 2.3;
    r.vx = (x - ox) * k; r.vz = (z - oz) * k; r.vy = (r.y - oy) * k; r.speed = Math.hypot(r.vx, r.vz); r.air = false; r.alt = 0; r.airTime = 0; r.landed = 0; r.load = 1; r.safe = .5; r.sink = .15 * r.snow.powder; r.deck = false; r.emit = 0;
  }
  ride(r, input, dt) {
    const R = r.lift, { L } = R, { l } = L, t = this.t; R.want = 1; const turn = clamp(input.steer || 0, -1, 1); R.look = R.phase === 'off' ? R.look * Math.exp(-dt * 3) : clamp(R.look - turn * 1.3 * dt, -2.6, 2.6);
    if (R.phase === 'go') { const [o, a] = this.local(L, r.x, r.z), g = R.way[0], dx = g[0] - o, dz = g[1] - a, d = Math.hypot(dx, dz), last = R.way.length === 1, to = Math.atan2(dx, dz); R.dir ??= r.speed > 1 ? Math.atan2(r.vx * l.px + r.vz * l.pz, r.vx * l.ux + r.vz * l.uz) : to; const turn = clamp(wrap(to - R.dir), -3.4 * dt, 3.4 * dt), bent = Math.abs(wrap(to - R.dir)); R.dir = last && d < .5 ? to : wrap(R.dir + turn);
      R.v += clamp((last ? Math.min(TOW.skate, .15 + d * 1.3) : TOW.skate) * (1 - .6 * smooth(.5, 1.8, bent)) - R.v, -5 * dt, 2.5 * dt); const m = Math.min(d, R.v * dt), [x, z] = l.at(a + Math.cos(R.dir) * m, o + Math.sin(R.dir) * m);
      this.slide(r, x, z, d > .35 || !last ? Math.atan2(x - r.x, z - r.z) : L.up, dt); if (d < (last ? .04 : 1)) { R.way.shift(); if (last) R.phase = 'wait'; } return; }
    if (R.phase === 'wait') { this.slide(r, r.x, r.z, L.up, dt, 2); let e = Math.ceil((t + 2.45) / L.H); while (this.group(L, e).length) e++; R.e = e; R.left = -this.since(L, e, t); if (R.left < 2.5) { R.phase = 'row'; [R.o, R.a] = this.local(L, r.x, r.z); } return; }
    const q = R.q = this.since(L, R.e, t);
    if (R.phase === 'row') { const w = clamp((2.5 + q) / 2.2, 0, 1), o = R.o + (l.G - R.o) * ease(w), a = R.a + (TOW.load - R.a) * ease(w), [x, z] = l.at(a, o); this.slide(r, x, z, L.up, dt, 2); if (q >= 0) R.phase = 'tow'; return; }
    if (R.phase === 'tow') { const a = this.along(q), k = 1 / this.rate; R.togo = L.rel - a; const [x, z] = l.at(a, l.G + .05 * Math.sin(a * .21) * smooth(8, 20, a)); this.slide(r, x, z, L.up, dt, 2); r.vx *= k; r.vy *= k; r.vz *= k; r.speed *= k; r.edge = .05 * Math.sin(a * .33);
      if (a > TOW.load + 8 && input.tuck > .3) R.want = clamp(1 + (R.togo - 9) / 8, 1, TOW.fast); if (R.togo <= 0) this.release(r, false); return; }
    // Let go: round towards the park until you point downhill, then it's yours
    const S = R.early ? .6 : 2.5, A = R.early ? 2.3 : 4.2, end = R.early ? 2.3 : 3.0; R.v += clamp(3.3 - R.v, -3 * dt, 1.2 * dt); R.d += R.v * dt; const g = clamp((R.d - S) / A, 0, end), s0 = Math.min(R.d, S), [x, z] = l.at(R.a + s0 + Math.sin(g) * A, R.o + A - Math.cos(g) * A), cx = l.ux * Math.cos(g) + l.px * Math.sin(g), cz = l.uz * Math.cos(g) + l.pz * Math.sin(g), yaw = Math.atan2(cx, cz), side = Math.sign(wrap(Math.atan2(l.px, l.pz) - L.up));
    this.slide(r, x, z, yaw, dt, 4); r.edge = -.24 * side * smooth(0, .3, g) * (1 - smooth(end - .5, end, g)); if (g >= end) { r.lift = null; r.edge = 0; r.safe = 1; r.vx = cx * R.v; r.vz = cz * R.v; r.speed = R.v; return R.early ? 'let go' : 'top'; }
  }
  // Where the bar sits against you and where your front hand holds it, from where you're being drawn. S: which foot leads
  hold(r, P, S) { const R = r.lift, { L } = R, { l } = L, q = this.since(L, R.e, this.now), k = R.phase === 'row' || R.phase === 'tow' ? smooth(-.9, .15, q) : R.since === undefined ? 0 : 1 - smooth(R.since, R.since + .35, q); R.k = k; if (!k) return R.grip = null; const X = -Math.cos(r.heading) * S, Z = Math.sin(r.heading) * S;
    const b = R.bar ??= {}; b.x = P.x + X * .17; b.y = P.y + .71; b.z = P.z + Z * .17; const g = this.grip(L, q, this.g ??= {}), dx = g.x - b.x, dy = g.y - .5 - b.y, dz = g.z - b.z, d = Math.hypot(dx, dy, dz) || 1; return R.grip = { x: b.x + dx / d * .56, y: b.y + dy / d * .56, z: b.z + dz / d * .56, k }; }
}
// The way people take from the top back to the run: round towards the park, then across above it. A point every metre
export function wayDown(L, world) {
  const { l } = L, S = 2.5, A = 4, best = { c: -1 }; for (const D of [70, 85, 60, 100, 50]) { const P = []; for (let d = 0; d < S + Math.PI * A; d++) { const g = Math.max(0, d - S) / A; P.push(l.at(L.rel + Math.min(d, S) + Math.sin(g) * A, l.G + A - Math.cos(g) * A)); }
    let [x0, z0] = l.at(L.rel + S, l.G + 2 * A), z = z0, x = x0; const run = PISTES[PARKS[l.i].run], way = z => { const u = z - z0, k = smooth(0, D, u); return (x0 - l.ux / l.uz * -u) * (1 - k) + (run(z) + l.e * 8) * k; }; while (P.length < 150) { P.push([x, z]); const m = (way(z + 1) - way(z)); z += 1 / Math.hypot(1, m); x = way(z); }
    let c = 9; for (const [a, b] of P) world.near(a, b, 6, o => { c = Math.min(c, Math.hypot(o.x - a, o.z - b) - o.rad); }); if (c > best.c) Object.assign(best, { c, P }); if (c > 2) break; }
  L.clear = best.c; return best.P;
}
