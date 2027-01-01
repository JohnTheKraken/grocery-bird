import * as THREE from 'three';
import { BirdSpeciesConfig, GuardState, ItemKind, NEST_TIERS, NestSiteData, ShopperMood } from './types';
import { STORE_BOUNDS } from './world';

export interface ShopperNPC {
  id: number;
  mood: ShopperMood;
  name: string;
  mesh: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  splatHat: THREE.Mesh;
  hasCart: boolean;
  cartSnackAvailable: boolean;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  waypoints: THREE.Vector3[];
  wpIndex: number;
  pauseTimer: number;
  reactCooldown: number;
  stunTimer: number;
  walkPhase: number;
  waveTimer: number;
}

export interface GuardNPC {
  id: number;
  name: string;
  state: GuardState;
  mesh: THREE.Group;
  netArm: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  statusLight: THREE.Mesh;
  splatHat: THREE.Mesh;
  position: THREE.Vector3;
  yaw: number;
  target: THREE.Vector3;
  waypoints: THREE.Vector3[];
  wpIndex: number;
  stateTimer: number;
  stunTimer: number;
  whistleCooldown: number;
  walkPhase: number;
}

export interface NpcEventCallbacks {
  onSpeech: (speaker: string, text: string, tone: 'nice' | 'mean' | 'guard' | 'system' | 'pa') => void;
  onSpawnFood: (kind: ItemKind, x: number, y: number, z: number) => void;
  onRaiseAlert: (amount: number) => void;
  onHurtBird: (damage: number, knockback: THREE.Vector3) => void;
  onCatchAndShooBird: (guardName: string) => void;
  onFriendlyChime: () => void;
  onWhistle: () => void;
  onShopperCharmed?: () => void;
  onNpcSplatted?: (targetName: string, isGuard: boolean, isMean: boolean) => void;
}

// Clear Supercenter boulevard & department corridors
const SHOPPER_ROUTES: Array<Array<[number, number]>> = [
  // Bakery & Produce West Loop
  [
    [-44, 18],
    [-44, -22],
    [-64, -22],
    [-44, -22],
    [-44, 18],
  ],
  // Electronics & Southwest Loop
  [
    [-58, 22],
    [-58, 36],
    [-44, 36],
    [-44, 18],
  ],
  // Grocery Aisles 1–2 Corridor
  [
    [-26, 26],
    [-26, -32],
    [-14, -32],
    [-14, 26],
  ],
  // Grocery Aisles 3–4 Corridor
  [
    [-2, 26],
    [-2, -32],
    [10, -32],
    [10, 26],
  ],
  // Aisles 5–6 & Toys Loop
  [
    [22, 26],
    [22, -32],
    [35, -32],
    [35, 26],
  ],
  // Pet Aisle & Frozen Tundra Loop
  [
    [35, 26],
    [35, -32],
    [54, -32],
    [54, 26],
  ],
  // Garden Center Greenhouse Loop + Garden Sliding Doors!
  [
    [62, 54],
    [62, 38],
    [58, 12],
    [58, -28],
    [76, -28],
    [76, 36],
    [62, 38],
    [62, 54],
  ],
  // Main Entrance Sliding Doors -> Checkouts -> Action Alley -> Back Outside
  [
    [0, 56],
    [0, 39],
    [-22, 26],
    [-22, -4],
    [22, -4],
    [22, 26],
    [0, 39],
    [0, 56],
  ],
  // Second Main Entrance Shopper Loop
  [
    [-3, 58],
    [0, 39],
    [10, 26],
    [10, -4],
    [-14, -4],
    [-14, 26],
    [0, 39],
    [3, 58],
  ],
];

const GUARD_ROUTES: Array<Array<[number, number]>> = [
  // Guard 1: Main Entrance, Grand Checkouts & Electronics
  [
    [0, 38],
    [-44, 36],
    [-58, 24],
    [-44, 18],
    [-14, 26],
    [0, 38],
  ],
  // Guard 2: Bakery, Produce & West Aisles
  [
    [-44, -22],
    [-26, -32],
    [-26, -4],
    [-44, -4],
    [-56, -22],
  ],
  // Guard 3: Center Action Alley & Deli
  [
    [-14, -4],
    [10, -4],
    [10, -32],
    [-14, -32],
  ],
  // Guard 4: Toys, Frozen, Pet Aisle & Garden Center
  [
    [35, 26],
    [54, 26],
    [60, 10],
    [60, -24],
    [35, -24],
  ],
  // Guard 5: Employees-Only Backroom Warehouse Patrol!
  [
    [-48, -48],
    [0, -48],
    [44, -48],
    [44, -59],
    [-48, -59],
  ],
];

const NICE_BARKS = [
  'Aww, look at the little bird! Here, have a bite!',
  'Stay warm in here, little buddy!',
  'Ignore those Wanted posters—have some snacks, sweetie!',
  'It’s -12°C outside—here are some fresh crumbs!',
  'Don’t tell security I fed you, haha!',
];

const MEAN_BARKS = [
  'SHOO! Get out of here, you flying pest!',
  'SECURITY!! There’s a bird in the Supercenter!',
  'Hey! Keep your feathers away from my groceries!',
  'Gross! Somebody get a net over here!',
  'Shoo! Back out into the blizzard with you!',
];

const GUARD_CHASE_BARKS = [
  'Code Feather! I’ve got a visual on the bird!',
  'Hold it right there, feathered trespasser!',
  'Net deployed—back outside into the snow you go!',
  'All units, avian intruder in the aisles!',
];

export class NpcManager {
  public readonly group = new THREE.Group();
  public shoppers: ShopperNPC[] = [];
  public guards: GuardNPC[] = [];

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    this.spawnAll();
  }

  public reset(): void {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.shoppers = [];
    this.guards = [];
    this.spawnAll();
  }

  private spawnAll(): void {
    const moods: ShopperMood[] = [
      'nice', 'nice', 'nice', 'nice', 'nice', 'nice', 'nice', 'nice', 'nice',
      'neutral', 'neutral', 'neutral', 'neutral', 'neutral', 'neutral', 'neutral', 'neutral',
      'mean', 'mean', 'mean', 'mean', 'mean', 'mean', 'mean', 'mean',
    ];

    const niceNames = ['Clara', 'Grandpa Lou', 'Maya', 'Sam', 'Elena', 'Toby', 'Nora', 'Benny', 'Priya'];
    const meanNames = ['Grumpy Greg', 'Karen', 'Mr. Crump', 'Brenda', 'Victor', 'Gertrude', 'Chad', 'Marge'];
    let niceIdx = 0;
    let meanIdx = 0;

    moods.forEach((mood, i) => {
      const routeRaw = SHOPPER_ROUTES[i % SHOPPER_ROUTES.length];
      const waypoints = routeRaw.map(([x, z]) => new THREE.Vector3(x + (Math.random() - 0.5) * 1.4, 0, z));
      const startIdx = i % waypoints.length;
      const startPos = waypoints[startIdx].clone();
      const hasCart = i % 2 === 0;
      const parts = buildShopperMesh(mood, hasCart);
      parts.root.position.copy(startPos);
      this.group.add(parts.root);

      const name =
        mood === 'nice'
          ? niceNames[niceIdx++ % niceNames.length]
          : mood === 'mean'
            ? meanNames[meanIdx++ % meanNames.length]
            : `Shopper #${i + 1}`;

      this.shoppers.push({
        id: i + 1,
        mood,
        name,
        mesh: parts.root,
        leftArm: parts.leftArm,
        rightArm: parts.rightArm,
        leftLeg: parts.leftLeg,
        rightLeg: parts.rightLeg,
        splatHat: parts.splatHat,
        hasCart,
        cartSnackAvailable: hasCart,
        position: startPos,
        yaw: 0,
        speed: 1.85 + (i % 4) * 0.28,
        waypoints,
        wpIndex: (startIdx + 1) % waypoints.length,
        pauseTimer: Math.random() * 2,
        reactCooldown: 0,
        stunTimer: 0,
        walkPhase: Math.random() * 6,
        waveTimer: 0,
      });
    });

    const guardNames = ['Officer Paul', 'Chief Ramirez', 'Guard Higgins', 'Officer Chen', 'Warehouse Guard Kowalski'];
    GUARD_ROUTES.forEach((routeRaw, idx) => {
      const waypoints = routeRaw.map(([x, z]) => new THREE.Vector3(x, 0, z));
      const startPos = waypoints[0].clone();
      const parts = buildGuardMesh();
      parts.root.position.copy(startPos);
      this.group.add(parts.root);

      this.guards.push({
        id: idx + 1,
        name: guardNames[idx],
        state: 'patrol',
        mesh: parts.root,
        netArm: parts.netArm,
        leftLeg: parts.leftLeg,
        rightLeg: parts.rightLeg,
        statusLight: parts.statusLight,
        splatHat: parts.splatHat,
        position: startPos,
        yaw: 0,
        target: waypoints[1].clone(),
        waypoints,
        wpIndex: 1,
        stateTimer: 0,
        stunTimer: 0,
        whistleCooldown: 0,
        walkPhase: idx * 2,
      });
    });
  }

  public tryHitWithAerialDrop(dropPos: THREE.Vector3, callbacks: NpcEventCallbacks): boolean {
    // Check Security Guards first (most rewarding target!)
    for (const g of this.guards) {
      const horiz = Math.hypot(dropPos.x - g.position.x, dropPos.z - g.position.z);
      if (horiz < 1.1 && dropPos.y < 2.4 && dropPos.y > 0.3) {
        g.state = 'stunned';
        g.stunTimer = 5.0;
        g.splatHat.visible = true;
        callbacks.onSpeech(g.name, `EW!! RIGHT ON MY SECURITY CAP!! I CAN'T SEE!!`, 'guard');
        callbacks.onRaiseAlert(15);
        callbacks.onNpcSplatted?.(g.name, true, false);
        return true;
      }
    }
    // Check Shoppers
    for (const s of this.shoppers) {
      const horiz = Math.hypot(dropPos.x - s.position.x, dropPos.z - s.position.z);
      if (horiz < 1.0 && dropPos.y < 2.25 && dropPos.y > 0.3) {
        s.stunTimer = 4.5;
        s.waveTimer = 4.5;
        s.splatHat.visible = true;
        if (s.mood === 'mean') {
          callbacks.onSpeech(s.name, `MY HAIR!! THAT MENACE BIRD SPLATTERED ME!!`, 'mean');
          callbacks.onRaiseAlert(18);
        } else {
          callbacks.onSpeech(s.name, `Whoa! Hey—watch where you drop that, little guy!`, 'mean');
          callbacks.onRaiseAlert(10);
        }
        callbacks.onNpcSplatted?.(s.name, false, s.mood === 'mean');
        return true;
      }
    }
    return false;
  }

  public lureGuardsTo(targetPos: THREE.Vector3, maxCount = 3): number {
    const sorted = [...this.guards]
      .filter((g) => g.state !== 'guard_door' && g.state !== 'stunned')
      .sort((a, b) => a.position.distanceTo(targetPos) - b.position.distanceTo(targetPos));
    let count = 0;
    for (const g of sorted.slice(0, maxCount)) {
      g.state = 'investigate';
      g.target.set(
        THREE.MathUtils.clamp(targetPos.x, -80, 80),
        0,
        THREE.MathUtils.clamp(targetPos.z, -60, 40)
      );
      g.stateTimer = 14;
      count++;
    }
    return count;
  }

  public handleBirdChirp(
    birdPos: THREE.Vector3,
    species: BirdSpeciesConfig,
    wantedLevel: number,
    callbacks: NpcEventCallbacks
  ): void {
    let charmedAny = false;
    for (const s of this.shoppers) {
      const dist = s.position.distanceTo(birdPos);
      if (s.mood === 'nice' && dist < 9.5 * species.charmBonus && s.reactCooldown <= 0 && s.stunTimer <= 0) {
        s.reactCooldown = 14;
        s.waveTimer = 2.4;
        s.pauseTimer = 2.6;
        // High wanted level makes nice rebels sneak you gourmet treats!
        const dropPool: ItemKind[] =
          wantedLevel >= 1 || species.id === 'pigeon'
            ? ['croissant', 'pretzel', 'berries', 'birdseed_mix']
            : ['crumbs', 'berries', 'pretzel', 'seeds'];
        const chosen = dropPool[Math.floor(Math.random() * dropPool.length)];
        const tossDir = new THREE.Vector3().subVectors(birdPos, s.position).setY(0).normalize();
        callbacks.onSpawnFood(chosen, s.position.x + tossDir.x * 1.4, 0.12, s.position.z + tossDir.z * 1.4);
        callbacks.onFriendlyChime();
        callbacks.onShopperCharmed?.();
        callbacks.onSpeech(s.name, NICE_BARKS[Math.floor(Math.random() * NICE_BARKS.length)], 'nice');
        charmedAny = true;
        break;
      } else if (s.mood === 'mean' && dist < 8.5 && s.reactCooldown <= 0 && s.stunTimer <= 0) {
        s.reactCooldown = 10;
        s.waveTimer = 2.2;
        callbacks.onSpeech(s.name, 'Quiet, you noisy menace! SECURITY!', 'mean');
        callbacks.onRaiseAlert(18);
        this.alertNearestGuard(birdPos);
      }
    }

    if (!charmedAny && species.cawDistractRadius >= 15) {
      let lured = false;
      for (const g of this.guards) {
        if (g.state === 'patrol' && g.position.distanceTo(birdPos) < species.cawDistractRadius) {
          g.state = 'investigate';
          g.target.set(birdPos.x, 0, Math.min(STORE_BOUNDS.doorZ - 2, birdPos.z));
          g.stateTimer = 9;
          lured = true;
        }
      }
      if (lured) {
        callbacks.onSpeech('Security Radio', 'Did you hear a bird squawk over there? Checking it out...', 'guard');
      }
    }
  }

  public trySnatchFromCart(birdPos: THREE.Vector3, callbacks: NpcEventCallbacks): ItemKind | null {
    for (const s of this.shoppers) {
      if (!s.hasCart || !s.cartSnackAvailable) continue;
      const cartPos = s.position
        .clone()
        .add(new THREE.Vector3(Math.sin(s.yaw) * 1.05, 0.9, Math.cos(s.yaw) * 1.05));
      if (cartPos.distanceTo(birdPos) < 2.4) {
        s.cartSnackAvailable = false;
        s.waveTimer = 2.5;
        s.pauseTimer = 2.0;
        callbacks.onRaiseAlert(22);
        callbacks.onSpeech(s.name, 'HEY!! That seagull just stole from my cart!', 'mean');
        this.alertNearestGuard(birdPos);
        const snacks: ItemKind[] = ['croissant', 'pretzel', 'cheese', 'baguette'];
        return snacks[Math.floor(Math.random() * snacks.length)];
      }
    }
    return null;
  }

  public findNearestCartSnack(birdPos: THREE.Vector3): ShopperNPC | null {
    for (const s of this.shoppers) {
      if (!s.hasCart || !s.cartSnackAvailable) continue;
      const cartPos = s.position
        .clone()
        .add(new THREE.Vector3(Math.sin(s.yaw) * 1.05, 0.9, Math.cos(s.yaw) * 1.05));
      if (cartPos.distanceTo(birdPos) < 2.5) return s;
    }
    return null;
  }

  public alertNearestGuard(targetPos: THREE.Vector3): void {
    let best: GuardNPC | null = null;
    let bestDist = Infinity;
    for (const g of this.guards) {
      if (g.state === 'guard_door' || g.state === 'stunned') continue;
      const d = g.position.distanceTo(targetPos);
      if (d < bestDist) {
        bestDist = d;
        best = g;
      }
    }
    if (best) {
      best.state = 'investigate';
      best.target.set(
        THREE.MathUtils.clamp(targetPos.x, -80, 80),
        0,
        THREE.MathUtils.clamp(targetPos.z, -60, 40)
      );
      best.stateTimer = 10;
    }
  }

  public sendGuardToDoor(guardName: string): void {
    const g = this.guards.find((x) => x.name === guardName) || this.guards[0];
    if (!g) return;
    g.state = 'guard_door';
    g.position.set(0, 0, STORE_BOUNDS.doorZ - 2.4);
    g.yaw = 0;
    g.target.set(0, 0, STORE_BOUNDS.doorZ - 2.4);
    g.stateTimer = 10.5;
  }

  public update(
    dt: number,
    birdPos: THREE.Vector3,
    species: BirdSpeciesConfig,
    restingNest: NestSiteData | null,
    isNight: boolean,
    alertLevel: number,
    callbacks: NpcEventCallbacks
  ): { doorRequested: boolean } {
    let doorRequested = false;

    // 1. Shoppers
    for (const s of this.shoppers) {
      s.reactCooldown = Math.max(0, s.reactCooldown - dt);
      s.waveTimer = Math.max(0, s.waveTimer - dt);

      if (s.stunTimer > 0) {
        s.stunTimer = Math.max(0, s.stunTimer - dt);
        if (s.stunTimer <= 0) s.splatHat.visible = false;
      }

      const activeSpeed = isNight ? s.speed * 0.65 : s.speed;

      // Request sliding doors open near Main Entrance (X=0) OR Garden Entrance (X=62)
      if (
        (Math.abs(s.position.x) < 5.0 || Math.abs(s.position.x - 62) < 5.0) &&
        s.position.z > STORE_BOUNDS.doorZ - 5 &&
        s.position.z < STORE_BOUNDS.doorZ + 5
      ) {
        doorRequested = true;
      }

      if (s.stunTimer > 0) {
        // Stunned wiping off bird splat!
      } else if (s.pauseTimer > 0) {
        s.pauseTimer -= dt;
      } else {
        const wp = s.waypoints[s.wpIndex];
        const dx = wp.x - s.position.x;
        const dz = wp.z - s.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.85) {
          s.wpIndex = (s.wpIndex + 1) % s.waypoints.length;
          s.pauseTimer = 0.6 + Math.random() * 1.4;
          if (s.hasCart && Math.random() < 0.35) s.cartSnackAvailable = true;
        } else {
          const nx = dx / dist;
          const nz = dz / dist;
          s.position.x += nx * activeSpeed * dt;
          s.position.z += nz * activeSpeed * dt;
          s.yaw = Math.atan2(nx, nz);
          s.walkPhase += dt * activeSpeed * 4.2;
        }
      }

      const horizDist = Math.hypot(birdPos.x - s.position.x, birdPos.z - s.position.z);
      const birdLow = birdPos.y < 3.1;

      if (s.stunTimer <= 0 && birdLow && horizDist < 4.5 && s.reactCooldown <= 0) {
        if (s.mood === 'nice') {
          if (horizDist < 3.5) {
            s.reactCooldown = 18;
            s.waveTimer = 2.2;
            s.pauseTimer = 2.2;
            const kind: ItemKind = Math.random() < 0.35 ? 'berries' : 'crumbs';
            const dir = new THREE.Vector3(birdPos.x - s.position.x, 0, birdPos.z - s.position.z).normalize();
            callbacks.onSpawnFood(kind, s.position.x + dir.x * 1.2, 0.12, s.position.z + dir.z * 1.2);
            callbacks.onFriendlyChime();
            callbacks.onShopperCharmed?.();
            callbacks.onSpeech(s.name, NICE_BARKS[Math.floor(Math.random() * NICE_BARKS.length)], 'nice');
          }
        } else if (s.mood === 'mean') {
          s.reactCooldown = 6.5;
          s.waveTimer = 2.0;
          callbacks.onSpeech(s.name, MEAN_BARKS[Math.floor(Math.random() * MEAN_BARKS.length)], 'mean');
          callbacks.onRaiseAlert(20);
          this.alertNearestGuard(birdPos);
          if (horizDist < 2.25 && birdPos.y < 2.4) {
            const kb = new THREE.Vector3(birdPos.x - s.position.x, 1.4, birdPos.z - s.position.z)
              .normalize()
              .multiplyScalar(6.5);
            callbacks.onHurtBird(14, kb);
          }
        }
      }

      s.mesh.position.copy(s.position);
      s.mesh.rotation.y = s.yaw;
      const swing = s.pauseTimer > 0 || s.stunTimer > 0 ? 0 : Math.sin(s.walkPhase) * 0.45;
      s.leftLeg.rotation.x = swing;
      s.rightLeg.rotation.x = -swing;
      if (s.waveTimer > 0 || s.stunTimer > 0) {
        const t = s.stunTimer > 0 ? s.stunTimer : s.waveTimer;
        const wave = -2.4 + Math.sin(t * 16) * 0.55;
        s.rightArm.rotation.x = wave;
        if (s.mood === 'mean' || s.stunTimer > 0) s.leftArm.rotation.x = wave;
      } else if (s.hasCart) {
        s.leftArm.rotation.x = -0.75;
        s.rightArm.rotation.x = -0.75;
      } else {
        s.leftArm.rotation.x = -swing * 0.7;
        s.rightArm.rotation.x = swing * 0.7;
      }
    }

    // 2. Security Guards
    const nestConceal = restingNest ? NEST_TIERS[restingNest.tier].concealment : 0;
    const birdOutside = birdPos.z > STORE_BOUNDS.doorZ + 0.2;

    for (const g of this.guards) {
      g.whistleCooldown = Math.max(0, g.whistleCooldown - dt);
      g.stateTimer = Math.max(0, g.stateTimer - dt);

      if (g.state === 'stunned') {
        g.stunTimer = Math.max(0, g.stunTimer - dt);
        g.netArm.rotation.x = -2.3 + Math.sin(g.stunTimer * 18) * 0.4;
        (g.statusLight.material as THREE.MeshBasicMaterial).color.setHex(0xfef08a);
        if (g.stunTimer <= 0) {
          g.splatHat.visible = false;
          g.state = 'patrol';
        }
        continue;
      }

      const dxBird = birdPos.x - g.position.x;
      const dzBird = birdPos.z - g.position.z;
      const horizDist = Math.hypot(dxBird, dzBird);

      const altitudePenalty = birdPos.y > 7.5 ? 0.35 : birdPos.y > 4.4 ? 0.62 : 1.0;
      const baseDetect =
        (15.5 + alertLevel * 0.09) * (1 / species.stealthRating) * altitudePenalty * (1 - nestConceal * 0.85);
      const canSeeBird = !birdOutside && horizDist < baseDetect && birdPos.y < 8.8;

      if (g.state === 'guard_door') {
        g.yaw = 0;
        if (g.stateTimer <= 0) g.state = 'patrol';
      } else if (canSeeBird && (birdPos.y < 4.8 || alertLevel > 35)) {
        if (g.state !== 'chase') {
          g.state = 'chase';
          if (g.whistleCooldown <= 0) {
            g.whistleCooldown = 9;
            callbacks.onWhistle();
            callbacks.onSpeech(
              g.name,
              GUARD_CHASE_BARKS[Math.floor(Math.random() * GUARD_CHASE_BARKS.length)],
              'guard'
            );
          }
        }
        g.target.set(
          THREE.MathUtils.clamp(birdPos.x, -80, 80),
          0,
          THREE.MathUtils.clamp(birdPos.z, -60, STORE_BOUNDS.doorZ - 2)
        );
        g.stateTimer = 6.0;
        callbacks.onRaiseAlert(dt * 11);
      } else if (g.state === 'chase' && (g.stateTimer <= 0 || birdOutside || birdPos.y > 8.6)) {
        g.state = 'investigate';
        g.stateTimer = 4.5;
      } else if (g.state === 'investigate' && g.stateTimer <= 0) {
        g.state = 'patrol';
      }

      let moveTarget = g.target;
      let moveSpeed = 2.6;
      if (g.state === 'patrol') {
        moveTarget = g.waypoints[g.wpIndex];
        moveSpeed = isNight ? 3.1 : 2.55;
        if (Math.hypot(moveTarget.x - g.position.x, moveTarget.z - g.position.z) < 0.9) {
          g.wpIndex = (g.wpIndex + 1) % g.waypoints.length;
        }
      } else if (g.state === 'investigate') {
        moveSpeed = 3.55;
      } else if (g.state === 'chase') {
        moveSpeed = 5.1;
      } else if (g.state === 'guard_door') {
        moveSpeed = 0;
      }

      if (moveSpeed > 0) {
        const dx = moveTarget.x - g.position.x;
        const dz = moveTarget.z - g.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.35) {
          const nx = dx / dist;
          const nz = dz / dist;
          g.position.x = THREE.MathUtils.clamp(g.position.x + nx * moveSpeed * dt, -81, 81);
          g.position.z = THREE.MathUtils.clamp(g.position.z + nz * moveSpeed * dt, -61, STORE_BOUNDS.doorZ - 1.6);
          g.yaw = Math.atan2(nx, nz);
          g.walkPhase += dt * moveSpeed * 3.8;
        }
      }

      if (g.state === 'chase' && !birdOutside && horizDist < 2.25 && birdPos.y < 3.45) {
        doorRequested = true;
        callbacks.onCatchAndShooBird(g.name);
        this.sendGuardToDoor(g.name);
      }

      g.mesh.position.copy(g.position);
      g.mesh.rotation.y = g.yaw;
      const swing = moveSpeed > 0 ? Math.sin(g.walkPhase) * 0.52 : 0;
      g.leftLeg.rotation.x = swing;
      g.rightLeg.rotation.x = -swing;

      if (g.state === 'chase') {
        g.netArm.rotation.x = -1.6 + Math.sin(g.walkPhase * 1.6) * 0.65;
        (g.statusLight.material as THREE.MeshBasicMaterial).color.setHex(0xff3b30);
      } else if (g.state === 'investigate') {
        g.netArm.rotation.x = -0.95;
        (g.statusLight.material as THREE.MeshBasicMaterial).color.setHex(0xffc107);
      } else if (g.state === 'guard_door') {
        g.netArm.rotation.x = -1.15;
        (g.statusLight.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
      } else {
        g.netArm.rotation.x = -0.35 + swing * 0.3;
        (g.statusLight.material as THREE.MeshBasicMaterial).color.setHex(0x34d399);
      }
    }

    return { doorRequested };
  }
}

function buildShopperMesh(mood: ShopperMood, hasCart: boolean) {
  const root = new THREE.Group();
  const coatPalette: Record<ShopperMood, number[]> = {
    nice: [0x2a9d8f, 0xe9a03b, 0x3b8ea5, 0x52b788],
    neutral: [0x5c677d, 0x7d8597, 0x6c757d, 0x8d7b68],
    mean: [0xb22222, 0x9b2226, 0x801a28, 0xa4243b],
  };
  const cols = coatPalette[mood];
  const shirtColor = cols[Math.floor(Math.random() * cols.length)];
  const skinColor = [0xf2c9a0, 0xd9a074, 0x9e6b47, 0xf5d5b8][Math.floor(Math.random() * 4)];

  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.75 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2f3b4c, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x33261d, roughness: 0.8 });

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.22), pantsMat);
  leftLeg.position.set(-0.14, 0.39, 0);
  leftLeg.castShadow = true;
  root.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.22), pantsMat);
  rightLeg.position.set(0.14, 0.39, 0);
  rightLeg.castShadow = true;
  root.add(rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.32), shirtMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  root.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), skinMat);
  head.position.y = 1.68;
  head.castShadow = true;
  root.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.y = 1.71;
  root.add(hair);

  // Hilarious comic splat blob on head when bombed!
  const splatHat = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xfefce8 })
  );
  splatHat.scale.set(1.2, 0.35, 1.2);
  splatHat.position.y = 1.94;
  splatHat.visible = false;
  root.add(splatHat);

  if (mood !== 'neutral') {
    const badge = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 8),
      new THREE.MeshBasicMaterial({ color: mood === 'nice' ? 0x4ade80 : 0xf87171 })
    );
    badge.position.y = 2.12;
    root.add(badge);
  }

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.36, 1.4, 0);
  const laMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.16), shirtMat);
  laMesh.position.y = -0.26;
  leftArm.add(laMesh);
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, 1.4, 0);
  const raMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.16), shirtMat);
  raMesh.position.y = -0.26;
  rightArm.add(raMesh);
  root.add(rightArm);

  if (hasCart) {
    const cartMat = new THREE.MeshStandardMaterial({ color: 0xb0bac4, metalness: 0.6, roughness: 0.35 });
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.45, 0.88), cartMat);
    basket.position.set(0, 0.82, 0.96);
    root.add(basket);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.06), new THREE.MeshStandardMaterial({ color: 0xd9483b }));
    handle.position.set(0, 1.08, 0.52);
    root.add(handle);
    const g1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.18), new THREE.MeshStandardMaterial({ color: 0xf4b942 }));
    g1.position.set(-0.14, 1.06, 0.95);
    root.add(g1);
    const g2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshStandardMaterial({ color: 0x62a844 }));
    g2.position.set(0.15, 1.05, 1.05);
    root.add(g2);
  }

  return { root, leftArm, rightArm, leftLeg, rightLeg, splatHat };
}

function buildGuardMesh() {
  const root = new THREE.Group();
  const uniformMat = new THREE.MeshStandardMaterial({ color: 0x1e3557, roughness: 0.65 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0xffe042, emissive: 0x3b3104, roughness: 0.5 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xecc299, roughness: 0.65 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x122238, roughness: 0.5 });

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.24), capMat);
  leftLeg.position.set(-0.15, 0.41, 0);
  leftLeg.castShadow = true;
  root.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.24), capMat);
  rightLeg.position.set(0.15, 0.41, 0);
  rightLeg.castShadow = true;
  root.add(rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.78, 0.36), uniformMat);
  torso.position.y = 1.2;
  torso.castShadow = true;
  root.add(torso);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.38), vestMat);
  stripe.position.y = 1.18;
  root.add(stripe);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 10), skinMat);
  head.position.y = 1.78;
  root.add(head);

  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.14, 12), capMat);
  capCrown.position.y = 1.98;
  root.add(capCrown);

  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.24), capMat);
  capBrim.position.set(0, 1.92, 0.18);
  root.add(capBrim);

  const splatHat = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xfefce8 })
  );
  splatHat.scale.set(1.25, 0.38, 1.25);
  splatHat.position.y = 2.08;
  splatHat.visible = false;
  root.add(splatHat);

  const statusLight = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshBasicMaterial({ color: 0x34d399 }));
  statusLight.position.y = 2.28;
  root.add(statusLight);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.64, 0.18), uniformMat);
  leftArm.position.set(-0.4, 1.2, 0.05);
  root.add(leftArm);

  const netArm = new THREE.Group();
  netArm.position.set(0.4, 1.46, 0);
  const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.18), uniformMat);
  armMesh.position.y = -0.26;
  netArm.add(armMesh);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.35, 8), new THREE.MeshStandardMaterial({ color: 0xc99c62, roughness: 0.7 }));
  pole.rotation.x = Math.PI / 2;
  pole.position.set(0, -0.48, 1.05);
  netArm.add(pole);

  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 18), new THREE.MeshStandardMaterial({ color: 0x32a852, roughness: 0.4 }));
  hoop.position.set(0, -0.48, 2.45);
  netArm.add(hoop);

  const netBag = new THREE.Mesh(
    new THREE.ConeGeometry(0.41, 0.78, 12, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x74e89b, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  netBag.rotation.x = Math.PI / 2;
  netBag.position.set(0, -0.48, 2.82);
  netArm.add(netBag);

  root.add(netArm);

  return { root, netArm, leftLeg, rightLeg, statusLight, splatHat };
}
