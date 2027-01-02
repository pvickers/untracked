// A balance board, pretended: readings with noise, odd mountings and lost connections, through calibration and the real physics
import { World, NX, NZ, CELL } from '../src/js/mountain.js';
import { makeRider, step, TUNE } from '../src/js/physics.js';
import { Board, Setup, mix, sound, FEET } from '../src/js/board.js';
import { BoardPad, isBoard } from '../src/js/boardpad.js';
let bad = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
const world = (() => { const H = new Float32Array(NX * NZ), s = new Uint8Array(NX * NZ * 4); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i; H[k] = 2000 - .3 * j * CELL; s[k * 4] = 255; } return new World(H, s); })();
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
// A pretend board: how it's mounted, its units, where its middle reads, and how many readings a second
function fake({ rot = 0, unit = 1, off = [0, 0], noise = .3, hz = 50, streams = true, side = 20, end = 10 } = {}) {
  const c = Math.cos(rot), s = Math.sin(rot), f = { name: 'pretend', span: 20 * unit, streams, lean: 0, tip: 0, turn: 0, side, end, hz, ok: true,
    raw() { const a = f.lean * side + rnd() * noise, b = f.tip * end + rnd() * noise; return { x: (a * c - b * s) * unit + off[0], y: (a * s + b * c) * unit + off[1], turn: f.turn }; },
    async start(feed, lost) { f.feed = feed; f.lost = lost; if (f.ok && streams) feed(f.raw()); return f.ok; }, stop() { f.stopped = true; } }; return f;
}
const ASK = { still: [0, 0], right: [1, 0], left: [-1, 0], front: [0, 1], back: [0, -1] };
function calibrate(f, { skip = false, sloppy = 0 } = {}) { const q = new Setup(f.span, f.name); let t = 0; while (!q.done && t < 30) { if (skip && q.step === 'front') { q.skip(); break; } const [l, p] = ASK[q.step]; f.lean += (l - f.lean) * .08 + 0; f.tip += (p + sloppy * l - f.tip) * .08; q.feed(f.raw(), 1 / 60); t += 1 / 60; } f.lean = f.tip = 0; return { q, t }; }
let clock = 0; const mk = async (f, set) => { const b = new Board(() => clock); b.use(f); b.setup = set; await b.start(); return b; };
// Ride a slope on it. `plan(t, r)` moves the board; keys are what the keyboard says
function ride(b, f, T, plan, { keys = () => ({}), v = 14, each } = {}) {
  const r = makeRider(0, 10, world); r.vz = v; r.vy = -v * .3; const log = []; let next = 0;
  for (let n = 0; n < T * 60; n++) { const t = n / 60; clock += 1000 / 60; plan(t, r); if (!f.cut && t >= next) { f.feed(f.raw()); next = t + 1 / f.hz; }
    const k = { steer: 0, tuck: 0, brake: 0, jump: false, flip: 0, tip: 0, ...keys(t) }, d = b.read(r, 1 / 60), i = d ? mix(k, d) : k; for (let s = 0; s < 2; s++) step(r, i, world, 1 / 120); each?.(t, r, i, d); log.push({ t, x: r.x, z: r.z, h: r.heading, edge: r.edge, v: r.speed, alt: r.alt, falls: r.falls, steer: i.steer, d: !!d, i }); } return log; }

// Calibration works out which way round the board is, and what its numbers mean
for (const [nm, o] of [['plain', {}], ['turned a quarter', { rot: Math.PI / 2 }], ['back to front', { rot: Math.PI }], ['crooked, odd units, off centre', { rot: .5, unit: 40, off: [900, -300] }], ['tiny units', { unit: .01, off: [.3, .1] }]]) {
  const f = fake(o), { q, t } = calibrate(f, { sloppy: .15 }), b = new Board(() => 0); b.setup = q.result; const at = (l, p) => { f.lean = l; f.tip = p; return b.place(f.raw()); };
  const R = at(1, 0), L = at(-1, 0), F = at(0, 1), B = at(0, -1), M = at(0, 0); ok(q.done && R.lean > 22 && L.lean < -22 && F.tip > 9 && B.tip < -9 && Math.abs(M.lean) < 2 && Math.abs(M.tip) < 2 && Math.abs(F.lean) < 5, `calibrates ${nm} in ${t.toFixed(1)} s: right ${R.lean.toFixed(0)}, left ${L.lean.toFixed(0)}, front ${F.tip.toFixed(0)}, back ${B.tip.toFixed(0)}`);
}
{ const q = new Setup(20, 'x'); for (let i = 0; i < 300; i++) q.feed({ x: Math.sin(i / 10) * 15, y: 0 }, 1 / 60); ok(q.step === 'still', 'waits for you to stand still');
  for (let i = 0; i < 100; i++) q.feed({ x: 1, y: 1 }, 1 / 60); ok(q.step === 'right', 'then asks for the right'); for (let i = 0; i < 300; i++) q.feed({ x: 3, y: 1 }, 1 / 60); ok(q.step === 'right', 'a wobble isn’t a lean');
  for (let i = 0; i < 100; i++) q.feed({ x: 19, y: 1 }, 1 / 60); ok(q.step === 'left', 'a held lean is'); for (let i = 0; i < 300; i++) q.feed({ x: 19, y: 1 }, 1 / 60); ok(q.step === 'left', 'still leaning right isn’t left'); }
{ const f = fake(), { q } = calibrate(f, { skip: true }), b = new Board(() => 0); b.setup = q.result; f.tip = 1; ok(q.done && b.place(f.raw()).tip === 0, 'a board that only leans can skip front and back'); }
{ const g = calibrate(fake()).q.result; ok(sound(JSON.parse(JSON.stringify(g)), 'pretend'), 'a saved set-up comes back'); ok(!sound(g, 'another') && !sound(null, 'pretend') && !sound({ ...g, R: 0 }, 'pretend') && !sound({ ...g, zero: [null, 1] }, 'pretend') && !sound('x', 'pretend'), 'a broken one, or another board’s, doesn’t'); }

// Riding
const make = async o => { const f = fake(o), { q } = calibrate(f); return [await mk(f, q.result), f]; };
{ const [b, f] = await make(); const l = ride(b, f, 10, () => {}); ok(l.every(q => !q.steer) && Math.abs(l.at(-1).x) < .2, 'standing still, noise and all, rides straight'); }
{ const [b, f] = await make(); const l = ride(b, f, 6, () => { f.lean = .08; }); ok(l.every(q => !q.steer), 'dead zone: a slight lean does nothing'); }
{ const go = async s => { const [b, f] = await make({ rot: 1 }); return ride(b, f, 1.4, t => { f.lean = s * Math.min(1, t * 4); }); }, r = await go(1), l = await go(-1), h = await go(.5); ok(r.at(-1).h < -.3 && l.at(-1).h > .3, `leaning right carves right, left carves left: ${(r.at(-1).h * 57.3).toFixed(0)}, ${(l.at(-1).h * 57.3).toFixed(0)}`);
  const pk = q => Math.max(...q.map(p => Math.abs(p.edge))); ok(pk(r) > pk(h) * 1.3 && pk(h) > .15, `further over, more edge: half ${(pk(h) * 57.3).toFixed(0)}, full ${(pk(r) * 57.3).toFixed(0)}`); ok(pk(r) < TUNE.edgeFull * 1.15, 'never more edge than the board has'); }
for (const hz of [100, 20]) { const [b, f] = await make({ hz }); let dir = 1; const l = ride(b, f, 30, (t, r) => { if (-r.heading * dir > .8) dir = -dir; f.lean += (dir * .8 - f.lean) * .09; }); const sw = l.filter((q, i) => i && Math.sign(q.edge) !== Math.sign(l[i - 1].edge)).length; ok(sw >= 8 && !l.at(-1).falls && l.at(-1).z > 200, `linked carves at ${hz} readings a second: ${sw} in 30 s, ${l.at(-1).falls} falls`); ok(!l.some(q => q.i.jump), '   and no jump by accident'); }
{ const [b, f] = await make(); const l = ride(b, f, 3, t => { f.tip = t < 1 ? 0 : t < 1.3 ? -(t - 1) / .3 : Math.min(.3, -1 + (t - 1.3) * 12); }); ok(Math.max(...l.map(q => q.alt)) > .4, `back foot, then spring forward, jumps: ${Math.max(...l.map(q => q.alt)).toFixed(2)} m`); }
{ const [b, f] = await make(); const l = ride(b, f, 3, () => { f.tip = 1; }); ok(l.at(-1).i.tuck === 0, 'already tipped when you set off doesn’t count'); const m = ride(b, f, 3, t => { f.tip = t < .5 ? 0 : 1; }); ok(m.at(-1).i.tuck > .7, 'front foot tucks'); }
{ const [b, f] = await make(); const l = ride(b, f, 4, t => { f.turn = t > 1 && t < 1.5 ? 120 : 0; }); ok(Math.max(...l.map(q => q.i.brake)) > .9 && l.at(-1).v < l[50].v, 'a board that can feel a twist brakes with it'); }

// Losing it
for (const streams of [true, false]) { const [b, f] = await make({ streams }); const l = ride(b, f, 5, t => { f.lean = 1; if (t > 1 && !f.cut) { f.cut = true; if (!streams) f.lost(); } }); const after = l.filter(q => q.t > 1.02); let most = 0; for (let i = 1; i < l.length; i++) most = Math.max(most, Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z) - l[i].v / 60);
  ok(after.every((q, i) => !i || q.steer <= after[i - 1].steer + .03) && !l.at(-1).steer && !l.at(-1).d, `connection lost mid-turn (${streams ? 'goes quiet' : 'says so'}): the lean fades out`); ok(after.some(q => q.steer > .1 && q.steer < .8) && !after.some(q => q.i.jump) && !l.at(-1).falls && most < .05, '   no snap, no jump, no fall'); ok(b.gone > 1000 && !b.live, '   and the game is told'); }
{ const [b, f] = await make({ streams: false }); clock += 60000; ok(b.live, 'one that only speaks when it moves isn’t lost for being still'); void f; }
{ const [b, f] = await make(); const l = ride(b, f, 5, t => { f.lean = 1; f.cut = t > 1 && t < 3; }); const back = l.filter(q => q.t >= 3); ok(back[2].steer < .3 && back.at(-1).steer > .7, 'comes back gently'); }
{ const [b, f] = await make(); ride(b, f, 1, () => { f.lean = 1; }); clock += 5000; f.feed(f.raw()); ok(Math.abs(b.read(makeRider(0, 10, world), 1 / 60).steer) < .1, 'eases in again after a pause or a lift'); }
{ const [b, f] = await make(); ride(b, f, 1, () => {}); f.feed({ x: NaN, y: 0 }); f.feed({}); f.feed(null); f.feed({ x: 1e9, y: 0 }); clock += 16; const d = b.read(makeRider(0, 10, world), 1 / 60); ok(Object.values(d).every(v => typeof v !== 'number' || isFinite(v)) && Math.abs(d.steer) <= 1, 'nonsense readings are harmless'); }
{ const f = fake(); f.ok = false; const b = new Board(() => clock); b.use(f); ok(await b.start() === false && !b.on && !b.live, 'a board that won’t connect says so'); const g = fake(); g.start = async () => { throw Error('no'); }; b.use(g); ok(await b.start() === false && !b.on, 'and so does one that breaks'); }
{ const [b, f] = await make(); b.stop(); ok(f.stopped && !b.on && b.read(makeRider(0, 10, world), 1 / 60) === null, 'off is off'); f.feed(f.raw()); ok(!b.live, '   late readings don’t turn it back on'); }

// The Balance Board Controller itself: the sums its firmware does (moving averages, dead zone, twist added to the lean), 50 times a second, seen through the browser's gamepads
function esp32({ flip = 1, boot = [0, 0], stamps = true } = {}) {
  const D2 = Math.PI / 180, e = { lean: 0, tip: 0, twist: 0, sway: .5, pad: { id: 'Balance Board Controller (Vendor: 2e8a Product: 10c6)', connected: true, timestamp: 1, axes: [0, 0, 0, 0, 0, 0], buttons: [] }, here: true, radio: true }, A = [[], [], []]; let angle = 0, due = 0;
  const avg = (k, v, n) => { A[k].push(v); if (A[k].length > n) A[k].shift(); return Math.trunc(A[k].reduce((a, b) => a + b, 0) / n); }, map = (d, dead, max) => Math.abs(d) <= dead ? 0 : Math.sign(d) * Math.min(32767, Math.trunc((Math.abs(d) - dead) * 32767 / (max - dead)));
  const g = a => Math.sin(a * D2) * 16384; let wob = 0;
  e.tick = () => { wob += (rnd() * 2 * e.sway - wob) * .2; const ax = avg(0, g(e.lean + wob) - g(boot[0]) + rnd() * 200, 8), ay = avg(1, g(e.tip + wob * .4) - g(boot[1]) + rnd() * 200, 8), gz = avg(2, e.twist * 65.5 + rnd() * 40, 16); if (Math.abs(gz) > 100) angle = Math.max(-2000, Math.min(2000, angle + gz * .02)); else angle *= .95;
    if (!e.radio) return; const x = Math.max(-32767, Math.min(32767, map(ax, 150, 6000) + map(Math.trunc(angle), 20, 2000))), y = map(ay, 150, 6000) * flip, nx = [x / 32767, y / 32767, 0, 0, 0, 0]; if (stamps || nx[0] !== e.pad.axes[0] || nx[1] !== e.pad.axes[1]) e.pad = { ...e.pad, timestamp: clock, axes: nx }; };
  e.run = () => { while (clock >= due) { e.tick(); due = Math.max(due + 20, clock - 40); } }; e.list = () => [null, e.here ? e.pad : null]; return e;
}
async function stand(e, known = null) { const src = new BoardPad(e.list, () => clock), b = new Board(() => clock); b.use(src); for (let i = 0; i < 20; i++) { clock += 16; e.run(); } const on = await b.start(), q = new Setup(src.span, src.name, known); let t = 0;
  while (on && !q.done && t < 40) { const [l, p] = ASK[q.step]; e.lean += (l * 20 - e.lean) * .06; e.tip += (p * 11 - e.tip) * .06; clock += 1000 / 60; t += 1 / 60; e.run(); b.poll(); q.feed(b.raw, 1 / 60); } b.setup = q.result; for (let i = 0; i < 90; i++) { e.lean *= .9; e.tip *= .9; clock += 1000 / 60; e.run(); b.poll(); } return { b, q, t, on }; }
const go = (b, e, T, plan, o = {}) => ride(b, { cut: true }, T, (t, r) => { plan(t, r); e.run(); b.poll(); }, o);
for (const o of [{}, { flip: -1 }, { boot: [4, -3] }, { stamps: false }]) { const e = esp32(o), { b, q, t } = await stand(e); let dir = 1; const l = go(b, e, 30, (t, r) => { if (-r.heading * dir > .8) dir = -dir; e.lean += (dir * 15 - e.lean) * .09; }), sw = l.filter((p, i) => i && Math.sign(p.edge) !== Math.sign(l[i - 1].edge)).length;
  ok(q.done && sw >= 8 && !l.at(-1).falls && l.at(-1).z > 200 && l.every(p => p.d) && !l.some(p => p.i.jump), `the real board's sums ${JSON.stringify(o)}: set up in ${t.toFixed(1)} s, ${sw} carves in 30 s, no falls or stray jumps`); }
{ const e = esp32({ boot: [3, 2] }), { b } = await stand(e), still = go(b, e, 10, () => {}); ok(still.every(p => !p.steer && !p.i.tuck && !p.i.jump), 'standing and swaying on it rides straight');
  const r = go(b, e, 1.5, () => { e.lean += (20 - e.lean) * .15; }); ok(r.at(-1).h < -.3, 'leaning right goes right'); e.lean = 0;
  const j = go(b, e, 3, t => { e.tip = t < 1 ? 0 : t < 1.4 ? -11 * Math.min(1, (t - 1) / .25) : Math.min(3, -11 + (t - 1.4) * 110); }); ok(Math.max(...j.map(p => p.alt)) > .3, `it can jump, after its smoothing: ${Math.max(...j.map(p => p.alt)).toFixed(2)} m`); }
{ const e = esp32(), { b } = await stand(e), l = go(b, e, 2, t => { e.twist = t > .5 ? 60 : 0; }); ok(l.at(-1).h < -.1 && !l.some(p => p.i.brake), 'twisting it turns, as its firmware intends, and never brakes'); }
{ const a = esp32(), { b: one } = await stand(a), e = esp32({ boot: [6, -4] }), { b, t } = await stand(e, JSON.parse(JSON.stringify(one.setup))); ok(t < 3, `switched on crooked another day, only the middle is asked for: ${t.toFixed(1)} s`); ok(go(b, e, 4, () => {}).every(p => !p.steer), '   and it rides straight'); }
for (const stamps of [true, false]) { const e = esp32({ stamps }), { b } = await stand(e), l = go(b, e, 3, t => { e.lean += (15 - e.lean) * .15; if (t > 1) e.radio = false; }), end = l.filter(p => p.t > 1); ok(!l.at(-1).d && !l.at(-1).steer && end.find(p => p.steer < .05).t < 2.1 && !l.at(-1).falls, `radio drops in a turn, Windows says nothing (${stamps ? '' : 'no '}time stamps): lets go by ${end.find(p => p.steer < .05).t.toFixed(1)} s`); }
{ const e = esp32({ stamps: false }), { b } = await stand(e), l = go(b, e, 3, () => { e.lean = 40; e.sway = 0; }); ok(l.at(-1).steer > .95, 'held right over, it isn’t taken for lost'); e.here = false; go(b, e, 1, () => {}); ok(!b.live && b.gone > 500, 'switched off, it is'); ok(await b.start() === false, '   and it can’t be started'); e.here = true; ok(await b.start(), '   until it’s back'); }
ok(isBoard({ id: '2e8a-10c6-Balance Board Controller' }) && isBoard({ id: 'Unknown Gamepad (Vendor: 2e8a Product: 10c6)' }) && !isBoard({ id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)' }) && !isBoard(null), 'knows the board from other gamepads');

// Keys still work, on their own and over the board
const D = (o = {}) => ({ direct: true, steer: .6, tuck: 0, brake: 0, twist: 0, cut: 0, back: 0, jump: false, flip: 0, tip: 0, nod: false, ...o }), K = (o = {}) => ({ steer: 0, tuck: 0, brake: 0, jump: false, run: false, look: false, grab: false, flip: 0, tip: 0, ...o });
{ let m = mix(K({ steer: -1 }), D()); ok(m.steer === -1 && !m.direct && !m.twist, '← → win over the board'); m = mix(K({ brake: 1 }), D()); ok(m.brake === 1 && m.steer === .6 && m.direct, '↓ slows you while you lean'); m = mix(K({ jump: true }), D({ calm: true, snap: .4 })); ok(m.jump && !m.calm && m.snap === undefined, 'Space jumps its own way'); m = mix(K({ grab: true, look: true, flip: 1, tip: 1 }), D()); ok(m.grab && m.look && m.flip === 1 && m.tip === 1, 'grabs, flips and looking back stay on the keys');
  m = mix(K({ steer: .5, held: true }), D()); ok(m.steer === .5 && !m.direct, 'so does a thumb on the stick'); }
{ const [b, f] = await make(); const l = ride(b, f, 3, () => { f.lean = 1; }, { keys: t => t > 1 ? { steer: -1 } : {} }); ok(l.at(-1).edge < 0 === (l[50].edge > 0), 'and they steer the rider'); }
ok(FEET.rest > 1, 'feet have a dead zone');
console.log(bad ? `FAIL ${bad} board checks` : 'board ok'); process.exit(bad ? 1 : 0);
