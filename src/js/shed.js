// Snow coming off the trees: when you brush the boughs, and when the wind gets into them.
const R = Math.random, SLOTS = 8;
export class Shed {
  constructor(world, spray, slots) { this.w = world; this.spray = spray; this.slots = slots; this.on = []; this.t = 0; this.wait = 6; }
  // `hit`: how hard, 0 to 1. from: who knocked it, if anyone
  drop(t, hit, from) {
    if (this.t < (t.bare || 0)) return false; t.bare = this.t + 80 + 40 * R(); let k = this.on.find(o => o.done && o.left <= 0) || (this.on.length < SLOTS ? null : this.on.reduce((a, b) => a.left < b.left ? a : b));
    if (!k) this.on.push(k = { i: this.on.length }); Object.assign(k, { t, hit, age: 0, em: 0, left: 1, done: false, a: from ? Math.atan2(from.z - t.z, from.x - t.x) : R() * 6.28, by: !!from }); return true;
  }
  update(dt, riders, gale, fresh, heard) {
    if (dt <= 0) return; this.t += dt; const me = riders[0];
    for (const r of riders) { if (r.lift || r.speed < 2.5 || Math.abs(r.x - me.x) > 90 || Math.abs(r.z - me.z) > 90) continue; this.w.near(r.x, r.z, 4, o => { if (!o.tree || this.t < (o.bare || 0)) return; const d = Math.hypot(r.x - o.x, r.z - o.z); if (d < .5 + 1.75 * o.s && r.y < o.y + 8 * o.s && this.drop(o, Math.min(1, .3 + r.speed / 22 + (r.fall ? .3 : 0)), r)) heard(d, .5 + r.speed / 18, r === me); }); }
    // On a still day a bough lets go now and then. In a gale they're going all round you
    if ((this.wait -= dt * (.12 + 2.2 * gale)) < 0) { this.wait = .5 + R() * 1.2; const L = []; this.w.near(me.x + me.vx * 1.5, me.z + me.vz * 1.5, 42, o => { if (o.tree && this.t >= (o.bare || 0)) L.push(o); }); const o = L[R() * L.length | 0]; if (o && this.drop(o, .25 + .5 * R() + .25 * gale)) heard(Math.hypot(o.x - me.x, o.z - me.z), .4, false); }
    for (const k of this.on) { const { t, hit } = k; k.age += dt; const T = .7 + .8 * hit, u = k.age / T;
      if (u < 1) { k.em += dt / T * (110 + 230 * hit); while (k.em > 1) { k.em--; const v = k.by ? (R() < .35 ? R() * .3 : .85 * (1 - u) + .15 * R()) : .9 * (1 - u) + .1 * R(), y = .9 + 9.4 * Math.max(.03, v), len = 2 * (1 - v) ** .8 + .2, a = k.a + (R() - .5) * (k.by ? 2.6 + 3 * u : 3.4), q = (len * (.80 + .42 * R()) + .15) * t.s, x = t.x + Math.cos(a) * q, z = t.z + Math.sin(a) * q, w = 3.5 * gale;
        if (R() < .55) this.spray.puff(x, t.y + y * t.s, z, Math.cos(a) * 1.5 + w, -.6 - R(), Math.sin(a) * 1.5 + w * .35, .09 + .17 * R() * R(), 1.3 + R(), .95, 0, 1);   // lumps
        else this.spray.puff(x, t.y + y * t.s, z, Math.cos(a) * 1.7 + w * 1.6, -.9 - R(), Math.sin(a) * 1.7 + w * .55, .30 + .75 * R() * (.5 + hit), 1.4 + 1.9 * R(), .24 + .28 * R(), .60, 1); } }
      else k.done = true;
      if (k.done) k.left = Math.max(0, k.left - dt / (fresh > .3 ? 45 : 110)); this.slots[k.i].set(t.x, t.z, Math.min(1, u * 1.2) * k.left * (.45 + .55 * hit), 0); }
  }
}
