// crops.js — ROOTPRINT crop catalogue (FINAL LOCK v3).
// Six crops, three seasons, one bonus rule: selling in-season pays +2 coins per unit.
// Numbers are the locked design: changing one changes the festival maths, so they
// live in exactly one place and every other module imports them from here.

export const SEASONS = [
  { name: 'Spring', days: [1, 2, 3, 4, 5, 6], evap: 20, sky: '#bfe3c0', leaf: '#6da34a' },
  { name: 'Summer', days: [7, 8, 9, 10, 11, 12], evap: 25, sky: '#f7d774', leaf: '#d9a441' },
  { name: 'Autumn', days: [13, 14, 15, 16, 17, 18], evap: 20, sky: '#f0b27a', leaf: '#c96f2e' },
];

export function seasonOfDay(day) {
  for (const s of SEASONS) if (s.days.includes(day)) return s;
  return SEASONS[SEASONS.length - 1];
}

export function daysLeftInSeason(day) {
  const s = seasonOfDay(day);
  return s.days[s.days.length - 1] - day;
}

// family: Root | Legume | Leaf | Fruit | Flower
// days: growth ticks to mature. yield: units per harvest.
// seed: coins per seed. sell: coins per unit OUT of season (in-season pays sell + 2).
export const CROPS = {
  radish: {
    id: 'radish', name: 'Radish', family: 'Root', season: 'Spring',
    days: 2, yield: 2, seed: 3, sell: 4,
    blurb: 'Quick root. Spring only.',
    color: '#c94f5e', leaf: '#4e8f3a', shape: 'radish',
  },
  pea: {
    id: 'pea', name: 'Pea', family: 'Legume', season: 'Spring',
    days: 3, yield: 3, seed: 5, sell: 7,
    blurb: 'Climbing legume. Feeds the soil (+18 fertility on harvest).',
    color: '#5da244', leaf: '#3f7d33', shape: 'pea',
  },
  basil: {
    id: 'basil', name: 'Basil', family: 'Leaf', season: 'Summer',
    days: 2, yield: 2, seed: 3, sell: 4,
    blurb: 'Fragrant leaf. Festival wants 4.',
    color: '#3f8f4f', leaf: '#2f7a3e', shape: 'basil',
  },
  tomato: {
    id: 'tomato', name: 'Tomato', family: 'Fruit', season: 'Summer',
    days: 3, yield: 3, seed: 5, sell: 7,
    blurb: 'Heavy fruit. Festival wants 3.',
    color: '#d6452f', leaf: '#4e8f3a', shape: 'tomato',
  },
  sunflower: {
    id: 'sunflower', name: 'Sunflower', family: 'Flower', season: 'Summer',
    days: 4, yield: 2, seed: 7, sell: 11,
    blurb: 'Tall flower. Festival wants 2. Plant by Day 8.',
    color: '#f2b705', leaf: '#4e8f3a', shape: 'sunflower',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Pumpkin', family: 'Fruit', season: 'Autumn',
    days: 4, yield: 2, seed: 7, sell: 11,
    blurb: 'Autumn giant. The season-turn payoff.',
    color: '#e07b1f', leaf: '#4e8f3a', shape: 'pumpkin',
  },
};

export const CROP_LIST = ['radish', 'pea', 'basil', 'tomato', 'sunflower', 'pumpkin'];

// Festival crate (Mara, Day 12): 4 Basil + 3 Tomato + 2 Sunflower = 9.
export const FESTIVAL_NEED = { basil: 4, tomato: 3, sunflower: 2 };
export const FESTIVAL_TOTAL = 9;
export const FESTIVAL_REWARD = 60;
export const FESTIVAL_DAY = 12;

// Growth-tick fertility cost by a crop's total grow time.
export function tickCost(crop) {
  return crop.days === 2 ? 8 : crop.days === 3 ? 12 : 16;
}

export const FAMILY_COLORS = {
  Root: '#c94f5e',
  Legume: '#5da244',
  Leaf: '#3f8f4f',
  Fruit: '#d6452f',
  Flower: '#f2b705',
};

export const FAMILY_LETTER = { Root: 'R', Legume: 'L', Leaf: 'F', Fruit: 'T', Flower: 'S' };
