// Night on the mountain: floodlit parks, a torchlit run, lit windows and headlamps.
// Everything fixed is added up once into one map of lamplight on the snow (red: flame, green: electric), so a hundred lamps cost the same as one.
import * as THREE from 'three';
import { propMaterial, material, shared } from './scene.js';
import { X0, Z0, CELL, NX, NZ, clamp } from './mountain.js';
import { DEN } from './den.js';
import { SQUARE, strings, bulbs } from './village.js';
import { masts, torches } from './layout.js';
import { Kit, kitMat } from './resort.js';
const METAL = 6, LAMP = 11, WOOD = 1, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Night {
  constructor(scene, world) {
    this.w = world; const q = {}, gy = (x, z) => world.sample(x, z, q).h, M = this.masts = masts(), T = this.torches = torches().map(t => ({ ...t, y: gy(t.x, t.z) }));
    const stations = world.lifts.flatMap(l => l.nodes.filter(n => n.st).map(n => ({ x: n.x, z: n.z, y: n.g, h: n.h, r: 40, k: .5 })));
    // The map. Squared in the shader, so faint light keeps its detail in eight bits
    const F = new Float32Array(NX * NZ * 2), splat = (x, z, r, c, f) => { for (let j = Math.max(0, Math.ceil((z - r - Z0) / CELL)); j <= Math.min(NZ - 1, (z + r - Z0) / CELL); j++) for (let i = Math.max(0, Math.ceil((x - r - X0) / CELL)); i <= Math.min(NX - 1, (x + r - X0) / CELL); i++) { const d = Math.hypot(X0 + i * CELL - x, Z0 + j * CELL - z); if (d < r) F[(j * NX + i) * 2 + c] += f(d) * (1 - (d / r) ** 2) ** 2; } };
    for (const m of M) { const a = m.park ? 15 : 3, x = m.x + Math.sin(m.face) * a, z = m.z + Math.cos(m.face) * a; splat(x, z, m.r, m.lane ? 0 : 1, d => 1.15 * m.k / (1 + (d / (m.park ? 30 : 12)) ** 2)); }
    for (const s of stations) splat(s.x, s.z, s.r, 1, d => s.k / (1 + (d / 12) ** 2)); for (const t of T) splat(t.x, t.z, 27, 0, d => 1.05 / (1 + (d / 4.6) ** 2)); splat(SQUARE.x, SQUARE.z, 24, 0, d => .9 / (1 + (d / 5) ** 2)); for (const L of strings()) for (let i = 0; i <= 4; i++) splat(L[0][0] + (L[1][0] - L[0][0]) * i / 4, L[0][1] + (L[1][1] - L[0][1]) * i / 4, 13, 0, d => .10 / (1 + (d / 6) ** 2)); splat(DEN.x + 4, DEN.z, 17, 0, d => .55 / (1 + (d / 4) ** 2));
    const D = new Uint8Array(NX * NZ * 2); for (let i = 0; i < D.length; i++) D[i] = Math.min(255, Math.sqrt(F[i] / 2) * 255);
    const t = new THREE.DataTexture(D, NX, NZ, THREE.RGFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; shared.uLamp.value = t;
    // Masts stand there all day
    const k = new Kit(), spots = []; for (const m of M) { const y = m.y = gy(m.x, m.z); k.at(m.x, y, m.z, m.face); if (m.park) { k.tube([0, -.8, 0], [0, m.h, 0], .17, .09, 0x7b858b, METAL, 10).tube([0, -.4, 0], [0, 1.5, 0], .27, .27, 0xe0862a, 0, 12).box(0, m.h, .05, 2.5, .10, .10, 0x59626a, METAL); for (const x of [-.95, -.32, .32, .95]) k.box(x, m.h + .12, .22, .50, .40, .20, 0x3a4147, METAL, 0, .62).box(x, m.h + .055, .315, .43, .33, .03, 0xfff3dc, LAMP, 0, .62); }
      else if (m.lane) k.tube([0, -.5, 0], [0, m.h - .55, 0], .055, .040, 0x23282c, METAL, 10).tube([0, -.1, 0], [0, .45, 0], .10, .075, 0x23282c, METAL, 10).tube([0, m.h - .55, 0], [0, m.h - .50, 0], .06, .13, 0x23282c, METAL, 10).tube([0, m.h - .49, 0], [0, m.h - .17, 0], .095, .135, 0xffd59a, LAMP, 10).tube([0, m.h - .17, 0], [0, m.h - .02, 0], .20, .05, 0x23282c, METAL, 10).tube([0, m.h - .10, 0], [0, m.h + .06, 0], .19, .06, 0xffffff, 2, 10);
      else k.tube([0, -.5, 0], [0, m.h, 0], .07, .05, 0x3a4147, METAL, 8).box(0, m.h, .16, .28, .16, .42, 0x3a4147, METAL).box(0, m.h - .09, .16, .22, .03, .34, 0xffd9a0, LAMP);
      if (m.lane) spots.push([m.x, y + m.h - .32, m.z, [1, .74, .42, .95], 0]); else spots.push([m.x + Math.sin(m.face) * .4, y + m.h + .05, m.z + Math.cos(m.face) * .4, m.park ? [1, .96, .86, 2.6] : [1, .78, .48, 1.3], 0]); }
    const mesh = new THREE.Mesh(k.geo(), kitMat()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
    for (const s of stations) spots.push([s.x, s.y + s.h - .2, s.z, [1, .9, .7, 1.6], 0]);
    for (const L of bulbs(world)) for (const p of L) spots.push([p[0], p[1] - .11, p[2], [1, .70, .34, .30], 0]);
    // Torches are put out for the evening
    this.group = new THREE.Group(); scene.add(this.group); const tk = new Kit().at(0, 0, 0); tk.tube([0, -.5, 0], [0, 1.25, 0], .022, .026, 0x6b4a2a, WOOD, 6).tube([0, 1.2, 0], [0, 1.46, 0], .045, .075, 0x2b2420, 0, 8);
    const tm = new THREE.InstancedMesh(tk.geo(), kitMat(), T.length), X = new THREE.Matrix4(); T.forEach((t, i) => tm.setMatrixAt(i, X.makeRotationZ(Math.sin(i * 7.3) * .06).setPosition(t.x, t.y, t.z))); tm.frustumCulled = false; tm.visible = false; this.sticks = tm; scene.add(tm);
    for (const t of T) spots.push([t.x, t.y + 1.66, t.z, [1, .50, .16, .62], 1]);
    // What you see of each light: a glow that never quite vanishes with distance, or a flame
    const glow = (list, dyn) => { const g = new THREE.BufferGeometry(), n = list.length || dyn, P = new Float32Array(n * 3), C = new Float32Array(n * 4), K = new Float32Array(n); list.forEach((s, i) => { P.set(s.slice(0, 3), i * 3); C.set(s[3], i * 4); K[i] = s[4]; }); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4)); g.setAttribute('aK', new THREE.BufferAttribute(K, 1)); if (dyn) g.setDrawRange(0, 0);
      const p = new THREE.Points(g, material({ lit: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: this.px }, vert: `attribute vec4 aC; attribute float aK; uniform float uPx; varying vec4 vG; varying vec3 vW; varying float vK,vS; void main(){ vec4 q=modelMatrix*vec4(position,1.); vW=q.xyz; vec4 v=viewMatrix*q; float d=max(-v.z,.1),s=uPx*aC.a/d; vK=aK; vS=fract(position.x*.37+position.z*.71); vG=vec4(aC.rgb,min(1.,s/3.)); gl_PointSize=clamp(s,3.,420.); gl_Position=projectionMatrix*v; }`,
        frag: `varying vec4 vG; varying vec3 vW; varying float vK,vS; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q),a; vec3 c=vG.rgb; if(vK>.5){ float t=uTime*5.+vS*90.; vec2 f=q+vec2((vn(vec2(q.y*2.+t,vS*9.))-.5)*.35*(1.-q.y),0.); float y=(1.-f.y)*.5,w=.30*smoothstep(.02,.35,y)*pow(max(1.-y,0.),.7)+.02; float b=smoothstep(w,w*.25,abs(f.x))*smoothstep(.98,.7,y+.25*vn(vec2(t*1.4,3.))); a=b*.95+.13*exp(-r*r*4.)*(1.-r); c=mix(vec3(1.,.27,.04),vec3(1.,.66,.22),b*b*(1.-y)); } else a=exp(-r*r*9.)*.55+exp(-r*r*90.)*2.2; a*=smoothstep(1.,.75,r)*vG.a*uNight; if(a<.004) discard; float d=distance(cameraPosition,vW); gl_FragColor=vec4(c*a*1.5*exp(-d*uFog*.8),1.);\n//END\n}` })); p.frustumCulled = false; p.renderOrder = 30; return p; };
    this.px = { value: 500 }; this.fixed = glow(spots, 0); this.fixed.material.uniforms.uPx = this.px; this.group.add(this.fixed); this.moving = glow([], 80); this.moving.material.uniforms.uPx = this.px; this.group.add(this.moving); this.group.visible = false; this.aim = V(0, -.2, 1);
  }
  // How dark it is, 0 to 1. The torches stand there unlit through a moving day, so nobody sees them appear
  set(dark, stay = false) { this.group.visible = dark > .01; this.sticks.visible = stay || dark > .01; shared.uNight.value = dark; }
  // Lamps that move: your own beam on the snow, and everyone else's as a point of light
  update(dt, P, player, crew, folk, cam, bright = 1, heli, bus) {
    if (!this.group.visible) return; const s = player.sled, up = player.lift?.phase === 'chair', yaw = player.heading, slope = clamp((player.vy || 0) / Math.max(6, player.speed), -.8, .3), K = 1 - Math.exp(-dt * 7); this.aim.x += (Math.sin(yaw) - this.aim.x) * K; this.aim.z += (Math.cos(yaw) - this.aim.z) * K; this.aim.y += (-.17 + (player.air ? this.slope || 0 : slope) - this.aim.y) * K; if (!player.air) this.slope = slope; const a = this.aim.clone().normalize();
    const f = s ? (s.K.cat ? 3.4 : 1.2) : .12; shared.uHead.value.set(P.x + Math.sin(yaw) * f, P.y + (s ? (s.K.cat ? 2.9 : .95) : 1.72), P.z + Math.cos(yaw) * f, up ? .25 : s ? (s.K.cat ? 1.5 : 1.1) : .42 * bright); shared.uHeadD.value.set(a.x, a.y, a.z, s ? 1 : bright > 1 ? .75 : .5); if (player.lift?.heli && player.lift.phase === 'seat' && heli?.shown) { const h = heli.shown, n = Math.sin(h.yaw), c = Math.cos(h.yaw); shared.uHead.value.set(h.x + n * 1.7, h.y + .4, h.z + c * 1.7, 2.6 * (heli.beam || 0)); shared.uHeadD.value.set(n * .74, -.67, c * .74, 1); } if (player.lift?.phase === 'ride' && bus) { const h = bus.now, n = Math.sin(h.yaw), c = Math.cos(h.yaw); shared.uHead.value.set(h.x + n * 3.9, h.y + 1.3, h.z + c * 3.9, 1.7); shared.uHeadD.value.set(n * .985, -.17, c * .985, 1); }   // the landing light, and the bus's headlamps
    const g = this.moving.geometry, p = g.attributes.position, c = g.attributes.aC; let n = 0; const add = (x, y, z, h, size, r = 1, gr = .95, b = .82) => { if (n >= 80) return; const tx = cam.position.x - x, tz = cam.position.z - z, d = Math.hypot(tx, tz) || 1, face = (Math.sin(h) * tx + Math.cos(h) * tz) / d, k = clamp(face * 1.4 + .25, 0, 1); if (k <= 0 && d > 60) return; p.setXYZ(n, x + Math.sin(h) * .14, y, z + Math.cos(h) * .14); c.setXYZW(n++, r * k, gr * k, b * k, size); };
    for (const r of crew) add(r.x, r.y + 1.74 - .3 * (r.crouch || 0), r.z, r.heading, .8); for (const q of folk) add(q.x, (q.y ?? this.w.sample(q.x, q.z, this.q ??= {}).h) + 1.62 * (q.size || 1), q.z, q.heading, .7);
    // Crew also carry a small red light behind, so you can follow them down
    for (const r of crew) { const h = r.heading + Math.PI, tx = cam.position.x - r.x, tz = cam.position.z - r.z; if (Math.sin(h) * tx + Math.cos(h) * tz > 0) add(r.x + Math.sin(h) * .2, r.y + 1.35, r.z + Math.cos(h) * .2, h, .42, 1, .10, .05); }
    g.setDrawRange(0, n); p.needsUpdate = c.needsUpdate = true;
  }
}
