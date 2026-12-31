import { describe, expect, it } from 'vitest';
import { BIRD_SPECIES, NEST_TIERS, NestSiteData } from './types';
import { applyFoodToSurvival, computeNestTier, createInitialSurvival, stepSurvivalState } from './survival';

describe('Grocery Bird survival simulation', () => {
  it('provides four distinct playable bird species with unique traits', () => {
    expect(Object.keys(BIRD_SPECIES)).toEqual(['sparrow', 'pigeon', 'crow', 'seagull']);
    expect(BIRD_SPECIES.sparrow.stealthRating).toBeGreaterThan(BIRD_SPECIES.seagull.stealthRating);
    expect(BIRD_SPECIES.crow.carryCapacity).toBeGreaterThan(BIRD_SPECIES.sparrow.carryCapacity);
    expect(BIRD_SPECIES.seagull.canSnatchCarts).toBe(true);
    expect(BIRD_SPECIES.pigeon.warmthInsulation).toBeLessThan(BIRD_SPECIES.sparrow.warmthInsulation);
  });

  it('drains warmth rapidly outside in the winter blizzard and recovers in a built nest', () => {
    const sp = BIRD_SPECIES.sparrow;
    const state = createInitialSurvival(sp);
    const startWarmth = state.warmth;

    stepSurvivalState(state, {
      dt: 5,
      species: sp,
      isFlying: true,
      zoneName: 'Freezing Winter Parking Lot',
      zoneWarmthDelta: -7.5,
      tempC: -12,
      isOutside: true,
      restingInNest: null,
    });

    expect(state.warmth).toBeLessThan(startWarmth - 30);
    expect(state.isOutside).toBe(true);

    const chilledWarmth = state.warmth;
    const nest: NestSiteData = {
      id: 'bakery-sign',
      name: 'Bakery Sign Alcove',
      x: -24,
      y: 6.46,
      z: -14,
      baseWarmth: 5.5,
      materials: 7,
      shinies: 0,
      tier: 2,
      foodStash: [],
      compromised: false,
    };

    stepSurvivalState(state, {
      dt: 4,
      species: sp,
      isFlying: false,
      zoneName: 'Warm Bakery Ovens',
      zoneWarmthDelta: 5.5,
      tempC: 27,
      isOutside: false,
      restingInNest: nest,
    });

    expect(state.warmth).toBeGreaterThan(chilledWarmth + 25);
  });

  it('upgrades nest tiers based on woven materials and shiny trophies', () => {
    expect(computeNestTier(0, 0).tier).toBe(0);
    expect(computeNestTier(3, 0).tier).toBe(1);
    expect(computeNestTier(7, 0).tier).toBe(2);
    expect(computeNestTier(12, 0).tier).toBe(2); // Needs 1 shiny for Tier 3
    expect(computeNestTier(12, 1).tier).toBe(3);
    expect(computeNestTier(18, 3).tier).toBe(4);
    expect(NEST_TIERS[4].name).toBe('Grand Rafter Sanctuary');
  });

  it('replenishes hunger, health, warmth, and score when eating bakery loot', () => {
    const state = createInitialSurvival(BIRD_SPECIES.pigeon);
    state.hunger = 40;
    state.health = 70;
    state.warmth = 60;

    applyFoodToSurvival(state, 'croissant');

    expect(state.hunger).toBe(80);
    expect(state.health).toBe(82);
    expect(state.warmth).toBe(70);
    expect(state.foodEaten).toBe(1);
    expect(state.score).toBe(50);
  });

  it('triggers game over if the bird freezes completely', () => {
    const state = createInitialSurvival(BIRD_SPECIES.sparrow);
    state.warmth = 0;
    state.health = 10;

    stepSurvivalState(state, {
      dt: 3,
      species: BIRD_SPECIES.sparrow,
      isFlying: false,
      zoneName: 'Freezing Winter Parking Lot',
      zoneWarmthDelta: -7.5,
      tempC: -12,
      isOutside: true,
      restingInNest: null,
    });

    expect(state.gameOver).toBe(true);
    expect(state.gameOverReason).toContain('winter blizzard');
  });
});
