// The light through a day, and weather that changes with it. Numbers only: scene.js turns them into what you see.
export const LIGHTS = {
  morning: { sun: [.80, .43, .40], sunCol: [5.6, 5.1, 4.35], zen: [.06, .22, .74], hor: [.52, .82, 1.24], amb: [.25, .39, .66], glow: [1.0, .9, .7], fog: 1 / 17000, exposure: .60 },
  golden:  { sun: [-.60, .27, .75], sunCol: [5.4, 3.0, 1.4], zen: [.10, .19, .42], hor: [.92, .60, .42], amb: [.25, .32, .52], glow: [1.6, .75, .28], fog: 1 / 12000, exposure: .76 },
  // The sun's place is taken by a high moon
  night:   { sun: [-.42, .52, .66], sunCol: [.30, .39, .62], zen: [.004, .008, .026], hor: [.022, .037, .080], amb: [.028, .043, .088], glow: [.05, .07, .11], fog: 1 / 14000, exposure: 1.05 },
};
// The same two suns behind snow cloud: no blue, soft shadows, and you can't see across the valley
export const SNOWING = {
  morning: { sunCol: [1.35, 1.38, 1.42], zen: [.60, .68, .78], hor: [.78, .85, .94], amb: [.56, .64, .76], glow: [.10, .10, .09], fog: 1 / 260, exposure: .84 },
  golden:  { sunCol: [1.55, 1.12, .78], zen: [.42, .43, .52], hor: [.80, .67, .60], amb: [.42, .43, .53], glow: [.34, .18, .08], fog: 1 / 260, exposure: 1.0 },
  night:   { sunCol: [.13, .16, .22], zen: [.018, .024, .040], hor: [.034, .044, .068], amb: [.052, .066, .100], glow: [.01, .01, .02], fog: 1 / 300, exposure: 1.15 },
};

// The day as a row of moments, each a clear sky and the same hour under snow cloud: [hour, sun, overhead, horizon, shade, glow, haze, exposure]
const M = LIGHTS, W = SNOWING, key = (h, l, w) => ({ h, l, w }), of = (sunCol, zen, hor, amb, glow, fog, exposure) => ({ sunCol, zen, hor, amb, glow, fog, exposure }), DARK = [0, 0, 0];
const dim = (w, k, sun = w.sunCol, e = w.exposure) => ({ ...w, sunCol: sun, zen: w.zen.map(v => v * k), hor: w.hor.map(v => v * k), amb: w.amb.map(v => v * k), glow: w.glow.map(v => v * k), exposure: e });
const KEYS = [
  key(5.0, { ...M.night }, { ...W.night }),
  key(5.5, of([.12, .15, .24], [.006, .012, .038], [.045, .055, .10], [.034, .050, .10], DARK, 1 / 14000, 1.05), dim(W.night, 1.2, [.05, .06, .09])),
  key(6.0, of(DARK, [.020, .040, .125], [.20, .16, .21], [.075, .100, .180], [.55, .24, .14], 1 / 14000, 1.0), dim(W.morning, .20, DARK, 1.08)),
  key(7.05, of(DARK, [.050, .100, .280], [.64, .43, .42], [.150, .190, .330], [1.15, .52, .30], 1 / 14000, .88), dim(W.morning, .52, DARK, .98)),
  key(7.9, of([4.2, 2.7, 1.55], [.070, .165, .45], [.80, .64, .60], [.225, .300, .505], [1.5, .82, .42], 1 / 14000, .71), dim(W.morning, .86, [1.1, .98, .86], .89)),
  key(9.5, M.morning, W.morning),
  key(12.4, of([5.9, 5.55, 4.95], [.055, .210, .72], [.54, .84, 1.25], [.265, .415, .70], [.90, .85, .72], 1 / 18000, .505), dim(W.morning, 1.06, [1.5, 1.5, 1.5], .81)),
  key(14.3, of([5.7, 4.75, 3.6], [.065, .215, .64], [.64, .78, 1.02], [.255, .380, .625], [1.15, .86, .56], 1 / 15500, .575), dim(W.morning, .97, [1.4, 1.32, 1.25], .87)),
  key(16.0, M.golden, W.golden),
  key(17.0, of([3.4, 1.45, .50], [.075, .135, .33], [.95, .50, .34], [.195, .235, .40], [1.75, .66, .22], 1 / 12000, .82), dim(W.golden, .74, [.95, .60, .40], 1.03)),
  key(17.6, of(DARK, [.050, .090, .245], [.64, .35, .31], [.145, .175, .31], [1.35, .50, .21], 1 / 12500, .91), dim(W.golden, .48, DARK, 1.08)),
  key(18.4, of(DARK, [.022, .040, .125], [.24, .16, .20], [.076, .100, .180], [.55, .22, .12], 1 / 13500, 1.0), dim(W.golden, .19, DARK, 1.12)),
  key(18.9, of([.12, .15, .24], [.008, .015, .046], [.052, .058, .105], [.038, .054, .105], DARK, 1 / 14000, 1.05), dim(W.night, 1.2, [.05, .06, .09])),
  key(19.4, M.night, W.night), key(29, M.night, W.night) ];
const lerp = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t, ease = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, MOON = LIGHTS.night.sun, unit = v => { const l = Math.hypot(...v); return v.map(q => q / l); };
const RISE = 7, SET = 17.4, UP = 18.2, DOWN = 6.2;   // when the sun comes and goes, and when the moon takes its place
const flat = v => { const l = Math.hypot(v[0], v[2]); return [v[0] / l, 0, v[2] / l]; };
// The sun swings from your left as you look downhill, over the valley, and down on your right
export function sunAt(h) { const az = (63 - 15.65 * (h - 9.5)) * Math.PI / 180, el = h < RISE || h > SET ? -12 * Math.min(1, h < RISE ? RISE - h : h - SET) : 37.6 * Math.sin(Math.PI * (h - RISE) / (SET - RISE)), e = Math.max(el, .4) * Math.PI / 180; return [Math.sin(az) * Math.cos(e), Math.sin(e), Math.cos(az) * Math.cos(e)]; }
// 0 by day, 1 when it's properly dark
export const darkness = h => h < 12 ? 1 - .5 * ease(5, DOWN, h) - .5 * ease(DOWN, 7.1, h) : .5 * ease(17.2, UP, h) + .5 * ease(UP, 19.3, h);
export function hourly(h) {
  h = ((h % 24) + 24) % 24; const H = h < 5 ? h + 24 : h; let i = 0; while (i < KEYS.length - 2 && H >= KEYS[i + 1].h) i++; const a = KEYS[i], b = KEYS[i + 1], t = (H - a.h) / (b.h - a.h), mix = k => { const o = {}; for (const n of ['sunCol', 'zen', 'hor', 'amb', 'glow', 'fog', 'exposure']) o[n] = lerp(a[k][n], b[k][n], t); return o; };
  const moon = h < DOWN || h > UP, s = sunAt(Math.min(18.9, Math.max(5.5, h))), k = h < 12 ? 1 - ease(5.5, 7, h) : ease(17.6, 19.1, h), S = flat(s), Q = flat(unit(MOON)), dark = darkness(h);
  return { hour: h, dark, clear: mix('l'), grey: mix('w'), sun: moon ? unit(MOON) : s, glowD: h < 5.5 || h > 18.9 ? unit(MOON) : s, ambD: S.map((v, j) => v + (Q[j] - v) * k), dusk: (1 - Math.min(1, s[1] * 2)) * (1 - dark) };
}
// What time it feels like: for the music, the goals and whatever comes out after dark
export const phaseOf = h => h < 6.2 || h > 18.2 ? 'night' : h > 14.9 ? 'golden' : 'morning';
export const HOUR = { morning: 9, golden: 15.6, night: 20 };
// Seconds an hour takes: the sun crosses in about nine minutes, and the night is shorter
export const pass = (h, dt) => (h + dt / (h > 19.4 || h < 5 ? 25 : 48)) % 24;

// Weather with a mind of its own: each kind lasts a while, then turns into something that could follow it
const NEXT = { clear: { wind: 3, snow: 3, cloud: 3, fog: 1.5 }, snow: { clear: 5, cloud: 2, wind: 2, fog: 1 }, fog: { clear: 4, snow: 2, cloud: 1.5 }, wind: { snow: 5, clear: 3, fog: 1 }, cloud: { clear: 5, snow: 2, wind: 1 } };
const LAST = { clear: [95, 180], snow: [85, 150], fog: [45, 80], wind: [65, 115], cloud: [90, 150] };
export class Changing {
  constructor(rnd = Math.random) { this.r = rnd; this.was = ''; this.on = false; }
  start(sky) { this.on = true; this.sky = sky; this.left = this.spell(sky) * (.4 + .5 * this.r()); }
  spell(s) { const [a, b] = LAST[s]; return a + (b - a) * this.r(); }
  // Returns the new weather when it turns. It avoids going straight back to what it just was
  step(dt) { if (!this.on || (this.left -= dt) > 0) return null; const o = Object.entries(NEXT[this.sky]).map(([k, w]) => [k, k === this.was && k !== 'clear' ? w * .3 : w]); let t = this.r() * o.reduce((a, q) => a + q[1], 0), n = o[0][0]; for (const [k, w] of o) if ((t -= w) <= 0) { n = k; break; } this.was = this.sky; this.sky = n; this.left = this.spell(n); return n; }
}
