// The Balance Board Controller: an ESP32 and a tilt sensor under a board, which a computer sees as a Bluetooth gamepad.
// Its left stick is the lean. Sideways is full at about 21 degrees and has the board's twist already added in, for games that only know a stick.
// Newer firmware also gives the lean alone and the twist alone, as the right stick. Then the twist can slow you down and spin you, as it does on a phone
// Wherever the board is when it's switched on becomes its middle, so the middle has to be found again each time it connects
const ID = /balance board|2e8a.*10c6/i;   // by name, or by the numbers it gives when Windows doesn't pass the name on
const LEAN = 2, TWIST = 5, RATE = 500;   // where Chrome puts the right stick, and degrees a second at full
export const isBoard = p => !!p && ID.test(p.id || '');
export class BoardPad {
  constructor(pads = () => navigator.getGamepads?.() || [], now = () => performance.now()) { this.pads = pads; this.now = now; this.name = 'esp32'; this.span = 1; this.smooth = .02; this.room = [.25, .45]; this.twists = false; this.feed = null; }   // it has already smoothed its readings, so only a little more
  find() { try { for (const p of this.pads()) if (isBoard(p) && p.connected && p.axes.length > 1) return p; } catch {} return null; }
  // Chrome keeps a gamepad to itself until it's leaned past halfway
  get there() { return !!this.find(); }
  async start(feed, lost) { const p = this.find(); if (!p) return false; this.feed = feed; this.lost = lost; this.twists = false; this.stamp = p.timestamp; this.was = ''; this.ticks = false; feed(this.look(p)); this.was = p.axes.join(); return true; }
  // Older firmware leaves the right stick at nothing. A gyro is never quite at nothing, so one flicker tells them apart
  look(p) { const a = p.axes, t = a[TWIST] || 0; if (Math.abs(t) > 4e-5) this.twists = true; return this.twists ? { x: a[LEAN], y: a[1], turn: t * RATE } : { x: a[0], y: a[1] }; }
  stop() { this.feed = null; }
  // Once a frame. When the radio drops, Windows holds the last lean for seconds before it says so. A board under somebody's feet is never that still, so silence counts as lost
  poll() {
    if (!this.feed) return; const p = this.find(); if (!p) { const gone = this.lost; this.feed = null; gone(); return; }
    const s = this.look(p), { x, y } = s, now = p.axes.join(), moved = now !== this.was, spoke = p.timestamp !== this.stamp; if (spoke && !moved) this.ticks = true;   // this browser tells us about every report, changed or not
    const pinned = v => Math.abs(v) < .001 || Math.abs(v) > .999;   // dead level or all the way over, it can rightly stay the same
    this.was = now; this.stamp = p.timestamp; if (moved || spoke || !this.ticks && !this.twists && pinned(x) && pinned(y)) this.feed(s);
  }
}
