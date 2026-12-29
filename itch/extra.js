// Only in the standalone version: full screen, the Home Screen on iPhones, and the credits
const $ = id => document.getElementById(id), all = q => document.querySelectorAll(q), root = document.documentElement;
const isFull = () => document.fullscreenElement || document.webkitFullscreenElement, canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
// iPhones let only videos fill the screen. A game opened from a Home Screen icon does too, and that has to be added from a tab of its own
const framed = window.top !== window, asApp = navigator.standalone === true, phone = /iPhone|iPod/.test(navigator.userAgent) && !canFull && !asApp;
const saved = () => { const o = {}; try { for (const k of Object.keys(localStorage)) if (k.startsWith('untracked-')) o[k] = localStorage.getItem(k); } catch {} return 'save=' + encodeURIComponent(JSON.stringify(o)); };
const ownTab = full => open(location.href.split('#')[0] + (full ? '#full-' : '#') + saved(), '_blank');
const label = () => { for (const b of all('[data-full]')) { b.hidden = !canFull && !phone; b.textContent = isFull() ? 'Leave full screen' : 'Full screen'; } };
async function flip() { try { if (isFull()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document); else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root, { navigationUI: 'hide' }); } catch {} label(); }
for (const b of all('[data-full]')) b.onclick = () => phone ? show($('homehow'), b) : flip();
// The browser keeps Esc to itself in full screen, so leaving it pauses the ride
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { label(); if (!isFull()) setTimeout(() => { if (document.body.dataset.mode === 'ride') dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' })); }, 90); });
label();
let box = null, from = null;
const show = (b, by) => { box = b; from = by; b.hidden = false; b.scrollTop = 0; b.querySelector('button.go').focus({ preventScroll: true }); }, close = () => { if (box) box.hidden = true; box = null; from?.focus({ preventScroll: true }); };
for (const b of all('[data-credits]')) b.onclick = () => show($('credits'), b);
$('creditsclose').onclick = $('homehowclose').onclick = close;
addEventListener('keydown', e => { if (!box) return; if (e.code === 'Escape') { e.preventDefault(); close(); } if (e.code !== 'Tab' && e.code !== 'Enter' && e.code !== 'Space') e.stopImmediatePropagation(); }, true);
$('ownfirst').hidden = !framed; $('homeown').onclick = () => ownTab(true);
if (phone) { const b = all('#title [data-full]')[0]; $('title').querySelector('[data-tilt]').after(b); // where it's seen without scrolling
  if (!framed) { // The icon opens the address as it is when it's added, so that carries the progress, from when the steps are read until the next ride
    let on = false; const put = s => { try { history.replaceState(null, '', location.pathname + location.search + s); } catch {} }; let last = '';
    setInterval(() => { if (!$('homehow').hidden) on = true; if (document.body.dataset.mode === 'ride') on = false; const s = on ? '#' + saved() : ''; if (s !== last) put(last = s); }, 250);
    if (window.wantsFull) show($('homehow'), b); } }
if (asApp) {
  // It can start before the screen has turned, and then taps land beside the buttons
  const fit = () => dispatchEvent(new Event('resize')); for (const t of [300, 900, 2000]) setTimeout(fit, t); addEventListener('orientationchange', () => { setTimeout(fit, 250); setTimeout(fit, 700); });
  // There's no way back from another page of the game here, so the licences open in place
  for (const a of all('a[href="LICENSES.txt"]')) a.onclick = async e => { e.preventDefault(); const p = $('licences'); if (!p.textContent) p.textContent = await fetch('LICENSES.txt').then(r => r.text()).catch(() => ''); p.hidden = false; };
}
// Some phones never pass movement on to a page inside another site. In a tab of its own the game gets it
const tilt = window.untracked?.tilt, begin = tilt?.start.bind(tilt), own = on => { for (const b of all('[data-own]')) b.hidden = !on; };
if (tilt && framed) tilt.start = async () => { const ok = await begin(); own(!ok); return ok; };
for (const b of all('[data-own]')) b.onclick = () => ownTab(false);
