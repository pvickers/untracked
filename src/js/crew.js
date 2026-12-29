// Three riders on the same physics as the player. They only choose steer, brake and tuck.
import { woods, onWoods } from './backwoods.js';
import { PISTES, GULLIES, START_Z, TOP_Z, LINE, END_Z, clamp, smooth } from './mountain.js';
import { PARKS, jumpLine, parkShare } from './park.js';
import { makeRider, step, wrap } from './physics.js';

const hw = z => 14 + 3 * Math.sin(z / 210);
// The side of a run without a park on it just here: that's where the powder is worth riding
const clearSide = (run, z) => { const p = PARKS.find(p => p.run === run && z > p.z0 - 130 && z < p.z0 + p.len + 110); return p ? -p.e : run ? -1 : 1; };
const inPark = (run, z) => PARKS.reduce((a, p) => p.run === run && !p.solo ? Math.max(a, parkShare(p, z)) : a, 0);
// They ride the run you're on, each in their own way. run: which one. soft: how much powder there's time for, 0 to 1
// swing: how far off the fall line each turn goes. wave: metres per pair of turns. gap: how far ahead of you. ride: their boards, same as in the shop
export const CREW = [
  { name: 'Mika', style: 'carver', color: 0xd8432b, pants: 0x23282d, trim: 0x2a1c1c, helmet: 0x1d2226, swing: .88, wave: 105, gap: 30, start: [-3, 25], ride: null,
    line: (z, run, soft) => { const p = soft > .2 && PARKS.find(p => p.run === run && !p.solo && z > p.z0 - 105 && z < p.z0 + p.len + 85); return p ? jumpLine(p, z) : PISTES[run](z); } },
  { name: 'Juno', style: 'powder', color: 0x1d8a86, pants: 0xb39c70, trim: 0x123f45, helmet: 0xe6e2d6, pack: 0x3a3f3a, swing: .62, wave: 78, gap: 20, start: [3.5, 17], ride: { deep: .70, grip: .97 },
    line: (z, run, soft) => PISTES[run](z) + clearSide(run, z) * (hw(z) - 5 + (PARKS.some(p => p.solo && p.run === run && z > p.z0 - 130 && z < p.z0 + p.len + 110) ? 3 : 15) * soft) },
  { name: 'Sol', style: 'charger', color: 0x6b4fa3, pants: 0x1c1f2a, trim: 0x2b2440, helmet: 0x5b4a8a, swing: .24, wave: 170, gap: 46, start: [1, 30], goofy: true, ride: { drag: .90, glide: .88 },
    line: (z, run) => PISTES[run](z) * .4 + (PISTES[run](z - 70) + PISTES[run](z + 70)) * .3 },
];

const ROCK = {};
export function makeCrew(world) {
  return CREW.map((c, i) => { const r = makeRider(c.start[0], TOP_Z + c.start[1], world); r.crew = c; r.phase = i * 2.1; r.think = 0; r.dodge = 0; r.input = { steer: 0, brake: 0, tuck: 0 }; r.wait = 0; r.ride = c.ride; r.lag = 0; r.cool = 8; return r; });
}

// Where the company is going: the run you're on, how far off it you are, or the narrow valley you've dropped into
const pack = { run: 0, off: 0, gully: null };
export function follow(player, dt) {
  const d = PISTES.map(f => player.x - f(player.z)), other = 1 - pack.run; if (Math.abs(d[other]) < Math.abs(d[pack.run]) - 12) { pack.run = other; pack.off = d[other]; }
  const o = d[pack.run], want = Math.abs(o) < 34 ? 0 : o; pack.off += (want - pack.off) * Math.min(1, dt * .8); if (Math.abs(pack.off) < 1) pack.off = 0;
  pack.gully = GULLIES.find(g => player.z > g.z0 + 60 && player.z < g.z1 - 60 && Math.abs(player.x - g.c(player.z)) < 30) || null; return pack;
}
export function stepCrew(r, player, all, world, dt) {
  const c = r.crew, v = Math.max(r.speed, 1), gap = r.z - player.z, R = r.race, D = R ? null : r.lead;   // D: showing you the way (dares.js)
  // Stay in company: match the player's pace around a preferred gap; push when it gets close
  const near = Math.abs(gap) < 14 ? 1 : 0;
  const wantGap = (D?.gap ?? c.gap) + near * 10;
  let pace = Math.max(player.vz > 0 ? player.speed : 0, 0) + (wantGap - gap) * .22 + near * 1.5;
  if (gap < 25) pace = Math.max(pace, 9);                    // never sit on top of a stopped player
  if (player.z > END_Z - 60) pace = 20;
  pace = clamp(pace, gap > c.gap + 45 ? 0 : 5, 33);
  // Waiting for you further down: off again in time to be up to speed when you arrive
  if (r.wait && (D?.needle || D?.woods) && Math.hypot(r.x - player.x, r.z - player.z) < 60 && !player.lift && player.speed > 2.5) r.wait = 0;
  if (r.wait) { if (D?.needle || D?.woods) pace = 0; else if (gap < 45 + player.speed * 2.4 || gap > 420) r.wait = 0; else pace = 0; }
  if (world.rush) pace = Math.max(pace, 24);   // something's coming down behind them
  if (R) pace = R.pace;
  const hurry = clamp((pace - r.speed) / 6, -1, 1);
  // Time for powder when you're cruising. Flat out, or left behind, they stay on the groomed snow
  const soft = R ? 0 : (1 - smooth(13, 18, player.speed)) * smooth(-25, 5, gap); r.soft2 = (r.soft2 ?? 1) + (soft - (r.soft2 ?? 1)) * Math.min(1, dt * .7);
  const run = R ? R.run : pack.run, off = R ? 0 : pack.off, line = z => { if (D) return clamp(D.line(z), -740, 740); if (!R && pack.gully && z < pack.gully.z1 - 40) return pack.gully.c(z); return clamp((off ? PISTES[run](z) + off + (c.line(z, run, 0) - PISTES[run](z)) : c.line(z, run, r.soft2)), -520, 520); };
  const swing = R ? R.swing : D ? D.swing * clamp(1 - .5 * hurry, .35, 1.2) * (D.to ? .15 + .85 * smooth(40, 170, D.to - r.z) : 1) : c.swing * (pack.gully ? .3 : 1) * (1 - .75 * smooth(-15, -70, gap)) * clamp(1 - .5 * hurry, .35, 1.35);
  r.phase += v * dt / c.wave * Math.PI * 2;

  // Mika straightens out and carries speed for the jumps
  const show = c.style === 'carver' && !off && !R && !D && r.soft2 > .2 ? smooth(.35, .8, inPark(run, r.z + 12)) : 0;

  r.think -= dt;
  if (r.think <= 0) {
    r.think = .1;
    const look = 12 + v * 1.3, zt = Math.min(r.z + look, 4500), own = line(zt) + (D ? clamp((line(r.z) - r.x) * 1.1, -14, 14) : 0);
    const aim = clamp(Math.atan2(own - r.x, look), -.9, .9);
    const base = aim + Math.sin(r.phase) * swing * (1 - show);
    // Feel ahead along a fan of headings and take the clearest one near the line
    // Sliding sideways, watch where you're really going, not where the board points
    const go = Math.atan2(r.vx, r.vz), slip = v > 3 ? smooth(.3, .7, Math.abs(wrap(go - r.heading))) : 0, mid = v > 3 ? base + wrap(go - base) * (.35 + .5 * slip) : base;
    let best = 1e9, pick = 0; const reach = 15 + v * 1.5;
    for (const o of [0, .18, -.18, .38, -.38, .65, -.65, 1, -1]) {
      const h = mid + o, sx = Math.sin(h), sz = Math.cos(h); let cost = Math.abs(o) * 1.4 + Math.abs(o - r.dodge) * .5 + (o * r.dodge < 0 ? 1.5 : 0);   // having picked a side of a tree, stay on it
      const probe = (ox, oz, rad) => { const dx = ox - r.x, dz = oz - r.z, along = dx * sx + dz * sz; if (along < -1 || along > reach) return; const off = Math.abs(dx * sz - dz * sx); if (off < rad) cost += (6 + 14 * (1 - along / reach)) * (1 - .5 * off / rad); };
      for (let d = 6; d < reach + 8; d += 8) world.near(r.x + sx * d, r.z + sz * d, 5, t => probe(t.x, t.z, t.rad + 1.5));
      for (let d = 5; d < reach; d += 6) if (world.sample(r.x + sx * d, r.z + sz * d, ROCK).rock > .35) { cost += 7 * (1 - .5 * d / reach); break; }
      for (const q of all) if (q !== r) probe(q.x, q.z, 2.2);
      if (cost < best) { best = cost; pick = o; }
    }
    r.dodge = pick; r.want = pick ? base + (mid - base) * slip + pick : base; r.risk = best;
  }
  const err = wrap(r.want - r.heading);
  r.input.steer = clamp(-err * 1.9, -1, 1) * (r.air ? .3 : 1);
  if (Math.abs(r.input.steer) < .1) r.input.steer = 0;
  r.input.brake = clamp(-hurry * 1.2 - .25, 0, 1) + (r.risk > 14 && v > 11 ? .5 : 0);
  r.input.tuck = hurry > .35 || r.speed < 4 && pace > 3 ? clamp(hurry, 0, 1) : 0;
  if (R) { r.input.tuck = clamp((pace + 1 - r.speed) / 3, 0, 1); r.input.brake = Math.max(clamp((r.speed - pace - 1.5) / 4, 0, 1), r.risk > 14 && v > 14 ? .4 : 0); }
  if (pace < 1) { r.input.brake = 1; r.input.tuck = 0; } if (R?.hold) { r.input.brake = 1; r.input.tuck = 0; }
  if (r.z > END_Z + 25) { r.input.brake = 1; r.input.tuck = 0; }
  // Mika springs off the lips and throws the odd flip
  if (c.style === 'carver') { r.input.jump = !r.air && r.snow.kick > 0; r.input.flip = r.air && show > .4 && r.left > .8 && r.falls + (r.z / 60 | 0) & 1 ? -1 : 0; }
  if (D && c.style === 'charger') r.input.jump = !r.air && r.snow.kick > 0;
  step(r, r.input, world, dt);
}

const Q = {}, put = (r, x, z, world, v, heading) => { const s = world.sample(x, z, Q); Object.assign(r, { x, z, y: s.h, vx: Math.sin(heading) * v, vz: Math.cos(heading) * v, vy: s.hz * v, speed: v, heading, edge: 0, edgeRate: 0, fall: 0, rail: null, aloft: false, flip: 0, flipDir: 0, turning: 0, spin: 0, spun: 0, sw: false, safe: 1.5, wasUp: undefined, soft2: 0 }); r.prev = { x, y: s.h, z }; };
export { put };
// Can the player see that spot, or is there a hill in the way?
function hidden(p, x, z, world) { const y0 = p.y + 2.4, y1 = world.sample(x, z, Q).h + 1.9, n = Math.ceil(Math.hypot(x - p.x, z - p.z) / 6); for (let i = 1; i < n; i++) { const t = i / n; if (world.sample(p.x + (x - p.x) * t, p.z + (z - p.z) * t, Q).h > y0 + (y1 - y0) * t) return true; } return false; }
// You rode back up: they took the lift, and join you from behind wherever you get off
export function gather(crew, player, world) {
  follow(player, 9); const behind = Math.cos(player.heading0 ?? 0) >= 0 ? -1 : 1; crew.forEach((r, i) => { if (Math.abs(r.z - player.z) < 170) return;
    const z = clamp(player.z + behind * (55 + 14 * i), (player.z < LINE ? START_Z : TOP_Z) - 8, END_Z - 20); put(r, clamp(r.crew.line(z, pack.run, 0) + pack.off, -400, 400), z, world, 1, 0); r.wait = 0; r.cool = 6; });
}
// Left well behind and out of sight: they know a quicker way, and wait for you at the side of the run past the next rise.
// Never placed where you could see it happen: behind a hill, or too far off to make out
export function regroup(r, player, world, dt = 1 / 120) {
  r.cool = Math.max(0, r.cool - dt); r.lag = r.z < player.z - 60 && player.speed > 5 && !r.race && (!r.lead || r.lead.woods) && !player.walk && !player.sled ? r.lag + dt : 0;
  if (r.lag < 3.5 || r.cool || player.air) return false; r.cool = .5; if (player.z > END_Z - 420) return false; const i = CREW.indexOf(r.crew), quiet = onWoods(player.x, player.z);
  for (let d = 130 + i * 8; d <= 300; d += 24) { const z = player.z + d, side = i === 1 ? 1 : -1, x = quiet ? woods(z) + side * 3.5 : pack.gully && z < pack.gully.z1 ? pack.gully.c(z) : clamp(PISTES[pack.run](z) + pack.off + side * (hw(z) - 2 - i), -520, 520); if (d < 270 && !hidden(player, x, z, world)) continue;
    let ok = true; world.near(x, z, 6, o => { if (Math.hypot(o.x - x, o.z - z) < o.rad + 3) ok = false; }); if (!ok) continue; put(r, x, z, world, 0, -side * 1.1); r.wait = 1; r.lag = 0; r.cool = 10; return true; }
  return false;
}
