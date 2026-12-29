// The chairlifts: one timetable for the chairs, the people on them and you. No drawing here.
import { clamp, smooth, rng } from './mountain.js';
import { dress } from './layout.js';
import { floorAt, stride } from './walk.js';
import { wrap } from './physics.js';
// The numbers to tune. Real detachable lifts run at 5 to 6 m/s and creep through the stations
export const LIFT = { line: 5.5, creep: 1.05, gap: 9.5, hang: 3, load: 3.1, off: 3, fast: 8, skate: 2.6, stroll: 1.7, glide: 3.4 };
const HZ = 20, SEAT = q => (q - 1.5) * .54, G = 9.81, ease = t => t * t * (3 - 2 * t);
const HOLD = -5.4, IN = [5.3, -3.7];   // where the front row waits, and where a single joins it: [out from the line, along it]

export class Lifts {
  constructor(world) {
    this.w = world; this.t = this.was = this.now = 4000; this.rate = 1;
    this.list = world.lifts.map((l, id) => {
      const along = i => (l.path[i * 3] - l.b[0]) * l.ux + (l.path[i * 3 + 2] - l.b[1]) * l.uz; let top = 0; for (let i = 0; i < l.len; i++) if (along(i) > along(top)) top = i;
      const near = q => Math.min(q, l.len - q, Math.max(0, Math.abs(q - top) - 4)), pos = [], sp = [], when = {}; for (let q = 0, i = 0; q < l.len; i++) { const k = Math.min(l.len - 2, q | 0), al = along(k) + (along(k + 1) - along(k)) * (q - k); pos.push(q); if (q < top) { if (al <= LIFT.load) when.load = i / HZ; if (al <= l.L - LIFT.off) when.off = i / HZ; } const v = LIFT.creep + (LIFT.line - LIFT.creep) * ease(clamp((near(q) - 11) / 22, 0, 1)); sp.push(v); q += v / HZ; }
      // How a chair hangs: a slow pendulum that lags when the rope speeds it up, and nods and dips a little over each tower
      const n = pos.length, nod = new Float32Array(n), dip = new Float32Array(n), towers = l.nodes.filter(t => !t.st).map(t => t.s); let p = 0, pv = 0, d = 0, dv = 0, a0 = 0; for (let i = 0; i < n * 2; i++) { const j = i % n, a = along(Math.min(l.len - 1, pos[j] | 0)), acc = (sp[(j + 1) % n] - sp[j]) * HZ; for (const s of towers) if (i && (a0 - s) * (a - s) < 0) { pv += .045; dv -= .13; } a0 = a; for (let k = 0; k < 4; k++) { const h = 1 / HZ / 4; pv += (-(G / 2.7) * (p - .8 * acc / G) - 1.1 * pv) * h; p += pv * h; dv += (-14 * d - 1.5 * dv) * h; d += dv * h; } nod[j] = p; dip[j] = d; }
      const T = n / HZ, count = Math.round(T / LIFT.gap); return { l, id, top, pos, sp, nod, dip, when, T, n: count, H: T / count, y0: l.nodes[0].g, y1: l.nodes.at(-1).g, up: Math.atan2(l.ux, l.uz), groups: new Map() };
    });
  }
  // The lift clock. It can run fast while you ride
  tick(dt, r) { const want = r?.lift?.want || 1; this.rate += (want - this.rate) * (1 - Math.exp(-dt * 3)); this.was = this.t; this.t += dt * this.rate; }
  blend(a) { this.now = this.was + (this.t - this.was) * a; }
  // Where a chair is `th` seconds after leaving the bottom wheel: the grip on the rope, which way it faces, how it hangs
  chair(L, th, t, o) {
    const { l } = L, P = l.path, u = ((th % L.T) + L.T) % L.T * HZ, j = Math.floor(u) % L.pos.length, f0 = u - Math.floor(u), j1 = (j + 1) % L.pos.length, a0 = L.pos[j], a1 = j1 ? L.pos[j1] : l.len, s = (a0 + (a1 - a0) * f0) % l.len, k = Math.floor(s), f = s - k, a = k * 3, b = (k + 1) % l.len * 3, c = (k + l.len - 1) % l.len * 3, e = (k + 2) % l.len * 3;
    const m = i => P[a + i] + (P[b + i] - P[a + i]) * f; o.x = m(0); o.y = m(1) + L.dip[j] + (L.dip[j1] - L.dip[j]) * f0; o.z = m(2);
    const hx = (P[b] - P[c]) * (1 - f) + (P[e] - P[a]) * f, hz = (P[b + 2] - P[c + 2]) * (1 - f) + (P[e + 2] - P[a + 2]) * f, h = Math.hypot(hx, hz) || 1; o.hx = hx / h; o.hz = hz / h; o.s = s; const run = (L.sp[j] - LIFT.creep) / (LIFT.line - LIFT.creep);
    o.v = L.sp[j]; o.nod = L.nod[j] + (L.nod[j1] - L.nod[j]) * f0; o.roll = run * .014 * Math.sin(t * .9 + o.x * .02); return o;
  }
  // A seat on it, 0 on the outside to 3 by the towers
  seat(c, q, o) { const X = c.hz, Z = -c.hx, ux = c.hx * c.nod + X * c.roll, uz = c.hz * c.nod + Z * c.roll, a = SEAT(q); o.x = c.x + X * a - ux * LIFT.hang - c.hx * .08; o.y = c.y - LIFT.hang - a * c.roll; o.z = c.z + Z * a - uz * LIFT.hang - c.hz * .08; return o; }
  // Who takes a given chair: decided once per trip, the same in the queue, on the chair and at the top. The outside seat is often left for singles
  group(L, e) { const M = L.groups; let g = M.get(e); if (!g) { const R = rng(Math.abs(e) * 7919 + L.id * 131 + 5); g = [0, 1, 2, 3].map(q => { const c = dress(R), board = R() < .35, size = .94 + .1 * R(); return R() < (q ? .66 : .3) ? { c, board, size } : 0; }); M.set(e, g); if (M.size > 400) M.delete(M.keys().next().value); } return g; }
  // The footrest bar: down once everyone has settled, up again before the top
  bar(L, th) { return smooth(L.when.load + 2.6, L.when.load + 4.4, th) * (1 - smooth(L.when.off - 11, L.when.off - 9.2, th)); }
  // Seconds until chair e scoops up its row, and how far along the line that row stands
  left(L, e, t) { return L.when.load + e * L.H - t; }
  row(L, e, t) { const left = this.left(L, e, t), u = (left - 7) / L.H; if (u < 0) return HOLD + (LIFT.load - HOLD) * ease(clamp((7 - left) / 4.5, 0, 1)); const a = Math.floor(u); return HOLD - 2.1 * (a + ease(clamp((u - a - .72) / .28, 0, 1))); }
  at(L, off, al) { const { l } = L; return [l.b[0] + l.ux * al + l.px * off, l.b[1] + l.uz * al + l.pz * off]; }
  local(L, x, z) { const { l } = L, dx = x - l.b[0], dz = z - l.b[1]; return [dx * l.px + dz * l.pz, dx * l.ux + dz * l.uz]; }

  // --- Riding it
  near(r) { if (r.lift || r.sled || r.fall) return null; for (const L of this.list) { if (Math.abs(r.x - L.l.b[0]) > 22 || Math.abs(r.z - L.l.b[1]) > 22) continue; const [o, a] = this.local(L, r.x, r.z); if (o > -6 && o < 13.5 && a > -15 && a < 7) return L; } return null; }
  // Join, or step out of the line again. Returns 'on', 'out', or what to do first
  toggle(r) {
    if (r.lift) { if (r.lift.phase !== 'go' && r.lift.phase !== 'wait') return null; r.lift = null; r.vf = 0; r.vx = r.vz = 0; return 'out'; }
    const L = this.near(r); if (!L || r.air || r.rail) return null; if (r.speed > 6) return 'Slow down for the lift line';
    const [o, a] = this.local(L, r.x, r.z), way = []; if (a > -2.4 && o > 5.9) way.push([Math.max(o, 10.7), Math.min(a, 1)], [10.4, -3.4]); else if (a > -2.4 && o > 3.2) way.push([5.3, -2]); else if (a > -2.4) way.push([Math.min(o, -4.6), Math.min(a, 1)], [-4.6, -3.7]); else if (a < -4.8 && o > -1 && o < 7) way.push([Math.max(5, o), a]); way.push(IN);
    r.lift = { L, way, phase: 'go', walk: !!r.walk, v: Math.min(r.speed, LIFT.skate), want: 1, look: .5 }; Object.assign(r, { edge: 0, edgeRate: 0, brake: 0, tuck: 0, hold: 0, pop: 0, charge: 0, skid: 0, spin: 0, flip: 0, sw: false, aloft: false, jumpWait: true, crouch: 0 }); if (r.walk) r.vf = Math.max(0, r.vf || 0); return 'on';
  }
  // Move over the snow at speed v along (dx, dz), turning to face it
  slide(r, x, z, yaw, dt, turn = 3.2) {
    const ox = r.x, oy = r.y, oz = r.z; r.x = x; r.z = z; this.w.sample(x, z, r.snow); const h = floorAt(this.w, x, z); r.y += (h - r.y) * Math.min(1, dt * 10); const d = clamp(wrap(yaw - r.heading), -turn * dt, turn * dt); r.heading = wrap(r.heading + d); r.bars = -d / dt / 2.3;
    r.vx = (x - ox) / dt; r.vz = (z - oz) / dt; r.vy = (r.y - oy) / dt; r.speed = Math.hypot(r.vx, r.vz); r.vf = r.lift?.walk ? r.speed : r.vf; r.air = false; r.alt = 0; r.airTime = 0; r.landed = 0; r.load = 1; r.safe = .5; r.sink = .15 * r.snow.powder; r.deck = false; r.emit = 0;
    if (r.lift.walk) { const was = Math.floor(r.gait * 2); r.gait += r.speed / stride(r.speed) * dt; if (Math.floor(r.gait * 2) !== was) { r.foot = (r.foot || 0) + 1; r.lead = Math.floor(r.gait * 2) & 1; } }
  }
  ride(r, input, dt) {
    const R = r.lift, { L } = R, { l } = L, t = this.t; R.look -= clamp(input.steer || 0, -1, 1) * 1.3 * dt; R.want = 1;
    if (R.phase === 'go') { // Over to the singles line
      const [o, a] = this.local(L, r.x, r.z), g = R.way[0], dx = g[0] - o, dz = g[1] - a, d = Math.hypot(dx, dz), last = R.way.length === 1, top = R.walk ? LIFT.stroll : LIFT.skate; R.v += clamp((last ? Math.min(top, .15 + d * 1.3) : top) - R.v, -5 * dt, 2.5 * dt); const m = Math.min(d, R.v * dt), [x, z] = this.at(L, o + dx / (d || 1) * m, a + dz / (d || 1) * m);
      this.slide(r, x, z, d > .35 ? Math.atan2(x - r.x, z - r.z) : L.up, dt); if (d < (last ? .04 : .5)) { R.way.shift(); if (last) R.phase = 'wait'; } return; }
    if (R.phase === 'wait') { this.slide(r, r.x, r.z, L.up + .25, dt, 2); let e = Math.ceil((t - L.when.load + 7.05) / L.H); while (this.group(L, e)[0]) e++; R.e = e; R.left = this.left(L, e, t); if (R.left < 7.1) { R.phase = 'row'; [R.o, R.a] = this.local(L, r.x, r.z); } return; }
    if (R.phase === 'row') { const left = this.left(L, R.e, t), w = clamp((7 - left) / 4.5, 0, 1), o = R.o + (l.G - SEAT(0) - R.o) * smooth(0, .34, w), a = R.a + (LIFT.load - R.a) * ease(w), [x, z] = this.at(L, o, a); R.left = left;
      this.slide(r, x, z, L.up, dt, 2); if (left <= 0) { R.phase = 'chair'; r.vf = 0; } return; }
    if (R.phase === 'chair') { const th = t - R.e * L.H, c = this.chair(L, th, t, this.c ??= {}), s = this.seat(c, 0, this.s ??= {}), ox = r.x, oy = r.y, oz = r.z; r.x = s.x; r.z = s.z; r.y = s.y - .46; r.heading = Math.atan2(c.hx, c.hz); const k = 1 / this.rate / dt; r.vx = (r.x - ox) * k; r.vy = (r.y - oy) * k; r.vz = (r.z - oz) * k; this.w.sample(r.x, r.z, r.snow);
      r.speed = c.v; r.air = true; r.alt = r.y - r.snow.h; r.airTime = 0; r.landed = 0; r.bars = 0; r.vf = 0; R.th = th; R.togo = (L.top - c.s); R.sit = th - L.when.load;
      if (th > L.when.load + 5 && input.tuck > .3) R.want = clamp(1 + (L.when.off - 14 - th) / 3.5, 1, LIFT.fast);
      if (th >= L.when.off) { R.phase = 'off'; R.d = 0; R.v = LIFT.creep; r.air = false; const [o, a] = this.local(L, r.x, r.z); R.o = o; R.a = a; r.vf = R.v; R.look = .6; } return; }
    // Off at the top. On foot you're set down clear of the chair; on a board you glide round the back of the station until you face downhill
    const S = 7, A = 4.9; R.look = .6 * (1 - smooth(4.5, 9, R.d)); R.v += clamp((R.walk ? LIFT.stroll : LIFT.glide) - R.v, -3 * dt, 1.5 * dt); R.d += R.v * dt; const d = R.d; let o = R.o, a = R.a + d, yaw = L.up, lean = 0; if (!R.walk && d > S) { const q = Math.min((d - S) / A, Math.PI), k = d - S - q * A; o = R.o - A + Math.cos(q) * A; a = R.a + S + Math.sin(q) * A - k; yaw = L.up + q; lean = smooth(0, .3, q) * (1 - smooth(Math.PI - .5, Math.PI, q)); }
    const [x, z] = this.at(L, o, a); this.slide(r, x, z, yaw, dt, 4); r.edge = -.24 * lean; if (d > (R.walk ? 6 : S + Math.PI * A + 1)) { r.lift = null; r.edge = 0; r.safe = 1; return 'top'; }
  }
}
