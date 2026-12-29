// An original soundtrack, played live by the browser rather than from a recording.
// Everything is written ahead in 16th notes; how you ride opens and closes the layers.
import { clamp, smooth, rng } from './mountain.js';
const hz = m => 440 * 2 ** ((m - 69) / 12);
// Chords as MIDI notes, bass first. Each song has two sections of four chords, two bars a chord
const SONGS = {
  morning: { bpm: 100, parts: [[[35, 62, 66, 69, 73], [31, 59, 62, 66, 69], [38, 57, 61, 66, 69], [33, 57, 59, 64, 69]], [[31, 59, 62, 66, 71], [33, 61, 64, 69, 71], [35, 62, 66, 69, 74], [30, 57, 61, 64, 69]]], scale: [74, 76, 78, 81, 83, 85, 86] },
  golden: { bpm: 84, parts: [[[41, 57, 60, 64, 67], [36, 55, 59, 64, 67], [33, 55, 60, 64, 67], [31, 55, 59, 62, 69]], [[38, 57, 60, 65, 69], [41, 57, 60, 64, 69], [36, 55, 60, 64, 71], [31, 57, 60, 62, 67]]], scale: [72, 74, 76, 79, 81, 83, 84] },
  night: { bpm: 76, parts: [[[38, 57, 62, 65, 69], [34, 57, 62, 65, 70], [41, 60, 64, 65, 69], [36, 55, 60, 64, 67]], [[43, 58, 62, 65, 69], [38, 57, 60, 65, 69], [34, 57, 62, 65, 69], [33, 57, 61, 64, 67]]], scale: [74, 76, 77, 81, 82, 84, 86] },
};
export class Music {
  constructor(ctx, dest) {
    const c = this.c = ctx, G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.master = G(0, dest); this.tone = c.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 900; this.tone.Q.value = .4; this.tone.connect(this.master);
    this.pad = G(.5, this.tone); this.arp = G(0, this.tone); this.bass = G(0, this.tone); this.lead = G(.5, this.tone); this.kick = G(0, this.master); this.top = G(0, this.master);
    // Room: a few seconds of decaying noise; echo: dotted eighths
    const n = c.sampleRate * 2.6 | 0, ir = c.createBuffer(2, n, c.sampleRate), R = rng(9); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { lp += (R() * 2 - 1 - lp) * .35; d[i] = lp * (1 - i / n) ** 3; } }
    const room = c.createConvolver(); room.buffer = ir; room.connect(G(.55, this.tone)); this.room = room; this.pad.connect(G(.5, room)); this.lead.connect(G(.8, room)); this.top.connect(G(.10, room));
    this.echo = c.createDelay(1.5); const fb = G(.42, this.echo); this.echo.connect(fb); this.echo.connect(G(.45, this.tone)); this.echo.connect(G(.3, room)); this.arp.connect(this.echo); this.lead.connect(this.echo);
    const nb = this.noise = c.createBuffer(1, c.sampleRate / 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = R() * 2 - 1;
    this.R = rng(Date.now() & 65535); this.i = 0; this.next = 0; this.e = 0; this.song = SONGS.morning; this.riff = null;
  }
  note(type, f, t, len, vol, to, a = .005, det = 0) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setTargetAtTime(0, t + Math.max(a, len * .6), len * .22); o.connect(g).connect(to); o.start(t); o.stop(t + len * 1.9 + .05); }
  hit(t, len, vol, type, f) { const c = this.c, s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; q.type = type; q.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(q).connect(g).connect(this.top); s.start(t, this.R() * .2); s.stop(t + len + .02); }
  // One sixteenth note
  tick(t, d) {
    const R = this.R, i = this.i++, s = i % 16, bar = i / 16 | 0, two = i % 32, S = this.song, ch = S.parts[(bar >> 4) % 2][(bar >> 1) % 4], sw = s % 2 ? d * .14 : 0;
    if (!two) { for (const [k, m] of ch.slice(1).entries()) for (const e of [-7, 7]) this.note('sawtooth', hz(m), t, d * 31, .030, this.pad, .9, e + k); if (bar % 8 === 0) this.riff = Array.from({ length: 16 }, () => R() < .62 ? 1 + (R() * 4 | 0) : 0); }
    const n = this.riff?.[s]; if (n) this.note('triangle', hz(ch[n] + (s % 4 === 2 ? 24 : 12)), t + sw, d * 1.6, .13 * (s % 4 ? .7 : 1), this.arp);
    if ([0, 6, 10].includes(s) || (s === 14 && bar % 2)) { const m = ch[0] + (s === 10 ? 12 : 0); this.note('triangle', hz(m), t, d * 3, .34, this.bass, .012); this.note('sine', hz(m), t, d * 3, .20, this.bass, .012); }
    // Bell melody in the last bars of every phrase
    if (bar % 8 >= 4 && s % 4 === (bar % 2 ? 2 : 0) && R() < .55) { const at = this.at = clamp((this.at ?? 3) + (R() * 5 | 0) - 2, 0, S.scale.length - 1); this.note('sine', hz(S.scale[at]), t, d * 5, .13, this.lead, .008); this.note('sine', hz(S.scale[at]) * 2.01, t, d * 1.5, .03, this.lead, .004); }
    if (s === 0 || s === 8 || (s === 11 && bar % 4 === 3)) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(46, t + .11); g.gain.setValueAtTime(.62, t); g.gain.exponentialRampToValueAtTime(.001, t + .30); o.connect(g).connect(this.kick); o.start(t); o.stop(t + .32); }
    if (s === 4 || s === 12) { this.hit(t, .17, .26, 'bandpass', 1900); this.hit(t + .012, .10, .12, 'highpass', 4200); }
    if (s % 2 === 0 || R() < .35) this.hit(t + sw, s % 8 === 6 ? .13 : .045, s % 4 === 2 ? .13 : .07, 'highpass', 8200);
  }
  // Called every frame. mode: 'ride', 'pause' or 'end'
  update(r, mode, on, light) {
    const c = this.c, now = c.currentTime, set = (p, v, k) => p.setTargetAtTime(v, now, k), ride = mode === 'ride';
    set(this.master.gain, on ? (mode === 'pause' ? .34 : .62) : 0, on ? .6 : .15); if (!on) { this.next = 0; return; }
    const want = ride ? smooth(4, 23, r.speed) : 0; const dt = clamp(now - (this.last ?? now), 0, .2); this.last = now; this.e += (want - this.e) * (1 - Math.exp(-dt / (want > this.e ? 1.8 : 2.8)));
    const e = this.e, air = ride && r.air && !r.rail && r.airTime > .22, down = ride && r.fall > 0;
    set(this.tone.frequency, down ? 380 : mode === 'pause' ? 520 : air ? 9000 : 1500 * 6 ** e, down || air ? .07 : .35);
    set(this.arp.gain, smooth(.05, .4, e) * .8, .4); set(this.bass.gain, down ? 0 : smooth(.12, .45, e) * (air ? .25 : .9), air ? .05 : .15);
    set(this.kick.gain, down || air ? 0 : smooth(.25, .6, e) * .8, air || down ? .03 : .08); set(this.top.gain, down ? 0 : smooth(.35, .8, e) * (air ? .35 : .8), .06); set(this.pad.gain, 1.15 - .7 * e, .5);
    if (this.next < now) { this.next = now + .06; }
    while (this.next < now + .3) { if (this.i % 128 === 0) this.song = SONGS[light] || SONGS.morning; const d = 60 / this.song.bpm / 4; if (this.i % 128 === 0) this.echo.delayTime.setValueAtTime(d * 3, this.next); this.tick(this.next, d); this.next += d; }
  }
}
