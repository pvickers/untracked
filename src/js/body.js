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
export const REST = { hip: [.085, .90, -.02], knee, foot: [.26, .12, 0], pelvis: [0, .90, -.02], neck: [0, 1.40, -.02], sho: [.186, 1.345, -.02], elbow: [.372, 1.128, -.02], wrist: [.489, .920, .084] };
{ // put the knee exactly where the leg solver would
  const h = REST.hip, f = REST.foot, d = f.map((v, i) => v - h[i]), l = len(...d), u = d.map(v => v / l), x = (LEN.thigh ** 2 - LEN.shin ** 2 + l * l) / (2 * l), r = Math.sqrt(LEN.thigh ** 2 - x * x), p = [.35, 0, 1], k = p[0] * u[0] + p[1] * u[1] + p[2] * u[2], q = p.map((v, i) => v - u[i] * k), m = len(...q); for (let i = 0; i < 3; i++) knee[i] = h[i] + u[i] * x + q[i] / m * r;
  const e = REST.elbow, s = REST.sho, w = REST.wrist, fit = (a, b, L) => { const v = b.map((c, i) => c - a[i]), n = len(...v); for (let i = 0; i < 3; i++) b[i] = a[i] + v[i] / n * L; }; const off = w.map((c, i) => c - e[i]); fit(s, e, LEN.arm); for (let i = 0; i < 3; i++) w[i] = e[i] + off[i]; fit(e, w, LEN.fore); }
export const CUFF = REST.wrist.map((c, i) => (c - REST.elbow[i]) / LEN.fore);   // which way the sleeve points
const R = REST, ring = (t, n, f, w) => Math.sin(t * f + n * 3.2) * w;

function jacket(x, y, z) {
  const ax = Math.abs(x), n = noise(x * 9 + z * 6, y * 9 - z * 5), n2 = noise(x * 21 + 5, y * 17 + z * 19);
  // torso, flattened front to back, longer over the seat
  const w = mix(.214, .215, clamp((y - .9) / .35, 0, 1)) + .010 * clamp((.92 - y) / .2, 0, 1) - .007 * Math.exp(-(((y - .765) / .025) ** 2)) - .034 * clamp((y - 1.18) / .2, 0, 1) ** 2;
  let d = (len(x, (z + .015) / mix(.88, .70, clamp((y - .78) / .3, 0, 1))) - w) * .82; d = smax(d, y - 1.372, .13); if (y < 1.06) d = smin(d, pants(x, y, z) - .025 + .075 * clamp((y - .76) / .2, 0, 1), .05);   // cut to go over the hips and thighs
  d = smax(d, .700 + .012 * clamp(z / .06, 0, 1) - y, .02);
  d = smin(d, cap(ax, y, z, [.035, 1.394, -.022], R.sho, .064, .064), .06);
  const fold = ring(y * 1, n, 62, .0045) * Math.exp(-(((y - 1.0) / .12) ** 2)); d -= fold + n * .006;
  let a = cap(ax, y, z, R.sho, R.elbow, .071, .063), t = along; a -= (n2 * .005 + ring(t, n, 24, .0055) * (t * t + .25));
  let f = cap(ax, y, z, R.elbow, R.wrist, .062, .054); t = along; f -= ring(t, n2, 26, .0055) * (1 - t * .5) + n * .003 + .005 * Math.exp(-(((t - .90) / .05) ** 2)); f = smax(f, (ax - R.wrist[0]) * CUFF[0] + (y - R.wrist[1]) * CUFF[1] + (z - R.wrist[2]) * CUFF[2] - .010, .010);   // the cuff is cut square, so the glove comes out of it
  d = smin(d, smin(a, f, .035), .045);
  const col = Math.max(Math.abs(len(x, z + .012) - .083 - (y - 1.4) * .06) - .013, Math.abs(y - 1.425) - .062); d = smin(d, col, .035);
  return smin(d, ell(x, y - 1.392, z + .128 - .3 * x * x, .122, .064, .054) - n * .006, .035);     // hood, folded back
}
function pants(x, y, z) {
  const ax = Math.abs(x), n = noise(x * 10 + z * 7, y * 9 - z * 6), n2 = noise(x * 19 + z * 11, y * 15);
  let d = ell(ax - .02, y - .895, z + .02, .145, .12, .118);
  let a = cap(ax, y, z, R.hip, R.knee, .113, .097), t = along; a -= n * .010 + ring(t, n2, 21, .007) * (.3 + t);
  let s = cap(ax, y, z, R.knee, [R.foot[0], .13, 0], .091, .087); t = along; s -= n2 * .005 + ring(t, n, 25, .006) * (.3 + .7 * t * t); s = smax(s, .100 + .28 * clamp(z - .03, 0, .1) - y, .012);   // a close, straight leg with a few small folds; the hem rides up on the tongue and drops behind
  d = smin(d, smin(a, s, .05), .06); return d;
}
export const bodyField = (x, y, z) => Math.min(jacket(x, y, z), pants(x, y, z));
function pack(x, y, z) { let d = box(x, y - 1.13, z + .215 + .10 * (y - 1.13) ** 2, .135, .215, .075, .05); d = smin(d, box(x, y - 1.06, z + .295, .095, .105, .03, .025), .015); d = smin(d, box(x, y - 1.335, z + .205, .12, .035, .06, .03), .02); return d - noise(x * 14, y * 11 + z * 5) * .004; }

// Pack straps: bands lying on the jacket, over the shoulder clear of the collar, across the chest, then round under the arm to the pack.
// The same path is drawn flat in the jacket's own shader for when these are too far off to show
const straps = (x, y, z) => { const ax = Math.abs(x), up = clamp((y - 1.27) / .12, 0, 1), path = .098 + .05 * Math.max(0, 1.25 - y) + 4 * Math.max(0, 1.15 - y) ** 2 + .034 * up * up * (3 - 2 * up);
  const run = Math.max((Math.abs(ax - path) - .021) * .8, 1.0 - y, ax - .215, Math.min(1.22 - y, -.015 - z)), side = Math.max(Math.abs(y - .998) - .017, .100 - ax, ax - .232, z - .03), bar = Math.max(Math.abs(y - 1.20) - .010, ax - .105, .02 - z), e = Math.min(run, side, bar); if (e > .025) return e;
  const j = Math.abs(jacket(x, y, z) - .004); return Math.min(smax(j - .010, Math.min(run, side) - .002, .014), smax(j - .007, bar, .004)); };

// Helmet: one long smooth shell with a short brim. Its lower edge sweeps back from the brim, over the ear, and drops behind it; soft pads hang below
const shell = (x, y, z) => { const u = Math.abs(x / .121), v = Math.abs((y - .026) / .116), w = Math.abs((z + .012) / .146), k = (u ** 2.3 + v ** 2.3 + w ** 2.3) ** (1 / 2.3); return (k - 1) * .122; };
// The height of the shell's lower edge at each z. Anything under it is padding or webbing, so the shaders (EDGE) colour the helmet by the same line
const edge = z => { const s = clamp((-.066 - z) / .030, 0, 1); return -.004 + (z > 0 ? .365 : .17) * z - .054 * s * s * (3 - 2 * s) + 1.1 * Math.max(0, -.104 - z); };
export const EDGE = 'float es=clamp((-.066-q.z)/.030,0.,1.),eg=q.y-(-.004+(q.z>0.?.365:.17)*q.z-.054*es*es*(3.-2.*es)+1.1*max(0.,-.104-q.z));';
const pad = (x, y, z) => { const u = Math.abs(z + .033 + .10 * (y + .05)) - .036, v = Math.abs(y + .050) - .028, o = len(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - .030, w = Math.abs(Math.abs(x) - .094 - .1 * (y + .03) + 2.5 * (z + .03) ** 2) - .012; return smax(o, w, .014); };
const helmet = (x, y, z) => { const ax = Math.abs(x), e = y - edge(z), s = shell(x, y, z), t = clamp((e - .026) / .010, 0, 1) * clamp((.09 - z) / .05, 0, 1); let d = smin(s - .0028 * t * t * (3 - 2 * t), ell(x, y - .056, z - .122, .080, .009, .024), .016); d = smax(d, -e, .005);
  if (s < .03) d = Math.min(d, smax(smax(Math.abs(s - .008) - .007, len(Math.max(ax - .016, 0), Math.max(Math.abs(y - .012) - .034, 0)) - .007, .003), z + .08, .003));   // goggle clip
  d = Math.min(d, smax(smax(s + .009, -e - .014, .004), z - .085, .004), pad(x, y, z));   // lining and pads
  const ring = box(ax - .102, y + .096, z - .003, .005, .010, .013, .004), chin = Math.min(cap(ax, y, z, [.101, -.100, .006], [.060, -.112, .022], .006, .006), y < -.085 && s < .09 ? smax(Math.abs(buff(x, y, z) - .001) - .004, Math.max(Math.abs((z - .006) * .555 + (y + .100) * .832) - .008, ax - .064), .003) : 1); return Math.min(d, ring, chin, box(x - .083, y + .104, z - .024, .009, .009, .013, .004)); };
// Goggles: one tall lens wrapped round the face. The outline is arched on top, cut up over the nose, and swept in at the lower corners; `a` is the distance round the face
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const outline = (x, y, z) => { const a = Math.abs(Math.atan2(x, z + .035) * .15), low = -.027 - .029 * ease(.004, .040, a) + .026 * ease(.050, .100, a); return smax(smax(a - .097, y - .045 + .9 * a * a, .030), (low - y) * .82, .022); };
const rimAt = (a, y) => .0085 + .0085 * Math.exp(-(((a - .078) / .020) ** 2) - ((y + .034) / .020) ** 2);   // how wide the frame is round the lens: most at the lower corners
const wrapped = (o, x, y, z, off, th, r) => { const u = o + r, w = Math.abs(len(x, z + .035) - off + 1.5 * y * y) - th + r; return len(Math.max(u, 0), Math.max(w, 0)) + Math.min(Math.max(u, w), 0) - r; };
// The vent along each lower corner of the frame, drawn by rider.js as a dark slot that follows the outline
export const VENT = 'float ga=abs(atan(q.x,q.z+.035)*.15),gl=-.027-.029*smoothstep(.004,.040,ga)+.026*smoothstep(.050,.100,ga),gt=(q.y-gl)*.82-.0078,vent=(1.-smoothstep(.0016,.0028,abs(gt)))*smoothstep(.054,.060,ga)*(1.-smoothstep(.084,.090,ga))*step(.03,q.z)*step(q.y,-.012);';
// Where the strap meets the frame: a flat arm across the temple
const clip = (x, y, z) => { const px = Math.abs(x) - .113, pz = z - .056, t = clamp((px * -.027 + pz * .030) / .001629, 0, 1); return smax(len(px + .027 * t, pz - .030 * t) - .006, Math.abs(y - .004) - .017, .005); };
const frame = (x, y, z) => { const r = len(x, z + .035); let d = 1;
  if (z > -.01 && r > .105) { const o = outline(x, y, z), a = Math.abs(Math.atan2(x, z + .035) * .15); d = smax(wrapped(o, x, y, z, .145, .017, .006), -wrapped(o + rimAt(a, y), x, y, z, .166, .012, .003), .003); }
  if (z < .085 && Math.abs(y) < .06 && r > .07) { const e = shell(x, y, z) - .006; d = Math.min(d, smax(smax(Math.abs(e) - .005, Math.abs(y - .004 + .10 * (z - .055)) - .020, .004), z - .07, .004), clip(x, y, z)); } return d; };
const lens = (x, y, z) => wrapped(outline(x, y, z) + rimAt(Math.abs(Math.atan2(x, z + .035) * .15), y) - .0040, x, y, z, .146, .0105, .003);   // wider than the opening, so the frame gives it a clean edge
// The neck warmer turns with the head, so it ends in a ball on the neck joint, slimmer than the collar: any longer and it swings out through the jacket
const buff = (x, y, z) => { let d = ell(x, y + .035, z - .012, .080, .095, .096); d = smin(d, ell(x, y + .052, z - .098, .020, .022, .024), .03); d = smin(d, cap(x, y, z, [0, -.088, -.030], [0, -.050, -.012], .062, .070), .03); return d - noise(x * 24, y * 34 + z * 9) * .003; };
// Boot and binding: origin at the ankle, toes toward +z, board surface at y = -.115
const boot = (x, y, z) => { const sole = smax(len(x, z - clamp(z, -.075, .110)) - .053 - .005 * clamp(z * 12, -1, 1), Math.abs(y + .093) - .014, .006); let d = cap(x, y, z, [0, -.045, -.055], [0, -.052, .103], .058, .052); d = smax(d, -.09 - y, .01); d = smin(d, cap(x, y, z, [0, -.03, -.045], [0, .13, -.02], .061, .067), .05);
  d = smin(d, cap(x, y, z, [0, .005, .030], [0, .165, .048], .024, .026), .018); return smin(d, sole, .005); };
// Binding: a rounded base with side rails, a cup round the heel, a tall highback, and two ratchet straps done up on the outside (+x) of the foot
const ribbon = (x, y, z, a, b, ny, nz, w, h) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1), qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t, v = qy * ny + qz * nz; return smax(Math.abs(v) - w, Math.sqrt(Math.max(0, qx * qx + qy * qy + qz * qz - v * v)) - h, .003); };
const parts = (x, y, z) => { const ax = Math.abs(x), u = Math.max(ax - .024, 0), w = Math.max(Math.abs(z - .010) - .094, 0), heel = len(Math.max(ax - .016, 0), Math.max(-z - .080, 0)) - .050;
  let base = smax(len(u, w) - .048 - .25 * clamp(-.100 - y, 0, .012), Math.abs(y + .108 - .25 * Math.max(0, z - .11)) - .007, .004);
  base = Math.min(base, smax(Math.max(Math.abs(ax - .067) - .006, -z - .058, z - .075, -.114 - y), y + .046 + .44 * Math.max(0, z + .030), .008));
  base = Math.min(base, smax(smax(Math.abs(heel - .001) - .006, z + .020, .006), Math.abs(y + .060) - .024, .006));
  const ly = y + .035, hx = ax - (.060 - .010 * clamp(ly / .08, 0, 1) + .003 * clamp((y - .06) / .07, 0, 1) - .038), hy = y - .132, hz = z - .10 * ly; const hh = len(Math.max(ax - .016, 0), Math.max(-hz - .080, 0)) - .050;
  const hb = smax(smax(Math.abs(hh + .002) - .0062, Math.max(len(Math.max(hx, 0), Math.max(hy, 0)) + Math.min(Math.max(hx, hy), 0) - .038, -.068 - y), .009), hz + .085, .003);
  const disc = smax(len(y + .056, z + .010) - .016, Math.abs(ax - .074) - .006, .003); let strap = 1, clip = Math.min(1, disc);
  const B = boot(x, y, z); if (B < .05) {
    const v1 = (z - .035) * .66 - y * .75, a1 = (z - .035) * .75 + y * .66, v2 = (z - .107) * .887 - (y + .010) * .463, a2 = (z - .107) * .463 + (y + .010) * .887;
    strap = Math.min(smax(Math.abs(B - .007) - .007, Math.max(Math.abs(v1) - .032, -.036 - a1), .008), smax(Math.abs(B - .016) - .005, Math.max(Math.abs(v1) - .020, -.030 - a1), .006), smax(Math.abs(B - .010) - .004, Math.max(Math.abs(v1 - .004) - .011, -.078 - a1), .003), smax(Math.abs(B - .007) - .005, Math.max(Math.abs(v2) - .019, -.052 - a2), .007), smax(Math.abs(B - .008) - .004, Math.max(Math.abs(v2) - .010, -.095 - a2), .003));
    if (x > 0) clip = Math.min(clip, smax(Math.abs(B - .026) - .008, Math.max(Math.abs(v1) - .019, Math.abs(a1 + .012) - .029), .006), smax(Math.abs(B - .018) - .008, Math.max(Math.abs(v2) - .015, Math.abs(a2 + .030) - .022), .005)); }
  if (x > .03) clip = Math.min(clip, ribbon(x, y, z, [.064, -.004, .034], [.086, .064, .074], -.75, .66, .0115, .0052), ribbon(x, y, z, [.066, -.036, .092], [.086, .024, .110], -.463, .887, .0100, .0046));
  return [base, hb, strap, clip]; };
const binding = (x, y, z) => Math.min(...parts(x, y, z));
// Marks which part each corner belongs to, for the colours: g is .5 for straps and 1 for buckles, b is 1 for the highback
function marked(g) { const p = g.attributes.position, t = g.attributes.tint, I = g.index.array, hb = []; for (let i = 0; i < p.count; i++) { const a = parts(p.getX(i), p.getY(i), p.getZ(i)); hb[i] = a[1] === Math.min(...a); }
  for (let k = 0; k < 3; k++) { const s = new Float32Array(p.count * 4); for (let i = 0; i < I.length; i++) { const a = I[i], b = I[i % 3 < 2 ? i + 1 : i - 2]; for (let c = 0; c < 3; c++) s[a * 4 + c] += p.array[b * 3 + c]; s[a * 4 + 3]++; } for (let i = 0; i < p.count; i++) if (hb[i] && s[i * 4 + 3]) for (let c = 0; c < 3; c++) p.array[i * 3 + c] += (s[i * 4 + c] / s[i * 4 + 3] - p.array[i * 3 + c]) * .5; }   // smooth the highback's edge
  for (let i = 0; i < p.count; i++) { const a = parts(p.getX(i), p.getY(i), p.getZ(i)), k = a.indexOf(Math.min(...a)); t.setY(i, k > 1 ? (k - 1) / 2 : 0); t.setZ(i, k === 1 ? 1 : 0); } return g; }
// Glove: wrist at the origin, fingers along +y, slightly curled toward +z
const glove = (x, y, z) => { let d = cap(x, y, z, [0, -.030, 0], [0, .014, 0], .036, .038); d = smin(d, box(x, y - .055, z, .047, .042, .021, .020), .025);
  for (let i = 0; i < 4; i++) { const c = -.0368 + i * .0245, l = [.036, .044, .041, .030][i], s = 1 + .05 * l / .044, y1 = .090 + l, z1 = .010, y2 = y1 + .6 * l, z2 = .030, y3 = y2 + .14 * l, z3 = .050; d = smin(d, smin(smin(cap(x, y, z, [c, .086, 0], [c * s, y1, z1], .0128, .0120), cap(x, y, z, [c * s, y1, z1], [c * s, y2, z2], .0120, .0114), .004), cap(x, y, z, [c * s, y2, z2], [c * s, y3, z3], .0114, .0104), .004), .003); }
  return smin(d, smin(cap(x, y, z, [.036, .026, .008], [.062, .062, .024], .0175, .0140), cap(x, y, z, [.062, .062, .024], [.066, .092, .038], .0140, .0120), .005), .012); };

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
function mirror(g, axis = 2) { const m = g.clone(); for (const a of ['position', 'normal']) { const v = m.attributes[a].array; for (let i = axis; i < v.length; i += 3) v[i] *= -1; } const ix = m.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } return m; }

export const BONES = ['pelvis', 'chest', 'armF', 'armR', 'foreF', 'foreR', 'thighF', 'thighR', 'shinF', 'shinR'];
function skin(g, parts) {   // each part: bone, segment, reach (bias, metres), side
  const p = g.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = [];
    for (const [b, a, e, bias, side] of parts) { const s = side || 1; c.push([BONES.indexOf(b), cap(x * s, y, z, a, e, 0, 0) + bias]); }
    const m = Math.min(...c.map(q => q[1])); for (const q of c) q[1] = Math.exp(-(((q[1] - m) / .042) ** 2)); c.sort((a, b) => b[1] - a[1]); let s = 0; for (let k = 0; k < 4; k++) s += c[k][1]; for (let k = 0; k < 4; k++) { si[i * 4 + k] = c[k][0]; sw[i * 4 + k] = c[k][1] / s; } }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); return g;
}
// Lets go of the arms below the armpit, so a raised arm doesn't drag the pack straps off the ribs
function pin(g, chest) {
  const p = g.attributes.position, t = { attributes: { position: p }, setAttribute(k, a) { this[k] = a.array; } }, I = g.attributes.skinIndex.array, W = g.attributes.skinWeight.array; skin(t, chest);
  for (let i = 0; i < p.count; i++) { const k = clamp((1.28 - p.getY(i)) / .12, 0, 1); if (!k) continue; const m = new Map(), put = (b, w) => m.set(b, (m.get(b) || 0) + w); for (let q = i * 4; q < i * 4 + 4; q++) { put(I[q], W[q] * (1 - k)); put(t.skinIndex[q], t.skinWeight[q] * k); }
    const L = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = L.reduce((a, q) => a + q[1], 0); for (let n = 0; n < 4; n++) { I[i * 4 + n] = L[n]?.[0] ?? 0; W[i * 4 + n] = (L[n]?.[1] ?? 0) / s; } }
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
  const hold = [['pelvis', [0, .80, -.02], [0, .96, -.02], 0], ['chest', [0, 1.10, -.02], [0, 1.40, -.02], 0], ['chest', [.095, 1.02, -.02], [.095, 1.24, -.02], 0], ['chest', [-.095, 1.02, -.02], [-.095, 1.24, -.02], 0], ...two('arm', R.sho, R.elbow, .015), ...two('fore', R.elbow, R.wrist), ...two('thigh', [.12, .74, .03], R.knee, .085)], fine = (a, b) => scale === 1 ? a : b, j = skin(mesh(jacket, [-.62, .65, -.27], [.62, 1.56, .23], fine(.0155, .0175), bodyField), hold);
  const t = skin(mesh(pants, [-.42, .09, -.20], [.42, 1.06, .32], .0185, bodyField), [['pelvis', [0, .90, -.02], [0, 1.0, -.02], 0], ...two('thigh', [.10, .80, .01], R.knee), ...two('shin', R.knee, R.foot)]);
  drape(j, [['pelvis', [0, .90, -.02], [0, 1.0, -.02], 0], ...two('thigh', [.10, .80, .01], R.knee), ...two('shin', R.knee, R.foot)]);
  const st = scale === 1 && skin(mesh(straps, [-.26, .96, -.25], [.26, 1.50, .20], .0088), hold), k = mesh(pack, [-.18, .86, -.38], [.18, 1.42, -.06], .0165);
  if (st) pin(st, hold.slice(0, 4));
  const rigid = { helmet: mesh(helmet, [-.16, -.15, -.19], [.16, .19, .19], fine(.0066, .0092)), frame: mesh(frame, [-.16, -.08, -.19], [.16, .08, .18], fine(.0040, .0076)), lens: mesh(lens, [-.13, -.07, .0], [.13, .07, .17], fine(.0044, .008)), buff: mesh(buff, [-.12, -.19, -.15], [.12, .09, .15], .0125), boot: mesh(boot, [-.09, -.13, -.13], [.09, .23, .21], fine(.0088, .0125)), binding: marked(mesh(binding, [-.10, -.13, -.16], [.115, .19, .19], fine(.0047, .0098))), glove: mesh(glove, [-.08, -.08, -.05], [.10, .19, .09], fine(.0062, .0085)) };
  rigid.bindingL = mirror(rigid.binding, 0);
  return cache[scale] = { reg: { jacket: j, pants: t, pack: k, straps: st }, goofy: { jacket: mirror(j), pants: mirror(t), pack: mirror(k), straps: st && mirror(st) }, rigid };
}
