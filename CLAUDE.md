# Untracked

A freeride snowboarding game for the browser, in plain JavaScript with Three.js. It's played mainly in Chrome on a computer, and also on phones. Players get it from itch.io.

## Commands

- `npm start`: play the source at http://localhost:8080
- `npm test`: physics, balance board, simple ride, collisions, resort and full runs. Look for `FAIL` lines as well as the exit code
- `npm run build`: make the itch.io zip, with the version from `package.json`
- `npm run test:packaged -- <mode>`: play the built zip in a browser. Modes: `desk`, `phone`, `ios`, `iosold`, `home`, `homeapp`, `file`. Run two at most at once. Needs Playwright (see README)

## Design rules

- Freeriding and the feel of carving come first. Parks are extra.
- Keep the screen uncluttered. No points: money comes from goals, races and jobs.
- Realistic speeds: hard to pick up speed, easy to slow down, faster on groomed snow than in powder.
- Jumps and flips are fairly easy, but nobody gets a spin for free: without enough air, the rider bails.
- Never snap or teleport the rider, in the air or on landing.
- The crew ride on the same physics as the player.
- Terrain shake stays subtle. Open powder stays clean, with no lumps or crumbs.
- Rails need a gap after the kicker, and enough length to land on.
- No man-made features such as jumps, rails or lifts above the heli-only line (`LINE` in `src/js/mountain.js`; smaller z is higher).
- Keep detail consistent across objects, and keep the game smooth. Measure the cost of new detail.

## Traps

- **Axes:** +z is downhill. Heading 0 points downhill, and turning right makes it smaller.
- **Drawing order:** ground, grooming (`renderOrder` 17), tracks (20), then riders. All are in Three.js's solid pass. A `transparent: true` material is drawn after all of them, so it would cover the tracks.
- **Movement:** physics runs at 120 Hz. Draw anything that moves between its last two steps, or it jitters.
- **Imports are circular:** Node scripts must import `mountain.js` first.
- **The build swaps exact text** from `src/` and stops if a piece is missing. If it stops, update the swap in `itch/build.mjs`; don't loosen the check.
- **Saved progress:** `fall-line-*` in the source becomes `untracked-*` in the build. Renaming either loses players' progress.
- **iPhone:** inside itch.io's frame, tilt has to use `devicemotion`, asked for from a tap. Full screen works only from a Home Screen icon, so that mode keeps clear of the notch with safe-area margins.
- **Balance board:** an ESP32 that shows up as a Bluetooth gamepad (`src/js/boardpad.js`). Its firmware is a separate project. Twist is mixed into its left stick, and newer firmware also sends lean and twist apart on the right stick, and its middle changes each time it's switched on. `test/board.mjs` copies the firmware's sums, so change both together.
- **Simple ride:** the balance board without keys (`src/js/simple.js`, design in `docs/simple-ride.md`). Any new prompt that names a key, or anything that can hold the rider still, must be skipped when `simple` is on. Your own goals are put away meanwhile with `goals.aside()`, so nothing done there is saved.
- Playwright's iPhones allow full screen and real ones don't, so tests must switch it off.

## Working on it

- After changing physics or terrain, run `npm test`. For anything visible, compare before and after pictures.
- Browser tests without a graphics card are slow. That's not a fault in the game.
- Ask before sending a version to itch.io: it goes live for everyone. Pushing a new `version` in `package.json` to `main` sends it by itself, through `.github/workflows/itch.yml`, to the `html5` channel. So don't raise the version until the send is agreed; pushes without a new version are only tested. Don't upload a zip by hand.
- This repository is public. Never commit keys or personal details.
