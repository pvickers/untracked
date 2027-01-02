// Simple ride: the summary, your own progress left alone, and whole runs with nothing but feet
import { buildMountain, PISTES, TOP_Z, END_Z } from '../src/js/mountain.js';
import { makeRider, step, wrap } from '../src/js/physics.js';
import { Board, Setup, mix } from '../src/js/board.js';
import { Goals } from '../src/js/goals.js';
import { Tally, Stuck, wax } from '../src/js/simple.js';
let bad = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
const H = 1 / 120, R = (o = {}) => ({ x: 0, z: TOP_Z + 50, speed: 10, air: false, fall: 0, falls: 0, airTime: 0, brake: 0, ...o });

// The summary
{ const t = new Tally(); t.start(); const r = R({ z: TOP_Z }); for (let i = 0; i < 120; i++) t.step(r, 0, H); ok(t.time === 0, 'the clock waits for the start gate'); r.z = TOP_Z + 50; for (let i = 0; i < 240; i++) t.step(r, 0, H); ok(Math.abs(t.time - 2) < .02, 'then runs'); r.z = END_Z + 5; for (let i = 0; i < 240; i++) t.step(r, 0, H); ok(Math.abs(t.time - 2) < .02, '   and stops in the valley'); }
{ const t = new Tally(); t.start(); const r = R(); t.step(r, 1, H); t.step(r, 2, H); t.step(r, 3, H); ok(t.carves === 3, 'counts linked carves'); t.step(r, 0, H); t.step(r, 1, H); ok(t.carves === 3, '   and keeps the best streak'); t.step({ ...r, fall: 1, falls: 1 }, 1, H); for (let n = 2; n < 5; n++) t.step({ ...r, falls: 1 }, n, H); ok(t.carves === 3 && t.falls === 1, '   which a fall ends'); }
{ const t = new Tally(); t.start(); const jump = (len, fall) => { t.step(R(), 0, H); t.step(R({ air: true, airTime: .1 }), 0, H); t.step(R({ air: true, airTime: .9, x: len }), 0, H); t.step(R({ x: len, fall }), 0, H); }; jump(12, 0); jump(40, 1); jump(7, 0); ok(Math.abs(t.jump - 12) < .01, 'longest jump, not counting one you fell on'); const b = new Tally(); b.start(); b.step(R(), 0, H); b.step(R({ air: true, airTime: .1 }), 0, H); b.step(R({ x: 3 }), 0, H); ok(!b.jump, '   nor a bump'); }
{ const t = new Tally(); t.start(); t.step(R({ speed: 20 }), 0, H); t.step(R({ speed: 30, fall: 1 }), 0, H); ok(t.top === 20, 'top speed is on your feet'); const l = t.lines(); ok(l.length === 5 && l.every(([a, b]) => a && b) && !/NaN|undefined|[$]/.test(l.join()), 'five lines: ' + l.map(q => q.join(' ')).join(', ')); t.start(); ok(!t.top && !t.time, 'a new run starts from nothing'); }

// Stopped for good, or only having a rest
{ const s = new Stuck(), run = (r, T) => { let n = 0; for (let i = 0; i < T * 120; i++) if (s.step(r, H)) n++; return n; }; ok(!run(R({ speed: 0 }), 5) && run(R({ speed: 0 }), 5) === 1, 'stopped against something, help comes once'); s.t = 0; ok(!run(R({ speed: 0, brake: 1 }), 30), 'holding yourself still isn’t stuck'); ok(!run(R({ speed: 0, fall: 1 }), 30) && !run(R({ speed: 6 }), 30) && !run(R({ speed: 0, z: END_Z + 1 }), 30), 'nor is lying in the snow, riding, or the valley floor'); }

// Your own progress
{ let saved = null, writes = 0; const g = new Goals(() => saved, v => { saved = v; writes++; }); g.win('180'); g.earn(500, 'x'); g.home = ['fire']; g.store(); const before = saved, n0 = writes, money = g.money; g.aside(); const n1 = writes; ok(!g.money && !g.done.size, 'a simple ride starts with a blank sheet');
  g.win('360'); g.earn(900, 'y'); g.hear('spin', 1, 360); g.find({ id: 'zzz', name: 'z' }); g.start(); g.store(); g.aside(); ok(writes === n1 && saved === before, 'and never writes to your save'); g.back(); ok(g.money === money && g.done.has('180') && !g.done.has('360') && g.home[0] === 'fire' && !g.secrets.has('zzz') && !g.won.some(q => q.text === 'y'), 'your own comes back as it was'); g.back(); g.earn(1, 'z'); ok(writes > n0 && JSON.parse(saved).money === money + 1, 'and saves again'); }

// Fast wax: quicker, but still a snowboard
{ const a = { drag: .88, glide: .85, pop: .9 }, q = wax(a); ok(a.drag === .88 && q.pop === .9 && Math.abs(q.drag - .704) < 1e-9 && q.glide === .7 && wax(null).drag === .8, 'wax leaves the board itself alone, and doesn’t pile up on a fast one'); }

// Top to valley, feet only: lean to steer, twist to slow down
const w = await buildMountain(); let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
async function feet() { let clock = 0; const f = { lean: 0, tip: 0, turn: 0 }, raw = () => ({ x: (f.lean + rnd() * .3) / 21.5, y: (f.tip + rnd() * .3) / 21.5, turn: f.turn + rnd() * .5 }), src = { name: 'feet', span: 1, smooth: .02, room: [.25, .45], start: async feed => { src.feed = feed; feed(raw()); return true; }, stop() {} }, b = new Board(() => clock); b.use(src); await b.start();
  const q = new Setup(1, 'feet', null, src.room), ASK = { still: [0, 0], right: [18, 0], left: [-18, 0], front: [0, 11], back: [0, -11] }; for (let i = 0; i < 3000 && !q.done; i++) { const [l, p] = ASK[q.step]; f.lean += (l - f.lean) * .08; f.tip += (p - f.tip) * .08; q.feed(raw(), 1 / 60); } f.lean = f.tip = 0; b.setup = q.result; return { f, b, frame(dt) { clock += dt * 1000; src.feed(raw()); } }; }
for (const [name, line, swing, limit] of [['main run, carving', PISTES[0], .8, 22], ['second run, straighter', PISTES[1], .35, 22], ['slowly, wide turns', PISTES[0], 1.1, 12]]) {
  const { f, b, frame } = await feet(), r = Object.assign(makeRider(0, TOP_Z, w), { ride: wax(null) }), t = new Tally(), s = new Stuck(), g = new Goals(() => null, () => {}); g.start(); t.start(); r.vz = 2; let T = 0, ph = 0, helped = 0, held = 0, swung = 0; const keys = { steer: 0, tuck: 0, brake: 0, jump: false, flip: 0, tip: 0 };
  while (r.z < END_Z && T < 900) {
    ph += r.speed / 90 * 6.28 / 60; const L = 12 + r.speed, e = wrap(Math.atan2(line(r.z + L) - r.x, L) + Math.sin(ph) * swing - r.heading), lean = Math.max(-20, Math.min(20, -e * 26)); f.lean += (lean - f.lean) * .15; f.tip += ((r.speed < 5 ? 9 : 0) - f.tip) * .1;
    held = held ? r.speed > limit * .7 : r.speed > limit; const to = held ? 45 * (Math.sign(f.lean) || 1) : 0, d = Math.max(-2.5, Math.min(2.5, to - swung)); swung += d; f.turn = d * 60; frame(1 / 60); const i = mix(keys, b.read(r, 1 / 60));
    for (let k = 0; k < 2; k++) { step(r, i, w, H); g.step(r, H, w, 0, null, false); t.step(r, g.turns, H); if (s.step(r, H)) helped++; } T += 1 / 60; if (!isFinite(r.x + r.z + r.speed)) throw Error('NaN');
  }
  ok(r.z >= END_Z && !helped, `${name}: valley in ${T.toFixed(0)} s, ${r.falls} falls, never stuck. ` + t.lines().map(q => q.join(' ')).join(', ')); ok(r.falls < 6 && t.time > 60, '   and it’s a ride, not a tumble');
}
{ const carve = ride => { const r = makeRider(0, TOP_Z, w); r.vz = 2; r.ride = ride; let T = 0, ph = 0, top = 0; while (r.z < END_Z && T < 600) { ph += r.speed / 90 * 6.28 * H; const L = 12 + r.speed, e = wrap(Math.atan2(PISTES[0](r.z + L) - r.x, L) + Math.sin(ph) * .8 - r.heading); step(r, { direct: true, steer: Math.max(-1, Math.min(1, -e * 1.2)), tuck: r.speed < 5 ? 1 : 0, brake: 0 }, w, H); top = Math.max(top, r.speed * 3.6); T += H; } return { T, top, falls: r.falls }; }, was = carve(null), now = carve(wax(null)); ok(now.T < was.T * .92 && now.T > was.T * .8 && now.top < 90 && now.falls <= was.falls, `a little faster, and still real: ${was.T.toFixed(0)} s to ${now.T.toFixed(0)} s, top ${was.top.toFixed(0)} to ${now.top.toFixed(0)} km/h`); }
console.log(bad ? `FAIL ${bad} simple ride checks` : 'simple ride ok'); process.exit(bad ? 1 : 0);
