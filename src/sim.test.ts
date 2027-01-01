import { describe, expect, it } from 'vitest';
import { BIRD_SPECIES, createInitialBucketList, NEST_TIERS, NestSiteData } from './types';
import {
  addMischief,
  applyFoodToSurvival,
  computeNestTier,
  computeWantedLevel,
  createInitialSurvival,
  stepSurvivalState,
} from './survival';

describe('Grocery Bird v0.2.0 Supercenter simulation', () => {
  it('provides four distinct playable bird species with unique traits', () => {
    expect(Object.keys(BIRD_SPECIES)).toEqual(['sparrow', 'pigeon', 'crow', 'seagull']);
    expect(BIRD_SPECIES.sparrow.stealthRating).toBeGreaterThan(BIRD_SPECIES.seagull.stealthRating);
    expect(BIRD_SPECIES.crow.carryCapacity).toBeGreaterThan(BIRD_SPECIES.sparrow.carryCapacity);
    expect(BIRD_SPECIES.seagull.canSnatchCarts).toBe(true);
    expect(BIRD_SPECIES.pigeon.warmthInsulation).toBeLessThan(BIRD_SPECIES.sparrow.warmthInsulation);
  });

  it('drains warmth rapidly outside in the winter blizzard and recovers in a built nest or thermal', () => {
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
      x: -62,
      y: 7.62,
      z: -20,
      baseWarmth: 6.0,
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
      zoneName: 'Warm Bakery & Hearth',
      zoneWarmthDelta: 5.8,
      tempC: 27,
      isOutside: false,
      inThermal: true,
      restingInNest: nest,
    });

    expect(state.warmth).toBeGreaterThan(chilledWarmth + 25);
    expect(state.inThermal).toBe(true);
  });

  it('upgrades nest tiers based on woven materials and shiny trophies', () => {
    expect(computeNestTier(0, 0).tier).toBe(0);
    expect(computeNestTier(3, 0).tier).toBe(1);
    expect(computeNestTier(7, 0).tier).toBe(2);
    expect(computeNestTier(12, 0).tier).toBe(2);
    expect(computeNestTier(12, 1).tier).toBe(3);
    expect(computeNestTier(18, 3).tier).toBe(4);
    expect(NEST_TIERS[4].name).toBe('Grand Rafter Sanctuary');
  });

  it('refills aerial drop charges and vitals when eating Supercenter snacks', () => {
    const state = createInitialSurvival(BIRD_SPECIES.pigeon);
    state.hunger = 40;
    state.health = 70;
    state.warmth = 60;
    state.dropCharges = 0;

    applyFoodToSurvival(state, 'birdseed_mix');

    expect(state.hunger).toBe(90);
    expect(state.health).toBe(86);
    expect(state.warmth).toBe(66);
    expect(state.dropCharges).toBe(1);
    expect(state.foodEaten).toBe(1);
    expect(state.score).toBe(75);
  });

  it('tracks mischief points and escalates Wanted Poster levels', () => {
    const state = createInitialSurvival(BIRD_SPECIES.crow);
    expect(computeWantedLevel(0)).toBe(0);
    const r1 = addMischief(state, 55, 150);
    expect(r1.wantedIncreased).toBe(true);
    expect(state.wantedLevel).toBe(1);
    const r2 = addMischief(state, 100, 200);
    expect(r2.wantedIncreased).toBe(true);
    expect(state.wantedLevel).toBe(2);
    const r3 = addMischief(state, 150, 300);
    expect(r3.wantedIncreased).toBe(true);
    expect(state.wantedLevel).toBe(3);
  });

  it('initializes all 8 Bird Bucket List mischief challenges', () => {
    const list = createInitialBucketList();
    expect(list).toHaveLength(8);
    expect(list.every((t) => !t.done && t.reward > 0)).toBe(true);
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
