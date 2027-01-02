// Snowboard physics. Every rider, player or crew, goes through step().
// Heading 0 points downhill (+z). Steering and edge angle are positive to the rider's right.
import { clamp, smooth, noise } from './mountain.js';
import { railAt, pipeAt, PIPE } from './park.js';
import { bump } from './layout.js';
const G = 9.81;

// The numbers to tune. `grip` is the hardest turn the snow will hold, in g.
export const SNOW = {
  groom:  { grip: 2.15, bite: 20, roll: 10.5, glide: .020, drag: .0095, keep: .95, land: 11.5 },
  wind:   { grip: 1.50, bite: 11, roll: 11.0, glide: .034, drag: .0115, keep: .80, land: 10.5 },
  powder: { grip: 1.65, bite: 7,  roll: 7.2,  glide: .065, drag: .0150, keep: .90, land: 15.5 },
};
export const TUNE = {
  sidecut: 7.5,      // m, tightest radius the board's shape gives
  edgeStart: .55,    // rad of edge as soon as you press
  edgeFull: 1.16,    // rad after holding
  edgeTime: 1.3,     // s to get there
  rebound: 2.7,     // lift from releasing a loaded turn
  smear: { slip: .62, swing: 3.2, most: 1.5, grip: .3, scrub: 1.6 },   // a skidded turn: how far the nose leads (rad), how quickly and at most how fast it gets there (rad/s), and what that costs in grip and speed
  // Landing in powder, where the snow gives way instead of stopping you dead. 4 m/s puts the board about 20 cm down, 8 about 35, 12 about 45
  dig: { push: 22, thick: 2.4, rise: 1.1, plane: 2.3, drag: .45, mush: 2 },   // push and thick: how the snow stops you. rise and plane: how fast you float back up, standing and at speed. drag and mush: what being deep costs
};
const KEYS = Object.keys(SNOW.groom);
const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
export { wrap };

export function makeRider(x, z, world) {
  const s = world.sample(x, z, {});
  return { x, y: s.h, z, vx: 0, vy: 0, vz: .5, heading: 0, edge: 0, edgeRate: 0, hold: 0, load: 1, charge: 0, skid: 0, crouch: 0, pop: 0,
    air: false, airTime: 0, alt: 0, fall: 0, safe: 0, spin: 0, speed: 0, brake: 0, tuck: 0, packed: 0, landed: 0, dig: 0, digV: 0, turnG: 0, snow: s, s: { ...SNOW.groom }, falls: 0 };
}

// How hard you spring: more for a longer hold. A park lip already throws you, more so the faster you hit it
const spring = (r, kick) => (r.ride?.pop ?? 1) * (r.fresh ? 1.06 : 1) * (2 + 3.2 * r.pop) * (r.hop > 0 ? .42 : kick ? .66 - .36 * smooth(12, 23, r.speed) : 1);
// Seconds until you come down, from where you're heading now
const Q = {};
function airLeft(r, world) { for (let t = .05; t < 3; t += .05) if (r.y + r.vy * t - G * t * t / 2 <= world.sample(r.x + r.vx * t, r.z + r.vz * t, Q).h) return t; return 3; }
const TAU = Math.PI * 2;
// Flips need a fresh press, so tucking into a jump never starts one. Each is timed to come round before you land
function flips(r, input, dt) {
  const raw = Math.sign(input.flip || 0), want = input.grab && !r.flipDir ? 0 : raw; if (want && want !== r.flipWas) { r.ask = want; r.askT = .15; } r.flipWas = raw; if (!r.air || r.rail) r.askT = Math.max(0, (r.askT || 0) - dt);
  if (r.rail || !r.air || r.fall) return;
  if (r.ask && r.askT > 0 && !r.flipDir && r.left > .6) { r.flipDir = r.ask; r.flip = 0; r.ask = 0; }
  if (r.flipDir) { const to = TAU - Math.abs(r.flip), quick = want === r.flipDir && to / 7.6 + .92 < r.left, rate = quick ? 7.6 : clamp(to / Math.max(.05, r.left * .86), 4.2, 9.5); r.flip += r.flipDir * Math.min(to, rate * dt); r.flip0 = r.flipDir; if (to <= rate * dt) { if (want === r.flipDir && r.left > .75) r.ask = want, r.askT = .15; r.flipDir = r.flip = 0; r.flipped = (r.flipped || 0) + 1; } }
}

// Spins. Hold to keep turning; let go and you carry on to the end of the half turn you're in,
// spread over the time you have left in the air. There's a top speed, so nothing hurries the last bit round, so a spin you haven't the height for is a fall. `off`: how far the board is turned from where you're going
const HALF_TURN = Math.PI, SLOPPY = .95, travel = r => Math.atan2(r.vx, r.vz);
function spins(r, steer, sp, dt) {
  const a = Math.abs(steer), off = sp > 3 ? wrap(travel(r) - r.heading) : 0; let want = 0;
  if (a < .3) r.free = 1;                                          // let go in the air: the next press is a new spin
  if (a > .5 && r.free > 0 && (r.turning || r.left + r.airTime > .6)) { r.turning = Math.sign(steer); r.slid = false; }
  if (r.slid) want = -clamp(off * 7, -6, 6);                       // stepping off a rail sideways, the board comes round by itself
  else if (r.turning && a > .5) want = steer * (2.6 + 2.8 * smooth(.2, .5, r.airTime)) * (r.ride?.spin ?? 1);
  else if (r.turning && Math.abs(r.spun || 0) > .2) { const left = ((-r.turning * off) % HALF_TURN + HALF_TURN) % HALF_TURN; if (left > .05 && (left < HALF_TURN - .45 || Math.abs(r.spun) < 2) && !r.set) want = r.turning * Math.min(5.4, Math.max(left / Math.max(.05, r.left * .85), Math.min(2, left * 4))); else r.set = true; }
  else if (a > .08) want = Math.abs(off) < .7 || off * steer < 0 ? steer * .9 : 0;   // still leaning from the last turn: not a spin
  else want = -clamp(off * 1.5, -3, 3);
  if (a > .5) r.set = false;
  r.spin += (want - r.spin) * Math.min(1, dt * (r.set ? 16 : 7)); r.heading = wrap(r.heading - r.spin * dt); r.spun = (r.spun || 0) + r.spin * dt;
}
// Grabs. Which one depends on what you're doing as you reach for the board; up or down asks for the nose or the tail
export const GRABS = { indy: 'indy', mute: 'mute', melon: 'melon', method: 'method', nose: 'nose grab', tail: 'tail grab' };
function grabs(r, input, dt) {
  if (!input.grab || r.airTime < .06 || r.left + r.airTime < .5) { r.grab = null; r.grabT = 0; return; }
  const tip = r.flipDir ? 0 : input.tip || 0, want = tip > 0 ? 'nose' : tip < 0 ? 'tail' : r.grab || (r.turning > 0 ? 'melon' : r.turning < 0 ? 'mute' : !r.flipDir && r.left > 1.1 ? 'method' : 'indy');
  if (want !== r.grab) { r.grab = want; r.grabT = 0; } if ((r.grabT += dt) > .28) r.held = want;
}
// Presses: weight over the nose or the tail with the board flat, so it slides whichever way you turn it.
// Let go and it swings back in line, forwards or switch, whichever is nearer
const LINE = Math.PI / 2;
function presses(r, input, dt) {
  const on = !!input.grab, fresh = on && !r.grabWas, sp = r.speed; r.grabWas = on;
  if (r.pressing) {
    r.pressT += dt; if (!on || r.fall > 0 || sp > 17 || sp < 1.2 || r.air && r.airTime > .25) { r.pressing = false; const jumped = r.air && r.airTime > .25, off = sp > 1.2 ? wrap(travel(r) - r.heading) : 0; if (!jumped && !r.fall) { const turn = Math.round(Math.abs(r.round) / Math.PI) * 180; if (r.pressT > .7 || turn) r.trick = { flips: 0, spin: 0, press: r.tip, turn };
      r.unwind = true; if (Math.abs(wrap(off + r.pivot * .2)) > LINE) { r.sw = !r.sw; r.heading = wrap(r.heading + Math.PI); r.edge = r.edgeRate = r.hold = 0; } } }
  } else if (fresh && sp > 2 && sp < 15 && !r.air && !r.fall) { r.pressing = true; r.unwind = false; r.pressT = r.round = 0; r.pivot = 0; r.tip = -1; }
  if (r.pressing && input.tip) r.tip = input.tip; const busy = r.pressing || r.unwind;
  r.press = (r.press || 0) + ((r.pressing ? r.tip : 0) - (r.press || 0)) * Math.min(1, dt * 7); r.loose = (r.loose || 0) + ((busy ? 1 : 0) - (r.loose || 0)) * Math.min(1, dt * 9); if (!busy) return false;
  if (r.pressing) r.pivot += (clamp(input.steer || 0, -1, 1) * 3.5 - r.pivot) * Math.min(1, dt * 5);
  else { const off = sp > 1.2 ? wrap(travel(r) - r.heading) : 0; r.pivot += (-clamp(off * 6, -4.6, 4.6) - r.pivot) * Math.min(1, dt * 10); if (Math.abs(off) < .12 || r.air && r.airTime > .25) { r.unwind = false; } }
  if (!r.air) { r.heading = wrap(r.heading - r.pivot * dt); r.round += r.pivot * dt; } return true;
}
// Back on the snow, or on a rail: nearly round is good enough, well short of it is a fall. Backwards is fine: you ride away switch
function touch(r, onRail) {
  if (r.flat && r.airTime < .3) { r.flat = r.aloft = r.set = r.slid = false; r.flipped = r.spun = r.ask = r.free = r.turning = 0; return; } r.flat = false; const held = r.held; r.held = r.grab = null;   // a small hop in the middle of a press
  const short = r.flipDir ? TAU - Math.abs(r.flip) : 0, n = (r.flipped || 0) + (r.flipDir ? 1 : 0), spun = Math.abs(r.spun || 0), moving = Math.hypot(r.vx, r.vz) > 2.5, off = moving ? wrap(travel(r) - r.heading) : 0, wide = Math.min(Math.abs(off), Math.PI - Math.abs(off));
  const t = r.turning ? Math.round(spun / Math.PI) * 180 : 0; r.aloft = false; r.flipped = r.spun = r.ask = r.free = r.turning = 0; r.set = r.slid = false;
  r.flip = r.flipDir = 0;   // whatever was left of the rotation, the body eases out of (see rider.js)
  if (short > 1.2) return crash(r, 'over'); if (!onRail && t + spun > .6 && wide > SLOPPY - .2 * (r.tipsy || 0) && !r.safe) return crash(r, off > 0 ? 'over' : 'slam');
  if (Math.abs(off) > Math.PI / 2) { r.sw = !r.sw; r.heading = wrap(r.heading + Math.PI); r.edge = r.edgeRate = r.hold = 0; }
  if (n || t || held) r.trick = { flips: n, dir: r.flip0, spin: t, sw: r.sw, grab: held };
}

// How far under the surface the board is after a landing (`dig`, m). r.y stays on the surface: the board is drawn this much lower (see main.js).
// The snow packs as you go in, so it stops you harder the faster you're sinking. Then the board planes back up, sooner with speed
function float(r, g, dt) {
  if (!r.dig && !r.digV) return; const D = TUNE.dig, soft = g.powder * (1 - (g.rock || 0));
  if (r.digV > 0) r.digV = Math.max(0, r.digV - (D.push + D.thick * r.digV * r.digV) / Math.max(.25, soft) * dt);
  else { const up = r.air ? 6 : D.rise + D.plane * smooth(2, 11, r.speed) + 9 * (1 - smooth(0, .5, soft)) - .8 * (r.fall > 0 ? 1 : 0); r.digV += (-up * r.dig - r.digV) * Math.min(1, dt * 7); }
  r.dig = Math.max(0, r.dig + r.digV * dt); if (r.dig < .002 && r.digV <= 0) r.dig = r.digV = 0;
}
// A twist sets the board across and keeps it there. Under way that's across where you were heading, and by the time you've stopped, across the slope.
// The brake already throws the board most of the way round (see rider.js), so only the rest is turned here
function swung(r, twist, g, rolling) {
  if (!twist) { r.swing = null; return 0; } const s = Math.sign(twist); if (r.swing?.s !== s) r.swing = { s, from: r.heading };
  const rest = Math.PI / 2 - 1.1 * r.brake, w = r.swing; w.more = s * wrap(r.heading - w.from) + rest > 0; if (rolling >= 1) return 0;
  const to = Math.hypot(g.hx, g.hz) > .06 ? Math.atan2(-g.hx, -g.hz) : w.from; return clamp(wrap(r.heading - to + s * rest) * 4, -1, 1) * 2.1 * Math.abs(twist);
}
export function step(r, input, world, dt) {
  const g = world.sample(r.x, r.z, r.snow), s = r.s; world.condition?.(r, g); r.soft = g.big ? 5 : Math.max(0, (r.soft || 0) - dt);
  for (const k of KEYS) s[k] = SNOW.groom[k] * g.groom + SNOW.wind[k] * g.wind + SNOW.powder[k] * g.powder;
  // The board you bought
  if (r.ride) { const b = r.ride, k = g.powder; s.grip *= 1 + ((b.grip ?? 1) - 1) * (1 - k); s.bite *= 1 + ((b.bite ?? 1) - 1) * (1 - k); const deep = 1 + ((b.deep ?? 1) - 1) * k; s.drag *= (b.drag ?? 1) * deep; s.glide *= (b.glide ?? 1) * deep; }
  // Ice lets the edge go early and runs faster; slush holds you back a little
  if (r.ice > .01) { const i = r.ice; s.grip *= 1 - .40 * i; s.bite *= 1 - .45 * i; s.glide *= 1 - .4 * i; } if (r.mush > .01) { const m = r.mush; s.bite *= 1 - .15 * m; s.glide += .013 * m; s.drag += .0014 * m; }
  if (!input.jump) r.jumpWait = false; flips(r, input, dt);
  if (r.rail) { r.hop = r.jit = r.jit2 = 0; return slide(r, input, dt); }
  if (r.tipsy) s.land *= 1 - .12 * r.tipsy;   // legs a touch late (see cafe.js)
  if (r.soft > 0) s.land += 10.5;   // the landings under the massive jumps are built for it
  // Someone else's track is packed snow: less drag through powder
  if (r.packed > 0) { s.drag += (SNOW.groom.drag - s.drag) * .7 * r.packed; s.glide += (SNOW.groom.glide - s.glide) * .7 * r.packed; }
  // Rock: the edge can't bite, the base grinds, and carrying speed across it ends badly
  const rock = smooth(.3, .75, g.rock || 0);
  if (rock > 0) { s.grip += (.5 - s.grip) * rock; s.bite += (4 - s.bite) * rock; s.glide += .48 * rock; s.keep *= 1 - .6 * rock; s.land += (6.5 - s.land) * rock; }
  const butter = presses(r, input, dt), idle = r.fall > 0 || butter, steer = idle ? 0 : clamp(input.steer || 0, -1, 1), brake = idle ? 0 : clamp(input.brake || 0, 0, 1), tuck = idle ? 0 : clamp(input.tuck || 0, 0, 1);
  const twist = idle ? 0 : input.twist || 0; if (r.brake < .08) r.cut = input.cut || 0; if (input.calm) { r.pop = 0; r.jumpWait = false; }
  { const to = idle ? 0 : input.smear || 0; if (to || r.smear) { r.smear = (r.smear || 0) + (to - (r.smear || 0)) * Math.min(1, dt * 6); if (!to && Math.abs(r.smear) < .004) r.smear = 0; } } const sm = Math.abs(r.smear || 0);
  r.brake += (brake - r.brake) * Math.min(1, dt * 9); r.tuck += (tuck - r.tuck) * Math.min(1, dt * 5);
  float(r, g, dt); const deep = Math.min(1, r.dig / .45);
  r.landed = 0; r.hop = g.ramp > .2 ? .2 : Math.max(0, (r.hop || 0) - dt); r.safe = Math.max(0, r.safe - dt); if (!r.aloft) r.free = Math.max(0, (r.free || 0) - dt);

  const nl = 1 / Math.sqrt(1 + g.hx * g.hx + g.hz * g.hz), nx = -g.hx * nl, ny = nl, nz = -g.hz * nl;
  r.alt = r.y - g.h; r.air = r.alt > .25;
  const contact = r.air ? 0 : clamp(1 - Math.max(0, r.alt - .03) / .3, 0, 1);
  // Chatter: small bumps, too fine for the terrain, felt through the board. They belong to the place, so the same patch always shakes the same
  const rough = g.rough || 0, shake = contact * rough * smooth(2, 13, r.speed); r.jit = shake * 1.7 * noise(r.x / .85, r.z / .85); r.jit2 = shake * 1.7 * noise(r.x / 1.6 + 40, r.z / 1.6);

  // --- Edge: tips over quickly, then keeps building for as long as you hold it
  const same = steer * r.edge >= -.02 && Math.abs(steer) > .08;
  r.hold = same ? Math.min(1, r.hold + dt / TUNE.edgeTime) : Math.max(0, r.hold - dt * 5);
  const build = input.direct ? TUNE.edgeFull : TUNE.edgeStart + (TUNE.edgeFull - TUNE.edgeStart) * smooth(0, 1, r.hold);   // a real board's edge goes as far as you lean it (see deck.js)
  const want = steer * build * (1 - .55 * r.brake) * (1 - .22 * r.skid), before = Math.abs(r.edge);
  const w = s.roll * (r.air ? .8 : 1);
  r.edgeRate += (w * w * (want - r.edge) - 2 * .92 * w * r.edgeRate) * dt; r.edge += r.edgeRate * dt;
  const unedge = Math.max(0, (before - Math.abs(r.edge)) / dt);

  let sp = Math.hypot(r.vx, r.vy, r.vz);
  if (r.fall > 0) {                                    // tumbling: slide to a near stop, then stand up pointing downhill
    r.fall -= dt; if (r.fall < .7 * r.fallLen) r.heading = wrap(r.heading + wrap(Math.atan2(-g.hx, -g.hz) - r.heading) * Math.min(1, dt * 5)); r.edge *= 1 - 4 * dt; r.charge = 0; r.load = 1;
    const k = r.air ? 1 : Math.max(0, 1 - (r.fallKind === 'wash' ? 5.5 : 7) * dt / Math.max(sp, .5)); r.vx *= k; r.vz *= k; if (r.vy < 0 || r.air) r.vy *= 1; else r.vy *= k;
    if (r.fall <= 0) { r.fall = 0; r.safe = 1.2; r.heading = Math.atan2(-g.hx, -g.hz); r.vx += Math.sin(r.heading) * 3.5; r.vz += Math.cos(r.heading) * 3.5; r.edge = r.edgeRate = r.hold = r.skid = 0; }
  } else if (contact > 0) {
    // Board axes lying in the snow surface
    let sh = Math.sin(r.heading), ch = Math.cos(r.heading), fy = g.hx * sh + g.hz * ch, fl = 1 / Math.sqrt(1 + fy * fy);
    let fx = sh * fl, fz = ch * fl; fy *= fl;
    let vf = r.vx * fx + r.vy * fy + r.vz * fz;
    const av = Math.max(0, vf), rolling = smooth(1, 7, av), e = Math.abs(r.edge), sg = Math.sign(r.edge);
    // Turn radius: the board's sidecut when slow, balance against g-force when fast
    const te = Math.tan(Math.min(e, 1.25)), rs = TUNE.sidecut * Math.cos(e), rb = av * av / (G * 1.2 * Math.max(te, 1e-3));
    let turn = sg * av / Math.sqrt(rs * rs + rb * rb) * rolling * (.35 + .65 * contact);
    turn += (steer * (1 - Math.abs(twist)) * 2.1 + swung(r, twist, g, rolling)) * (1 - rolling) + (r.swing?.more ? twist * .5 : 0) * rolling;   // pivot when nearly stopped
    // Leaned and twisted together, the nose swings inside the way you're travelling, and the board skids round
    // Twisted back, the nose waits for the board to come round to it, and the edge bites again
    if (sm) r.smeared = { way: Math.sign(r.smear), t: 1 }; else if (r.smeared && (r.smeared.t -= dt / 1.2) <= 0) r.smeared = null;
    if (r.smeared) { const { way, t } = r.smeared, lead = -way * wrap(r.heading - Math.atan2(r.vx, r.vz)); if (turn * way > 0) turn *= 1 - .85 * t * smooth(.06, .3, lead - TUNE.smear.slip * sm); if (sm) turn += way * clamp((TUNE.smear.slip * sm - lead) * TUNE.smear.swing, 0, TUNE.smear.most) * rolling; }
    turn *= 1 - .45 * deep;   // buried, the board answers slowly
    r.heading = wrap(r.heading - turn * dt);

    sh = Math.sin(r.heading); ch = Math.cos(r.heading); fy = g.hx * sh + g.hz * ch; fl = 1 / Math.sqrt(1 + fy * fy); fx = sh * fl; fz = ch * fl; fy *= fl;
    const rx = fy * nz - fz * ny, ry = fz * nx - fx * nz, rz = fx * ny - fy * nx;
    vf = r.vx * fx + r.vy * fy + r.vz * fz; const vl = r.vx * rx + r.vy * ry + r.vz * rz, vn = r.vx * nx + r.vy * ny + r.vz * nz;

    // Edge grip bends sideways motion into forward motion, up to what the snow can take
    const grip = G * contact * (.3 + (s.grip - .3) * Math.min(1, Math.sin(Math.max(e, .02)) * 1.25)) * (1 - .5 * r.brake) * (1 - .22 * Math.abs(r.jit)) * (1 - .94 * r.loose) * (1 - TUNE.smear.grip * sm);
    const need = Math.abs(vl) * (1 - Math.exp(-s.bite * dt)), can = grip * dt, used = Math.min(need, can), over = need > can;
    const vl2 = vl - Math.sign(vl) * used;
    const slip = Math.abs(vl2) / Math.max(4, sp);
    r.skid += (clamp((over ? .25 : 0) + (slip - .12) * 2.2, 0, 1) * (1 - .75 * r.loose) - r.skid) * Math.min(1, dt * 8);
    const back = (over ? .35 : s.keep) * (vl * vl - vl2 * vl2);
    let vf2 = vf >= 0 ? Math.sqrt(vf * vf + back) : vf;
    const lat = used / dt; r.turnG = lat / G * -Math.sign(vl || 1);
    // Light over a roller, heavy in the dip after it. Slow swells only: the small stuff stays in the legs
    const rise = g.hx * r.vx + g.hz * r.vz, up = r.wasUp === undefined || g.ramp > .05 ? 0 : clamp((rise - r.wasUp) / dt, -20, 20); r.wasUp = rise; r.heave = (r.heave || 0) + (up * g.groom * smooth(6, 12, sp) - (r.heave || 0)) * Math.min(1, dt * 7);
    const press = Math.sqrt(ny * ny + (lat / G) ** 2) * contact * clamp(1 + .8 * r.heave / G, .25, 1.7);
    r.load += (press - r.load) * Math.min(1, dt * 14);

    // A loaded board stores energy and gives it back as you come off the edge
    const loaded = Math.max(0, r.load - 1) * smooth(.3, .8, e);
    r.charge += (loaded - r.charge) * Math.min(1, dt * (loaded > r.charge ? 5 : 1.2));
    const give = Math.min(r.charge, r.charge * Math.min(1, unedge / 5) * 9 * dt); r.charge -= give;
    vf2 += give * .7; let lift = give * TUNE.rebound * (1 + .15 * g.powder);

    // Resistance
    const plane = g.powder * (1 - r.packed) * (1 - smooth(2, 8, av)) * .5 * (1 - .4 * (input.back || 0)); if (input.back) s.drag *= 1 - .12 * input.back * g.powder;   // powder drags until the board planes
    vf2 -= Math.sign(vf2) * Math.min(Math.abs(vf2), (s.glide * G * Math.max(.4, press) + plane + s.drag * (1 - .42 * r.tuck) * vf2 * vf2 + r.brake * 10.5 * (1 - .4 * (r.ice || 0)) * contact + TUNE.smear.scrub * sm * rolling * contact) * dt);
    // Down in the snow you plough until the board floats up. Leaning back helps
    if (r.dig > 0) vf2 -= Math.sign(vf2) * Math.min(Math.abs(vf2), r.dig * (TUNE.dig.mush + TUNE.dig.drag * Math.abs(vf2)) * (1 - .35 * (input.back || 0)) * dt);
    // Every bump you hit costs a little speed; the harder you hit it, the more
    vf2 -= Math.min(Math.max(0, vf2), rough * smooth(2, 6, av) * av * Math.max(0, .045 + .09 * r.jit + .17 * (g.chop || 0)) * dt); r.heading = wrap(r.heading + .25 * r.jit2 * dt);
    if (butter) vf2 *= 1 - .10 * dt; else if (input.tuck && av < 3.5) vf2 += 3 * dt; else if (av < 3 && r.brake < .1 && Math.abs(fy) < .2 + .35 * (g.chop || 0)) vf2 += (1.8 + 4.5 * (g.chop || 0)) * dt;                         // skate along the flats
    let keepL = vl2 * (butter ? 1 - .10 * dt : 1); if (r.brake > .3) keepL *= Math.exp(-5 * dt);

    // Jump: hold to crouch, let go to spring
    if (input.jump && !r.jumpWait) r.pop = Math.min(1, r.pop + dt / .32); else if (r.pop > 0) { if (input.snap) r.pop = input.snap; lift += spring(r, g.kick > .35) * (1 - .5 * deep); r.pop = 0; r.free = .3; } r.lip = g.kick > .35 ? .2 : Math.max(0, (r.lip || 0) - dt);
    const vn2 = vn + lift;
    r.vx = fx * vf2 + rx * keepL + nx * vn2; r.vy = fy * vf2 + ry * keepL + ny * vn2; r.vz = fz * vf2 + rz * keepL + nz * vn2;

    if (g.pipe) wallTop(r, dt);
    // Hands off: the board settles along its direction of travel, or swings to the fall line when slow
    if (Math.abs(steer) < .08 && r.brake < .3 && !butter) {
      const hs = Math.hypot(r.vx, r.vz), aim = hs > 2.5 ? Math.atan2(r.vx, r.vz) : Math.atan2(-g.hx, -g.hz);
      r.heading = wrap(r.heading + wrap(aim - r.heading) * Math.min(1, dt * (hs > 2.5 ? 2.6 : 1.6)));
    }
    r.pipe = null; if (r.aloft) touch(r); r.spin = r.left = 0; r.look = 0; r.flip = (r.flip || 0) * Math.exp(-14 * dt);
    r.vy -= (r.alt > .02 && lift < .02 && r.charge < .3 ? 7 + 15 * (g.chop || 0) : 0) * dt;                 // legs reach down over small rolls
  } else {
    if (!r.aloft && !r.fall) dropIn(r, world); if (r.pipe) lipAir(r, dt);
    r.wasUp = undefined; if (!r.aloft && r.lip > 0) r.free = 1; if (!r.aloft && butter) { r.flat = true; r.spun = wrap(travel(r) - r.heading); r.spin = r.pivot; r.turning = Math.abs(r.pivot) > .8 ? Math.sign(r.pivot) : Math.sign(r.spun); } r.aloft = true;
    // Still holding jump as the snow drops away: spring off the lip for you
    if (r.pop > .15 && r.airTime < .2 && !r.fall) { if (input.snap) r.pop = input.snap; r.vy += spring(r, r.lip > 0); r.free = 1; r.pop = 0; r.jumpWait = true; r.look = 0; }
    r.lip = Math.max(0, (r.lip || 0) - dt); if ((r.look = (r.look || 0) - dt) <= 0) { r.look = .05; r.left = airLeft(r, world); } else r.left = Math.max(0, r.left - dt);
    if (!r.fall) { spins(r, steer, sp, dt); grabs(r, input, dt); if (r.grab) s.land *= .90; }   // let go before you land
    r.load += (0 - r.load) * Math.min(1, dt * 10); r.charge *= 1 - 2 * dt; r.skid *= 1 - 6 * dt; r.turnG *= 1 - 8 * dt; r.pop = Math.max(0, r.pop - dt * 3);
    const k = 1 - .004 * sp * dt; r.vx *= k; r.vz *= k;
  }
  r.airTime = r.air ? r.airTime + dt : 0;

  // A gale leans on you in the air, and a little on the snow
  if (world.gale) { const k = world.gale * (r.air ? 1.5 : .28 * smooth(3, 9, sp)) * dt; r.vx += .94 * k; r.vz += .34 * k; }
  r.vy -= G * dt;
  r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;

  if (world.rails.length && r.z > world.parkZ[0] && r.z < world.parkZ[1] + 20) meetRails(r, world.rails, dt);

  // --- Meet the snow
  const q = world.sample(r.x, r.z, r.snow);
  if (r.y <= q.h) {
    const l = 1 / Math.sqrt(1 + q.hx * q.hx + q.hz * q.hz), ax = -q.hx * l, az = -q.hz * l, vn = r.vx * ax + r.vy * l + r.vz * az;
    r.y = q.h;
    if (vn < 0) {
      r.vx -= ax * vn; r.vy -= l * vn; r.vz -= az * vn;
      const hit = -vn;
      // Legs soak up the first two metres or so. Past that a heavy landing costs you speed, more the nearer it is to a fall
      const soft = q.powder * (1 - .8 * r.packed) * (1 - (q.rock || 0)); if (hit > 1.6 && soft > .1) r.digV = Math.max(r.digV, (hit - .8) * soft);
      if (hit > 6.5 && r.airTime > .3 && !r.fall) { const k = 1 - .20 * smooth(6.5, s.land, hit); r.vx *= k; r.vy *= k; r.vz *= k; }
      if (hit > 1.6) { r.landed = hit; r.crouch = Math.min(1, r.crouch + hit * (.12 - .08 * soft));
        const off = Math.abs(wrap(Math.atan2(r.vx, r.vz) - r.heading));
        if (!r.safe && !r.fall && (hit > s.land || (r.air && off > 1.35 && sp > 8 && !(r.flat && r.airTime < .3)))) crash(r, hit > s.land ? (r.speed > 17 || rock > .5 ? 'cart' : 'over') : wrap(Math.atan2(r.vx, r.vz) - r.heading) > 0 ? 'over' : 'slam'); }
    }
  }
  r.crouch += (clamp((r.load - 1) * .45 + r.pop * .75 + r.tuck * .45 + (r.flipDir ? .9 : 0) + .30 * Math.abs(r.press), 0, 1) - r.crouch) * Math.min(1, dt * 7);

  if (rock > .5 && !r.air && r.speed > 6) { r.grind = (r.grind || 0) + r.speed * dt; if (r.grind > 2.2 && !r.safe && !r.fall) crash(r, 'cart'); } else r.grind = Math.max(0, (r.grind || 0) - 6 * dt);

  // In the curve of the pipe or the wall ride the board spans the hollow: how far its middle sits off the snow
  if ((q.pipe || q.wall > 0) && !r.air) { const h = q.h, n = Math.sin(r.heading) * .7, c = Math.cos(r.heading) * .7; r.arch = clamp((world.sample(r.x + n, r.z + c, Q).h + world.sample(r.x - n, r.z - c, Q).h) / 2 - h, 0, .2); } else r.arch = 0;
  // --- Trees, rocks
  world.near(r.x, r.z, 4, o => {
    if (o.bld) return; const dx = r.x - o.x, dz = r.z - o.z, d = Math.hypot(dx, dz), m = o.rad + .3;
    if (d >= m || r.y > o.y + (o.rad > .5 ? o.s * 1.1 : 9)) return;
    const ux = dx / (d || 1), uz = dz / (d || 1), into = -(r.vx * ux + r.vz * uz);
    r.x = o.x + ux * m; r.z = o.z + uz * m;
    if (into > 0) { r.vx += ux * into * 1.2; r.vz += uz * into * 1.2; }
    if (into > 5 && !r.safe && !r.fall) crash(r, 'tree', into);
  });
  // Walls, terraces and racks: slide along them if you brush one, go down if you ride into it. The board reaches further than you do
  const bn = Math.sin(r.heading), bc = Math.cos(r.heading); bump(world, r, dt, (nx, nz) => r.fall ? .45 : .22 + .56 * Math.abs(nx * bn + nz * bc), (nx, nz, b) => { const into = -(r.vx * nx + r.vz * nz); if (b?.cat && r.air && !r.fall) return crash(r, 'over'); if (into <= 0) return; r.vx += nx * into * 1.15; r.vz += nz * into * 1.15; if (into > 5 && !r.safe && !r.fall) crash(r, 'tree'); });
  r.x = clamp(r.x, -760, 760); r.speed = Math.hypot(r.vx, r.vy, r.vz);
  return r;
}
// --- Rails and boxes. Come at one roughly straight, at its height, and the board locks on
function meetRails(r, rails, dt) {
  r.railWait = Math.max(0, (r.railWait || 0) - dt);
  for (const R of rails) {
    const x = r.x - R.ax, z = r.z - R.az, f = x * R.n + z * R.c, o0 = x * R.c - z * R.n; if (f < -9 || f > R.flat || Math.abs(o0) > R.half + 3.2) continue;
    const P = railAt(R, Math.max(0, f)), o = o0 - P.side;
    // Fall on something as wide as the container and you stay on top of it until you slide off
    if (r.fall) { if (R.wide && f > 0 && Math.abs(o) < R.half && r.y < P.y && r.y > P.y - .5) { r.y = P.y; r.vy = Math.max(r.vy, (r.vx * R.n + r.vz * R.c) * P.gy); } continue; }
    // The pole starts in the snow: come at it nearly straight and the last few metres guide you on
    if (R.shape === 'pole' && f < 0 && f > -7 && !r.aloft && !r.railWait && Math.abs(o) < 1.7) { const va = r.vx * R.n + r.vz * R.c, side = r.vx * R.c - r.vz * R.n; if (va > 2.5 && Math.abs(side) < .35 * va) { const push = clamp(-o * Math.max(1.2, va / Math.max(1.5, -f)) - side, -10 * dt, 10 * dt); r.vx += R.c * push; r.vz -= R.n * push; } }
    // Heading for it through the air: drift over the top of it
    if (r.aloft && f < R.flat - 2 && Math.abs(o) < R.half + 1.8 && r.y > P.y - .3 && !r.railWait) { const vx = r.vx * R.n + r.vz * R.c, side = r.vx * R.c - r.vz * R.n - vx * P.gs; if (vx > 2.5 && Math.abs(side) < .4 * vx) { const push = clamp(-o * 7 - side, -14 * dt, 14 * dt); r.vx += R.c * push; r.vz -= R.n * push; } }
    if (f < -.2 || Math.abs(o) > R.half + .75) continue;
    const off = r.y - P.y, va = r.vx * R.n + r.vz * R.c, vo = r.vx * R.c - r.vz * R.n - va * P.gs, up = r.vy - va * P.gy;
    // Mid-flip the rail lets you by; nearly round, it catches you
    if (r.flipDir && TAU - Math.abs(r.flip) > 1.2) continue;
    if (off > (f < 2.5 ? -.5 : -.28) && off < .5 && f < R.flat - .8 && !r.railWait && va > 2.5 && Math.abs(vo) < .6 * va && up < (off < .2 ? 2.4 : .3)) { if (r.aloft) { touch(r, true); if (r.fall) return; } r.rail = { R, s: Math.max(0, f), o, h: off, v: (va * (1 + P.gs * P.gs) + vo * P.gs + r.vy * P.gy) / Math.hypot(1, P.gs, P.gy), turn: clamp(wrap(R.yaw + Math.atan(P.gs) - r.heading), -1.2, 1.2) }; r.landed = Math.max(0, -up); return; }
    if (off < -.28 && f > .6 && Math.abs(o) < R.half + .2) { const e = Math.sign(o) || 1, m = R.half + .2 - Math.abs(o); r.x += R.c * e * m; r.z -= R.n * e * m; if (vo * e < 0) { r.vx -= R.c * vo * 1.2; r.vz += R.n * vo * 1.2; if (Math.abs(vo) > 4 && !r.safe) crash(r, 'over'); } }
  }
}
// Off the lip of the halfpipe. The top of a real wall is upright, steeper than the snow here can be, so going out turns into going up and you drop back onto the wall you left
function dropIn(r, world) {
  r.pipe = null; const p = pipeAt(r.x, r.z); if (!p) return; const e = Math.sign(p.v), out = (r.vx * p.c - r.vz * p.n) * e, a = Math.abs(p.v); if (a < PIPE.lip - 3 || a > PIPE.lip + 1.6 || out < .4) return;
  const g = world.sample(r.x - p.v * p.c, r.z + p.v * p.n, Q), up = r.vy - g.hx * r.vx - g.hz * r.vz; if (up < .8) return; r.pipe = { e, t: 0 };
}
// Too slow to clear the lip: the last upright bit stops you just under it, and you ride back down
function wallTop(r, dt) {
  const p = pipeAt(r.x, r.z); if (!p) return; const e = Math.sign(p.v), a = Math.abs(p.v), lat = (r.vx * p.c - r.vz * p.n) * e; if (a < PIPE.lip - 1.1 || a > PIPE.lip || lat < -.3 || lat > 2.7) return; const d = -Math.min(17 * dt, lat + .3); r.vx += d * p.c * e; r.vz -= d * p.n * e;
}
function lipAir(r, dt) {
  const q = r.pipe, p = pipeAt(r.x, r.z); if (!p || r.fall) { r.pipe = null; return; } q.t += dt;
  const v = p.v * q.e, lat = (r.vx * p.c - r.vz * p.n) * q.e, want = clamp((PIPE.lip - 1.5 - v) / Math.max(.35, r.left || .6), -2.6, .6), d = clamp(want - lat, -26 * dt, 8 * dt); r.vx += d * p.c * q.e; r.vz -= d * p.n * q.e; if (d < 0 && lat > 0 && q.t < .35) r.vy -= d * .45;
}
function slide(r, input, dt) {
  const q = r.rail, R = q.R, steer = clamp(input.steer || 0, -1, 1); r.landed = r.dig = r.digV = 0;
  const A = railAt(R, q.s), Al = Math.hypot(1, A.gs, A.gy); q.v += (-G * A.gy / Al - .5 - .0025 * q.v * q.v) * dt; q.s += q.v / Al * dt; if (R.wide) q.o = clamp(q.o - steer * 1.6 * dt, -R.half + .15, R.half - .15); else q.o *= Math.exp(-10 * dt); q.h *= Math.exp(-13 * dt); q.turn += (steer * 1.2 - q.turn) * Math.min(1, dt * 7);
  const P = railAt(R, q.s), l = Math.hypot(1, P.gs, P.gy); r.x = P.x + R.c * q.o; r.y = P.y + q.h; r.z = P.z - R.n * q.o;
  q.tx = (R.n + R.c * P.gs) / l; q.ty = P.gy / l; q.tz = (R.c - R.n * P.gs) / l;
  r.vx = q.tx * q.v; r.vy = q.ty * q.v; r.vz = q.tz * q.v; r.heading = wrap(R.yaw + Math.atan(P.gs) - q.turn); r.speed = Math.abs(q.v);
  r.air = true; r.airTime = 0; r.alt = R.h; r.edgeRate = 0; r.edge *= 1 - 10 * dt; r.brake *= 1 - 9 * dt; r.tuck *= 1 - 5 * dt; r.skid = r.turnG = r.spin = r.hold = r.charge = 0; r.load += (1 - r.load) * Math.min(1, dt * 10);
  r.pressing = r.unwind = r.flat = false; r.press = (r.press || 0) * Math.exp(-9 * dt); r.loose = 0; r.grabWas = !!input.grab; let pop = 0; if (input.jump && !r.jumpWait) r.pop = Math.min(1, r.pop + dt / .32); if (r.pop > .05 && (!input.jump || q.s > R.flat - .3)) { if (input.snap) r.pop = input.snap; pop = spring(r); r.pop = 0; r.jumpWait = true; }
  r.spun = r.flipped = r.turning = 0; r.set = false; r.look = 0; r.flip = (r.flip || 0) * Math.exp(-14 * dt);
  r.crouch += (clamp(.25 + r.pop * .6, 0, 1) - r.crouch) * Math.min(1, dt * 7);
  if (pop || q.s > R.flat || q.v < 1) { r.rail = null; r.railWait = .3; r.vy += pop; r.aloft = true; r.slid = !pop; r.free = pop ? 1 : 0; if (q.v < 1 && !pop) { r.vx += R.c * 1.2; r.vz -= R.n * 1.2; } }
  return r;
}
// How a fall looks and lasts depends on what caused it:
// wash: edge lets go, slide on the hip. over: pitched forward. slam: caught the back edge. cart: fast, tumbling. tree: stopped dead
const FALL = { wash: [1.5, .85], over: [2, .55], slam: [1.8, .6], cart: [2.5, .7], tree: [2.2, .35] };
export function crash(r, kind = 'over') {
  const [t, keep] = FALL[kind]; if (r.sw) { r.sw = false; r.heading = wrap(r.heading + Math.PI); } r.fallBack = r.speed > 2 && Math.abs(wrap(travel(r) - r.heading)) > Math.PI / 2; r.free = r.turning = 0; r.set = r.slid = false; r.fall = r.fallLen = t; r.fallKind = kind; r.fallSide = Math.sign(r.edge) || (r.falls % 2 ? 1 : -1); r.fallSpeed = r.speed; r.falls++;
  r.vx *= keep; r.vz *= keep; if (kind === 'cart') r.vy += Math.min(2.4, r.speed * .11); r.pop = 0; r.hold = 0; r.charge = 0; r.grind = 0; r.flip = r.flipDir = r.flipped = r.spun = r.ask = 0; r.trick = null; r.aloft = false; r.grab = r.held = null; r.pressing = r.unwind = r.flat = false; r.pivot = 0;
}
