import * as THREE from 'three';
import { ItemKind } from './types';

interface LoosePiece {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  resting: boolean;
}

export interface KnockableDisplay {
  id: number;
  kind: 'soda_pyramid' | 'cereal_stack';
  label: string;
  origin: THREE.Vector3;
  group: THREE.Group;
  pieces: LoosePiece[];
  knocked: boolean;
  resetTimer: number;
}

interface DropProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  alive: boolean;
}

export interface PropCallbacks {
  onDisplayKnocked: (display: KnockableDisplay, dropLoot: ItemKind[]) => void;
  onDropHitNpc: (pos: THREE.Vector3) => boolean;
  onDropHitFloor: (pos: THREE.Vector3) => void;
}

const PYRAMID_SPOTS: Array<[number, number, number]> = [
  [-32, 0, -8.5],
  [-20, 0, 1.0],
  [-8, 0, -8.5],
  [4, 0, 1.0],
  [16, 0, -8.5],
  [28, 0, 1.0],
];

const CEREAL_STACK_SPOTS: Array<[number, number, number]> = [
  [-32, 4.5, -18],
  [-20, 4.5, 10],
  [-8, 4.5, -18],
  [4, 4.5, 10],
  [16, 4.5, -18],
  [28, 4.5, 10],
  [42, 4.5, -16],
  [-14, 8.2, -54.5],
];

export class PropsManager {
  public readonly group = new THREE.Group();
  public displays: KnockableDisplay[] = [];
  private drops: DropProjectile[] = [];
  private splatDecals: Array<{ mesh: THREE.Mesh; ttl: number }> = [];
  private nextId = 1;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    this.buildAllDisplays();
  }

  public reset(): void {
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    this.displays = [];
    this.drops = [];
    this.splatDecals = [];
    this.buildAllDisplays();
  }

  private buildAllDisplays(): void {
    for (const [x, y, z] of PYRAMID_SPOTS) {
      this.createSodaPyramid(new THREE.Vector3(x, y, z));
    }
    for (const [x, y, z] of CEREAL_STACK_SPOTS) {
      this.createCerealStack(new THREE.Vector3(x, y, z));
    }
  }

  private createSodaPyramid(origin: THREE.Vector3): void {
    const grp = new THREE.Group();
    const pieces: LoosePiece[] = [];
    const colors = [0xdc2626, 0x2563eb, 0x16a34a, 0xea580c];
    const col = colors[this.nextId % colors.length];
    const canMat = new THREE.MeshStandardMaterial({ color: col, metalness: 0.45, roughness: 0.35 });
    const lidMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.7, roughness: 0.25 });

    // Small cardboard display pedestal
    const ped = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.55, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.85 })
    );
    ped.position.set(origin.x, origin.y + 0.275, origin.z);
    grp.add(ped);

    // 3-row pyramid of 9 jumbo soda cans
    const rows = [4, 3, 2];
    const canH = 0.44;
    rows.forEach((count, r) => {
      for (let i = 0; i < count; i++) {
        const cx = origin.x + (i - (count - 1) / 2) * 0.32;
        const cy = origin.y + 0.55 + canH / 2 + r * canH;
        const cz = origin.z;
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, canH, 10), [canMat, lidMat, lidMat]);
        can.position.set(cx, cy, cz);
        can.castShadow = true;
        grp.add(can);
        pieces.push({
          mesh: can,
          vel: new THREE.Vector3(),
          angVel: new THREE.Vector3(),
          resting: true,
        });
      }
    });

    this.group.add(grp);
    this.displays.push({
      id: this.nextId++,
      kind: 'soda_pyramid',
      label: 'Soda-Can Pyramid',
      origin: origin.clone().add(new THREE.Vector3(0, 1.1, 0)),
      group: grp,
      pieces,
      knocked: false,
      resetTimer: 0,
    });
  }

  private createCerealStack(origin: THREE.Vector3): void {
    const grp = new THREE.Group();
    const pieces: LoosePiece[] = [];
    const boxColors = [0xf59e0b, 0xef4444, 0x0ea5e9, 0x10b981];

    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: boxColors[(this.nextId + i) % boxColors.length],
        roughness: 0.65,
      });
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.22), mat);
      box.position.set(origin.x + (i - 1.5) * 0.42, origin.y + 0.31, origin.z + (i % 2 === 0 ? 0.5 : -0.5));
      box.castShadow = true;
      grp.add(box);
      pieces.push({
        mesh: box,
        vel: new THREE.Vector3(),
        angVel: new THREE.Vector3(),
        resting: true,
      });
    }

    this.group.add(grp);
    this.displays.push({
      id: this.nextId++,
      kind: 'cereal_stack',
      label: 'Top-Shelf Cereal Stack',
      origin: origin.clone().add(new THREE.Vector3(0, 0.4, 0)),
      group: grp,
      pieces,
      knocked: false,
      resetTimer: 0,
    });
  }

  public findNearestKnockable(pos: THREE.Vector3, maxDist: number): KnockableDisplay | null {
    let best: KnockableDisplay | null = null;
    let bestSq = maxDist * maxDist;
    for (const d of this.displays) {
      if (d.knocked) continue;
      const dSq = d.origin.distanceToSquared(pos);
      if (dSq < bestSq) {
        bestSq = dSq;
        best = d;
      }
    }
    return best;
  }

  public knockDisplay(display: KnockableDisplay, impactVel: THREE.Vector3, callbacks: PropCallbacks): void {
    if (display.knocked) return;
    display.knocked = true;
    display.resetTimer = 95;

    const dir = impactVel.lengthSq() > 0.2 ? impactVel.clone().normalize() : new THREE.Vector3(1, 0.4, 0.6).normalize();
    for (const p of display.pieces) {
      p.resting = false;
      p.vel.set(
        dir.x * (3.5 + Math.random() * 4.0) + (Math.random() - 0.5) * 4.5,
        2.2 + Math.random() * 3.8,
        dir.z * (3.5 + Math.random() * 4.0) + (Math.random() - 0.5) * 4.5
      );
      p.angVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
    }

    const loot: ItemKind[] =
      display.kind === 'cereal_stack' ? ['crumbs', 'seeds', 'pretzel'] : ['crumbs', 'coin'];
    callbacks.onDisplayKnocked(display, loot);
  }

  public spawnAerialDrop(origin: THREE.Vector3, birdVel: THREE.Vector3): void {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfefce8 })
    );
    mesh.scale.set(0.9, 1.35, 0.9);
    mesh.position.copy(origin);
    this.group.add(mesh);

    this.drops.push({
      mesh,
      pos: origin.clone(),
      vel: new THREE.Vector3(birdVel.x * 0.45, -2.5, birdVel.z * 0.45),
      alive: true,
    });
  }

  private spawnFloorSplat(x: number, z: number): void {
    const splat = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 12),
      new THREE.MeshBasicMaterial({ color: 0xfafaf9, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    splat.rotation.x = -Math.PI / 2;
    splat.position.set(x, 0.035, z);
    this.group.add(splat);
    this.splatDecals.push({ mesh: splat, ttl: 18 });
  }

  public update(dt: number, birdPos: THREE.Vector3, birdVel: THREE.Vector3, callbacks: PropCallbacks): void {
    const birdSpeed = birdVel.length();

    // 1. Check automatic dive/swoop collision with knockable displays!
    for (const d of this.displays) {
      if (!d.knocked) {
        if (birdSpeed > 5.5 && d.origin.distanceTo(birdPos) < 1.55) {
          this.knockDisplay(d, birdVel, callbacks);
        }
      } else {
        // Simulate tumbling physics pieces
        for (const p of d.pieces) {
          if (p.resting) continue;
          p.vel.y -= 15.5 * dt;
          p.mesh.position.addScaledVector(p.vel, dt);
          p.mesh.rotation.x += p.angVel.x * dt;
          p.mesh.rotation.y += p.angVel.y * dt;
          p.mesh.rotation.z += p.angVel.z * dt;
          if (p.mesh.position.y < 0.16) {
            p.mesh.position.y = 0.16;
            p.vel.y *= -0.35;
            p.vel.x *= 0.72;
            p.vel.z *= 0.72;
            p.angVel.multiplyScalar(0.65);
            if (Math.abs(p.vel.y) < 0.45 && Math.hypot(p.vel.x, p.vel.z) < 0.35) {
              p.resting = true;
            }
          }
        }
        // Restock display after ~95s so store stays interactive
        d.resetTimer -= dt;
        if (d.resetTimer <= 0) {
          this.group.remove(d.group);
          const idx = this.displays.indexOf(d);
          if (idx >= 0) this.displays.splice(idx, 1);
          if (d.kind === 'soda_pyramid') {
            this.createSodaPyramid(d.origin.clone().sub(new THREE.Vector3(0, 1.1, 0)));
          } else {
            this.createCerealStack(d.origin.clone().sub(new THREE.Vector3(0, 0.4, 0)));
          }
        }
      }
    }

    // 2. Simulate falling Aerial Drop projectiles!
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const dr = this.drops[i];
      dr.vel.y -= 18 * dt;
      dr.pos.addScaledVector(dr.vel, dt);
      dr.mesh.position.copy(dr.pos);

      if (callbacks.onDropHitNpc(dr.pos)) {
        this.group.remove(dr.mesh);
        this.drops.splice(i, 1);
        continue;
      }

      if (dr.pos.y <= 0.1) {
        this.spawnFloorSplat(dr.pos.x, dr.pos.z);
        callbacks.onDropHitFloor(dr.pos);
        this.group.remove(dr.mesh);
        this.drops.splice(i, 1);
      }
    }

    // 3. Fade out old floor splat decals
    for (let i = this.splatDecals.length - 1; i >= 0; i--) {
      const s = this.splatDecals[i];
      s.ttl -= dt;
      if (s.ttl < 3) {
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (s.ttl / 3) * 0.9);
      }
      if (s.ttl <= 0) {
        this.group.remove(s.mesh);
        this.splatDecals.splice(i, 1);
      }
    }
  }
}
