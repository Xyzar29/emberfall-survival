// Emberfall — Survive the Hollow Vale: tuning and shared constants.
// One clear job: every number the rest of the game balances against lives here.
// Classic scripts (no modules): top-level consts are shared across the files.

const TILE = 32;
const WORLD_W = 72;
const WORLD_H = 72;

const VIEW_W = 1280;
const VIEW_H = 800;

// A full day lasts this many real seconds. Dawn 0.00, noon 0.25, dusk 0.50,
// midnight 0.75. Night is roughly time 0.55 .. 0.95.
const DAY_SECONDS = 200;
const WIN_DAY = 6; // see dawn of day 6 and you have survived the Vale

const PLAYER_SPEED = 178;
const PLAYER_RADIUS = 13;
const REACH = 62; // how far a swing / gather reaches, in pixels
const SWING_SECONDS = 0.34;
const SWING_COOLDOWN = 0.42;

const MAX_HEALTH = 100;
const MAX_HUNGER = 100;
const MAX_WARMTH = 100;

// Hunger falls this fast (points per second) and faster while sprinting.
const HUNGER_DRAIN = 0.55;
const HUNGER_SPRINT_DRAIN = 1.15;
// Starving drains health this fast.
const STARVE_DAMAGE = 2.2;
// Warmth falls at night away from fire, recovers near a lit campfire.
const WARMTH_NIGHT_DRAIN = 1.6;
const WARMTH_FIRE_RECOVER = 9.0;
const WARMTH_COLD_DAMAGE = 1.6;

const WOLF_AGGRO = 260;
const WOLF_SPEED = 132;
const WOLF_HP = 30;
const WOLF_DAMAGE = 9;
const WOLF_ATTACK_RANGE = 34;
const WOLF_ATTACK_COOLDOWN = 1.1;

// A lit campfire keeps wolves this far away unless they are starving.
const FIRE_WOLF_WARD = 170;

const INVENTORY_SLOTS = 8;
const STACK_MAX = 99;

const ITEMS = {
  wood: { name: 'Wood', color: '#8a5a2b', edible: false },
  stone: { name: 'Stone', color: '#9a9a9a', edible: false },
  berry: { name: 'Berries', color: '#d94f6a', edible: true, food: 14 },
  fiber: { name: 'Fiber', color: '#c9b458', edible: false },
  mushroom: { name: 'Mushroom', color: '#b98a4a', edible: true, food: 8 },
  meat: { name: 'Raw Meat', color: '#c96a5a', edible: true, food: 6, risky: true },
  cooked: { name: 'Roast Meat', color: '#e08a3c', edible: true, food: 34 },
  hide: { name: 'Hide', color: '#7a5c3e', edible: false },
  spear: { name: 'Spear', color: '#d8cdb4', edible: false, weapon: true },
  torch: { name: 'Torch', color: '#ffb347', edible: false, weapon: false },
  bandage: { name: 'Bandage', color: '#e8e0cc', edible: false, heal: 25 },
};

const RECIPES = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 }, desc: 'Light, warmth, cooking. Wolves keep their distance.' },
  { id: 'torch', name: 'Torch', cost: { wood: 1, fiber: 2 }, desc: 'Carried light. Pushes the night back a little.' },
  { id: 'spear', name: 'Spear', cost: { wood: 2, stone: 1 }, desc: 'Long reach, heavy hits. Wolves think twice.' },
  { id: 'shelter', name: 'Lean-to Shelter', cost: { wood: 8, fiber: 4 }, desc: 'Sleep here at dawn to restore health.' },
  { id: 'bandage', name: 'Bandage', cost: { fiber: 2, mushroom: 1 }, desc: 'Restores 25 health when used.' },
  { id: 'cooked', name: 'Roast Meat', cost: { meat: 1 }, needsFire: true, desc: 'Cook raw meat at a campfire. Filling and safe.' },
];

const PALETTE = {
  grass: ['#5d8a3c', '#557f37', '#649244', '#4e7a33'],
  meadow: ['#7fae4e', '#76a347', '#86b657'],
  forestFloor: ['#3f6b2e', '#3a632a', '#466f31'],
  dirt: '#8a6b45',
  sand: '#c9b078',
  waterDeep: '#2456a8',
  water: '#2f6fc4',
  waterEdge: '#4d8fd6',
  rock: '#8d8d94',
  snow: '#dfe8f0',
};
