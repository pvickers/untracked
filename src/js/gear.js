// Skis, snowboards and poles left in the racks outside the cafés
import * as THREE from 'three';
import { smooth } from './mountain.js';
import { sleeve } from './nature.js';
const PLAIN = 0, WOOD = 1, HARD = 7, STEEL = 8, GLOSS = 9, TOP = 17, BLACK = 0x16181b, GREY = 0x8d959a;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// Work in a frame of its own, inside whatever frame the kit is in
function within(k, x, y, z, rx, ry, rz, f) { const was = k.m.clone(); k.m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); f(); k.m.copy(was); }
const corner = (k, p, n, c, kind, l) => { const a = new THREE.Vector3(...p).applyMatrix4(k.m), b = new THREE.Vector3(...n).transformDirection(k.m); k.p.push(a.x, a.y, a.z); k.n.push(b.x, b.y, b.z); k.l.push(...(l || p)); k.t.push(...c, kind); };
// A shaped plank, tail at y = 0 and tip at y = L, top sheet facing +z. `half` is the half width and `rise` the bend, both along 0..1.
// The top sheet is told where it is on the plank and which design it has, so the graphics are drawn per pixel
function plank(k, L, half, rise, thick, rows, col, seed) {
  const base = new THREE.Color(hash(seed + 5) < .5 ? 0x14171a : 0xb9b4a6).toArray(), steel = new THREE.Color(0x9aa2a7).toArray(), P = rows.map(v => [v, v * L, half(v), rise(v)]), N = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[1] - a[1], b[3] - a[3]); return [0, -(b[3] - a[3]) / l, (b[1] - a[1]) / l]; });
  for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], n = r => N[r === a ? i : i + 1], m = r => n(r).map(q => -q), q = (r, e, z) => [e * r[2], r[1], r[3] + z], l = (r, e) => [e * r[2], r[0], seed];
    for (const [r, e] of [[a, -1], [a, 1], [b, 1], [a, -1], [b, 1], [b, -1]]) corner(k, q(r, e, thick), n(r), col, TOP, l(r, e));
    for (const [r, e] of [[a, 1], [a, -1], [b, -1], [a, 1], [b, -1], [b, 1]]) corner(k, q(r, e, 0), m(r), base, GLOSS);
    for (const e of [-1, 1]) { const w = [e, -(b[2] - a[2]) / (b[1] - a[1]), 0], h = Math.hypot(w[1], 1), s = [w[0] / h, w[1] / h, 0]; for (const [r, z] of e > 0 ? [[a, thick], [a, 0], [b, 0], [a, thick], [b, 0], [b, thick]] : [[a, 0], [a, thick], [b, thick], [a, 0], [b, thick], [b, 0]]) corner(k, q(r, e, z), s, steel, STEEL); } }
}
const SKI = [0, .006, .016, .035, .08, .17, .28, .40, .52, .64, .75, .82, .85, .875, .895, .915, .942, .963, .98, .992, 1], BOARD = [0, .004, .014, .032, .058, .092, .13, .18, .26, .36, .5, .64, .74, .82, .87, .908, .942, .968, .986, .996, 1];
function ski(k, L, col, seed) {
  const fat = .85 + .4 * hash(seed + 1), half = v => { const side = .037 * fat + .017 * ((v - .45) / .5) ** 2 * (v > .45 ? 1.25 : 1); return side * (v > .88 ? Math.sqrt(Math.max(.012, 1 - ((v - .88) / .12) ** 2.2)) : v < .035 ? .62 + .38 * Math.sqrt(1 - (1 - v / .035) ** 2) : 1); };
  plank(k, L, half, v => .085 * smooth(.86, 1.05, v) * 1.6 + .012 * smooth(.05, 0, v) + .008 * Math.sin(Math.PI * Math.min(1, v / .88)), .012, SKI, col, seed);
  // Binding: plate, toe piece, heel piece and brake
  const y = L * .455, z = .020, c = [0xc4271f, 0xe6e8ea, 0xd9a21c, 0x2d6fb0][hash(seed + 2) * 4 | 0]; k.box(0, y, z + .008, .058, .40, .016, BLACK, HARD);
  k.box(0, y + .155, z + .030, .060, .085, .034, BLACK, GLOSS).box(0, y + .150, z + .056, .050, .050, .022, c, GLOSS); for (const e of [-1, 1]) k.box(e * .024, y + .108, z + .046, .016, .036, .020, BLACK, HARD, e * .35);
  k.box(0, y - .150, z + .026, .056, .105, .028, BLACK, GLOSS).box(0, y - .140, z + .062, .048, .048, .052, c, GLOSS).box(0, y - .192, z + .074, .032, .075, .012, BLACK, HARD, 0, .35);
  for (const e of [-1, 1]) { k.tube([e * .044, y - .06, z + .012], [e * .054, y - .185, z - .030], .0035, .0035, GREY, STEEL, 5); k.box(e * .055, y - .195, z - .036, .012, .034, .012, BLACK, HARD); }
}
function board(k, L, col, seed) {
  const half = v => { const u = v * 2 - 1, a = Math.abs(u), side = .122 + .022 * Math.min(1, a / .74) ** 2; return a < .74 ? side : side * Math.max(.05, 1 - ((a - .74) / .26) ** 2.4) ** .5; }, up = v => .062 * smooth(.70, 1.04, Math.abs(v * 2 - 1)) * 1.25;
  plank(k, L, half, up, .012, BOARD, col, 100 + seed); const c = [0x1b1e21, 0x1b1e21, 0xd8dadb, 0x7c2420][hash(seed + 2) * 4 | 0], f = hash(seed + 3) < .5 ? 1 : -1;
  // Bindings, high-backs folded down over them
  for (const e of [-1, 1]) within(k, 0, L * .5 + e * .27, .012, 0, 0, e * .21, () => {
    k.box(0, 0, .009, .235, .115, .018, BLACK, HARD); for (const s of [-1, 1]) k.box(0, s * .053, .032, .205, .010, .046, c, GLOSS); k.tube([0, 0, .018], [0, 0, .023], .044, .042, GREY, STEEL, 14);
    // Heel hoop, and the high-back
    sleeve(k, [[-f * .06, -.056, .045, .007], [-f * .135, -.050, .075, .008], [-f * .160, 0, .088, .008], [-f * .135, .050, .075, .008], [-f * .06, .056, .045, .007]], c, GLOSS, 6, 3);
    const H = (u, v) => [f * (-.140 + .215 * u), v * (.056 - .010 * u + .008 * Math.sin(u * 3.1)), .088 + .020 * u - .030 * (v * v) * (1 - .4 * u)]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const a = i / 4, b = (i + 1) / 4, p = j / 2 - 1, q = (j + 1) / 2 - 1, g = f > 0 ? [H(a, p), H(b, p), H(b, q), H(a, q)] : [H(a, q), H(b, q), H(b, p), H(a, p)]; k.quad(...g, new THREE.Color(c).multiplyScalar(i === 1 || i === 2 ? .8 : 1).toArray(), GLOSS); }
    // Straps, done up loosely, with their ratchets
    for (const [x, h, w] of [[f * .088, .062, .014], [-f * .012, .118, .017]]) { const P = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; P.push([x, -Math.cos(a) * .060, .040 + Math.sin(a) * h, w * (.55 + .45 * Math.sin(a))]); } sleeve(k, P, BLACK, HARD, 6); k.box(x, .050, .040 + h * .62, .026, .012, .034, GREY, STEEL); }
  });
}
function poles(k, L, col, seed) { for (const e of [0, 1]) within(k, e * .045, 0, e * .02, 0, 0, (e ? -.015 : .02), () => { k.tube([0, 0, 0], [0, L - .12, 0], .005, .008, col, GLOSS, 7); k.tube([0, .075, 0], [0, .088, 0], .040, .034, BLACK, HARD, 10); sleeve(k, [[0, L - .13, 0, .011], [0, L - .10, .002, .015], [0, L - .05, .003, .014], [0, L - .01, .004, .017], [0, L + .006, .004, .012]], BLACK, HARD, 8); sleeve(k, [[0, L - .01, .012, .004], [.018, L - .07, .040, .004], [.010, L - .17, .046, .004], [-.012, L - .13, .034, .004], [0, L - .015, .014, .004]], BLACK, HARD, 5, 2); }); }
// One rack, standing at (x, z) in the kit's frame. `ground` gives the height of the snow there. slots: null, or [is it a board, colour]
export function rack(k, x, z, ground, slots, seed) {
  const n = slots.length, gap = .32, w = n * gap / 2 + .06, H = 1.02, ends = [-1, 1].map(e => ground(x + e * w, z)), at = u => ends[0] + (ends[1] - ends[0]) * (u / w + 1) / 2, tilt = Math.atan2(ends[1] - ends[0], 2 * w), rail = (h, dz, r, c, kind) => sleeve(k, [[x - w - .05, at(-w) + h, z + dz, r], [x + w + .05, at(w) + h, z + dz, r]], c, kind, 10);
  for (const e of [-1, 0, 1]) { const g = at(e * w); k.box(x + e * w, g + H / 2 - .16, z - .02, .10, H + .36, .10, 0x6b5238, WOOD, 0); k.box(x + e * w, g + .02, z + .02, .12, .10, .95, 0x5d4630, WOOD); for (const s of [-1, 1]) k.box(x + e * w, g + .26, z - .02 + s * .19, .07, .07, .52, 0x5d4630, WOOD, 0, s * .85); }
  rail(H, .03, .045, 0x7a5d3e, WOOD); rail(.40, -.02, .035, 0x6b5238, WOOD);
  // Rubber-capped pegs keep everything in its own slot
  for (let i = 0; i <= n; i++) { const u = (i - n / 2) * gap; k.tube([x + u, at(u) + H, z + .05], [x + u, at(u) + H + .045, z + .19], .013, .013, 0x9a7a52, PLAIN, 6); k.tube([x + u, at(u) + H + .040, z + .175], [x + u, at(u) + H + .054, z + .22], .018, .017, BLACK, HARD, 8); }
  slots.forEach((s, i) => { if (!s) return; const [flat, col] = s, id = seed * 31 + i * 7, h = q => hash(id + q), u = (i - n / 2 + .5) * gap, out = .44 + .06 * h(1), y = ground(x + u, z + out) - .05, lean = -Math.atan2(out - .085, at(u) + H - y), roll = tilt * .3 + (h(2) - .5) * .05;
    if (flat) within(k, x + u, y, z + out, lean, 0, roll, () => board(k, 1.46 + .14 * h(3), col, Math.floor(h(4) * 50)));
    else { const L = 1.62 + .20 * h(3), sd = Math.floor(h(4) * 50); for (const e of [-1, 1]) within(k, x + u + e * .066, y, z + out + e * .012 * (h(5) - .5), lean - e * .006, 0, roll + e * (h(6) - .5) * .02, () => ski(k, L, col, sd)); if (h(7) < .6 && !slots[i + 1]?.[0]) within(k, x + u + .125, y - .03, z + out + .07, lean - .02, 0, roll, () => poles(k, 1.12 + .13 * h(8), h(9) < .5 ? col : 0x2a2e33, id)); } });
}
// The graphics: boards have seeds from 100
export const TOPS = `if(k==17){ bool bd=vLo.z>99.; float sd=floor(bd?vLo.z-99.5:vLo.z+.5),x=vLo.x,v=vLo.y,h1=hash(vec2(sd,3.)),h2=hash(vec2(sd,9.)),st=floor(hash(vec2(sd,17.))*5.),w=max(fwidth(v),.0015),wx=max(fwidth(x),.0008);
    vec3 a=c,dk=mix(vec3(.018,.020,.024),c*.22,.5),lt=vec3(.80,.79,.75),b=h1<.4?lt:h1<.7?dk:mix(a.brg,lt,.15); float lum=dot(a,vec3(.33)); if(lum>.55&&h1<.4) b=dk;
    #define S(e,t,ww) smoothstep((e)-(ww),(e)+(ww),t)
    if(bd){ if(st<1.){ float d=v+x*1.6*(h2-.5)*3.; c=mix(a,b,S(.56,d,w*2.)); c=mix(c,dk,S(.545,d,w*2.)*(1.-S(.56,d,w*2.))); }
      else if(st<2.){ float m=.34+.10*abs(fract(x*5.+h2)-.5)*2.+.07*abs(fract(x*11.+h1)-.5),m2=.24+.09*abs(fract(x*7.+h1)-.5)*2.; c=mix(a,mix(a,lt,.55),S(.95,v+.4,.4)); c=mix(c,b,1.-S(m,v,w)); c=mix(c,dk,1.-S(m2,v,w)); float sun=length(vec2(x-.03,(v-.72)*1.5)); c=mix(c,lt,1.-S(.055,sun,w*2.)); }
      else if(st<3.){ float r=length(vec2(x,(v-.5)*1.5)); float ring=abs(fract(r*9.)-.5); c=mix(a,b,1.-S(.22,ring,w*9.)); }
      else if(st<4.){ float d=x+(v-.5)*.35; c=a; c=mix(c,b,1.-S(.030,abs(d),wx)); c=mix(c,dk,1.-S(.010,abs(d-.055),wx)); c=mix(c,lt,1.-S(.006,abs(d+.052),wx)); }
      else { float t=fbm(vec2(x*7.+h2*9.,v*8.)),ln=abs(fract(t*9.)-.5); c=mix(a,mix(a,b,.8),1.-S(.07,ln,fwidth(t)*9.)); c=mix(c,dk,1.-S(.14,v,w)); c=mix(c,dk,S(.86,v,w)); } }
    else { if(st<1.){ c=mix(a,b,S(.74,v+x*1.2,w)); c=mix(c,b,1.-S(.17,v,w)); } else if(st<2.){ c=mix(a,b,1.-S(.010,abs(x),wx)); c=mix(c,dk,S(.80,v,w)); } else if(st<3.){ float q=fract(v*9.+abs(x)*9.); c=mix(a,b,S(.62,v,w)*S(.5,q,w*9.)); c=mix(c,dk,1.-S(.20,v,w)); } else if(st<4.){ c=mix(b,a,S(.33+.3*h2,v-x*2.5,w)); c=mix(c,dk,1.-S(.012,abs(v-x*2.5-.33-.3*h2),w)); } else { c=mix(dk,a,S(.60,v,.10)); c=mix(c,lt,1.-S(.004,abs(abs(x)-.022),wx)); } }
    // A maker's name, too small to read, and scuffs along the edges
    float y0=bd?.815:.70,ly=(v-y0)/(bd?.013:.075),lx=x/(bd?.075:.012); if(abs(ly)<1.&&abs(lx)<1.&&dd<14.){ float q=bd?lx:ly,t=bd?ly:lx,g=floor(q*4.+4.),f=fract(q*4.),e=hash(vec2(g,sd)); float ink=step(.14,f)*step(f,.84)*max(step(f,.36),max(step(abs(t-(e<.5?.8:-.75)),.22),step(abs(t),.18)*step(.3,e))); vec3 on=dot(c,vec3(.33))>.3?dk:lt; c=mix(c,on,ink*(1.-smoothstep(6.,14.,dd))); }
    float sc=smoothstep(.80,.88,vn(vec2(x*90.+sd,v*9.)))*smoothstep(.5,.75,vn(vec2(v*31.,sd))); c=mix(c,c*.6+.10,sc*.5*fine); k=9; }
  `;
