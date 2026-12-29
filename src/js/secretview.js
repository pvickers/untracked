// Draws the hidden places: the ice cave, the frozen waterfall, the old cabin and the log run.
import * as THREE from 'three';
import { Kit, kitMat } from './resort.js';
import { shared } from './scene.js';
import { rng, clamp, smooth } from './mountain.js';
import { CAVE, FALL, CABIN, LOGS } from './secrets.js';
import { railAt } from './park.js';
import { STREAMS } from './natural.js';
const PLAIN = 0, WOOD = 1, SNOW = 2, METAL = 6, NIGHT = 11, ICE = 12, MATTE = 7;
const C = x => { const c = new THREE.Color(x); return [c.r, c.g, c.b]; };

export function buildSecrets(scene, world) {
  const made = {};
  const q = {}, g = (x, z) => world.sample(x, z, q).h, R = rng(77), mat = kitMat(), show = (k, cast = true) => { const m = new THREE.Mesh(k.geo(), mat); m.castShadow = cast; m.receiveShadow = true; m.geometry.computeBoundingSphere(); scene.add(m); return m; };
  const at = (s, u, v) => [s.x + s.n * u + s.c * v, s.z + s.c * u - s.n * v];

  // --- The cave: an arch of old ice over the passage, buried in snow outside
  { const k = new Kit(), S = CAVE, L = S.half, NU = 40, NV = 22, wob = (a, b) => Math.sin(a * 1.7 + b * 3.1) * .5 + Math.sin(a * .63 - b * 5.3 + 2) * .5, mid = u => { const [x, z] = at(S, u, 0); return g(x, z); };
    const inner = (u, t) => { const a = (t * 2 - 1) * 1.45, w = 7.3 + .5 * wob(u * .5, 1), v = Math.sin(a) * w + .25 * wob(u, t * 6), [x, z] = at(S, u, v); return [x, mid(u) + 1.6 + (4.7 + .5 * wob(u * .4, 3)) * Math.cos(a) + .28 * wob(u * 1.4, t * 9), z]; };
    const outer = (u, t) => { const v = (t * 2 - 1) * 13, end = 1 - .22 * smooth(L - 7, L, Math.abs(u)), top = 2.1 * Math.cos((t * 2 - 1) * 1.5) * end, [x, z] = at(S, u, v), wall = 6.4 * (1 - smooth(L - 3, L + 11, Math.abs(u))); return [x, mid(u) + Math.max(wall, 6.1) * .985 + top + .25 * wob(u * .5, t * 5) - 1.1 * smooth(10, 13, Math.abs(v)), z]; };
    const day = u => .20 + .80 * smooth(12, L, Math.abs(u)), U = i => -L + 2 * L * i / NU, A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), smoothed = (f, pts, s) => { const n0 = k.n.length - 18; [0, 1, 2, 0, 2, 3].forEach((c, i) => { const [u, t] = pts[c], a = f(u - .4, t), b = f(u + .4, t), d = f(u, Math.max(0, t - .02)), e = f(u, Math.min(1, t + .02)); A3.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); B3.set(e[0] - d[0], e[1] - d[1], e[2] - d[2]); A3.cross(B3).normalize().multiplyScalar(s); k.n[n0 + i * 3] = A3.x; k.n[n0 + i * 3 + 1] = A3.y; k.n[n0 + i * 3 + 2] = A3.z; }); };
    const face = (f, a, b, c, d, col, kind) => k.quad(f(...a), f(...b), f(...c), f(...d), col, kind); k.at(0, 0, 0);
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = [U(i), j / NV], b = [U(i + 1), j / NV], c = [U(i + 1), (j + 1) / NV], d = [U(i), (j + 1) / NV], l = day((U(i) + U(i + 1)) / 2); face(inner, a, d, c, b, [.42 * l, .74 * l, .98 * l], ICE); smoothed(inner, [a, d, c, b], -1); face(outer, a, b, c, d, C(0xffffff), SNOW); smoothed(outer, [a, b, c, d], 1); }
    for (const e of [-1, 1]) for (let j = 0; j < NV; j++) { const a = inner(e * L, j / NV), b = inner(e * L, (j + 1) / NV), c = outer(e * L, (j + 1) / NV), d = outer(e * L, j / NV); k.quad(a, b, c, d, [.55, .83, 1], ICE); }
    // Icicles, thickest at the mouths
    for (let i = 0; i < 64; i++) { const u = i < 34 ? (i % 2 ? 1 : -1) * (L - .3 - R() * 2.5) : (R() * 2 - 1) * (L - 4), t = .22 + .56 * R(), p = inner(u, t), len = (.35 + 1.1 * R() ** 2) * (i < 34 ? 1.2 : .8), l = day(u); k.tube([p[0], p[1] + .12, p[2]], [p[0], p[1] - len, p[2]], .05 + .07 * R(), .004, [.6 * l, .86 * l, 1 * l], ICE, 6); }
    // Something someone left: a candle lantern on a ledge of ice
    { const [x, z] = at(S, 3, 4.6), y = g(x, z); k.tube([x, y - .2, z], [x, y + .55, z], .5, .34, [.2, .42, .6], ICE, 9).box(x, y + .56, z, .16, .02, .16, 0x3a3230).box(x, y + .67, z, .09, .18, .09, 0xffb45a, 10).box(x, y + .78, z, .18, .03, .18, 0x3a3230); }
    show(k); const y0 = mid(0); shared.uCave.value.set(S.x, S.z, y0, (mid(20) - mid(-20)) / 40); }

  // --- The waterfall: columns of ice down the drop, under a lip of snow
  { const k = new Kit().at(0, 0, 0), S = FALL, U = [-.7, .2, .9, 1.7, 2.6, 3.6, 4.6]; for (let v = -S.w - 3; v <= S.w + 3; v += .30) { const w = v + (R() - .5) * .3, e = Math.abs(w) / S.w, r = (.15 + .22 * R() ** 2) * (e > .85 ? 1.7 : 1), s = .72 + .28 * R(), c = [.50 * s, .80 * s, .98 * s], end = 4 + (R() * 3 | 0), out = .02 + .26 * R(), P = U.map((u, i) => { const [x, z] = at(S, u, w + .12 * Math.sin(i * 1.3 + w * 4)); return [x, g(x, z) + (i === 0 ? -.25 : i === 1 ? -.06 : out * (i < 5 ? 1 : .3)), z]; });
      P[end][1] -= .16 + r; for (let i = 0; i < end; i++) k.tube(P[i], P[i + 1], r * (.6 + .12 * i), r * (.72 + .12 * i), c, ICE, 7);
      if (R() < .75) { const i = 1 + (R() * 3 | 0), p = P[i], t = .5 + 1.5 * R(), n = [p[0] + S.n * .28, p[1] + .1, p[2] + S.c * .28]; k.tube(n, [n[0] + S.n * .12, n[1] - t, n[2] + S.c * .12], .10, .006, [.72, .92, 1], ICE, 6); } }
    show(k); }

  // --- The cabin: sagging, half buried, door hanging open
  { const S = CABIN, k = new Kit(), y = g(S.x, S.z) - .25, w = S.w / 2, d = S.d / 2, LOG = 0x5b4433, OLD = 0x6d5848; k.at(S.x, y, S.z, S.yaw); const H = 2.45, n = 10; 
    for (let i = 0; i < n; i++) { const h = (i + .5) * H / n, r = H / n / 2 * 1.06, o = i % 2 ? .10 : .22; for (const e of [-1, 1]) { k.tube([e * w, h, -d - o], [e * w, h, d + o], r, r, LOG, WOOD, 8); if (e < 0) k.tube([-w - o, h, -d], [w + o, h, -d], r, r, LOG, WOOD, 8); else if (h > 1.85) k.tube([-w - o, h, d], [w + o, h, d], r, r, LOG, WOOD, 8); else { k.tube([-w - o, h, d], [-.95, h, d], r, r, LOG, WOOD, 8); k.tube([.05, h, d], [w + o, h, d], r, r, LOG, WOOD, 8); } } }
    for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const f = i / 5, h = H + f * 1.25; k.tube([-w * (1 - f), h + .1, e * d], [w * (1 - f), h + .1, e * d], .12, .12, OLD, WOOD, 7); }
    // Roof, bowed in the middle under the snow
    for (const e of [-1, 1]) for (let j = 0; j < 6; j++) { const z = i => -d - .5 + (S.d + 1) * i / 6, sag = i => -.22 * Math.sin(Math.PI * i / 6), P = (i, up, out) => [e * out, up + sag(i), z(i)]; const a = P(j, H + 1.42, 0), b = P(j + 1, H + 1.42, 0), c = P(j + 1, H - .12, w + .55), f = P(j, H - .12, w + .55); k.quad(a, b, c, f, C(OLD), WOOD); const T = p => [p[0] * 1.02, p[1] + .34 + .1 * Math.sin(p[2] * 2 + e), p[2] * 1.03]; k.quad(T(a), T(b), T(c), T(f), C(0xffffff), SNOW).quad(T(c), T(f), f, c, C(0xffffff), SNOW); if (j === 0) k.quad(T(a), T(f), f, a, C(0xffffff), SNOW); if (j === 5) k.quad(T(b), T(c), c, b, C(0xffffff), SNOW); }
    k.box(0, .2, 0, S.w - .2, .08, S.d - .2, 0x4d3b2e, WOOD); k.box(-.55, 1.0, d + .42, .06, 1.7, .85, 0x77593d, WOOD, .06);
    k.box(1.55, 1.25, d + .14, .85, .7, .04, 0x14181b).box(1.55, 1.36, d + .19, 1.15, .15, .04, OLD, WOOD, .16).box(1.55, 1.10, d + .20, 1.15, .15, .04, OLD, WOOD, -.12);
    k.tube([w - .8, H + .5, -.6], [w - .72, H + 2.0, -.6], .10, .10, 0x4a3b33, METAL, 9).tube([w - .72, H + 2.0, -.6], [w - .72, H + 2.1, -.6], .20, .04, 0x4a3b33, METAL, 9);
    for (const e of [0, 1]) k.box(-1.7 + e * .32, 1.15, d + .24, .09, 2.1, .03, e ? 0x8a3a28 : 0x9a7a45, WOOD, .10 - .22 * e);   // long wooden skis, left leaning
    for (let i = 0; i < 9; i++) k.tube([w + .42 + (i % 3) * .24, .32 + Math.floor(i / 3) * .22, -1.5], [w + .42 + (i % 3) * .24, .32 + Math.floor(i / 3) * .22, -.5], .11, .11, 0x7a5a3a, WOOD, 7);
    k.box(.5, 1.72, d + .34, .13, .20, .13, 0xffa44a, NIGHT).box(.5, 1.84, d + .34, .17, .03, .17, 0x2b2420);   // lit at night. By whom?
    k.box(1.2, .62, -1.2, 1.0, .06, .6, OLD, WOOD).box(.8, .4, -1.2, .06, .45, .5, OLD, WOOD).box(1.6, .4, -1.2, .06, .45, .5, OLD, WOOD); made.cabin = show(k); }

  // --- Frozen streams: bare ice where the wind has swept the bed clean, and ice hanging off the banks where water still seeps
  for (const S of STREAMS) { const k = new Kit().at(0, 0, 0), P = (u, v, up) => { const [x, z] = at(S, u, S.mid(u) + v); return [x, g(x, z) + up, z]; };
    for (let u = 14; u < S.len - 22;) { const L = 7 + 11 * R(), c = (R() - .5) * 1.4, n = Math.ceil(L / .8), W = 1.0 + .9 * R(), a = R() * 9, w = i => W * Math.sin(Math.PI * clamp(i / n, .02, .98)) ** .6 * (1 + .28 * Math.sin(i * 1.1 + a)), m = i => c + .4 * Math.sin(i * .5 + a);
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const q = (i, j) => P(u + i * L / n, m(i) + w(i) * (j / 2 - 1), j === 0 || j === 4 || i === 0 || i === n ? -.02 : .035), s = .80 + .14 * Math.sin(i * .9 + j * 2.1 + a); k.quad(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), [.46 * s, .70 * s, .84 * s], ICE); }
      if (R() < .75) { const e = R() < .5 ? -1 : 1, o = u + L * R(); for (let i = 0; i < 9 + 8 * R(); i++) { const v = e * (6.0 + .5 * R()), t = P(o + i * .24, v + e * .5, .05), b = P(o + i * .24 + .05, v - e * (.9 + .9 * R()), .04), r = .07 + .08 * R(), s = .75 + .25 * R(); k.tube(t, b, r, r * .45, [.55 * s, .82 * s, .97 * s], ICE, 6); } }
      u += L + 6 + 16 * R(); }
    show(k, false); }

  // --- Fallen trunks to slide
  { const k = new Kit().at(0, 0, 0); for (const r of world.rails) if (r.log) { const n = Math.ceil(r.flat / 1.1), pt = i => { const p = railAt(r, r.flat * i / n); return [p.x, p.y - .225 - .02 * (i / n), p.z]; }, c0 = [.30, .20, .13]; for (let i = 0; i < n; i++) { const s = .85 + .3 * R(); k.tube(pt(i), pt(i + 1), .235 - .05 * i / n, .235 - .05 * (i + 1) / n, c0.map(v => v * s), WOOD, 10); }
      // Worn smooth along the top, a broken end, stubs where the branches were
      const a = pt(0), b = pt(n); k.tube([a[0] - r.n * .02, a[1], a[2] - r.c * .02], a, .23, .235, [.62, .46, .28], WOOD, 10); k.tube(b, [b[0] + r.n * .03, b[1], b[2] + r.c * .03], .185, .18, [.62, .46, .28], WOOD, 10);
      for (let i = 1; i < n; i += 1 + (R() * 3 | 0)) { const p = pt(i), e = R() < .5 ? -1 : 1, l = .28 + .3 * R(); k.tube(p, [p[0] + r.c * e * l, p[1] - .02 + .1 * R(), p[2] - r.n * e * l], .05, .025, c0, WOOD, 6); }
      for (const f of [.2, .5, .8]) { const p = railAt(r, r.flat * f), y = g(p.x, p.z), h = p.y - .42 - y; if (h > .12) k.tube([p.x, y - .3, p.z], [p.x, p.y - .36, p.z], .26, .22, c0, WOOD, 9); } }
    for (const r of world.rails) if (r.tree) { const c0 = [.30, .20, .13], e = r.ax % 2 > 0 ? 1 : -1, x = r.ax - r.n * 2.6 + r.c * e * 1.9, z = r.az - r.c * 2.6 - r.n * e * 1.9, y = g(x, z); const bark = [.17, .115, .08], raw = [.50, .35, .20], tone = (c, f) => c.map(v => v * f), lean = R() * 6.28; k.tube([x, y - .5, z], [x, y + .55, z], .36, .27, bark, MATTE, 13);
      for (let i = 0; i < 13; i++) { const a = i * .483 + .1 * R(), c = Math.cos(a), n = Math.sin(a); k.tube([x + c * .37, y - .2, z + n * .37], [x + c * .27, y + .5 + .1 * R(), z + n * .27], .045, .03, tone(bark, .7 + .6 * R()), MATTE, 5); }
      // Torn off, not cut: long on the side it fell from, short on the other
      for (let i = 0; i < 15; i++) { const a = i * 2.4, o = .055 * Math.sqrt(i), c = Math.cos(a) * o, n = Math.sin(a) * o, l = .04 + .20 * R() * (1 + Math.cos(a - lean)) * o / .2; k.tube([x + c, y + .45, z + n], [x + c * 1.12, y + .58 + l, z + n * 1.12], .085, .012, tone(raw, .65 + .5 * R()), MATTE, 5); } k.tube([x, y - .1, z], [x, y + .16, z], .62, .30, [1, 1, 1], SNOW, 12);
      for (let i = 0; i < 9; i++) { const f = r.flat * (.35 + .62 * i / 9), p = railAt(r, f), s = i & 1 ? 1 : -1, L = 1.0 + .9 * R(), a = [p.x + r.c * s * .12, p.y - .28, p.z - r.n * s * .12], bx = p.x + r.c * s * L + r.n * .7, bz = p.z - r.n * s * L + r.c * .7, b = [bx, Math.max(g(bx, bz) + .02, p.y - .55), bz]; k.tube(a, b, .045, .012, bark, MATTE, 5); const U = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(U[0], U[2]), ux = U[0] / l, uz = U[2] / l;
        for (let j = 3; j < 17; j++) { const t = j / 17, m = a.map((v, h) => v + U[h] * t); for (const o of [-1, 1]) { const q = (.46 - .30 * t) * (.8 + .4 * R()), dx = ux * .55 - uz * o * .83, dz = uz * .55 + ux * o * .83, tip = [m[0] + dx * q, m[1] - .03 - .10 * R(), m[2] + dz * q], w = .05, sh = .75 + .5 * R(); for (const [h, col, kind] of [[0, [.055 * sh, .115 * sh, .07 * sh], MATTE], ...(R() < .55 ? [[.02, [1, 1, 1], SNOW]] : [])]) { const z0 = h ? .7 : 1, p = [m[0] + ux * w, m[1] + h, m[2] + uz * w], n = [m[0] - ux * w, m[1] + h, m[2] - uz * w], e = m.map((v, i) => v + (tip[i] - v) * z0 + (i === 1 ? h : 0)); k.quad(p, n, e, e, col, kind).quad(n, p, e, e, col, kind); } } } } }
    show(k); }
  return made;
}
