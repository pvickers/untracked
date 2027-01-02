// Simple ride: the mountain on a balance board, with no keys between the start gate and the valley. This keeps the run's numbers and notices when you can't get going
import { TOP_Z, END_Z } from './mountain.js';

// Fast wax, for you and the crew: about 15% quicker down the mountain, from the snow holding you back less. Nothing pushes you. It stops short of stacking up on a board that's already fast
export const WAX = .8, SLICK = .7;
export const wax = ride => ({ ...ride, drag: Math.max(SLICK, (ride?.drag ?? 1) * WAX), glide: Math.max(SLICK, (ride?.glide ?? 1) * WAX) });

export class Tally {
  constructor() { this.start(); }
  start() { this.time = this.carves = this.jump = this.top = this.falls = 0; this.streak = this.linked = 0; this.from = null; this.fell = 0; }
  // `linked` is how many carves in a row the goals have counted
  step(r, linked, dt) {
    linked ||= 0; if (r.z > TOP_Z + 15 && r.z < END_Z) this.time += dt;
    if (r.falls > this.fell) { this.falls += r.falls - this.fell; this.streak = 0; } this.fell = r.falls;
    if (linked < this.linked) this.streak = 0; else if (!r.fall) this.streak += linked - this.linked; this.linked = linked; this.carves = Math.max(this.carves, this.streak);
    if (r.air) { this.from ??= { x: r.x, z: r.z, t: 0 }; this.from.t = Math.max(this.from.t, r.airTime); } else if (this.from) { const f = this.from; this.from = null; if (f.t > .4 && !r.fall) this.jump = Math.max(this.jump, Math.hypot(r.x - f.x, r.z - f.z)); }
    if (!r.fall) this.top = Math.max(this.top, r.speed);
  }
  lines() {
    const s = Math.floor(this.time); return [['Time', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`], ['Carves in a row', String(this.carves)], ['Longest jump', this.jump ? `${Math.round(this.jump)} m` : 'None'], ['Top speed', `${Math.round(this.top * 3.6)} km/h`], ['Falls', this.falls ? String(this.falls) : 'None']];
  }
}

// Up against a wall or a tree with no way to walk off. Standing on the brake is a rest, not a problem
export class Stuck {
  constructor() { this.t = 0; }
  step(r, dt) { if (r.speed > 1 || r.air || r.fall || r.rail || r.brake > .3 || r.z > END_Z) { this.t = 0; return false; } if ((this.t += dt) < 8) return false; this.t = 0; return true; }
}
