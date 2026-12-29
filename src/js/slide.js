// Avalanches. A steep slope with a load of snow on it can crack above you and come down after you.
// It's a few hundred lumps, each sliding down the real shape of the mountain, with powder boiling off them. Ride out in front of it or off to the side.
import * as THREE from 'three';
import { propMaterial, material } from './scene.js';
import { cleared } from './layout.js';
import { parkAt, wildAt } from './park.js';
import { secretClear, DROPS } from './secrets.js';
import { naturalClear } from './natural.js';
import { backClear } from './backwoods.js';
import { X0, Z0, CELL, NX, NZ, END_Z, clamp, smooth, noise, pisteDist } from './mountain.js';
import { crash } from './physics.js';
import { denNear } from './den.js';
const MAX = 560, G = 9.81, STEP = 1.9, PUFFS = 480;

export class Avalanche {
  constructor(scene, world, pack, patch, rnd = Math.random) {
    this.w = world; this.pack = pack; this.patch = patch; this.r = rnd; this.list = []; this.old = new Map(); this.quiet = 55; this.seen = false; this.on = false; this.news = null; this.far = 1e9; this.q = {};
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, h = (x, y, z) => { const s = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5; return s - Math.floor(s); };
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .74 + .42 * h(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); { const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)), a = [n.getX(i) * .35 + p.getX(i) / l * .65, n.getY(i) * .35 + p.getY(i) / l * .65 + .12, n.getZ(i) * .35 + p.getZ(i) / l * .65], m = Math.hypot(...a); n.setXYZ(i, a[0] / m, a[1] / m, a[2] / m); } }
    this.mesh = new THREE.InstancedMesh(g, propMaterial('float dd=distance(cameraPosition,vW); vec3 m=normalize(n+(vec3(vn(vW.xy*3.1),vn(vW.yz*3.3),vn(vW.zx*2.9))-.5)*1.1*smoothstep(90.,20.,dd)); col=snowLight(m,view,shade(vW),1.-.22*smoothstep(.2,-.8,n.y));'), MAX);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; scene.add(this.mesh); this.cloud = new Cloud(scene);
  }
  // Slope at a point straight from the height grid: cheap enough for hundreds of lumps
  slope(x, z, o) { const u = clamp((x - X0) / CELL, 2, NX - 4), v = clamp((z - Z0) / CELL, 2, NZ - 4), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i, H = this.w.H, h0 = H[k] + (H[k + 1] - H[k]) * a, h1 = H[k + NX] + (H[k + NX + 1] - H[k + NX]) * a; o.h = h0 + (h1 - h0) * b; o.hx = ((H[k + 2] - H[k - 1]) * (1 - b) + (H[k + NX + 2] - H[k + NX - 1]) * b) / (3 * CELL); o.hz = ((H[k + 2 * NX] - H[k - NX]) * (1 - a) + (H[k + 2 * NX + 1] - H[k - NX + 1]) * a) / (3 * CELL); const S = this.w.surf; o.groom = S[k * 4] / 255; o.rock = S[k * 4 + 3] / 255; o.tree = this.w.canopy[k]; return o; }
  // Would this spot hold a slab? Steep, off the runs, open, and with nothing on it that belongs to the resort
  loaded(x, z) { if (z < -1120 || z > END_Z - 700 || Math.abs(x) > 700) return 0; const s = this.slope(x, z, this.q), g = Math.hypot(s.hx, s.hz); if (g < .56 || g > 1.12 || s.groom > .02 || s.rock > .25 || s.tree > .5) return 0; if (cleared(x, z) || secretClear(x, z) || naturalClear(x, z) || backClear(x, z) || wildAt(x, z) || parkAt(x, z, 12)) return 0; return smooth(.56, .70, g) * (1 - smooth(.95, 1.12, g)); }
  // Follow the fall line down from here. It has to be a decent run with nobody's piste or building close below
  runs(x, z) { if (denNear(x, z, 60)) return false; const s = {}; let steep = 0; for (let d = 0; d < 230; d += 5) { this.slope(x, z, s); const g = Math.hypot(s.hx, s.hz) || 1e-6; if (g > .5) steep += 5; if (d < 90 && s.groom > .2 || cleared(x, z) || denNear(x, z, 34) || parkAt(x, z, 4)) return false; x -= s.hx / g * 5; z -= s.hz / g * 5; } return steep > 60; }
  // Is it going to go? Called a few times a second while you're riding free
  test(r, dt, snow, wind) {
    if (this.on || (this.quiet -= dt) > 0) return false; if (r.air || r.fall || r.speed < 5) { if (!(r.fall > 0 && r.speed > 5)) return false; } const L = this.loaded(r.x, r.z); if (!L) return false; const k = this.pack.at(r.x, r.z), tracked = this.pack.map[k] / 255; if (tracked > .75) return false;
    const load = 1 + 2.4 * snow + 1.3 * (r.snow.wind || 0) + wind, knock = (r.landed || 0) > 4 ? .10 : 0; if (this.r() > (dt * .022 * load * (this.seen ? 1 : 3) + knock) * L) return false; if (DROPS.some(d => Math.hypot(r.x - d.x, r.z - d.z) < 45) || !this.runs(r.x, r.z)) { this.quiet = 1.5; return false; } return this.start(r);
  }
  // Crack it: a line across the slope above you, and everything below that starts to move
  start(r, up = 17) {
    this.heal(); const s = this.slope(r.x, r.z, {}), g = Math.hypot(s.hx, s.hz); if (g < .3) return false; const ux = s.hx / g, uz = s.hz / g, ax = -uz, az = ux, list = this.list = [], wide = 26 + 9 * this.r(), R = this.r; let n = 0;   // u points uphill, a across
    for (const dir of [1, -1]) for (let o = dir > 0 ? 0 : -STEP; Math.abs(o) < wide; o += dir * STEP) { let any = false; const e = Math.abs(o) / wide, crown = up + 9 * (1 - e * e) + 4 * noise(o / 9, r.x * .1), foot = 3 - 12 * smooth(15, 24, Math.abs(o));
      for (let d = crown; d > foot; d -= STEP) { if (Math.abs(o) < 7 && d < up - 4) break; const x = r.x + ux * d + ax * o + (R() - .5) * 1.4, z = r.z + uz * d + az * o + (R() - .5) * 1.4; if (!this.holds(x, z)) continue; any = true; if (n >= MAX) break; n++; const y = this.slope(x, z, this.q).h;
        list.push({ x, z, y, ox: x, oz: z, vx: 0, vz: 0, wait: .25 + (crown - d) * .020 + Math.abs(o) * .020 + .35 * R(), size: .34 + .85 * R() ** 2.2, rx: R() * 6, ry: R() * 6, rz: R() * 6, sp: .6 + .8 * R(), mu: .28 + .08 * R(), drag: .0062 + .003 * R(), left: false, rest: 0, em: R(), k: 0 }); }
      if (!any) break; }
    if (n < 70) { this.list = []; return false; }
    this.on = true; this.seen = true; this.t = 0; this.hot = 0; this.held = 0; this.lost = 0; this.far = up; this.near = up; this.v = 0; this.quiet = 130 + 90 * R(); this.news = 'crack'; this.flushT = 0; this.gone = []; return true;
  }
  holds(x, z) { const s = this.slope(x, z, this.q), g = Math.hypot(s.hx, s.hz); return g > .42 && g < 1.35 && s.groom < .05 && s.rock < .6 && s.tree < .5 && !cleared(x, z) && !secretClear(x, z) && !naturalClear(x, z); }
  // Shape the ground, remembering how it was. Not under anyone's board
  mould(x, z, dh, rad, near) { for (const r of near) if (Math.hypot(r.x - x, r.z - z) < 5 + rad) return false; const ci = (x - X0) / CELL, cj = (z - Z0) / CELL, q = rad / CELL, H = this.w.H, i0 = Math.max(3, Math.ceil(ci - q)), i1 = Math.min(NX - 4, Math.floor(ci + q)), j0 = Math.max(3, Math.ceil(cj - q)), j1 = Math.min(NZ - 4, Math.floor(cj + q)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const f = 1 - Math.hypot(i - ci, j - cj) / q; if (f <= 0) continue; const k = j * NX + i; if (!this.old.has(k)) this.old.set(k, H[k]); const was = this.old.get(k); H[k] = clamp(H[k] + dh * f, was - .62, was + 1.15); } this.touch(i0 - 2, j0 - 2, i1 + 2, j1 + 2); return true; }
  churn(x, z, v, rad) { this.pack.dab(3, x, z, v, rad, 'slide'); const i = Math.round((x - X0) / CELL), j = Math.round((z - Z0) / CELL), b = this.zone, a = [clamp(i - 3, 1, NX - 2), clamp(j - 3, 1, NZ - 2), clamp(i + 3, 1, NX - 2), clamp(j + 3, 1, NZ - 2)]; this.zone = b ? [Math.min(b[0], a[0]), Math.min(b[1], a[1]), Math.max(b[2], a[2]), Math.max(b[3], a[3])] : a; }
  touch(i0, j0, i1, j1) { const b = this.box; this.box = b ? [Math.min(b[0], i0), Math.min(b[1], j0), Math.max(b[2], i1), Math.max(b[3], j1)] : [i0, j0, i1, j1]; }
  // Put the slope back as it was: when you start again, before the next one, or once fresh snow has filled it in
  heal() { if (this.zone) { const [i0, j0, i1, j1] = this.zone; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.pack.map[(j * NX + i) * 4 + 3] = 0; this.pack.touch('slide', i0, j0, i1, j1); this.zone = null; } this.cloud.clear(); if (this.old.size) { const H = this.w.H; for (const [k, h] of this.old) { H[k] = h; const i = k % NX, j = k / NX | 0, m = k * 4; this.pack.map[m] = this.pack.map[m + 3] = 0; this.touch(i - 1, j - 1, i + 1, j + 1); this.pack.touch('slide', Math.max(1, i), Math.max(1, j), Math.min(NX - 2, i), Math.min(NZ - 2, j)); } this.old.clear(); this.patch(...this.box); this.box = null; } this.list = []; this.on = false; this.mesh.count = 0; }
  // Runs with the physics clock, but only every fourth tick: `riders` are you and the crew
  step(riders, dt) {
    if (!this.on) return; this.t += dt; const me = riders[0], s = this.q, near = riders; let moving = 0, far = 1e9, vmax = 0, hits = 0, hx = 0, hz = 0, sum = 0; const mh = Math.hypot(me.vx, me.vz) || 1, dx = me.vx / mh, dz = me.vz / mh;
    for (const c of riders) c.swept = 0;
    for (const p of this.list) {
      if (p.done || this.t < p.wait) continue; this.slope(p.x, p.z, s); const n2 = 1 + s.hx * s.hx + s.hz * s.hz, v = Math.hypot(p.vx, p.vz), stick = p.mu + Math.max(0, this.t - 9) * .014 + (s.groom > .2 ? .26 : 0) + (s.tree > .5 ? .22 : 0) + (s.hz * s.hz + s.hx * s.hx < .05 ? .12 : 0);
      let ax = -G * s.hx / n2, az = -G * s.hz / n2; const res = stick * G / Math.sqrt(n2) + p.drag * v * v; if (v > .05) { const k = Math.min(res, v / dt + Math.hypot(ax, az)); ax -= p.vx / v * k; az -= p.vz / v * k; } else if (Math.hypot(ax, az) < res) { ax = az = 0; }
      p.vx += ax * dt; p.vz += az * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y = s.h + (s.hx * p.vx + s.hz * p.vz) * dt; const w = Math.hypot(p.vx, p.vz); p.k += (Math.min(1, w / 9) - p.k) * Math.min(1, dt * 3); vmax = Math.max(vmax, w);
      if (!p.left && Math.hypot(p.x - p.ox, p.z - p.oz) > 3.2 && this.mould(p.ox, p.oz, -.36, 3.4, near)) { p.left = true; this.pack.dab(0, p.ox, p.oz, 190, 3.2, 'slide'); this.gone.push([p.ox, p.oz]); }
      if (w > 3 && (p.trail = (p.trail || 0) + w * dt) > 3.5) { p.trail = 0; this.churn(p.x, p.z, 70, 3); }
      if (w > 2.5) { moving++; sum += w; p.rest = 0; } else if (w < .7 && this.t > p.wait + 2) { p.rest += dt; if (p.rest > .5) { p.done = true; if (p.left) { this.mould(p.x, p.z, .16 + .16 * p.size, 3.2, near); this.churn(p.x, p.z, 150, 3.6); } } }
      if (w > 3) for (const r of riders) { const X = p.x - r.x, Z = p.z - r.z, d = Math.hypot(X, Z); if (r === me) { const back = -(X * dx + Z * dz); if (d < far && back > -4) far = d; } if (w > 4.5 && this.t > 2 && d < 1.3 + p.size * .8 && r.y - p.y < 1.6) { r.swept++; if (r === me) { hits++; hx += p.vx; hz += p.vz; } } }
    }
    this.far = far; this.v = vmax; this.moving = moving; this.power = clamp(sum / 2600, 0, 1);
    for (const c of riders.slice(1)) if (c.swept > 1 && !c.fall && !c.safe) { crash(c, 'over'); c.vx *= .6; }
    // Caught: it takes your feet, carries you with it, and lets you go only if you're near the edge
    if (hits >= 2 && !me.lift && !me.sled && !me.walk && !this.held && !(me.safe > 0 && !me.fall)) { this.held = .01; this.news = 'caught'; if (!me.fall) crash(me, 'over'); }
    if (this.held) { this.held += dt; if (hits) { const k = Math.min(1, dt * 5); me.vx += (hx / hits - me.vx) * k; me.vz += (hz / hits - me.vz) * k; me.fall = Math.max(me.fall, .9); this.lost = 0; } else this.lost += dt; if (this.lost > .7) { this.held = 0; this.news = 'out'; } else if (this.held > 3.4 || this.held > 1.6 && hits && Math.hypot(hx, hz) / hits < 2.5) { this.held = 0; this.on = false; this.news = 'buried'; this.settle(near); } }
    if ((this.flushT -= dt) < 0 && this.box) { this.flushT = .2; this.patch(...this.box); this.box = null; }
    if (this.on && this.t > 4 && moving < 6 || this.t > 45) { this.on = false; if (this.news !== 'buried') this.news = this.news || 'over'; this.settle(near); }
  }
  // Whatever is still sliding stops where it is
  settle(near) { for (const p of this.list) if (!p.done) { p.done = true; if (p.left) { this.mould(p.x, p.z, .16 + .16 * p.size, 3.2, near); this.churn(p.x, p.z, 150, 3.6); } } if (this.box) { this.patch(...this.box); this.box = null; } this.far = 1e9; this.power = 0; this.moving = 0; }
  // Draw the lumps, and the powder boiling off the fast ones
  update(dt, spray, tracks, cam, px) {
    this.cloud.update(dt, px, (x, z) => this.slope(x, z, this.q).h); const L = this.list; if (!L.length) return; if (this.gone?.length) { tracks.erase(this.gone, 3); this.gone = []; } if (this.pack.bury > .9 && !this.on) return this.heal();
    if (!this.on && this.still === L && (this.stillT += dt) > 2) return; const M = this.m4 ??= new THREE.Matrix4(), Q = this.qt ??= new THREE.Quaternion(), E = this.eu ??= new THREE.Euler(), P = this.v3 ??= new THREE.Vector3(), S = this.s3 ??= new THREE.Vector3(), R = Math.random; let n = 0, mid = 0; for (const p of L) mid += p.y / L.length;
    for (const p of L) { if (this.t < p.wait && this.on) continue; const w = Math.hypot(p.vx, p.vz); if (this.on && !p.done) { p.rx += w * dt * p.sp / p.size * .55; p.rz += w * dt * p.sp * .3 / p.size; } const lift = p.size * (.10 + .45 * p.k) + (p.k > .3 ? .25 * p.k * Math.abs(Math.sin(p.rx * 1.7 + p.ry)) : 0), grow = smooth(0, 1.2, this.t - p.wait); if (p.done) p.sunk = Math.min(1, (p.sunk || 0) + dt / 1.6);
      M.compose(P.set(p.x, this.slope(p.x, p.z, this.q).h + lift - .12 - (p.sunk || 0) * Math.max(0, p.size * .62 - .16), p.z), Q.setFromEuler(E.set(p.rx, p.ry, p.rz)), S.set(p.size * 1.15, p.size * (.62 + .2 * p.k), p.size).multiplyScalar(.35 + .65 * grow)); this.mesh.setMatrixAt(n++, M);
      if (this.on && !p.done && w > 1.2 && dt > 0) { const far = Math.hypot(p.x - cam.x, p.z - cam.z); if (far > 260) continue; if (w > 4 && R() < dt * 95 / L.length * Math.min(1.2, w / 9) * (p.y < mid ? 1.7 : .3)) this.cloud.add(p.x, p.y + .8, p.z, p.vx, p.vz, w, far); p.em += dt * (.5 + .12 * w) * (far < 9 ? .35 : 1); while (p.em > 1) { p.em--; const big = .35 + .65 * Math.min(1, w / 14); spray.puff(p.x + (R() - .5) * 3, p.y + .3 + R() * 1.4 * big, p.z + (R() - .5) * 3, p.vx * (.55 + .4 * R()) + (R() - .5) * 3, .8 + 3.4 * R() * big, p.vz * (.55 + .4 * R()) + (R() - .5) * 3, (.7 + 1.9 * R()) * big, 1.3 + 1.9 * R(), .20 + .22 * R(), .93); } } }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (!this.on && this.still !== L) { this.still = L; this.stillT = 0; }
  }
}

// The powder cloud: big soft billows, each shaded like a ball so it shows against the snow. Bright on the sun's side, blue underneath
class Cloud {
  constructor(scene) {
    this.i = 0; this.live = 0; this.p = new Float32Array(PUFFS * 3); this.a = new Float32Array(PUFFS * 4); this.v = new Float32Array(PUFFS * 3); this.t = new Float32Array(PUFFS); this.life = new Float32Array(PUFFS); this.s = new Float32Array(PUFFS); this.g0 = new Float32Array(PUFFS); this.u = { uPx: { value: 500 } };
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('info', new THREE.BufferAttribute(this.a, 4));
    const m = this.m = new THREE.Points(g, material({ lit: false, transparent: true, depthWrite: false, uniforms: this.u, vert: `attribute vec4 info; uniform float uPx; varying float vA,vS,vR,vK; varying vec3 vW,vX,vY,vZ; void main(){ vW=position; vec4 q=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; float d=max(-q.z,.4); vA=info.y*smoothstep(2.5,9.,d); vR=info.z; vK=info.w; vS=baked(position.xz).r; gl_PointSize=min(info.x*uPx/d,520.); vX=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); vY=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vZ=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]); if(info.y<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      frag: `varying float vA,vS,vR,vK; varying vec3 vW,vX,vY,vZ; void main(){ vec2 q=vec2(gl_PointCoord.x,1.-gl_PointCoord.y)*2.-1.; float cs=cos(vR*6.3+vK),sn=sin(vR*6.3+vK); vec2 rq=mat2(cs,sn,-sn,cs)*q; float n1=fbm(rq*1.9+vR*37.),n2=fbm(rq*4.3+vR*71.+vK*.6); float r=length(q)+(n1-.47)*.95+(n2-.47)*.45; float a=smoothstep(.98,.42,r)*vA; if(a<.01) discard; float h=sqrt(max(0.,1.-min(1.,r*r))); vec2 bb=q*.85+(vec2(fbm(rq*3.1+vR*19.),n2)-.47)*1.5; vec3 N=normalize(vX*bb.x+vY*bb.y+vZ*(h+.25)); float up=N.y*.5+.5; vec3 V=normalize(vW-cameraPosition); float thin=pow(max(dot(V,uSun),0.),4.)*(1.-a);
        vec3 c=vec3(.95,.97,1.)*(uSunCol*(.36*clamp(dot(N,uSun)*.75+.25,0.,1.)+.35*thin)*vS+uAmb*mix(.52,1.02,up)); gl_FragColor=vec4(haze(c,vW),a);\n//END\n}` })); m.frustumCulled = false; m.renderOrder = 29; m.visible = false; scene.add(m);
  }
  add(x, y, z, vx, vz, w, far) { const R = Math.random, i = this.i = (this.i + 1) % PUFFS, k = Math.min(1, w / 15); this.p.set([x, y, z], i * 3); this.v.set([vx * (.75 + .3 * R()), 1.0 + 2.8 * k * R(), vz * (.75 + .3 * R())], i * 3); this.t[i] = this.g0[i] = 0; this.life[i] = 3.2 + 3.4 * R(); this.s[i] = (2.1 + 3.0 * R()) * (.5 + .65 * k); this.a[i * 4 + 2] = R(); }
  clear() { this.life.fill(0); this.a.fill(0); this.m.visible = false; }
  update(dt, px, ground) { let live = 0; const { p, v, a, t, life, s, g0 } = this; this.u.uPx.value = px; for (let i = 0; i < PUFFS; i++) { if (t[i] >= life[i]) { a[i * 4 + 1] = 0; continue; } live++; t[i] += dt; const k = i * 3, u = t[i] / life[i], d = Math.exp(-.24 * dt); v[k] *= d; v[k + 2] *= d; v[k + 1] += (.5 - v[k + 1]) * (1 - Math.exp(-dt * .8)); p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt; const size = s[i] * (.7 + 2.3 * u ** .6); const gy = ground(p[k], p[k + 2]); if (g0[i]) p[k + 1] += gy - g0[i]; g0[i] = gy; p[k + 1] = Math.max(p[k + 1], gy + size * .22); a[i * 4] = size * 2; a[i * 4 + 1] = .82 * smooth(0, .10, u) * (1 - u) ** 1.25; a[i * 4 + 3] = u * 1.4; }
    this.m.visible = live > 0; if (live || this.live) this.g.attributes.position.needsUpdate = this.g.attributes.info.needsUpdate = true; this.live = live; }
}
