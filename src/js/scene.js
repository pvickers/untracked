// Everything you see that isn't a rider: light, sky, terrain, forest, rocks.
import { PHONE } from './device.js';
import * as THREE from 'three';
import { VMAP } from './village.js';
import { CAVE } from './secrets.js';
import { NEAR, aside, near as beyond, fill, SHAPE, ROCK, rockGeo, spruceGeo, SPRUCE, Closest, shadowAside } from './nature.js';
import { cards, swap, SWAP, DITHER, shedAt } from './far.js';
import { LIGHTS, SNOWING, hourly } from './day.js';
import { X0, Z0, CELL, NX, NZ, FAR, FN, FX0, FZ0, rng, smooth } from './mountain.js';

// cover: how far towards snow cloud the light goes. haze: thicker or thinner air than that light has. flakes: falling snow. blow: wind carrying snow off the ground. sea: cloud filling the valley, with clear sky above it
export const WEATHER = {
  clear: { cover: 0, haze: 1, flakes: 0, blow: 0, sea: 0 }, snow: { cover: 1, haze: 1, flakes: 1, blow: 0, sea: 0 }, fog: { cover: 1, haze: 3.4, flakes: 0, blow: 0, sea: 0 },
  wind: { cover: .12, haze: 1.6, flakes: 0, blow: 1, sea: 0 }, cloud: { cover: 0, haze: 1, flakes: 0, blow: 0, sea: 1 },
};
export const SEA = { top: 905, deep: 210 };   // height of the cloud tops, and how thick the layer is
const V = a => new THREE.Vector3(...a);
export const shared = { uSun: { value: V([0, 1, 0]) }, uSunCol: { value: V([1, 1, 1]) }, uZen: { value: V([0, 0, 0]) }, uHor: { value: V([0, 0, 0]) }, uAmb0: { value: V([0, 0, 0]) },
  uGlow: { value: V([0, 0, 0]) }, uFog: { value: 0 }, uTime: { value: 0 }, uFall: { value: 0 }, uSea: { value: 0 }, uBlow: { value: 0 }, uCave: { value: new THREE.Vector4(0, 1e6, 0, 0) }, uBake: { value: null }, uFocus: { value: new THREE.Vector3() },
  uRoom: { value: new THREE.Vector4() }, uRoomS: { value: new THREE.Vector4() }, uRoomL: { value: new THREE.Vector4() }, uRoomF: { value: new THREE.Vector4() }, uRoomG: { value: 1 }, uDen: { value: new THREE.Vector4() }, uDenF: { value: new THREE.Vector4() }, uDenL: { value: new THREE.Vector4() },
  uGlowD: { value: V([0, 1, 0]) }, uAmbD: { value: new THREE.Vector2(0, 1) }, uDusk: { value: 0 }, uPack: { value: new THREE.Vector4(.6, .5, 0, 0) }, uTemp: { value: new THREE.Vector2(1, 0) }, uNight: { value: 0 }, uLamp: { value: null }, uHead: { value: new THREE.Vector4() }, uHeadD: { value: new THREE.Vector4(0, 0, 1, 0) }, uShed: { value: Array.from({ length: 8 }, () => new THREE.Vector4(1e6, 1e6, 0, 0)) } };

// Shared look: one sun, one sky, one haze for every material
export const COMMON = /* glsl */`
uniform vec3 uSun,uSunCol,uZen,uHor,uAmb0,uGlow,uFocus,uGlowD; uniform vec2 uAmbD; uniform float uDusk; vec3 uAmb,lampL,lampD; uniform float uNight; uniform sampler2D uLamp; uniform vec4 uHead,uHeadD; uniform float uFog,uTime,uFall,uSea,uBlow; uniform vec4 uCave,uShed[8]; uniform sampler2D uBake;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
vec3 skyCol(vec3 d){ float h=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-exp(-h*3.6)); float s=max(dot(d,uGlowD),0.);
  return c+uGlow*(.16*pow(s,5.)+.30*pow(s,48.)); }
// Cloud lying in the valley: how much of it the view passes through, lit from above, grey from inside
vec3 seaOf(vec3 c,vec3 w){ vec3 a=cameraPosition,v=w-a; float d=length(v),dy=abs(v.y)<.02?.02:v.y; vec2 p=a.xz+v.xz*clamp((${SEA.top}.-a.y)/dy,0.,1.),q=p/560.+vec2(uTime*.008,uTime*.003); float n=fbm(q),nx=fbm(q+vec2(.05,0.)),nz=fbm(q+vec2(0.,.05)),hi=${SEA.top}.+70.*(n-.5),lo=${SEA.top}.-${SEA.deep}.;
  float yb=a.y+dy,L=d*(clamp(max(a.y,yb),lo,hi)-clamp(min(a.y,yb),lo,hi))/abs(dy); if(L<=0.) return c; float f=(1.-exp(-L/34.))*uSea,above=smoothstep(hi-25.,hi+15.,a.y);
  vec3 N=normalize(vec3((n-nx)*26.,1.,(n-nz)*26.)); vec3 lit=uSunCol*(.10+.27*max(dot(N,uSun),0.))+uAmb0*(.75+.5*(n-.3)),grey=uSunCol*.12+uAmb0*1.02; vec3 s=mix(grey,lit,above); float far=1.-exp(-length(p-a.xz)*uFog*1.4); s=mix(s,skyCol(normalize(vec3(v.x,0.02*d,v.z))),far*above); return mix(c,s,f); }
// Under the ice only blue light gets through, and not much of it
vec3 cave(vec3 c,vec3 w){ vec2 d=w.xz-uCave.xy; if(dot(d,d)>1100.) return c; float u=d.x*${CAVE.n.toFixed(4)}+d.y*${CAVE.c.toFixed(4)},v=d.x*${CAVE.c.toFixed(4)}-d.y*${CAVE.n.toFixed(4)},y=w.y-uCave.z-uCave.w*u; float in_=smoothstep(28.,17.,abs(u))*smoothstep(8.3,7.3,abs(v))*step(y,3.2+3.6*(1.-v*v/60.)); return c*mix(vec3(1.),vec3(.34,.56,.78),in_); }
vec3 haze(vec3 c,vec3 w){ c=cave(c,w); vec3 v=w-cameraPosition; float d=length(v); vec3 r=v/d; float f=1.-exp(-d*uFog*(1.+.5*exp(-max(w.y,0.)/350.)));
  c=mix(c,skyCol(normalize(vec3(r.x,max(r.y,.0)*mix(.6,1.,uFall)+.03*(1.-uFall),r.z)))*mix(.94,1.,uFall),f); if(uSea>.01) c=seaOf(c,w); return c; }
vec4 baked(vec2 w){ vec2 u=(w-vec2(${X0}.,${Z0}.))/vec2(${(NX - 1) * CELL}.,${(NZ - 1) * CELL}.); return (u.x<.0||u.x>1.||u.y<0.||u.y>1.)?vec4(1.):texture2D(uBake,u); }
// At night (see night.js): torches, floodlights and your own headlamp join the light from the sky. uAmb is all of it; lampL and lampD are the lamps and where they shine from
void setLamp(vec3 w){ uAmb=uAmb0; lampL=vec3(0.); lampD=vec3(0.,1.,0.); if(uNight<.01) return;
  vec2 S=vec2(${(NX - 1) * CELL}.,${(NZ - 1) * CELL}.),u=(w.xz-vec2(${X0}.,${Z0}.))/S; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ vec2 a=texture2D(uLamp,u).rg,b=texture2D(uLamp,u+vec2(3./S.x,0.)).rg,c=texture2D(uLamp,u+vec2(0.,3./S.y)).rg; a*=a*2.; b*=b*2.; c*=c*2.; float fl=.80+.34*vn(vec2(uTime*3.7,floor(w.z/13.)*3.1))+.12*vn(vec2(uTime*11.,floor(w.z/13.)));
    lampL=(vec3(1.,.40,.10)*a.x*fl*.92+vec3(.95,.96,1.)*a.y*.62)*uNight; float t=a.x+a.y+.02; lampD=normalize(vec3((b.x+b.y-a.x-a.y)/t*3.2,.62,(c.x+c.y-a.x-a.y)/t*3.2)); }
  vec3 d=w-uHead.xyz; float r=max(length(d),.4); d/=r; float cone=smoothstep(.80,.985,dot(d,uHeadD.xyz)),h=uHead.w*(cone*.85+.15*smoothstep(.45,.9,dot(d,uHeadD.xyz)))*smoothstep(.5,1.6,r)/(1.+r*r/(90.+260.*uHeadD.w)); lampD=normalize(mix(lampD,-d+vec3(0.,.12,0.),h/(h+dot(lampL,vec3(.33))+.001))); lampL+=vec3(1.,.95,.84)*h*1.5*uNight; uAmb+=lampL*.8; }
// The café, hut or lodge you're near: 1 inside its walls. The lamps and the fire light whatever is in there
uniform vec4 uRoom,uRoomS,uRoomL,uRoomF,uDen,uDenF,uDenL; uniform float uRoomG;
vec2 roomUV(vec2 w){ vec2 d=w-uRoom.xy; return vec2(d.x*uRoom.z-d.y*uRoom.w,d.x*uRoom.w+d.y*uRoom.z); }
float room(vec3 w){ if(uRoomS.x<=0.||w.y<uRoomS.z||w.y>uRoomS.w) return 0.; vec2 q=abs(roomUV(w.xz)); return q.x<uRoomS.x&&q.y<uRoomS.y?1.:0.; }
// In the sasquatch's cave there's only the fire, what bounces off the rock, and a little day from the mouth. fv, dv: how much of each gets here
vec3 denLight(vec3 w,vec3 n,float fv,float dv,float ao){ vec3 f=uDenF.xyz-w,g=uDenL.xyz-w; float r=dot(f,f),s=dot(g,g),deep=smoothstep(-3.,-11.,w.x-uDen.x); return (vec3(1.,.55,.24)*(max(dot(n,f)/sqrt(r),0.)*.86+.14)*15./(3.2+r)*fv+vec3(1.,.60,.36)*(.035+.085*deep)+vec3(1.,.68,.36)*(max(dot(n,g)/sqrt(s),0.)*.8+.2)*1.5/(.7+s)*smoothstep(22.,8.,s))*uDenF.w*ao*uRoomG+uAmb*(dv*(.75+.25*n.y)+.012)*ao; }
vec3 roomLight(vec3 w,vec3 n){ if(uDenF.w>0.){ float i=w.x-uDen.x,u=uDen.y-w.z; return denLight(w,n,.72*smoothstep(-6.,-11.5,i)*(1.-.75*smoothstep(-22.5,-25.,i)*smoothstep(-3.,-5.,u))*(1.-.5*smoothstep(6.,8.,u)),min(1.,exp(i/3.2)),1.); } vec2 q=roomUV(w.xz); float y=w.y-uRoomS.z-.10; vec3 N=vec3(n.x*uRoom.z-n.z*uRoom.w,n.y,n.x*uRoom.w+n.z*uRoom.z);
  float au=abs(q.x)-2.6,du=(au-2.7*clamp(floor(au/2.7+.5),0.,uRoomL.x))*sign(q.x),t=uRoomL.y-q.y,dw=t-2.9*clamp(floor(t/2.9+.5),0.,uRoomL.z);
  vec3 a=vec3(-du,2.2-y,dw),b=vec3(clamp(q.x,-uRoomF.z,uRoomF.z)-q.x,2.2-y,uRoomL.w+.1-q.y),f=vec3(uRoomF.x-q.x,.55-y,uRoomF.y-q.y); float ra=dot(a,a),rb=dot(b,b),rf=dot(f,f);
  float la=(max(dot(N,a)/sqrt(ra),0.)*.85+.15)/(.55+ra)*smoothstep(.0,.25,2.24-y+.12),lb=(max(dot(N,b)/sqrt(rb),0.)*.85+.15)/(.55+rb)*smoothstep(.0,.25,2.24-y+.12),lf=(max(dot(N,f)/sqrt(rf),0.)*.9+.1)/(.6+rf)*(.85+.3*vn(vec2(uTime*5.,1.)));
  float under=n.y>.7&&y<.12?1.-.5*smoothstep(1.05,.7,abs(du))*smoothstep(1.,.75,abs(dw)):1.,ao=smoothstep(-.35,.7,min(min(uRoomS.x-abs(q.x),uRoomS.y-abs(q.y)),2.72-y));
  return (vec3(1.,.80,.60)*(.44+(la+lb)*1.75*under)+vec3(1.,.50,.22)*lf*1.5)*ao*uRoomG+uAmb*.20*ao; }
vec3 snowLight(vec3 n,vec3 view,float sh,float ao){ sh=mix(sh,1.,.55*uFall); float nl=dot(n,uSun);
  float d=clamp(nl*.93+.07,0.,1.); vec3 amb=uAmb0*(.58+.42*n.y)*(1.+.42*dot(n.xz,uAmbD))*ao+lampL*(.16+1.05*max(dot(n,lampD),0.))*mix(1.,ao,.7); float back=pow(max(dot(-view,uSun),0.),3.);
  return vec3(.93,.95,.98)*(uSunCol*d*sh*.40+amb*1.05+uSunCol*vec3(.5,.62,.8)*back*.035*sh); }
`;
const SHADOW_FRAG = `#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n`;
const FRAG_END = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`;
export function material({ vert, frag, uniforms = {}, lit = true, ...rest }) {
  const lampAt = /varying vec3[^;]*\bvW\b/.test(frag) ? 'setLamp(vW);' : 'uAmb=uAmb0;', start = (s, to) => s.replace(/void main\(\)\s*\{/, m => m + to); vert = start(vert, 'uAmb=uAmb0;'); frag = start(frag, lampAt);
  const m = new THREE.ShaderMaterial({ vertexShader: `#include <common>\n#include <shadowmap_pars_vertex>\n${COMMON}\n${vert}`, fragmentShader: `${SHADOW_FRAG}${COMMON}\n${frag.replaceAll('//END', FRAG_END)}`, lights: lit, ...rest });
  m.uniforms = { ...THREE.UniformsUtils.merge([THREE.UniformsLib.lights]), ...shared, ...uniforms }; return m;
}
// near the camera use live shadows, further off the baked ones
const SHADE = `float shade(vec3 w){ vec4 b=baked(w.xz); float d=distance(w.xz,uFocus.xz); return mix(b.r*getShadowMask(),b.g,smoothstep(34.,48.,d)); }`;
const PROP_VERT = /* glsl */`
#include <skinning_pars_vertex>
varying vec3 vW,vN,vL; varying vec3 vC; varying float vR;
#ifdef VC
attribute vec4 tint; varying float vE;
#endif
//VHEAD
void main(){ mat4 M=modelMatrix; vec4 p=vec4(position,1.); vec3 N0=normal; //DEFORM
#ifdef USE_SKINNING
 M=M*(skinWeight.x*getBoneMatrix(skinIndex.x)+skinWeight.y*getBoneMatrix(skinIndex.y)+skinWeight.z*getBoneMatrix(skinIndex.z)+skinWeight.w*getBoneMatrix(skinIndex.w));
#endif
#ifdef USE_INSTANCING
 M=M*instanceMatrix; vR=fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.71);
#else
 vR=.5;
#endif
 vec4 worldPosition=M*p; vW=worldPosition.xyz; vL=
#ifdef VAT
 p.xyz;
#else
 position;
#endif
 vN=normalize(mat3(M)*N0); vec3 transformedNormal=normalize(mat3(viewMatrix)*vN);
#ifdef VC
 vC=tint.rgb; vE=tint.a;
#else
 vC=vec3(1.);
#endif
 #include <shadowmap_vertex>
 gl_Position=projectionMatrix*viewMatrix*worldPosition; }`;
export const propMaterial = (body, { head = '', vhead = '', deform = '', ...opt } = {}) => material({ vert: PROP_VERT.replace('//VHEAD', vhead).replace('//DEFORM', deform), frag: `varying vec3 vW,vN,vL,vC; varying float vR; ${SHADE}\n${head}\nvoid main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 view=normalize(cameraPosition-vW); vec3 col; float own=0.,inside=room(vW); ${body}\n if(inside>.5&&own<.5) col*=roomLight(vW,n)/uAmb; gl_FragColor=vec4(haze(col,vW),1.);\n//END\n}`, ...opt });

// The same shape under a handle of its own. Sets of instances that share one shape would each make the browser describe it all over again, every frame
export const handle = g => { const o = new THREE.BufferGeometry(); if (g.index) o.setIndex(g.index); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.boundingBox = g.boundingBox; o.boundingSphere = g.boundingSphere; return o; };
const tex = (data, w, h, format, type, linear, mip) => { const t = new THREE.DataTexture(data, w, h, format, type); t.minFilter = mip ? THREE.LinearMipmapLinearFilter : linear ? THREE.LinearFilter : THREE.NearestFilter; t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter; t.generateMipmaps = !!mip; t.anisotropy = mip ? 8 : 1; t.needsUpdate = true; return t; };
function slopes(H, w, h, cell) { const g = new Uint16Array(w * h * 2), f = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < h; j++) { const a = Math.max(0, j - 1) * w, b = Math.min(h - 1, j + 1) * w, c = j * w; for (let i = 0; i < w; i++) { const l = Math.max(0, i - 1), r = Math.min(w - 1, i + 1); g[(c + i) * 2] = f((H[c + r] - H[c + l]) / (2 * cell)); g[(c + i) * 2 + 1] = f((H[b + i] - H[a + i]) / (2 * cell)); } } return g; }

export function buildScene(renderer, world) {
  const scene = new THREE.Scene();
  const near = new Float32Array(NX * NZ * 2); for (let k = 0; k < NX * NZ; k++) { near[k * 2] = world.H[k]; near[k * 2 + 1] = world.canopy[k]; }
  const T = { near: tex(near, NX, NZ, THREE.RGFormat, THREE.FloatType), far: tex(world.far, FN, FN, THREE.RedFormat, THREE.FloatType),
    gNear: tex(slopes(world.H, NX, NZ, CELL), NX, NZ, THREE.RGFormat, THREE.HalfFloatType, true, true), gFar: tex(slopes(world.far, FN, FN, FAR / (FN - 1)), FN, FN, THREE.RGFormat, THREE.HalfFloatType, true, true),
    surf: tex(world.surf, NX, NZ, THREE.RGBAFormat, THREE.UnsignedByteType, true, true), state: tex(world.state = new Uint8Array(NX * NZ * 4), NX, NZ, THREE.RGBAFormat, THREE.UnsignedByteType, true) };

  // --- Sun and shadows
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; const SHARP = PHONE ? 1024 : 2048; sun.shadow.mapSize.set(SHARP, SHARP); const sc = sun.shadow.camera; sc.left = sc.bottom = -50; sc.right = sc.top = 50; sc.near = 1; sc.far = 260; sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; sun.shadow.radius = 2.5; scene.add(sun, sun.target);

  // Terrain shadows are marched once per light setting on the GPU
  const target = new THREE.WebGLRenderTarget(NX, NZ, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); shared.uBake.value = target.texture;
  const farT = new THREE.WebGLRenderTarget(FN, FN, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const bakeMat = new THREE.ShaderMaterial({ uniforms: { uNear: { value: T.near }, uFar: { value: T.far }, uSun: shared.uSun, uMode: { value: 0 }, uMix: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `precision highp float; uniform sampler2D uNear,uFar; uniform vec3 uSun; uniform float uMode,uMix; varying vec2 vU;
    float bl(sampler2D t,vec2 g,ivec2 n,int c){ g=clamp(g,vec2(0.),vec2(n)-1.01); ivec2 i=ivec2(g); vec2 f=fract(g); return mix(mix(texelFetch(t,i,0)[c],texelFetch(t,i+ivec2(1,0),0)[c],f.x),mix(texelFetch(t,i+ivec2(0,1),0)[c],texelFetch(t,i+ivec2(1,1),0)[c],f.x),f.y); }
    float hf(vec2 w){ return bl(uFar,(w-vec2(${FX0}.,${FZ0}.))/${(FAR / (FN - 1)).toFixed(6)},ivec2(${FN}),0); }
    bool in1(vec2 w){ return w.x>${X0 + 20}.&&w.x<${-X0 - 20}.&&w.y>${Z0 + 20}.&&w.y<${Z0 + (NZ - 1) * CELL - 20}.; }
    vec2 g1(vec2 w){ return (w-vec2(${X0}.,${Z0}.))/${CELL}.; }
    void main(){ vec2 L=normalize(uSun.xz); float up=uSun.y/length(uSun.xz); vec2 w; float a=1.,b=1.;
      if(uMode<.5){ w=vec2(${X0}.,${Z0}.)+vU*vec2(${(NX - 1) * CELL}.,${(NZ - 1) * CELL}.); float h=bl(uNear,g1(w),ivec2(${NX},${NZ}),0)+.4; float t=2.5;
        for(int i=0;i<110;i++){ vec2 p=w+L*t; float r=h+up*t,w1=t*.02+.6; if(in1(p)){ vec2 g=g1(p); float gh=bl(uNear,g,ivec2(${NX},${NZ}),0); a=min(a,(r-gh)/w1); if(t<90.){ float c=bl(uNear,g,ivec2(${NX},${NZ}),1); if(c>.5) b=min(b,max((r-gh-c)/1.2,.18)); } } else a=min(a,(r-hf(p))/w1); t+=max(1.6,t*.045); if(a<=0.) break; }
      } else { w=vec2(${FX0}.,${FZ0}.)+vU*${FAR}.; float h=hf(w)+4.; float t=30.; for(int i=0;i<90;i++){ a=min(a,(h+up*t-hf(w+L*t))/(t*.03+4.)); t+=max(20.,t*.05); if(a<=0.) break; } }
      a=clamp(a,0.,1.); a=a*a*(3.-2.*a); gl_FragColor=vec4(a,min(a,clamp(b,0.,1.)),0.,uMix); }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bakeMat), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  let clear = LIGHTS.morning, grey = SNOWING.morning, pace = 5, now = { ...WEATHER.clear }, to = WEATHER.clear, under = 0;
  // Anything between a clear sky and steady snow, so one can roll into the other
  function blend() { const a = clear, b = grey, k = Math.max(now.cover, under * .92), m = (p, q) => p + (q - p) * k; for (const [u, n] of [['uSunCol', 'sunCol'], ['uZen', 'zen'], ['uHor', 'hor'], ['uAmb0', 'amb'], ['uGlow', 'glow']]) shared[u].value.set(...a[n].map((v, i) => m(v, b[n][i])));
    shared.uFog.value = a.fog * (b.fog / a.fog) ** k * now.haze * (1 - .86 * under); shared.uFall.value = k; shared.uSea.value = now.sea; shared.uBlow.value = now.blow; renderer.toneMappingExposure = m(a.exposure, b.exposure); shared.uRoomG.value = 1.25 / renderer.toneMappingExposure; }
  function setWeather(name, atOnce, secs = 5) { pace = secs; to = WEATHER[name] || WEATHER.clear; if (atOnce) { now = { ...to }; blend(); } }
  function aim(d, glow, amb, dusk) { shared.uSun.value.set(...d).normalize(); shared.uGlowD.value.set(...glow).normalize(); shared.uAmbD.value.set(amb[0], amb[2]); shared.uDusk.value = dusk; }
  function bake(t, mode, y, n, mix) { bakeMat.uniforms.uMode.value = mode; bakeMat.uniforms.uMix.value = mix; t.scissorTest = true; t.scissor.set(0, y, t.width, n); renderer.setRenderTarget(t); renderer.render(qs, qc); t.scissorTest = false; }
  const quietly = f => { const c = renderer.autoClear; renderer.autoClear = false; f(); renderer.autoClear = c; renderer.setRenderTarget(null); };
  function setLight(name) { clear = LIGHTS[name]; grey = SNOWING[name]; const d = V(clear.sun).normalize(), h = Math.hypot(d.x, d.z); aim(clear.sun, clear.sun, [d.x / h, 0, d.z / h], name === 'night' ? 0 : 1 - Math.min(1, d.y * 2)); blend(); roll.on = false;
    quietly(() => { bake(target, 0, 0, NZ, 1); bake(farT, 1, 0, FN, 1); }); }
  // The moving sun. Its shadows are redrawn a strip at a time, each pass blended over the last, so they creep instead of jumping
  const roll = { on: false, a: 0, b: 0, still: 0, fresh: 0, last: V([0, 0, 0]) };
  function setHour(h, dt, all) {
    const s = hourly(h); clear = s.clear; grey = s.grey; if (shared.uSun.value.dot(V(s.sun)) < .9) roll.fresh = 1.02; aim(s.sun, s.glowD, s.ambD, s.dusk); blend();
    if (all || !roll.on) { roll.on = true; roll.a = roll.b = roll.still = roll.fresh = 0; return quietly(() => { bake(target, 0, 0, NZ, 1); bake(farT, 1, 0, FN, 1); }), s; }
    if (roll.last.distanceTo(shared.uSun.value) > .002) { roll.last.copy(shared.uSun.value); roll.still = 0; } else if ((roll.still += dt) > 14) return s;
    // From sun to moon the shadows have to turn right round: that happens quickly, while neither gives any light
    const quick = roll.fresh > 0; roll.fresh -= dt / 2; if (dt > 0) quietly(() => { for (const [k, t, m, n, secs] of [['a', target, 0, NZ, 2], ['b', farT, 1, FN, 4]]) { const y = roll[k], c = Math.min(n - y, Math.ceil(n * Math.min(dt, .1) / (quick ? secs / 4 : secs))); bake(t, m, y, c, quick ? 1 : .35); roll[k] = y + c >= n ? 0 : y + c; } }); return s;
  }

  // --- Terrain: nested square grids that follow the camera, each twice as coarse as the last
  const M = 160, S0 = .5, LV = 10, pos = new Float32Array((M + 1) ** 2 * 3), full = [], ring = [];
  for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const k = j * (M + 1) + i; pos[k * 3] = i; pos[k * 3 + 2] = j; if (i < M && j < M) { const q = [k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2]; full.push(...q); if (!(i > M / 4 + 2 && i < 3 * M / 4 - 3 && j > M / 4 + 2 && j < 3 * M / 4 - 3)) ring.push(...q); } }
  const geo = ix => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix); return g; }; const gFull = geo(full), gRing = geo(ring);
  const VERT = `uniform sampler2D uNear,uFar; uniform vec2 uOrg; uniform float uS; varying vec3 vW;
    vec4 bs(float t){ float t2=t*t,t3=t2*t; return vec4(1.-3.*t+3.*t2-t3,4.-6.*t2+3.*t3,1.+3.*t+3.*t2-3.*t3,t3)/6.; }
    float cub(sampler2D s,vec2 g,ivec2 n){ g=clamp(g,vec2(1.),vec2(n)-3.001); ivec2 i=ivec2(g); vec2 f=fract(g); vec4 a=bs(f.x),b=bs(f.y); float h=0.; for(int r=0;r<4;r++){ ivec2 q=i+ivec2(-1,r-1); h+=b[r]*dot(a,vec4(texelFetch(s,q,0).r,texelFetch(s,q+ivec2(1,0),0).r,texelFetch(s,q+ivec2(2,0),0).r,texelFetch(s,q+ivec2(3,0),0).r)); } return h; }
    float height(vec2 w){ vec2 e=min(w-vec2(${X0}.,${Z0}.),vec2(${-X0}.,${Z0 + (NZ - 1) * CELL}.)-w); float k=smoothstep(4.,60.,min(e.x,e.y)),h=0.;
      if(k>0.) h+=k*cub(uNear,(w-vec2(${X0}.,${Z0}.))/${CELL}.,ivec2(${NX},${NZ})); if(k<1.) h+=(1.-k)*cub(uFar,(w-vec2(${FX0}.,${FZ0}.))/${(FAR / (FN - 1)).toFixed(6)},ivec2(${FN})); return h; }
    void main(){ vec2 g=position.xz; vec2 d2=abs(uOrg+g*uS-cameraPosition.xz)/(uS*${M / 2}.); float m=clamp((max(d2.x,d2.y)-.74)/.2,0.,1.); g-=mod(g,2.)*m; vec2 w=uOrg+g*uS;
      vec4 worldPosition=vec4(w.x,height(w),w.y,1.); vW=worldPosition.xyz; vec3 transformedNormal=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));
      #include <shadowmap_vertex>
      gl_Position=projectionMatrix*viewMatrix*worldPosition; }`;
  const HEIGHT = VERT.slice(VERT.indexOf('vec4 bs('), VERT.indexOf('void main'));
  // The village: roads, footpaths and the square as distances to their edges in metres, and woods in the valley. The river is worked out here as in village.js
  const vm = VMAP, VIL = `uniform sampler2D uVil; vec4 vil(vec2 w){ vec2 a=(w-vec2(${vm.near[0]}.,${vm.near[1]}.))/${vm.n}.,b=(w-vec2(${vm.far[0]}.,${vm.far[1]}.))/${vm.n * vm.far[2]}.; vec2 e=step(vec2(.004),a)*step(a,vec2(.996)); if(e.x*e.y>.5){ vec4 t=texture2D(uVil,vec2(a.x,a.y*.5)); vec2 e2=step(vec2(.002),b)*step(b,vec2(.998)); return vec4((t.rgb-.5)*16.,e2.x*e2.y>.5?texture2D(uVil,vec2(b.x,b.y*.5+.5)).a:0.); } vec2 e3=smoothstep(vec2(.0),vec2(.05),b)*smoothstep(vec2(1.),vec2(.95),b); if(e3.x*e3.y<=0.) return vec4(-20.,-20.,-20.,0.); vec4 t=texture2D(uVil,vec2(b.x,b.y*.5+.5)); return vec4((t.rgb-.5)*48.,t.a*e3.x*e3.y); }
    float river(vec2 w){ float X=w.x,s=128./190.*cos(X/190.+3.6)+26./83.*cos(X/83.); return abs(w.y-(4830.+128.*sin(X/190.+3.6)+26.*sin(X/83.)+700.*smoothstep(600.,4200.,abs(X))))/sqrt(1.+s*s); }`;
  const FRAG = `${VIL} uniform float uS; uniform sampler2D uGN,uGF,uSurf,uFarSh,uState; uniform vec4 uHole,uPack; uniform vec2 uTemp; varying vec3 vW; ${SHADE}
    float run1(float z){ return sin(z/260.)*30.*smoothstep(60.,400.,z)+62.*sin(z/118.)*smoothstep(-1110.,-940.,z)*(1.-smoothstep(-230.,-60.,z)); }
    float sepr(float z){ float q=(z-2150.)/330.; return smoothstep(180.,850.,z)*(1.-.97*exp(-q*q))*(1.-smoothstep(3450.,4000.,z)); }
    vec2 bump(vec2 p,float e){ float a=fbm(p),b=fbm(p+vec2(e,0.)),c=fbm(p+vec2(0.,e)); return vec2(b-a,c-a)/e; }
    vec2 vb(vec2 p,float e){ float a=vn(p); return vec2(vn(p+vec2(e,0.))-a,vn(p+vec2(0.,e))-a)/e; }
    // Rock face, p.x along it and p.y up it, in metres: broken slabs in tilted beds, cracked across. x how far it stands out, y how far up its bed, z crack, w which bed
    vec4 bed(vec2 p){ float q=fbm(p*.21+3.),a=(p.y+p.x*.21+q*7.+fbm(p*.9)*1.7)/2.7,i=floor(a),f=a-i,b=(p.x-p.y*.3+q*5.+hash(vec2(i,3.))*9.)/(1.6+2.6*hash(vec2(i,8.))),bi=floor(b),k=hash(vec2(bi,i)),j=smoothstep(.86,1.,abs(b-bi-.5)*2.)*step(.35,k),r=abs(fbm(p*.8+11.)-.47);
      return vec4(smoothstep(.0,.16,f)*(1.-.8*f)*(.15+.75*k)-j*.22+fbm(p*.55)*1.7+min(r*3.,.35)*.9+fbm(p*3.1)*.34,f,max(j*.8,smoothstep(.022,.0,r)*smoothstep(.40,.58,vn(p*.37+40.))),i+k*.7); }
    // S: how big it all is. Distant crags get the same thing larger, with snow lying in the gullies
    void crag(vec3 P,vec3 n,float S,float px,out vec3 rn,out vec4 o){ vec2 w=abs(n.zx); w=pow(w/max(w.x+w.y,.001),vec2(5.)); w/=w.x+w.y; float e=max(.09,px*.8/S); vec3 d=vec3(0.); o=vec4(0.);
      for(int i=0;i<2;i++){ float k=i==0?w.x:w.y; if(k<.06) continue; vec2 p=vec2(i==0?P.x:P.z+37.,P.y)/S; vec4 a=bed(p); vec2 g=vec2(bed(p+vec2(e,0.)).x,bed(p+vec2(0.,e)).x)-a.x; g=clamp(g/e,-2.6,2.6); d+=(i==0?vec3(g.x,g.y,0.):vec3(0.,g.y,g.x))*k;
        float rough=fbm(p*1.6+5.),tone=.02+.62*fbm(p*.27+a.w*.3)+.34*hash(vec2(a.w,1.7))+1.1*(rough-.47)+.22*(vn(p*9.)-.5);
        float hold=smoothstep(.50,.64,fbm(p*vec2(.55,.8)+20.)+.13*(rough-.47)),sn=hold*smoothstep(.34,.12,a.y+.5*(rough-.47)-.12*max(-g.y,0.)); if(S>2.) sn=max(sn*.8,smoothstep(.56,.66,fbm(vec2(p.x*.75+.5*rough,p.y*.17+3.))+.10*(rough-.47)));
        float ln=p.x*S/.075,li=floor(ln),lh=hash(vec2(li,floor(a.w))),lx=abs(fract(ln)-.5)*2.,dn=(1.-a.y)*2.7*S,il=(.06+.62*lh*lh*lh)*smoothstep(.60,.72,vn(vec2(p.x*.45+9.,floor(a.w)*3.)))*step(S,1.5); float ic=dn<il?smoothstep(.0,.35,(1.-dn/max(il,.01))*.9-lx+.1):0.; o+=vec4(tone,sn,a.z,ic*smoothstep(.05,.015,px))*k; }
      rn=normalize(n-d*.80); }
    void main(){ vec2 w=vW.xz; float px=max(length(dFdx(w)),length(dFdy(w))),lap=clamp(px*1.5,.02,uS*1.5);   // the rings overlap a little: cut exactly edge to edge, rounding leaves pinholes between them
      if(w.x>uHole.x+lap&&w.x<uHole.z-lap&&w.y>uHole.y+lap&&w.y<uHole.w-lap) discard; { float a=abs(uDen.y-w.y),b=w.x-uDen.x; if(a<2.7&&b<1.5&&b>-5.5&&uDen.w>.5&&vW.y>uDen.z+.04&&vW.y<uDen.z+3.9) discard; }
      vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 e2=min(w-vec2(${X0}.,${Z0}.),vec2(${-X0}.,${Z0 + (NZ - 1) * CELL}.)-w); float k=smoothstep(4.,60.,min(e2.x,e2.y));
      vec2 un=(w-vec2(${X0 - 1}.,${Z0 - 1}.))/vec2(${NX * CELL}.,${NZ * CELL}.), uf=(w-vec2(${FX0}.,${FZ0}.))/${FAR}.; vec2 gn=texture2D(uGN,un).rg,gf=texture2D(uGF,uf).rg; vec2 g=mix(gf,gn,k); vec4 s=mix(vec4(0.),texture2D(uSurf,un),k);
      float town=0.,road=0.,way=0.,plaza=0.,ice2=0.,bankd=0.; vec4 vl=vec4(-20.,-20.,-20.,0.); if(w.y>4092.){ vl=vil(w); town=smoothstep(4150.,4205.,w.y); float ed=(vn(w*1.1)-.5)*.7,sf=max(px*.8,.18); road=smoothstep(-sf,sf,vl.r+ed)*step(4128.,w.y); way=smoothstep(-.35-px,.30+px,vl.g+ed*.6)*(1.-road); plaza=smoothstep(-1.2,.8,vl.b+ed*2.)*(1.-road); bankd=smoothstep(-3.6,-1.6,vl.r)*(1.-road)*step(4128.,w.y); float rv=river(w); if(rv<48.) ice2=smoothstep(.9+px,-.9-px,rv-22.-3.*(fbm(w/14.)-.5)); s.r*=1.-.9*max(town,max(road,way)); }
      // How the day has gone here (snow.js): tracked out, icy, popular, debris. uPack is worn, tracked, buried, fresh; uTemp is sun and warmth
      vec4 st=k>.5?texture2D(uState,(w-vec2(${X0 - 1}.,${Z0 - 1}.))/vec2(${NX * CELL}.,${NZ * CELL}.)):vec4(0.); st.r=max(0.,st.r-uPack.z); st.a=max(0.,st.a-uPack.z); float lit0=baked(w).r,ice=0.,mush=s.r*lit0*uTemp.y*(1.-uPack.w);
      // far slopes get extra crags so distant faces don't look moulded
      float steep=length(g); float mid=1.-smoothstep(6.,40.,px);
      if(k<1.) g+=(1.-k)*bump(w/70.,.05)*(.10+.5*smoothstep(.55,1.1,steep))*1.4*mid;
      // wind-worked powder, sastrugi, corduroy
      float f1=1.-smoothstep(.25,1.6,px),f2=1.-smoothstep(.03,.22,px),off=1.-s.r;
      if(f1>0.) g+=off*f1*(bump(w/5.5,.08)*.27+bump(w/19.+3.,.06)*.30+bump(vec2(w.x*.9+w.y*.25,w.y*.22-w.x*.05)*.55,.07)*.13+s.g*bump(vec2(w.x*.55+w.y*.12,w.y*.16)*1.6,.08)*.34);
      if(f2>0.) g+=off*f2*bump(w*2.6,.1)*(.085+.05*s.g);
      // Close up: grain, and ripples where the wind has been
      float f3=(1.-smoothstep(.012,.07,px))*off*(1.-s.a); if(f3>0.){ g+=f3*(vb(w*9.,.15)*.050+vb(w*31.,.2)*.055); vec2 wd=vec2(.94,.34); float rp=smoothstep(.46,.62,fbm(w/6.+11.)+.22*s.g)*f3,ph=dot(w,wd)*21.+4.*vn(w*vec2(.9,1.3))+2.*vn(w*3.); g+=wd*cos(ph+.7*sin(ph))*.17*rp; }
      if(town+road+way>0.){ g+=(way+plaza*.8)*f1*(bump(w*3.4,.08)*.26+bump(w*1.3,.08)*.12)+bankd*f1*(bump(w*1.5,.08)*.42+bump(w*3.7+5.,.08)*.20); g*=1.-.55*road; }
      if(ice2>0.) g=mix(g,bump(w/6.,.08)*.03,ice2);
      float z=w.y,r1=run1(z),x1=r1+sepr(z)*(165.+75.*sin(z/300.)),x2=r1-sepr(z)*(185.+85.*sin(z/350.+1.)); float xc=abs(w.x-x1)<abs(w.x-x2)?x1:x2, dz=2.;
      float old=0.,worn=0.;
      float r3=run1(z+dz),x3=xc==x1?r3+sepr(z+dz)*(165.+75.*sin((z+dz)/300.)):r3-sepr(z+dz)*(185.+85.*sin((z+dz)/350.+1.)); float sl=(x3-xc)/dz,cs=1./sqrt(1.+sl*sl),lat=(w.x-xc)*cs;
      float fr=fwidth(lat)/.12,cor=(1.-smoothstep(.18,.5,fr))*s.r; vec2 cn=vec2(cs,-sl*cs);
      if(s.r>.02&&px<.9){ float tf=1.-smoothstep(.12,.9,px); worn=smoothstep(.36,.68,fbm(w/8.)+(uPack.x-.6)*.42+.16*(1.-abs(lat)/14.)+.18*smoothstep(.36,.55,steep))*s.r; ice=min(1.,st.g*(.35+.75*uPack.x)*(1.-uPack.w)*(1.-.92*lit0*uTemp.x))*(1.-smoothstep(.3,.9,px)*.6);
        // a morning's worth of other people's turns
        for(int i=0;i<13;i++){ float fi=float(i),on=smoothstep(fi/13.-.03,fi/13.+.12,uPack.x*1.45); if(on<.01) break; float a1=hash(vec2(fi,7.3)),a2=hash(vec2(fi,19.1)),a3=hash(vec2(fi,31.7)); float kz=6.283/(24.+50.*a1),A=1.5+5.5*a2,a=z*kz+a3*6.28+5.*vn(vec2(z*.012,fi*9.)),sn=sin(a); float cx=(a3*2.-1.)*(12.5-A)+A*sn,s2=A*kz*cos(a),q=(lat-cx)/sqrt(1.+s2*s2); if(abs(q)>1.8) continue;
          float wd=mix(.06,.42,a1*sn*sn),sq=(mod(fi,2.)<.5?abs(q)-.15:q),e=exp(-sq*sq/(wd*wd))*on; float dr=(mod(fi,2.)<.5?sign(q):1.); g+=cn*dr*(sq/wd)*e*1.0*tf*s.r; old=max(old,e*tf); }
        g+=s.r*f1*bump(w*1.15,.09)*(.05+.17*smoothstep(7.,13.,abs(lat))+.10*worn+.10*mush)*(1.-.6*smoothstep(.36,.6,steep)*worn)*(1.-.75*ice); cor*=(1.-.96*old)*(1.-.88*worn)*(1.-ice)*(1.-.5*mush); }
      // lines left in the powder since the last snowfall
      if(off>.05&&px<1.2&&k>.9&&w.y>-70.&&w.y<4050.){ float tf=(1.-smoothstep(.25,1.2,px))*smoothstep(-70.,-20.,w.y); for(int i=0;i<2;i++){ float of=float(i)*11.,ci=floor((w.x+of)/24.)+float(i)*100.,zi=floor(z/380.+float(i)*.5),h1=hash(vec2(ci,zi)),h2=hash(vec2(ci+40.,zi+3.)),zf=fract(z/380.+float(i)*.5); float amt=clamp(uPack.y*(.25+1.15*st.b),0.,1.),seen=smoothstep(0.,.10,amt-1.+h1); if(seen>0.){ float kz=6.283/(20.+26.*h2),A=2.+6.*h2,a=z*kz+h1*40.+3.*vn(vec2(z*.02,ci)),cx=(ci-float(i)*100.+.5)*24.-of+(h1-.7)*8.+A*sin(a),s2=A*kz*cos(a),q=(w.x-cx)/sqrt(1.+s2*s2),en=smoothstep(0.,.05,zf)*smoothstep(1.,.93,zf)*tf*off*(1.-smoothstep(.1,.4,s.b))*(1.-s.a)*seen; float e=exp(-q*q/.085),rim=exp(-pow((abs(q)-.52)/.17,2.)); vec2 td=normalize(vec2(1.,-s2)); g+=td*en*(q/.29*e*.85-sign(q)*(abs(q)-.52)/.17*rim*.42)*1.25; old=max(old,e*en); } } }
      if(st.r>.12&&off>.05&&f1>0.){ float t=smoothstep(.12,.85,st.r)*off*f1; g+=t*(bump(vec2(w.x*1.5,w.y*.7),.08)*.20+bump(w*3.1+7.,.07)*.10); old=max(old,t*.35); }
      float deb=st.a*(1.-s.r*.3); if(deb>.02){ float b1=fbm(w*.55),b2=vn(w*2.3+9.); g=mix(g,g*.8,deb)+deb*(bump(w*.55,.07)*.75+f1*bump(w*1.7+3.,.07)*.55+f2*bump(w*4.6,.07)*.16); old=max(old,deb*(.35+.9*smoothstep(.55,.25,b1*.6+b2*.4))); }
      cor*=1.-.65*uFall; old*=1.-.5*uFall; g+=cn*cos(lat*52.36)*.26*cor; float seam=(fract(lat/4.8+.5)-.5)*4.8; g+=cn*seam*11.*exp(-seam*seam*40.)*.30*s.r*(1.-smoothstep(.1,.5,px));
      vec3 n=normalize(vec3(-g.x,1.,-g.y));
      float sh=shade(vW); if(k<1.) sh=mix(texture2D(uFarSh,uf).r,sh,k);
      float ao=1.-.32*old-.45*s.b-.05*cor*(.5+.5*sin(lat*52.36));
      vec3 c=snowLight(n,V,sh,ao);
      // Ice: scraped smooth, greyer and bluer, with the sky in it. Slush: heavier, darker, grainy
      if(ice>.02){ float sc=.75+.5*vn(vec2(lat*2.6,z*.35)),I=ice*smoothstep(.15,.5,ice*sc+.12); vec3 rf=reflect(-V,n); float F=pow(1.-max(dot(n,V),0.),4.); c=mix(c,c*vec3(.70,.80,.91),I*.75)+skyCol(vec3(rf.x,abs(rf.y),rf.z))*I*(.05+.40*F)+uSunCol*pow(max(dot(n,normalize(uSun+V)),0.),110.)*sh*I*.9; }
      if(mush>.02) c*=1.-mush*(.05+.09*smoothstep(.35,.7,fbm(w*.9))+.05*f2*vn(w*38.));
      // glints
      if(d<45.){ vec2 q=w*34.; vec2 id=floor(q); float h=hash(id); vec3 gn2=normalize(n+vec3(hash(id+7.)-.5,.0,hash(id+3.)-.5)*1.3); float gl=pow(max(dot(gn2,normalize(uSun+V)),0.),220.)*step(.90,h)*smoothstep(.5,.1,length(fract(q)-.5)); c+=uSunCol*gl*sh*2.6*(1.-mush)*(1.-smoothstep(12.,45.,d)); }
      float sp=pow(max(dot(n,normalize(uSun+V)),0.),38.); c+=uSunCol*sp*sh*(.05+.10*s.g+.05*s.r+.30*worn*smoothstep(.34,.55,steep));
      // rock where snow can't hold
      float rk=steep+(fbm(w/9.)-.5)*.55*mid+(fbm(w/60.)-.5)*.5; rk=smoothstep(1.10,1.34,rk)*(1.-s.r)*step(120.,vW.y+300.*step(4300.,w.y)); rk=mix(rk,smoothstep(.40,.54,s.a+((fbm(w/2.2)-.5)*.8+(vn(w*2.3)-.5)*.3*f1)*mid*step(.02,s.a)),k);
      if(rk>0.){ float far=smoothstep(.45,1.3,px); vec3 rn=n,r2; vec4 o=vec4(.5,0.,0.,0.),o2; if(far<1.) crag(vW,n,1.,px,rn,o); if(far>0.){ crag(vW,n,11.,px,r2,o2); rn=normalize(mix(rn,r2,far)); o=mix(o,o2,far); } o=mix(vec4(.55,.12,.1,0.),o,mid);
        vec3 rc=mix(vec3(.070,.069,.073),vec3(.270,.249,.226),clamp(o.x*1.2-.10,0.,1.)); rc=mix(rc,vec3(.27,.19,.13),.30*smoothstep(.52,.68,fbm(vec2(w.x+w.y,vW.y)*.13+3.))); rc*=1.-.50*o.z*mid; vec3 lit=rc*(uSunCol*max(dot(rn,uSun),0.)*sh*.66+uAmb*(.80+.25*rn.y));
        lit=mix(lit,snowLight(normalize(mix(n,vec3(0.,1.,0.),.55)),V,sh,.95),clamp(o.y,0.,1.)*(1.-smoothstep(2.6,4.2,steep))); o.w*=smoothstep(1.35,1.75,steep); if(o.w>.01) lit=mix(lit,vec3(.50,.66,.78)*(uSunCol*sh*.20+uAmb*.75)+uSunCol*sh*pow(max(dot(normalize(rn+n),normalize(uSun+V)),0.),40.)*.5,o.w*.7); c=mix(c,lit,rk); }
      // distant forest beyond the trees that are really there
      // In stands, not a wash: ragged along the top, cut by avalanche paths, with single trees and snow showing through
      float fo=(1.-k)*smoothstep(1000.,560.,vW.y+300.*(fbm(w/420.)-.5)+130.*(vn(w/75.)-.5))*(1.-smoothstep(.85,1.2,steep))*smoothstep(60.,130.,vW.y)*(1.-.88*smoothstep(1720.,1480.,abs(w.x))*smoothstep(1550.,1900.,w.y)*smoothstep(4690.,4500.,w.y)); float vd=k<1.?vl.a*(1.-k)*mix(.55,1.,smoothstep(5150.,5450.,w.y)):0.;
      if(fo+vd>.01){ float wx=w.x+w.y*.7,D=fo*smoothstep(.40,.60,fbm(w/260.)+.10*(vn(w/60.)-.5)); D*=1.-.95*smoothstep(.60,.74,vn(vec2(wx/85.,vW.y/420.+7.)))*smoothstep(.25,.5,steep); D=max(D,vd*.9);
        float fp=sqrt(max(length(dFdx(w))*length(dFdy(w)),.0001)),a=vn(w/21.)*.55+vn(w/8.5+4.)*.45,sf=.05+.30*min(1.,fp/16.),cl=smoothstep(.52+sf,.52-sf,a-(D-.5)*1.05),sp=vn(w/4.3+9.),t=cl*D*mix(1.,.62+.5*smoothstep(.25,.6,sp),1.-smoothstep(2.,9.,fp))*smoothstep(.04,.3,D);
        vec3 tr=mix(vec3(.020,.036,.032),vec3(.036,.054,.042),vn(w/33.))*(uSunCol*sh*(.15+.50*max(dot(n,uSun),0.))+uAmb*1.25)*(.55+.7*a); tr=mix(tr,c,.05+.10*vn(w/12.)); c=mix(c,tr,clamp(t,0.,1.)*.95); }
      if(way+plaza>0.){ float t=max(way,plaza*.8); c*=1.-t*(.07+.12*smoothstep(.35,.7,fbm(w*1.7))*vec3(1.,.96,.88)); }
      if(bankd>0.) c*=1.-bankd*.16*smoothstep(.42,.70,fbm(w*1.4))*vec3(.85,.95,1.1);
      if(road>0.){ float e=vl.r,wb=(fbm(vec2(w*.35))-.5)*.5,rt=exp(-pow((e+wb*.6-1.10)/.34,2.))+exp(-pow((e+wb*.6-2.60)/.34,2.)),gr=fbm(w*.9),fine2=vn(w*23.)*f2; vec3 pk=c*mix(vec3(.80,.80,.80),vec3(.60,.585,.56),smoothstep(.25,.75,gr)),wet=vec3(.055,.057,.062)*(.8+.5*fine2)*(uSunCol*max(dot(n,uSun),0.)*sh*.5+uAmb)*1.3+skyCol(reflect(-V,vec3(0.,1.,0.)))*.035; pk*=1.-.22*min(1.,rt)*(.7+.6*gr); float bare=smoothstep(.40,.95,rt*.62+(fbm(w/11.)-.36)*1.25+(gr-.5)*.35)*(1.-uFall*.5); c=mix(c,mix(pk,wet,bare*.72),road); }
      if(ice2>0.){ float rv=river(w),sno=smoothstep(.36,.60,fbm(w/9.)+.22*fbm(vec2(w.x*.02,w.y*.3))),ld=smoothstep(6.2,3.6,abs(rv-3.-9.*(fbm(vec2(w.x/40.,3.))-.35)))*smoothstep(.40,.52,fbm(vec2(w.x/46.+7.,1.5))); vec3 rf=reflect(-V,n); float F=pow(1.-max(dot(n,V),0.),4.); vec3 ic=c*vec3(.50,.66,.78)*(.8+.35*vn(w/3.))+skyCol(vec3(rf.x,abs(rf.y),rf.z))*(.05+.35*F); ic=mix(ic,c*.97,sno*.55); vec3 wa=vec3(.012,.022,.028)*uAmb*3.+skyCol(vec3(rf.x,abs(rf.y),rf.z))*(.10+.75*F); c=mix(c,mix(ic,wa,ld),ice2); c*=1.-.35*ice2*smoothstep(1.6,.2,abs(rv-22.)); }
      if(uBlow>.01&&d<900.){ vec2 W=vec2(.94,.34); float a=dot(w,W),b=dot(w,vec2(-W.y,W.x)),bb=b+2.5*vn(vec2(a*.05,b*.08)); float q=fbm(vec2(a*.045-uTime*.75,bb*.42))*.62+vn(vec2(a*.30-uTime*4.2,bb*2.1))*.38,gust=smoothstep(.30,.75,fbm(vec2(a*.012-uTime*.16,b*.010))); float m=smoothstep(.40,.66,q)*(.35+.95*gust)*uBlow*smoothstep(900.,260.,d)*(.45+.55*smoothstep(1150.,1500.,vW.y+300.*s.g)); c=mix(c,(uSunCol*.34*mix(.4,1.,sh)+uAmb*1.05),m*.92); c*=1.-.11*uBlow*(1.-m)*(.3+.7*gust)*smoothstep(900.,260.,d); }
      gl_FragColor=vec4(haze(c,vW),1.);
      //END
      }`;
  const tu = { uNear: { value: T.near }, uFar: { value: T.far }, uGN: { value: T.gNear }, uGF: { value: T.gFar }, uSurf: { value: T.surf }, uFarSh: { value: farT.texture }, uState: { value: T.state }, uVil: { value: tex(world.vmap, vm.n, vm.n * 2, THREE.RGBAFormat, THREE.UnsignedByteType, true) } };
  const levels = []; for (let l = 0; l < LV; l++) { const u = { uOrg: { value: new THREE.Vector2() }, uS: { value: S0 * 2 ** l }, uHole: { value: new THREE.Vector4(1e9, 1e9, -1e9, -1e9) } }; const m = new THREE.Mesh(l ? gRing : gFull, material({ vert: VERT, frag: FRAG, uniforms: { ...tu, ...u } })); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = l; scene.add(m); levels.push(u); }
  function followTerrain(cam) { let prev = null; for (const u of levels) { const s = u.uS.value, q = 2 * s, x = (Math.floor(cam.x / q) - M / 4) * q, z = (Math.floor(cam.z / q) - M / 4) * q; u.uOrg.value.set(x, z); if (prev) u.uHole.value.copy(prev); prev = new THREE.Vector4(x, z, x + M * s, z + M * s); } }

  // --- Sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), material({ lit: false, side: THREE.BackSide, depthWrite: false, depthTest: false, vert: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }',
    frag: `varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=skyCol(d); float s=max(dot(d,uSun),0.); 
      if(d.y>.01){ vec2 p=d.xz/(d.y+.12)*1.1; float w=fbm(p*vec2(1.,2.6)+fbm(p*1.7)*1.4+uTime*.004); float cl=smoothstep(.52,.86,w)*smoothstep(.02,.22,d.y)*.55*(1.-uFall); c*=1.+uFall*.16*(w-.5)*smoothstep(.45,.8,d.y); c=mix(c,uHor*.55+uSunCol*(.17+.2*pow(s,6.)),cl); }
      if(uNight>.5){ vec3 c0=c; vec3 a=abs(d); vec2 p=a.y>a.x&&a.y>a.z?d.xz/a.y:a.x>a.z?d.zy/a.x+7.*sign(d.x):d.xy/a.z+17.*sign(d.z); vec2 g=p*95.,i=floor(g); float h=hash(i),k=hash(i+31.),e=length(fract(g)-.5-.6*(vec2(hash(i+5.),hash(i+9.))-.5)); float st=step(.915,h)*smoothstep(.13+.10*k,.0,e)*(.25+2.2*k*k*k)*(.75+.25*sin(uTime*(1.5+3.*k)+h*90.)); st*=smoothstep(.0,.16,d.y)*(1.-uFall); c+=vec3(.80,.88,1.)*st*.55; c+=vec3(.05,.06,.09)*smoothstep(.45,.8,fbm(p*3.+4.))*smoothstep(.38,.0,abs(dot(d,normalize(vec3(.7,.35,-.45)))))*smoothstep(.05,.4,d.y)*(1.-uFall)*.6;
        vec3 mx=normalize(cross(uSun,vec3(0.,1.,0.))),my=cross(mx,uSun); vec2 mq=vec2(dot(d,mx),dot(d,my))/.0165; float mr=length(mq); if(s>0.) c+=(1.-uFall*.96)*(vec3(1.,.97,.90)*smoothstep(1.,.93,mr)*(1.9-.85*smoothstep(.42,.62,fbm(mq*1.7+3.)))+vec3(.35,.45,.7)*(.10*exp(-mr*.45)+.03*exp(-mr*.10))); c=mix(c0,c,min(1.,uNight*2.-1.)); }
      else c+=(1.-uFall)*uSunCol*(smoothstep(.99985,.99994,s)*14.+pow(s,900.)*.9); if(uSea>.01) c=seaOf(c,cameraPosition+d*9000.); gl_FragColor=vec4(c,1.);
      //END
      }` })); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // --- Forest. Spruce built from drooping, snow-loaded boughs; far.js takes over further out
  const TREE = `if(vFd>0.&&dith(gl_FragCoord.xy)<vFd) discard; float dd=distance(cameraPosition,vW); if(vE<.98&&dd<120.){ float nd=vn(vec2(atan(vL.x,vL.z)*30.+vL.y*3.,length(vL.xz)*13.))*.75+vn(vL.xz*31.)*.35; if(vE<nd*.62) discard; } n=normalize(n+(vec3(vn(vL.xz*9.+vL.y*4.),.5,vn(vL.zx*9.+7.+vL.y*4.))-.5)*1.1*smoothstep(70.,10.,dd)); float up=smoothstep(.1,.62,n.y+(vn(vW.xz*3.+vW.y*2.)-.5)*.75)*vC.g*(1.-.75*vShed); vec3 green=mix(vec3(.026,.050,.038),vec3(.055,.082,.048),vR)*(.75+.5*vn(vL.xz*7.+vL.y*5.)); vec3 base=mix(vec3(.075,.052,.038),green,vC.r); float sh=shade(vW); float ao=vC.b; vec3 nn=normalize(n+vec3(0.,.25,0.)); float thru=pow(max(dot(-view,uSun),0.),4.);
    col=base*(uSunCol*(max(dot(nn,uSun),0.)*.95+.12+thru*.9)*sh*ao+uAmb*1.25*ao); col=mix(col,snowLight(nn,view,sh,ao),up*.84);`;
  const full3 = treeGeo(), card = cards(renderer, material, farT.texture), tm = propMaterial(TREE, { deform: aside(NEAR.tree) + 'vFd=fadeOf(instanceMatrix[3].xyz); if(vFd>=1.) p.xyz=vec3(0.);' + shedAt('instanceMatrix[3]'), vhead: 'varying float vFd,vShed;' + swap, head: 'varying float vE,vFd,vShed;' + DITHER, defines: { VC: '' }, side: THREE.DoubleSide });
  const eye = { value: new THREE.Vector3() }, treeDepth = shadowAside(NEAR.tree, eye);
  const CH = 160, cells = new Map(), mtx = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sv = new THREE.Vector3(), pv = new THREE.Vector3(), chunks = [];
  for (const t of [...world.trees, ...world.beyond]) { const S = t.wide ? 480 : t.z > 4128 && t.z < 4500 ? CH / 2 : CH, k = S + ',' + Math.floor(t.x / S) + ',' + Math.floor(t.z / S); (cells.get(k) || cells.set(k, []).get(k)).push(t); }
  for (const [key, list] of cells) { const mk = (g, tm) => { const m = new THREE.InstancedMesh(handle(g), tm, list.length); list.forEach((t, i) => { qt.setFromAxisAngle(up, t.r); m.setMatrixAt(i, mtx.compose(pv.set(t.x, t.y - .3, t.z), qt, sv.set(t.s, t.s * (.9 + .3 * ((t.r * 7) % 1)), t.s))); }); m.computeBoundingSphere(); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); return m; };
    const a = mk(full3, tm), b = mk(card.g, card.mat); a.castShadow = true; a.customDepthMaterial = treeDepth; chunks.push({ a, b, lim: SWAP + 34 + a.boundingSphere.radius, c: a.boundingSphere.center, r: a.boundingSphere.radius }); }
  // Rocks
  const rockAt = t => { qt.setFromAxisAngle(up, t.r); return mtx.compose(pv.set(t.x, t.y, t.z), qt, sv.setScalar(t.s)); }, treeAt = t => { qt.setFromAxisAngle(up, t.r); return mtx.compose(pv.set(t.x, t.y - .3, t.z), qt, sv.set(t.s, t.s * (.9 + .3 * ((t.r * 7) % 1)), t.s)); };
  const rocks = new THREE.InstancedMesh(rockGeo(3, false), propMaterial(ROCK, { deform: SHAPE + aside(NEAR.rock), defines: { VC: '' } }), world.rocks.length);
  world.rocks.forEach((t, i) => rocks.setMatrixAt(i, rockAt(t))); rocks.customDepthMaterial = shadowAside(NEAR.rock, eye); rocks.castShadow = rocks.receiveShadow = true; rocks.frustumCulled = false; scene.add(rocks);
  // The closest few, in full detail
  const close = [new Closest(scene, world.rocks, rockGeo(13, true), propMaterial(ROCK, { deform: SHAPE + beyond(NEAR.rock), defines: { VC: '' } }), NEAR.rock, 60, rockAt), new Closest(scene, world.trees, spruceGeo(), propMaterial(SPRUCE, { deform: 'vB=bq;' + fill(NEAR.tree) + beyond(NEAR.tree) + shedAt('instanceMatrix[3]'), vhead: 'attribute vec4 bq; varying vec4 vB; varying float vShed;', head: 'varying float vE,vShed; varying vec4 vB;' + DITHER, defines: { VC: '' }, side: THREE.DoubleSide }), NEAR.tree, 48, treeAt)];

  function update(cam, focus, time, dt = 0) {
    let moved = false; for (const k in to) if (now[k] !== to[k]) { const st = dt / pace * (k === 'haze' ? 2.5 : 1); now[k] = now[k] < to[k] ? Math.min(to[k], now[k] + st) : Math.max(to[k], now[k] - st); moved = true; }
    // Down through the cloud the sun goes, and it's a grey day underneath
    const u = now.sea * (1 - smooth(SEA.top - SEA.deep * .55, SEA.top - 8, cam.position.y)); if (Math.abs(u - under) > .002 || u === 0 && under) { under = u; moved = true; } if (moved) blend();
    eye.value.copy(cam.position); for (const c of close) c.update(cam.position); shared.uTime.value = time; shared.uFocus.value.copy(focus); followTerrain(cam.position);
    const tx = 100 / SHARP, fx = Math.round(focus.x / tx / 8) * tx * 8, fz = Math.round(focus.z / tx / 8) * tx * 8; sun.target.position.set(fx, focus.y, fz); sun.position.copy(sun.target.position).addScaledVector(shared.uSun.value, 130);
    for (const c of chunks) { const d = Math.hypot(c.c.x - cam.position.x, c.c.z - cam.position.z); c.a.visible = d < c.lim; c.b.visible = d > SWAP - c.r && d < 3600; }
  }
  // The groomer reshapes the snow: send just that corner of the maps to the graphics card
  const box = new THREE.Box2(), dst = new THREE.Vector2(), hf = THREE.DataUtils.toHalfFloat;
  function patch(i0, j0, i1, j1) { i0 = Math.max(1, i0); j0 = Math.max(1, j0); i1 = Math.min(NX - 2, i1); j1 = Math.min(NZ - 2, j1); const H = world.H, sl = T.gNear.image.data; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * NX + i; near[k * 2] = H[k]; sl[k * 2] = hf((H[k + 1] - H[k - 1]) / (2 * CELL)); sl[k * 2 + 1] = hf((H[k + NX] - H[k - NX]) / (2 * CELL)); }
    box.min.set(i0, j0); box.max.set(i1 + 1, j1 + 1); dst.set(i0, j0); for (const t of [T.near, T.gNear, T.surf]) { renderer.state.activeTexture(renderer.getContext().TEXTURE0); renderer.copyTextureToTexture(t, t, box, dst); } }   // the copy goes to whichever slot is active
  function mark(i0, j0, i1, j1) { box.min.set(i0, j0); box.max.set(i1 + 1, j1 + 1); dst.set(i0, j0); renderer.state.activeTexture(renderer.getContext().TEXTURE0); renderer.copyTextureToTexture(T.state, T.state, box, dst); }
  return { patch, mark, terrain: { uniforms: { uNear: tu.uNear, uFar: tu.uFar, uGN: tu.uGN }, height: 'uniform sampler2D uNear,uFar;' + HEIGHT }, scene, sun, setLight, setHour, setWeather, get snow() { return now.flakes; }, get blow() { return now.blow; }, get cover() { return now.cover; }, update };
}

function treeGeo() {
  const p = [], n = [], c = [], R = rng(9), tri = (a, b, d, ca, cb, cd) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...m) || 1, soft = ca.length > 3; if (m[1] < 0) { [b, d] = [d, b]; [cb, cd] = [cd, cb]; m = m.map(q => -q); } p.push(...a, ...b, ...d); for (const q of [a, b, d]) { let w = [m[0] / l, m[1] / l, m[2] / l]; if (soft) { const rr = Math.hypot(q[0], q[2]) || 1; w = [w[0] * .45 + q[0] / rr * .45, w[1] * .45 + .42, w[2] * .45 + q[2] / rr * .45]; } n.push(...w); } for (const q of [ca, cb, cd]) c.push(q[0], q[1], q[2], q[3] ?? 1); };
  // tint = (needles, takes snow, occlusion)
  const cone = (y0, y1, r, k, tint, jag = 0) => { for (let i = 0; i < k; i++) { const f = q => { const a = q / k * 6.283, rr = r * (1 - jag * (q % 2)); return [Math.cos(a) * rr, y0 - (q % 2 ? 0 : jag * .5), Math.sin(a) * rr]; }; tri([0, y1, 0], f((i + 1) % k), f(i), [tint[0], tint[1], 1], tint, tint); } };
  cone(-.5, 3, .22, 6, [0, 0, .7]);
  { cone(1.3, 10.6, 1.05, 9, [1, .55, .62]);
    const L = 19; for (let i = 0; i < L; i++) { const t = i / (L - 1), y = .9 + 9.4 * t ** .92, len = 2.45 * (1 - t) ** .8 + .22, k = Math.round(11 - 5 * t);
      for (let b = 0; b < k; b++) { const a = (b + i * .5) / k * 6.283 + (R() - .5) * .5, l = len * (.78 + .4 * R()), dr = l * (.30 + .16 * R()), wd = l * .27 + .1, ca = Math.cos(a), sa = Math.sin(a), at = (r, s, yy) => [ca * r - sa * s, yy, sa * r + ca * s];
        const o = at(0, 0, y + .28), m1 = at(l * .55, 0, y + .16 - dr * .35), e = at(l, 0, y - dr), wl = at(l * .5, wd, y - .12 - dr * .55), wr = at(l * .5, -wd, y - .12 - dr * .55), i0 = [1, .7, .35, .9], im = [1, 1, .9, .9], ie = [1, .8, 1, .0], iw = [1, .6, .75, .0];
        tri(o, m1, wl, i0, im, iw); tri(m1, e, wl, im, ie, iw); tri(o, wr, m1, i0, iw, im); tri(m1, wr, e, im, iw, ie); } }
    cone(10, 11.6, .16, 5, [1, .8, 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(c, 4)); return g;
}
