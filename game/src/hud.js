// hud.js — ROOTPRINT HUD. Anti-spreadsheet rule, FINAL LOCK v3:
// only FOUR blocks are permanent — (1) season + day + forecast,
// (2) coins + Water Sweeps left, (3) Mara's festival crate + stall,
// (4) one selected-bed panel. Moisture and fertility live on the beds as
// colour and texture, never as numbers — except inside the one selected panel.

import {
  CROPS, CROP_LIST, SEASONS, FESTIVAL_NEED, FESTIVAL_TOTAL,
  seasonOfDay, daysLeftInSeason,
} from './crops.js';
import {
  HEADER, CALENDAR, STALL, INVENTORY, BOTTOM, BUTTONS, inRect,
} from './layout.js';
import { crateCount, crateNeedLeft, seasonName, sellPrice, stallState, isMature } from './sim.js';

const PAPER = '#f7efdc';
const INK = '#3d2f1e';
const MUTED = '#7a6a52';
const GOLD = '#d9a441';

function panel(ctx, x, y, w, h, fill = PAPER) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(61,47,30,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function button(ctx, r, label, sub, enabled = true, accent = false) {
  ctx.fillStyle = enabled ? (accent ? GOLD : '#e9dcc0') : '#d8cbb0';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
  ctx.fillStyle = enabled ? INK : MUTED;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, r.x + r.w / 2, r.y + (sub ? 24 : 33));
  if (sub) {
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = MUTED;
    ctx.fillText(sub, r.x + r.w / 2, r.y + 44);
  }
}

function drawHeader(ctx, state) {
  panel(ctx, HEADER.x, HEADER.y, HEADER.w, HEADER.h, '#efe3c2');
  // Title.
  ctx.fillStyle = INK;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('ROOTPRINT', 24, 46);
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillStyle = MUTED;
  ctx.fillText('every bed remembers', 24, 68);
  // Season + day, centre.
  const season = seasonOfDay(state.day);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(`${season.name.toUpperCase()}  —  DAY ${state.day} / 18`, 640, 42);
  const left = daysLeftInSeason(state.day);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = left === 0 ? '#b03030' : MUTED;
  const warn = left === 0
    ? `LAST DAY of ${season.name} — out-of-season crops wither tonight!`
    : `${season.name} ends in ${left} day${left === 1 ? '' : 's'} — plant what the season rewards`;
  ctx.fillText(warn, 640, 66);
  // Coins + sweeps, right. The number is right-anchored at 1075 so even a
  // 3-digit total (39px at bold 26px) starts at ~1036, clear of the coin
  // disc (ends 1013) — the disc must never cover the first digit.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#b8860b';
  ctx.beginPath();
  ctx.arc(1000, 30, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('¢', 1000, 35);
  ctx.fillStyle = INK;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(`${state.coins}`, 1075, 40);
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = MUTED;
  ctx.fillText('coins', 1080, 62);
  // Water Sweep drops.
  for (let k = 0; k < 3; k++) {
    const dx = 1120 + k * 26;
    const dy = 30;
    ctx.fillStyle = k < state.sweepsLeft ? '#5aa0dc' : 'rgba(90,160,220,0.25)';
    ctx.beginPath();
    ctx.arc(dx, dy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(dx, dy - 12);
    ctx.lineTo(dx - 6, dy - 2);
    ctx.lineTo(dx + 6, dy - 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Water Sweep ${state.sweepsLeft}/3`, 1118, 62);
  // The trophy lives in the stall row ("Festival complete! +60 coins,
  // Golden Watering Can!") — the header stays clean for coins +
  // sweeps so nothing overlaps at 1280 wide.
}

function drawCalendar(ctx, state) {
  panel(ctx, CALENDAR.x, CALENDAR.y, CALENDAR.w, CALENDAR.h, '#e6d6ae');
  const x0 = 24;
  const cellW = 62;
  const cellH = 26;
  const y = CALENDAR.y + 5;
  for (let d = 1; d <= 18; d++) {
    const s = seasonOfDay(d);
    const cx = x0 + (d - 1) * (cellW + 4);
    ctx.fillStyle = d === state.day ? INK : s.sky;
    ctx.fillRect(cx, y, cellW, cellH);
    ctx.strokeStyle = 'rgba(61,47,30,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx + 0.5, y + 0.5, cellW - 1, cellH - 1);
    ctx.fillStyle = d === state.day ? '#fff' : INK;
    ctx.font = d === state.day ? 'bold 14px Georgia, serif' : '13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(d === 12 ? `★ ${d}` : `${d}`, cx + cellW / 2, y + 19);
  }
  // Season labels sit BELOW the day cells: cells end at CALENDAR.y + 31,
  // 12px caps top out ~1px below that, so no label ever touches a cell.
  ctx.fillStyle = MUTED;
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Spring 1–6', x0, CALENDAR.y + 41);
  ctx.fillText('Summer 7–12  ★ Festival Day 12', x0 + 6 * 66, CALENDAR.y + 41);
  ctx.fillText('Autumn 13–18 — final score Day 18', x0 + 12 * 66, CALENDAR.y + 41);
}

function drawStall(ctx, state, ui) {
  panel(ctx, STALL.x, STALL.y, STALL.w, STALL.h, '#f2e7c9');
  // Mara's kiosk: striped awning + counter.
  const kx = 36;
  const ky = STALL.y + 8;
  for (let k = 0; k < 6; k++) {
    ctx.fillStyle = k % 2 === 0 ? '#d6452f' : '#f7efdc';
    ctx.fillRect(kx + k * 22, ky, 22, 16);
  }
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(kx, ky + 16, 132, 46);
  ctx.fillStyle = '#e9dcc0';
  ctx.fillRect(kx + 6, ky + 22, 120, 34);
  ctx.fillStyle = INK;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText("MARA'S STALL", kx + 12, ky + 44);
  // Crate slots: 9 boxes, filled with the crop's colour.
  const need = crateNeedLeft(state);
  const order = [];
  for (const id of Object.keys(FESTIVAL_NEED)) {
    for (let k = 0; k < FESTIVAL_NEED[id]; k++) order.push(id);
  }
  let filled = 0;
  for (let k = 0; k < FESTIVAL_TOTAL; k++) {
    const id = order[k];
    const cx = 200 + k * 40;
    const cy = STALL.y + 16;
    // A slot is filled when its index falls inside the delivered count for its crop.
    const deliveredBefore = deliveredCountBefore(order, k);
    const slotFilled = deliveredBefore < state.crate[id];
    if (slotFilled) filled++;
    ctx.fillStyle = slotFilled ? CROPS[id].color : '#fff';
    ctx.fillRect(cx, cy, 34, 34);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 1, cy + 1, 32, 32);
    if (!slotFilled) {
      ctx.fillStyle = MUTED;
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(CROPS[id].name[0], cx + 17, cy + 22);
    }
  }
  void filled;
  void need;
  // Crate state + deadline. The message column runs 580 → 930 (COMPOST
  // button); at 14px the longest line is 334px ("... (0 days left)"),
  // ending at 914 — every string fits whole, never under the button.
  const n = crateCount(state);
  ctx.fillStyle = INK;
  ctx.font = 'bold 22px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`CRATE ${n}/${FESTIVAL_TOTAL} — ${stallState(state).toUpperCase()}`, 580, STALL.y + 32);
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = state.crateDone
    ? '#2f7a3e'
    : state.day >= 12 ? '#b03030' : MUTED;
  const msg = state.crateDone
    ? 'Festival complete! +60 coins, Golden Watering Can!'
    : state.day > 12
      ? 'Festival passed — no reward. Autumn is for Pumpkin.'
      : `Festival Day 12 — deliver before End Day 12! (${12 - state.day} day${12 - state.day === 1 ? '' : 's'} left)`;
  ctx.fillText(msg, 580, STALL.y + 58);
  ctx.fillText('Needs: 4 Basil · 3 Tomato · 2 Sunflower', 580, STALL.y + 78);
  // Buttons.
  const canDeliver = state.day <= 12 && !state.crateDone
    && Object.keys(FESTIVAL_NEED).some((id) => state.harvest[id] > 0 && state.crate[id] < FESTIVAL_NEED[id]);
  button(ctx, BUTTONS.deliver, 'DELIVER', 'to Mara’s crate', canDeliver, true);
  button(ctx, BUTTONS.compost, 'COMPOST', `${state.compost} left · 6¢ each`, state.compost > 0 || state.coins >= 6);
  void ui;
}

function deliveredCountBefore(order, k) {
  // How many slots of the same crop appear before index k.
  let c = 0;
  for (let j = 0; j < k; j++) if (order[j] === order[k]) c++;
  return c;
}

function drawInventory(ctx, state, ui) {
  panel(ctx, INVENTORY.x, INVENTORY.y, INVENTORY.w, INVENTORY.h, '#efe3c2');
  ctx.fillStyle = INK;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('SEEDS — click, then click a bed to plant:', 24, INVENTORY.y + 22);
  // Seed cards.
  let cx = 24;
  for (const id of CROP_LIST) {
    const crop = CROPS[id];
    const r = { x: cx, y: INVENTORY.y + 30, w: 104, h: 46 };
    const active = ui.activeSeed === id;
    ctx.fillStyle = active ? GOLD : '#fff';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = active ? INK : 'rgba(61,47,30,0.5)';
    ctx.lineWidth = active ? 3 : 1;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.arc(r.x + 16, r.y + 23, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(crop.name, r.x + 30, r.y + 19);
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = MUTED;
    const seasonTag = crop.season === seasonName(state) ? 'in season' : crop.season;
    ctx.fillText(`×${state.seeds[id]}  ·  ${crop.seed}¢  ·  ${seasonTag}`, r.x + 30, r.y + 36);
    ui.seedRects[id] = r;
    cx += 112;
  }
  // Harvest basket.
  const bx = 712;
  ctx.fillStyle = INK;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('BASKET — harvest to sell (+2 in season):', bx, INVENTORY.y + 22);
  let hx = bx;
  for (const id of CROP_LIST) {
    const crop = CROPS[id];
    const qty = state.harvest[id];
    ctx.fillStyle = qty > 0 ? crop.color : 'rgba(61,47,30,0.3)';
    ctx.beginPath();
    ctx.arc(hx + 10, INVENTORY.y + 52, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${crop.name} ×${qty}`, hx + 24, INVENTORY.y + 56);
    hx += 92;
  }
  void SEASONS;
}

function drawBottom(ctx, state, ui) {
  panel(ctx, BOTTOM.x, BOTTOM.y, BOTTOM.w, BOTTOM.h, '#e6d6ae');
  // Selected-bed panel (the ONE place moisture/fertility appear as numbers).
  const i = ui.selected >= 0 ? ui.selected : 0;
  const bed = state.beds[i];
  ctx.fillStyle = INK;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'left';
  let line = `BED ${i + 1} — `;
  if (bed.crop) {
    const crop = CROPS[bed.crop];
    line += `${crop.name} ${bed.growth}/${crop.days}${isMature(bed) ? ' RIPE!' : ''}  ·  `;
  } else {
    line += 'empty  ·  ';
  }
  line += `Moisture ${bed.moisture}%  ·  Fertility ${bed.fertility}%  ·  Remembers: ${bed.lastFamily ?? 'nothing yet'}`;
  ctx.fillText(line, 24, BOTTOM.y + 28);
  const warn = bed.crop ? null : null;
  void warn;
  // Message log.
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillStyle = MUTED;
  const last = state.log[state.log.length - 1] || '';
  ctx.fillText(last, 24, BOTTOM.y + 54);
  // Buttons.
  const hasBasket = CROP_LIST.some((id) => state.harvest[id] > 0);
  button(ctx, BUTTONS.sellAll, 'SELL ALL', hasBasket ? 'basket → coins' : 'basket empty', hasBasket);
  button(ctx, BUTTONS.endDay, 'END DAY', state.over ? 'campaign over' : `→ Day ${Math.min(state.day + 1, 18)}`, !state.over, true);
  if (state.over) {
    ctx.fillStyle = '#2f7a3e';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`CAMPAIGN COMPLETE — final score ${state.finalScore}`, 640, BOTTOM.y + 30);
  }
}

export function drawHud(ctx, state, ui) {
  drawHeader(ctx, state);
  drawCalendar(ctx, state);
  drawStall(ctx, state, ui);
  drawInventory(ctx, state, ui);
  drawBottom(ctx, state, ui);
}

// Hit-test for HUD clicks; returns an action descriptor or null.
export function hudHit(state, ui, px, py) {
  if (inRect(px, py, BUTTONS.endDay)) return { type: 'endDay' };
  if (inRect(px, py, BUTTONS.sellAll)) return { type: 'sellAll' };
  if (inRect(px, py, BUTTONS.deliver)) return { type: 'deliver' };
  if (inRect(px, py, BUTTONS.compost)) return { type: 'compost' };
  for (const id of CROP_LIST) {
    const r = ui.seedRects[id];
    if (r && inRect(px, py, r)) return { type: 'seed', id };
  }
  return null;
}
