// Things the mountain made by itself, and that are good to ride: lips the wind has built, boulders buried under pillows of snow,
// frozen streams with banks on both sides, and trees that have come down. Nobody put a sign on any of them.
import { smooth, rng } from './mountain.js';
import { local, shaper, layLog } from './secrets.js';
const at = o => ({ ...o, c: Math.cos(o.yaw), n: Math.sin(o.yaw) });
// yaw: the way down through it
export const LIPS = [[-30, -530, .06, 3.3], [300, -980, -.05, 2.9], [330, 760, -.24, 3.1], [0, 3310, -.03, 2.5]].map(([x, z, yaw, drop], i) => at({ id: 'lip' + i, x, z, yaw, drop, w: 13 }));
export const PILLOWS = [[-60, -740, .20], [180, -650, -.25], [-180, 400, .17], [510, 1930, -.57]].map(([x, z, yaw], i) => { const R = rng(900 + i * 7), list = []; for (let r = 0; r < 9; r++) for (const c of r & 1 ? [-1, 1] : [-2, 0, 2]) { if (Math.abs(c) === 2 && R() < .3) continue; list.push({ u: 8 + r * 12.5 + (R() - .5) * 6.5, v: c * 4.4 + (R() - .5) * 3.4, h: 1.5 + .7 * R(), r: 3.1 + 1.0 * R() }); } return at({ id: 'pil' + i, x, z, yaw, len: 125, w: 14, r0: 1, list }); });
export const STREAMS = [[270, 1450, -.17, 280], [-300, 2080, .08, 270], [510, 3250, -.37, 270]].map(([x, z, yaw, len], i) => at({ id: 'str' + i, x, z, yaw, len, deep: 2.5, mid: u => (5.5 * Math.sin(u / 27 + i * 2) + 2.2 * Math.sin(u / 11.5 + i)) * smooth(0, 45, u) * (1 - smooth(len - 45, len, u)) }));
export const FELLED = [[-330, 1870, .36], [450, 2350, -.24], [-30, 2800, -.60], [300, 3340, .31]].map(([x, z, yaw], i) => at({ id: 'fel' + i, x, z, yaw, len: 58, list: [[3, 9.5 + i % 2, i & 1 ? 1.5 : -1.5, 'flat'], [27, 12.5 + i, i & 1 ? -1.6 : 1.6, i & 1 ? 'over' : 'flat', .55]] }));
const REACH = 320, ALL = () => [...LIPS, ...PILLOWS, ...STREAMS, ...FELLED];
// Trees and rocks keep out of the line itself, but come right up to it
export function naturalClear(x, z) {
  for (const s of ALL()) { if (Math.abs(x - s.x) > REACH || Math.abs(z - s.z) > REACH) continue; const [u, v] = local(s, x, z), a = Math.abs(v); if (s.drop ? u > -55 && u < 75 && a < s.w : s.deep ? u > -22 && u < s.len + 22 && Math.abs(v - s.mid(u)) < 9.5 : s.list[0].r ? u > -15 && u < s.len + 25 && a < s.w : u > -24 && u < s.len && a < 5.5) return true; } return false;
}
// How a pillow stands up out of the slope: easy to roll onto, steep off the front
const mound = (p, u, v) => { const a = u - p.u, b = Math.abs(v - p.v); return b > p.r + 1.6 || a < -7 || a > 4.4 ? 0 : p.h * smooth(-6.5, .4, a) * (1 - smooth(.8, 3.6, a)) * (1 - smooth(p.r * .42, p.r + 1.4, b)); };
export function shapeNatural(H, surf) {
  const shape = shaper(H, surf);
  for (const s of LIPS) { const D = s.drop; shape(s, -70, 95, 11, 30, (u, e, v) => { const edge = u - 1.3 * Math.sin(v / 6.5) + .024 * v * v; return (edge < 0 ? D * .72 * smooth(-62, -2, edge) : D * (.72 - .95 * smooth(0, 2.6, edge) + .23 * smooth(18, 80, edge))) * (1 - smooth(s.w - 3, s.w + 9, e)); }); }
  for (const s of PILLOWS) shape(s, -25, 160, 12, 26, (u, e, v) => { let h = 0; for (const p of s.list) h = Math.max(h, mound(p, u, v)); return h; });
  for (const s of STREAMS) shape(s, -26, s.len + 26, 9, 24, (u, e, v, k) => { const on = smooth(-20, 14, u) * (1 - smooth(s.len - 14, s.len + 20, u)), wob = 1 + .18 * Math.sin(u / 9 + (v > 0 ? 2 : 0)); if (e < 3.4 && on > .4 && surf[k * 4] < 20) { surf[k * 4 + 1] = Math.max(surf[k * 4 + 1], 190 * on); } return on * (-s.deep * (1 - smooth(2.4, 8.4 * wob, e) ** 1.25) + .55 * smooth(6, 8.6, e) * (1 - smooth(9.5, 15, e))); }, s.mid);
  for (const s of FELLED) shape(s, -30, 78, 5, 14, () => 0);
}
export const plantTrees = (world, W, R) => { for (const s of FELLED) for (const [d, len, side, form, bend] of s.list) { layLog(world, W, R, s, d, len, side, form, bend); R.at(-1).tree = true; Object.assign(W.at(-1), { drift: true, side: 2.2 }); } };
// The boulders that hold the pillows up, showing dark under their fronts, and a few along the banks of the streams
export function bareRocks(world) {
  const out = [], R = rng(41), q = {}, put = (s, u, v, size, sink, hard) => { const x = s.x + s.n * u + s.c * v, z = s.z + s.c * u - s.n * v; out.push({ x, z, y: world.sample(x, z, q).h - size * sink, s: size, r: R() * 6.28, rad: hard ? size * .85 : 0 }); };
  for (const s of PILLOWS) for (const p of s.list) { const show = R(), off = R(), size = R(); if (show < .5) put(s, p.u + .5 + .5 * off, p.v + (off - .5) * 2.6, 1.3 + 1.2 * size, .74 + .12 * off); }
  for (const s of STREAMS) for (let u = 18; u < s.len - 10; u += 16 + 14 * R()) { const e = R() < .5 ? -1 : 1; put(s, u, s.mid(u) + e * (9.8 + 1.6 * R()), .6 + .7 * R(), .35, true); }
  return out;
}
// Which one you're on, if any
export function onNatural(x, z) { for (const s of ALL()) { if (Math.abs(x - s.x) > REACH || Math.abs(z - s.z) > REACH) continue; const [u, v] = local(s, x, z); if (s.drop ? u > -4 && u < 5 && Math.abs(v) < s.w - 2 : s.deep ? u > 0 && u < s.len && Math.abs(v - s.mid(u)) < 10 : s.list[0].r ? u > 0 && u < s.len && Math.abs(v) < 13 : u > 0 && u < s.len && Math.abs(v) < 6) return { s, u, v }; } return null; }
