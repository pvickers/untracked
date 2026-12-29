// A clothed, jointed rider posed from the physics: legs soak up terrain, the hips drop inside
// the turn, the upper body stays quieter than the board, and the head looks where the turn is going.
import * as THREE from 'three';
import { propMaterial } from './scene.js';
import { stride } from './walk.js';
import { clamp, smooth } from './mountain.js';
import { shapes, BONES, REST, LEN } from './body.js';
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = v(0, 1, 0);

// pattern: sets c (colour) and gloss from rest-pose position q, with q.z always toward the toes
const CLOTH = (pattern, o = {}) => `vec3 q=vec3(vL.x,vL.y,vL.z*uSide); vec3 c=print(uCol,q); float gloss=${(o.gloss ?? .04).toFixed(3)},bump=${(o.bump ?? .5).toFixed(2)},snowy=0.;
  ${pattern}
  float dd=distance(cameraPosition,vW),fine=1.-smoothstep(9.,30.,dd); float ft=uTime*uFlap*14.;
  n=wrinkle(n,vW,(crease(q*vec3(7.,17.,7.))*.013+crease(q.yxz*vec3(29.,17.,17.)+3.)*.005)*bump*1.5*fine); vec3 cr=uFlap*(vec3(vn(q.xy*vec2(16.,9.)-ft),vn(q.yz*vec2(9.,16.)+ft),vn(q.zx*14.-ft))-.5)*.9; n=normalize(n+cr*bump*fine);
  float wv=mix(.5,vn(q.xy*620.+q.z*430.),1.-smoothstep(1.5,5.,dd)); c*=.90+.2*wv; float sh=shade(vW)*mix(1.,vC.r,.35),ao=vC.r; float nl=dot(n,uSun);
  float sn=smoothstep(.50,.95,vn(q.xy*150.+q.z*110.)*.42+vn(q.xy*43.+q.z*37.)*.30+vn(q.zx*9.+q.y*8.)*.38+snowy*uSnow*.95-.42)*.85; c=mix(c,vec3(.80,.84,.90),sn*step(.001,snowy)); gloss*=1.-sn;
  float up=n.y*.5+.5; col=c*(uSunCol*(max(nl,0.)*.95+.05*(1.-abs(nl)))*sh*.40+(uAmb*mix(1.05,.72,up)+uSunCol*(1.-up)*.115*mix(.35,1.,sh))*ao);
  float fr=pow(1.-max(dot(n,view),0.),4.); vec3 rf=reflect(-view,n); vec3 env=rf.y>0.?skyCol(rf):vec3(.8,.85,.92)*(uAmb+uSunCol*.18*sh); col+=env*gloss*(.25+3.*fr)*ao+uSunCol*pow(max(dot(n,normalize(uSun+view)),0.),${(o.pow ?? 24).toFixed(1)})*sh*gloss*1.5; if(uPat>4.5&&uPat<5.5) col+=uCol3*clamp(bands(q),0.,1.)*uNight*1.7;`;
const HEAD = 'uniform vec3 uCol,uCol2,uCol3; uniform float uPat,uSide,uFlap,uSnow,uPack; float crease(vec3 p){ float w=(vn(p.xy*.35+p.z*.3)-.5)*4.; float a=vn(vec2(p.y+w,p.x*.5+p.z*.5)),b=vn(vec2(p.y*.7-p.x*.6+w,p.z*.7+9.)); return max(1.-abs(a*2.-1.),(1.-abs(b*2.-1.))*.85); } vec3 wrinkle(vec3 n,vec3 w,float h){ vec3 a=dFdx(w),b=dFdy(w); vec3 r1=cross(b,n),r2=cross(n,a); float d=dot(a,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*n-g); } float ln(float d,float w){ return 1.-smoothstep(w*.5,w,abs(d)); }' +
  // Printed cloth: 1 chest bands, 2 plaid, 3 camo, 4 colour blocks
  ' float glowAt(vec2 q){ float a=sin(q.y*9.+sin(q.y*4.)*1.5)*.05; return smoothstep(.022,.006,abs(q.x-a))+smoothstep(.016,.004,abs(q.x+a*.8)); } float bands(vec3 q){ return step(1.02,q.y)*step(q.y,1.055)+step(1.12,q.y)*step(q.y,1.155)+step(1.0,q.y)*step(.11,abs(q.x))*step(abs(q.x),.135)*step(abs(q.x),.4); } vec3 print(vec3 c,vec3 q){ if(uPat<.5) return c; if(uPat<1.5){ float y=q.y+abs(q.x)*.10; c=mix(c,uCol3,step(1.045,y)*step(y,1.115)); return mix(c,vec3(.55,.03,.02),step(1.000,y)*step(y,1.030)); } if(uPat<2.5){ float a=step(.5,fract(q.y*8.5)),b=step(.5,fract((q.x+q.z)*8.5+.25)); c=mix(c,uCol3,.5*(a+b)); float t=max(ln(fract(q.y*8.5)-.25,.05),ln(fract((q.x+q.z)*8.5+.25)-.25,.05)); return mix(c,vec3(.75,.62,.35),t*.45); } if(uPat<3.5){ vec2 p=q.xy*vec2(9.,11.)+q.z*7.; float a=fbm(p),b=fbm(p*1.3+31.); c=mix(c,uCol3,smoothstep(.49,.51,a)); c=mix(c,uCol*vec3(1.6,1.35,1.1),smoothstep(.55,.57,b)); return mix(c,uCol3*.35,smoothstep(.60,.62,fbm(p*1.1+77.))); } if(uPat>4.5&&uPat<5.5) return mix(c,uCol3,bands(q)*(1.-.75*uNight)); if(uPat>5.5){ float f=vn(vec2(q.x*70.+q.z*60.,q.y*9.))*.6+vn(vec2(q.x*150.-q.z*140.,q.y*22.))*.4; return mix(uCol2,mix(c,uCol3,f),smoothstep(.15,.7,f)); } float d=q.y+q.x*.55; c=mix(c,uCol3,step(d,1.09)); c=mix(c,vec3(.86,.55,.03),step(d,1.09)*step(1.03,d)); return mix(c,vec3(.90,.90,.86),step(1.085,d)*step(d,1.10)); }';
const JACKET = CLOTH(`float ax=abs(q.x); float arm=smoothstep(.0,.006,ax-.168-max(0.,1.2-q.y)*.12-.10*smoothstep(1.,.86,q.y)); float yoke=smoothstep(1.225,1.232,q.y+ax*.14-(q.z<0.?.015:0.)); c=mix(c,uCol2,yoke*(1.-arm));
  float seam=ln(q.y+ax*.14-1.228-(q.z<0.?.015:0.),.005); seam*=1.-arm; seam=max(seam,ln(ax-.170,.005)*step(1.2,q.y)); seam=max(seam,(1.-arm)*ln(ax-.155,.004)*.6*step(q.y,1.2)); 
  if(q.z>.0){ float zip=ln(q.x,.007)*step(ax,.02); c=mix(c,vec3(.03),zip); seam=max(seam,ln(ax-.016,.003)); float pk=max(abs(ax-.098)-.045,abs(q.y-.93-ax*.35)-.010); c=mix(c,uCol2,1.-smoothstep(-.001,.002,pk)); seam=max(seam,ln(pk,.004)); }
  float hem=1.-smoothstep(.735,.739,q.y); c=mix(c,uCol2*.8,hem*(1.-arm)); if(uPack>.5&&q.y>.9){ float st=1.-smoothstep(.019,.022,abs(ax-.098-.05*max(0.,1.25-q.y))); st*=smoothstep(-.09,-.07,q.z)*(1.-arm)*step(.98,q.y); if(q.z>0.) st=max(st,(1.-smoothstep(.008,.010,abs(q.y-1.20)))*step(ax,.1)); c=mix(c,vec3(.035,.038,.042),st); }
  c*=1.-.45*seam; snowy=.30*smoothstep(.95,.78,q.y)+.12;`, { gloss: .012, bump: .8, pow: 9 });
const PANTS = CLOTH(`if(q.y>.92) discard; float ax=abs(q.x); float seam=ln(q.z+.005,.004)*step(.12,ax)*step(q.y,.85); float kn=max(abs(ax-.27)-.075,abs(q.y-.50)-.10); if(q.z>.08){ c=mix(c,c*.72,1.-smoothstep(-.002,.002,kn)); seam=max(seam,ln(kn,.004)); }
  float pk=max(abs(q.z-.01)-.055,abs(q.y-.70)-.075); if(ax>.17){ seam=max(seam,ln(pk,.004)); seam=max(seam,ln(q.y-.745,.004)*step(pk,0.)); } float gu=1.-smoothstep(.19,.195,q.y); c=mix(c,c*.55,gu); c*=1.-.45*seam; snowy=.2+.55*smoothstep(.62,.18,q.y);`, { gloss: .008, bump: .95, pow: 9 });
const PACK = CLOTH(`float ax=abs(q.x); float seam=ln(ax-.105,.004)+ln(q.y-1.30,.005)+ln(q.y-1.17,.004)*step(ax,.1); float st=(1.-smoothstep(.010,.012,abs(ax-.075)))*step(q.y,1.31); c=mix(c,vec3(.03),st); c=mix(c,uCol2,1.-smoothstep(.0,.002,max(ax-.022,abs(q.y-1.235)-.011))); c*=1.-.45*min(seam,1.); snowy=.32;`, { gloss: .012, bump: .4, pow: 9 });
const HELMET = CLOTH(`float ax=abs(q.x); float pad=1.-smoothstep(-.001,.001,length(vec2((q.y+.052)/.042,(q.z+.014)/.050))*.05-.05); pad*=step(.07,ax); float rim=1.-smoothstep(0.,.002,q.y+.062-.022*clamp((-q.z-.02)/.08,0.,1.));
  float v1=max(abs(ax-.034-.10*max(0.,-q.z-.02))-.007,abs(q.z+.062)-.034),v2=max(abs(ax-.030)-.007,abs(q.z-.040)-.026),v3=max(abs(ax-.070-.08*max(0.,-q.z))-.0065,abs(q.z+.030)-.034); float vt=(1.-smoothstep(-.001,.0015,min(v1,min(v2,v3))))*step(.075,q.y);
  c=mix(c,vec3(.022),max(vt,rim)); c=mix(c,vec3(.035,.037,.04),pad); c*=1.-.3*ln(q.y-.052-.10*max(0.,-q.z)*.3,.003)*step(q.z,.09); gloss*=1.-.8*max(max(pad,vt),rim);`, { gloss: .045, bump: 0, pow: 70 });
const FRAME = CLOTH(`float st=step(q.z,.055); c=mix(vec3(.022),mix(uCol,uCol2,step(abs(q.y-.004),.006)),st);`, { gloss: .05, bump: .05 });
const BUFF = CLOTH(`c*=.8+.35*vn(vec2(atan(q.x,q.z)*9.,q.y*90.)); snowy=.12;`, { gloss: .01, bump: .45 });
const BOOT = CLOTH(`float so=1.-smoothstep(-.081,-.078,q.y); c=mix(c,vec3(.55,.54,.5),so); float la=step(abs(q.x),.024)*step(.02,q.z)*step(-.03,q.y); c=mix(c,vec3(.35),la*ln(fract(q.y*42.)-.5,.28)); c=mix(c,c*1.9,1.-smoothstep(.0,.002,abs(q.y-.09)-.008)); snowy=.5;`, { gloss: .02, bump: .2 });
const BIND = CLOTH(`c=mix(c,uCol2,step(-.02,q.y)*step(q.z,-.09)*(1.-smoothstep(.0,.002,abs(q.y-.09)-.02))); snowy=.42;`, { gloss: .03, bump: 0, pow: 40 });
const GLOVE = CLOTH(`c=mix(c,uCol2,1.-smoothstep(-.012,-.010,q.y)); c*=1.-.35*ln(q.y+.01,.004); c=mix(c,vec3(.10,.075,.05),step(.004,q.z)*step(.0,q.y)*.8); snowy=.36;`, { gloss: .015, bump: .3, pow: 10 });
const LENS = `float sh=shade(vW); float fr=.32+.68*pow(1.-max(dot(n,view),0.),3.); vec3 r=reflect(-view,n); vec3 e=r.y>0.?skyCol(r):vec3(.75,.8,.88)*(uAmb*.9+uSunCol*.22*sh); float m=smoothstep(-.14,.10,r.y+.05*vn(r.xz*7.)); e=mix(vec3(.75,.8,.88)*(uAmb*.9+uSunCol*.2),e,m); vec3 ir=mix(vec3(1.,.50,.16),vec3(.30,.62,1.),clamp(.5+vL.y*9.+(1.-dot(n,view))*.5,0.,1.)); col=vec3(.012)+e*fr*ir*1.05+uSunCol*pow(max(dot(n,normalize(uSun+view)),0.),420.)*sh*5.;`;
const DECK = `float glow=0.; float top=step(.4,vC.g); vec2 q=vL.xz; vec3 c=mix(vec3(.05,.055,.06),mix(uCol2,uCol,smoothstep(-.02,.02,sin(q.y*5.5+q.x*7.)+.25)),step(.5,top)); if(uPat>.5){ vec3 t; float ay=abs(q.y),ax=abs(q.x); if(uPat<1.5){ float w=q.y+.045*sin(q.x*26.); t=mix(uCol,uCol2,step(.12,w)); t=mix(t,uCol3,step(.20,w)*step(w,.27)); t=mix(t,uCol*.45,step(w,-.42)); } else if(uPat<2.5){ t=mix(uCol,uCol2,step(.030,ax)*step(ax,.062)); t=mix(t,uCol3,step(ax,.014)); t=mix(t,uCol2,step(.60,ay)); } else if(uPat<3.5){ vec2 k=floor((q+vec2(q.y*.6,0.))*vec2(13.,11.)); t=mix(uCol,uCol2,step(.5,hash(k))); t=mix(t,uCol3,step(.80,hash(k+9.))); } else if(uPat<4.5){ float z=abs(fract(q.y*3.+ax*4.)-.5); t=mix(uCol,uCol2,step(z,.045)*step(.18,ay)); } else if(uPat<5.5){ glow=glowAt(q); t=mix(uCol,mix(uCol3,uCol2,.5+.5*sin(q.y*6.)),glow); } else { t=mix(uCol,uCol2,.5+.5*sin(q.y*11.+q.x*9.+2.*vn(q*9.))); t=mix(t,uCol3,step(abs(ax-.085),.004)); } c=mix(uCol3*.7,t,step(.5,top)); }
  float ln1=(uPat>.5?0.:1.)*step(abs(fract(q.y*2.2+q.x*1.1)-.5),.035); c=mix(c,vec3(.85),ln1*top*step(.32,abs(q.y))); float steel=step(vC.b,.5); c=mix(c,vec3(.45),steel); float sh=shade(vW); float sn=top*smoothstep(.55,.95,vn(q*170.)*.35+vn(q*48.)*.3+vn(q*11.)*.3+uSnow*.32+.14*exp(-pow((abs(q.y)-.26)/.13,2.))-.10)*.9; c=mix(c,vec3(.88,.91,.95),sn); float nl=max(dot(n,uSun),0.); col=c*(uSunCol*nl*sh*.42+uAmb*(.7+.3*n.y)+uSunCol*.07*sh); float fr=pow(1.-max(dot(n,view),0.),4.); vec3 rr=reflect(-view,n); col+=(1.-sn)*skyCol(vec3(rr.x,abs(rr.y),rr.z))*(.05+.35*fr+.2*steel)+uSunCol*pow(max(dot(n,normalize(uSun+view)),0.),90.)*sh*.5*(1.-sn); if(uPat>4.5&&uPat<5.5) col+=mix(uCol3,uCol2,.5+.5*sin(q.y*6.-uTime*1.3))*max(glow*step(.5,top)*(1.-sn),step(top,.5)*.8)*uNight*1.6; if(uPat>5.5) col+=c*pow(max(dot(rr,normalize(uSun+vec3(0.,.4,0.))),0.),6.)*uSunCol*.25*(1.-sn);`;

// Board: camber, sidecut, upturned tips, steel edge. It bows as the turn loads up
function boardGeo({ half = .79, wide = 1, tail = 0 } = {}) {
  const L = 48, W = 8, p = [], c = [], ix = [], tip = t => clamp((-t - .8) / .2, 0, 1), notch = (t, x) => t * half + tail * .17 * tip(t) * (1 - Math.min(1, Math.abs(x) / Math.max(.01, wd(t)))), wd = t => wide * core(t), core = t => { if (tail && t < -.8) return .149 * (1 - .22 * tip(t)); const a = Math.abs(t); return a > .8 ? .149 * Math.sqrt(Math.max(0, 1 - ((a - .8) / .2) ** 2)) + .001 : .125 + .024 * (a / .8) ** 2; }, hy = a => a > .76 ? .10 * ((a - .76) / .24) ** 1.8 : 0;
  const strip = (rows, tint, flip) => { const o = p.length / 3, w = rows[0].length; for (const r of rows) for (const q of r) { p.push(...q); c.push(...tint, 1); } for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < w - 1; j++) { const k = o + i * w + j, q = [k, k + w, k + 1, k + 1, k + w, k + w + 1]; ix.push(...(flip ? q.reverse() : q)); } };
  const T = [...Array(L + 1).keys()].map(i => { const s = i / L * 2 - 1; return Math.sign(s) * Math.abs(s) ** .85; }), row = y => T.map(t => [...Array(W + 1).keys()].map(j => { const x = (j / W * 2 - 1) * wd(t); return [x, y + hy(Math.abs(t)) * (tail && t < 0 ? .4 : 1), notch(t, x)]; }));
  strip(row(.007), [1, 1, 1], false); strip(row(-.005), [1, 0, 1], true);
  for (const s of [-1, 1]) strip(T.map(t => { const y = hy(Math.abs(t)) * (tail && t < 0 ? .4 : 1); return [[s * wd(t), -.005 + y, t * half], [s * (wd(t) + .001), .007 + y, t * half]]; }), [1, 0, 0], s > 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

// Headwear, in the helmet's own space
const LIT = 'float sh=shade(vW),up=n.y*.5+.5; col=c*(uSunCol*(max(dot(n,uSun),0.)*.95+.05)*sh*.40+uAmb*mix(1.05,.75,up)+uSunCol*(1.-up)*.08);';
const WOOL = `float a=atan(vL.x,vL.z),pom=step(.158,vL.y),lf=.105*smoothstep(.15,.8,cos(a)),y0=(vL.y-lf*.75)/(1.-lf/.208); vec3 c=mix(uCol,uCol2,max(step(y0,-.012),pom)); float z=vL.y-.092+.012*abs(fract(a*2.546)-.5)*4.; c=mix(c,uCol2,step(abs(z),.010)*(1.-pom)); float rib=sin(a*46.); n=normalize(n+vec3(cos(a),0.,-sin(a))*rib*.35*(1.-pom)+(vec3(vn(vL.xy*170.),vn(vL.yz*170.),vn(vL.zx*170.))-.5)*(.35+1.1*pom)); c*=.86+.14*rib*(1.-pom); ${LIT}`;
const CREST = `vec3 c=uCol*(.75+.5*vn(vec2(vL.z*260.,vL.y*30.))); ${LIT}`;
function solid(p) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }
function bobble() {
  const rows = [[-.052, .137], [-.050, .146], [-.014, .147], [-.010, .141], [.03, .140], [.07, .128], [.10, .108], [.125, .080], [.145, .045], [.156, .006]], N = 40, p = [], ring = (o, y, r, sq, i) => { const a = i / N * 6.2832; const t = clamp((Math.cos(a) - .15) / .65, 0, 1), up = y < .157 ? .105 * t * t * (3 - 2 * t) : 0; return [Math.sin(a) * r * sq, y * (1 - up / .208) + up * .75, Math.cos(a) * r + o]; };
  const lathe = (R, o, sq) => { for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < N; i++) { const a = ring(o, ...R[k], sq, i), b = ring(o, ...R[k], sq, i + 1), c = ring(o, ...R[k + 1], sq, i), d = ring(o, ...R[k + 1], sq, i + 1); p.push(...a, ...b, ...c, ...b, ...d, ...c); } }; lathe(rows, -.008, .86); lathe([...Array(11).keys()].map(i => [.200 - Math.cos(i * .31416) * .046, Math.max(.001, Math.sin(i * .31416) * .046)]), -.008, 1);
  const g = solid(p), n = g.attributes.normal, q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), v3 = v(q.getX(i), y > .157 ? y - .200 : Math.max(0, y) * .9, q.getZ(i) + .008).normalize(); n.setXYZ(i, v3.x, v3.y, v3.z); } return g;
}
function crest() { const p = [], M = 12, at = (t, r) => { const a = -.75 + t * 2.75; return [Math.cos(a) * r * .90 + .004, Math.sin(a + 0) * r]; };   // along the crown, front to back
  for (let i = 0; i < M; i++) { const a = (i + .02) / M, b = (i + .98) / M, m = (i + .75) / M, h = .066 * Math.sin(Math.PI * (i + 1.2) / (M + 1.6)) + .028, P = (t, r, x) => { const g = 2.55 - t * 2.75 + -.05; return [x, Math.sin(g) * r, Math.cos(g) * r * -1.06 - .008]; }; const w = .011, A = P(a, .118, -w), B = P(b, .118, -w), C = P(b, .118, w), D = P(a, .118, w), E = P(m, .142 + h, 0); p.push(...A, ...B, ...E, ...B, ...C, ...E, ...C, ...D, ...E, ...D, ...A, ...E); } return solid(p); }

export const frameOf = (x, y, z, o) => new THREE.Matrix4().makeBasis(x, y, z).setPosition(o);
// Bone frame from a joint to the next, hinged about `h`
export const boneOf = (a, b, h) => { const y = v().subVectors(b, a).normalize(), x = v().copy(h).addScaledVector(y, -h.dot(y)).normalize(); return frameOf(x, y, v().crossVectors(x, y), a); };
export function ik(a, b, l1, l2, pole) {   // moves b into reach; returns the middle joint and the hinge axis
  const d = v().subVectors(b, a), max = (l1 + l2) * .993; let l = d.length() || .01; d.divideScalar(l); l = clamp(l, Math.abs(l1 - l2) + .12, max); b.copy(a).addScaledVector(d, l);
  const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), q = v().copy(pole).addScaledVector(d, -pole.dot(d)).normalize(); return { m: v().copy(a).addScaledVector(d, x).addScaledVector(q, h), h: v().crossVectors(d, q) };
}
class Spring { constructor(f, z = 1) { this.f = f; this.z = z; this.x = null; this.v = 0; } to(t, dt) { if (this.x === null) this.x = t; for (let n = Math.ceil(dt * 90) || 1, h = dt / n; n--;) { this.v += (this.f * this.f * (t - this.x) - 2 * this.z * this.f * this.v) * h; this.x += this.v * h; } return this.x; } }

// Something with weight on the end of a limb. It chases where the pose wants it, is left behind when the body speeds up, and swings on when it stops.
// `turn` is how the body rotated since last time: held muscles carry the weight round with them, loose ones only partly
class Weight {
  constructor() { this.p = null; this.v = v(); this.o = v(); }
  to(t, dt, f, z, max, push, turn) {
    if (!this.p) { this.p = t.clone(); this.v.set(0, 0, 0); } if (turn) { this.p.applyQuaternion(turn); this.v.applyQuaternion(turn); }
    for (let n = Math.ceil(dt * 120) || 1, h = dt / n; n--;) { this.v.addScaledVector(this.o.subVectors(t, this.p), f * f * h).multiplyScalar(1 / (1 + 2 * z * f * h)); if (push) this.v.addScaledVector(push, h); this.p.addScaledVector(this.v, h); }
    const o = this.o.subVectors(this.p, t), l = o.length(); if (l > max * 4) { this.p.copy(t).addScaledVector(o, max * 4 / l); this.v.multiplyScalar(.5); } return o.multiplyScalar(1 / (1 + l / max));
  }
}
const ONE = new THREE.Quaternion();

const STYLE = { carver: { low: .10, arms: -.06, back: 0 }, powder: { low: -.06, arms: .10, back: -.06 }, charger: { low: .16, arms: -.02, back: .03 }, me: { low: 0, arms: 0, back: 0 } };
// A board on its own, for hanging on a wall
export function boardMesh(i) { const C = x => ({ value: new THREE.Color(x) }), [a, b, c] = i.col, m = new THREE.Mesh(boardGeo(i.shape), propMaterial(DECK, { head: HEAD, defines: { VC: '' }, side: THREE.DoubleSide, uniforms: { uSide: { value: 1 }, uFlap: { value: 0 }, uSnow: { value: 0 }, uPack: { value: 0 }, uFlex: { value: 0 }, uCol: C(a), uCol2: C(b ?? a), uCol3: C(c ?? 0xffffff), uPat: { value: i.pat || 0 } } })); m.castShadow = m.receiveShadow = true; return m; }
// A boot's upper leans with the shin while its sole stays with the foot
const ANKLE = 'float ak=smoothstep(-.035,.085,p.y); vec3 ad=normalize(mix(vec3(0.,1.,0.),uShin,ak)),aa=vec3(ad.z,0.,-ad.x); p.xyz=p.xyz*ad.y+cross(aa,p.xyz)+aa*dot(aa,p.xyz)/(1.+ad.y); N0=N0*ad.y+cross(aa,N0)+aa*dot(aa,N0)/(1.+ad.y);';
export class RiderModel {
  constructor(scene, { color, pants, goofy, style = 'me', trim, helmet, pack, coarse = 1 }) {
    this.S = goofy ? -1 : 1; this.m = {}; this.k = STYLE[style]; this.g = new THREE.Group(); this.lean = 0; this.phase = color % 97; this.vy = 0; this.py = null;
    this.sp = { crouch: new Spring(13, .75), lean: new Spring(20, .9), upper: new Spring(9, .8), look: new Spring(7, 1), hop: new Spring(17, .55), armF: new Spring(8, .5), armR: new Spring(7, .5), twist: new Spring(8, .9), ride: new Spring(4, 1), sw: new Spring(5, 1), grab: new Spring(12, .95), press: new Spring(11, .9), fold: new Spring(9, .6), nod: new Spring(11, .5), tip: new Spring(6.5, .28), pitch: new Spring(8, .9), bal: new Spring(9, .85), lead: new Spring(9, .9) };
    const C = x => new THREE.Color(x), U = this.u = { uSide: { value: this.S }, uFlap: { value: 0 }, uSnow: { value: .3 }, uPack: { value: pack ? 1 : 0 }, uFlex: { value: 0 }, uSway: { value: v() } }, sh = shapes(coarse), body = goofy ? sh.goofy : sh.reg;
    const mat = (frag, a, b, opt = {}) => propMaterial(frag, { head: HEAD, defines: { VC: '' }, uniforms: { ...U, uCol: { value: C(a) }, uCol2: { value: C(b) }, uCol3: { value: C(0xffffff) }, uPat: { value: 0 } }, ...opt });
    const add = (n, geo, mt, Kind = THREE.Mesh) => { const o = new Kind(geo, mt); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.matrixAutoUpdate = false; this.g.add(o); return this.m[n] = o; };
    // Skeleton in its rest pose
    const S = this.S, at = (a, s) => v(a[0] * s, a[1], a[2] * S), rest = {}, T = v(0, 0, S);
    rest.pelvis = frameOf(v(1, 0, 0), Y, v(0, 0, 1), at(REST.pelvis, 1)); rest.chest = frameOf(v(1, 0, 0), Y, v(0, 0, 1), at(REST.neck, 1));
    for (const [e, s] of [['F', 1], ['R', -1]]) { const h = at(REST.hip, s), f = at(REST.foot, s), L = ik(h, f, LEN.thigh, LEN.shin, v(.35 * s, 0, S)); rest['thigh' + e] = boneOf(h, L.m, L.h); rest['shin' + e] = boneOf(L.m, f, L.h); const a = at(REST.sho, s), w = at(REST.wrist, s), el = at(REST.elbow, s), hinge = v().crossVectors(v().subVectors(w, a), v().subVectors(el, a)).normalize(); rest['arm' + e] = boneOf(a, el, hinge); rest['fore' + e] = boneOf(el, w, hinge); }
    this.bones = {}; const list = BONES.map(n => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; b.matrix.copy(rest[n]); this.g.add(b); this.bones[n] = b; return b; }); this.inverse = BONES.map(n => rest[n].clone().invert()); const skel = new THREE.Skeleton(list, this.inverse); this.packBind = rest.chest.clone().invert();
    const flap = 'p.xyz+=normal*uFlap*(sin(p.y*34.+p.x*21.+uTime*31.)*.5+sin(p.x*47.-p.z*39.+uTime*43.)*.5)*.0075; float body=1.-smoothstep(.17,.23,abs(p.x)),hem=smoothstep(1.02,.72,p.y)*smoothstep(.62,.72,p.y)*(1.-smoothstep(.30,.34,abs(p.x))),hood=smoothstep(1.32,1.38,p.y)*smoothstep(-.08,-.15,p.z*uSide)*body; p.xyz+=uSway*(hem+hood*.7);';
    for (const [n, f, a, b] of [['jacket', JACKET, color, trim ?? 0x22282d], ['pants', PANTS, pants, 0x111111]]) add(n, body[n], mat(f, a, b, { deform: flap + (n === 'pants' ? 'p.xyz-=normal*.026*smoothstep(.74,.84,p.y);' : ''), vhead: 'uniform float uFlap,uSide; uniform vec3 uSway;', side: THREE.DoubleSide }), THREE.SkinnedMesh).bind(skel, new THREE.Matrix4());
    if (pack) add('pack', body.pack, mat(PACK, pack, color));
    const lid = helmet ?? 0x1d2226, r = sh.rigid, black = 0x14171a;
    add('helmet', r.helmet, mat(HELMET, lid, black)); add('frame', r.frame, mat(FRAME, 0x1a1c1f, color)); add('lens', r.lens, mat(LENS, 0, 0)); add('buff', r.buff, mat(BUFF, trim ?? 0x2b3238, 0));
    for (const e of ['F', 'R']) { add('boot' + e, r.boot, mat(BOOT, 0x24272a, 0, { deform: ANKLE, vhead: 'uniform vec3 uShin;' })).material.uniforms.uShin = { value: v(0, 1, 0) }; add('bind' + e, r.binding, mat(BIND, 0x15171a, color)); add('hand' + e, r.glove, mat(GLOVE, 0x1b1e21, 0x33383d)); }
    add('board', boardGeo(), mat(DECK, color, 0x1b2a33, { side: THREE.DoubleSide, deform: 'p.y+=uFlex*p.z*p.z;', vhead: 'uniform float uFlex;' })); this.g.renderOrder = 1; scene.add(this.g);
  }
  // Put on what the shop sold you. `look` holds one item each for jacket, pants, head and board
  dress(look) {
    const paint = (part, i) => { const u = this.m[part].material.uniforms; i.col.forEach((c, k) => u[['uCol', 'uCol2', 'uCol3'][k]].value.set(c)); u.uPat.value = i.pat || 0; }; paint('jacket', look.jacket); paint('pants', look.pants); paint('board', look.board);
    const hat = this.m.helmet, h = look.head; this.lid ??= { geo: hat.geometry, mat: hat.material }; this.lid.mat.uniforms.uCol.value.set(h.kind === 'hat' ? 0xffffff : h.col[0]);
    if (h.kind === 'hat') { this.wool ??= { geo: bobble(), mat: propMaterial(WOOL, { head: 'uniform vec3 uCol,uCol2;', uniforms: { uCol: { value: new THREE.Color() }, uCol2: { value: new THREE.Color() } }, side: THREE.DoubleSide }) }; this.wool.mat.uniforms.uCol.value.set(h.col[0]); this.wool.mat.uniforms.uCol2.value.set(h.col[1]); hat.geometry = this.wool.geo; hat.material = this.wool.mat; } else { hat.geometry = this.lid.geo; hat.material = this.lid.mat; }
    if (h.kind === 'crest' && !this.crest) { this.crest = new THREE.Mesh(crest(), propMaterial(CREST, { head: 'uniform vec3 uCol;', uniforms: { uCol: { value: new THREE.Color(h.col[1]) } }, side: THREE.DoubleSide })); this.crest.castShadow = true; this.crest.frustumCulled = false; hat.add(this.crest); } if (this.crest) this.crest.visible = h.kind === 'crest';
    this.decks ??= {}; this.m.board.geometry = this.decks[look.board.id] ??= boardGeo(look.board.shape);
  }
  put(o, m) { o.matrix.copy(m); o.matrixWorldNeedsUpdate = true; }
  // Once the pose is set: bend the boots at the ankle to meet the shins
  ankles() { for (const e of ['F', 'R']) { const b = this.m['boot' + e], s = b.material.uniforms.uShin.value, m = b.matrix.elements, q = this.bones['shin' + e].matrix.elements, d = i => -(m[i] * q[4] + m[i + 1] * q[5] + m[i + 2] * q[6]); s.set(d(0), Math.max(.25, d(4)), d(8)).normalize(); } }
  // Small parts drop out once they are a few pixels wide
  detail(d) { const m = this.m, near = d < 32; for (const n of ['frame', 'bindF', 'bindR']) m[n].visible = near; for (const n of ['lens', 'buff', 'frame', 'handF', 'handR', 'bindF', 'bindR']) m[n].castShadow = d < 12; }
  // Sitting astride a snowmobile: knees out, hands on the bars, weight to the inside of the turn, board strapped on behind
  sit(s, r, g, dt, time) {
    if (s.K.cat) return this.drive(s, r, dt, time);
    const S = this.S, B = this.bones, N = s.N, H = s.F, L = s.L, O = s.o, fast = smooth(4, 22, r.speed), at = (l, u, f) => v().copy(O).addScaledVector(L, l).addScaledVector(N, u).addScaledVector(H, f), sp = this.sp;
    const vy = dt > .002 && this.py !== null ? clamp((O.y - this.py) / dt, -20, 20) : 0, jolt = clamp(vy - (this.vy || 0), -1.2, 1.2); this.py = O.y; this.vy = vy; sp.hop.v -= jolt * .35; const hop = clamp(sp.hop.to(0, dt), -.05, .16), up = Math.max(0, hop) + (r.air ? .08 : 0), lean = sp.lean.to(-(r.bars || 0) * (.10 + .22 * fast), dt), gas = sp.crouch.to(.25 + .35 * fast, dt);
    const hip = at(lean * .22, .86 + up, -.36), sN = v().copy(N).lerp(Y, .35).normalize(), spine = v().copy(sN).addScaledVector(H, .32 + .45 * gas).addScaledVector(L, lean).normalize(), neck = v().copy(hip).addScaledVector(spine, .5);
    const tz = v().copy(H).addScaledVector(spine, -H.dot(spine)).normalize(), tx = v().crossVectors(spine, tz).normalize(), chest = frameOf(tx, spine, tz, neck), pU = v().copy(N).lerp(spine, .4).normalize(), pX = v().copy(L).addScaledVector(pU, -L.dot(pU)).normalize();
    this.put(B.pelvis, frameOf(pX, pU, v().crossVectors(pX, pU), hip)); this.put(B.chest, chest); const a = -s.bars * .45, bc = Math.cos(a), bs = Math.sin(a);
    for (const [e, k] of [['F', S], ['R', -S]]) {
      const ft = v().copy(H).addScaledVector(L, .10 * k).normalize(), fx = v().crossVectors(N, ft).normalize(), foot = at(.355 * k, .37, .10); this.put(this.m['boot' + e], frameOf(fx, N, ft, foot));
      const h = v().copy(hip).addScaledVector(pX, .085 * k), Q0 = ik(h, foot, LEN.thigh, LEN.shin, v().copy(H).multiplyScalar(.9).addScaledVector(N, .55).addScaledVector(L, .32 * k)); this.put(B['thigh' + e], boneOf(h, Q0.m, Q0.h)); this.put(B['shin' + e], boneOf(Q0.m, foot, Q0.h));
      const sh = v().copy(neck).addScaledVector(tx, REST.sho[0] * k).addScaledVector(spine, REST.sho[1] - REST.neck[1]), gx = .32 * k, gz = -.10, w = at(gx * bc + gz * bs, 1.075, .22 - gx * bs + gz * bc), Q = ik(sh, w, LEN.arm, LEN.fore, v().copy(N).multiplyScalar(-.7).addScaledVector(L, .75 * k).addScaledVector(H, -.2)); this.put(B['arm' + e], boneOf(sh, Q.m, Q.h)); this.put(B['fore' + e], boneOf(Q.m, w, Q.h));
      const hy = v().subVectors(w, Q.m).normalize(), palm = v().copy(N).multiplyScalar(-1); palm.addScaledVector(hy, -palm.dot(hy)).normalize(); this.put(this.m['hand' + e], frameOf(v().crossVectors(hy, palm), hy, palm, w)); }
    if (this.m.pack) this.put(this.m.pack, chest.clone().multiply(this.packBind));
    const look = sp.look.to(-(r.bars || 0) * .5, dt), hu = v().copy(spine).lerp(N, .6).lerp(Y, .4).normalize(), hf = v().copy(H).applyAxisAngle(N, look + (1 - fast) * Math.sin(time * .5) * .15).addScaledVector(N, -.05); hf.addScaledVector(hu, -hf.dot(hu)).normalize();
    const hm = frameOf(v().crossVectors(hu, hf), hu, hf, v().copy(neck).addScaledVector(spine, .066).addScaledVector(hu, .088).addScaledVector(hf, .03)); for (const n of ['helmet', 'frame', 'lens', 'buff']) this.put(this.m[n], hm);
    this.put(this.m.board, frameOf(L, N, H, at(0, .565, -1.05))); for (const [e, k] of [['F', 1], ['R', -1]]) this.put(this.m['bind' + e], frameOf(v().copy(H).multiplyScalar(-1), N, L, at(0, .689, -1.05 + .26 * k)));
    this.loose(); this.u.uFlex.value = 0; this.u.uFlap.value += (smooth(6, 28, r.speed) - this.u.uFlap.value) * Math.min(1, dt * 4); this.N = N.clone(); this.qWas = this.eq = null; this.sy = O.y; this.sv = vy; this.soak = 0;
  }
  // Everything above the hips and the two legs, from a few points. Shared by driving and walking
  body(o) {
    const { S } = this, B = this.bones, { L, N, H, hip, spine, look = 0, nod = -.05 } = o, neck = v().copy(hip).addScaledVector(spine, .5), tz = v().copy(H).addScaledVector(spine, -H.dot(spine)).normalize().applyAxisAngle(spine, o.twist || 0), tx = v().crossVectors(spine, tz).normalize(), chest = frameOf(tx, spine, tz, neck), pU = v().copy(N).lerp(spine, .5).normalize(), pH = v().copy(H).applyAxisAngle(N, o.sway || 0), pX = v().crossVectors(pU, pH).normalize();
    this.put(B.pelvis, frameOf(pX, pU, v().crossVectors(pX, pU), hip)); this.put(B.chest, chest); if (this.m.pack) this.put(this.m.pack, chest.clone().multiply(this.packBind));
    for (const [e, k] of [['F', S], ['R', -S]]) {
      const f = o.foot(k), h = v().copy(hip).addScaledVector(pX, .085 * k), kn = v().copy(H).addScaledVector(N, o.knee ?? .15).addScaledVector(L, .10 * k), Q0 = ik(h, f.at, LEN.thigh, LEN.shin, kn), ft = v().copy(f.toe).normalize(), fx = v().crossVectors(f.up, ft).normalize(); this.put(this.m['boot' + e], frameOf(fx, v().crossVectors(ft, fx), ft, f.at)); this.put(B['thigh' + e], boneOf(h, Q0.m, Q0.h)); this.put(B['shin' + e], boneOf(Q0.m, f.at, Q0.h));
      const sh = v().copy(neck).addScaledVector(tx, REST.sho[0] * k).addScaledVector(spine, REST.sho[1] - REST.neck[1]), w = o.hand(k, sh, tx, tz), Q = ik(sh, w, LEN.arm, LEN.fore, v().copy(N).multiplyScalar(-.5).addScaledVector(L, .45 * k).addScaledVector(H, -.8)); this.put(B['arm' + e], boneOf(sh, Q.m, Q.h)); this.put(B['fore' + e], boneOf(Q.m, w, Q.h));
      const hy = v().subVectors(w, Q.m).normalize(), palm = v().copy(L).multiplyScalar(-k); palm.addScaledVector(hy, -palm.dot(hy)).normalize(); this.put(this.m['hand' + e], frameOf(v().crossVectors(hy, palm), hy, palm, w)); }
    const hu = v().copy(spine).lerp(Y, .75).normalize(), hf = v().copy(H).applyAxisAngle(N, look).addScaledVector(N, nod); hf.addScaledVector(hu, -hf.dot(hu)).normalize(); const hm = frameOf(v().crossVectors(hu, hf), hu, hf, v().copy(neck).addScaledVector(spine, .066).addScaledVector(hu, .088).addScaledVector(hf, .03)); for (const n of ['helmet', 'frame', 'lens', 'buff']) this.put(this.m[n], hm);
  }
  // In bed, on your back: N points at the headboard, `s` is the hips. No helmet, no pack, and the board's against the wall
  lie(b, r, dt, time) {
    const { s, X: L, N, H } = b, at = (l, u, f) => v().copy(s).addScaledVector(L, l).addScaledVector(N, u).addScaledVector(H, f), breath = Math.sin(time * 1.25) * .006;
    this.body({ L, N, H, hip: at(0, 0, 0), spine: v().copy(N).addScaledVector(H, .05 + breath).normalize(), look: 0, nod: 0, knee: 1, foot: k => ({ at: at(.09 * k, -.90, -.02), toe: v().copy(H).addScaledVector(L, .25 * k), up: N }), hand: (k, sh) => v().copy(sh).addScaledVector(N, -.50).addScaledVector(L, .07 * k).addScaledVector(H, -.02) });
    for (const n of ['helmet', 'frame', 'lens', 'buff', 'pack']) if (this.m[n]) this.m[n].visible = false; this.abed = true;
    const { bx, by, bz, bc } = b.board; this.put(this.m.board, frameOf(bx, by, bz, bc)); for (const [e, k] of [['F', 1], ['R', -1]]) this.put(this.m['bind' + e], frameOf(v().copy(bz).multiplyScalar(-1), by, bx, v().copy(bc).addScaledVector(by, .124).addScaledVector(bz, .26 * k))); this.still(dt, r); return at(0, .5 + .066 + .02, .03 + breath * 2);
  }
  up() { if (!this.abed) return; this.abed = false; for (const n of ['helmet', 'frame', 'lens', 'buff', 'pack']) if (this.m[n]) this.m[n].visible = true; }
  // Food and drink in the free hand: reach out, bring it up three times, put it down. `make(i)` builds what you hold
  serve(cup, make, dt) {
    if (cup) { if (this.cupI !== cup.i) { this.cupI = cup.i; const m = (this.cups ??= {})[cup.i.id] ??= make(cup.i); if (this.cupM && this.cupM !== m) this.cupM.visible = false; this.cupM = m; m.matrixAutoUpdate = false; if (!m.parent) this.g.add(m); } this.cupT = cup.t; } else if (this.cupI) { this.cupI = null; }
    this.cupK = (this.cupK || 0) + ((cup ? 1 : 0) - (this.cupK || 0)) * (1 - Math.exp(-dt * 6)); if (this.cupM) this.cupM.visible = !!cup && cup.t > .05 && cup.t < .97;
  }
  // Off the board: nothing carries over to the next time
  loose() { this.W = this.vel = this.tq = null; this.u.uSway.value.set(0, 0, 0); }
  still(dt, r) { this.loose(); this.u.uFlex.value = 0; this.u.uFlap.value += (smooth(6, 28, r.speed) - this.u.uFlap.value) * Math.min(1, dt * 4); this.N = null; this.qWas = this.eq = null; this.py = null; this.sy = this.sv = undefined; this.soak = 0; }
  // At the wheel of the groomer
  drive(s, r, dt, time) {
    const K = s.K.seat, { N, F: H, L, o: O } = s, at = (l, u, f) => v().copy(O).addScaledVector(L, l).addScaledVector(N, u).addScaledVector(H, f), turn = this.sp.lean.to(-(r.bars || 0), dt), back = r.vf < -.1 ? 1 : 0, look = this.sp.look.to(turn * .45 + back * 1.1 + Math.sin(time * .37) * .12, dt), hum = Math.sin(time * 61) * .0012, [wx, wy, wz, wr] = K.wheel, a = -s.bars * 1.5;
    this.body({ L, N, H, hip: at(0, K.hip[0] + hum, K.hip[1]), spine: v().copy(N).addScaledVector(H, K.fold).addScaledVector(L, turn * .06).normalize(), look, nod: -.12, twist: back * .35, knee: .9, foot: k => ({ at: at(K.foot[0] * k, K.foot[1], K.foot[2]), toe: v().copy(H).addScaledVector(N, .30).addScaledVector(L, .12 * k), up: N }),
      hand: k => { const q = clamp(a, -.9, .9), c = Math.cos(q) * wr * k, y = Math.sin(q) * wr * k; return at(wx + c, wy + y * .6, wz - .03 - y * .3); } });
    const [bl, bu, bf] = K.board; this.put(this.m.board, frameOf(L, N, H, at(bl, bu, bf))); for (const [e, k] of [['F', 1], ['R', -1]]) this.put(this.m['bind' + e], frameOf(v().copy(H).multiplyScalar(-1), N, L, at(bl, bu + .124, bf + .26 * k))); this.still(dt, r);
  }
  // Walking, boots planted while the body passes over them, board under the right arm. `ground(x, z)` is the floor height
  walk(p, r, dt, time, ground) {
    const vf = r.vf, sp = Math.abs(vf), run = smooth(2.1, 3.4, sp), go = smooth(.05, .5, r.speed), n = Math.sin(r.heading), c = Math.cos(r.heading), H = v(n, 0, c), L = v(c, 0, -n), S = this.S, sink = r.sink || 0, st = mix(.60, .40, run), C = stride(vf), g = r.gait, w2 = Math.PI * 2, air = r.air ? 1 : 0, high = sink / .15;
    const pace = this.sp.ride.to(go, dt), mark = Math.max(pace, r.speed < .3 ? Math.min(1, Math.abs(r.bars)) * .8 : 0), reach = Math.min(.42, C * st / 2) * pace, crouch = this.sp.crouch.to(r.crouch + .10 * run + .10 * high + .2 * air, dt), hill = r.deck ? 0 : clamp(r.snow.hx * n + r.snow.hz * c, -.8, .8), lean = this.sp.lean.to(.04 + .05 * pace + .13 * run + .22 * Math.max(0, hill), dt), bob = Math.cos(g * w2 * 2) * mix(-.018, .035, run) * pace, breath = Math.sin(time * 1.7) * .005, sway = Math.sin(g * w2) * .022 * pace * (1 - .5 * run);
    const hip = v(p.x, p.y - sink * .8, p.z).addScaledVector(L, sway).addScaledVector(H, -.02 - lean * .10).addScaledVector(Y, .895 - .035 * pace - .30 * crouch + bob + breath - .10 * Math.abs(hill) * pace), phase = k => ((g + (k > 0 ? 0 : .5)) % 1 + 1) % 1, slope = r.deck ? Y : v(-r.snow.hx, 1, -r.snow.hz).normalize();
    const look = this.sp.look.to(-r.bars * .45 + (1 - pace) * Math.sin(time * .43) * .45, dt), carry = -1, spine = v().copy(Y).addScaledVector(H, lean).addScaledVector(L, -carry * .035 - sway * .8).normalize(), twist = -Math.sin(g * w2 + 1.57) * .10 * pace;
    const foot = k => { const q = phase(k); let f, lift = 0, tip; if (q < st) { const u = q / st; f = reach * (1 - 2 * u); tip = mix(.28 * (1 - smooth(0, .18, u)), 0, 0) - .62 * smooth(.62, 1, u); lift = .115 * smooth(.62, 1, u) ** 1.4; } else { const u = (q - st) / (1 - st), e = u * u * (3 - 2 * u); f = reach * (2 * e - 1); tip = mix(-.62, .28, smooth(.05, .85, u)); lift = .115 * (1 - u) ** 2 + Math.sin(Math.PI * u) * (.05 + .13 * run + .20 * high); }
      lift *= mark; tip *= pace; const fx = p.x + n * f + c * k * (.105 - .03 * pace), fz = p.z + c * f - n * k * (.105 - .03 * pace), y = air ? p.y + .06 : Math.max(p.y - .45, Math.min(p.y + .5, ground(fx, fz))), t = v().copy(H).addScaledVector(L, .14 * k); t.addScaledVector(slope, -t.dot(slope)).normalize(); return { at: v(fx, y - sink + .108 + lift, fz), toe: t.multiplyScalar(Math.cos(tip)).addScaledVector(slope, Math.sin(tip)), up: slope }; };
    const bA = .10 + Math.sin(g * w2 * 2) * .025 * pace, bob2 = bob * .6, bc = v().copy(hip).addScaledVector(L, carry * .315).addScaledVector(Y, .13 + bob2).addScaledVector(H, .06), bz = v().copy(H).multiplyScalar(Math.cos(bA)).addScaledVector(Y, Math.sin(bA)), by = v().copy(L).multiplyScalar(carry).addScaledVector(Y, .10); by.addScaledVector(bz, -by.dot(bz)).normalize(); const bx = v().crossVectors(by, bz);
    const walkHand = (k, sh) => { const a = Math.cos((phase(k) + .02) * w2) * -1 * pace; return v().copy(sh).addScaledVector(Y, -.50 + .20 * run + .05 * Math.abs(a) + .16 * air).addScaledVector(H, .05 + a * (.17 + .10 * run) + .14 * run).addScaledVector(L, k * (.07 + .18 * air - .05 * run)); };
    this.body({ L, N: Y, H, hip, spine, look, nod: -.06 - .12 * Math.max(0, -hill) + .12 * Math.max(0, hill), twist, sway: -twist * .7, foot,
      hand: (k, sh) => { if (k === carry) return v().copy(bc).addScaledVector(Y, -.145).addScaledVector(L, carry * .045); const swing = walkHand(k, sh), K = this.cupK || 0; if (K < .01) return swing; const q = clamp((this.cupT || 0), 0, 1), up = smooth(.14, .24, q) * (1 - smooth(.32, .40, q)) + smooth(.44, .52, q) * (1 - smooth(.60, .67, q)) + smooth(.71, .78, q) * (1 - smooth(.87, .94, q)), at = v().copy(sh).addScaledVector(Y, mix(-.27, .015, up)).addScaledVector(H, mix(.36, .20, up)).addScaledVector(L, -k * mix(.05, .17, up)); this.sipUp = up; return swing.lerp(at, K); } });
    if (this.cupM?.visible) { const h = this.m[S > 0 ? 'handF' : 'handR'].matrix, e = h.elements, up = this.sipUp || 0, eat = this.cupI && ['bread', 'bowl'].includes(this.cupI.cup), ty = v().copy(Y).addScaledVector(H, eat ? 0 : -1.1 * up * smooth(0, 1, this.cupT + .25)).normalize(), tx = v().crossVectors(ty, H).normalize(), tz = v().crossVectors(tx, ty), s = this.cupI?.cup, low = s === 'wine' ? .09 : s === 'bowl' ? .02 : s === 'bread' ? .02 : s === 'shot' ? .03 : .055; this.put(this.cupM, frameOf(tx, ty, tz, v(e[12], e[13], e[14]).addScaledVector(v(e[4], e[5], e[6]), .075).addScaledVector(H, .045).addScaledVector(ty, -low))); }
    this.put(this.m.board, frameOf(bx, by, bz, bc)); for (const [e, k] of [['F', 1], ['R', -1]]) this.put(this.m['bind' + e], frameOf(v().copy(bz).multiplyScalar(-1), by, bx, v().copy(bc).addScaledVector(by, .124).addScaledVector(bz, .26 * k))); this.still(dt, r);
  }
  // On the chairlift. `c` is the seat: s its place, X left, N up along the hanger, H forward; bar runs from 0 (up) to 1 (down).
  // On a board the front foot stays strapped in, and the board hangs from it, resting on the footrest; on foot you hold it upright beside you
  chair(c, r, dt, time) {
    const { s, X: L, N, H, bar, walk, load } = c, S = this.S, at = (l, u, f) => v().copy(s).addScaledVector(L, l).addScaledVector(N, u).addScaledVector(H, f), look = this.sp.look.to(.22 * Math.sin(time * .31) + .16 * Math.sin(time * .83 + 2), dt), swing = (1 - bar) * .05 * Math.sin(time * 2.1), slump = this.sp.lean.to(-.10 + .10 * bar, dt), breath = Math.sin(time * 1.6) * .004;
    const turn = walk ? .10 * S : -.95 * S, fy = mix(-.36, -.335, bar), fz = mix(.44, .60, bar) + swing, front = v().copy(H).applyAxisAngle(N, turn).normalize(), free = v().copy(H).applyAxisAngle(N, -.12 * S);
    this.body({ L, N, H, hip: at(0, .135 + breath, -.02), spine: v().copy(N).addScaledVector(H, slump).normalize(), look, nod: -.10, knee: .9,
      foot: k => k === S || walk ? { at: at((walk ? .10 : .13) * k, fy + (walk ? .02 : 0), fz), toe: v().copy(k === S ? front : free).addScaledVector(N, .10), up: N } : { at: at(.12 * k, fy + .03, fz - .06 - swing * 1.6), toe: v().copy(free).addScaledVector(N, .05), up: N },
      hand: (k, sh) => { const rest = at(.17 * k, .235, .30), hold = at(.20 * k, .475, .415); if (walk && k === -1) return at(-.31, .28, .36); return rest.lerp(hold, bar); } });
    if (walk) { const by = v().copy(L).multiplyScalar(-1).addScaledVector(H, .12).normalize(), bz = v().copy(N).addScaledVector(H, -.10); bz.addScaledVector(by, -bz.dot(by)).normalize(); const bx = v().crossVectors(by, bz), bc = at(-.37, .36, .40); this.put(this.m.board, frameOf(bx, by, bz, bc)); for (const [e, k] of [['F', 1], ['R', -1]]) this.put(this.m['bind' + e], frameOf(v().copy(bz).multiplyScalar(-1), by, bx, v().copy(bc).addScaledVector(by, .124).addScaledVector(bz, .26 * k))); }
    else { const f = at(.13 * S, fy, fz), by = v().copy(N).addScaledVector(H, -.10).normalize(), tx = v().copy(front); tx.addScaledVector(by, -tx.dot(by)).normalize(); const bz = v().crossVectors(tx, by).multiplyScalar(S).normalize(), bx = v().crossVectors(by, bz), bc = v().copy(f).addScaledVector(by, -.124).addScaledVector(bz, -.26); this.put(this.m.board, frameOf(bx, by, bz, bc)); for (const [e, k] of [['F', 1], ['R', -1]]) this.put(this.m['bind' + e], frameOf(v().copy(bz).multiplyScalar(-1), by, bx, v().copy(bc).addScaledVector(by, .124).addScaledVector(bz, .26 * k))); }
    this.still(dt, r);
  }
  // Changing between board, boots and machines: carry every part across from where it was, with a small hop
  settle(kind, r, dt) {
    this.parts ??= [...Object.values(this.bones), ...Object.entries(this.m).filter(([n]) => n !== 'jacket' && n !== 'pants').map(q => q[1])]; const P = this.parts;
    if (this.kind !== kind) { if (this.last && this.kind && !r.fall && this.last[0].p.distanceTo(new THREE.Vector3().setFromMatrixPosition(P[0].matrix)) < 7) { this.from = this.last; this.ft = 0; this.fT = clamp(.55 + .14 * this.last[0].p.distanceTo(new THREE.Vector3().setFromMatrixPosition(P[0].matrix)), .6, 1.1); } else this.from = null; this.kind = kind; }
    if (this.from) { this.ft += dt; const k = smooth(0, this.fT, this.ft), a = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = Math.sin(Math.PI * k) * Math.min(.45, .10 + .10 * this.from[0].p.distanceTo(a.setFromMatrixPosition(P[0].matrix))); P.forEach((o, i) => { o.matrix.decompose(a, q, s); const f = this.from[i]; a.lerpVectors(f.p, a.clone(), k); a.y += up; o.matrix.compose(a, f.q.clone().slerp(q, k), s.set(1, 1, 1)); o.matrixWorldNeedsUpdate = true; }); if (k >= 1) this.from = null; }
    this.last ??= P.map(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion() })); if (!this.from) P.forEach((o, i) => o.matrix.decompose(this.last[i].p, this.last[i].q, SC)); else if (this.ft > 0) this.last = P.map(o => { const p = new THREE.Vector3(), q = new THREE.Quaternion(); o.matrix.decompose(p, q, SC); return { p, q }; });
  }
  pose(p, r, g, dt, time) {
    const S = this.S, K = this.k, s = this.sp, air = r.air ? 1 : 0, falling = r.fall > 0, D = r.sw ? -1 : 1, sh = Math.sin(r.heading) * D, ch = Math.cos(r.heading) * D;
    // Riding switch: the same body, going the other way
    // Eyes on where you're going: coming in backwards, the head comes round before you land
    if (!r.aloft) this.back = r.sw ? 1 : 0; else if (r.left < .9 && r.speed > 3) this.back = Math.cos(Math.atan2(r.vx, r.vz) - r.heading + (r.spin || 0) * r.left) * D < 0 ? 1 : 0;
    const turned = s.sw.to(this.back || 0, dt), face = 1 - 2 * turned;
    const N = v(-g.hx, 1, -g.hz).normalize(); if (r.rail?.tx !== undefined) { const q = r.rail; N.set(-q.tx * q.ty, 1 - q.ty * q.ty, -q.tz * q.ty).normalize(); } else if (air) N.lerp(Y, .5).normalize();
    this.N ??= N.clone(); this.N.lerp(N, 1 - Math.exp(-dt * (18 - 9 * (g.chop || 0)))).normalize(); N.copy(this.N);
    const F = v(sh, 0, ch); F.addScaledVector(N, -F.dot(N)).normalize(); const across = r.cut ? -r.cut * S * D : 1; if (r.brake > .05) F.applyAxisAngle(N, r.brake * 1.1 * S * D * across);   // board thrown across the slope, whichever way it was twisted
    // Small bumps rock the board under you
    const ease = 1 - Math.exp(-dt * 9), j1 = this.j1 = (this.j1 || 0) + ((r.fall > 0 ? 0 : r.jit || 0) - (this.j1 || 0)) * ease, j2 = this.j2 = (this.j2 || 0) + ((r.fall > 0 ? 0 : r.jit2 || 0) - (this.j2 || 0)) * ease; if (j1 || j2) { const q = v().crossVectors(F, N); N.applyAxisAngle(q, j1 * .06); F.applyAxisAngle(q, j1 * .06); N.applyAxisAngle(F, j2 * .06); }
    const Rt = v().crossVectors(F, N); let edge = r.edge * D; if (r.brake > .05) edge = edge * (1 - r.brake) - .55 * r.brake * S * across;
    const lean = this.lean = s.lean.to(edge, dt), ride = s.ride.to(clamp(r.speed / 4, 0, 1), dt);
    // Legs work against the ground: sudden rises push the knees up before the body follows
    if (this.py === null || Math.abs(p.y - this.py) > 4) { this.py = p.y; this.vy = r.vy; } const vy = dt > .002 ? (p.y - this.py) / dt : this.vy, jolt = clamp(vy - this.vy, -1.2, 1.2); this.vy = vy; this.py = p.y; s.hop.v += jolt * (.55 - .35 * (g.chop || 0));
    const hop = clamp(s.hop.to(0, dt), -.10, .42);
    // Bigger ones: the knees fold and stretch so the body travels smoother than the board
    this.sv = (this.sv ?? vy) + (vy - (this.sv ?? vy)) * (1 - Math.exp(-dt * 3.5)); this.sy = (this.sy ?? p.y) + this.sv * dt; this.sy += (p.y - this.sy) * (1 - Math.exp(-dt * 5)); if (Math.abs(p.y - this.sy) > 1) this.sy = p.y; const soak = air || falling ? 0 : clamp((p.y - this.sy) * 2, -.25, .45); this.soak = (this.soak || 0) + (soak - (this.soak || 0)) * (1 - Math.exp(-dt * 11));
    let tuck = 0, lift = 0, flail = 0;
    if (falling) {
      const u = 1 - r.fall / (r.fallLen || 2), down = smooth(0, .13, u) * (1 - smooth(.68, .97, u)), side = r.fallSide || 1, k = r.fallKind, fast = clamp((r.fallSpeed || 8) / 18, .4, 1), rollT = smooth(0, .62, u);
      flail = Math.sin(clamp(u * 1.5, 0, 1) * Math.PI) * (k === 'wash' ? .35 : 1); tuck = down * (k === 'over' || k === 'cart' ? .8 : .3);
      const spinBy = (axis, ang) => { N.applyAxisAngle(axis, ang); F.applyAxisAngle(axis, ang); }, lie = (sd, ang) => N.applyAxisAngle(F.clone(), ang * sd);
      if (k === 'over') { const ang = 6.283 * rollT; spinBy(Rt.clone(), r.fallBack ? ang : -ang); lift = .5 * (1 - Math.cos(ang)); lie(S, .9 * down); }
      else if (k === 'cart') { const up = N.clone(), turns = fast > .85 ? 2 : 1, ang = 6.283 * turns * rollT; spinBy(up, side * 2.2 * Math.sin(u * Math.PI)); lie(side, ang); lift = .60 * (1 - Math.cos(ang)) + .3 * Math.abs(Math.sin(ang * .5)) * (1 - u); }
      else if (k === 'slam') { spinBy(N.clone(), side * .7 * down); lie(-S, 1.42 * down); lift = .16 * down; }
      else if (k === 'tree') { spinBy(N.clone(), side * 2.6 * rollT * (1 - smooth(.75, 1, u))); lie(-side, 1.3 * down); lift = .18 * down + .35 * Math.sin(clamp(u / .22, 0, 1) * Math.PI); }
      else { spinBy(N.clone(), side * .9 * down); lie(side, 1.22 * down); lift = .15 * down; }
      Rt.crossVectors(F, N);
    }
    // Flips turn about the hips, not the board
    const flip = falling ? 0 : (r.flip || 0) * D, up = v(); if (flip) { up.copy(N).multiplyScalar(.8); N.applyAxisAngle(Rt, -flip); F.applyAxisAngle(Rt, -flip); up.addScaledVector(N, -.8); }
    // Touching down, falling and getting up each change the pose at a stroke. Carry on from how the body was a moment ago and ease into the new one
    this.arch = (this.arch || 0) + ((falling ? 0 : r.arch || 0) - (this.arch || 0)) * (1 - Math.exp(-dt * 16)); if (this.arch > .002) up.addScaledVector(Y, this.arch);
    const base = up.addScaledVector(Y, lift), st = falling ? 2 : r.rail ? 3 : r.aloft ? 1 : 0, qn = new THREE.Quaternion().setFromRotationMatrix(frameOf(v().crossVectors(N, F), N, F, base)); let ek = 0;
    if (this.qWas && st !== this.st && Math.hypot(p.x - this.pw.x, p.z - this.pw.z) < 4) { this.eq = this.qWas.clone().multiply(qn.clone().invert()); if (this.eq.w < 0) this.eq.set(-this.eq.x, -this.eq.y, -this.eq.z, -this.eq.w); this.eb = v().subVectors(this.bWas, base); this.et = 0; this.eT = clamp(.16 + .24 * 2 * Math.acos(clamp(this.eq.w, -1, 1)) + .3 * this.eb.length(), .16, .6); }
    if (this.eq) { this.et += dt; ek = 1 - smooth(0, this.eT, this.et); if (ek <= 0) this.eq = null; else { const e = new THREE.Quaternion().slerp(this.eq, ek); N.applyQuaternion(e); F.applyQuaternion(e); Rt.crossVectors(F, N); base.addScaledVector(this.eb, ek); qn.premultiply(e); } }
    this.st = st; this.qWas = qn; this.bWas = base.clone(); this.pw = { x: p.x, z: p.z };
    // What the ride does to a body: `acc` is how hard you're being pushed about, `turn` how far the body has come round. Muscles hold on while riding and let go in a fall
    const W = this.W ??= { spine: new Weight(), head: new Weight(), F: new Weight(), R: new Weight(), cloth: new Weight() }, now = v(r.vx || 0, r.vy || 0, r.vz || 0); this.vel ??= now.clone(); const acc = v().subVectors(now, this.vel).multiplyScalar(9); this.vel.lerp(now, 1 - Math.exp(-dt * 9)); acc.clampLength(0, falling ? 26 : 14);
    const limp = this.limp = (this.limp || 0) + ((falling ? 1 - smooth(.55, .9, 1 - r.fall / (r.fallLen || 2)) : 0) - (this.limp || 0)) * (1 - Math.exp(-dt * (falling ? 12 : 5))), dq = this.tq ? qn.clone().multiply(this.tq.clone().invert()) : ONE.clone(); if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w); this.tq = qn.clone(); const held = ONE.clone().slerp(dq, 1 - .30 * limp);
    // Only a real knock folds you up. Ordinary bumps stay in the legs
    const knock = (r.rail ? 0 : 1) * Math.sign(jolt) * Math.max(0, Math.abs(jolt) - .22); s.fold.v += Math.max(0, knock) * 3.6; s.nod.v += knock * 2.2; s.hop.v += Math.max(0, knock) * 1.8; const fold = clamp(s.fold.to(0, dt), -.14, .62), nod = clamp(s.nod.to(0, dt), -.16, .26);
    // A crooked landing leaves you fighting for balance; so does a rail
    if (this.wasAir && !r.aloft && !r.air && !falling) { const off = this.skew || 0, bad = r.speed > 3 ? clamp(Math.max(Math.abs(off) * 3 - .15, (acc.y / 9 - 4) * .10, (r.tipsy || 0) * .6), 0, 1) : 0; if (bad > .15) { this.wob = bad; s.tip.v += (Math.sign(off) || 1) * D * bad * 1.9; } } this.wasAir = !!(r.aloft && r.air); this.skew = Math.sin(Math.atan2(r.vx || 0, r.vz || 0) - r.heading);
    this.wob = Math.max(0, (this.wob || 0) - dt * .6); const onRail = r.rail ? 1 : 0, bal = s.bal.to(falling ? 0 : Math.max(onRail * .85, Math.min(1, this.wob * 1.6)), dt), tip = clamp(s.tip.to(onRail * (Math.sin(time * 2.3 + this.phase) * .07 + Math.sin(time * 3.7) * .035), dt), -.28, .28);
    const work = clamp((r.load - 1.15) * .9, 0, 1) + (falling ? .8 : 0) + (r.tuck || 0) * .3; this.puff = clamp((this.puff || 0) + dt * (work * .10 - .035), 0, 1); this.lungs = (this.lungs || 0) + dt * (1.7 + 1.9 * this.puff);
    const tilt = (a) => v().copy(N).multiplyScalar(Math.cos(a)).addScaledVector(Rt, Math.sin(a)), th = lean * .84, U = tilt(th), BU = tilt(lean), T = v().crossVectors(F, U).multiplyScalar(S);
    const O = v(p.x, p.y, p.z).addScaledVector(N, Math.abs(Math.sin(lean)) * .125 + .012 - (g.powder || 0) * .10 * (1 - air)); O.add(base);
    // A hand on the board: legs folded up under you, back rounded down to it. The board tips a little with some of them
    const reach = r.grab && air ? r.grab : null; if (reach && Math.abs(this.sp.grab.x || 0) < .08) this.gKind = reach; const gk = clamp(s.grab.to(reach && reach === this.gKind ? 1 : 0, dt), 0, 1.03), A = GRAB[this.gKind] || GRAB.indy, on = D * (A.tip || 0), hand = on || A.hand;
    if (gk > .001) O.addScaledVector(N, .20 * gk * smooth(.05, .45, r.left || 0));
    // Pressing: the board pivots over its nose or tail, and you stand over that end
    const pr = s.press.to(r.aloft && !r.flat ? 0 : (r.press || 0) * D, dt), Fb = v().copy(F), Ub = v().copy(BU); if (Math.abs(pr) > .002) { const a = pr * .27; Fb.applyAxisAngle(Rt, -a); Ub.applyAxisAngle(Rt, -a); O.addScaledVector(N, Math.abs(Math.sin(a)) * .62); }
    if (gk > .001) { const roll = A.roll * S * gk, yaw = A.yaw * S * gk; Ub.applyAxisAngle(Fb, roll); Fb.applyAxisAngle(Ub, yaw); }
    const te = clamp(lean * S / 1.1, -1, 1), toe = Math.max(0, te), heel = Math.max(0, -te), slow = 1 - ride, breath = Math.sin(this.lungs + this.phase) * (.006 + .011 * this.puff) * slow, shift = Math.sin(time * .43 + this.phase) * slow;
    const c = clamp(s.crouch.to(clamp(r.crouch + air * .42 + K.low * ride + .10 * ride + tuck * .8, 0, 1), dt) + hop * 1.4 + this.soak + .06 * Math.abs(j1), -.05, 1.1);
    const at = (o, f, u, w) => v().copy(o).addScaledVector(F, f).addScaledVector(U, u).addScaledVector(T, w);
    const hip = at(O, mix((.035 * shift) + face * (K.back * ride * (g.powder || 0) + .03 * r.tuck - .03 * r.brake), .10 * on, gk) + .19 * pr, mix(.895 - .33 * c - .05 * toe - .15 * heel + breath, A.hip, gk) - .04 * Math.abs(pr), mix(.10 * toe - .25 * heel - .13 * Math.max(0, c), A.back, gk));
    // The board tips under you and the hips stay level, so one knee folds while the other opens
    const slopeF = Math.asin(clamp(F.y, -1, 1)), firm = this.firm = (this.firm || 0) + ((air || falling || r.rail ? 0 : 1) - (this.firm || 0)) * (1 - Math.exp(-dt * 7)); if (air || falling) { s.pitch.x = slopeF; s.pitch.v = 0; } const rock = clamp(slopeF - s.pitch.to(slopeF, dt), -.22, .22) * firm; hip.addScaledVector(F, rock * .5);
    // Upper body: folds at the waist and stays more upright than the legs
    const bend = mix(.10 + .20 * ride + .50 * Math.max(0, c) + .45 * heel - .34 * toe + .22 * r.tuck + .05 * j1 + fold, A.bend, gk), angul = .03 * j2 + (s.upper.to(lean, dt) - lean) * .35 - lean * .16;
    const spine = v().copy(U).multiplyScalar(Math.cos(bend)).addScaledVector(T, Math.sin(bend)).addScaledVector(F, mix(face * (.06 * ride + .22 * r.tuck), on ? A.lean * on : A.lean, gk) + .10 * pr).normalize().applyAxisAngle(F, angul + tip * .8).normalize(); spine.add(W.spine.to(spine, dt, mix(13, 7, limp), mix(.62, .42, limp), mix(.26, .60, limp), v().copy(acc).multiplyScalar(-mix(2.1, 2.0, limp)), held)).normalize(); const neck = v().copy(hip).addScaledVector(spine, .5);
    const twist = s.twist.to(face * ride * (.34 + .16 * heel - .30 * toe + .25 * r.tuck) + r.spin * .12 * -S + .08 * shift - S * s.lead.to(clamp(s.lean.v * .10, -.36, .36) * (1 - air), dt), dt), tz = v().copy(T).multiplyScalar(S).applyAxisAngle(spine, twist * S), tx = v().crossVectors(spine, tz).normalize(); tz.crossVectors(tx, spine);
    const chest = frameOf(tx, spine, tz, neck), B = this.bones, pelU = v().copy(U).lerp(spine, .45).normalize(), pelX = v().copy(F).applyAxisAngle(Rt, -rock); pelX.addScaledVector(pelU, -pelX.dot(pelU)).normalize();
    this.put(B.pelvis, frameOf(pelX, pelU, v().crossVectors(pelX, pelU), hip)); this.put(B.chest, chest);
    const inC = (x, y, z) => v().copy(neck).addScaledVector(tx, x).addScaledVector(spine, y).addScaledVector(tz, z * S);
    const swing = clamp(-jolt * 1.2, -.5, .5), aF = s.armF.to(lean * S * .10 + air * .16 , dt), aR = s.armR.to(-lean * S * .12 + air * .20 , dt); s.armF.v += swing * .5 + j1 * dt * 9; s.armR.v += swing * .6 - j2 * dt * 10;
    for (const [e, k] of [['F', 1], ['R', -1]]) {
      const duck = (k > 0 ? .30 : -.14), ft = v().crossVectors(Fb, Ub).multiplyScalar(S).applyAxisAngle(Ub, duck * S), fx = v().crossVectors(Ub, ft).normalize(), foot = v().copy(O).addScaledVector(Fb, .26 * k).addScaledVector(Ub, .124 + .0676 * this.u.uFlex.value), fm = frameOf(fx, Ub, ft, foot); this.put(this.m['boot' + e], fm); this.put(this.m['bind' + e], fm);
      const h = v().copy(hip).addScaledVector(pelX, .085 * k), ank = v().copy(foot), pole = v().copy(T).addScaledVector(F, (k > 0 ? .42 : .30 - .55 * toe) * k), L = ik(h, ank, LEN.thigh, LEN.shin, pole); this.put(B['thigh' + e], boneOf(h, L.m, L.h)); this.put(B['shin' + e], boneOf(L.m, ank, L.h));
      const a = inC(REST.sho[0] * k, REST.sho[1] - REST.neck[1], 0), up = K.arms * ride;
      const w = k > 0 ? inC(mix(.27, .50 - .10 * r.tuck, ride), mix(-.55, -.33 + up - .10 * toe + .10 * heel, ride) + aF, mix(.10, .20 + .10 * heel, ride)) : inC(mix(-.27, -.44 + .16 * r.tuck, ride), mix(-.55, -.36 + up + .12 * toe - .04 * heel, ride) + aR, mix(.10, .16 + .10 * heel + .08 * r.tuck, ride));
      if (gk > .001) { if (k === hand) { w.lerp(v().copy(O).addScaledVector(Fb, on ? A.f * on : A.f).addScaledVector(v().crossVectors(Fb, Ub).multiplyScalar(S), A.side * .125).addScaledVector(Ub, .055), gk); if (gk > .9) this.gap = w.distanceTo(a); } else w.lerp(v().copy(a).addScaledVector(tx, .40 * k).addScaledVector(Y, .24), gk * .8); }
      if (bal > .01) w.lerp(inC(.50 * k, -.10 + tip * k * .9, .12), bal * .75 * (1 - gk));
      if (k > 0 && r.lift?.grip) { const q = r.lift.grip; w.lerp(v(q.x, q.y, q.z), q.k); }   // holding on to the T-bar
      if (flail > .01) { const [x, y, z] = FLING[r.fallKind] || FLING.wash; w.lerp(inC(x * k, y + .07 * Math.sin(time * 5 + k), z), flail * .85); }
      if (nod || fold) w.addScaledVector(spine, -.22 * fold * (1 - gk));
      w.sub(O); w.add(W[e].to(w, dt, mix(k > 0 ? 10.5 : 9.5, 6.5, limp), mix(.52, .34, limp), mix(.20, .36, limp), v().copy(acc).multiplyScalar(-mix(1.3, 1.3, limp)), held).multiplyScalar(1 - Math.min(1, gk))).add(O);
      if (!air || falling) { const q = v(-g.hx, 1, -g.hz).normalize(), deep = .07 - v(w.x - p.x, w.y - p.y, w.z - p.z).dot(q); if (deep > -.12 && !r.rail) w.addScaledVector(q, deep > .12 ? deep : (deep + .12) ** 2 / .48); }
      const back = v().copy(spine).multiplyScalar(-.75).addScaledVector(tz, -S * .55).addScaledVector(tx, .5 * k), Q = ik(a, w, LEN.arm, LEN.fore, back); this.put(B['arm' + e], boneOf(a, Q.m, Q.h)); this.put(B['fore' + e], boneOf(Q.m, w, Q.h));
      const hy = v().subVectors(w, Q.m).normalize(), palm = v().copy(tx).multiplyScalar(-k); palm.addScaledVector(hy, -palm.dot(hy)).normalize(); this.put(this.m['hand' + e], frameOf(v().crossVectors(hy, palm), hy, palm, w));
    }
    // Hem and hood trail behind, blow back with speed and slide up when you're upside down
    { const pull = v().copy(acc).multiplyScalar(-1.3).addScaledVector(now, -.16).addScaledVector(Y, -9.8).addScaledVector(spine, 9.8), q = W.cloth.to(v(), dt, 12, .34, .05, pull, held); this.u.uSway.value.set(q.dot(tx), q.dot(spine), q.dot(tz)); if (this.m.pack) { const k = chest.clone().multiply(this.packBind); k.elements[12] += q.x * .3; k.elements[13] += q.y * .3; k.elements[14] += q.z * .3; this.put(this.m.pack, k); } }
    // Head: level with the horizon, eyes through the turn
    const look = s.look.to(clamp(lean * .62 + (r.spin || 0) * .25, -.9, .9), dt) + slow * Math.sin(time * .31 + this.phase) * .5 + .02 * j2, hu = v().copy(spine).lerp(N, .7).lerp(Y, .35 * Math.max(0, 1 - Math.abs(flip) * 2) * (1 - ek)).normalize(), hf = v().copy(F).applyAxisAngle(N, -look - S * 2.75 * turned).addScaledVector(N, -.10 - nod); hu.add(W.head.to(hu, dt, mix(17, 8, limp), mix(.7, .45, limp), mix(.16, .50, limp), v().copy(acc).multiplyScalar(-mix(1.2, 1.8, limp)), held)).normalize(); hf.addScaledVector(hu, -hf.dot(hu)).normalize();
    const hd = v().copy(neck).addScaledVector(spine, .066).addScaledVector(hu, .088).addScaledVector(hf, .03), hm = frameOf(v().crossVectors(hu, hf), hu, hf, hd); for (const n of ['helmet', 'frame', 'lens', 'buff']) this.put(this.m[n], hm);
    const X = v().crossVectors(Ub, Fb); this.put(this.m.board, frameOf(X, Ub, Fb, O));
    this.u.uFlex.value += ((air ? -.02 : clamp((r.load - .9) * .11 * Math.min(1, Math.abs(lean) + .15), -.02, .14)) - this.u.uFlex.value) * Math.min(1, dt * 14);
    this.u.uFlap.value += (smooth(6, 28, r.speed) - this.u.uFlap.value) * Math.min(1, dt * 4);
    const w = this.u.uSnow; w.value = clamp(w.value + dt * ((falling ? .9 : 0) + (g.powder || 0) * r.speed * .004 - .012), .12, 1);
  }
}
// Where the hands go in each kind of fall, from the neck: out from the shoulder, up, toward the toes
const FLING = { wash: [.42, -.14, .16], over: [.24, .20, .36], slam: [.38, -.30, -.22], cart: [.48, .10, .10], tree: [.34, .02, .34] };
// Each grab: which hand (1 front), where along the board, toe side or heel side, then hip height and set-back, how far you fold, how far you lean along the board, and how the board tips and turns
const GRAB = {
  indy: { hand: -1, f: -.06, side: 1, hip: .42, back: -.17, bend: 1.25, lean: -.10, roll: 0, yaw: 0 }, mute: { hand: 1, f: .08, side: 1, hip: .42, back: -.17, bend: 1.25, lean: .10, roll: 0, yaw: .22 },
  melon: { hand: 1, f: .08, side: -1, hip: .39, back: 0, bend: .85, lean: 1.6, roll: 0, yaw: 0 }, method: { hand: 1, f: .18, side: -1, hip: .43, back: .06, bend: .35, lean: 1.7, roll: .7, yaw: .20 },
  nose: { tip: 1, hand: 1, f: .66, side: 0, hip: .42, back: -.14, bend: .85, lean: .95, roll: 0, yaw: 0 }, tail: { tip: -1, hand: -1, f: .66, side: 0, hip: .42, back: -.14, bend: .85, lean: .95, roll: 0, yaw: 0 },
};
const mix = (a, b, t) => a + (b - a) * t, SC = new THREE.Vector3();
