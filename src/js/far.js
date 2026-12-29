// Trees seen from a way off: pictures of the real spruce, taken from four sides at four heights while the game loads, on cards that face you.
// The pictures hold shape, snow and which way each bit faces, not light, so they're lit like everything else at any hour.
import * as THREE from 'three';
import { SPRUCE, spruceGeo } from './nature.js';
import { X0, Z0, CELL, NX, NZ, FAR, FX0, FZ0 } from './mountain.js';
const COLS = 4, ROWS = 4, STEP = .384, CW = 256, CH = 512, MID = 5.65, HW = 2.95;
export const SWAP = 64;   // from here on, tree by tree, the card takes over from the solid one
export const swap = `float fadeOf(vec3 o){ return clamp((distance(o,cameraPosition)-${SWAP}.-24.*fract(o.x*.173+o.z*.291))/9.,0.,1.); }`;
export const DITHER = 'float dith(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }';
// Snow that has come off a tree (shed.js) stays off it for a while
export const shedAt = o => `vShed=0.; for(int i=0;i<8;i++){ vec2 e=uShed[i].xy-${o}.xz; if(dot(e,e)<.04) vShed=max(vShed,uShed[i].z); }`;

function pictures(renderer, material) {
  const mk = () => { const t = new THREE.WebGLRenderTarget(COLS * CW, ROWS * CH, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); t.texture.anisotropy = 4; return t; }, out = [mk(), mk()], g = spruceGeo(), scene = new THREE.Scene();
  const uPass = { value: 0 }, body = SPRUCE.slice(0, SPRUCE.indexOf('float sh=shade')).replaceAll('vShed', '0.');
  const m = new THREE.Mesh(g, material({ lit: false, side: THREE.DoubleSide, uniforms: { uPass }, vert: 'attribute vec4 tint,bq; varying vec3 vW,vN,vL,vC; varying vec4 vB; void main(){ vec3 p=position; p.xz*=.83; vW=p; vL=position; vN=normal; vC=tint.rgb; vB=bq; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    frag: `varying vec3 vW,vN,vL,vC; varying vec4 vB; uniform float uPass; ${DITHER} void main(){ float vR=.5; vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; ${body} if(under>.5) nn=-nn; vec3 q=normalize((viewMatrix*vec4(nn,0.)).xyz); float bk=step(base.g,base.r); gl_FragColor=uPass<.5?vec4(sm,ao,min(1.,(bk>.5?base.r*4.:base.g*8.)),1.):vec4(q*.5+.5,bk); }` })); m.frustumCulled = false; scene.add(m);
  const cam = new THREE.OrthographicCamera(-HW, HW, 1, -1, 1, 120), clear = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(), auto = renderer.autoClear, sh = renderer.shadowMap.autoUpdate; renderer.setClearColor(0, 0); renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
  out.forEach((t, k) => { uPass.value = k; t.scissorTest = true; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const e = r * STEP, b = c * Math.PI / 2, h = 6.35 * Math.cos(e) + 2.9 * Math.sin(e); cam.top = h; cam.bottom = -h; cam.updateProjectionMatrix(); cam.position.set(Math.sin(b) * Math.cos(e) * 60, MID + Math.sin(e) * 60, Math.cos(b) * Math.cos(e) * 60); cam.lookAt(0, MID, 0); t.viewport.set(c * CW, r * CH, CW, CH); t.scissor.copy(t.viewport); renderer.setRenderTarget(t); renderer.clear(); t.texture.generateMipmaps = r === ROWS - 1 && c === COLS - 1; renderer.render(scene, cam); } });
  renderer.setRenderTarget(null); renderer.setClearColor(clear, a); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sh; g.dispose(); return out.map(t => t.texture);
}

export function cards(renderer, material, farShade) {
  const [A, B] = pictures(renderer, material), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, MID, 0), 9);
  const mat = material({ lit: false, side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,   // soft edges, but never a hole in the picture that the page shows through
     uniforms: { uA: { value: A }, uB: { value: B }, uFarSh: { value: farShade } }, vert: `varying vec3 vW,vRt,vUp,vF; varying vec2 vQ; varying vec4 vK; varying float vShed; ${swap}
    void main(){ vec3 o=instanceMatrix[3].xyz; float s=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz),f=fadeOf(o); if(f<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
      vec3 c=o+vec3(0.,${MID}*sy,0.),v=cameraPosition-c; float e=clamp(atan(v.y,length(v.xz)),0.,${(STEP * (ROWS - 1)).toFixed(3)}),C=cos(e),S=sin(e),h=fract(o.x*.619+o.z*.283),k=h<.5?-1.:1.; vec3 q=normalize(vec3(v.x,0.,v.z));
      vRt=vec3(q.z,0.,-q.x)*k; vUp=vec3(-q.x*S,C,-q.z*S); vF=vec3(q.x*C,S,q.z*C); vQ=position.xy; vW=c+vRt*position.x*${HW}*s+vUp*position.y*(6.35*C*sy+2.9*S*s); vK=vec4(floor(fract(h*2.)*${COLS}.),e/${STEP},f,fract(o.x*.37+o.z*.71)); ${shedAt('o')}
      gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    frag: `uniform sampler2D uA,uB,uFarSh; varying vec3 vW,vRt,vUp,vF; varying vec2 vQ; varying vec4 vK; varying float vShed; ${DITHER}
    void main(){ vec2 q=vQ*.5+.5,px=fwidth(q)*vec2(${CW}.,${CH}.); float r0=min(floor(vK.y+.001),${ROWS - 2}.),fr=clamp(vK.y-r0,0.,1.); vec2 u0=vec2((floor(vK.x+.5)+q.x)/${COLS}.,(r0+q.y)/${ROWS}.),u1=u0+vec2(0.,1./${ROWS}.);
      vec4 a=mix(texture2D(uA,u0),texture2D(uA,u1),fr),b=mix(texture2D(uB,u0),texture2D(uB,u1),fr); float lod=max(0.,log2(max(px.x,px.y))),cut=.42/(1.+.65*lod),cov=clamp((a.a-cut)/max(fwidth(a.a),.02)+.5,0.,1.);
      if(cov<.1||a.a<.03||(vK.z<1.&&dith(gl_FragCoord.xy)>=vK.z)) discard; a.rgb/=a.a; vec3 m=b.rgb/a.a*2.-1.; float bk=b.a>.5*a.a?1.:0.,dd=distance(cameraPosition,vW),sm=smoothstep(.16,.92,a.r)*mix(.80,.46,smoothstep(90.,700.,dd))*(1.-.8*vShed),ao=a.g*mix(1.,.80,smoothstep(90.,500.,dd)); vec3 n=normalize(vRt*m.x+vUp*m.y+vF*(m.z+.05)),view=normalize(cameraPosition-vW);
      vec3 base=bk>.5?vec3(1.,.74,.56)*a.b/4.:mix(vec3(.022,.046,.034),vec3(.052,.084,.046),vK.w)/.065*a.b/8.; vec2 ue=min(vW.xz-vec2(${X0}.,${Z0}.),vec2(${-X0}.,${Z0 + (NZ - 1) * CELL}.)-vW.xz); float sh=min(ue.x,ue.y)>2.?baked(vW.xz).g:.62*texture2D(uFarSh,(vW.xz-vec2(${FX0}.,${FZ0}.))/${FAR}.).r,thru=pow(max(dot(-view,uSun),0.),4.);
      vec3 col=base*(uSunCol*(max(dot(normalize(n+vec3(0.,.2,0.)),uSun),0.)*.95+.10+thru*.8)*sh*ao+uAmb*1.2*ao); col=mix(col,snowLight(normalize(n+vec3(0.,.35,0.)),view,sh,mix(ao,1.,.45)),sm*.96); gl_FragColor=vec4(haze(col,vW),cov);
      //END
    }` });
  return { g, mat };
}
