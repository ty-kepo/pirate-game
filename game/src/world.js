// Black Flag Seas — the world: one player ship on a charted sea, wind that
// decides how fast the sails pull, cargo that pays but weighs the ship down,
// enemy frigates that hunt from the horizon, and cannonballs that fly in an
// arc the player draws on the water. Everything runs in fixed 1/60 s steps
// from a seeded random source, so a fixed seed replays the same sea.
import { ENEMY, PICKUP, SHIP, STEP, WIN_GOLD, WIND, WORLD } from './config.js';
import { createRandom } from './random.js';

export const EVENT_PICKUP = 1;
export const EVENT_FIRE = 2;
export const EVENT_HIT = 4;
export const EVENT_SUNK = 8;
export const EVENT_ENEMY_FIRE = 16;
export const EVENT_WIN = 32;
export const EVENT_LOSE = 64;
export const EVENT_JETTISON = 128;
export const EVENT_REPAIR = 256;
export const EVENT_CREW = 512;

const TAU = Math.PI * 2;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Islands placed by hand on the chart, with a seeded wobble so each seed's sea differs a little. */
function buildIslands(random) {
  const spots = [
    { x: 3050, y: 2050, r: 165, name: 'Pulau Harta', treasure: true },
    { x: 620, y: 520, r: 120, name: 'Pulau Kelapa' },
    { x: 1500, y: 420, r: 92, name: 'Karang Utara' },
    { x: 2600, y: 720, r: 112, name: 'Pulau Monyet' },
    { x: 820, y: 1700, r: 132, name: 'Pulau Badai' },
    { x: 1800, y: 1520, r: 82, name: 'Karang Tengah' },
    { x: 2900, y: 1480, r: 100, name: 'Pulau Tengkorak' },
    { x: 1250, y: 2220, r: 112, name: 'Pulau Hijau' },
    { x: 2150, y: 2250, r: 72, name: 'Karang Selatan' },
  ];
  return spots.map((spot) => ({
    ...spot,
    x: spot.x + random.range(-30, 30),
    y: spot.y + random.range(-30, 30),
    palms: Math.floor(random.range(2, 6)),
    palmSeed: random.range(0, 1000),
  }));
}

function buildReefs(random, islands) {
  const reefs = [];
  let guard = 0;
  while (reefs.length < 7 && guard < 200) {
    guard += 1;
    const x = random.range(200, WORLD.width - 200);
    const y = random.range(200, WORLD.height - 200);
    if (islands.some((isle) => Math.hypot(isle.x - x, isle.y - y) < isle.r + 140)) continue;
    if (Math.hypot(x - 500, y - 1300) < 220) continue;
    reefs.push({ x, y, r: random.range(28, 48) });
  }
  return reefs;
}

const PICKUP_TYPES = [
  { kind: 'gold', weight: 30, label: '+3 EMAS', color: '#f2c94c' },
  { kind: 'rum', weight: 20, label: '+2 EMAS', color: '#e08a3c' },
  { kind: 'spice', weight: 15, label: '+5 EMAS', color: '#c94f7c' },
  { kind: 'repair', weight: 15, label: '+25 LAMBUNG', color: '#3d8b4f' },
  { kind: 'survivor', weight: 10, label: '+2 KRU', color: '#4fc3f7' },
  { kind: 'balls', weight: 10, label: '+8 PELURU', color: '#9db8c6' },
];

function pickType(random) {
  const total = PICKUP_TYPES.reduce((sum, type) => sum + type.weight, 0);
  let roll = random.next() * total;
  for (const type of PICKUP_TYPES) {
    roll -= type.weight;
    if (roll <= 0) return type;
  }
  return PICKUP_TYPES[0];
}

export function createWorld(random) {
  const state = {
    time: 0,
    score: 0,
    gold: 0,
    sunk: 0,
    over: null,
    ship: null,
    wind: { angle: 0.6, strength: WIND.strength },
    enemies: [],
    pickups: [],
    balls: [],
    floats: [],
    wakes: [],
    islands: [],
    reefs: [],
    aim: { x: 0, y: 0 },
    aimActive: false,
    spawnTimer: 25,
    pickupTimer: 1,
    wakeTimer: 0,
    speedBoost: 0,
  };

  function freshShip() {
    return {
      x: 500,
      y: 1300,
      heading: 0,
      sail: 0.7,
      speed: 0,
      hull: SHIP.hull,
      crew: SHIP.crew,
      morale: 100,
      balls: SHIP.balls,
      cargo: { gold: 0, rum: 0, spice: 0 },
      reload: 0,
      flash: 0,
      /** Seconds of grace after a grounding before another one can hurt. */
      hitCd: 0,
    };
  }

  function holdUsed(ship) {
    return ship.cargo.gold + ship.cargo.rum + ship.cargo.spice;
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color, ttl: 1.4 });
    if (state.floats.length > 24) state.floats.shift();
  }

  function spawnPickup(nearShip) {
    const ship = state.ship;
    let x = 0;
    let y = 0;
    let guard = 0;
    do {
      x = random.range(150, WORLD.width - 150);
      y = random.range(150, WORLD.height - 150);
      guard += 1;
    } while (
      guard < 40
      && (state.islands.some((isle) => Math.hypot(isle.x - x, isle.y - y) < isle.r + 60)
        || (nearShip && Math.hypot(ship.x - x, ship.y - y) < 420))
    );
    const type = pickType(random);
    state.pickups.push({ x, y, kind: type.kind, label: type.label, color: type.color, bob: random.range(0, TAU) });
  }

  function spawnEnemy() {
    const ship = state.ship;
    const angle = random.range(0, TAU);
    const dist = 980;
    const x = clamp(ship.x + Math.cos(angle) * dist, 120, WORLD.width - 120);
    const y = clamp(ship.y + Math.sin(angle) * dist, 120, WORLD.height - 120);
    state.enemies.push({
      x,
      y,
      heading: Math.atan2(ship.y - y, ship.x - x),
      speed: 0,
      hull: ENEMY.hull,
      reload: random.range(1.5, 3),
      flash: 0,
      wakeTimer: 0,
    });
  }

  function fireBalls(from, x, y, angle, count, spread, speed, damage, range) {
    for (let i = 0; i < count; i += 1) {
      const offset = (i - (count - 1) / 2) * spread;
      const perp = angle + Math.PI / 2;
      const sx = x + Math.cos(perp) * offset;
      const sy = y + Math.sin(perp) * offset;
      const jitter = random.range(-0.03, 0.03);
      state.balls.push({
        x: sx,
        y: sy,
        vx: Math.cos(angle + jitter) * speed,
        vy: Math.sin(angle + jitter) * speed,
        from,
        damage,
        ttl: range / speed,
        splash: 0,
      });
    }
  }

  function firePlayerVolley() {
    const ship = state.ship;
    if (ship.reload > 0 || ship.balls <= 0 || ship.crew <= 0) return 0;
    const reloadScale = ship.crew >= 8 ? 1 : ship.crew >= 4 ? 1.4 : 2.2;
    ship.reload = SHIP.reloadSeconds * reloadScale;
    ship.balls -= 1;
    const aimAngle = Math.atan2(state.aim.y - ship.y, state.aim.x - ship.x);
    fireBalls('player', ship.x, ship.y, aimAngle, SHIP.ballsPerVolley, 14, 430, SHIP.ballDamage, SHIP.cannonRange);
    return EVENT_FIRE;
  }

  function jettisonCargo() {
    const ship = state.ship;
    const cargo = ship.cargo;
    let kind = null;
    if (cargo.spice > 0) { cargo.spice -= 1; kind = 'spice'; }
    else if (cargo.rum > 0) { cargo.rum -= 1; kind = 'rum'; }
    else if (cargo.gold > 0) { cargo.gold -= 1; kind = 'gold'; }
    if (!kind) return 0;
    state.speedBoost = 1.6;
    addFloat(ship.x, ship.y - 50, 'KARGO DIBUANG!', '#ffd94d');
    return EVENT_JETTISON;
  }

  function applyPickup(pickup) {
    const ship = state.ship;
    let events = EVENT_PICKUP;
    if (pickup.kind === 'gold' || pickup.kind === 'rum' || pickup.kind === 'spice') {
      if (holdUsed(ship) >= SHIP.holdCapacity) {
        addFloat(pickup.x, pickup.y, 'PALKA PENUH!', '#d64541');
        return 0;
      }
      ship.cargo[pickup.kind] += 1;
      const value = pickup.kind === 'gold' ? 3 : pickup.kind === 'rum' ? 2 : 5;
      state.gold += value;
      if (pickup.kind === 'rum') ship.morale = clamp(ship.morale + 6, 0, 100);
    } else if (pickup.kind === 'repair') {
      ship.hull = clamp(ship.hull + 25, 0, SHIP.hull);
      events |= EVENT_REPAIR;
    } else if (pickup.kind === 'survivor') {
      ship.crew = clamp(ship.crew + 2, 0, 20);
      ship.morale = clamp(ship.morale + 4, 0, 100);
      events |= EVENT_CREW;
    } else if (pickup.kind === 'balls') {
      ship.balls = clamp(ship.balls + 8, 0, 40);
    }
    addFloat(pickup.x, pickup.y, pickup.label, pickup.color);
    return events;
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.gold = 0;
    state.sunk = 0;
    state.over = null;
    state.ship = freshShip();
    state.wind = { angle: 0.6, strength: WIND.strength };
    state.enemies = [];
    state.pickups = [];
    state.balls = [];
    state.floats = [];
    state.wakes = [];
    state.islands = buildIslands(random);
    state.reefs = buildReefs(random, state.islands);
    state.aim = { x: state.ship.x + 400, y: state.ship.y };
    state.aimActive = false;
    state.spawnTimer = 25;
    state.pickupTimer = 1;
    state.wakeTimer = 0;
    state.speedBoost = 0;
    for (let i = 0; i < 5; i += 1) spawnPickup(false);
  }

  reset();

  function step(dt, steer, sailTrim, firing, jettison) {
    if (state.over) return 0;
    let events = 0;
    const ship = state.ship;
    state.time += dt;

    // Wind slowly veers and freshens or drops.
    state.wind.angle += Math.sin(state.time * 0.05) * WIND.veerRate * dt * 10;
    state.wind.strength = clamp(
      state.wind.strength + Math.sin(state.time * 0.11) * 0.35 * dt,
      WIND.min,
      WIND.max,
    );

    // Sail trim and steering.
    ship.sail = clamp(ship.sail + sailTrim * 0.6 * dt, 0, 1);
    const windDiff = angleDiff(ship.heading, state.wind.angle);
    const aligned = (Math.cos(windDiff) + 1) / 2;
    const windFactor = 0.25 + 0.75 * Math.pow(aligned, 0.7);
    const loadFactor = 1 - 0.35 * (holdUsed(ship) / SHIP.holdCapacity);
    const hullFactor = 0.6 + 0.4 * (ship.hull / SHIP.hull);
    const moraleFactor = 0.85 + 0.15 * (ship.morale / 100);
    const crewFactor = ship.crew <= 0 ? 0.7 : 1;
    let targetSpeed = SHIP.baseSpeed * ship.sail * windFactor * loadFactor * hullFactor * moraleFactor * crewFactor;
    if (ship.sail < 0.2 && ship.crew > 0) targetSpeed = Math.max(targetSpeed, 30);
    if (state.speedBoost > 0) {
      targetSpeed += 55;
      state.speedBoost -= dt;
    }
    ship.speed += (targetSpeed - ship.speed) * Math.min(1, dt * 1.2);
    ship.heading += steer * SHIP.turnRate * (0.35 + 0.65 * Math.min(1, ship.speed / SHIP.baseSpeed)) * dt;
    ship.x = clamp(ship.x + Math.cos(ship.heading) * ship.speed * dt, 60, WORLD.width - 60);
    ship.y = clamp(ship.y + Math.sin(ship.heading) * ship.speed * dt, 60, WORLD.height - 60);
    ship.reload = Math.max(0, ship.reload - dt);
    ship.flash = Math.max(0, ship.flash - dt);
    ship.hitCd = Math.max(0, ship.hitCd - dt);

    // Wake foam behind the stern.
    state.wakeTimer -= dt;
    if (ship.speed > 45 && state.wakeTimer <= 0) {
      state.wakeTimer = 0.09;
      state.wakes.push({
        x: ship.x - Math.cos(ship.heading) * 34,
        y: ship.y - Math.sin(ship.heading) * 34,
        ttl: 0.9,
      });
      if (state.wakes.length > 46) state.wakes.shift();
    }
    for (const wake of state.wakes) wake.ttl -= dt;
    state.wakes = state.wakes.filter((wake) => wake.ttl > 0);

    // Islands and reefs: bounce off, hard hits cost hull.
    for (const isle of state.islands) {
      const d = Math.hypot(ship.x - isle.x, ship.y - isle.y);
      if (d < isle.r + 20) {
        const push = angleDiff(Math.atan2(ship.y - isle.y, ship.x - isle.x), ship.heading);
        ship.x = isle.x + Math.cos(Math.atan2(ship.y - isle.y, ship.x - isle.x)) * (isle.r + 20);
        ship.y = isle.y + Math.sin(Math.atan2(ship.y - isle.y, ship.x - isle.x)) * (isle.r + 20);
        if (Math.abs(push) < 1.2 && ship.speed > 70 && ship.hitCd <= 0) {
          ship.hull = Math.max(0, ship.hull - 6);
          ship.flash = 0.4;
          ship.hitCd = 1.2;
          ship.morale = clamp(ship.morale - 3, 0, 100);
          addFloat(ship.x, ship.y - 46, 'KANDAS! -6', '#d64541');
          events |= EVENT_HIT;
        }
        ship.speed *= 0.5;
      }
    }
    for (const reef of state.reefs) {
      const d = Math.hypot(ship.x - reef.x, ship.y - reef.y);
      if (d < reef.r + 18) {
        if (ship.hitCd <= 0) {
          ship.hull = Math.max(0, ship.hull - 3);
          ship.flash = 0.3;
          ship.hitCd = 1.2;
          addFloat(ship.x, ship.y - 46, 'KARANG! -3', '#d64541');
          events |= EVENT_HIT;
        }
        const away = Math.atan2(ship.y - reef.y, ship.x - reef.x);
        ship.x = reef.x + Math.cos(away) * (reef.r + 18);
        ship.y = reef.y + Math.sin(away) * (reef.r + 18);
        ship.speed *= 0.6;
      }
    }

    // Pickups drift with the wind, drift toward a close ship, and are collected.
    for (const pickup of state.pickups) {
      pickup.bob += dt * 2;
      pickup.x += Math.cos(state.wind.angle) * state.wind.strength * 0.6 * dt;
      pickup.y += Math.sin(state.wind.angle) * state.wind.strength * 0.6 * dt;
      const d = Math.hypot(ship.x - pickup.x, ship.y - pickup.y);
      if (d < 110) {
        pickup.x += ((ship.x - pickup.x) / d) * 60 * dt;
        pickup.y += ((ship.y - pickup.y) / d) * 60 * dt;
      }
    }
    const kept = [];
    for (const pickup of state.pickups) {
      if (Math.hypot(ship.x - pickup.x, ship.y - pickup.y) < PICKUP.radius + 22) {
        events |= applyPickup(pickup);
      } else {
        kept.push(pickup);
      }
    }
    state.pickups = kept;
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0 && state.pickups.length < PICKUP.maxActive) {
      state.pickupTimer = PICKUP.spawnInterval;
      spawnPickup(true);
    }

    // Enemies spawn on the horizon and hunt.
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && state.enemies.length < ENEMY.maxActive) {
      state.spawnTimer = Math.max(ENEMY.spawnIntervalMin, ENEMY.spawnInterval - state.time * 0.02);
      spawnEnemy();
    }
    for (const enemy of state.enemies) {
      const d = Math.hypot(ship.x - enemy.x, ship.y - enemy.y);
      const toPlayer = Math.atan2(ship.y - enemy.y, ship.x - enemy.x);
      let desired = toPlayer;
      if (d < ENEMY.preferredRange - 60) desired = toPlayer + Math.PI / 2;
      else if (d < ENEMY.preferredRange + 60) desired = toPlayer + Math.PI / 2.4;
      const turn = clamp(angleDiff(desired, enemy.heading), -1, 1);
      enemy.heading += turn * ENEMY.turnRate * dt;
      enemy.speed = ENEMY.baseSpeed * (0.7 + 0.3 * (enemy.hull / ENEMY.hull));
      enemy.x = clamp(enemy.x + Math.cos(enemy.heading) * enemy.speed * dt, 60, WORLD.width - 60);
      enemy.y = clamp(enemy.y + Math.sin(enemy.heading) * enemy.speed * dt, 60, WORLD.height - 60);
      enemy.reload = Math.max(0, enemy.reload - dt);
      enemy.flash = Math.max(0, enemy.flash - dt);
      if (d < 560 && enemy.reload <= 0) {
        enemy.reload = ENEMY.reloadSeconds;
        const lead = 0.35;
        const aimX = ship.x + Math.cos(ship.heading) * ship.speed * lead;
        const aimY = ship.y + Math.sin(ship.heading) * ship.speed * lead;
        const fireAngle = Math.atan2(aimY - enemy.y, aimX - enemy.x);
        fireBalls('enemy', enemy.x, enemy.y, fireAngle, 2, 12, 400, ENEMY.ballDamage, 560);
        events |= EVENT_ENEMY_FIRE;
      }
    }
    // Enemies keep their distance from each other.
    for (let i = 0; i < state.enemies.length; i += 1) {
      for (let j = i + 1; j < state.enemies.length; j += 1) {
        const a = state.enemies[i];
        const b = state.enemies[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > 0 && d < 110) {
          const push = (110 - d) / 2;
          const angle = Math.atan2(b.y - a.y, b.x - a.x);
          a.x -= Math.cos(angle) * push;
          a.y -= Math.sin(angle) * push;
          b.x += Math.cos(angle) * push;
          b.y += Math.sin(angle) * push;
        }
      }
    }

    // Firing and jettison from the player's input.
    if (firing) events |= firePlayerVolley();
    if (jettison) events |= jettisonCargo();

    // Cannonballs fly, splash at the end of their range, and hit ships.
    const alive = [];
    for (const ball of state.balls) {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.ttl -= dt;
      if (ball.ttl <= 0) {
        ball.splash = 0.5;
        continue;
      }
      if (ball.from === 'player') {
        let hit = false;
        for (const enemy of state.enemies) {
          if (Math.hypot(ball.x - enemy.x, ball.y - enemy.y) < 34) {
            enemy.hull -= ball.damage;
            enemy.flash = 0.35;
            addFloat(enemy.x, enemy.y - 40, `-${ball.damage}`, '#ffd94d');
            events |= EVENT_HIT;
            hit = true;
            break;
          }
        }
        if (hit) continue;
      } else if (Math.hypot(ball.x - ship.x, ball.y - ship.y) < 34) {
        ship.hull = Math.max(0, ship.hull - ball.damage);
        ship.flash = 0.4;
        ship.morale = clamp(ship.morale - 4, 0, 100);
        if (random.next() < 0.3 && ship.crew > 0) ship.crew -= 1;
        addFloat(ship.x, ship.y - 46, `-${ball.damage} LAMBUNG`, '#d64541');
        events |= EVENT_HIT;
        continue;
      }
      alive.push(ball);
    }
    state.balls = alive;

    // Sunk enemies pay out in gold and score.
    const survivors = [];
    for (const enemy of state.enemies) {
      if (enemy.hull <= 0) {
        state.sunk += 1;
        state.gold += ENEMY.lootGold;
        addFloat(enemy.x, enemy.y - 40, `+${ENEMY.lootGold} EMAS!`, '#f2c94c');
        state.pickups.push({
          x: enemy.x,
          y: enemy.y,
          kind: 'gold',
          label: '+3 EMAS',
          color: '#f2c94c',
          bob: 0,
        });
        events |= EVENT_SUNK;
      } else {
        survivors.push(enemy);
      }
    }
    state.enemies = survivors;

    // Low hull wears the crew down.
    if (ship.hull < 40) ship.morale = clamp(ship.morale - 0.6 * dt, 0, 100);

    // Floating combat text rises and fades.
    for (const float of state.floats) {
      float.y -= 22 * dt;
      float.ttl -= dt;
    }
    state.floats = state.floats.filter((float) => float.ttl > 0);

    state.score = state.gold * 10 + state.sunk * ENEMY.sinkScore + Math.floor(state.time);

    // Win: carry the gold home to the treasure island. Lose: the hull gives out.
    const treasure = state.islands.find((isle) => isle.treasure);
    if (treasure && state.gold >= WIN_GOLD && Math.hypot(ship.x - treasure.x, ship.y - treasure.y) < treasure.r + 60) {
      state.over = 'won';
      events |= EVENT_WIN;
    } else if (ship.hull <= 0) {
      state.over = 'sunk';
      events |= EVENT_LOSE;
    }
    return events;
  }

  return {
    state,
    reset,
    step,
    holdUsed: () => holdUsed(state.ship),
    treasureIsle() {
      return state.islands.find((isle) => isle.treasure);
    },
    nearestEnemy() {
      let best = null;
      let bestDist = Infinity;
      for (const enemy of state.enemies) {
        const d = Math.hypot(enemy.x - state.ship.x, enemy.y - state.ship.y);
        if (d < bestDist) {
          bestDist = d;
          best = enemy;
        }
      }
      return best;
    },
    aimAt(x, y) {
      state.aim.x = x;
      state.aim.y = y;
      state.aimActive = true;
    },
    /** Exposed for the screenshot scenes, which stage a real fight. */
    debug: { spawnEnemy, spawnPickup, firePlayerVolley, jettisonCargo },
  };
}
