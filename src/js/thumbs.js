// Playing with your thumbs: a stick wherever the left one lands, two buttons under the right, and the message at the bottom is a button when it offers something
import { TOUCH } from './device.js';
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), big = s => s.charAt(0).toUpperCase() + s.slice(1), REACH = 54;
const TOUCHED = ['Left thumb left or right to lean in. Hold it for a tighter turn.', 'Let go, or switch sides, and the board springs you into the next one.', 'Up tucks, down slows. Hold Jump and let go to pop. Leave the groomed snow whenever you like.'];
const TILTED = ['Lean the phone like the board. Further over, tighter turn.', 'Twist it to swing the board across and slow down. Dip the far edge to tuck.', 'To jump, dip the near edge and snap it forward, or hold Jump and let go.'];
const PARK = { touch: ['Hold Jump up to the lip. In the air: down backflips, up front flips, sideways spins until you let go, Grab holds the board.', 'Ride straight at a rail and the board locks on. Sideways turns it, Jump pops off.'],
  tilt: ['Dip the near edge on the way up and snap it forward. In the air: twist to spin, Grab holds the board.', 'Ride straight at a rail and the board locks on. Twist to turn it, and pop to get off.'] };
// The same messages with nothing in them about keys: what to say, and which key a tap stands for
export function translate(t) {
  if (/^↑ walks/.test(t)) return { t: 'Push up to walk, all the way to run. Sideways turns, Jump hops.', k: '' };
  const k = t.match(/\b(?:Press )?([EFQ])\b(?= (?:to|for|gets|steps|lets|says|races|puts|takes)\b)/)?.[1] || ''; if (/^Get next to/.test(t)) return { t: t.replace(/ and press E.*/, ' to get on'), k: '' };
  t = t.replace(', then E for the T-bar', ', then join the T-bar').replace(/Press [EFQ] for (a|the) /, 'Take $1 ').replace(/Press [EFQ] to (\w)/g, (_, c) => c.toUpperCase()).replace(/ Press F$/, '').replace(/\b[EFQ] (gets off|steps out|lets go|says yes|races|puts|takes)/g, (_, v) => 'Tap here to ' + ({ 'gets off': 'get off', 'steps out': 'step out', 'lets go': 'let go', 'says yes': 'say yes' }[v] || v.slice(0, -1)))
    .replace(/↑ drives, ↓ brakes and reverses, ← → steer\. Space lifts/, 'Push up to drive, down to brake and reverse, sideways to steer. Jump lifts').replace('↑ throttle, ↓ brake and reverse, ← → steer', 'Push up to go, down to brake and reverse, sideways to steer').replace(/↑ walks, hold Shift to run\. ← → turn, Space hops/, 'Push up to walk, all the way to run. Sideways turns, Jump hops')
    .replace('Hold ↑ to push out', 'Push up to get out').replace(/Hold ↑/g, 'Push up').replace(/← → look around/, 'slide sideways to look around').replace(/\. slide/, '. Slide').replace(' V looks back', '');
  return { t: big(t), k };
}
export class Thumbs {
  constructor(act) { this.act = act; this.on = false; this.x = this.y = 0; this.id = null; this.jump = this.grab = false; this.key = ''; const box = this.box = $('thumbs');
    const stick = $('stick'), pad = $('pad'), nub = $('nub'), move = e => { let x = (e.clientX - this.ox) / REACH, y = (this.oy - e.clientY) / REACH; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; if (l > 1.5) { this.ox = e.clientX - x * REACH * 1.5; this.oy = e.clientY + y * REACH * 1.5; this.spot(); } } this.x = x; this.y = y; nub.style.transform = `translate(${x * REACH * .72}px,${-y * REACH * .72}px)`; };
    this.spot = () => { const at = stick.getBoundingClientRect(); pad.style.left = this.ox - at.left + 'px'; pad.style.top = this.oy - at.top + 'px'; };
    stick.addEventListener('pointerdown', e => { if (this.id !== null) return; e.preventDefault(); this.id = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch {} this.ox = e.clientX; this.oy = e.clientY; this.spot(); pad.classList.add('on'); move(e); });
    stick.addEventListener('pointermove', e => { if (e.pointerId === this.id) move(e); });
    const up = e => { if (e.pointerId !== this.id) return; this.rest(); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(n, up);
    for (const n of ['jump', 'grab']) { const b = $('t' + n), end = () => { this[n] = false; b.classList.remove('on'); }; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} this[n] = true; b.classList.add('on'); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, end); }
    $('tpause').onclick = () => act('pause'); $('tboard').onclick = () => act('F'); $('hint').addEventListener('click', () => { if (this.on && this.key) act(this.key); }); $('map').addEventListener('click', () => { if (this.on) act('T'); });
    // Two quick taps would zoom the page, and a long press would bring up the magnifier
    for (const el of [box, $('view'), $('hud')]) el.addEventListener('touchstart', e => { if (!e.target.closest('button,#hint,#map')) e.preventDefault(); }, { passive: false }); box.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.use(true); }, true); if (TOUCH) this.use(true);
  }
  use(v) { if (this.on === v) return; this.on = v; document.body.classList.toggle('touch', v); if (!v) this.clear(); this.act('switched'); }
  rest() { this.id = null; this.x = this.y = 0; $('pad').classList.remove('on'); $('nub').style.transform = $('pad').style.left = $('pad').style.top = ''; }
  clear() { this.rest(); this.jump = this.grab = false; for (const n of ['jump', 'grab']) $('t' + n).classList.remove('on'); }
  // Puts the thumbs into what the game was going to be told anyway. Sideways and up can both be held, but a slow-down has to be meant
  add(i) {
    if (!this.on) return i; const x = this.x, y = this.y, a = Math.abs(x), held = this.id !== null; i.held = held;
    if (held) { i.steer = a > .14 ? Math.sign(x) * ((a - .14) / .8 > 1 ? 1 : ((a - .14) / .8) ** 1.25) : 0; i.tuck = clamp((y - .3) / .5, 0, 1); i.brake = clamp((-y - .3) / .5, 0, 1); i.flip = i.tip = y > .6 ? 1 : y < -.6 ? -1 : 0; i.run ||= y > .93; }
    i.jump ||= this.jump; i.grab ||= this.grab; return i;
  }
  update(show, walk, tilt) { const b = this.on && show; if (this.box.hidden === b) { this.box.hidden = !b; if (!b) this.clear(); } if (this.walk !== walk) { this.walk = walk; $('tboard').hidden = !walk; $('tgrab').hidden = walk; } if (this.tilt !== tilt) { this.tilt = tilt; this.box.classList.toggle('tilt', tilt); } }
  say(t, tilt) { if (!this.on) return t; const r = translate(t); this.offer(r.k); return tilt ? r.t.replace('Push up to get out', 'Dip the far edge to get out') : r.t; }
  offer(k) { if (this.key === k) return; this.key = k; $('hint').classList.toggle('tap', !!k); }
  tip(i, tilt) { return (tilt ? TILTED : TOUCHED)[i]; }
  park(i, tilt) { return PARK[tilt ? 'tilt' : 'touch'][i]; }
}
