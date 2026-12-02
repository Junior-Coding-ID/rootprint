// tests/playtest.mjs — ROOTPRINT real playtests (Node, no DOM).
// G6: festival 9/9 before End Day 12, played through the real sim.
// G7: full 18-day campaign to the final evaluation.
// G3/G4/G5: every crop grows and harvests; moisture/fertility/rootprint carry;
// out-of-season crops die at the season turn. Determinism: two identical
// runs produce byte-identical state JSON.
// Usage: node tests/playtest.mjs  (exit 0 = all pass; writes playtest-log.txt)

import { writeFileSync } from 'node:fs';
import { createGame, plant, sweep, harvest, buySeeds, buyCompost, applyCompost, sellAll, deliverAll, endDay, isMature, crateCount, seasonName } from '../game/src/sim.js';
import { CROPS, CROP_LIST } from '../game/src/crops.js';
import { playFestivalLine, playAutumnLine, buildShot } from '../game/src/shots.js';

const out = [];
const log = (m) => { out.push(m); console.log(m); };
let failures = 0;
function check(name, cond, detail = '') {
  if (cond) log(`  PASS ${name}`);
  else { failures++; log(`  FAIL ${name} ${detail}`); }
}

function waterPlanted(s) {
  const planted = [];
  for (let i = 0; i < 8; i++) if (s.beds[i].crop) planted.push(i);
  for (let i = 0; i < planted.length; i += 2) {
    const a = planted[i];
    const b = planted[i + 1] !== undefined ? planted[i + 1] : a;
    const r = sweep(s, a, b);
    if (!r.ok) throw new Error(`sweep failed day ${s.day}: ${r.reason}`);
  }
}

function harvestRipe(s) {
  for (let i = 0; i < 8; i++) {
    if (s.beds[i].crop && isMature(s.beds[i])) {
      const r = harvest(s, i);
      if (!r.ok) throw new Error(`harvest failed day ${s.day} bed ${i}: ${r.reason}`);
    }
  }
}

// ---------- G3: every crop plants, grows, harvests ----------
log('G3 — all six crops plant / grow / harvest:');
for (const id of CROP_LIST) {
  const s = createGame(7);
  s.coins = 100;
  // Jump to the crop's season by fast-forwarding empty days.
  while (seasonName(s) !== CROPS[id].season) endDay(s);
  const buy = buySeeds(s, id, 1);
  check(`${id} seed bought`, buy.ok, buy.reason || '');
  const r = plant(s, 0, id);
  check(`${id} plants in ${CROPS[id].season}`, r.ok, r.reason || '');
  // Water every morning until ripe.
  let days = 0;
  while (!isMature(s.beds[0]) && days < 10) {
    sweep(s, 0, 1);
    sweep(s, 0, 1);
    const e = endDay(s);
    days++;
    if (s.day > 18 || s.over) break;
    void e;
  }
  check(`${id} matures in ${CROPS[id].days} ticks`, isMature(s.beds[0]), `growth=${s.beds[0].growth}/${CROPS[id].days}`);
  const h = harvest(s, 0);
  check(`${id} harvests ${CROPS[id].yield}`, h.ok && h.yield === CROPS[id].yield, JSON.stringify(h));
}

// ---------- G4: moisture / fertility / rootprint carry ----------
log('G4 — sim persistence:');
{
  const s = createGame(3);
  plant(s, 0, 'radish');
  const m0 = s.beds[0].moisture;
  sweep(s, 0, 1);
  check('sweep adds +45 moisture', s.beds[0].moisture === Math.min(100, m0 + 45), `${m0} -> ${s.beds[0].moisture}`);
  const f0 = s.beds[0].fertility;
  endDay(s);
  check('growth tick consumes fertility', s.beds[0].fertility < f0, `${f0} -> ${s.beds[0].fertility}`);
  check('evaporation applies', s.beds[0].moisture < 95, `moisture=${s.beds[0].moisture}`);
  // Rootprint: same family again costs +6 per tick.
  const s2 = createGame(3);
  plant(s2, 0, 'radish');
  sweep(s2, 0, 1); endDay(s2); // growth 1, fertility 80-8=72
  sweep(s2, 0, 1); endDay(s2); // growth 2, fertility 72-8=64
  harvest(s2, 0); // lastFamily = Root
  const fAfter = s2.beds[0].fertility; // 64
  buySeeds(s2, 'radish', 1);
  plant(s2, 0, 'radish'); // same family Root on a Root bed
  sweep(s2, 0, 1);
  endDay(s2);
  check('rootprint +6 same-family tick cost', s2.beds[0].fertility === fAfter - 14, `${fAfter} -> ${s2.beds[0].fertility} (expect -14 = 8+6)`);
  // Compost +30 (on bed 0, fertility 50 after the same-family tick).
  const c = applyCompost(s2, 0);
  check('compost +30 fertility', c.ok && s2.beds[0].fertility === 80, `fertility=${s2.beds[0].fertility}`);
  // Empty bed rests +10/day.
  const e0 = s2.beds[2].fertility;
  endDay(s2);
  check('empty bed +10 fertility', s2.beds[2].fertility === Math.min(100, e0 + 10), `${e0} -> ${s2.beds[2].fertility}`);
}

// ---------- G5: forecast + out-of-season death ----------
log('G5 — season turn kills out-of-season crops:');
{
  const s = createGame(5);
  plant(s, 0, 'pea'); // Spring crop
  sweep(s, 0, 1);
  while (s.day < 6) endDay(s);
  sweep(s, 0, 1);
  const before = s.beds[0].crop;
  endDay(s); // Day 6 -> 7, Spring -> Summer
  check('pea alive at end of Spring', before === 'pea');
  check('pea withered at Summer turn', s.beds[0].crop === null && s.beds[0].lastFamily === 'Legume', `crop=${s.beds[0].crop} lastFamily=${s.beds[0].lastFamily}`);
  check('season is Summer on Day 7', seasonName(s) === 'Summer');
}

// ---------- G6: festival playtest (real, through shots.js line) ----------
log('G6 — festival playtest (crate 9/9 before End Day 12):');
{
  const { state, checkpoints, log: events } = playFestivalLine();
  check('festival crate reached 9/9', crateCount(state) >= 9 || state.crateDone, `crate=${crateCount(state)} done=${state.crateDone}`);
  check('crate completed by Day 12', state.crateDone, `day=${state.day}`);
  check('reward paid (+60 coins, trophy)', state.trophy === true, `trophy=${state.trophy}`);
  check('shot garden checkpoint exists (Day 11)', !!checkpoints.garden, '');
  check('shot soil checkpoint exists (Day 12 morning)', !!checkpoints.soil, '');
  check('shot festival checkpoint exists (9/9)', !!checkpoints.festival, '');
  const g = checkpoints.garden;
  log(`  Day 11 garden: crate ${crateCount(g)}/9, coins ${g.coins}, day ${g.day}`);
  const f = checkpoints.festival;
  log(`  Festival: crate ${crateCount(f)}/9, coins ${f.coins}, trophy ${f.trophy}, day ${f.day}`);
  check('garden checkpoint is Day 11, crate 7/9, coins 80', g.day === 11 && crateCount(g) === 7 && g.coins === 80, `day=${g.day} crate=${crateCount(g)} coins=${g.coins}`);
  const soil = checkpoints.soil;
  check('soil checkpoint is Day 12 morning, crate still 7/9', soil.day === 12 && crateCount(soil) === 7, `day=${soil.day} crate=${crateCount(soil)}`);
  check('soil checkpoint shows ripe Sunflower waiting', soil.beds[3].crop === 'sunflower' && soil.beds[3].growth === 4, JSON.stringify(soil.beds[3]));
  check('festival checkpoint is Day 12, crate 9/9, coins 140', f.day === 12 && crateCount(f) === 9 && f.coins === 140, `day=${f.day} crate=${crateCount(f)} coins=${f.coins}`);
  log(`  events: ${events.slice(-6).join(' | ')}`);
}

// ---------- G7: full 18-day campaign ----------
log('G7 — 18-day campaign to final evaluation:');
{
  const { state, autumnShot } = playAutumnLine();
  check('autumn shot is Day 17', autumnShot.day === 17, `day=${autumnShot.day}`);
  check('pumpkin growing on Day 17', autumnShot.beds.some((b) => b.crop === 'pumpkin'), JSON.stringify(autumnShot.beds.map((b) => b.crop)));
  const ripePumpkins = autumnShot.beds.filter((b) => b.crop === 'pumpkin' && b.growth >= 4).length;
  check('all 3 pumpkins ripe on Day 17', ripePumpkins === 3, `ripe=${ripePumpkins}`);
  // Finish the campaign from the autumn state.
  const s = state;
  while (!s.over) {
    const planted = [];
    for (let i = 0; i < 8; i++) if (s.beds[i].crop) planted.push(i);
    for (let i = 0; i < planted.length; i += 2) sweep(s, planted[i], planted[i + 1] ?? planted[i]);
    harvestRipe(s);
    const r = endDay(s);
    if (!r.ok) throw new Error('endDay failed in campaign tail');
    harvestRipe(s);
    sellAll(s);
  }
  check('campaign ends after Day 18', s.day === 19 && s.over, `day=${s.day} over=${s.over}`);
  check('final score computed', typeof s.finalScore === 'number' && s.finalScore > 0, `score=${s.finalScore}`);
  log(`  Final: day ${s.day}, coins ${s.coins}, score ${s.finalScore}, trophy ${s.trophy}, sweeps used ${s.stats.sweepsUsed}/54`);
}

// ---------- Determinism: two festival runs byte-identical ----------
log('Determinism — two festival runs:');
{
  const a = JSON.stringify(playFestivalLine().state);
  const b = JSON.stringify(playFestivalLine().state);
  check('festival line byte-identical across runs', a === b);
  for (const name of ['garden', 'soil', 'festival', 'autumn']) {
    const x = JSON.stringify(buildShot(name).state);
    const y = JSON.stringify(buildShot(name).state);
    check(`shot ${name} deterministic`, x === y);
  }
}

log(failures === 0 ? 'ALL PLAYTESTS PASS' : `${failures} FAILURES`);
writeFileSync(new URL('playtest-log.txt', import.meta.url), out.join('\n') + '\n');
process.exit(failures === 0 ? 0 : 1);
