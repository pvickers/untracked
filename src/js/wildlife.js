// The animals: ibex on the rocks, a fox that crosses in front of you now and then, and birds that burst out of the trees.
// They get out of your way, you can't hit them, and nothing on the map says where they are.
import * as THREE from 'three';
import { clamp, smooth, rng, pisteDist, START_Z, END_Z } from './mountain.js';
import { secretClear } from './secrets.js';
import { inBuilding } from './layout.js';
import { parkAt } from './park.js';
import { wrap } from './physics.js';
import { loft, sleeve, furry, FUR as COAT } from './nature.js';
const PLAIN = 0, HARD = 7, GLOSS = 9, TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sin = Math.sin, cos = Math.cos, hyp = Math.hypot;

// Legs swing from the hip, heads drop to graze, wings beat: all in the vertex shader, one draw for each kind of animal
const DEFORM = `vLo=loc; if(limb.w>1.5){ float b=sin(iA.x),k=abs(p.x); p.y+=b*k*.85-abs(b)*.02; p.x*=1.-.28*b*b; }
 else if(limb.w>0.){ float a=sin(iA.x+limb.z)*iA.y*limb.w,d=p.z-limb.y,h=p.y-limb.x,lift=max(0.,cos(iA.x+limb.z))*iA.y*.16*clamp(-h*2.,0.,1.); p.y=limb.x+h*cos(a)-d*sin(a)+lift; p.z=limb.y+h*sin(a)+d*cos(a); }
 else if(limb.w<0.){ float a=iA.z,d=p.z-limb.y,h=p.y-limb.x; p.y=limb.x+h*cos(a)-d*sin(a); p.z=limb.y+h*sin(a)+d*cos(a); }`;
class Herd {
  constructor(scene, build, kitMat, cap, shadow) {
    const { k, limb } = build(), g = k.geo(); g.setAttribute('limb', new THREE.Float32BufferAttribute(limb, 4)); this.a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.a);
    const m = this.m = new THREE.InstancedMesh(g, kitMat({ vhead: 'attribute vec3 loc; attribute vec4 limb,iA; varying vec3 vLo;', deform: DEFORM }), cap); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.count = 0; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); this.n = 0; this.cap = cap;
    this.M = new THREE.Matrix4(); this.X = V(); this.Y = V(); this.Z = V();
  }
  // Stand it at a point, facing (fx, fy, fz)
  add(x, y, z, fx, fy, fz, s, phase, go, head, roll = 0) { if (this.n >= this.cap) return; const { X, Y, Z, M } = this; Z.set(fx, fy, fz).normalize(); X.set(Z.z, 0, -Z.x).normalize(); Y.crossVectors(Z, X); if (roll) { X.applyAxisAngle(Z, roll); Y.applyAxisAngle(Z, roll); } M.makeBasis(X.multiplyScalar(s), Y.multiplyScalar(s), Z.multiplyScalar(s)).setPosition(x, y, z); this.m.setMatrixAt(this.n, M); this.a.setXYZW(this.n++, phase, go, head, 0); }
  end() { const { m } = this; m.count = this.n; m.visible = this.n > 0; if (this.n) { m.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true; } this.n = 0; }
}
// Notes which vertices belong to which moving part
const parts = Kit => { const k = new Kit().at(0, 0, 0), limb = []; return { k, limb, part(y, z, phase, amount, f) { f(k); while (limb.length < k.p.length / 3 * 4) limb.push(y, z, phase, amount); return this; } }; };
const legs = (o, list, paint) => { for (const [x, y, z, ph, r] of list) o.part(y, z, ph, 1, k => paint(k, x, y, z, r)); };

const eye = (k, x, y, z, r) => { const e = Math.sign(x); sleeve(k, [[x - e * r * .6, y, z, r], [x, y, z, r * .92], [x + e * r * .5, y, z, r * .55], [x + e * r * .62, y, z, r * .1]], 0x120d0a, GLOSS, 10); };
const ibex = (Kit, shell) => () => {
  const o = parts(Kit), FUR = 0xa28463, DARK = 0x453225, PALE = 0xb9a183, HORN = 0x4a3f33, HOOF = 0x1d1713, coat = (x, y, z) => y < .53 ? PALE : y > .875 && Math.abs(x) < .06 ? 0x4f3a28 : y > .84 || z > .40 && y > .7 ? 0x735941 : y < .60 ? 0x5c4531 : FUR;
  o.part(0, 0, 0, 0, k => { const n = k.p.length / 3; shell(k, loft([[-.60, .03, .72, .80, .95], [-.55, .11, .62, .855, .9], [-.44, .165, .54, .885, .88], [-.30, .195, .50, .895, .88], [-.10, .20, .47, .90, .88], [.10, .195, .45, .915, .88], [.28, .195, .43, .945, .88], [.40, .165, .47, .95, .9], [.50, .11, .56, .92, .92], [.57, .04, .66, .86, 1]], 3), coat, COAT, 24);
    for (const e of [-1, 1]) { sleeve(k, [[e * .07, .82, -.40, .03], [e * .105, .76, -.40, .105], [e * .125, .66, -.38, .115], [e * .125, .56, -.36, .085], [e * .12, .50, -.35, .04]], FUR, COAT, 14, 2); sleeve(k, [[e * .08, .84, .34, .03], [e * .11, .76, .35, .085], [e * .12, .66, .34, .090], [e * .115, .56, .32, .065], [e * .11, .50, .32, .03]], FUR, COAT, 14, 2); }
    sleeve(k, [[0, .83, -.54, .035], [0, .80, -.62, .034], [0, .73, -.67, .024], [0, .68, -.675, .008]], DARK, COAT, 8); furry(k, n, (x, y, z) => .022 + .020 * smooth(.62, .48, y) + .022 * smooth(.30, .46, z)); });
  o.part(.86, .42, 0, -1, k => { let n = k.p.length / 3;
    sleeve(k, [[0, .74, .34, .15], [0, .86, .44, .145], [0, .98, .52, .115], [0, 1.09, .585, .088], [0, 1.15, .62, .070]], (x, y, z) => z - .42 > (y - .74) * .62 ? 0x5c4531 : FUR, COAT, 16, 3); furry(k, n, (x, y, z) => .030 + .018 * smooth(1.0, .8, y)); n = k.p.length / 3;
    shell(k, loft([[.50, .03, 1.09, 1.16, .95], [.54, .060, 1.045, 1.20, .92], [.60, .076, 1.02, 1.215, .9], [.67, .070, 1.005, 1.185, .9], [.74, .052, .995, 1.135, .9], [.80, .042, .985, 1.10, .9], [.845, .037, .985, 1.075, .92], [.87, .020, 1.00, 1.055, .95]], 3), (x, y, z) => z > .845 && y > 1.03 ? 0x1a1310 : z > .79 ? 0x5a4636 : Math.abs(x) < .025 && y > 1.12 ? DARK : FUR, COAT, 20); furry(k, n, (x, y, z) => .012 * smooth(.86, .72, z) + .003); n = k.p.length / 3;
    sleeve(k, [[0, 1.00, .74, .026], [0, .95, .745, .030], [0, .89, .735, .020], [0, .84, .72, .004]], DARK, COAT, 8, 2); furry(k, n, .020);
    for (const e of [-1, 1]) { eye(k, e * .066, 1.135, .665, .015); sleeve(k, [[e * .070, 1.157, .645, .010], [e * .076, 1.156, .668, .012], [e * .070, 1.150, .69, .008]], 0x5c4531, COAT, 6); k.box(e * .016, 1.042, .868, .010, .012, .008, 0x080605, HARD);
      n = k.p.length / 3; sleeve(k, [[e * .058, 1.16, .565, .016], [e * .095, 1.175, .555, .026], [e * .135, 1.18, .54, .022], [e * .172, 1.172, .525, .004]], (x, y, z, f) => f > .8 ? DARK : 0x7d6147, COAT, 8, 2); furry(k, n, .008);
      // Ridged horns, sweeping up and back
      const H = 46, P = []; for (let i = 0; i <= H; i++) { const t = i / H, rg = Math.max(0, Math.sin(t * 13 * TAU)) ** 2 * (t < .86 ? 1 : 0); P.push([e * (.034 + .105 * t), 1.185 + .35 * sin(t * 2.15), .60 - .10 * t - .44 * t * t, (.043 * (1 - t) ** .75 + .004) * (1 + .20 * rg)]); } sleeve(k, P, (x, y, z, f) => Math.sin(f * 13 * TAU) > .3 && f < .86 ? 0x6a5c4a : HORN, HARD, 10); } });
  legs(o, [[.11, .62, .32, 0, 0], [-.11, .62, .32, Math.PI, 0], [.12, .62, -.36, Math.PI * .9, 1], [-.12, .62, -.36, Math.PI * 1.9, 1]], (k, x, y, z, back) => { const n = k.p.length / 3, kn = back ? .07 : -.02; sleeve(k, [[x, y + .06, z, back ? .080 : .066], [x, .50, z + (back ? .02 : 0), back ? .068 : .052], [x, .40, z - kn * .6, .041], [x, .335, z - kn, .036]], FUR, COAT, 10, 3); furry(k, n, .012);
    sleeve(k, [[x, .35, z - kn, .035], [x, .31, z - kn, .038], [x, .26, z - kn * .8, .026], [x, .14, z - kn * .3, .022], [x, .075, z, .029], [x, .045, z + .01, .026]], (q, v) => v > .30 ? 0x5c4531 : DARK, COAT, 10, 3); for (const e of [-1, 1]) sleeve(k, [[x + e * .014, .055, z + .008, .017], [x + e * .016, .02, z + .020, .021], [x + e * .017, -.02, z + .030, .024]], HOOF, HARD, 8); });
  return o;
};
const fox = (Kit, shell) => () => {
  const o = parts(Kit), RED = 0xc05a1e, WHITE = 0xeee6da, BLACK = 0x1c1512, coat = (x, y) => y < .262 ? WHITE : y > .385 ? 0xa84a17 : RED, coated = (k, len, f) => { const n = k.p.length / 3; f(); furry(k, n, len); };
  o.part(0, 0, 0, 0, k => coated(k, .020, () => { shell(k, loft([[-.33, .03, .30, .37, .9], [-.27, .075, .25, .40, .9], [-.08, .085, .235, .405, .9], [.14, .085, .22, .41, .9], [.24, .06, .26, .41, .9], [.29, .03, .30, .39, .9]], 4), coat, COAT, 20); for (const e of [-1, 1]) sleeve(k, [[e * .05, .36, -.22, .03], [e * .058, .32, -.22, .055], [e * .058, .25, -.22, .042], [e * .055, .21, -.22, .02]], RED, COAT, 10, 2); }));
  // The brush: long, thick and white at the tip. It sways as it trots
  o.part(.36, -.30, .8, .35, k => coated(k, .034, () => shell(k, loft([[-.76, .008, .245, .262, 1], [-.70, .045, .21, .30, 1], [-.58, .062, .225, .35, 1], [-.44, .052, .275, .38, 1], [-.30, .025, .32, .375, 1]], 4), (x, y, z) => z < -.62 ? WHITE : z > -.5 && y > .36 ? 0x8a3a12 : RED, COAT, 16)));
  o.part(.38, .22, 0, -1, k => { coated(k, .024, () => sleeve(k, [[0, .32, .18, .070], [0, .39, .25, .072], [0, .455, .315, .056]], (x, y, z) => z > .20 + (y - .32) * .95 ? WHITE : RED, COAT, 14, 3));
    coated(k, .008, () => shell(k, loft([[.265, .035, .42, .50, .9], [.30, .060, .402, .522, .9], [.34, .064, .400, .522, .9], [.38, .050, .402, .505, .9], [.42, .027, .405, .466, .9], [.46, .018, .408, .448, .9], [.49, .012, .412, .44, .9]], 3), (x, y, z) => y < .432 || Math.abs(x) > .035 && z > .34 && y < .455 ? WHITE : RED, COAT, 18)); sleeve(k, [[0, .434, .482, .010], [0, .435, .492, .011], [0, .434, .500, .004]], BLACK, GLOSS, 8);
    for (const e of [-1, 1]) { coated(k, .005, () => sleeve(k, [[e * .040, .505, .312, .030], [e * .046, .545, .308, .024], [e * .051, .585, .302, .012], [e * .053, .612, .299, .002]], (x, y) => y > .575 ? BLACK : RED, COAT, 8, 2)); eye(k, e * .043, .474, .388, .0085); } });
  legs(o, [[.05, .28, .19, 0, 0], [-.05, .28, .19, Math.PI, 0], [.055, .29, -.22, Math.PI, 1], [-.055, .29, -.22, 0, 1]], (k, x, y, z, back) => { const b = back ? .03 : 0; coated(k, .007, () => sleeve(k, [[x, y + .03, z, back ? .042 : .034], [x, .22, z - b * .4, .026], [x, .15, z - b, .018], [x, .08, z - b * .4, .014], [x, .028, z, .016]], (q, v) => v < .17 ? BLACK : RED, COAT, 8, 2)); sleeve(k, [[x, .018, z - .012, .012], [x, .016, z + .012, .019], [x, .013, z + .036, .013], [x, .010, z + .046, .004]], BLACK, COAT, 8); });
  return o;
};
const chough = (Kit, shell) => () => {
  const o = parts(Kit), B = 0x15171c; o.part(0, 0, 0, 0, k => { shell(k, [[-.30, .05, -.008, .008, .7], [-.14, .035, -.02, .025, .9], [0, .05, -.045, .045, .9], [.10, .04, -.03, .045, .9], [.16, .018, -.01, .03, .9]], () => B, PLAIN); k.tube([0, .008, .15], [0, -.002, .20], .010, .002, 0xe3b233, PLAIN, 5); });
  o.part(0, 0, 0, 2, k => { const c = new THREE.Color(B), q = [c.r, c.g, c.b]; for (const e of [-1, 1]) k.quad([e * .03, .01, .09], [e * .24, .01, .11], [e * .23, .01, -.07], [e * .03, .01, -.08], q, PLAIN).quad([e * .24, .01, .11], [e * .43, .01, .03], [e * .41, .01, -.04], [e * .23, .01, -.07], q, PLAIN); }); return o;
};

// A shelf of snow right beside some rock, near a run but not on it, spread down the mountain
export function haunts(world) {
  const R = rng(4417), q = {}, out = [], ok = (gap, stone) => { for (let i = 0; i < 16000 && out.length < 9; i++) {
    const x = (R() * 2 - 1) * 520, z = START_Z + 160 + R() * (END_Z - START_Z - 700), d = pisteDist(x, z); if (d < 32 || d > 190 || out.some(o => Math.abs(o.z - z) < gap)) continue; const s = world.sample(x, z, q); if (hyp(s.hx, s.hz) > .95 || secretClear(x, z) || parkAt(x, z, 20) || inBuilding(x, z, 12)) continue;
    let n = 0; for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, r = k % 2 ? 7 : 13; if ((world.sample(x + sin(a) * r, z + cos(a) * r, q).rock || 0) > .3) n++; } if (n >= stone) out.push({ x, z, n }); } };
  ok(330, 4); ok(260, 2); return out;
}

export class Wildlife {
  constructor(scene, world, Kit, shell, kitMat) {
    this.w = world; this.q = {}; this.goats = new Herd(scene, ibex(Kit, shell), kitMat, 24, true); this.foxes = new Herd(scene, fox(Kit, shell), kitMat, 1, true); this.birds = new Herd(scene, chough(Kit, shell), kitMat, 18, false); this.herds = haunts(world).map(h => ({ ...h, list: [] })); this.reset();
  }
  reset() {
    const R = rng(88); this.herds.forEach((h, j) => { h.list = Array.from({ length: 3 + (j * 7 % 3) }, (_, i) => { const a = R() * TAU, d = i ? 3 + 6 * R() : 0, x = h.x + sin(a) * d, z = h.z + cos(a) * d; return { x, z, hx: x, hz: z, y: this.h(x, z), heading: R() * TAU, v: 0, ph: R() * TAU, head: 0, t: 2 + R() * 6, mode: 'graze', s: i === 0 ? 1.08 : .78 + .22 * R(), up: 0, vy: 0 }; }); });
    this.fox = null; this.foxT = 25 + 25 * Math.random(); this.flock = null; this.birdT = 12 + 10 * Math.random();
  }
  h(x, z) { return this.w.sample(x, z, this.q).h; }
  clearOf(a, m) { this.w.near(a.x, a.z, 3, o => { const dx = a.x - o.x, dz = a.z - o.z, d = hyp(dx, dz), k = o.rad + m; if (d < k && d > .001) { a.x = o.x + dx / d * k; a.z = o.z + dz / d * k; } }); }
  // `out`: you're riding, with nothing else going on that it would get in the way of
  update(dt, pl, fx, out) {
    if (dt > 0) { this.graze(dt, pl, fx); this.cross(dt, pl, fx, out); this.burst(dt, pl, fx, out); } else { this.graze(0, pl, fx); if (this.fox) this.drawFox(); if (this.flock) this.drawBirds(); }
    this.goats.end(); this.foxes.end(); this.birds.end();
  }
  graze(dt, pl, fx) {
    for (const h of this.herds) {
      const D = hyp(h.x - pl.x, h.z - pl.z); if (D > 420) { if (h.moved) { h.moved = false; for (const g of h.list) { g.x = g.hx; g.z = g.hz; g.y = this.h(g.x, g.z); g.mode = 'graze'; g.v = 0; } } continue; }
      for (const g of h.list) {
        const dx = g.x - pl.x, dz = g.z - pl.z, d = hyp(dx, dz), near = d < 30 && (pl.speed > 1.5 || d < 9), s = this.w.sample(g.x, g.z, this.q), hx = s.hx, hz = s.hz; g.t -= dt; let want = 0, turn = 0, head = g.mode === 'graze' ? .95 : 0;
        if (near && g.mode !== 'run') { g.mode = 'run'; g.t = 2.5 + 1.5 * Math.random(); h.moved = true; g.side = Math.random() - .5; }
        if (g.mode === 'run') {
          // Away from you and uphill, in bounds, and never out onto the run
          const up = hyp(hx, hz) || 1; let ax = dx / d + .75 * hx / up + g.side * dz / d, az = dz / d + .75 * hz / up - g.side * dx / d; const l = hyp(ax, az) || 1; ax /= l; az /= l; const nx = g.x + ax * 7, nz = g.z + az * 7; if (pisteDist(nx, nz) < 24 && pisteDist(nx, nz) < pisteDist(g.x, g.z)) { const e = .7; ax = -ax * e; } want = Math.atan2(ax, az); turn = 6; g.v += (6.8 - g.v) * Math.min(1, dt * 2.6); head = -.12; if (g.t < 0 && d > 45) { g.mode = 'look'; g.t = 3 + 3 * Math.random(); }
        } else if (d < 75) { g.mode = 'look'; g.t = Math.max(g.t, 1.5); want = Math.atan2(-dx, -dz); turn = 1.3; g.v *= Math.exp(-5 * dt); }
        else if (g.mode === 'step') { want = Math.atan2(g.tx - g.x, g.tz - g.z); turn = 1.6; g.v += (.75 - g.v) * Math.min(1, dt * 2); if (hyp(g.tx - g.x, g.tz - g.z) < .6 || g.t < 0) { g.mode = 'graze'; g.t = 4 + 9 * Math.random(); } }
        else { g.v *= Math.exp(-4 * dt); if (g.t < 0) { const r = Math.random(); if (r < .45) { const a = Math.random() * TAU; g.tx = g.x + sin(a) * 3; g.tz = g.z + cos(a) * 3; if (hyp(g.tx - h.x, g.tz - h.z) > 14 || this.w.sample(g.tx, g.tz, this.q).groom > .1) { g.tx = h.x; g.tz = h.z; } g.mode = 'step'; g.t = 7; } else { g.mode = r < .72 ? 'look' : 'graze'; g.t = 3 + 6 * Math.random(); } } }
        if (turn) g.heading = wrap(g.heading + clamp(wrap(want - g.heading), -turn * dt, turn * dt)); g.head += (head - g.head) * (1 - Math.exp(-dt * 3.5));
        if (g.v > .05) { g.x = clamp(g.x + sin(g.heading) * g.v * dt, -770, 770); g.z += cos(g.heading) * g.v * dt; this.clearOf(g, .35); } else g.v = 0;
        const run = smooth(2, 5, g.v), was = g.ph; g.ph += g.v * dt / (.30 + .11 * g.v) * 2.3; const ground = this.h(g.x, g.z); g.y = dt ? g.y + (ground - g.y) * Math.min(1, dt * 14) : ground; if (Math.floor(g.ph / TAU) !== Math.floor(was / TAU)) { if (g.v > 2 && d < 90) { for (let i = 0; i < 5; i++) fx.spray.puff(g.x + (Math.random() - .5) * .5, g.y + .05, g.z + (Math.random() - .5) * .5, (Math.random() - .5) * 2, .8 + Math.random() * 1.4, (Math.random() - .5) * 2, .10 + .14 * Math.random(), .4 + .4 * Math.random(), .4); } if (d < 60 && this.w.sample(g.x, g.z, this.q).rock < .3) fx.tracks.print(g.x, g.z, g.heading, .7, .6); }
        const n = sin(g.heading), c = cos(g.heading), e = this.w.sample(g.x, g.z, this.q), pitch = (e.hx * n + e.hz * c) * .75; this.goats.add(g.x, g.y - .05 + run * .26 * Math.abs(sin(g.ph * .5)), g.z, n, pitch + run * .16 * sin(g.ph), c, g.s, g.ph, Math.min(.62, g.v * .30), g.head - (g.mode === 'graze' ? -.30 : .10));
      }
    }
  }
  // Out of the trees on one side, over in front of you, and into the trees on the other. If you're coming too fast it thinks again
  cross(dt, pl, fx, out) {
    const f = this.fox, sp = hyp(pl.vx, pl.vz);
    if (!f) {
      if (!out || sp < 5 || pl.air || pl.z > END_Z - 350 || pl.z < START_Z + 250) return; if ((this.foxT -= dt) > 0) return; this.foxT = 1.5; const n = pl.vx / sp, c = pl.vz / sp, D = clamp(sp * 7.2, 70, 140), s = Math.random() < .5 ? -1 : 1, mx = pl.x + n * D, mz = pl.z + c * D, x = mx + c * s * 21, z = mz - n * s * 21, X = mx - c * s * 36, Z = mz + n * s * 36;
      for (const [a, b] of [[x, z], [mx, mz], [X, Z]]) { const g = this.w.sample(a, b, this.q); if (Math.abs(a) > 700 || hyp(g.hx, g.hz) > .85 || (g.rock || 0) > .4 || inBuilding(a, b, 4) || parkAt(a, b, 5)) return; }
      this.fox = { x, z, y: this.h(x, z), ax: x, az: z, bx: X, bz: Z, heading: Math.atan2(X - x, Z - z), v: 3.6, ph: 0, step: 0, t: 0, dash: 0, head: 0 }; return;
    }
    f.t += dt; const dx = pl.x - f.x, dz = pl.z - f.z, d = hyp(dx, dz), side = sp > 1 ? (dz * pl.vx - dx * pl.vz) / sp : 0;
    if (!f.dash && d < 13 + sp * .8) { f.dash = 1; f.back = side * (sin(f.heading) * pl.vz - cos(f.heading) * pl.vx) < 0 && Math.abs(side) > 6; }
    // `side` is how far it is from the line you're on. Not over it yet, and it turns back
    const [tx, tz] = f.back ? [f.ax, f.az] : [f.bx, f.bz], l = hyp(tx - f.x, tz - f.z); let want = Math.atan2(tx - f.x, tz - f.z); if (f.dash && sp > 1 && d < 34 && Math.abs(side) < 9) { const e = Math.abs(side) > 1.5 ? Math.sign(side) : f.back ? -1 : 1, m = Math.abs(side) > 1.5 ? e : Math.sign(sin(f.heading) * pl.vz - cos(f.heading) * pl.vx) || e; want = Math.atan2(pl.vz * m, -pl.vx * m); } if (l < 4) { const e = f.heading; f.ax += sin(e) * 25; f.az += cos(e) * 25; f.bx += sin(e) * 25; f.bz += cos(e) * 25; want = e; }
    f.heading = wrap(f.heading + clamp(wrap(want - f.heading), -(f.dash ? 9 : 2.5) * dt, (f.dash ? 9 : 2.5) * dt)); f.v += ((f.dash ? 11.5 : 4.8) - f.v) * Math.min(1, dt * (f.dash ? 4.5 : 2)); f.x += sin(f.heading) * f.v * dt; f.z += cos(f.heading) * f.v * dt; this.clearOf(f, .25);
    f.ph += f.v * dt / (.10 + .055 * f.v) * 1.9; f.step += f.v * dt; const g = this.w.sample(f.x, f.z, this.q); f.y += (g.h - f.y) * Math.min(1, dt * 20); f.head += ((f.dash ? -.25 : clamp(.25 * sin(f.t * .9), 0, .25)) - f.head) * Math.min(1, dt * 5); if (f.step > .55) { f.step = 0; if (d < 80) { fx.tracks.print(f.x, f.z, f.heading, .25 + .3 * (g.powder || 0), .34); if (f.v > 7) for (let i = 0; i < 3; i++) fx.spray.puff(f.x, f.y + .04, f.z, (Math.random() - .5) * 2, .6 + Math.random(), (Math.random() - .5) * 2, .06 + .10 * Math.random(), .3 + .3 * Math.random(), .45); } }
    if (d > 165 || f.t > 4 && d > 45 && dx * pl.vx + dz * pl.vz > 0 && l > 3 && d > 60 || f.t > 40) { this.fox = null; this.foxT = 80 + 110 * Math.random(); return; } this.drawFox();
  }
  drawFox() { const f = this.fox, n = sin(f.heading), c = cos(f.heading), g = this.w.sample(f.x, f.z, this.q), run = smooth(5, 10, f.v); this.foxes.add(f.x, f.y - .02 + run * .12 * Math.abs(sin(f.ph * .5)), f.z, n, (g.hx * n + g.hz * c) * .85 + run * .15 * sin(f.ph), c, 1.12, f.ph, clamp(.32 + f.v * .055, 0, .85), f.head); }
  // Choughs roosting in a tree up ahead
  burst(dt, pl, fx, out) {
    const F = this.flock, sp = hyp(pl.vx, pl.vz);
    if (!F) {
      if (!out || sp < 6 || pl.air) return; if ((this.birdT -= dt) > 0) return; this.birdT = .25; const n = pl.vx / sp, c = pl.vz / sp, D = 12 + sp * .75; let T = null, bd = 1e9; this.w.near(pl.x + n * D, pl.z + c * D, 24, o => { if (o.rad !== .38 || o.bld || o.s < .7) return; const dx = o.x - pl.x, dz = o.z - pl.z, side = Math.abs(dx * c - dz * n), a = Math.abs(side - 8); if (side > 2 && a < bd) { bd = a; T = o; } }); if (!T) return;
      const N = 10 + Math.floor(Math.random() * 7), side = Math.sign((T.x - pl.x) * c - (T.z - pl.z) * n) || 1, ax = n * .75 - c * side * .55, az = c * .75 + n * side * .55, al = hyp(ax, az), top = T.y + 7.5 * T.s; this.flock = { t: 0, ax: ax / al, az: az / al, list: Array.from({ length: N }, () => { const a = Math.random() * TAU, r = .5 + Math.random() * 1.1, up = Math.random(); return { x: T.x + sin(a) * r, y: top - 3.5 * T.s * up, z: T.z + cos(a) * r, vx: sin(a) * 3.2, vy: 1.5 + 2 * Math.random(), vz: cos(a) * 3.2, wait: Math.random() * .55, ph: Math.random() * TAU, beat: 27 + 8 * Math.random(), ox: (Math.random() - .5) * 5, oy: (Math.random() - .5) * 2.4, oz: (Math.random() - .5) * 5, s: 1.35 + .3 * Math.random() }; }) };
      const R = Math.random; for (let i = 0; i < 26; i++) fx.spray.puff(T.x + (R() - .5) * 2.2, top - 4 * T.s * R(), T.z + (R() - .5) * 2.2, (R() - .5) * 1.6, -.3 - .8 * R(), (R() - .5) * 1.6, .16 + .3 * R(), .9 + 1.1 * R(), .4); fx.flutter?.(hyp(T.x - pl.x, T.z - pl.z)); return;
    }
    F.t += dt; let far = 0; for (const b of F.list) { if (F.t < b.wait) continue; const T = F.t - b.wait, cr = 11 + b.ox * .5, k = Math.min(1, dt * 1.5); b.vx += (F.ax * cr + b.ox * .6 * sin(F.t * .9 + b.ph) - b.vx) * k; b.vz += (F.az * cr + b.oz * .6 * sin(F.t * .7 + b.ph) - b.vz) * k; b.vy += ((T < 2 ? 4.6 : 1.4) + b.oy * .5 * sin(F.t * 1.3 + b.ph) - b.vy) * Math.min(1, dt * 2.4); b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const lo = this.h(b.x, b.z) + 3; if (b.y < lo && T > 1) b.y += (lo - b.y) * Math.min(1, dt * 2); const glide = T > 2.4 ? smooth(.2, .7, sin(F.t * 1.1 + b.ph * 3)) : 0; b.ph += b.beat * (1 - .93 * glide) * dt; far = Math.max(far, hyp(b.x - pl.x, b.z - pl.z)); }
    if (F.t > 13 || F.t > 4 && far > 260) { this.flock = null; this.birdT = 28 + 45 * Math.random(); return; } this.drawBirds();
  }
  drawBirds() { const F = this.flock, end = 1 - smooth(11, 13, F.t); for (const b of F.list) if (F.t >= b.wait) this.birds.add(b.x, b.y, b.z, b.vx, b.vy * .5, b.vz, b.s * end + .001, b.ph, 0, 0, clamp((b.vx * F.az - b.vz * F.ax) * .05, -.6, .6)); }
}
