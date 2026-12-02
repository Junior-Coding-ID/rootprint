// main.js — ROOTPRINT bootstrap. Wires the pure sim to the canvas:
// one animation frame loop (sweep animation + redraw on demand), deterministic
// ?shot= states for screenshots, and a fresh campaign otherwise.

import { createGame, plant, sweep, harvest, applyCompost, buySeeds, buyCompost, sell, sellAll, deliver, deliverAll, endDay, isMature } from './sim.js';
import { drawGarden } from './render.js';
import { drawHud } from './hud.js';
import { attachInput } from './input.js';
import { buildShot } from './shots.js';
import { W, H } from './layout.js';

function makeGame(state) {
  const game = {
    state,
    ui: {
      selected: 0,
      hover: -1,
      activeSeed: null,
      seedRects: {},
      sweepAnim: null,
      message: '',
    },
    canvas: null,
    ctx: null,
    render() {
      const { ctx } = game;
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      drawGarden(ctx, game.state, game.ui);
      drawHud(ctx, game.state, game.ui);
      if (game.ui.message) {
        ctx.fillStyle = '#3d2f1e';
        ctx.font = 'italic 14px Georgia, serif';
        ctx.textAlign = 'left';
        ctx.fillText(game.ui.message, 24, 790 - 0);
      }
    },
    // Sim actions, bound so input.js calls game.plant(...) etc.
    plant(bed, crop) { return plant(game.state, bed, crop); },
    sweep(a, b) { return sweep(game.state, a, b); },
    harvest(bed) { return harvest(game.state, bed); },
    applyCompost(bed) { return applyCompost(game.state, bed); },
    buySeeds(id, n) { return buySeeds(game.state, id, n); },
    buyCompost(n) { return buyCompost(game.state, n); },
    sell(id, n) { return sell(game.state, id, n); },
    sellAll() { return sellAll(game.state); },
    deliver(id, n) { return deliver(game.state, id, n); },
    deliverAll() { return deliverAll(game.state); },
    endDay() { return endDay(game.state); },
    isMature(bed) { return isMature(game.state.beds[bed]); },
  };
  return game;
}

function start() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  let game;
  if (shot) {
    const built = buildShot(shot);
    game = makeGame(built.state);
    game.ui = { ...game.ui, ...built.ui };
    game.ui.seedRects = {};
  } else {
    game = makeGame(createGame(1));
  }
  game.canvas = canvas;
  game.ctx = ctx;
  game.shotMode = !!shot; // in ?shot= mode the frame is frozen: the sweep
  // droplets sit at their fixed t so two renders are byte-identical.
  attachInput(canvas, game);
  // Animation loop: only the sweep droplets move; everything else is static
  // between actions, so redraws are cheap and deterministic per frame.
  let last = performance.now();
  function frame(now) {
    const dt = now - last;
    last = now;
    if (game.ui.sweepAnim && !game.shotMode) {
      game.ui.sweepAnim.t += dt / 350;
      if (game.ui.sweepAnim.t >= 1) game.ui.sweepAnim = null;
      game.render();
    }
    requestAnimationFrame(frame);
  }
  game.render();
  requestAnimationFrame(frame);
  window.ROOTPRINT = game;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start);
} else {
  start();
}
