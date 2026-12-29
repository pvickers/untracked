// Heads and faces, for anyone without a helmet on: modelled once, then drawn many times with each person's own proportions, skin, hair and expression.
// Origin mid-head, face along +z, crown at about .12
import * as THREE from 'three';
import { propMaterial } from './scene.js';
import { mesh0, cap, ell, smin, smax } from './body.js';
import { clamp, smooth, noise, rng } from './mountain.js';
const abs = Math.abs, hyp = Math.hypot;
export const STYLES = ['crop', 'swept', 'long', 'tied', 'hat', 'thin'];

const cranium = (x, y, z) => ell(x, y - .030, z + .014, .0755, .088, .096);
function face(x, y, z) {
  const a = abs(x); let d = smin(cranium(x, y, z), ell(x, y + .030, z - .020, .0585, .076, .0625), .035);
  d = smin(d, cap(a, y, z, [.047, -.050, .000], [.020, -.094, .050], .0165, .0145), .026); d = smin(d, ell(x, y + .094, z - .060, .019, .0155, .0175), .022);
  d = smin(d, ell(a - .043, y + .021, z - .055, .021, .016, .019), .020); d = smin(d, cap(a, y, z, [.008, .0225, .0800], [.045, .0220, .0610], .0075, .0075), .014);
  // Sockets, and the eyeball under its lids
  d = smax(d, -ell(a - .0310, y - .0030, z - .0900, .0195, .0105, .0165), .012); d = smin(d, hyp(a - .0310, y - .0015, z - .0650) - .0135, .0035);
  // Nose
  d = smin(d, cap(x, y, z, [0, .0170, .0790], [0, -.0260, .0965], .0062, .0085), .011); d = smin(d, ell(x, y + .0290, z - .0980, .0100, .0088, .0095), .006); d = smin(d, ell(a - .0105, y + .0335, z - .0880, .0066, .0062, .0085), .005); d = smax(d, -ell(a - .0055, y + .0400, z - .0935, .0034, .0040, .0055), .003);
  // Mouth: two soft lips with a line between, corners tucked in
  d = smin(d, cap(a, y, z, [.004, -.0585, .0815], [.0205, -.0635, .0700], .0048, .0024), .006); d = smin(d, cap(a, y, z, [0, -.0700, .0800], [.0165, -.0668, .0710], .0054, .0026), .006); d = smax(d, -(hyp(y + .0640 + a * a * 2.2, Math.max(0, a - .0215), (z - .0880 + a * a * 9) * .35) - .0011), .0022); d = smax(d, -(hyp(x * .8, y + .0480, z - .0930) - .0040), .006);
  // Ears, leaning back, hollow inside
  { const u = a - .0770 - .14 * (-.012 - z), q = y + .004, w = z + .012 + q * .22; let e = ell(u, q, w, .0075, .0300, .0175); e = smax(e, -ell(u - .0065, q + .001, w - .0015, .0062, .0200, .0100), .003); e = smin(e, ell(u - .001, q + .004, w - .0125, .0040, .0070, .0040), .003); d = smin(d, e, .006); }
  d = smin(d, cap(x, y, z, [0, -.185, -.040], [0, -.060, -.026], .053, .049), .024); return Math.max(d, -.178 - y);
}
// Where hair starts: above 0 is scalp. Forehead and temples in front, over the ear, down to the nape
const line = (x, y, z) => { const front = .068 - 12 * x * x + .004 * noise(x * 90, 3), side = .022 - .088 * smooth(-.030, -.056, z) - .026 * Math.exp(-(((z - .010) / .007) ** 2)), t = smooth(.014, .034, z); return y - side * (1 - t) - front * t; };
const lock = (x, y, z, k) => noise(Math.atan2(x, z + .02) * k, y * 13 + 4) * .0032 + noise(x * 95 + 7, z * 95 + y * 40) * .0014;
const HAIR = {
  crop: (x, y, z) => smax(cranium(x, y, z) - .0030 - .0085 * smooth(.030, .100, y) - 1.2 * lock(x, y, z, 7) * smooth(.0, .06, y), -line(x, y, z) * .8 - .001, .004),
  swept: (x, y, z) => { const part = smooth(-.012, -.030, x), top = smooth(.045, .11, y); let d = cranium(x, y, z) - .009 - top * (.014 + .008 * smooth(-.03, .05, x)) + .010 * top * Math.exp(-(((x + .026) / .006) ** 2)) * (1 - part * .3) - 1.6 * lock(x, y, z, 5); d = smin(d, cap(x, y, z, [-.020, .094, .066], [.046, .082, .056], .012, .010), .020); return smax(d, -line(x, y, z) * .8, .006); },
  long: (x, y, z) => { let d = smin(cranium(x, y, z), cap(x, y, z, [0, -.02, -.030], [0, -.118, -.040], .072, .072), .05) - .012 - .004 * smooth(.04, .11, y) - 1.7 * lock(x, y, z, 6) + .006 * smooth(.05, .1, y) * Math.exp(-(((x - .014) / .005) ** 2)); d = smax(d, -Math.max((hyp(x / .0585, (y + .050) / .121) - 1) * .06, .010 - z), .007); return smax(d, -.122 - y + noise(x * 60, z * 60) * .008, .006); },
  tied: (x, y, z) => { let d = smax(cranium(x, y, z) - .0070 - .6 * lock(x, y, z, 9), -line(x, y, z) * .8, .005); d = smin(d, ell(x, y - .050, z + .124, .030, .029, .027) - 2 * lock(x * 2, y * 2, z * 2, 5), .006); return smin(d, cap(x, y, z, [0, .048, -.100], [0, .050, -.112], .013, .013), .004); },
  hat: (x, y, z) => { const t = y - .048 + z * .16; let d = smin(cranium(x, y, z), ell(x, y - .072, z + .020, .060, .078, .074), .03) - .0125; d = smax(d, -t - .012, .004); const brim = smax(abs(cranium(x, y, z) - .0165) - .0050, abs(t - .006) - .0185, .006); return smin(d, brim, .004); },
  thin: (x, y, z) => smax(smax(cranium(x, y, z) - .0050 - .7 * lock(x, y, z, 10), -line(x, y, z) * .8, .005), y - .052 - .3 * abs(x) + .2 * z, .008),
};
// Finer in the middle of the face, where people look
function carve(f, lo, hi, h) {
  const wx = q => q * (.56 + .44 * (q / .1) ** 2), wy = q => { const t = q + .02; return -.02 + t * (.60 + .40 * (t / .16) ** 2); }, g = mesh0((x, y, z) => f(wx(x), wy(y), z), lo, hi, h, () => 1), P = g.attributes.position, N = g.attributes.normal, T = g.attributes.tint, e = .0011;
  for (let i = 0; i < P.count; i++) { const x = wx(P.getX(i)), y = wy(P.getY(i)), z = P.getZ(i); P.setXYZ(i, x, y, z); let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e); const l = hyp(a, b, c) || 1; a /= l; b /= l; c /= l; N.setXYZ(i, a, b, c); let ao = 1; for (const [o, k] of [[.006, .45], [.022, .40]]) ao -= k * clamp(1 - f(x + a * o, y + b * o, z + c * o) / o, 0, 1); T.setXYZW(i, clamp(ao, .15, 1), 0, 0, 0); }
  return g;
}

// iLook: seed, beard, eyes open, softness of the features. The same shape for hair and hats, so they still fit
const VHEAD = 'attribute vec3 iSk,iHa; attribute vec4 iLook; varying vec3 vSk,vHa; varying vec4 vLk; float h1(float k){ return fract(sin(iLook.x*91.7+k*37.3)*437.58); }';
const SHAPE = `vSk=iSk; vHa=iHa; vLk=iLook; { float s=iLook.w,lo=smoothstep(.0,-.09,p.y),fr=smoothstep(.02,.07,p.z); p.x*=1.+(h1(1.)-.5)*.07-.05*s*lo+(1.-s)*.05*lo; p.y*=1.+(h1(2.)-.5)*.06; p.z*=1.+(h1(3.)-.5)*.05;
  float ns=smoothstep(.022,.006,abs(position.x))*smoothstep(.024,-.01,position.y)*smoothstep(-.052,-.034,position.y)*fr; p.z+=ns*((h1(4.)-.42)*.011-.004*s); p.x*=1.+ns*(h1(5.)-.4)*.35; p.z+=fr*smoothstep(-.074,-.098,position.y)*((h1(6.)-.5)*.010-.003*s); p.z+=fr*smoothstep(.012,.022,position.y)*smoothstep(.038,.026,position.y)*(.0035*(1.-s)-.001); }`;
const LIT = `float sh=shade(vW+n*.035),up=n.y*.5+.5,wr=max((dot(n,uSun)+.25)/1.25,0.),rim=pow(1.-max(dot(n,view),0.),3.);`;
const FACE = `vec3 q=vL; float a=abs(q.x),s=vLk.w,front=smoothstep(.02,.05,q.z),near=1.-smoothstep(1.2,5.,distance(cameraPosition,vW)); float sd=vLk.x,bd=mod(vLk.y,2.);
  vec3 red=vSk*vec3(1.10,.70,.62); vec3 c=vSk*(.95+.10*vn(q.xy*60.+q.z*30.)); float flush=.55*exp(-(pow((a-.040)/.019,2.)+pow((q.y+.026)/.017,2.)))*front+.55*exp(-(q.x*q.x+pow(q.y+.029,2.)+pow(q.z-.10,2.))/.00022)+.5*smoothstep(.070,.080,a)*smoothstep(.04,.0,abs(q.y+.004)); c=mix(c,red,clamp(flush,0.,1.)*(.40+.45*fract(sd*5.3))*(.45+.55*smoothstep(.12,.5,vSk.r)));
  c=mix(c,vSk*vec3(.80,.66,.66),.5*front*exp(-(pow((a-.029)/.013,2.)+pow((q.y+.0115)/.0045,2.)))); if(near>.01){ c*=1.-near*.10*smoothstep(.45,.75,vn(q.xy*620.+q.z*400.)); float fk=step(.70,fract(sd*17.1))*step(.35,vSk.r)*front; c=mix(c,c*vec3(.78,.60,.48),fk*near*.7*smoothstep(.70,.82,vn(q.xy*430.+3.))*exp(-(pow(q.x/.045,2.)+pow((q.y+.018)/.018,2.)))); }
  // Roots: hair fades into the skin at its edge, and shows below a hat
  { float ft=.068-12.*q.x*q.x,sd2=.022-.088*smoothstep(-.030,-.056,q.z)-.026*exp(-pow((q.z-.010)/.007,2.)),tt=smoothstep(.014,.034,q.z),ln=q.y-mix(sd2,ft,tt),rt=smoothstep(-.007,.004,ln+(vn(q.xy*300.+q.z*260.)-.5)*.007); if(vLk.y>3.5) rt*=smoothstep(.012,-.012,q.y-.052-.3*a+.2*q.z); float fine=vn(vec2(atan(q.x,q.z)*150.,q.y*130.)); c=mix(c,vHa*(.5+.7*fine),rt*.88*(1.-smoothstep(.066,.074,a)*smoothstep(.034,.026,length(vec2(q.y+.004,q.z+.012))))); }
  // Lips
  float mid=-.0640-a*a*2.2,ly=q.y-mid,wd=1.-smoothstep(.0185,.0235,a),upl=.0070*(1.-pow(a/.024,2.))-.0014*exp(-a*a/.000012),lol=.0092*(1.-pow(a/.0225,2.)); float lip=front*wd*smoothstep(upl+.0010,upl-.0008,ly)*smoothstep(-lol-.0012,-lol+.0010,ly); c=mix(c,mix(vSk*vec3(.90,.62,.58),vSk*vec3(.98,.42,.42),s*.7),lip*.72); c*=1.-.62*front*wd*exp(-pow(ly/.0010,2.));
  // Beard and stubble follow the jaw; brows are drawn hair by hair
  float bn=(vn(vec2(q.x*420.,q.y*300.+q.z*300.))-.5)*.007+(vn(q.xy*110.+q.z*90.)-.5)*.004,top=-.053+.062*pow(smoothstep(.030,.074,a),1.25); float jaw=smoothstep(.005,-.005,q.y-top+bn)*smoothstep(-.112,-.094,q.y+.30*min(0.,q.z-.03)+bn)*smoothstep(-.020,.004,q.z+bn*.6); float tash=front*smoothstep(.034,.025,a+bn*.4)*smoothstep(-.0440,-.0490,q.y+.10*a+bn*.35); jaw=max(jaw*.96,tash); jaw*=1.-.55*front*exp(-(pow((a-.012)/.010,2.)+pow((q.y+.080)/.0035,2.)));
  tash=0.; float brd=clamp(max(jaw,tash)*(1.-lip),0.,1.),full=smoothstep(.35,.6,bd); float hs=vn(vec2(q.x*900.,q.y*210.+q.z*160.)); c=mix(c,mix(vSk*vec3(.62,.58,.58),vHa*(.38+1.25*hs)+vSk*.03,full),brd*mix(smoothstep(.0,.3,bd)*.42,.94,full));
  { float bx=(a-.031)/.021,by=q.y-.0220-.0045*(1.-bx*bx)-.0012*bx+.0010*s,th=mix(.0033,.0019,s)*(1.-.55*max(bx,0.))*(.8+.5*fract(sd*7.7)); float br=front*smoothstep(1.05,.85,abs(bx))*smoothstep(th+.0009,th-.0009,abs(by)); c=mix(c,vHa*.72,br*(.88+.10*smoothstep(.25,.6,vn(vec2((q.x*sign(q.x)+q.y*.8)*1100.,q.y*260.))))); }
  // Eyes: a blink now and then, a glance somewhere else, and shut when asleep
  float gloss=.16+.06*lip; { float t=uTime*(.9+.3*sd)+sd*40.,bl=smoothstep(.0,.05,abs(fract(t*.23)-.5)-.0)*1.,opn=vLk.z*mix(.0,1.,smoothstep(.012,.030,abs(fract(t*.23)-.5))); float sgn=sign(q.x),g=floor(t*.45),k=smoothstep(.0,.06,fract(t*.45)); vec2 look0=vec2(hash(vec2(g-1.,sd*50.)),hash(vec2(g-1.,sd*90.))),look1=vec2(hash(vec2(g,sd*50.)),hash(vec2(g,sd*90.))),lk=(mix(look0,look1,k)-.5)*vec2(.0065,.0022);
    vec2 e=vec2(a-.0310,q.y-.0015-.0010*(a-.031)/.0125); float w=e.x/.0128,arc=max(0.,1.-w*w),hi=mix(-.0040,.0052+.0008*s,opn)*arc,lw=-.0042*arc; float ins=front*step(abs(w),1.)*smoothstep(-.0004,.0004,min(hi-e.y,e.y-lw)); float edge=front*smoothstep(1.10,.96,abs(w));
    float crease=edge*exp(-pow((e.y-(.0078*pow(arc,.6)+.0004))/.0007,2.)); c*=1.-.34*crease*mix(.5,1.,opn); float lash=edge*smoothstep(.0011+.0005*s,.0002,abs(e.y-hi-.0004)); float under=edge*smoothstep(.0008,.0001,abs(e.y-lw));
    if(ins>.01){ vec2 ip=vec2(e.x-lk.x*sgn,e.y-.0006-lk.y); float r=length(ip); float ch=fract(sd*3.71+.13); vec3 ic=ch<.45?vec3(.13,.060,.022):ch<.62?vec3(.20,.12,.045):ch<.85?vec3(.12,.23,.34):vec3(.13,.21,.12); if(vSk.r<.35) ic=vec3(.075,.034,.015); ic*=.65+.75*vn(vec2(atan(ip.y,ip.x)*9.,r*300.)); vec3 ey=mix(vec3(.70,.67,.64),vec3(.62,.42,.38),smoothstep(.55,1.,abs(w))*.6); ey=mix(ey,ic,smoothstep(.0060,.0054,r)); ey*=1.-.55*smoothstep(.0046,.0058,r)*smoothstep(.0068,.0058,r); ey=mix(ey,vec3(.008),smoothstep(.0025,.0020,r)); ey*=1.-.45*smoothstep(.0030,.0,hi-e.y); float gl1=smoothstep(.0012,.0006,length(ip-vec2(.0019*sgn,.0021))); ey+=vec3(.85)*gl1; c=mix(c,ey,ins); gloss=mix(gloss,.8,ins); }
    c=mix(c,vec3(.018,.012,.010),clamp(lash*.92+under*.22,0.,1.)*(.55+.45*s)); }
  ${LIT} float ao=mix(vC.r,1.,.25); col=c*(uSunCol*wr*sh*.40+uAmb*mix(1.05,.80,up)+uSunCol*(1.-up)*.05)*ao; col+=c*vec3(1.,.35,.22)*uSunCol*sh*.05*smoothstep(-.35,.15,dot(n,uSun))*smoothstep(.45,.0,dot(n,uSun)); col+=uAmb*rim*.05*(1.-brd)+uAmb*pow(max(dot(reflect(-view,n),normalize(vec3(.3,.9,.2))),0.),mix(14.,60.,step(.5,gloss)))*gloss*.32;`;
const LOCKS = `vec3 q=vL; float kn=vLk.y; ${LIT} vec3 c; float spec=.0; if(uHat>.5){ float th=atan(q.x,q.z+.014),t=q.y-.048+q.z*.16,br=smoothstep(.0270,.0235,t); float u=th*(br>.5?21.:27.),v=t*(br>.5?120.:210.),f=abs(fract(u)-.5)*2.; float st=abs(fract(v+f*.6)-.5)*2.; c=vHa*(.60+.35*smoothstep(.0,.6,1.-f)+.20*st); float band=fract(vLk.x*9.3)<.5?smoothstep(.040,.041,t)*smoothstep(.057,.056,t):0.; c=mix(c,vec3(.72,.68,.60)*(.65+.4*st),band); n=normalize(n+vec3(sin(th),0.,cos(th))*(st-.5)*.25); }
  else { vec3 cr=vec3(.0,.105,-.045); vec3 o=q-cr; float ang=atan(o.x,o.z),st=vn(vec2(ang*46.,length(o)*18.+3.)),fi=vn(vec2(ang*170.,length(o)*30.)); c=vHa*(.42+.75*st+.45*fi); vec3 T=normalize(o-n*dot(o,n)+vec3(1e-4)); vec3 hv=normalize(view+vec3(.15,.95,.2)); float tx=dot(T,hv)+(st-.5)*.45; spec=pow(max(0.,1.-tx*tx),24.)*(.5+.8*fi); }
  float ao=vC.r; col=c*(uSunCol*wr*sh*.38+uAmb*mix(1.,.72,up))*ao+(c*1.6+.012)*spec*(uAmb*.42+uSunCol*sh*.10)*ao;`;

let geos; const build = () => geos ??= [.0060, .0115].map((h, l) => ({ face: carve(face, [-.105, -.190, -.125], [.105, .135, .125], h), ...Object.fromEntries(STYLES.map(s => [s, carve(HAIR[s], [-.110, -.150, -.170], [.110, .170, .115], h * 1.12)])) }));
export class Faces {
  constructor(scene, cap = 60) {
    this.cap = cap; this.sets = build().map(G => { const S = {}; for (const [k, g0] of Object.entries(G)) { const g = g0.clone(), at = {}; for (const [n, s] of [['iSk', 3], ['iHa', 3], ['iLook', 4]]) { at[n] = new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s); g.setAttribute(n, at[n]); } const m = new THREE.InstancedMesh(g, k === 'face' ? this.skin ??= propMaterial(FACE, { defines: { VC: '' }, vhead: VHEAD, deform: SHAPE, head: 'varying vec3 vSk,vHa; varying vec4 vLk;', side: THREE.DoubleSide }) : k === 'hat' ? this.knit ??= this.hair(1) : this.locks ??= this.hair(0), cap); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); S[k] = { m, at, n: 0 }; } return S; }); this.c = new THREE.Color();
  }
  hair(hat) { return propMaterial(LOCKS, { defines: { VC: '' }, vhead: VHEAD, deform: SHAPE, head: 'varying vec3 vSk,vHa; varying vec4 vLk; uniform float uHat;', uniforms: { uHat: { value: hat } }, side: THREE.DoubleSide }); }
  begin() { for (const S of this.sets) for (const k in S) S[k].n = 0; }
  // `d` is how far the camera is
  put(M, f, d = 0) { const S = this.sets[d < 6 ? 0 : 1]; for (const k of ['face', f.style]) { const s = S[k]; if (!s || s.n >= this.cap) continue; const i = s.n++, c = this.c; s.m.setMatrixAt(i, M); c.set(f.skin); s.at.iSk.setXYZ(i, c.r, c.g, c.b); c.set(k === 'hat' ? f.wool : f.hair); s.at.iHa.setXYZ(i, c.r, c.g, c.b); s.at.iLook.setXYZW(i, f.seed, f.beard + (f.style === 'thin' ? 4 : 0), f.eyes ?? 1, f.soft); } }
  end() { for (const S of this.sets) for (const k in S) { const { m, at, n } = S[k]; m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; for (const a in at) at[a].needsUpdate = true; } } }
}
// Someone new
const WOOL = [0xb8382f, 0x2f4f6e, 0xd9b23a, 0x3a5a44, 0xd8d2c4, 0x4a4650, 0xc4683a];
export function person(i, skin, hair, staff) { const R = rng(400 + i * 17); R(); const soft = R() < .5 ? .75 + .25 * R() : .25 * R(), w = soft > .5, k = R(), style = w ? (k < .46 ? 'long' : k < .76 ? 'tied' : k < .88 ? 'swept' : 'hat') : k < .34 ? 'crop' : k < .66 ? 'swept' : k < .80 ? 'thin' : 'hat', b = R(); if (((skin >> 16) & 255) < 0x98 && ((hair >> 16) & 255) > 0x40 && Math.abs((hair >> 16 & 255) - (hair & 255)) > 24) hair = 0x17100c; return { skin, hair, seed: (.013 + i * .6180339) % 1, soft, style: staff && style === 'hat' ? 'tied' : style, beard: w ? 0 : b < .4 ? 1 : b < .75 ? .3 : 0, eyes: 1, wool: WOOL[R() * WOOL.length | 0] }; }
export const RIDER = { skin: 0xcf9a75, hair: 0x4a2f1c, seed: .37, soft: .4, style: 'swept', beard: 0, eyes: 0, wool: 0xb8382f };
