import * as THREE from 'three';
import {
  BIRD_SPECIES,
  BirdSpeciesId,
  CarryItem,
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
import { applyFoodToSurvival, createInitialSurvival, stepSurvivalState } from './survival';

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
  private audio = new BirdAudio();

  private phase: GamePhase = 'title';
  private speciesId: BirdSpeciesId = 'sparrow';
  private survival: SurvivalState;
  private inventory: CarryItem[] = [];

  // Input & camera orbit state
  private keys = new Set<string>();
  private camYaw = 0.4;
  private camPitch = -0.22;
  private pointerLocked = false;
  private draggingMouse = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private titleOrbitAngle = 0;

  // Juice & feedback timers
  private speech: { speaker: string; text: string; tone: 'nice' | 'mean' | 'guard' | 'system'; timer: number } | null = null;
  private shooBannerTimer = 0;
  private hurtFlashTimer = 0;
  private invulnTimer = 0;
  private chirpCooldown = 0;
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
    this.scene.fog = new THREE.Fog(0x9bc4e2, 42, 110);

    this.camera = new THREE.PerspectiveCamera(
      62,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      160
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

    this.bird.reset(new THREE.Vector3(-24, 6.46, -14), 0.5);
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
    this.bird.reset(new THREE.Vector3(-24, 6.46, -14), 0.55);
    this.camYaw = 0.55;
    this.camPitch = -0.22;
    this.survival = createInitialSurvival(sp);
    this.inventory = [];
    this.bird.setCarriedVisual(null);
    this.items.reset();
    this.nests.reset(this.world.nestSites);
    this.npcs.reset();
    this.shooBannerTimer = 0;
    this.hurtFlashTimer = 0;
    this.invulnTimer = 0;
    this.victoryBannerShown = false;
    this.setPhase('playing');
    this.showSpeech(
      'Mega Mart Survival',
      `You slipped inside out of the -12°C storm! Forage food, build a warm nest in the rafters, and dodge Security!`,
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
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.setPhase('title');
  }

  public toggleMute(): boolean {
    const m = this.audio.toggleMute();
    this.pushHud();
    return m;
  }

  public getPhase(): GamePhase {
    return this.phase;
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
      // Fallback drag-look works even if pointer lock isn't permitted
    }
  }

  private showSpeech(speaker: string, text: string, tone: 'nice' | 'mean' | 'guard' | 'system', duration = 4.2): void {
    this.speech = { speaker, text, tone, timer: duration };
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
      if (code === 'Space') {
        if (this.phase === 'playing') e.preventDefault();
      }
      this.keys.add(code);

      if (code === 'Escape') {
        if (this.phase === 'playing') {
          this.setPhase('paused');
        } else if (this.phase === 'paused') {
          this.resumeGame();
        }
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
    this.npcs.handleBirdChirp(this.bird.position, BIRD_SPECIES[this.speciesId], this.getNpcCallbacks());
  }

  private handlePrimaryInteract(): void {
    const sp = BIRD_SPECIES[this.speciesId];

    // 1. Check nearby Nest Site first if carrying nest materials / shinies / food
    const nearNest = this.nests.findNearestSite(this.bird.position, 2.6);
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
          if (this.nests.stashFood(nearNest, item.kind)) {
            stashedFood++;
          } else {
            remaining.push(item);
          }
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
              'STORE LEGEND!',
              `You built a Grand Rafter Sanctuary! You've mastered Mega Mart—keep surviving as long as you like!`,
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

    // 2. Check nearby World Loot Item
    const nearItem = this.items.findNearest(this.bird.position, 2.35);
    if (nearItem) {
      const spec = ITEM_SPECS[nearItem.kind];
      if (spec.category === 'food') {
        // Eat directly on [E]!
        applyFoodToSurvival(this.survival, nearItem.kind);
        this.items.removeItem(nearItem);
        this.audio.playEat();
        this.showSpeech('Yum!', `Ate ${spec.name} (+${spec.hungerValue} Hunger${spec.warmthValue > 0 ? `, +${spec.warmthValue} Warmth` : ''})`, 'nice', 2.6);
      } else {
        // Pick up Nest Material or Shiny into beak/pouch
        if (this.inventory.length >= this.getCarryCap()) {
          this.showSpeech('Beak Full!', `Carry limit (${this.getCarryCap()}) reached — fly to a Shelter Site to deposit!`, 'system', 3.0);
          return;
        }
        this.inventory.push({ kind: nearItem.kind });
        this.items.removeItem(nearItem);
        this.syncBeakVisual();
        this.audio.playPickup(spec.category === 'shiny');
        this.showSpeech('Looted!', `Picked up ${spec.name} — haul it to a glowing Shelter Site!`, 'system', 2.8);
      }
      return;
    }

    // 3. Seagull special perk: Snatch food right out of a shopper's cart!
    if (sp.canSnatchCarts) {
      const snatched = this.npcs.trySnatchFromCart(this.bird.position, this.getNpcCallbacks());
      if (snatched) {
        applyFoodToSurvival(this.survival, snatched);
        this.audio.playEat();
        return;
      }
    }
  }

  private handleSecondaryInteract(): void {
    // [R]: Grab nearby Food into beak/pouch (to carry back to nest!), OR eat a carried food item!
    const nearItem = this.items.findNearest(this.bird.position, 2.35);
    if (nearItem && ITEM_SPECS[nearItem.kind].category === 'food') {
      if (this.inventory.length >= this.getCarryCap()) {
        this.showSpeech('Beak Full!', `No room to carry ${ITEM_SPECS[nearItem.kind].name} (press [E] to eat it now).`, 'system', 2.8);
        return;
      }
      this.inventory.push({ kind: nearItem.kind });
      this.items.removeItem(nearItem);
      this.syncBeakVisual();
      this.audio.playPickup(false);
      this.showSpeech('Carried!', `Grabbed ${ITEM_SPECS[nearItem.kind].name} in beak to stash at your nest!`, 'system', 2.6);
      return;
    }

    // Otherwise eat the first carried food item from inventory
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
    const nearNest = this.nests.findNearestSite(this.bird.position, 2.6);
    if (!nearNest || nearNest.foodStash.length === 0) return;
    const food = this.nests.takeFoodFromStash(nearNest);
    if (food) {
      applyFoodToSurvival(this.survival, food);
      this.audio.playEat();
      this.showSpeech(nearNest.name, `Snacked on stashed ${ITEM_SPECS[food].name}!`, 'nice', 2.6);
    }
  }

  private handleSleepAtNest(): void {
    const nearNest = this.nests.findNearestSite(this.bird.position, 2.6);
    if (!nearNest) return;
    if (nearNest.tier < 2) {
      this.showSpeech(nearNest.name, `Upgrade this shelter to Tier 2 (Cozy Woven Nest) to sleep safely through the night!`, 'system', 3.5);
      return;
    }
    if (this.survival.alert > 30) {
      this.showSpeech('Too Loud!', `Security is actively searching—wait until Store Alert cools down to sleep!`, 'guard', 3.5);
      return;
    }
    // Rest until morning (7:00 AM next day)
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

  private getNpcCallbacks() {
    return {
      onSpeech: (speaker: string, text: string, tone: 'nice' | 'mean' | 'guard' | 'system') => {
        this.showSpeech(speaker, text, tone, 4.0);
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
        this.hurtFlashTimer = 0.45;
        this.survival.health = Math.max(0, this.survival.health - damage);
        this.bird.velocity.add(knockback);
        this.bird.mode = 'flying';
        this.audio.playHurt();
      },
      onCatchAndShooBird: (guardName: string) => {
        if (this.invulnTimer > 0) return;
        this.invulnTimer = 2.4;
        this.hurtFlashTimer = 0.6;
        this.shooBannerTimer = 6.5;
        this.survival.timesShooed += 1;
        this.survival.health = Math.max(10, this.survival.health - 15);
        this.survival.stamina = Math.max(30, this.survival.stamina - 20);
        this.survival.alert = 45;
        this.world.doorHoldTimer = 2.0;

        // Shoo the bird right out the sliding glass doors into the snowy freezing parking lot!
        this.bird.position.set((Math.random() - 0.5) * 4, 2.8, STORE_BOUNDS.doorZ + 7.2);
        this.bird.velocity.set(0, 2.2, 6.2);
        this.bird.yaw = 0;
        this.bird.mode = 'flying';
        this.camYaw = Math.PI; // Look back toward the warm glowing Mega Mart doors!
        this.audio.playWhistle();
        this.audio.playHurt();
        this.showSpeech(
          guardName,
          `GOTCHA! Back outside into the snow with you, bird!`,
          'guard',
          5.5
        );
      },
      onFriendlyChime: () => this.audio.playFriendlyChime(),
      onWhistle: () => this.audio.playWhistle(),
    };
  }

  private loop = (now: number): void => {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    if (this.phase === 'title') {
      this.titleOrbitAngle += dt * 0.14;
      this.world.update(dt, 10.5, false);
      this.items.update(dt);
      this.nests.update(dt, false);
      // Scenic sweeping camera through the warm Mega Mart rafters looking toward the snowy doors
      const cx = Math.sin(this.titleOrbitAngle) * 20;
      const cz = -4 + Math.cos(this.titleOrbitAngle) * 14;
      this.camera.position.set(cx, 7.6 + Math.sin(this.titleOrbitAngle * 2) * 0.8, cz);
      this.camera.lookAt(-6, 3.2, 4);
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
    this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - dt);
    this.shooBannerTimer = Math.max(0, this.shooBannerTimer - dt);
    this.chirpCooldown = Math.max(0, this.chirpCooldown - dt);

    if (this.speech) {
      this.speech.timer -= dt;
      if (this.speech.timer <= 0) this.speech = null;
    }

    // Keyboard camera turn fallback (Left/Right arrows)
    if (this.keys.has('ArrowLeft')) this.camYaw += dt * 2.1;
    if (this.keys.has('ArrowRight')) this.camYaw -= dt * 2.1;
    if (this.keys.has('ArrowUp')) this.camPitch = Math.min(0.65, this.camPitch + dt * 1.4);
    if (this.keys.has('ArrowDown')) this.camPitch = Math.max(-0.78, this.camPitch - dt * 1.4);

    // 1. Update Bird movement & flight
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

    // 2. Check resting nest & zone thermodynamics
    const nearNest = this.nests.findNearestSite(this.bird.position, 1.85);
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
      restingInNest: restingNest,
    });

    if (this.survival.gameOver) {
      if (document.pointerLockElement) document.exitPointerLock();
      this.setPhase('gameover');
      return;
    }

    // 3. Update Shoppers & Security Guards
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

    // 4. Update World (sliding doors, snow, day/night lights), Loot, and Nests
    this.world.update(dt, this.survival.timeOfDay, npcRes.doorRequested);
    this.audio.setEnvironment(zone.isOutside, this.world.doorOpenAmount);
    this.items.update(dt);
    const carryingNestMat = this.inventory.some((i) => ITEM_SPECS[i.kind].category !== 'food');
    this.nests.update(dt, carryingNestMat);

    // 5. Smooth 3rd-Person Orbit Camera with ceiling/wall safety pull-in
    const camDist = 3.9 + (this.bird.mode === 'diving' ? 0.8 : 0);
    const horizDist = Math.cos(this.camPitch) * camDist;
    const vertOff = -Math.sin(this.camPitch) * camDist + 1.05;

    const desiredCam = new THREE.Vector3(
      this.bird.position.x - Math.sin(this.camYaw) * horizDist,
      this.bird.position.y + vertOff,
      this.bird.position.z - Math.cos(this.camYaw) * horizDist
    );

    // Clamp camera inside store boundaries so it never clips outside walls or roof
    if (this.bird.position.z < STORE_BOUNDS.doorZ) {
      desiredCam.x = THREE.MathUtils.clamp(desiredCam.x, STORE_BOUNDS.minX + 0.8, STORE_BOUNDS.maxX - 0.8);
      desiredCam.z = THREE.MathUtils.clamp(desiredCam.z, STORE_BOUNDS.minZ + 0.8, STORE_BOUNDS.doorZ - 0.6);
      desiredCam.y = THREE.MathUtils.clamp(desiredCam.y, 0.45, STORE_BOUNDS.ceilingY - 0.5);
    } else {
      desiredCam.y = Math.max(0.55, desiredCam.y);
    }

    this.camera.position.lerp(desiredCam, Math.min(1, dt * 11));
    const lookTarget = new THREE.Vector3(
      this.bird.position.x + Math.sin(this.camYaw) * 2.2,
      this.bird.position.y + 0.45 + Math.sin(this.camPitch) * 1.4,
      this.bird.position.z + Math.cos(this.camYaw) * 2.2
    );
    this.camera.lookAt(lookTarget);

    // 6. Throttled HUD updates (~15Hz)
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.065) {
      this.hudThrottle = 0;
      this.pushHud();
    }
  }

  private buildPrompts(): { primary: string; secondary: string; activeNest: NestSiteData | null } {
    const sp = BIRD_SPECIES[this.speciesId];
    const nearNest = this.nests.findNearestSite(this.bird.position, 2.6);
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

    const nearItem = this.items.findNearest(this.bird.position, 2.35);
    if (nearItem) {
      const spec = ITEM_SPECS[nearItem.kind];
      if (spec.category === 'food') {
        return {
          primary: `[E] Eat ${spec.name} (+${spec.hungerValue} Hunger)`,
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

    // Helpful contextual tip when outside in the blizzard
    if (this.survival.isOutside) {
      return {
        primary: `FREEZING OUTSIDE! Fly back inside Mega Mart!`,
        secondary: `Wait for a shopper to open the Sliding Doors, or fly through the glowing open Vent on the upper-left glass wall!`,
        activeNest: null,
      };
    }

    const hasCarriedFood = this.inventory.some((i) => ITEM_SPECS[i.kind].category === 'food');
    return {
      primary: '',
      secondary: hasCarriedFood ? `[R] Eat Carried Snack  •  [Q] Chirp/Caw` : '',
      activeNest: null,
    };
  }

  private buildRadarBlips(): RadarBlip[] {
    const blips: RadarBlip[] = [];
    // Entrance doors & secret vent
    blips.push({ x: 0, z: STORE_BOUNDS.doorZ, kind: 'door' });
    blips.push({ x: -14, z: STORE_BOUNDS.doorZ, kind: 'door' });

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
    // Show nearby loot within 22m
    for (const it of this.items.items) {
      if (it.position.distanceToSquared(this.bird.position) < 22 * 22) {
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
