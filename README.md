# makefun-best-flight-game-20261219-1200

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/yuyan5319-crypto/makefun-best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/yuyan5319-crypto/makefun-best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**SKYWARD POST — thread 12 brass rings, drop 6 mail crates, find 5 rescue beacons, grease 1 landing: 6 sorties over 1 valley in a canvas flight game with a real energy model (throttle, stall, banked turns, fuel, damage, crosswind), chase and cockpit cameras, a lit instrument panel, compass/speed/altitude tapes and a valley chart.**

You are the valley's mail pilot. The brass rings hang over the river, the ridge and the pine slalom; farmsteads paint red bullseyes for your crates; beacon fires smoke on the hills; and runway 09 — lit, numbered, windsock flying — is where you land to refuel, repair, and roll again. Six sorties ask for six kinds of flying: a ring run, a mail drop with parachute physics, a greased landing under 75 kt, a beacon rescue, a thrifty-tank economy run on 42% fuel, and a gusting dusk storm where you crab into the wind and trust the compass. Fly too slow and the stall horn (and banner) tells you; fly too fast and the airframe complains; run the tank dry and you glide home or bend the plane in a wheat field.

## Run it

```sh
cd game && python3 -m http.server 8080   # then open http://localhost:8080
# hand-in build (writes out/game, out/screenshots, out/dossier.json):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

| Keys | Action |
|---|---|
| ← → or A / D | bank (banked lift turns you) |
| ↑ / ↓ | pitch — climb trades speed, diving buys it back |
| W / S | throttle up / down |
| Q / E | rudder trim |
| Space | drop a mail crate (Mail Drop sortie) |
| G / F / B | gear / flaps / brakes |
| C | chase ⇄ cockpit camera |
| 1–6 | pick a sortie |
| P | pause & sortie menu |
| R | restart · M mute · drag mouse to steer |

## Layout

`game/` is plain static files, no build step, no network: `index.html` plus ES modules split by job — `src/config.js` (sorties & constants), `src/world.js` (the valley: rings, runway, villages, river), `src/flight.js` (energy flight model & sortie rules), `src/render.js` (painterly pseudo-3D scene, the plane, cockpit), `src/hud.js` (instruments, tapes, minimap, mission card), `src/input.js`, `src/audio.js` (synthesised prop, wind and ring chime), `src/main.js` (loop & screenshot staging). `main.ts` hands the game in; `screenshots/` holds four real captures of the game running.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
