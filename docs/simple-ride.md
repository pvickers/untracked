# Simple ride

A way to play the whole mountain on a balance board without touching a key between the start gate and the valley. The keyboard or mouse is for setting up a run, never for riding it.

## Agreed

- **Same game, not a second one.** Same snow, physics and crew. It's offered when a balance board is connected, and the full game is one click away.
- **Title:** light, weather, music, board set-up and Drop in.
- **Riding:** carve, skid, stop, tuck, jump, spin, rails, and a crew dare accepted by rocking front, back, front. No prompt asks for a key. Lifts, buildings and machines are scenery.
- **A little faster:** you and the crew get fast wax (`wax` in `src/js/simple.js`), about 15% quicker top to valley. It lowers the snow and air's drag and nothing else, so turning and grip feel the same. The full game is unchanged.
- **On screen:** speed, the map and short hints. No money.
- **At the bottom:** time, best carve streak, longest jump, top speed and falls, then Ride again.
- **Your own progress is never touched.** Nothing done in a simple ride earns, spends or saves.
- Esc pauses, and so does losing the board.

## Not in the first version

Races, goals, other starting points, menus worked by the feet, and phone tilt.

## The ways considered

- **A mode in the same game** (chosen): one set of riding code, but new features need a look in both.
- **A separate game:** cleaner to share, but every fix is made twice.
- **Only hiding buttons:** quick, but prompts your feet can't answer would still turn up.

## Left to the builder

If you end up stopped against something and can't get moving, the screen dips to dark and the crew put you back on the run, as they do after an avalanche.
