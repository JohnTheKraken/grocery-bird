export type BirdSpeciesId = 'sparrow' | 'pigeon' | 'crow' | 'seagull';

export interface BirdSpeciesConfig {
  id: BirdSpeciesId;
  name: string;
  title: string;
  tagline: string;
  scale: number;
  maxSpeed: number;
  flapImpulse: number;
  glideLift: number;
  turnRate: number;
  maxStamina: number;
  staminaDrain: number;
  maxHunger: number;
  hungerDrain: number;
  warmthInsulation: number; // multiplier on cold drain (<1 is warmer)
  stealthRating: number; // 0.5 (loud) to 1.35 (tiny/stealthy)
  carryCapacity: number;
  charmBonus: number; // multiplier on nice shopper generosity
  cawDistractRadius: number;
  canSnatchCarts: boolean;
  voicePitch: number;
  colors: {
    body: number;
    belly: number;
    wing: number;
    wingTip: number;
    head: number;
    beak: number;
    legs: number;
    accent: number;
  };
}

export const BIRD_SPECIES: Record<BirdSpeciesId, BirdSpeciesConfig> = {
  sparrow: {
    id: 'sparrow',
    name: 'House Sparrow',
    title: 'Nimble Scavenger',
    tagline: 'Tiny, stealthy, and agile through tight aisles. Easy to hide in rafters, modest beak pouch.',
    scale: 0.78,
    maxSpeed: 13.8,
    flapImpulse: 6.8,
    glideLift: 0.85,
    turnRate: 3.5,
    maxStamina: 100,
    staminaDrain: 8.2,
    maxHunger: 100,
    hungerDrain: 1.0,
    warmthInsulation: 1.05,
    stealthRating: 1.38,
    carryCapacity: 3,
    charmBonus: 1.15,
    cawDistractRadius: 11,
    canSnatchCarts: false,
    voicePitch: 1.45,
    colors: {
      body: 0x8d5b3c,
      belly: 0xe6d7c3,
      wing: 0x5d3924,
      wingTip: 0x2b1b12,
      head: 0x73472d,
      beak: 0x3b332d,
      legs: 0xc58c64,
      accent: 0x2c221d,
    },
  },
  pigeon: {
    id: 'pigeon',
    name: 'City Pigeon',
    title: 'Cozy Survivor',
    tagline: 'Plump, warm-feathered charmer. Shoppers love tossing crumbs your way and winter cold bites slower.',
    scale: 1.02,
    maxSpeed: 13.0,
    flapImpulse: 6.4,
    glideLift: 0.84,
    turnRate: 2.85,
    maxStamina: 115,
    staminaDrain: 7.6,
    maxHunger: 115,
    hungerDrain: 0.92,
    warmthInsulation: 0.72,
    stealthRating: 1.05,
    carryCapacity: 4,
    charmBonus: 1.55,
    cawDistractRadius: 14,
    canSnatchCarts: false,
    voicePitch: 0.85,
    colors: {
      body: 0x7d8792,
      belly: 0xaab4be,
      wing: 0x5d6772,
      wingTip: 0x252a30,
      head: 0x525c66,
      beak: 0x45454a,
      legs: 0xd15d5d,
      accent: 0x2fa88a,
    },
  },
  crow: {
    id: 'crow',
    name: 'Clever Crow',
    title: 'Rafter Hoarder',
    tagline: 'Big carry capacity, soaring glide, and a loud caw that lures security guards away from your nest.',
    scale: 1.15,
    maxSpeed: 14.5,
    flapImpulse: 7.0,
    glideLift: 0.91,
    turnRate: 2.9,
    maxStamina: 135,
    staminaDrain: 7.2,
    maxHunger: 110,
    hungerDrain: 1.08,
    warmthInsulation: 0.88,
    stealthRating: 0.92,
    carryCapacity: 6,
    charmBonus: 0.9,
    cawDistractRadius: 28,
    canSnatchCarts: false,
    voicePitch: 0.62,
    colors: {
      body: 0x1d212b,
      belly: 0x252a36,
      wing: 0x141821,
      wingTip: 0x0b0d13,
      head: 0x1a1e28,
      beak: 0x2d323d,
      legs: 0x252830,
      accent: 0x3a4a6e,
    },
  },
  seagull: {
    id: 'seagull',
    name: 'Bold Seagull',
    title: 'Bakery Bandit',
    tagline: 'Fastest swooper with a giant appetite. Can snatch snacks right out of shoppers’ carts—loud and proud!',
    scale: 1.24,
    maxSpeed: 16.2,
    flapImpulse: 7.2,
    glideLift: 0.94,
    turnRate: 2.65,
    maxStamina: 130,
    staminaDrain: 7.5,
    maxHunger: 135,
    hungerDrain: 1.22,
    warmthInsulation: 0.8,
    stealthRating: 0.68,
    carryCapacity: 5,
    charmBonus: 0.85,
    cawDistractRadius: 22,
    canSnatchCarts: true,
    voicePitch: 1.12,
    colors: {
      body: 0xf4f6f9,
      belly: 0xffffff,
      wing: 0x9aa9b8,
      wingTip: 0x232830,
      head: 0xf8fafc,
      beak: 0xf2b705,
      legs: 0xe69f22,
      accent: 0xd94526,
    },
  },
};

export type ItemCategory = 'food' | 'nest' | 'shiny';

export type ItemKind =
  | 'crumbs'
  | 'berries'
  | 'pretzel'
  | 'croissant'
  | 'cheese'
  | 'seeds'
  | 'baguette'
  | 'birdseed_mix'
  | 'tissue'
  | 'twine'
  | 'twig'
  | 'cardboard'
  | 'cotton'
  | 'moss'
  | 'coin'
  | 'foil_star';

export interface ItemSpec {
  kind: ItemKind;
  name: string;
  category: ItemCategory;
  hungerValue: number;
  healthValue: number;
  warmthValue: number;
  nestValue: number;
  shinyValue: number;
  scoreValue: number;
  color: number;
  accentColor: number;
}

export const ITEM_SPECS: Record<ItemKind, ItemSpec> = {
  crumbs: {
    kind: 'crumbs',
    name: 'Pastry Crumbs',
    category: 'food',
    hungerValue: 16,
    healthValue: 3,
    warmthValue: 2,
    nestValue: 0,
    shinyValue: 0,
    scoreValue: 15,
    color: 0xd9a760,
    accentColor: 0xf3d49b,
  },
  berries: {
    kind: 'berries',
    name: 'Fresh Berries',
    category: 'food',
    hungerValue: 24,
    healthValue: 8,
    warmthValue: 1,
    nestValue: 0,
    shinyValue: 0,
    scoreValue: 25,
    color: 0xc92a54,
    accentColor: 0x457b3b,
  },
  pretzel: {
    kind: 'pretzel',
    name: 'Salted Pretzel',
    category: 'food',
    hungerValue: 28,
    healthValue: 5,
    warmthValue: 4,
    nestValue: 0,
    shinyValue: 0,
    scoreValue: 30,
    color: 0xa45e29,
    accentColor: 0xfaf6ee,
  },
  croissant: {
    kind: 'croissant',
    name: 'Warm Croissant',
    category: 'food',
    hungerValue: 40,
    healthValue: 12,
    warmthValue: 10,
    nestValue: 0,
    shinyValue: 0,
    scoreValue: 50,
    color: 0xdf9b3c,
    accentColor: 0xa45d19,
  },
  cheese: {
    kind: 'cheese',
    name: 'Cheddar Cube',
    category: 'food',
    hungerValue: 32,
    healthValue: 9,
    warmthValue: 3,
    nestValue: 0,
    shinyValue: 0,
    scoreValue: 40,
    color: 0xf4be2a,
    accentColor: 0xd88d15,
  },
  seeds: {
    kind: 'seeds',
    name: 'Sunflower Seeds',
    category: 'food',
    hungerValue: 22,
    healthValue: 6,
    warmthValue: 2,
    nestValue: 0,
    shinyValue: 0,
    scoreValue: 25,
    color: 0x3b3a36,
    accentColor: 0xded9c4,
  },
  baguette: {
    kind: 'baguette',
    name: 'Crusty Baguette',
    category: 'food',
    hungerValue: 45,
    healthValue: 14,
    warmthValue: 9,
    nestValue: 0,
    shinyValue: 0,
    scoreValue: 60,
    color: 0xc9883a,
    accentColor: 0xf5dfb4,
  },
  birdseed_mix: {
    kind: 'birdseed_mix',
    name: 'Gourmet Birdseed',
    category: 'food',
    hungerValue: 50,
    healthValue: 16,
    warmthValue: 6,
    nestValue: 0,
    shinyValue: 0,
    scoreValue: 75,
    color: 0xd4a442,
    accentColor: 0x4b7a3d,
  },
  tissue: {
    kind: 'tissue',
    name: 'Soft Tissue',
    category: 'nest',
    hungerValue: 0,
    healthValue: 0,
    warmthValue: 0,
    nestValue: 1,
    shinyValue: 0,
    scoreValue: 25,
    color: 0xf7f8fc,
    accentColor: 0xdde4f0,
  },
  twine: {
    kind: 'twine',
    name: 'Butcher Twine',
    category: 'nest',
    hungerValue: 0,
    healthValue: 0,
    warmthValue: 0,
    nestValue: 2,
    shinyValue: 0,
    scoreValue: 35,
    color: 0xd4b68c,
    accentColor: 0x9b794f,
  },
  twig: {
    kind: 'twig',
    name: 'Garden Twig',
    category: 'nest',
    hungerValue: 0,
    healthValue: 0,
    warmthValue: 0,
    nestValue: 2,
    shinyValue: 0,
    scoreValue: 35,
    color: 0x6f4a2e,
    accentColor: 0x5c9145,
  },
  moss: {
    kind: 'moss',
    name: 'Greenhouse Moss',
    category: 'nest',
    hungerValue: 0,
    healthValue: 0,
    warmthValue: 0,
    nestValue: 3,
    shinyValue: 0,
    scoreValue: 55,
    color: 0x4c9a4a,
    accentColor: 0x8bd17c,
  },
  cardboard: {
    kind: 'cardboard',
    name: 'Cardboard Strip',
    category: 'nest',
    hungerValue: 0,
    healthValue: 0,
    warmthValue: 0,
    nestValue: 2,
    shinyValue: 0,
    scoreValue: 30,
    color: 0xb68652,
    accentColor: 0x8d6338,
  },
  cotton: {
    kind: 'cotton',
    name: 'Cotton Fluff',
    category: 'nest',
    hungerValue: 0,
    healthValue: 0,
    warmthValue: 0,
    nestValue: 2,
    shinyValue: 0,
    scoreValue: 40,
    color: 0xfff8f0,
    accentColor: 0xf2d9dc,
  },
  coin: {
    kind: 'coin',
    name: 'Shiny Quarter',
    category: 'shiny',
    hungerValue: 0,
    healthValue: 0,
    warmthValue: 0,
    nestValue: 1,
    shinyValue: 1,
    scoreValue: 90,
    color: 0xf5d442,
    accentColor: 0xfff4b0,
  },
  foil_star: {
    kind: 'foil_star',
    name: 'Foil Bow Star',
    category: 'shiny',
    hungerValue: 0,
    healthValue: 0,
    warmthValue: 0,
    nestValue: 1,
    shinyValue: 1,
    scoreValue: 120,
    color: 0x6ce5ff,
    accentColor: 0xffffff,
  },
};

export interface NestTierSpec {
  tier: number;
  name: string;
  requiredMaterials: number;
  requiredShinies: number;
  warmthRate: number;
  healRate: number;
  concealment: number; // 0..1
  stashCap: number;
}

export const NEST_TIERS: NestTierSpec[] = [
  {
    tier: 0,
    name: 'Empty Ledge',
    requiredMaterials: 0,
    requiredShinies: 0,
    warmthRate: 0,
    healRate: 0,
    concealment: 0.15,
    stashCap: 0,
  },
  {
    tier: 1,
    name: 'Scrappy Roost',
    requiredMaterials: 3,
    requiredShinies: 0,
    warmthRate: 5,
    healRate: 2.5,
    concealment: 0.5,
    stashCap: 3,
  },
  {
    tier: 2,
    name: 'Cozy Woven Nest',
    requiredMaterials: 7,
    requiredShinies: 0,
    warmthRate: 9,
    healRate: 5.5,
    concealment: 0.78,
    stashCap: 6,
  },
  {
    tier: 3,
    name: 'Fortified Hideout',
    requiredMaterials: 12,
    requiredShinies: 1,
    warmthRate: 14,
    healRate: 9,
    concealment: 0.94,
    stashCap: 10,
  },
  {
    tier: 4,
    name: 'Grand Rafter Sanctuary',
    requiredMaterials: 18,
    requiredShinies: 3,
    warmthRate: 20,
    healRate: 14,
    concealment: 1.0,
    stashCap: 16,
  },
];

export type ShopperMood = 'nice' | 'neutral' | 'mean';
export type GuardState = 'patrol' | 'investigate' | 'chase' | 'shoo' | 'guard_door' | 'stunned';

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  perchable?: boolean;
  label?: string;
}

export interface ThermalZone {
  name: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  warmthDelta: number; // per second
}

export interface UpdraftThermal {
  name: string;
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
  liftStrength: number;
}

export interface NestSiteData {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  baseWarmth: number;
  materials: number;
  shinies: number;
  tier: number;
  foodStash: ItemKind[];
  compromised: boolean;
}

export type BucketTaskId =
  | 'splat_target'
  | 'knock_display'
  | 'ride_thermal'
  | 'blast_tv'
  | 'charm_shopper'
  | 'visit_backroom'
  | 'ride_zamboni'
  | 'build_cozy_nest';

export interface BucketTask {
  id: BucketTaskId;
  label: string;
  done: boolean;
  reward: number;
}

export function createInitialBucketList(): BucketTask[] {
  return [
    { id: 'splat_target', label: 'Aerial-splat [G] a guard or mean shopper', done: false, reward: 250 },
    { id: 'knock_display', label: 'Knock over a soda pyramid or cereal stack', done: false, reward: 200 },
    { id: 'ride_thermal', label: 'Ride a warm Bakery or HVAC thermal updraft', done: false, reward: 150 },
    { id: 'blast_tv', label: 'Blast the Electronics TV wall [E] to lure guards', done: false, reward: 220 },
    { id: 'charm_shopper', label: 'Charm [Q] a nice shopper into tossing food', done: false, reward: 180 },
    { id: 'visit_backroom', label: 'Sneak into the Employees-Only Backroom', done: false, reward: 240 },
    { id: 'ride_zamboni', label: 'Perch and hitch a ride on the Floor Zamboni', done: false, reward: 260 },
    { id: 'build_cozy_nest', label: 'Build a Tier 2+ Cozy Woven Nest', done: false, reward: 300 },
  ];
}

export interface SurvivalState {
  hunger: number;
  maxHunger: number;
  warmth: number;
  stamina: number;
  maxStamina: number;
  health: number;
  alert: number; // 0..100 store security alert
  dropCharges: number; // 0..3 aerial drop mischief charges
  maxDropCharges: number;
  mischiefPoints: number;
  wantedLevel: number; // 0..3 triggers Wanted Posters in store
  splatsLanded: number;
  displaysKnocked: number;
  score: number;
  day: number;
  timeOfDay: number; // 0..24 hours (starts at 9.0 = 9:00 AM)
  isOutside: boolean;
  inThermal: boolean;
  ridingZamboni: boolean;
  zoneName: string;
  ambientTempC: number;
  timesShooed: number;
  foodEaten: number;
  shiniesStashed: number;
  highestNestTier: number;
  victoryAchieved: boolean;
  gameOver: boolean;
  gameOverReason: string;
}

export interface CarryItem {
  kind: ItemKind;
}

export interface RadarBlip {
  x: number;
  z: number;
  kind: 'guard' | 'nice' | 'mean' | 'nest' | 'food' | 'material' | 'shiny' | 'door' | 'zamboni' | 'thermal' | 'tv';
  alert?: boolean;
}

export interface HudSnapshot {
  species: BirdSpeciesConfig;
  survival: SurvivalState;
  flightMode: 'perched' | 'ground' | 'flying' | 'gliding' | 'diving';
  speed: number;
  altitude: number;
  inventory: CarryItem[];
  carryCap: number;
  contextPrompt: string;
  secondaryPrompt: string;
  activeSpeech: { speaker: string; text: string; tone: 'nice' | 'mean' | 'guard' | 'system' | 'pa' } | null;
  activeNest: NestSiteData | null;
  bucketList: BucketTask[];
  blips: RadarBlip[];
  birdX: number;
  birdZ: number;
  birdYaw: number;
  shooBannerTimer: number;
  muted: boolean;
}
