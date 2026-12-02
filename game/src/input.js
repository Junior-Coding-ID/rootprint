// input.js — ROOTPRINT mouse + keyboard input.
// Click a seed card, then click a bed to plant. Click a bed to select it.
// Click a ripe bed to harvest. Click a bed with a seed selected to plant.
// Sweep: with no seed selected, click a bed to Water Sweep it and its
// right neighbour (or left neighbour at the row's edge). Keys: 1-6 pick a
// seed, S sweep the selected bed, H harvest, C compost, E end day.

import { bedAt, BUTTONS, inRect } from './layout.js';
import { hudHit } from './hud.js';
import { CROP_LIST } from './crops.js';

export function attachInput(canvas, game) {
  canvas.addEventListener('mousemove', (e) => {
    const p = canvasPos(canvas, e);
    game.ui.hover = bedAt(p.x, p.y);
    canvas.style.cursor = game.ui.hover >= 0 ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (e) => {
    const p = canvasPos(canvas, e);
    handleClick(game, p.x, p.y);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= '6') {
      game.ui.activeSeed = CROP_LIST[Number(e.key) - 1];
      game.ui.message = `Selected ${game.ui.activeSeed} seeds — click a bed to plant.`;
      game.render();
    } else if (e.key === 's' || e.key === 'S') {
      doSweep(game);
    } else if (e.key === 'h' || e.key === 'H') {
      doHarvest(game);
    } else if (e.key === 'c' || e.key === 'C') {
      doCompost(game);
    } else if (e.key === 'e' || e.key === 'E') {
      doEndDay(game);
    } else if (e.key === 'Escape') {
      game.ui.activeSeed = null;
      game.render();
    }
  });
}

export function canvasPos(canvas, e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * canvas.width,
    y: ((e.clientY - rect.top) / rect.height) * canvas.height,
  };
}

function neighbourBed(bed) {
  const col = bed % 4;
  if (col < 3) return bed + 1;
  return bed - 1;
}

export function doSweep(game) {
  const bed = game.ui.selected;
  if (bed < 0) { game.ui.message = 'Select a bed first, then sweep.'; game.render(); return; }
  const res = game.sweep(bed, neighbourBed(bed));
  if (!res.ok) game.ui.message = res.reason;
  else game.ui.sweepAnim = { beds: res.beds, t: 0, started: performance.now() };
  game.render();
}

export function doHarvest(game) {
  const bed = game.ui.selected;
  if (bed < 0) { game.ui.message = 'Select a bed first.'; game.render(); return; }
  const res = game.harvest(bed);
  if (!res.ok) game.ui.message = res.reason;
  game.render();
}

export function doCompost(game) {
  const bed = game.ui.selected;
  if (bed < 0) { game.ui.message = 'Select a bed first.'; game.render(); return; }
  const res = game.applyCompost(bed);
  if (!res.ok) game.ui.message = res.reason;
  game.render();
}

export function doEndDay(game) {
  const res = game.endDay();
  if (!res.ok) game.ui.message = res.reason;
  game.render();
}

export function handleClick(game, px, py) {
  const state = game.state;
  // HUD first.
  const hit = hudHit(state, game.ui, px, py);
  if (hit) {
    if (hit.type === 'endDay') { doEndDay(game); return; }
    if (hit.type === 'sellAll') {
      const res = game.sellAll();
      if (!res.ok) game.ui.message = res.reason;
      game.render();
      return;
    }
    if (hit.type === 'deliver') {
      const res = game.deliverAll();
      if (!res.ok) game.ui.message = res.reason;
      game.render();
      return;
    }
    if (hit.type === 'compost') { doCompost(game); return; }
    if (hit.type === 'seed') {
      game.ui.activeSeed = game.ui.activeSeed === hit.id ? null : hit.id;
      game.render();
      return;
    }
  }
  // Then beds.
  const bed = bedAt(px, py);
  if (bed < 0) return;
  game.ui.selected = bed;
  const b = state.beds[bed];
  if (game.ui.activeSeed) {
    const res = game.plant(bed, game.ui.activeSeed);
    if (!res.ok) game.ui.message = res.reason;
    else game.ui.activeSeed = null;
    game.render();
    return;
  }
  if (b.crop && game.isMature(bed)) {
    doHarvest(game);
    return;
  }
  // Plain click on a bed = Water Sweep it + neighbour.
  doSweep(game);
  void BUTTONS;
  void inRect;
}
