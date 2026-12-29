// A phone as the board: hold it level in front of you, the far edge is the nose. However you're holding it when you set off counts as level
import { Deck } from './deck.js';
const D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const axes = (a, b, g) => { const A = Math.cos(a), sA = Math.sin(a), B = Math.cos(b), sB = Math.sin(b), C = Math.cos(g), sC = Math.sin(g); return [A * C - sA * sB * sC, -B * sA, A * sC + C * sA * sB, C * sA + A * sB * sC, A * B, sA * sC - A * C * sB, -B * sC, sB, B * C]; };
const turnedBy = () => ((screen.orientation?.angle ?? window.orientation ?? 0) + 360) % 360;
// iPhones hold back the orientation from a page inside another site's frame, unless that site shares its compass too. Gravity and turning they do give
const SHY = typeof DeviceMotionEvent !== 'undefined' && !!DeviceMotionEvent.requestPermission, framed = typeof window !== 'undefined' && window.top !== window;
export class Tilt {
  constructor() { this.deck = new Deck(); this.on = false; this.seen = -1e9; this.s = null; this.zero = null; this.sum = null; this.m = null; this.yaw = 0; this.hear = e => this.feel(e); this.sway = e => this.move(e); this.sure = -1e9; this.perm = null; this.may = '';
    this.asking = Promise.resolve(window.claude?.use?.('permissions')).then(async p => { this.perm = p || null; if (p?.state) this.may = String(await p.state('motion')); }).catch(() => {}); }
  static get could() { return typeof DeviceOrientationEvent !== 'undefined'; }
  get live() { return this.on && performance.now() - this.seen < 500; }
  // From a tap only. The page has to be let through first (that reloads it), then iPhones ask once more themselves. True once readings may come
  async start() {
    if (!Tilt.could) return false; const inside = SHY && framed && !this.perm, from = inside ? DeviceMotionEvent : DeviceOrientationEvent, own = from.requestPermission;
    try {
      if (this.may === 'unavailable') return false;
      if (this.perm?.request && this.may !== 'granted') { await this.perm.request(['motion']); if (this.perm.state) this.may = String(await this.perm.state('motion')); if (this.may === 'unavailable' || this.may === 'denied') return false; }
      if (!this.perm) this.listen();   // listening is what brings up the question
      if (own && await own.call(from) === 'denied') { this.stop(); return false; }
    } catch { this.stop(); return false; }
    if (inside) this.quiet(); if (!this.on) this.listen(); this.level();
    const t0 = performance.now(); while (performance.now() - t0 < 1500) { if (this.live) return true; await new Promise(r => setTimeout(r, 60)); } this.stop(); return false;
  }
  listen() { this.on = true; addEventListener('deviceorientation', this.hear); if (SHY && framed && !this.perm) addEventListener('devicemotion', this.sway); }
  quiet() { this.on = false; removeEventListener('deviceorientation', this.hear); removeEventListener('devicemotion', this.sway); }
  stop() { this.quiet(); this.seen = this.sure = -1e9; this.s = this.zero = this.m = null; }
  level() { this.zero = null; this.sum = null; this.deck.reset(); }
  feel(e) {
    if (e.beta === null || e.gamma === null) return; const now = performance.now(), dt = Math.min(.1, (now - this.seen) / 1000), m = axes((e.alpha || 0) * D, e.beta * D, e.gamma * D), o = this.m; this.seen = this.sure = now; this.m = m;
    this.take(m.slice(6), o && dt > .001 ? -Math.asin(clamp((m[3] * o[0] + m[4] * o[1] + m[5] * o[2] - m[0] * o[3] - m[1] * o[4] - m[2] * o[5]) / 2, -1, 1)) / D / dt : 0, dt);
  }
  // The same from gravity (down is where it pulls, on an iPhone) and the gyroscope, when the orientation isn't coming
  move(e) {
    const a = e.accelerationIncludingGravity, now = performance.now(); if (!a || a.x === null || now - this.sure < 500) return; const u = e.acceleration, w = e.rotationRate, g = ['x', 'y', 'z'].map(k => (u?.[k] || 0) - a[k]), n = Math.hypot(...g); if (n < 3) return;
    const dt = Math.min(.1, (now - this.seen) / 1000), up = g.map(v => v / n); this.seen = now; this.take(up, w ? -((w.alpha || 0) * up[0] + (w.beta || 0) * up[1] + (w.gamma || 0) * up[2]) : 0, dt);
  }
  take(up, turn, dt) {
    // Which way is up, seen from the screen as it's held now
    const q = turnedBy() * D, c = Math.cos(q), s = Math.sin(q); let x = up[0] * c - up[1] * s, y = up[0] * s + up[1] * c; const z = up[2];
    if (!this.zero && !this.sum && y < -.35) this.over = true; else if (!this.zero && !this.sum && y > .1) this.over = false; if (this.over) { x = -x; y = -y; }
    const lean = -Math.asin(clamp(x, -1, 1)) / D, tip = Math.atan2(z, y) / D; let roll = 0;
    if (this.s && dt > .001) roll = (lean - this.s.lean) / dt;
    // Turned like a steering wheel, a phone held at a slant leans and twists at once. Only what's left over is a twist
    const slant = Math.min(2.5, Math.max(0, z) / Math.max(.2, Math.hypot(x, y))); if (turn * roll > 0) turn = Math.sign(turn) * Math.max(0, Math.abs(turn) - slant * Math.abs(roll) * 1.15);
    this.yaw += (turn - this.yaw) * .5; this.s = { lean, tip, turn };
    if (!this.zero) { const p = this.sum ||= { t: 0, n: 0, lean: 0, tip: 0 }; p.t += dt; if (Math.abs(turn) + Math.abs(roll) > 60 && p.t < 1.2) { p.n = p.lean = p.tip = 0; return; } p.n++; p.lean += lean; p.tip += tip; if (p.n >= 12 || p.t > 1.5) { this.zero = { lean: p.lean / p.n, tip: p.tip / p.n }; this.sum = null; } }
  }
  read(r, dt, asked) { if (!this.live || !this.zero) return null; const s = this.s, wrap = a => ((a + 540) % 360) - 180; return this.deck.read({ lean: s.lean - this.zero.lean, tip: wrap(s.tip - this.zero.tip), turn: this.yaw }, r, dt, asked); }
}
