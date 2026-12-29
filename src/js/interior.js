// The rooms themselves: walls with real windows, a door that opens for you, the bar, the fire and everything on the shelves.
import * as THREE from 'three';
import { propMaterial, material, shared } from './scene.js';
import { rooms, menu, indoors, toWorld, FLOOR, CEIL, DOOR, WALL } from './cafe.js';
import { rng, clamp } from './mountain.js';
import { Faces, person as somebody } from './faces.js';
const PLAIN = 0, WOOD = 1, GLASS = 3, STONE = 4, METAL = 6, GLOSS = 9, LAMP = 10, H0 = 1.1;   // H0: the floor in the building's own height
const FRAME = 0xe9e2d2, PANEL = 0xb98a58, DARK = 0x4a2d1a, TOP = 0x9a6a3c, SKIN = [0xd6a582, 0xcb9470, 0xb0754f, 0x7c4c32, 0xdcb092], HAIR = [0x2a1c12, 0x5a3a1e, 0xb98a48, 0x15120f, 0x8f8a84, 0x7a3a1a];

// A wall with holes in it: from a to b along x (or z), each hole [centre, half width, bottom, top]
function wall(k, along, at, a, b, y0, y1, thick, col, kind, holes) {
  const put = (p, q, lo, hi) => { if (q - p < .01 || hi - lo < .01) return; const m = (p + q) / 2, y = (lo + hi) / 2; along ? k.box(at, y, m, thick, hi - lo, q - p, col, kind) : k.box(m, y, at, q - p, hi - lo, thick, col, kind); };
  let p = a; for (const [c, h, lo, hi] of [...holes].sort((q, r) => q[0] - r[0])) { put(p, c - h, y0, y1); put(c - h, c + h, y0, lo); put(c - h, c + h, hi, y1); p = c + h; } put(p, b, y0, y1);
}
// The ground floor of the building, seen from both sides. `k` takes the solid parts, `g` the panes
export function shellRoom(k, g, s, wood, stone) {
  const { w, d } = s, big = s.fl > 1, y0 = H0, y1 = H0 + 2.9, front = [], sides = [], n = Math.max(2, Math.floor(w / 2.9)), m = Math.floor(d / 3.2), fw = 1.9, fh = 1.7;
  if (s.front) for (const x of s.front) front.push([x, fw / 2, y0 + 1.6 - fh / 2, y0 + 1.6 + fh / 2]); else for (let i = 0; i < n; i++) { const x = (i + .5) / n * (w - 1.4) - (w - 1.4) / 2; if (Math.abs(x) >= 1.1 + DOOR) front.push([x, fw / 2, y0 + 1.6 - fh / 2, y0 + 1.6 + fh / 2]); } for (let i = 0; i < m; i++) { const z = (i + .5) / m * (d - 1.2) - (d - 1.2) / 2; sides.push([z, .575, y0 + .975, y0 + 2.225]); }
  const o = WALL / 4, inn = WALL * 3 / 4, C = big ? stone : wood, K = big ? STONE : WOOD, door = [0, DOOR, y0, y0 + 2.3];
  for (const [t, c, kd] of [[o, C, K], [inn, PANEL, WOOD]]) { const x = w / 2 - t, z = d / 2 - t; wall(k, 0, z, -w / 2, w / 2, y0, y1, WALL / 2, c, kd, [...front, door]); wall(k, 0, -z, -w / 2, w / 2, y0, y1, WALL / 2, c, kd, []); for (const e of [-1, 1]) wall(k, 1, e * x, -d / 2 + WALL / 2, d / 2 - WALL / 2, y0, y1, WALL / 2, c, kd, e === s.blind ? [] : sides); }
  const pane = (x, z, ww, lo, hi, side) => { const y = (lo + hi) / 2, h = hi - lo, bar = (dx, dy, sx, sy) => side ? k.box(x, y + dy, z + dx, WALL + .06, sy, sx, FRAME) : k.box(x + dx, y + dy, z, sx, sy, WALL + .06, FRAME); for (const e of [-1, 1]) { bar(e * ww / 2, 0, .09, h + .09); bar(0, e * h / 2, ww + .09, .09); }
    const thin = (dx, dy, sx, sy) => side ? k.box(x, y + dy, z + dx, .05, sy, sx, FRAME) : k.box(x + dx, y + dy, z, sx, sy, .05, FRAME); thin(0, 0, .05, h); thin(0, 0, ww, .05); side ? g.quad([x, lo, z - ww / 2], [x, lo, z + ww / 2], [x, hi, z + ww / 2], [x, hi, z - ww / 2], [1, 1, 1], GLASS) : g.quad([x - ww / 2, lo, z], [x + ww / 2, lo, z], [x + ww / 2, hi, z], [x - ww / 2, hi, z], [1, 1, 1], GLASS); };
  for (const [c, h, lo, hi] of front) { pane(c, d / 2 - .15, h * 2, lo, hi, false); k.box(c, lo - .04, d / 2 + .10, h * 2 + .3, .08, .26, 0xffffff, 2); } for (const [c, h, lo, hi] of sides) for (const e of [-1, 1]) if (e !== s.blind) pane(e * (w / 2 - .15), c, h * 2, lo, hi, true);
  for (const e of [-1, 1]) k.box(e * (DOOR + .06), y0 + 1.18, d / 2 - .15, .12, 2.36, WALL + .1, DARK, WOOD); k.box(0, y0 + 2.36, d / 2 - .15, DOOR * 2 + .24, .12, WALL + .1, DARK, WOOD);
  k.box(0, y0 - .02, 0, w - .1, .08, d - .02, 0x8a5f38, WOOD); k.box(0, y0 + CEIL + .13, 0, w - .1, .20, d - .1, 0xa87a4c, WOOD); k.box(0, y0 - .06, d / 2 + .8, DOOR * 4, .1, 1.7, 0x8d6b48, WOOD);
}
const BOTTLE = [0x1f4a2a, 0x5a2a10, 0x9a6a1c, 0xb9c9c4, 0x3a0f18, 0x23425a, 0xc49a3a];
function bottle(k, x, y, z, c, h = .27) { k.tube([x, y, z], [x, y + h * .62, z], .036, .036, c, GLOSS, 7); k.tube([x, y + h * .62, z], [x, y + h * .76, z], .036, .013, c, GLOSS, 7); k.tube([x, y + h * .76, z], [x, y + h, z], .013, .013, c, GLOSS, 6); k.box(x, y + h * .32, z, .056, h * .24, .056, 0xeee4cc); }
// What ends up in your hand, or on a table
export function serving(k, cup, col, x = 0, y = 0, z = 0) {
  if (cup === 'beer') { k.tube([x, y, z], [x, y + .125, z], .038, .043, col, GLOSS, 12); k.tube([x, y + .125, z], [x, y + .158, z], .044, .046, 0xf7f1e2, PLAIN, 12); for (const [a, b] of [[.03, .05], [.05, .11], [.11, .13]]) k.tube([x + (a === .05 ? .078 : .04), y + a, z], [x + (b === .11 ? .078 : b === .05 ? .078 : .04), y + b, z], .007, .007, 0xd9e2e4, GLOSS, 6); }
  else if (cup === 'mug') { k.tube([x, y, z], [x, y + .095, z], .036, .042, 0xf2ede2, GLOSS, 12); k.tube([x, y + .0955, z], [x, y + .0965, z], .037, .037, col, GLOSS, 12); for (const [a, b, p, q] of [[.02, .035, .04, .066], [.035, .065, .066, .066], [.065, .08, .066, .04]]) k.tube([x + p, y + a, z], [x + q, y + b, z], .006, .006, 0xf2ede2, GLOSS, 6); }
  else if (cup === 'glass') { k.tube([x, y, z], [x, y + .11, z], .029, .035, col, GLOSS, 12); }
  else if (cup === 'shot') { k.tube([x, y, z], [x, y + .055, z], .019, .025, col, GLOSS, 10); }
  else if (cup === 'wine') { k.tube([x, y, z], [x, y + .006, z], .035, .033, 0xd9e2e4, GLOSS, 12); k.tube([x, y, z], [x, y + .08, z], .004, .004, 0xd9e2e4, GLOSS, 6); k.tube([x, y + .08, z], [x, y + .125, z], .012, .040, col, GLOSS, 12); k.tube([x, y + .125, z], [x, y + .175, z], .040, .032, 0xbccace, GLOSS, 12); }
  else if (cup === 'bowl') { k.tube([x, y, z], [x, y + .05, z], .045, .085, 0xf2ede2, GLOSS, 14); k.tube([x, y + .046, z], [x, y + .058, z], .078, .05, col, PLAIN, 14); }
  else { k.box(x, y + .022, z, .15, .038, .10, col); k.box(x, y + .046, z, .145, .012, .095, 0xe8c25a); k.box(x, y + .066, z, .15, .034, .10, col); }
}
// Fireplace: stone surround, dark hearth, logs. `only` leaves out everything but the embers and logs
export function fireplace(k, fire, y, lit = true, only = false) {
  { const u = fire.u, w = fire.w, S = 0x7d7a74; if (!only) { for (const e of [-1, 1]) k.box(u + .02, y + .6, w + e * .72, .66, 1.2, .5, S, STONE); k.box(u + .02, y + 1.4, w, .66, .5, 1.94, S, STONE); k.box(u - .06, y + 1.2, w, .86, .09, 2.1, DARK, WOOD); k.box(u + .1, y + 2.15, w, .46, 1.1, 1.2, S, STONE); k.box(u + .32, y + .6, w, .04, 1.2, 1, 0x0c0a09); k.box(u - .1, y + .03, w, .9, .07, 1.9, 0x55524d, STONE); }
    if (lit) for (const [a, b, c] of [[-.05, .12, -.3], [.12, .12, -.3], [.03, .24, -.24]]) k.tube([u + a, y + b, w + c], [u + a + .04, y + b, w - c], .06, .055, 0x3a2416, WOOD, 8); if (lit) k.box(u + .02, y + .075, w, .4, .03, .7, 0xff6a1c, LAMP); if (lit) for (const [q, h] of [[-.7, .18], [-.55, .24], [.6, .2]]) k.tube([u - .1, y + 1.245, w + q], [u - .1, y + 1.245 + h, w + q], .035, .03, 0xe8e0d0, PLAIN, 8); }
}
export function doorKit(Kit) { const dk = new Kit(); dk.box(DOOR, 1.13, 0, DOOR * 2 - .02, 2.24, .07, 0x6d2a22, WOOD); dk.box(DOOR, 1.55, 0, .84, .9, .085, FRAME); dk.box(DOOR, 1.55, 0, .74, .8, .095, 0x223040, GLASS); dk.box(DOOR, .55, 0, .9, .6, .085, 0x5a2019, WOOD); for (const e of [-1, 1]) { dk.tube([DOOR * 2 - .14, 1.02, 0], [DOOR * 2 - .14, 1.02, e * .09], .012, .012, 0xc9a24a, METAL, 6); dk.tube([DOOR * 2 - .14, 1.02, e * .09], [DOOR * 2 - .27, 1.02, e * .09], .012, .012, 0xc9a24a, METAL, 6); } return dk; }
// Everything that isn't a wall. Only drawn when you're close
export function furnish(k, r) {
  const R = rng(40 + r.id), { hw, hd, bar, fire } = r, y = H0 + .02, bw = bar.w, L = bar.l;
  // Bar: panelled front, thick top, foot rail
  k.box(0, y + .52, bw, L * 2, 1.04, .56, 0x6e4526, WOOD); k.box(0, y + 1.08, bw + .02, L * 2 + .16, .07, .74, TOP, WOOD); k.tube([-L, y + .2, bw + .42], [L, y + .2, bw + .42], .022, .022, 0xb58a3a, METAL, 8); for (let u = -L + .5; u < L; u += 1) { k.box(u, y + .54, bw + .29, .78, .74, .02, 0x8a5a32, WOOD); k.box(u - .5, y + .54, bw + .295, .05, 1, .04, DARK, WOOD); }
  // Taps, coffee machine, till, cakes under glass
  const T = y + 1.115; k.tube([-1.15, T, bw - .1], [-1.15, T + .34, bw - .1], .045, .045, 0xc9a24a, METAL, 12); k.tube([-1.42, T + .34, bw - .1], [-.88, T + .34, bw - .1], .05, .05, 0xc9a24a, METAL, 12); for (const [i, c] of [0xd9b23a, 0x9c2a1e, 0x2d5f3a].entries()) { const x = -1.37 + i * .22; k.tube([x, T + .30, bw - .04], [x, T + .22, bw + .04], .012, .010, 0xc9a24a, METAL, 6); k.box(x, T + .47, bw - .08, .045, .16, .03, c, GLOSS); }
  k.box(L - .7, T + .2, bw - .12, .62, .40, .36, 0xb9c0c4, METAL); k.box(L - .7, T + .28, bw + .065, .5, .1, .01, 0x20262b); for (const e of [-.14, .14]) k.tube([L - .7 + e, T + .15, bw + .06], [L - .7 + e, T + .15, bw + .2], .018, .014, 0x1b1d20, PLAIN, 8); for (let i = 0; i < 5; i++) serving(k, 'mug', 0xf2ede2, L - .9 + i * .1, T + .4, bw - .12);
  k.box(1.0, T + .05, bw - .12, .36, .10, .34, 0x2b3035, GLOSS); k.box(1.0, T + .05, bw - .295, .32, .07, .01, 0x3c4349, GLOSS).box(1.0, T + .05, bw - .303, .08, .015, .01, 0xb9c0c4, METAL); k.tube([1.0, T + .10, bw - .10], [1.0, T + .20, bw - .08], .022, .018, 0x1b1f23, GLOSS, 8); k.box(1.0, T + .28, bw - .08, .34, .23, .022, 0x16191c, GLOSS, 0, .28); k.box(1.0, T + .283, bw - .094, .31, .20, .004, 0x24465c, LAMP, 0, .28);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) k.box(.885 + i * .055, T + .225 + j * .055, bw - .113 + j * .0155, .044, .040, .003, [0x5a8f4a, 0x9a7a35, 0x4a6f9a, 0x8a4a3a][(i + j) % 4], LAMP, 0, .28); k.box(1.0, T + .18, bw + .02, .13, .06, .03, 0x16191c, GLOSS).box(1.0, T + .18, bw + .037, .10, .035, .004, 0x3f7a50, LAMP); k.box(1.30, T + .03, bw + .10, .075, .05, .13, 0x1b1f23, GLOSS, 0, .25).box(1.30, T + .058, bw + .075, .055, .004, .045, 0x86a8a0, GLOSS, 0, .25); if (L > 2.4) { k.tube([-L + .75, T, bw], [-L + .75, T + .09, bw], .05, .05, FRAME, PLAIN, 10); k.tube([-L + .75, T + .09, bw], [-L + .75, T + .11, bw], .19, .19, FRAME, GLOSS, 18); k.tube([-L + .75, T + .11, bw], [-L + .75, T + .21, bw], .14, .13, 0x6e3412, PLAIN, 16); k.tube([-L + .75, T + .21, bw], [-L + .75, T + .23, bw], .135, .12, 0xf4ead8, PLAIN, 16); }
  // Shelves on the back wall, full of bottles and glasses
  const bk = -hd + WALL + .02; k.box(0, y + .45, bk + .2, L * 2 - .2, .9, .4, 0x6e4526, WOOD); k.box(0, y + .92, bk + .21, L * 2 - .1, .05, .44, TOP, WOOD); const sign = Math.min(1.05, L * .42);
  for (const e of [-1, 1]) { const a = sign + .1, b = L - .1, mid = e * (a + b) / 2; for (const h of [1.32, 1.72, 2.12]) { k.box(mid, y + h, bk + .13, b - a, .035, .24, TOP, WOOD); for (let u = a + .07; u < b - .04; u += .088 + .03 * R()) if (R() < .9) { if (h === 2.12 && e > 0) serving(k, 'beer', 0xc9d4d6, e * u, y + h + .018, bk + .13); else bottle(k, e * u, y + h + .018, bk + .12 + .03 * R(), BOTTLE[R() * 7 | 0], .25 + .06 * R()); } } for (const q of [a, b]) k.box(e * q, y + 1.64, bk + .13, .04, 1.4, .24, DARK, WOOD); } for (let u = -L + .5; u < L - .4; u += .16) if (R() < .6) serving(k, 'wine', 0xbccace, u, y + .945, bk + .18);
  // Tables with benches, and what people left on them
  for (const [u, w] of r.tables) { k.box(u, y + .74, w, 1.6, .055, .8, TOP, WOOD); for (const e of [-1, 1]) { k.box(u + e * .62, y + .36, w, .09, .72, .56, DARK, WOOD); k.box(u, y + .425, w + e * .72, 1.6, .05, .34, TOP, WOOD); for (const q of [-1, 1]) k.box(u + q * .62, y + .2, w + e * .72, .08, .4, .28, DARK, WOOD); k.box(u, y + .47, w + e * .72, 1.5, .04, .30, r.kind === 'cafe' ? 0x9c3226 : r.kind === 'hut' ? 0x2d5f8a : 0x3d5a3c); }
    k.box(u, y + .77, w, .3, .006, .8, r.kind === 'cafe' ? 0xc23a2b : 0xe6dcc4); k.tube([u, y + .772, w], [u, y + .83, w], .032, .03, 0xe8e0d0, GLOSS, 8); k.tube([u, y + .83, w], [u, y + .858, w], .008, .001, 0xffb040, LAMP, 6);
    for (const e of [-1, 1]) for (const q of [-1, 1]) if (R() < .5) { const [c, l] = [['beer', 0xe09a1c], ['mug', 0xf0e6d8], ['bowl', 0x9c3416], ['wine', 0x4a0a18], ['mug', 0x2a160c]][R() * 5 | 0]; serving(k, c, l, u + q * .42 + .1 * (R() - .5), y + .77, w + e * .22); } }
  for (const [u, w] of r.stools) { k.tube([u, y + .70, w], [u, y + .76, w], .17, .17, 0x8f3226, PLAIN, 14); k.tube([u, y, w], [u, y + .7, w], .03, .03, 0x3a4046, METAL, 8); k.tube([u, y, w], [u, y + .03, w], .19, .17, 0x3a4046, METAL, 14); k.tube([u - .14, y + .26, w], [u + .14, y + .26, w], .012, .012, 0x3a4046, METAL, 5); }
  // Lamps over the tables and the bar
  const lamp = (u, w) => { k.tube([u, y + 2.36, w], [u, y + CEIL, w], .008, .008, 0x1b1d20, PLAIN, 4); k.tube([u, y + 2.22, w], [u, y + 2.38, w], .17, .05, 0x2d3a36, GLOSS, 14); k.tube([u, y + 2.215, w], [u, y + 2.23, w], .15, .15, 0xffca80, LAMP, 14); }; for (const e of [-1, 1]) for (const u of r.us) for (const w of r.ws) lamp(e * u, w); for (let u = -L + .6; u < L; u += (L * 2 - 1.2) / Math.round(L)) lamp(u, bw + .1);
  for (let w = hd - 1.0; w > -hd + .6; w -= 1.75) k.box(0, y + CEIL - .07, w, hw * 2 - .6, .16, .15, DARK, WOOD);
  fireplace(k, fire, y);
  k.box(fire.u - 1.35, y + .006, fire.w, 1.5, .012, 1.9, 0x7a2a22); k.box(fire.u - 1.35, y + .010, fire.w, 1.25, .012, 1.65, 0xc9b48a); k.box(fire.u - 1.35, y + .014, fire.w, 1.1, .012, 1.5, 0x7a2a22); k.box(0, y + .008, hd - 1.05, 1.3, .016, .9, 0x3a3f3c);
  // On the walls: old skis, pictures, coats by the door
  const X = hw - WALL - .03; for (const e of [-1, 1]) k.box(-X, y + 1.75, -.9 * 0 + hd - 3.25 + 0 * e, .03, 1.5, .08, [0x8a3a22, 0xb98a3a][(e + 1) / 2], WOOD, 0, e * .5); for (const [w, a, b, c] of [[-hd + 3.05, .5, .38, 0x35506a], [-hd + 3.05, .3, .22, 0xd9e2e8]]) k.box(-X + (a < .4 ? .012 : 0), y + 1.8, w + .1, .03, b, a, c);
  for (let i = 0; i < 6; i++) { const u = DOOR + .3 + i * .16; k.box(-u, y + 1.75, hd - WALL - .05, .03, .05, .1, 0x3a4046, METAL); } for (const [u, c] of [[1.0, 0xb8382f], [1.3, 0x2f6fae], [1.62, 0xd9c14a]]) k.box(-u, y + 1.33, hd - WALL - .13, .27, .72, .13, c, PLAIN, .03);
}
// Panes: mostly sky from outside, nearly clear from inside, and solid from far away so the rooms needn't be drawn
const PANE = () => material({ lit: false, transparent: true, depthWrite: false, side: THREE.DoubleSide, vert: 'attribute vec3 loc; varying vec3 vW,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*w; }',
  frag: `varying vec3 vW,vN; void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec3 n=normalize(vN); if(dot(n,V)<0.) n=-n; vec3 r=reflect(-V,n); float fr=pow(1.-max(dot(n,V),0.),4.),in1=room(cameraPosition),far=smoothstep(26.,44.,d);
    vec3 lit=vec3(1.,.55,.22)*(.10+.55*uDusk)*.9; float a=mix(mix(.12+.75*fr,1.,far),.04,in1); vec3 c=skyCol(vec3(r.x,abs(r.y),r.z))*(.22+.8*fr)/max(a,.3)*.45+lit*far; gl_FragColor=vec4(haze(c,vW),a);\n//END\n}` });
const FLAME = () => material({ lit: false, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vert: 'varying vec2 vQ; varying vec3 vW; void main(){ vQ=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
  frag: `varying vec2 vQ; varying vec3 vW; void main(){ float t=uTime; vec2 q=vec2(vQ.x*2.-1.,vQ.y); q.x+=(vn(vec2(q.y*3.-t*2.6,vW.x*3.))-.5)*.55*q.y; float n=vn(vec2(q.x*4.+vW.x*5.,q.y*4.-t*3.4))*.6+vn(vec2(q.x*9.,q.y*8.-t*5.2))*.4; float f=(1.-q.y)*(1.-q.x*q.x*1.3)+(n-.55)*.9; float a=smoothstep(.22,.62,f)*smoothstep(0.,.06,vQ.y); if(a<.01) discard; gl_FragColor=vec4(mix(vec3(1.6,.32,.04),vec3(2.6,1.5,.5),smoothstep(.45,.95,f))*a,1.);\n//END\n}` });

const E = new THREE.Euler();
export class Interiors {
  constructor(scene, world, Kit, kitMat, person, board) {
    this.list = []; const mat = kitMat(), pane = PANE(), flame = FLAME(), R = rng(91), dressUp = [0xb8382f, 0x2f6fae, 0xc9a24a, 0x3a8f6d, 0xe8e4da, 0x5d6b3a, 0x8a4f9e, 0x53606a];
    for (const r of rooms()) { if (r.kind === 'home') continue; const y = world.sample(r.x, r.z, {}).h - .6; r.y = y + H0 + .02; const k = new Kit().at(r.x, y, r.z, r.rot); furnish(k, r); const m = new THREE.Mesh(k.geo(), mat); m.castShadow = m.receiveShadow = true; m.geometry.computeBoundingSphere(); scene.add(m);
      const place = (o, u, h, w, ry = 0) => { const [x, z] = toWorld(r, u, w); o.position.set(x, r.y + h, z); o.rotation.y = r.rot + ry; scene.add(o); return o; }, parts = [m];
      // Menu on the wall behind the bar
      const text = menu(r.kind).flatMap(([, l]) => l.filter(i => i.cost).map(i => `${i.name}  $${i.cost}`)), wd = Math.min(1.05, r.bar.l * .42) * 2; parts.push(place(board(text.join('\n'), wd, 1.4, '#1d2421', '#f1ead8'), 0, 1.72, -r.hd + WALL + .06));
      const fl = this.blaze(flame); parts.push(place(fl, r.fire.u, .14, r.fire.w, -Math.PI / 2));
      // The door, hung on the left as you come in
      const dk = doorKit(Kit);
      const door = new THREE.Mesh(dk.geo(), mat); door.castShadow = door.receiveShadow = true; place(door, -DOOR, 0, r.hd - .15);
      // Staff behind the bar, guests at the tables
      const who = (u, h, w, ry, o) => { const [x, z] = toWorld(r, u, w), me = this.known = (this.known || 0) + 1; person(x, r.y + h, z, r.rot + ry, { board: false, bare: 2, skin: SKIN[R() * 5 | 0], hair: HAIR[R() * 6 | 0], me, staff: !o.pose, ...o, c: [o.top ?? dressUp[R() * 8 | 0], [0x22262b, 0x2b3a50, 0x54606a, 0x4a3a28][R() * 4 | 0], 0] }); };
      who(.95, 0, r.bar.w - .85, 0, { bare: 3, top: 0xe8e4da }); if (r.kind !== 'hut') who(-r.bar.l + 1, 0, r.bar.w - .9, .5, { bare: 3, top: 0xe8e4da });
      const busy = { cafe: .5, hut: .75, lodge: .34 }[r.kind]; for (const [u, w] of r.tables) for (const e of [-1, 1]) for (const q of [-1, 1]) if (R() < busy) who(u + q * .42, .49, w + e * .74, e > 0 ? Math.PI : 0, { pose: 8 });
      this.list.push({ r, parts, door });
    }
    this.mat = mat; this.pane = pane; this.faces = new Faces(scene); this.m = new THREE.Matrix4(); this.o = new THREE.Matrix4();
  }
  begin(cam) { this.cam = cam; this.faces.begin(); }
  blaze(flame = this.flame) { this.flame = flame; const fl = new THREE.Group(); for (const [q, a, s] of [[0, 0, 1], [-.16, .5, .72], [.17, -.5, .8]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(.52 * s, .66 * s), flame); f.position.set(q, .33 * s, 0); f.rotation.y = a; f.renderOrder = 21; fl.add(f); } return fl; }
  // Put a head on somebody whose body has just been drawn with matrix M
  crown(p, M, t) { const sit = p.pose === 8, turn = Math.sin(t * .31 + p.x * 5) * .42 + Math.sin(t * .83 + p.z * 3) * .14, f = p.face ??= somebody(p.me, p.skin, p.hair, p.staff); this.o.makeRotationFromEuler(E.set(.05 * Math.sin(t * .57 + p.z * 7) + (sit ? .06 : .02), turn, .05 * Math.sin(t * .41 + p.x * 9), 'YXZ')).setPosition(0, sit ? .79 : 1.555, sit ? -.045 : .055); this.m.multiplyMatrices(M, this.o); const e = this.m.elements; this.faces.put(this.m, f, Math.hypot(e[12] - this.cam.x, e[13] - this.cam.y, e[14] - this.cam.z)); }
  end() { this.faces.end(); }
  update(dt, cam, r) {
    let best = null, bd = 90; for (const { r: s, parts, door } of this.list) { const d = Math.hypot(s.x - cam.position.x, s.z - cam.position.z); if (d < bd) { bd = d; best = s; } for (const p of parts) p.visible = d < 62; if (d > 90) continue;
      // Opens as you walk up to it from either side
      const [u, w] = indoors(s, r.x, r.z), [cu, cw] = indoors(s, cam.position.x, cam.position.z), want = r.walk && (Math.abs(u) < 1.6 && Math.abs(w - s.hd) < (s.kind === 'home' ? 1.35 : 2.3) || Math.abs(u) < 2.5 && Math.abs(cu) < 1.6 && Math.abs(cw - s.hd) < 2) ? 1 : 0; s.swing += (want - s.swing) * (1 - Math.exp(-dt * (want ? 5 : 2.4))); door.rotation.y = s.rot + s.swing * (s.kind === 'home' ? -1.72 : 1.72); }
    const U = shared; if (best) { const s = best; U.uRoom.value.set(s.x, s.z, Math.cos(s.rot), Math.sin(s.rot)); U.uRoomS.value.set(s.hw - .14, s.hd - .14, s.y - .10, s.y + CEIL + .1); U.uRoomL.value.set(s.us.length - 1, s.ws[0], s.ws.length - 1, s.bar.w); U.uRoomF.value.set(s.fire.cold ? -60 : s.fire.u - .3, s.fire.w, s.bar.l, 0); } else U.uRoomS.value.x = 0;
  }
}
