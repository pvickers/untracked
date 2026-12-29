// The snow changes through the day. Runs get worn and ice over where the sun can't reach, then soften where it can;
// powder gets tracked out, by you as much as anyone; and a good snowfall covers the lot.
import { X0, Z0, CELL, NX, NZ, FAR, FN, FX0, FZ0, PISTES, clamp, smooth, noise, inGully, LINE } from './mountain.js';
import { shared } from './scene.js';
const START = { worn: .60, tracked: .5 };

export class Snowpack {
  // `map` holds, for each spot: how tracked out it is, how readily it ices, how many people ride there, and avalanche debris
  constructor(world, patch, map) {
    this.w = world; this.patch = patch; this.map = map; this.box = new Map(); this.wait = 0; this.sweep = -1; this.used = false; this.sun = 1; this.warm = 0; this.reset(); const H = world.H, S = world.surf;
    for (let j = 3; j < NZ - 3; j++) { const z = Z0 + j * CELL; if (z < LINE + 10) continue; const c = PISTES.map(p => p(z)), hw = 14 + 3 * Math.sin(z / 210), lo = Math.max(3, Math.floor((Math.min(...c) - 110 - X0) / CELL)), hi = Math.min(NX - 4, Math.ceil((Math.max(...c) + 110 - X0) / CELL));
      for (let i = lo; i <= hi; i++) { const k = j * NX + i, x = X0 + i * CELL, gr = S[k * 4] / 255, d = Math.min(Math.abs(x - c[0]), Math.abs(x - c[1])) - hw;
        if (gr > .05) { const grade = Math.hypot(H[k + 3] - H[k - 3], H[k + 3 * NX] - H[k - 3 * NX]) / (6 * CELL); if (grade > .12) map[k * 4 + 1] = 255 * gr * smooth(.12, .52, noise(x / 19 + 3, z / 41) * .75 + noise(x / 8 + 9, z / 15) * .45 + .34 * smooth(.2, .5, grade) - .16) * smooth(.12, .26, grade); }
        else if (d < 95) map[k * 4 + 2] = 255 * (1 - smooth(4, 85, d)) * clamp(.62 + .55 * noise(x / 55 + 30, z / 85), 0, 1); } }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * CELL, z = Z0 + j * CELL; if (z < LINE + 10 || z > 3510 || x < -480 && z < 2400) continue; if (inGully(x, z)) { const k = (j * NX + i) * 4 + 2; if (map[k - 1] === 0) map[k] = Math.max(map[k], 170); } }
    world.condition = (r, g) => this.under(r, g);
  }
  reset() { this.worn = START.worn; this.tracked = START.tracked; this.bury = this.fresh = this.fall = 0; }
  // How much sun reaches a place: the same march to the horizon the shadows are drawn with, but one ray at a time
  sunny(x, y, z) {
    const s = shared.uSun.value, l = Math.hypot(s.x, s.z), dx = s.x / l, dz = s.z / l, up = s.y / l, H = this.w.H, F = this.w.far; let a = 1;
    for (let t = 6; t < 2600; t *= 1.13) { const X = x + dx * t, Z = z + dz * t, i = Math.round((X - X0) / CELL), j = Math.round((Z - Z0) / CELL), h = i >= 0 && i < NX && j >= 0 && j < NZ ? H[j * NX + i] : F[clamp(Math.round((Z - FZ0) / FAR * (FN - 1)), 0, FN - 1) * FN + clamp(Math.round((X - FX0) / FAR * (FN - 1)), 0, FN - 1)]; a = Math.min(a, (y + 1 + up * t - h) / (.6 + t * .02)); if (a <= 0) return 0; }
    return a;
  }
  // What a rider has under the board. Changes `g`, the plain description of the ground, and leaves the ice and slush on the rider
  // What a night does: the groomers go over everything, and if it's snowed the powder's untouched
  overnight(snowed) { this.worn = .08; if (snowed) { this.tracked = 0; this.bury = 1; this.used = true; this.fall = this.fresh = .85; } else { this.tracked *= .6; this.fall = 0; } }
  under(r, g) {
    if ((r.sunT = (r.sunT || 0) - 1) < 0) { r.sunT = 30; r.sunTo = this.sun > .02 ? this.sunny(r.x, g.h, r.z) : 0; r.sunNow ??= r.sunTo; } r.sunNow += (r.sunTo - r.sunNow) * .02;
    const k = this.at(r.x, r.z), M = this.map, cover = 1 - this.bury; let ice = 0, mush = 0, cut = 0;
    if (g.groom > .1) { ice = M[k + 1] / 255 * g.groom * (.35 + .75 * this.worn) * (1 - this.fresh) * (1 - .92 * r.sunNow * this.sun); mush = g.groom * r.sunNow * this.warm * (1 - this.fresh); }
    if (g.powder > .02) { const t = clamp(Math.max(0, M[k] / 255 - this.bury) + M[k + 2] / 255 * Math.max(0, this.tracked - .25) * .8, 0, 1); cut = t * .6 * g.powder; g.powder -= cut; g.wind += cut; g.chop = Math.min(1, g.chop + cut * .5); g.rough = Math.min(1, g.rough + cut * .35); }
    const deb = Math.max(0, M[k + 3] / 255 - this.bury); if (deb > .05) { g.chop = Math.min(1, g.chop + .7 * deb); g.rough = Math.min(1, g.rough + .5 * deb); }
    g.rough = Math.min(1, g.rough + .16 * ice); r.ice = (r.ice || 0) + (Math.min(1, ice) - (r.ice || 0)) * .08; r.mush = (r.mush || 0) + (mush - (r.mush || 0)) * .08;
  }
  at(x, z) { return (clamp(Math.round((z - Z0) / CELL), 0, NZ - 1) * NX + clamp(Math.round((x - X0) / CELL), 0, NX - 1)) * 4; }
  // Press something into the map around a point: channel, how much at the middle, how wide
  dab(ch, x, z, v, rad, who) { const ci = (x - X0) / CELL, cj = (z - Z0) / CELL, q = rad / CELL, i0 = Math.max(1, Math.ceil(ci - q)), i1 = Math.min(NX - 2, Math.floor(ci + q)), j0 = Math.max(1, Math.ceil(cj - q)), j1 = Math.min(NZ - 2, Math.floor(cj + q)), M = this.map; if (i1 < i0 || j1 < j0) return; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const f = 1 - Math.hypot(i - ci, j - cj) / q; if (f <= 0) continue; const k = (j * NX + i) * 4 + ch; M[k] = clamp(M[k] + v * f, 0, 255); } this.touch(who, i0, j0, i1, j1); if (ch !== 1) this.used = true; }
  touch(who, i0, j0, i1, j1) { const b = this.box.get(who); this.box.set(who, b ? [Math.min(b[0], i0), Math.min(b[1], j0), Math.max(b[2], i1), Math.max(b[3], j1)] : [i0, j0, i1, j1]); }
  // Where the groomer has just been, it's all fresh again
  combed(list) { const M = this.map; for (const [x, z] of list) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const k = this.at(x + a * CELL, z + b * CELL); M[k] = M[k + 3] = 0; M[k + 1] *= .5; } if (list.length) { const x = list.map(q => q[0]), z = list.map(q => q[1]), I = v => Math.round((v - X0) / CELL), J = v => Math.round((v - Z0) / CELL); this.touch('cat', Math.max(1, I(Math.min(...x)) - 2), Math.max(1, J(Math.min(...z)) - 2), Math.min(NX - 2, I(Math.max(...x)) + 2), Math.min(NZ - 2, J(Math.max(...z)) + 2)); } }
  // Runs once a frame. `snow` how hard it's snowing, `cover` how far the sky has clouded over, `hour` the time of day
  update(dt, riders, snow, cover, hour, riding) {
    const day = smooth(7.2, 10.6, hour) * (1 - smooth(15.6, 17.3, hour)); this.sun = day * (1 - cover); this.warm = smooth(9.5, 12.5, hour) * (1 - smooth(14.6, 16.6, hour)) * (1 - cover); this.fresh = clamp(this.fall = clamp((this.fall || 0) + dt * (snow > .3 ? snow / 45 : -1 / 150), 0, 1), 0, 1);
    if (riding) { this.worn = clamp(this.worn + dt / 600, 0, .98); this.tracked = clamp(this.tracked + dt / 900, 0, .95); }
    if (snow > .05) { this.worn = Math.max(.08, this.worn - dt * snow / 95); this.tracked = Math.max(0, this.tracked - dt * snow / 110); if (this.used && this.sweep < 0) this.bury = Math.min(1, this.bury + dt * snow / 90); }
    if (hour > 1 && hour < 4.6) this.worn += (.10 - this.worn) * (1 - Math.exp(-dt / 12));   // the groomers are out all night
    // Buried for good: wipe the map a band at a time, then start again
    if (this.bury >= 1 && this.sweep < 0) this.sweep = 1; if (this.sweep > 0 && dt > 0) { const a = this.sweep, b = Math.min(NZ - 2, a + 59), M = this.map; for (let k = a * NX * 4; k < (b + 1) * NX * 4; k += 4) M[k] = M[k + 3] = 0; this.patch(1, a, NX - 2, b); this.sweep = b + 1 >= NZ - 2 ? -1 : b + 1; if (this.sweep < 0) { this.bury = 0; this.used = false; } }
    if (this.sweep < 0) for (let i = 0; i < riders.length; i++) { const r = riders[i], o = r.trod ??= { x: r.x, z: r.z }, d = Math.hypot(r.x - o.x, r.z - o.z); if (d < .9) continue; if (d < 8 && !r.air && !r.lift && (r.snow.groom || 0) < .5) this.dab(0, r.x, r.z, (r.sled ? 95 : r.walk ? 35 : 34 + 70 * Math.max(r.skid, r.brake)) * Math.min(d, 2), r.sled ? 3 : 2.4, i); o.x = r.x; o.z = r.z; }
    if ((this.wait -= dt) < 0 && this.box.size) { this.wait = .4; for (const b of this.box.values()) this.patch(...b); this.box.clear(); }
    const u = shared; u.uPack.value.set(this.worn, this.tracked, this.bury, this.fresh); u.uTemp.value.set(this.sun, this.warm);
  }
}
