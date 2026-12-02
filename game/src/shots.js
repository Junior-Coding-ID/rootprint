// shots.js — ROOTPRINT deterministic screenshot states.
// Each ?shot= builds its state by PLAYING the real simulation through the
// same scripted festival run the automated playtest proves (see
// tests/playtest.mjs). No hand-placed state: if the sim could not reach the
// crate, the shot could not exist either. Seed is fixed per shot, so every
// render is byte-identical.

import { createGame, plant, sweep, harvest, buySeeds, applyCompost, deliverAll, endDay, sellAll, isMature } from './sim.js';
import { CROPS } from './crops.js';

// Water only the planted beds that are thirsty (moisture < 45), pairing
// adjacent beds within the same row so one sweep covers two beds.
// Never more than 3 sweeps a day — the sim enforces it, this throws if hit.
function waterThirsty(s) {
  const thirsty = [];
  for (let i = 0; i < 8; i++) {
    if (s.beds[i].crop && s.beds[i].moisture < 45) thirsty.push(i);
  }
  let used = 0;
  for (let row = 0; row < 2; row++) {
    const inRow = thirsty.filter((b) => Math.floor(b / 4) === row).sort((a, b) => a - b);
    for (let k = 0; k < inRow.length; k++) {
      const a = inRow[k];
      if (k + 1 < inRow.length && inRow[k + 1] === a + 1) {
        const r = sweep(s, a, a + 1);
        if (!r.ok) throw new Error(`sweep failed day ${s.day}: ${r.reason}`);
        used++;
        k++;
      } else {
        const r = sweep(s, a, a);
        if (!r.ok) throw new Error(`sweep failed day ${s.day}: ${r.reason}`);
        used++;
      }
    }
  }
  if (used > 3) throw new Error(`water budget blown day ${s.day}: ${used} sweeps`);
}

// Harvest every ripe bed, except Sunflower before Day 12 — it waits ripe in
// its bed so Shot 01 shows it tall and Shot 02 shows Festival-day tension —
// and except the display beds (4, 5), which stay planted so the cover shows
// crops at several growth stages instead of empty soil.
const DISPLAY_BEDS = new Set([4, 5]);
function harvestRipe(s, holdSunflower, holdBeds = new Set()) {
  for (let i = 0; i < 8; i++) {
    const b = s.beds[i];
    if (b.crop && isMature(b)) {
      if (holdSunflower && b.crop === 'sunflower') continue;
      if (holdBeds.has(i)) continue;
      const r = harvest(s, i);
      if (!r.ok) throw new Error(`harvest failed day ${s.day} bed ${i}: ${r.reason}`);
    }
  }
}

function step(fn, label) {
  const r = fn();
  if (r && r.ok === false) throw new Error(`festival line failed at ${label}: ${r.reason}`);
  return r;
}

// The proven festival line, played day by day. Spring: 2 Radish + 2 Pea.
// Summer Day 7: 2 Basil + 1 Tomato + 1 Sunflower (each on a bed whose last
// family differs, so no Rootprint penalty). Basil ripe Day 9, Tomato Day 10,
// Sunflower ripe Day 11 — harvested and delivered on Festival Day 12.
export function playFestivalLine() {
  const s = createGame(1);
  const log = [];
  const checkpoints = {};
  // --- Spring: Days 1-6 ---
  step(() => plant(s, 0, 'radish'), 'D1 radish 0');
  step(() => plant(s, 1, 'radish'), 'D1 radish 1');
  step(() => plant(s, 3, 'pea'), 'D1 pea 3');
  step(() => plant(s, 4, 'pea'), 'D1 pea 4');
  while (s.day <= 6) {
    waterThirsty(s);
    harvestRipe(s, false);
    const r = endDay(s);
    if (!r.ok) throw new Error(`endDay failed day ${s.day}`);
    log.push(...r.events);
    harvestRipe(s, false);
    if (s.day <= 6) sellAll(s);
  }
  // --- Summer: Days 7-12 ---
  step(() => buySeeds(s, 'basil', 2), 'buy basil x2');
  step(() => buySeeds(s, 'tomato', 1), 'buy tomato');
  step(() => buySeeds(s, 'sunflower', 1), 'buy sunflower');
  if (s.beds[3].fertility < 70) step(() => applyCompost(s, 3), 'compost sunflower bed');
  step(() => plant(s, 0, 'basil'), 'D7 basil 0');
  step(() => plant(s, 1, 'basil'), 'D7 basil 1');
  step(() => plant(s, 2, 'tomato'), 'D7 tomato 2');
  step(() => plant(s, 3, 'sunflower'), 'D7 sunflower 3');
  while (s.day <= 12 && !s.over) {
    if (s.day === 9) {
      // Display beds: one Basil + one Sunflower for the cover's growth
      // stages. They are never harvested in this line; they wither at the
      // Autumn turn like every other Summer crop.
      step(() => buySeeds(s, 'basil', 1), 'buy display basil');
      step(() => buySeeds(s, 'sunflower', 1), 'buy display sunflower');
      step(() => plant(s, 4, 'basil'), 'D9 display basil 4');
      step(() => plant(s, 5, 'sunflower'), 'D9 display sunflower 5');
    }
    waterThirsty(s);
    harvestRipe(s, true, DISPLAY_BEDS);
    if (s.day === 11 && !checkpoints.garden) {
      // Shot 01: Summer Day 11, crate 7/9, Sunflower ripe in its bed.
      // The sweep droplets are a UI animation (ui.sweepAnim); the state
      // itself is the real Day 11 morning state.
      checkpoints.garden = JSON.parse(JSON.stringify(s));
      checkpoints.gardenSwept = checkpoints.garden;
    }
    if (s.day === 12 && !checkpoints.soil) {
      // Shot 02: Festival morning — crate 7/9, Sunflower ripe, deliver today.
      sweep(s, 2, 3);
      checkpoints.soil = JSON.parse(JSON.stringify(s));
    }
    if (s.day === 12) {
      harvestRipe(s, false, DISPLAY_BEDS); // the Sunflower finally comes in
      deliverAll(s);
      if (s.crateDone) checkpoints.festival = JSON.parse(JSON.stringify(s));
    } else {
      deliverAll(s);
    }
    const r = endDay(s);
    if (!r.ok) throw new Error(`endDay failed day ${s.day}`);
    log.push(...r.events);
    // After End Day, harvest + deliver only while the festival is still
    // open: on Day 11's end the new day is 12, and the Sunflower must wait
    // for Festival morning — otherwise the crate completes a day early and
    // the Day 12 soil shot shows 9/9 instead of 7/9.
    if (s.day < 12) {
      harvestRipe(s, true, DISPLAY_BEDS);
      deliverAll(s);
    }
    if (s.crateDone && !checkpoints.festival) checkpoints.festival = JSON.parse(JSON.stringify(s));
  }
  return { state: s, checkpoints, log };
}

// Autumn line: after the festival, plant Pumpkin on Day 13, ripe Day 17.
export function playAutumnLine() {
  const { state } = playFestivalLine();
  const s = state;
  const log = [];
  while (s.day <= 18 && !s.over) {
    if (s.day === 13) {
      step(() => buySeeds(s, 'pumpkin', 3), 'buy pumpkin x3');
      // Bed 4 grew display Basil all Summer: its fertility is low, so it
      // needs compost before a 4-day Pumpkin can finish its ticks.
      for (const b of [0, 1, 4]) {
        if (s.beds[b].fertility < 70) step(() => applyCompost(s, b), `compost pumpkin bed ${b}`);
      }
      step(() => plant(s, 0, 'pumpkin'), 'D13 pumpkin 0');
      step(() => plant(s, 1, 'pumpkin'), 'D13 pumpkin 1');
      step(() => plant(s, 4, 'pumpkin'), 'D13 pumpkin 4');
    }
    waterThirsty(s);
    if (s.day === 17) {
      // Shot 04: Autumn Day 17 — Pumpkins ripe in their beds, rootprints
      // from Summer still on the badges. Snapshot BEFORE harvesting.
      const shot = JSON.parse(JSON.stringify(s));
      return { state: s, autumnShot: shot, log };
    }
    for (let i = 0; i < 8; i++) {
      const b = s.beds[i];
      if (b.crop && isMature(b)) {
        const r = harvest(s, i);
        if (!r.ok) throw new Error(`autumn harvest failed day ${s.day} bed ${i}: ${r.reason}`);
      }
    }
    const r = endDay(s);
    if (!r.ok) throw new Error(`endDay failed day ${s.day}`);
    log.push(...r.events);
    sellAll(s);
  }
  return { state: s, autumnShot: JSON.parse(JSON.stringify(s)), log };
}

export function buildShot(name) {
  if (name === 'garden') {
    const { checkpoints } = playFestivalLine();
    const state = checkpoints.gardenSwept || checkpoints.garden;
    return { state, ui: { selected: 3, hover: -1, activeSeed: null, seedRects: {}, sweepAnim: { beds: [2, 3], t: 0.45 } } };
  }
  if (name === 'soil') {
    const { checkpoints } = playFestivalLine();
    const state = checkpoints.soil;
    return { state, ui: { selected: 3, hover: -1, activeSeed: null, seedRects: {}, sweepAnim: { beds: [2, 3], t: 0.3 } } };
  }
  if (name === 'festival') {
    const { checkpoints } = playFestivalLine();
    const state = checkpoints.festival;
    if (!state) throw new Error('festival checkpoint missing — crate never reached 9/9');
    return { state, ui: { selected: 2, hover: -1, activeSeed: null, seedRects: {}, sweepAnim: null } };
  }
  if (name === 'autumn') {
    const { autumnShot } = playAutumnLine();
    return { state: autumnShot, ui: { selected: 0, hover: -1, activeSeed: null, seedRects: {}, sweepAnim: null } };
  }
  throw new Error(`unknown shot: ${name}`);
}

export { CROPS };
