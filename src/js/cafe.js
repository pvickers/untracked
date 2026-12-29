// Inside the café, the hut and the lodge: the shape of each room, what's on the menu, and what a few drinks do to you.
import { sites, LODGING } from './layout.js';
import { clamp, noise } from './mountain.js';
export const FLOOR = .52, CEIL = 2.68, DOOR = .68, WALL = .3;   // floor height above the snow, room height, half a doorway, wall thickness
const toLocal = (s, x, z) => { const c = Math.cos(s.rot), n = Math.sin(s.rot), dx = x - s.x, dz = z - s.z; return [dx * c - dz * n, dx * n + dz * c]; };
export const toWorld = (s, u, w) => { const c = Math.cos(s.rot), n = Math.sin(s.rot); return [s.x + u * c + w * n, s.z - u * n + w * c]; };
let R;
// Each room in the building's own space: u across, w from back (-) to the front door (+)
export const rooms = () => R ??= [...sites().filter(s => s.kind !== 'chalet').map((s, id) => {
  const hw = s.w / 2, hd = s.d / 2, bar = { w: -hd + 2.2, l: { cafe: 3.4, hut: 2, lodge: 5 }[s.kind] }, fire = { u: hw - .66, w: s.kind === 'cafe' ? -1.63 : 0 }, w0 = hd - 1.8, tables = [], us = [], ws = [], stools = [];
  for (let u = 2.6; u <= hw - 1.4; u += 2.7) us.push(u); for (let w = w0; w >= bar.w + 2.5; w -= 2.9) ws.push(w);
  for (const e of [-1, 1]) for (const u of us) for (const w of ws) if (!(e > 0 && u > hw - 2.6 && Math.abs(w - fire.w) < 2.1)) tables.push([e * u, w]);
  for (let u = 1.25; u < bar.l - .1; u += .85) stools.push([u, bar.w + .72], [-u, bar.w + .72]);
  // Things you can't walk through: centre, half width, half depth
  const solid = [...tables.map(([u, w]) => [u, w, .85, .92]), ...stools.map(([u, w]) => [u, w, .16, .16]), [0, (bar.w + .35 - hd) / 2, bar.l + .35, (bar.w + .35 + hd) / 2], [fire.u, fire.w, .42, 1]];
  return { id, kind: s.kind, name: { cafe: 'Crossing Café', hut: 'Larch Hut', lodge: 'Valley Lodge' }[s.kind], x: s.x, z: s.z, rot: s.rot, hw, hd, bar, fire, tables, stools, solid, us, ws, swing: 0 };
}), cabin()];
// The old cabin: shut until it's yours (see home.js)
const cabin = () => { const s = LODGING, hw = s.w / 2, hd = s.d / 2, fire = { u: hw - .66, w: -.75 }; return { id: 9, kind: 'home', name: 'Your cabin', x: s.x, z: s.z, rot: s.rot, hw, hd, bar: { w: -99, l: 0 }, fire, tables: [], stools: [], solid: [[fire.u, fire.w, .42, 1]], us: [2.6], ws: [.5], swing: 0, shut: true }; };
const close = (x, z, pad, fn) => { for (const s of rooms()) { if (Math.abs(x - s.x) > 20 || Math.abs(z - s.z) > 20) continue; const [u, w] = toLocal(s, x, z); if (Math.abs(u) < s.hw + pad && Math.abs(w) < s.hd + pad) return fn(s, u, w); } return null; };
export const roomAt = (x, z) => close(x, z, 0, s => s.shut ? null : s);
// On the step outside your own door
export const onStep = (x, z) => close(x, z, .9, (s, u, w) => s.kind === 'home' && !s.shut && w > s.hd && Math.abs(u) < 1.15 ? s : null);
export const indoors = (s, x, z) => toLocal(s, x, z);
// Can't stand here: a wall, a table, the bar. Someone on foot is about half a metre wide
export const blocked = (x, z) => !!close(x, z, .43, (s, u, w) => { if (s.shut) return true; if (Math.abs(u) < DOOR - .24 && w > s.hd - .7) return false; if (Math.abs(u) > s.hw - .58 || Math.abs(w) > s.hd - .58) return true; return s.solid.some(([a, b, p, q]) => Math.abs(u - a) < p + .26 && Math.abs(w - b) < q + .26); });
// Walls only, for the camera
export const walled = (x, z) => !!close(x, z, .25, (s, u, w) => s.shut || !(Math.abs(u) < s.hw - .55 && Math.abs(w) < s.hd - .55) && !(Math.abs(u) < DOOR - .2 && w > 0));
// Standing at the bar, close enough to order
export function atBar(r) { if (!r.walk) return null; const s = roomAt(r.x, r.z); if (!s) return null; const [u, w] = toLocal(s, r.x, r.z); return Math.abs(u) < s.bar.l + .3 && w - s.bar.w > 0 && w - s.bar.w < 1.7 ? s : null; }

// --- The menu. `alc` is how much a drink adds (1 is as far as it goes), `fuel` is seconds of fresher legs, `clear` how much it takes the edge off
const I = {
  water: { name: 'Glass of water', text: 'Clears your head a little', cost: 0, clear: .10, cup: 'glass', col: 0xbfd8e2 },
  coffee: { name: 'Coffee', text: 'Strong and black', cost: 4, fuel: 90, cup: 'mug', col: 0x2a160c },
  tea: { name: 'Mountain tea', text: 'With honey', cost: 3, fuel: 90, cup: 'mug', col: 0x9a5a1e },
  choc: { name: 'Hot chocolate', text: 'With whipped cream', cost: 5, fuel: 120, cup: 'mug', col: 0xf0e6d8 },
  fries: { name: 'Bowl of fries', text: 'Salty', cost: 6, fuel: 180, clear: .12, cup: 'bowl', col: 0xdba83c },
  toast: { name: 'Cheese toastie', text: 'Mountain cheese on dark bread', cost: 9, fuel: 240, clear: .18, cup: 'bread', col: 0xc98a3a },
  goulash: { name: 'Goulash soup', text: 'Beef and paprika, with bread', cost: 12, fuel: 300, clear: .22, cup: 'bowl', col: 0x9c3416 },
  strudel: { name: 'Apple strudel', text: 'Warm, with vanilla sauce', cost: 7, fuel: 180, clear: .12, cup: 'bread', col: 0xd9b06a },
  pretzel: { name: 'Butter pretzel', text: 'As big as your head', cost: 5, fuel: 150, clear: .12, cup: 'bread', col: 0x8a4a1c },
  rosti: { name: 'Rösti with egg', text: 'Fried potato, straight from the pan', cost: 13, fuel: 300, clear: .22, cup: 'bowl', col: 0xe0a92e },
  burger: { name: 'Lodge burger', text: 'With bacon and onions', cost: 16, fuel: 300, clear: .24, cup: 'bread', col: 0xa8642a },
  schnitzel: { name: 'Schnitzel', text: 'Bigger than the plate', cost: 18, fuel: 330, clear: .24, cup: 'bowl', col: 0xcf9438 },
  lager: { name: 'Lager', text: 'Half a litre, cold', cost: 8, alc: .24, cup: 'beer', col: 0xe09a1c },
  wheat: { name: 'Wheat beer', text: 'Half a litre, cloudy', cost: 8, alc: .25, cup: 'beer', col: 0xd98f2e },
  mulled: { name: 'Mulled wine', text: 'Red wine, orange and cloves', cost: 7, alc: .20, cup: 'mug', col: 0x5a0f1c },
  jager: { name: 'Hunter’s tea', text: 'Black tea with a lot of rum', cost: 7, alc: .26, cup: 'mug', col: 0x6e3412 },
  red: { name: 'Red wine', text: 'A large glass', cost: 9, alc: .24, cup: 'wine', col: 0x4a0a18 },
  schnapps: { name: 'Pine schnapps', text: 'Small and strong', cost: 5, alc: .20, cup: 'shot', col: 0xd8d9a8 },
  whisky: { name: 'Whisky', text: 'A double', cost: 11, alc: .30, cup: 'shot', col: 0xb8651a },
}; for (const id in I) I[id].id = id;
export const WARES = I;
const M = { cafe: [['toast', 'goulash', 'fries', 'strudel'], ['water', 'coffee', 'choc'], ['lager', 'mulled', 'schnapps']], hut: [['pretzel', 'goulash', 'rosti'], ['water', 'tea', 'choc'], ['wheat', 'jager', 'schnapps']], lodge: [['burger', 'schnitzel', 'fries', 'strudel'], ['water', 'coffee', 'choc'], ['lager', 'red', 'mulled', 'whisky']] };
export const menu = kind => ['Food', 'Soft drinks', 'Alcohol'].map((name, i) => [name, M[kind][i].map(id => I[id])]);

// --- You, after a visit. `tipsy` is what you feel now, `sip` what is still on its way
const SPAN = 4.4, FADE = .22 / 150, FULL = 1;   // seconds to finish something; how fast a drink wears off; when the bar stops serving you
export class Appetite {
  constructor() { this.tipsy = this.sip = this.fuel = 0; this.queue = []; this.t = 0; this.st = this.br = 0; this.clock = 0; }
  // Null if they'll serve you, or why not
  refuse(i) { return i.alc && this.tipsy + this.sip + this.queue.reduce((a, q) => a + (q.alc || 0), 0) + i.alc > FULL ? 'That’s enough alcohol for now. Have some water or something to eat, and come back later.' : this.queue.length > 3 ? 'Finish what you have first.' : null; }
  order(i) { this.queue.push(i); }
  finish(i) { if (i.alc) this.sip += i.alc; if (i.fuel) this.fuel = Math.min(600, Math.max(this.fuel, 0) + i.fuel); if (i.clear) { const k = 1 - i.clear; this.tipsy *= k; this.sip *= k; } }
  gulp() { for (const i of this.queue) this.finish(i); this.queue.length = 0; this.t = 0; }
  step(r, dt) {
    this.clock += dt; if (this.queue.length) { if (!r.walk) this.gulp(); else if ((this.t += dt) >= SPAN) { this.finish(this.queue.shift()); this.t = 0; } }
    const m = Math.min(this.sip, dt * .02); this.sip -= m; this.tipsy = Math.max(0, this.tipsy + m - FADE * dt); this.fuel = Math.max(0, this.fuel - dt);
    r.tipsy = clamp(this.tipsy, 0, 1); r.fresh = this.fuel > 0 ? 1 : 0; r.cup = this.queue[0] ? { i: this.queue[0], t: this.t / SPAN } : null;
  }
  // Slower hands and a wandering line. Never enough to take the board away from you
  blur(inp, r, dt) {
    const k = r.tipsy || 0; if (k < .01) { this.st = inp.steer; this.br = inp.brake; return inp; } const f = 1 - Math.exp(-dt / (.015 + .20 * k)); this.st += (inp.steer - this.st) * f; this.br += (inp.brake - this.br) * f;
    const t = this.clock, roam = r.air || r.rail || r.speed < (r.walk ? .4 : 3) ? 0 : (noise(t * .42, 3.7) + .5 * noise(t * 1.1, 9.2)) * k * (r.walk ? .55 : .42); return { ...inp, steer: clamp(this.st + roam, -1, 1), brake: this.br < .02 ? 0 : this.br };
  }
  get left() { return (this.tipsy + this.sip) / FADE; }
  get word() { const k = this.tipsy + this.sip * .5; return k < .02 ? '' : k < .28 ? 'Slightly tipsy' : k < .62 ? 'Tipsy' : 'Drunk'; }
}
