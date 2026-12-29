// Where the ski patrol have their posts: beside the run, a sign and a rescue sled ready to go
import { PISTES, halfW } from './mountain.js';
let P; const all = () => P ??= [[0, 96, 1], [0, 1130, 1], [0, 2296, 1], [0, 4052, 1]].map(([run, z, e]) => { const sl = (PISTES[run](z + 4) - PISTES[run](z - 4)) / 8; return { x: PISTES[run](z) + e * (halfW(z) + 2.2) * Math.hypot(1, sl), z, e, yaw: Math.PI - e * .45 }; });
export const POSTS = { find: f => all().find(f), some: f => all().some(f), [Symbol.iterator]: () => all()[Symbol.iterator]() };
export const postSolids = add => { for (const p of all()) { const c = Math.cos(p.yaw), n = Math.sin(p.yaw); for (const e of [-.78, .78]) add(p.x + c * e, p.z - n * e, .12); for (const o of [-.6, 0, .6]) add(p.x + c * 1.9 * p.e - n * (.3 - o), p.z - n * 1.9 * p.e - c * (.3 - o), .3); } };
