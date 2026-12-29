// What the game is being played on. Asked once, before anything is built, so a phone can be given lighter work
const m = q => typeof matchMedia === 'function' && matchMedia(q).matches;
export const TOUCH = m('(pointer: coarse)') && (navigator.maxTouchPoints || 0) > 0;
export const PHONE = TOUCH && Math.min(screen.width, screen.height) < 560;
