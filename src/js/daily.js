// Three fresh goals a day, picked by the date, so there's always something to ride for. No drawing here.
import { rng } from './mountain.js';
// [id, words, how many, unit, pay, what counts, test]. 'most' keeps the best single go; otherwise it all adds up over the day
const SETS = [
  [ ['spins', 'Land 6 spins of any size', 6, '', 80, 'spin'], ['threes', 'Land 3 spins of 360 or more', 3, '', 100, 'spin', v => v >= 360], ['flips', 'Land 3 flips', 3, '', 100, 'flip'], ['rails', 'Slide 6 rails to the end', 6, '', 100, 'rail'], ['giants', 'Land 2 of the giant jumps', 2, '', 120, 'giant'], ['air', 'Spend 20 seconds in the air', 20, 's', 90, 'air'] ],
  [ ['carves', 'Link 15 carved turns without skidding', 15, '', 90, 'carve', null, 'most'], ['deep', 'Ride 1,500 m of powder', 1500, 'm', 80, 'powder'], ['quick', 'Reach 85 km/h on your board', 85, 'km/h', 80, 'speed', null, 'most'], ['tracks', 'Follow the crew’s tracks for 30 seconds', 30, 's', 80, 'crew'], ['steady', 'Ride 2,500 m without falling', 2500, 'm', 90, 'clean', null, 'most'] ],
  [ ['race', 'Win a race against the crew', 1, '', 100, 'race', v => v > 0], ['races', 'Finish 2 races', 2, '', 80, 'race'], ['lifts', 'Ride 2 chairlifts to the top', 2, '', 80, 'lift'], ['lunch', 'Eat something at the café, hut or lodge', 1, '', 50, 'food'], ['groom', 'Groom 500 m of snow', 500, 'm', 90, 'groom'], ['torches', 'Ride 1,500 m of the torchlit run at night', 1500, 'm', 100, 'torch'], ['tracker', 'Run down the sasquatch', 1, '', 120, 'squatch'] ],
];
export const BONUS = 100;
export const today = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
export const pick = day => { const R = rng(day * 7 + 13); for (let i = 0; i < 4; i++) R(); return SETS.map(l => { const [id, text, need, unit, pay, ev, test, mode] = l[R() * l.length | 0]; return { id: 'day-' + id, text, need, unit, pay, ev, test, mode, daily: true }; }); };
export class Daily {
  constructor(d) { this.day = 0; this.p = {}; this.done = new Set(); this.list = []; const now = today(); this.set(now); if (d?.day === now) { for (const g of this.list) { const n = d.p?.[g.id]; if (n > 0) this.p[g.id] = Math.min(n, g.need); } this.done = new Set((Array.isArray(d.done) ? d.done : []).filter(id => this.list.some(g => g.id === id))); } }
  set(day) { this.day = day; this.list = pick(day); this.p = {}; this.done = new Set(); }
  // Midnight: a new set
  roll() { const now = today(); if (now === this.day) return false; this.set(now); return true; }
  get all() { return this.done.size === this.list.length; }
  // Something happened: returns the goals it finished
  hear(ev, n, v) { const out = []; for (const g of this.list) { if (g.ev !== ev || this.done.has(g.id) || g.test && !g.test(v)) continue; const was = this.p[g.id] || 0; this.p[g.id] = g.mode === 'most' ? Math.max(was, n) : was + n; if (this.p[g.id] !== was) this.last = g; if (this.p[g.id] >= g.need - 1e-6) { this.done.add(g.id); out.push(g); } } return out; }
  data() { return { day: this.day, p: this.p, done: [...this.done] }; }
}
