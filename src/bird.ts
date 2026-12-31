import * as THREE from 'three';
import { AABB, BirdSpeciesConfig, ITEM_SPECS, ItemKind } from './types';
import { STORE_BOUNDS, StoreWorld } from './world';

export type FlightMode = 'perched' | 'ground' | 'flying' | 'gliding' | 'diving';

export interface BirdInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  flap: boolean;
  dive: boolean;
  cameraYaw: number;
  cameraPitch: number;
}

export class BirdController {
  public readonly root = new THREE.Group();
  public readonly position = new THREE.Vector3(-24, 6.65, -14);
  public readonly velocity = new THREE.Vector3();
  public yaw = 0;
  public pitch = 0;
  public roll = 0;
  public mode: FlightMode = 'perched';
  public perchedLabel = 'Bakery Sign';
  public species: BirdSpeciesConfig;

  private bodyGroup = new THREE.Group();
  private leftWing = new THREE.Group();
  private rightWing = new THREE.Group();
  private tailGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private legsGroup = new THREE.Group();
  private beakItemSlot = new THREE.Group();

  private wingPhase = 0;
  private flapCooldown = 0;
  private hopPhase = 0;
  private chirpAnim = 0;
  private currentBeakKind: ItemKind | null = null;
  private readonly radius = 0.32;

  constructor(species: BirdSpeciesConfig) {
    this.species = species;
    this.buildBirdMesh(species);
    this.root.position.copy(this.position);
  }

  public setSpecies(species: BirdSpeciesConfig): void {
    this.species = species;
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    this.bodyGroup = new THREE.Group();
    this.leftWing = new THREE.Group();
    this.rightWing = new THREE.Group();
    this.tailGroup = new THREE.Group();
    this.headGroup = new THREE.Group();
    this.legsGroup = new THREE.Group();
    this.beakItemSlot = new THREE.Group();
    this.currentBeakKind = null;
    this.buildBirdMesh(species);
  }

  private buildBirdMesh(sp: BirdSpeciesConfig): void {
    const c = sp.colors;
    const bodyMat = new THREE.MeshStandardMaterial({ color: c.body, roughness: 0.72 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: c.belly, roughness: 0.78 });
    const wingMat = new THREE.MeshStandardMaterial({ color: c.wing, roughness: 0.68 });
    const tipMat = new THREE.MeshStandardMaterial({ color: c.wingTip, roughness: 0.65 });
    const headMat = new THREE.MeshStandardMaterial({ color: c.head, roughness: 0.7 });
    const beakMat = new THREE.MeshStandardMaterial({ color: c.beak, roughness: 0.4 });
    const legMat = new THREE.MeshStandardMaterial({ color: c.legs, roughness: 0.6 });
    const accentMat = new THREE.MeshStandardMaterial({ color: c.accent, roughness: 0.55 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.1, metalness: 0.2 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // Torso (plump rounded bird body facing +Z in local space; we rotate model to match forward)
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), bodyMat);
    torso.scale.set(0.92, 0.88, 1.38);
    torso.castShadow = true;
    this.bodyGroup.add(torso);

    // Plump belly patch
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), bellyMat);
    belly.scale.set(0.86, 0.78, 1.15);
    belly.position.set(0, -0.05, 0.06);
    this.bodyGroup.add(belly);

    // Neck accent band (iridescent pigeon ring / sparrow bib / seagull mantle)
    const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.042, 8, 14), accentMat);
    neckRing.rotation.x = Math.PI / 2 - 0.35;
    neckRing.position.set(0, 0.11, 0.21);
    this.bodyGroup.add(neckRing);

    // Head
    this.headGroup.position.set(0, 0.19, 0.26);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), headMat);
    head.scale.set(0.95, 0.95, 1.05);
    head.castShadow = true;
    this.headGroup.add(head);

    // Eyes
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
      eye.position.set(side * 0.11, 0.035, 0.085);
      this.headGroup.add(eye);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), glintMat);
      glint.position.set(side * 0.125, 0.047, 0.105);
      this.headGroup.add(glint);
    }

    // Beak (upper + lower cone)
    const beakLen = sp.id === 'crow' || sp.id === 'seagull' ? 0.2 : 0.14;
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.048, beakLen, 8), beakMat);
    beak.rotation.x = Math.PI / 2 + 0.08;
    beak.position.set(0, -0.01, 0.14 + beakLen * 0.4);
    this.headGroup.add(beak);

    // Beak item attachment slot
    this.beakItemSlot.position.set(0, -0.02, 0.17 + beakLen * 0.72);
    this.headGroup.add(this.beakItemSlot);
    this.bodyGroup.add(this.headGroup);

    // Articulated Wings
    const makeWing = (side: -1 | 1, target: THREE.Group) => {
      target.position.set(side * 0.17, 0.06, 0.03);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.26), wingMat);
      inner.position.set(side * 0.18, 0, -0.02);
      inner.castShadow = true;
      target.add(inner);

      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.2), tipMat);
      outer.position.set(side * 0.46, 0, -0.05);
      outer.rotation.y = -side * 0.16;
      outer.castShadow = true;
      target.add(outer);

      // Feather tips
      for (let f = 0; f < 3; f++) {
        const feather = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.055), tipMat);
        feather.position.set(side * (0.6 + f * 0.025), 0, -0.01 - f * 0.065);
        feather.rotation.y = -side * (0.1 + f * 0.12);
        target.add(feather);
      }
      this.bodyGroup.add(target);
    };
    makeWing(-1, this.leftWing);
    makeWing(1, this.rightWing);

    // Fanning Tail
    this.tailGroup.position.set(0, 0.02, -0.28);
    for (let t = -1; t <= 1; t++) {
      const tailFeather = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.025, 0.34), t === 0 ? wingMat : tipMat);
      tailFeather.position.set(t * 0.065, 0, -0.14);
      tailFeather.rotation.y = -t * 0.18;
      this.tailGroup.add(tailFeather);
    }
    this.bodyGroup.add(this.tailGroup);

    // Legs & tiny feet
    this.legsGroup.position.set(0, -0.18, 0.02);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 6), legMat);
      leg.position.set(side * 0.075, -0.05, 0);
      this.legsGroup.add(leg);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.02, 0.1), legMat);
      foot.position.set(side * 0.075, -0.14, 0.03);
      this.legsGroup.add(foot);
    }
    this.bodyGroup.add(this.legsGroup);

    this.bodyGroup.scale.setScalar(sp.scale);
    this.bodyGroup.position.y = 0.28 * sp.scale;
    this.root.add(this.bodyGroup);
  }

  public setCarriedVisual(kind: ItemKind | null): void {
    if (this.currentBeakKind === kind) return;
    this.currentBeakKind = kind;
    while (this.beakItemSlot.children.length > 0) {
      this.beakItemSlot.remove(this.beakItemSlot.children[0]);
    }
    if (!kind) return;
    const spec = ITEM_SPECS[kind];
    const mat = new THREE.MeshStandardMaterial({
      color: spec.color,
      roughness: spec.category === 'shiny' ? 0.15 : 0.65,
      metalness: spec.category === 'shiny' ? 0.85 : 0.05,
    });
    let mesh: THREE.Mesh;
    if (kind === 'croissant' || kind === 'baguette') {
      mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.12, 4, 8), mat);
      mesh.rotation.z = Math.PI / 2;
    } else if (kind === 'twig' || kind === 'twine') {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 6), mat);
      mesh.rotation.z = Math.PI / 2;
    } else if (kind === 'coin' || kind === 'foil_star') {
      mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), mat);
    } else {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.09), mat);
    }
    this.beakItemSlot.add(mesh);
  }

  public triggerChirpAnim(): void {
    this.chirpAnim = 0.28;
  }

  public reset(pos: THREE.Vector3, yaw = 0): void {
    this.position.copy(pos);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = 0;
    this.roll = 0;
    this.mode = pos.y > 0.4 ? 'perched' : 'ground';
    this.root.position.copy(this.position);
  }

  public update(
    dt: number,
    input: BirdInput,
    world: StoreWorld,
    stamina: number,
    maxStamina: number,
    onFlap: () => void
  ): { staminaDelta: number; flapped: boolean } {
    this.flapCooldown = Math.max(0, this.flapCooldown - dt);
    this.chirpAnim = Math.max(0, this.chirpAnim - dt);

    let staminaDelta = 0;
    let flapped = false;

    const sp = this.species;
    const forwardVec = new THREE.Vector3(Math.sin(input.cameraYaw), 0, Math.cos(input.cameraYaw));
    const rightVec = new THREE.Vector3(Math.cos(input.cameraYaw), 0, -Math.sin(input.cameraYaw));

    const moveDir = new THREE.Vector3();
    if (input.forward) moveDir.add(forwardVec);
    if (input.backward) moveDir.sub(forwardVec);
    if (input.right) moveDir.sub(rightVec);
    if (input.left) moveDir.add(rightVec);
    if (moveDir.lengthSq() > 0) moveDir.normalize();

    const isGrounded = this.mode === 'ground' || this.mode === 'perched';

    if (isGrounded) {
      // Fast stamina recovery while resting on ground or perch
      staminaDelta += (this.mode === 'perched' ? 28 : 22) * dt;

      // Take off with Space!
      if (input.flap && stamina > 5) {
        this.mode = 'flying';
        this.velocity.y = sp.flapImpulse * 0.95;
        this.velocity.addScaledVector(forwardVec, 3.8);
        this.flapCooldown = 0.22;
        this.wingPhase = 0;
        staminaDelta -= sp.staminaDrain * 0.65;
        flapped = true;
        onFlap();
      } else {
        // Hop / waddle around
        const walkSpeed = 3.5;
        this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, moveDir.x * walkSpeed, Math.min(1, dt * 12));
        this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, moveDir.z * walkSpeed, Math.min(1, dt * 12));
        this.velocity.y = -2.2; // gentle stick to surface

        if (moveDir.lengthSq() > 0.01) {
          const targetYaw = Math.atan2(moveDir.x, moveDir.z);
          this.yaw = lerpAngle(this.yaw, targetYaw, dt * 10);
          this.hopPhase += dt * 15;
        } else {
          this.hopPhase = 0;
        }
        this.pitch = THREE.MathUtils.lerp(this.pitch, 0, dt * 10);
        this.roll = THREE.MathUtils.lerp(this.roll, 0, dt * 10);
      }
    } else {
      // AIRBORNE: Flying, Gliding, or Diving
      // Smoothly steer heading toward movement input or camera yaw
      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      let desiredDir = forwardVec.clone();
      if (moveDir.lengthSq() > 0.01) {
        desiredDir.copy(moveDir);
      }
      const targetYaw = Math.atan2(desiredDir.x, desiredDir.z);
      this.yaw = lerpAngle(this.yaw, targetYaw, dt * (sp.turnRate * 1.65));

      const heading = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));

      // Flap lift burst
      if (input.flap && this.flapCooldown <= 0 && stamina > 3) {
        this.velocity.y = Math.min(sp.flapImpulse * 1.15, Math.max(this.velocity.y + sp.flapImpulse * 0.72, sp.flapImpulse * 0.78));
        this.velocity.addScaledVector(heading, 2.6);
        this.flapCooldown = 0.23;
        this.mode = 'flying';
        staminaDelta -= sp.staminaDrain * 0.62;
        flapped = true;
        onFlap();
      } else if (input.dive) {
        this.mode = 'diving';
        this.velocity.y -= 13.5 * dt;
        this.velocity.addScaledVector(heading, 14.5 * dt);
        staminaDelta += 5.5 * dt;
      } else {
        this.mode = this.flapCooldown > 0.04 ? 'flying' : 'gliding';
      }

      // Forward air propulsion & banking
      const targetAirSpeed = input.dive
        ? sp.maxSpeed * 1.32
        : input.forward
          ? sp.maxSpeed
          : input.backward
            ? 2.2
            : Math.max(4.6, sp.maxSpeed * 0.56);

      const newHorizSpeed = THREE.MathUtils.lerp(horizSpeed, targetAirSpeed, dt * (input.backward ? 4.8 : 2.8));
      this.velocity.x = heading.x * newHorizSpeed;
      this.velocity.z = heading.z * newHorizSpeed;

      // Gentle pitch influence from camera when flying forward (helps climb or swoop cleanly!)
      if (input.forward && !input.dive && stamina > 4) {
        const pitchLift = THREE.MathUtils.clamp(input.cameraPitch, -0.55, 0.45) * 4.5;
        this.velocity.y += pitchLift * dt;
      }

      // Gravity vs glide aerodynamic lift
      if (this.mode === 'gliding') {
        const glideSink = -1.65 * (1.25 - sp.glideLift);
        this.velocity.y = THREE.MathUtils.lerp(this.velocity.y, glideSink, dt * 3.4);
        staminaDelta += 4.5 * dt; // Gliding gently recovers stamina!
      } else if (this.mode === 'flying') {
        this.velocity.y -= 9.2 * dt;
      }

      // Clamp vertical speed
      this.velocity.y = THREE.MathUtils.clamp(this.velocity.y, -14, 9.5);

      // Visual pitch & roll banking
      const targetPitch = THREE.MathUtils.clamp(-this.velocity.y * 0.08, -0.65, 0.65);
      const yawDiff = wrapAngle(targetYaw - this.yaw);
      const targetRoll = THREE.MathUtils.clamp(-yawDiff * 1.6, -0.78, 0.78);
      this.pitch = THREE.MathUtils.lerp(this.pitch, targetPitch, dt * 8);
      this.roll = THREE.MathUtils.lerp(this.roll, targetRoll, dt * 8);
    }

    // Integrate position & resolve collisions with store architecture
    const prevPos = this.position.clone();
    this.position.addScaledVector(this.velocity, dt);

    // Ceiling clamp inside store (and sky ceiling outside)
    const maxY = this.position.z < STORE_BOUNDS.doorZ ? STORE_BOUNDS.ceilingY - 0.5 : 15.5;
    if (this.position.y > maxY) {
      this.position.y = maxY;
      if (this.velocity.y > 0) this.velocity.y = 0;
    }

    // Sliding Door Plane Check (Z = 24)
    const crossedDoor =
      (prevPos.z <= STORE_BOUNDS.doorZ - 0.35 && this.position.z > STORE_BOUNDS.doorZ - 0.35) ||
      (prevPos.z >= STORE_BOUNDS.doorZ + 0.35 && this.position.z < STORE_BOUNDS.doorZ + 0.35);
    if (crossedDoor && Math.abs(this.position.x) < 3.25 && this.position.y < 3.8) {
      if (!world.isDoorPassable(this.position.x, this.position.y)) {
        this.position.z = prevPos.z;
        this.velocity.z *= -0.25;
      }
    }

    // Floor check
    let landedOnSurface = false;
    let landedLabel = 'Store Floor';
    let landedIsPerch = false;

    if (this.position.y <= 0.02) {
      this.position.y = 0.02;
      if (this.velocity.y <= 0) {
        this.velocity.y = 0;
        landedOnSurface = true;
        landedIsPerch = false;
        landedLabel = this.position.z > STORE_BOUNDS.doorZ ? 'Snowy Lot' : 'Store Floor';
      }
    }

    // Resolve against all AABB colliders
    for (const box of world.colliders) {
      const hit = this.resolveBoxCollision(prevPos, box);
      if (hit === 'top') {
        landedOnSurface = true;
        landedIsPerch = Boolean(box.perchable);
        landedLabel = box.label || 'Ledge';
      }
    }

    // Transition between air & ground/perch
    if (landedOnSurface) {
      this.mode = landedIsPerch ? 'perched' : 'ground';
      this.perchedLabel = landedLabel;
    } else if (isGrounded) {
      // Stepped off a shelf/rafter into air!
      this.mode = 'gliding';
      this.velocity.y = Math.max(this.velocity.y, -0.5);
    }

    // Keep within overall world X bounds
    this.position.x = THREE.MathUtils.clamp(this.position.x, -43.5, 43.5);
    this.position.z = THREE.MathUtils.clamp(this.position.z, -29.6, STORE_BOUNDS.outsideMaxZ - 1);

    // Update 3D transform & articulated animations
    this.animateBird(dt, maxStamina);
    this.root.position.copy(this.position);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.y = this.yaw;
    this.root.rotation.x = this.pitch;
    this.root.rotation.z = this.roll;

    return { staminaDelta, flapped };
  }

  private resolveBoxCollision(prevPos: THREE.Vector3, box: AABB): 'none' | 'top' | 'side' {
    const r = this.radius;
    const h = 0.45 * this.species.scale;
    const overlapsX = this.position.x + r > box.minX && this.position.x - r < box.maxX;
    const overlapsZ = this.position.z + r > box.minZ && this.position.z - r < box.maxZ;
    const overlapsY = this.position.y + h > box.minY && this.position.y < box.maxY;

    if (!overlapsX || !overlapsZ || !overlapsY) return 'none';

    // Landing on top of a shelf / rafter / sign
    if (prevPos.y >= box.maxY - 0.14 && this.velocity.y <= 0.6) {
      this.position.y = box.maxY;
      this.velocity.y = 0;
      return 'top';
    }
    // Hitting underside
    if (prevPos.y + h <= box.minY + 0.12 && this.velocity.y > 0) {
      this.position.y = box.minY - h;
      this.velocity.y = Math.min(0, this.velocity.y * -0.2);
      return 'side';
    }

    // Horizontal push-out along smallest penetration axis
    const pushLeft = this.position.x + r - box.minX;
    const pushRight = box.maxX - (this.position.x - r);
    const pushFront = this.position.z + r - box.minZ;
    const pushBack = box.maxZ - (this.position.z - r);
    const minPush = Math.min(pushLeft, pushRight, pushFront, pushBack);

    if (minPush === pushLeft) {
      this.position.x = box.minX - r;
      if (this.velocity.x > 0) this.velocity.x = 0;
    } else if (minPush === pushRight) {
      this.position.x = box.maxX + r;
      if (this.velocity.x < 0) this.velocity.x = 0;
    } else if (minPush === pushFront) {
      this.position.z = box.minZ - r;
      if (this.velocity.z > 0) this.velocity.z = 0;
    } else {
      this.position.z = box.maxZ + r;
      if (this.velocity.z < 0) this.velocity.z = 0;
    }
    return 'side';
  }

  private animateBird(dt: number, _maxStamina: number): void {
    const isGrounded = this.mode === 'ground' || this.mode === 'perched';

    if (isGrounded) {
      // Fold wings neatly against body
      this.leftWing.rotation.z = THREE.MathUtils.lerp(this.leftWing.rotation.z, 1.32, dt * 12);
      this.rightWing.rotation.z = THREE.MathUtils.lerp(this.rightWing.rotation.z, -1.32, dt * 12);
      this.leftWing.rotation.y = THREE.MathUtils.lerp(this.leftWing.rotation.y, 0.55, dt * 12);
      this.rightWing.rotation.y = THREE.MathUtils.lerp(this.rightWing.rotation.y, -0.55, dt * 12);
      this.legsGroup.visible = true;
      // Cute hopping bob while walking
      const hop = this.hopPhase > 0 ? Math.abs(Math.sin(this.hopPhase)) * 0.1 : 0;
      this.bodyGroup.position.y = 0.28 * this.species.scale + hop;
    } else if (this.mode === 'diving') {
      // Sleek swept-back falcon tuck
      this.leftWing.rotation.z = THREE.MathUtils.lerp(this.leftWing.rotation.z, 0.42, dt * 14);
      this.rightWing.rotation.z = THREE.MathUtils.lerp(this.rightWing.rotation.z, -0.42, dt * 14);
      this.leftWing.rotation.y = THREE.MathUtils.lerp(this.leftWing.rotation.y, 0.72, dt * 14);
      this.rightWing.rotation.y = THREE.MathUtils.lerp(this.rightWing.rotation.y, -0.72, dt * 14);
      this.legsGroup.visible = false;
      this.bodyGroup.position.y = 0.26 * this.species.scale;
    } else if (this.mode === 'gliding') {
      // Spread wings wide with subtle air-current shimmer
      this.wingPhase += dt * 3.2;
      const sway = Math.sin(this.wingPhase) * 0.08;
      this.leftWing.rotation.z = THREE.MathUtils.lerp(this.leftWing.rotation.z, -0.06 + sway, dt * 10);
      this.rightWing.rotation.z = THREE.MathUtils.lerp(this.rightWing.rotation.z, 0.06 - sway, dt * 10);
      this.leftWing.rotation.y = THREE.MathUtils.lerp(this.leftWing.rotation.y, 0.05, dt * 10);
      this.rightWing.rotation.y = THREE.MathUtils.lerp(this.rightWing.rotation.y, -0.05, dt * 10);
      this.legsGroup.visible = false;
      this.bodyGroup.position.y = 0.26 * this.species.scale;
    } else {
      // Active flapping!
      this.wingPhase += dt * 24;
      const flapAngle = Math.sin(this.wingPhase) * 0.95;
      this.leftWing.rotation.z = flapAngle;
      this.rightWing.rotation.z = -flapAngle;
      this.leftWing.rotation.y = THREE.MathUtils.lerp(this.leftWing.rotation.y, 0.12, dt * 10);
      this.rightWing.rotation.y = THREE.MathUtils.lerp(this.rightWing.rotation.y, -0.12, dt * 10);
      this.legsGroup.visible = false;
      this.bodyGroup.position.y = 0.26 * this.species.scale + Math.cos(this.wingPhase) * 0.03;
    }

    // Chirp head-bob!
    if (this.chirpAnim > 0) {
      this.headGroup.rotation.x = -0.35 * Math.sin((this.chirpAnim / 0.28) * Math.PI);
    } else {
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, dt * 10);
    }

    // Tail balance
    this.tailGroup.rotation.x = isGrounded ? 0.16 : THREE.MathUtils.clamp(this.velocity.y * 0.05, -0.35, 0.35);
  }
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a: number, b: number, t: number): number {
  return a + wrapAngle(b - a) * Math.min(1, t);
}
