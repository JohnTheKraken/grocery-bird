import * as THREE from 'three';
import { ITEM_SPECS, ItemKind } from './types';

export interface WorldItem {
  id: number;
  kind: ItemKind;
  position: THREE.Vector3;
  baseY: number;
  mesh: THREE.Group;
  collected: boolean;
  phase: number;
}

interface SpawnPoint {
  x: number;
  y: number;
  z: number;
  pool: ItemKind[];
}

const STORE_SPAWN_POINTS: SpawnPoint[] = [
  // Bakery (croissants, baguettes, crumbs)
  { x: -29, y: 2.35, z: -21.5, pool: ['croissant', 'baguette'] },
  { x: -25, y: 2.35, z: -21.5, pool: ['croissant', 'crumbs'] },
  { x: -22, y: 2.35, z: -21.5, pool: ['baguette', 'croissant'] },
  { x: -27, y: 0.12, z: -17.5, pool: ['crumbs', 'pretzel'] },
  { x: -32, y: 3.7, z: -27.8, pool: ['croissant', 'twine'] },
  // Produce Market (berries, seeds, crumbs)
  { x: -29, y: 1.38, z: -3, pool: ['berries', 'seeds'] },
  { x: -23, y: 1.38, z: -3, pool: ['berries'] },
  { x: -29, y: 1.38, z: 4.5, pool: ['seeds', 'berries'] },
  { x: -23, y: 1.38, z: 4.5, pool: ['berries', 'crumbs'] },
  { x: -29, y: 1.38, z: 11.5, pool: ['berries', 'seeds'] },
  { x: -23, y: 1.38, z: 11.5, pool: ['berries', 'twig'] },
  // Deli Counter (cheese, pretzel, crumbs)
  { x: -3, y: 2.32, z: -25.8, pool: ['cheese', 'pretzel'] },
  { x: 2, y: 2.32, z: -25.8, pool: ['cheese', 'baguette'] },
  { x: 7, y: 2.32, z: -25.8, pool: ['cheese', 'crumbs'] },
  { x: 2, y: 0.12, z: -22.2, pool: ['crumbs', 'cheese'] },
  // Center Aisles floor & high top shelves (food + nest materials + shinies!)
  { x: -16, y: 0.12, z: -10, pool: ['crumbs', 'seeds', 'pretzel'] },
  { x: -7.5, y: 0.12, z: -12, pool: ['pretzel', 'crumbs', 'tissue'] },
  { x: 1.5, y: 0.12, z: -8, pool: ['seeds', 'crumbs', 'coin'] },
  { x: 10.5, y: 0.12, z: -11, pool: ['tissue', 'cardboard', 'pretzel'] },
  { x: -7.5, y: 0.12, z: 4, pool: ['crumbs', 'pretzel', 'coin'] },
  { x: 1.5, y: 0.12, z: 5, pool: ['seeds', 'tissue', 'crumbs'] },
  { x: 10.5, y: 0.12, z: 3, pool: ['tissue', 'cotton', 'cardboard'] },
  // High top-shelf loot (rewarding vertical flying!)
  { x: -12, y: 4.3, z: -12, pool: ['seeds', 'cardboard', 'coin'] },
  { x: -12, y: 4.3, z: 4, pool: ['pretzel', 'tissue'] },
  { x: -3, y: 4.3, z: -11, pool: ['croissant', 'foil_star'] },
  { x: -3, y: 4.3, z: 4, pool: ['cardboard', 'twine'] },
  { x: 6, y: 4.3, z: -12, pool: ['cotton', 'coin'] },
  { x: 6, y: 4.3, z: 3.5, pool: ['pretzel', 'foil_star'] },
  { x: 15, y: 4.3, z: -11, pool: ['tissue', 'cotton', 'twine'] },
  { x: 15, y: 4.3, z: 4, pool: ['cardboard', 'tissue'] },
  // Floral & Craft Corner (nest-building paradise!)
  { x: 21, y: 1.1, z: -19.5, pool: ['twig', 'cotton'] },
  { x: 24.8, y: 1.1, z: -19.5, pool: ['twig', 'twine'] },
  { x: 28.6, y: 1.1, z: -19.5, pool: ['twine', 'tissue'] },
  { x: 32.4, y: 1.1, z: -19.5, pool: ['twig', 'foil_star'] },
  { x: 23, y: 0.12, z: -24.5, pool: ['cardboard', 'cotton'] },
  { x: 33, y: 0.12, z: -23.5, pool: ['twine', 'twig'] },
  // Frozen Foods & Dairy tops (shinies & foil!)
  { x: 35.5, y: 3.32, z: -8, pool: ['foil_star', 'cardboard'] },
  { x: 35.5, y: 3.32, z: 4, pool: ['coin', 'cotton'] },
  { x: 26.5, y: 1.32, z: -2, pool: ['foil_star', 'cheese'] },
  // Checkouts (dropped coins, candy/pretzels, receipts/tissues)
  { x: -14, y: 1.2, z: 16.5, pool: ['coin', 'pretzel'] },
  { x: -7, y: 1.2, z: 16.5, pool: ['crumbs', 'tissue'] },
  { x: 0, y: 1.2, z: 16.5, pool: ['coin', 'foil_star'] },
  { x: 7, y: 1.2, z: 16.5, pool: ['pretzel', 'tissue'] },
  { x: 14, y: 1.2, z: 16.5, pool: ['coin', 'crumbs'] },
  // Outdoor winter parking lot (risky emergency crumbs & twigs!)
  { x: 11, y: 2.55, z: 34, pool: ['twig', 'coin'] },
  { x: -8, y: 0.12, z: 30, pool: ['crumbs', 'twig'] },
];

export class ItemManager {
  public readonly group = new THREE.Group();
  public items: WorldItem[] = [];
  private nextId = 1;
  private restockTimer = 0;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    this.populateInitial();
  }

  public reset(): void {
    for (const item of this.items) {
      this.group.remove(item.mesh);
    }
    this.items = [];
    this.restockTimer = 0;
    this.populateInitial();
  }

  private populateInitial(): void {
    for (const sp of STORE_SPAWN_POINTS) {
      const kind = sp.pool[Math.floor(Math.random() * sp.pool.length)];
      this.spawnItem(kind, sp.x + (Math.random() - 0.5) * 0.6, sp.y, sp.z + (Math.random() - 0.5) * 0.6);
    }
  }

  public spawnItem(kind: ItemKind, x: number, y: number, z: number): WorldItem {
    const mesh = buildItemMesh(kind);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    const item: WorldItem = {
      id: this.nextId++,
      kind,
      position: new THREE.Vector3(x, y, z),
      baseY: y,
      mesh,
      collected: false,
      phase: Math.random() * Math.PI * 2,
    };
    this.items.push(item);
    return item;
  }

  public removeItem(item: WorldItem): void {
    if (item.collected) return;
    item.collected = true;
    this.group.remove(item.mesh);
    const idx = this.items.indexOf(item);
    if (idx >= 0) this.items.splice(idx, 1);
  }

  public findNearest(pos: THREE.Vector3, maxDist: number): WorldItem | null {
    let best: WorldItem | null = null;
    let bestSq = maxDist * maxDist;
    for (const item of this.items) {
      if (item.collected) continue;
      const dSq = item.position.distanceToSquared(pos);
      if (dSq < bestSq) {
        bestSq = dSq;
        best = item;
      }
    }
    return best;
  }

  public update(dt: number): void {
    for (const item of this.items) {
      item.phase += dt * 2.6;
      item.mesh.rotation.y += dt * (ITEM_SPECS[item.kind].category === 'shiny' ? 2.4 : 0.9);
      item.mesh.position.y = item.baseY + Math.sin(item.phase) * 0.08 + 0.1;
    }

    // Periodically restock the store so survival can continue across days
    this.restockTimer += dt;
    if (this.restockTimer >= 18) {
      this.restockTimer = 0;
      if (this.items.length < 36) {
        for (let k = 0; k < 5; k++) {
          const sp = STORE_SPAWN_POINTS[Math.floor(Math.random() * STORE_SPAWN_POINTS.length)];
          const occupied = this.items.some(
            (it) => Math.hypot(it.position.x - sp.x, it.position.z - sp.z) < 1.5
          );
          if (!occupied) {
            const kind = sp.pool[Math.floor(Math.random() * sp.pool.length)];
            this.spawnItem(kind, sp.x, sp.y, sp.z);
          }
        }
      }
    }
  }
}

function buildItemMesh(kind: ItemKind): THREE.Group {
  const g = new THREE.Group();
  const spec = ITEM_SPECS[kind];
  const isShiny = spec.category === 'shiny';
  const mainMat = new THREE.MeshStandardMaterial({
    color: spec.color,
    roughness: isShiny ? 0.15 : 0.6,
    metalness: isShiny ? 0.85 : 0.06,
    emissive: isShiny ? spec.color : 0x000000,
    emissiveIntensity: isShiny ? 0.25 : 0,
  });
  const accMat = new THREE.MeshStandardMaterial({ color: spec.accentColor, roughness: 0.55 });

  // Subtle floor/shelf halo ring color-coded by category:
  // Amber = Food, Mint = Nest Material, Cyan/Gold = Shiny!
  const ringColor =
    spec.category === 'food' ? 0xffb84d : spec.category === 'nest' ? 0x6ee7b7 : 0x7dd3fc;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.18, 0.27, 16),
    new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide, transparent: true, opacity: 0.62 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.05;
  g.add(ring);

  if (kind === 'croissant') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.075, 8, 14, Math.PI * 1.15), mainMat);
    arc.rotation.x = Math.PI / 2;
    g.add(arc);
  } else if (kind === 'baguette') {
    const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.34, 6, 10), mainMat);
    loaf.rotation.z = Math.PI / 2;
    g.add(loaf);
  } else if (kind === 'berries') {
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mainMat);
      b.position.set(Math.cos((i * Math.PI) / 2) * 0.08, 0.04, Math.sin((i * Math.PI) / 2) * 0.08);
      g.add(b);
    }
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.07), accMat);
    leaf.position.y = 0.13;
    g.add(leaf);
  } else if (kind === 'cheese') {
    const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 3), mainMat);
    g.add(wedge);
  } else if (kind === 'pretzel') {
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.12, 0.036, 28, 6, 2, 3), mainMat);
    knot.rotation.x = Math.PI / 2;
    g.add(knot);
  } else if (kind === 'crumbs' || kind === 'seeds') {
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.055, 0), i % 2 === 0 ? mainMat : accMat);
      c.position.set(Math.cos(i * 1.3) * 0.11, 0.02 + (i % 2) * 0.03, Math.sin(i * 1.3) * 0.11);
      g.add(c);
    }
  } else if (kind === 'twig' || kind === 'twine') {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.44, 6), mainMat);
    stick.rotation.z = Math.PI / 2;
    g.add(stick);
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6), accMat);
    branch.rotation.z = 0.8;
    branch.position.set(0.05, 0.06, 0);
    g.add(branch);
  } else if (kind === 'tissue' || kind === 'cotton') {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 1), mainMat);
    puff.scale.set(1.25, 0.6, 1.15);
    g.add(puff);
  } else if (kind === 'cardboard') {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.04, 0.24), mainMat);
    strip.rotation.y = 0.3;
    g.add(strip);
  } else if (kind === 'coin') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16), mainMat);
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 0.1;
    g.add(disc);
  } else {
    // Foil star
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), mainMat);
    star.position.y = 0.1;
    g.add(star);
  }

  return g;
}
