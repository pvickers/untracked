// A balance board under your feet. This is everything that doesn't depend on which board: finding its middle, which way round it is and how far
// you can lean, riding on it, and losing it. What a board does to the rider is in deck.js
// A source is the part that knows one kind of board:
//   name      kept with the set-up, so another board's numbers are never used
//   span      roughly what it reads at a full lean, in its own units
//   streams   false if it only speaks when something changes. Otherwise half a second of quiet means it's lost
//   start(feed, lost)   called straight from a click. True once connected. Then feed({ x, y, turn }) for each reading and lost() if it goes:
//             x and y are the two ways it leans, any way round; turn is degrees a second to the right, if it can feel that
//   room      how far from nothing its middle may read, each way, before there's too little lean left on one side. Only for a board that picks its own middle
//   stop(), and if it has to be asked: poll(), once a frame. `smooth` is how many seconds to even its readings out over
import { Deck } from './deck.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), dot = (a, b) => a[0] * b[0] + a[1] * b[1], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l]; };
// Feet move less than hands, and slower. Starting points: nobody has ridden these on a real board yet
export const FEET = { rest: 3, full: 25, front: 4, still: 1.5, tuck: 11, smear: true, dip: 7, snap: 50, sharp: 170 };
const ENDS = 12, EASY = .9;   // degrees front and back; and how much of your furthest lean counts as all the way
const STILL = 1.2, HELD = .7, STEPS = ['still', 'right', 'left', 'front', 'back'];

// Stand still, lean each way and hold it. From that it knows how the board lies and what its numbers mean
export class Setup {
  // With `known`, an earlier set-up, only the middle is found again
  constructor(span = 20, name = '', known = null, room = null) { this.room = room; this.span = span; this.name = name; this.known = known; this.restart(); }
  restart() { this.n = 0; this.tilted = this.anyway = false; this.got = {}; this.clear(); this.result = null; }
  clear() { this.t = this.peak = this.k = 0; this.sum = [0, 0, 0]; this.lo = [1e99, 1e99]; this.hi = [-1e99, -1e99]; }
  get step() { return STEPS[this.n]; }
  get done() { return !!this.result; }
  get part() { return Math.min(1, this.t / (this.n ? HELD : STILL)); }
  feed(s, dt) {
    if (this.done || !s || !isFinite(s.x) || !isFinite(s.y)) return; const p = [s.x, s.y], G = this.got, turn = isFinite(s.turn) ? s.turn : 0;
    if (!this.n) {
      for (const i of [0, 1]) { this.lo[i] = Math.min(this.lo[i], p[i]); this.hi[i] = Math.max(this.hi[i], p[i]); } if (Math.max(this.hi[0] - this.lo[0], this.hi[1] - this.lo[1]) > this.span * .3) { this.clear(); return; }
      this.add(p, turn, dt); if (this.t >= STILL) { const m = this.mean(); this.tilted = !!this.room && !this.anyway && this.room.some((v, i) => Math.abs(m[i]) > v); if (this.tilted) { this.clear(); return; } this.zero = m.slice(0, 2); this.turn0 = m[2]; if (this.known) this.result = { ...this.known, zero: this.zero, turn0: this.turn0 }; else this.next(); } return;
    }
    const d = [p[0] - this.zero[0], p[1] - this.zero[1]], far = this.n < 3 ? .25 : .1, side = G.right && unit(G.right), across = side && [-side[1], side[0]];
    const a = this.step === 'right' ? Math.hypot(...d) : this.step === 'left' ? -dot(d, side) : this.step === 'front' ? (Math.abs(dot(d, across)) > Math.abs(dot(d, side)) ? Math.abs(dot(d, across)) : 0) : -dot(d, unit(G.front));
    if (a < this.span * far || a < this.peak * .65) { if (a < this.peak * .5 || a < this.span * far) this.peak = 0; this.t = 0; this.sum = [0, 0, 0]; this.k = 0; return; }
    if (a > this.peak * 1.1) { this.peak = a; this.t = 0; this.sum = [0, 0, 0]; this.k = 0; } this.add(d, turn, dt); if (this.t < HELD) return; const m = this.mean().slice(0, 2);
    if (this.step === 'left') { const r = G.right, s2 = unit([r[0] - m[0], r[1] - m[1]]); this.R = dot(r, s2); this.L = -dot(m, s2); G.right = s2; }   // both sides together, so leaning a little forward too cancels out
    else if (this.step === 'front') { const q = dot(m, across), e = Math.sign(q); G.front = [across[0] * e, across[1] * e]; this.F = Math.abs(q); } else if (this.step === 'back') { this.B = -dot(m, G.front); this.finish(); return; } else G.right = m;
    this.next();
  }
  add(p, turn, dt) { this.t += dt; this.k++; this.sum[0] += p[0]; this.sum[1] += p[1]; this.sum[2] += turn; }
  mean() { return this.sum.map(v => v / this.k); }
  next() { this.n++; this.clear(); }
  // Switched on while it lay tilted: it can be ridden like that, but not fully to both sides
  accept() { this.anyway = true; this.tilted = false; this.clear(); }
  // Some boards only rock from side to side
  get canSkip() { return this.n >= 3 && !this.done; }
  skip() { if (!this.canSkip) return; this.got.front = [-this.got.right[1], this.got.right[0]]; this.F = this.B = 0; this.finish(); }
  finish() { const { zero, turn0, R, L, F, B, name } = this; this.result = { v: 1, name, zero, turn0, right: this.got.right, front: this.got.front, R, L, F, B }; }
}
// Is this a set-up we can use, for this board?
export const sound = (s, name) => { const n = v => typeof v === 'number' && isFinite(v), two = v => Array.isArray(v) && v.length === 2 && v.every(n); return !!s && s.v === 1 && s.name === name && two(s.zero) && two(s.right) && two(s.front) && n(s.turn0) && n(s.R) && n(s.L) && s.R > 0 && s.L > 0 && n(s.F) && n(s.B) && s.F >= 0 && s.B >= 0; };

export class Board {
  constructor(now = () => performance.now()) { this.now = now; this.deck = new Deck(FEET); this.source = this.setup = this.raw = null; this.on = false; this.seen = this.heard = -1e9; this.turnN = 0; this.ease = 0; this.s = null; this.out = null; this.last = -1e9; }
  use(source) { this.stop(); this.source = source; }
  get could() { return !!this.source; }
  get live() { return this.on && !this.dropped && !!this.raw && (this.source.streams === false || this.now() - this.seen < 500); }
  // Milliseconds since it was last there, or 0
  get gone() { return !this.on || this.live ? 0 : this.now() - (this.droppedAt ?? this.seen); }
  // Straight from a click, as browsers only let you choose a device then. True once it's connected
  async start() {
    if (!this.source) return false; this.stop(); const turn = ++this.turnN, mine = () => turn === this.turnN; this.on = true;
    try { if (!await this.source.start(s => { if (mine()) this.feed(s); }, () => { if (mine() && !this.dropped) { this.dropped = true; this.droppedAt = this.now(); } })) { if (mine()) this.stop(); return false; } } catch { if (mine()) this.stop(); return false; }
    if (!mine()) return false; if (this.source.streams === false) { this.raw ||= { x: 0, y: 0, turn: 0, none: true }; return !this.dropped; }
    for (let k = 0; k < 25 && mine(); k++) { this.poll(); if (this.live) return true; await new Promise(r => setTimeout(r, 60)); } if (mine()) this.stop(); return false;
  }
  stop() { this.turnN++; if (this.on) { try { this.source?.stop?.(); } catch {} } this.on = this.dropped = false; this.droppedAt = undefined; this.raw = this.s = this.out = null; this.seen = -1e9; this.ease = 0; }
  poll() { if (this.on) this.source.poll?.(); }
  feed(s) { if (!s || !isFinite(s.x) || !isFinite(s.y)) return; this.raw = { x: +s.x, y: +s.y, turn: isFinite(s.turn) ? +s.turn : 0 }; this.seen = this.now(); }
  // Its own numbers into degrees of your board: right and front are +
  place(p) {
    const S = this.setup, d = p.none ? [0, 0] : [p.x - S.zero[0], p.y - S.zero[1]], a = dot(d, S.right), b = dot(d, S.front), f = b > 0 ? S.F : S.B;
    return { lean: clamp(a / (EASY * (a > 0 ? S.R : S.L)), -1.2, 1.2) * FEET.full, tip: f ? clamp(b / (EASY * f), -1.2, 1.2) * ENDS : 0, turn: Math.abs(p.turn - S.turn0) < FEET.still ? 0 : clamp(p.turn - S.turn0, -720, 720) };
  }
  // What the rider should do, or null if there's no board to ask. It takes hold gently, and lets go gently when it's lost
  read(r, dt, asked) {
    if (!this.on || !this.setup) return null; const now = this.now(); if (now - this.last > 300) { this.ease = 0; this.s = this.out = null; } this.last = now;
    if (!this.live) { this.s = null; this.ease = Math.max(0, this.ease - dt / .4); const o = this.out; if (!o || !this.ease) { this.out = null; return null; } const k = this.ease; return { ...o, steer: o.steer * k, tuck: o.tuck * k, brake: o.brake * k, twist: o.twist * k, smear: (o.smear || 0) * k, back: 0, tip: 0, jump: false, nod: false, calm: true, snap: undefined }; }
    const p = this.place(this.raw); if (!this.s) { this.s = p; this.deck.reset(); this.deck.ready = false; this.ease = 0; }   // level front and back first, before that counts
    else { const k = 1 - Math.exp(-dt / (this.source.smooth ?? .045)); for (const n of ['lean', 'tip', 'turn']) this.s[n] += (p[n] - this.s[n]) * k; }   // takes the shiver out, and the steps between slow readings
    this.ease = Math.min(1, this.ease + dt / .5); const d = this.deck.read(this.s, r, dt, asked); return this.out = { ...d, steer: d.steer * this.ease, smear: (d.smear || 0) * this.ease };
  }
}
// Keys, a gamepad or a thumb over the board: whatever you press wins, and the rest stays with your feet
export function mix(i, d) {
  const o = { ...i, ...d, run: i.run, look: i.look, grab: i.grab, jump: i.jump || d.jump, tuck: i.brake ? i.tuck : Math.max(i.tuck, d.tuck), flip: i.flip || d.flip, tip: i.tip || d.tip, brake: Math.max(i.brake, d.brake) };
  if (d.brake < .05) o.cut = 0; if (i.steer) Object.assign(o, { steer: i.steer, direct: false, twist: 0, cut: 0, smear: 0 }); if (i.jump) { delete o.snap; o.calm = false; } return o;
}
