// The shuttle bus: from the shelter by the lodge up to the quiet side of the mountain, and back. It drives the real road at both ends;
// the long climb in between is a dark moment. backwoods.js has the way it goes.
import * as THREE from 'three';
import { Kit, kitMat, board, shell } from './resort.js';
import { bus, busWheel, hulls, AXLES, WHEEL } from './villageview.js';
import { ways, HALT, HUT, GATE, TURN, woods } from './backwoods.js';
import { clamp, smooth } from './mountain.js';
import { wrap } from './physics.js';
const TOP = 9, QUICK = 17, DOOR = [1.05, 1.87], REACH = 7, PLAIN = 0, WOOD = 1, SNOW = 2, SHINY = 8, NIGHT = 11;
export class Shuttle {
  constructor(scene, world) {
    this.w = world; this.q = {}; this.ways = ways(); const mat = kitMat(), hull = hulls(shell), mesh = (k, on, cast = true) => { const m = new THREE.Mesh(k.geo(), mat); m.castShadow = cast; m.receiveShadow = true; on.add(m); return m; };
    this.grp = new THREE.Group(); this.grp.rotation.order = 'YXZ'; scene.add(this.grp); this.body = new THREE.Group(); this.grp.add(this.body);
    const full = new Kit().at(0, 0, 0), far = new Kit().at(0, 0, 0); bus(full, hull, true); bus(far, hull, false); for (const e of [-1, 1]) full.box(e * .70, .93, 3.72, .24, .11, .02, 0xfff4d8, NIGHT).box(e * .84, 1.1, -3.72, .10, .30, .02, 0xff2a1c, NIGHT); full.box(0, 2.44, 2.93, 1.0, .20, .05, 0x15181b, SHINY, 0, -.35);
    this.full = mesh(full, this.body); this.plain = mesh(far, this.body, false); this.signs = [-1, 1].map(e => { const b = board('VALLEY  SHUTTLE', 3.2, .5, '#1f4f7a', '#ffffff'); b.position.set(e * 1.045, 1.06, -.4); b.rotation.y = e * Math.PI / 2; this.body.add(b); return b; });
    this.wheels = AXLES.flatMap((z, i) => [-1, 1].map(e => { const k = new Kit().at(0, 0, 0); busWheel(k, e, true); const g = new THREE.Group(); g.position.set(e * 1.05, .46, z); g.add(mesh(k, g)); this.grp.add(g); return { g, m: g.children[0], front: !!i }; }));
    this.stops(scene, mesh); this.reset();
  }
  g(x, z) { return this.w.sample(x, z, this.q).h; }
  reset() { this.end = 'lodge'; this.s = this.ways.lodge.stop; this.v = 0; this.phase = 'stop'; this.t = 0; this.far = 0; this.spin = 0; this.news = null; this.now = this.pose(this.s); this.was = { ...this.now }; }
  // Standing on both axles, wherever they are on the way
  pose(s) { const { way } = this.ways[this.end], [ax, az] = way.at(s + AXLES[1]), [bx, bz] = way.at(s + AXLES[0]), a = this.g(ax, az), b = this.g(bx, bz), yaw = Math.atan2(ax - bx, az - bz), L = Math.hypot(ax - bx, az - bz) || 1, t = -AXLES[0] / (AXLES[1] - AXLES[0]), x = bx + (ax - bx) * t, z = bz + (az - bz) * t, c = Math.cos(yaw), n = Math.sin(yaw), l = this.g(x + c, z - n), r = this.g(x - c, z + n); return { x, z, y: b + (a - b) * t - .05, yaw, pitch: -Math.atan((a - b) / L), roll: Math.atan((l - r) / 2) * .8 }; }
  spot(X, Z, p = this.now) { const c = Math.cos(p.yaw), n = Math.sin(p.yaw); return [p.x + c * X + n * Z, p.z - n * X + c * Z]; }
  near(r) { return this.phase === 'stop' && !r.lift && !r.sled && !r.fall && !r.air && Math.hypot(r.x - this.now.x, r.z - this.now.z) < REACH; }
  busy() { return this.phase !== 'stop'; }
  board(r) {
    if (!this.near(r)) return null; if (r.speed > 5) return 'Slow down for the bus'; const p = this.now, dx = r.x - p.x, dz = r.z - p.z, X = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw), Z = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw), way = [];
    if (X < 1.2) { const f = Z > -.5 ? 1 : -1; if (Math.abs(Z) < 4.4) way.push([Math.min(X, -1.8), f * 4.9]); way.push([1.9, f * 4.9]); } way.push([2.1, DOOR[1]], [1.35, DOOR[1]]);
    r.lift = { bus: true, phase: 'walk', walk: !!r.walk, way, v: Math.min(r.speed, 2), want: 1, look: .35 }; Object.assign(r, { edge: 0, edgeRate: 0, brake: 0, tuck: 0, hold: 0, pop: 0, charge: 0, skid: 0, spin: 0, flip: 0, sw: false, aloft: false, jumpWait: true, crouch: 0 }); this.phase = 'load'; this.t = 0; return 'on';
  }
  // The dark moment in the middle: now it's coming up to the other stop
  swap(r) { this.end = this.end === 'lodge' ? 'woods' : 'lodge'; this.s = this.ways[this.end].from; this.v = 7; this.phase = 'arrive'; this.t = 0; this.now = this.pose(this.s); this.was = { ...this.now }; if (r.lift?.bus) { this.sit(r, 0); r.prev = { x: r.x, y: r.y, z: r.z }; r.lift.look = .3; } }
  sit(r, dt) { const [x, z] = this.spot(.4, .6), y = this.now.y + 1.0; if (dt) { r.vx = clamp((x - r.x) / dt, -25, 25); r.vz = clamp((z - r.z) / dt, -25, 25); } else r.vx = r.vz = 0; r.vy = 0; r.x = x; r.z = z; r.y = y; r.heading = this.now.yaw; r.speed = this.v; r.air = true; r.airTime = r.landed = r.bars = r.vf = 0; this.w.sample(x, z, r.snow); r.alt = 1; }
  // One tick. Returns 'off' as you step down
  step(r, dt, input) {
    Object.assign(this.was, this.now); this.t += dt; const R = r.lift?.bus ? r.lift : null, E = this.ways[this.end];
    if (this.phase === 'stop') { this.push(r); if ((this.look = (this.look || 0) - dt) < 0) { this.look = 1; const want = r.x < -380 && r.z > 2200 && r.z < 2720 ? 'woods' : 'lodge', d = k => { const [x, z] = this.ways[k].way.at(this.ways[k].stop); return Math.hypot(x - r.x, z - r.z); }; if (want !== this.end && !r.lift && d(this.end) > 430 && d(want) > 330) { this.end = want; this.s = this.ways[want].stop; this.now = this.pose(this.s); this.was = { ...this.now }; } } return null; }
    if (R) R.look = clamp(R.look - clamp(input?.steer || 0, -1, 1) * 1.2 * dt, -2.8, 2.8);
    if (R?.phase === 'walk') { const [X, Z] = this.spot(...R.way[0]), dx = X - r.x, dz = Z - r.z, d = Math.hypot(dx, dz), last = R.way.length === 1; R.v += clamp((last ? Math.min(2, .3 + d * 1.6) : 2.2) - R.v, -5 * dt, 2.5 * dt); const m = Math.min(d, R.v * dt); this.slide(r, r.x + dx / (d || 1) * m, r.z + dz / (d || 1) * m, d > .3 ? Math.atan2(dx, dz) : r.heading, dt); if (d < (last ? .08 : .45)) { R.way.shift(); if (last) { R.phase = 'ride'; this.t = 0; return 'in'; } } return null; }
    const cruise = R && input?.tuck > .3 ? QUICK : TOP;
    if (this.phase === 'load' && this.t > 1.1) { this.phase = 'go'; this.t = 0; }
    if (this.phase === 'go') { this.drive(Math.min(cruise, this.bend()), dt); if (this.s >= E.to - 4 && !this.news && !this.dark) { this.dark = 1; this.news = 'dark'; } if (this.s >= E.way.L - 4) this.v = 0; }
    else if (this.phase === 'arrive') { this.dark = 0; const left = E.stop - this.s; this.drive(Math.min(cruise, this.bend(), Math.sqrt(Math.max(0, 2 * 1.25 * left)) + .12), dt); if (left < .05) { this.v = 0; this.phase = 'open'; this.t = 0; } }
    else if (this.phase === 'open' && this.t > .9) { this.phase = 'stop'; this.t = 0; if (R) { const [x, z] = this.spot(DOOR[0] + .95, DOOR[1]), h = this.now.yaw - .15; r.lift = null; this.w.sample(x, z, r.snow); Object.assign(r, { x, z, y: r.snow.h, heading: h, vx: 0, vz: 0, vy: 0, speed: 0, air: false, alt: 0, airTime: 0, safe: 1, vf: 0 }); return 'off'; } }
    if (R) this.sit(r, dt); return null;
  }
  // As fast as the bend in front allows
  bend() { const { way } = this.ways[this.end]; let v = 99; for (const d of [2, 8, 15]) { const [a, b] = way.at(this.s + d), [c, e] = way.at(this.s + d + 4), [f, g] = way.at(this.s + d + 8), k = Math.abs(wrap(Math.atan2(f - c, g - e) - Math.atan2(c - a, e - b))) / 4; v = Math.min(v, Math.sqrt(1.9 / Math.max(k, .002)) + d * .12); } return v; }
  drive(want, dt) { const a = clamp((want - this.v) * 1.4, -2.2, 1.5); this.acc = (this.acc || 0) + (a - (this.acc || 0)) * (1 - Math.exp(-dt * 4)); this.v = Math.max(0, Math.min(Math.max(want, this.v - 2.2 * dt), this.v + (a < 0 ? a : this.acc) * dt)); this.s += this.v * dt; this.spin += this.v * dt / WHEEL; const y = this.now.yaw; this.now = this.pose(this.s); this.yv = (this.yv || 0) + (wrap(this.now.yaw - y) / dt - (this.yv || 0)) * (1 - Math.exp(-dt * 5)); }
  // Solid, so you walk or slide round it
  push(r) { if (r.lift || Math.abs(r.x - this.now.x) > 8 || Math.abs(r.z - this.now.z) > 8) return; for (const o of [-2.9, -1.45, 0, 1.45, 2.9]) { const [x, z] = this.spot(0, o), dx = r.x - x, dz = r.z - z, d = Math.hypot(dx, dz), m = 1.45; if (d >= m || d < .01) continue; const nx = dx / d, nz = dz / d, vn = r.vx * nx + r.vz * nz; r.x += nx * (m - d); r.z += nz * (m - d); if (vn < 0) { r.vx -= vn * nx; r.vz -= vn * nz; if (r.vf > 0) r.vf *= .9; } } }
  slide(r, x, z, yaw, dt) { const ox = r.x, oy = r.y, oz = r.z; r.x = x; r.z = z; this.w.sample(x, z, r.snow); r.y += (r.snow.h - r.y) * Math.min(1, dt * 10); r.heading = wrap(r.heading + clamp(wrap(yaw - r.heading), -3.2 * dt, 3.2 * dt)); r.vx = (x - ox) / dt; r.vz = (z - oz) / dt; r.vy = (r.y - oy) / dt; r.speed = Math.hypot(r.vx, r.vz); r.vf = r.lift.walk ? r.speed : 0; if (r.lift.walk) r.gait += r.speed / 1.4 * dt; r.air = false; r.alt = r.airTime = r.landed = 0; r.load = 1; }
  update(a, dt, time, spray, cam) {
    const p = this.now, q = this.was, G = this.grp, d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); G.visible = d < 1100; if (!G.visible) return; const near = d < 70; this.full.visible = near; this.plain.visible = !near; for (const b of this.signs) b.visible = d < 260; for (const w of this.wheels) w.g.visible = d < 260;
    G.position.set(q.x + (p.x - q.x) * a, q.y + (p.y - q.y) * a, q.z + (p.z - q.z) * a); G.rotation.set(q.pitch + (p.pitch - q.pitch) * a, q.yaw + wrap(p.yaw - q.yaw) * a, q.roll + (p.roll - q.roll) * a, 'YXZ');
    const k = 1 - Math.exp(-dt * 3), on = this.busy(), v = this.v; this.dip = (this.dip || 0) + ((on ? this.acc || 0 : 0) * -.011 - (this.dip || 0)) * k; this.lean = (this.lean || 0) + ((this.yv || 0) * v * .012 - (this.lean || 0)) * k; this.body.rotation.set(this.dip, 0, this.lean); this.body.position.y = on ? .0025 * Math.sin(time * 47) + .006 * Math.sin(time * 9.1) * Math.min(1, v / 5) : 0;
    const st = clamp((this.yv || 0) * 4.75 / Math.max(2, v), -.55, .55) * (on ? 1 : 0); for (const w of this.wheels) { w.g.rotation.y = w.front ? st : 0; w.m.rotation.x = this.spin; }
    if (on && v > 1 && d < 120) { this.em = (this.em || 0) + dt * v * 1.6; while (this.em > 1) { this.em--; const R = Math.random, e = R() < .5 ? -1 : 1, [x, z] = this.spot(e * .95, AXLES[0] - .4), c = Math.sin(p.yaw), n = Math.cos(p.yaw); spray.puff(x, p.y + .12, z, c * v * .3 + (R() - .5), .5 + .9 * R(), n * v * .3 + (R() - .5), .25 + .4 * R(), .5 + .5 * R(), .16 + .14 * R(), .9); } }
  }
  // A shelter at each end, and a sign at the top of the run
  stops(scene, mesh) {
    const k = new Kit(), post = (x, z, h) => k.tube([x, -.6, z], [x, h, z], .075, .07, 0x5b4531, WOOD, 8);
    for (const [s, text] of [[HALT, 'Shuttle to Backwoods'], [HUT, 'Shuttle to the lodge']]) { const y = this.g(s.x, s.z); k.at(s.x, y, s.z, s.yaw); for (const e of [-1, 1]) { post(e * 1.65, -.7, 2.15); post(e * 1.65, .7, 2.45); for (let i = 0; i < 6; i++) k.box(e * 1.65, .28 + i * .235, 0, .045, .205, 1.36, i % 2 ? 0x7d6246 : 0x86694a, WOOD); } for (let i = 0; i < 8; i++) k.box(0, .28 + i * .235, -.72, 3.3, .205, .045, i % 3 ? 0x7d6246 : 0x86694a, WOOD);
      k.box(0, .47, -.42, 2.9, .07, .42, 0xa9824f, WOOD); for (const e of [-1.1, 0, 1.1]) k.box(e, .2, -.42, .08, .5, .34, 0x5b4531, WOOD); k.box(0, 2.36, 0, 3.8, .09, 2.0, 0x5a4634, WOOD, 0, -.20).box(0, 2.55, -.02, 3.86, .28, 2.02, 0xffffff, SNOW, 0, -.20).box(0, 2.22, .98, 3.5, .16, .06, 0x5a4634, WOOD);
      k.box(1.3, 1.92, -.60, .12, .20, .12, 0xffb45a, NIGHT).box(1.3, 2.05, -.60, .17, .03, .17, 0x23272b); for (const e of [-1, 1]) k.tube([e * .9, 2.45, .86], [e * .9, 2.72, .98], .03, .03, 0x3a3f43, PLAIN, 6);
      const b = board(text, 2.5, .42, '#1f4f7a', '#ffffff'), c = Math.cos(s.yaw), n = Math.sin(s.yaw); b.position.set(s.x + n * 1.05, y + 2.86, s.z + c * 1.05); b.rotation.y = s.yaw; scene.add(b); }
    { const x = GATE.x + 6.6, z = GATE.z + 2, y = this.g(x, z), r = Math.PI + .25, b = board('Backwoods', 2.6, .7, '#2f5d3a', '#ffffff'); b.position.set(x + Math.sin(r) * .1, y + 1.85, z + Math.cos(r) * .1); b.rotation.y = r; scene.add(b); k.at(x, y, z, r); for (const e of [-1, 1]) post(e * 1.0, 0, 2.3); k.box(0, 2.38, 0, 2.5, .16, .26, 0xffffff, SNOW); }
    mesh(k, scene);
  }
}
