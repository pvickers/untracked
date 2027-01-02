// Goals: things to try, each paying once, plus three new ones a day (daily.js) and what the races pay (race.js). This watches the ride and never changes it.
import { PISTES, TOP_Z, END_Z, GULLIES, inGully, clamp } from './mountain.js';
import { WILD } from './park.js';
import { onDeck } from './walk.js';
import { SECRETS } from './secrets.js';
import { GRABS } from './physics.js';
import { onNatural } from './natural.js';
import { onWoods, WOODS } from './backwoods.js';
import { roomAt, onStep } from './cafe.js';
const onHome = (x, z) => roomAt(x, z)?.kind === 'home' || !!onStep(x, z);
import { Daily, BONUS } from './daily.js';
const KM = 3.6, time = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export { time };
// [id, words, pay, progress]. Progress runs from 0 to the number it needs
export const GROUPS = [
  ['Tricks', [['180', 'Land a 180', 50], ['360', 'Land a 360', 100], ['back', 'Land a backflip', 100], ['front', 'Land a front flip', 100], ['switch', 'Ride switch for 10 seconds', 100, 10, 's'], ['grab', 'Grab the board in the air: hold Shift', 50], ['press', 'Spin a 360 on the snow: hold Shift, then ← or →', 100], ['combo', 'Land a flip and a spin in one jump', 200], ['flipgrab', 'Grab the board during a flip', 200], ['grabs', 'Land all six grabs', 300, 6], ['540', 'Land a 540', 250], ['double', 'Land a double flip: hold ↓ or ↑ off a giant jump', 300]]],
  ['Speed', [['v70', 'Reach 70 km/h on your board', 50], ['v90', 'Reach 90 km/h on your board', 150], ['t8', 'Top to valley in under 6 minutes', 150], ['t6', 'Top to valley in under 5 minutes', 300], ['t5', 'Top to valley in under 4 minutes', 600]]],
  ['Riding', [['carve', 'Link 8 carved turns without skidding', 75, 8], ['powder', 'Ride 400 m of powder in one go', 75, 400, 'm'], ['crew', 'Follow a crew member’s track for 10 seconds', 75, 10, 's'], ['slot', 'Ride the Slot from top to bottom', 150], ['face', 'Ride down the Face without falling', 150], ['clean', 'Top to valley without falling', 200], ['squatch', 'Run down the sasquatch', 250], ['woods', 'Ride Backwoods to the end without falling', 150]]],
  ['Made by the mountain', [['lip', 'Drop off a lip the wind built, and land it', 100], ['pillow', 'Bounce off three snow pillows in one go', 100, 3], ['stream', 'Ride 200 m of a frozen stream', 100, 200, 'm'], ['tree', 'Slide a fallen tree to the end', 75]]],
  ['Parks and jumps', [['rail', 'Slide a rail to the end', 50], ['rainbow', 'Slide a rainbow rail to the end', 100], ['rails4', 'Slide 4 rails to the end in one run', 200, 4], ['wild', 'Land one of the giant jumps', 150], ['wild5', 'Land 5 different giant jumps', 400, 5], ['jam', 'Jam the pole or slide the snowed-in container', 75], ['wall', 'Carve up the wall ride', 75], ['cat', 'Jump over the parked groomer', 200], ['pipe', 'Get 3 airs out of the halfpipe in one run', 200, 3]]],
  ['Races', [['win1', 'Win a race against the crew', 150], ['win3', 'Win all three race courses', 400, 3], ['top', 'Beat the crew at their very best', 600]]],
  ['The crew', [['mika', 'Hold Mika’s line when they dare you', 150], ['juno', 'Follow Juno somewhere secret', 150], ['sol', 'Hit a giant jump with Sol', 150]]],
  ['Ski patrol', [['lost', 'Find a lost skier', 200], ['rescue', 'Bring someone down on the rescue sled', 250], ['cut', 'Set off a loaded slope from above', 250]]],
  ['Out there', [['secret1', 'Find a hidden place', 100], ['secrets', 'Find all four hidden places', 500, 4], ['needle', 'Ride from a heli drop all the way to the valley', 300], ['revenge', 'Outrun an angry sasquatch', 200], ['sea', 'Drop through the sea of cloud', 75], ['slide', 'Ride out of an avalanche', 200], ['den', 'Explore the sasquatch’s cave, right to the back', 150], ['home', 'Buy the old cabin and do everything it needs', 300]]],
  ['Off the board', [['lift', 'Ride a chairlift to the top station', 50], ['terrace', 'Walk up onto a café, hut or lodge terrace', 50], ['groom', 'Groom 300 m of snow', 100, 300, 'm'], ['sledjump', 'Land a jump on a snowmobile', 100], ['bus', 'Take the shuttle to the quiet side', 50], ['climb', 'Ride a snowmobile from the café or below to the top lift', 150]]],
];
export const GOALS = GROUPS.flatMap(([group, list]) => list.map(([id, text, pay, need = 1, unit = '']) => ({ id, group, text, pay, need, unit })));
const BY = Object.fromEntries(GOALS.map(g => [g.id, g])), SLOT = GULLIES[0];

export class Goals {
  constructor(load, save) {
    let d = {}; try { d = JSON.parse(load() || '{}') || {}; } catch {} this.save = save;
    this.done = new Set((Array.isArray(d.done) ? d.done : []).filter(id => BY[id])); this.money = Number.isFinite(d.money) && d.money >= 0 ? d.money : 0; this.wild = new Set((Array.isArray(d.jumps) ? d.jumps : (Array.isArray(d.wild) ? d.wild : []).map(i => i - 2)).filter(i => WILD[i])); this.best = d.best > 0 ? d.best : 0; this.won = []; this.p = {}; this.secrets = new Set((Array.isArray(d.secrets) ? d.secrets : []).filter(i => SECRETS.some(s => s.id === i))); this.grabs = new Set((Array.isArray(d.grabs) ? d.grabs : []).filter(i => GRABS[i])); this.home = Array.isArray(d.home) ? d.home.filter(i => typeof i === 'string') : null; this.flights = d.flights > 0 ? Math.floor(d.flights) : 0; this.races = {}; for (const id of ['bowl', 'larch', 'skyline']) { const old = id === 'bowl' && !d.races?.bowl && d.races?.ridge, q = old || d.races?.[id]; if (q) this.races[id] = { wins: q.wins > 0 ? Math.floor(q.wins) : 0, best: !old && q.best > 0 ? q.best : 0 }; } this.daily = new Daily(d.daily); this.ticks = 0; this.dirty = false; this.start();
  }
  store() { this.save(JSON.stringify({ done: [...this.done], money: this.money, jumps: [...this.wild], best: this.best, races: this.races, secrets: [...this.secrets], flights: this.flights, grabs: [...this.grabs], home: this.home, daily: this.daily.data() })); this.dirty = false; }
  // A simple ride: your own progress is put away as it is, and nothing is saved until it's back
  aside() { if (this.kept) return; this.store(); const kept = { ...this }; for (const k of Object.keys(this)) delete this[k]; Object.assign(this, new Goals(() => null, () => {}), { kept }); this.start(); }
  back() { const { kept } = this; if (!kept) return; for (const k of Object.keys(this)) delete this[k]; Object.assign(this, kept); }
  // Money from anywhere else, with a line to say why
  earn(pay, text) { this.money += pay; this.earned += pay; this.won.push({ text, pay }); this.store(); }
  // Tell today's goals what just happened
  hear(ev, n = 1, v = 0) { for (const g of this.daily.hear(ev, n, v)) { this.earn(g.pay, g.text); if (this.daily.all) this.earn(BONUS, 'All three of today’s goals'); } this.dirty = true; }
  // A fresh start at the top
  start() { this.run = { on: false, t: 0, falls: 0, time: 0 }; this.earned = 0; this.p = { wild5: this.wild.size, secrets: this.secrets.size, grabs: this.grabs.size, win3: Object.values(this.races).filter(q => q.wins).length }; this.way = 0; this.falls = 0; this.side = this.peak = this.slot = this.lost = this.face = this.air = 0; this.jump = this.trick = this.rail = this.from = null; }
  win(id) { const g = BY[id]; if (this.done.has(id)) return; this.done.add(id); this.money += g.pay; this.earned += g.pay; this.won.push(g); this.store(); }
  // Somewhere you hadn't been. Returns true the first time
  find(s) { if (this.secrets.has(s.id)) return false; this.secrets.add(s.id); this.earn(50, `You found ${s.name}`); this.win('secret1'); this.to('secrets', this.secrets.size); return true; }
  spend(n) { if (n > this.money) return false; this.money -= n; this.store(); return true; }
  // Set how far along a goal is
  to(id, n) { this.p[id] = n; if (n >= BY[id].need) this.win(id); }
  part(g) { if (g.daily) return this.daily.done.has(g.id) ? 1 : clamp((this.daily.p[g.id] || 0) / g.need, 0, 1); return this.done.has(g.id) ? 1 : clamp((this.p[g.id] || 0) / g.need, 0, 1); }
  label(g) { const D = g.daily ? this.daily : this, n = Math.floor(D.p[g.id] || 0); return g.need > 1 && n > 0 && !D.done.has(g.id) ? `${Math.min(n, g.need).toLocaleString('en-US')} of ${g.need.toLocaleString('en-US')}${g.unit ? ' ' + g.unit : ''}` : ''; }
  // Three to show while riding: the easiest one left in each group, further-along ones first
  next(n = 3) { const day = this.daily.list.filter(g => !this.daily.done.has(g.id)), at = day.indexOf(this.daily.last); if (at > 0) day.unshift(...day.splice(at, 1)); return [...day, ...this.once(n)].slice(0, n); }
  once(n) { const first = GROUPS.map(([, l]) => l.map(q => BY[q[0]]).find(g => !this.done.has(g.id))).filter(Boolean), rest = GOALS.filter(g => !this.done.has(g.id) && !first.includes(g)); return [...first, ...rest].slice(0, n); }

  step(r, dt, world, follow, combing, night) {
    if ((this.ticks += dt) > 5) { this.ticks = 0; if (this.daily.roll() || this.dirty) this.store(); }
    const R = this.run, p = this.p, v = r.speed, fell = r.falls !== this.falls && r.fall > 0; this.falls = r.falls;
    const board = !r.sled && !r.walk, ground = board && !r.air && !r.fall && !r.rail;
    // The clock runs from the start gate to the valley, on the board the whole way
    if (r.z < TOP_Z + 15) { if (board) Object.assign(R, { on: true, t: 0, falls: 0 }); else R.on = false; } else if (R.on) { R.t += dt; if (!board) R.on = false; }
    if (fell) { this.way = 0; R.falls++; p.carve = p.powder = p.switch = 0; this.face = 0; this.jump = this.rail = null; }
    if (R.on && r.z > END_Z) { R.on = false; R.time = R.t; if (!this.best || R.t < this.best) { this.best = R.t; this.store(); } for (const [id, s] of [['t8', 360], ['t6', 300], ['t5', 240]]) if (R.t < s) this.win(id); if (!R.falls) this.win('clean'); }
    if (board) {
      if (!r.fall) { this.way += v * dt; if (this.way > 50) this.hear('clean', this.way); if (r.air && r.airTime > .25) this.hear('air', dt); if (night && r.snow.groom > .5 && Math.abs(r.x - PISTES[0](r.z)) < 18) this.hear('torch', v * dt); }
      if (!r.fall && !r.air) { if (v > 12) this.hear('speed', v * KM); if (v * KM >= 70) this.win('v70'); if (v * KM >= 90) this.win('v90'); }
      // Landed tricks
      if (r.trick && r.trick !== this.trick && !r.fall) { const { spin, flips, dir, grab, press, turn } = r.trick; if (grab) { this.win('grab'); if (flips) this.win('flipgrab'); if (!this.grabs.has(grab)) { this.grabs.add(grab); this.to('grabs', this.grabs.size); this.store(); } } if (press && turn >= 360) this.win('press'); if (spin >= 180) this.hear('spin', 1, spin); if (flips) this.hear('flip'); if (spin >= 180) this.win('180'); if (spin >= 360) this.win('360'); if (spin >= 540) this.win('540'); if (flips) this.win(dir > 0 ? 'front' : 'back'); if (flips > 1) this.win('double'); if (flips && spin >= 180) this.win('combo'); } this.trick = r.trick;
      if (r.sw && ground && v > 3) this.to('switch', (p.switch || 0) + dt); else if (!r.sw && ground) p.switch = 0;
      // Rails: on it now, or just left it
      if (r.rail) this.rail = { R: r.rail.R, s: r.rail.s }; else if (this.rail) { const { R: b, s } = this.rail; this.rail = null; if (!r.fall && s > b.flat * .85) { this.win('rail'); this.hear('rail'); if (b.shape === 'rainbow') this.win('rainbow'); if (b.tree) this.win('tree'); if (b.shape === 'pole' || b.shape === 'crate') this.win('jam'); this.to('rails4', (p.rails4 || 0) + 1); } }
      // Giant jumps: off the lip, properly airborne, and still standing half a second after landing
      if (r.aloft && !this.jump) { const i = WILD.findIndex(w => Math.hypot(w.x - r.x, w.z - r.z) < 14); this.jump = { i, t: 0, down: 0 }; } if (this.jump) { const j = this.jump; if (r.aloft && !j.down) j.t = Math.max(j.t, r.airTime); else if ((j.down += dt) > .5) { this.jump = null; if (j.i >= 0 && j.t > .9 && !r.fall) { this.win('wild'); this.hear('giant'); this.wild.add(j.i); this.store(); this.to('wild5', this.wild.size); } } }
      // What the mountain made: lips, pillows and frozen streams
      { const N = onNatural(r.x, r.z), s = N?.s; if (fell) this.lip = this.lipAir = 0; if (s?.drop && v > 5) this.lip = 1.8; if (this.lip > 0) { this.lip -= dt; if (r.air && r.airTime > .4) this.lipAir = 1; } if (this.lipAir && !r.air) { this.lipAir = this.lip = 0; if (!r.fall) this.win('lip'); }
        if (s?.r0) { if (r.air && r.airTime > .16) this.puff = 1; else if (this.puff && !r.air) { this.puff = 0; if (!r.fall) this.to('pillow', (p.pillow || 0) + 1); } } else p.pillow = this.puff = 0; if (s?.deep && !r.fall) this.to('stream', (p.stream || 0) + v * dt); else if (!s && !r.air) p.stream = 0; }
      // Backwoods, top to bottom
      if (onWoods(r.x, r.z)) { if (r.z < WOODS.z0 + 130) this.wood = 1; else if (this.wood && r.z > WOODS.z1 - 80) { this.wood = 0; this.win('woods'); } } else if (r.z < WOODS.z1 - 80) this.wood = 0; if (fell) this.wood = 0;
      // Sawmill Park: up on the boards, over the groomer, out of the pipe
      if (ground && r.snow.wall > .5) this.up = (this.up || 0) + dt; else if (this.up && !r.snow.wall) this.up = 0; if (this.up > .28) this.win('wall');
      if (r.pipe && r.airTime > .45) this.out = r.pipe; else if (this.out && !r.aloft) { this.out = null; if (!r.fall) this.to('pipe', (p.pipe || 0) + 1); }
      { const c = world.parked, u = (r.x - c.x) * c.n + (r.z - c.z) * c.c; if (r.aloft && Math.abs(u) < 2.4 && Math.abs((r.x - c.x) * c.c - (r.z - c.z) * c.n) < 4 && r.y > c.y + 3) this.over = 1; else if (this.over && !r.aloft && u > 3) { this.over = 0; if (!r.fall) this.win('cat'); } if (r.fall) this.over = 0; }
      if (ground) {
        const e = Math.abs(r.edge), s = Math.sign(r.edge); if (r.skid > .55 || r.brake > .4 || v < 3) { p.carve = this.turns = 0; this.peak = 0; } else { if (s !== this.side) { if (this.peak > .6) { this.turns = (this.turns || 0) + 1; this.hear('carve', this.turns); this.to('carve', (p.carve || 0) + 1); } this.peak = 0; this.side = s; } this.peak = Math.max(this.peak, e); }
        if (r.snow.powder > .6) this.hear('powder', v * dt); if (r.snow.powder > .6) this.to('powder', (p.powder || 0) + v * dt); else if (r.snow.groom > .5) p.powder = 0;
        if (follow > 0 && v > 3) this.hear('crew', dt); if (follow > 0 && v > 3) this.to('crew', (p.crew || 0) + dt);
      }
      // The Slot: in at the top, out at the bottom, and never out of it for long
      const inside = inGully(r.x, r.z, 16); if (r.z < SLOT.z0 + 260) { if (inside && r.z > SLOT.z0 + 120) this.slot = 1; this.lost = 0; } else if (this.slot) { this.lost = inside ? 0 : this.lost + dt; if (this.lost > 2.5) this.slot = 0; else if (r.z > SLOT.z1 - 70) { this.slot = 0; this.win('slot'); this.hear('slot'); } }
      if (Math.abs(r.x + 330) < 150 && r.z > -720 && r.z < -690) this.face = 1; else if (Math.abs(r.x + 330) > 210) this.face = 0; else if (this.face && r.z > -500) { this.face = 0; this.win('face'); this.hear('face'); }
    } else { p.rails4 = p.pipe = p.carve = p.powder = p.switch = 0; this.slot = this.face = 0; this.jump = this.rail = null; }
    if (r.walk && !r.den && onDeck(r, world) && r.deck && !onHome(r.x, r.z)) this.win('terrace');
    // Machines
    if (r.sled) { if (this.from?.s !== r.sled) { this.from = { s: r.sled, z: r.z }; this.air = 0; } this.from.z = Math.max(this.from.z, r.z);
      if (r.sled.K.cat) { if (combing?.open && combing.was) this.hear('groom', v * dt); if (combing?.open && combing.was) this.to('groom', (p.groom || 0) + v * dt); }
      else { if (this.from.z > 2150 && r.z < TOP_Z + 60) this.win('climb'); if (r.air) this.air = r.airTime; else { if (this.air > .7 && !r.fall) this.win('sledjump'); this.air = 0; } } }
    else this.from = null;
  }
}
