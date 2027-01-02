// Standing on a board: turns how it's leaned, tipped and twisted into riding. It doesn't mind where the readings come from,
// a phone in your hands or a balance board under your feet. Degrees: lean + to the right, tip + onto the front foot, turn + to the right (a second)
//   lean      the edge, directly             front foot  tuck
//   twist     swings the board across to slow down; in the air, spins it to the next 180
//   back foot floats in powder. A quick dip and a snap forward is a pop, sharper for higher, and near a lip it waits for the edge
//   nod       front, back, front: yes to a challenge
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// How far things have to move. A phone tips further than the board can: that one stops at about 25 to the side and 12 front and back
export const HANDS = { rest: 3, full: 27, front: 5, tuck: 15, dip: 8, snap: 70, sharp: 240 };
// Feet add `smear`: leaning and twisting the same way skids the turn instead of braking. A phone is hard to lean without twisting, so it doesn't
export class Deck {
  constructor(k = HANDS) { this.k = k; this.reset(); }
  reset() { this.turned = 0; this.from = 0; this.way = 0; this.hush = 0; this.flying = false; this.ready = true; this.tip = null; this.rate = 0; this.flat = 0; this.ahead = 9; this.phase = ''; this.t = 0; this.low = this.peak = this.snap = 0; this.quiet = 0; }
  // `asked`: someone is waiting for a yes
  read(s, r, dt, asked) {
    const K = this.k, out = { direct: true, steer: 0, tuck: 0, brake: 0, twist: 0, cut: 0, back: 0, jump: false, flip: 0, tip: 0, nod: false }; if (dt <= 0) return this.was || out;
    const air = !!r.air && !r.rail && r.airTime > .1, up = air && r.airTime > .3, was = this.tip ?? s.tip, tip = this.tip = s.tip; this.rate += ((tip - was) / dt - this.rate) * Math.min(1, dt * 40);
    const l = Math.abs(s.lean); if (!air) out.steer = Math.sign(s.lean) * clamp((l - K.rest) / (K.full - K.rest), 0, 1) ** 1.15;

    // Twist. Only the turning is felt, never which way you face, so it eases back to nothing while you ride straight
    this.turned = clamp(this.turned + s.turn * dt, -170, 170); if (!air && Math.abs(this.turned) < 13 && l < 9 && Math.abs(s.turn) < 25) this.turned *= Math.exp(-dt / 1.1);
    if (air || r.rail) {
      if (!this.flying) { this.flying = true; this.from = this.turned; this.way = 0; this.quiet = 0; } let a = this.turned - this.from;
      if (!this.way && Math.abs(a) > 15) this.way = Math.sign(a);
      // Coming back round after a spin isn't a spin the other way
      if (this.way && a * this.way < 6) { this.quiet = Math.abs(a) < 6 ? this.quiet + dt : 0; if (this.quiet > .25) { this.way = 0; this.from = this.turned; } a = 0; }
      out.steer = clamp(a / 30, -1, 1); if (this.way) this.spun = true;
    } else {
      if (this.flying) { this.flying = false; this.hush = this.spun ? 1.6 : .3; if (this.spun) this.turned -= this.from; this.spun = false; }
      if (this.hush > 0) { this.hush -= dt; if (Math.abs(this.turned) < 9) this.hush = Math.min(this.hush, .05); if (this.hush <= 0 && Math.abs(this.turned) < 13) this.turned = 0; }   // still held round after that, it's a slide
      else { const a = Math.abs(this.turned); out.twist = Math.sign(this.turned) * clamp((a - 5) / 30, 0, 1); out.brake = smooth(15, 40, a); out.cut = Math.sign(this.turned); const on = K.smear && this.turned * s.lean > 0 ? smooth(.06, .3, Math.abs(out.steer)) : 0; if (on) { out.smear = Math.sign(this.turned) * smooth(8, 28, a) * on; out.twist *= 1 - on; out.brake += (smooth(38, 62, a) - out.brake) * on; } if (r.pressing) { out.steer = clamp(this.turned / 30, -1, 1); out.brake = out.twist = out.smear = 0; } }
    }

    // Front and back. What you do in the air doesn't count until you've been level again
    if (up) this.ready = false; else if (!air && Math.abs(tip) < 4) this.ready = true;
    this.flat = tip > -3 ? 0 : this.flat + dt; this.ahead = tip > 7 ? 0 : this.ahead + dt; this.t += dt; const ramp = (r.snow?.ramp || 0) > .2 || (r.snow?.kick || 0) > .2;
    if (air && this.phase !== 'wait') this.phase = '';
    if (!this.phase && !air && tip < -K.dip && this.flat < .4 && this.ready) { this.phase = 'dip'; this.t = 0; this.low = tip; this.peak = 0; this.yes = asked && this.ahead < .9; }
    if (this.phase === 'dip') {
      this.low = Math.min(this.low, tip); if (tip > this.low + 3) this.peak = Math.max(this.peak, this.rate); out.jump = true;
      if (tip > -3 || this.peak > K.snap && tip > this.low + 9) { if (this.peak < K.snap) { this.phase = ''; out.calm = true; out.jump = false; } else if (this.yes) { this.phase = ''; out.calm = out.nod = true; out.jump = false; } else { this.snap = clamp((this.peak - K.snap) / (K.sharp - K.snap), .12, 1); this.phase = 'wait'; this.t = 0; } }
    }
    if (this.phase === 'wait') { out.snap = this.snap; out.jump = !air && ramp && this.t < .7 || this.t < .05; if (!out.jump && this.t > .1) this.phase = ''; }
    if (this.ready && !this.phase && !air) { out.tuck = clamp((tip - K.front) / (K.tuck - K.front), 0, 1); out.back = clamp((-tip - 4) / 9, 0, 1); }
    out.tip = tip > 9 ? 1 : tip < -9 ? -1 : 0; return this.was = out;
  }
}
