import * as THREE from 'three';
import { BirdSpeciesConfig, GuardState, ItemKind, NestSiteData, ShopperMood } from './types';
import { NEST_TIERS } from './types';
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
  hasCart: boolean;
  cartSnackAvailable: boolean;
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  waypoints: THREE.Vector3[];
  wpIndex: number;
  pauseTimer: number;
  reactCooldown: number;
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
  position: THREE.Vector3;
  yaw: number;
  target: THREE.Vector3;
  waypoints: THREE.Vector3[];
  wpIndex: number;
  stateTimer: number;
  whistleCooldown: number;
  walkPhase: number;
}

export interface NpcEventCallbacks {
  onSpeech: (speaker: string, text: string, tone: 'nice' | 'mean' | 'guard' | 'system') => void;
  onSpawnFood: (kind: ItemKind, x: number, y: number, z: number) => void;
  onRaiseAlert: (amount: number) => void;
  onHurtBird: (damage: number, knockback: THREE.Vector3) => void;
  onCatchAndShooBird: (guardName: string) => void;
  onFriendlyChime: () => void;
  onWhistle: () => void;
}

// Clear aisle corridors & open walkways inside Mega Mart (avoids shelving AABBs cleanly)
const SHOPPER_ROUTES: Array<Array<[number, number]>> = [
  // Produce -> Bakery -> Deli -> Cross walkway
  [
    [-16.5, 11],
    [-16.5, -4],
    [-16.5, -18],
    [-25, -18],
    [-16.5, -18],
    [-16.5, 11],
  ],
  // Aisle 1-2 corridor loop
  [
    [-7.5, 11.5],
    [-7.5, -20],
    [1.5, -20],
    [1.5, 11.5],
  ],
  // Aisle 2-3 corridor loop
  [
    [1.5, 11.5],
    [1.5, -20],
    [10.5, -20],
    [10.5, 11.5],
  ],
  // Aisle 4 & Frozen walkway loop
  [
    [19.5, 12],
    [19.5, -15],
    [31, -15],
    [31, 12],
  ],
  // Entrance -> Checkouts -> Cross-aisle -> Back outside (keeps sliding doors active!)
  [
    [0, 32],
    [0, 21],
    [-10, 12],
    [-16.5, -4],
    [19.5, -4],
    [10, 12],
    [0, 21],
    [0, 32],
  ],
  // Second Entrance shopper loop
  [
    [-2, 34],
    [0, 21],
    [10.5, 11.5],
    [10.5, -4],
    [-7.5, -4],
    [-7.5, 11.5],
    [0, 21],
    [3, 34],
  ],
];

const GUARD_ROUTES: Array<Array<[number, number]>> = [
  // Guard 1: Front Checkouts, Entrance & Produce
  [
    [0, 20],
    [-16.5, 12],
    [-16.5, -4],
    [-7.5, -4],
    [-7.5, 12],
    [0, 20],
  ],
  // Guard 2: Bakery, Deli & Center Aisles
  [
    [-16.5, -18],
    [1.5, -20],
    [1.5, -4],
    [10.5, -4],
    [10.5, -20],
    [-16.5, -18],
  ],
  // Guard 3: East Aisles, Frozen & Floral
  [
    [19.5, 12],
    [19.5, -4],
    [19.5, -15],
    [31, -15],
    [31, 12],
    [10.5, 12],
  ],
];

const NICE_BARKS = [
  'Aww, look at the little bird! Here, have a bite!',
  'Stay warm in here, little buddy!',
  'Who’s a cute little grocery bird? Catch!',
  'It’s freezing outside—have some crumbs, sweetie!',
  'Don’t tell security I fed you, haha!',
];

const MEAN_BARKS = [
  'SHOO! Get out of here, you flying pest!',
  'SECURITY!! There’s a bird in the store!',
  'Hey! Keep your feathers away from my groceries!',
  'Gross! Somebody get a net over here!',
  'Shoo! Back out into the snow with you!',
];

const GUARD_CHASE_BARKS = [
  'Code Feather! I’ve got a visual on the bird!',
  'Hold it right there, feathered trespasser!',
  'Net deployed—back outside you go!',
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
      'nice',
      'nice',
      'nice',
      'nice',
      'nice',
      'nice',
      'neutral',
      'neutral',
      'neutral',
      'neutral',
      'neutral',
      'mean',
      'mean',
      'mean',
      'mean',
      'mean',
    ];

    const niceNames = ['Clara', 'Grandpa Lou', 'Maya', 'Sam', 'Elena', 'Toby'];
    const meanNames = ['Grumpy Greg', 'Karen', 'Mr. Crump', 'Brenda', 'Victor'];
    let niceIdx = 0;
    let meanIdx = 0;

    moods.forEach((mood, i) => {
      const routeRaw = SHOPPER_ROUTES[i % SHOPPER_ROUTES.length];
      const waypoints = routeRaw.map(([x, z]) => new THREE.Vector3(x + (Math.random() - 0.5) * 1.1, 0, z));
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
        hasCart,
        cartSnackAvailable: hasCart,
        position: startPos,
        yaw: 0,
        speed: 1.7 + (i % 4) * 0.25,
        waypoints,
        wpIndex: (startIdx + 1) % waypoints.length,
        pauseTimer: Math.random() * 2,
        reactCooldown: 0,
        walkPhase: Math.random() * 6,
        waveTimer: 0,
      });
    });

    // Spawn 3 Security Guards
    const guardNames = ['Officer Paul', 'Chief Ramirez', 'Guard Higgins'];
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
        position: startPos,
        yaw: 0,
        target: waypoints[1].clone(),
        waypoints,
        wpIndex: 1,
        stateTimer: 0,
        whistleCooldown: 0,
        walkPhase: idx * 2,
      });
    });
  }

  public handleBirdChirp(
    birdPos: THREE.Vector3,
    species: BirdSpeciesConfig,
    callbacks: NpcEventCallbacks
  ): void {
    // 1. Charm nearby Nice shoppers to toss tasty treats!
    let charmedAny = false;
    for (const s of this.shoppers) {
      const dist = s.position.distanceTo(birdPos);
      if (s.mood === 'nice' && dist < 8.5 * species.charmBonus && s.reactCooldown <= 0) {
        s.reactCooldown = 14;
        s.waveTimer = 2.4;
        s.pauseTimer = 2.6;
        const dropPool: ItemKind[] =
          species.id === 'pigeon'
            ? ['croissant', 'pretzel', 'berries', 'crumbs']
            : ['crumbs', 'berries', 'pretzel', 'seeds'];
        const chosen = dropPool[Math.floor(Math.random() * dropPool.length)];
        const tossDir = new THREE.Vector3().subVectors(birdPos, s.position).setY(0).normalize();
        const dropX = s.position.x + tossDir.x * 1.4;
        const dropZ = s.position.z + tossDir.z * 1.4;
        callbacks.onSpawnFood(chosen, dropX, 0.12, dropZ);
        callbacks.onFriendlyChime();
        callbacks.onSpeech(
          s.name,
          NICE_BARKS[Math.floor(Math.random() * NICE_BARKS.length)],
          'nice'
        );
        charmedAny = true;
        break;
      } else if (s.mood === 'mean' && dist < 7.5 && s.reactCooldown <= 0) {
        s.reactCooldown = 10;
        s.waveTimer = 2.2;
        callbacks.onSpeech(s.name, 'Quiet, you noisy menace! SECURITY!', 'mean');
        callbacks.onRaiseAlert(18);
        this.alertNearestGuard(birdPos);
      }
    }

    // 2. Crow/Seagull loud call lures guards to investigate that spot!
    if (!charmedAny && species.cawDistractRadius >= 15) {
      let lured = false;
      for (const g of this.guards) {
        if (g.state === 'patrol' && g.position.distanceTo(birdPos) < species.cawDistractRadius) {
          g.state = 'investigate';
          g.target.set(birdPos.x, 0, Math.min(STORE_BOUNDS.doorZ - 2, birdPos.z));
          g.stateTimer = 8;
          lured = true;
        }
      }
      if (lured) {
        callbacks.onSpeech('Security Radio', 'Did you hear a bird squawk over there? Checking it out...', 'guard');
      }
    }
  }

  public trySnatchFromCart(
    birdPos: THREE.Vector3,
    callbacks: NpcEventCallbacks
  ): ItemKind | null {
    for (const s of this.shoppers) {
      if (!s.hasCart || !s.cartSnackAvailable) continue;
      const cartPos = s.position
        .clone()
        .add(new THREE.Vector3(Math.sin(s.yaw) * 1.05, 0.9, Math.cos(s.yaw) * 1.05));
      if (cartPos.distanceTo(birdPos) < 2.3) {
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
      if (cartPos.distanceTo(birdPos) < 2.4) return s;
    }
    return null;
  }

  public alertNearestGuard(targetPos: THREE.Vector3): void {
    let best: GuardNPC | null = null;
    let bestDist = Infinity;
    for (const g of this.guards) {
      const d = g.position.distanceTo(targetPos);
      if (d < bestDist) {
        bestDist = d;
        best = g;
      }
    }
    if (best && best.state !== 'guard_door') {
      best.state = 'investigate';
      best.target.set(
        THREE.MathUtils.clamp(targetPos.x, -34, 34),
        0,
        THREE.MathUtils.clamp(targetPos.z, -27, 21)
      );
      best.stateTimer = 9;
    }
  }

  public sendGuardToDoor(guardName: string): void {
    const g = this.guards.find((x) => x.name === guardName) || this.guards[0];
    if (!g) return;
    g.state = 'guard_door';
    g.position.set(0, 0, 21.8);
    g.yaw = 0;
    g.target.set(0, 0, 21.8);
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

    // 1. Update Shoppers
    for (const s of this.shoppers) {
      s.reactCooldown = Math.max(0, s.reactCooldown - dt);
      s.waveTimer = Math.max(0, s.waveTimer - dt);

      // Keep night shoppers fewer / calmer near home
      const activeSpeed = isNight ? s.speed * 0.65 : s.speed;

      // Request sliding doors open whenever shopper approaches Z=24
      if (Math.abs(s.position.x) < 4.5 && s.position.z > 19.5 && s.position.z < 28.5) {
        doorRequested = true;
      }

      if (s.pauseTimer > 0) {
        s.pauseTimer -= dt;
      } else {
        const wp = s.waypoints[s.wpIndex];
        const dx = wp.x - s.position.x;
        const dz = wp.z - s.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.7) {
          s.wpIndex = (s.wpIndex + 1) % s.waypoints.length;
          s.pauseTimer = 0.6 + Math.random() * 1.4;
          // Replenish cart snack periodically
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

      // Bird proximity interaction
      const horizDist = Math.hypot(birdPos.x - s.position.x, birdPos.z - s.position.z);
      const birdLow = birdPos.y < 3.1;

      if (birdLow && horizDist < 4.4 && s.reactCooldown <= 0) {
        if (s.mood === 'nice') {
          // Nice shoppers spontaneously smile and toss crumbs when bird lands close!
          if (horizDist < 3.4) {
            s.reactCooldown = 18;
            s.waveTimer = 2.2;
            s.pauseTimer = 2.2;
            const kind: ItemKind = Math.random() < 0.35 ? 'berries' : 'crumbs';
            const dir = new THREE.Vector3(birdPos.x - s.position.x, 0, birdPos.z - s.position.z).normalize();
            callbacks.onSpawnFood(kind, s.position.x + dir.x * 1.2, 0.12, s.position.z + dir.z * 1.2);
            callbacks.onFriendlyChime();
            callbacks.onSpeech(s.name, NICE_BARKS[Math.floor(Math.random() * NICE_BARKS.length)], 'nice');
          }
        } else if (s.mood === 'mean') {
          // Mean shoppers yell, call security, and swat if you get right in their face!
          s.reactCooldown = 6.5;
          s.waveTimer = 2.0;
          callbacks.onSpeech(s.name, MEAN_BARKS[Math.floor(Math.random() * MEAN_BARKS.length)], 'mean');
          callbacks.onRaiseAlert(20);
          this.alertNearestGuard(birdPos);
          if (horizDist < 2.25 && birdPos.y < 2.4) {
            const kb = new THREE.Vector3(birdPos.x - s.position.x, 1.4, birdPos.z - s.position.z).normalize().multiplyScalar(6.5);
            callbacks.onHurtBird(14, kb);
          }
        }
      }

      // Animate shopper limbs
      s.mesh.position.copy(s.position);
      s.mesh.rotation.y = s.yaw;
      const swing = s.pauseTimer > 0 ? 0 : Math.sin(s.walkPhase) * 0.45;
      s.leftLeg.rotation.x = swing;
      s.rightLeg.rotation.x = -swing;
      if (s.waveTimer > 0) {
        const wave = -2.4 + Math.sin(s.waveTimer * 16) * 0.55;
        s.rightArm.rotation.x = wave;
        if (s.mood === 'mean') s.leftArm.rotation.x = wave;
      } else if (s.hasCart) {
        s.leftArm.rotation.x = -0.75;
        s.rightArm.rotation.x = -0.75;
      } else {
        s.leftArm.rotation.x = -swing * 0.7;
        s.rightArm.rotation.x = swing * 0.7;
      }
    }

    // 2. Update Security Guards
    const nestConceal = restingNest ? NEST_TIERS[restingNest.tier].concealment : 0;
    const birdOutside = birdPos.z > STORE_BOUNDS.doorZ + 0.2;

    for (const g of this.guards) {
      g.whistleCooldown = Math.max(0, g.whistleCooldown - dt);
      g.stateTimer = Math.max(0, g.stateTimer - dt);

      const dxBird = birdPos.x - g.position.x;
      const dzBird = birdPos.z - g.position.z;
      const horizDist = Math.hypot(dxBird, dzBird);

      // Compute detection range based on altitude, stealth, nest concealment, and store alert
      const altitudePenalty = birdPos.y > 6.2 ? 0.35 : birdPos.y > 3.9 ? 0.62 : 1.0;
      const baseDetect = (13.5 + alertLevel * 0.08) * (1 / species.stealthRating) * altitudePenalty * (1 - nestConceal * 0.85);
      const canSeeBird = !birdOutside && horizDist < baseDetect && birdPos.y < 7.8;

      if (g.state === 'guard_door') {
        // Stand watch by the sliding doors after shooing the bird out
        g.yaw = 0;
        if (g.stateTimer <= 0) {
          g.state = 'patrol';
        }
      } else if (canSeeBird && (birdPos.y < 4.5 || alertLevel > 35)) {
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
          THREE.MathUtils.clamp(birdPos.x, -35, 35),
          0,
          THREE.MathUtils.clamp(birdPos.z, -27, 22)
        );
        g.stateTimer = 5.5;
        callbacks.onRaiseAlert(dt * 12);
      } else if (g.state === 'chase' && (g.stateTimer <= 0 || birdOutside || birdPos.y > 7.4)) {
        g.state = 'investigate';
        g.stateTimer = 4.0;
      } else if (g.state === 'investigate' && g.stateTimer <= 0) {
        g.state = 'patrol';
      }

      // Movement by state
      let moveTarget = g.target;
      let moveSpeed = 2.45;
      if (g.state === 'patrol') {
        moveTarget = g.waypoints[g.wpIndex];
        moveSpeed = isNight ? 2.8 : 2.35;
        if (Math.hypot(moveTarget.x - g.position.x, moveTarget.z - g.position.z) < 0.8) {
          g.wpIndex = (g.wpIndex + 1) % g.waypoints.length;
        }
      } else if (g.state === 'investigate') {
        moveSpeed = 3.25;
      } else if (g.state === 'chase') {
        moveSpeed = 4.85;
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
          g.position.x = THREE.MathUtils.clamp(g.position.x + nx * moveSpeed * dt, -36, 36);
          g.position.z = THREE.MathUtils.clamp(g.position.z + nz * moveSpeed * dt, -28, 22.4);
          g.yaw = Math.atan2(nx, nz);
          g.walkPhase += dt * moveSpeed * 3.8;
        }
      }

      // Net Catch Check -> Shoo Bird Outside Into The Cold World!
      if (g.state === 'chase' && !birdOutside && horizDist < 2.25 && birdPos.y < 3.35) {
        doorRequested = true;
        callbacks.onCatchAndShooBird(g.name);
        this.sendGuardToDoor(g.name);
      }

      // Animate guard + waving butterfly net + alert badge light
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

  // Legs
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.22), pantsMat);
  leftLeg.position.set(-0.14, 0.39, 0);
  leftLeg.castShadow = true;
  root.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.78, 0.22), pantsMat);
  rightLeg.position.set(0.14, 0.39, 0);
  rightLeg.castShadow = true;
  root.add(rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.32), shirtMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  root.add(torso);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), skinMat);
  head.position.y = 1.68;
  head.castShadow = true;
  root.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.y = 1.71;
  root.add(hair);

  // Mood indicator floating dot above head (soft green for nice, red for grumpy mean!)
  if (mood !== 'neutral') {
    const badge = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 8),
      new THREE.MeshBasicMaterial({ color: mood === 'nice' ? 0x4ade80 : 0xf87171 })
    );
    badge.position.y = 2.08;
    root.add(badge);
  }

  // Arms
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

  // Shopping Cart in front!
  if (hasCart) {
    const cartMat = new THREE.MeshStandardMaterial({ color: 0xb0bac4, metalness: 0.6, roughness: 0.35 });
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.45, 0.88), cartMat);
    basket.position.set(0, 0.82, 0.96);
    root.add(basket);
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.06, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xd9483b })
    );
    handle.position.set(0, 1.08, 0.52);
    root.add(handle);
    // Colorful groceries inside cart
    const g1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.18), new THREE.MeshStandardMaterial({ color: 0xf4b942 }));
    g1.position.set(-0.14, 1.06, 0.95);
    root.add(g1);
    const g2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshStandardMaterial({ color: 0x62a844 }));
    g2.position.set(0.15, 1.05, 1.05);
    root.add(g2);
  }

  return { root, leftArm, rightArm, leftLeg, rightLeg };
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

  // Broad torso + high-vis security stripe
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.78, 0.36), uniformMat);
  torso.position.y = 1.2;
  torso.castShadow = true;
  root.add(torso);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.38), vestMat);
  stripe.position.y = 1.18;
  root.add(stripe);

  // Head & peaked security cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 10), skinMat);
  head.position.y = 1.78;
  root.add(head);

  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.14, 12), capMat);
  capCrown.position.y = 1.98;
  root.add(capCrown);

  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.24), capMat);
  capBrim.position.set(0, 1.92, 0.18);
  root.add(capBrim);

  const statusLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x34d399 })
  );
  statusLight.position.y = 2.22;
  root.add(statusLight);

  // Left arm (holding flashlight)
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.64, 0.18), uniformMat);
  leftArm.position.set(-0.4, 1.2, 0.05);
  root.add(leftArm);

  // Right arm holding the iconic long-handled Bird-Catcher Net!
  const netArm = new THREE.Group();
  netArm.position.set(0.4, 1.46, 0);
  const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.18), uniformMat);
  armMesh.position.y = -0.26;
  netArm.add(armMesh);

  // Long wooden/aluminum pole extending forward
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 2.35, 8),
    new THREE.MeshStandardMaterial({ color: 0xc99c62, roughness: 0.7 })
  );
  pole.rotation.x = Math.PI / 2;
  pole.position.set(0, -0.48, 1.05);
  netArm.add(pole);

  // Net hoop & green mesh bag!
  const hoop = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.035, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0x32a852, roughness: 0.4 })
  );
  hoop.position.set(0, -0.48, 2.45);
  netArm.add(hoop);

  const netBag = new THREE.Mesh(
    new THREE.ConeGeometry(0.41, 0.78, 12, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x74e89b,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      wireframe: false,
    })
  );
  netBag.rotation.x = Math.PI / 2;
  netBag.position.set(0, -0.48, 2.82);
  netArm.add(netBag);

  root.add(netArm);

  return { root, netArm, leftLeg, rightLeg, statusLight };
}
