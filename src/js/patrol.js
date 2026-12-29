// Ski patrol work. Four posts on the mountain, and now and then a call on the radio: someone's lost in the trees, someone's hurt and needs
// taking down, or a slope wants setting off before anyone rides under it. Yes is Q, the same as for the crew.
import * as THREE from 'three';
import { Kit, kitMat, board, shell } from './resort.js';
import { hulls } from './villageview.js';
import { PISTES, END_Z, halfW, pisteDist, clamp, smooth, rng } from './mountain.js';
import { route } from './dares.js';
import { cleared } from './layout.js';
import { parkAt, wildAt } from './park.js';
import { secretClear } from './secrets.js';
import { naturalClear } from './natural.js';
import { backClear } from './backwoods.js';
import { denNear } from './den.js';
import { wrap } from './physics.js';
import { POSTS } from './posts.js';
const FIRST = { find: 200, sled: 250, cut: 250 }, AGAIN = { find: 120, sled: 150, cut: 150 }, GOAL = { find: 'lost', sled: 'rescue', cut: 'cut' }, WOOD = 1, SNOW = 2, METAL = 6, MATTE = 7, SHINY = 8;
const ASK = { find: ['A skier hasn’t come back from the trees. Can you look for them?', 'Someone’s lost off the side of the run. Can you help us search?'], sled: ['Someone’s hurt their knee below you. Can you take the rescue sled down?', 'Skier down, not badly hurt. Can you bring them in on the sled?'], cut: ['There’s a loaded slope below you. Can you set it off before anyone rides under it?', 'New snow on a steep one down there. Can you bring it down for us?'] };
const near = (a, x, z) => Math.hypot(a.x - x, a.z - z);

export class Patrol {
  constructor(scene, world, goals, slides, folk) {
    this.w = world; this.goals = goals; this.sl = slides; this.folk = folk; this.R = rng(Date.now() & 0xffffff); this.q = {}; this.on = this.offer = null; this.wait = 200; this.last = ''; this.line = ''; this.lineT = 0; this.who = null; this.toot = 0;
    const mat = kitMat(), mesh = k => { const m = new THREE.Mesh(k.geo(), mat); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
    // The sled itself, once empty and once with someone wrapped up in it
    this.sled = new THREE.Group(); this.sled.rotation.order = 'YXZ'; scene.add(this.sled); { const k = new Kit().at(0, 0, 0); toboggan(k); const a = mesh(k), p = new Kit().at(0, 0, 0); patient(p); const b = mesh(p); this.sled.add(a, b); this.body = b; this.sled.visible = false; }
    this.bars = mesh(new Kit().at(0, 0, 0).tube([0, 0, 0], [0, 0, 1], .017, .017, 0xc9ced1, METAL, 7)); this.bars2 = this.bars.clone(); scene.add(this.bars2); this.bars.visible = this.bars2.visible = false;
    // Skis crossed in the snow: the sign for someone hurt, or someone who wants finding
    { const k = new Kit().at(0, 0, 0); for (const e of [-1, 1]) for (const o of [0]) k.box(0, .72, e * .02, .085, 1.66, .018, e > 0 ? 0xc8321f : 0x2f6fae, SHINY, e * .52); this.cross = mesh(k); this.cross.visible = false; }
    { const k = new Kit(); for (const p of POSTS) { const y = this.g(p.x, p.z), b = board('Ski patrol', 1.9, .55, '#b3261e', '#ffffff'), c = Math.cos(p.yaw), n = Math.sin(p.yaw); b.position.set(p.x + n * .1, y + 1.95, p.z + c * .1); b.rotation.y = p.yaw; scene.add(b); k.at(p.x, y, p.z, p.yaw); for (const e of [-1, 1]) k.tube([e * .78, -.5, 0], [e * .78, 2.36, 0], .06, .055, 0x5b4531, WOOD, 7); k.box(0, 2.30, 0, 1.95, .12, .2, 0xffffff, SNOW).box(0, 1.30, .02, 1.1, .5, .04, 0x7d6246, WOOD).box(-.25, 1.31, .046, .30, .38, .006, 0xf2efe6, MATTE).box(.22, 1.33, .046, .34, .26, .006, 0xe6e0c8, MATTE);
      const [x, z] = [p.x + c * 1.9 * p.e - n * .3, p.z - n * 1.9 * p.e - c * .3]; k.at(x, this.g(x, z) + .02, z, p.yaw + .25 * p.e); toboggan(k); } mesh(k); }
  }
  g(x, z) { return this.w.sample(x, z, this.q).h; }
  say(t, s = 6) { this.line = t; this.lineT = s; }
  post(r) { return !this.on && !this.offer && POSTS.find(p => near(p, r.x, r.z) < 9); }
  pay(k) { return this.goals.done.has(GOAL[k]) ? AGAIN[k] : FIRST[k]; }

  // --- What there is to do from here, or null if there's nothing within reach
  idea(k, p) {
    const R = this.R, q = this.q, w = this.w, open = (x, z, r) => { let ok = true; w.near(x, z, r + 2, o => { if (Math.hypot(o.x - x, o.z - z) < o.rad + r) ok = false; }); return ok; };
    const taken = (x, z) => cleared(x, z) || secretClear(x, z) || naturalClear(x, z) || backClear(x, z) || wildAt(x, z) || parkAt(x, z, 14) || denNear(x, z, 60) || this.sl.w.rush;
    if (k === 'sled') { const z = p.z + 260 + 260 * R(), run = Math.abs(p.x - PISTES[0](p.z)) < Math.abs(p.x - PISTES[1](p.z)) ? 0 : 1, to = POSTS.find(o => o.z > z + 330); if (!to) return null; for (let i = 0; i < 8; i++) { const Z = z + i * 14, e = i & 1 ? 1 : -1, x = PISTES[run](Z) + e * (halfW(Z) - 2.5); if (parkAt(x, Z, 10) || !open(x, Z, 1.5) || POSTS.some(o => near(o, x, Z) < 40)) continue; return { k, x, z: Z, to }; } return null; }
    if (k === 'find') { for (let i = 0; i < 26; i++) { const z = p.z + 330 + 420 * R(), x = p.x + (R() - .5) * 2 * Math.min(330, (z - p.z) * .6); if (Math.abs(x) > 640 || z > END_Z - 260 || z < 1150) continue; const d = pisteDist(x, z); if (d < halfW(z) + 32 || d > 230 || taken(x, z) || !open(x, z, 2.2)) continue; w.sample(x, z, q); if (Math.hypot(q.hx, q.hz) > .5 || q.rock > .1) continue; let trees = 0; w.near(x, z, 16, o => { if (o.rad < .5) trees++; }); if (trees < 3 || !route(w, p.x, p.z, { x, z, yaw: 0 })) continue; const a = R() * 6.28, m = 12 + 26 * R(); return { k, x, z, ax: x + Math.sin(a) * m, az: z + Math.cos(a) * m, r: 62 }; } return null; }
    const sl = this.sl, s = {}; for (let i = 0; i < 70; i++) { const z = p.z + 200 + 520 * R(), x = p.x + (R() - .5) * 2 * Math.min(300, (z - p.z) * .7); if (z > 3300 || Math.abs(x) > 640 || !sl.loaded(x, z) || !sl.runs(x, z)) continue; sl.slope(x, z, s); const g = Math.hypot(s.hx, s.hz), ux = s.hx / g, uz = s.hz / g; if (uz > -.5) continue; const X = x + ux * 39, Z = z + uz * 39; if (Z < p.z + 150 || taken(X, Z) || !open(X, Z, 2.5)) continue; sl.slope(X, Z, s); if (Math.hypot(s.hx, s.hz) > .72 || s.rock > .1) continue; let n = 0; for (let a = -20; a <= 20; a += 4) for (let d = 0; d < 26; d += 4) if (sl.holds(x + ux * d - uz * a, z + uz * d + ux * a)) n++; if (n < 52 || !route(w, p.x, p.z, { x: X, z: Z, yaw: 0 })) continue; return { k, x: X, z: Z, sx: x, sz: z }; } return null;
  }
  // First the one that suits the morning, then whatever there is
  pick(p, early) { const l = ['find', 'sled'].sort(() => this.R() - .5); early ? l.unshift('cut') : l.push('cut'); if (l[0] === this.last) l.push(l.shift()); for (const k of l) { if (k === 'find' && p.z < 700 || k === 'cut' && this.sl.on) continue; const o = this.idea(k, p); if (o) return o; } return null; }
  prompt() { const f = this.offer; return f && `Ski patrol: “${f.text}” Q says yes, for $${this.pay(f.k)}`; }
  propose(p, early) { const o = this.pick(p, early); if (!o) return false; this.offer = { ...o, t: 15, text: ASK[o.k][this.R() * 2 | 0] }; return true; }
  take(p) { const f = this.offer; if (!f) return false; this.offer = null; this.on = { ...f, t: 0, falls: p.falls, care: 100, step: 0 }; this.set(this.on); return true; }
  // Someone sitting in the snow, and their skis
  set(o) {
    this.clear(); if (o.k === 'cut') return; const y = this.g(o.x, o.z); if (!this.who) { this.who = { x: 0, y: -999, z: 0, ry: 0, c: [0xe0a31c, 0x2b3a55, 0xd8dcdc], board: false, pose: 8, bare: true, size: 1 }; this.folk.push(this.who); } Object.assign(this.who, { x: o.x, z: o.z, y: y + .42, ry: this.R() * 6.28, c: [[0xe0a31c, 0x2b3a55, 0xd8dcdc], [0xc2452d, 0x33383c, 0x2d6f9e], [0x3f8f7a, 0x4a3f5c, 0xe5e1d8]][this.R() * 3 | 0] });
    const a = this.who.ry + 1.2, x = o.x + Math.sin(a) * 1.9, z = o.z + Math.cos(a) * 1.9; this.cross.position.set(x, this.g(x, z), z); this.cross.rotation.y = 0; this.cross.visible = true;
  }
  clear() { if (this.who) { this.who.y = -999; this.who.z = -9999; } this.cross.visible = false; this.sled.visible = this.bars.visible = this.bars2.visible = false; }
  towing() { return this.on?.k === 'sled' && this.on.step === 1; }
  end(won, text) {
    const o = this.on; this.on = null; this.wait = 190 + 90 * this.R(); this.last = o.k; this.left = won && o.k === 'find' ? { x: o.x, z: o.z } : null; if (!this.left) { const seen = o.k === 'sled' && o.step === 0 && !won; if (!seen) this.clear(); else this.left = { x: o.x, z: o.z }; } if (text) this.say(text); if (!won) return 'lost';
    if (this.goals.done.has(GOAL[o.k])) { const n = Math.round(AGAIN[o.k] * (o.k === 'sled' ? Math.max(.3, o.care / 100) : 1) / 5) * 5; this.goals.earn(n, { find: 'Lost skier found', sled: 'Rescue sled brought in', cut: 'Slope made safe' }[o.k]); } else this.goals.win(GOAL[o.k]); return 'won';
  }
  // One tick. `free`: nothing else going on. `early`: morning, or after a night of snow
  step(p, crew, dt, free, early) {
    this.lineT -= dt; if (this.left && near(this.left, p.x, p.z) > 260) { this.left = null; this.clear(); }
    if (this.offer) { if ((this.offer.t -= dt) < 0 || !free && !this.offer.post) { this.offer = null; this.wait = 120; } return; }
    const o = this.on; if (!o) { if (free && p.speed > 5 && (this.wait -= dt) < 0) { this.wait = 6; if (this.propose(p, early)) return 'offer'; } return; }
    o.t += dt; if (this.sl.quiet < 20 && o.k === 'cut' && !o.step) this.sl.quiet = 20; const d = near(o, p.x, p.z);
    if (o.k === 'find') {
      if (!o.close && near({ x: o.ax, z: o.az }, p.x, p.z) < o.r) { o.close = 1; this.say('You’re in the search area. Stop and listen for a whistle', 5); }
      if ((this.toot -= dt) < 0) { this.toot = 3.1; if (d < 190) this.blow = { v: clamp(1.15 - d / 190, .05, 1) ** 1.6, x: o.x, z: o.z }; }
      if (d < 7 && p.speed < 3.5 && !p.fall && !p.air) { this.who.ry = Math.atan2(p.x - o.x, p.z - o.z); return this.end(true, 'Found: “Am I glad to see you.” Cold, but fine. Patrol will bring them down'); }
      if (p.z > o.z + 420 || o.t > 900) return this.end(false, 'Ski patrol: “No luck? We’ll send someone else in. Thanks for looking”'); return;
    }
    if (o.k === 'sled') {
      if (!o.step) { if (d < 7.5 && p.speed < 2.5 && !p.fall && !p.air && !p.lift) { if ((o.load = (o.load || 0) + dt) > 1.6) { o.step = 1; o.falls = p.falls; o.v = 0; this.who.y = -999; this.who.z = -9999; this.cross.visible = false; const h = p.heading; Object.assign(o, { tx: p.x - Math.sin(h) * this.gap(p), tz: p.z - Math.cos(h) * this.gap(p), svx: 0, svz: 0 }); this.sled.visible = true; this.pull(p, o, dt); this.say(`Take them down to the patrol post, ${Math.round((o.to.z - p.z) / 10) * 10} m below. Gently: no falls, no big jumps, under 50 km/h`, 7); return 'loaded'; } } else o.load = 0; if (p.z > o.z + 260) return this.end(false, 'Ski patrol: “You rode past them. We’ll send another sled”'); return; }
      this.pull(p, o, dt); if (p.falls > o.falls) { o.falls = p.falls; o.care -= 22; this.say('“Ow! Careful!”', 2.5); } if (p.landed > 4 && !o.bump) { o.bump = 1; o.care -= 2.2 * p.landed; if (p.landed > 6) this.say('“Easy on the jumps!”', 2.2); } else if (!p.landed) o.bump = 0; if (p.speed > 50 / 3.6) { o.care -= (p.speed - 50 / 3.6) * 1.1 * dt; if (!o.told && p.speed > 15.5) { o.told = 1; this.say('“Not so fast!”', 2.2); } } o.care = clamp(o.care, 0, 100);
      if (near(o.to, p.x, p.z) < 17 && p.speed < 3 && !p.air && !p.fall) return this.end(true, o.care > 80 ? 'At the post: “Smoothest ride I’ve had all day. Thank you”' : o.care > 40 ? 'At the post: “Bumpy, but I’m here. Thank you”' : 'At the post: “Next time I’ll walk”'); if (p.z > o.to.z + 240 && !p.lift) return this.end(false, 'Ski patrol: “You went past the post. We’ve got them from here”'); return;
    }
    // Ride onto the top edge, and it goes below you
    if (!o.step) { const L = Math.hypot(o.x - o.sx, o.z - o.sz), ux = (o.x - o.sx) / L, uz = (o.z - o.sz) / L, up = (p.x - o.sx) * ux + (p.z - o.sz) * uz, ac = Math.abs((p.x - o.sx) * uz - (p.z - o.sz) * ux); if (up > 27 && up < 50 && ac < 22 && !p.air && !p.fall) { const hold = this.sl.start({ x: o.sx, z: o.sz }, 12); if (!hold) return this.end(false, 'Ski patrol: “It’s settled by itself. Leave that one”'); o.step = 1; o.at = o.t; this.sl.news = null; for (const c of crew) c.wait = 1; return 'cut'; } if (p.z > o.z + 60 && d > 40) return this.end(false, 'Ski patrol: “You’re under it now, so leave it alone. We’ll do it later”'); return; }
    if (this.sl.held) o.caught = 1; if (!this.sl.on && o.t > o.at + 3) return o.caught ? this.end(false, 'Ski patrol: “Next time stay above it!”') : this.end(true, 'Ski patrol: “That’s it down, and nobody under it. Nice work”');
  }
  gap(p) { return p.sled ? 3.4 : 2.35; }
  // The sled swings along behind on its bars: it can't get further off or closer, and it would rather slide downhill than sideways
  pull(p, o, dt) {
    const L = this.gap(p) + (o.pad || 0), q = this.w.sample(o.tx, o.tz, this.q), hx = q.hx, hz = q.hz; o.svx += -hx * 5 * dt; o.svz += -hz * 5 * dt; const yaw = o.yaw ?? p.heading, c = Math.cos(yaw), n = Math.sin(yaw), side = o.svx * c - o.svz * n, k = 1 - Math.exp(-dt * 5); o.svx -= side * c * k; o.svz += side * n * k; const ox = o.tx, oz = o.tz; o.tx += o.svx * dt; o.tz += o.svz * dt; let dx = o.tx - p.x, dz = o.tz - p.z, d = Math.hypot(dx, dz) || 1;
    // Held behind you even when it wants to come past
    const h = p.sled || p.speed < 2 ? p.heading : Math.atan2(p.vx, p.vz), a = wrap(Math.atan2(-dx, -dz) - h), m = clamp(a, -1.15, 1.15), b = h + a + (m - a) * Math.min(1, dt * 6); o.tx = p.x - Math.sin(b) * L; o.tz = p.z - Math.cos(b) * L; if (dt) { o.svx = clamp((o.tx - ox) / dt, -40, 40); o.svz = clamp((o.tz - oz) / dt, -40, 40); } o.yaw = b; o.was = o.now; const f = this.g(o.tx + Math.sin(b) * .9, o.tz + Math.cos(b) * .9), r = this.g(o.tx - Math.sin(b) * .9, o.tz - Math.cos(b) * .9), l = this.g(o.tx + Math.cos(b) * .35, o.tz - Math.sin(b) * .35), e = this.g(o.tx - Math.cos(b) * .35, o.tz + Math.sin(b) * .35); const y = (f + r) / 2; o.ty = o.ty === undefined ? y : Math.max(y, o.ty + Math.max(-9 * dt, (o.vy = (o.vy || 0) - 9.8 * dt) * dt)); if (o.ty <= y + .001) o.vy = o.was ? clamp((y - o.was.y) / (dt || 1), -12, 12) : 0; o.now = { x: o.tx, y: o.ty, z: o.tz, yaw: b, pitch: -Math.atan((f - r) / 1.8), roll: Math.atan((l - e) / .7) }; o.was ||= o.now;
  }
  update(a, dt, P, r) {
    const o = this.on; if (!this.towing() || !o.now) return; const s = o.now, w = o.was, S = this.sled; S.position.set(w.x + (s.x - w.x) * a, w.y + (s.y - w.y) * a + .02, w.z + (s.z - w.z) * a); S.rotation.set(w.pitch + (s.pitch - w.pitch) * a, w.yaw + wrap(s.yaw - w.yaw) * a, w.roll + (s.roll - w.roll) * a, 'YXZ'); S.updateMatrixWorld();
    // The two bars run from the sled's nose to your hands, or to the back of the machine
    const A = new THREE.Vector3(), B = new THREE.Vector3(), h = o.yaw, up = r.sled ? .42 : .74; for (const [m, e] of [[this.bars, 1], [this.bars2, -1]]) { m.visible = true; A.set(e * .24, .26, 1.02).applyMatrix4(S.matrixWorld); const back = r.sled ? 1.62 : .34; B.set(P.x - Math.sin(h) * back + Math.cos(h) * e * .27, P.y + up, P.z - Math.cos(h) * back - Math.sin(h) * e * .27); m.position.copy(A); m.scale.set(1, 1, A.distanceTo(B)); m.lookAt(B); }
  }
  // Where to point you, and what to call it
  target(p) { const o = this.on; if (!o) return null; if (o.k === 'find') { const c = near({ x: o.ax, z: o.az }, p.x, p.z) < o.r; return c && near(o, p.x, p.z) > 26 ? null : c ? { x: o.x, z: o.z, name: 'Skier' } : { x: o.ax, z: o.az, name: 'Search area' }; } if (o.k === 'sled') return o.step ? { x: o.to.x, z: o.to.z, name: 'Patrol post' } : { x: o.x, z: o.z, name: 'Injured skier' }; return o.step ? null : { x: o.x, z: o.z, name: 'Top of the slope' }; }
  status(p) {
    const o = this.on; if (!o) return null; const T = this.target(p), m = T ? `${Math.max(0, Math.round(near(T, p.x, p.z) / 10) * 10)} m` : '', d = near(o, p.x, p.z);
    if (o.k === 'find') return o.close ? [d < 26 ? 'Close' : d < 45 ? 'Loud' : d < 80 ? 'Clear' : 'Faint', 'Follow the whistle', d < 26 ? 'Stop next to them' : ''] : [m, 'Find the lost skier', 'Search area ahead']; if (o.k === 'sled') return o.step ? [m, 'Take them to the post', `Comfort ${Math.round(o.care)}%`] : [m, 'Reach the injured skier', d < 40 ? 'Stop next to them' : '']; return o.step ? ['Wait', 'It’s coming down', 'Stay above it'] : [m, 'Ride to the top of the slope', d < 60 ? 'Stay above it' : ''];
  }
  reset() { this.on = this.offer = this.left = null; this.wait = Math.max(this.wait, 90); this.lineT = 0; this.clear(); }
}
// A rescue sled, nose towards +z: a shallow orange shell with runners and a rail along each side
function toboggan(k) {
  const hull = hulls(shell); hull(k, [[-1.02, .20, .07, .20, .5], [-.92, .29, .03, .24, .4], [-.3, .31, .02, .22, .35], [.45, .30, .02, .22, .35], [.82, .27, .06, .27, .45], [1.04, .17, .17, .33, .6]], 0xe0561a, SHINY, 20); k.box(0, .215, -.12, .50, .03, 1.62, 0x23282c, MATTE);
  for (const e of [-1, 1]) { k.tube([e * .30, .25, -.88], [e * .31, .29, .55], .016, .016, 0xc9ced1, METAL, 7).tube([e * .31, .29, .55], [e * .24, .26, 1.02], .016, .016, 0xc9ced1, METAL, 7); for (const z of [-.6, 0, .5]) k.tube([e * .30, .15, z], [e * .305, .28, z], .011, .011, 0xc9ced1, METAL, 6); k.box(e * .17, .01, -.1, .03, .05, 1.7, 0x2b3035, MATTE); }
}
// Wrapped in a blanket and strapped in, helmet at the back
function patient(k) {
  const hull = hulls(shell); hull(k, [[-.62, .20, .22, .46, .7], [-.45, .25, .21, .50, .65], [.05, .22, .21, .45, .65], [.5, .17, .21, .40, .65], [.70, .13, .22, .44, .7], [.78, .07, .26, .40, .8]], 0x2f5d8a, MATTE, 20); for (const z of [-.38, .04, .42]) hull(k, [[z - .03, .262 - .06 * smooth(-.4, .5, z), .20, .512 - .06 * smooth(-.5, .5, z), .62], [z + .03, .262 - .06 * smooth(-.4, .5, z), .20, .512 - .06 * smooth(-.5, .5, z), .62]], 0xe9b21c, MATTE, 20);
  hull(k, [[-.96, .05, .32, .42, .9], [-.92, .11, .26, .48, .95], [-.82, .138, .235, .505, 1], [-.72, .125, .245, .49, .95], [-.64, .07, .29, .43, .9]], 0xc8c4ba, SHINY, 18); k.box(0, .455, -.70, .19, .07, .11, 0x15181b, SHINY, 0, .5);
}
