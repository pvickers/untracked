// Resort guests: one skier and one boarder shape, baked in nine poses and drawn as instances.
import * as THREE from 'three';
import { propMaterial } from './scene.js';
import { shapes, REST, LEN, BONES } from './body.js';
import { RiderModel, boneOf, frameOf, ik } from './rider.js';
import { clamp, smooth } from './mountain.js';
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const STAND = 7, SIT = 8, WALK = 9; const POSES = 13;   // four moments of a walking stride at the end

function boxInto(o, m, sx, sy, sz, id, at) { const g = new THREE.BoxGeometry(sx, sy, sz); if (at) g.translate(...at); rigid(o, g, m, () => id); }
// A ski or a board: narrow at the waist, wide and turned up at the ends, with a steel edge between top and base. `n` slices, more near the tips
const SKI = { half: .86, waist: .041, tip: .058, tail: .051, y: .008, top: 16, up: t => t > .74 ? .115 * ((t - .74) / .26) ** 1.8 : t < -.93 ? .02 * ((-t - .93) / .07) : 0, end: [.14, .05] };
const BOARD = { half: .78, waist: .125, tip: .149, tail: .147, y: .008, top: 22, up: t => { const a = Math.abs(t); return a > .76 ? .10 * ((a - .76) / .24) ** 1.8 : 0; }, end: [.2, .2] };
function plank(o, m, K, n) {
  const p = [], t = [], ix = [], q = v(), nm = [], put = (x, y, z, a, b, c, id) => { p.push(x, y, z); nm.push(a, b, c); t.push(id); };
  for (let i = 0; i <= n; i++) { const s = i / n * 2 - 1, u = Math.sign(s) * (1 - (1 - Math.abs(s)) ** 1.7), e = u > 0 ? K.end[0] : K.end[1], a = Math.abs(u), wide = u > 0 ? K.tip : K.tail, k = Math.min(1, a / (1 - e)), w = (K.waist + (wide - K.waist) * k * k) * Math.sqrt(Math.max(0, 1 - Math.max(0, (a - 1 + e) / e) ** 2)) + .003, y = K.up(u), z = u * K.half, d = (K.up(Math.min(1, u + .01)) - K.up(Math.max(-1, u - .01))) / (.02 * K.half), l = 1 / Math.hypot(1, d);
    for (const x of [-w, w]) put(x, y + K.y, z, 0, l, -d * l, K.top); for (const x of [-w, w]) put(x, y - .006, z, 0, -l, d * l, 19); for (const x of [-w, w]) { put(x, y - .006, z, Math.sign(x), 0, 0, 20); put(x, y + K.y, z, Math.sign(x), 0, 0, 20); }
    if (i < n) { const b = i * 8, f = (a, c, d, e) => ix.push(b + a, b + c, b + d, b + d, b + c, b + e); f(0, 8, 1, 9); f(3, 11, 2, 10); f(4, 12, 5, 13); f(7, 15, 6, 14); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nm, 3)); g.setIndex(ix); let c = 0; rigid(o, g, m, () => t[c++]);
}
// What holds the boots on. Only on people near enough to see it. Skis: a toe piece and a heel piece. Boards: a plate, a back for the calf and two straps
const SKIBIND = [[.050, .010, .40, 0, .013, -.05], [.056, .040, .070, 0, .034, .125], [.030, .018, .040, 0, .056, .105], [.052, .052, .085, 0, .040, -.235], [.026, .020, .060, 0, .070, -.215]];
const STRAPS = [[.150, .014, .27, 0, -.110, .02], [.112, .200, .014, 0, .005, -.128], [.152, .018, .040, 0, .052, .035], [.010, .125, .036, .072, -.010, .015], [.010, .125, .036, -.072, -.010, .015], [.138, .016, .034, 0, -.020, .125], [.010, .080, .030, .067, -.060, .118], [.010, .080, .030, -.067, -.060, .118]];
const bind = (o, m, list) => { for (const [a, b, c, x, y, z] of list) boxInto(o, m, a, b, c, 21, [x, y, z]); };
function rigid(o, g, m, id) { const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.tint, a = v(), nm = new THREE.Matrix3().setFromMatrix4(m), base = o.p.length / 3; for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); const k = id(a.x, a.y, a.z); o.q.push(a.x, a.y, a.z); a.applyMatrix4(m); o.p.push(a.x, a.y, a.z); a.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); o.n.push(a.x, a.y, a.z); o.t.push(t ? t.getX(i) : 1, k); } for (const q of g.index.array) o.i.push(base + q); }
function skinned(o, g, bones, inv, id, cut) { const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.tint, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, base = o.p.length / 3, M = bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b, inv[i])), a = v(), b = v(), c = v();
  for (let i = 0; i < p.count; i++) { b.set(0, 0, 0); c.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = sw.array[i * 4 + k]; if (w < .001) continue; const m = M[si.array[i * 4 + k]]; b.addScaledVector(a.fromBufferAttribute(p, i).applyMatrix4(m), w); c.addScaledVector(a.fromBufferAttribute(n, i).transformDirection(m), w); } c.normalize(); if (cut) b.addScaledVector(c, -.030 * smooth(.735, .80, p.getY(i))); o.p.push(b.x, b.y, b.z); o.n.push(c.x, c.y, c.z); o.t.push(t.getX(i), id(p.getX(i), p.getY(i), p.getZ(i))); o.q.push(p.getX(i), p.getY(i), p.getZ(i)); } const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) if (!cut || Math.min(p.getY(ix[i]), p.getY(ix[i + 1]), p.getY(ix[i + 2])) < cut) o.i.push(base + ix[i], base + ix[i + 1], base + ix[i + 2]); }
// ids: 0 jacket, 1 jacket dark, 2 pants, 3 helmet, 4 black, 5 face covering, 6 ski, 7 lens, 8 boot, 9 base, 10 edge, 11 binding, 12 board, 13 pole. +10 marks gear that can be left off
const jid = () => 0;
function gather(sh, B, inv, head, feet, hands) { const o = { p: [], n: [], t: [], i: [], q: [] }; skinned(o, sh.reg.jacket, B, inv, jid); skinned(o, sh.reg.pants, B, inv, () => 2, .92); rigid(o, sh.rigid.helmet, head, () => 3); rigid(o, sh.rigid.lens, head, () => 7); rigid(o, sh.rigid.buff, head, () => 5); for (const f of feet) rigid(o, sh.rigid.boot, f, () => 8); for (const h of hands) rigid(o, sh.rigid.glove, h, () => 4); return o; }

function boarderPose(rm, sh, inv, i, far) {
  const L = i < 7 ? (i / 6 * 2 - 1) : 0; if (i >= WALK) i = STAND; if (i === SIT) return skierPose(sh, inv, i, true, far);
  for (const k in rm.sp) { rm.sp[k].x = null; rm.sp[k].v = 0; } rm.py = null; rm.N = null; const r = { vy: 0, heading: 0, air: false, fall: 0, brake: 0, edge: L * .95, speed: i === STAND ? 0 : 9, crouch: .25 + .25 * Math.abs(L), tuck: 0, spin: 0, load: 1.2 };
  for (let k = 0; k < 50; k++) rm.pose({ x: 0, y: 0, z: 0 }, r, { hx: 0, hz: 0, powder: 0 }, .05, 1);
  const m = rm.m, o = gather(sh, BONES.map(n => rm.bones[n].matrix), inv, m.helmet.matrix, [m.bootF.matrix, m.bootR.matrix], [m.handF.matrix, m.handR.matrix]);
  plank(o, m.board.matrix, BOARD, far ? 8 : 18); if (!far) for (const f of [m.bootF, m.bootR]) bind(o, f.matrix, STRAPS); return o;
}
// Skiers face down the hill: hips inside the turn, shoulders level, hands forward with poles
function skierPose(sh, inv, i, board, far) {
  const gait = i >= WALK ? (i - WALK) * Math.PI / 2 : -1, step = k => gait < 0 ? 0 : k * Math.cos(gait), swing = k => gait < 0 ? 0 : Math.max(0, -k * Math.sin(gait)), sit = i === SIT, stand = i === STAND || gait >= 0, L = sit || stand ? 0 : i / 6 * 2 - 1, a = L * .85, X = v(1, 0, 0), Y = v(0, 1, 0), Z = v(0, 0, 1), roll = (q, w) => q.clone().applyAxisAngle(Z, w);
  const U = roll(Y, a * .78), side = roll(X, a * .78), hip = sit ? v(0, .13, -.02) : stand ? v(0, gait < 0 ? .90 : .885 - .022 * Math.abs(Math.cos(gait)), -.01) : U.clone().multiplyScalar(.80 - .06 * Math.abs(L)).add(v(0, 0, -.12));
  const spine = sit ? v(0, 1, -.10).normalize() : stand ? v(0, 1, .06).normalize() : roll(v(0, Math.cos(.52), Math.sin(.52)), a * .32), neck = hip.clone().addScaledVector(spine, .5), tx = X.clone().addScaledVector(spine, -spine.x).normalize(), tz = v().crossVectors(tx, spine), B = {};
  B.pelvis = frameOf(side.clone(), v().crossVectors(Z, side), Z.clone(), hip); B.chest = frameOf(tx, spine, tz, neck); const feet = [], hands = [], inC = (x, y, z) => neck.clone().addScaledVector(tx, x).addScaledVector(spine, y).addScaledVector(tz, z);
  for (const [e, k] of [['F', 1], ['R', -1]]) { const inner = -Math.sign(L) === k ? Math.abs(L) : 0, tilt = roll(Y, a), fx = roll(X, a), fz = sit ? v(0, -.12, 1).normalize() : Z, fy = sit ? v().crossVectors(fz, X) : tilt, fxx = sit ? X.clone() : fx;
    const foot = gait >= 0 ? v(k * .10, .125 + .10 * swing(k), .29 * step(k)) : sit ? v(k * (board ? .10 : .12), -.33, .50 + (board ? .2 * k : 0)) : v(k * (stand ? .11 : .15) - Math.sin(a) * .03, .125 + .06 * inner, .10 * inner - .10 * Math.abs(L) * (1 - inner) * .4), ank = foot.clone(), h = hip.clone().addScaledVector(side, .085 * k), q = ik(h, ank, LEN.thigh, LEN.shin, v(k * .12, sit ? .8 : 0, 1)); B['thigh' + e] = boneOf(h, q.m, q.h); B['shin' + e] = boneOf(q.m, ank, q.h);
    feet.push(board && sit ? frameOf(v(0, 0, -k * 0 - 1), v(0, 1, 0), v(1, 0, 0), ank) : frameOf(fxx, fy, fz, ank));
    const s = inC(.19 * k, -.07, 0), w = sit ? inC(.17 * k, -.42, .30) : stand ? inC(.27 * k, gait < 0 ? -.50 : -.47, gait < 0 ? .14 : .08 - .24 * step(k)) : inC(.36 * k, -.36 + .05 * k * L, .36), g = ik(s, w, LEN.arm, LEN.fore, spine.clone().multiplyScalar(-.7).addScaledVector(tz, -.5).addScaledVector(tx, .5 * k)); B['arm' + e] = boneOf(s, g.m, g.h); B['fore' + e] = boneOf(g.m, w, g.h);
    const hy = v().subVectors(w, g.m).normalize(), palm = tx.clone().multiplyScalar(-k); palm.addScaledVector(hy, -palm.dot(hy)).normalize(); hands.push(frameOf(v().crossVectors(hy, palm), hy, palm, w)); }
  const hf = v(-a * .35, -.12, 1).normalize(), hx = v().crossVectors(Y, hf).normalize(), hu = v().crossVectors(hf, hx), hd = neck.clone().addScaledVector(spine, .075).addScaledVector(hu, .098).addScaledVector(hf, .03), o = gather(sh, BONES.map(n => B[n]), inv, frameOf(hx, hu, hf, hd), feet, hands);
  if (board) { plank(o, frameOf(v(1, 0, 0), v(0, 1, 0), v(0, 0, 1), v(0, -.45, .50)), BOARD, far ? 8 : 18); if (!far) for (const f of feet) bind(o, f, STRAPS); return o; }
  for (const f of feet) { const m = f.clone().multiply(new THREE.Matrix4().makeTranslation(0, -.118, .08)); plank(o, m, SKI, far ? 7 : 14); if (!far) bind(o, m, SKIBIND); }
  for (const [j, k] of [[0, 1], [1, -1]]) { const w = v().setFromMatrixPosition(hands[j]).addScaledVector(v().setFromMatrixColumn(hands[j], 1), .07), d = (sit ? v(0, -.25, 1) : stand ? v(.1 * k, -1, .12) : v(.16 * k, -.62, -.78)).normalize(), px = v().crossVectors(d, Math.abs(d.y) > .9 ? X : Y).normalize(); const pole = frameOf(px, d, v().crossVectors(px, d), w.addScaledVector(d, .42)); boxInto(o, pole, .013, 1.08, .013, 23); if (!far) { boxInto(o, pole, .075, .007, .075, 23, [0, .47, 0]); boxInto(o, pole, .026, .13, .026, 23, [0, -.47, 0]); } }
  return o;
}
// Pad so skier and boarder riding/sitting poses share one vertex layout
function bake(kind, scale, far) {
  const sh = shapes(scale), rm = new RiderModel(new THREE.Group(), { color: 1, pants: 1, coarse: scale }), inv = rm.inverse, P = []; for (let i = 0; i < POSES; i++) P.push(kind === 'boarder' ? boarderPose(rm, sh, inv, i, far) : skierPose(sh, inv, i, false, far));
  const n = Math.max(...P.map(o => o.p.length / 3)), W = 2048, rows = Math.ceil(n / W), pos = new Float32Array(W * rows * POSES * 4), nor = new Float32Array(W * rows * POSES * 4); const big = P[0], tint = [], rest = [];
  P.forEach((o, k) => { const off = W * rows * k * 4; for (let i = 0; i < n; i++) { const s = Math.min(i, o.p.length / 3 - 1); pos.set([o.p[s * 3], o.p[s * 3 + 1], o.p[s * 3 + 2], 0], off + i * 4); nor.set([o.n[s * 3], o.n[s * 3 + 1], o.n[s * 3 + 2], 0], off + i * 4); } });
  for (let i = 0; i < n; i++) { const s = Math.min(i, big.p.length / 3 - 1); tint.push(big.t[s * 2], big.t[s * 2 + 1], 0, 1); rest.push(big.q[s * 3], big.q[s * 3 + 1], big.q[s * 3 + 2]); }
  const T = a => { const t = new THREE.DataTexture(a, W, rows * POSES, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P[STAND].p.length / 3 >= n ? P[STAND].p : new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(.577), 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 4)); g.setAttribute('iQ', new THREE.Float32BufferAttribute(rest, 3)); g.setIndex(big.i); return { g, uPos: { value: T(pos) }, uNor: { value: T(nor) }, uRows: { value: rows }, tris: big.i.length / 3 };
}
const VHEAD = `uniform highp sampler2D uPos,uNor; uniform int uRows; attribute vec4 iPose; attribute vec3 iA,iB,iC,iQ; varying vec3 vA,vB,vK,vQ; varying vec2 vI;
  vec3 vat(highp sampler2D s,float k){ return texelFetch(s,ivec2(gl_VertexID%2048,int(k)*uRows+gl_VertexID/2048),0).xyz; }`;
const DEFORM = `p.xyz=mix(vat(uPos,iPose.x),vat(uPos,iPose.y),iPose.z); N0=normalize(mix(vat(uNor,iPose.x),vat(uNor,iPose.y),iPose.z)); if(iPose.w>.5&&tint.g>9.5||iPose.w>1.5&&(tint.g==3.||tint.g==5.||tint.g==7.)) p.xyz=vec3(0.,.4,0.); vI=vec2(iPose.w,iPose.x>7.5?.0:.5); vA=iA; vB=iB; vK=iC; vQ=iQ;`;
// Folds that follow the body, and thin lines for stitching
const CLOTH = `float ln(float d,float w){ return 1.-smoothstep(w*.5,w,abs(d)); }
  float folds(vec3 p){ float w=(vn(p.xy*.35+p.z*.3)-.5)*4.; float a=vn(vec2(p.y+w,p.x*.5+p.z*.5)),b=vn(vec2(p.y*.7-p.x*.6+w,p.z*.7+9.)); return max(1.-abs(a*2.-1.),(1.-abs(b*2.-1.))*.85); }
  vec3 dent(vec3 n,vec3 w,float h){ vec3 a=dFdx(w),b=dFdy(w),r1=cross(b,n),r2=cross(n,a); float d=dot(a,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*n-g); }`;
// Everyone's jacket is one of six cuts, picked by its colours: yoke, two-tone, chest band, plain shell, quilted down, long parka
const FRAG = `float id=vC.g>9.5?vC.g-10.:vC.g; vec3 q=vQ,fq=fwidth(vQ); float ax=abs(q.x),dd=distance(cameraPosition,vW),fine=1.-smoothstep(14.,34.,dd),seam=0.,h=0.,snowy=0.; float who=fract(dot(vA,vec3(41.3,17.9,63.1))+dot(vK,vec3(23.7,71.3,11.9))+dot(vB,vec3(9.1,33.7,51.3))); float st=floor(fract(dot(vA,vec3(37.1,91.7,53.3))+dot(vK,vec3(17.7,29.1,71.9)))*6.); vec3 dk=mix(vA*.28,vec3(.028,.031,.036),.35),c;
  if(id<.5){ float back=q.z<0.?1.:0.,arm=smoothstep(.0,.006,ax-.168-max(0.,1.2-q.y)*.12); c=vA;
    if(vI.x<1.5){
      if(st<.5){ float y=q.y+ax*.14-1.228+.015*back; c=mix(c,dk,smoothstep(-.003,.003,y)*(1.-arm)); seam=max(seam,ln(y,.005)*(1.-arm)); }
      else if(st<1.5){ float y=q.y-1.06+ax*.10; c=mix(c,mix(vK,vB,.3),smoothstep(.003,-.003,y)); seam=max(seam,ln(y,.005)); }
      else if(st<2.5){ float y=q.y+ax*.10; c=mix(c,mix(vK,vec3(.75),.35),step(1.075,y)*step(y,1.150)*(1.-arm)); c=mix(c,dk,step(1.045,y)*step(y,1.066)*(1.-arm)); c=mix(c,dk,arm*step(.42,ax)); }
      else if(st>3.5&&st<4.5){ float y=fract(q.y*13.5+ax*.6),z=fract(ax*13.5); float g=arm>.5?abs(z-.5)*2.:abs(y-.5)*2.; h+=(1.-g*g*g)*.012; seam=max(seam,smoothstep(.90,1.,g)*.8); }
      else if(st>4.5) c=mix(c,dk,smoothstep(1.31,1.316,q.y)*(1.-arm)); else c=mix(c,dk,arm*smoothstep(.30,.304,ax)*(1.-smoothstep(.34,.344,ax)));
      seam=max(seam,ln(ax-.170,.005)*step(1.2,q.y)); seam=max(seam,(1.-arm)*ln(ax-.155,.004)*.6*step(q.y,1.2));
      if(q.z>0.){ float zip=ln(q.x,.007)*step(ax,.02); c=mix(c,vec3(.03),zip); seam=max(seam,ln(ax-.016,.003)); float pk=max(abs(ax-.098)-.045,abs(q.y-.93-ax*.35)-.010); c=mix(c,dk,1.-smoothstep(-.001,.002,pk)); seam=max(seam,ln(pk,.004)); if(st>2.5){ float cp=max(abs(q.x+.085)-.004,abs(q.y-1.16)-.045); c=mix(c,vec3(.03),1.-smoothstep(-.001,.002,cp)); } }
      float hem=1.-smoothstep(.735,.739,q.y); c=mix(c,dk,hem*(1.-arm)); float cuff=smoothstep(.505,.508,ax); c=mix(c,dk,cuff*arm); seam=max(seam,ln(ax-.500,.004)*arm);
      if(q.x>.2&&vI.x<1.5) { float ps=max(abs(ax-.445)-.022,abs(q.z-.01)-.034); c=mix(c,vec3(.80,.80,.76),(1.-smoothstep(0.,.002,ps))*step(1.22,q.y)*.85); }
    } else { c=vA; c*=1.-.18*smoothstep(.35,.65,vn(vec2(q.x*210.,q.y*260.)))*fine; float neck=ln(q.y-1.435+.4*max(q.z,0.),.010); seam=max(seam,neck*.6); if(vI.x>2.5){ float ap=step(ax,.150-.35*max(0.,q.y-1.05))*step(.02,q.z)*step(q.y,1.235)*step(.70,q.y); c=mix(c,vec3(.035,.080,.055),ap); float sp=(1.-smoothstep(.010,.012,abs(ax-.075-.10*max(0.,q.y-1.235))))*step(1.235,q.y)*step(0.,q.z); c=mix(c,vec3(.035,.080,.055),sp); float bp=max(abs(q.x)-.055,abs(q.y-1.12)-.035); seam=max(seam,ln(bp,.004)*ap); seam=max(seam,ln(q.y-.985,.006)*ap); } else seam=max(seam,ln(ax-.170,.005)*step(1.2,q.y)*.7); }
    snowy=.30*smoothstep(.95,.78,q.y)+.10; }
  else if(id<2.5){ c=vB; float ks=max(abs(ax-.27)-.075,abs(q.y-.50)-.10); seam=ln(q.z+.005,.004)*step(.12,ax)*step(q.y,.85); if(q.z>.08){ c=mix(c,c*.74,1.-smoothstep(-.002,.002,ks)); seam=max(seam,ln(ks,.004)); } float pk=max(abs(q.z-.01)-.055,abs(q.y-.70)-.075); if(ax>.17){ seam=max(seam,ln(pk,.004)); seam=max(seam,ln(q.y-.745,.004)*step(pk,0.)); } float gu=1.-smoothstep(.19,.195,q.y); c=mix(c,c*.55,gu); snowy=(.04+.62*smoothstep(.60,.16,q.y)); if(vI.x>2.5&&q.z>.0&&q.y>.52) c=vec3(.035,.080,.055); }
  else if(id<3.5){ c=vK; float strap=(1.-smoothstep(.017,.019,abs(q.y-.004)))*step(q.z,.085); c=mix(c,vec3(.03),strap); c=mix(c,vA,strap*(1.-smoothstep(.004,.005,abs(q.y-.004)))); float vt=0.; for(int i=0;i<3;i++){ vec2 e=vec2(ax-.034-.004*float(i),q.z-.055+.055*float(i)); vt=max(vt,1.-smoothstep(.85,1.05,length(e/vec2(.0085,.020)))); } c=mix(c,vec3(.02),vt*step(.07,q.y)); float pad=1.-smoothstep(.95,1.02,length(vec2((q.y+.052)/.042,(q.z+.014)/.050))); c=mix(c,vec3(.03),pad*step(.07,ax)); }
  else if(id<4.5){ c=vI.x>1.5?vK:mix(vec3(.022,.024,.027),vB*.5,.25); if(vI.x<1.5) seam=max(ln(q.y-.005,.004),ln(q.y+.045,.003)*.6); }
  else if(id<5.5) c=mix(vA*.20+.01,vK*.45,step(.5,fract(st*.5))*step(.45,fract(q.y*16.)));
  else if(id>6.5&&id<7.5) c=vec3(.02);
  else if(id<6.5||id>11.5&&id<12.5){ // The top of a ski or board: one of six designs in their colours, a maker's mark, screws and a little snow
    bool brd=id>11.; float U=q.x/(brd?.136:.049),au=abs(U),z=q.z/(brd?.78:.86),az=abs(z),aa=.004+fq.z,au2=.02+fq.x/(brd?.136:.049)*.8,d=floor(fract(who*13.)*6.); vec3 a=mix(vK*.7+.05,vA,step(.5,fract(who*7.))),b=dot(a,vec3(.3,.6,.1))>.22?vec3(.030,.034,.040):vec3(.74,.75,.74),e=mix(vA,vK,step(.5,fract(who*7.)));
    float k=0.,k2=0.; if(d<.5){ k=smoothstep(-aa,aa,az-.60+U*.05); k2=smoothstep(-aa,aa,az-.545+U*.05)-k; } else if(d<1.5){ k=1.-smoothstep(.30-au2,.30+au2,au); k2=(1.-smoothstep(.07-au2,.07+au2,abs(au-.55)))*min(1.,.14/au2); } else if(d<2.5){ float w=abs(fract(z*2.4+U*.22)-.5); k=smoothstep(.25-aa*3.-au2*.2,.25+aa*3.+au2*.2,w)*smoothstep(.12,.13,az); } else if(d<3.5) k=smoothstep(-.7,.75,z+U*.06); else if(d<4.5){ float w=abs(fract(z*3.1)-.5)*2.; float ab=aa*6.+au2; k=smoothstep(-ab,ab,w*.9-au+.05)*step(0.,z); k2=smoothstep(-ab,ab,w*.9-au-.25)*step(0.,z); } else { k=smoothstep(-au2,au2,U); k2=(1.-smoothstep(.06-au2,.06+au2,au))*min(1.,.12/au2); }
    c=mix(a,b,k); c=mix(c,e,clamp(k2,0.,1.)); float m1=(z+(brd?.60:.56)+U*.02)*(brd?17.:21.),mk=step(au,.52)*step(abs(m1),1.5)*step(abs(fract(m1+.5)-.5),.27)*step(U*sign(sin(floor(m1+.5)*2.+1.)),.20); float sm=fine*(1.-smoothstep(.006,.022,max(fq.z,fq.x*.5))); c=mix(c,mix(b,a,k),mk*sm); if(brd){ float sc=1.-smoothstep(.0045,.0060,length(vec2(abs(q.x)-.020,fract(az*19.5)/25.-.020))); c=mix(c,vec3(.45),sc*step(.10,az)*step(az,.20)*sm); }
    c=mix(c,vec3(.03),smoothstep(.93,.97,au)*.7*sm); float du=vn(vec2(q.x*30.,q.z*9.)+who*40.)*.7+vn(vec2(q.x*90.,q.z*60.)+who*17.)*.3; c=mix(c,vec3(.80,.84,.90),smoothstep(.62,.85,du+(brd?.04:0.))*.6); }
  else if(id>8.5){ if(id<9.5) c=mix(vec3(.03),vA*.5,step(.5,fract(who*5.))*.8); else if(id<10.5) c=vec3(.30,.32,.35); else if(id<11.5){ c=vec3(.040,.043,.050); c=mix(c,vK*.75,step(.045,q.y)*step(q.y,.09)*step(.5,fract(who*3.))*.85); } else { c=mix(vec3(.42,.44,.47),mix(vA,vec3(.03),.3),step(.3,fract(who*11.))*step(-.05,q.y)); c=mix(c,vec3(.02),max(step(q.y,-.40),step(.455,q.y)*step(q.y,.49))); } }
  else { c=vec3(.026,.028,.032); float b=(1.-smoothstep(.10,.16,abs(fract(q.y*19.)-.5)))*step(.0,q.y)*step(q.y,.17)*step(.02,q.z); c=mix(c,vec3(.24,.25,.27),b*step(ax,.052)); c=mix(c,vK*.6,(1.-smoothstep(.004,.006,abs(q.y+.07)))); snowy=.45*smoothstep(.06,-.10,q.y); }
  if(id<2.5&&fine>.01){ float big=folds(q*9.),small=folds(q*23.+3.); h+=(big*.0060+small*.0022)*(st>3.5&&st<4.5&&id<.5?.45:1.); n=dent(n,vW,(h-seam*.0025)*fine); c*=1.+.16*(big-.5)*fine; c*=1.+.10*(vn(q.xy*260.+q.z*190.)-.5)*fine; }
  c*=1.-.45*seam*fine; float sn=snowy>.0&&vI.x<.5?smoothstep(.62,.80,vn(q.xy*31.+q.z*23.+who*40.)*.65+snowy*.45)*.8:0.; c=mix(c,vec3(.80,.84,.90),sn); float sh=shade(vW),up=n.y*.5+.5;
  col=c*(uSunCol*(max(dot(n,uSun),0.)*.95+.03)*sh*.40+(uAmb*mix(1.05,.72,up)+uSunCol*(1.-up)*.115*mix(.35,1.,sh))*vC.r); float rim=pow(1.-max(dot(n,view),0.),3.); if(id<2.5) col+=c*uAmb*rim*.35*vC.r+uSunCol*pow(max(dot(n,normalize(uSun+view)),0.),9.)*sh*.010; if(id>2.5&&!(id>3.5&&id<4.5&&vI.x>1.5)){ vec3 r=reflect(-view,n); float fr=pow(rim,1.33),g=id>6.5&&id<7.5?.5:id>5.5&&id<6.5||id>11.5&&id<12.5?.06:id>9.5&&id<10.5?.25:.035; col+=skyCol(vec3(r.x,abs(r.y),r.z))*g*(.3+2.*fr)+uSunCol*pow(max(dot(n,normalize(uSun+view)),0.),60.)*sh*g; }`;

export class Crowd {
  constructor(scene, max = 170) {
    this.sets = {}; this.tris = {}; for (const kind of ['skier', 'boarder']) this.sets[kind] = [[2.0, 44], [3.6, max]].map(([scale, cap], far) => {
      const b = bake(kind, scale, far), g = b.g, at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }, a = { pose: at('iPose', 4), A: at('iA', 3), B: at('iB', 3), C: at('iC', 3) }, un = { uPos: b.uPos, uNor: b.uNor, uRows: b.uRows };
      const m = new THREE.InstancedMesh(g, propMaterial(FRAG, { defines: { VC: '', VAT: '' }, uniforms: un, vhead: VHEAD, deform: DEFORM, head: 'varying vec3 vA,vB,vK,vQ; varying vec2 vI;' + CLOTH }), cap); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = !far; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.customDepthMaterial = new THREE.ShaderMaterial({ uniforms: un, vertexShader: `${VHEAD} attribute vec4 tint; void main(){ vec4 p=vec4(position,1.); vec3 N0; ${DEFORM} gl_Position=projectionMatrix*viewMatrix*instanceMatrix*p; }`, fragmentShader: '#include <packing>\nvoid main(){ gl_FragColor=packDepthToRGBA(gl_FragCoord.z); }' });
      scene.add(m); this.tris[kind + far] = b.tris; return { m, a, cap }; }); this.o = new THREE.Matrix4(); this.c = new THREE.Color();
  }
  begin(cam) { this.cam = cam; for (const k in this.sets) for (const s of this.sets[k]) s.n = 0; }
  // One person: origin matrix, poses to blend, gear off?, three colours
  add(board, m, a, b, t, bare, cols) { const e = m.elements, d = Math.hypot(e[12] - this.cam.x, e[14] - this.cam.z); if (d > 620) return; const S = this.sets[board ? 'boarder' : 'skier']; let s = S[d < 38 ? 0 : 1]; if (s.n >= s.cap) s = S[1]; if (s.n >= s.cap) return; const i = s.n++; s.m.setMatrixAt(i, m); s.a.pose.setXYZW(i, a, b, t, +bare || 0); let k = 0; for (const n of ['A', 'B', 'C']) { this.c.set(cols[k++]); s.a[n].setXYZ(i, this.c.r, this.c.g, this.c.b); } }
  end() { for (const k in this.sets) for (const s of this.sets[k]) { s.m.count = s.n; if (s.n) { s.m.instanceMatrix.needsUpdate = true; for (const n in s.a) s.a[n].needsUpdate = true; } } }
}
export const leanPose = l => { const f = clamp((l / .85 + 1) * 3, 0, 5.999), a = f | 0; return [a, a + 1, f - a]; };
