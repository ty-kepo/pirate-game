// The screenshot scenes behind ?shot=start|sail|battle|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (sail toward the objective, keep the wind behind the
// beam, fire when an enemy is inside the cannon arc), so the frame is what a
// real game looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';

const SAIL_SECONDS = 20;
const BATTLE_SECONDS = 6;
const SAMPLE = 1 / 60;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Bend a wanted heading around any island or reef lying in the ship's path. */
function avoidHeading(world, want) {
  const ship = world.state.ship;
  const ahead = 260;
  const ax = ship.x + Math.cos(ship.heading) * ahead;
  const ay = ship.y + Math.sin(ship.heading) * ahead;
  for (const isle of world.state.islands) {
    if (Math.hypot(ax - isle.x, ay - isle.y) < isle.r + 50) {
      const side = angleDiff(Math.atan2(isle.y - ship.y, isle.x - ship.x), ship.heading) > 0 ? -1 : 1;
      return ship.heading + side * 1.15;
    }
  }
  for (const reef of world.state.reefs) {
    if (Math.hypot(ax - reef.x, ay - reef.y) < reef.r + 40) {
      const side = angleDiff(Math.atan2(reef.y - ship.y, reef.x - ship.x), ship.heading) > 0 ? -1 : 1;
      return ship.heading + side * 1.15;
    }
  }
  return want;
}

/** Steer toward a point in the world: -1 port, +1 starboard, full sail. */
function steerToward(world, tx, ty) {
  const ship = world.state.ship;
  const want = avoidHeading(world, Math.atan2(ty - ship.y, tx - ship.x));
  const diff = angleDiff(want, ship.heading);
  return { steer: clamp(diff * 2.2, -1, 1), sail: 1, fire: false, jettison: false };
}

function runSteps(world, seconds, steerFn) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const steer = steerFn(world);
    world.step(STEP, steer.steer, steer.sail, steer.fire, steer.jettison);
    if (world.state.over) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, sail, battle or end) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const ship = world.state.ship;
  const treasure = world.treasureIsle();

  if (name !== 'sail' && name !== 'battle' && name !== 'end') {
    // start: the title screen over a living sea — the ship under sail, an
    // enemy frigate on the horizon, cargo adrift nearby.
    world.debug.spawnEnemy();
    const enemy = world.state.enemies[0];
    if (enemy) {
      enemy.x = ship.x + 620;
      enemy.y = ship.y - 260;
    }
    world.aimAt(ship.x + 420, ship.y - 120);
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'sail') {
    // Sail for the treasure isle, trimming the sail and picking up cargo on
    // the way, so the frame shows the ship under sail on the charted sea
    // with the crew and cargo panels full.
    runSteps(world, SAIL_SECONDS, (w) => {
      const s = w.state.ship;
      let nearest = null;
      let nearestDist = 500;
      for (const pickup of w.state.pickups) {
        const d = Math.hypot(pickup.x - s.x, pickup.y - s.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = pickup;
        }
      }
      let target = treasure;
      if (nearest) target = nearest;
      return steerToward(w, target.x, target.y);
    });
    // Aim the guns ahead of the bow so the cannon arc reads in the frame.
    world.aimAt(ship.x + Math.cos(ship.heading) * 400, ship.y + Math.sin(ship.heading) * 400);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }

  if (name === 'battle') {
    // Stage a real fight: two frigates close in, the player has a hold full
    // of loot, and the guns are firing — the cannon arc on the water, balls
    // in flight, and an enemy sail on the horizon all in one frame.
    ship.cargo.gold = 6;
    ship.cargo.rum = 4;
    ship.cargo.spice = 3;
    world.state.gold = 87;
    world.debug.spawnEnemy();
    world.debug.spawnEnemy();
    const first = world.state.enemies[0];
    const second = world.state.enemies[1];
    if (first) {
      first.x = ship.x + 380;
      first.y = ship.y - 160;
      first.reload = 0.5;
    }
    if (second) {
      second.x = ship.x - 480;
      second.y = ship.y + 300;
      second.reload = 1.2;
    }
    runSteps(world, BATTLE_SECONDS, (w) => {
      const enemy = w.nearestEnemy();
      if (!enemy) return { steer: 0, sail: 0, fire: false, jettison: false };
      w.aimAt(enemy.x, enemy.y);
      const s = w.state.ship;
      const want = avoidHeading(
        w,
        Math.atan2(enemy.y - s.y, enemy.x - s.x) + Math.PI / 2.4,
      );
      const diff = angleDiff(want, s.heading);
      return {
        steer: clamp(diff * 2, -1, 1),
        sail: 0,
        fire: true,
        jettison: false,
      };
    });
    // Leave the aim on the nearest enemy so the arc is drawn at its best.
    const enemy = world.nearestEnemy();
    if (enemy) world.aimAt(enemy.x, enemy.y);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }

  // end: the win — the ship home at the treasure island with a full hold.
  ship.cargo.gold = 12;
  ship.cargo.rum = 5;
  ship.cargo.spice = 3;
  world.state.gold = 150;
  ship.x = treasure.x - 120;
  ship.y = treasure.y + 60;
  ship.heading = Math.atan2(treasure.y - ship.y, treasure.x - ship.x);
  ship.sail = 0.4;
  world.state.score = 150 * 10 + 2 * 150 + 240;
  world.state.sunk = 2;
  world.state.time = 240;
  world.state.over = 'won';
  return { screen: SCREEN_WON, best: world.state.score };
}

export { SAMPLE };
