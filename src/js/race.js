// Races against the crew: three courses between two arches. Same snow, same physics; only how hard they push changes.
import { PISTES, rng } from './mountain.js';
import { put } from './crew.js';
import { COURSES, arches } from './layout.js';
export { COURSES, arches };
// Speeds each of them aims for, m/s, on each course. Every win makes them try harder next time
const PACE = [[17.4, 16.6, 16.9], [16.5, 17.5, 16.9], [15.6, 15.9, 16.7]], HARDER = [1, 1.13, 1.27, 1.42], SWING = [.34, .24, .15, .08], PAY = [100, 150, 200, 250], SECOND = 40;
const PLACE = ['1st', '2nd', '3rd', '4th'], secs = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
export { PLACE, secs };
export class Races {
  constructor(world, goals) { this.w = world; this.goals = goals; this.R = rng(Date.now() & 0xffffff); this.on = null; this.last = null; this.lastT = 0; }
  level(c) { return Math.min(PAY.length - 1, this.goals.races[c.id]?.wins || 0); }
  prize(c) { return PAY[this.level(c)]; }
  // The course whose start you're coming up to, or the one you've just raced
  near(r) { if (this.on || r.sled || r.walk || r.lift || r.fall) return null; return COURSES.find(c => r.z > c.z0 - 75 && r.z < c.z0 + 12 && Math.abs(r.x - PISTES[c.run](r.z)) < 30) || (this.lastT > 0 ? this.last : null); }
  // Everyone on the line, four abreast, facing down the run
  line(c, player, crew) {
    const lv = this.level(c), f = PISTES[c.run], z = c.z0 - 1, yaw = Math.atan((f(z + 6) - f(z - 6)) / 12), order = [player, ...crew], slot = [-2.4, 2.4, -7.2, 7.2];
    order.forEach((r, i) => { put(r, f(z) + slot[i] * Math.cos(yaw), z - slot[i] * Math.sin(yaw), this.w, 0, yaw); r.brake = r.tuck = r.pop = r.skid = r.hold = r.charge = 0; r.air = false; r.wait = 0; });
    crew.forEach((r, i) => { r.race = { run: c.run, pace: PACE[COURSES.indexOf(c)][i] * HARDER[lv] * (.98 + .04 * this.R()), swing: SWING[lv], hold: true, late: .12 + .25 * this.R() }; });
    this.on = { c, lv, t: -3.6, times: order.map(() => 0), prize: PAY[lv], beep: 4, prev: order.map(r => r.z) }; this.lastT = 0;
  }
  get held() { return !!this.on && this.on.t < 0; }
  off(crew) { this.on = null; for (const r of crew) r.race = null; }
  // Returns 'count', 'go', 'called off', or the result once you cross the line
  step(player, crew, dt) {
    this.lastT = Math.max(0, this.lastT - dt); const o = this.on; if (!o) return null; const { c } = o, was = o.t; o.t += dt;
    if (o.t < 0) { const n = Math.ceil(-o.t); if (n !== o.beep && o.t > -3) { o.beep = n; return 'count'; } return null; }
    crew.forEach(r => { if (r.race && o.t > r.race.late) r.race.hold = false; });
    [player, ...crew].forEach((r, i) => { if (!o.times[i] && r.z >= c.z1) { o.times[i] = o.t - dt * (r.z - c.z1) / Math.max(.01, r.z - o.prev[i]); if (i) r.race = null; } o.prev[i] = r.z; });
    if (was < 0) return 'go';
    if (player.walk || player.sled || player.lift || Math.abs(player.x - PISTES[c.run](player.z)) > 190 || o.t > 300) { this.off(crew); return 'called off'; }
    if (!o.times[0]) return null;
    const mine = o.times[0], place = o.times.filter((t, i) => i && t && t < mine).length, first = place ? o.times.reduce((b, t, i) => i && t && (!b || t < o.times[b]) ? i : b, 0) : 0, G = this.goals, rec = G.races[c.id] ||= { wins: 0, best: 0 }, pay = place === 0 ? o.prize : place === 1 ? SECOND : 0, best = !rec.best || mine < rec.best;
    if (!place) rec.wins++; if (best) rec.best = mine; this.off(crew); this.last = c; this.lastT = 14; const res = { c, place, first, mine, pay, best, gap: place ? mine - o.times[first] : 0 };
    G.earn(pay, place ? `${PLACE[place]} in the ${c.name}, ${secs(mine)}` : `You won the ${c.name}, ${secs(mine)}`); G.hear('race', 1, place === 0 ? 1 : 0); if (!place) { G.win('win1'); G.to('win3', Object.values(G.races).filter(q => q.wins).length); if (o.lv === PAY.length - 1) G.win('top'); } return res;
  }
  // Your place just now, and who's nearest: the one ahead, or behind you if you lead
  standing(player, crew) { const o = this.on; if (!o || o.t < 0) return null; const z = crew.map((r, i) => o.times[i + 1] ? 1e6 - o.times[i + 1] : r.z), ahead = z.filter(q => q > player.z), place = ahead.length; let k = -1; z.forEach((q, i) => { const d = q - player.z; if (place ? d > 0 && (k < 0 || q < z[k]) : k < 0 || q > z[k]) k = i; }); return { place, who: k, gap: z[k] > 9e5 ? null : Math.abs(z[k] - player.z), left: Math.max(0, o.c.z1 - player.z), t: o.t }; }
}
