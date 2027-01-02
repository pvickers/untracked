// Snow spray, and the lines everyone leaves behind for the whole run.
import { PHONE } from './device.js';
import * as THREE from 'three';
import { material } from './scene.js';
import { clamp, X0, Z0, NX, NZ, CELL } from './mountain.js';

export class Spray {
  constructor(scene, world, max = 5000) {
    this.w = world; this.n = max; this.i = 0; this.p = new Float32Array(max * 3); this.a = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.life = new Float32Array(max); this.span = new Float32Array(max); this.s0 = new Float32Array(max);
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('info', new THREE.BufferAttribute(this.a, 3)); this.u = { uPx: { value: 800 } };
    const m = new THREE.Points(g, material({ lit: false, transparent: true, depthWrite: false, uniforms: this.u, vert: `attribute vec3 info; uniform float uPx; varying float vA,vS,vR; varying vec3 vW; void main(){ vW=position; vec4 q=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; vA=info.y; vR=fract(info.z); vS=max(baked(position.xz).g,step(1.,info.z)*.85); gl_PointSize=min(info.x*uPx/max(-q.z,.4),170.); vA*=smoothstep(.5,2.2,-q.z); if(info.y<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      frag: `varying float vA,vS,vR; varying vec3 vW; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2.; float a=smoothstep(1.,.1,r+(vn(q*7.+vR*50.)-.5)*.7)*vA; if(a<.004) discard; vec3 v=normalize(cameraPosition-vW); float b=pow(max(dot(-v,uSun),0.),4.); vec3 c=vec3(.94,.96,1.)*(uSunCol*(.10+.24*smoothstep(.35,-.35,q.y)+.5*b)*vS+uAmb*mix(.95,.62,smoothstep(-.3,.4,q.y))); gl_FragColor=vec4(haze(c,vW),a);\n//END\n}` })); m.frustumCulled = false; m.renderOrder = 30; scene.add(m);
  }
  puff(x, y, z, vx, vy, vz, size, span, alpha, hang = 0, open = 0) { const i = this.i = (this.i + 1) % this.n; this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz; this.life[i] = this.span[i] = span; this.s0[i] = size; this.a[i * 3 + 2] = Math.random() * .99 + open;   // open: out in the light, whatever stands over it
    this.v[i * 3] += 0; this.al ??= new Float32Array(this.n); this.al[i] = alpha; (this.hg ??= new Float32Array(this.n))[i] = hang; }
  from(r, dt, share = 1) {
    const g = r.snow, sp = r.speed; if (r.landed > 2.2) this.burst(r, Math.min(90, r.landed * 9) * share);
    if (r.fall > 0 && sp > 1.5 && !r.air) this.burst(r, 90 * dt * share);
    // Going down into powder throws a collar of snow up round the board, and ploughing out of it pushes a wave over the nose
    if (r.dig > .04 && !r.air) { const R = Math.random, dn = Math.max(0, r.digV), s = Math.sin(r.heading), c = Math.cos(r.heading); r.plume = (r.plume || 0) + dt * share * (420 * Math.min(6, dn) + 620 * r.dig * Math.min(1, sp / 8)); while (r.plume > 1) { r.plume--; const wave = R() > dn / 3, l = wave ? .3 + R() * .5 : (R() - .5) * 1.5, e = (R() < .5 ? -1 : 1) * (.1 + R() * .25), o = Math.sign(e) * (.5 + R() * 1.6 + dn * .25); this.puff(r.x + s * l + c * e, r.y + .02, r.z + c * l - s * e, r.vx * (wave ? .8 : .55) + c * o, r.vy * .5 + 1.2 + R() * (2.6 + dn * .6), r.vz * (wave ? .8 : .55) - s * o, .22 + R() * .50, .5 + R() * .9, .34 + .34 * R()); } }
    if (r.air || sp < 2 || r.snow.wall > .5) return;
    const e = Math.abs(r.edge), bite = clamp((r.load - .9) * e, 0, 1.6), sk = Math.max(r.skid, r.brake * clamp(sp / 8, 0, 1));
    r.emit = (r.emit || 0) + dt * share * (1 - .9 * (g.rock || 0)) * Math.min(sp, 24) * (g.powder * (5 + 34 * bite + 24 * sk + 10 * e) + (1 - g.powder) * (20 * bite + 34 * sk));
    const sg = Math.sign(r.edge) || 1, sh = Math.sin(r.heading), ch = Math.cos(r.heading), rx = -ch, rz = sh, out = -sg, pw = g.powder, R = Math.random;
    while (r.emit > 1) { r.emit--; const l = (R() - .55) * 1.3, k = .10 * sg, big = pw * (.5 + bite * .5), th = (.5 + R()) * (1.2 + 2.4 * bite + 2 * sk) * (.5 + .05 * sp);
      const x = r.x + sh * l + rx * k, z = r.z + ch * l + rz * k, back = R() * dt; this.puff(x - r.vx * back, r.y + .05 + R() * .08, z - r.vz * back, r.vx * (.35 + .4 * R()) + rx * out * th * 1.5 + (R() - .5), r.vy * .5 + (1.3 + R() * 3.4) * (.7 + bite * 1.1 + sk * .5) * (1 + pw * .35), r.vz * (.35 + .4 * R()) + rz * out * th * 1.5 + (R() - .5), .08 + R() * .16 + big * (.18 + .4 * R()), .4 + R() * (.6 + .9 * pw), .40 + .40 * R()); }
  }
  // A snowmobile's track throws it out behind
  sled(r, dt) { if (r.sled.K.cat) { if (r.speed < .4 || r.air) return; const R = Math.random, n = Math.sin(r.heading), c = Math.cos(r.heading), low = r.sled.low > .8; r.emit = (r.emit || 0) + dt * r.speed * (low ? 9 : 4); while (r.emit > 1) { r.emit--; const e = R() < .5 ? -1 : 1, bl = low && R() < .55, o = bl ? (R() * 2 - 1) * 2.3 : e * (1 + R() * 1.1), f = bl ? (R() < .6 ? -3.9 : 3.1) : -2.4; this.puff(r.x + n * f + c * o, r.y + .12 + (bl ? .1 : .3) * R(), r.z + c * f - n * o, r.vx * .5 + (R() - .5) * .8, .3 + R() * .8, r.vz * .5 + (R() - .5) * .8, .08 + R() * .22, .5 + R() * .7, .16 + .2 * R()); } return; } const g = r.snow, R = Math.random; if (r.landed > 2.2) this.burst(r, Math.min(90, r.landed * 9)); if (r.air || r.speed < 1.5 && r.gas < .3) return; const sh = Math.sin(r.heading), ch = Math.cos(r.heading), k = .35 + .65 * g.powder;
    r.emit = (r.emit || 0) + dt * k * (r.gas * 46 + Math.min(r.speed, 24) * (1.2 + 2.2 * Math.abs(r.bars))); while (r.emit > 1) { r.emit--; const o = (R() - .5) * .4, b = 1.45 + R() * .2, th = 2 + r.gas * 5 * R(); this.puff(r.x - sh * b + ch * o, r.y + .08, r.z - ch * b - sh * o, r.vx * .5 - sh * th + ch * (R() - .5) * 2, r.vy * .5 + .6 + R() * 2.6 * (.4 + r.gas), r.vz * .5 - ch * th - sh * (R() - .5) * 2, .10 + R() * .22 + .3 * g.powder * R(), .4 + R() * (.6 + .8 * g.powder), .35 + .35 * R()); } }
  // Skiers and boarders throw a little snow off each turn, too
  guest(p, pl, dt) { const d = Math.hypot(p.x - pl.x, p.z - pl.z), e = Math.abs(p.lean); if (d > 85 || p.v < 3 || e < .22) return; p.em = (p.em || 0) + dt * p.v * (e - .15) * 9 * (d < 40 ? 1 : .5); if (p.em < 1) return; const sg = Math.sign(p.lean), ch = Math.cos(p.heading), sh = Math.sin(p.heading), R = Math.random, y = this.w.sample(p.x, p.z, this.gq ??= {}).h; while (p.em > 1) { p.em--; const l = (R() - .6) * 1.2, o = sg * (1 + R() * 2.2) * (.6 + e); this.puff(p.x + sh * l, y + .06, p.z + ch * l, p.vx * .5 + ch * o, .5 + R() * 1.5, p.vz * .5 - sh * o, .07 + R() * .14, .3 + R() * .5, .26 + .24 * R()); } }
  burst(r, n) { const R = Math.random; r.b = (r.b || 0) + n; while (r.b > 1) { r.b--; const a = R() * 6.28, s = 1 + R() * 3; this.puff(r.x + (R() - .5) * .8, r.y + .1, r.z + (R() - .5) * .8, r.vx * .6 + Math.cos(a) * s, 1 + R() * 2.8, r.vz * .6 + Math.sin(a) * s, .15 + R() * .4, .5 + R() * .9, .3 + .25 * R()); } }
  update(dt) {
    const { p, v, a, life, span, s0, al, hg } = this; if (!al) return; const drag = Math.exp(-2.3 * dt), q = {};
    for (let i = 0; i < this.n; i++) { if (life[i] <= 0) { a[i * 3 + 1] = 0; continue; } life[i] -= dt; const k = i * 3, t = 1 - life[i] / span[i]; v[k] = (v[k] - .7) * drag + .7; v[k + 1] = v[k + 1] * drag - 5.2 * (1 - hg[i]) * dt; v[k + 2] *= drag; p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt; if ((i + this.i) % 4 === 0) { this.w.sample(p[k], p[k + 2], q); if (p[k + 1] < q.h) { p[k + 1] = q.h; v[k + 1] = 0; life[i] -= dt * 4 * (1 - hg[i]); } } a[k] = s0[i] * (1 + 2.6 * t); a[k + 1] = Math.max(0, al[i] * (1 - t) * Math.min(1, t * 12 + .3)); }
    this.g.attributes.position.needsUpdate = this.g.attributes.info.needsUpdate = true;
  }
}

// Falling snow: flakes in a box that travels with the camera, drawn as short streaks once you're moving
export class Snowfall {
  constructor(scene) {
    const n = 11000, R = Math.random, seed = new Float32Array(n * 4), box = new Float32Array(n); for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) seed[i * 4 + k] = R(); box[i] = i < 4000 ? 15 : 52; }
    const g = new THREE.InstancedBufferGeometry(); g.instanceCount = PHONE ? 6500 : n; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.setAttribute('box', new THREE.InstancedBufferAttribute(box, 1));
    this.u = { uDrift: { value: new THREE.Vector3() }, uRel: { value: new THREE.Vector3() }, uView: { value: new THREE.Vector2(1, 1) }, uAmt: { value: 0 } }; this.v = new THREE.Vector3(); this.last = null;
    const m = this.m = new THREE.Mesh(g, material({ lit: false, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u,
      vert: `attribute vec4 seed; attribute float box; uniform vec3 uDrift,uRel; uniform vec2 uView; uniform float uAmt; varying vec2 vQ; varying float vA; varying vec3 vW;
      void main(){ float t=uTime; vec3 p=seed.xyz*box+uDrift*(.75+.5*seed.w)+vec3(sin(t*1.3+seed.w*40.),0.,cos(t*1.1+seed.w*60.))*.22; p=mod(p-cameraPosition,box)-box*.5; vW=p+cameraPosition;
        vec4 a=viewMatrix*vec4(vW,1.),b=viewMatrix*vec4(vW-uRel*.016,1.); float d=-a.z; if(d<.7||b.z>-.5||fract(seed.w*7.31)>uAmt){ gl_Position=vec4(2.,2.,2.,1.); return; }
        vec4 A=projectionMatrix*a,B=projectionMatrix*b; vec2 sa=A.xy/A.w*uView,sb=B.xy/B.w*uView,dir=sb-sa; float l=length(dir); dir=l>.01?dir/l:vec2(0.,1.); vec2 nr=vec2(-dir.y,dir.x);
        float px=(.013+.016*fract(seed.w*13.7))*projectionMatrix[1][1]*uView.y/d,w=max(px,1.1); l=min(l,90.); vec2 c=mix(sa,sa+dir*l,.5)+dir*position.y*(l*.5+w)+nr*position.x*w;
        vQ=position.xy; vA=.85*min(1.,px/.8)*pow(w*2./(w*2.+l),.35)*smoothstep(.7,2.,d)*(1.-smoothstep(box*.36,box*.5,length(p))); gl_Position=vec4(c/uView*A.w,A.z,A.w); }`,
      frag: `varying vec2 vQ; varying float vA; varying vec3 vW; void main(){ float a=vA*smoothstep(1.,.25,length(vQ)); if(a<.01||room(vW)>.5) discard; gl_FragColor=vec4(haze(vec3(.95,.97,1.)*(uAmb*1.75+uSunCol*.35),vW),a);\n//END\n}` })); m.frustumCulled = false; m.renderOrder = 40; m.visible = false; scene.add(m);
  }
  update(dt, cam, amt, w, h, blow = 0) { amt = Math.max(amt, blow * .30); Snowfall.wind.lerp(blow > .3 ? GALE : CALM, 1 - Math.exp(-dt));
    this.m.visible = amt > .01; if (!this.m.visible) { this.last = null; return; } const u = this.u, c = cam.position, wind = Snowfall.wind; u.uAmt.value = amt; u.uView.value.set(w / 2, h / 2);
    if (dt > 0) { u.uDrift.value.addScaledVector(wind, dt); const l = this.last; if (l && l.distanceTo(c) < 60 * dt + .5) this.v.lerp(new THREE.Vector3().subVectors(c, l).divideScalar(dt), 1 - Math.exp(-dt * 12)); else this.v.set(0, 0, 0); (this.last ??= new THREE.Vector3()).copy(c); }
    u.uRel.value.copy(wind).sub(this.v);
  }
}
const CALM = new THREE.Vector3(1.3, -1.7, .5), GALE = new THREE.Vector3(15, -1.1, 5.4); Snowfall.wind = CALM.clone();
// Wind tearing snow off ridges and lips near you, in long plumes
export function plumes(spray, world, p, dt, blow) {
  if (blow < .05) return; const R = Math.random, q = plumes.q ??= {}; plumes.n = (plumes.n || 0) + dt * 420 * blow; const h = (x, z) => world.sample(x, z, q).h;
  while (plumes.n > 1) { plumes.n--; const a = R() * 6.28, d = 14 + 130 * R() ** .8, x = p.x + Math.sin(a) * d - 8, z = p.z + Math.cos(a) * d + 18, y = h(x, z), sharp = y - (h(x - 9, z - 3) + h(x + 9, z + 3) + h(x - 3, z + 9) + h(x + 3, z - 9)) / 4; if (sharp < .32) continue; const k = Math.min(1, sharp); for (let i = 0; i < 2; i++) spray.puff(x + R() * 3, y + .2 + R() * .7, z + R() * 2, 11 + 6 * R(), 1.2 + 1.6 * R(), 4 + 2 * R(), .7 + 1.8 * k * R(), 1.1 + 1.4 * R(), .10 + .10 * k); }
}

const PTS = 15000, GQ = 36000;
export class Tracks {
  constructor(scene, world, riders, ground) {
    this.w = world; this.cells = new Map(); this.q = {};
    // Blended, but drawn with the solid things: after the ground and before the riders, so a track never covers the board that made it
    const mat = material({ transparent: false, blending: THREE.CustomBlending, blendSrcAlpha: THREE.OneFactor, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -8, uniforms: { uGN: ground.uniforms.uGN },
      vert: `attribute vec4 info,more; attribute vec3 side; varying vec4 vI,vM; varying vec3 vW,vS; void main(){ vec4 worldPosition=vec4(position,1.); float d=distance(position,cameraPosition); worldPosition.y+=.012+d*.0022; vW=worldPosition.xyz; vI=info; vM=more; vS=side; vec3 transformedNormal=normalize(mat3(viewMatrix)*vec3(0.,1.,0.)); 
        #include <shadowmap_vertex>
        gl_Position=projectionMatrix*viewMatrix*worldPosition; }`,
      frag: `varying vec4 vI,vM; varying vec3 vW,vS; uniform sampler2D uGN; float shade(vec3 w){ vec4 b=baked(w.xz); return mix(b.r*getShadowMask(),b.g,smoothstep(34.,48.,distance(w.xz,uFocus.xz))); }
        // One footprint, u across and l along it: a rounded boot sole, or a bare foot with toes. 1 inside, 0 outside
        float sole(vec2 p,float bare){ if(bare<.5) return 1.-smoothstep(.55,1.25,pow(abs(p.x)/.60,3.5)+pow(abs(p.y)/.86,4.)); float w=mix(.36,.60,smoothstep(-.7,.25,p.y)),a=1.-smoothstep(.5,1.3,pow(abs(p.x)/w,3.)+pow(abs(p.y+.22)/.70,3.5)); for(int i=0;i<5;i++){ float k=float(i),r=.155-.016*k; a=max(a,1.-smoothstep(.55,1.15,length((p-vec2(-.46+k*.225,.76-k*k*.021))/vec2(r,r*.95)))); } return a; }
        void foot(){ float bare=step(19.,vI.w); vec2 p=vec2(vI.x,vI.w-(bare>.5?21.:11.)); p+=(vec2(vn(vW.xz*17.),vn(vW.zx*17.+5.))-.5)*.07; float a=sole(p,bare),e=.05,k=.10+.14*vI.z; float rim=max(sole(p*.86,bare)-a,0.); float hx=sole(p+vec2(e,0.),bare)-sole(p-vec2(e,0.),bare),hy=sole(p+vec2(0.,e),bare)-sole(p-vec2(0.,e),bare); float cov=max(a,rim*.7)*vI.y; if(cov<.01) discard;
          vec3 s=normalize(vS),f=vec3(-s.z,0.,s.x),g=normalize(cross(dFdx(vW),dFdy(vW))); if(g.y<0.) g=-g; vec3 n=normalize(g+(s*hx+f*hy)*k*4.); vec3 c=snowLight(n,normalize(cameraPosition-vW),shade(vW),1.-a*(.16+.24*vI.z)); gl_FragColor=vec4(haze(c,vW),cov*smoothstep(110.,45.,distance(vW,cameraPosition)));\n//END\n}
        // The cut across the board's path, in metres: x across (positive toward the inside of the turn), height above untouched snow.
        // pw powder, ed how far it's on edge, sk how much it's sliding sideways, gw half the width of the cut
        float pw,ed,sk,gw,D,wall,rimw,lug,fine;
        float inside(float x){ return 1.-smoothstep(gw-wall,gw+wall*.5,abs(x)); }
        float core(float x){ float a=abs(x); if(lug>.5){ float belt=1.-smoothstep(.17,.21,a),ski=1.-smoothstep(.03,.085,abs(a-.46)); return -(.020+.10*pw)*belt-(.018+.09*pw)*ski+(.006+.03*pw)*exp(-pow((a-.27)/.05,2.))+(.005+.03*pw)*exp(-pow((a-.57)/.04,2.)); }
          float tilt=mix(1.,.12+.88*smoothstep(-1.,.75,x/gw),ed*(1.-sk)*(1.-.45*pw)); return -D*inside(x)*tilt; }
        float rim(float x){ float r=(abs(x)-gw-wall*.8)/rimw; return exp(-r*r)*mix(1.,x<0.?1.7:.30,max(ed,sk)); }
        // Everything together, with the unevenness real snow has: slumped edges, lumps thrown out, crumbs, scratches from the base
        float relief(float x,vec2 w,float along){ float n1=vn(w*7.),n2=vn(w*21.+4.),x1=x+((n1-.5)*.6+(n2-.5)*.4)*(.012+.10*pw+.05*sk)*(.3+.7*fine);
          float h=core(x1)*(.45+.95*vn(vec2(along*.8,3.))),r=rim(x1),in1=inside(x1); if(lug>.5) return h+.007*(1.-pw*.5)*(1.-smoothstep(.15,.19,abs(x)))*sin(along*78.);
          h+=r*(D*.30+.010*sk)*mix(.85,.15+1.7*smoothstep(.25,.8,n1*.55+n2*.45),fine*mix(.45,1.,max(sk,pw))); float cr=smoothstep(.66,.90,vn(w*mix(44.,26.,pw))); h+=fine*cr*(.008+.016*pw)*r*max(sk,max(ed*.8,pw));
          h+=in1*(1.-pw)*((vn(vec2(x*85.,along*.5))-.5)*(.002+.010*sk)+(vn(vec2(x*26.,along*1.3))-.5)*.022*sk); return h+in1*pw*(n2-.5)*.020; }
        vec2 bump(vec2 p,float e){ float a=fbm(p),b=fbm(p+vec2(e,0.)),c=fbm(p+vec2(0.,e)); return vec2(b-a,c-a)/e; }
        void main(){ if(vI.w>9.){ foot(); return; } if(vI.y<.01) discard; float inn=vI.w>0.?-1.:1.; pw=vI.z; ed=clamp(abs(vI.w)*1.25,0.,1.); sk=vM.z; lug=vM.w; gw=max(.02,vM.x-(.10+.42*pw+.25*sk));
          ed=smoothstep(.08,1.,ed); D=mix(.021+.105*ed*(1.-sk)+.026*sk,.085+.075*ed,pw); wall=mix(.024+.022*ed+.035*sk,.085,pw); rimw=.036+.014*ed+.12*pw+.07*sk;
          vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec3 s=normalize(vec3(vS.x,0.,vS.z)),f=vec3(-s.z,0.,s.x); float along=vM.y,x=vI.x*vM.x*inn+(lug>.5?0.:((vn(vec2(along*1.1,9.))-.5)*.035+(vn(vec2(along*4.7,5.))-.5)*.016)*(1.+1.5*pw)),px=max(length(dFdx(vW.xz)),length(dFdy(vW.xz))); fine=1.-smoothstep(.012,.05,px*mix(1.,.6,max(pw,sk))); s*=inn; vec2 w=vW.xz;
          // Look down into it: the far wall shows and the near one hides, as it would with real depth
          float h=core(x); vec2 sl=vec2(dot(V,s),dot(V,f))/max(V.y,.30); for(int i=0;i<2;i++) h=mix(h,core(x+sl.x*h),.7); float x2=x+sl.x*h; w+=s.xz*sl.x*h; 
          float near=1.-smoothstep(.02,.12,px),e=max(.005+.012*pw,px*.8); float h0=relief(x2,w,along),hx=(relief(x2+e,w+s.xz*e,along)-h0)/e,hl=(relief(x2,w+f.xz*e,along+e)-h0)/e; vec2 hg=vec2(hx,hl); hg/=1.+mix(.32,.55,max(pw,sk))*length(hg);
          float a=abs(x2),n=vn(w*13.)*.6+vn(w*31.)*.4,in1=lug>.5?1.-smoothstep(.54,.64,a+(n-.5)*.08):inside(x2),spread=1.-smoothstep(gw+wall*.6,gw+wall+rimw*1.7,a+(n-.5)*rimw*1.6);
          float busy=max(max(ed,sk),pw),cov=smoothstep(0.,.5,vI.y)*max(in1*mix(.90,1.,busy),lug>.5?0.:spread*max(busy,.45))*(1.-smoothstep(.90,1.,abs(vI.x))); if(cov<.01) discard;
          // The same ground underneath as the slope around it, smoothed where the board has been
          vec2 g=texture2D(uGN,(vW.xz-vec2(${X0 - 1}.,${Z0 - 1}.))/vec2(${NX * CELL}.,${NZ * CELL}.)).rg; float f1=(1.-smoothstep(.25,1.6,px))*pw*(1.-.55*in1); if(f1>.02) g+=f1*(bump(vW.xz/5.5,.08)*.27+bump(vW.xz/19.+3.,.06)*.30); g+=(1.-in1)*(1.-pw)*bump(w*1.15,.09)*.05;
          g+=(s.xz*hg.x+f.xz*hg.y)*mix(.75,1.,near); vec3 nn=normalize(vec3(-g.x,1.,-g.y));
          // Its own walls shade it when the sun is low across the track
          float lx=dot(uSun,s),dark=0.; for(int i=1;i<5;i++){ float t=float(i)*(.018+.045*pw); dark=max(dark,clamp((core(x2+lx*t)-h-uSun.y*t)/(.012+.03*pw),0.,1.)); } float sh=shade(vW)*(1.-.75*dark);
          float ao=1.-clamp(-h0/(.06+.13*pw),0.,1.)*(.20+.05*pw); vec3 c=snowLight(nn,V,sh,ao); c+=uSunCol*pow(max(dot(nn,normalize(uSun+V)),0.),38.)*sh*(.05+.07*in1*(1.-pw));
          gl_FragColor=vec4(haze(c,vW),cov*smoothstep(740.,170.,d));
//END
}` });
    this.t = riders.map(() => { const g = new THREE.BufferGeometry(), at = (n, s) => { const b = new THREE.BufferAttribute(new Float32Array(PTS * 2 * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }; const t = { pos: at('position', 3), info: at('info', 4), side: at('side', 3), more: at('more', 4), s: 0, n: 0, lx: 1e9, lz: 0, w: .3, g, keys: new Array(PTS), last: new Map() };
      const ix = new Uint32Array(PTS * 6); for (let i = 0; i < PTS; i++) { const a = i * 2, b = (i + 1) % PTS * 2; ix.set([a, a + 1, b, b, a + 1, b + 1], i * 6); } g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(0, 0); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 20; scene.add(m); return t; });
    // Guests share one long ring of short strips; the oldest are written over
    const g = this.gg = new THREE.BufferGeometry(), at = (n, s) => { const b = new THREE.BufferAttribute(new Float32Array(GQ * 4 * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; }; this.ga = [at('position', 3), at('info', 4), at('side', 3), at('more', 4)]; const ix = new Uint32Array(GQ * 6); for (let i = 0; i < GQ; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(0, 0); this.gn = 0; const gm = new THREE.Mesh(g, mat); gm.frustumCulled = false; gm.receiveShadow = true; gm.renderOrder = 20; scene.add(gm);
  }
  guests(list, pl) {
    const from = this.gn; for (const p of list) { const dz = p.z - pl.z; if (dz < -70 || dz > 260 || p.v < 1) { p.tk = null; continue; } const e = Math.abs(p.lean), nx = Math.cos(p.heading), nz = -Math.sin(p.heading); if (!p.tk) { p.tk = { x: p.x, z: p.z, nx, nz, w: .055, s: 0 }; continue; }
      const k = p.tk; if (Math.hypot(p.x - k.x, p.z - k.z) < .9) continue; const slide = p.board ? .55 * e : .35 * e, w = p.board ? .13 - .03 * e + .30 * slide : .045 + .10 * slide, sg = Math.sign(p.lean), s1 = k.s + Math.hypot(p.x - k.x, p.z - k.z), pad = .10 + .25 * slide;
      for (const o of p.board ? [0] : [-.15, .15]) { const q = (this.gn % GQ) * 4; [[k, k.w + pad, 0], [{ x: p.x, z: p.z, nx, nz, s: s1 }, w + pad, 1]].forEach(([c, hw, b]) => { for (const u of [-1, 1]) { const x = c.x + c.nx * (o + u * hw), z = c.z + c.nz * (o + u * hw), i = q + b * 2 + (u > 0 ? 1 : 0); this.ga[0].setXYZ(i, x, this.w.sample(x, z, this.q).h, z); this.ga[1].setXYZW(i, u, .75, 0, sg * e); this.ga[2].setXYZ(i, c.nx, 0, c.nz); this.ga[3].setXYZW(i, hw, c.s, slide, 0); } }); this.gn++; }
      p.tk = { x: p.x, z: p.z, nx, nz, w, s: s1 }; }
    if (this.gn === from) return; const a = from % GQ, n = this.gn - from; for (const t of this.ga) { const s = t.itemSize * 4; if (a + n <= GQ) t.addUpdateRange(a * s, n * s); else { t.addUpdateRange(a * s, (GQ - a) * s); t.addUpdateRange(0, (a + n - GQ) * s); } t.needsUpdate = true; } this.gg.setDrawRange(0, Math.min(this.gn, GQ) * 6);
  }
  // Everyone has been moved: start each line afresh from here
  lift() { for (const t of this.t) t.lx = 1e9; }
  reset() { this.cells.clear(); for (const t of this.t) { t.n = 0; t.s = 0; t.keys.fill(undefined); t.last.clear(); t.lx = 1e9; t.g.setDrawRange(0, 0); } }
  // A boot print: one short piece of the shared ring
  print(x, z, heading, deep, big = 1) { const q = (this.gn % GQ) * 4, n = Math.sin(heading), c = Math.cos(heading), w = (.085 + .05 * deep) * big; for (const b of [0, 1]) for (const u of [-1, 1]) { const f = (b * 2 - 1) * (.16 + .05 * deep) * big, X = x + n * f + c * u * w, Z = z + c * f - n * u * w, i = q + b * 2 + (u > 0 ? 1 : 0); this.ga[0].setXYZ(i, X, this.w.sample(X, Z, this.q).h, Z); this.ga[1].setXYZW(i, u, .92, .35 + .65 * deep, (big > 1 ? 20 : 10) + b * 2); this.ga[2].setXYZ(i, c, 0, -n); } for (const t of this.ga) { t.addUpdateRange(q * t.itemSize, 4 * t.itemSize); t.needsUpdate = true; } this.gn++; this.gg.setDrawRange(0, Math.min(this.gn, GQ) * 6); }
  // Freshly groomed: old tracks under it are gone
  erase(at, rad) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of at) { x0 = Math.min(x0, x - rad); x1 = Math.max(x1, x + rad); z0 = Math.min(z0, z - rad); z1 = Math.max(z1, z + rad); }
    const wipe = (pos, info, n) => { const P = pos.array, I = info.array; for (let k = 0; k < n; k++) { const x = P[k * 3], z = P[k * 3 + 2]; if (x < x0 || x > x1 || z < z0 || z > z1 || !I[k * 4 + 1]) continue; if (at.some(q => Math.abs(q[0] - x) < rad && Math.abs(q[1] - z) < rad)) { I[k * 4 + 1] = 0; info.addUpdateRange(k * 4, 4); info.needsUpdate = true; } } };
    for (const t of this.t) wipe(t.pos, t.info, Math.min(t.n, PTS) * 2); wipe(this.ga[0], this.ga[1], Math.min(this.gn, GQ) * 4); for (const [x, z] of at) for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) this.cells.delete(this.key(x + a * 1.1, z + b * 1.1)); }
  key(x, z) { return Math.round(x / 1.2) * 100000 + Math.round(z / 1.2); }
  add(i, r) {
    if (r.lift?.phase === 'chair' || r.lift?.phase === 'seat') { this.t[i].lx = 1e9; return; }
    if (r.walk || r.sled?.K.cat) { if (r.walk && (r.foot || 0) !== r.footed) { r.footed = r.foot || 0; if (!r.deck && !r.air) { const e = r.lead ? 1 : -1, n = Math.sin(r.heading), c = Math.cos(r.heading), f = r.speed * .16; this.print(r.x + c * e * .10 + n * f, r.z - n * e * .10 + c * f, r.heading - e * .08, r.snow.powder); } } this.t[i].lx = 1e9; return; }
    const t = this.t[i], d = Math.hypot(r.x - t.lx, r.z - t.lz); if (d < .32) return; const cut = d > 4, k = t.n % PTS; if (cut && t.n) this.fade(t, (k + PTS - 1) % PTS); t.lx = r.x; t.lz = r.z;
    const pw = r.snow.powder, e = Math.abs(r.edge), sg = Math.sign(r.edge), sk = Math.max(r.skid * .8, r.brake), bite = clamp(e * 1.25, 0, 1), slide = clamp(sk * 1.15, 0, 1), wide = (.14 - .04 * bite * (1 - slide)) * (1 - pw) + (.16 + .06 * bite) * pw + slide * .46 + .34 * (r.dig || 0) * pw; t.w += (wide - t.w) * .4; t.k = (t.k || 0) + (slide - (t.k || 0)) * .4; t.s += cut ? 0 : d;
    const vx = r.vx, vz = r.vz, l = Math.hypot(vx, vz) || 1, sx = -vz / l, sz = vx / l, ox = r.x + sx * sg * .11 * Math.sin(e), oz = r.z + sz * sg * .11 * Math.sin(e);
    if (r.sled) t.k = 0; const half = r.sled ? .68 : t.w + .10 + .42 * pw + .25 * t.k;   // room at the sides for what gets thrown out
    const on = r.air || r.alt > .12 || cut || r.snow.wall > 0 ? 0 : clamp(.5 + .3 * r.load * Math.min(1, e + .3) + pw * .4, 0, 1) * (1 - (r.snow.rock || 0));
    for (const [j, u] of [[0, -1], [1, 1]]) { const x = ox + sx * u * half, z = oz + sz * u * half, h = this.w.sample(x, z, this.q); t.pos.setXYZ(k * 2 + j, x, h.h, z); t.info.setXYZW(k * 2 + j, u, on, pw, -sg * Math.min(1, e)); t.side.setXYZ(k * 2 + j, sx, 0, sz); t.more.setXYZW(k * 2 + j, half, t.s, t.k, r.sled ? 1 : 0); }
    for (const a of [t.pos, t.info, t.side, t.more]) { a.addUpdateRange(k * 2 * a.itemSize, 2 * a.itemSize); a.needsUpdate = true; }
    // Once the line is as long as it can be, the newest writes over the oldest. The two ends would be joined up, so the next piece is folded onto this one and the one after it hidden
    if (t.n >= PTS - 3) { const a = (k + 1) % PTS; for (const j of [0, 1]) { const u = k * 2 + j; t.pos.setXYZ(a * 2 + j, t.pos.getX(u), t.pos.getY(u), t.pos.getZ(u)); } t.pos.addUpdateRange(a * 6, 6); this.fade(t, a); this.fade(t, (k + 2) % PTS); }
    const old = t.keys[k], key = on ? this.key(r.x, r.z) : undefined; if (old !== undefined && t.last.get(old) === k) { t.last.delete(old); if (this.cells.get(old) === i) this.cells.delete(old); } t.keys[k] = key; if (on) { this.cells.set(key, i); t.last.set(key, k); }
    t.n++; t.g.setDrawRange(0, t.n >= PTS - 2 ? PTS * 6 : Math.max(0, (t.n - 1) * 6));
  }
  fade(t, k) { t.info.setY(k * 2, 0); t.info.setY(k * 2 + 1, 0); t.info.addUpdateRange(k * 8, 8); t.info.needsUpdate = true; }
  // Whose line is this? Returns a rider index other than `me`, or -1
  whose(x, z, me) { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const i = this.cells.get(this.key(x + a * 1.1, z + b * 1.1)); if (i !== undefined && i !== me) return i; } return -1; }
}
