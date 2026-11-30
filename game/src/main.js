// Black Flag Seas — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast one),
// and the renderer paints what is there. The game moves between five screens:
// title, play, paused, won and sunk.
//
// ?seed=N fixes the random pattern. ?shot=start|sail|battle|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CREW, EVENT_ENEMY_FIRE, EVENT_FIRE, EVENT_HIT, EVENT_JETTISON, EVENT_LOSE, EVENT_PICKUP, EVENT_REPAIR, EVENT_SUNK, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_JETTISON, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SUNK, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  audio.quiet();
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function announce(text) {
  status.textContent = text;
}

if (shot) {
  runShot(shot);
} else {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let time = 0;
  let last = performance.now();

  // A handle for play-testing: the live world and the current screen.
  window.__blackFlag = { world, screen: () => screen };

  function playSound(events) {
    if (events & EVENT_FIRE) audio.cannon();
    if (events & EVENT_ENEMY_FIRE) audio.enemyCannon();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_SUNK) audio.sink();
    if (events & EVENT_PICKUP) audio.coin();
    if (events & EVENT_REPAIR) audio.pickup();
    if (events & EVENT_CREW) audio.pickup();
    if (events & EVENT_WIN) audio.win();
    if (events & EVENT_LOSE) audio.lose();
    if (events & EVENT_JETTISON) audio.pickup();
  }

  function setScreen(next) {
    screen = next;
    if (next === SCREEN_PLAY) announce('Sailing. Loot 150 gold, then return to Pulau Harta.');
    else if (next === SCREEN_PAUSED) announce('Paused.');
    else if (next === SCREEN_WON) announce('Treasure found! You win.');
    else if (next === SCREEN_SUNK) announce('Your ship sank. Game over.');
  }

  function camera() {
    const ship = world.state.ship;
    return {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2)),
    };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += elapsed;

    const pressed = input.takePressed();
    if (pressed.includes(ACTION_MUTE)) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }

    if (screen === SCREEN_TITLE) {
      if (pressed.includes(ACTION_CONFIRM) || input.mouse.down) {
        audio.unlock();
        world.reset();
        setScreen(SCREEN_PLAY);
      }
    } else if (screen === SCREEN_PLAY) {
      if (pressed.includes(ACTION_PAUSE)) {
        setScreen(SCREEN_PAUSED);
      } else {
        // Aim the cannons where the mouse points on the chart; when the
        // mouse has not moved, hold the aim on the nearest enemy.
        const cam = camera();
        if (input.mouse.inside && performance.now() - input.mouse.movedAt < 4000) {
          world.aimAt(cam.x + input.mouse.x, cam.y + input.mouse.y);
        } else {
          const enemy = world.nearestEnemy();
          if (enemy) world.aimAt(enemy.x, enemy.y);
        }
        const jettison = pressed.includes(ACTION_JETTISON);
        let acc = 0;
        while (acc < elapsed) {
          const dt = Math.min(STEP, elapsed - acc);
          const events = world.step(dt, input.steer(), input.sailTrim(), input.firing(), jettison && acc === 0);
          playSound(events);
          acc += dt;
          if (world.state.over) break;
        }
        if (world.state.over === 'won') {
          if (world.state.score > best) {
            best = world.state.score;
            saveBest(best);
          }
          setScreen(SCREEN_WON);
        } else if (world.state.over === 'sunk') {
          if (world.state.score > best) {
            best = world.state.score;
            saveBest(best);
          }
          setScreen(SCREEN_SUNK);
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (pressed.includes(ACTION_PAUSE)) setScreen(SCREEN_PLAY);
    } else if (screen === SCREEN_WON || screen === SCREEN_SUNK) {
      if (pressed.includes(ACTION_RESTART) || pressed.includes(ACTION_CONFIRM)) {
        world.reset();
        setScreen(SCREEN_PLAY);
      }
    }

    renderer.draw(world.state, screen, best, time);
  }

  requestAnimationFrame(frame);
}
