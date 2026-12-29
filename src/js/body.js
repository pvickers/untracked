// Shapes for the rider, modelled as distance fields and turned into meshes once at load.
// Body space: x along the board, y up, z toward the toes. Head, foot and hand parts have their own space.
import * as THREE from 'three';
import { clamp, noise } from './mountain.js';

const len = Math.hypot, mix = (a, b, t) => a + (b - a) * t;
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
// Tapered capsule; returns distance and leaves the position along it in `along`
let along = 0;
export const cap = (x, y, z, a, b, r0, r1) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2]; const t = along = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return len(px - dx * t, py - dy * t, pz - dz * t) - mix(r0, r1, t); };
export const ell = (x, y, z, a, b, c) => { const k = len(x / a, y / b, z / c), m = len(x / (a * a), y / (b * b), z / (c * c)); return m < 1e-6 ? -Math.min(a, b, c) : k * (k - 1) / m; };
const box = (x, y, z, a, b, c, r) => { const u = Math.abs(x) - a + r, v = Math.abs(y) - b + r, w = Math.abs(z) - c + r; return len(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(Math.max(u, v, w), 0) - r; };

// Standing pose the clothes are cut to
export const LEN = { thigh: .43, shin: .42, arm: .29, fore: .26 };
const knee = [.268, .49, .165];
export const REST = { hip: [.085, .90, -.02], knee, foot: [.26, .12, 0], pelvis: [0, .90, -.02], neck: [0, 1.40, -.02], sho: [.172, 1.312, -.02], elbow: [.358, 1.095, -.02], wrist: [.475, .887, .084] };
{ // put the knee exactly where the leg solver would
  const h = REST.hip, f = REST.foot, d = f.map((v, i) => v - h[i]), l = len(...d), u = d.map(v => v / l), x = (LEN.thigh ** 2 - LEN.shin ** 2 + l * l) / (2 * l), r = Math.sqrt(LEN.thigh ** 2 - x * x), p = [.35, 0, 1], k = p[0] * u[0] + p[1] * u[1] + p[2] * u[2], q = p.map((v, i) => v - u[i] * k), m = len(...q); for (let i = 0; i < 3; i++) knee[i] = h[i] + u[i] * x + q[i] / m * r;
  const e = REST.elbow, s = REST.sho, w = REST.wrist, fit = (a, b, L) => { const v = b.map((c, i) => c - a[i]), n = len(...v); for (let i = 0; i < 3; i++) b[i] = a[i] + v[i] / n * L; }; const off = w.map((c, i) => c - e[i]); fit(s, e, LEN.arm); for (let i = 0; i < 3; i++) w[i] = e[i] + off[i]; fit(e, w, LEN.fore); }
const R = REST, ring = (t, n, f, w) => Math.sin(t * f + n * 3.2) * w;

function jacket(x, y, z) {
  const ax = Math.abs(x), n = noise(x * 9 + z * 6, y * 9 - z * 5), n2 = noise(x * 21 + 5, y * 17 + z * 19);
  // torso, flattened front to back, longer over the seat
  const w = mix(.192, .200, clamp((y - .8) / .5, 0, 1)) + .020 * clamp((.92 - y) / .2, 0, 1) - .008 * Math.exp(-(((y - 1.02) / .07) ** 2)) - .034 * clamp((y - 1.14) / .2, 0, 1) ** 2;
  let d = (len(x, (z + .015) / mix(.90, .74, clamp((y - .78) / .3, 0, 1))) - w) * .82; d = smax(d, y - 1.345, .13); if (y < 1.06) d = smin(d, pants(x, y, z) - .025 + .075 * clamp((y - .76) / .2, 0, 1), .05);   // cut to go over the hips and thighs
  d = smax(d, .700 + .012 * clamp(z / .06, 0, 1) - y, .02);
  d = smin(d, cap(ax, y, z, [.035, 1.372, -.022], R.sho, .060, .061), .06);
  const fold = ring(y * 1, n, 62, .0045) * Math.exp(-(((y - 1.0) / .12) ** 2)); d -= fold + n * .006;
  let a = cap(ax, y, z, R.sho, R.elbow, .067, .060), t = along; a -= (n2 * .005 + ring(t, n, 24, .0055) * (t * t + .25));
  let f = cap(ax, y, z, R.elbow, R.wrist, .060, .053); t = along; f -= ring(t, n2, 26, .0055) * (1 - t * .5) + n * .003 + .007 * Math.exp(-(((t - .93) / .05) ** 2));
  d = smin(d, smin(a, f, .035), .045);
  const col = Math.max(Math.abs(len(x, z + .012) - .083 - (y - 1.4) * .06) - .013, Math.abs(y - 1.425) - .062); d = smin(d, col, .035);
  return smin(d, ell(x, y - 1.375, z + .125 - .3 * x * x, .108, .058, .048) - n * .006, .035);     // hood, folded back
}
function pants(x, y, z) {
  const ax = Math.abs(x), n = noise(x * 10 + z * 7, y * 9 - z * 6), n2 = noise(x * 19 + z * 11, y * 15);
  let d = ell(ax - .02, y - .895, z + .02, .145, .12, .118);
  let a = cap(ax, y, z, R.hip, R.knee, .108, .094), t = along; a -= n * .009 + ring(t, n2, 21, .005) * (.3 + t);
  let s = cap(ax, y, z, R.knee, [R.foot[0], .13, 0], .098, .102); t = along; s -= n2 * .007 + ring(t, n, 25, .007) * (.35 + .65 * t * t); s = smax(s, .115 - y, .012);
  d = smin(d, smin(a, s, .05), .06); return d;
}
export const bodyField = (x, y, z) => Math.min(jacket(x, y, z), pants(x, y, z));
function pack(x, y, z) { let d = box(x, y - 1.13, z + .215 + .10 * (y - 1.13) ** 2, .135, .215, .075, .05); d = smin(d, box(x, y - 1.06, z + .295, .095, .105, .03, .025), .015); d = smin(d, box(x, y - 1.335, z + .205, .12, .035, .06, .03), .02); return d - noise(x * 14, y * 11 + z * 5) * .004; }

// Helmet: a rounded, slightly squared shell with a short brim, soft ear pads and a raised nape
const shell = (x, y, z) => { const u = Math.abs(x / .121), v = Math.abs((y - .026) / .116), w = Math.abs((z + .012) / .146), k = (u ** 2.3 + v ** 2.3 + w ** 2.3) ** (1 / 2.3); return (k - 1) * .122; };
const helmet = (x, y, z) => { const ax = Math.abs(x); let d = shell(x, y, z); d = smax(d, -box(x, y + .106, z - .165, .2, .154, .125, .02), .010); d = smax(d, -.070 + .022 * clamp((-z - .02) / .08, 0, 1) - y, .012);
  d = smin(d, ell(x, y - .056, z - .122, .080, .009, .024), .016);
  return smin(d, ell(ax - .097, y + .046, z + .014, .019, .044, .047), .014); };
const wrapped = (x, y, z, hw, hh, off, th) => { const r = len(x, z + .035), a = Math.atan2(x, z + .035) * .15, dip = .012 * Math.exp(-((x / .02) ** 2)); return box(a, y + .004 + (y < 0 ? -dip : 0), r - off, hw, hh, th, .012); };
const frame = (x, y, z) => { let d = wrapped(x, y, z, .094, .047, .143, .017); const e = shell(x, y, z) - .006; return Math.min(d, smax(smax(Math.abs(e) - .005, Math.abs(y - .004) - .019, .004), z - .07, .004)); };
const lens = (x, y, z) => wrapped(x, y, z, .082, .037, .153, .011);
const buff = (x, y, z) => { let d = ell(x, y + .035, z - .012, .080, .095, .096); d = smin(d, ell(x, y + .052, z - .098, .020, .022, .024), .03); d = smin(d, cap(x, y, z, [0, -.23, -.045], [0, -.08, -.012], .078, .070), .04); return d - noise(x * 24, y * 34 + z * 9) * .003; };
// Boot and binding: origin at the ankle, toes toward +z, board surface at y = -.115
const boot = (x, y, z) => { const sole = box(x, y + .093, z - .035, .050 + .006 * clamp(z * 12, -1, 1), .014, .150, .013); let d = cap(x, y, z, [0, -.045, -.045], [0, -.055, .115], .058, .047); d = smax(d, -.09 - y, .01); d = smin(d, cap(x, y, z, [0, -.03, -.045], [0, .13, -.02], .060, .066), .05); return smin(d, sole, .008); };
const binding = (x, y, z) => { let d = box(x, y + .108, z - .015, .062, .007, .135, .006); d = Math.min(d, box(Math.abs(x) - .064, y + .082, z + .02, .005, .030, .085, .005));
  const hb = Math.max(Math.abs(len(x, z + .035) - .079) - .005, z + .062, Math.abs(y - .02) - .125, Math.abs(x) - .066 + .12 * Math.max(0, y)); d = Math.min(d, hb);
  const strap = (cy, cz, tilt, w, r) => { const v = (y - cy) + (z - cz) * tilt; return Math.max(Math.abs(boot(x, y, z) - .006) - r, Math.abs(v) - w, -.075 - y); };
  return Math.min(d, strap(.0, .035, 1.1, .020, .006), Math.max(strap(-.035, .125, 1.6, .019, .006), .085 - z), box(Math.abs(x) - .067, y - .012, z + .005, .008, .012, .02, .005)); };
// Glove: wrist at the origin, fingers along +y, slightly curled toward +z
const glove = (x, y, z) => { let d = cap(x, y, z, [0, -.045, 0], [0, .012, 0], .052, .040); d = smin(d, box(x, y - .052, z, .044, .044, .021, .020), .025);
  for (let i = 0; i < 4; i++) { const c = -.033 + i * .022, l = [.036, .046, .043, .030][i]; d = smin(d, smin(cap(x, y, z, [c, .088, 0], [c * 1.05, .088 + l, .020], .0125, .012), cap(x, y, z, [c * 1.05, .088 + l, .020], [c * 1.02, .080 + l, .052], .012, .0105), .006), .006); }
  return smin(d, cap(x, y, z, [.034, .030, .008], [.060, .072, .030], .016, .0125), .014); };

// Surface nets: one vertex per crossed cell, normals from the field itself
export function mesh0(f, lo, hi, h, shade) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], A = [], I = [];
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[q++] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const X = 1, Y = nx, Z = nx * ny, C = [0, X, Y, X + Y, Z, X + Z, Y + Z, X + Y + Z], E = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const q = i + j * Y + k * Z; let m = 0; for (let c = 0; c < 8; c++) if (V[q + C[c]] < 0) m |= 1 << c; if (!m || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, s = 0; for (const [a, b] of E) { if ((m >> a & 1) === (m >> b & 1)) continue; const va = V[q + C[a]], t = va / (va - V[q + C[b]]), d = a ^ b; sx += (a & 1) + (d === 1 ? t : 0); sy += (a >> 1 & 1) + (d === 2 ? t : 0); sz += (a >> 2 & 1) + (d === 4 ? t : 0); s++; }
    const x = lo[0] + (i + sx / s) * h, y = lo[1] + (j + sy / s) * h, z = lo[2] + (k + sz / s) * h, e = h * .6; let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e); const l = len(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    id[q] = P.length / 3; P.push(x, y, z); N.push(gx, gy, gz); const o = .075, ao = clamp((shade || f)(x + gx * o, y + gy * o, z + gz * o) / o, 0, 1); A.push(.4 + .6 * ao, 0, 0, 1); }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = i + j * Y + k * Z, a = V[q] < 0; for (const [d, u, v] of [[X, Y, Z], [Y, Z, X], [Z, X, Y]]) { if (a === V[q + d] < 0) continue; const s = [id[q], id[q - u], id[q - u - v], id[q - v]]; if (!a) s.reverse(); I.push(s[0], s[1], s[2], s[0], s[2], s[3]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); return g;
}
// Goofy riders face the other way: mirror the clothes toe to heel
function mirror(g) { const m = g.clone(); for (const a of ['position', 'normal']) { const v = m.attributes[a].array; for (let i = 2; i < v.length; i += 3) v[i] *= -1; } const ix = m.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } return m; }

export const BONES = ['pelvis', 'chest', 'armF', 'armR', 'foreF', 'foreR', 'thighF', 'thighR', 'shinF', 'shinR'];
function skin(g, parts) {   // each part: bone, segment, reach (bias, metres), side
  const p = g.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = [];
    for (const [b, a, e, bias, side] of parts) { const s = side || 1; c.push([BONES.indexOf(b), cap(x * s, y, z, a, e, 0, 0) + bias]); }
    const m = Math.min(...c.map(q => q[1])); for (const q of c) q[1] = Math.exp(-(((q[1] - m) / .042) ** 2)); c.sort((a, b) => b[1] - a[1]); let s = 0; for (let k = 0; k < 4; k++) s += c[k][1]; for (let k = 0; k < 4; k++) { si[i * 4 + k] = c[k][0]; sw[i * 4 + k] = c[k][1] / s; } }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); return g;
}
// The jacket's skirt hangs on the legs just as the trousers under it do, so a lifted thigh carries the hem along instead of coming through it
function drape(g, legs) {
  const p = g.attributes.position, t = { attributes: { position: p }, setAttribute(k, a) { this[k] = a.array; } }, I = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array; skin(t, legs);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), ax = Math.abs(p.getX(i)), a = clamp((1.04 - y) / .16, 0, 1), k = a * a * (3 - 2 * a) * clamp((.34 - ax) / .03, 0, 1); if (!k) continue;
    const m = new Map(), put = (b, w) => m.set(b, (m.get(b) || 0) + w); for (let q = i * 4; q < i * 4 + 4; q++) { put(I[q], W[q] * (1 - k)); const b = t.skinIndex[q], l = BONES.indexOf('thighF'), e = clamp(.5 + p.getX(i) / .19, 0, 1), f = e * e * (3 - 2 * e); if (b === l || b === l + 1) { put(l, t.skinWeight[q] * k * f); put(l + 1, t.skinWeight[q] * k * (1 - f)); } else put(b, t.skinWeight[q] * k); }   // eased from one leg to the other across the middle
    const L = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = L.reduce((a, q) => a + q[1], 0); for (let n = 0; n < 4; n++) { I[i * 4 + n] = L[n]?.[0] ?? 0; W[i * 4 + n] = (L[n]?.[1] ?? 0) / s; } }
}
const cache = {};
// scale > 1 gives a coarser figure for people seen from further off
export function shapes(scale = 1) {
  if (cache[scale]) return cache[scale]; const mesh = (f, lo, hi, h, sh) => { const k = Math.min(h * scale, (hi[0] - lo[0]) / 5); return mesh0(f, lo.map(v => v - k), hi.map(v => v + k), k, sh); }; const two = (b, a, e, bias = 0) => [[b + 'F', a, e, bias, 1], [b + 'R', a, e, bias, -1]];
  const j = skin(mesh(jacket, [-.60, .65, -.27], [.60, 1.54, .23], .0175, bodyField), [['pelvis', [0, .80, -.02], [0, .96, -.02], 0], ['chest', [0, 1.10, -.02], [0, 1.40, -.02], 0], ...two('arm', R.sho, R.elbow, .015), ...two('fore', R.elbow, R.wrist), ...two('thigh', [.12, .74, .03], R.knee, .085)]);
  const t = skin(mesh(pants, [-.42, .09, -.20], [.42, 1.06, .32], .0185, bodyField), [['pelvis', [0, .90, -.02], [0, 1.0, -.02], 0], ...two('thigh', [.10, .80, .01], R.knee), ...two('shin', R.knee, R.foot)]);
  drape(j, [['pelvis', [0, .90, -.02], [0, 1.0, -.02], 0], ...two('thigh', [.10, .80, .01], R.knee), ...two('shin', R.knee, R.foot)]);
  const k = mesh(pack, [-.18, .86, -.38], [.18, 1.42, -.06], .0165);
  const rigid = { helmet: mesh(helmet, [-.16, -.13, -.19], [.16, .19, .19], .0092), frame: mesh(frame, [-.16, -.08, -.19], [.16, .08, .16], .0076), lens: mesh(lens, [-.13, -.07, .0], [.13, .07, .16], .008), buff: mesh(buff, [-.12, -.33, -.15], [.12, .09, .15], .0125), boot: mesh(boot, [-.09, -.13, -.13], [.09, .22, .21], .0125), binding: mesh(binding, [-.09, -.13, -.15], [.09, .17, .21], .0098), glove: mesh(glove, [-.08, -.11, -.07], [.10, .17, .09], .0085) };
  return cache[scale] = { reg: { jacket: j, pants: t, pack: k }, goofy: { jacket: mirror(j), pants: mirror(t), pack: mirror(k) }, rigid };
}
