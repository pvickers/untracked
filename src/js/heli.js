// The heli drop: a small helicopter that takes you from its pad to one of six places above the lifts. You don't get to choose which.
import * as THREE from 'three';
import { Kit, kitMat, board } from './resort.js';
import { airframe, mainRotor, tailRotor, blur, lights } from './airframe.js';
import { X0, Z0, clamp, smooth } from './mountain.js';
import { DROPS, HELIPADS } from './secrets.js';
import { put } from './crew.js';
import { wrap } from './physics.js';
export const FARE = 150;
const HOVER = 7, CRUISE = 42, FAST = 5, CLEAR = 48, REACH = 11, PLAIN = 0, METAL = 6;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SEAT = V(.72, 1.02, .1);
const FACE = -1.27;   // parked up top with the open door towards the way down

export class Heli {
  constructor(scene, world) {
    this.w = world; this.q = {}; this.pads = HELIPADS.map(p => ({ ...p, y: this.g(p.x, p.z) })); this.drops = DROPS.map(p => ({ ...p, y: this.g(p.x, p.z), yaw: FACE })); this.top = this.drops[0]; this.went = null;
    this.grp = new THREE.Group(); scene.add(this.grp); const mat = kitMat(); mat.shadowSide = THREE.BackSide; const mesh = (k, cast = true) => { const m = new THREE.Mesh(k.geo(), mat); m.castShadow = cast; m.receiveShadow = true; return m; };
    const DARK = 0x23292e, R = 5.1, r2 = .93; this.spinU = { value: 0 }; const body = airframe(k => mesh(k)); this.body = body.grp; this.pilot = body.head; this.grp.add(this.body);
    this.rotor = new THREE.Group(); this.rotor.position.set(0, 3.08, -.1); this.main = mainRotor(k => mesh(k), R); this.blade = this.main.grp; this.disc = blur(R, this.spinU, 3); this.disc.rotation.x = -Math.PI / 2; this.disc.position.y = .16; this.rotor.add(this.blade, this.disc); this.grp.add(this.rotor);
    this.tail = new THREE.Group(); this.tail.position.set(-.30, 2.10, -5.98); this.tail.rotation.z = Math.PI / 2; this.tblade = tailRotor(k => mesh(k), r2); this.tdisc = blur(r2, this.spinU, 2); this.tdisc.rotation.x = -Math.PI / 2; this.tail.add(this.tblade, this.tdisc); this.grp.add(this.tail);
    this.lamps = lights(); this.grp.add(this.lamps.p);
    // The two pads: a packed circle ringed with orange markers, a sign and a windsock. The drops up top have nothing but snow
    const pk = new Kit(); for (const p of this.pads) { pk.at(p.x, p.y, p.z); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, x = Math.sin(a) * 6.6, z = Math.cos(a) * 6.6; pk.tube([x, -.1, z], [x, .28, z], .05, .05, 0xe8641e, PLAIN, 6); } for (const e of [-1, 1]) pk.box(e * .8, .012, 0, .4, .02, 2.8, 0xc8321f); pk.box(0, .012, 0, 1.3, .02, .4, 0xc8321f);
      pk.tube([-6.9, -.5, -5.2], [-6.9, 4.6, -5.2], .04, .03, 0x7b858b, METAL, 7); for (let i = 0; i < 4; i++) pk.tube([-6.9 + i * .42, 4.45 - i * .06, -5.2 + i * .15], [-6.9 + (i + 1) * .42, 4.39 - i * .06, -5.05 + i * .15], .20 - i * .03, .17 - i * .03, i % 2 ? 0xf4f4f4 : 0xe8641e, PLAIN, 9);
      { const b = board('Heli drop', 2.4, .7, '#c8321f', '#fff', 0), x = p.x + 5.6 * Math.sin(p.sign), z = p.z + 5.6 * Math.cos(p.sign), y = this.g(x, z); b.position.set(x, y + 1.75, z); b.rotation.y = p.sign; scene.add(b); pk.at(x, y, z, p.sign); for (const e of [-1, 1]) pk.tube([e * .95, -.6, -.07], [e * .95, 2.15, -.07], .05, .05, 0x6b5238, 1, 6); } }
    scene.add(mesh(pk)); this.reset();
  }
  g(x, z) { return this.w.sample(x, z, this.q).h; }
  reset() { this.now = { ...this.pads[0], pitch: 0, roll: 0 }; this.was = { ...this.now }; this.phase = 'park'; this.home = this.pads[0]; this.spin = .22; this.t = 0; this.crewSet = false; }
  busy() { return this.phase !== 'park' && this.phase !== 'gone'; }
  near(r) { return this.phase === 'park' && !r.lift && !r.sled && !r.fall && !r.air && Math.hypot(r.x - this.now.x, r.z - this.now.z) < REACH; }
  // Get in. Returns 'on', or what to do first
  board(r) {
    if (!this.near(r)) return null; if (r.speed > 5) return 'Slow down for the helicopter'; const p = this.now, dx = r.x - p.x, dz = r.z - p.z, X = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw), Z = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw), s = X < 0 ? -1 : 1, way = []; if (Math.abs(X) < 2 && Math.abs(Z) > 2) way.push([2.7 * s, Z]); way.push([2.5 * s, .2], [1.55 * s, .15]);
    r.lift = { heli: true, phase: 'walk', walk: !!r.walk, side: s, way, v: Math.min(r.speed, 2), want: 1, look: .5 * s }; Object.assign(r, { edge: 0, edgeRate: 0, brake: 0, tuck: 0, hold: 0, pop: 0, charge: 0, skid: 0, spin: 0, flip: 0, sw: false, aloft: false, jumpWait: true, crouch: 0 }); this.phase = 'load'; this.t = 0; this.choose(); return 'on';
  }
  // Anywhere but where it went last time
  choose() { const l = this.drops.filter(d => d !== this.went); this.top = this.went = l[Math.random() * l.length | 0]; }
  // A way over the mountain: straight there, well clear of everything below
  plan(a, b) {
    const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / 12), req = [], y = []; for (let i = 0; i <= n; i++) { const t = i / n, e = Math.min(i, n - i) * L / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; let h = 0; for (const o of [-16, 0, 16]) h = Math.max(h, this.g(clamp(x + o, X0 + 4, -X0 - 4), Math.max(z, Z0 + 4))); req.push(i === 0 ? a.y + HOVER : i === n ? b.y + HOVER : h + HOVER + (CLEAR - HOVER) * smooth(10, 160, e)); }
    for (let i = 0; i <= n; i++) { let m = -1e9; for (let j = 0; j <= n; j++) m = Math.max(m, req[j] - .75 * Math.abs(i - j) * L / n); y.push(m); }
    let s = y; for (let k = 0; k < 3; k++) s = s.map((_, i) => { const r = Math.min(3, i, n - i); let t = 0; for (let j = -r; j <= r; j++) t += s[i + j]; return Math.max(t / (2 * r + 1), k < 2 ? 0 : req[i] - 20); }); return { a, b, L, n, y: s, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
  }
  height(s) { const { L, n, y } = this.route, u = clamp(s / L * n, 0, n - .001), i = u | 0; return y[i] + (y[i + 1] - y[i]) * (u - i); }
  // One tick of the machine. `r` is you, `crew` get dropped off ahead of you while nobody can see
  step(r, crew, dt, input, cam) {
    const p = this.now, q = this.was; Object.assign(q, p); this.t += dt; const R = r.lift?.heli ? r.lift : null, to = (k, v, w) => { p[k] += (v - p[k]) * (1 - Math.exp(-dt * w)); }, turn = (yaw, w) => { const d = clamp(wrap(yaw - p.yaw) * w, -.8, .8); this.yv = (this.yv || 0) + (d - (this.yv || 0)) * (1 - Math.exp(-dt * 3)); p.yaw = wrap(p.yaw + this.yv * dt); };
    const run = this.phase === 'park' ? .22 : this.phase === 'gone' ? 1 : this.phase === 'load' ? .45 : 1; this.spin += (run - this.spin) * (1 - Math.exp(-dt * .9));
    if (this.phase === 'park') { this.stand(p, dt, r); // Waits wherever you're nearer to, moving only when you couldn't see either pad
      if ((this.look = (this.look || 0) - dt) < 0) { this.look = 1; const d = o => Math.hypot(o.x - r.x, o.z - r.z), best = d(this.pads[0]) < d(this.pads[1]) ? this.pads[0] : this.pads[1]; if (best !== this.home && d(this.home) > 900 && d(best) > 620) this.settle(best); } }
    else if (this.phase === 'load') { this.stand(p, dt); if (R?.phase === 'seat' && this.t > 1.6 && this.spin > .4) { this.route = this.plan(this.home, this.top); this.phase = 'rise'; this.t = 0; this.s = this.v = 0; this.crewSet = false; } }
    else if (this.phase === 'rise') { // Light on the skids, up to a low hover, round to face the way out, then climb
      p.y = this.home.y + 2.6 * smooth(1.4, 4.2, this.t) + (HOVER - 2.6) * smooth(5, 8, this.t); if (this.t > 3.4) turn(this.route.yaw, 1.2); to('pitch', -.035 * smooth(1.2, 2, this.t) * (1 - smooth(5, 7, this.t)), 2); to('roll', -(this.yv || 0) * .12, 2); if (this.t > 7.6 && Math.abs(wrap(this.route.yaw - p.yaw)) < .5) { this.phase = 'fly'; this.t = 0; } }
    else if (this.phase === 'fly') { const { a, b, L, yaw } = this.route, left = L - this.s; if (R) R.boost = input?.tuck > .3; const top = Math.min(CRUISE * (R?.boost && left > 500 ? FAST : 1), Math.sqrt(2 * 3.4 * Math.max(0, left)) + .5), acc = clamp((top - this.v) * 1.2, -7, R?.boost ? 14 : 4.5); this.acc = (this.acc || 0) + (acc - (this.acc || 0)) * (1 - Math.exp(-dt * 2)); this.v = Math.max(.3, this.v + (acc < 0 ? acc : this.acc) * dt); this.s = Math.min(L, this.s + this.v * dt); const k = this.s / L; // Nobody flies dead straight: it leans gently one way and then the other
      this.wv = (this.wv || 0) + (13 * smooth(60, 400, this.s) * smooth(120, 420, left) - (this.wv || 0)) * (1 - Math.exp(-dt * .7)); this.wp = (this.wp || 0) + dt * .5; const o = this.wv * Math.sin(this.wp), drift = Math.atan2(this.wv * .5 * Math.cos(this.wp), Math.max(20, this.v)); p.x = a.x + (b.x - a.x) * k + Math.cos(yaw) * o; p.z = a.z + (b.z - a.z) * k - Math.sin(yaw) * o; to('y', this.height(this.s), 2.2);
      to('pitch', clamp(this.acc * .035 + Math.min(this.v, CRUISE) * .0022, -.19, .2), 1.6); to('roll', o * .034 - (this.yv || 0) * .25, 2); turn(left < 130 ? this.land(R) : yaw + drift, left < 130 ? .7 : 1.2);
      if (!this.crewSet && this.s > L * .5) { this.crewSet = true; crew.forEach((c, i) => { const z = this.top.z + 13 + 5 * i, x = this.top.x + 6 + 3.5 * i; put(c, x, z, this.w, 0, .9 - .3 * i); c.wait = 1; c.lag = 0; c.cool = 9; c.air = false; }); }
      if (left < .4) { this.phase = 'down'; this.t = 0; this.y0 = p.y; } }
    else if (this.phase === 'down') { turn(this.land(R), .9); to('pitch', -.05 * (1 - smooth(4.6, 5.8, this.t)), 2); to('roll', 0, 2); const k = smooth(0, 5.5, this.t - .5); p.x += (this.top.x - p.x) * dt; p.z += (this.top.z - p.z) * dt; p.y = this.y0 + (this.top.y - this.y0) * k; if (this.t > 6.4 && Math.abs(wrap(this.land(R) - p.yaw)) < .3) { this.phase = 'wait'; this.t = 0; if (R) R.phase = 'out'; } }
    else if (this.phase === 'wait') { this.stand(p, dt); const d = Math.hypot(r.x - p.x, r.z - p.z); if (this.t > 3 && (d > 9 || this.t > 14 && d > 7)) { this.phase = 'leave'; this.t = 0; this.v = 0; } }
    else if (this.phase === 'leave') { const k = smooth(0, 4, this.t); this.v += 4 * k * dt * (this.v < 45 ? 1 : 0); p.y += (2.2 * k + this.v * .24) * dt; const h = p.yaw; p.x += Math.sin(h) * this.v * dt; p.z += Math.cos(h) * this.v * dt; if (this.t > 2.5) turn(-2.5, .8); to('pitch', .13 * smooth(3, 6, this.t), 1.5); p.y = Math.max(p.y, this.g(clamp(p.x, X0 + 4, -X0 - 4), Math.max(p.z, Z0 + 4)) + 3 * k); if (this.t > 45 || Math.hypot(p.x - r.x, p.z - r.z) > 1500) { this.phase = 'gone'; this.t = 0; } }
    else if (this.phase === 'gone') { const d = o => Math.hypot(o.x - r.x, o.z - r.z); if (this.t > 3) for (const o of this.pads) if (d(o) > 700 && (o.id === 'valley' || r.z > 1200 || d(this.pads[1]) < 700)) { this.settle(o); break; } }
    return R ? this.carry(r, R, dt, input) : null;
  }
  land(R) { return R && R.side < 0 ? wrap(FACE + Math.PI) : FACE; }
  settle(o) { this.home = o; Object.assign(this.now, { x: o.x, y: o.y, z: o.z, yaw: o.yaw, pitch: 0, roll: 0 }); Object.assign(this.was, this.now); this.phase = 'park'; this.yv = 0; }
  // Standing on its skids; it's solid, so you slide round it
  stand(p, dt, r) { const k = 1 - Math.exp(-dt * 3); p.pitch += -p.pitch * k; p.roll += -p.roll * k; this.yv = 0; this.push(r); }
  push(r) { if (!r || r.lift || r.y > this.now.y + 2.4) return; const p = this.now; for (const [z, w] of [[1.5, 1.35], [0, 1.45], [-1.4, 1.2], [-3.2, .6], [-5, .7]]) { const x = p.x + Math.sin(p.yaw) * z, y = p.z + Math.cos(p.yaw) * z, dx = r.x - x, dz = r.z - y, d = Math.hypot(dx, dz); if (d >= w + .2 || d < .01) continue; const nx = dx / d, nz = dz / d, vn = r.vx * nx + r.vz * nz; r.x += nx * (w + .2 - d); r.z += nz * (w + .2 - d); if (vn < 0) { r.vx -= vn * nx; r.vz -= vn * nz; if (r.vf > 0) r.vf *= .9; } } }
  // You: over to the door, up onto the sill, and down again at the top. Returns 'in' and 'out' as those happen
  carry(r, R, dt, input) {
    const p = this.now, c = Math.cos(p.yaw), n = Math.sin(p.yaw), side = R.side, spot = (X, Z) => [p.x + c * X + n * Z, p.z - n * X + c * Z]; R.look = clamp(R.look - clamp(input?.steer || 0, -1, 1) * 1.2 * dt, -2.6, 2.6);
    if (R.phase === 'walk') { const [X, Z] = spot(...R.way[0]), dx = X - r.x, dz = Z - r.z, d = Math.hypot(dx, dz), last = R.way.length === 1; R.v += clamp((last ? Math.min(2.4, .3 + d * 1.6) : 2.4) - R.v, -5 * dt, 2.5 * dt); const m = Math.min(d, R.v * dt); this.slide(r, r.x + dx / (d || 1) * m, r.z + dz / (d || 1) * m, d > .3 ? Math.atan2(dx, dz) : r.heading, dt); if (d < (last ? .08 : .5)) { R.way.shift(); if (last) { R.phase = 'seat'; this.t = 0; return 'in'; } } return null; }
    if (R.phase === 'seat') { const m = this.frame(p), s = V(SEAT.x * side, SEAT.y, SEAT.z).applyMatrix4(m), ox = r.x, oy = r.y, oz = r.z; r.x = s.x; r.z = s.z; r.y = s.y - .46; r.heading = p.yaw; r.vx = clamp((r.x - ox) / dt, -60, 60); r.vy = clamp((r.y - oy) / dt, -20, 20); r.vz = clamp((r.z - oz) / dt, -60, 60); r.speed = this.phase === 'fly' ? Math.min(this.v, CRUISE) : 0; r.air = true; r.airTime = 0; r.landed = 0; r.bars = 0; r.vf = 0; this.w.sample(r.x, r.z, r.snow); r.alt = r.y - r.snow.h; return null; }
    if (R.phase === 'out') { const [x, z] = spot(3 * side, .2), h = Math.atan2(c * side, -n * side); r.lift = null; r.x = x; r.z = z; this.w.sample(x, z, r.snow); r.y = r.snow.h; r.heading = h; r.vx = Math.sin(h) * .4; r.vz = Math.cos(h) * .4; r.vy = 0; r.speed = .4; r.air = false; r.alt = r.airTime = 0; r.safe = 1; r.vf = 0; return 'out'; } return null;
  }
  slide(r, x, z, yaw, dt) { const ox = r.x, oy = r.y, oz = r.z; r.x = x; r.z = z; this.w.sample(x, z, r.snow); r.y += (r.snow.h - r.y) * Math.min(1, dt * 10); r.heading = wrap(r.heading + clamp(wrap(yaw - r.heading), -3.2 * dt, 3.2 * dt)); r.vx = (x - ox) / dt; r.vz = (z - oz) / dt; r.vy = (r.y - oy) / dt; r.speed = Math.hypot(r.vx, r.vz); r.vf = r.lift.walk ? r.speed : 0; if (r.lift.walk) r.gait += r.speed / 1.4 * dt; r.air = false; r.alt = r.airTime = r.landed = 0; r.load = 1; }
  frame(p, m = new THREE.Matrix4()) { return m.makeRotationFromEuler(new THREE.Euler(p.pitch, p.yaw, p.roll, 'YXZ')).setPosition(p.x, p.y, p.z); }
  // Between ticks, so it moves as smoothly as you do
  update(a, dt, time, spray, P) {
    const p = this.now, q = this.was, s = this.shown ??= {}; for (const k of ['x', 'y', 'z', 'pitch', 'roll']) s[k] = q[k] + (p[k] - q[k]) * a; s.yaw = q.yaw + wrap(p.yaw - q.yaw) * a; this.grp.visible = this.phase !== 'gone'; const g = this.grp; g.position.set(s.x, s.y, s.z); g.rotation.set(s.pitch, s.yaw, s.roll, 'YXZ'); 
    // Held up by air, it's never quite still; on the ground it just shivers with the engine
    const spin = this.spin, up = clamp((this.phase === 'rise' ? smooth(1.4, 3, this.t) : this.phase === 'down' ? 1 - smooth(4.6, 5.8, this.t) : this.phase === 'fly' || this.phase === 'leave' ? 1 : 0), 0, 1), free = up * (1 - .65 * smooth(8, 30, this.v || 0)), w = (f, o) => Math.sin(time * f + o) * .6 + Math.sin(time * f * 1.73 + o * 2.1) * .4, buzz = spin > .3 ? .0016 * spin * Math.sin(time * 71) : 0;
    s.x += free * .13 * w(.9, 1); s.z += free * .13 * w(.8, 4); s.y += free * .07 * w(1.1, 2) + buzz + .035 * smooth(.6, 1, spin) * (1 - up); s.pitch += free * .016 * w(1.2, 3) + buzz * .4; s.roll += free * .020 * w(1.05, 5); s.yaw += free * .014 * w(.7, 6); g.position.set(s.x, s.y, s.z); g.rotation.set(s.pitch, s.yaw, s.roll, 'YXZ');
    const quick = smooth(.35, .7, spin); this.spinU.value = quick; this.ang = (this.ang || 0) - dt * (spin < .3 ? 2.2 * spin / .22 : 41 * spin); this.blade.rotation.y = this.ang; this.tblade.rotation.y = this.ang * 4; this.blade.children.forEach((c, i) => { if (i) c.visible = quick < .9; }); this.tblade.visible = quick < .9; this.disc.visible = this.tdisc.visible = quick > .02;
    // Blades sag at rest, straighten as they spin up and cone upwards when they carry the weight. The whole disc leans the way it's pulling
    const sag = -.045 + .055 * smooth(.2, .7, spin) + .035 * up; this.main.cone(sag); const lean = (k, v) => this[k] = (this[k] || 0) + (v - (this[k] || 0)) * (1 - Math.exp(-dt * 3)); this.rotor.rotation.set(lean('tx', up * (clamp((this.acc || 0) * .012, -.06, .06) + .01 * w(1.2, 3.4))), 0, lean('tz', up * (.35 * s.roll + .012 * w(1.05, 5.4))));
    // The pilot keeps a look-out, and checks the side you're on before going anywhere
    const look = this.phase === 'load' || this.phase === 'wait' ? -.9 : this.phase === 'park' ? .7 * Math.sin(time * .23) * Math.sin(time * .11 + 1) : .45 * Math.sin(time * .5) * Math.sin(time * .19); this.pilot.rotation.y = lean('hy', look); this.pilot.rotation.x = lean('hx', this.phase === 'down' ? .32 : .06 + .05 * Math.sin(time * .37));
    this.lamps.u.uRun.value = this.phase === 'gone' ? 0 : smooth(.15, .3, spin); this.beam = lean('bm', this.phase === 'rise' || this.phase === 'down' || this.phase === 'fly' && this.s > (this.route?.L || 0) - 400 || this.phase === 'fly' && this.s < 200 ? 1 : 0); this.lamps.u.uBeam.value = this.beam;
    // Rotor wash: snow driven outwards along the ground, rolling up into a ring where it slows
    const G = this.w.sample(clamp(s.x, X0 + 4, -X0 - 4), Math.max(s.z, Z0 + 4), this.q), h = G.h, loose = .75 + .45 * (G.powder || 0), low = spin > .4 && this.phase !== 'gone' ? (1 - smooth(4, 19, s.y - h)) * (.35 + .65 * Math.max(up, smooth(.8, 1, spin) * .4)) : 0; this.low = low;
    if (low > .02 && Math.hypot(P.x - s.x, P.z - s.z) < 160) { const R = Math.random; this.em = Math.min(75, (this.em || 0) + dt * 900 * low * spin * loose); while (this.em > 1) { this.em--; const b = R() * 6.28, S = Math.sin(b), C = Math.cos(b), roll = R() < .36, d = roll ? 7.5 + 4.5 * R() : 2.5 + 5 * R(), x = s.x + S * d, z = s.z + C * d, v = roll ? 2.5 + 3 * R() : 8 + 9 * R(), sw = (R() - .3) * 3; spray.puff(x, this.g(x, z) + (roll ? .3 + 1.1 * R() : .08), z, S * v + C * sw, roll ? 2.6 + 2.8 * R() : .3 + 1.1 * R(), C * v - S * sw, roll ? .8 + 1.3 * R() : .25 + .7 * R(), roll ? 1.2 + 1.3 * R() : .5 + .7 * R(), roll ? .22 + .20 * R() : .30 + .25 * R(), roll ? .9 : .8); } }
  }
  // The open doorway, for the seated pose: facing out, legs over the skid
  seat(r, o) { const m = this.frame(this.shown || this.now, this.m4 ??= new THREE.Matrix4()), side = r.lift.side; o.s.set(SEAT.x * side, SEAT.y, SEAT.z).applyMatrix4(m); o.H.set(side, 0, 0).transformDirection(m); o.N.set(0, 1, 0).transformDirection(m); o.X.crossVectors(o.N, o.H); o.bar = 0; o.walk = r.lift.walk; return o; }
  // How loud it is from here
  noise(r) { if (this.phase === 'gone') return 0; const d = Math.hypot(this.now.x - r.x, this.now.y - r.y, this.now.z - r.z); return smooth(.25, 1, this.spin) / (1 + (d / 38) ** 2) + (this.phase === 'park' ? .05 / (1 + (d / 12) ** 2) : 0); }
}
export const dropLead = (c, top) => ({ needle: true, swing: .5, gap: 22 + 6 * (c.crew.gap ? c.crew.gap / 14 : 1), line: top.line });
