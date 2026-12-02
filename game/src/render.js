// render.js — ROOTPRINT garden renderer (canvas 2D, no assets, no network).
// Draws the paper-and-soil garden: beds whose soil colour IS the moisture,
// speckles that ARE the fertility, a family badge that IS the rootprint,
// plants recognisable at every growth stage, and Mara the gardener holding
// the watering can on the left strip. Deterministic: all decoration comes
// from a seeded RNG, never Math.random.

import { CROPS, FAMILY_COLORS, FAMILY_LETTER, seasonOfDay } from './crops.js';
import { bedRect, GARDENER, W, H } from './layout.js';
import { makeRng } from './rng.js';
import { isMature } from './sim.js';

const PAPER = '#f7efdc';
const INK = '#3d2f1e';
const GRASS = '#8fb45e';
const GRASS_DARK = '#7aa34e';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixColor(c1, c2, t) {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r},${g},${b})`;
}

const SOIL_DRY = [201, 160, 107];
const SOIL_WET = [96, 66, 38];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function leaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Growth stage from growth fraction: 0 sprout, 1 growing, 2 near-ripe, 3 mature.
export function growthStage(bed) {
  if (!bed.crop) return -1;
  const crop = CROPS[bed.crop];
  const f = bed.growth / crop.days;
  if (f <= 0) return 0;
  if (f < 0.5) return 1;
  if (f < 1) return 2;
  return 3;
}

function drawPlant(ctx, shape, stage, cx, baseY, s, color, leafColor) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  if (stage === 0) {
    // Sprout: two small leaves.
    leaf(ctx, 0, -6, 16, -0.7, leafColor);
    leaf(ctx, 0, -6, 16, -2.4, leafColor);
    ctx.strokeStyle = '#4e8f3a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -6);
    ctx.stroke();
  } else if (shape === 'sunflower') {
    const h = stage === 1 ? 42 : stage === 2 ? 66 : 88;
    ctx.strokeStyle = '#4e8f3a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(6, -h / 2, 0, -h);
    ctx.stroke();
    leaf(ctx, 0, -h * 0.45, 26, -0.9, leafColor);
    leaf(ctx, 2, -h * 0.65, 24, -2.2, leafColor);
    if (stage === 2) {
      ellipse(ctx, 0, -h - 4, 9, 9, '#7fae3f');
    } else if (stage === 3) {
      ellipse(ctx, 0, -h - 8, 20, 20, '#f2b705');
      ellipse(ctx, 0, -h - 8, 11, 11, '#7a4a21');
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ellipse(ctx, Math.cos(a) * 20, -h - 8 + Math.sin(a) * 20, 5, 3, '#f2b705');
      }
    }
  } else if (shape === 'pumpkin') {
    // Sprawling vine, low and wide.
    ctx.strokeStyle = '#4e8f3a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-34, -2);
    ctx.quadraticCurveTo(0, -14, 34, -2);
    ctx.stroke();
    leaf(ctx, -18, -8, 22, -0.8, leafColor);
    leaf(ctx, 8, -10, 22, -2.3, leafColor);
    leaf(ctx, 26, -4, 18, -0.4, leafColor);
    if (stage === 2) ellipse(ctx, 6, -6, 10, 8, '#f0a83c');
    if (stage === 3) {
      ellipse(ctx, 4, -8, 24, 18, color);
      ctx.strokeStyle = '#b85c14';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(4, -24);
      ctx.quadraticCurveTo(8, -32, 2, -34);
      ctx.stroke();
    }
  } else if (shape === 'pea') {
    const h = stage === 1 ? 34 : stage === 2 ? 52 : 64;
    ctx.strokeStyle = '#3f7d33';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-8, -h / 2, 2, -h);
    ctx.stroke();
    leaf(ctx, -2, -h * 0.4, 20, -1.1, leafColor);
    leaf(ctx, 0, -h * 0.7, 20, -2.0, leafColor);
    // Tendril curl.
    ctx.strokeStyle = '#6da34a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(10, -h - 4, 5, 0, Math.PI * 1.6);
    ctx.stroke();
    if (stage === 2) {
      ellipse(ctx, -6, -h * 0.55, 5, 9, '#7fbf5a');
    }
    if (stage === 3) {
      ellipse(ctx, -8, -h * 0.5, 6, 11, '#5da244');
      ellipse(ctx, 8, -h * 0.68, 6, 11, '#5da244');
      ellipse(ctx, 0, -h * 0.3, 6, 11, '#6db34e');
    }
  } else if (shape === 'tomato') {
    const r = stage === 1 ? 20 : stage === 2 ? 30 : 38;
    ellipse(ctx, -r * 0.5, -r * 0.5, r * 0.75, r * 0.6, leafColor);
    ellipse(ctx, r * 0.5, -r * 0.6, r * 0.7, r * 0.55, '#5da244');
    ellipse(ctx, 0, -r * 0.9, r * 0.6, r * 0.5, '#6db34e');
    if (stage === 2) {
      ellipse(ctx, -8, -r * 0.4, 5, 5, '#e07b4f');
      ellipse(ctx, 10, -r * 0.7, 5, 5, '#e07b4f');
    }
    if (stage === 3) {
      ellipse(ctx, -12, -r * 0.4, 9, 9, color);
      ellipse(ctx, 12, -r * 0.7, 9, 9, color);
      ellipse(ctx, 0, -r * 0.2, 9, 9, '#e05538');
    }
  } else if (shape === 'basil') {
    const r = stage === 1 ? 18 : stage === 2 ? 28 : 36;
    ellipse(ctx, 0, -r * 0.6, r, r * 0.7, leafColor);
    ellipse(ctx, -r * 0.6, -r * 0.3, r * 0.6, r * 0.5, '#5da244');
    ellipse(ctx, r * 0.6, -r * 0.3, r * 0.6, r * 0.5, '#2f7a3e');
    if (stage === 3) {
      ellipse(ctx, -r * 0.3, -r * 1.1, 4, 6, '#e8f5e0');
      ellipse(ctx, r * 0.3, -r * 1.15, 4, 6, '#e8f5e0');
    }
  } else {
    // radish
    leaf(ctx, -4, -14, 26, -0.9, leafColor);
    leaf(ctx, 4, -16, 26, -2.2, leafColor);
    leaf(ctx, 0, -20, 24, -1.57, '#5da244');
    if (stage === 2) ellipse(ctx, 0, -2, 8, 6, '#d96a76');
    if (stage === 3) {
      ellipse(ctx, 0, -4, 13, 11, color);
      ctx.strokeStyle = '#a83a48';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(0, 12);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBed(ctx, state, i, ui) {
  const bed = state.beds[i];
  const r = bedRect(i);
  const rng = makeRng(`bed-${state.seed}-${i}`);
  const wet = bed.moisture / 100;
  const soil = mixColor(SOIL_DRY, SOIL_WET, wet);
  // Soil slab.
  ctx.fillStyle = '#8a6a42';
  roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 16);
  ctx.fill();
  ctx.fillStyle = soil;
  roundRect(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.fill();
  // Fertility speckles: rich soil shows green flecks and tiny sprouts.
  const flecks = Math.floor((bed.fertility / 100) * 26);
  for (let k = 0; k < flecks; k++) {
    const fx = r.x + 14 + rng() * (r.w - 28);
    const fy = r.y + 16 + rng() * (r.h - 32);
    ctx.fillStyle = rng() > 0.5 ? 'rgba(93,162,68,0.55)' : 'rgba(60,40,20,0.35)';
    ctx.beginPath();
    ctx.arc(fx, fy, 2 + rng() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Dry soil cracks when moisture is low.
  if (bed.moisture < 40) {
    ctx.strokeStyle = 'rgba(60,35,15,0.5)';
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) {
      const cx = r.x + 30 + rng() * (r.w - 60);
      const cy = r.y + 30 + rng() * (r.h - 60);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 14, cy + 6);
      ctx.lineTo(cx + 26, cy + 2);
      ctx.stroke();
    }
  }
  // Bed number.
  ctx.fillStyle = 'rgba(247,239,220,0.9)';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`BED ${i + 1}`, r.x + 12, r.y + 22);
  // Rootprint badge: the family this bed remembers.
  if (bed.lastFamily) {
    const bx = r.x + r.w - 34;
    const by = r.y + 12;
    ctx.fillStyle = FAMILY_COLORS[bed.lastFamily];
    ctx.beginPath();
    ctx.arc(bx + 12, by + 12, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f7efdc';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(FAMILY_LETTER[bed.lastFamily], bx + 12, by + 17);
  }
  // Plant.
  if (bed.crop) {
    const crop = CROPS[bed.crop];
    const stage = growthStage(bed);
    const s = crop.shape === 'sunflower' ? 1.15 : crop.shape === 'pumpkin' ? 1.25 : 1.35;
    drawPlant(ctx, crop.shape, stage, r.x + r.w / 2, r.y + r.h - 42, s, crop.color, crop.leaf);
    // Growth pips: one dot per day, filled as it grows.
    const pw = 14;
    const total = crop.days * pw + (crop.days - 1) * 6;
    let px = r.x + r.w / 2 - total / 2;
    const py = r.y + r.h - 16;
    for (let d = 0; d < crop.days; d++) {
      ctx.fillStyle = d < bed.growth ? '#f7efdc' : 'rgba(247,239,220,0.35)';
      ctx.beginPath();
      ctx.arc(px + pw / 2, py, 6, 0, Math.PI * 2);
      ctx.fill();
      px += pw + 6;
    }
    if (isMature(bed)) {
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'center';
      const label = 'READY TO HARVEST';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(61,47,30,0.85)';
      roundRect(ctx, r.x + r.w / 2 - tw / 2 - 8, r.y + 26, tw + 16, 22, 10);
      ctx.fill();
      ctx.fillStyle = '#f7efdc';
      ctx.fillText(label, r.x + r.w / 2, r.y + 41);
    }
  } else {
    // Empty bed: faint invitation + rest bonus hint.
    ctx.fillStyle = 'rgba(247,239,220,0.55)';
    ctx.font = 'italic 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(bed.lastFamily ? `resting — remembers ${bed.lastFamily}` : 'empty — resting +10 fertility', r.x + r.w / 2, r.y + r.h / 2 + 6);
  }
  // Selected / hover outline.
  if (ui.selected === i || ui.hover === i) {
    ctx.strokeStyle = ui.selected === i ? '#d9a441' : 'rgba(217,164,65,0.6)';
    ctx.lineWidth = ui.selected === i ? 4 : 2;
    roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 16);
    ctx.stroke();
  }
  // Sweep animation: blue droplets over the swept beds.
  if (ui.sweepAnim && ui.sweepAnim.beds.includes(i)) {
    const t = ui.sweepAnim.t; // 0..1
    const dropRng = makeRng(`drop-${state.seed}-${i}`);
    for (let k = 0; k < 14; k++) {
      const dx = r.x + 16 + dropRng() * (r.w - 32);
      const dy = r.y + 20 + dropRng() * (r.h - 60) + t * 40;
      ctx.fillStyle = `rgba(90,160,220,${0.9 - t * 0.7})`;
      ctx.beginPath();
      ctx.arc(dx, dy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(90,160,220,0.25)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fill();
  }
}

function drawGardener(ctx, state, ui) {
  const { x, y } = GARDENER;
  const sweeping = ui.sweepAnim && ui.sweepAnim.t < 1;
  ctx.save();
  ctx.translate(x, y);
  // Shadow.
  ellipse(ctx, 0, 96, 46, 10, 'rgba(61,47,30,0.25)');
  // Legs + boots.
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(-16, 52, 13, 40);
  ctx.fillRect(4, 52, 13, 40);
  ctx.fillStyle = '#3d2f1e';
  ctx.fillRect(-19, 88, 19, 8);
  ctx.fillRect(1, 88, 19, 8);
  // Apron body.
  ctx.fillStyle = '#4e8f3a';
  roundRect(ctx, -24, -2, 48, 58, 10);
  ctx.fill();
  ctx.fillStyle = '#f2e3c0';
  ctx.fillRect(-24, 8, 48, 6);
  // Arms.
  ctx.strokeStyle = '#e8b98a';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-20, 10);
  ctx.lineTo(26, sweeping ? -6 : 26);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(20, 10);
  ctx.lineTo(30, sweeping ? -2 : 28);
  ctx.stroke();
  // Head + straw hat.
  ellipse(ctx, 0, -18, 15, 15, '#e8b98a');
  ctx.fillStyle = '#f2c94c';
  ctx.beginPath();
  ctx.ellipse(0, -28, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -32, 14, 9, 0, Math.PI, 0);
  ctx.fill();
  // Watering can in hand.
  ctx.save();
  ctx.translate(38, sweeping ? 2 : 34);
  ctx.rotate(sweeping ? -0.5 : 0.15);
  ctx.fillStyle = '#7d8a94';
  roundRect(ctx, -12, -14, 26, 22, 5);
  ctx.fill();
  ctx.fillStyle = '#5d6b75';
  ctx.fillRect(-16, -18, 8, 6);
  // Spout.
  ctx.strokeStyle = '#5d6b75';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(12, -8);
  ctx.lineTo(30, -16);
  ctx.stroke();
  ellipse(ctx, 32, -17, 5, 4, '#5d6b75');
  // Handle.
  ctx.strokeStyle = '#5d6b75';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-14, -3, 9, Math.PI * 0.6, Math.PI * 1.5);
  ctx.stroke();
  ctx.restore();
  // Water arc while sweeping.
  if (sweeping) {
    ctx.fillStyle = 'rgba(90,160,220,0.8)';
    for (let k = 0; k < 8; k++) {
      const rng = makeRng(`arc-${state.seed}-${k}`);
      const ax = 78 + rng() * 40;
      const ay = 8 + rng() * 26;
      ctx.beginPath();
      ctx.arc(ax, ay, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Name tag.
  ctx.fillStyle = INK;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('MARA', 0, 122);
  ctx.font = '13px Georgia, serif';
  ctx.fillText('the gardener', 0, 140);
  ctx.restore();
}

export function drawGarden(ctx, state, ui) {
  // Grass field behind the beds.
  const season = seasonOfDay(state.day);
  ctx.fillStyle = state.day >= 13 ? '#c98a4b' : GRASS;
  ctx.fillRect(0, 128, W, 412);
  ctx.fillStyle = state.day >= 13 ? '#b57a3e' : GRASS_DARK;
  const rng = makeRng(`grass-${state.seed}-${state.day}`);
  for (let k = 0; k < 90; k++) {
    const gx = rng() * W;
    const gy = 134 + rng() * 400;
    ctx.beginPath();
    ctx.arc(gx, gy, 1.5 + rng() * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Autumn leaves drifting.
  if (state.day >= 13) {
    for (let k = 0; k < 16; k++) {
      const lx = rng() * W;
      const ly = 134 + rng() * 400;
      ctx.fillStyle = ['#d97b2f', '#e8a13c', '#c95f2e'][k % 3];
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rng() * Math.PI);
      ctx.fillRect(-5, -2, 10, 4);
      ctx.restore();
    }
  }
  // Season sky tint strip at the top of the garden.
  ctx.fillStyle = season.sky;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(0, 128, W, 10);
  ctx.globalAlpha = 1;
  for (let i = 0; i < 8; i++) drawBed(ctx, state, i, ui);
  drawGardener(ctx, state, ui);
  void H;
}
