// Photo mode: the mountain holds still while you move the camera round the rider, and what you see can be kept as a picture
import * as THREE from 'three';
import { TOUCH } from './device.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (r, dt) => 1 - Math.exp(-dt * r), LENS = 44, NEAR = 1.5, FAR = 32, MOST = TOUCH ? 3.6e6 : 8.3e6, SLOW = 2.1e6, WIDEST = 4096;
export class Photo {
  // `open` pulls a wanted distance in to where nothing is in the way, and `floor` is the lowest the camera may sit at a spot
  constructor(canvas, open, floor) { Object.assign(this, { open, floor, on: false, yaw: 0, tilt: 0, far: 5, at: { yaw: 0, tilt: 0, far: 5 }, q: new THREE.Quaternion(), p: new THREE.Vector3(), t: 1, fov: LENS, pad: { x: 0, y: 0, z: 0 }, touches: new Map() });
    const T = this.touches, gap = () => { const [a, b] = [...T.values()]; return Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); };
    canvas.addEventListener('pointerdown', e => { if (!this.on || T.size > 1) return; T.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { canvas.setPointerCapture(e.pointerId); } catch {} });
    canvas.addEventListener('pointermove', e => { const l = T.get(e.pointerId); if (!this.on || !l) return; const was = T.size > 1 && gap(), dx = e.clientX - l.x, dy = e.clientY - l.y; l.x = e.clientX; l.y = e.clientY; if (was) this.zoom(was / gap()); else this.turn(-dx * .006, dy * .005); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, e => T.delete(e.pointerId));
    canvas.addEventListener('wheel', e => { if (!this.on) return; e.preventDefault(); this.zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * .0012)); }, { passive: false });
  }
  turn(a, b) { this.yaw += a; this.tilt = clamp(this.tilt + b, -.5, 1.45); }
  zoom(k) { this.far = clamp(this.far * k, NEAR, FAR); }
  // Starts from the view you had, then settles on the rider
  start(cam, o) { const x = cam.position.x - o.x, y = cam.position.y - o.y, z = cam.position.z - o.z; this.yaw = Math.atan2(x, z); this.tilt = clamp(Math.atan2(y, Math.hypot(x, z)), -.5, 1.45); this.far = clamp(Math.hypot(x, y, z), NEAR, FAR); this.at = { yaw: this.yaw, tilt: this.tilt, far: this.far }; this.q.copy(cam.quaternion); this.p.copy(cam.position); this.fov = cam.fov; this.t = 0; this.pad.x = this.pad.y = this.pad.z = 0; this.on = true; }
  stop() { this.on = false; this.touches.clear(); }
  update(dt, cam, o, keys) {
    this.turn(((keys.r ? 1 : 0) - (keys.l ? 1 : 0) + this.pad.x) * dt * 1.5, ((keys.u ? 1 : 0) - (keys.d ? 1 : 0) - this.pad.y) * dt); this.zoom(Math.exp(((keys.out ? 1 : 0) - (keys.in ? 1 : 0) + this.pad.z) * dt * 1.4));
    const A = this.at, k = ease(14, dt); for (const n of ['yaw', 'tilt', 'far']) A[n] += (this[n] - A[n]) * k; this.t = Math.min(1, this.t + dt / .45);
    const c = Math.cos(A.tilt), dx = Math.sin(A.yaw) * c, dy = Math.sin(A.tilt), dz = Math.cos(A.yaw) * c, d = this.open(o, dx, dy, dz, A.far), x = o.x + dx * d, z = o.z + dz * d, s = this.t * this.t * (3 - 2 * this.t);
    cam.up.set(0, 1, 0); cam.position.set(x, Math.max(o.y + dy * d, this.floor(x, z)), z); cam.lookAt(o.x, o.y, o.z);
    if (s < 1) { cam.quaternion.slerp(this.q, 1 - s); cam.position.lerp(this.p, 1 - s); }
    const lens = cam.aspect < .9 ? 2 * Math.atan(Math.tan(LENS * Math.PI / 360) * Math.min(1.35, .9 / cam.aspect)) * 180 / Math.PI : LENS; cam.fov = this.fov + (lens - this.fov) * s; cam.updateProjectionMatrix();
  }
  // How many pixels to draw for each one on screen, so the picture is sharp enough to keep. Without a graphics card a big one can take a minute
  static dense(w, h, most, slow) { return Math.min(Math.sqrt((slow ? SLOW : MOST) / (w * h)), WIDEST / Math.max(w, h), most / Math.max(w, h)); }
}
