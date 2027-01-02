# Untracked

**One mountain. Fresh snow. Your line.**

A freeride snowboarding game you play in your browser: carve groomed runs, float through deep powder, weave between the trees or take a helicopter to the steep terrain above the lifts.

**[Play it on itch.io](https://vibefun.itch.io/untracked)**

![Riding deep powder](docs/powder.jpg)

- A 1,830 m mountain, from high open faces to forest runs and a village
- A crew of three to ride with, parks to hit, and goals that earn money for new gear
- Morning, golden hour or night, with snow, fog, wind and a sea of cloud
- Spins, flips, grabs, rails and some very big jumps
- Chairlifts, snowmobiles and snow groomers you can use
- Original music that builds with your speed

| | |
|---|---|
| ![A big jump](docs/big-air.jpg) | ![Riding at night](docs/night.jpg) |

## Controls

| Key | What it does |
|---|---|
| ← → | Lean and carve |
| ↑ | Tuck |
| ↓ | Slide to slow |
| Space | Hold over a lip to jump |
| In the air | ↑ front flip, ↓ backflip, ← → spin, Shift or X to grab |
| E | Use lifts, the helicopter and machines |
| F | Board off or on |
| T | Trail map |
| K | Take a photo: look around while everything holds still, then save the picture |
| Esc or P | Pause |

With a balance board that connects as a Bluetooth gamepad (so far only one home-made ESP32 controller is recognised), lean it right over once the game has loaded and a **Balance board** button appears. **Simple ride** appears with it: top to valley with no keys, and without touching your money or goals.

On a phone, use the touch controls or turn on **Tilt to ride**. It plays best on a computer with a graphics card.

## Run it yourself

You need [Node.js](https://nodejs.org) 20 or later.

```sh
npm install
npm start
```

Then open http://localhost:8080. This version loads three.js from the internet.

## Build the itch.io version

```sh
npm run build
```

This makes `itch/untracked-itch.zip`, which holds everything the game needs. The build uses the `zip` and `unzip` commands, so on Windows run it in WSL.

## Send a version to itch.io

Raise `version` in `package.json` and push it to `main`. GitHub Actions builds the game, runs the tests and then patches the live page.

Every other push to `main` is built and tested too, but nothing is sent while the version is already live. If a test fails, nothing is sent. To run it by hand, open **Actions**, **Send to itch.io**, **Run workflow**.

It needs an [itch.io API key](https://itch.io/user/settings/api-keys) saved as a repository secret called `BUTLER_API_KEY`.

## Tests

```sh
npm test
```

These check the riding physics, collisions, the resort and full runs down the mountain.

`npm run test:packaged -- desk` plays the built zip in a browser. It needs [Playwright](https://playwright.dev): `npm install --no-save playwright@1.63.0 && npx playwright install chromium`. The other modes are `phone`, `ios`, `iosold`, `home`, `homeapp` and `file`.

## What's where

- `src/`: the game. `physics.js` is the riding, `mountain.js` the terrain and `main.js` ties it together
- `itch/`: builds the standalone version, with full screen and iPhone Home Screen support
- `test/`: the tests

## Credits

AI was used to write the code. The graphics, text and music all come from that code. Work by others is listed in [THIRD-PARTY.md](THIRD-PARTY.md).
