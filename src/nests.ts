import * as THREE from 'three';
import { ITEM_SPECS, ItemKind, NEST_TIERS, NestSiteData } from './types';
import { computeNestTier } from './survival';

interface NestVisual {
  site: NestSiteData;
  root: THREE.Group;
  beaconRing: THREE.Mesh;
  structureGroup: THREE.Group;
  renderedTier: number;
  renderedStashCount: number;
}

export class NestManager {
  public readonly group = new THREE.Group();
  private visuals: NestVisual[] = [];
  private pulseTime = 0;

  constructor(scene: THREE.Scene, sites: NestSiteData[]) {
    scene.add(this.group);
    for (const site of sites) {
      const root = new THREE.Group();
      root.position.set(site.x, site.y, site.z);

      const beaconRing = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.56, 24),
        new THREE.MeshBasicMaterial({
          color: 0xffd166,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.45,
        })
      );
      beaconRing.rotation.x = -Math.PI / 2;
      beaconRing.position.y = 0.03;
      root.add(beaconRing);

      const structureGroup = new THREE.Group();
      root.add(structureGroup);
      this.group.add(root);

      this.visuals.push({
        site,
        root,
        beaconRing,
        structureGroup,
        renderedTier: -1,
        renderedStashCount: -1,
      });
    }
  }

  public reset(sites: NestSiteData[]): void {
    for (let i = 0; i < sites.length; i++) {
      const s = sites[i];
      s.materials = 0;
      s.shinies = 0;
      s.tier = 0;
      s.foodStash = [];
      s.compromised = false;
      if (this.visuals[i]) {
        this.visuals[i].renderedTier = -1;
        this.visuals[i].renderedStashCount = -1;
        this.rebuildVisual(this.visuals[i]);
      }
    }
  }

  public getSites(): NestSiteData[] {
    return this.visuals.map((v) => v.site);
  }

  public findNearestSite(pos: THREE.Vector3, maxDist: number): NestSiteData | null {
    let best: NestSiteData | null = null;
    let bestSq = maxDist * maxDist;
    for (const v of this.visuals) {
      const dx = v.site.x - pos.x;
      const dy = v.site.y - pos.y;
      const dz = v.site.z - pos.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < bestSq) {
        bestSq = dSq;
        best = v.site;
      }
    }
    return best;
  }

  public depositMaterials(
    site: NestSiteData,
    matValue: number,
    shinyValue: number
  ): { upgraded: boolean; newTier: number } {
    const prevTier = site.tier;
    site.materials += matValue;
    site.shinies += shinyValue;
    const spec = computeNestTier(site.materials, site.shinies);
    site.tier = spec.tier;
    site.compromised = false;
    const v = this.visuals.find((x) => x.site.id === site.id);
    if (v) this.rebuildVisual(v);
    return { upgraded: site.tier > prevTier, newTier: site.tier };
  }

  public stashFood(site: NestSiteData, kind: ItemKind): boolean {
    const cap = NEST_TIERS[site.tier].stashCap;
    if (site.foodStash.length >= cap) return false;
    site.foodStash.push(kind);
    const v = this.visuals.find((x) => x.site.id === site.id);
    if (v) this.rebuildVisual(v);
    return true;
  }

  public takeFoodFromStash(site: NestSiteData): ItemKind | null {
    if (site.foodStash.length === 0) return null;
    const item = site.foodStash.pop()!;
    const v = this.visuals.find((x) => x.site.id === site.id);
    if (v) this.rebuildVisual(v);
    return item;
  }

  public update(dt: number, carryingNestMat: boolean): void {
    this.pulseTime += dt * 3;
    for (const v of this.visuals) {
      if (v.renderedTier !== v.site.tier || v.renderedStashCount !== v.site.foodStash.length) {
        this.rebuildVisual(v);
      }
      const mat = v.beaconRing.material as THREE.MeshBasicMaterial;
      if (v.site.tier === 0) {
        mat.color.setHex(carryingNestMat ? 0x6ee7b7 : 0xffd166);
        mat.opacity = (carryingNestMat ? 0.55 : 0.24) + Math.sin(this.pulseTime) * 0.14;
      } else {
        mat.color.setHex(v.site.tier >= 4 ? 0x7dd3fc : 0xffb74d);
        mat.opacity = 0.25 + Math.sin(this.pulseTime * 0.7) * 0.1;
      }
    }
  }

  private rebuildVisual(v: NestVisual): void {
    v.renderedTier = v.site.tier;
    v.renderedStashCount = v.site.foodStash.length;
    const g = v.structureGroup;
    while (g.children.length > 0) g.remove(g.children[0]);

    const tier = v.site.tier;
    const twigMat = new THREE.MeshStandardMaterial({ color: 0x6e472b, roughness: 0.9 });
    const softMat = new THREE.MeshStandardMaterial({ color: 0xf6efe6, roughness: 0.95 });
    const cardMat = new THREE.MeshStandardMaterial({ color: 0xb78753, roughness: 0.85 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd54f,
      metalness: 0.85,
      roughness: 0.2,
      emissive: 0x5c4308,
    });
    const foilMat = new THREE.MeshStandardMaterial({
      color: 0x7ce8ff,
      metalness: 0.85,
      roughness: 0.2,
      emissive: 0x164a5c,
    });

    if (tier >= 1) {
      // Tier 1: Scrappy Roost — ring of twigs & soft center tuft
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 5), twigMat);
        stick.rotation.z = Math.PI / 2;
        stick.rotation.y = a + 0.4;
        stick.position.set(Math.cos(a) * 0.34, 0.04, Math.sin(a) * 0.34);
        g.add(stick);
      }
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.07, 12), softMat);
      pad.position.y = 0.04;
      g.add(pad);
    }

    if (tier >= 2) {
      // Tier 2: Cozy Woven Nest — woven bowl + fluffy lining
      const bowl = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.12, 8, 18), twigMat);
      bowl.rotation.x = Math.PI / 2;
      bowl.position.y = 0.14;
      g.add(bowl);
      const cushion = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), softMat);
      cushion.scale.set(1, 0.32, 1);
      cushion.position.y = 0.09;
      g.add(cushion);
    }

    if (tier >= 3) {
      // Tier 3: Fortified Hideout — curved cardboard windbreak hood!
      const hood = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.58, 0.52, 14, 1, true, Math.PI * 0.15, Math.PI * 1.15),
        new THREE.MeshStandardMaterial({ color: 0xb78753, roughness: 0.85, side: THREE.DoubleSide })
      );
      hood.position.y = 0.28;
      g.add(hood);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.72), cardMat);
      roof.position.set(0, 0.56, -0.14);
      roof.rotation.x = 0.16;
      g.add(roof);
    }

    if (tier >= 4) {
      // Tier 4: Grand Rafter Sanctuary — gleaming shiny trophies & warm sanctuary glow!
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.09, 0),
          i % 2 === 0 ? goldMat : foilMat
        );
        gem.position.set(Math.cos(a) * 0.52, 0.24 + (i % 2) * 0.14, Math.sin(a) * 0.52);
        g.add(gem);
      }
      const warmOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe49e })
      );
      warmOrb.position.set(0, 0.65, -0.15);
      g.add(warmOrb);
    }

    // Visual food morsels tucked inside the nest stash
    const shown = Math.min(6, v.site.foodStash.length);
    for (let i = 0; i < shown; i++) {
      const fk = v.site.foodStash[i];
      const fMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 7, 7),
        new THREE.MeshStandardMaterial({ color: ITEM_SPECS[fk].color, roughness: 0.6 })
      );
      const a = (i / Math.max(1, shown)) * Math.PI * 2;
      fMesh.position.set(Math.cos(a) * 0.19, 0.15, Math.sin(a) * 0.19);
      g.add(fMesh);
    }
  }
}
