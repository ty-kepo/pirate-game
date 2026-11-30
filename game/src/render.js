// Black Flag Seas — the renderer: a hand-drawn chart of the sea. The water is
// a parchment chart (dotted grid, compass roses, dashed trade routes, a sea
// serpent that says HIC SVNT DRACONES), the ships are drawn plank by plank,
// and the HUD is parchment panels with dark ink: hull, crew, morale, gold and
// the cargo hold on one side, the wind compass on the other, and the cannon
// arc drawn on the water whenever the guns are aimed.
import { FONT, PALETTE, SHIP, VIEW, WIN_GOLD, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WON = 'won';
export const SCREEN_SUNK = 'sunk';

const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, ratio, fill, empty) {
  const saved = ctx.fillStyle;
  ctx.fillStyle = empty;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, ratio)) * w, h);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = saved;
}

function compassRose(ctx, x, y, r, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * TAU + time * 0.01;
    const long = i % 2 === 0;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * r * 0.25, Math.sin(angle) * r * 0.25);
    ctx.lineTo(Math.cos(angle) * (long ? r : r * 0.6), Math.sin(angle) * (long ? r : r * 0.6));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 244, 214, 0.5)';
  ctx.font = `bold ${Math.round(r * 0.28)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -r - 12);
  ctx.restore();
}

function drawPalm(ctx, x, y, scale, seed) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#5d3a1a';
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(4 * scale, -14 * scale, 8 * scale, -20 * scale);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.palm;
  ctx.lineWidth = 2.5 * scale;
  for (let i = 0; i < 5; i += 1) {
    const angle = -Math.PI / 2 + (i - 2) * 0.55 + Math.sin(seed + i) * 0.15;
    ctx.beginPath();
    ctx.moveTo(8 * scale, -20 * scale);
    ctx.quadraticCurveTo(
      8 * scale + Math.cos(angle) * 12 * scale,
      -20 * scale + Math.sin(angle) * 12 * scale,
      8 * scale + Math.cos(angle) * 20 * scale,
      -20 * scale + Math.sin(angle) * 20 * scale + 6 * scale,
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawShip(ctx, x, y, heading, sail, windAngle, enemy, time, flash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  const sailColor = enemy ? PALETTE.enemySail : PALETTE.sail;
  const sailShade = enemy ? '#7e2a20' : PALETTE.sailShade;

  // Wake-side shading under the hull.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(2, 4, SHIP.length / 2 + 4, SHIP.beam / 2 + 5, 0, 0, TAU);
  ctx.fill();

  // Hull: a pointed bow, a square stern, planks along the side.
  ctx.fillStyle = flash > 0 && Math.floor(time * 12) % 2 === 0 ? '#e8e8e8' : PALETTE.hull;
  ctx.beginPath();
  ctx.moveTo(SHIP.length / 2, 0);
  ctx.quadraticCurveTo(SHIP.length * 0.32, -SHIP.beam / 2 - 2, -SHIP.length * 0.28, -SHIP.beam / 2);
  ctx.lineTo(-SHIP.length / 2, -SHIP.beam / 2 + 4);
  ctx.lineTo(-SHIP.length / 2, SHIP.beam / 2 - 4);
  ctx.lineTo(-SHIP.length * 0.28, SHIP.beam / 2);
  ctx.quadraticCurveTo(SHIP.length * 0.32, SHIP.beam / 2 + 2, SHIP.length / 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.hullDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.deck;
  ctx.beginPath();
  ctx.ellipse(-2, 0, SHIP.length / 2 - 8, SHIP.beam / 2 - 5, 0, 0, TAU);
  ctx.fill();
  // Gun ports along the side.
  ctx.fillStyle = '#241608';
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.arc(i * 16, -SHIP.beam / 2 + 3, 2.5, 0, TAU);
    ctx.arc(i * 16, SHIP.beam / 2 - 3, 2.5, 0, TAU);
    ctx.fill();
  }

  // Sails billow with the wind: wider when the wind is behind.
  const windBehind = Math.max(0, Math.cos(heading - windAngle));
  const billow = 0.55 + 0.45 * windBehind;
  const sailHeight = 26 * (0.35 + 0.65 * sail) * billow;
  const masts = [-14, 12];
  for (const mastX of masts) {
    ctx.strokeStyle = '#3a2410';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(mastX, 0);
    ctx.lineTo(mastX, -sailHeight - 8);
    ctx.stroke();
    ctx.fillStyle = sailColor;
    ctx.strokeStyle = sailShade;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mastX - 13, -6);
    ctx.lineTo(mastX - 10, -sailHeight - 6);
    ctx.lineTo(mastX + 10, -sailHeight - 6);
    ctx.lineTo(mastX + 13, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.moveTo(mastX, -6);
    ctx.lineTo(mastX, -sailHeight - 6);
    ctx.stroke();
  }

  // The black flag with its skull, flying from the stern mast.
  ctx.strokeStyle = '#3a2410';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, -sailHeight - 8);
  ctx.lineTo(-14, -sailHeight - 26);
  ctx.stroke();
  const wave = Math.sin(time * 5 + x * 0.01) * 2;
  ctx.fillStyle = enemy ? '#7e1a12' : PALETTE.flag;
  ctx.beginPath();
  ctx.moveTo(-14, -sailHeight - 26);
  ctx.lineTo(2, -sailHeight - 23 + wave);
  ctx.lineTo(-14, -sailHeight - 19);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6efdd';
  ctx.beginPath();
  ctx.arc(-8, -sailHeight - 23, 2.2, 0, TAU);
  ctx.fill();

  // A small figurehead at the bow.
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(SHIP.length / 2 - 2, 0, 3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawPickup(ctx, pickup, time) {
  const bob = Math.sin(pickup.bob) * 3;
  ctx.save();
  ctx.translate(pickup.x, pickup.y + bob);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 18, 6, 0, 0, TAU);
  ctx.fill();
  if (pickup.kind === 'gold' || pickup.kind === 'rum' || pickup.kind === 'spice') {
    ctx.fillStyle = '#8a6a2f';
    ctx.fillRect(-11, -8, 22, 16);
    ctx.strokeStyle = '#5d4218';
    ctx.lineWidth = 2;
    ctx.strokeRect(-11, -8, 22, 16);
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(11, 0);
    ctx.stroke();
    ctx.fillStyle = pickup.color;
    ctx.beginPath();
    ctx.arc(0, -8, 5, 0, TAU);
    ctx.fill();
    if (pickup.kind === 'gold') {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 0);
    }
  } else if (pickup.kind === 'repair') {
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#d9cba6';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', 0, 0);
  } else if (pickup.kind === 'survivor') {
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath();
    ctx.arc(0, -4, 11, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2b1d0e';
    ctx.beginPath();
    ctx.arc(0, -6, 5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('SOS', 0, 12);
  } else {
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 9px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('8', 0, 0);
    ctx.fillStyle = '#222';
    ctx.font = 'bold 9px ' + FONT;
    ctx.fillText('BALLS', 0, 14);
  }
  ctx.restore();
}

function drawCannonArc(ctx, ship, aim, time) {
  const aimAngle = Math.atan2(aim.y - ship.y, aim.x - ship.x);
  const range = SHIP.cannonRange;
  ctx.save();
  // The arc itself: a dashed sweep on the water showing how far the guns reach.
  ctx.strokeStyle = PALETTE.arc;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, range, aimAngle - 0.5, aimAngle + 0.5);
  ctx.stroke();
  ctx.setLineDash([4, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.x + Math.cos(aimAngle) * range, ship.y + Math.sin(aimAngle) * range);
  ctx.stroke();
  ctx.setLineDash([]);
  // The reticle where the balls will land.
  const tx = ship.x + Math.cos(aimAngle) * Math.min(range, Math.hypot(aim.x - ship.x, aim.y - ship.y));
  const ty = ship.y + Math.sin(aimAngle) * Math.min(range, Math.hypot(aim.x - ship.x, aim.y - ship.y));
  const pulse = 10 + Math.sin(time * 6) * 2;
  ctx.strokeStyle = PALETTE.arc;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(tx, ty, pulse, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tx - pulse - 6, ty);
  ctx.lineTo(tx - pulse + 2, ty);
  ctx.moveTo(tx + pulse - 2, ty);
  ctx.lineTo(tx + pulse + 6, ty);
  ctx.moveTo(tx, ty - pulse - 6);
  ctx.lineTo(tx, ty - pulse + 2);
  ctx.moveTo(tx, ty + pulse - 2);
  ctx.lineTo(tx, ty + pulse + 6);
  ctx.stroke();
  ctx.restore();
}

function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, state, time) {
  const ship = state.ship;
  ctx.textBaseline = 'alphabetic';

  // Ship panel: hull, crew, morale, gold.
  drawPanel(ctx, 14, 14, 252, 128);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('⚓  BLACK FLAG', 26, 36);
  ctx.font = `13px ${FONT}`;
  ctx.fillText('HULL', 26, 60);
  bar(ctx, 82, 49, 168, 12, ship.hull / 100, ship.hull > 40 ? PALETTE.green : PALETTE.red, '#d8c49a');
  ctx.fillText(`${Math.ceil(ship.hull)}`, 254, 60);
  ctx.fillText('CREW', 26, 82);
  ctx.fillText(`${ship.crew}  •  MORALE ${Math.round(ship.morale)}%`, 82, 82);
  ctx.fillText('GOLD', 26, 104);
  ctx.fillStyle = '#8a6a10';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(`${state.gold} / ${WIN_GOLD}`, 82, 104);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `12px ${FONT}`;
  ctx.fillText(`SCORE ${state.score}   •   SUNK ${state.sunk}`, 26, 128);

  // Cargo panel: what the hold carries, and how full it is.
  const used = ship.cargo.gold + ship.cargo.rum + ship.cargo.spice;
  drawPanel(ctx, VIEW.width - 266, 14, 252, 128);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('📦  CARGO HOLD', VIEW.width - 254, 36);
  ctx.font = `13px ${FONT}`;
  ctx.fillText(`Gold crates  ${ship.cargo.gold}  × 3`, VIEW.width - 254, 60);
  ctx.fillText(`Rum barrels  ${ship.cargo.rum}  × 2`, VIEW.width - 254, 80);
  ctx.fillText(`Spice sacks  ${ship.cargo.spice}  × 5`, VIEW.width - 254, 100);
  ctx.fillText('Cannonballs', VIEW.width - 254, 122);
  ctx.fillStyle = '#8a6a10';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`${ship.balls}`, VIEW.width - 150, 122);
  bar(ctx, VIEW.width - 254, 132, 228, 8, used / SHIP.holdCapacity, '#b98a2e', '#d8c49a');

  // Wind compass, bottom left.
  drawPanel(ctx, 14, VIEW.height - 118, 132, 104);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('WIND', 80, VIEW.height - 98);
  const cx = 80;
  const cy = VIEW.height - 58;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#8a6a10';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('N', cx, cy - 32);
  const windAngle = state.wind.angle;
  ctx.strokeStyle = PALETTE.red;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(windAngle) * 18, cy - Math.sin(windAngle) * 18);
  ctx.lineTo(cx + Math.cos(windAngle) * 22, cy + Math.sin(windAngle) * 22);
  ctx.stroke();
  ctx.fillStyle = PALETTE.red;
  ctx.beginPath();
  ctx.arc(cx + Math.cos(windAngle) * 22, cy + Math.sin(windAngle) * 22, 3.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `12px ${FONT}`;
  ctx.fillText(`${Math.round(state.wind.strength)} kn`, cx, VIEW.height - 22);

  // Sail trim, bottom right.
  drawPanel(ctx, VIEW.width - 146, VIEW.height - 118, 132, 104);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('SAIL', VIEW.width - 80, VIEW.height - 98);
  bar(ctx, VIEW.width - 128, VIEW.height - 84, 96, 12, ship.sail, '#f6efdd', '#d8c49a');
  ctx.font = `12px ${FONT}`;
  ctx.fillText(ship.sail > 0.66 ? 'FULL SAIL' : ship.sail > 0.33 ? 'HALF SAIL' : ship.sail > 0.05 ? 'LOW SAIL' : 'BARE POLES', VIEW.width - 80, VIEW.height - 52);
  ctx.fillText(`${Math.round(ship.speed * 0.12)} kn`, VIEW.width - 80, VIEW.height - 30);

  // Objective line, bottom centre.
  const treasure = state.islands.find((isle) => isle.treasure);
  const dist = treasure ? Math.round(Math.hypot(ship.x - treasure.x, ship.y - treasure.y) / 40) : 0;
  ctx.fillStyle = 'rgba(20, 20, 20, 0.55)';
  roundRect(ctx, VIEW.width / 2 - 250, VIEW.height - 40, 500, 28, 14);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    state.gold >= WIN_GOLD
      ? `Sail to Pulau Harta (X) — ${dist} leagues away!`
      : `Loot ${WIN_GOLD} gold, then sail home to Pulau Harta (X)`,
    VIEW.width / 2,
    VIEW.height - 21,
  );

  // Timer, top centre.
  ctx.fillStyle = 'rgba(20, 20, 20, 0.55)';
  roundRect(ctx, VIEW.width / 2 - 60, 14, 120, 30, 15);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 15px ${FONT}`;
  const minutes = Math.floor(state.time / 60);
  const seconds = Math.floor(state.time % 60);
  ctx.fillText(`${minutes}:${String(seconds).padStart(2, '0')}`, VIEW.width / 2, 35);
}

function drawOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(8, 18, 28, 0.58)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = `bold 54px ${FONT}`;
  ctx.fillText(title, VIEW.width / 2, 205);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `20px ${FONT}`;
  let y = 258;
  for (const line of lines) {
    ctx.fillText(line, VIEW.width / 2, y);
    y += 32;
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function draw(state, screen, best, time) {
    // Camera follows the ship, clamped to the chart. On the title and win
    // screens the ship sits below the text, so it stays visible.
    const ship = state.ship;
    let camX = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2));
    let camY = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2));
    if (screen === SCREEN_TITLE || screen === SCREEN_WON) {
      camY = Math.max(0, Math.min(WORLD.height - VIEW.height, camY - 170));
    }
    ctx.save();
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);

    // Sea.
    const seaGrad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    seaGrad.addColorStop(0, PALETTE.seaShallow);
    seaGrad.addColorStop(1, PALETTE.seaDeep);
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    ctx.translate(-camX, -camY);

    // Chart grid: dotted lines every 200 px.
    ctx.strokeStyle = PALETTE.chartLine;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 10]);
    for (let x = 0; x <= WORLD.width; x += 200) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD.height);
      ctx.stroke();
    }
    for (let y = 0; y <= WORLD.height; y += 200) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD.width, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Dashed trade routes between the islands.
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 12]);
    const route = state.islands.filter((isle) => !isle.treasure);
    ctx.beginPath();
    route.forEach((isle, i) => {
      if (i === 0) ctx.moveTo(isle.x, isle.y);
      else ctx.lineTo(isle.x, isle.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    // Compass roses and the sea serpent's warning.
    compassRose(ctx, 700, 900, 70, time);
    compassRose(ctx, 2900, 1100, 55, time);
    ctx.fillStyle = 'rgba(255, 244, 214, 0.5)';
    ctx.font = `italic bold 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('HIC SVNT DRACONES', 2350, 2350);
    ctx.font = `italic 15px ${FONT}`;
    ctx.fillText('here be sea serpents', 2350, 2374);
    ctx.strokeStyle = 'rgba(255, 244, 214, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(2250, 2310);
    ctx.quadraticCurveTo(2280, 2280, 2320, 2300);
    ctx.quadraticCurveTo(2360, 2320, 2400, 2295);
    ctx.stroke();

    // Reefs: pale rings that warn of shallow water.
    for (const reef of state.reefs) {
      ctx.fillStyle = 'rgba(190, 220, 220, 0.18)';
      ctx.beginPath();
      ctx.arc(reef.x, reef.y, reef.r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(reef.x, reef.y, reef.r * 0.8, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Islands: sand ring, green heart, palms, and the red X on the treasure isle.
    for (const isle of state.islands) {
      ctx.fillStyle = PALETTE.sand;
      ctx.beginPath();
      ctx.arc(isle.x, isle.y, isle.r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PALETTE.island;
      ctx.beginPath();
      ctx.arc(isle.x, isle.y, isle.r * 0.78, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(isle.x, isle.y, isle.r * 0.78, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < isle.palms; i += 1) {
        const angle = (i / isle.palms) * TAU + isle.palmSeed;
        drawPalm(ctx, isle.x + Math.cos(angle) * isle.r * 0.45, isle.y + Math.sin(angle) * isle.r * 0.45, 1, isle.palmSeed + i);
      }
      ctx.fillStyle = 'rgba(43, 29, 14, 0.75)';
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(isle.name, isle.x, isle.y + isle.r + 22);
      if (isle.treasure) {
        ctx.strokeStyle = '#d64541';
        ctx.lineWidth = 7;
        const x = isle.x;
        const y = isle.y;
        ctx.beginPath();
        ctx.moveTo(x - 22, y - 22);
        ctx.lineTo(x + 22, y + 22);
        ctx.moveTo(x + 22, y - 22);
        ctx.lineTo(x - 22, y + 22);
        ctx.stroke();
        ctx.fillStyle = '#8a6a2f';
        ctx.fillRect(x - 16, y + 26, 32, 20);
        ctx.strokeStyle = '#5d4218';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 16, y + 26, 32, 20);
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath();
        ctx.arc(x, y + 24, 5, 0, TAU);
        ctx.fill();
      }
    }

    // Wakes: fading foam where ships have been.
    for (const wake of state.wakes) {
      ctx.fillStyle = `rgba(191, 230, 239, ${0.35 * (wake.ttl / 0.9)})`;
      ctx.beginPath();
      ctx.arc(wake.x, wake.y, 7 + (0.9 - wake.ttl) * 10, 0, TAU);
      ctx.fill();
    }

    // Pickups bobbing on the swell.
    for (const pickup of state.pickups) drawPickup(ctx, pickup, time);

    // The cannon arc on the water, whenever the guns are in play.
    if (screen === SCREEN_PLAY) drawCannonArc(ctx, ship, state.aim, time);

    // Enemy frigates, red sails on the horizon.
    for (const enemy of state.enemies) {
      drawShip(ctx, enemy.x, enemy.y, enemy.heading, 0.8, state.wind.angle, true, time, enemy.flash);
      ctx.fillStyle = 'rgba(20, 20, 20, 0.6)';
      roundRect(ctx, enemy.x - 26, enemy.y - 52, 52, 7, 3);
      ctx.fill();
      ctx.fillStyle = PALETTE.red;
      ctx.fillRect(enemy.x - 26, enemy.y - 52, 52 * Math.max(0, enemy.hull / 60), 7);
    }

    // The player's ship.
    drawShip(ctx, ship.x, ship.y, ship.heading, ship.sail, state.wind.angle, false, time, ship.flash);

    // Cannonballs in flight, and the splash where they land.
    for (const ball of state.balls) {
      ctx.fillStyle = '#1c1c1c';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.arc(ball.x - ball.vx * 0.01, ball.y - ball.vy * 0.01, 2.5, 0, TAU);
      ctx.fill();
    }

    // Floating combat text.
    ctx.textAlign = 'center';
    for (const float of state.floats) {
      ctx.globalAlpha = Math.min(1, float.ttl);
      ctx.fillStyle = float.color;
      ctx.font = `bold 16px ${FONT}`;
      ctx.fillText(float.text, float.x, float.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // HUD and screens sit above the world, in screen space.
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(ctx, state, time);

    if (screen === SCREEN_TITLE) {
      drawOverlay(ctx, 'BLACK FLAG SEAS', [
        'A pirate game of wind, cargo and cannon fire',
        '',
        '↑ / W  raise the sail      ↓ / S  lower the sail',
        '← → / A D  steer      SPACE or CLICK  fire the cannons',
        'X  throw cargo overboard to outrun the navy',
        '',
        `Loot ${WIN_GOLD} gold, then sail home to Pulau Harta (X)`,
        '',
        'Press ENTER or click to set sail',
        best > 0 ? `Best score: ${best}` : '',
      ], PALETTE.gold);
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay(ctx, 'BECALMED', ['The game is paused.', '', 'Press P or Esc to sail on'], PALETTE.text);
    } else if (screen === SCREEN_WON) {
      drawOverlay(ctx, 'HARTA DITEMUKAN!', [
        `You buried ${state.gold} gold on Pulau Harta. The crew drinks tonight!`,
        `Score ${state.score}   •   Ships sunk ${state.sunk}   •   Time ${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`,
        '',
        'Press R to sail again',
        best > 0 ? `Best score: ${best}` : '',
      ], PALETTE.gold);
    } else if (screen === SCREEN_SUNK) {
      drawOverlay(ctx, 'KE DASAR LAUT!', [
        'Your hull gave out and the Black Flag went down.',
        `Score ${state.score}   •   Gold looted ${state.gold}   •   Ships sunk ${state.sunk}`,
        '',
        'Press R to sail again',
        best > 0 ? `Best score: ${best}` : '',
      ], PALETTE.red);
    }
  }

  return { draw };
}
