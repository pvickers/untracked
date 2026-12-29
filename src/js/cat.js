// The snow groomer: a tracked machine with a blade in front and a tiller behind. Drive it with the gear down and it
// flattens the bumps and leaves fresh corduroy, which rides like any other groomed snow.
import * as THREE from 'three';
import { clamp, smooth, X0, Z0, CELL, NX, NZ } from './mountain.js';
import { Kit, paintMat, shell } from './resort.js';
import { material, propMaterial, handle } from './scene.js';
import { parkAt, wildAt } from './park.js';
import { wrap } from './physics.js';
import { bump } from './layout.js';
const G = 9.81, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const CATS = [[36, 50, .25], [52, 2292, .15], [50, 4050, Math.PI - .5]];
// The numbers to tune. Real ones work at about 15 km/h and travel at a little over 20; these go 5 km/h faster, for fun
export const CAT = { cat: true, name: 'snow groomer', work: 5.5, road: 7.6, back: 2.2, pull: 1.8, brake: 3.6, turn: .62, climb: .80,
  f: 2.0, b: 2.0, o: 1.45, rear: -2.2, front: 1.75, wide: 2.15, tall: 3, exits: [[3.3, .8], [-3.3, .8], [3.3, -2], [-3.3, -2], [0, -6.4]],
  seat: { hip: [1.70, .62], foot: [.15, 1.36, 1.22], fold: .12, wheel: [0, 2.10, 1.17, .19], board: [0, 2.09, -1.15], top: 1.9 } };

export function driveCat(r, input, world, dt) {
  const g = world.sample(r.x, r.z, r.snow), steer = clamp(input.steer || 0, -1, 1), brk = clamp(input.brake || 0, 0, 1), gas = clamp(input.tuck || 0, 0, 1), s = r.sled;
  if (input.jump && !s.held) s.gear = !s.gear; s.held = !!input.jump;
  r.gas += (Math.max(gas, r.vf < .3 ? brk * .6 : 0) - r.gas) * Math.min(1, dt * 2.5); r.bars += (steer - r.bars) * Math.min(1, dt * 4);
  r.landed = 0; r.safe = Math.max(0, r.safe - dt); r.alt = r.y - g.h; r.air = r.alt > .5; r.airTime = r.air ? r.airTime + dt : 0;
  const sh = () => Math.sin(r.heading), ch = () => Math.cos(r.heading); let vf = r.vf || 0;
  if (!r.air) {
    r.heading = wrap(r.heading - r.bars * CAT.turn * (vf < -.1 ? -1 : 1) * dt);
    const up = g.hx * sh() + g.hz * ch(), steep = Math.hypot(g.hx, g.hz), hill = vf >= 0 || gas ? up : -up;
    // Low gearing: hills slow it, and the steepest faces stop it
    const top = (s.gear ? CAT.work : CAT.road) * (1 - .55 * smooth(0, CAT.climb, hill)) * (1 - smooth(CAT.climb - .1, CAT.climb + .05, hill)) * (1 - .15 * g.powder), want = gas > .02 ? gas * top : brk > .05 && vf < .3 ? -brk * CAT.back * (1 - smooth(CAT.climb - .1, CAT.climb + .05, -up)) : 0;
    vf += clamp(want - vf, -(brk > .05 && vf > 0 ? CAT.brake : 1.8) * dt, CAT.pull * dt);
    r.vx = sh() * vf; r.vz = ch() * vf; if (steep > 1) { const k = (steep - 1) * 5 / steep; r.vx -= g.hx * k; r.vz -= g.hz * k; }
  }
  const ox = r.x, oz = r.z, oy = r.y; r.x += r.vx * dt; r.z += r.vz * dt; r.fallV = r.air ? (r.fallV || 0) - G * dt : 0;
  let q = world.sample(r.x, r.z, r.snow); const nose = world.sample(r.x + sh() * 2.6 * Math.sign(vf || 1), r.z + ch() * 2.6 * Math.sign(vf || 1), {}).h;
  if (q.h - oy > .6 || nose - q.h > 3.4) { r.x = ox; r.z = oz; vf = 0; q = world.sample(ox, oz, r.snow); }
  r.y = r.air ? Math.max(q.h, oy + r.fallV * dt) : q.h;
  bump(world, r, dt, (nx, nz) => { const f = nx * sh() + nz * ch(); return (f < 0 ? -f * CAT.front : f * -CAT.rear) + Math.abs(nx * ch() - nz * sh()) * CAT.wide; }, () => { vf *= 1 - 5 * dt; });
  world.near(r.x, r.z, 8, o => { if (o.bld) return; const dx = o.x - r.x, dz = o.z - r.z, f = clamp(dx * sh() + dz * ch(), CAT.rear, CAT.front), ex = r.x + sh() * f - o.x, ez = r.z + ch() * f - o.z, d = Math.hypot(ex, ez), m = o.rad + CAT.wide - .15; if (d >= m || r.y > o.y + (o.rad > .5 ? o.s * 1.1 : 9)) return; r.x += ex / (d || 1) * (m - d); r.z += ez / (d || 1) * (m - d); vf *= 1 - 5 * dt; });
  r.x = clamp(r.x, -750, 750); r.z = clamp(r.z, -1225, 4195); r.vf = vf; r.vy = clamp((r.y - oy) / dt, -8, 8); r.speed = Math.hypot(r.vx, r.vz);
  s.roll = [0, 1].map(i => ((s.roll?.[i] || 0) + (vf + (i ? 1 : -1) * r.bars * CAT.turn * 1.45 * (vf < -.1 ? -1 : 1)) * dt));
  r.edge = r.edgeRate = r.hold = r.skid = r.charge = r.pop = r.brake = r.tuck = r.jit = r.jit2 = r.spin = r.flip = r.turnG = r.packed = 0; r.load = 1; r.crouch *= 1 - 5 * dt; r.rail = null; r.aloft = r.sw = false;
}

// --- The machine
const RUB = 7, STEEL = 8, GLOSS = 9, BLACK = 0x15181b, DARK = 0x2a2f34, GREY = 0x8d959a, RED = 0xb81f1a, WHITE = 0xe9ecee, ORANGE = 0xf08a1c;
const N = 50, IN = .80, OUT = 2.12;
// The belt runs round the outside of its wheels
const WHEELS = [[-2.15, .70, .40], [-1.45, .42, .40], [-.72, .42, .40], [0, .42, .40], [.72, .42, .40], [1.42, .42, .40], [2.08, .66, .40]];
const BELT = (() => { const p = []; for (const [z, y, r] of WHEELS) for (let i = 0; i < 40; i++) p.push([z + Math.cos(i * .15708) * r, y + Math.sin(i * .15708) * r]); p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = a => { const h = []; for (const q of a) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (q[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (q[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  const h = [...half(p), ...half([...p].reverse())], L = []; let t = 0; for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; L.push([t, a, b, Math.hypot(b[0] - a[0], b[1] - a[1])]); t += L.at(-1)[3]; }
  return { len: t, at(s) { s = ((s % t) + t) % t; const e = L.findLast(q => q[0] <= s), u = (s - e[0]) / e[3], dz = (e[2][0] - e[1][0]) / e[3], dy = (e[2][1] - e[1][1]) / e[3]; return { z: e[1][0] + (e[2][0] - e[1][0]) * u, y: e[1][1] + (e[2][1] - e[1][1]) * u, dz, dy }; } }; })();
function hull() {
  const k = new Kit().at(0, 0, 0), both = f => { f(1); f(-1); };
  // Running gear
  both(e => { const M = 90; for (let i = 0; i < M; i++) { const a = BELT.at(i / M * BELT.len), b = BELT.at((i + 1) / M * BELT.len); k.quad([e * IN, a.y, a.z], [e * OUT, a.y, a.z], [e * OUT, b.y, b.z], [e * IN, b.y, b.z], [.012, .013, .014], RUB); }
    WHEELS.forEach(([z, y, r], i) => { const end = i === 0 || i === WHEELS.length - 1; for (const x of [1.12, 1.62]) { k.tube([e * x, y, z], [e * (x + .24), y, z], r - .05, r - .05, 0x0f1113, RUB, 18); k.tube([e * (x + .22), y, z], [e * (x + .265), y, z], r * .62, r * .54, end ? DARK : RED, GLOSS, 14); } k.tube([e * 1.86, y, z], [e * 1.93, y, z], .09, .07, GREY, STEEL, 8); if (i === 0) for (let j = 0; j < 9; j++) { const a = j * .698; k.box(e * 1.45, y + Math.sin(a) * .37, z + Math.cos(a) * .37, .10, .10, .10, GREY, STEEL, 0, -a); } });
    k.box(e * .92, .62, 0, .22, .34, 3.9, BLACK, RUB); k.box(e * 1.42, 1.17, -.25, 1.42, .05, 3.6, DARK, RUB); k.box(e * 2.12, 1.10, -.25, .04, .16, 3.6, RED, GLOSS); for (let i = 0; i < 9; i++) k.box(e * 1.55, 1.20, .1 + i * .15, .9, .012, .05, GREY, STEEL); });
  // Chassis, engine deck with grilles and exhausts, load bed
  k.box(0, .72, -.05, 1.5, .62, 4.3, BLACK, RUB);
  shell(k, [[-2.30, .86, 1.14, 1.86, .22], [-2.24, .94, 1.10, 1.96, .22], [-1.4, .98, 1.08, 2.02, .22], [-.30, 1.0, 1.08, 2.04, .22], [-.18, .98, 1.10, 2.02, .22]], () => RED, GLOSS);
  both(e => { for (let i = 0; i < 7; i++) k.box(e * .985, 1.74 - i * .055, -1.55, .03, .022, .95, BLACK, RUB, e * .5); k.box(e * .995, 1.76, -.75, .012, .02, .5, BLACK, RUB); }); for (let i = 0; i < 9; i++) k.box(0, 1.24 + i * .065, -2.31, 1.25, .024, .04, BLACK, RUB, 0, .5); k.tube([-.70, 1.98, -.45], [-.70, 2.75, -.45], .065, .065, GREY, STEEL, 12).tube([-.70, 2.72, -.45], [-.70, 2.86, -.56], .066, .066, GREY, STEEL, 12).tube([-.70, 2.1, -.45], [-.70, 2.55, -.45], .09, .09, 0x55595c, STEEL, 12);
  both(e => k.box(e * 1.0, 1.40, -1.25, .012, .07, 1.85, WHITE, GLOSS).box(e * .99, 1.16, -1.25, .03, .14, 2.0, BLACK, RUB)); k.box(0, 1.045, 2.03, 1.3, .12, .14, BLACK, RUB);
  for (const z of [-1.62, -.72]) k.box(0, 2.045, z, .42, .07, .08, BLACK, RUB); both(e => k.tube([e * .88, 2.02, -2.1], [e * .88, 2.22, -2.1], .018, .018, GREY, STEEL, 6).tube([e * .88, 2.02, -.55], [e * .88, 2.22, -.55], .018, .018, GREY, STEEL, 6).tube([e * .88, 2.22, -2.1], [e * .88, 2.22, -.55], .018, .018, GREY, STEEL, 6));
  // Cab: floor, lower panels, nose, pillars and roof
  k.box(0, 1.20, .78, 1.9, .10, 1.95, BLACK, RUB); shell(k, [[1.60, 1.0, 1.0, 1.60, .25], [1.86, .97, .96, 1.55, .3], [2.04, .86, .92, 1.38, .4], [2.10, .7, .94, 1.2, .5]], () => RED, GLOSS);
  both(e => { k.box(e * .985, 1.38, .72, .05, .34, 1.80, RED, GLOSS); k.box(e * 1.013, 1.42, .72, .01, .07, 1.80, WHITE, GLOSS);
    k.tube([e * .97, 1.52, 1.80], [e * .92, 2.86, 1.30], .045, .040, BLACK, GLOSS, 8).tube([e * .97, 1.5, .62], [e * .93, 2.88, .50], .035, .035, BLACK, GLOSS, 8).tube([e * .97, 1.2, -.14], [e * .92, 2.88, -.10], .055, .05, BLACK, GLOSS, 8); k.box(e * 1.025, 1.62, .74, .02, .035, .14, GREY, STEEL);
    k.tube([e * .95, 2.40, 1.52], [e * 1.36, 2.46, 1.66], .016, .016, BLACK, RUB, 6); k.box(e * 1.40, 2.32, 1.67, .20, .40, .07, BLACK, GLOSS); k.box(e * 1.40, 2.32, 1.632, .17, .36, .012, 0xb8c6d2, STEEL);
    k.tube([e * 1.0, 1.66, -.02], [e * 1.0, 2.70, -.02], .014, .014, GREY, STEEL, 6); });
  shell(k, [[-.22, .88, 2.84, 2.96, .3], [-.12, .98, 2.82, 3.02, .28], [.6, 1.0, 2.82, 3.05, .26], [1.30, .97, 2.82, 3.02, .28], [1.50, .88, 2.85, 2.95, .4]], () => RED, GLOSS); k.box(0, 1.52, -.17, 1.86, .62, .05, DARK, GLOSS);
  // Light bars, beacon stand, aerial
  k.tube([-.92, 3.12, 1.24], [.92, 3.12, 1.24], .022, .022, BLACK, STEEL, 6); for (const x of [-.8, -.5, -.2, .2, .5, .8]) k.box(x, 3.15, 1.27, .20, .13, .09, BLACK, GLOSS).box(x, 3.15, 1.32, .16, .095, .012, [2.0, 1.95, 1.7], RUB); both(e => { k.box(e * .72, 1.28, 2.085, .26, .13, .05, BLACK, GLOSS).box(e * .72, 1.28, 2.115, .21, .09, .012, [1.9, 1.85, 1.6], RUB); k.box(e * .8, 3.12, -.14, .18, .12, .08, BLACK, GLOSS).box(e * .8, 3.12, -.185, .14, .085, .012, [1.6, 1.5, 1.25], RUB); k.box(e * .84, 1.32, -2.33, .14, .20, .03, [.8, .03, .02], RUB); }); k.tube([.0, 3.04, .1], [0, 3.10, .1], .08, .08, BLACK, RUB, 10); k.tube([-.7, 3.0, -.05], [-.82, 4.1, -.45], .008, .004, BLACK, RUB, 4);
  // Inside: seat, wheel, screens
  k.box(0, 1.46, .55, .50, .42, .48, BLACK, RUB).box(0, 1.98, .28, .48, .78, .12, BLACK, RUB, 0, -.14).box(0, 2.46, .22, .26, .20, .09, BLACK, RUB); k.box(0, 1.58, 1.62, 1.6, .16, .30, BLACK, RUB); k.box(.46, 1.90, 1.40, .28, .20, .03, BLACK, RUB, 0, .3).box(.46, 1.90, 1.382, .24, .16, .012, [.10, .32, .38], RUB, 0, .3); k.tube([0, 1.5, 1.58], [0, 2.08, 1.20], .030, .025, BLACK, RUB, 8); both(e => k.box(e * .36, 1.66, .62, .10, .08, .46, BLACK, RUB));
  // Wipers and door steps
  k.tube([-.35, 1.60, 1.82], [.10, 2.20, 1.60], .010, .010, BLACK, RUB, 4); both(e => { k.box(e * 1.12, 1.24, .74, .34, .03, .5, GREY, STEEL); });
  return k.geo();
}
function glazing() { const k = new Kit().at(0, 0, 0), g = [.02, .03, .035]; k.quad([-.95, 1.56, 1.80], [.95, 1.56, 1.80], [.90, 2.84, 1.32], [-.90, 2.84, 1.32], g, 3); k.quad([.90, 1.80, -.15], [-.90, 1.80, -.15], [-.88, 2.84, -.13], [.88, 2.84, -.13], g, 3); for (const e of [-1, 1]) k.quad([e * .985, 1.55, 1.76], [e * .985, 1.55, -.10], [e * .93, 2.84, -.08], [e * .925, 2.84, 1.30], g, 3); return k.geo(); }
function wheel() { const k = new Kit().at(0, 0, 0); for (let i = 0; i < 18; i++) { const a = i * .349, b = (i + 1) * .349; k.tube([Math.cos(a) * .19, Math.sin(a) * .19, 0], [Math.cos(b) * .19, Math.sin(b) * .19, 0], .014, .014, 0x0d0f10, RUB, 6); } for (const a of [0, 2.1, 4.2]) k.tube([0, 0, 0], [Math.cos(a - .5) * .19, Math.sin(a - .5) * .19, 0], .012, .012, DARK, RUB, 5); return k.geo(); }
function blade() {
  const k = new Kit().at(0, 0, 0), cv = [[.16, -.02], [.02, .10], [-.07, .28], [-.09, .50], [-.04, .72], [.09, .92], [.20, 1.0]];
  const plate = (xa, za, xb, zb) => { for (let i = 0; i < cv.length - 1; i++) { const [z0, y0] = cv[i], [z1, y1] = cv[i + 1], c = i === 0 ? GREY : RED, kd = i === 0 ? STEEL : GLOSS, col = new THREE.Color(c).toArray(); k.quad([xa, y0, za + z0], [xb, y0, zb + z0], [xb, y1, zb + z1], [xa, y1, za + z1], col, kd); k.quad([xa, y0, za + z0 - .05], [xa, y1, za + z1 - .05], [xb, y1, zb + z1 - .05], [xb, y0, zb + z0 - .05], [.03, .032, .035], RUB); } };
  plate(-1.55, 0, 1.55, 0); plate(1.55, 0, 2.42, .42); plate(-2.42, .42, -1.55, 0);
  for (const e of [-1, 1]) { for (let i = 0; i < cv.length - 1; i++) k.quad([e * 2.42, cv[i][1], .42 + cv[i][0]], [e * 2.42, cv[i][1], .36 + cv[i][0]], [e * 2.42, cv[i + 1][1], .36 + cv[i + 1][0]], [e * 2.42, cv[i + 1][1], .42 + cv[i + 1][0]], [.45, .02, .015], GLOSS); k.box(e * .95, .45, -.13, .09, .80, .08, DARK, GLOSS); k.box(e * 1.55, .5, -.10, .07, .9, .09, BLACK, RUB); k.tube([e * .62, .42, -.12], [e * .62, .52, -1.35], .075, .085, DARK, GLOSS, 8); k.tube([e * .30, .78, -.12], [e * .30, .66, -.72], .026, .026, 0xc9d2d8, STEEL, 8).tube([e * .30, .66, -.72], [e * .30, .54, -1.30], .046, .046, BLACK, GLOSS, 8); k.tube([e * 1.0, .62, -.15], [e * 1.62, .60, -.10], .03, .03, BLACK, GLOSS, 6); k.tube([e * 2.36, .95, .52], [e * 2.36, 1.55, .52], .012, .012, ORANGE, RUB, 5); }
  k.box(0, .55, -.14, 1.9, .12, .08, DARK, GLOSS); return k.geo();
}
function tiller() {
  const k = new Kit().at(0, 0, 0); k.box(0, .52, .02, 4.7, .14, .16, RED, GLOSS); shell(k, [[-.36, 2.38, .13, .42, .3], [-.18, 2.40, .12, .50, .3], [.10, 2.40, .14, .46, .3], [.26, 2.36, .18, .34, .4]], (x, y) => Math.abs(x) > 2.2 ? BLACK : DARK, GLOSS);
  k.tube([-2.36, .14, .02], [2.36, .14, .02], .12, .12, GREY, STEEL, 12); for (let i = 0; i < 56; i++) { const a = i * 1.3; k.box(-2.32 + i * .0843, .14 + Math.sin(a) * .14, .02 + Math.cos(a) * .14, .022, .06, .06, GREY, STEEL, 0, -a); }
  for (let i = 0; i < 12; i++) { const x = -2.2 + i * .4; k.quad([x - .19, .20, -.34], [x + .19, .20, -.34], [x + .19, .03, -.62], [x - .19, .03, -.62], [.02, .021, .023], RUB); k.quad([x - .19, .03, -.62], [x + .19, .03, -.62], [x + .19, .015, -.95], [x - .19, .015, -.95], [.02, .021, .023], RUB); }
  for (const e of [-1, 1]) { k.tube([e * .55, .55, .05], [e * .45, .72, 1.45], .07, .08, DARK, GLOSS, 8); k.tube([e * .22, .62, .05], [e * .22, .80, .72], .026, .026, 0xc9d2d8, STEEL, 8).tube([e * .22, .80, .72], [e * .22, .98, 1.38], .046, .046, BLACK, GLOSS, 8); k.box(e * 2.42, .34, -.02, .05, .46, .62, RED, GLOSS); } return k.geo();
}
let parts;
export class Cat {
  constructor(scene, paint) {
    const mat = paintMat(paint), g = this.g = new THREE.Group(); g.matrixAutoUpdate = false; parts ??= [hull(), glazing(), blade(), tiller(), wheel(), new Kit().at(0, 0, 0).box(0, .035, 0, OUT - IN + .06, .05, .085, GREY, STEEL).box(0, .075, 0, OUT - IN + .02, .05, .022, 0xb3bbc0, STEEL).geo(), new Kit().at(0, 0, 0).tube([0, 0, 0], [0, .13, 0], .07, .055, ORANGE, GLOSS, 12).geo(), new Kit().at(0, 0, 0).tube([0, -.005, 0], [0, .14, 0], .078, .06, [3.2, 1.25, .12], RUB, 12).geo()];
    const add = (q, m = mat) => { const o = new THREE.Mesh(q, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; }; add(parts[0]);
    const pane = propMaterial('float fr=pow(1.-abs(dot(n,view)),4.); vec3 r=reflect(-view,n); float sh=shade(vW); col=skyCol(vec3(r.x,abs(r.y),r.z))*(.10+.9*fr)+uSunCol*pow(max(dot(n,normalize(uSun+view)),0.),160.)*sh*.5;', { defines: { VC: '' }, side: THREE.DoubleSide, transparent: true, depthWrite: false }); pane.fragmentShader = pane.fragmentShader.replace('vec4(haze(col,vW),1.)', 'vec4(haze(col,vW),.16+.6*pow(1.-abs(dot(n,view)),4.))');
    const gl = add(parts[1], pane); gl.castShadow = false; gl.renderOrder = 30; this.blade = add(parts[2]); this.tiller = add(parts[3]); this.wheel = add(parts[4]); this.wheel.position.set(0, 2.10, 1.17); this.wheel.rotation.x = -.95; this.lampOff = add(parts[6]); this.lampOn = add(parts[7]); this.lampOff.position.set(0, 3.10, .1); this.lampOn.position.copy(this.lampOff.position); this.lampOn.visible = this.lampOn.castShadow = false;
    this.links = [-1, 1].map(e => { const m = new THREE.InstancedMesh(handle(parts[5]), mat, N); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; }); this.low = 0; this.turn([0, 0]); this.lift(0); scene.add(g);
  }
  // Links travel round the belt; the two sides turn at different speeds in a corner
  turn(roll) { const M = new THREE.Matrix4(); this.links.forEach((m, i) => { for (let j = 0; j < N; j++) { const a = BELT.at(j / N * BELT.len - roll[i]); M.makeBasis(V(1), V(0, -a.dz, a.dy), V(0, a.dy, a.dz)).setPosition((i ? 1 : -1) * (IN + OUT) / 2, a.y, a.z); m.setMatrixAt(j, M); } m.instanceMatrix.needsUpdate = true; }); }
  lift(k) { this.blade.position.set(0, .60 * (1 - k), 2.92 + .10 * k); this.blade.rotation.x = -.14 * (1 - k); this.tiller.position.set(0, .62 * (1 - k), -3.35); this.tiller.rotation.x = .22 * (1 - k); }
  update(s, on, r, dt, time) { const to = on && s.gear ? 1 : 0; if (Math.abs(to - this.low) > .001) { this.low += clamp(to - this.low, -dt * 1.1, dt * 1.1); this.lift(smooth(0, 1, this.low)); } if (on) { this.turn(s.roll || [0, 0]); this.wheel.rotation.z = -s.bars * 1.5; } const lit = on && (time * 1.6) % 1 < .32; this.lampOn.visible = lit; }
}

// --- What it does to the snow
const near = 2.45, ROWS = 7000, ACROSS = 9;
export class Combing {
  constructor(scene, world, terrain, patch) {
    this.w = world; this.patch = patch; this.n = 0; this.total = 0; this.px = this.pz = 1e9; this.box = null; this.wait = 0; this.gone = [];
    const g = this.g = new THREE.BufferGeometry(), at = (n, s) => { const b = new THREE.BufferAttribute(new Float32Array(ROWS * ACROSS * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }; this.pos = at('position', 3); this.info = at('info', 3); this.side = at('side', 2);
    const ix = new Uint32Array((ROWS - 1) * (ACROSS - 1) * 6); let o = 0; for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < ACROSS - 1; j++) { const a = i * ACROSS + j; ix.set([a, a + 1, a + ACROSS, a + ACROSS, a + 1, a + ACROSS + 1], o); o += 6; } g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(0, 0);
    // Laid on the terrain in the shader, so it always sits on the snow as it is now. Drawn right after the ground and before the tracks (see Tracks), or fresh corduroy would hide every track made on it
    const m = new THREE.Mesh(g, material({ transparent: false, blending: THREE.CustomBlending, blendSrcAlpha: THREE.OneFactor, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -5, uniforms: terrain.uniforms,
      vert: `attribute vec3 info; attribute vec2 side; varying vec3 vI,vW; varying vec2 vS; ${terrain.height} void main(){ vec4 worldPosition=vec4(position.x,height(position.xz),position.z,1.); worldPosition.y+=.006+distance(worldPosition.xyz,cameraPosition)*.0020; vW=worldPosition.xyz; vI=info; vS=side; vec3 transformedNormal=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));
        #include <shadowmap_vertex>
        gl_Position=projectionMatrix*viewMatrix*worldPosition; }`,
      frag: `varying vec3 vI,vW; varying vec2 vS; uniform sampler2D uGN; float shade(vec3 w){ vec4 b=baked(w.xz); return mix(b.r*getShadowMask(),b.g,smoothstep(34.,48.,distance(w.xz,uFocus.xz))); }
        void main(){ float a=abs(vI.x),d=distance(vW,cameraPosition),comb=step(.5,vI.z); float fade=vI.y*(1.-smoothstep(150.,240.,d)); vec2 g=texture2D(uGN,(vW.xz-vec2(${X0 - 1}.,${Z0 - 1}.))/vec2(${NX * CELL}.,${NZ * CELL}.)).rg; float x=vI.x*${near}; vec2 fw=vec2(fwidth(x),fwidth(vI.z)); float ao=1.;
          if(comb>.5){ fade*=1.-smoothstep(.93,1.,a); float f=(1.-smoothstep(.18,.5,fw.x/.12))*(1.-.65*uFall); g+=vS*cos(x*52.36)*.30*f; ao=1.-.06*f*(.5+.5*sin(x*52.36)); float e=exp(-pow((a-.95)/.02,2.)); g-=vS*sign(x)*e*.5; g+=(vec2(vn(vW.xz*5.),vn(vW.zx*5.+9.))-.5)*.05; }
          else { float t=smoothstep(.32,.35,a)*(1.-smoothstep(.85,.88,a)); fade*=t; float l=vI.z*-1./.125,f=1.-smoothstep(.2,.5,fw.y/.125); g+=vec2(-vS.y,vS.x)*cos(l*6.2832)*.5*f; ao=.90-.10*f*(.5+.5*sin(l*6.2832)); }
          if(fade<.01) discard; vec3 V=normalize(cameraPosition-vW),n=normalize(vec3(-g.x,1.,-g.y)); float sh=shade(vW); vec3 c=snowLight(n,V,sh,ao); c+=uSunCol*pow(max(dot(n,normalize(uSun+V)),0.),38.)*sh*.10; gl_FragColor=vec4(haze(c,vW),fade);\n//END\n}` })); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 17; scene.add(m);
  }
  row(x, z, nx, nz, on, comb) { const i = this.n % ROWS, o = i * ACROSS; for (let j = 0; j < ACROSS; j++) { const u = j / (ACROSS - 1) * 2 - 1; this.pos.setXYZ(o + j, x + nx * u * near, 0, z + nz * u * near); this.info.setXYZ(o + j, u, on, comb ? 1 : -this.total); this.side.setXY(o + j, nx, nz); } for (const a of [this.pos, this.info, this.side]) { a.addUpdateRange(o * a.itemSize, ACROSS * a.itemSize); a.needsUpdate = true; } }
  // One more row, and after it a closed end so nothing stretches to whatever is stored next
  add(x, z, nx, nz, on, comb) { this.row(x, z, nx, nz, on, comb); this.n++; if (this.n % ROWS === 0) { this.row(x, z, nx, nz, on, comb); this.n++; } this.row(x, z, nx, nz, 0, comb); this.g.setDrawRange(0, Math.min(this.n, ROWS - 1) * (ACROSS - 1) * 6); }
  // Every step of the groomer being driven
  step(r) {
    const s = r.sled, c = Math.cos(r.heading), n = Math.sin(r.heading), comb = !!s.gear && s.low > .8, x = r.x - n * (comb ? 4.1 : 1.6), z = r.z - c * (comb ? 4.1 : 1.6); if (r.air || r.vf < .05) { this.open = false; return; }
    const d = Math.hypot(x - this.px, z - this.pz); if (d < .4 && this.open && comb === this.was) return; if (!this.open || comb !== this.was || d > 2.5) { if (this.n) this.n++; this.add(x, z, c, -n, 0, comb); this.open = true; } this.total += Math.min(d, 2); this.px = x; this.pz = z; this.was = comb; this.add(x, z, c, -n, 1, comb); if (this.total > 900) this.total -= 900;
    if (comb) { this.flatten(r.x + n * 2.4, r.z + c * 2.4, n, c, .8); this.finish(x, z); this.gone.push([x, z], [r.x - n * 2.1, r.z - c * 2.1]); }   // old tracks go while the machine is still over them
  }
  touch(i0, j0, i1, j1) { const b = this.box; this.box = b ? [Math.min(b[0], i0), Math.min(b[1], j0), Math.max(b[2], i1), Math.max(b[3], j1)] : [i0, j0, i1, j1]; }
  // The blade shaves the high spots and fills the hollows, a little on each pass over a spot
  flatten(x, z) { const w = this.w, H = w.H, ci = (x - X0) / CELL, cj = (z - Z0) / CELL, q = 1.7, set = []; if (parkAt(x, z, 8) || wildAt(x, z)) return; const i0 = Math.ceil(ci - q), i1 = Math.floor(ci + q), j0 = Math.ceil(cj - q), j1 = Math.floor(cj + q); if (i0 < 8 || j0 < 8 || i1 > NX - 9 || j1 > NZ - 9) return;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(i - ci, j - cj); if (d > q) continue; const k = j * NX + i; if (w.surf[k * 4 + 3] > 60) continue; const R = w.chop[k] > 25 ? 4 : 2; let t = 0, m = 0; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { t += H[k + b * NX + a]; m++; } set.push([k, H[k] + clamp(t / m - H[k], -.05, .05) * (1 - .5 * d / q)]); }
    for (const [k, h] of set) H[k] = h; this.touch(i0 - 1, j0 - 1, i1 + 1, j1 + 1); }
  finish(x, z) { const w = this.w, S = w.surf, ci = (x - X0) / CELL, cj = (z - Z0) / CELL, q = 1.35, i0 = Math.ceil(ci - q), i1 = Math.floor(ci + q), j0 = Math.ceil(cj - q), j1 = Math.floor(cj + q); if (i0 < 2 || j0 < 2 || i1 > NX - 3 || j1 > NZ - 3) return; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (Math.hypot(i - ci, j - cj) > q) continue; const k = j * NX + i; if (S[k * 4 + 3] > 60) continue; S[k * 4] = 255; S[k * 4 + 1] = S[k * 4 + 2] = 0; w.chop[k] = 0; } this.touch(i0, j0, i1, j1); }
  update(dt, tracks, pack) { this.wait -= dt; if (this.wait > 0 || !this.box) return; this.wait = .25; this.patch(...this.box); this.box = null; if (this.gone.length) { tracks.erase(this.gone, 2.35); pack?.combed(this.gone); this.gone = []; } }
}
