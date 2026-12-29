// Challenges from the crew: now and then one of them rides up with an idea. Say yes and they lead the way.
import { PISTES, END_Z, clamp, smooth, rng } from './mountain.js';
import { WILD } from './park.js';
import { SECRETS } from './secrets.js';
const FIRST = 150, AGAIN = 60, LINE = 12, TRY = 55;   // pay the first time and after; seconds on Mika's line, and the time you get
const SAY = {
  mika: ['Think you can hold my line? Put your board where mine goes.', 'Every turn, same place as me. Come on.', 'Follow my track. No short cuts.'],
  juno: ['I know a place. You have to promise not to put it on a sign.', 'Come with me. Trust me on this one.', 'There’s something back here most people ride straight past.'],
  sol: ['See that lip down there? Both of us. No braking.', 'I’m hitting the big one. You coming?', 'Straight line, big air. Last one down buys lunch.'],
};
const WON = { mika: 'That was a proper line. You’re getting good.', juno: 'Told you. Our secret, okay?', sol: 'YES. Did you see how high that was?' }, LOST = { mika: 'You were all over the place. We’ll try again.', juno: 'You lost me. Another time.', sol: 'Next time. It’ll still be there.' };
const ID = ['mika', 'juno', 'sol'], NAME = ['Mika', 'Juno', 'Sol'];
const jump = (r, z = r.z) => WILD.map((w, i) => ({ i, x: w[0] ?? w.x, z: w[1] ?? w.z, yaw: w[2] ?? w.yaw })).filter(w => w.z > z + 240 && w.z < z + 900 && Math.abs(w.x - r.x) < (w.z - z) * .55 && Math.abs(w.x - r.x) < 380);

// A way across the mountain that never has to climb: the cheapest path down a coarse grid, keeping off rock, trees and slopes that drag you sideways.
// Returns x for each STEP metres of z, or null if there's no good way
const STEP = 12, UP = 85;
export function route(w, x0, z0, s) {
  const zi = s.z - UP, tan = Math.tan(s.yaw), xi = s.x - tan * UP, n = Math.round((zi - z0) / STEP), q = {}; if (n < 8) return null; const a = Math.max(-735, Math.min(x0, xi) - 130), m = Math.ceil((Math.min(735, Math.max(x0, xi) + 130) - a) / STEP), dz = (zi - z0) / n;
  let cost = new Float64Array(m).fill(1e9), h = null; const from = [], i0 = clamp(Math.round((x0 - a) / STEP), 0, m - 1), i1 = clamp(Math.round((xi - a) / STEP), 0, m - 1); cost[i0] = 0;
  for (let j = 0; j <= n; j++) { const z = z0 + dz * j, now = new Float64Array(m), bad = new Float64Array(m), sx = new Float64Array(m); for (let i = 0; i < m; i++) { const x = a + i * STEP; w.sample(x, z, q); now[i] = q.h; sx[i] = q.hx; bad[i] = (q.rock > .3 ? 6 : 0) + (q.kick > 0 ? 3 : 0); w.near(x, z, 6, o => { if (Math.hypot(o.x - x, o.z - z) < o.rad + 4) bad[i] += 1.2; }); }
    if (j) { const next = new Float64Array(m).fill(1e9), f = new Int16Array(m); for (let i = 0; i < m; i++) for (let k = Math.max(0, i - 1); k <= Math.min(m - 1, i + 1); k++) { if (cost[k] > 1e8) continue; const dx = (i - k) * STEP, L = Math.hypot(dx, dz), down = (h[k] - now[i]) / L, side = Math.abs(sx[i] * dz / L); const c = cost[k] + bad[i] + .25 * (dx / dz) ** 2 + 30 * Math.max(0, .16 - down) + (down < .02 ? 60 : 0) + 5 * Math.max(0, side - .3) + (dx * sx[i] > 0 ? 2 * Math.abs(dx / dz) * sx[i] ** 2 : 0); if (c < next[i]) { next[i] = c; f[i] = k; } } from.push(f); cost = next; } h = now; }
  if (cost[i1] / n > 1.0) return null; const X = [i1]; for (let j = n - 1; j >= 0; j--) X.unshift(from[j][X[0]]); let P = X.map(i => a + i * STEP); P[0] = x0; P[n] = xi; for (let k = 0; k < 6; k++) P = P.map((x, j) => j && j < n ? (P[j - 1] + 2 * x + P[j + 1]) / 4 : x);
  return { cost: cost[i1] / n, line: z => { const u = (z - z0) / dz; if (u >= n) return s.x + tan * (z - s.z); if (u <= 0) return x0; const i = u | 0; return P[i] + (P[i + 1] - P[i]) * (u - i); } };
}

export class Dares {
  constructor(world, goals) { this.w = world; this.goals = goals; this.R = rng(Date.now() & 0xffffff); this.on = this.offer = null; this.wait = 70; this.last = -1; this.line = ''; this.lineT = 0; }
  say(i, text, t = 6) { this.line = `${NAME[i]}: “${text}”`; this.lineT = t; }
  // What each of them would have in mind from here
  idea(i, player, crew) {
    if (i === 0) return player.snow.groom > .6 && player.z < 3300 ? {} : null;
    if (i === 1) { const S = SECRETS.filter(s => s.z > player.z + 260 && s.z < player.z + 950 && Math.abs(s.x - player.x) < (s.z - player.z) * 1.1), fresh = S.filter(s => !this.goals.secrets.has(s.id)), l = fresh.length ? fresh : S; for (const s of l) { const way = route(this.w, crew[1].x, crew[1].z, s); if (way) return { to: s, way }; }
      // No hidden place within reach: a pocket of deep snow only Juno knows, well off to the side
      const q = {}, z = player.z + 480; if (z > END_Z - 300) return null; let best = null; for (const d of [150, -150, 210, -210]) { const x = player.x + d; if (Math.abs(x) > 420) continue; this.w.sample(x, z, q); if (q.powder < .7 || q.rock > .1 || q.ramp) continue; const to = { id: 'stash', x, z, yaw: 0 }, way = route(this.w, crew[1].x, crew[1].z, to); if (way && (!best || way.cost < best.way.cost)) best = { to, way }; } return best; }
    const l = jump(player); return l.length ? { to: l.sort((a, b) => Math.abs(a.x - player.x) / (a.z - player.z) - Math.abs(b.x - player.x) / (b.z - player.z))[0] } : null;
  }
  // Nothing like this in a race, on a lift, in a building or with something chasing you
  step(player, crew, dt, free, follow) {
    this.lineT -= dt; const o = this.on; if (o) return this.run(o, player, crew, dt, free, follow);
    if (this.offer) { const f = this.offer; if ((f.t -= dt) < 0 || !free || Math.abs(crew[f.i].z - player.z) > 130) { this.offer = null; this.wait = 60; } return; }
    if (!free || player.speed < 5 || (this.wait -= dt) > 0) return; this.wait = 4; const order = [0, 1, 2].filter(i => i !== this.last && Math.hypot(crew[i].x - player.x, crew[i].z - player.z) < 75 && !crew[i].wait); order.sort(() => this.R() - .5);
    for (const i of order) { const k = this.idea(i, player, crew); if (k) { this.offer = { i, ...k, t: 13, text: SAY[ID[i]][this.R() * 3 | 0] }; return 'offer'; } }
  }
  pay(i) { return this.goals.done.has(ID[i]) ? AGAIN : FIRST; }
  prompt() { const f = this.offer; return f && `${NAME[f.i]}: “${f.text}” Q says yes, for $${this.pay(f.i)}`; }
  // Yes
  take(player, crew) {
    const f = this.offer; if (!f) return false; this.offer = null; const c = crew[f.i], o = this.on = { i: f.i, to: f.to, t: 0, got: 0, falls: player.falls };
    if (f.i === 1) { const way = route(this.w, c.x, c.z, f.to) || f.way; c.lead = { to: f.to.z, swing: .26, gap: 20, line: way.line }; }
    else if (f.i) { const { x, z } = f.to, x0 = c.x, z0 = c.z, tan = Math.tan(f.to.yaw || 0), run = 95, zi = Math.max(z0 + 60, z - run); c.lead = { to: z, swing: .12, gap: 26, line: q => { const end = x + tan * (q - z), k = smooth(z0, zi, q); return x0 + (x + tan * (zi - z) - x0) * k * (q < zi ? 1 : 0) + (q >= zi ? end - x0 : 0); } }; }
    else c.lead = { swing: .80, gap: 17, line: q => PISTES[Math.abs(player.x - PISTES[0](player.z)) < Math.abs(player.x - PISTES[1](player.z)) ? 0 : 1](q) };
    if (f.i === 0) { const k = Math.abs(player.x - PISTES[0](player.z)) < Math.abs(player.x - PISTES[1](player.z)) ? 0 : 1; c.lead.line = PISTES[k]; } c.wait = 0; return true;
  }
  end(crew, won, quiet) {
    const { i } = this.on; crew[i].lead = null; this.on = null; this.last = i; this.wait = won ? 100 : 70; if (quiet) return; this.say(i, (won ? WON : LOST)[ID[i]]); if (!won) return 'lost';
    if (this.goals.done.has(ID[i])) this.goals.earn(AGAIN, `${NAME[i]}’s challenge`); else this.goals.win(ID[i]); return 'won';
  }
  run(o, p, crew, dt, free, follow) {
    o.t += dt; const c = crew[o.i]; if (!free) return this.end(crew, false, true); if (o.t > 200 || p.z > END_Z - 80) return this.end(crew, false);
    if (o.i === 0) { if (follow === 1) o.got += dt; if (o.got >= LINE) return this.end(crew, true); if (o.t > TRY) return this.end(crew, false); return; }
    if (o.i === 1) { if (o.found || o.to.id === 'stash' && Math.hypot(p.x - o.to.x, p.z - o.to.z) < 32) return this.end(crew, true); if (p.z > o.to.z + 90) return this.end(crew, false); return; }
    // Off the lip near where it should be, properly in the air, and still standing a second after
    if (p.aloft && !o.up && Math.hypot(p.x - o.to.x, p.z - o.to.z) < 15) { o.up = 1; o.falls = p.falls; o.high = 0; } if (o.up) { o.high = Math.max(o.high, p.airTime); if (!p.air) { if ((o.down = (o.down || 0) + dt) > .8) return this.end(crew, o.high > .9 && p.falls === o.falls); } else o.down = 0; }
    if (!o.up && p.z > o.to.z + 25) return this.end(crew, false);
  }
  found(id) { if (this.on?.i === 1 && this.on.to.id === id) this.on.found = true; }
  // How it's going, for the corner of the screen
  status(p) { const o = this.on; if (!o) return null; const d = o.to && Math.max(0, Math.round(Math.hypot(o.to.x - p.x, o.to.z - p.z) / 10) * 10); return o.i === 0 ? [`${Math.min(LINE, o.got).toFixed(0)} of ${LINE} s`, 'Hold Mika’s line', `${Math.max(0, Math.ceil(TRY - o.t))} s left`] : o.i === 1 ? ['Follow Juno', 'It’s not on the map', ''] : [o.up ? 'Hold on' : `${d} m`, 'Hit the giant jump with Sol', '']; }
  reset(crew) { for (const c of crew) c.lead = null; this.on = this.offer = null; this.wait = 70; this.lineT = 0; }
}
