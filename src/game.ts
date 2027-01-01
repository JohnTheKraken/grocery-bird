import * as THREE from 'three';
import {
  BIRD_SPECIES,
  BirdSpeciesId,
  BucketTask,
  BucketTaskId,
  CarryItem,
  createInitialBucketList,
  HudSnapshot,
  ITEM_SPECS,
  NEST_TIERS,
  NestSiteData,
  RadarBlip,
  SurvivalState,
} from './types';
import { BirdAudio } from './audio';
import { BirdController } from './bird';
import { createStoreWorld, STORE_BOUNDS, StoreWorld } from './world';
import { ItemManager } from './items';
import { NestManager } from './nests';
import { NpcManager } from './npcs';
import { PropsManager } from './props';
import { addMischief, applyFoodToSurvival, createInitialSurvival, stepSurvivalState } from './survival';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export class GroceryBirdGame {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private world: StoreWorld;
  private bird: BirdController;
  private items: ItemManager;
  private nests: NestManager;
  private npcs: NpcManager;
  private props: PropsManager;
  private audio = new BirdAudio();

  private phase: GamePhase = 'title';
  private speciesId: BirdSpeciesId = 'sparrow';
  private survival: SurvivalState;
  private bucketList: BucketTask[] = createInitialBucketList();
  private inventory: CarryItem[] = [];

  private keys = new Set<string>();
  private camYaw = 0.55;
  private camPitch = -0.22;
  private pointerLocked = false;
  private draggingMouse = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private titleOrbitAngle = 0;

  private speech: { speaker: string; text: string; tone: 'nice' | 'mean' | 'guard' | 'system' | 'pa'; timer: number } | null = null;
  private shooBannerTimer = 0;
  private invulnTimer = 0;
  private chirpCooldown = 0;
  private dropCooldown = 0;
  private paTimer = 28;
  private paEventIndex = 0;
  private victoryBannerShown = false;

  private lastFrame = 0;
  private hudThrottle = 0;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onPhaseChange: (phase: GamePhase, survival: SurvivalState) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onPhaseChange: (phase: GamePhase, survival: SurvivalState) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onPhaseChange = onPhaseChange;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bc4e2);
    this.scene.fog = new THREE.Fog(0x9bc4e2, 65, 195);

    this.camera = new THREE.PerspectiveCamera(
      62,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      240
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.world = createStoreWorld(this.scene);
    this.survival = createInitialSurvival(BIRD_SPECIES[this.speciesId]);
    this.bird = new BirdController(BIRD_SPECIES[this.speciesId]);
    this.scene.add(this.bird.root);
    this.items = new ItemManager(this.scene);
    this.nests = new NestManager(this.scene, this.world.nestSites);
    this.npcs = new NpcManager(this.scene);
    this.props = new PropsManager(this.scene);

    this.bird.reset(new THREE.Vector3(-62, 7.62, -20), 0.55);
    this.bindEvents();

    this.lastFrame = performance.now();
    requestAnimationFrame(this.loop);
  }

  public selectSpecies(id: BirdSpeciesId): void {
    this.speciesId = id;
    this.bird.setSpecies(BIRD_SPECIES[id]);
    this.survival = createInitialSurvival(BIRD_SPECIES[id]);
  }

  public startNewGame(id?: BirdSpeciesId): void {
    if (id) this.speciesId = id;
    this.audio.unlock();
    const sp = BIRD_SPECIES[this.speciesId];
    this.bird.setSpecies(sp);
    this.bird.reset(new THREE.Vector3(-62, 7.62, -20), 0.55);
    this.camYaw = 0.55;
    this.camPitch = -0.22;
    this.survival = createInitialSurvival(sp);
    this.bucketList = createInitialBucketList();
    this.inventory = [];
    this.bird.setCarriedVisual(null);
    this.items.reset();
    this.nests.reset(this.world.nestSites);
    this.npcs.reset();
    this.props.reset();
    this.shooBannerTimer = 0;
    this.invulnTimer = 0;
    this.paTimer = 26;
    this.paEventIndex = 0;
    this.victoryBannerShown = false;
    this.setPhase('playing');
    this.showSpeech(
      'Mega Supercenter',
      `Welcome to the Supercenter! Ride warm Bakery thermals, cause mischief ([G] Aerial Drop!), and build your rafter sanctuary!`,
      'system',
      6.5
    );
    this.requestPointerLockSafe();
  }

  public resumeGame(): void {
    if (this.phase === 'paused') {
      this.audio.unlock();
      this.setPhase('playing');
      this.requestPointerLockSafe();
    }
  }

  public returnToTitle(): void {
    if (document.pointerLockElement) document.exitPointerLock();
    this.setPhase('title');
  }

  public toggleMute(): boolean {
    const m = this.audio.toggleMute();
    this.pushHud();
    return m;
  }

  private setPhase(p: GamePhase): void {
    this.phase = p;
    this.onPhaseChange(p, this.survival);
    this.pushHud();
  }

  private requestPointerLockSafe(): void {
    try {
      const el = this.renderer.domElement;
      if (el.requestPointerLock && document.pointerLockElement !== el) {
        void (el.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {});
      }
    } catch {
      // Fallback drag-look works
    }
  }

  private showSpeech(
    speaker: string,
    text: string,
    tone: 'nice' | 'mean' | 'guard' | 'system' | 'pa',
    duration = 4.2
  ): void {
    this.speech = { speaker, text, tone, timer: duration };
  }

  private completeBucketTask(id: BucketTaskId): void {
    const task = this.bucketList.find((t) => t.id === id);
    if (!task || task.done) return;
    task.done = true;
    this.survival.score += task.reward;
    this.audio.playNestUpgrade();
    this.showSpeech(
      'BUCKET LIST COMPLETE!',
      `✓ ${task.label} (+${task.reward} Score!)`,
      'nice',
      4.8
    );
  }

  private recordMischief(points: number, scoreBonus = 0): void {
    const { wantedIncreased } = addMischief(this.survival, points, scoreBonus);
    if (wantedIncreased) {
      this.audio.playPaChime();
      this.showSpeech(
        `WANTED LEVEL ★${this.survival.wantedLevel}!`,
        `Mega Supercenter just posted "WANTED: CROISSANT BANDIT" flyers on the pillars! Nice rebels will sneak you gourmet treats!`,
        'pa',
        6.0
      );
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => {
      const w = this.container.clientWidth;
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (code === 'Space' && this.phase === 'playing') e.preventDefault();
      this.keys.add(code);

      if (code === 'Escape') {
        if (this.phase === 'playing') this.setPhase('paused');
        else if (this.phase === 'paused') this.resumeGame();
        return;
      }

      if (code === 'KeyM') {
        this.toggleMute();
        return;
      }

      if (this.phase !== 'playing') return;

      if (code === 'KeyE') {
        this.handlePrimaryInteract();
      } else if (code === 'KeyR') {
        this.handleSecondaryInteract();
      } else if (code === 'KeyQ') {
        this.handleChirp();
      } else if (code === 'KeyG') {
        this.handleAerialDrop();
      } else if (code === 'KeyT') {
        this.handleSleepAtNest();
      } else if (code === 'KeyF') {
        this.handleEatFromStash();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', (e) => {
      if (this.phase !== 'playing') return;
      this.audio.unlock();
      if (e.button === 2) {
        this.handleChirp();
        return;
      }
      if (!this.pointerLocked) {
        this.requestPointerLockSafe();
        this.draggingMouse = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
      }
    });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mouseup', () => {
      this.draggingMouse = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.phase !== 'playing') return;
      if (this.pointerLocked) {
        this.camYaw -= e.movementX * 0.0026;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch - e.movementY * 0.0022, -0.78, 0.65);
      } else if (this.draggingMouse) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.camYaw -= dx * 0.005;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch - dy * 0.004, -0.78, 0.65);
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    });
  }

  private getCarryCap(): number {
    return BIRD_SPECIES[this.speciesId].carryCapacity;
  }

  private syncBeakVisual(): void {
    const first = this.inventory[0];
    this.bird.setCarriedVisual(first ? first.kind : null);
  }

  private handleChirp(): void {
    if (this.chirpCooldown > 0) return;
    this.chirpCooldown = 1.1;
    this.bird.triggerChirpAnim();
    this.audio.playChirp(this.speciesId);
    this.npcs.handleBirdChirp(
      this.bird.position,
      BIRD_SPECIES[this.speciesId],
      this.survival.wantedLevel,
      this.getNpcCallbacks()
    );
  }

  private handleAerialDrop(): void {
    if (this.dropCooldown > 0) return;
    if (this.bird.mode === 'ground') {
      this.showSpeech('Take Flight First!', `Fly above a guard or grumpy shopper to press [G] for an Aerial Drop!`, 'system', 2.8);
      return;
    }
    if (this.survival.dropCharges <= 0) {
      this.showSpeech('Out of Ammo!', `Eat any food item around the Supercenter to refill Aerial Drop charges!`, 'system', 2.8);
      return;
    }
    this.dropCooldown = 0.65;
    this.survival.dropCharges -= 1;
    this.audio.playDropLaunch();
    const origin = this.bird.position.clone().add(new THREE.Vector3(0, -0.18, 0));
    this.props.spawnAerialDrop(origin, this.bird.velocity);
  }

  private handlePrimaryInteract(): void {
    const sp = BIRD_SPECIES[this.speciesId];

    // 1. Electronics 4K TV Wall Master Remote Console!
    if (this.bird.position.distanceTo(this.world.tvConsolePos) < 3.2 && this.world.tvBlastTimer <= 0) {
      this.world.triggerTvBlast();
      this.audio.playTvBlast();
      const lured = this.npcs.lureGuardsTo(this.world.tvConsolePos, 3);
      this.recordMischief(40, 120);
      this.completeBucketTask('blast_tv');
      this.showSpeech(
        '4K TV WALL BLAST!',
        `MAX VOLUME COMMERCIALS!! ${lured} Security Guard(s) are sprinting to Electronics to turn them off!`,
        'pa',
        5.0
      );
      return;
    }

    // 2. Nearby Nest Site deposit / stash
    const nearNest = this.nests.findNearestSite(this.bird.position, 2.7);
    if (nearNest && this.inventory.length > 0) {
      let matGain = 0;
      let shinyGain = 0;
      let stashedFood = 0;
      const remaining: CarryItem[] = [];

      for (const item of this.inventory) {
        const spec = ITEM_SPECS[item.kind];
        if (spec.category === 'nest' || spec.category === 'shiny') {
          matGain += spec.nestValue;
          shinyGain += spec.shinyValue;
          this.survival.score += spec.scoreValue;
        } else if (spec.category === 'food' && nearNest.tier >= 1) {
          if (this.nests.stashFood(nearNest, item.kind)) stashedFood++;
          else remaining.push(item);
        } else {
          remaining.push(item);
        }
      }

      if (matGain > 0 || shinyGain > 0) {
        const res = this.nests.depositMaterials(nearNest, matGain, shinyGain);
        this.survival.shiniesStashed += shinyGain;
        this.survival.highestNestTier = Math.max(this.survival.highestNestTier, res.newTier);
        this.inventory = remaining;
        this.syncBeakVisual();

        if (res.upgraded) {
          const tierSpec = NEST_TIERS[res.newTier];
          this.audio.playNestUpgrade();
          this.survival.score += res.newTier * 200;
          if (res.newTier >= 2) this.completeBucketTask('build_cozy_nest');
          this.showSpeech(
            'Shelter Upgraded!',
            `${nearNest.name} is now a Tier ${res.newTier} ${tierSpec.name}!`,
            'nice',
            5.0
          );
          if (res.newTier >= 4 && !this.victoryBannerShown) {
            this.victoryBannerShown = true;
            this.survival.victoryAchieved = true;
            this.survival.score += 1000;
            this.showSpeech(
              'SUPERCENTER LEGEND!',
              `You built a Grand Rafter Sanctuary! Keep surviving & causing chaos as long as you like!`,
              'nice',
              8.0
            );
          }
        } else {
          this.audio.playPickup(shinyGain > 0);
          this.showSpeech(
            nearNest.name,
            `Wove +${matGain} materials${shinyGain > 0 ? ` & +${shinyGain} shiny` : ''} into your shelter!`,
            'system',
            3.2
          );
        }
        return;
      }

      if (stashedFood > 0) {
        this.inventory = remaining;
        this.syncBeakVisual();
        this.audio.playPickup(false);
        this.showSpeech(nearNest.name, `Stashed ${stashedFood} snack(s) in your nest pantry!`, 'system', 3.0);
        return;
      }
    }

    // 3. Nearby World Loot Item
    const nearItem = this.items.findNearest(this.bird.position, 2.45);
    if (nearItem) {
      const spec = ITEM_SPECS[nearItem.kind];
      if (spec.category === 'food') {
        applyFoodToSurvival(this.survival, nearItem.kind);
        this.items.removeItem(nearItem);
        this.audio.playEat();
        this.showSpeech(
          'Yum!',
          `Ate ${spec.name} (+${spec.hungerValue} Hunger, +1 Drop Charge!)`,
          'nice',
          2.6
        );
      } else {
        if (this.inventory.length >= this.getCarryCap()) {
          this.showSpeech('Beak Full!', `Carry limit (${this.getCarryCap()}) reached — fly to a Shelter Site to deposit!`, 'system', 3.0);
          return;
        }
        this.inventory.push({ kind: nearItem.kind });
        this.items.removeItem(nearItem);
        this.syncBeakVisual();
        this.audio.playPickup(spec.category === 'shiny');
        this.showSpeech('Looted!', `Picked up ${spec.name} — haul it to any glowing Shelter Site!`, 'system', 2.8);
      }
      return;
    }

    // 4. Tip over nearby Soda-Can Pyramid or Cereal Stack with [E]!
    const nearDisplay = this.props.findNearestKnockable(this.bird.position, 2.6);
    if (nearDisplay) {
      const dir = new THREE.Vector3(Math.sin(this.bird.yaw), 0.3, Math.cos(this.bird.yaw)).multiplyScalar(6);
      this.props.knockDisplay(nearDisplay, dir, this.getPropCallbacks());
      return;
    }

    // 5. Seagull special perk: Snatch food right out of a shopper's cart!
    if (sp.canSnatchCarts) {
      const snatched = this.npcs.trySnatchFromCart(this.bird.position, this.getNpcCallbacks());
      if (snatched) {
        applyFoodToSurvival(this.survival, snatched);
        this.recordMischief(35, 80);
        this.audio.playEat();
        return;
      }
    }
  }

  private handleSecondaryInteract(): void {
    const nearItem = this.items.findNearest(this.bird.position, 2.45);
    if (nearItem && ITEM_SPECS[nearItem.kind].category === 'food') {
      if (this.inventory.length >= this.getCarryCap()) {
        this.showSpeech('Beak Full!', `No room to carry ${ITEM_SPECS[nearItem.kind].name} (press [E] to eat it now).`, 'system', 2.8);
        return;
      }
      this.inventory.push({ kind: nearItem.kind });
      this.items.removeItem(nearItem);
      this.syncBeakVisual();
      this.audio.playPickup(false);
      this.showSpeech('Carried!', `Grabbed ${ITEM_SPECS[nearItem.kind].name} in beak!`, 'system', 2.6);
      return;
    }

    const idx = this.inventory.findIndex((i) => ITEM_SPECS[i.kind].category === 'food');
    if (idx >= 0) {
      const [removed] = this.inventory.splice(idx, 1);
      applyFoodToSurvival(this.survival, removed.kind);
      this.syncBeakVisual();
      this.audio.playEat();
      this.showSpeech('Mid-Flight Snack!', `Ate carried ${ITEM_SPECS[removed.kind].name}!`, 'nice', 2.4);
    }
  }

  private handleEatFromStash(): void {
    const nearNest = this.nests.findNearestSite(this.bird.position, 2.7);
    if (!nearNest || nearNest.foodStash.length === 0) return;
    const food = this.nests.takeFoodFromStash(nearNest);
    if (food) {
      applyFoodToSurvival(this.survival, food);
      this.audio.playEat();
      this.showSpeech(nearNest.name, `Snacked on stashed ${ITEM_SPECS[food].name}!`, 'nice', 2.6);
    }
  }

  private handleSleepAtNest(): void {
    const nearNest = this.nests.findNearestSite(this.bird.position, 2.7);
    if (!nearNest) return;
    if (nearNest.tier < 2) {
      this.showSpeech(nearNest.name, `Upgrade to Tier 2 (Cozy Woven Nest) to sleep safely until morning!`, 'system', 3.5);
      return;
    }
    if (this.survival.alert > 30) {
      this.showSpeech('Too Loud!', `Security is actively searching—wait until Store Alert cools down!`, 'guard', 3.5);
      return;
    }
    if (this.survival.timeOfDay >= 7) {
      this.survival.day += 1;
      this.survival.score += 180;
    }
    this.survival.timeOfDay = 7.0;
    this.survival.warmth = 100;
    this.survival.health = 100;
    this.survival.stamina = this.survival.maxStamina;
    this.survival.hunger = Math.max(18, this.survival.hunger - 22);
    this.survival.alert = 0;
    this.audio.playNestUpgrade();
    this.showSpeech(
      `Day ${this.survival.day} Morning!`,
      `You slept soundly in your ${NEST_TIERS[nearNest.tier].name}. Fresh pastries are out in the Bakery!`,
      'nice',
      5.0
    );
  }

  private triggerNextPaEvent(): void {
    const events: Array<{ title: string; text: string; action: () => void }> = [
      {
        title: 'STORE PA INTERCOM',
        text: 'Ding-dong! Fresh hot croissants and baguettes just came out of the Bakery ovens!',
        action: () => this.items.spawnEventBurst('bakery'),
      },
      {
        title: 'STORE PA INTERCOM',
        text: 'Cleanup needed in Central Action Alley! Spilled berries, pretzels, and seeds on the floor!',
        action: () => this.items.spawnEventBurst('aisle'),
      },
      {
        title: 'STORE PA INTERCOM',
        text: 'Garden Center shipment arrived! Fresh greenhouse moss, twigs, and gourmet birdseed now stocked!',
        action: () => this.items.spawnEventBurst('garden'),
      },
      {
        title: 'STORE PA INTERCOM',
        text: 'Attention shoppers: The Floor Zamboni is polishing the main Action Alley—watch your step!',
        action: () => {},
      },
    ];
    const ev = events[this.paEventIndex % events.length];
    this.paEventIndex++;
    ev.action();
    this.audio.playPaChime();
    this.showSpeech(ev.title, ev.text, 'pa', 5.8);
  }

  private getPropCallbacks() {
    return {
      onDisplayKnocked: (display: { label: string; origin: THREE.Vector3 }, dropLoot: typeof this.inventory[number]['kind'][]) => {
        this.audio.playCrash();
        this.survival.displaysKnocked += 1;
        this.survival.alert = Math.min(100, this.survival.alert + 18);
        this.recordMischief(30, 110);
        this.completeBucketTask('knock_display');
        dropLoot.forEach((k, idx) => {
          this.items.spawnItem(k, display.origin.x + (idx - 0.5) * 0.9, 0.14, display.origin.z + 0.6);
        });
        this.npcs.alertNearestGuard(display.origin);
        this.showSpeech(
          'CRASH!!',
          `Knocked over a ${display.label}! Free snacks spilled out and Security is heading over to check!`,
          'mean',
          4.2
        );
      },
      onDropHitNpc: (pos: THREE.Vector3) => {
        const hit = this.npcs.tryHitWithAerialDrop(pos, this.getNpcCallbacks());
        if (hit) this.audio.playSplat(true);
        return hit;
      },
      onDropHitFloor: () => {
        this.audio.playSplat(false);
      },
    };
  }

  private getNpcCallbacks() {
    return {
      onSpeech: (speaker: string, text: string, tone: 'nice' | 'mean' | 'guard' | 'system' | 'pa') => {
        this.showSpeech(speaker, text, tone, 4.2);
      },
      onSpawnFood: (kind: typeof this.inventory[number]['kind'], x: number, y: number, z: number) => {
        this.items.spawnItem(kind, x, y, z);
      },
      onRaiseAlert: (amount: number) => {
        this.survival.alert = Math.min(100, this.survival.alert + amount);
      },
      onHurtBird: (damage: number, knockback: THREE.Vector3) => {
        if (this.invulnTimer > 0) return;
        this.invulnTimer = 1.2;
        this.survival.health = Math.max(0, this.survival.health - damage);
        this.bird.velocity.add(knockback);
        this.bird.mode = 'flying';
        this.audio.playHurt();
      },
      onCatchAndShooBird: (guardName: string) => {
        if (this.invulnTimer > 0) return;
        this.invulnTimer = 2.4;
        this.shooBannerTimer = 6.5;
        this.survival.timesShooed += 1;
        this.survival.health = Math.max(10, this.survival.health - 15);
        this.survival.stamina = Math.max(30, this.survival.stamina - 20);
        this.survival.alert = 45;
        this.world.doorHoldTimer = 2.4;

        this.bird.position.set((Math.random() - 0.5) * 5, 2.8, STORE_BOUNDS.doorZ + 8.5);
        this.bird.velocity.set(0, 2.2, 6.5);
        this.bird.yaw = 0;
        this.bird.mode = 'flying';
        this.camYaw = Math.PI;
        this.audio.playWhistle();
        this.audio.playHurt();
        this.showSpeech(guardName, `GOTCHA! Back outside into the blizzard with you, bird!`, 'guard', 5.5);
      },
      onFriendlyChime: () => this.audio.playFriendlyChime(),
      onWhistle: () => this.audio.playWhistle(),
      onShopperCharmed: () => {
        this.completeBucketTask('charm_shopper');
      },
      onNpcSplatted: (_name: string, isGuard: boolean, isMean: boolean) => {
        this.survival.splatsLanded += 1;
        this.recordMischief(isGuard ? 55 : 35, isGuard ? 150 : 90);
        if (isGuard || isMean) {
          this.completeBucketTask('splat_target');
        }
      },
    };
  }

  private loop = (now: number): void => {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    if (this.phase === 'title') {
      this.titleOrbitAngle += dt * 0.11;
      this.world.update(dt, 10.5, false, 0);
      this.items.update(dt);
      this.nests.update(dt, false);
      const cx = Math.sin(this.titleOrbitAngle) * 44;
      const cz = 4 + Math.cos(this.titleOrbitAngle) * 26;
      this.camera.position.set(cx, 11.2 + Math.sin(this.titleOrbitAngle * 2) * 1.1, cz);
      this.camera.lookAt(-10, 3.6, -4);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.phase === 'playing') {
      this.updatePlaying(dt);
    }

    this.renderer.render(this.scene, this.camera);
  };

  private updatePlaying(dt: number): void {
    const sp = BIRD_SPECIES[this.speciesId];
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.shooBannerTimer = Math.max(0, this.shooBannerTimer - dt);
    this.chirpCooldown = Math.max(0, this.chirpCooldown - dt);
    this.dropCooldown = Math.max(0, this.dropCooldown - dt);

    if (this.speech) {
      this.speech.timer -= dt;
      if (this.speech.timer <= 0) this.speech = null;
    }

    // Periodic crackly Store PA Announcements!
    this.paTimer -= dt;
    if (this.paTimer <= 0) {
      this.paTimer = 52;
      this.triggerNextPaEvent();
    }

    if (this.keys.has('ArrowLeft')) this.camYaw += dt * 2.1;
    if (this.keys.has('ArrowRight')) this.camYaw -= dt * 2.1;
    if (this.keys.has('ArrowUp')) this.camPitch = Math.min(0.65, this.camPitch + dt * 1.4);
    if (this.keys.has('ArrowDown')) this.camPitch = Math.max(-0.78, this.camPitch - dt * 1.4);

    // 1. Update Bird movement, updrafts & Zamboni riding
    const birdRes = this.bird.update(
      dt,
      {
        forward: this.keys.has('KeyW'),
        backward: this.keys.has('KeyS'),
        left: this.keys.has('KeyA'),
        right: this.keys.has('KeyD'),
        flap: this.keys.has('Space'),
        dive: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
        cameraYaw: this.camYaw,
        cameraPitch: this.camPitch,
      },
      this.world,
      this.survival.stamina,
      this.survival.maxStamina,
      () => this.audio.playFlap(sp.voicePitch)
    );
    this.survival.stamina = THREE.MathUtils.clamp(
      this.survival.stamina + birdRes.staminaDelta,
      0,
      this.survival.maxStamina
    );

    if (birdRes.inThermal) this.completeBucketTask('ride_thermal');
    if (birdRes.ridingZamboni) this.completeBucketTask('ride_zamboni');
    if (this.bird.position.z < STORE_BOUNDS.backroomZ - 1.5) this.completeBucketTask('visit_backroom');

    // 2. Survival step
    const nearNest = this.nests.findNearestSite(this.bird.position, 2.0);
    const restingNest =
      nearNest && (this.bird.mode === 'perched' || this.bird.mode === 'ground') ? nearNest : null;
    const zone = this.world.getZoneInfo(this.bird.position);

    stepSurvivalState(this.survival, {
      dt,
      species: sp,
      isFlying: this.bird.mode === 'flying',
      zoneName: zone.name,
      zoneWarmthDelta: zone.warmthDelta,
      tempC: zone.tempC,
      isOutside: zone.isOutside,
      inThermal: birdRes.inThermal,
      ridingZamboni: birdRes.ridingZamboni,
      restingInNest: restingNest,
    });

    if (this.survival.gameOver) {
      if (document.pointerLockElement) document.exitPointerLock();
      this.setPhase('gameover');
      return;
    }

    // 3. NPCs, Props, World, Items & Nests
    const isNight = this.survival.timeOfDay >= 21 || this.survival.timeOfDay < 6.5;
    const npcRes = this.npcs.update(
      dt,
      this.bird.position,
      sp,
      restingNest,
      isNight,
      this.survival.alert,
      this.getNpcCallbacks()
    );
    this.props.update(dt, this.bird.position, this.bird.velocity, this.getPropCallbacks());
    this.world.update(dt, this.survival.timeOfDay, npcRes.doorRequested, this.survival.wantedLevel);
    this.audio.setEnvironment(zone.isOutside, this.world.doorOpenAmount, birdRes.inThermal);
    this.items.update(dt);
    const carryingNestMat = this.inventory.some((i) => ITEM_SPECS[i.kind].category !== 'food');
    this.nests.update(dt, carryingNestMat);

    // 4. Smooth 3rd-Person Orbit Camera
    const camDist = 4.2 + (this.bird.mode === 'diving' ? 0.85 : 0);
    const horizDist = Math.cos(this.camPitch) * camDist;
    const vertOff = -Math.sin(this.camPitch) * camDist + 1.1;

    const desiredCam = new THREE.Vector3(
      this.bird.position.x - Math.sin(this.camYaw) * horizDist,
      this.bird.position.y + vertOff,
      this.bird.position.z - Math.cos(this.camYaw) * horizDist
    );

    if (this.bird.position.z < STORE_BOUNDS.doorZ) {
      desiredCam.x = THREE.MathUtils.clamp(desiredCam.x, STORE_BOUNDS.minX + 0.9, STORE_BOUNDS.maxX - 0.9);
      desiredCam.z = THREE.MathUtils.clamp(desiredCam.z, STORE_BOUNDS.minZ + 0.9, STORE_BOUNDS.doorZ - 0.6);
      desiredCam.y = THREE.MathUtils.clamp(desiredCam.y, 0.45, STORE_BOUNDS.ceilingY - 0.5);
    } else {
      desiredCam.y = Math.max(0.55, desiredCam.y);
    }

    this.camera.position.lerp(desiredCam, Math.min(1, dt * 11));
    const lookTarget = new THREE.Vector3(
      this.bird.position.x + Math.sin(this.camYaw) * 2.4,
      this.bird.position.y + 0.45 + Math.sin(this.camPitch) * 1.4,
      this.bird.position.z + Math.cos(this.camYaw) * 2.4
    );
    this.camera.lookAt(lookTarget);

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.065) {
      this.hudThrottle = 0;
      this.pushHud();
    }
  }

  private buildPrompts(): { primary: string; secondary: string; activeNest: NestSiteData | null } {
    const sp = BIRD_SPECIES[this.speciesId];

    // Electronics TV Remote Console
    if (this.bird.position.distanceTo(this.world.tvConsolePos) < 3.2) {
      return {
        primary:
          this.world.tvBlastTimer > 0
            ? `4K TV Wall Blasting Commercials! (${Math.ceil(this.world.tvBlastTimer)}s)`
            : `[E] Blast 4K Electronics TV Wall to Lure Security!`,
        secondary: `Pulls up to 3 Guards clear across the Supercenter!`,
        activeNest: null,
      };
    }

    const nearNest = this.nests.findNearestSite(this.bird.position, 2.7);
    if (nearNest) {
      const nextTier = NEST_TIERS[Math.min(NEST_TIERS.length - 1, nearNest.tier + 1)];
      const hasMat = this.inventory.some((i) => ITEM_SPECS[i.kind].category !== 'food');
      const hasFood = this.inventory.some((i) => ITEM_SPECS[i.kind].category === 'food');
      let primary = '';
      if (hasMat) {
        primary = `[E] Build / Deposit into ${nearNest.name}`;
      } else if (hasFood && nearNest.tier >= 1) {
        primary = `[E] Stash Food in ${nearNest.name} (${nearNest.foodStash.length}/${NEST_TIERS[nearNest.tier].stashCap})`;
      } else if (nearNest.tier < 4) {
        primary = `${nearNest.name} (Tier ${nearNest.tier}) — Needs ${nextTier.requiredMaterials} mat${nextTier.requiredShinies > 0 ? ` & ${nextTier.requiredShinies} shiny` : ''} for ${nextTier.name}`;
      } else {
        primary = `${nearNest.name} — Grand Rafter Sanctuary (Max Tier!)`;
      }
      const extras: string[] = [];
      if (nearNest.tier >= 2) extras.push('[T] Sleep until Morning');
      if (nearNest.foodStash.length > 0) extras.push(`[F] Eat Stashed Food (${nearNest.foodStash.length})`);
      return { primary, secondary: extras.join('  •  '), activeNest: nearNest };
    }

    const nearItem = this.items.findNearest(this.bird.position, 2.45);
    if (nearItem) {
      const spec = ITEM_SPECS[nearItem.kind];
      if (spec.category === 'food') {
        return {
          primary: `[E] Eat ${spec.name} (+${spec.hungerValue} Hunger, +1 Drop)`,
          secondary: `[R] Carry in Beak to Stash at Nest`,
          activeNest: null,
        };
      }
      return {
        primary: `[E] Grab ${spec.name} (${spec.category === 'shiny' ? 'Shiny Trophy!' : `+${spec.nestValue} Nest Mat`})`,
        secondary: `Haul to any glowing Shelter Site in the rafters!`,
        activeNest: null,
      };
    }

    const nearDisplay = this.props.findNearestKnockable(this.bird.position, 2.6);
    if (nearDisplay) {
      return {
        primary: `[E] or Dive Through ${nearDisplay.label}!`,
        secondary: `Spills free snacks & lures Security away to investigate!`,
        activeNest: null,
      };
    }

    if (sp.canSnatchCarts) {
      const cartShopper = this.npcs.findNearestCartSnack(this.bird.position);
      if (cartShopper) {
        return {
          primary: `[E] Snatch Snack from ${cartShopper.name}'s Cart!`,
          secondary: `Watch out — raises Store Alert!`,
          activeNest: null,
        };
      }
    }

    if (this.survival.ridingZamboni) {
      return {
        primary: `RIDING THE FLOOR ZAMBONI!`,
        secondary: `Free stamina recharge across the Action Alley! Press [Space] to launch off!`,
        activeNest: null,
      };
    }

    if (this.survival.inThermal) {
      return {
        primary: `RIDING WARM UPDRAFT THERMAL!`,
        secondary: `Soaring effortlessly up into the rafters with free stamina!`,
        activeNest: null,
      };
    }

    if (this.survival.isOutside) {
      return {
        primary: `FREEZING OUTSIDE! Fly back inside Mega Supercenter!`,
        secondary: `Use Main or Garden Sliding Doors when shoppers pass, or fly through the golden Louver Vent on the upper-left glass wall!`,
        activeNest: null,
      };
    }

    const hasCarriedFood = this.inventory.some((i) => ITEM_SPECS[i.kind].category === 'food');
    return {
      primary: '',
      secondary: hasCarriedFood ? `[R] Eat Carried Snack  •  [G] Aerial Drop  •  [Q] Chirp/Caw` : '',
      activeNest: null,
    };
  }

  private buildRadarBlips(): RadarBlip[] {
    const blips: RadarBlip[] = [];
    // Doors & vent
    blips.push({ x: 0, z: STORE_BOUNDS.doorZ, kind: 'door' });
    blips.push({ x: 62, z: STORE_BOUNDS.doorZ, kind: 'door' });
    blips.push({ x: -22, z: STORE_BOUNDS.doorZ, kind: 'door' });
    // Moving Floor Zamboni & TV Wall & Thermals
    blips.push({ x: this.world.zamboni.position.x, z: this.world.zamboni.position.z, kind: 'zamboni' });
    blips.push({ x: this.world.tvConsolePos.x, z: this.world.tvConsolePos.z, kind: 'tv' });
    for (const u of this.world.updrafts) {
      blips.push({ x: u.x, z: u.z, kind: 'thermal' });
    }
    for (const s of this.world.nestSites) {
      blips.push({ x: s.x, z: s.z, kind: 'nest', alert: s.tier > 0 });
    }
    for (const g of this.npcs.guards) {
      blips.push({ x: g.position.x, z: g.position.z, kind: 'guard', alert: g.state === 'chase' });
    }
    for (const sh of this.npcs.shoppers) {
      if (sh.mood === 'nice') blips.push({ x: sh.position.x, z: sh.position.z, kind: 'nice' });
      else if (sh.mood === 'mean') blips.push({ x: sh.position.x, z: sh.position.z, kind: 'mean' });
    }
    for (const it of this.items.items) {
      if (it.position.distanceToSquared(this.bird.position) < 36 * 36) {
        const cat = ITEM_SPECS[it.kind].category;
        blips.push({
          x: it.position.x,
          z: it.position.z,
          kind: cat === 'food' ? 'food' : cat === 'shiny' ? 'shiny' : 'material',
        });
      }
    }
    return blips;
  }

  private pushHud(): void {
    const prompts = this.buildPrompts();
    const snap: HudSnapshot = {
      species: BIRD_SPECIES[this.speciesId],
      survival: { ...this.survival },
      flightMode: this.bird.mode,
      speed: Math.hypot(this.bird.velocity.x, this.bird.velocity.z),
      altitude: Math.max(0, this.bird.position.y),
      inventory: [...this.inventory],
      carryCap: this.getCarryCap(),
      contextPrompt: prompts.primary,
      secondaryPrompt: prompts.secondary,
      activeSpeech: this.speech
        ? { speaker: this.speech.speaker, text: this.speech.text, tone: this.speech.tone }
        : null,
      activeNest: prompts.activeNest ? { ...prompts.activeNest } : null,
      bucketList: this.bucketList.map((t) => ({ ...t })),
      blips: this.buildRadarBlips(),
      birdX: this.bird.position.x,
      birdZ: this.bird.position.z,
      birdYaw: this.bird.yaw,
      shooBannerTimer: this.shooBannerTimer,
      muted: this.audio.isMuted(),
    };
    this.onHudUpdate(snap);
  }
}
