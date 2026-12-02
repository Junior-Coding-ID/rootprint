// layout.js — ROOTPRINT screen geometry, one place, 1280x800 canvas.
// Header 0-84 | calendar 84-128 | garden 136-540 | stall 548-636 |
// inventory 640-724 | bottom bar 728-796. Beds are the hero: 4 x 2,
// each 262 x 190, with a gardener strip on the left holding the watering can.

export const W = 1280;
export const H = 800;

export const HEADER = { x: 0, y: 0, w: 1280, h: 84 };
export const CALENDAR = { x: 0, y: 84, w: 1280, h: 44 };
export const GARDEN = { x: 0, y: 128, w: 1280, h: 412 };
export const STALL = { x: 0, y: 548, w: 1280, h: 88 };
export const INVENTORY = { x: 0, y: 640, w: 1280, h: 84 };
export const BOTTOM = { x: 0, y: 728, w: 1280, h: 72 };

export const BED_W = 262;
export const BED_H = 190;
export const BED_X = [168, 444, 720, 996];
export const BED_Y = [140, 348];
export const GARDENER = { x: 84, y: 330, scale: 1 };

export function bedRect(i) {
  const col = i % 4;
  const row = i < 4 ? 0 : 1;
  return { x: BED_X[col], y: BED_Y[row], w: BED_W, h: BED_H };
}

export function bedAt(px, py) {
  for (let i = 0; i < 8; i++) {
    const r = bedRect(i);
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return i;
  }
  return -1;
}

// Buttons are drawn by hud.js; their hit rects live here so input.js and
// hud.js agree exactly.
export const BUTTONS = {
  endDay: { x: 1130, y: 736, w: 128, h: 52 },
  sellAll: { x: 996, y: 736, w: 126, h: 52 },
  deliver: { x: 1080, y: 556, w: 160, h: 72 },
  compost: { x: 930, y: 556, w: 142, h: 72 },
};

export function inRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}
