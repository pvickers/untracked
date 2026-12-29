// Snowmobiles: parked around the mountain, ridden with the same keys as the board, and good for getting back up it.
import * as THREE from 'three';
import { clamp, smooth, START_Z } from './mountain.js';
import { Kit, paintMat, shell } from './resort.js';
import { Cat, CAT, CATS, driveCat } from './cat.js';
import { afoot } from './walk.js';
import { crash, wrap } from './physics.js';
import { railAt } from './park.js';
import { propMaterial } from './scene.js';
import { loft, sleeve } from './nature.js';
import { bump, inBuilding } from './layout.js';
const G = 9.81, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// Where they wait: beside the start, the ridge crest, the hut, the café and the valley
export const SPOTS = [[46, 62, .5], [51, 58, .5], [98, 1192, -.4], [40, 2254, .5], [16, 4080, Math.PI - .4]];
// The numbers to tune
export const SLED = { push: 5.2, power: 165, brake: 8.5, reverse: 3, land: 15, throwAt: 6, name: 'snowmobile',
  f: 1, b: 1.1, o: .5, rear: -1.2, front: .9, wide: .75, tall: 1.1, exits: [[1.7, 0], [-1.7, 0], [0, -2.6], [2.6, -2], [-2.6, -2], [0, 3]] };
export const REACH = 1.9;   // m from the side of a machine

// --- Driving. ↑ is the throttle, ↓ brakes and then backs up, and it holds still on a hill when you let go
const A = {}, B = {};
export function drive(r, input, world, dt) {
  if (r.sled?.K?.cat) return driveCat(r, input, world, dt);
  const g = world.sample(r.x, r.z, r.snow), steer = clamp(input.steer || 0, -1, 1), brk = clamp(input.brake || 0, 0, 1);
  r.gas = (r.gas || 0) + (clamp(input.tuck || 0, 0, 1) - (r.gas || 0)) * Math.min(1, dt * 4); r.bars = (r.bars || 0) + (steer - (r.bars || 0)) * Math.min(1, dt * 6);
  r.landed = 0; r.safe = Math.max(0, r.safe - dt); r.alt = r.y - g.h; r.air = r.alt > .25; r.airTime = r.air ? r.airTime + dt : 0;
  const nl = 1 / Math.sqrt(1 + g.hx * g.hx + g.hz * g.hz), nx = -g.hx * nl, ny = nl, nz = -g.hz * nl, rock = smooth(.3, .75, g.rock || 0);
  if (!r.air) {
    const mu = (1.05 * g.groom + .95 * g.wind + .82 * g.powder) * (1 - .35 * rock), axes = () => { const s = Math.sin(r.heading), c = Math.cos(r.heading), y = g.hx * s + g.hz * c, l = 1 / Math.sqrt(1 + y * y); return [s * l, y * l, c * l]; };
    let [fx, fy, fz] = axes(), vf = r.vx * fx + r.vy * fy + r.vz * fz; const a = Math.abs(vf);
    r.heading = wrap(r.heading - r.bars * Math.min(a / 4.5, mu * G * .85 / Math.max(a, 3)) * (vf < -.1 ? -1 : 1) * dt);
    [fx, fy, fz] = axes(); const rx = fy * nz - fz * ny, ry = fz * nx - fx * nz, rz = fx * ny - fy * nx; vf = r.vx * fx + r.vy * fy + r.vz * fz; let vl = r.vx * rx + r.vy * ry + r.vz * rz, vn = r.vx * nx + r.vy * ny + r.vz * nz;
    vl -= Math.sign(vl) * Math.min(Math.abs(vl) * (1 - Math.exp(-12 * dt)), mu * G * 1.15 * dt);
    // The engine has only so much power, and the track only so much bite, so the steepest faces beat it
    if (r.gas > .02) vf += r.gas * Math.min(SLED.push + Math.max(0, fy) * G, SLED.power / Math.max(4, a), mu * G * ny) * dt;
    if (brk > .05) { if (vf > .6) vf -= Math.min(vf, brk * SLED.brake * dt); else if (vf > -SLED.reverse) vf -= brk * 3 * dt; }
    const idle = r.gas < .08 && brk < .05, hold = idle ? (a < 1.6 ? 10 : 1.8) : 0; vf -= Math.sign(vf) * Math.min(Math.abs(vf), (.5 + .9 * g.powder + 5 * rock + (.0048 + .0040 * g.powder) * vf * vf + hold) * dt);
    r.vx = fx * vf + rx * vl + nx * vn; r.vy = fy * vf + ry * vl + ny * vn; r.vz = fz * vf + rz * vl + nz * vn; r.vf = vf; if (r.alt > .02) r.vy -= 6 * dt;
  } else { const k = 1 - .004 * r.speed * dt; r.vx *= k; r.vz *= k; r.heading = wrap(r.heading - r.bars * .35 * dt); }
  r.vy -= G * dt; const ox = r.x, oz = r.z; r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
  const hurt = (kind, v) => { if (v > SLED.throwAt && !r.safe && !r.fall) crash(r, kind); };
  let q = world.sample(r.x, r.z, r.snow);
  if (q.h - r.y > .7) { const v = Math.hypot(r.vx, r.vz); r.x = ox; r.z = oz; r.vx *= -.25; r.vz *= -.25; q = world.sample(ox, oz, r.snow); hurt('over', v); }   // the back of a jump is a wall
  if (r.y <= q.h) { const l = 1 / Math.sqrt(1 + q.hx * q.hx + q.hz * q.hz), ax = -q.hx * l, az = -q.hz * l, vn = r.vx * ax + r.vy * l + r.vz * az; r.y = q.h; if (vn < 0) { r.vx -= ax * vn; r.vy -= l * vn; r.vz -= az * vn; if (vn < -1.6) { r.landed = -vn; if (-vn > SLED.land) hurt('cart', 99); } } }
  { const bn = Math.sin(r.heading), bc = Math.cos(r.heading); bump(world, r, dt, (nx, nz) => .5 + .85 * Math.abs(nx * bn + nz * bc), (nx, nz) => { const into = -(r.vx * nx + r.vz * nz); if (into > 0) { r.vx += nx * into * 1.2; r.vz += nz * into * 1.2; hurt('tree', into); } }); }
  world.near(r.x, r.z, 4, o => { if (o.bld) return; const dx = r.x - o.x, dz = r.z - o.z, d = Math.hypot(dx, dz), m = o.rad + .75; if (d >= m || r.y > o.y + (o.rad > .5 ? o.s * 1.1 : 9)) return; const ux = dx / (d || 1), uz = dz / (d || 1), into = -(r.vx * ux + r.vz * uz); r.x = o.x + ux * m; r.z = o.z + uz * m; if (into > 0) { r.vx += ux * into * 1.25; r.vz += uz * into * 1.25; hurt('tree', into); } });
  // Rails and boxes are solid from the side
  if (r.z > world.parkZ[0] && r.z < world.parkZ[1] + 20) for (const R of world.rails) { const x = r.x - R.ax, z = r.z - R.az, f = x * R.n + z * R.c; if (f < -.6 || f > R.flat + .6 || Math.abs(x * R.c - z * R.n) > 4) continue; const P = railAt(R, clamp(f, 0, R.flat)), o = x * R.c - z * R.n - P.side, m = .75 + R.half; if (Math.abs(o) >= m || r.y > P.y + .1) continue; const e = Math.sign(o) || 1, vo = r.vx * R.c - r.vz * R.n; r.x += R.c * (e * m - o); r.z -= R.n * (e * m - o); if (vo * e < 0) { r.vx -= R.c * vo * 1.2; r.vz += R.n * vo * 1.2; } }
  r.x = clamp(r.x, -760, 760); r.z = clamp(r.z, START_Z - 70, 4200); r.speed = Math.hypot(r.vx, r.vy, r.vz);
  // What the rest of the game reads off a rider
  r.edge = r.bars * .30 * smooth(2, 9, r.speed); r.edgeRate = r.hold = r.skid = r.charge = r.pop = r.brake = r.tuck = r.jit = r.jit2 = r.spin = r.flip = r.turnG = r.packed = 0; r.load = 1; r.crouch += (0 - r.crouch) * Math.min(1, dt * 5); r.rail = null; r.aloft = r.sw = false;
}

// --- The machine
const GLOSS = 9, STEEL = 8, NIGHT = 11, BLACK = 0x15181b, GREY = 0x868d92, RED = 0xc4271f;
function body() {
  const k = new Kit().at(0, 0, 0);
  // Track loop with lugs, inside a tunnel
  shell(k, [[-.19, .74, .02, .34, .5], [.19, .74, .02, .34, .5]], () => 0x101214, GLOSS);
  const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, 0, -.62), w = V(); for (let i = 0; i < k.p.length; i += 3) { for (const a of [k.p, k.l]) { w.fromArray(a, i).applyMatrix4(turn).toArray(a, i); } w.fromArray(k.n, i).transformDirection(turn).toArray(k.n, i); }
  for (let i = 0; i < 13; i++) k.box(0, .01, -1.28 + i * .11, .38, .035, .025, 0x24282c, GLOSS);
  k.box(0, .42, -.72, .50, .05, 1.70, 0x3a4046, STEEL); for (const e of [-1, 1]) { k.box(e * .25, .34, -.72, .02, .20, 1.68, 0x30363b, STEEL); k.box(e * .36, .25, -.42, .22, .035, 1.30, 0x2b3035, GLOSS).box(e * .46, .28, -.42, .02, .07, 1.30, GREY, GLOSS); for (const z of [-.95, -.35]) sleeve(k, [[e * .200, .17, z, .098], [e * .232, .17, z, .100], [e * .236, .17, z, .080], [e * .222, .17, z, .070], [e * .222, .17, z, .030], [e * .240, .17, z, .024]], (x, y, q) => Math.hypot(y - .17, q - z) > .085 ? 0x15181b : 0x8a9196, GLOSS, 18); for (let i = 0; i < 9; i++) k.box(e * .36, .272, -.98 + i * .14, .20, .012, .030, 0x4a5157, GLOSS); for (let i = 0; i < 10; i++) k.box(e * .262, .425, -1.50 + i * .15, .008, .014, .014, 0x9aa2a7, STEEL); k.box(e * .272, .37, -.95, .006, .10, .80, 0x23282c, GLOSS).box(e * .276, .37, -.95, .005, .022, .76, RED, GLOSS); sleeve(k, [[e * .30, .28, .10, .016], [e * .40, .33, .16, .016], [e * .45, .33, .16, .016], [e * .47, .27, .10, .016]], BLACK, STEEL, 8, 3); }
  k.box(0, .20, -1.60, .44, .34, .02, BLACK, GLOSS, 0, -.2); k.box(0, .47, -1.565, .30, .06, .03, 0xff2a1c, 7); for (const e of [-1, 1]) k.tube([e * .22, .44, -1.55], [e * .22, .60, -1.60], .015, .015, GREY, STEEL, 6); k.tube([-.22, .60, -1.60], [.22, .60, -1.60], .017, .017, GREY, STEEL, 8);
  // Rack for the board, seat, hood
  for (const z of [-1.42, -1.05]) k.box(0, .50, z, .36, .10, .05, 0x2b3035, GLOSS);
  shell(k, loft([[-.95, .07, .48, .60, .8], [-.90, .15, .445, .70, .62], [-.74, .178, .44, .735, .56], [-.50, .172, .44, .735, .55], [-.18, .150, .44, .745, .56], [.06, .135, .45, .80, .6], [.18, .115, .48, .84, .7], [.23, .07, .54, .83, .8]], 5), () => 0xb8b0a4, 16, 36);
  // Bodywork: a nose that drops between the skis, side panels that stand proud of it, vents, and a stripe
  const HOOD = loft([[-.04, .16, .40, .72, .8], [.08, .27, .30, .82, .72], [.24, .335, .235, .900, .72], [.42, .362, .210, .930, .72], [.60, .365, .205, .912, .74], [.80, .335, .22, .835, .76], [.98, .275, .245, .715, .8], [1.12, .205, .28, .600, .85], [1.22, .125, .32, .510, .92], [1.275, .05, .37, .455, 1]], 7);
  shell(k, HOOD, () => RED, 15, 64);
  for (const e of [-1, 1]) { for (let i = 0; i < 5; i++) k.box(e * (.366 - i * .002), .50 - i * .036, .36 + i * .012, .010, .018, .20 - i * .012, 0x0d0f11, GLOSS, e * .25); for (let i = 0; i < 4; i++) k.box(e * .17, .905 - i * .020 + .022, .56 + i * .060, .15, .010, .024, 0x0d0f11, GLOSS, e * -.22, .28);
    // Lamps, sunk in the nose
    const L = (r, o, c, t) => sleeve(k, [[e * .150, .668 + o * .35, 1.000 + o, r], [e * .150, .668 + (o + .02) * .35, 1.020 + o, r * .92]], c, t, 18); L(.072, -.06, 0x0d0f11, GLOSS); L(.072, -.02, 0x0d0f11, GLOSS); L(.058, .010, 0xb9c4c9, STEEL); L(.046, .014, 0xe9f0f4, GLOSS); L(.018, .018, 0xfff4d8, NIGHT);
    // Bars you step over, and a mirror on each side
    sleeve(k, [[e * .28, .80, .50, .008], [e * .36, .90, .46, .008], [e * .40, .94, .44, .008]], BLACK, GLOSS, 6, 3); sleeve(k, [[e * .405, .955, .475, .018], [e * .405, .955, .455, .050], [e * .405, .955, .432, .052], [e * .405, .955, .428, .046]], (x, y, z) => z < .4295 ? 0xa9b8c2 : BLACK, GLOSS, 14); }
  sleeve(k, [[-.10, .345, 1.235, .016], [-.20, .36, 1.16, .018], [-.28, .37, 1.04, .018]], BLACK, GLOSS, 8, 3); sleeve(k, [[.10, .345, 1.235, .016], [.20, .36, 1.16, .018], [.28, .37, 1.04, .018]], BLACK, GLOSS, 8, 3); sleeve(k, [[-.10, .345, 1.235, .016], [0, .345, 1.27, .018], [.10, .345, 1.235, .016]], BLACK, GLOSS, 8, 3);
  // Dash: a pod with two dials
  shell(k, loft([[.20, .10, .84, .895, .7], [.28, .17, .85, .945, .6], [.40, .19, .86, .965, .6], [.50, .16, .87, .945, .7], [.56, .08, .88, .92, .8]], 3), () => 0x15181b, GLOSS, 28); for (const e of [-1, 1]) { sleeve(k, [[e * .065, .925, .268, .044], [e * .065, .934, .250, .044], [e * .065, .932, .252, .036]], (x, y, z, f) => f > .9 ? 0x0a0c0e : 0x9aa2a7, GLOSS, 16); k.box(e * .065 + .008, .938, .247, .003, .028, .002, 0xff5a1c, 7, -.7); }
  // Front arms and shocks
  for (const e of [-1, 1]) { k.tube([e * .22, .36, .72], [e * .50, .17, .88], .018, .018, BLACK, STEEL, 8).tube([e * .22, .32, 1.02], [e * .50, .17, .92], .018, .018, BLACK, STEEL, 6); { const P = []; for (let i = 0; i <= 60; i++) { const t = i / 60; P.push([e * (.24 + .23 * t), .56 - .36 * t, .84 + .06 * t, t < .12 || t > .9 ? .017 : .023 + .010 * Math.max(0, Math.sin(t * 9 * 6.283))]); } sleeve(k, P, (x, y, z, f) => f < .12 || f > .9 ? 0x9aa2a7 : RED, STEEL, 10); } k.tube([e * .50, .08, .90], [e * .50, .24, .88], .028, .028, GREY, STEEL, 8); }
  return k.geo();
}
// The screen: smoked and curved, and you can see through it
function screen() {
  const k = new Kit().at(0, 0, 0), p = (u, v) => { const a = u * 1.15, w = .30 - .06 * v, top = v * (1 - .22 * Math.abs(u) ** 3); return [Math.sin(a) * w * 1.08, .90 + .33 * top - .035 * Math.abs(u) ** 2, .36 + .27 * Math.cos(a) - .30 * v - .05 * v * v]; }, N = 14, M = 7, g0 = []; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i / N * 2 - 1, b = (i + 1) / N * 2 - 1, c = j / M, d = (j + 1) / M; k.quad(p(a, c), p(b, c), p(b, d), p(a, d), [.02, .024, .03], 0); }
  // Smooth across the panels
  const nn = (u, v) => { const e = .02, A = V(...p(u + e, v)).sub(V(...p(u - e, v))), B = V(...p(u, v + e)).sub(V(...p(u, v - e))); return A.cross(B).normalize(); }; let q = 0; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i / N * 2 - 1, b = (i + 1) / N * 2 - 1, c = j / M, d = (j + 1) / M; for (const [u, v] of [[a, c], [b, c], [b, d], [a, c], [b, d], [a, d]]) { const m = nn(u, v); k.n[q++] = m.x; k.n[q++] = m.y; k.n[q++] = m.z; } }
  const rim = new Kit().at(0, 0, 0), P = []; for (let i = 0; i <= 12; i++) P.push([...p(-1, i / 12), .007]); for (let i = 1; i <= 24; i++) P.push([...p(i / 12 - 1, 1), .007]); for (let i = 11; i >= 0; i--) P.push([...p(1, i / 12), .007]); sleeve(rim, P, BLACK, GLOSS, 6); return [k.geo(), rim.geo()];
}
function ski() { const k = new Kit().at(0, 0, 0), y = z => z > .42 ? .20 * ((z - .42) / .30) ** 1.7 : z < -.42 ? .03 * (-.42 - z) / .1 : 0; for (let i = 0; i < 22; i++) { const a = -.52 + i * 1.24 / 22, b = a + 1.24 / 22, w = z => .085 * (z > .5 ? Math.sqrt(Math.max(.12, 1 - ((z - .5) / .24) ** 2)) : 1); k.quad([-w(a), y(a) + .03, a], [-w(b), y(b) + .03, b], [w(b), y(b) + .03, b], [w(a), y(a) + .03, a], [.06, .065, .07], GLOSS).quad([-w(a), y(a), a], [w(a), y(a), a], [w(b), y(b), b], [-w(b), y(b), b], [.06, .065, .07], GLOSS); for (const e of [-1, 1]) k.quad([e * w(a), y(a), a], [e * w(b), y(b), b], [e * w(b), y(b) + .045, b], [e * w(a), y(a) + .045, a], [.55, .06, .04], GLOSS); } k.tube([0, .05, .62], [0, .20, .40], .014, .014, RED, GLOSS, 6).tube([0, .20, .40], [0, .05, .22], .014, .014, RED, GLOSS, 6); return k.geo(); }
function bars() { const k = new Kit().at(0, 0, 0); k.tube([0, -.16, .10], [0, .02, 0], .022, .022, BLACK, STEEL, 8); for (const e of [-1, 1]) k.tube([0, .02, 0], [e * .17, .07, -.02], .014, .014, 0x24282c, STEEL, 8).tube([e * .17, .07, -.02], [e * .39, .05, -.07], .014, .014, 0x24282c, STEEL, 8).tube([e * .26, .063, -.043], [e * .40, .049, -.072], .020, .020, 0x0c0d0e, GLOSS, 8); k.box(0, .05, -.01, .15, .05, .06, BLACK, GLOSS); return k.geo(); }

export class Sleds {
  constructor(scene, world) {
    this.w = world; this.paint = { sled: { value: new THREE.Color(0xc4271f) }, cat: { value: new THREE.Color(0xb81f1a) } }; const mat = paintMat(this.paint.sled), geo = [body(), ski(), bars()], [glass, rim] = screen(), pane = propMaterial('float fr=pow(1.-abs(dot(n,view)),3.5); vec3 r=reflect(-view,n); float sh=shade(vW); col=vec3(.010,.012,.015)+skyCol(vec3(r.x,abs(r.y),r.z))*(.08+.8*fr)+uSunCol*pow(max(dot(n,normalize(uSun+view)),0.),160.)*sh*.5;', { defines: { VC: '' }, side: THREE.DoubleSide, transparent: true, depthWrite: false }); pane.fragmentShader = pane.fragmentShader.replace('vec4(haze(col,vW),1.)', 'vec4(haze(col,vW),.42+.5*pow(1.-abs(dot(n,view)),3.5))'); this.y = V(0, 1, 0);
    const make = home => { const g = new THREE.Group(); g.renderOrder = 1; const add = q => { const m = new THREE.Mesh(q, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; }; add(geo[0]); add(rim); { const m = new THREE.Mesh(glass, pane); m.renderOrder = 21; g.add(m); } const skis = [-1, 1].map(e => { const m = add(geo[1]); m.position.set(e * .50, 0, .90); return m; }), bar = add(geo[2]); bar.position.set(0, .98, .22); g.matrixAutoUpdate = false; scene.add(g); return { K: SLED, home, g, skis, bar, N: null, bars: 0 }; }; this.make = make; this.list = SPOTS.map(make);
    for (const home of CATS) { const cat = new Cat(scene, this.paint.cat); this.list.push({ K: CAT, home, g: cat.g, cat, N: null, bars: 0 }); } this.reset();
    // The one parked under the gap jump. It stays put
    { const p = world.parked, h = (f, o) => world.sample(p.x + p.c * f - p.n * o, p.z - p.n * f - p.c * o, A).h, a = h(-2, 1) + h(-2, -1), b = h(2, 1) + h(2, -1), c = h(1.5, 1.6) + h(-1.5, 1.6), d = h(1.5, -1.6) + h(-1.5, -1.6), F = V(p.c, (b - a) / 8, -p.n).normalize(), L = V(-p.n, (c - d) / 6.4, -p.c), N = F.clone().cross(L).normalize(); L.crossVectors(N, F); this.show = new Cat(scene, { value: new THREE.Color(0xd9a21c) }); this.show.g.matrix.makeBasis(L, N, F).setPosition(p.x, (a + b) / 4, p.z); this.show.g.matrixWorldNeedsUpdate = true; }
  }
  reset() { this.list.forEach(s => { [s.x, s.z, s.heading] = s.home; s.y = this.w.sample(s.x, s.z, A).h; s.N = null; s.bars = 0; s.still = false; s.gear = true; }); }
  // One more, kept somewhere of your own
  add(home) { const s = this.make(home); [s.x, s.z, s.heading] = home; s.y = this.w.sample(s.x, s.z, A).h; s.still = false; s.gear = true; this.list.push(s); return s; }
  // How far a point is from the side of a machine, and which way is out
  gap(s, x, z) { const n = Math.sin(s.heading), c = Math.cos(s.heading), dx = x - s.x, dz = z - s.z, f = clamp(dx * n + dz * c, s.K.rear, s.K.front), ex = dx - n * f, ez = dz - c * f, d = Math.hypot(ex, ez); return { d: d - s.K.wide, ux: d > .01 ? ex / d : c, uz: d > .01 ? ez / d : -n }; }
  near(r) { let b = null, d = 6; for (const s of this.list) { if (Math.abs(s.x - r.x) > 14 || Math.abs(s.z - r.z) > 14 || Math.abs(s.y - r.y) > 3) continue; const e = this.gap(s, r.x, r.z).d; if (e < d) { d = e; b = s; } } return b && { s: b, d }; }
  // On if one is in reach and you've nearly stopped; off if you have. You get off the way you got on: on foot or on your board
  toggle(r) {
    if (r.sled) { if (r.speed > 2.5 || r.air) return 'Stop to get off'; this.leave(r); return 'off'; }
    const n = this.near(r); if (!n || r.fall || r.air || r.rail) return null; if (n.d > REACH) return null; if (r.speed > 5) return 'Slow down to get on';
    r.sled = n.s; n.s.still = false; n.s.held = true; r.onFoot = !!r.walk; Object.assign(r, { walk: false, x: n.s.x, z: n.s.z, y: this.w.sample(n.s.x, n.s.z, A).h, vx: 0, vy: 0, vz: 0, heading: n.s.heading, speed: 0, gas: 0, bars: 0, vf: 0, edge: 0, edgeRate: 0, hold: 0, pop: 0, flip: 0, spin: 0, sw: false, aloft: false, packed: 0 }); return 'on';
  }
  park(r) { const s = r.sled; s.x = r.x; s.z = r.z; s.y = this.w.sample(r.x, r.z, A).h; s.heading = r.heading; r.sled = null; r.gas = 0; s.still = false; }
  leave(r) {
    const K = r.sled.K, me = r.sled; this.park(r); const c = Math.cos(r.heading), n = Math.sin(r.heading); let best = null; for (const [o, b] of K.exits) { const x = r.x + c * o + n * b, z = r.z - n * o + c * b; let ok = Math.abs(this.w.sample(x, z, A).h - r.y) < 2.2; this.w.near(x, z, 3, t => { if (Math.hypot(t.x - x, t.z - z) < t.rad + .5 && !t.bld) ok = false; }); if (inBuilding(x, z, .6)) ok = false; for (const s of this.list) if (s !== me && Math.abs(s.x - x) < 9 && this.gap(s, x, z).d < .4) ok = false; if (ok) { best = [x, z]; break; } }
    [r.x, r.z] = best || [r.x + c * K.exits[0][0], r.z - n * K.exits[0][0]]; const g = this.w.sample(r.x, r.z, r.snow); Object.assign(r, { y: g.h, vx: 0, vy: 0, vz: 0, speed: 0, edge: 0, safe: 1, jumpWait: true }); if (r.onFoot) afoot(r); else r.heading = Math.atan2(-g.hx, -g.hz);
  }
  // Every step: thrown off after a crash, and parked machines are solid
  step(r) {
    if (r.sled) { if (r.fall > 0) { this.park(r); r.vy += 1.5; } else for (const s of this.list) { if (s === r.sled || Math.abs(s.x - r.x) > 12 || Math.abs(s.z - r.z) > 12) continue; const K = r.sled.K; for (const f of [K.rear, 0, K.front]) { const q = this.gap(s, r.x + Math.sin(r.heading) * f, r.z + Math.cos(r.heading) * f), m = K.wide - q.d; if (m <= 0) continue; const into = -(r.vx * q.ux + r.vz * q.uz); r.x += q.ux * m; r.z += q.uz * m; if (into > 0) { r.vx += q.ux * into * 1.2; r.vz += q.uz * into * 1.2; if (r.vf) r.vf *= .9; if (into > SLED.throwAt && !K.cat && !r.safe) crash(r, 'over'); } } } return; }
    if (r.fall || r.safe > 0 && !r.walk) return;
    for (const s of this.list) { if (Math.abs(r.x - s.x) > 7 || Math.abs(r.z - s.z) > 7 || r.y > s.y + s.K.tall) continue; const q = this.gap(s, r.x, r.z), m = (r.walk ? .25 : s.K.cat ? .2 : 0) - q.d; if (m <= 0) continue; const into = -(r.vx * q.ux + r.vz * q.uz); r.x += q.ux * m; r.z += q.uz * m; if (into > 0 && !r.walk) { r.vx += q.ux * into * 1.2; r.vz += q.uz * into * 1.2; if (into > 6) crash(r, 'over'); } }
  }
  // Sit it on the snow by where the front and the back of it touch
  update(r, p, dt, time = 0) {
    for (const s of this.list) { const on = r.sled === s, K = s.K; if (on) { s.x = r.x; s.z = r.z; s.y = r.y; s.heading = r.heading; } if (s.cat && (on || s.cat.low > 0 || s.cat.lampOn.visible)) { s.cat.update(s, on, r, dt, time); s.low = s.cat.low; } if (!on && s.still) continue; const x = on ? p.x : s.x, z = on ? p.z : s.z, h = s.heading, n = Math.sin(h), c = Math.cos(h), H = (f, o) => this.w.sample(x + n * f + c * o, z + c * f - n * o, B).h, a = H(K.f, 0), b = H(-K.b, 0), l = H(0, K.o), q = H(0, -K.o), mid = H(0, 0), air = on && r.air && !K.cat;
      const F = V(n, air ? clamp((r.vy || 0) / Math.max(8, r.speed), -.5, .5) : clamp((a - b) / (K.f + K.b), -1.3, 1.3), c).normalize(), L = V(c, air ? 0 : clamp((l - q) / (2 * K.o), -1, 1), -n).normalize(), N = V().crossVectors(F, L).normalize(); if (on && !K.cat) N.addScaledVector(L, (r.bars || 0) * .10 * smooth(4, 14, r.speed)).normalize();
      s.N ??= N.clone(); s.N.lerp(N, on ? 1 - Math.exp(-dt * (K.cat ? 5 : 13)) : 1).normalize(); F.addScaledVector(s.N, -F.dot(s.N)).normalize(); L.crossVectors(s.N, F);
      const over = air ? 0 : Math.max(0, (a * K.b + b * K.f) / (K.f + K.b) - mid) * .9; s.over = K.cat && on ? (s.over ?? over) + (over - (s.over ?? over)) * (1 - Math.exp(-dt * 6)) : over; s.o = V(x, (on ? p.y : mid) + s.over, z); s.F = F; s.L = L; s.g.matrix.makeBasis(L, s.N, F).setPosition(s.o); s.g.matrixWorldNeedsUpdate = true;
      s.bars += ((on ? r.bars || 0 : 0) - s.bars) * Math.min(1, dt * 12); if (!s.cat) { for (const k of s.skis) k.rotation.y = -s.bars * .42; s.bar.rotation.y = -s.bars * .45; } if (!on && !(s.cat?.low > 0)) s.still = true; }
  }
}
