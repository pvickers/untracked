// The old cabin, once it's yours: what it costs, what it needs doing, and how it looks each step of the way.
import * as THREE from 'three';
import { rooms, blocked, toWorld, indoors, FLOOR, CEIL, DOOR, WALL } from './cafe.js';
import { shellRoom, fireplace, doorKit, serving } from './interior.js';
import { CABIN } from './secrets.js';
import { SHOP } from './shop.js';
import { boardMesh } from './rider.js';
import { Faces, RIDER } from './faces.js';
export const PRICE = 400;
export const JOBS = [
  { id: 'fire', name: 'The fireplace', text: 'Sweep the chimney, patch the stone and light it', cost: 150, col: [0xff8a2c, 0x6c6862] },
  { id: 'room', name: 'Furniture', text: 'A bed to sleep in, an armchair, a table, a rug and some books', cost: 250, col: [0x7a2a22, 0xc9b48a] },
  { id: 'lights', name: 'Porch lights', text: 'A string of bulbs along the roof, lit after dark', cost: 200, col: [0xffd27a, 0x23303a] },
  { id: 'sled', name: 'Your own snowmobile', text: 'Always parked outside, in the colour you ride', cost: 600, col: [0xc4271f, 0x1b1d20] },
];
const PLAIN = 0, WOOD = 1, SNOW = 2, STONE = 4, METAL = 6, GLOSS = 9, LAMP = 10, NIGHT = 11, H0 = 1.1, TOP = 0x9a6a3c, DARK = 0x4a2d1a, LOG = 0x7d5533, RED = 0x8c2b22;
const BOARDS = SHOP.find(s => s[0] === 'board')[2];
const rgb = x => { const c = new THREE.Color(x); return [c.r, c.g, c.b]; };

export class Home {
  constructor(scene, world, resort, sleds, Kit, kitMat, old) {
    Object.assign(this, { scene, world, inn: resort.inside, sleds, Kit, kitMat, old }); this.room = rooms().find(r => r.kind === 'home'); this.jobs = new Set(); this.owned = false; this.solid0 = this.room.solid.slice(); this.puff = 0;
    this.y = world.sample(this.room.x, this.room.z, {}).h - .6; this.room.y = this.y + H0 + .02; this.door = toWorld(this.room, 0, this.room.hd + .6); this.out = toWorld(this.room, 0, this.room.hd + 3);
  }
  get done() { return JOBS.every(j => this.jobs.has(j.id)); }
  // Where you stand to talk about it: anywhere inside or close by, on your board or off it
  near(r, fast = 5) {
    if (r.sled || r.lift || r.fall || r.air || r.speed > fast) return false; if (Math.abs(r.x - this.room.x) > 14 || Math.abs(r.z - this.room.z) > 14) return false; const [u, w] = indoors(this.room, r.x, r.z), { hw, hd } = this.room;
    return Math.hypot(Math.max(0, Math.abs(u) - hw), Math.max(0, Math.abs(w) - hd)) < 5;
  }
  inside(r) { if (!this.owned || Math.abs(r.x - this.room.x) > 14 || Math.abs(r.z - this.room.z) > 14) return false; const [u, w] = indoors(this.room, r.x, r.z); return Math.abs(u) < this.room.hw && Math.abs(w) < this.room.hd; }
  // Put the saved state back, or take a new one
  set(owned, jobs = []) { if (owned && !this.owned) this.raise(); for (const j of jobs) if (!this.jobs.has(j)) this.fit(j); }
  mesh(k, mat = this.mat) { const m = new THREE.Mesh(k.geo(), mat); m.castShadow = m.receiveShadow = true; m.geometry.computeBoundingSphere(); this.scene.add(m); return m; }
  kit() { return new this.Kit().at(this.room.x, this.y, this.room.z, this.room.rot); }
  place(o, u, h, w, ry = 0) { const [x, z] = toWorld(this.room, u, w); o.position.set(x, this.room.y + h, z); o.rotation.y = this.room.rot + ry; this.scene.add(o); return o; }

  // New walls, windows, door and roof where the old ones stood
  raise() {
    this.owned = true; this.mat = this.kitMat(); if (this.old) this.old.visible = false; const r = this.room; r.shut = false; const k = this.kit(), g = this.kit(), w = r.hw * 2, d = r.hd * 2, y = H0, top = H0 + 2.9;
    shellRoom(k, g, { w, d, fl: 1, front: [-2.25, 2.25], blind: 1 }, LOG, 0);
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(a * (w / 2 - .02), (top + .4) / 2, b * (d / 2 - .02), .24, top - .4, .24, 0x5a3b22, WOOD);
    k.box(0, .75, 0, w + .06, .8, d + .06, 0x77736c, STONE);
    // Gables of short logs, then the roof with a winter's snow on it
    const R = w / 2 + .75, P = 1.95, E = d / 2 + .85, slope = P / (w / 2);
    for (const e of [-1, 1]) for (let i = 0; i < 8; i++) { const h = P * i / 8, half = w / 2 * (1 - i / 8); k.tube([-half, top + h + .10, e * (d / 2 - .12)], [half, top + h + .10, e * (d / 2 - .12)], .14, .14, i % 2 ? LOG : 0x74502f, WOOD, 7); }
    for (const e of [-1, 1]) { const eave = top + P + .16 - slope * R, a = [0, top + P + .16, -E], b = [0, top + P + .16, E], c = [e * R, eave, E], f = [e * R, eave, -E], up = (q, h) => [q[0] * 1.015, q[1] + h, q[2] * 1.015]; k.quad(a, b, c, f, rgb(0x5a3b22), WOOD).quad(up(a, .05), up(b, .05), up(c, .05), up(f, .05), rgb(0x5a3b22), WOOD);
      const N = 6, S = (i, z, lift) => { const t = i / N, x = e * R * 1.015 * t, h = lift ? .36 * Math.sqrt(Math.max(0, 1 - t ** 6)) + .08 : .02; return [x, top + P + .18 - slope * R * t + h, z * 1.02]; }; for (let i = 0; i < N; i++) k.quad(S(i, -E, 1), S(i, E, 1), S(i + 1, E, 1), S(i + 1, -E, 1), rgb(0xffffff), SNOW); for (const z of [-E, E]) for (let i = 0; i < N; i++) k.quad(S(i, z, 0), S(i + 1, z, 0), S(i + 1, z, 1), S(i, z, 1), rgb(0xffffff), SNOW);
      for (const z of [-E, E]) k.tube([0, top + P + .06, z], [e * R, eave - .1, z], .07, .07, RED, WOOD, 6); }
    // Shutters, a step, the wood pile and a chimney
    for (const u of [-2.25, 2.25]) for (const e of [-1, 1]) k.box(u + e * 1.18, y + 1.6, d / 2 + .04, .36, 1.75, .06, RED, WOOD); k.box(0, .72, d / 2 + .72, 2.3, .24, .84, 0x8d6b48, WOOD);
    for (let i = 0; i < 14; i++) { const c = i % 5, l = Math.floor(i / 5); k.tube([-w / 2 - .30 - l * 0, .78 + l * .24, -1.9 + c * .25 + l * .12], [-w / 2 - .95, .78 + l * .24, -1.9 + c * .25 + l * .12], .12, .12, 0x8a6540, WOOD, 7); }
    k.box(w / 2 - .30, top + 1.35, r.fire.w, .75, 3.0, .95, 0x7d7a74, STONE).box(w / 2 - .30, top + 2.9, r.fire.w, .92, .14, 1.12, 0x5c5953, STONE); this.top = [w / 2 - .30, top + 3.0, r.fire.w]; this.shell = this.mesh(k);
    const pane = new THREE.Mesh(g.geo(), this.inn.pane); pane.renderOrder = 22; this.scene.add(pane);
    // Inside, bare: a cold hearth, two lanterns, pegs for the boards
    const q = this.kit(), f = y + .02; fireplace(q, r.fire, f, false); for (const u of [-2.6, 2.6]) { q.tube([u, f + 2.40, r.ws[0]], [u, f + CEIL, r.ws[0]], .008, .008, 0x1b1d20, PLAIN, 4); q.box(u, f + 2.27, r.ws[0], .13, .20, .13, 0xffca80, LAMP).box(u, f + 2.39, r.ws[0], .18, .03, .18, 0x2b2420).box(u, f + 2.155, r.ws[0], .18, .03, .18, 0x2b2420); }
    for (let i = 0; i < BOARDS.length; i++) { const u = this.peg(i); q.box(u, f + 1.02, -r.hd + WALL + .10, .10, .05, .20, DARK, WOOD); for (const e of [-1, 1]) q.tube([u + e * .17, f + 1.62, -r.hd + WALL], [u + e * .17, f + 1.62, -r.hd + WALL + .16], .014, .014, DARK, WOOD, 6); } q.box(0, f + 1.62, -r.hd + WALL + .02, BOARDS.length * .56, .12, .04, DARK, WOOD);
    for (let i = 0; i < 4; i++) q.box(-DOOR - .35 - i * .2, f + 1.75, r.hd - WALL - .05, .03, .05, .1, 0x3a4046, METAL); q.box(-DOOR - .55, f + 1.32, r.hd - WALL - .13, .27, .72, .13, 0xb8382f, PLAIN, .03);
    const door = this.mesh(doorKit(this.Kit)); this.place(door, -DOOR, 0, r.hd - .15); this.inner = [this.mesh(q)]; this.entry = { r, parts: this.inner, door }; this.inn.list.push(this.entry); r.fire.cold = true;
    this.rack = BOARDS.map((b, i) => { const m = boardMesh(b); m.matrixAutoUpdate = false; const [x, z] = toWorld(r, this.peg(i), -r.hd + WALL + .105), a = r.rot, X = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), Y = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), Z = new THREE.Vector3(0, 1, 0); m.matrix.makeBasis(X.negate(), Y, Z).setPosition(x, f + this.y + 1.02 + .84 - .0, z); m.matrixWorldNeedsUpdate = true; this.scene.add(m); return m; });
  }
  peg(i) { return (i - (BOARDS.length - 1) / 2) * .56; }
  // Boards you own hang on the wall, except the one you're using
  hang(owned, on) { if (!this.rack) return; this.rack.forEach((m, i) => { const id = BOARDS[i].id, show = owned.has(id) && id !== on; m.visible = show; const at = this.inner.indexOf(m); if (show && at < 0) this.inner.push(m); if (!show && at >= 0) this.inner.splice(at, 1); }); }
  fit(id) {
    if (!this.owned || this.jobs.has(id)) return; this.jobs.add(id); const r = this.room, f = H0 + .02;
    if (id === 'fire') { r.fire.cold = false; const k = this.kit(); fireplace(k, r.fire, f, true, true); this.inner.push(this.mesh(k), this.place(this.inn.blaze(), r.fire.u, .14, r.fire.w, -Math.PI / 2)); }
    if (id === 'sled') { const [x, z] = toWorld(r, -r.hw - 1.7, 1.6); this.sleds.add([x, z, r.rot]); }
    if (id === 'lights') { const k = this.kit(), w = r.hw * 2, d = r.hd + .92, R = r.hw + .75, top = H0 + 2.9 + 1.95 + .1, sl = 1.95 / r.hw; for (const e of [-1, 1]) for (let i = 0; i < 9; i++) { const t = (i + .5) / 9, x = e * R * t, h = top - sl * R * t - .12 - .05 * Math.abs(Math.sin(i * 1.57)); k.box(x, h, d, .07, .09, .07, [0xff9a1c, 0xe8301a, 0x2f86e8, 0xffb838][(i + (e > 0 ? 1 : 0)) % 4], NIGHT).box(x, h + .06, d, .04, .04, .04, 0x20262b); }
      k.box(DOOR + .40, H0 + 2.0, r.hd + .16, .15, .24, .15, 0xffb35a, NIGHT).box(DOOR + .40, H0 + 2.14, r.hd + .16, .20, .03, .20, 0x2b2420).box(DOOR + .40, H0 + 1.86, r.hd + .16, .20, .03, .20, 0x2b2420); this.mesh(k); }
    if (id === 'room') {
      const k = this.kit(), W = -r.hw + WALL, B = -r.hd + WALL;
      // Rug and armchair in front of the fire
      const [fu, fw] = [r.fire.u, r.fire.w]; for (const [a, b, h, c] of [[1.9, 1.9, .006, 0x7a2a22], [1.6, 1.6, .010, 0xc9b48a], [1.4, 1.4, .014, 0x7a2a22], [.5, .5, .018, 0xc9b48a]]) k.box(fu - 1.55, f + h, fw, a, .012, b, c);
      const [cu, cw] = [fu - 2.25, fw + .15]; k.box(cu, f + .26, cw, .74, .30, .74, 0x5d6b3a).box(cu - .32, f + .66, cw, .16, .62, .74, 0x5d6b3a, PLAIN, .12); for (const e of [-1, 1]) k.box(cu + .02, f + .44, cw + e * .36, .70, .34, .13, 0x55623a); k.box(cu + .06, f + .45, cw, .58, .10, .56, 0x6f7d48); for (const a of [-.3, .3]) for (const b of [-.3, .3]) k.box(cu + a, f + .05, cw + b, .06, .10, .06, DARK, WOOD);
      // The bunk, along the far corner, with a quilt
      k.box(W + .50, f + .30, B + 1.45, .98, .10, 2.05, TOP, WOOD); for (const a of [.05, .95]) for (const b of [.45, 2.45]) k.box(W + a, f + .38, B + b, .08, .76, .08, DARK, WOOD); k.box(W + .50, f + .44, B + 1.45, .90, .18, 1.95, 0xe9e2d2).box(W + .50, f + .50, B + 1.72, .96, .14, 1.45, 0x2d5f8a); for (let i = 0; i < 4; i++) k.box(W + .50, f + .574, B + 1.15 + i * .38, .965, .012, .10, 0xe6dcc4); k;
      { const P = (i, j) => { const x = i / 9, y = j / 7, e = Math.sqrt(Math.max(0, (1 - x ** 4) * (1 - y ** 4))), g = 1 - .045 * (1 - x * x * y * y); return [W + .50 + x * .345 * g, f + .535 + .135 * e ** .8 - .040 * Math.exp(-((x * .345 / .12) ** 2) - ((y * .215 / .13) ** 2)) + .004 * Math.sin(x * 9 + y * 5) * e, B + .73 + y * .215 * g]; }; for (let i = -9; i < 9; i++) for (let j = -7; j < 7; j++) k.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), [.88, .84, .75], PLAIN); }
      // A table under the window
      const [tu, tw] = [-2.15, r.hd - 1.0]; k.box(tu, f + .74, tw, 1.3, .05, .72, TOP, WOOD); for (const a of [-.56, .56]) for (const b of [-.28, .28]) k.box(tu + a, f + .37, tw + b, .07, .72, .07, DARK, WOOD); k.box(tu, f + .43, tw - .62, 1.2, .05, .32, TOP, WOOD); for (const a of [-.5, .5]) k.box(tu + a, f + .20, tw - .62, .06, .42, .26, DARK, WOOD); serving(k, 'mug', 0x2a160c, tu + .25, f + .765, tw - .1); serving(k, 'bowl', 0x9c3416, tu - .2, f + .765, tw - .05); k.tube([tu, f + .765, tw + .2], [tu, f + .86, tw + .2], .035, .03, 0xe8e0d0, GLOSS, 8).tube([tu, f + .86, tw + .2], [tu, f + .89, tw + .2], .008, .001, 0xffb040, LAMP, 6);
      // Books by the fire, an old pair of skis
      const X = r.hw - WALL; for (const h of [1.0, 1.4]) { k.box(X - .13, f + h, 1.35, .24, .035, 1.1, TOP, WOOD); let b = .86; for (let i = 0; b < 1.8; i++) { const t = .035 + .02 * ((i * 7 + h * 10) % 3), H = .20 + .05 * ((i * 5) % 3); k.box(X - .12, f + h + .018 + H / 2, b + t / 2, .16, H, t, [0x7a2a22, 0x2d4f3a, 0x35506a, 0xb98a3a, 0x4a2d4a, 0xd9cdb4][(i * 5 + (h > 1.2 ? 2 : 0)) % 6]); b += t + .004; } }
      for (const e of [-1, 1]) k.box(W + .05, f + 1.75, 1.25, .03, 1.5, .08, e < 0 ? 0x8a3a22 : 0xb98a3a, WOOD, 0, e * .5); this.inner.push(this.mesh(k));
      r.solid.push([cu, cw, .40, .44], [W + .5, B + 1.45, .5, 1.05], [tu, tw - .15, .66, .62], [X - .12, 1.35, .16, .55]);
    }
  }
  // The bed. Where it is, whether you're beside it, and what's in it while you sleep: a head on the pillow and a quilt with somebody under it
  get bunk() { const r = this.room; return [-r.hw + WALL + .5, -r.hd + WALL + 1.45]; }
  byBed(r) { if (!this.jobs.has('room') || !r.walk || !this.inside(r)) return false; const [u, w] = indoors(this.room, r.x, r.z), [bu, bw] = this.bunk; return Math.abs(u - bu) < 1.35 && Math.abs(w - bw) < 1.85; }
  at(u, h, w) { const [x, z] = toWorld(this.room, u, w); return new THREE.Vector3(x, this.y + H0 + .02 + h, z); }
  tuckIn() {
    const [u, w] = this.bunk, a = this.room.rot, X = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), Z = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), Y = new THREE.Vector3(0, 1, 0), N = Z.clone().negate();
    if (!this.quilt) {
      const k = this.kit(), f = H0 + .02, rise = t => .215 + .085 * Math.exp(-(((t - .10) / .34) ** 2)) + .10 * Math.exp(-(((t - .86) / .09) ** 2)), h = (i, t) => { const q = Math.min(1, Math.abs(i) / 4.6); return f + .56 + rise(t) * (1 - q ** 2.4) + .008 * Math.sin(i * 1.9 + t * 23); };
      for (let j = 0; j < 22; j++) for (let i = -6; i < 6; i++) { const t0 = j / 22, t1 = (j + 1) / 22, p = (i, t) => { const a = Math.abs(i), s = Math.sign(i); return [u + (a > 4 ? s * (a > 5 ? .520 : .505) : i * .1), a > 5 ? f + .42 : a > 4 ? f + .60 : h(i, t), w - .475 - .02 * Math.cos(Math.min(a, 5) * .6) * (1 - t) + t * 1.495]; }; k.quad(p(i, t0), p(i, t1), p(i + 1, t1), p(i + 1, t0), j < 2 ? [.80, .74, .62] : j % 5 === 4 ? [.72, .66, .52] : [.028, .112, .254], PLAIN); }
      const g = k.geo(); this.quilt = new THREE.Mesh(g, this.mat); this.quilt.castShadow = this.quilt.receiveShadow = true; g.computeBoundingSphere(); this.scene.add(this.quilt);
      this.sleeper = new Faces(this.scene, 1);
    }
    this.quilt.visible = true; const by = X.clone().addScaledVector(Y, .16).normalize(), bz = Y.clone().addScaledVector(X, -.16).normalize();
    return { s: this.at(u, .60, w - .02), X: N.clone().cross(Y), N, H: Y, board: { by, bz, bx: by.clone().cross(bz), bc: this.at(-this.room.hw + WALL + .24, .86, w + 1.35) } };
  }
  // Head sunk in the pillow, chin a little down, rolled toward the room
  rest(b, p) { const t = .30, n = -.34, up = b.N.clone().multiplyScalar(Math.cos(t)).addScaledVector(b.H, Math.sin(t)), f = b.H.clone().multiplyScalar(Math.cos(t)).addScaledVector(b.N, -Math.sin(t)); let x = up.clone().cross(f); const side = Math.sign(x.x * Math.cos(this.room.rot) - x.z * Math.sin(this.room.rot)) || 1, k = Math.abs(n) * side; const z = f.clone().multiplyScalar(Math.cos(k)).addScaledVector(x, Math.sin(k)); x = up.clone().cross(z); this.sleeper.begin(); this.sleeper.put(new THREE.Matrix4().makeBasis(x, up, z).setPosition(p.clone().addScaledVector(b.H, .062).addScaledVector(b.N, .012)), RIDER); this.sleeper.end(); }
  getUp() { if (this.quilt) { this.quilt.visible = false; this.sleeper.begin(); this.sleeper.end(); } }
  // Not left standing in the furniture
  free(r) { if (!r.walk || !blocked(r.x, r.z)) return; [r.x, r.z] = toWorld(this.room, 0, this.room.hd - 1.3); if (r.prev) { r.prev.x = r.x; r.prev.z = r.z; } }
  // Smoke from the chimney while the fire's lit
  update(dt, cam, spray) {
    if (!this.jobs.has('fire') || Math.hypot(cam.position.x - this.room.x, cam.position.z - this.room.z) > 230) return; this.puff += dt * 5; const [x, z] = toWorld(this.room, this.top[0], this.top[2]), R = Math.random;
    while (this.puff > 1) { this.puff--; spray.puff(x + (R() - .5) * .3, this.y + this.top[1], z + (R() - .5) * .3, .5 + .4 * R(), 1.5 + .5 * R(), .3 + .3 * R(), .35 + .3 * R(), 2.4 + 1.4 * R(), .16); }
  }
}
