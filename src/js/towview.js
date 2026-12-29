// Draws the T-bars: towers, cable, spring boxes and bars, and the people on them. tow.js says where everything is.
import * as THREE from 'three';
import { Kit, kitMat, ropeMesh } from './resort.js';
import { STAND, leanPose } from './figures.js';
import { TOW, HUT, wayDown } from './tow.js';
import { clamp, smooth } from './mountain.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PLAIN = 0, WOOD = 1, SNOW = 2, GLASS = 3, STONE = 4, METAL = 6, SHINY = 8;
const GAL = 0x9aa3a8, DK = 0x2b3035, ORANGE = 0xe8641e, UP = V(0, 1, 0), REACH = 300, DROP = .5, STEM = 1.02;

export class TowView {
  constructor(scene, world, tows, { mesh, person, sign }) {
    this.w = world; this.tows = tows; this.t = 0; const mat = kitMat(), hubs = [];
    for (const L of tows.list) {
      const { l } = L, G = l.G, yaw = Math.atan2(l.ux, l.uz), e = Math.sign(l.px * l.uz - l.pz * l.ux), k = new Kit(); L.out = wayDown(L, world); let num = 0;   // e: which way is the park, seen facing up the hill
      for (const n of l.nodes) { k.at(n.x, n.g, n.z, yaw); const y = n.h;
        if (n.st) { const b = n.s ? 1 : -1;   // b: away from the line
          hubs.push([n.x, n.g + y, n.z, l.pz * l.ux - l.px * l.uz]);
          k.box(0, .02, 0, 1.5, .6, 1.5, 0x8d9296, STONE).tube([0, 0, 0], [0, y - .22, 0], .30, .24, GAL, METAL, 14).tube([0, y - .5, 0], [0, y - .2, 0], .40, .40, 0x5c656b, METAL, 14);
          for (const q of [-.55, .55]) k.tube([q, -.4, b * 4.2], [q * .35, y - .5, b * .15], .075, .075, GAL, METAL, 8); k.tube([-.44, 1, b * 2.9], [.44, 1, b * 2.9], .045, .045, GAL, METAL, 6).box(0, -.05, b * 4.2, 1.7, .35, .7, 0x8d9296, STONE);
          if (n.s) k.box(0, y + .34, 0, .62, .34, .62, 0x5c656b, METAL);
          else { // Motor and gearbox above the wheel, under a painted cover
            k.tube([0, y + .1, 0], [0, y + .5, 0], .2, .2, 0x3a4046, METAL, 12).box(0, y + .56, b * .1, 1.5, .12, 2.1, 0x3b4247, METAL).box(0, y + .98, b * .1, 1.28, .74, 1.8, ORANGE, SHINY).box(0, y + 1.40, b * .1, 1.42, .1, 1.94, 0x3b4247, METAL).box(0, y + 1.53, b * .1, 1.34, .17, 1.84, 0xffffff, SNOW); for (const q of [-1, 1]) for (let i = 0; i < 4; i++) k.box(q * .645, y + .78 + i * .13, b * .1, .02, .05, 1.1, 0x22282d); }
        } else { num++; const X = o => e * o, wh = [], sg = n.down ? 1 : -1;
          k.box(0, .02, 0, 1, .5, 1, 0x8d9296, STONE).tube([0, 0, 0], [0, y + .42, 0], .19, .125, GAL, METAL, 12).tube([0, .25, 0], [0, 1.9, 0], .30, .30, 0xe9b51f, PLAIN, 12); for (const v of [.62, 1.12, 1.62]) k.tube([0, v, 0], [0, v + .2, 0], .305, .305, 0x1b1e21, PLAIN, 12);
          k.box(0, y + .44, 0, G * 2 + .2, .16, .18, GAL, METAL); for (const q of [-1, 1]) k.tube([q * .1, y - .35, 0], [q * (G - .35), y + .38, 0], .035, .035, GAL, METAL, 6);
          for (let v = 2.3; v < y; v += .42) k.box(0, v, 0, .62, .035, .035, 0x5a6268, METAL);
          for (const q of [-1, 1]) { const x = X(q * G), i0 = x - Math.sign(x) * .20; for (const d of [-.26, .26]) { const m = (l.rope(n.s + d + .04) - l.rope(n.s + d - .04)) / .08, r = sg * .185 / Math.hypot(1, m); wh.push([l.rope(n.s + d) - n.g + r, d - m * r]); } const [a, c] = wh.slice(-2);
            for (const w of [a, c]) { k.tube([x - .028, ...w], [x + .028, ...w], .165, .165, 0x1b1e21, PLAIN, 14); for (const f of [-1, 1]) k.tube([x + f * .028, ...w], [x + f * .048, ...w], .205, .198, 0x59626a, METAL, 14); k.tube([i0, ...w], [x + Math.sign(x) * .07, ...w], .035, .035, GAL, METAL, 6); }
            k.tube([i0, ...a], [i0, ...c], .042, .042, 0x4e575e, METAL, 6); const my = (a[0] + c[0]) / 2; k.box(i0, (my + y + .44) / 2, 0, .09, Math.abs(y + .44 - my) + .1, .14, GAL, METAL); }
          k.box(0, 2.55, -.2, .42, .36, .03, 0xe9b51f); for (let i = 0; i < num % 5; i++) k.box((i - (num % 5 - 1) / 2) * .07, 2.55, -.22, .03, .2, .01, 0x15181b); } }
      // The hut, on the side away from the park
      { const [x, z] = l.at(HUT[1], HUT[0]); k.at(x, world.sample(x, z, {}).h, z, yaw); k.box(0, .05, 0, 2.5, .8, 2.5, 0x8d9296, STONE).box(0, 1.55, 0, 2.3, 2.3, 2.3, 0x7a4a28, WOOD); const q = e; k.box(q * 1.16, 1.75, 0, .05, 1.02, 1.62, 0xe9e2d2).box(q * 1.18, 1.75, 0, .05, .86, 1.46, 0x223040, GLASS).box(0, 1.75, 1.17, 1.32, .92, .05, 0xe9e2d2).box(0, 1.75, 1.19, 1.18, .78, .05, 0x223040, GLASS).box(0, 1.4, -1.17, .85, 1.9, .06, 0x4a2d1a, WOOD).box(0, 2.78, 0, 3, .13, 3, 0x4a2d1a, WOOD).box(0, 2.95, 0, 2.9, .24, 2.9, 0xffffff, SNOW); }
      // Ropes to line up between, a line to wait at and one to load at, and a gate at the top
      const post = (o, s, h = 1.05, c = 0xd8432b, r = .032) => { const [x, z] = l.at(s, o), y = world.sample(x, z, {}).h; k.at(x, y, z, yaw).tube([0, -.4, 0], [0, h, 0], r, r, c, PLAIN, 8); return [x, y + h, z]; }, string = (a, b) => { k.at(0, 0, 0).tube(a, b, .012, .012, 0x20262b, PLAIN, 5); };
      for (const o of [G - 1.0, G + 1.0]) { let was; for (const s of [-8.6, -6.6, -4.6]) { const p = post(o, s).map((v, i) => i === 1 ? v - .06 : v); if (was) string(was, p); was = p; } }
      const line = (s, c, o = G, w = 1.5) => { const [x, z] = l.at(s, o), q = world.sample(x, z, {}); k.at(x, q.h + .012, z, yaw).box(0, 0, 0, w, .012, .12, c, PLAIN, 0, -Math.atan(q.hx * l.ux + q.hz * l.uz)); }; line(TOW.load + .35, 0x2f7d4a); line(L.rel, 0xc4271f);
      const gx = l.at(L.rel + 1, G + 7.2), up = yaw + Math.PI; sign(`${l.name}\nT-bar`, 1.9, .95, ...l.at(-1.5, G + 5.6), up, 1.3, '#e8641e', '#fff', 0); sign('LET GO', 1.15, .5, ...l.at(L.rel, G + 1.7), up, 1.5, '#e9b51f', '#15181b', 0);
      mesh(k); scene.add(ropeMesh(l.raw, .012));
      const [ax, az] = l.at(TOW.load - .4, -1.0); person(ax, 0, az, Math.atan2(l.px, l.pz) + .35, { ground: 1, board: false, bare: 1, c: [0xd8532b, 0x22262b, 0x1b1d20] });
      const m = [0, .25, .5, .75, 1].map(u => l.at(u * l.L)); L.mids = m;
    }
    const many = (k, n, cast = true) => { const m = new THREE.InstancedMesh(k.geo(), mat, n); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; }, K0 = () => new Kit().at(0, 0, 0);
    // The wheel at each end, lying flat with the cable in its rim
    { const k = K0(), W = 30, R = TOW.G; for (let i = 0; i < W; i++) { const a = i / W * 6.2832, b = (i + 1) / W * 6.2832, p = (r, t, y) => [Math.sin(t) * r, y, Math.cos(t) * r], c = i % 5 ? [.07, .09, .1] : [.7, .36, .02]; k.quad(p(R - .01, a, -.07), p(R - .01, b, -.07), p(R - .01, b, .07), p(R - .01, a, .07), [.02, .02, .02], PLAIN); for (const y of [-.07, .07]) k.quad(p(R - .13, a, y), p(R + .05, a, y), p(R + .05, b, y), p(R - .13, b, y), c, METAL); k.quad(p(R - .13, b, -.07), p(R - .13, a, -.07), p(R - .13, a, .07), p(R - .13, b, .07), c, METAL); } for (let i = 0; i < 5; i++) { const t = i / 5 * 6.2832; k.tube([0, 0, 0], [Math.sin(t) * (R - .1), 0, Math.cos(t) * (R - .1)], .06, .045, 0x4a5158, METAL, 6); } k.tube([0, -.2, 0], [0, .2, 0], .19, .19, 0x5c656b, METAL, 12); this.wheels = many(k, hubs.length); this.wheels.count = hubs.length; this.hubs = hubs; }
    // Spring box, hung from its clamp: a drum with the cord wound up inside
    { const k = K0(); k.box(0, .02, 0, .07, .09, .26, 0x7d868c, SHINY).box(.05, -.08, 0, .035, .24, .07, DK, SHINY).box(0, -.17, 0, .12, .05, .07, DK, SHINY).tube([-.105, -.33, 0], [.105, -.33, 0], .165, .165, 0x22282d, SHINY, 18); for (const e of [-1, 1]) k.tube([e * .105, -.33, 0], [e * .128, -.33, 0], .15, .10, ORANGE, SHINY, 18).tube([e * .125, -.33, 0], [e * .145, -.33, 0], .035, .035, 0x9aa3a8, SHINY, 8); k.tube([0, -.47, 0], [0, -DROP, 0], .035, .026, 0x15181b, 7, 8); this.boxes = many(k, 60); }
    { const k = K0(); k.box(0, -.08, 0, .05, .2, .1, DK).tube([-.13, -.33, 0], [.13, -.33, 0], .165, .165, ORANGE, SHINY, 7); this.boxes2 = many(k, 220, false); }
    // The bar: +y runs up the stem, x along the crosspiece
    { const k = K0(), B = 0x1a1d20, bow = [-.40, -.30, -.16, 0, .16, .30, .40].map(x => [x, -.035 * (x / .4) ** 2, 0]); for (let i = 1; i < bow.length; i++) k.tube(bow[i - 1], bow[i], Math.abs(bow[i - 1][0]) > .35 ? .021 : .030, Math.abs(bow[i][0]) > .35 ? .021 : .030, B, 7, 10); k.tube([0, 0, 0], [0, .16, 0], .034, .021, B, 7, 10).tube([0, .16, 0], [0, .92, 0], .0165, .0165, 0xb9c0c4, SHINY, 10).tube([0, .46, 0], [0, .66, 0], .023, .023, B, 7, 10).tube([0, .90, 0], [0, STEM, 0], .026, .012, ORANGE, 7, 8); this.bars = many(k, 60); }
    { const k = K0(); k.box(0, -.01, 0, .8, .06, .06, 0x1a1d20, 7).box(0, STEM / 2, 0, .04, STEM, .04, 0xb9c0c4); this.bars2 = many(k, 220, false); }
    { const k = K0(); k.tube([0, 0, 0], [0, 1, 0], .0065, .0065, 0x1a1c1e, PLAIN, 3); this.cords = many(k, 220, false); }
    this.m = new THREE.Matrix4(); this.v = Array.from({ length: 7 }, () => V());
  }
  // Skis or board flat on the slope, body upright
  stand(c, x, z, yaw, p, a = STAND, b = STAND, mix = 0, off = 0) { const [X, Y, Z] = this.v, q = this.w.sample(x, z, this.q ??= {}), s = p.size, n = Math.sin(yaw), k = Math.cos(yaw), g = q.hx * n + q.hz * k, r = q.hx * k - q.hz * n; this.m.makeBasis(X.set(k * s, r * s * .5, -n * s), Y.set(0, s, 0), Z.set(n * s, g * s, k * s)).setPosition(x, q.h + off, z); c.add(p.board, this.m, a, b, mix, false, p.c); return q.h; }
  update(dt, cam, you, c) {
    this.t += dt; const T = this.tows, t = T.now, M = this.m, [X, Y, Z, C, B, D, W] = this.v, g = this.g ??= {}, mine = you?.lift?.tow ? you.lift : null; let n = 0, near = 0, far2 = 0; this.hum = 0;
    for (const L of T.list) { const { l } = L, cx = cam.position.x - l.b[0], cz = cam.position.z - l.b[1], along = clamp(cx * l.ux + cz * l.uz, 0, l.L), far = Math.hypot(cx - l.ux * along, cz - l.uz * along); if (far > REACH) continue;
      for (const s of [0, l.L]) { const [x, z] = l.at(s); this.hum = Math.max(this.hum, .6 * clamp(1 - Math.hypot(cam.position.x - x, cam.position.z - z) / 45, 0, 1)); }
      const e1 = Math.floor((t + 1.2) / L.H), up = L.up;
      for (let i = 0; i < L.n; i++) { const e = e1 - i, q = T.since(L, e, t); T.grip(L, q, g); const d = Math.hypot(g.x - cam.position.x, g.z - cam.position.z), me = mine?.L === L && mine.e === e && mine.k !== undefined ? mine : null, p = me ? null : T.group(L, e), on = q > -.01 && q < L.T; if (d > REACH && !me) continue;
        let k = me ? me.k : p.length ? T.drawn(L, q) : 0; const s = T.along(Math.min(q, L.T)), lead = l.ux * (g.o > 0 ? 1 : -1), hz = l.uz * (g.o > 0 ? 1 : -1);
        // Rolled up, it hangs under its box and swings a little, more just after it's let go
        const loose = q - L.T, a = .045 * Math.sin(t * 1.9 + e * 2.3) + (loose > 0 && loose < 9 && (p?.length || me) ? .42 * Math.exp(-loose * .55) * Math.sin(loose * 3.1) : 0), h = STEM + .07; B.set(g.x, g.y - DROP, g.z); C.set(g.x - lead * Math.sin(a) * h, B.y - Math.cos(a) * h, g.z - hz * Math.sin(a) * h);
        if (k > 0) { if (me?.bar) D.set(me.bar.x, me.bar.y, me.bar.z); else { const pair = p.length > 1, back = p[0]?.board ? 0 : -.19, [x, z] = l.at(s + back, l.G + (p[0]?.board ? .12 : 0)); D.set(x, this.w.sample(x, z, this.q ??= {}).h + (p[0]?.board ? .70 : .80), z); } if (k >= 1) C.copy(D); else C.lerp(D, k); }
        Y.subVectors(B, C); const len = Y.length(); Y.divideScalar(len || 1); X.set(l.px, 0, l.pz); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); if (n < 220) { const hi = d < 55 && near < 60, i = hi ? near++ : far2++; n++; (hi ? this.bars : this.bars2).setMatrixAt(i, M.makeBasis(X, Y, Z).setPosition(C)); const cord = Math.max(.001, len - STEM); W.copy(C).addScaledVector(Y, STEM); this.cords.setMatrixAt(n - 1, M.makeBasis(X, D.copy(Y).multiplyScalar(cord), Z).setPosition(W)); X.set(hz, 0, -lead); Z.set(lead, 0, hz); (hi ? this.boxes : this.boxes2).setMatrixAt(i, M.makeBasis(X, UP, Z).setPosition(g.x, g.y, g.z)); }
        if (on && p?.length && d < 210) p.forEach((f, j) => { const o = p.length > 1 ? (j - .5) * .66 : f.board ? 0 : .3, [x, z] = l.at(s, l.G + o); this.stand(c, x, z, up, f); }); }
      // The line at the bottom
      if (Math.hypot(cx, cz) < 200) { const e0 = Math.floor(t / L.H) + 1; for (let r = 0; r < 4; r++) { const e = e0 + r; if (mine?.L === L && mine.e === e) continue; const p = T.group(L, e), s = T.row(L, e, t); p.forEach((f, j) => { const o = p.length > 1 ? (j - .5) * .66 : 0, [x, z] = l.at(s, l.G + o); this.stand(c, x, z, up + Math.sin(this.t * .4 + j * 2 + e) * .06, f); }); } }
      // And off at the top, round and away to the run
      { const [tx, tz] = l.at(l.L); if (Math.hypot(cam.position.x - tx, cam.position.z - tz) < 200) for (let e = Math.floor((t - L.T) / L.H), r = 0; r < 6; r++, e--) { if (mine?.L === L && mine.e === e) continue; T.group(L, e).forEach((f, j, all) => { const u = t - L.T - e * L.H - j * .55; if (u < 0 && j) { const [x, z] = l.at(L.rel + TOW.v * (t - L.T - e * L.H), l.G + (j - .5) * .66); return this.stand(c, x, z, up, f); } const d = TOW.v * (u + (all.length > 1 ? j * .55 : 0)) + .22 * Math.max(0, u - 5) ** 2, P = L.out, i = Math.floor(d); if (i >= P.length - 2 || i < 0) return; const w = d - i, A = P[i], b = P[i + 1], q = P[Math.min(P.length - 1, i + 3)], o = (all.length > 1 ? (j - .5) * .66 : 0) * (1 - smooth(3, 12, d)) + (j ? 1.4 : 0) * smooth(10, 30, d), y = Math.atan2(q[0] - A[0], q[1] - A[1]), y0 = Math.atan2(b[0] - A[0], b[1] - A[1]), bend = Math.atan2(Math.sin(y - y0), Math.cos(y - y0)); const x = A[0] + (b[0] - A[0]) * w + l.px * o, z = A[1] + (b[1] - A[1]) * w + l.pz * o; let [a, b2, mx] = leanPose(clamp(-bend * .5, -.5, .5)); if (d < 4) { a = STAND; b2 = 3; mx = smooth(1, 4, d); } this.stand(c, x, z, y0 + (y - y0) * w * .4, f, a, b2, mx); }); } }
    }
    for (const [m, k] of [[this.bars, near], [this.boxes, near], [this.bars2, far2], [this.boxes2, far2], [this.cords, n]]) { m.count = k; m.instanceMatrix.needsUpdate = true; }
    this.hubs.forEach(([x, y, z, s], i) => this.wheels.setMatrixAt(i, M.makeRotationY((s * t * TOW.v / TOW.G) % 6.2832).setPosition(x, y, z))); this.wheels.instanceMatrix.needsUpdate = true;
  }
}
