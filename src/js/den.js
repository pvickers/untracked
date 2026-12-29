// The sasquatch's cave: its shape, its floor and where you can stand in it. Pure numbers; denview.js draws it, squatch.js lives in it.
// It has its own space: u across, y up from the snow outside the mouth, w out of the mouth (+) and into the hill (-)
import { clamp, smooth, noise, X0, Z0, CELL, NX } from './mountain.js';
export const DEN = { id: 'den', name: 'the sasquatch’s cave', x: -180, z: 1470, rot: Math.PI / 2, y: 0, top: 5.3, hw: 12.5, back: -30 };
export const FIRE = { u: .7, w: -16.6, r: .72 }, SEAT = { u: 3.15, w: -19.15 }, NEST = { u: 8.6, w: -19.4 }, HOARD = { u: -6.6, w: -26 }, PAINT = { u0: -1.6, u1: 3.4, y0: -.55, y1: 1.95 };
export const toDen = (x, z) => [DEN.z - z, x - DEN.x];
export const fromDen = (u, w) => [DEN.x + w, DEN.z - u];
export const denNear = (x, z, r) => Math.hypot(x - DEN.x + 10, z - DEN.z) < r;
// The floor drops away as you go in
export const denFloor = (u, w) => -1.35 * smooth(-3, -11, w);
const hyp = Math.hypot, smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
// Passages and rooms: a line on the floor, with a width and a height at each end
const WAYS = [[0, 5, 0, -4, 1.75, 1.75, 3.0, 3.0], [0, -4, -2.1, -10.5, 1.75, 1.95, 3.0, 3.1], [-1.4, -16.4, 1.9, -17, 5.0, 5.1, 4.3, 4.5], [2.5, -17.6, 8.4, -19.4, 2.1, 2.5, 2.6, 2.7], [-3.4, -20, -6.4, -26, 1.65, 2.6, 2.7, 2.8]];
// Below 0 in the open air of the cave, above 0 in the rock; roughly metres
export function hollow(u, y, w) {
  let d = 9; const f = denFloor(u, w), Y = Math.max(0, y - f);
  for (const [a, b, c, e, r0, r1, h0, h1] of WAYS) { const du = c - a, dw = e - b, t = clamp(((u - a) * du + (w - b) * dw) / (du * du + dw * dw), 0, 1), r = r0 + (r1 - r0) * t, h = h0 + (h1 - h0) * t, q = hyp(hyp(u - a - du * t, w - b - dw * t) / r, Y / h); d = smin(d, (q - 1) * Math.min(r, h), 1.1); }
  return d;
}
// Shoulders of bare rock round the mouth: centre, then half sizes
const CRAG = [[-3.7, .9, -.7, 2.1, 3.7, 2.2], [3.9, .8, -.9, 2.3, 3.3, 2.1], [.3, 4.6, -1.5, 3.7, 1.75, 2.2], [-6.9, .1, -1.2, 2.2, 2.7, 1.9], [7.3, -.2, -1.5, 2.3, 2.3, 1.8], [-1.9, 5.4, -2.0, 1.7, 1.5, 1.6]];
export function crag(u, y, w) { let d = 9; for (const [a, b, c, p, q, r] of CRAG) d = smin(d, (hyp((u - a) / p, (y - b) / q, (w - c) / r) - 1) * Math.min(p, q, r), .7); return d; }
// On foot
const inBox = (u, w) => w < 1.7 && w > DEN.back && Math.abs(u) < DEN.hw;
export const inDen = (x, z) => { const [u, w] = toDen(x, z); return inBox(u, w) && hollow(u, denFloor(u, w) + .4, w) < 0; };
export const denAt = (x, z) => { const [u, w] = toDen(x, z); return DEN.y + denFloor(u, w); };
// Going in at the mouth, from the front and on the ground, is the only way to be inside
export function threshold(r) { const [u, w] = toDen(r.x, r.z); if (r.den) { if (w > 1.55 || w < DEN.back - 2 || Math.abs(u) > DEN.hw + 2) r.den = false; } else if (w < 1.4 && w > -.6 && Math.abs(u) < 1.42 && Math.abs(r.y - DEN.y) < 1.1) r.den = true; return r.den; }
export function denBlocks(x, z, y, den) {
  const [u, w] = toDen(x, z); if (Math.abs(u) > 16 || w > 5 || w < DEN.back - 2) return false; if (!den && w < 1.7 && Math.abs(u) < 1.75 && y - DEN.y < 1.1 && w > -.6) den = true;
  if (den && w < 1.7) return hollow(u, denFloor(u, w) + .95, w) > -.30 || hyp(u - FIRE.u, w - FIRE.w) < FIRE.r + .34 || THINGS.some(([a, b, r]) => hyp(u - a, w - b) < r + .24);
  return y - DEN.y < 3 && w > -2 && crag(u, y - DEN.y + .8, w) < .26;
}
// What's lying about: middle, and how far round it you have to walk
export const THINGS = [[3.55, -19.6, .45], [-7.5, -27.1, 1.0], [-5.0, -27.6, .45], [-3.9, -14.3, .55], [9.3, -20.1, 1.1]];
// For the camera: is this point in the rock or the snow above it?
export function denSolid(x, y, z, ground) { const [u, w] = toDen(x, z); if (Math.abs(u) > 16 || w > 4 || w < DEN.back - 2 || y > ground - .05 && w < 0 && crag(u, y - DEN.y, w) > .2) return false; const q = y - DEN.y; if (w > .6) return crag(u, q, w) < .25 && hollow(u, q, w) > -.25; return hollow(u, q, w) > -.28; }
// Is there open air between two spots on the floor?
export function denSees(a, b, c, d, room = -.5) { const L = hyp(c - a, d - b), n = Math.ceil(L / .4); for (let i = 1; i < n; i++) { const u = a + (c - a) * i / n, w = b + (d - b) * i / n; if (w < 1 && hollow(u, denFloor(u, w) + .9, w) > room) return false; } return true; }
// The way round inside: straight there if nothing's between, else by the next of these
const POSTS = [[0, -.6], [-.7, -6], [-2, -11], [-2.7, -16.4], [2.9, -14.2], [-.4, -19.4], [2.2, -18.7], [5.2, -18.5], [8, -18.6], [-4.1, -21.6], [-5.5, -24.6]], clearWay = (a, b) => { const du = b[0] - a[0], dw = b[1] - a[1], t = clamp(((FIRE.u - a[0]) * du + (FIRE.w - a[1]) * dw) / (du * du + dw * dw || 1), 0, 1); return hyp(a[0] + du * t - FIRE.u, a[1] + dw * t - FIRE.w) > 1.2 && denSees(...a, ...b, -.62); };
let far; const legs = () => { if (far) return far; const n = POSTS.length; far = POSTS.map((a, i) => POSTS.map((b, j) => i === j ? 0 : clearWay(a, b) ? hyp(a[0] - b[0], a[1] - b[1]) : 1e6)); for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) far[i][j] = Math.min(far[i][j], far[i][k] + far[k][j]); return far; };
export function denWay(u, w, tu, tw) { const a = [u, w], b = [tu, tw]; if (clearWay(a, b)) return b; const L = legs(), from = POSTS.map(p => clearWay(a, p) ? hyp(p[0] - u, p[1] - w) : 1e5 + 50 * hyp(p[0] - u, p[1] - w)), to = POSTS.map(p => clearWay(p, b) ? hyp(p[0] - tu, p[1] - tw) : 1e5 + 50 * hyp(p[0] - tu, p[1] - tw)); let best = 0, m = Infinity; for (let i = 0; i < POSTS.length; i++) { if (from[i] < .35) continue; for (let j = 0; j < POSTS.length; j++) { const c = from[i] + L[i][j] + to[j]; if (c < m) { m = c; best = i; } } } return POSTS[best]; }
// Trees, rocks, wildlife and slabs of snow stay off it, and off the line of sight from the run
export const denClear = (x, z) => { const [u, w] = toDen(x, z); return w > -36 && w < 24 && Math.abs(u) < 25 || w >= 24 && w < 48 && Math.abs(u) < 11; };
// A bluff over the cave for it to be inside, and level snow in front
export function shapeDen(H, surf) {
  const i0 = Math.round((DEN.x - X0) / CELL), j0 = Math.round((DEN.z - Z0) / CELL); DEN.y = H[j0 * NX + i0];
  for (let j = j0 - 16; j <= j0 + 16; j++) for (let i = i0 - 18; i <= i0 + 12; i++) { const k = j * NX + i, [u, w] = toDen(X0 + i * CELL, Z0 + j * CELL), a = Math.abs(u), n = noise(u / 5 + 3, w / 6 + 9);
    if (w <= -1.9) { const top = DEN.y + DEN.top + .55 * n - .05 * Math.max(0, -w - 14), k1 = (1 - smooth(9.5, u > 0 ? 24 : 29, a)) * (1 - smooth(-27, -35, w)); if (H[k] < top) H[k] += (top - H[k]) * k1; }
    else { const f = (1 - smooth(5, 15, a)) * (1 - smooth(7, 20, w)); H[k] += (DEN.y - H[k]) * f; if (surf[k * 4] < 20 && a < 6 && w < 9) surf[k * 4 + 2] = 0; } }
}
// What stops you on a board or a machine: the rocks each side, and the mouth itself, which is only for walking into
export function denSolids(add) { for (const [u, w, rad, gate] of [[-3.6, -1.0, 1.5], [3.8, -1.2, 1.5], [-6.6, -1.6, 1.3], [7.0, -1.8, 1.3], [-1.3, -.9, .95, 1], [0, -.9, .95, 1], [1.3, -.9, .95, 1], [SIGN.u - .62, SIGN.w, .1], [SIGN.u + .62, SIGN.w, .1]]) { const [x, z] = fromDen(u, w), o = add(x, z, rad); o.y = DEN.y; o.s = 3.5; if (gate) o.gate = true; else if (rad > 1) o.crag = true; } }
export const SIGN = { u: 3.9, w: 4.6, turn: -.16 };
