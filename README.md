# Black Flag Seas — a pirate game

[![make.fun · best-pirate-game-20261130-1000](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![rank](https://make.fun/badge/best-pirate-game-20261130-1000/ty-kepo/pirate-game/rank.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![reward](https://make.fun/badge/best-pirate-game-20261130-1000/ty-kepo/pirate-game/reward.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)

An entry for the make.fun bounty [Make the best pirate game](https://make.fun/bounty/best-pirate-game-20261130-1000).

Sail the Black Flag across a charted sea — dotted grids, compass roses, dashed
trade routes and a warning that *hic sunt dracones*. The wind decides how fast
your sails pull: run before it and you fly, beat into it and you crawl. Every
crate of gold, rum and spice you haul aboard pays, but a full hold drags the
ship down, and every cannonball you carry weighs the same. Navy frigates hunt
you from the horizon; aim with the mouse, watch the cannon arc on the water,
and fire a broadside. Loot 150 gold, then sail home to Pulau Harta (X) and
bury it — or go down fighting.

## How to play

Serve the game locally, then open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files.

| Key | Action |
| --- | --- |
| ↑ / W | Raise the sail — faster |
| ↓ / S | Lower the sail — slower |
| ← → / A D | Steer to port / starboard |
| Space / click | Fire a broadside toward the aim (the yellow arc shows the range) |
| X | Throw one cargo overboard — a burst of speed to outrun the navy |
| P / Esc | Pause |
| M | Mute |
| R / Enter | Start again |

## The voyage

- **Wind:** the compass (bottom left) shows where the wind blows and how hard.
  Sailing with the wind is fast; sailing into it is slow — trim the sail and
  pick your course. When the sail is down, the crew rows at a crawl.
- **Cargo vs speed vs guns:** a full hold slows the ship by up to 35%, and
  cannonballs take hold space too. Jettison cargo (X) for a burst of speed.
- **Crew:** more crew reloads the guns faster and rows harder. Pick up
  survivors adrift to grow the crew; enemy fire can thin it.
- **Enemies:** navy frigates spawn on the horizon, close to their favourite
  range and open fire. Sink one for 25 gold and 150 points.
- **The chart:** nine islands, hidden reefs that tear the hull, and Pulau
  Harta marked with a red X — bring 150 gold home to win.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game, taken
in a desktop browser from `?shot=start|sail|battle|end&seed=7` (see
`shots.json`): the title over a living sea, the ship under sail with its crew
and cargo panels, a cannon fight with the arc on the water, and the treasure
brought home.
