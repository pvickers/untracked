// Keeps the picture smooth: draws fewer pixels when frames come late, and takes them back when there's room to spare.
const SLOW = 1 / 54, STEP = .86, FLOOR = .55, MOST = 3.7e6, WINDOW = 45, HOLD = 240;
export class Pace {
  constructor() { this.t = []; this.sum = 0; this.ratio = this.top = 1; this.try = null; this.held = 0; this.good = 0; this.wait = 20; this.up = false; this.mid = this.busy = 0; }
  // The sharpest it goes in a window this size. A big window on a dense screen is far more to draw than anyone can see moving
  fit(w, h, dense) { const was = this.top; this.top = Math.max(FLOOR, Math.min(dense || 1, w * h < 4.5e5 ? 2 : 1.5, Math.sqrt(MOST / Math.max(1, w * h)))); this.ratio = Math.min(this.top, this.ratio === was ? this.top : this.ratio); this.try = null; this.up = false; this.held = 0; this.t.length = this.sum = 0; }
  // One frame that took `s` seconds, `work` of them spent before the graphics card had anything to do. True when the sharpness has changed
  tick(s, work = 0) {
    if (s > 1 || s <= 0) { this.t.length = this.sum = 0; return false; } this.t.push(s); this.sum += s; if (this.held > 0) this.held -= s; if (this.t.length < WINDOW && (this.sum < 1.6 || this.t.length < 7)) return false;
    const m = this.mid = this.t.sort((a, b) => a - b)[this.t.length >> 1], span = this.sum, was = this.ratio, to = r => { this.ratio = r; return r !== was; }; this.t.length = this.sum = 0;
    if (m <= SLOW) {
      this.try = null; this.up = false; this.good += span; if (was >= this.top || this.good < this.wait) return false;
      this.good = 0; this.back = was; this.up = true; return to(Math.min(this.top, was / STEP));
    }
    this.good = 0; if (this.up) { this.up = false; this.wait = Math.min(320, this.wait * 2); return to(this.back); }
    if (this.held > 0) return false;
    // Fewer pixels can't help with time that isn't spent on them: if a few steps gain little, or nearly all of it is work, give them back
    const p = this.try ||= { m, from: was, n: 0 }, end = work > m * .5 ? Math.max(FLOOR, this.top * .74) : FLOOR;
    if (p.n >= 3 && m > p.m * .88 || p.n && was <= end * 1.01 && m > p.m * .75) { this.try = null; this.held = HOLD; return to(work > m * .5 ? this.top : p.from); }
    if (was <= end * 1.01) { if (was < end) return to(end); if (!p.n) { this.try = null; this.held = HOLD; return to(work > m * .5 ? this.top : was); } return false; }
    p.n++; return to(Math.max(end, was * STEP));
  }
}
// What's doing the drawing, in words a person would know it by
export function painter(gl) {
  const x = gl.getExtension('WEBGL_debug_renderer_info'), s = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''), m = s.match(/^ANGLE \([^,]*, (.*)\)$/), name = (m ? m[1] : s).replace(/^ANGLE Metal Renderer: /, '').replace(/\(0x[0-9a-f]+\)/ig, '').replace(/\((R|TM)\)/ig, '').replace(/ (Direct3D|OpenGL|D3D|vs_|Unspecified).*$|,.*$/i, '').replace(/\s+/g, ' ').trim();
  return { name: /swiftshader/i.test(s) ? 'No graphics card (software drawing)' : name || 'unknown', slow: /swiftshader|llvmpipe|softpipe|software|basic render/i.test(s) };
}
