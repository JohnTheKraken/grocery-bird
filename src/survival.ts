import {
  BirdSpeciesConfig,
  ITEM_SPECS,
  ItemKind,
  NEST_TIERS,
  NestSiteData,
  NestTierSpec,
  SurvivalState,
} from './types';

export function createInitialSurvival(species: BirdSpeciesConfig): SurvivalState {
  return {
    hunger: species.maxHunger,
    maxHunger: species.maxHunger,
    warmth: 92,
    stamina: species.maxStamina,
    maxStamina: species.maxStamina,
    health: 100,
    alert: 0,
    score: 0,
    day: 1,
    timeOfDay: 9.0,
    isOutside: false,
    zoneName: 'Warm Bakery Ovens',
    ambientTempC: 24,
    timesShooed: 0,
    foodEaten: 0,
    shiniesStashed: 0,
    highestNestTier: 0,
    victoryAchieved: false,
    gameOver: false,
    gameOverReason: '',
  };
}

export function computeNestTier(materials: number, shinies: number): NestTierSpec {
  let best = NEST_TIERS[0];
  for (const t of NEST_TIERS) {
    if (materials >= t.requiredMaterials && shinies >= t.requiredShinies) {
      best = t;
    }
  }
  return best;
}

export function applyFoodToSurvival(state: SurvivalState, kind: ItemKind): void {
  const spec = ITEM_SPECS[kind];
  if (spec.category !== 'food') return;
  state.hunger = Math.min(state.maxHunger, state.hunger + spec.hungerValue);
  state.health = Math.min(100, state.health + spec.healthValue);
  state.warmth = Math.min(100, state.warmth + spec.warmthValue);
  state.score += spec.scoreValue;
  state.foodEaten += 1;
}

export interface SurvivalStepInput {
  dt: number;
  species: BirdSpeciesConfig;
  isFlying: boolean;
  zoneName: string;
  zoneWarmthDelta: number;
  tempC: number;
  isOutside: boolean;
  restingInNest: NestSiteData | null;
}

export function stepSurvivalState(state: SurvivalState, input: SurvivalStepInput): void {
  if (state.gameOver) return;
  const { dt, species, isFlying, zoneName, zoneWarmthDelta, tempC, isOutside, restingInNest } = input;

  state.zoneName = zoneName;
  state.ambientTempC = tempC;
  state.isOutside = isOutside;

  // Advance store clock (~1 in-game hour per 28 real seconds)
  state.timeOfDay += dt / 28;
  if (state.timeOfDay >= 24) {
    state.timeOfDay -= 24;
    state.day += 1;
    state.score += 150;
  }

  // Slight night chill inside store (unless near oven/HVAC/nest)
  const isNight = state.timeOfDay >= 21 || state.timeOfDay < 6.5;
  const nightChill = !isOutside && isNight ? -1.4 : 0;

  // Hunger drain (faster when actively flapping/flying)
  const hungerMult = isFlying ? 1.45 : restingInNest && restingInNest.tier >= 1 ? 0.55 : 0.9;
  state.hunger = Math.max(0, state.hunger - species.hungerDrain * hungerMult * dt);

  // Warmth thermodynamics
  let warmthDelta = zoneWarmthDelta + nightChill;
  if (restingInNest && restingInNest.tier >= 1) {
    const tierSpec = NEST_TIERS[restingInNest.tier];
    warmthDelta = Math.max(warmthDelta, tierSpec.warmthRate + restingInNest.baseWarmth * 0.4);
  }
  if (warmthDelta < 0) {
    // Insulation softens cold drain
    warmthDelta *= species.warmthInsulation;
  }
  state.warmth = clamp(state.warmth + warmthDelta * dt, 0, 100);

  // Health effects (hypothermia, starvation, or cozy nest healing)
  if (state.warmth <= 0) {
    state.health = Math.max(0, state.health - 7.5 * dt);
  } else if (state.hunger <= 0) {
    state.health = Math.max(0, state.health - 4.5 * dt);
  } else if (restingInNest && restingInNest.tier >= 1 && state.hunger > 25 && state.warmth > 45) {
    const tierSpec = NEST_TIERS[restingInNest.tier];
    state.health = Math.min(100, state.health + tierSpec.healRate * dt);
  } else if (state.hunger > 70 && state.warmth > 65) {
    state.health = Math.min(100, state.health + 1.2 * dt);
  }

  // Natural store alert decay when out of trouble
  const decay = restingInNest && restingInNest.tier >= 1 ? 7.5 : 3.2;
  state.alert = Math.max(0, state.alert - decay * dt);

  // Failure checks
  if (state.health <= 0) {
    state.gameOver = true;
    if (state.warmth <= 1) {
      state.gameOverReason = isOutside
        ? 'You froze out in the bitter winter blizzard outside Mega Mart.'
        : 'The chill overwhelmed your feathers before you could reach a warm roost.';
    } else if (state.hunger <= 1) {
      state.gameOverReason = 'You ran out of energy searching the aisles for food.';
    } else {
      state.gameOverReason = 'Too many close calls with brooms, nets, and grumpy shoppers!';
    }
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
