// The sasquatch: lives off the side of the runs, leaves big footprints, bolts when you get close, and goes down if you hit it hard enough.
import * as THREE from 'three';
import { PISTES, TOP_Z, clamp, smooth, pisteDist, rng, inGully } from './mountain.js';
import { parkAt, wildAt } from './park.js';
import { cleared } from './layout.js';
import { propMaterial } from './scene.js';
import { DEN, SEAT, FIRE, THINGS, toDen, fromDen, inDen, denAt, denFloor, denNear, denSees, denWay, hollow } from './den.js';
import { mesh0, cap, ell, smin, smax } from './body.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), UP = V(0, 1, 0), AX = V(1, 0, 0), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// When it has a score to settle: how much faster than you it comes, its top speed, how long it keeps it up, and how close counts as caught
const HUNT = { gain: 3.6, top: 16.5, slowest: 7, lasts: 24, reach: 1.7, night: .75, day: .3 };
export const WILDMAN = { walk: 1.15, run: 4.2, tired: 2, breath: 3.5, sees: 45, bolts: 22, tall: 2.5, board: 3, sled: 2.5, cat: .8, mid: 1.25 };

// --- Body, standing with the arms a little out. x is its left, z is forward
const J = { pelvis: [0, 1.16, 0], chest: [0, 1.42, 0], head: [0, 2.06, .06], sho: [.36, 1.90, -.01], elbow: [.60, 1.42, -.01], wrist: [.76, .98, .05], hand: [.82, .80, .09], hip: [.16, 1.10, 0], knee: [.20, .60, .05], ankle: [.21, .13, -.03] };
const HEAD = [0, 2.22, .10];
function bodyField(x, y, z) {
  const a = Math.abs(x); let d = ell(x, y - 1.14, z + .01, .27, .22, .23);
  d = smin(d, ell(x, y - 1.36, z - .02, .30, .32, .26), .16); d = smin(d, ell(x, y - 1.72, z + .01, .37, .32, .27), .18); d = smin(d, ell(a - .16, y - 1.76, z - .15, .17, .13, .11), .10);
  d = smin(d, cap(a, y, z, [.05, 2.10, .0], [.34, 1.92, -.02], .13, .145), .14); d = smin(d, cap(a, y, z, J.sho, J.elbow, .140, .098), .08); d = smin(d, cap(a, y, z, J.elbow, J.wrist, .108, .064), .05);
  d = smin(d, cap(a, y, z, J.hip, J.knee, .185, .125), .10); d = smin(d, cap(a, y, z, J.knee, J.ankle, .122, .078), .06); d = smin(d, cap(a, y, z, [.205, .42, -.03], [.21, .30, -.03], .10, .08), .06);
  d = smin(d, cap(a, y, z, [.205, .075, -.09], [.235, .055, .20], .075, .062), .05); for (let i = 0; i < 4; i++) d = smin(d, cap(a, y, z, [.185 + i * .032, .045, .20], [.180 + i * .038, .035, .285 - i * .014], .026, .022), .012);
  d = smin(d, ell(a - .80, y - .885, z - .07, .050, .085, .062), .04); for (let i = 0; i < 4; i++) d = smin(d, cap(a, y, z, [.815, .83, .035 + i * .028], [.812, .715 + Math.abs(i - 1.4) * .012, .055 + i * .031], .0185, .015), .010); d = smin(d, cap(a, y, z, [.775, .90, .11], [.745, .81, .165], .020, .017), .015);
  return smin(d, cap(x, y, z, [0, 1.98, .02], [0, 2.12, .07], .14, .12), .10);
}
const eye = (a, y, z) => Math.hypot(a - .046, y - .022, z - .121) - .0165;
function headField(x, y0, z0) {
  const y = y0 - HEAD[1], z = z0 - HEAD[2], a = Math.abs(x); let d = ell(x, y - .045, z + .005, .118, .150, .145); d = smin(d, ell(x, y - .155, z + .035, .035, .06, .10), .08);
  d = smin(d, cap(a, y, z, [0, .056, .146], [.075, .044, .118], .027, .026), .028); d = smin(d, ell(a - .070, y + .025, z - .095, .040, .036, .040), .035);
  d = smin(d, ell(x, y + .075, z - .105, .074, .062, .066), .05); d = smin(d, ell(x, y + .120, z - .070, .082, .055, .085), .05); d = smax(d, -(Math.hypot(a - .046, (y - .020) * 1.2, z - .162) - .030), .016);
  d = smin(d, cap(x, y, z, [0, .035, .140], [0, -.012, .160], .015, .022), .018); d = smin(d, ell(a - .022, y + .020, z - .155, .017, .014, .018), .012); d = smax(d, -(Math.hypot(a - .015, y + .031, z - .172) - .0085), .006);
  d = smax(d, -Math.max(Math.abs(y + .083 + a * a * 2.2) - .0045, a - .058, .12 - z), .010); return Math.min(d, eye(a, y, z));
}
const SIDES = ['L', 'R'], BONES = ['pelvis', 'chest', 'head', ...['arm', 'fore', 'thigh', 'shin', 'foot'].flatMap(n => SIDES.map(s => n + s))], SEG = { pelvis: [[0, 1.0, 0], [0, 1.22, 0], 0], chest: [[0, 1.48, 0], [0, 1.95, 0], -.12], head: [[0, 2.15, .08], [0, 2.4, .08], .02], arm: [J.sho, J.elbow, .01], fore: [J.elbow, J.hand, 0], thigh: [[.17, .98, 0], J.knee, .02], shin: [J.knee, J.ankle, 0], foot: [[.21, .06, -.08], [.22, .05, .24], 0] };
function furred(g, head) {
  const p = g.attributes.position, nm = g.attributes.normal, t = g.attributes.tint, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), at = Object.entries(SEG);
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.abs(x), S = x < 0 ? 'R' : 'L', hy = y - HEAD[1], hz = z - HEAD[2]; let bare = 0, long = .055;
    if (head) { bare = smooth(.045, .085, hz) * (1 - smooth(.052, .078, hy + a * .25)) * (1 - smooth(.075, .105, a)) * smooth(-.125, -.095, hy); long = .030 + .035 * smooth(0, -.12, hz) + .035 * smooth(-.09, -.15, hy); si[i * 4] = 2; sw[i * 4] = 1; }
    else { const c = at.map(([b, [u, v, k]]) => { const mid = b === 'pelvis' || b === 'chest' || b === 'head'; return [BONES.indexOf(mid ? b : b + S), cap(mid ? x : a, y, z, u, v, 0, 0) + k]; }), m = Math.min(...c.map(q => q[1])); for (const q of c) q[1] = Math.exp(-(((q[1] - m) / .065) ** 2)); c.sort((u, v) => v[1] - u[1]); let s = 0; for (let k = 0; k < 4; k++) s += c[k][1]; for (let k = 0; k < 4; k++) { si[i * 4 + k] = c[k][0]; sw[i * 4 + k] = c[k][1] / s; }
      const hand = a > .68 && y < .90; bare = hand ? smooth(.90, .82, y) : y < .10 ? smooth(.15, .22, z) + smooth(-.3, -.8, nm.getY(i)) : 0; long = a > .45 && y > .85 ? .055 + .06 * smooth(1.75, 1.2, y) : y < 1.1 ? .06 + .03 * smooth(.6, .25, y) : .062 + .02 * smooth(0, -.2, z); if (y < .12) long *= .5; }
    t.setXYZW(i, t.getX(i), clamp(bare, 0, 1), long * (1 - clamp(bare, 0, 1)), head ? 1 : 0); }
  // Every shell in one go, inner to outer, so fewer can be drawn when it's further off
  const o = new THREE.BufferGeometry(), N = SHELLS + 1, rep = (a, k, T = Float32Array) => { const r = new T(a.length * N); for (let s = 0; s < N; s++) r.set(a, s * a.length); return new THREE.BufferAttribute(r, k); }; o.setAttribute('position', rep(p.array, 3)); o.setAttribute('normal', rep(nm.array, 3)); o.setAttribute('tint', rep(t.array, 4)); o.setAttribute('skinIndex', rep(si, 4, Uint16Array)); o.setAttribute('skinWeight', rep(sw, 4));
  const sh = new Float32Array(n * N), ix = g.index.array, I = new Uint32Array(ix.length * N); for (let s = 0; s < N; s++) { sh.fill(s / SHELLS, s * n, (s + 1) * n); for (let i = 0; i < ix.length; i++) I[s * ix.length + i] = ix[i] + s * n; } o.setAttribute('shell', new THREE.BufferAttribute(sh, 1)); o.setIndex(new THREE.BufferAttribute(I, 1)); o.userData.one = ix.length; return o;
}
const SHELLS = 14;
const FUR = `float bare=vC.g,s=vSh; float hd=vE; vec3 q=vL*mix(vec3(105.,80.,105.),vec3(190.,120.,190.),hd); q.xz+=(vec2(vn(vL.xy*9.),vn(vL.zy*9.))-.5)*14.; vec3 id=floor(q),f=fract(q)-.5; float h=hash(id.xy+id.z*17.31),h2=hash(id.zy+id.x*7.77+3.),tuft=vn(vL.xy*vec2(22.,9.)+vL.z*15.);
  if(s>.001){ if(bare>.55) discard; float top=(.45+.55*h)*(.55+.65*tuft); if(s>top||length(f.xz+(vec2(h,h2)-.5)*.4)>.60*(1.-.75*s/top)) discard; }
  float body=vn(vL.xy*3.1+vL.z*2.3); vec3 root=vec3(.020,.011,.007),tip=mix(vec3(.17,.085,.040),vec3(.32,.185,.098),body*.7+h2*.3); vec3 c=mix(root,tip,uNear>.5?.10+.90*s:.42+.25*tuft);
  float leg=smoothstep(.75,.15,vL.y)*step(abs(vL.x),.6),pack=smoothstep(.50,.72,vn(vL.xy*13.+vL.z*11.)*.55+leg*.42+uSnow*.22*smoothstep(1.5,2.1,vL.y)); c=mix(c,vec3(.72,.77,.84),pack*(uNear>.5?smoothstep(.25,.6,s):.6)*(1.-bare));
  float gloss=.05; vec3 e=vec3(abs(vL.x)-.046,vL.y-2.242,vL.z-.221); float ey=1.-smoothstep(.0168,.0176,length(e));
  if(bare>.01&&s<.001){ vec3 sk=mix(vec3(.050,.034,.028),vec3(.085,.058,.047),vn(vL.xy*60.+vL.z*50.)); c=mix(c,sk,smoothstep(.15,.6,bare)); gloss=.10; n=normalize(n+(vec3(vn(vL.xy*190.),vn(vL.yz*190.),vn(vL.zx*190.))-.5)*.35*(1.-ey)); }
  vec2 ir=e.xy*vec2(1.,1.)-vec2(-.001,.0); float r0=length(ir); vec3 iris=mix(vec3(.006),mix(vec3(.30,.13,.035),vec3(.10,.04,.012),smoothstep(.005,.0112,r0)),smoothstep(.0044,.0056,r0)); iris=mix(iris,vec3(.12,.085,.062),smoothstep(.0112,.0128,r0)); if(ey>.5){ n=normalize(vec3(n.x,n.y,n.z)); vec3 rf=reflect(-view,n); iris+=skyCol(vec3(rf.x,abs(rf.y),rf.z))*(.06+.5*pow(1.-max(dot(n,view),0.),4.)); } c=mix(c,iris,ey); gloss=mix(gloss,1.4,ey);
  float sh=shade(vW),up=n.y*.5+.5,ao=vC.r*(uNear>.5?mix(.40+.35*bare,1.,s):.85),wr=max((dot(n,uSun)+.28)/1.28,0.),rim=pow(1.-max(dot(n,view),0.),3.)*(1.-bare);
  col=c*(uSunCol*wr*sh*.42+uAmb*mix(1.05,.75,up)+uSunCol*(1.-up)*.10)*ao+c*uSunCol*rim*max(dot(-view,uSun)+.4,0.)*sh*.35*s; col+=uSunCol*pow(max(dot(n,normalize(uSun+view)),0.),ey>.5?220.:26.)*gloss*sh*.5*(ey>.5?3.:1.)*(.3+.7*bare);`;

// --- Where it can be: beside the runs, clear of parks, lifts, buildings, valleys and trees
export function haunts(world) {
  const R = rng(77), q = {}, out = []; for (let z = TOP_Z + 240; z < 3880; z += 45) for (const i of [0, 1]) for (const e of [-1, 1]) for (let t = 0; t < 5; t++) { const x = PISTES[i](z) + e * (27 + 24 * R()), d = pisteDist(x, z); if (d < 25 || d > 56 || Math.abs(x) > 430 || cleared(x, z) || denNear(x, z, 60) || parkAt(x, z, 14) || wildAt(x, z) || inGully(x, z, 22)) continue; let ok = true; for (const [a, b] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]]) { const s = world.sample(x + a, z + b, q); if (Math.hypot(s.hx, s.hz) > .55 || s.rock > .3) ok = false; } if (ok) world.near(x, z, 5, o => { if (Math.hypot(o.x - x, o.z - z) < 4 + o.rad) ok = false; }); if (ok) { out.push({ x, z }); break; } }
  return out;
}

const INSIDE = {};
export class Sasquatch {
  constructor(scene, world) {
    // Indoors it stands on the floor of its cave, not on the hill above
    this.w = Object.create(world, { sample: { value: (x, z, o) => { const s = world.sample(x, z, o); if (this.inn && inDen(x, z)) { s.h = denAt(x, z); s.hx = s.hz = s.powder = s.rock = 0; } return s; } } }); this.inn = false; this.met = false; this.asked = false; this.sit = 0; this.q = {}; this.spots = haunts(world); this.g = new THREE.Group(); this.g.renderOrder = 1; scene.add(this.g); this.bones = BONES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; this.g.add(b); return b; });
    const skel = this.skel = new THREE.Skeleton(this.bones, BONES.map(() => new THREE.Matrix4())), u = this.u = { uNear: { value: 1 } }, mat = propMaterial(FUR, { head: 'varying float vSh,vE; uniform float uNear,uSnow;', vhead: 'attribute float shell; varying float vSh;', deform: 'vSh=shell; float L=tint.b*shell; p.xyz+=N0*L*(1.-.35*shell); p.y-=L*shell*.62;', defines: { VC: '' }, uniforms: u, side: THREE.FrontSide });
    this.mesh = [furred(mesh0(bodyField, [-.96, -.06, -.42], [.96, 2.28, .46], .032), false), furred(mesh0(headField, [-.18, 2.02, -.10], [.18, 2.50, .34], .0125), true)].map(geo => { const m = new THREE.SkinnedMesh(geo, mat); m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; m.receiveShadow = true; this.g.add(m); m.castShadow = true; return m; });
    this.dir = {}; for (const [n, a, b] of [['arm', 'sho', 'elbow'], ['fore', 'elbow', 'wrist'], ['thigh', 'hip', 'knee'], ['shin', 'knee', 'ankle']]) SIDES.forEach((s, i) => { const e = i ? -1 : 1, A = V(e * J[a][0], J[a][1], J[a][2]), B = V(e * J[b][0], J[b][1], J[b][2]); this.dir[n + s] = { a: A, len: A.distanceTo(B), rest: B.sub(A).normalize(), now: V() }; });
    this.root = new THREE.Matrix4(); this.rot = Q(); this.pel = Q(); this.che = Q(); this.hea = Q(); this.feet = [Q(), Q()]; this.kills = 0; this.grudge = false; this.rest = 45; this.news = null; this.reset();
  }
  reset() { this.inn = this.asked = false; this.sit = 0; this.at({ x: 0, z: TOP_Z }, 1, 230); }
  // Move to a fresh spot out of sight ahead of the player
  at(pl, way = 1, far = 330) { let best = null, m = 1e9; for (const s of this.spots) { const d = Math.hypot(s.x - pl.x, s.z - pl.z); if (d < Math.min(far, 220) || (s.z - pl.z) * way < 120) continue; const k = Math.abs((s.z - pl.z) * way - far) + Math.random() * 60; if (k < m) { m = k; best = s; } } if (!best) return false;
    Object.assign(this, { x: best.x, z: best.z, home: best, y: this.w.sample(best.x, best.z, this.q).h, heading: Math.random() * 6.28, v: 0, turn: 0, state: 'roam', wait: 1 + Math.random() * 3, goal: null, puffed: 0, dead: false, down: 0, ph: 0, look: 0, lean: 0, drop: 0, fear: 0, gy: null, blend: 0 }); return true; }

  // --- Living: amble, stop and stare, run for it
  update(pl, dt, fx, calm = true, night = false) {
    if (dt <= 0) return; this.visit(pl, night); if (this.inn) { this.lair(pl, dt, fx); const d = Math.hypot(pl.x - this.x, pl.z - this.z); this.g.visible = d < 70; if (this.g.visible) this.pose(pl, d, dt, INSIDE); return; }
    this.sit = 0; this.stalk(pl, dt, fx, calm, night); const d = Math.hypot(pl.x - this.x, pl.z - this.z), way = pl.sled && Math.cos(pl.heading) < -.2 ? -1 : 1;
    if (this.state === 'hunt' && !this.dead) {} else if (this.dead ? this.down > 15 && d > 240 : d > 460 || (pl.z - this.z) * way > 150 && d > 170) this.at(pl, way);
    this.g.visible = d < 520; if (!this.dead) this.live(pl, d, dt, fx); else this.tumble(dt, fx); if (this.g.visible) this.pose(pl, d, dt, fx);
  }
  // Is it at home? Decided as you come near, while neither of you can see the other. Always, the first time; after that mostly at night
  visit(pl, night) {
    const D = Math.hypot(pl.x - DEN.x, pl.z - DEN.z); if (D > 320) { this.asked = false; if (this.inn) { this.inn = false; if (!this.at(pl)) this.reset(); } return; }
    if (this.asked || D > 270) return; if (D < 28 || this.state === 'hunt') { this.asked = true; return; } const d = Math.hypot(pl.x - this.x, pl.z - this.z); if (d < 75 || this.dead && (this.down < 15 || d < 240)) return;
    this.asked = true; if (!this.met || Math.random() < (night ? .8 : .5)) this.settle();
  }
  // By the fire
  settle() { const [x, z] = fromDen(SEAT.u, SEAT.w), [fx, fz] = fromDen(FIRE.u, FIRE.w); Object.assign(this, { x, z, y: denAt(x, z), heading: Math.atan2(fx - x, fz - z), v: 0, vx: 0, vz: 0, turn: 0, state: 'den', mood: 'sit', t: 0, dead: false, down: 0, ph: 0, look: 0, lean: .2, drop: -.5, sit: 1, gy: null, inn: true, step: null, stepT: 0 }); }
  // At home: it looks up, it stands and watches you, and if you stay too long or come too close it sees you out
  lair(pl, dt, fx) {
    let [u, w] = toDen(this.x, this.z); const [pu, pw] = toDen(pl.x, pl.z), D = Math.hypot(pu - u, pw - w), here = !!pl.den, sees = here && denSees(u, w, pu, pw), be = m => { this.mood = m; this.t = 0; this.stepT = 0; }; this.t += dt; let goal = null, face = null, top = 0;
    if (this.mood === 'sit') { face = [FIRE.u, FIRE.w]; if (sees && D < 11.5) { be('stare'); this.met = true; this.news = 'home'; fx.roar?.(D + 10, .4); } }
    else if (this.mood === 'stare') { face = [pu, pw]; if (D < 4.6) this.t += dt * 1.6; if (!here && this.t > 1.5) be('back'); else if (this.t > (this.grudge ? 5 : 13) || here && D < 2.5) { be('oust'); this.news = 'oust'; fx.roar?.(D, 1); } }
    else if (this.mood === 'oust') { face = [pu, pw]; if (this.t > .55) { goal = [pu, pw]; top = 3.5; } if (!here) be('bawl'); else if (D < 1.15 && this.t > .55) { this.news = 'thrown'; fx.thump?.(5); be('hold'); } }
    else if (this.mood === 'bawl') { goal = w < -3.4 ? [-.2, -2.6] : null; top = 3; face = [0, 6]; if (!goal && !this.told) { this.told = true; fx.roar?.(D, .9); this.t = 0; } if (here && pw < -1 && !goal) { this.told = false; be('oust'); } else if (this.t > 5) { this.told = false; be('back'); } }
    else if (this.mood === 'back') { goal = [SEAT.u, SEAT.w]; top = 1.25; if (Math.hypot(u - SEAT.u, w - SEAT.w) < .3) be('sit'); else if (sees && D < 8 && this.t > 2) { be('stare'); this.t = 5; } }
    else face = [pu, pw];
    if (goal) { if ((this.stepT -= dt) <= 0) { this.stepT = .15; this.step = denWay(u, w, ...goal); } face = this.step || goal; }
    const [fx1, fz1] = fromDen(...(face || [FIRE.u, FIRE.w])), off = wrap(Math.atan2(fx1 - this.x, fz1 - this.z) - this.heading), sitting = this.mood === 'sit' && this.v < .1 ? 1 : 0; if (goal || Math.abs(off) > .12) this.turn += (clamp(off * 5, -4.2, 4.2) - this.turn) * (1 - Math.exp(-dt * 9)); else this.turn *= Math.exp(-dt * 9); this.heading = wrap(this.heading + this.turn * dt); this.sit += (sitting - this.sit) * (1 - Math.exp(-dt * 3.2));
    const want = goal ? top * clamp(Math.cos(off) * 1.3, .08, 1) : 0; this.v += clamp(want - this.v, -9 * dt, 7 * dt); u -= -Math.sin(this.heading - DEN.rot) * this.v * dt; w += Math.cos(this.heading - DEN.rot) * this.v * dt;
    // Keep its shoulders off the rock, its feet out of the fire
    const H = (a, b) => hollow(a, denFloor(a, b) + 1.1, b); for (let i = 0; i < 3; i++) { const h = H(u, w); if (h < -.62) break; const gu = H(u + .05, w) - H(u - .05, w), gw = H(u, w + .05) - H(u, w - .05), l = Math.hypot(gu, gw) || 1; u -= gu / l * Math.min(.12, h + .62); w -= gw / l * Math.min(.12, h + .62); }
    for (const [a, b, r] of [[FIRE.u, FIRE.w, FIRE.r + .3], ...THINGS.slice(1).map(([a, b, r]) => [a, b, r + .25])]) { const x = u - a, z = w - b, l = Math.hypot(x, z) || 1; if (l < r) { u = a + x / l * r; w = b + z / l * r; } }
    [this.x, this.z] = fromDen(u, w); this.vx = Math.sin(this.heading) * this.v; this.vz = Math.cos(this.heading) * this.v; this.y = denAt(this.x, this.z);
  }
  // It remembers. Once you've run it down it sometimes comes for you, out of the trees behind, mostly after dark.
  // `calm` is true when you're riding along with nothing else going on
  stalk(pl, dt, fx, calm, night) {
    if (this.state === 'hunt') return; this.rest -= dt; if (this.rest > 0 || !this.grudge || !calm || this.dead && this.down < 15 || pl.air || pl.fall || pl.speed < 6) return;
    if (Math.random() > (night ? HUNT.night : HUNT.day)) { this.rest = 40; return; } this.come(pl, fx) || (this.rest = 3);
  }
  // Behind you, off to one side: you hear it before you see it
  come(pl, fx) {
    const yaw = Math.atan2(pl.vx, pl.vz) || pl.heading, n = Math.sin(yaw), c = Math.cos(yaw), q = {}; for (const [b, s] of [[52, 26], [52, -26], [66, 18], [66, -18], [44, 34], [44, -34]]) { const x = pl.x - n * b + c * s, z = pl.z - c * b - n * s; if (Math.abs(x) > 740 || z < TOP_Z - 60 || z > 3900) continue; let ok = true; this.w.near(x, z, 5, o => { if (Math.hypot(o.x - x, o.z - z) < o.rad + 1.2) ok = false; }); if (!ok || Math.abs(this.w.sample(x, z, q).h - pl.y) > 60) continue;
      Object.assign(this, { x, z, home: { x, z }, y: q.h, heading: yaw, v: 6, turn: 0, state: 'hunt', wait: 0, goal: null, puffed: 0, dead: false, down: 0, ph: 0, look: 0, lean: .3, drop: 0, fear: 0, gy: null, blend: 0, hunted: 0, bawl: 4, still: false }); this.news = 'hunt'; fx.roar?.(12, 1); return true; } return false;
  }
  // It has had enough, or got you
  quit(how) { this.state = 'flee'; this.breath = 5; this.rest = 100 + 80 * Math.random(); this.news = how; }
  live(pl, d, dt, fx) {
    const W = WILDMAN, R = Math.random; let want = 0, to = this.heading; const near = Math.abs(pl.y - this.y) < 30;
    if (this.state === 'hunt') { this.hunted += dt; if ((this.bawl -= dt) < 0) { this.bawl = 4 + 3 * R(); fx.roar?.(d, .8); }
      if (pl.lift || pl.inside > .5 || pl.sled?.K.cat) this.quit('lost'); else if (d < HUNT.reach && Math.abs(pl.y - this.y) < 1.7) { this.quit('caught'); fx.roar?.(2, 1); fx.thump?.(9); } else if (this.hunted > HUNT.lasts || d > 105) this.quit('away'); }
    else if (this.state !== 'flee' && near && d < W.bolts) { this.state = 'flee'; this.breath = W.breath; fx.roar?.(d, .8); } else if (this.state === 'roam' && near && d < W.sees) { this.state = 'stare'; } else if (this.state === 'stare' && d > W.sees + 12) { this.state = 'roam'; this.wait = 1; } else if (this.state === 'flee' && d > 70) { this.state = 'roam'; this.home = { x: this.x, z: this.z }; this.wait = 3; this.goal = null; }
    if (this.state === 'roam') { if (this.wait > 0) this.wait -= dt; else { if (!this.goal) { const a = R() * 6.28, r = 5 + 9 * R(); this.goal = { x: this.home.x + Math.sin(a) * r, z: this.home.z + Math.cos(a) * r, t: 20 }; } const gx = this.goal.x - this.x, gz = this.goal.z - this.z; if ((this.goal.t -= dt) < 0 || Math.hypot(gx, gz) < .8) { this.goal = null; this.wait = 2 + 5 * R(); } else { to = Math.atan2(gx, gz); want = W.walk; } } }
    else if (this.state === 'hunt') { const lead = Math.min(1.2, d / 22); to = Math.atan2(pl.x + (pl.vx || 0) * lead - this.x, pl.z + (pl.vz || 0) * lead - this.z); want = clamp(pl.speed + HUNT.gain * smooth(0, 3, this.hunted), HUNT.slowest, HUNT.top); }
    else if (this.state === 'stare') { const a = Math.atan2(pl.x - this.x, pl.z - this.z); if (Math.abs(wrap(a - this.heading)) > .9) { to = a; want = .35; } }
    else { // away from you and off your line
      let ax = this.x - pl.x, az = this.z - pl.z; const l = d || 1, s = Math.hypot(pl.vx, pl.vz) || 1, side = Math.sign(ax * pl.vz - az * pl.vx) || 1; ax = ax / l + side * pl.vz / s * .2; az = az / l - side * pl.vx / s * .2; const e = 2, g = (pisteDist(this.x + e, this.z) - pisteDist(this.x - e, this.z)) / (2 * e), pd = pisteDist(this.x, this.z); if (pd < 24) ax += g * (24 - pd) * .12; if (Math.abs(this.x) > 470) ax -= Math.sign(this.x) * 1.5; to = Math.atan2(ax, az); this.breath -= dt; want = this.breath > 0 ? W.run : W.tired; }
    // Round trees and rocks
    const n = Math.sin(this.heading), c = Math.cos(this.heading); this.w.near(this.x + n * 2, this.z + c * 2, 5, o => { const ox = o.x - this.x, oz = o.z - this.z, f = ox * n + oz * c, s = ox * c - oz * n, r = o.rad + .75; if (f > -.3 && f < 5 && Math.abs(s) < r) to = this.heading - (Math.sign(s) || 1) * 1.1; const D = Math.hypot(ox, oz); if (D < r - .1 && D > .01) { this.x -= ox / D * (r - .1 - D); this.z -= oz / D * (r - .1 - D); } });
    const t = clamp(wrap(to - this.heading) * 3, -2.6, 2.6); this.turn += (t - this.turn) * (1 - Math.exp(-dt * 7)); if (this.v > .1 || want) this.heading = wrap(this.heading + this.turn * dt); const g = this.w.sample(this.x, this.z, this.q), climb = g.hx * n + g.hz * c; want *= 1 - .45 * clamp(climb, 0, .9); this.v += clamp(want - this.v, -4 * dt, (this.state === 'hunt' ? 6 : 3.6) * dt);
    this.x += n * this.v * dt; this.z += c * this.v * dt; this.vx = n * this.v; this.vz = c * this.v; this.y = this.w.sample(this.x, this.z, this.q).h;
  }

  // --- Hit: true if it goes down. Called at the physics rate
  hit(r, fx) {
    if (this.inn) { const x = r.x - this.x, z = r.z - this.z, d = Math.hypot(x, z) || 1; if (r.walk && r.den && d < .8) { r.kx += x / d * .25; r.kz += z / d * .25; } return false; }
    if (this.dead || r.y - this.y > 2.3 || r.y - this.y < -1.6) return false; if (this.state === 'hunt') { const fx0 = (this.x - r.x) * Math.sin(r.heading) + (this.z - r.z) * Math.cos(r.heading); if (fx0 < .2 || r.speed < 5) return false; } const K = r.sled?.K, n = Math.sin(r.heading), c = Math.cos(r.heading); let D = 1e9, px = 0, pz = 0; for (const f of K ? [K.rear, 0, K.front] : [0]) { const x = this.x - r.x - n * f, z = this.z - r.z - c * f, d = Math.hypot(x, z); if (d < D) { D = d; px = x; pz = z; } } const reach = K ? (K.wide || .6) + .45 : r.walk ? .75 : 1.15; if (D > reach) return false;
    const rx = r.vx - this.vx, rz = r.vz - this.vz, rel = Math.hypot(rx, rz), W = WILDMAN; D ||= 1; px /= D; pz /= D; if (rx * px + rz * pz < 0 && D > .5) return false;
    if (r.walk || rel < (K?.cat ? W.cat : K ? W.sled : W.board)) { // too slow: like walking into a wall with fur on
      const v = r.vx * px + r.vz * pz; if (r.walk) { r.kx -= px * 2.2; r.kz -= pz * 2.2; } else { r.x -= px * (reach - D); r.z -= pz * (reach - D); if (v > 0) { r.vx -= px * v; r.vz -= pz * v; if (r.vf) r.vf *= .5; } } this.state = 'flee'; this.breath ||= W.breath; return false; }
    const keep = K?.cat ? .97 : K ? .80 : .70, push = K?.cat ? 1 : .62; this.vel = V(this.vx + rx * push, 1.3 + Math.min(2.8, rel * .14), this.vz + rz * push); if (!K?.cat && r.vf !== undefined && r.sled) r.vf *= keep; r.vx *= keep; r.vz *= keep;
    // Swept off its feet, so the top half comes back toward you
    const s = Math.hypot(rx, rz); this.axis = V(-rz / s, 0, rx / s); this.spin = clamp(rel * .42, K?.cat ? .8 : 2.4, 7.5); this.rot.setFromAxisAngle(UP, this.heading); this.mid = V(0, WILDMAN.mid, 0).applyMatrix4(this.root); this.from = {}; for (const k in this.dir) this.from[k] = this.dir[k].now.clone(); this.pose0 = [this.pel, this.che, this.hea, ...this.feet].map(q => q.clone()); this.dead = true; this.down = 0; this.landed = 0; this.still = false; this.kills++; this.grudge = true; this.rest = Math.max(this.rest, 60);
    for (let i = 0; i < 3; i++) fx.spray?.burst({ x: this.x, y: this.y + .3 + i * .5, z: this.z, vx: this.vel.x * .7, vy: 0, vz: this.vel.z * .7 }, 26); fx.thump?.(rel); fx.roar?.(Math.hypot(this.x - r.x, this.z - r.z), 1, true); return true;
  }
  tumble(dt, fx) {
    this.down += dt; if (this.still) return; const p = this.mid, v = this.vel, n = V(), u = V(), f = V(), q = this.q; let left = Math.min(dt, .1);
    while (left > 0) { const h = Math.min(left, 1 / 120); left -= h; v.y -= 9.81 * h; p.addScaledVector(v, h); this.rot.premultiply(Q().setFromAxisAngle(this.axis, -this.spin * h)); this.w.sample(p.x, p.z, q); n.set(-q.hx, 1, -q.hz).normalize(); u.copy(UP).applyQuaternion(this.rot); f.set(0, 0, 1).applyQuaternion(this.rot); const un = u.dot(n), rad = .30 + .84 * Math.abs(un), gap = (p.y - q.h) * n.y - rad;
      if (gap < (this.landed ? .07 : 0)) { const vn = v.dot(n); if (vn < -2.2 && !this.still) { fx.spray?.burst({ x: p.x, y: q.h, z: p.z, vx: v.x * .6, vy: 0, vz: v.z * .6 }, Math.min(60, -vn * 9)); fx.thump?.(-vn); } if (vn < 0) v.addScaledVector(n, -vn * (vn < -2.5 ? 1.12 : 1)); if (gap < 0) p.y -= gap / n.y * Math.min(1, h * 22); this.landed += h;
        const s = v.length(), brake = (7.4 + 2.2 * this.landed + .055 * s * s) * h * n.y + Math.max(0, -vn) * .75; if (s > brake) v.multiplyScalar(1 - brake / s); else v.set(0, 0, 0); this.spin *= Math.exp(-h * 3.2);
        // Settle flat, on its back or its front, whichever is closer
        const k = 1 - Math.exp(-h * Math.min(5.5, this.landed * 7)), flat = u.clone().addScaledVector(n, -un); if (flat.lengthSq() < .01) flat.copy(f).multiplyScalar(-Math.sign(un)); flat.normalize(); const t = Q().setFromUnitVectors(u, flat).multiply(this.rot), g = V(0, 0, 1).applyQuaternion(t); t.premultiply(Q().setFromUnitVectors(g, n.clone().multiplyScalar(g.dot(n) < 0 ? -1 : 1))); this.rot.slerp(t, k);
        if (s > 1.5 && Math.random() < h * 30) fx.spray?.burst({ x: p.x, y: q.h, z: p.z, vx: v.x * .7, vy: 0, vz: v.z * .7 }, 4); if (this.landed > 3 && s < .02) this.still = true; }
      this.w.near(p.x, p.z, 3, o => { const x = p.x - o.x, z = p.z - o.z, D = Math.hypot(x, z), r = o.rad + .45; if (D < r && D > .01) { p.x += x / D * (r - D) * .3; p.z += z / D * (r - D) * .3; const w = (v.x * x + v.z * z) / D; if (w < 0) { v.x -= x / D * w * 1.2; v.z -= z / D * w * 1.2; } } }); }
    this.x = p.x; this.z = p.z; this.y = this.w.sample(p.x, p.z, q).h;
  }

  // --- Joints
  pose(pl, d, dt, fx) {
    const near = d < 70, count = near ? Math.round(clamp(SHELLS * (1.15 - d / 80), 4, SHELLS)) + 1 : 1; this.u.uNear.value = near ? 1 : 0; for (const m of this.mesh) m.geometry.setDrawRange(0, m.geometry.userData.one * count);
    const D = this.dir, ease = r => 1 - Math.exp(-dt * r), P = V(), M = this.root;
    if (!this.dead) {
      const run = smooth(1.5, 3.8, this.v), go = clamp(this.v / .7, 0, 1), S = (.37 + .30 * run + .16 * smooth(5, 13, this.v)) * (.25 + .75 * go), cyc = 2 * S / (.56 - .14 * run) * (1 + 1.1 * smooth(5, 15, this.v)), was = this.ph; this.ph += this.v * dt / Math.max(.4, cyc); const n = Math.sin(this.heading), c = Math.cos(this.heading), gr = (x, z) => this.w.sample(this.x + c * x + n * z, this.z - n * x + c * z, this.q).h - this.y;
      const lk = this.state === 'roam' || this.mood === 'sit' && this.inn ? .5 * Math.sin(this.ph * .7 + this.x) * (this.v < .2 ? 1 : .3) : clamp(wrap(Math.atan2(pl.x - this.x, pl.z - this.z) - this.heading), -1.25, 1.25) * (this.state === 'flee' ? .35 : 1); this.look += (lk - this.look) * ease(4); this.lean += (.13 + .30 * run + .22 * smooth(6, 13, this.v) - this.lean) * ease(4); const tw = Math.sin(this.ph * 6.283) * (.10 + .16 * run) * go;
      const foot = SIDES.map((s, i) => { const e = i ? -1 : 1, k = this.ph + i * .5, u = k - Math.floor(k), st = .56 - .14 * run; let z, up = 0, tip = 0; if (u < st) z = S * (1 - 2 * u / st); else { const w = (u - st) / (1 - st), q = w * w * (3 - 2 * w); z = S * (2 * q - 1); up = Math.sin(w * Math.PI) * (.13 + .24 * run) * go; tip = Math.sin(w * Math.PI) * (.5 + .6 * run) * (1 - w) * 1.4 * go; } const x = e * (.17 - .05 * run * go); const y = gr(x, z); if (d < 130 && Math.floor(k) !== Math.floor(was + i * .5) && this.v > .2) { const X = this.x + c * x + n * S, Z = this.z - n * x + c * S; fx.tracks?.print(X, Z, this.heading, this.q.powder ?? .8, 1.45); if (d < 60) for (let j = 0; j < 3 + 7 * run; j++) fx.spray?.puff(X, this.y + y + .08, Z, this.vx * .4 + (Math.random() - .5) * 1.6, .7 + Math.random() * 1.6, this.vz * .4 + (Math.random() - .5) * 1.6, .1 + .16 * Math.random(), .4 + .4 * Math.random(), .3); } return { x, y: y - .05 + up + J.ankle[1], z: z + J.ankle[2], tip, sl: Math.atan((gr(x, z + .2) - gr(x, z - .2)) / .4) }; });
      const low = Math.min(foot[0].y, foot[1].y) - J.ankle[1] + .05, dr = clamp(low * .75, -.45, .15) - .07 - .10 * run + Math.cos(this.ph * 12.566) * (.018 + .04 * run) * go - .50 * this.sit; this.drop += (dr - this.drop) * ease(14); this.rot.setFromAxisAngle(UP, this.heading); M.compose(P.set(this.x - n * .36 * this.sit, this.y + this.drop, this.z - c * .36 * this.sit), this.rot, V(1, 1, 1));
      const br = Math.sin(performance.now() / 1000 * (1.6 + 3 * run)) * .012; this.pel.setFromEuler(new THREE.Euler(this.lean * .45, -tw, 0)); this.che.setFromEuler(new THREE.Euler(this.lean + br, tw + this.look * .28, 0)); this.hea.setFromEuler(new THREE.Euler(.06 - this.lean * .1, this.look, 0));
      SIDES.forEach((s, i) => { const e = i ? -1 : 1, F = foot[i], h = this.joint('hip', e, this.pel, J.pelvis, V(...J.pelvis)), t = V(F.x, Math.min(F.y - this.drop, h.y - .52 + .16 * this.sit), F.z + .62 * this.sit), T = D['thigh' + s], B = D['shin' + s], v = t.sub(h), L = clamp(v.length(), .3, T.len + B.len - .004); v.normalize(); const a = Math.acos(clamp((T.len ** 2 + L * L - B.len ** 2) / (2 * T.len * L), -1, 1)), pole = V(e * .12, 0, 1); pole.addScaledVector(v, -pole.dot(v)).normalize(); T.now.copy(v).multiplyScalar(Math.cos(a)).addScaledVector(pole, Math.sin(a)); B.now.copy(v).multiplyScalar(L).addScaledVector(T.now, -T.len).normalize(); this.feet[i].setFromAxisAngle(AX, F.tip - F.sl);
        const sw = -Math.sin(this.ph * 6.283) * e * (.42 + .42 * run) * go + .05 + .62 * this.sit, bend = .28 + .95 * run * go + .85 * this.sit; D['arm' + s].now.set(e * (.27 + .05 * run), -Math.cos(sw), Math.sin(sw)).normalize(); D['fore' + s].now.set(e * .03, -Math.cos(sw + bend), Math.sin(sw + bend)).normalize(); });
    } else {
      const t = this.down, S = 1 - Math.exp(-Math.min(5, t * t * 5)), fl = Math.exp(-Math.max(0, this.landed) * 2.2) * clamp(this.spin / 4, 0, 1), rest = { arm: [.86, .42, .10], fore: [.55, .80, .12], thigh: [.34, -.93, .10], shin: [.10, -.98, -.10] };
      for (const k in D) { const e = k.endsWith('R') ? -1 : 1, r = rest[k.slice(0, -1)], o = e > 0 ? 0 : 1.9, w = V(r[0] * e, r[1] * (e > 0 ? 1 : .35), r[2]); w.x += Math.sin(t * 8.5 + o) * .35 * fl; w.z += Math.sin(t * 7 + o * 2 + r[0] * 5) * .75 * fl; D[k].now.copy(this.from[k]).lerp(w.normalize(), S).normalize(); }
      const aim = [Q(), Q().setFromEuler(new THREE.Euler(-.05, .12, .06)), Q().setFromEuler(new THREE.Euler(.1, .55, .12)), Q().setFromEuler(new THREE.Euler(.5, .35, 0)), Q().setFromEuler(new THREE.Euler(.6, -.5, 0))]; [this.pel, this.che, this.hea, ...this.feet].forEach((q, i) => q.copy(this.pose0[i]).slerp(aim[i], S)); M.compose(P.copy(this.mid).sub(V(0, WILDMAN.mid, 0).applyQuaternion(this.rot)), this.rot, V(1, 1, 1));
    }
    this.set('pelvis', J.pelvis, V(...J.pelvis), this.pel); const cp = this.joint('chest', 0, this.pel, J.pelvis, V(...J.pelvis)); this.set('chest', J.chest, cp, this.che); this.set('head', J.head, this.joint('head', 0, this.che, J.chest, cp), this.hea);
    SIDES.forEach((s, i) => { const e = i ? -1 : 1, link = (a, b, at) => { const A = D[a + s], B = D[b + s], q = Q().setFromUnitVectors(A.rest, A.now), k = at.clone().addScaledVector(A.now, A.len), r = Q().setFromUnitVectors(B.rest.clone().applyQuaternion(q), B.now).multiply(q); this.set(a + s, A.a.toArray(), at, q); this.set(b + s, B.a.toArray(), k, r); return k.clone().addScaledVector(B.now, B.len); }; link('arm', 'fore', this.joint('sho', e, this.che, J.chest, cp)); const an = link('thigh', 'shin', this.joint('hip', e, this.pel, J.pelvis, V(...J.pelvis))); this.set('foot' + s, [e * J.ankle[0], J.ankle[1], J.ankle[2]], an, this.feet[i]); });
  }
  // Where a joint sits once the part it hangs from has turned by q about its pivot
  joint(n, e, q, pivot, at) { const j = J[n]; return V((e || 1) * j[0] - pivot[0], j[1] - pivot[1], j[2] - pivot[2]).applyQuaternion(q).add(at); }
  set(n, pivot, at, q) { const m = this.bones[BONES.indexOf(n)].matrix; m.makeRotationFromQuaternion(q); const p = V(...pivot).applyQuaternion(q); m.setPosition(at.x - p.x, at.y - p.y, at.z - p.z); m.premultiply(this.root); }
}
