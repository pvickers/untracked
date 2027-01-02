import * as THREE from 'three';
import { buildMountain, PISTES, TOP_Z, holdLine, END_Z, clamp, smooth } from './mountain.js';
import { makeRider, step, wrap, crash, GRABS } from './physics.js';
import { parkAt } from './park.js';
import { TrailMap } from './map.js';
import { Heli, FARE, dropLead } from './heli.js';
import { Dares } from './dares.js';
import { SECRETS, here as atSecret } from './secrets.js';
import { buildSecrets } from './secretview.js';
import { Resort, Kit, kitMat, shell } from './resort.js';
import { Sleds, drive, REACH } from './sled.js';
import { decks, inBuilding } from './layout.js';
import { Appetite, atBar, roomAt, walled, menu, rooms, indoors, toWorld } from './cafe.js';
import { serving } from './interior.js';
import { Combing } from './cat.js';
import { stroll, unstrap, floorAt } from './walk.js';
import { DEN, denNear, denSolid, denFloor, denWay, toDen, fromDen, inDen } from './den.js';
import { Den } from './denview.js';
import { makeCrew, stepCrew, regroup, gather, follow as lead, CREW, put as setDown } from './crew.js';
import { Races, PLACE, secs } from './race.js';
import { Snowpack } from './snow.js';
import { Avalanche } from './slide.js';
import { Home, JOBS, PRICE } from './home.js';
import { Wildlife } from './wildlife.js';
import { Night } from './night.js';
import { BONUS } from './daily.js';
import { buildScene, WEATHER, SEA, shared } from './scene.js';
import { Changing, HOUR, pass, phaseOf } from './day.js';
import { RiderModel } from './rider.js';
import { shapes } from './body.js';
import { Spray, Tracks, Snowfall, plumes } from './effects.js';
import { Shed } from './shed.js';
import { Sound } from './audio.js';
import { Sasquatch } from './squatch.js';
import { Shuttle } from './shuttle.js';
import { Pace, painter } from './pace.js';
import { Thumbs } from './thumbs.js';
import { Photo } from './photo.js';
import { Tilt } from './tilt.js';
import { Board, Setup, mix, sound as soundSetup } from './board.js';
import { BoardPad, isBoard } from './boardpad.js';
import { Tally, Stuck, wax } from './simple.js';
import { Patrol } from './patrol.js';
import { woods, onWoods, woodsDist, WOODS, GATE } from './backwoods.js';
import { Goals, GROUPS, GOALS, time as clock } from './goals.js';
import { SHOP, ITEMS, Wardrobe } from './shop.js';

const $ = id => document.getElementById(id), store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const cam = new THREE.PerspectiveCamera(62, 1, .25, 26000);
const tick = () => new Promise(r => setTimeout(r)), world = await buildMountain(p => { $('bar0').style.width = p * 85 + '%'; }, tick);
$('loadmsg').textContent = 'Waxing the boards'; await tick(); shapes(); $('loadmsg').textContent = 'Planting the forest'; await tick();
const S = buildScene(renderer, world);
$('loadmsg').textContent = 'Opening the lifts'; await tick(); const resort = new Resort(S.scene, world), sleds = new Sleds(S.scene, world), combing = new Combing(S.scene, world, S.terrain, S.patch), beast = new Sasquatch(S.scene, world), heli = new Heli(S.scene, world), night = new Night(S.scene, world), shuttle = new Shuttle(S.scene, world), pack = new Snowpack(world, S.mark, world.state), slides = new Avalanche(S.scene, world, pack, S.patch);
const CAST = [{ color: 0xd9961c, pants: 0x2b3640, trim: 0x1f2d38, helmet: 0xd8dcdc, pack: 0x26323b }, ...CREW], models = CAST.map(c => new RiderModel(S.scene, c)), tracks = new Tracks(S.scene, world, CAST, S.terrain), spray = new Spray(S.scene, world), shed = new Shed(world, spray, shared.uShed.value), flakes = new Snowfall(S.scene), few = matchMedia('(prefers-reduced-motion: reduce)');

let simple = false; const tally = new Tally(), stuck = new Stuck();   // simple: balance board only, see simple.js
const pace = new Pace(), gpu = painter(renderer.getContext()); let player, crew, riders, mode = 'title', light = ['morning', 'golden', 'night'].find(l => l === store.get('fall-line-sun')) || 'day', lit = 'morning', hour = 0, sound, muted = false, time = 0, acc = 0, runTime = 0, follow = -1, followT = 0, turnedT = 0, hint = 0;
const camS = { yaw: 0, y: 0, roll: 0, fov: 62, shake: 0, x: 0, z: 0, set: false, off: { x: 0, y: 0, z: 0 }, far: 4.7, tall: 2.05 };
function resize() { pace.fit(innerWidth, innerHeight, devicePixelRatio); sharpen(); }
function sharpen() { const w = innerWidth, h = innerHeight, ratio = pace.ratio; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); spray.u.uPx.value = resort.uPx.value = night.px.value = heli.lamps.u.uPx.value = h * ratio * .8; } addEventListener('resize', resize); resize();
// `light` is what you picked, `lit` what it's like out there. Picking the moving day carries on from the light you had
function setLight(l) { light = l; store.set('fall-line-sun', l); if (l === 'day') { hour = hour && l === lastLight ? hour : HOUR[lit]; const s = S.setHour(hour, 0, true); night.set(s.dark, true); } else { lit = l; S.setLight(l); night.set(l === 'night' ? 1 : 0); } lastLight = l; for (const b of document.querySelectorAll('[data-light]')) b.setAttribute('aria-pressed', b.dataset.light === l); }
let lastLight = ''; function sunMoves(dt) { if (light !== 'day') return; hour = pass(hour, dt); lit = phaseOf(hour); night.set(S.setHour(hour, dt).dark, true); }
// `sky` is the weather now. With `turning` on, it changes by itself
const SKIES = Object.keys(WEATHER), turning = new Changing(), COMING = { clear: 'The sky is clearing', snow: 'Snow is moving in', fog: 'Fog is rolling in', wind: 'The wind is picking up', cloud: 'Cloud is filling the valley' }; let sky = 'clear', air = SKIES.find(w => w === store.get('fall-line-air')) || 'mix';
function setWeather(name, now) { air = name === true ? 'snow' : name === 'mix' || SKIES.includes(name) ? name : 'clear'; store.set('fall-line-air', air); if (air === 'mix') turning.start(sky); else { turning.on = false; sky = air; } document.body.dataset.sky = sky; S.setWeather(sky, now); for (const b of document.querySelectorAll('[data-weather]')) b.setAttribute('aria-pressed', b.dataset.weather === air); }
function weatherTurns(dt) { const n = turning.step(dt); if (!n) return; sky = n; document.body.dataset.sky = n; S.setWeather(n, false, 16); if (mode === 'ride' && sledMsg <= 0) tell(COMING[n], 2.6); }
const nextSky = () => { const all = [...SKIES, 'mix']; setWeather(all[(all.indexOf(air) + 1) % all.length], mode !== 'ride'); if (mode === 'ride') { sledText = air === 'mix' ? 'The weather will change by itself' : COMING[sky]; sledMsg = 2.4; } };
let sledMsg = 0, sledText = '';
const goals = new Goals(() => store.get('fall-line-goals'), v => store.set('fall-line-goals', v)), cash = n => '$' + n.toLocaleString('en-US');
const wardrobe = new Wardrobe(() => store.get('fall-line-shop'), v => store.set('fall-line-shop', v), goals); let ride = null;
function wear(tryId) { const l = wardrobe.look(tryId); models[0].dress(l); sleds.paint.sled.value.set(l.sled.col[0]); sleds.paint.cat.value.set(l.cat.col[0]); }
// The shop, with you (or the machine) standing next to the counter. Pointing at something tries it on
let shopFrom = null, trying = null, spin = 0; const hex = c => '#' + c.toString(16).padStart(6, '0'), wide = () => innerWidth > 860 || thumbs.on && innerWidth > innerHeight;
function fillShop(focus) {
  $('shopmoney').textContent = cash(goals.money); $('shoplist').replaceChildren(...SHOP.map(([slot, name, list]) => { const s = document.createElement('section'), h = document.createElement('h3'), u = document.createElement('ul'); h.textContent = name; for (const i of list) { const li = document.createElement('li'), sw = document.createElement('i'), a = document.createElement('span'), t = document.createElement('small'), b = document.createElement('button'), own = wardrobe.owned.has(i.id), on = wardrobe.on[slot] === i.id, short = i.cost - goals.money; const c = i.col.slice(0, slot === 'head' ? 2 : 3); if (!i.pat && slot !== 'head') c.length = Math.min(c.length, slot === 'board' ? 2 : 1);
      sw.style.background = `linear-gradient(115deg,${c.map((q, k) => `${hex(q)} ${k / c.length * 100}% ${(k + 1) / c.length * 100}%`).join(',')})`; a.textContent = i.name; t.textContent = i.text; a.append(t); b.dataset.item = i.id; b.textContent = on ? (slot === 'sled' || slot === 'cat' ? 'Painted' : slot === 'board' ? 'Riding' : 'Wearing') : own ? 'Use' : short > 0 ? cash(i.cost) : 'Buy ' + cash(i.cost); b.setAttribute('aria-label', on ? `${i.name}, in use` : own ? `Use ${i.name}` : short > 0 ? `${i.name}, ${cash(i.cost)}, ${cash(short)} short` : `Buy ${i.name} for ${cash(i.cost)}`); if (on) b.setAttribute('aria-pressed', 'true'); if (!own && short > 0) b.className = 'short'; else if (!own) b.className = 'go';
      const show = () => { if (trying !== i.id) { trying = i.id; wear(i.id); } }; li.onpointerenter = show; li.addEventListener('focusin', show); b.onclick = () => { const r = wardrobe.take(i.id); if (!r) { $('shopnote').textContent = `You're ${cash(short)} short for the ${i.name}. Goals earn money.`; return; } $('shopnote').textContent = r === 'bought' ? `${i.name} is yours.` : `${i.name} on.`; if (r === 'bought' && !muted) sound?.chime?.(); applyBoard(); fillShop(i.id); }; li.append(sw, a, b); u.append(li); } s.append(h, u); s.onpointerleave = () => { trying = null; wear(); }; return s; }));
  if (focus) $('shoplist').querySelector(`[data-item="${focus}"]`)?.focus({ preventScroll: true });
}
function applyBoard() { home?.hang(wardrobe.owned, wardrobe.on.board); ride = wardrobe.look().board.ride; if (player) player.ride = simple ? wax(ride) : ride; trying = null; wear(); }
function openShop() { if (simple || abed || shopFrom) return; if (listFrom) { const m = listFrom; closeGoals(); if (m === 'ride' && mode === 'ride') { shopFrom = 'ride'; show('pause'); } } shopFrom ??= mode; if (mode === 'ride') show('pause'); spin = 0; $('shopnote').textContent = (thumbs.on ? 'Tap something to try it on.' : 'Point at something to try it on.'); fillShop(); $('shop').hidden = false; $('shop').scrollTop = 0; $('shopclose').focus({ preventScroll: true }); document.body.dataset.shop = ''; }
function closeShop() { if (!shopFrom) return; const m = shopFrom; shopFrom = null; $('shop').hidden = true; delete document.body.dataset.shop; cam.clearViewOffset(); applyBoard(); if (m === 'ride') show('ride'); else { if (mode === 'pause') camera(.001, player); document.querySelector(`#${m} [data-shop]`)?.focus({ preventScroll: true }); } }
function shopView(dt, p) {
  spin += dt; const slot = ITEMS.find(i => i.id === trying)?.slot; let q = p, h = player.heading, d = 4.3, up = 1.25, ty = .95, a = .95 + Math.sin(spin * .35) * .75; if (slot === 'head') { d = 2.3; up = 1.75; ty = 1.5; } else if (slot === 'board') { d = 3.7; up = 2.5; ty = .55; } else if (slot === 'sled' || slot === 'cat') { const s = sleds.list.filter(s => !!s.K.cat === (slot === 'cat')).reduce((m, s) => Math.hypot(s.x - p.x, s.z - p.z) < Math.hypot(m.x - p.x, m.z - p.z) ? s : m); q = s; h = s.heading; [d, up, ty] = slot === 'cat' ? [15, 4.6, 1.5] : [6.4, 2, .6]; a = .7 + Math.sin(spin * .35) * .4; }
  if (player.walk || player.sled) a *= .8; else if (q === p) a += .75; const x = q.x + Math.sin(h + a) * d, z = q.z + Math.cos(h + a) * d; cam.up.set(0, 1, 0); cam.position.set(x, Math.max(q.y + up, world.sample(x, z, {}).h + .5), z); cam.lookAt(q.x, q.y + ty, q.z); cam.fov = 40; if (wide()) cam.setViewOffset(innerWidth, innerHeight, -Math.min(280, innerWidth * .25), 0, innerWidth, innerHeight); else cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .27, innerWidth, innerHeight); cam.updateProjectionMatrix();
}
// The full list. Opening it mid-ride pauses; closing it puts you back where you were
let listFrom = null;
function openGoals() { if (simple || abed) return;
  if (listFrom || shopFrom) return; listFrom = mode; if (mode === 'ride') show('pause'); $('goalmoney').textContent = cash(goals.money); $('goalcount').textContent = `${goals.done.size} of ${GOALS.length} done${goals.best ? `. Best time top to valley ${clock(goals.best)}` : ''}`;
  $('goallist').replaceChildren(...[['Today', goals.daily.list], ...GROUPS].map(([name, list]) => { const s = document.createElement('section'), h = document.createElement('h3'), u = document.createElement('ul'); h.textContent = name; if (name === 'Today') { const p = document.createElement('p'); p.textContent = goals.daily.all ? 'All done. Three new ones tomorrow.' : `Three new ones every day. Finish them all for another ${cash(BONUS)}.`; h.append(p); s.className = 'today'; } for (const e of list) { const g = e.daily ? e : GOALS.find(q => q.id === e[0]), id = g.id, li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'), n = goals.label(g), done = (g.daily ? goals.daily.done : goals.done).has(id); li.className = done ? 'done' : ''; a.textContent = g.text; if (n) { const i = document.createElement('small'); i.textContent = n; a.append(i); } b.textContent = done ? 'Earned ' + cash(g.pay) : cash(g.pay); li.append(a, b); u.append(li); } s.append(h, u); return s; }));
  $('goals').hidden = false; $('goals').scrollTop = 0; $('goalsclose').focus({ preventScroll: true });
}
function closeGoals() { if (!listFrom) return; const m = listFrom; listFrom = null; $('goals').hidden = true; if (m === 'ride') show('ride'); else document.querySelector(`#${m} [data-goals]`)?.focus({ preventScroll: true }); }
// At the bar. The room carries on around you while you choose, and you eat and drink what you've bought there and then
const belly = new Appetite(); let barAt = null, barK = 0; const cupMat = kitMat(), makeCup = i => { const k = new Kit(); serving(k, i.cup, i.col); const m = new THREE.Mesh(k.geo(), cupMat); m.castShadow = true; m.frustumCulled = false; return m; };
function fillBar(focus) {
  $('barmoney').textContent = cash(goals.money); $('barlist').replaceChildren(...menu(barAt.kind).map(([name, list]) => { const s = document.createElement('section'), h = document.createElement('h3'), u = document.createElement('ul'); h.textContent = name; for (const i of list) { const li = document.createElement('li'), sw = document.createElement('i'), a = document.createElement('span'), t = document.createElement('small'), b = document.createElement('button'), short = i.cost - goals.money; sw.style.background = hex(i.col); a.textContent = i.name; t.textContent = i.text; a.append(t); b.dataset.item = i.id; b.textContent = i.cost ? (short > 0 ? '' : 'Buy ') + cash(i.cost) : 'Free'; b.className = short > 0 ? 'short' : 'go'; b.setAttribute('aria-label', short > 0 ? `${i.name}, ${cash(i.cost)}, ${cash(short)} short` : i.cost ? `Buy ${i.name} for ${cash(i.cost)}` : `${i.name}, free`); b.onclick = () => buy(i); li.append(sw, a, b); u.append(li); } s.append(h, u); return s; }));
  if (focus) $('barlist').querySelector(`[data-item="${focus}"]`)?.focus({ preventScroll: true });
}
function buy(i) {
  const no = belly.refuse(i), short = i.cost - goals.money; if (no) { $('barnote').textContent = no; return; } if (short > 0 || i.cost && !goals.spend(i.cost)) { $('barnote').textContent = `You're ${cash(short)} short for the ${i.name.toLowerCase()}. Goals earn money, and water is free.`; return; }
  belly.order(i); if (i.cup === 'bowl' || i.cup === 'bread') goals.hear('food'); if (!muted) sound?.clink?.(); $('barnote').textContent = i.alc ? `${i.name}. You'll feel it on the board for a few minutes.` : i.fuel ? `${i.name}. ${i.clear ? 'Good for tired legs and a fuzzy head.' : 'That warms the legs up.'}` : `${i.name}. That clears your head a little.`; goalT = 0; fillBar(i.id);
}
function openBar() { if (barAt || mode !== 'ride') return; barAt = atBar(player); if (!barAt) return; for (const k in keys) keys[k] = false; $('barname').textContent = barAt.name; $('barnote').textContent = 'Food and hot drinks put some spring in your legs. Alcohol makes the board harder to ride until it wears off.'; fillBar(); $('bar').hidden = false; $('bar').scrollTop = 0; document.body.dataset.bar = ''; $('barclose').focus({ preventScroll: true }); }
function closeBar() { if (!barAt) return; barAt = null; $('bar').hidden = true; delete document.body.dataset.bar; if (mode === 'ride') canvas.focus(); }
// The cabin. First it's an old wreck with a price on it, then it's yours: jobs to pay for, and your boards on the wall
let homeOn = false;
function fillHome(focus) {
  const own = home.owned, row = (id, name, text, col, label, cls, act, aria) => { const li = document.createElement('li'), sw = document.createElement('i'), a = document.createElement('span'), t = document.createElement('small'), b = document.createElement('button'); sw.style.background = `linear-gradient(115deg,${hex(col[0])} 50%,${hex(col[1] ?? col[0])} 50%)`; a.textContent = name; t.textContent = text; a.append(t); b.dataset.item = id; b.textContent = label; b.className = cls; if (aria) b.setAttribute('aria-label', aria); if (act) b.onclick = act; else b.setAttribute('aria-pressed', 'true'); li.append(sw, a, b); return li; }, part = (title, list) => { const s = document.createElement('section'), h = document.createElement('h3'), u = document.createElement('ul'); h.textContent = title; u.append(...list); s.append(h, u); return s; }, price = (n, what) => n > goals.money ? [cash(n), 'short', `${what}, ${cash(n)}, ${cash(n - goals.money)} short`] : ['Buy ' + cash(n), 'go', `Buy ${what} for ${cash(n)}`];
  $('homename').textContent = own ? 'Your cabin' : 'The old cabin'; $('homemoney').textContent = cash(goals.money); const out = [];
  if (!own) { const [l, c, a] = price(PRICE, 'the old cabin'); out.push(part('For sale', [row('cabin', 'The old cabin', 'New walls, windows, roof and door come with it', [0x7d5533, 0x8c2b22], l, c, buyHome, a)])); }
  else { out.push(part('What it needs', JOBS.map(j => { if (home.jobs.has(j.id)) return row(j.id, j.name, j.text, j.col, 'Done', '', null); const [l, c, a] = price(j.cost, j.name.toLowerCase()); return row(j.id, j.name, j.text, j.col, l, c, () => buyJob(j), a); }))); const boards = SHOP.find(s => s[0] === 'board')[2].filter(i => wardrobe.owned.has(i.id)); out.push(part('Your boards', boards.map(i => { const on = wardrobe.on.board === i.id; return row(i.id, i.name, i.text, i.col, on ? 'Riding' : 'Take it', '', on ? null : () => { wardrobe.take(i.id); applyBoard(); $('homenote').textContent = `${i.name} it is.`; fillHome(i.id); }); }))); }
  $('homelist').replaceChildren(...out); if (focus) $('homelist').querySelector(`[data-item="${focus}"]`)?.focus({ preventScroll: true });
}
// The screen dips to dark while the work gets done
function build(fn, focus) { $('fade').classList.add('on'); setTimeout(() => { fn(); $('fade').classList.remove('on'); goalT = 0; fillHome(focus); }, 420); }
function buyHome() { if (home.owned || building) return; if (!goals.spend(PRICE)) { $('homenote').textContent = `You're ${cash(PRICE - goals.money)} short. Goals and races earn money.`; return; } building = true; goals.home = []; goals.store(); build(() => { building = false; home.set(true); applyBoard(); map.home = home.room; showHome(); $('homenote').textContent = 'It’s yours. You can start your runs from here now, and your boards are on the wall inside.'; if (!muted) sound?.chime?.(); }, 'fire'); }
let building = false;
function buyJob(j) { if (home.jobs.has(j.id) || building) return; if (!goals.spend(j.cost)) { $('homenote').textContent = `You're ${cash(j.cost - goals.money)} short for that. Goals and races earn money.`; return; } building = true; goals.home.push(j.id); goals.store(); build(() => { building = false; home.fit(j.id); home.free(player); if (home.done) goals.win('home'); $('homenote').textContent = { fire: 'The chimney draws. It’s warm in here already.', room: 'Now it looks lived in.', lights: 'You’ll see them from the runs once it’s dark.', sled: 'It’s parked round the side.' }[j.id]; if (!muted) sound?.chime?.(); }, j.id); }
function openHome() { if (homeOn || mode !== 'ride') return; homeOn = true; for (const k in keys) keys[k] = false; $('homenote').textContent = home.owned ? 'Buy what it needs, or swap to another of your boards.' : 'Nobody has lived here for years. It could be your place on the mountain.'; fillHome(); $('home').hidden = false; $('home').scrollTop = 0; document.body.dataset.bar = ''; $('homeclose').focus({ preventScroll: true }); }
function closeHome() { if (!homeOn) return; homeOn = false; $('home').hidden = true; delete document.body.dataset.bar; if (mode === 'ride') canvas.focus(); }
function showHome() { for (const b of document.querySelectorAll('[data-home]')) b.hidden = !home.owned; }
// Out of your own front door, board on
function fromHome() { if (simple || !home.owned) return drop(); wake(); if (!mount(fromHome)) return; reset(); const [x, z] = home.out, s = world.sample(x, z, {}), h = home.room.rot; Object.assign(player, { x, z, y: s.h, heading: h, vx: Math.sin(h) * 4.6, vz: Math.cos(h) * 4.6, vy: 0, speed: 4.6 }); Object.assign(player.prev, here()); player.heading0 = h; gather(crew, player, world); for (const c of crew) { c.prev.x = c.x; c.prev.y = c.y; c.prev.z = c.z; } show('ride'); }
// The camera swings round to the side of the bar, and back again when you leave it
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(); let barS = null;
function barView(dt, p) {
  barK += ((barAt ? 1 : 0) - barK) * (1 - Math.exp(-dt * 4)); if (barAt) barS = barAt; if (barK < .002 || !barS) { if (barS) { barS = null; barK = 0; cam.clearViewOffset(); } return; }
  const s = barS, k = smooth(0, 1, barK), [u, w] = indoors(s, p.x, p.z), side = u > 0 ? -1 : 1, [x, z] = toWorld(s, u + side * 1.75, s.bar.w + 2.15), [tx, tz] = toWorld(s, u - side * .12, s.bar.w + .25); va.copy(cam.position); qa.copy(cam.quaternion); cam.position.set(x, p.y + 1.72, z); cam.up.set(0, 1, 0); cam.lookAt(tx, p.y + 1.22, tz); qb.copy(cam.quaternion); cam.position.lerpVectors(va, cam.position, k); cam.quaternion.slerpQuaternions(qa, qb, k); cam.fov += (54 - cam.fov) * k;
  if (wide()) cam.setViewOffset(innerWidth, innerHeight, -Math.min(280, innerWidth * .25) * k, 0, innerWidth, innerHeight); else cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .27 * k, innerWidth, innerHeight); cam.updateProjectionMatrix();
}
const here = () => ({ x: player.x, y: player.y, z: player.z });
// Machines are off to one side of you: let the camera travel over instead of cutting
function change(a, was) { if (a === 'on' || a === 'off') { Object.assign(player.prev, here()); sledMsg = 0; for (const k of ['x', 'y', 'z']) camS.off[k] += was[k] - player[k]; } else if (a) { sledText = a; sledMsg = 1.8; } }
// Bed: the screen goes dark, there you are asleep, dark again, and it's morning. The groomers have been round, and sometimes it's snowed
let abed = null;
const dimmed = on => $('fade').classList.toggle('on', on);
function goToBed() { if (abed || homeOn || building) return; for (const k in keys) keys[k] = false; abed = { p: 'in', t: 0 }; dimmed(true); }
function nudge() { if (abed?.p === 'zzz' && abed.t > .6) { abed.p = 'out'; abed.t = 0; dimmed(true); } }
function rise() { if (!abed) return; if (abed.bed) { const [u, w] = home.bunk, [x, z] = toWorld(home.room, u + 1.15, w); Object.assign(player, { x, z, heading: home.room.rot + Math.PI / 2, vx: 0, vz: 0, vf: 0, speed: 0, bars: 0 }); player.prev.x = x; player.prev.z = z; home.getUp(); models[0].up(); models[0].kind = null; camS.set = false; camS.sy = undefined; camS.off = { x: 0, y: 0, z: 0 }; } abed = null; dimmed(false); }
function morning() {
  const snowed = air === 'mix' ? Math.random() < .4 : sky === 'snow'; if (light === 'day') { hour = 7.7; lit = phaseOf(hour); night.set(S.setHour(hour, 0, true).dark, true); } else setLight('morning');
  if (air === 'mix') { sky = snowed || Math.random() < .7 ? 'clear' : 'cloud'; document.body.dataset.sky = sky; S.setWeather(sky, true); turning.start(sky); }
  slides.heal(); tracks.reset(); pack.overnight(snowed); belly.tipsy = belly.sip = 0; belly.queue.length = 0; beast.reset(); if (!muted) sound?.chime?.(); return snowed;
}
function slumber(dt) {
  if (!abed) return; abed.t += dt; if (abed.p === 'in' && abed.t > .5) { abed.bed = home.tuckIn(); models[0].kind = null; abed.p = 'zzz'; abed.t = 0; camS.set = false; dimmed(false); }
  else if (abed.p === 'zzz' && abed.t > 4.6) nudge(); else if (abed.p === 'out' && abed.t > .5) { const s = morning(); abed.p = 'dawn'; abed.t = 0; tell(s ? 'Morning. It snowed all night' : 'Morning. The groomers have been out all night', 4.5); } else if (abed.p === 'dawn' && abed.t > .45) rise();
}
function bedView() { const [u, w] = home.bunk, k = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : abed.t; cam.up.set(0, 1, 0); cam.position.copy(home.at(u + .98 - k * .025, 1.50, w - .02 - k * .025)); cam.lookAt(home.at(u + .06, .66, w - .43)); cam.fov = 42; cam.updateProjectionMatrix(); }
function useSled() { if (simple) return; if (abed) return nudge(); if (atBar(player)) return openBar(); if (home.byBed(player) && !dares.on) return goToBed(); const byHome = home.near(player, 99), beside = (sleds.near(player)?.d ?? 9) < REACH; if (byHome && (!beside || home.inside(player))) return player.speed > 5 ? tell('Slow down for the cabin', 2) : openHome(); if (patrol.towing() && !player.sled && !((sleds.near(player)?.d ?? 9) < REACH) && (heli.near(player) || shuttle.near(player) || lifts.near(player) || tows.near(player))) return tell('Not with the rescue sled behind you', 2.4); if (heli.near(player)) return useHeli(); if (shuttle.near(player) && !((sleds.near(player)?.d ?? 9) < REACH)) return useBus(); if (player.lift?.tow || !player.lift && tows.near(player) && !((sleds.near(player)?.d ?? 9) < REACH)) { const a = tows.toggle(player); if (a === 'on') aboard = 0; else if (a && a !== 'out') { sledText = a; sledMsg = 2.4; } return; } if (player.lift || lifts.near(player) && !((sleds.near(player)?.d ?? 9) < REACH)) { const a = lifts.toggle(player); if (a === 'on') aboard = 0; else if (a && a !== 'out') { sledText = a; sledMsg = 2.4; } return; } player.heading0 = player.heading; const was = here(), a = sleds.toggle(player); change(a, was); if (a === 'off') { rode = 0; gather(crew, player, world); } }
function useBoots() { if (simple || abed || barAt || homeOn || player.lift) return; player.heading0 = player.heading; const was = here(), a = unstrap(player, world); change(a, was); if (a === 'on') gather(crew, player, world); if (a === 'off') walked = 0; }
const lifts = resort.lifts, tows = resort.tows; let aboard = 99;
// The heli: first one's free, after that it costs. You can call it off by never getting in
const fare = () => goals.flights ? FARE : 0;
function useHeli() { if (races.on) return; const f = fare(); if (goals.money < f) { sledText = `The heli drop is ${cash(f)}. You have ${cash(goals.money)}`; sledMsg = 3; return; } const a = heli.board(player); if (a === 'on') { dares.reset(crew); if (f) goals.spend(f); goals.flights++; goals.store(); aboard = 0; hint = 3; } else if (a) { sledText = a; sledMsg = 2.4; } }
// Everything out there that isn't a goal in itself: hidden places, the crew's ideas, the heli drops, an angry sasquatch, the sea of cloud
const dares = new Dares(world, goals); let lookT = 0, needling = false, above = false; beast.grudge = goals.done.has('squatch'); beast.met = goals.done.has('den');
// The shuttle: E gets on, and you step off at the other end
const patrol = new Patrol(S.scene, world, goals, slides, world.folk);
function useBus() { if (races.on) return; const a = shuttle.board(player); if (a === 'on') { dares.reset(crew); aboard = 0; hint = 3; } else if (a) tell(a, 2.4); }
let between = 0;
function busRide(input) {
  const was = here(), e = shuttle.step(player, H, input); if (e) change(e === 'off' ? 'off' : 'on', was);
  if (shuttle.news === 'dark') { shuttle.news = null; if (!between) { between = 1; dimmed(true); setTimeout(() => { between = 0; dimmed(false); if (!player.lift?.bus) return; shuttle.swap(player); camS.set = false; camS.sy = undefined; camS.off = { x: 0, y: 0, z: 0 }; tracks.lift(); if (shuttle.end === 'woods') crew.forEach((c, i) => { const z = GATE.z + 16 + 6 * i; setDown(c, woods(z) + (i - 1) * 1.6, z, world, 0, .6 - .5 * i); c.wait = 1; c.lag = 0; c.cool = 9; c.air = false; c.lead = woodLead(c); }); }, 460); } }
  if (e === 'off') { goals.win('bus'); player.heading0 = player.heading; if (shuttle.end === 'lodge') { for (const c of crew) if (c.lead?.woods) c.lead = null; if (!player.walk) unstrap(player, world); walked = 0; tell('Back at the lodge', 2.6); } else tell(player.walk ? 'The run starts by the green sign. F puts your board on' : 'The run starts by the green sign', 4.5); }
}
const woodLead = c => ({ woods: true, swing: .22, gap: c.crew.gap, line: woods });
// On the quiet run the crew ride it with you, and go back to their own lines when you leave it
function alongWoods() { const on = !player.lift && !player.sled && !player.walk && onWoods(player.x, player.z) && player.z < WOODS.z1 - 130, off = !player.lift && (player.z > WOODS.z1 - 90 || player.z < 2480 || woodsDist(player.x, player.z) > 75) && !(player.x < -560 && player.z < 2620); for (const c of crew) if (on && !c.lead && !c.race && Math.abs(c.z - player.z) < 260 && woodsDist(c.x, c.z) < 90) c.lead = woodLead(c); else if (off && c.lead?.woods) c.lead = null; }
function tell(t, s = 3.4) { sledText = t; sledMsg = s; }
// The slope goes: you're told once, then it's you, the noise and how far back it is
let slideT = 0, digging = 0;
function slipping(dt, free) {
  if (free && !slides.on) slides.test(player, dt, pack.fresh, S.blow); if ((slideT += dt) >= .03) { slides.step(riders, slideT); slideT = 0; } world.rush = slides.on ? 1 : 0;
  const n = slides.news; if (!n) return; slides.news = null;
  if (n === 'crack') { dares.offer = patrol.offer = null; if (!muted) sound?.whumpf?.(); tell('The slope’s let go! Point it down, or get out to the side.' + (simple ? '' : ' V looks back'), 5); }
  else if (n === 'caught') tell('It’s got you', 1.6); else if (n === 'out') tell('Spat out at the edge. Keep moving', 2.6);
  else if (n === 'over' && patrol.on?.k === 'cut') { } else if (n === 'over') { goals.win('slide'); tell('It’s stopped. You rode out of it', 3.4); }
  else if (n === 'buried' && !digging) { digging = 1; $('fade').classList.add('on'); setTimeout(() => { digging = 0; $('fade').classList.remove('on'); if (mode !== 'ride' || player.lift) return; const g = world.sample(player.x, player.z, player.snow); Object.assign(player, { y: g.h, vx: 0, vy: 0, vz: 0, speed: 0, fall: 0, safe: 2, heading: Math.atan2(-g.hx, -g.hz), air: false, alt: 0, airTime: 0, edge: 0, edgeRate: 0, skid: 0 }); player.prev = { x: player.x, y: g.h, z: player.z }; tracks.lift(); gather(crew, player, world); camS.set = false; camS.sy = undefined; camS.off = { x: 0, y: 0, z: 0 }; tell('Buried, and dug out again by the crew. Next time go for the edge', 4.5); }, 650); }
}
// A simple ride has no boots, so if you can't get going the crew put you back on the run
let helping = 0; function helpOut() { if (helping || digging) return; helping = 1; dimmed(true); setTimeout(() => { helping = 0; dimmed(false); if (mode !== 'ride' || !simple) return; const z = clamp(player.z, TOP_Z, END_Z - 60), p = PISTES.reduce((a, b) => Math.abs(b(z) - player.x) < Math.abs(a(z) - player.x) ? b : a); setDown(player, p(z), z, world, 2, Math.atan2(p(z + 8) - p(z), 8)); Object.assign(player, { air: false, alt: 0, airTime: 0, skid: 0, smear: 0 }); tracks.lift(); gather(crew, player, world); camS.set = false; camS.sy = undefined; camS.off = { x: 0, y: 0, z: 0 }; tell('The crew pulled you back onto the run', 3.4); }, 480); }
// Caught in its cave: a short dark moment, and you're sitting in the snow by the sign
let slung = 0; function flung() { if (slung) return; slung = 1; dimmed(true); setTimeout(() => { slung = 0; dimmed(false); if (mode !== 'ride' || !player.walk) return; const [x, z] = fromDen(-1.4, 11), y = world.sample(x, z, player.snow).h; Object.assign(player, { x, z, y, den: false, heading: DEN.rot + Math.PI, vx: 0, vy: 0, vz: 0, vf: 0, kx: 0, kz: 0, up: 0, speed: 0, air: false, bars: 0 }); player.prev = { x, y, z }; beast.settle(); camS.set = false; camS.sy = undefined; camS.duck = 0; camS.off = { x: 0, y: 0, z: 0 }; tell('It carried you out by the collar and dropped you in the snow', 4.5); }, 480); }
function outThere(dt) {
  const with_ = !player.lift && !player.sled && !player.walk && !races.on && !races.held && !barAt, free = with_ && !heli.busy() && !races.near(player) && beast.state !== 'hunt' && !slides.on && !crew.some(c => c.lead?.needle) && player.z < END_Z - 250, idle = free && !patrol.on && !patrol.offer, e = dares.step(player, crew, dt, dares.on ? with_ : idle, follow);
  { const n = patrol.step(player, crew, dt, !simple && free && !dares.on && !dares.offer, lit === 'morning' || pack.fresh > .3); if (n === 'cut' && !muted) sound?.whumpf?.(); if (n === 'won') wonT = Math.min(wonT, 0); if (patrol.blow) { const b = patrol.blow, a = Math.atan2(b.x - player.x, b.z - player.z) - camS.yaw; patrol.blow = null; if (!muted) sound?.pea?.(b.v, -Math.sin(a) * .8); } }
  slipping(dt, with_ && !dares.on && !homeOn && beast.state !== 'hunt' && !['wait', 'down'].includes(heli.phase));
  if (beast.news) { const n = beast.news; beast.news = null; if (n === 'hunt') { dares.offer = null; tell('Something big is running up behind you. Don’t slow down', 4); } else if (n === 'caught') { crash(player); tell('It remembers what you did', 3); } else if (n === 'home') tell(beast.grudge ? 'It’s home, and it remembers you' : 'It’s home. It’s seen you', 3); else if (n === 'oust') tell('Out! Run for the door', 2.6); else if (n === 'thrown') flung(); else if (n === 'away') { goals.win('revenge'); tell('You lost it', 3); } }
  if (player.lift || player.sled || races.on) needling = false; else if (needling && player.z > END_Z - 160) { needling = false; goals.win('needle'); }
  for (const c of crew) if (c.lead?.needle && (c.z > 1000 || !needling && !heli.busy())) c.lead = null;
  if ((lookT -= dt) > 0) return; lookT = .1; alongWoods(); if (player.den && toDen(player.x, player.z)[1] < -23.6) goals.win('den'); if (!player.lift && !player.sled) for (const s of SECRETS) if (atSecret(s, player)) { goals.find(s); dares.found(s.id); }
  if (sky !== 'cloud') above = false; else if (player.y > SEA.top + 25) above = true; else if (above && player.y < SEA.top - 130) { above = false; if (!player.lift) goals.win('sea'); }
}
// Races. The screen dips to dark while everyone lines up, so nobody is seen jumping to the start
const races = new Races(world, goals); let lining = 0, countT = 0, resultT = 0, resultText = '';
function useRace() { if (abed || simple && !dares.offer) return;
  if (lining) return; if (dares.on) { dares.end(crew, false, true); return tell('Another time, then', 2); } if (dares.offer && !races.on && !races.near(player)) { dares.take(player, crew); return; } if (patrol.on) { patrol.end(false); patrol.lineT = 0; return tell('You’ve handed the job back', 2.4); } if (patrol.offer) { patrol.take(player); hudT = 0; return; } if (!races.on && !player.lift && patrol.post(player)) { if (patrol.propose(player, lit === 'morning' || pack.fresh > .3)) patrol.offer.post = 1; else tell(player.z > 3400 ? 'Nothing below here. Ask at a post further up' : 'All quiet. Nothing for you just now', 2.6); return; } if (player.air) return; if (races.on) { races.off(crew); sledText = 'Race called off'; sledMsg = 2.4; return; }
  const c = races.near(player); if (!c) return; lining = 1; $('fade').classList.add('on'); setTimeout(() => { lining = 0; $('fade').classList.remove('on'); if (mode !== 'ride' || player.sled || player.walk || player.lift) return; dares.reset(crew); races.line(c, player, crew); player.fall = 0; tracks.lift(); camS.set = false; camS.sy = undefined; camS.off = { x: 0, y: 0, z: 0 }; resultT = 0; hint = 3; hudT = 0; }, 420);
}
function raced(e) {
  if (e === 'count') { countT = .95; put($('count'), String(races.on.beep)); if (!muted) sound?.beep?.(); }
  else if (e === 'go') { countT = .9; put($('count'), 'Go'); if (!muted) sound?.beep?.(true); }
  else if (e === 'called off') { sledText = 'Race called off'; sledMsg = 3; }
  else if (e) { const who = CREW[e.first - 1]?.name; resultText = e.place ? `${who} won, ${e.gap.toFixed(1)} s ahead of you. Q races it again.` : `You beat all three${e.best ? ', and it’s your best time' : ''}. Q races it again, for ${cash(races.prize(e.c))}: they’ll try harder.`; resultT = 9; }
}
function reset() { rise(); races.off(crew || []); races.lastT = 0; player = makeRider(0, TOP_Z, world); player.ride = simple ? wax(ride) : ride; player.vz = 0; crew = makeCrew(world); for (const c of crew) { if (simple) c.ride = wax(c.ride); c.vz = 0; c.heading = c.crew.goofy ? -.9 : .9; } riders = [player, ...crew]; for (const r of riders) r.prev = { x: r.x, y: r.y, z: r.z }; tracks.reset(); slides.heal(); slides.quiet = Math.max(slides.quiet, 45); slides.news = null; sleds.reset(); beast.reset(); wild.reset(); heli.reset(); dares.reset(crew); shuttle.reset(); patrol.reset(); tally.start(); stuck.t = 0; needling = above = false; goals.start(); sledMsg = 0; runTime = turnedT = 0; camS.set = false; camS.off = { x: 0, y: 0, z: 0 }; camS.sy = undefined; walked = 99; follow = -1; hint = 0; }
let awake = null; const stayAwake = v => { if (v && !awake) navigator.wakeLock?.request?.('screen').then(l => { awake = l; l.onrelease = () => { awake = null; }; }).catch(() => {}); else if (!v) awake?.release?.().catch(() => {}); };   // leaning a phone doesn't count as using it
function show(m) { stayAwake(m === 'ride' && (tilt.on || board.on)); if (m !== 'ride') { rise(); closeBar(); closeHome(); } mode = m; if (m !== 'pause') closePhoto(); document.body.dataset.mode = m; $('title').hidden = m !== 'title'; $('pause').hidden = m !== 'pause'; $('end').hidden = m !== 'end'; $('hud').hidden = m !== 'ride'; for (const k in keys) keys[k] = false; const f = { title: 'drop', pause: 'resume', end: 'again' }[m]; if (f) $(f).focus({ preventScroll: true }); else canvas.focus(); }
function wake() { if (!sound) { try { sound = new Sound(); } catch {} } sound?.c?.resume?.(); }
function drop() { wake(); if (!settle(drop) || !mount(drop)) return; reset(); player.vz = 2; show('ride'); }
function carryOn() { if (settle(carryOn) && mount(carryOn)) show('ride'); }
// Phones: thumbs on the glass, and leaning the phone like the board if you've asked for it (Safari only: the Claude app keeps the readings to itself)
const tilt = new Tilt(); let wantTilt = store.get('fall-line-tilt') === 'on', settling = false;
const tilted = () => tilt.live && !player.walk && !player.sled && !player.lift;
// iPhones only hand the readings over straight after a tap, so it's asked for again as you set off. False while it waits for the answer
function settle(go) { if (!wantTilt || !thumbs.on) return true; if (tilt.on) { tilt.level(); return true; } if (settling) return true; settling = true; tilt.start().then(ok => { settling = false; if (!ok) { wantTilt = false; howTo('No movement readings here, so it’s your thumbs for now. Tilt needs the game open in Safari, not the Claude app, with Motion allowed.'); } tiltShown(); if (mode !== 'ride') go(); }); return false; }
async function setTilt(v) { if (settling) return; howTo(); const sure = tilt.may === 'granted'; if (!v) { wantTilt = false; tilt.stop(); store.set('fall-line-tilt', 'off'); return tiltShown(); } store.set('fall-line-tilt', 'on'); wantTilt = settling = true; tiltShown(); const ok = await tilt.start(); settling = false; if (!ok) { wantTilt = false; store.set('fall-line-tilt', 'off'); howTo('No movement readings here. Tilt needs the game open in Safari, not the Claude app, with Motion allowed.' + (sure || tilt.may !== 'granted' ? ' Your thumbs work anywhere.' : ' If you’ve just allowed it, tap Tilt once more.')); } else howTo(); tiltShown(); }
function howTo(t) { for (const e of document.querySelectorAll('.how')) e.textContent = t || (wantTilt ? 'Hold the phone level in front of you like the board, far edge as the nose. Lean it to carve, twist to slide and slow down, dip the far edge to tuck, dip the near edge and snap forward to jump. Twist in the air to spin. However you’re holding it when you start counts as level.' : 'Left thumb steers: up tucks, down slows. Right thumb jumps and grabs. In the air, up and down flip, sideways spins.'); }
function tiltShown() { for (const b of document.querySelectorAll('[data-tilt]')) { b.hidden = !thumbs.on || !Tilt.could; b.setAttribute('aria-pressed', wantTilt); b.textContent = wantTilt ? 'Tilt to ride: on' : 'Tilt to ride: off'; } }
const thumbs = new Thumbs(k => { if (k === 'switched') { setTimeout(() => { howTo(); tiltShown(); setMap(mapMode); }); return; } if (mode !== 'ride') return; if (k === 'pause') show('pause'); else if (k === 'T') toggleMap(); else if (abed) nudge(); else if (k === 'E') useSled(); else if (k === 'F') useBoots(); else if (k === 'Q') useRace(); });
for (const b of document.querySelectorAll('[data-tilt]')) b.onclick = () => setTilt(!wantTilt); canvas.addEventListener('pointerdown', () => { if (abed) nudge(); });
const say = t => thumbs.say(t, tilted());

// --- Balance board: see board.js and boardpad.js. Its button turns up once the browser has noticed a board
const board = new Board(), boardPad = new BoardPad(); board.use(boardPad); let wantBoard = store.get('fall-line-board') === 'on', fit = null, boardThere = false, boardLost = false, boardMute = false;   // mute: you chose the keys, so a lean left hanging mustn't steer
const boarded = () => board.on && !!board.setup && !fit && !player.walk && !player.sled && !player.lift;
const knownSetup = () => { try { const s = JSON.parse(store.get('fall-line-board-setup')); return soundSetup(s, board.source.name) ? s : null; } catch { return null; } };
const ASKS = { still: ['Stand on the board, level and still', 'Point the nose of the board at the screen and stand as you’ll ride.'], right: ['Lean to the right, and hold it', 'As far as is comfortable. That will be your tightest turn. Try not to twist the board.'], left: ['Now lean to the left, and hold it', 'As far as is comfortable.'], front: ['Press on your front foot, and hold it', 'This is how you’ll tuck.'], back: ['Press on your back foot, and hold it', 'Dip it and spring forward to jump.'] };
function boardShown() { for (const b of document.querySelectorAll('[data-simple-ride]')) { b.hidden = !simple && !boardThere; b.textContent = simple ? 'Full game' : 'Simple ride'; } for (const b of document.querySelectorAll('[data-board]')) { b.hidden = simple ? wantBoard || !boardThere : !boardThere && !wantBoard; b.setAttribute('aria-pressed', wantBoard); b.textContent = wantBoard ? 'Balance board: on' : 'Balance board: off'; } for (const b of document.querySelectorAll('[data-boardset]')) b.hidden = !wantBoard || !boardThere; }
function boardNote(t = '') { if ($('boardnote').textContent !== t) $('boardnote').textContent = t; }
function setBoard(v) { wantBoard = v; boardMute = false; store.set('fall-line-board', v ? 'on' : 'off'); boardNote(); boardLost = false; if (!v) board.stop(); boardShown(); if (v) openFit(null); }
// Only what feet can do. It always begins back at the title, and your own money and goals wait untouched
function setSimple(v) { if (v === simple) return; simple = v; if (v) goals.aside(); else goals.back(); document.body.toggleAttribute('data-simple', v); reset(); boardShown(); boardNote(); show('title'); if (v && !wantBoard) setBoard(true); }
for (const b of document.querySelectorAll('[data-simple-ride]')) b.onclick = () => setSimple(!simple);
// As you set off. False while it finds the board's middle, and then it calls `go`. With no board there you ride on the keys
function mount(go) { if (!wantBoard || board.live && board.setup) { boardLost = false; boardNote(); return true; } if (!boardPad.there) { board.stop(); boardLost = false; boardNote(); return true; } openFit(go); return false; }
async function openFit(go, afresh, from) {
  if (fit) return; const f = fit = { go, afresh, q: new Setup(board.source.span, board.source.name, afresh ? null : knownSetup(), board.source.room), t: performance.now(), from: from || document.activeElement }; for (const k in keys) keys[k] = false; $('boardfit').hidden = false; $('boardclose').focus({ preventScroll: true }); paintFit(); const ok = await board.start(); if (fit !== f) return; f.ready = ok; paintFit(); requestAnimationFrame(fitting);
}
function fitting(now) {
  const f = fit; if (!f) return; const dt = Math.min(.05, Math.max(0, (now - f.t) / 1000)); f.t = now; board.poll(); if (f.ready === false) { if (!boardPad.there) f.away = true; else if (f.away) { retryFit(); return; } requestAnimationFrame(fitting); return; } if (!board.live) { f.quiet = (f.quiet || 0) + dt; if (f.quiet > 1.2) f.ready = false; } else { f.quiet = 0; f.q.feed(board.raw, dt); } paintFit();
  if (f.q.done) { board.setup = f.q.result; store.set('fall-line-board-setup', JSON.stringify(f.q.result)); closeFit(true); return; } requestAnimationFrame(fitting);
}
function paintFit() {
  const f = fit, { q } = f, put = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; }, lost = f.ready === false, [a, b] = lost ? ['No board found', 'Switch it on with the board level, check it’s connected in your computer’s Bluetooth settings, then lean it right over to one side so the browser notices it.'] : q.tilted ? ['The board was switched on tilted', 'It can’t lean fully both ways like this. Switch it off, rest it level, and switch it on again. If you were only leaning, stand level and this will go.'] : ASKS[q.step] || ['', '']; put('boardask', a); put('boardwhy', b);
  $('boarddot').parentNode.hidden = lost; $('boardretry').hidden = !lost; $('boardanyway').hidden = lost || !q.tilted; $('boardkeys').hidden = !lost || !f.go; $('boardskip').hidden = lost || !q.canSkip; $('boardfill').style.transform = `scaleX(${lost ? 0 : q.part})`; if (board.raw) { const z = q.zero || [0, 0], fr = (q.known || q.got).front, y = board.raw.y - z[1], up = fr ? y * fr[1] : q.step === 'front' ? Math.abs(y) : 0; $('boarddot').style.transform = `translate(${Math.max(-1, Math.min(1, board.raw.x - z[0])) * 58}px,${-Math.max(-1, Math.min(1, up)) * 58}px)`; }   // front is up, once it knows which way that is
}
// Closed early, a board that has never been set up goes back to off
function closeFit(done) { const f = fit; if (!f) return; fit = null; $('boardfit').hidden = true; if (!done) { board.stop(); if (!knownSetup()) { wantBoard = false; store.set('fall-line-board', 'off'); } } boardThere = boardPad.there; boardShown(); boardLost = false; boardNote(done && !f.go ? 'Your board is ready.' : ''); if (done && f.go) return f.go(); const e = f.from?.isConnected && !f.from.hidden ? f.from : $({ title: 'drop', pause: 'resume', end: 'again' }[mode]); e?.focus?.({ preventScroll: true }); }
for (const b of document.querySelectorAll('[data-board]')) b.onclick = () => setBoard(!wantBoard); for (const b of document.querySelectorAll('[data-boardset]')) b.onclick = () => openFit(null, true);
$('boardclose').onclick = () => closeFit(false); $('boardskip').onclick = () => fit?.q.skip(); $('boardkeys').onclick = () => { const { go } = fit; closeFit(false); wantBoard = false; boardMute = true; boardShown(); go(); }; $('boardanyway').onclick = () => fit?.q.accept(); const retryFit = () => { const { go, afresh, from } = fit; fit = null; openFit(go, afresh, from); }; $('boardretry').onclick = retryFit; boardShown();
// Every frame: is it there, and has it gone quiet under you? Then the ride waits
function watchBoard() {
  const there = boardPad.there; if (there !== boardThere) { boardThere = there; boardShown(); } if (!fit) board.poll();
  if (mode === 'ride' && boarded() && board.gone > 1200) { boardLost = true; show('pause'); } if (boardLost && mode === 'pause') boardNote(board.live || there && board.dropped ? 'Your board is back. Stand on it, then keep riding.' : 'Your board has gone quiet. Check it’s switched on, or keep riding with the keys.');
}

// --- Input
const keys = {}, MAP = { KeyV: 'back', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'j', ShiftLeft: 'run', ShiftRight: 'run', KeyX: 'run' };
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = MAP[e.code]; if (k && e.isTrusted) thumbs.use(false);
  if (fit) { if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) closeFit(false); } return; }
  if (listFrom) { if (e.code === 'Escape' || e.code === 'KeyG' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) closeGoals(); } return; }
  if (barAt) { if (e.code === 'Escape' || e.code === 'KeyE') { e.preventDefault(); if (!e.repeat) closeBar(); } return; }
  if (abed && mode === 'ride') { if (['Escape', 'KeyE', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); if (!e.repeat) nudge(); return; } if (e.code !== 'KeyM' && e.code !== 'KeyN') return; }
  if (homeOn) { if (e.code === 'Escape' || e.code === 'KeyE') { e.preventDefault(); if (!e.repeat) closeHome(); } return; }
  if (photo.on) { const q = { l: k, r: k, u: k, d: k }[k] || { Equal: 'in', NumpadAdd: 'in', Minus: 'out', NumpadSubtract: 'out' }[e.code]; if (e.code === 'Escape' || e.code === 'KeyK' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) kept ? shutKept() : closePhoto(); } else if (q && !kept) { keys[q] = true; e.preventDefault(); } else if ((e.code === 'Enter' || e.code === 'Space') && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); if (!e.repeat) takePhoto(); } if (!['KeyC', 'KeyN', 'KeyM', 'KeyO'].includes(e.code)) return; }
  if (shopFrom) { if (e.code === 'Escape' || e.code === 'KeyB' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) closeShop(); } return; }
  if (e.code === 'KeyB' && !e.repeat) { openShop(); return; }
  if (e.code === 'KeyG' && !e.repeat) { openGoals(); return; }
  if (mode === 'ride') { if (k) { keys[k] = true; e.preventDefault(); } else if (e.code === 'Escape' || e.code === 'KeyP') show('pause'); else if (e.code === 'KeyR' && !e.repeat) drop(); else if (e.code === 'KeyT' && !e.repeat) toggleMap(); else if (e.code === 'KeyE' && !e.repeat) useSled(); else if (e.code === 'KeyF' && !e.repeat) useBoots(); else if (e.code === 'KeyQ' && !e.repeat) useRace(); }
  else if (mode === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); carryOn(); }
  if (e.code === 'KeyK' && !e.repeat && (mode === 'ride' || mode === 'pause')) { openPhoto(); return; }
  if (e.code === 'KeyO' && !e.repeat) togglePace();
  if (e.code === 'KeyC' && !e.repeat) nextSky();
  if (e.code === 'KeyN' && !e.repeat) setMusic(!musicOn);
  if (e.code === 'KeyM' && !e.repeat) { muted = !muted; sound?.mute(muted); } });
addEventListener('keyup', e => { const k = MAP[e.code]; if (k) keys[k] = false; if (/Equal|Add/.test(e.code)) keys.in = false; if (/Minus|Subtract/.test(e.code)) keys.out = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'ride') show('pause'); });
$('drop').onclick = drop; $('again').onclick = drop; $('restart').onclick = drop; $('resume').onclick = () => { wake(); carryOn(); }; for (const b of document.querySelectorAll('[data-light]')) b.onclick = () => setLight(b.dataset.light); for (const b of document.querySelectorAll('[data-weather]')) b.onclick = () => setWeather(b.dataset.weather, mode !== 'ride');
for (const b of document.querySelectorAll('[data-goals]')) b.onclick = openGoals; $('goalsclose').onclick = closeGoals; for (const b of document.querySelectorAll('button[data-shop]')) b.onclick = openShop; $('shopclose').onclick = closeShop; $('barclose').onclick = closeBar; $('homeclose').onclick = closeHome; for (const b of document.querySelectorAll('[data-home]')) b.onclick = fromHome; $('walkoff').onclick = () => { show('ride'); useBoots(); };
// Photo mode, from the pause screen or K. Everything on the mountain is held still by the pause
const Qp = {}, eyeAt = { x: 0, y: 0, z: 0 }, aim = p => { eyeAt.x = p.x; eyeAt.z = p.z; eyeAt.y = p.y + (player.sled?.K.cat ? 1.8 : player.lift?.phase === 'ride' ? 1.6 : 1); return eyeAt; }, apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
const roof = (x, y, z) => walled(x, z) || inBuilding(x, z, .3, (b, q) => q.kind !== 'chalet' || b.top < 1) || denNear(x, z, 34) && y < DEN.y + 2.5 && denSolid(x, y, z, world.sample(x, z, Qp).h);
const photo = new Photo(canvas, (o, dx, dy, dz, far) => { if (!player.walk && !denNear(o.x, o.z, 60) && player.air) return far; for (let t = .4; t < far; t += .2) if (roof(o.x + dx * t, o.y + dy * t, o.z + dz * t)) return Math.max(.5, t - .35); return far; }, (x, z) => inDen(x, z) && player.den ? DEN.y + denFloor(...toDen(x, z)) + .3 : world.sample(x, z, Qp).h + .3);
const saver = Promise.resolve(window.claude?.use?.('downloads')).catch(() => null);   // the Claude app hands files over itself
let kept = null, taking = false, shots = 0, noteT = 0;
function photoNote(t) { $('photonote').textContent = t; clearTimeout(noteT); if (t) noteT = setTimeout(() => { $('photonote').textContent = photoHow(); }, 3200); }
const photoHow = () => thumbs.on ? 'Drag to look around. Pinch to move closer.' : 'Drag or use ← → ↑ ↓ to look around. Scroll, or + and −, to move closer.';
function openPhoto() { if (simple || photo.on || abed || shopFrom || listFrom || barAt || homeOn || lining || (mode !== 'ride' && mode !== 'pause')) return; if (mode === 'ride') show('pause'); const a = acc / H, q = player.prev; photo.start(cam, aim({ x: q.x + (player.x - q.x) * a, y: q.y + (player.y - q.y) * a, z: q.z + (player.z - q.z) * a })); photoNote(''); $('photonote').textContent = photoHow(); $('photobar').hidden = false; document.body.dataset.photo = ''; $('photosave').focus({ preventScroll: true }); }
function closePhoto() { if (!photo.on) return; shutKept(); photo.stop(); $('photobar').hidden = true; delete document.body.dataset.photo; for (const k in keys) keys[k] = false; camera(.001, player); $('photo').focus({ preventScroll: true }); }
function photoPad(p, b) { const dead = v => Math.abs(v || 0) > .15 ? v : 0, w = n => padWas[n], now = { dl: b(14) > .5, a: b(0) > .5, e2: b(1) > .5, st: b(9) > .5 }; if (!photo.on) openPhoto(); else if (now.dl && !w('dl') || now.e2 && !w('e2') || now.st && !w('st')) kept ? shutKept() : closePhoto(); else if (now.a && !w('a')) setTimeout(takePhoto); photo.pad.x = dead(p.axes[0]) || dead(p.axes[2]); photo.pad.y = dead(p.axes[1]) || dead(p.axes[3]); photo.pad.z = b(6) - b(7); padWas = now; }
// Drawn once more at full sharpness and handed over before the screen shows it
function takePhoto() {
  if (!photo.on || taking || kept) return; taking = true; const was = pace.ratio, gl = renderer.getContext(); pace.ratio = Math.max(was, Photo.dense(innerWidth, innerHeight, Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), renderer.capabilities.maxTextureSize), gpu.slow)); clearTimeout(noteT); $('photonote').textContent = 'Saving…';
  const done = blob => { setTimeout(() => { taking = false; }, 500); if (!blob) return photoNote('That picture couldn’t be saved. Try again.'); const d = new Date(), two = n => String(n).padStart(2, '0'), name = `untracked-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.jpg`; if (!muted) sound?.beep?.(); shots++; keepPhoto(blob, name); };
  try { sharpen(); draw(0); canvas.toBlob(done, 'image/jpeg', .93); } catch { done(null); } finally { pace.ratio = was; sharpen(); draw(0); }
}
// An iPhone has no downloads worth the name, so there the picture comes up to be shared, or held down and saved
async function keepPhoto(blob, name) {
  const save = apple ? null : await Promise.race([saver, new Promise(r => setTimeout(r, 1500))]); if (save) return save.save({ filename: name, data: blob }).then(() => photoNote('Photo saved.'), () => photoNote('The photo wasn’t saved.'));
  const url = URL.createObjectURL(blob); if (!apple) { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); return photoNote('Saved to your downloads.'); }
  kept = { url, file: new File([blob], name, { type: 'image/jpeg' }) }; $('keptpic').src = url; let can = false; try { can = !!navigator.canShare?.({ files: [kept.file] }); } catch {} $('keptshare').hidden = !can; $('kept').hidden = false; $(can ? 'keptshare' : 'keptclose').focus({ preventScroll: true });
}
function shutKept() { if (!kept) return; URL.revokeObjectURL(kept.url); kept = null; $('kept').hidden = true; $('keptpic').removeAttribute('src'); $('photosave').focus({ preventScroll: true }); }
$('photo').onclick = openPhoto; $('photodone').onclick = closePhoto; $('photosave').onclick = takePhoto; $('keptclose').onclick = shutKept; $('keptshare').onclick = () => { if (kept) navigator.share({ files: [kept.file] }).then(shutKept, e => { if (e?.name !== 'AbortError') $('keptshare').hidden = true; }); };
let musicOn = store.get('fall-line-music') !== 'off';
function setMusic(v) { musicOn = v; store.set('fall-line-music', v ? 'on' : 'off'); for (const b of document.querySelectorAll('[data-music]')) { b.setAttribute('aria-pressed', v); b.textContent = v ? 'Music on' : 'Music off'; } }
for (const b of document.querySelectorAll('[data-music]')) b.onclick = () => setMusic(!musicOn); setMusic(musicOn);
let padWas = {}, tiltT = 0;
function readInput() {
  watchBoard();
  const i = { steer: (keys.r ? 1 : 0) - (keys.l ? 1 : 0), tuck: keys.u ? 1 : 0, brake: keys.d ? 1 : 0, jump: !!keys.j, run: !!keys.run, look: !!keys.back, grab: !!keys.run, tip: (keys.u ? 1 : 0) - (keys.d ? 1 : 0), flip: (keys.u ? 1 : 0) - (keys.d ? 1 : 0) }; let pads = []; try { pads = navigator.getGamepads?.() || []; } catch {}
  for (const p of pads) { if (!p || !p.connected || fit || (wantBoard || boardMute) && isBoard(p)) continue; const x = p.axes[0] || 0, b = n => p.buttons[n]?.value || 0; if (photo.on || b(14) > .5 && !padWas.dl && !shopFrom && !listFrom && !barAt && !homeOn && (mode === 'ride' || mode === 'pause')) { photoPad(p, b); break; } if (Math.abs(x) > .12) i.steer = Math.sign(x) * ((Math.abs(x) - .12) / .88) ** 1.2; i.tuck = Math.max(i.tuck, b(7)); i.brake = Math.max(i.brake, b(6)); i.jump ||= b(0) > .5; i.run ||= b(7) > .85; i.look ||= b(10) > .5; { const gx = p.axes[2] || 0, gy = p.axes[3] || 0; if (Math.hypot(gx, gy) > .55) { i.grab = true; i.tip = gy < -.5 ? 1 : gy > .5 ? -1 : 0; } } if (b(7) > .5) i.flip = 1; else if (b(6) > .5) i.flip = -1;
    const st = b(9) > .5, a = b(0) > .5, y = b(3) > .5, x2 = b(2) > .5, e2 = b(1) > .5, l1 = b(4) > .5, bk = b(8) > .5, rb = b(5) > .5, du = b(12) > .5, dd = b(13) > .5, dr = b(15) > .5; if (dr && !padWas.dr && !barAt && !homeOn && !shopFrom && !listFrom) { if (mode === 'ride') useRace(); else if (mode !== 'pause' && home.owned) fromHome(); } if (barAt || homeOn) { if (e2 && !padWas.e2) homeOn ? closeHome() : closeBar(); else if (a && !padWas.a) document.activeElement?.click?.(); else if (du && !padWas.du || dd && !padWas.dd) { const l = [...$(homeOn ? 'home' : 'bar').querySelectorAll('button')], n = l.indexOf(document.activeElement) + (dd ? 1 : -1); l[(n + l.length) % l.length].focus(); } padWas = { dl: b(14) > .5, st, a, y, x2, e2, l1, bk, rb, du, dd, dr }; break; } if (shopFrom || rb && !padWas.rb && !listFrom) { if (!shopFrom) openShop(); else if (rb && !padWas.rb || e2 && !padWas.e2) closeShop(); else if (a && !padWas.a) document.activeElement?.click?.(); else if (du && !padWas.du || dd && !padWas.dd) { const l = [...$('shop').querySelectorAll('button')], n = l.indexOf(document.activeElement) + (dd ? 1 : -1); l[(n + l.length) % l.length].focus(); } padWas = { dl: b(14) > .5, st, a, y, x2, e2, l1, bk, rb, du, dd, dr }; break; } if (bk && !padWas.bk || listFrom && e2 && !padWas.e2) { if (listFrom) closeGoals(); else openGoals(); padWas = { dl: b(14) > .5, st, a, y, x2, e2, l1, bk, dr }; break; } if (listFrom) { padWas = { dl: b(14) > .5, st, a, y, x2, e2, l1, bk, dr }; break; } if (l1 && !padWas.l1 && mode === 'ride') useBoots(); if (e2 && !padWas.e2 && mode === 'ride') useSled(); if (x2 && !padWas.x2) nextSky(); if (y && !padWas.y && mode === 'ride') toggleMap(); if (st && !padWas.st) { if (mode === 'ride') show('pause'); else if (mode === 'pause') show('ride'); else drop(); } else if (a && !padWas.a && (mode === 'title' || mode === 'end')) drop(); padWas = { dl: b(14) > .5, st, a, y, x2, e2, l1, bk, rb, du, dd, dr }; break; }
  thumbs.update(mode === 'ride' && !barAt && !homeOn && !shopFrom && !listFrom && !abed, !!player.walk, tilted()); thumbs.add(i);
  if (mode === 'ride' && boarded()) { const now = performance.now(), d = board.read(player, Math.min(.1, (now - tiltT) / 1000), !!dares.offer); tiltT = now; if (d) { if (d.nod) useRace(); return mix(i, d); } }
  else if (mode === 'ride' && tilted()) { const now = performance.now(), d = tilt.read(player, Math.min(.1, (now - tiltT) / 1000), !!dares.offer); tiltT = now;
    if (d) { if (d.nod) useRace(); const { steer, tuck, brake, flip, tip } = i, by = i.held; Object.assign(i, d, { jump: i.jump || d.jump, grab: i.grab, run: i.run, look: i.look }); if (thumbs.jump) delete i.snap, i.calm = false; if (by) Object.assign(i, { steer, tuck, brake, flip, tip, direct: false, twist: 0, cut: 0 }); } }
  return i;
}

// --- Simulation at a fixed 120 steps a second
// Skiing into someone hard puts you both down; a brush just slows you
function onHit(rel, p) { if (player.walk) { player.kx += p.vx * .4; player.kz += p.vz * .4; return; } if (rel > 6 && !player.safe && !player.fall) crash(player, rel > 11 ? 'cart' : 'wash'); else { player.vx = player.vx * .6 + p.vx * .3; player.vz = player.vz * .6 + p.vz * .3; } }
const wildFx = { spray, tracks, roar: (d, v, hurt) => { if (!muted) sound?.roar?.(d, v, hurt); }, flutter: d => { if (!muted) sound?.flutter?.(d); }, thump: v => { if (!muted && sound?.c) sound.thump(v, .8); } };
function felled() { goals.win('squatch'); goals.hear('squatch'); if (simple) goals.won.length = 0; wonT = Math.min(wonT, 0) + .9; wonHold = true; if (!goals.won.length) downT = 1.1; }
const still = { steer: 0, tuck: 0, brake: 0 }, H = 1 / 120, brakeAll = { steer: 0, brake: 1, tuck: 0 };
// On the lift: no board, no boots, just the seat. The mountain carries on below
const away = { x: 0, y: 0, z: 0, vx: 0, vz: 0, heading: 0 };
function flight(input) {
  const was = here(), e = heli.step(player, crew, H, input); if (e) change('on', was);
  if (e === 'out') { needling = true; runTime = Math.max(runTime, 30); for (const c of crew) { c.lead = dropLead(c, heli.top); c.wait = 1; } tell(player.walk ? 'F puts your board on. It’s all yours' : 'All yours. Follow the open snow down', 5); }
}
function liftRide(input) {
  player.dig *= Math.exp(-H * 6); player.digV = 0;
  belly.step(player, H); if (player.lift.heli) flight(input); else if (player.lift.bus) busRide(input); else if (player.lift.tow) { if (tows.ride(player, input, H)) { player.heading0 = player.heading; gather(crew, player, world); } } else if (lifts.ride(player, input, H) === 'top') { goals.win('lift'); goals.hear('lift'); player.heading0 = lifts.list[0].up; gather(crew, player, world); if (player.walk) walked = 0; }
  sleds.step(player.lift?.phase === 'chair' ? away : player); const up = player.lift?.phase === 'chair' || !!player.lift?.heli || player.lift?.phase === 'ride'; away.z = player.z; away.x = up ? 900 : player.x; resort.traffic.update(H, up ? away : player, up ? () => {} : onHit, sleds.list); const all = riders.concat(resort.traffic.p.filter(q => Math.abs(q.z - player.z) < 160));
  for (const c of crew) if (heli.crewSet && heli.busy() || player.lift?.bus && c.lead?.woods) { c.input.steer = c.input.tuck = 0; c.input.brake = 1; const h = c.heading; step(c, c.input, world, H); c.heading = h; c.vx = c.vz = 0; } else stepCrew(c, player, all, world, H); tracks.guests(resort.traffic.p, player); riders.forEach((r, i) => tracks.add(i, r)); runTime += H;
}
let lookBack = 0, wantBack = false;
function simulate(input) {
  wantBack = !!input.look && mode === 'ride' && !player.lift && !barAt && !homeOn;
  for (const r of riders) { r.prev.x = r.x; r.prev.y = r.y; r.prev.z = r.z; r.prev.dig = r.dig; }
  lifts.tick(H, player.lift?.tow ? null : player); tows.tick(H, player); if (mode === 'ride') { const e = races.step(player, crew, H); if (e) raced(e); } lead(player, H);
  if (!player.lift?.heli) heli.step(player, crew, H); if (!player.lift?.bus) shuttle.step(player, H); if (player.lift) liftRide(input); else if (mode === 'ride' || mode === 'end') {
    const done = player.z > END_Z && !player.sled && !player.walk; let inp = done ? { ...input, tuck: 0, brake: 1, jump: false } : input; belly.step(player, H);
    if (races.held) inp = brakeAll; if (homeOn || abed) inp = still; else if (barAt) { inp = still; player.heading = wrap(player.heading + wrap(barAt.rot + Math.PI - player.heading) * Math.min(1, H * 5)); } else inp = belly.blur(inp, player, H);
    const w = tracks.whose(player.x, player.z, 0); player.packed += ((w > 0 && player.snow.powder > .3 ? 1 : 0) - player.packed) * H * 6;
    if (w > 0 && !player.air) { follow = w; followT = .7; } else if ((followT -= H) < 0) follow = -1;
    const oz = player.z; if (player.sled) drive(player, inp, world, H); else if (player.walk) { player.dig = player.digV = 0; if (!abed) stroll(player, inp, world, H); } else if (!races.held) step(player, !player.air && player.speed < 4 && !inp.tuck && !inp.jump && !simple && (lifts.near(player) || tows.near(player)) ? { ...inp, brake: Math.max(inp.brake || 0, .3) } : inp, world, H); if (holdLine(player, oz, H, world) && !(turnedT > runTime)) { turnedT = runTime + 6; tell(simple ? 'This is as high as you can ride' : 'It’s heli only above this line. The helicopter leaves from beside the lift', 4); } { const on = player.sled; sleds.step(player); if (on && !player.sled) { player.heading0 = player.heading; gather(crew, player, world); } } if (player.sled?.K.cat) combing.step(player); else combing.open = false; if (beast.hit(player, wildFx) && mode === 'ride') felled(); resort.traffic.update(H, player, onHit, sleds.list); const all = riders.concat(sleds.list.filter(s => Math.abs(s.z - player.z) < 160), resort.traffic.p.filter(q => Math.abs(q.z - player.z) < 160));
    for (const c of crew) { if (races.held) continue; stepCrew(c, player, all, world, H); if (regroup(c, player, world, H)) { c.prev.x = c.x; c.prev.y = c.y; c.prev.z = c.z; } }
    tracks.guests(resort.traffic.p, player); riders.forEach((r, i) => { tracks.add(i, r); if (r.landed > (r.land || 0)) r.land = r.landed * (1 - .6 * r.snow.powder); });
    if (mode === 'ride') { goals.step(player, H, world, follow, combing, lit === 'night'); outThere(H); if (simple) { goals.won.length = 0; tally.step(player, goals.turns, H); if (stuck.step(player, H)) helpOut(); } runTime += H; if (done && player.speed < 1.5) finish(); }
  } else { resort.traffic.update(H, player, () => {}); for (const r of riders) { const h = r.heading; step(r, brakeAll, world, H); r.heading = h; } }
}
const vertical = Math.round((world.sample(0, TOP_Z, {}).h - world.sample(PISTES[0](END_Z), END_Z, {}).h) / 10) * 10;
function finish() { if (simple) { $('endline').textContent = `${vertical.toLocaleString()} m of mountain behind you.`; $('tally').replaceChildren(...tally.lines().map(([k, v]) => { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = v; li.append(k, b); return li; })); return show('end'); } const t = goals.run.time, was = goals.earned; $('endline').textContent = (t ? `${vertical.toLocaleString()} m of mountain behind you in ${Math.floor(t / 60)} min ${Math.floor(t % 60)} s${t <= goals.best ? ', your best time yet' : ''}.` : 'You made it down to the valley.') + (was ? ` You earned ${cash(was)} on the way.` : '') + ' Look back up and find your line.'; show('end'); }

// How far back the camera sits: well back from a groomer, close in on foot and closer still with a wall behind you
// Beside the chair, but never through the towers in the middle of the line
function liftFar() { const s = Math.sin(camS.yaw - player.heading); return s < -.02 ? clamp(2.1 / -s, 2.2, 5) : 5; }
// The highest the camera can float here without its head in the cave roof
const Qc = {}; function denLift(x, z, y) { if (!inDen(x, z)) return y; const [u, w] = toDen(x, z), f = DEN.y + denFloor(u, w); while (y > f + 1.05 && denSolid(x, y + .12, z, 1e9)) y -= .08; return Math.max(y, f + .7); }
function eye(dt, p) { const K = player.sled?.K, ease = 1 - Math.exp(-dt * (player.lift?.phase === 'seat' && heli.phase === 'load' || heli.phase === 'wait' ? 1.2 : 2.6)); let far = K?.cat ? 10.5 : player.lift?.phase === 'ride' ? 11.5 : player.lift?.phase === 'seat' ? 12.5 : player.lift?.phase === 'chair' ? liftFar() : player.walk ? 3.9 : 4.7; camS.tall += ((K?.cat ? 5.2 : player.lift?.phase === 'ride' ? 3.9 : player.lift?.phase === 'seat' ? 3.6 : 2.05) - camS.tall) * ease;
  const s = Math.sin(camS.yaw), c = Math.cos(camS.yaw), inside = player.walk && (!!player.den || !!roomAt(p.x, p.z)), full = far; if (inside) far = 3.1; player.inside = (player.inside || 0) + ((inside ? 1 : 0) - (player.inside || 0)) * (1 - Math.exp(-dt * 3));
  if (player.walk || player.speed < 12) for (let t = .3; t < far; t += .2) { const x = p.x - s * t, z = p.z - c * t; let hit = walled(x, z) || inBuilding(x, z, .3, (b, q) => q.kind !== 'chalet' || b.top < 1); if (!hit && (player.walk || player.lift) && !player.air) world.near(x, z, 3, o => { if (o.rad > 1 && !o.bld && Math.hypot(o.x - x, o.z - z) < o.rad + .3) hit = true; }); if (hit) { far = Math.max(player.walk ? .35 : 1.4, t - .3); break; } }
  // In and around the cave: stop short of the rock, all the way up to where the camera floats
  if (denNear(p.x, p.z, 34) && p.y < DEN.y + 2.5) for (let t = .3; t < far; t += .15) { const x = p.x - s * t, z = p.z - c * t; if (denSolid(x, denLift(x, z, p.y + 1.2 + (camS.tall - 1.2) * Math.min(1, t / 1.6)), z, world.sample(x, z, Qc).h)) { far = Math.max(player.walk ? .4 : 1.4, t - .3); break; } }
  return camS.far += (far - camS.far) * (far < camS.far && (player.walk || far < full) ? 1 - Math.exp(-dt * 14) : ease); }
function camera(dt, p) {
  if (shopFrom) return shopView(dt, p); if (photo.on) return photo.update(dt, cam, aim(p), keys); if (abed?.bed && !window.fallLine?.view) return bedView();
  const v = player.speed, onLift = player.lift?.phase === 'chair' || player.lift?.phase === 'seat' || player.lift?.phase === 'tow' || player.lift?.phase === 'ride', tgt = player.lift ? player.heading + (onLift || player.lift.phase === 'off' ? player.lift.look : 0) : v > 2 && !player.sled && !player.walk ? Math.atan2(player.vx, player.vz) : player.heading;
  if (!camS.set) { camS.yaw = player.heading; camS.y = p.y; camS.set = true; camS.fov = 62; camS.pitch = -.4; }
  if (window.fallLine?.view) { const [o, l] = window.fallLine.view(p, player, crew); cam.up.set(0, 1, 0); cam.fov = 32; cam.position.set(...o); cam.lookAt(...l); cam.updateProjectionMatrix(); return; }
  if (mode === 'title') { const a = 2.62 + Math.sin(time * .07) * .10, x = p.x + Math.sin(a) * 8.6, z = p.z + 14 + Math.cos(a) * 12, h = world.sample(x, z, {}).h; cam.position.set(x, Math.max(h + 1.5, p.y + .2), z); cam.up.set(0, 1, 0); cam.fov = 50; cam.lookAt(p.x + 8, p.y - 7.5, p.z + 26); cam.updateProjectionMatrix(); return; }
  if (mode === 'end') { const a = time * .1, h = world.sample(p.x + Math.sin(a) * 9, p.z + Math.cos(a) * 9, {}).h; cam.position.set(p.x + Math.sin(a) * 9, Math.max(h, p.y) + 2.2, p.z + Math.cos(a) * 9); cam.up.set(0, 1, 0); cam.lookAt(p.x, p.y + 3, p.z); return; }
  camS.yaw = wrap(camS.yaw + wrap(tgt - camS.yaw) * (1 - Math.exp(-dt * (onLift ? 3 : player.air ? 1.5 : 3.1))));
  lookBack = clamp(lookBack + (wantBack ? dt : -dt) / .32, 0, 1);
  // The camera floats over the bumps instead of copying each one
  camS.sv = (camS.sv || 0) + (player.vy - (camS.sv || 0)) * (1 - Math.exp(-dt * 5)); camS.sy = (camS.sy ?? p.y) + camS.sv * dt; camS.sy += (p.y - camS.sy) * (1 - Math.exp(-dt * 7)); camS.sy = clamp(camS.sy, p.y - .45, p.y + .45);
  const slope = player.vy / Math.max(6, Math.hypot(player.vx, player.vz)); camS.pitch += (clamp(slope, -.9, player.sled ? .7 : onLift ? .25 : .15) - camS.pitch) * (1 - Math.exp(-dt * 2.6));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1, woozy = calm * (player.tipsy || 0), turned = lookBack * lookBack * (3 - 2 * lookBack), facing = Math.cos(turned * Math.PI), drift = camS.yaw + turned * Math.PI + woozy * .045 * Math.sin(time * .61), sx = Math.sin(drift), sz = Math.cos(drift), dist = eye(dt, p) + Math.min(v, 45) * .05, side = player.edge * .55 * facing;
  for (const k of ['x', 'y', 'z']) camS.off[k] *= Math.exp(-dt * 4); const { off } = camS;
  // Sit a little outside the turn so the carve opens up in front of you
  let x = p.x - sx * dist + sz * side, z = p.z - sz * dist - sx * side, y = camS.sy + camS.tall * (1 + .25 * turned) - camS.pitch * facing * dist * .92; { const h = world.sample(x, z, Qc).h; if (inDen(x, z) && p.y < DEN.y + 2.5 && (player.den || h > p.y + 1.2)) { const t = denLift(x, z, y); camS.duck = (camS.duck || 0) + (t - y - (camS.duck || 0)) * (1 - Math.exp(-dt * 9)); y += Math.min(camS.duck, t - y); } else { y = Math.max(y + (camS.duck || 0), h + 1.0); if (camS.duck) camS.duck *= Math.exp(-dt * 5); } }
  camS.y = y; if (player.land) { camS.shake = Math.min(1, camS.shake + player.land * .07); player.land = 0; }
  camS.shake = Math.max(camS.shake, slides.on ? .22 * slides.power * (1 - smooth(8, 70, slides.far)) : 0) * Math.exp(-dt * 5); const rough = calm * (player.air ? 0 : clamp((v - 7) / 20, 0, 1) * (.010 + .014 * (player.snow.rough || 0) + .02 * player.skid) + camS.shake * .10), j = f => Math.sin(time * f) * Math.sin(time * f * .37 + 1.3);
  cam.position.set(x + off.x + j(41) * rough, y + off.y + j(53) * rough, z + off.z + j(47) * rough);
  camS.roll += (player.edge * -.13 * calm * facing - camS.roll) * (1 - Math.exp(-dt * 6)); cam.up.set(0, 1, 0);
  cam.lookAt(p.x + off.x + sx * 5, camS.sy + off.y + camS.tall * .37 + camS.pitch * facing * 5 * .8, p.z + off.z + sz * 5); cam.rotateZ(camS.roll + woozy * .032 * Math.sin(time * .83 + 1));
  camS.fov += (62 + 22 * smooth(5, 25, v) * (calm || .4) - camS.fov) * (1 - Math.exp(-dt * 3)); cam.fov = cam.aspect < .9 ? 2 * Math.atan(Math.tan(camS.fov * Math.PI / 360) * Math.min(1.35, .9 / cam.aspect)) * 180 / Math.PI : camS.fov; cam.updateProjectionMatrix(); barView(dt, p);
}

const marks = [...CREW, { name: '', color: 0xe8641e }].map(c => { const d = document.createElement('div'); d.className = 'mark'; d.innerHTML = `<i style="background:#${c.color.toString(16)}"></i><b>${c.name}</b><span></span>`; $('marks').append(d); return { d, s: d.lastChild }; }), pv = new THREE.Vector3();
const map = new TrailMap($('map'), world, CREW); { const show = () => resort.village.print(map.base); show(); document.fonts?.ready?.then(show).catch(() => {}); }
// T goes round: the stretch you're on, the whole mountain, none
let mapMode = ['off', 'full'].find(m => m === store.get('fall-line-map')) || 'near'; function setMap(m) { mapMode = m; $('map').hidden = m === 'off'; map.size(m === 'full'); $('map').classList.toggle('full', m === 'full'); store.set('fall-line-map', m); hudT = 0; }
function toggleMap() { setMap({ near: 'full', full: 'off', off: 'near' }[mapMode]); }
let hudT = 0, parkT = 0, trickT = 0; setMap(mapMode);
function hud(dt) {
  const W = innerWidth, Hh = innerHeight; hudT -= dt; if (hudT < 0) { hudT = .1; $('kmh').textContent = Math.round(player.speed * 3.6); if (!$('map').hidden) map.draw(player, crew, sleds.list, beast, heli, patrol, shuttle); }
  const noMap = $('map').hidden || thumbs.on, mapW = noMap ? 0 : $('map').offsetWidth + 20;
  const placed = [], mapTop = noMap ? Hh : Hh - 24 - $('map').offsetHeight, low = Math.min(Hh * .46, mapTop - 118);
  const T = patrol.target(player), job = T && { ...T, y: world.sample(T.x, T.z, {}).h, job: true }; if (!job) marks[3].d.hidden = true; else if (marks[3].n !== T.name) { marks[3].n = T.name; marks[3].d.children[1].textContent = T.name; marks[3].w = undefined; }
  (job ? [...crew, job] : crew).forEach((c, i) => { const m = marks[i], { d, s } = m, dist = Math.hypot(c.x - player.x, c.z - player.z); pv.set(c.x, c.y + 2.35, c.z).applyMatrix4(cam.matrixWorldInverse); const behind = pv.z > 0, side = pv.x; pv.applyMatrix4(cam.projectionMatrix); const w = (m.w ??= d.offsetWidth) / 2 + 14;
    let x = (pv.x * .5 + .5) * W, y = (-pv.y * .5 + .5) * Hh, off = behind || x < 0 || x > W || y < 30 || y > Hh - 60; if (off) { x = (behind ? side : pv.x) < 0 ? w : W - w; y = low + i * 36; } else { x = clamp(x, w, y > mapTop ? W - mapW - w - 10 : W - w); for (let k = 0; k < 3; k++) for (const q of placed) if (Math.abs(x - q.x) < w + q.w - 20 && Math.abs(y - q.y) < 30) y = q.y - 31; if (dist <= 600) placed.push({ x, y, w }); }
    d.hidden = dist > 600 && !c.job || !!player.inside && player.inside > .5; d.style.transform = `translate(${x | 0}px,${y | 0}px) translate(-50%,-100%)`; d.classList.toggle('off', off); d.classList.toggle('on', follow === i + 1); const t = follow === i + 1 ? 'on this line' : dist < 6 ? '' : (Math.round(dist / 5) * 5) + ' m' + (off && c.z < player.z - 8 ? ' back' : c.wait ? ', waiting' : ''); if (s.textContent !== t) { s.textContent = t; m.w = undefined; } });
  countT -= dt; $('count').classList.toggle('on', countT > 0 && !!races.on);
  if (player.trick) { const k = player.trick, n = ['', '', 'Double ', 'Triple '][k.flips] || ''; $('trick').textContent = (k.press ? [k.press > 0 ? 'Nose press' : 'Tail press', k.turn || ''] : [k.spin >= 180 ? k.spin : '', k.flips ? n + (k.dir > 0 ? 'front flip' : 'backflip') : k.spin >= 180 && k.spin % 360 === 0 && !k.grab ? 'spin' : '', GRABS[k.grab] || '', k.sw && k.spin % 360 ? 'to switch' : '']).filter(Boolean).join(' ').replace(/^./, c => c.toUpperCase()); player.trick = null; trickT = 1.8; } trickT -= dt; $('trick').classList.toggle('on', trickT > 0);
  if (!player.lift && parkT < 12 && hint >= 3 && (parkT > 0 || parkAt(player.x, player.z))) { parkT += dt; let T = simple && boarded() ? (parkT < 7 ? 'Dip your back foot up to the lip, then spring forward off it.' + (boardPad.twists ? ' Twist in the air to spin.' : '') : 'Ride straight at a rail and the board locks on.') : parkT < 7 ? 'Hold Space up to the lip and you spring off it. In the air, ↓ backflips, ↑ front flips, ← → spins (let go to finish at the next 180) and Shift grabs the board.' : 'Ride straight at a rail and the board locks on. ← → turns it sideways, Space pops off.'; if (thumbs.on) { thumbs.offer(''); T = thumbs.park(parkT < 7 ? 0 : 1, tilted()); } if ($('hint').textContent !== T) $('hint').textContent = T; $('hint').classList.toggle('on', parkT < 11.5); }
  if (hint < 3 && !player.lift && !slides.on && !player.walk) { const T = [['Hold ← or → to lean in. The longer you hold, the tighter it turns.', 0, 7], ['Let go, or switch sides, and the board springs you into the next one.', 8, 14], ['↑ tucks. ↓ slides to a stop. Space jumps. Leave the groomed snow whenever you like.', 16, 23]][hint]; if (boarded()) T[0] = ['Lean to carve. Further over, tighter turn.', 'Ease off, or lean the other way, and the board springs you into the next one.', 'Front foot tucks. Dip the back foot and spring forward to jump. ' + (boardPad.twists ? 'Twist it to slide and slow down.' : simple ? 'Turn across the hill to slow down.' : '↓ slides to a stop.')][hint]; else if (thumbs.on) { T[0] = thumbs.tip(hint, tilted()); if (runTime > T[1]) thumbs.offer(''); } const on = runTime > T[1] && runTime < T[2]; if (on && $('hint').textContent !== T[0]) $('hint').textContent = T[0]; $('hint').classList.toggle('on', on); if (runTime >= T[2]) hint++; }
  goalHud(dt); sledHint(dt);
}

// Money, the next few goals and the clock, top left. A finished goal gets a line of its own
let goalT = 0, wonT = 0, wonHold = false, downT = 0; const lines = [0].map(() => { const d = document.createElement('div'); d.innerHTML = '<span></span><b></b><i></i>'; $('next').append(d); return d; }), put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
function goalHud(dt) {
  if ((goalT -= dt) < 0) { goalT = races.on || dares.on || patrol.on || slides.on ? .1 : .2; put($('money'), cash(goals.money)); { const m = s => s > 90 ? Math.round(s / 60) + ' min' : 'about a minute'; put($('mood'), [belly.word && `${belly.word}, wears off in ${m(belly.left)}`, belly.fuel > 0 && `Fresh legs for ${m(belly.fuel)}`].filter(Boolean).join('. ')); } put($('clock'), goals.run.on && goals.run.t > 0 ? clock(goals.run.t) : goals.run.time ? clock(goals.run.time) : ''); const st = races.standing(player, crew); const ds = !st && (dares.status(player) || !slides.held && patrol.status(player) || slides.on && [slides.held ? 'Caught' : 'Avalanche', slides.held ? 'Tumbling' : slides.far < 400 ? `${Math.max(1, Math.round(slides.far))} m` : 'Breaking loose', '']); $('race').hidden = !st && !ds; $('next').hidden = !!st || !!ds; if (ds) { put($('place'), ds[0]); put($('versus'), ds[1]); put($('togo'), ds[2]); } if (st) { put($('place'), PLACE[st.place]); put($('versus'), st.gap === null ? `${CREW[st.who].name} has finished` : `${CREW[st.who].name} ${Math.round(st.gap)} m ${st.place ? 'ahead' : 'behind'}`); put($('togo'), `${(Math.round(st.left / 10) * 10).toLocaleString('en-US')} m to the finish`); put($('clock'), secs(st.t)); } const l = goals.next(1); lines.forEach((d, i) => { const g = l[i]; d.hidden = !g; if (!g) return; const n = goals.label(g); put(d.children[0], g.text + (n && g.need <= 20 ? ` (${n})` : '')); put(d.children[1], cash(g.pay)); const w = (goals.part(g) * 100).toFixed(0) + '%'; if (d.children[2].style.width !== w) d.children[2].style.width = w; }); }
  wonT -= dt; if (wonT < -.3 && goals.won.length) { const g = goals.won.shift(); put($('won').firstChild, g.text); put($('won').lastChild, '+' + cash(g.pay)); wonT = goals.won.length ? 2.2 : 3.6; goalT = 0; wonHold = false; if (!muted) sound?.chime?.(); } $('won').classList.toggle('on', wonT > 0 && !wonHold); if (downT > 0 && (downT -= dt) <= 0) { $('trick').textContent = 'Sasquatch down'; trickT = 2; }   // let you see it fly first
}
// Anything about the snowmobile goes in front of the other hints
let sledOn = false, rode = 0, walked = 99, idle = 0;
function sledHint(dt) {
  sledMsg -= dt; let t = ''; const n = !player.sled && !player.fall && !home.inside(player) && sleds.near(player);
  if (sledMsg > 0) t = sledText; else if (simple) { const o = dares.offer; t = dares.lineT > 0 ? dares.line : o ? `${CREW[o.i].name}: “${o.text}” Rock front, back, front to say yes` : ''; } else if (player.sled) { rode += dt; if (rode < 8) t = player.sled.K.cat ? '↑ drives, ↓ brakes and reverses, ← → steer. Space lifts or lowers the blade and tiller. E gets off.' : '↑ throttle, ↓ brake and reverse, ← → steer. E gets off when you stop.'; else if (player.speed < 1 && player.gas < .1) t = 'Press E to get off'; }
  else if (n && !player.lift && player.speed < 9 && runTime > 1) t = n.d < REACH ? (n.s.K.cat ? 'Press E to drive the groomer' : 'Press E to ride the snowmobile') : n.s.K.cat ? 'Get next to the groomer and press E to drive it' : 'Get next to the snowmobile and press E to ride it';
  else if (player.lift?.heli) { const R = player.lift; if (R.phase === 'seat' && heli.phase === 'fly' && (aboard += dt) < 9) t = `This time it’s ${heli.top.name}. Hold ↑ to get there faster, ← → look around`; else if (heli.phase === 'down') t = `Coming in to land at ${heli.top.name}`; }
  else if (heli.near(player) && player.speed < 9 && !races.on) t = fare() ? `Press E for a heli drop, ${cash(fare())}. The pilot picks the spot` : 'Press E for a heli drop. The pilot picks the spot, and the first one’s free';
  else if (player.lift?.bus) { if (player.lift.phase === 'ride' && (aboard += dt) < 8) t = 'Hold ↑ to get there faster. ← → look around'; }
  else if (shuttle.near(player) && player.speed < 9 && !races.on) t = shuttle.end === 'lodge' ? 'Press E for the shuttle to Backwoods, a quiet run through the trees' : 'Press E for the shuttle back to the lodge';
  else if (player.lift?.tow) { const R = player.lift; if (R.phase === 'go') t = `Joining the line for the ${R.L.l.name} T-bar. E steps out again`; else if (R.phase === 'wait') t = 'Waiting for a free bar. E steps out again'; else if (R.phase === 'row') t = 'Here it comes. Let it take your weight'; else if (R.phase === 'tow' && R.togo < 26) t = 'You let go in a moment'; else if (R.phase === 'tow' && (aboard += dt) < 10) t = 'Hold ↑ to speed the ride up. ← → look around. E lets go early'; }
  else if (player.lift) { const R = player.lift; if (R.phase === 'go') t = `Joining the line for the ${R.L.l.name} lift. E steps out again`; else if (R.phase === 'wait') t = R.left < 7 + R.L.H ? 'The next chair is yours' : 'Waiting for a chair with a free seat. E steps out again'; else if (R.phase === 'row') t = 'Sit back as the chair comes in'; else if (R.phase === 'off') t = R.walk ? 'F puts your board on' : 'You glide clear of the station, then it’s all yours'; else if (R.phase === 'chair' && (aboard += dt) < 9) t = 'Hold ↑ to speed the ride up. ← → look around'; else if (R.phase === 'chair' && R.togo < 65) t = 'Bar up. You get off in a moment'; }
  else if (races.held) t = 'Hold ↑ to push out of the start'; else if ((resultT -= dt) > 0 && races.last) t = resultText;
  else if (dares.lineT > 0) t = dares.line; else if (dares.offer) t = dares.prompt(); else if (patrol.lineT > 0) t = patrol.line; else if (patrol.offer) t = patrol.prompt();
  else if (!races.on && !player.lift && player.speed < 9 && patrol.post(player)) t = 'Press Q to ask the ski patrol for a job';
  else if (!patrol.on && races.near(player)) { const c = races.near(player); t = `Press Q to race the crew: ${c.name}, ${(Math.round((c.z1 - c.z0) / 10) * 10).toLocaleString('en-US')} m. ${cash(races.prize(c))} if you win`; }
  else if (atBar(player)) t = 'Press E to order';
  else if (abed) t = ''; else if (home.byBed(player) && !dares.on) t = 'Press E to sleep until morning';
  else if (home.near(player) && !dares.on && !((n?.d ?? 9) < REACH)) t = !home.owned ? 'Press E to look over the old cabin' : home.done ? 'Press E to swap boards' : 'Press E to do the place up, or swap boards';
  else if (lifts.near(player) && player.speed < 9 && !((n?.d ?? 9) < REACH)) t = `Press E to ride the ${lifts.near(player).l.name} lift up`;
  else if (tows.near(player) && player.speed < 9 && !((n?.d ?? 9) < REACH)) t = player.walk ? 'Press F to put your board on, then E for the T-bar' : `Press E to ride the ${tows.near(player).l.name} T-bar back up`;
  else if (!player.walk && !player.sled && player.speed < 6 && denNear(player.x, player.z, 24) && (([u, w]) => w > 0 && w < 12 && Math.abs(u) < 7)(toDen(player.x, player.z))) t = 'Press F to take your board off, then walk in. If you dare';
  else if (player.walk && rooms().some(s => { if (s.shut || Math.abs(s.x - player.x) > 25 || Math.abs(s.z - player.z) > 25) return false; const [u, w] = indoors(s, player.x, player.z); return Math.abs(u) < 6 && w > s.hd && w < s.hd + 8; })) t = 'Walk in through the door';
  else if (player.walk && (walked += dt) < 8) t = '↑ walks, hold Shift to run. ← → turn, Space hops. F puts your board back on.';
  idle = player.walk || player.sled || player.lift || player.speed > 1.5 ? 0 : idle + dt; if (!t && !simple && idle > 1.5 && runTime > 4) t = 'F takes your board off, so you can walk';
  if (t) t = say(t); else if (thumbs.on && sledOn) thumbs.offer('');
  if (t) { if ($('hint').textContent !== t) $('hint').textContent = t; $('hint').classList.add('on'); sledOn = true; } else if (sledOn || player.lift) { $('hint').classList.remove('on'); sledOn = false; }
}

// Everything there is, drawn once onto a single pixel while the loading screen is up. Left until it first comes into view, each thing holds up a frame
function warm() {
  const undo = [], seen = new Set(); S.scene.traverse(o => { const v = o.visible, m = o.layers.mask, f = o.frustumCulled, n = o.count, g = o.geometry; undo.push(() => { o.visible = v; o.layers.mask = m; o.frustumCulled = f; if (o.isInstancedMesh) o.count = n; }); o.visible = true; if (!g) return;
    const k = [o.material].flat().map(q => q.uuid) + (o.customDepthMaterial?.uuid || '') + (o.isInstancedMesh ? 'i' : '') + o.castShadow + o.receiveShadow, a = g.attributes.position; if (seen.has(k) && seen.has(a)) o.layers.mask = 0; seen.add(k).add(a); o.frustumCulled = false; if (o.isInstancedMesh) o.count = Math.min(1, o.instanceMatrix.count); });
  renderer.setViewport(0, 0, 1, 1); renderer.render(S.scene, cam); for (const u of undo) u(); sharpen();
}
let last = performance.now(), pacing = false, paceT = 0;
if (gpu.slow) { $('slow').hidden = false; pace.ratio = .55; sharpen(); }
function togglePace() { pacing = !pacing; paceT = 0; $('pace').hidden = !pacing; }
function frame(now) {
  const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, .08);
  // Trade sharpness for smoothness on slower machines, and back. Before drawing, or the frame would show blank
  if (mode !== 'pause' && !document.hidden && pace.tick(raw, pace.busy / 1000)) sharpen();
  const t0 = performance.now(); draw(dt); pace.busy += (performance.now() - t0 - pace.busy) * .05;
  if (pacing && (paceT -= raw) < 0) { paceT = .5; $('pace').textContent = `${pace.mid ? Math.round(1 / pace.mid) : '…'} frames a second\n${canvas.width} × ${canvas.height} pixels, ${Math.round(pace.ratio / pace.top * 100)}% sharpness\nGame code ${pace.busy.toFixed(1)} ms a frame\n${gpu.name}`; }
  requestAnimationFrame(frame);
}
const seat = { s: new THREE.Vector3(), X: new THREE.Vector3(), N: new THREE.Vector3(), H: new THREE.Vector3(), c: {}, q: {} };
function seatNow(r) { const { L, e, walk } = r.lift, th = lifts.now - e * L.H, c = lifts.chair(L, th, lifts.now, seat.c), q = lifts.seat(c, 0, seat.q); seat.s.set(q.x, q.y, q.z); seat.H.set(c.hx, 0, c.hz); seat.X.set(c.hz, 0, -c.hx); seat.N.set(0, 1, 0).addScaledVector(seat.H, c.nod).addScaledVector(seat.X, c.roll).normalize(); seat.X.crossVectors(seat.N, seat.H).normalize(); seat.H.crossVectors(seat.X, seat.N); seat.bar = lifts.bar(L, th); seat.walk = walk; return seat; }
function draw(dt) {
  const input = window.fallLine?.auto ? window.fallLine.auto(player) : readInput();
  if (mode !== 'pause') { time += dt; acc += dt; while (acc >= H) { simulate(input); acc -= H; } }
  const a = acc / H; lifts.blend(a); tows.blend(a); const P = riders.map(r => ({ x: r.prev.x + (r.x - r.prev.x) * a, y: r.prev.y + (r.y - r.prev.y) * a, z: r.prev.z + (r.z - r.prev.z) * a }));
  if (mode !== 'pause') { sleds.update(player, P[0], dt, time); combing.update(dt, tracks, pack); beast.update(player, dt, wildFx, mode === 'ride' && !player.lift && !player.walk && !races.on && !dares.on && !dares.offer && !patrol.on && !heli.busy() && player.z > -700 && player.z < END_Z - 900, lit === 'night'); heli.update(a, dt, time, spray, P[0]); shuttle.update(a, dt, time, spray, cam); patrol.update(a, dt, P[0], player); wild.update(dt, player, wildFx, mode === 'ride' && !player.lift && !player.walk && !player.fall && !races.on && !heli.busy() && beast.state !== 'hunt'); home.update(dt, cam, spray); }
  if (mode === 'ride') { slumber(dt); shed.update(dt, riders, world.gale || 0, S.snow, (d, v, mine) => { if (!muted && sound?.c && d < 45) sound.thump(mine ? 1.2 + v : .9 / (1 + d / 12), 1); }); }
  if (mode !== 'pause') { riders.forEach((r, i) => { const d = i ? Math.hypot(r.x - player.x, r.z - player.z) : 0; if (r.lift?.tow) tows.hold(r, P[i], models[i].S); models[i].g.visible = d < 700 && r.lift?.phase !== 'ride'; if (d < 700) { models[i].detail(d); if (r.sled) models[i].sit(r.sled, r, r.snow, dt, time); else if (r.lift?.phase === 'chair' || r.lift?.phase === 'seat') models[i].chair(r.lift.heli ? heli.seat(r, seat) : seatNow(r), r, dt, time); else if (!i && abed?.bed) home.rest(abed.bed, models[0].lie(abed.bed, r, dt, time)); else if (r.walk) { if (!i) models[0].serve(r.cup, makeCup, dt); models[i].walk(P[i], r, dt, time, (x, z) => floorAt(world, x, z, r.den)); } else { const dig = (r.prev.dig || 0) + (r.dig - (r.prev.dig || 0)) * a; models[i].pose(dig ? { ...P[i], y: P[i].y - dig } : P[i], r, r.snow, dt, time); } if (!i) models[0].settle(r.sled ? 's' + sleds.list.indexOf(r.sled) : r.lift?.phase === 'chair' ? 'l' : r.lift?.phase === 'seat' ? 'h' : abed?.bed ? 'z' : r.walk ? 'w' : 'b', r, dt); models[i].ankles(); } if (r.sled) spray.sled(r, dt); else if (d < 160 && mode !== 'title') spray.from(r, dt, i ? .55 : 1); }); for (const q of resort.traffic.p) spray.guest(q, player, dt); slides.update(dt, spray, tracks, cam.position, spray.u.uPx.value); spray.update(dt); camera(dt, P[0]); }
  if (mode === 'pause' && (shopFrom || photo.on)) camera(dt, P[0]);
  if (!player.walk) { models[0].serve(null, makeCup, dt); player.inside = 0; } if (mode !== 'pause') { sunMoves(mode === 'ride' || mode === 'end' ? dt : 0); if (mode === 'ride') weatherTurns(dt); pack.update(mode === 'title' ? 0 : dt, riders, S.snow, S.cover, light === 'day' ? hour : HOUR[light], mode === 'ride'); } resort.update(mode === 'pause' ? 0 : dt, cam, player, a); den.update(mode === 'pause' ? 0 : dt, time, cam, player, spray, tracks); if (window.fallLine?.focus) P[0] = { x: window.fallLine.focus[0], y: window.fallLine.focus[1], z: window.fallLine.focus[2] }; S.update(cam, pv.set(P[0].x, P[0].y, P[0].z), time, dt); night.update(dt, P[0], player, mode === 'title' ? [] : crew, resort.traffic.p, cam, wardrobe.look().head.lamp || 1, heli, shuttle); world.fresh = S.snow; world.gale = S.blow * (.75 + .45 * Math.sin(time * .5) * Math.sin(time * .23 + 1)); if (mode !== 'pause') plumes(spray, world, P[0], dt, S.blow); cam.updateMatrixWorld(); flakes.update(mode === 'pause' ? 0 : dt, cam, (player.den ? 1 - Math.min(1, player.inside * 1.2) : 1) * S.snow * (few.matches ? .4 : 1), canvas.width, canvas.height, S.blow * (few.matches ? .4 : 1)); if (mode === 'ride') hud(dt); if (sound) sound.den = player.den; sound?.update(player, mode === 'ride' || mode === 'end', resort.hum, S.snow, S.blow); sound?.rotor?.(heli.noise(player) * (1 - .8 * (player.inside || 0)), heli.spin, mode === 'ride'); sound?.rumble?.(mode === 'ride' && slides.on ? slides.power * (.35 + .65 / (1 + (slides.far / 28) ** 2)) : 0); sound?.music?.update(player, mode, musicOn && !muted, lit);
  renderer.render(S.scene, cam);
}
const den = new Den(S.scene, world, resort.inside), wild = new Wildlife(S.scene, world, Kit, shell, kitMat), home = new Home(S.scene, world, resort, sleds, Kit, kitMat, buildSecrets(S.scene, world).cabin); if (goals.home) { home.set(true, goals.home); map.home = home.room; } showHome();
setLight(light); setWeather(air, true); reset(); applyBoard(); $('bar0').style.width = '92%'; $('loadmsg').textContent = 'Waiting for the sun'; await tick();
warm(); draw(.016); $('load').hidden = true; show('title'); 
window.fallLine = { get simple() { return simple; }, setSimple, tally, stuck, readInput, photo, openPhoto, closePhoto, takePhoto, thumbs, tilt, board, boardPad, setBoard, get fit() { return fit; }, say, setTilt, pace, gpu, shuttle, patrol, useBus, goToBed, get abed() { return abed; }, den, DEN, toDen, fromDen, denWay, denSolid,  slides, pack, home, wild, openHome, closeHome, get hour() { return hour; }, set hour(h) { hour = h; }, get lit() { return lit; }, get sky() { return sky; }, turning, fromHome, buyHome, buyJob,  tows, heli, dares, useHeli, flight: () => heli, tell, lifts, races, useRace, night, lead, setMap, belly, openBar, closeBar, rooms, roomAt, indoors, toWorld, buy, menu, beast, wardrobe, openShop, closeShop, applyBoard, goals, openGoals, closeGoals, decks, S, sleds, combing, tracks, useSled, useBoots, models: () => models, resort, world, get s() { return { player, crew, mode, runTime, ratio: pace.ratio, info: renderer.info.render }; }, step: (n, inp) => { for (let i = 0; i < n; i++) simulate(inp(player)); }, draw, setLight, setWeather, drop, wrap, PISTES, cam, player: () => player };
if (!new URLSearchParams(location.search).has('hold')) requestAnimationFrame(t => { last = t; frame(t); });
