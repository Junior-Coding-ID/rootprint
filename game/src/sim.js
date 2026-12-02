// sim.js — ROOTPRINT pure simulation. No DOM, no Math.random, no Date.
// Importable from Node for the automated playtests (festival + 18-day campaign)
// and from the browser game. Every rule here is FINAL LOCK v3:
//
//   Water Sweep: 3/day, 1-2 adjacent beds in one row, +45 moisture (0-100).
//     Growth needs moisture >= 40. Evaporation Spring 20 / Summer 25 / Autumn 20.
//   Soil Ledger: fertility 0-100, growth needs >= 25. Tick cost 8/12/16 for
//     2/3/4-day crops. Compost +30. Legume harvest +18. Empty bed +10/day.
//   Rootprint: a bed remembers the last crop family grown on it (>= 1 tick).
//     Planting the same family again costs +6 fertility per growth tick.
//   Seasons: Spring 1-6, Summer 7-12, Autumn 13-18. A crop out of season DIES
//     when the season turns, even if mature. Forecast warns before planting.
//   Festival (Mara, Day 12): crate 4 Basil + 3 Tomato + 2 Sunflower, delivered
//     before End Day 12, pays 60 coins + the Golden Watering Can trophy.

import {
  CROPS, CROP_LIST, SEASONS, FESTIVAL_NEED, FESTIVAL_TOTAL,
  FESTIVAL_REWARD, FESTIVAL_DAY, seasonOfDay, daysLeftInSeason, tickCost,
} from './crops.js';

export const BED_COUNT = 8;
export const SWEEPS_PER_DAY = 3;
export const SWEEP_MOISTURE = 45;
export const MOISTURE_MIN_GROW = 40;
export const FERTILITY_MIN_GROW = 25;
export const COMPOST_BONUS = 30;
export const COMPOST_PRICE = 6;
export const LEGUME_BONUS = 18;
export const EMPTY_BED_BONUS = 10;
export const ROOTPRINT_PENALTY = 6;
export const START_COINS = 30;
export const CAMPAIGN_DAYS = 18;
export const IN_SEASON_BONUS = 2;

export function newBed() {
  return { crop: null, growth: 0, moisture: 50, fertility: 80, lastFamily: null };
}

export function createGame(seed = 1) {
  const seeds = {};
  const harvest = {};
  for (const id of CROP_LIST) { seeds[id] = 0; harvest[id] = 0; }
  seeds.radish = 3;
  seeds.pea = 3;
  return {
    seed,
    day: 1,
    coins: START_COINS,
    sweepsLeft: SWEEPS_PER_DAY,
    seeds,
    harvest,
    compost: 3,
    crate: { basil: 0, tomato: 0, sunflower: 0 },
    crateDone: false,
    trophy: false,
    festivalMissed: false,
    beds: Array.from({ length: BED_COUNT }, newBed),
    log: ['Day 1 — Spring. Plant Radish and Pea now; Summer pays for Basil, Tomato, Sunflower.'],
    over: false,
    finalScore: null,
    stats: { harvested: 0, earned: 0, sweepsUsed: 0, planted: 0, compostUsed: 0 },
  };
}

export function seasonName(state) {
  return seasonOfDay(state.day).name;
}

export function crateCount(state) {
  return state.crate.basil + state.crate.tomato + state.crate.sunflower;
}

export function crateNeedLeft(state) {
  const left = {};
  for (const id of Object.keys(FESTIVAL_NEED)) left[id] = FESTIVAL_NEED[id] - state.crate[id];
  return left;
}

export function isMature(bed) {
  return bed.crop !== null && bed.growth >= CROPS[bed.crop].days;
}

export function sellPrice(state, cropId) {
  const crop = CROPS[cropId];
  return crop.sell + (crop.season === seasonName(state) ? IN_SEASON_BONUS : 0);
}

export function forecastWarning(state, cropId) {
  const crop = CROPS[cropId];
  const now = seasonName(state);
  if (crop.season === now) return null;
  const left = daysLeftInSeason(state.day);
  return `${crop.name} is a ${crop.season} crop — it will WITHER when ${now} ends in ${left} day${left === 1 ? '' : 's'}.`;
}

function pushLog(state, msg) {
  state.log.push(msg);
  if (state.log.length > 6) state.log.shift();
}

export function plant(state, bedIdx, cropId) {
  const bed = state.beds[bedIdx];
  const crop = CROPS[cropId];
  if (!bed || !crop) return { ok: false, reason: 'no such bed or crop' };
  if (state.over) return { ok: false, reason: 'campaign is over' };
  if (bed.crop) return { ok: false, reason: 'bed is already planted' };
  if (state.seeds[cropId] <= 0) return { ok: false, reason: `no ${crop.name} seeds left — buy more` };
  bed.crop = cropId;
  bed.growth = 0;
  state.seeds[cropId] -= 1;
  state.stats.planted += 1;
  const warn = forecastWarning(state, cropId);
  pushLog(state, `Planted ${crop.name} in bed ${bedIdx + 1}.${warn ? ' ' + warn : ''}`);
  return { ok: true, warning: warn };
}

export function bedRow(bedIdx) {
  return bedIdx < 4 ? 0 : 1;
}

// A sweep waters one bed, or two beds adjacent in the same row.
export function sweep(state, bedA, bedB = bedA) {
  if (state.over) return { ok: false, reason: 'campaign is over' };
  if (state.sweepsLeft <= 0) return { ok: false, reason: 'no Water Sweeps left today' };
  const beds = bedA === bedB ? [bedA] : [bedA, bedB];
  for (const b of beds) if (!state.beds[b]) return { ok: false, reason: 'no such bed' };
  if (beds.length === 2) {
    if (bedRow(bedA) !== bedRow(bedB) || Math.abs(bedA - bedB) !== 1) {
      return { ok: false, reason: 'a sweep covers 2 adjacent beds in one row' };
    }
  }
  for (const b of beds) {
    state.beds[b].moisture = Math.min(100, state.beds[b].moisture + SWEEP_MOISTURE);
  }
  state.sweepsLeft -= 1;
  state.stats.sweepsUsed += 1;
  pushLog(state, `Water Sweep on bed${beds.length === 2 ? 's' : ''} ${beds.map((b) => b + 1).join(' + ')} (+45 moisture).`);
  return { ok: true, beds };
}

export function applyCompost(state, bedIdx) {
  const bed = state.beds[bedIdx];
  if (!bed) return { ok: false, reason: 'no such bed' };
  if (state.over) return { ok: false, reason: 'campaign is over' };
  if (state.compost <= 0) return { ok: false, reason: 'no compost left — buy more (6 coins)' };
  if (bed.fertility >= 100) return { ok: false, reason: 'soil is already at full fertility' };
  bed.fertility = Math.min(100, bed.fertility + COMPOST_BONUS);
  state.compost -= 1;
  state.stats.compostUsed += 1;
  pushLog(state, `Compost on bed ${bedIdx + 1} (+30 fertility).`);
  return { ok: true };
}

export function harvest(state, bedIdx) {
  const bed = state.beds[bedIdx];
  if (!bed) return { ok: false, reason: 'no such bed' };
  if (state.over) return { ok: false, reason: 'campaign is over' };
  if (!bed.crop) return { ok: false, reason: 'nothing growing here' };
  if (!isMature(bed)) {
    const crop = CROPS[bed.crop];
    return { ok: false, reason: `${crop.name} is not ripe yet (${bed.growth}/${crop.days})` };
  }
  const crop = CROPS[bed.crop];
  state.harvest[bed.crop] += crop.yield;
  state.stats.harvested += crop.yield;
  if (crop.family === 'Legume') {
    bed.fertility = Math.min(100, bed.fertility + LEGUME_BONUS);
  }
  bed.lastFamily = crop.family;
  pushLog(state, `Harvested ${crop.yield} ${crop.name} from bed ${bedIdx + 1}${crop.family === 'Legume' ? ' — soil fed +18.' : '.'}`);
  bed.crop = null;
  bed.growth = 0;
  return { ok: true, crop: crop.id, yield: crop.yield };
}

export function buySeeds(state, cropId, qty = 1) {
  const crop = CROPS[cropId];
  if (!crop) return { ok: false, reason: 'no such crop' };
  if (state.over) return { ok: false, reason: 'campaign is over' };
  const cost = crop.seed * qty;
  if (state.coins < cost) return { ok: false, reason: `need ${cost} coins for ${qty} ${crop.name} seed${qty > 1 ? 's' : ''}` };
  state.coins -= cost;
  state.seeds[cropId] += qty;
  pushLog(state, `Bought ${qty} ${crop.name} seed${qty > 1 ? 's' : ''} for ${cost} coins.`);
  return { ok: true };
}

export function buyCompost(state, qty = 1) {
  if (state.over) return { ok: false, reason: 'campaign is over' };
  const cost = COMPOST_PRICE * qty;
  if (state.coins < cost) return { ok: false, reason: `need ${cost} coins for compost` };
  state.coins -= cost;
  state.compost += qty;
  pushLog(state, `Bought ${qty} compost for ${cost} coins.`);
  return { ok: true };
}

export function sell(state, cropId, qty = 1) {
  if (state.over) return { ok: false, reason: 'campaign is over' };
  if (!CROPS[cropId]) return { ok: false, reason: 'no such crop' };
  if (state.harvest[cropId] < qty) return { ok: false, reason: `only ${state.harvest[cropId]} ${CROPS[cropId].name} in the basket` };
  const price = sellPrice(state, cropId) * qty;
  state.harvest[cropId] -= qty;
  state.coins += price;
  state.stats.earned += price;
  pushLog(state, `Sold ${qty} ${CROPS[cropId].name} for ${price} coins${CROPS[cropId].season === seasonName(state) ? ' (in-season +2 each).' : '.'}`);
  return { ok: true, price };
}

export function sellAll(state) {
  let total = 0;
  let count = 0;
  for (const id of CROP_LIST) {
    const qty = state.harvest[id];
    if (qty > 0) {
      total += sellPrice(state, id) * qty;
      count += qty;
      state.harvest[id] = 0;
    }
  }
  if (count === 0) return { ok: false, reason: 'basket is empty' };
  state.coins += total;
  state.stats.earned += total;
  pushLog(state, `Sold the whole basket: ${count} crops for ${total} coins.`);
  return { ok: true, price: total, count };
}

export function deliver(state, cropId, qty = 1) {
  if (state.over) return { ok: false, reason: 'campaign is over' };
  if (state.day > FESTIVAL_DAY) return { ok: false, reason: 'the festival has passed' };
  if (!(cropId in FESTIVAL_NEED)) return { ok: false, reason: `${CROPS[cropId].name} is not on Mara's list` };
  if (state.crate[cropId] + qty > FESTIVAL_NEED[cropId]) {
    return { ok: false, reason: `Mara needs only ${FESTIVAL_NEED[cropId] - state.crate[cropId]} more ${CROPS[cropId].name}` };
  }
  if (state.harvest[cropId] < qty) return { ok: false, reason: `only ${state.harvest[cropId]} ${CROPS[cropId].name} in the basket` };
  state.harvest[cropId] -= qty;
  state.crate[cropId] += qty;
  pushLog(state, `Delivered ${qty} ${CROPS[cropId].name} to Mara's crate (${crateCount(state)}/${FESTIVAL_TOTAL}).`);
  if (crateCount(state) === FESTIVAL_TOTAL && !state.crateDone) {
    state.crateDone = true;
    state.trophy = true;
    state.coins += FESTIVAL_REWARD;
    pushLog(state, `FESTIVAL COMPLETE! Mara pays ${FESTIVAL_REWARD} coins + the Golden Watering Can!`);
  }
  return { ok: true };
}

export function deliverAll(state) {
  let moved = 0;
  for (const id of Object.keys(FESTIVAL_NEED)) {
    const want = FESTIVAL_NEED[id] - state.crate[id];
    const give = Math.min(want, state.harvest[id]);
    if (give > 0) {
      state.harvest[id] -= give;
      state.crate[id] += give;
      moved += give;
    }
  }
  if (moved === 0) return { ok: false, reason: 'nothing in the basket matches Mara\u2019s list' };
  pushLog(state, `Delivered ${moved} crops to Mara's crate (${crateCount(state)}/${FESTIVAL_TOTAL}).`);
  if (crateCount(state) === FESTIVAL_TOTAL && !state.crateDone) {
    state.crateDone = true;
    state.trophy = true;
    state.coins += FESTIVAL_REWARD;
    pushLog(state, `FESTIVAL COMPLETE! Mara pays ${FESTIVAL_REWARD} coins + the Golden Watering Can!`);
  }
  return { ok: true, moved };
}

// One growth tick per planted bed, then evaporation, then the season turns.
export function endDay(state) {
  if (state.over) return { ok: false, reason: 'campaign is over', events: [] };
  const events = [];
  const season = seasonOfDay(state.day);
  for (let i = 0; i < state.beds.length; i++) {
    const bed = state.beds[i];
    if (bed.crop) {
      const crop = CROPS[bed.crop];
      const wet = bed.moisture >= MOISTURE_MIN_GROW;
      const rich = bed.fertility >= FERTILITY_MIN_GROW;
      if (bed.growth >= crop.days) {
        // Ripe plants stop growing and stop eating fertility; they wait to be picked.
        events.push(`bed ${i + 1}: ${crop.name} is ripe and waiting (${bed.growth}/${crop.days})`);
      } else if (wet && rich) {
        const penalty = bed.lastFamily === crop.family ? ROOTPRINT_PENALTY : 0;
        bed.growth += 1;
        bed.fertility = Math.max(0, bed.fertility - (tickCost(crop) + penalty));
        events.push(`bed ${i + 1}: ${crop.name} grew to ${bed.growth}/${crop.days}${penalty ? ' (same family as last crop: +6 fertility cost)' : ''}`);
      } else if (!wet) {
        events.push(`bed ${i + 1}: ${crop.name} thirsty — moisture ${bed.moisture}% < 40%, no growth`);
      } else {
        events.push(`bed ${i + 1}: ${crop.name} starved — fertility ${bed.fertility}% < 25%, no growth`);
      }
      bed.moisture = Math.max(0, bed.moisture - season.evap);
    } else {
      bed.fertility = Math.min(100, bed.fertility + EMPTY_BED_BONUS);
      bed.moisture = Math.max(0, bed.moisture - season.evap);
    }
  }
  state.day += 1;
  state.sweepsLeft = SWEEPS_PER_DAY;
  if (state.day > CAMPAIGN_DAYS) {
    state.over = true;
    state.finalScore = computeFinalScore(state);
    events.push('Day 18 is done — the season turns for good. Campaign complete!');
    pushLog(state, `Campaign complete! Final score ${state.finalScore}.`);
    return { ok: true, events };
  }
  const next = seasonOfDay(state.day);
  if (next.name !== season.name) {
    // Season turn: out-of-season crops die, even if mature.
    for (let i = 0; i < state.beds.length; i++) {
      const bed = state.beds[i];
      if (bed.crop && CROPS[bed.crop].season !== next.name) {
        const crop = CROPS[bed.crop];
        if (bed.growth >= 1) bed.lastFamily = crop.family;
        events.push(`bed ${i + 1}: ${crop.name} WITHERED — ${season.name} is over, ${crop.name} only lives in ${crop.season}`);
        bed.crop = null;
        bed.growth = 0;
      }
    }
    events.push(`${next.name} begins! ${next.name === 'Summer' ? 'Basil, Tomato and Sunflower pay +2 in season.' : next.name === 'Autumn' ? 'Pumpkin is the last crop standing.' : ''}`);
    pushLog(state, `${next.name} begins — out-of-season crops withered.`);
  }
  if (state.day === FESTIVAL_DAY && !state.crateDone && !state.festivalMissed) {
    events.push('TODAY is the Harvest Festival — deliver the crate before End Day!');
    pushLog(state, 'Harvest Festival TODAY — deliver the crate before End Day!');
  }
  if (state.day === FESTIVAL_DAY + 1 && !state.crateDone) {
    state.festivalMissed = true;
    events.push('The festival passed without a full crate. No reward — the campaign goes on.');
    pushLog(state, 'Festival missed — no reward. On to Autumn.');
  }
  return { ok: true, events };
}

export function computeFinalScore(state) {
  let score = state.coins;
  for (const id of CROP_LIST) score += state.harvest[id] * sellPrice(state, id);
  score += state.seeds.radish * 0 + state.seeds.pea * 0;
  if (state.crateDone) score += 40;
  if (state.trophy) score += 10;
  return score;
}

export function stallState(state) {
  const n = crateCount(state);
  if (n === 0) return 'Empty';
  if (n <= 6) return 'Filling';
  if (n <= 8) return 'Preparing';
  return 'Complete';
}

// Snapshot for screenshots / tests: plain JSON, no functions.
export function snapshot(state) {
  return JSON.parse(JSON.stringify(state));
}

export { SEASONS };
