// On foot, with the board under your arm: over the snow, up the café steps and round the village.
import { clamp, smooth, START_Z } from './mountain.js';
import { decks, inBuilding } from './layout.js';
import { roomAt, blocked, onStep, FLOOR } from './cafe.js';
import { railAt } from './park.js';
import { threshold, denAt, denBlocks, inDen } from './den.js';
import { wrap } from './physics.js';
const G = 9.81, Q = {};
export const WALK = { walk: 1.7, run: 3.9, back: 1.1, turn: 2.3, hop: 2.9, step: .55 };
// Length of a full stride (left and right) at a speed; the legs use it too, so feet don't slide
export const stride = v => clamp(.72 + .43 * Math.abs(v), .8, 2.4);
// Wooden terraces have a floor of their own, and railings with a gap at the steps
const local = (s, x, z) => { const c = Math.cos(s.rot), n = Math.sin(s.rot), dx = x - s.x, dz = z - s.z; return [dx * c - dz * n, dx * n + dz * c]; };
function deckAt(world, x, z) { for (const s of decks()) { if (Math.abs(x - s.x) > 24 || Math.abs(z - s.z) > 24) continue; const [u, w] = local(s, x, z); if (w < s.front || w > s.end + 1.1) continue; if (w <= s.end ? Math.abs(u) <= s.W / 2 : Math.abs(u) <= 1.5) return (s.y ??= world.sample(s.x, s.z, Q).h) + (w <= s.end ? .42 : .32); } return null; }
export function floorAt(world, x, z, den) { if (den && inDen(x, z)) return denAt(x, z); const h = world.sample(x, z, Q).h, R = roomAt(x, z); if (R) return (R.g ??= world.sample(R.x, R.z, {}).h) + FLOOR; const S = onStep(x, z); if (S) return Math.max(h, (S.g ??= world.sample(S.x, S.z, {}).h) + .26); const d = deckAt(world, x, z); return d !== null && d > h - .3 ? d : h; }
export const onDeck = (r, world) => !!r.den || deckAt(world, r.x, r.z) !== null || !!roomAt(r.x, r.z) || !!onStep(r.x, r.z);
const venue = (b, s) => !!b.deck || s.kind !== 'chalet' && !b.rack;   // you can walk onto these; cafe.js has their walls
function railing(x, z) { for (const s of decks()) { if (Math.abs(x - s.x) > 24 || Math.abs(z - s.z) > 24) continue; const [u, w] = local(s, x, z), a = Math.abs(u), h = s.W / 2, m = .28; if (w < s.front || w > s.end + m || a > h + m) continue; if (a > h - m || w > s.end - m && a > 1.5) return true; for (const [tx, tz] of s.tables) if (Math.abs(u - tx) < 1.1 && Math.abs(w - tz) < 1.12) return true; } return false; }

export function stroll(r, input, world, dt) {
  threshold(r); const g = world.sample(r.x, r.z, r.snow), floor = floorAt(world, r.x, r.z, r.den), deck = floor > g.h + .02 || onDeck(r, world), steer = clamp(input.steer || 0, -1, 1), tuck = clamp(input.tuck || 0, 0, 1), brk = clamp(input.brake || 0, 0, 1);
  r.landed = 0; r.safe = Math.max(0, r.safe - dt); r.bars += (steer - r.bars) * Math.min(1, dt * 9); r.heading = wrap(r.heading - r.bars * WALK.turn * dt);
  const n = Math.sin(r.heading), c = Math.cos(r.heading), up = deck ? 0 : (g.hx * n + g.hz * c), steep = deck ? 0 : Math.hypot(g.hx, g.hz), soft = deck ? 0 : g.powder;
  // Uphill and deep snow are slow going; past about 45 degrees you can't climb, and slide back down
  const dir = tuck > .02 ? 1 : -1, rise = up * dir, ease = (rise > 0 ? Math.max(0, 1 - 1.05 * rise) : 1 - .25 * Math.min(1, -rise)) * (1 - .42 * soft), want = (tuck > .02 ? tuck * (input.run ? WALK.run : WALK.walk) : -brk * WALK.back) * ease;
  const grounded = r.y - floor < .06; if (grounded) r.vf += clamp(want - r.vf, -9 * dt, 6 * dt); if (input.jump && !r.jumpWait && grounded) { r.up = WALK.hop; r.jumpWait = true; } if (!input.jump) r.jumpWait = false;
  let kx = r.kx || 0, kz = r.kz || 0; const f = Math.exp(-5 * dt); r.kx = kx * f; r.kz = kz * f; if (steep > .95) { kx -= g.hx / steep * (steep - .95) * 7; kz -= g.hz / steep * (steep - .95) * 7; }
  r.vx = n * r.vf + kx; r.vz = c * r.vf + kz; const ox = r.x, oz = r.z, oy = r.y, ok = (x, z) => !railing(x, z) && !blocked(x, z) && !denBlocks(x, z, r.y, r.den) && !inBuilding(x, z, .28, venue) && floorAt(world, x, z, r.den) - r.y < WALK.step; let x = ox + r.vx * dt, z = oz + r.vz * dt;
  if (!ok(x, z) && ok(ox, oz)) { if (ok(x, oz)) z = oz; else if (ok(ox, z)) x = ox; else { x = ox; z = oz; r.vf *= 1 - 12 * dt; } } r.x = x; r.z = z;
  // Trees, walls, rails and people
  const push = (px, pz, m) => { const dx = r.x - px, dz = r.z - pz, d = Math.hypot(dx, dz); if (d < m) { r.x = px + dx / (d || 1) * m; r.z = pz + dz / (d || 1) * m; } };
  world.near(r.x, r.z, 4, o => { if (!o.bld && !o.gate && !(r.den && o.crag) && r.y < o.y + (o.rad > .5 ? o.s * 1.1 : 9)) push(o.x, o.z, o.rad + .28); }); for (const p of world.folk || []) if (Math.abs(p.x - r.x) < .6 && Math.abs(p.z - r.z) < .6 && Math.abs(p.y - r.y) < 1.2) push(p.x, p.z, .55);
  if (r.z > world.parkZ[0] && r.z < world.parkZ[1] + 20) for (const R of world.rails) { const a = r.x - R.ax, b = r.z - R.az, s = a * R.n + b * R.c; if (s < -.3 || s > R.flat + .3 || Math.abs(a * R.c - b * R.n) > 4) continue; const P = railAt(R, clamp(s, 0, R.flat)), o = a * R.c - b * R.n - P.side, m = .3 + R.half; if (Math.abs(o) >= m || r.y > P.y - .05) continue; const e = Math.sign(o) || 1; r.x += R.c * (e * m - o); r.z -= R.n * (e * m - o); }
  r.x = clamp(r.x, -760, 760); r.z = clamp(r.z, START_Z - 80, 4340);
  // Steps and small bumps are taken by the legs; only a real drop leaves the ground
  threshold(r); const h = floorAt(world, r.x, r.z, r.den); if (r.up || r.y - h > .45) { r.up = (r.up || 0) - G * dt; r.y += r.up * dt; if (r.y <= h) { if (r.up < -3.5) r.landed = -r.up * .6; r.crouch = clamp(-r.up * .09, 0, .8); if (h - r.y < .06) r.y = h; r.up = 0; } } else r.y += (h - r.y) * Math.min(1, dt * 16);
  r.air = r.y - h > .12 && !!r.up; r.airTime = r.air ? r.airTime + dt : 0; r.alt = r.y - h; r.vy = clamp((r.y - oy) / dt, -9, 9); r.speed = Math.abs(r.vf) < .02 ? 0 : Math.min(Math.abs(r.vf), Math.hypot(r.x - ox, r.z - oz) / dt + .02); r.crouch *= 1 - 5 * dt; r.sink = deck ? 0 : .15 * g.powder; r.deck = deck;
  const was = Math.floor(r.gait * 2); if (!r.air) r.gait += (Math.sign(r.vf) * r.speed / stride(r.vf) + (r.speed < .3 ? Math.abs(r.bars) * .75 : 0)) * dt; if (Math.floor(r.gait * 2) !== was) { r.foot = (r.foot || 0) + 1; r.lead = Math.floor(r.gait * 2) & 1; }
  r.edge = r.edgeRate = r.hold = r.skid = r.charge = r.pop = r.brake = r.tuck = r.jit = r.jit2 = r.spin = r.flip = r.turnG = r.packed = 0; r.load = 1; r.rail = null; r.aloft = r.sw = false;
}
// Board off, or back on. Returns 'off', 'on', or what to do first
export function unstrap(r, world) {
  if (r.sled || r.fall) return null; if (r.air || r.rail) return r.walk ? null : 'Stop to take your board off';
  if (r.walk) { if (onDeck(r, world)) return r.den || roomAt(r.x, r.z) ? 'Go outside to put your board on' : 'Step onto the snow to put your board on'; Object.assign(r, { walk: false, vx: 0, vz: 0, vy: 0, safe: 1, spin: 0, brake: 0, jumpWait: true }); return 'on'; }
  if (r.speed > 3.5) return 'Stop to take your board off'; if (r.sw) r.heading = wrap(r.heading + Math.PI); afoot(r); return 'off';
}
export function afoot(r) { Object.assign(r, { walk: true, den: false, sw: false, vf: 0, bars: 0, gait: 0, up: 0, kx: 0, kz: 0, vx: 0, vy: 0, vz: 0, edge: 0, jumpWait: true }); }
