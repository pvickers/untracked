// Trees and rocks as you see them from a few metres away. Further off, the simpler ones in scene.js take over at the same spot and the same size.
import * as THREE from 'three';
import { rng, noise, smooth, clamp } from './mountain.js';
export const NEAR = { tree: 26, rock: 42 };
// Goes in the far version's vertex shader: step aside where the near one is being drawn
export const aside = d => `if(distance(instanceMatrix[3].xyz,cameraPosition)<${d.toFixed(1)}) p.xyz=vec3(0.);`;
const beyond = d => `if(distance(instanceMatrix[3].xyz,cameraPosition)>=${d.toFixed(1)}) p.xyz=vec3(0.);`;
// No two rocks quite alike
export const SHAPE = `{ float q1=fract(instanceMatrix[3].x*.131),q2=fract(instanceMatrix[3].z*.173); vec3 k=vec3(.86+.30*q1,.84+.34*q2,1.12-.26*q1); p.xyz*=k; N0=normalize(N0/k); }`;

// --- Rock: planes knocked off a boulder, ledges where the layers show, chips along the edges
const P = Array.from({ length: 13 }, (_, i) => { const h = k => { const s = Math.sin(i * 12.9 + k * 78.2) * 43758.5; return s - Math.floor(s); }, a = h(1) * 6.283, b = h(2) * 1.7 - .55; return [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b), .60 + .25 * h(3)]; });
function radius(x, y, z, fine) {
  let m = 1.02; for (const [a, b, c, lim] of P) { const d = x * a + y * b + z * c; if (d > .05) { const q = lim / d, h = Math.max(.05 - Math.abs(m - q), 0) / .05; m = Math.min(m, q) - h * h * .0125; } }
  const lay = (y * m + .18 * x) * 6.5 + noise(x * 2.1, z * 2.1) * 1.2, f = lay - Math.floor(lay); m += (smooth(.0, .22, f) - smooth(.80, 1, f)) * .020 + noise(x * 2.7 + 5, z * 2.7 + y * 2.2) * .050;
  if (fine) { m += noise(x * 9 + y * 6, z * 9 - y * 4) * .014 + noise(x * 21 + y * 13, z * 21 + y * 9) * .006; const c = Math.abs(noise(x * 3.1 + y * 1.7 + 9, z * 3.1 - y * 2.2)); m -= .030 * smooth(.055, 0, c); }
  return m;
}
export function rockGeo(detail, fine) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, n = g.attributes.normal, t = new Float32Array(p.count * 4), at = (d, o) => { d.normalize(); return o.copy(d).multiplyScalar(radius(d.x, d.y, d.z, fine)).multiply(K); }, K = new THREE.Vector3(1, .85, 1.15), V = () => new THREE.Vector3(), d = V(), a = V(), b = V(), c = V(), u = V(), w = V(), q = V(), e = fine ? .022 : .09;
  for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); u.set(-d.z, 0, d.x); if (u.lengthSq() < .001) u.set(1, 0, 0); u.normalize(); w.crossVectors(d, u); at(q.copy(d).addScaledVector(u, e), a); at(q.copy(d).addScaledVector(u, -e), b); a.sub(b); at(q.copy(d).addScaledVector(w, e), b); at(q.copy(d).addScaledVector(w, -e), c); b.sub(c); a.cross(b).normalize(); if (a.dot(d) < 0) a.negate(); n.setXYZ(i, a.x, a.y, a.z);
    const r = radius(d.x, d.y, d.z, fine); let av = 0; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { q.copy(d).addScaledVector(u, x * .12).addScaledVector(w, y * .12).normalize(); av += radius(q.x, q.y, q.z, fine) / 4; } t.set([clamp(1 - (av - r) * 9, .35, 1), 0, 0, 1], i * 4); p.setXYZ(i, d.x * r * K.x, d.y * r * K.y, d.z * r * K.z); }
  g.setAttribute('tint', new THREE.BufferAttribute(t, 4)); g.deleteAttribute('uv'); return g;
}
export const ROCK = `float dd=distance(cameraPosition,vW),fine=1.-smoothstep(12.,NEARD,dd); vec3 q=vW*.9; vec3 n0=n; float a=fbm(q.zy*.9+q.x*.7),b=fbm(q.xy*1.9+q.z*1.4+5.);
  vec3 bend=vec3(vn(q.zy*4.1+q.x*2.),vn(q.xz*3.9),vn(q.yx*4.3+q.z*2.))-.5+(vec3(vn(q.zy*17.+q.x*9.),vn(q.xz*16.),vn(q.yx*18.+q.z*9.))-.5)*.8*fine; n=normalize(n+bend*.55);
  float lay=vn(vec2(q.y*7.+a*2.5+q.x*.5,q.z*.5+q.x*.2)); vec3 c=mix(vec3(.085,.083,.084),vec3(.285,.262,.236),clamp(a*.7+lay*.42-.12,0.,1.)); c*=.70+.58*b; c=mix(c,vec3(.25,.155,.095),smoothstep(.56,.72,b)*.40);
  float cr=abs(fbm(q.zy*1.5+vec2(q.x*1.2,b*.6))-.48); c*=1.-.55*smoothstep(.020,.0,cr)*fine; float li=smoothstep(.62,.80,vn(q.xz*7.+q.y*6.))*smoothstep(.48,.62,vn(q.zy*38.+q.x*31.)); c=mix(c,vec3(.30,.31,.21),li*.45*fine); c*=.86+.28*vn(q.xz*60.+q.y*47.);
  float sh=shade(vW),ao=vC.r,sn=smoothstep(.58,.66,n0.y*.42+normalize(vL).y*.56+(fbm(vW.xz*1.7+vW.y)-.5)*.34+(vn(vW.xz*8.+vW.y*5.)-.5)*.07*fine)*smoothstep(.15,.40,n0.y);
  col=c*(uSunCol*max(dot(n,uSun),0.)*sh*.62+uAmb*mix(1.05,.70,n.y*.5+.5)+uSunCol*(.5-.5*n.y)*.10)*ao; col=mix(col,snowLight(normalize(n0+bend*.16),view,sh,ao),sn);`.replace('NEARD', NEAR.rock.toFixed(1));

// --- Spruce, bough for bough the same tree as the mid-distance one: each bough a drooping spray of twigs with snow lying along the top
export function spruceGeo() {
  const p = [], n = [], c = [], bq = [], ix = [], R = rng(9), V = new THREE.Vector3(), put = (q, m, t, b) => { p.push(...q); n.push(...m); c.push(...t); bq.push(...b); return p.length / 3 - 1; };
  const lathe = (rows, k, tint, kind) => { let last = null; for (const [y, r] of rows) { const row = []; for (let i = 0; i <= k; i++) { const a = i / k * 6.2832; row.push(put([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a), .1, Math.sin(a)], tint, [i / k, y, 0, kind])); } if (last) for (let i = 0; i < k; i++) ix.push(last[i], row[i], row[i + 1], last[i], row[i + 1], last[i + 1]); last = row; } };
  lathe([[-.5, .25], [0, .19], [3, .15], [8, .06], [11, .02]], 9, [0, 0, .75, 1], -1); lathe([[1.5, .75], [4, .62], [8, .30], [10.7, .05]], 9, [1, .2, .34, 1], -2); lathe([[9.9, .17], [10.6, .11], [11.2, .06], [11.75, .008]], 8, [1, .2, .9, 1], -2);
  const L = 19, U = 6; for (let i = 0; i < L; i++) { const t = i / (L - 1), y = .9 + 9.4 * t ** .92, len = 2.45 * (1 - t) ** .8 + .22, k = Math.round(11 - 5 * t);
    for (let b = 0; b < k; b++) { const a = (b + i * .5) / k * 6.283 + (R() - .5) * .5, l = len * (.78 + .4 * R()), dr = l * (.30 + .16 * R()), wd = l * .30 + .12, ca = Math.cos(a), sa = Math.sin(a), id = (i * 13 + b * 7) % 17 / 17, f = (u, s) => { const w = wd * 1.12 * Math.pow(Math.sin(Math.PI * Math.min(.985, .10 + .88 * u) ** .85), .75), q = Math.abs(s), yy = y + .28 - (.28 + dr) * u ** 1.35 + .10 * u * u * dr - (.20 + .28 * dr) * q ** 1.6 * Math.sin(Math.PI * Math.min(1, u * .9 + .08)) + .035 * Math.sin(u * 9 + id * 20) * (1 - q), r = l * 1.04 * u, z = w * s; return [ca * r - sa * z, yy, sa * r + ca * z]; };
      const G = []; for (let g = 0; g <= U; g++) { const row = []; for (let s = -2; s <= 2; s++) { const u = g / U, v = s / 2, e = .04, A = f(Math.min(1, u + e), v), B = f(Math.max(0, u - e), v), C = f(u, Math.min(1, v + e * 3)), D = f(u, Math.max(-1, v - e * 3)); V.set(A[0] - B[0], A[1] - B[1], A[2] - B[2]).cross(new THREE.Vector3(C[0] - D[0], C[1] - D[1], C[2] - D[2])).normalize(); if (V.y < 0) V.negate(); row.push(put(f(u, v), [V.x, V.y, V.z], [1, 1, .35 + .65 * u ** .7, 1], [u, v, l, id])); } G.push(row); }
      for (let g = 0; g < U; g++) for (let s = 0; s < 4; s++) ix.push(G[g][s], G[g + 1][s + 1], G[g + 1][s], G[g][s], G[g][s + 1], G[g + 1][s + 1]); } }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['tint', c, 4], ['bq', bq, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(ix); return g;
}
// Boughs right up against the camera thin out, so a tree never blots out the view
export const SPRUCE = `float cd=distance(cameraPosition,vW); if(cd<3.4&&dith(gl_FragCoord.xy)>(cd-1.3)/2.1) discard; float u=vB.x,s=abs(vB.y),bark=0.; vec3 nn=n; float under=step(dot(vN,cameraPosition-vW),0.); vec3 green=mix(vec3(.022,.046,.034),vec3(.052,.084,.046),vR); vec3 base; float sm=0.,ao=vC.b;
  if(vB.w<-1.5){ float nd=vn(vec2(vB.x*90.,vL.y*26.)); if(nd<.30) discard; base=green*.5*nd; }
  else if(vB.w<0.){ float br=vn(vec2(vB.x*26.,vL.y*5.))*.6+vn(vec2(vB.x*70.,vL.y*17.))*.4; base=mix(vec3(.040,.030,.024),vec3(.150,.112,.085),br); nn=normalize(n+vec3(br-.5,0.,vn(vec2(vB.x*30.+9.,vL.y*7.))-.5)*.8); }
  else { float along=u*vB.z,k=along*7.5-s*1.35+vB.w*9.,tw=abs(fract(k)-.5)*2.,id=floor(k),nd=vn(vec2(along*95.+s*60.*sign(vB.y),s*26.+id*5.)),fr=vn(vec2(along*30.,s*9.+vB.w*40.));
    float body=1.32-s*1.12-.25*smoothstep(.8,1.,u); if(tw+(.55*nd-.12)*smoothstep(.10,.45,s+.3*u)>body+.18*(fr-.5)) discard;
    base=green*(.55+.75*nd)*(.75+.45*(1.-tw)); base=mix(base,vec3(.075,.052,.036),smoothstep(.07,.03,s)*under*.8);
    float lump=fbm(vec2(along*2.7+vB.w*31.,vB.y*vB.z*1.5+vB.w*7.)); sm=(1.-under)*smoothstep(.02,.12,lump+.20-s*.74-.30*nd-.34*tw*smoothstep(.05,.4,s)-.55*smoothstep(.25,.0,u))*smoothstep(.10,.34,vN.y); sm*=1.-vShed*smoothstep(.30,.62,vn(vec2(along*2.2,vB.w*23.))*.5+vn(vec2(along*13.,s*8.+vB.w*51.))*.55); nn=normalize(n+(vec3(vn(vW.xz*11.),.5,vn(vW.zx*11.+5.))-.5)*mix(1.2,.55,sm)); ao*=1.-.35*under; }
  float sh=shade(vW),thru=pow(max(dot(-view,uSun),0.),4.); if(under>.5) nn=-nn; col=base*(uSunCol*(max(dot(normalize(nn+vec3(0.,.2,0.)),uSun),0.)*.95+.10+thru*.8*step(0.,vB.w))*sh*ao+uAmb*1.2*ao); if(sm>.0) col=mix(col,snowLight(normalize(nn+vec3(0.,.35,0.)),view,sh,mix(ao,1.,.45)),sm*.96);`;

// Keeps the closest few of a long list in one instanced mesh
export class Closest {
  constructor(scene, list, geo, mat, reach, cap, place) { this.list = list; this.reach = reach; this.cap = cap; this.place = place; this.at = new THREE.Vector3(1e9, 0, 0); const m = this.m = new THREE.InstancedMesh(geo, mat, cap); m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; m.castShadow = true; scene.add(m); }
  update(c) { if (this.at.distanceToSquared(c) < 1) return; this.at.copy(c); const r = this.reach + 1.5, near = []; for (const t of this.list) { const x = t.x - c.x, z = t.z - c.z; if (x < r && x > -r && z < r && z > -r) { const d = x * x + z * z; if (d < r * r) near.push([d, t]); } } if (near.length > this.cap) near.sort((a, b) => a[0] - b[0]).length = this.cap; near.forEach(([, t], i) => this.m.setMatrixAt(i, this.place(t))); this.m.count = near.length; this.m.visible = near.length > 0; this.m.instanceMatrix.needsUpdate = true; }
}
export const near = beyond;
// Starts out as slim as the tree it takes over from, and fills out as you come closer
export const fill = d => `{ float w=1.-.17*smoothstep(${(d - 13).toFixed(1)},${d.toFixed(1)},distance(instanceMatrix[3].xyz,cameraPosition)); p.xz*=w; }`;
// The far version's shadow steps aside too. `eye` is where you're looking from, since the light draws this one
export const shadowAside = (d, eye) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uEye: eye }, vertexShader: `uniform vec3 uEye; void main(){ vec4 p=vec4(position,1.); if(distance(instanceMatrix[3].xyz,uEye)<${d.toFixed(1)}) p.xyz=vec3(0.); gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*p; }`, fragmentShader: '#include <packing>\nvoid main(){ gl_FragColor=packDepthToRGBA(gl_FragCoord.z); }' });

// --- Smoother solids for the Kit (resort.js)
// More cross-sections between the ones given, on a curve through them
export function loft(rows, sub = 4) { const o = [], n = rows.length; for (let i = 0; i < n - 1; i++) { const a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(n - 1, i + 2)]; for (let s = 0; s < sub; s++) { const t = s / sub; o.push(b.map((q, k) => { const v = k === 0 ? b[0] + (c[0] - b[0]) * t : .5 * (2 * q + (c[k] - a[k]) * t + (2 * a[k] - 5 * q + 4 * c[k] - d[k]) * t * t + (3 * q - a[k] - 3 * c[k] + d[k]) * t ** 3); return k === 1 ? Math.max(.004, v) : v; })); } } o.push(rows[n - 1]); return o; }
// A round limb through points [x, y, z, radius], smoothly shaded. `paint` is a colour, or a function of the point and how far along it is
export function sleeve(k, pts, paint, kind, N = 10, sub = 1) {
  const P = sub > 1 ? loft(pts.map((p, i) => [i, p[3], p[0], p[1], p[2]]), sub).map(r => [r[2], r[3], r[4], r[1]]) : pts, V = THREE.Vector3, rings = [], ref = new V(), T = new V(), u = new V(), w = new V(), col = new THREE.Color(); let d0 = new V(P.at(-1)[0] - P[0][0], P.at(-1)[1] - P[0][1], P.at(-1)[2] - P[0][2]).normalize(); ref.set(1, 0, 0); if (Math.abs(d0.x) > .8) ref.set(0, 0, 1);
  P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); u.copy(ref).addScaledVector(T, -ref.dot(T)).normalize(); w.crossVectors(T, u); const ring = []; for (let j = 0; j < N; j++) { const t = j / N * 6.2832, n = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); ring.push([new V(p[0], p[1], p[2]).addScaledVector(n, p[3]), n]); } rings.push(ring); });
  const put = ([p, n], f) => { col.set(typeof paint === 'function' ? paint(p.x, p.y, p.z, f) : paint); const q = p.clone().applyMatrix4(k.m), m = n.clone().transformDirection(k.m); k.p.push(q.x, q.y, q.z); k.l.push(p.x, p.y, p.z); k.n.push(m.x, m.y, m.z); k.t.push(col.r, col.g, col.b, kind); };
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < N; j++) { const a = rings[i], b = rings[i + 1], q = (j + 1) % N, f = i / (rings.length - 1), g = (i + 1) / (rings.length - 1); put(a[j], f); put(a[q], f); put(b[q], g); put(a[j], f); put(b[q], g); put(b[j], g); }
  for (const [r, s] of [[rings[0], -1], [rings.at(-1), 1]]) { const c = new V(), n = new V().crossVectors(new V().subVectors(r[1][0], r[0][0]), new V().subVectors(r[2][0], r[0][0])).normalize().multiplyScalar(s); for (const [p] of r) c.addScaledVector(p, 1 / N); for (let j = 0; j < N; j++) { const q = (j + 1) % N, f = s < 0 ? 0 : 1; put([c, n], f); put([r[s < 0 ? q : j][0], n], f); put([r[s < 0 ? j : q][0], n], f); } }
}
// Fur: the surface again a few times, each a little further out. Kind 20 is the skin, 21 to 25 the hair over it
export const FUR = 20;
export function furry(k, from, len) { const to = k.p.length / 3; for (let j = 1; j <= 5; j++) for (let i = from; i < to; i++) { if (k.t[i * 4 + 3] !== FUR) continue; const L = (typeof len === 'function' ? len(k.l[i * 3], k.l[i * 3 + 1], k.l[i * 3 + 2]) : len) * j / 5; k.p.push(k.p[i * 3] + k.n[i * 3] * L, k.p[i * 3 + 1] + k.n[i * 3 + 1] * L - L * .35 * j / 5, k.p[i * 3 + 2] + k.n[i * 3 + 2] * L - L * .3 * j / 5); k.n.push(k.n[i * 3], k.n[i * 3 + 1], k.n[i * 3 + 2]); k.l.push(k.l[i * 3], k.l[i * 3 + 1], k.l[i * 3 + 2]); k.t.push(k.t[i * 4], k.t[i * 4 + 1], k.t[i * 4 + 2], FUR + j); } }
