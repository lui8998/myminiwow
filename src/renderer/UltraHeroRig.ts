/**
 * Gate 5 (Overhaul 4) — Ultra-Fidelity 3D Rigs & Dynamic Entities
 * - Layered 3D Sculpted Warcraft Pauldrons + Real-Time Verlet Cloth Capes
 * - 3D Dwarven Steam Siege War-Rig ([V]) with live 4-part Tier 1–5 visual upgrades
 * - 3D Royal Stables Mount ([Z]) with live Barding Armor plates
 * - 3D 3-Stage Evolving Guardian Combat Pet + Glowing Ground Loot Orbs
 * - 3D Destructible Fortified Siege Gate (INTACT -> CRACKED -> BREACHED -> COLLAPSED)
 */

import * as THREE from 'three';
import type {
  MountId,
  MountsAndPetsState,
  PetEvolutionStage,
  PetSpeciesId,
} from '../sim/systems/mountsAndPetsEngine';
import type { ActiveSiegeInvasion } from '../sim/systems/siegeAndRaidEngine';
import type { WarRigDerivedSpecs, WarRigState } from '../sim/systems/siegeVehicleEngine';
import type { ClassId } from '../sim/types';
import { makeSotaMaterial, safeDisposeMaterial, type RimLightProfile, type SotaSurfaceKind } from './sotaMaterials';
import { createContactShadowTexture } from './textures';
import {
  GlbSkeletalAnimController,
  instantiateNormalizedGlb,
  loadRealGlb,
  noteActiveGlb,
  resolveMountGlbId,
  resolvePetGlbId,
} from './RealGlbLibrary';

export const BLOOM_LAYER = 1;

const _tmpVec = new THREE.Vector3();
const _tmpVec2 = new THREE.Vector3();

const CLASS_CAPE_COLORS: Record<ClassId, { primary: number; trim: number }> = {
  DAWNBRINGER: { primary: 0x1d4ed8, trim: 0xf4c430 },
  VANGUARD: { primary: 0x991b1b, trim: 0xd4a442 },
  CLERIC: { primary: 0xf8fafc, trim: 0xf59e0b },
  ARCANIST: { primary: 0x3b1d78, trim: 0x38bdf8 },
  SHADOWBLADE: { primary: 0x1f2937, trim: 0x10b981 },
  WILDSTALKER: { primary: 0x166534, trim: 0xd97706 },
};

function makeMetalMat(
  color: number,
  roughness: number,
  metalness: number,
  emissive = 0x000000,
  emissiveIntensity = 0,
  surface: SotaSurfaceKind = 'PLATE',
  rimProfile: RimLightProfile = 'HERO',
): THREE.MeshStandardMaterial {
  return makeSotaMaterial(
    color,
    roughness,
    metalness,
    surface,
    emissive,
    Math.min(emissiveIntensity, 0.55),
    rimProfile,
  );
}

// =========================================================================
// 1. REAL-TIME VERLET PHYSICS CLOTH CAPE + LAYERED 3D SCULPTED PAULDRONS
// =========================================================================

export class VerletCapeRig {
  public readonly mesh: THREE.Mesh;
  private readonly cols = 5;
  private readonly rows = 7;
  private readonly restX: number;
  private readonly restY: number;
  private readonly pos: Float32Array;
  private readonly prev: Float32Array;
  private readonly geo: THREE.PlaneGeometry;
  private readonly mat: THREE.MeshStandardMaterial;
  private lastWorldX = 0;
  private lastWorldZ = 0;
  private initialized = false;
  private frameCounter = 0;

  constructor(primaryHex: number, trimHex: number) {
    const width = 0.66;
    const height = 1.05;
    this.restX = width / (this.cols - 1);
    this.restY = height / (this.rows - 1);

    this.geo = new THREE.PlaneGeometry(width, height, this.cols - 1, this.rows - 1);
    // Shift top row to y=0 so cape hangs downward from shoulders
    this.geo.translate(0, -height / 2, 0);

    // Paint subtle gold hem trim along bottom vertices via vertex colors
    const count = this.cols * this.rows;
    const colors = new Float32Array(count * 3);
    const cBase = new THREE.Color(primaryHex);
    const cTrim = new THREE.Color(trimHex);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const idx = r * this.cols + c;
        const isTrim = r === this.rows - 1 || c === 0 || c === this.cols - 1;
        const col = isTrim ? cTrim : cBase;
        colors[idx * 3] = col.r;
        colors[idx * 3 + 1] = col.g;
        colors[idx * 3 + 2] = col.b;
      }
    }
    this.geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.pos = new Float32Array(count * 3);
    this.prev = new Float32Array(count * 3);
    const attr = this.geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      this.pos[i * 3] = attr.getX(i);
      this.pos[i * 3 + 1] = attr.getY(i);
      this.pos[i * 3 + 2] = attr.getZ(i) - (Math.floor(i / this.cols) * 0.035);
      this.prev[i * 3] = this.pos[i * 3];
      this.prev[i * 3 + 1] = this.pos[i * 3 + 1];
      this.prev[i * 3 + 2] = this.pos[i * 3 + 2];
    }

    this.mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.castShadow = true;
    this.mesh.position.set(0, 1.18, -0.24);
  }

  public update(
    dt: number,
    elapsedSec: number,
    worldX: number,
    worldZ: number,
    facingY: number,
    lightweightMode = false,
  ): void {
    this.frameCounter++;
    const stepDt = Math.min(dt, 0.033);
    if (!this.initialized) {
      this.lastWorldX = worldX;
      this.lastWorldZ = worldZ;
      this.initialized = true;
    }

    if (lightweightMode) {
      // Fast analytic cloth flutter for distant/fellow capes in Esports Smooth mode (zero constraint iterations!)
      this.lastWorldX = worldX;
      this.lastWorldZ = worldZ;
      if (this.frameCounter % 2 !== 0) return;
      const attr = this.geo.attributes.position as THREE.BufferAttribute;
      for (let r = 0; r < this.rows; r++) {
        const t = r / (this.rows - 1);
        const zOff = -0.04 - t * 0.24 - Math.sin(elapsedSec * 4.2 + r * 0.7 + worldX) * 0.065 * t;
        for (let c = 0; c < this.cols; c++) {
          const idx = r * this.cols + c;
          attr.setXYZ(idx, (c - (this.cols - 1) / 2) * this.restX, -r * this.restY, zOff);
        }
      }
      attr.needsUpdate = true;
      if (this.frameCounter % 6 === 0) this.geo.computeVertexNormals();
      return;
    }

    const vxWorld = (worldX - this.lastWorldX) / Math.max(0.008, stepDt);
    const vzWorld = (worldZ - this.lastWorldZ) / Math.max(0.008, stepDt);
    this.lastWorldX = worldX;
    this.lastWorldZ = worldZ;

    // Project horizontal velocity into cape's local backward (-Z) & sideways (X) axes
    const sinY = Math.sin(facingY);
    const cosY = Math.cos(facingY);
    const forwardSpeed = vxWorld * sinY + vzWorld * cosY;
    const lateralSpeed = vxWorld * cosY - vzWorld * sinY;

    const damping = 0.91;
    const gravity = -11.5;
    const dtSq = stepDt * stepDt;
    const count = this.cols * this.rows;

    // 1. Verlet integration for unpinned rows (row >= 1)
    for (let r = 1; r < this.rows; r++) {
      const windWave = Math.sin(elapsedSec * 4.2 + worldX * 0.7 + r * 0.65);
      const dragZ = -Math.max(0, forwardSpeed) * 1.45 - 1.4 - windWave * 1.1;
      const swayX = -lateralSpeed * 0.65 + Math.cos(elapsedSec * 3.1 + r * 0.5) * 0.55;

      for (let c = 0; c < this.cols; c++) {
        const i = (r * this.cols + c) * 3;
        const x = this.pos[i];
        const y = this.pos[i + 1];
        const z = this.pos[i + 2];

        const vx = (x - this.prev[i]) * damping;
        const vy = (y - this.prev[i + 1]) * damping;
        const vz = (z - this.prev[i + 2]) * damping;

        this.prev[i] = x;
        this.prev[i + 1] = y;
        this.prev[i + 2] = z;

        this.pos[i] = x + vx + swayX * dtSq;
        this.pos[i + 1] = y + vy + gravity * dtSq;
        this.pos[i + 2] = z + vz + dragZ * dtSq;
      }
    }

    // 2. Pin top row strictly to shoulder clasp
    for (let c = 0; c < this.cols; c++) {
      const i = c * 3;
      this.pos[i] = (c - (this.cols - 1) / 2) * this.restX;
      this.pos[i + 1] = 0;
      this.pos[i + 2] = 0;
    }

    // 3. Distance constraint relaxation (3 iterations) + back-body collision clamp
    for (let iter = 0; iter < 3; iter++) {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const idx = r * this.cols + c;
          // Vertical link to row below
          if (r + 1 < this.rows) {
            this.solveConstraint(idx, (r + 1) * this.cols + c, this.restY, r === 0);
          }
          // Horizontal link to right neighbor
          if (c + 1 < this.cols) {
            this.solveConstraint(idx, r * this.cols + (c + 1), this.restX, r === 0);
          }
        }
      }
      // Keep cape behind hero back (z <= -0.02) and above ground
      for (let r = 1; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const i = (r * this.cols + c) * 3;
          if (this.pos[i + 2] > -0.03) this.pos[i + 2] = -0.03;
          if (this.pos[i + 1] < -1.1) this.pos[i + 1] = -1.1;
        }
      }
    }

    // 4. Write back to BufferGeometry
    const attr = this.geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      attr.setXYZ(i, this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]);
    }
    attr.needsUpdate = true;
    this.geo.computeVertexNormals();
  }

  private solveConstraint(aIdx: number, bIdx: number, restDist: number, aPinned: boolean): void {
    const ai = aIdx * 3;
    const bi = bIdx * 3;
    const dx = this.pos[bi] - this.pos[ai];
    const dy = this.pos[bi + 1] - this.pos[ai + 1];
    const dz = this.pos[bi + 2] - this.pos[ai + 2];
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.0001;
    const diff = (dist - restDist) / dist;

    if (aPinned) {
      this.pos[bi] -= dx * diff;
      this.pos[bi + 1] -= dy * diff;
      this.pos[bi + 2] -= dz * diff;
    } else {
      const half = diff * 0.5;
      this.pos[ai] += dx * half;
      this.pos[ai + 1] += dy * half;
      this.pos[ai + 2] += dz * half;
      this.pos[bi] -= dx * half;
      this.pos[bi + 1] -= dy * half;
      this.pos[bi + 2] -= dz * half;
    }
  }

  public dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}

/**
 * Builds iconic oversized Warcraft multi-layered 3D pauldrons (3 sculpted plates + gold trim + crest spike)
 * and attaches a real-time Verlet cloth cape to any hero rig (Procedural or KayKit GLB).
 */
export function attachHeroPauldronsAndVerletCape(
  bodyGroup: THREE.Group,
  classId: ClassId,
  rimProfile: RimLightProfile = 'HERO',
): { cape: VerletCapeRig; pauldronsGroup: THREE.Group } {
  const palette = CLASS_CAPE_COLORS[classId] ?? CLASS_CAPE_COLORS.DAWNBRINGER;
  const pauldronsGroup = new THREE.Group();
  pauldronsGroup.name = 'WarcraftLayeredPauldrons';

  const plateMat = makeMetalMat(palette.primary, 0.28, 0.8, 0x000000, 0, 'PLATE', rimProfile);
  const trimMat = makeMetalMat(palette.trim, 0.24, 0.9, 0x000000, 0, 'PLATE', rimProfile);
  const gemMat = makeMetalMat(palette.trim, 0.18, 0.35, palette.trim, 0.36, 'NONE', rimProfile);
  const rivetGeo = new THREE.SphereGeometry(0.022, 6, 5);

  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.41, 1.06, 0);
    shoulder.rotation.z = -side * 0.22;

    // Layer 1: Inner curved shoulder dome
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      plateMat,
    );
    dome.castShadow = true;
    shoulder.add(dome);

    // Layer 2: Oversized flared outer crest plate + forged trim rivets
    const outerPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.31, 0.16, 8, 1, false, 0, Math.PI),
      trimMat,
    );
    outerPlate.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    outerPlate.position.set(side * 0.04, 0.06, 0);
    outerPlate.castShadow = true;
    shoulder.add(outerPlate);

    for (const rz of [-0.14, 0, 0.14]) {
      const rv = new THREE.Mesh(rivetGeo, trimMat);
      rv.position.set(side * 0.27, 0.03, rz);
      shoulder.add(rv);
    }

    // Layer 3: Sculpted lion/rune center medallion + horn/wing finial + rune gem
    const medallion = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 6, 12), trimMat);
    medallion.rotation.y = Math.PI / 2;
    medallion.position.set(side * 0.23, 0.1, 0);
    shoulder.add(medallion);

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 5), trimMat);
    finial.position.set(side * 0.12, 0.22, 0);
    finial.rotation.z = -side * 0.42;
    shoulder.add(finial);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), gemMat);
    gem.position.set(side * 0.18, 0.08, 0.12);
    if (rimProfile === 'HERO') gem.layers.enable(BLOOM_LAYER);
    shoulder.add(gem);

    pauldronsGroup.add(shoulder);
  }

  bodyGroup.add(pauldronsGroup);

  const cape = new VerletCapeRig(palette.primary, palette.trim);
  bodyGroup.add(cape.mesh);

  return { cape, pauldronsGroup };
}

// =========================================================================
// 2. 3D DWARVEN STEAM SIEGE WAR-RIG ([V]) WITH 4-PART VISUAL TIER ATTACHMENTS
// =========================================================================

export class WarRig3DVisual {
  public readonly root = new THREE.Group();
  private readonly chassis = new THREE.Group();
  private readonly fallbackChassisGroup = new THREE.Group();
  private readonly glbChassisGroup = new THREE.Group();
  private readonly mainTurretPivot = new THREE.Group();
  private readonly dorsalTurretPivot = new THREE.Group();
  private readonly shieldDome: THREE.Mesh;
  private readonly shieldMat: THREE.MeshStandardMaterial;
  private readonly wheels: THREE.Object3D[] = [];
  private readonly cogs: THREE.Group[] = [];
  private readonly steamPuffs: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  private isDisposed = false;
  private glbMounted = false;

  // 4-part upgrade visual attachment groups
  private readonly ramGroup = new THREE.Group();
  private readonly cannonBarrelGroup = new THREE.Group();
  private readonly shieldPylonsGroup = new THREE.Group();
  private readonly engineStacksGroup = new THREE.Group();
  private lastUpgradeSignature = '';

  constructor() {
    this.root.name = 'DwarvenSteamWarRig';
    this.root.visible = false;
    this.root.add(this.chassis);
    this.chassis.add(this.fallbackChassisGroup);
    this.chassis.add(this.glbChassisGroup);

    // Grounded contact shadow disc so the massive steam tank feels heavy and planted
    if (typeof document !== 'undefined') {
      const shadowTex = createContactShadowTexture();
      const shadowDisc = new THREE.Mesh(
        new THREE.CircleGeometry(2.55, 24),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.78, depthWrite: false }),
      );
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.y = 0.02;
      this.root.add(shadowDisc);
    }

    const ironMat = makeMetalMat(0x3a4352, 0.42, 0.82, 0x000000, 0, 'RIVETED');
    const brassMat = makeMetalMat(0xd4a43f, 0.26, 0.9, 0x000000, 0, 'PLATE');
    const darkSteelMat = makeMetalMat(0x1e242e, 0.52, 0.78, 0x000000, 0, 'IRON_HAMMERED');
    const furnaceMat = makeMetalMat(0xf97316, 0.25, 0.2, 0xea580c, 0.55, 'NONE');

    // 1. Fallback Riveted Armored Hull (hidden immediately once real Kenney Siege GLB components mount)
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.72, 1.95), ironMat);
    lowerHull.position.y = 0.78;
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    this.fallbackChassisGroup.add(lowerHull);

    const glacis = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.58, 1.88), ironMat);
    glacis.position.set(1.36, 0.94, 0);
    glacis.rotation.z = -0.58;
    glacis.castShadow = true;
    this.fallbackChassisGroup.add(glacis);

    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.58, 1.62), ironMat);
    upperDeck.position.set(-0.12, 1.38, 0);
    upperDeck.castShadow = true;
    this.fallbackChassisGroup.add(upperDeck);

    const trimRail = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.12, 2.02), brassMat);
    trimRail.position.y = 1.12;
    this.fallbackChassisGroup.add(trimRail);

    const boltGeo = new THREE.SphereGeometry(0.045, 6, 5);
    for (const sideZ of [-1.02, 1.02]) {
      for (let bx = -1.1; bx <= 1.1; bx += 0.44) {
        const bolt = new THREE.Mesh(boltGeo, brassMat);
        bolt.position.set(bx, 1.12, sideZ);
        this.fallbackChassisGroup.add(bolt);
      }
      const cog = new THREE.Group();
      cog.position.set(-0.62, 1.24, sideZ * 0.96);
      const cogHub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12), brassMat);
      cogHub.rotation.x = Math.PI / 2;
      cog.add(cogHub);
      const cogAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 8), darkSteelMat);
      cogAxle.rotation.x = Math.PI / 2;
      cog.add(cogAxle);
      for (let t = 0; t < 8; t++) {
        const a = (t / 8) * Math.PI * 2;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.1), brassMat);
        tooth.position.set(Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0);
        tooth.rotation.z = a;
        cog.add(tooth);
      }
      this.fallbackChassisGroup.add(cog);
      this.cogs.push(cog);
    }

    const firebox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.92), furnaceMat);
    firebox.position.set(1.28, 0.78, 0);
    this.fallbackChassisGroup.add(firebox);

    for (const sideZ of [-1.06, 1.06]) {
      const treadGuard = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.34, 0.38), darkSteelMat);
      treadGuard.position.set(0, 0.62, sideZ);
      this.fallbackChassisGroup.add(treadGuard);

      for (let sx = -1.16; sx <= 1.16; sx += 0.38) {
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.42), darkSteelMat);
        shoe.position.set(sx, 0.06, sideZ);
        this.fallbackChassisGroup.add(shoe);
      }

      for (const wx of [-0.95, 0, 0.95]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.34, 14), brassMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.38, sideZ);
        wheel.castShadow = true;
        this.fallbackChassisGroup.add(wheel);
        this.wheels.push(wheel);
      }
    }

    // 3. Main Siege Cannon Turret (rotates toward target)
    this.mainTurretPivot.position.set(0.1, 1.72, 0);
    const turretCupola = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.82, 0.52, 12), ironMat);
    turretCupola.castShadow = true;
    this.fallbackChassisGroup.add(turretCupola);
    turretCupola.position.set(0.1, 1.72, 0);
    this.mainTurretPivot.add(this.cannonBarrelGroup);
    this.chassis.add(this.mainTurretPivot);

    // 4. Dorsal Twin Gatling Crossbow Turret (rotates 360°)
    this.dorsalTurretPivot.position.set(-0.78, 2.02, 0.0);
    this.chassis.add(this.dorsalTurretPivot);

    // 5. Modular Garage Upgrade Containers
    this.fallbackChassisGroup.add(this.ramGroup);
    this.chassis.add(this.shieldPylonsGroup);
    this.chassis.add(this.engineStacksGroup);

    // Mount Real Kenney CC0 Siege War-Rig Assembly (Siege Ram + Heavy Cannon + Ballista + 4 Iron Wheels + War Banners)!
    void Promise.all([
      loadRealGlb('siege_ram'),
      loadRealGlb('siege_cannon'),
      loadRealGlb('siege_wheel'),
      loadRealGlb('siege_flag'),
      loadRealGlb('siege_ballista'),
    ]).then(([ramGltf, cannonGltf, wheelGltf, flagGltf, ballistaGltf]) => {
      if (this.isDisposed || !ramGltf) return;
      this.fallbackChassisGroup.visible = false;
      this.cannonBarrelGroup.visible = false;

      const ramInst = instantiateNormalizedGlb(ramGltf, {
        targetHeight: 2.05,
        rimProfile: 'HERO',
        rotationY: Math.PI / 2,
      });
      ramInst.wrapper.position.set(0, 0.16, 0);
      this.glbChassisGroup.add(ramInst.wrapper);

      if (cannonGltf) {
        const cannonInst = instantiateNormalizedGlb(cannonGltf, {
          targetHeight: 1.15,
          rimProfile: 'HERO',
          rotationY: Math.PI / 2,
        });
        cannonInst.wrapper.position.set(0.25, 0.05, 0);
        this.mainTurretPivot.position.set(0.15, 2.02, 0);
        this.mainTurretPivot.add(cannonInst.wrapper);
      }

      if (ballistaGltf) {
        const balInst = instantiateNormalizedGlb(ballistaGltf, {
          targetHeight: 0.92,
          rimProfile: 'HERO',
          rotationY: Math.PI / 2,
        });
        this.dorsalTurretPivot.position.set(-0.85, 2.05, 0);
        this.dorsalTurretPivot.add(balInst.wrapper);
      }

      if (wheelGltf) {
        const wheelPositions: Array<[number, number]> = [
          [0.98, 1.05],
          [0.98, -1.05],
          [-0.95, 1.05],
          [-0.95, -1.05],
        ];
        for (const [wx, wz] of wheelPositions) {
          const wInst = instantiateNormalizedGlb(wheelGltf, {
            targetHeight: 0.92,
            rimProfile: 'HERO',
          });
          const pivot = new THREE.Group();
          pivot.position.set(wx, 0.46, wz);
          wInst.wrapper.position.y = -0.46;
          pivot.add(wInst.wrapper);
          this.glbChassisGroup.add(pivot);
          this.wheels.push(pivot);
        }
      }

      if (flagGltf) {
        for (const fz of [-0.88, 0.88]) {
          const flagInst = instantiateNormalizedGlb(flagGltf, {
            targetHeight: 1.65,
            rimProfile: 'HERO',
          });
          flagInst.wrapper.position.set(-1.35, 1.62, fz);
          this.glbChassisGroup.add(flagInst.wrapper);
        }
      }

      this.glbMounted = true;
      noteActiveGlb('warrig', 1);
    });

    // 6. Rising Boiler Steam Plumes
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xd8e0ea,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), steamMat);
      this.chassis.add(puff);
      this.steamPuffs.push({ mesh: puff, phase: i * 0.65 });
    }

    // 7. Restrained Translucent Arcane Aegis Directional Shield Dome
    this.shieldMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.32,
      transparent: true,
      opacity: 0.13,
      roughness: 0.2,
      metalness: 0.15,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shieldDome = new THREE.Mesh(new THREE.SphereGeometry(2.3, 20, 14), this.shieldMat);
    this.shieldDome.position.y = 1.15;
    this.root.add(this.shieldDome);
  }

  private rebuildModularUpgrades(upgrades: WarRigState['upgrades']): void {
    const clearGroup = (g: THREE.Group) => {
      while (g.children.length > 0) {
        const c = g.children.pop()!;
        if (c instanceof THREE.Mesh) {
          c.geometry.dispose();
          safeDisposeMaterial(c.material);
        }
      }
    };
    clearGroup(this.ramGroup);
    clearGroup(this.cannonBarrelGroup);
    clearGroup(this.shieldPylonsGroup);
    clearGroup(this.engineStacksGroup);

    const tRam = upgrades.CHASSIS_RAM ?? 1;
    const tCan = upgrades.MAIN_CANNON ?? 1;
    const tShd = upgrades.TURRET_SHIELD ?? 1;
    const tEng = upgrades.STEAM_ENGINE ?? 1;

    const steelMat = makeMetalMat(tRam >= 4 ? 0xf59e0b : 0x64748b, 0.28, 0.88);
    const goldMat = makeMetalMat(0xf4c430, 0.22, 0.94, 0xd97706, tCan >= 4 ? 0.25 : 0.05);
    const crystalMat = makeMetalMat(0x38bdf8, 0.14, 0.35, 0x38bdf8, 0.9 + tShd * 0.2);

    // Part 1: Front Spiked Dozer Plow (scales width + spikes from Tier 1 -> Tier 5)
    const plowWidth = 1.8 + tRam * 0.16;
    const plow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.66 + tRam * 0.06, plowWidth), steelMat);
    plow.position.set(1.56, 0.62, 0);
    plow.rotation.z = -0.28;
    plow.castShadow = true;
    this.ramGroup.add(plow);
    const spikeCount = 2 + tRam;
    for (let i = 0; i < spikeCount; i++) {
      const z = ((i / Math.max(1, spikeCount - 1)) - 0.5) * (plowWidth - 0.25);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42 + tRam * 0.08, 5), goldMat);
      spike.rotation.z = -Math.PI / 2;
      spike.position.set(1.86 + tRam * 0.04, 0.52, z);
      this.ramGroup.add(spike);
    }

    // Part 2: Main Siege Cannon (grows from single 120mm mortar to Twin-Barrel Titan Siege Bertha)
    const barrelLen = 1.25 + tCan * 0.18;
    const barrelRad = 0.17 + tCan * 0.02;
    const offsets = tCan >= 4 ? [-0.18, 0.18] : [0];
    for (const oz of offsets) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(barrelRad, barrelRad * 1.18, barrelLen, 10), steelMat);
      barrel.rotation.z = -Math.PI / 2 + 0.14;
      barrel.position.set(0.65 + tCan * 0.08, 0.18, oz);
      barrel.castShadow = true;
      this.cannonBarrelGroup.add(barrel);

      const muzzle = new THREE.Mesh(new THREE.TorusGeometry(barrelRad * 1.12, 0.055, 8, 12), goldMat);
      muzzle.rotation.y = Math.PI / 2;
      muzzle.position.set(0.65 + barrelLen * 0.52, 0.25, oz);
      this.cannonBarrelGroup.add(muzzle);
    }

    // Part 3: Arcane Shield Emitter Pylons
    const pylonCount = tShd >= 3 ? 4 : 2;
    for (let i = 0; i < pylonCount; i++) {
      const ang = (i / pylonCount) * Math.PI * 2 + Math.PI / 4;
      const pylon = new THREE.Mesh(new THREE.OctahedronGeometry(0.15 + tShd * 0.02, 0), crystalMat);
      pylon.position.set(Math.cos(ang) * 0.95, 1.72 + tShd * 0.05, Math.sin(ang) * 0.72);
      pylon.layers.enable(BLOOM_LAYER);
      this.shieldPylonsGroup.add(pylon);
    }

    // Part 4: Twin Flanged Boiler Smokestacks with Brass Exhaust Collars
    const stackCount = 2;
    for (let i = 0; i < stackCount; i++) {
      const sz = i === 0 ? -0.52 : 0.52;
      const stackH = 0.95 + tEng * 0.12;
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.21, stackH, 10), goldMat);
      stack.position.set(-1.12, 1.78 + tEng * 0.06, sz);
      stack.castShadow = true;
      this.engineStacksGroup.add(stack);

      const flange = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 6, 12), steelMat);
      flange.rotation.x = Math.PI / 2;
      flange.position.set(-1.12, 1.78 + stackH * 0.48 + tEng * 0.06, sz);
      this.engineStacksGroup.add(flange);
    }
  }

  public sync(
    warRig: WarRigState,
    _specs: WarRigDerivedSpecs,
    dt: number,
    elapsedSec: number,
    targetPos?: { x: number; z: number } | null,
  ): void {
    this.root.visible = warRig.deployed;
    if (!warRig.deployed) return;

    const sig = `${warRig.upgrades.CHASSIS_RAM}-${warRig.upgrades.MAIN_CANNON}-${warRig.upgrades.TURRET_SHIELD}-${warRig.upgrades.STEAM_ENGINE}`;
    if (sig !== this.lastUpgradeSignature) {
      this.lastUpgradeSignature = sig;
      this.rebuildModularUpgrades(warRig.upgrades);
    }

    const damp = 1 - Math.exp(-12 * dt);
    this.root.position.x = THREE.MathUtils.lerp(this.root.position.x, warRig.pos.x, damp);
    this.root.position.z = THREE.MathUtils.lerp(this.root.position.z, warRig.pos.z, damp);
    this.chassis.rotation.y = THREE.MathUtils.lerp(this.chassis.rotation.y, -warRig.facingRad, damp);

    // Engine idle rumble + wheel & toothed brass cogwheel spin
    this.chassis.position.y = Math.sin(elapsedSec * 22) * 0.025;
    const spinRate = 2.5 + Math.abs(warRig.speedUps) * 1.4;
    for (const w of this.wheels) {
      if (this.glbMounted) {
        w.rotation.z -= dt * spinRate * 0.85;
      } else {
        w.rotation.y += dt * spinRate;
      }
    }
    for (const cog of this.cogs) {
      cog.rotation.z -= dt * spinRate * 0.9;
    }

    // Main turret aims toward active target
    if (targetPos) {
      const desired = -Math.atan2(targetPos.z - this.root.position.z, targetPos.x - this.root.position.x);
      this.mainTurretPivot.rotation.y = THREE.MathUtils.lerp(
        this.mainTurretPivot.rotation.y,
        desired - this.chassis.rotation.y,
        damp,
      );
    }
    this.dorsalTurretPivot.rotation.y = elapsedSec * 1.8;

    // Arcane Shield Dome visibility & pulse
    const shieldRatio = warRig.shieldHp / Math.max(1, warRig.maxShieldHp);
    this.shieldDome.visible = shieldRatio > 0.02;
    this.shieldMat.opacity = 0.08 + shieldRatio * 0.22 + Math.sin(elapsedSec * 5) * 0.03;

    // Rising boiler steam puffs
    for (const p of this.steamPuffs) {
      const cyc = ((elapsedSec * 1.1 + p.phase) % 2.0) / 2.0;
      p.mesh.position.set(-1.12 - cyc * 0.45, 2.35 + cyc * 1.4, -0.45 + Math.sin(cyc * 5 + p.phase) * 0.18);
      p.mesh.scale.setScalar(0.5 + cyc * 1.35);
    }
  }

  public dispose(): void {
    this.isDisposed = true;
    if (this.glbMounted) {
      this.glbMounted = false;
      noteActiveGlb('warrig', 0);
    }
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        safeDisposeMaterial(o.material);
      }
    });
  }
}

// =========================================================================
// 3. 3D ROYAL STABLES MOUNT ([Z]) WITH BARDING ARMOR
// =========================================================================

const MOUNT_PALETTE: Record<MountId, { coat: number; mane: number; accent: number; winged?: boolean }> = {
  dawnshire_steed: { coat: 0x8b5a2b, mane: 0x2b1d12, accent: 0xd4a442 },
  irondeep_ram: { coat: 0xd6d3d1, mane: 0x78716c, accent: 0xb45309 },
  royal_armored_destrier: { coat: 0xf1f5f9, mane: 0xe2e8f0, accent: 0x2563eb },
  sabertooth_stalker: { coat: 0x1e293b, mane: 0xf59e0b, accent: 0x38bdf8 },
  stormwing_gryphon: { coat: 0xf59e0b, mane: 0xfef3c7, accent: 0x0ea5e9, winged: true },
  dreadsteed_solar: { coat: 0x271936, mane: 0xff5400, accent: 0xfbbf24, winged: true },
};

export class Mount3DVisual {
  public readonly root = new THREE.Group();
  private readonly fallbackGroup = new THREE.Group();
  private readonly glbMountHolder = new THREE.Group();
  private readonly bodyMat: THREE.MeshStandardMaterial;
  private readonly bardingMat: THREE.MeshStandardMaterial;
  private readonly legs: THREE.Mesh[] = [];
  private readonly bardingMeshes: THREE.Mesh[] = [];
  private readonly wings: THREE.Mesh[] = [];
  private readonly rimProfile: RimLightProfile;
  private glbAnim: GlbSkeletalAnimController | null = null;
  private glbLoadedMountId: string = '';
  private glbCounted = false;
  private isDisposed = false;
  private lastMountId: MountId = 'dawnshire_steed';

  constructor(rimProfile: RimLightProfile = 'HERO') {
    this.rimProfile = rimProfile;
    this.root.name = 'RoyalStablesMount';
    this.root.visible = false;
    this.root.add(this.fallbackGroup);
    this.root.add(this.glbMountHolder);

    // Grounded contact shadow disc so the steed feels firmly planted
    if (typeof document !== 'undefined') {
      const shadowTex = createContactShadowTexture();
      const shadowDisc = new THREE.Mesh(
        new THREE.CircleGeometry(1.18, 20),
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: rimProfile === 'FELLOW' ? 0.58 : 0.74,
          depthWrite: false,
        }),
      );
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.y = 0.02;
      this.root.add(shadowDisc);
    }

    this.bodyMat = makeMetalMat(0x7c5028, 0.74, 0.08, 0x000000, 0, 'FUR', rimProfile);
    this.bardingMat = makeMetalMat(0xd4a43f, 0.24, 0.9, 0x000000, 0, 'PLATE', rimProfile);
    const steelBardingMat = makeMetalMat(0x64748b, 0.3, 0.86, 0x000000, 0, 'PLATE', rimProfile);
    const caparisonMat = makeMetalMat(0x1d4ed8, 0.78, 0.08, 0x0a1c4a, 0.08, 'CLOTH', rimProfile);
    const leatherMat = makeMetalMat(0x3f2414, 0.82, 0.12, 0x000000, 0, 'WOOD', rimProfile);
    const maneMat = makeMetalMat(0x281c12, 0.84, 0.05, 0x000000, 0, 'FUR', rimProfile);
    const hoofMat = makeMetalMat(0x1e2026, 0.52, 0.42, 0x000000, 0, 'NONE', rimProfile);
    const eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // 1. Fallback horse silhouette (replaced immediately once real Quaternius GLB mounts)
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.56, 0.54), this.bodyMat);
    barrel.position.set(-0.02, 0.94, 0);
    barrel.castShadow = true;
    this.fallbackGroup.add(barrel);

    // Tapered broad chest prow + sloped muscular hindquarters
    const chestBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.52, 6), this.bodyMat);
    chestBlock.rotation.z = Math.PI / 2 - 0.18;
    chestBlock.position.set(0.42, 0.98, 0);
    chestBlock.scale.set(1.0, 1.0, 0.92);
    chestBlock.castShadow = true;
    this.fallbackGroup.add(chestBlock);

    const croupBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.5, 6), this.bodyMat);
    croupBlock.rotation.z = Math.PI / 2 + 0.14;
    croupBlock.position.set(-0.48, 0.96, 0);
    croupBlock.scale.set(1.0, 1.0, 0.94);
    croupBlock.castShadow = true;
    this.fallbackGroup.add(croupBlock);

    const caparisonTop = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.12, 0.62), caparisonMat);
    caparisonTop.position.set(-0.04, 1.19, 0);
    this.fallbackGroup.add(caparisonTop);

    for (const side of [-1, 1]) {
      const flankCloth = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.48, 0.055), caparisonMat);
      flankCloth.position.set(-0.04, 0.94, side * 0.31);
      flankCloth.rotation.x = side * -0.1;
      flankCloth.castShadow = true;
      this.fallbackGroup.add(flankCloth);

      const goldHem = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.065, 0.065), this.bardingMat);
      goldHem.position.set(-0.04, 0.71, side * 0.335);
      this.fallbackGroup.add(goldHem);

      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), this.bardingMat);
      crest.scale.set(1.0, 1.15, 0.35);
      crest.position.set(-0.28, 0.94, side * 0.35);
      this.fallbackGroup.add(crest);
    }

    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.48), caparisonMat);
    frontApron.position.set(0.66, 0.88, 0);
    frontApron.rotation.z = 0.24;
    this.fallbackGroup.add(frontApron);
    const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.065, 0.5), this.bardingMat);
    frontTrim.position.set(0.71, 0.67, 0);
    this.fallbackGroup.add(frontTrim);

    const neckLower = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.46, 6), this.bodyMat);
    neckLower.position.set(0.54, 1.24, 0);
    neckLower.rotation.z = -0.46;
    neckLower.castShadow = true;
    this.fallbackGroup.add(neckLower);

    const neckUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.34, 6), this.bodyMat);
    neckUpper.position.set(0.69, 1.48, 0);
    neckUpper.rotation.z = -0.28;
    neckUpper.castShadow = true;
    this.fallbackGroup.add(neckUpper);

    for (let mi = 0; mi < 4; mi++) {
      const t = mi / 3;
      const tuft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.09), maneMat);
      tuft.position.set(0.42 + t * 0.24, 1.22 + t * 0.38, 0);
      tuft.rotation.z = -0.45 + t * 0.2;
      this.fallbackGroup.add(tuft);
    }

    const tailUpper = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 5), maneMat);
    tailUpper.position.set(-0.78, 0.86, 0);
    tailUpper.rotation.z = 0.56;
    this.fallbackGroup.add(tailUpper);
    const tailLower = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.54, 5), maneMat);
    tailLower.position.set(-0.92, 0.52, 0);
    tailLower.rotation.z = 0.18;
    this.fallbackGroup.add(tailLower);

    const headGroup = new THREE.Group();
    headGroup.position.set(0.79, 1.62, 0);
    headGroup.rotation.z = -0.34;
    this.fallbackGroup.add(headGroup);

    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.22), this.bodyMat);
    cranium.castShadow = true;
    headGroup.add(cranium);

    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.125, 0.34, 6), this.bodyMat);
    snout.rotation.z = Math.PI / 2;
    snout.position.set(0.24, -0.04, 0);
    snout.scale.set(1.0, 1.0, 0.84);
    headGroup.add(snout);

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.15), this.bodyMat);
    jaw.position.set(0.14, -0.1, 0);
    headGroup.add(jaw);

    for (const ez of [-0.085, 0.085]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.18, 4), this.bodyMat);
      ear.position.set(-0.06, 0.18, ez);
      ear.rotation.z = 0.2;
      headGroup.add(ear);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.036, 0.03), eyeGlowMat);
      eye.position.set(0.08, 0.04, ez * 1.32);
      headGroup.add(eye);
    }

    const saddleSeat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.62), leatherMat);
    saddleSeat.position.set(-0.02, 1.27, 0);
    this.fallbackGroup.add(saddleSeat);
    const cantle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.24, 0.58), leatherMat);
    cantle.position.set(-0.27, 1.38, 0);
    cantle.rotation.z = 0.24;
    this.fallbackGroup.add(cantle);
    const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.52), this.bardingMat);
    pommel.position.set(0.24, 1.36, 0);
    this.fallbackGroup.add(pommel);
    for (const sz of [-0.36, 0.36]) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.14), leatherMat);
      bag.position.set(-0.25, 1.06, sz);
      this.fallbackGroup.add(bag);
    }
    for (const rz of [-0.14, 0.14]) {
      const reinCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.98, 1.48, rz * 0.72),
        new THREE.Vector3(0.62, 1.28, rz * 1.45),
        new THREE.Vector3(0.22, 1.38, rz * 1.12),
      ]);
      const rein = new THREE.Mesh(new THREE.TubeGeometry(reinCurve, 8, 0.016, 5, false), leatherMat);
      this.fallbackGroup.add(rein);
    }

    for (const [lx, lz, isFront] of [
      [0.44, 0.2, true],
      [0.44, -0.2, true],
      [-0.48, 0.21, false],
      [-0.48, -0.21, false],
    ] as Array<[number, number, boolean]>) {
      const legRoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.14), this.bodyMat);
      legRoot.position.set(lx, 0.62, lz);
      legRoot.castShadow = true;

      const knee = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.12), steelBardingMat);
      knee.position.set(isFront ? 0.02 : -0.02, -0.2, 0);
      legRoot.add(knee);

      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.36, 6), this.bodyMat);
      cannon.position.set(isFront ? 0.01 : -0.04, -0.39, 0);
      cannon.castShadow = true;
      legRoot.add(cannon);

      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 0.12, 6), hoofMat);
      hoof.position.set(isFront ? 0.03 : -0.02, -0.56, 0);
      legRoot.add(hoof);

      this.fallbackGroup.add(legRoot);
      this.legs.push(legRoot);
    }

    const chestBarding = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.48, 6), steelBardingMat);
    chestBarding.rotation.z = Math.PI / 2 - 0.14;
    chestBarding.position.set(0.5, 1.0, 0);
    chestBarding.scale.set(0.95, 1.0, 1.02);
    this.fallbackGroup.add(chestBarding);
    this.bardingMeshes.push(chestBarding);

    const chestMedallion = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), this.bardingMat);
    chestMedallion.position.set(0.73, 0.98, 0);
    chestMedallion.scale.set(0.45, 1.1, 1.0);
    this.fallbackGroup.add(chestMedallion);
    this.bardingMeshes.push(chestMedallion);

    const chamfron = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.18), this.bardingMat);
    chamfron.position.set(0.14, 0.11, 0);
    chamfron.rotation.z = -0.14;
    headGroup.add(chamfron);
    this.bardingMeshes.push(chamfron);

    const browSpike = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 5), this.bardingMat);
    browSpike.position.set(0.08, 0.2, 0);
    browSpike.rotation.z = -0.45;
    headGroup.add(browSpike);
    this.bardingMeshes.push(browSpike);

    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.15, 5), this.bardingMat);
      wing.rotation.x = side * (Math.PI / 2);
      wing.scale.set(1.0, 1.0, 0.22);
      wing.position.set(0.04, 1.28, side * 0.62);
      wing.visible = false;
      this.fallbackGroup.add(wing);
      this.wings.push(wing);
    }

    // Load default real Quaternius animated Warhorse GLB right away!
    this.loadRealMountGlb('dawnshire_steed');
  }

  private loadRealMountGlb(mountId: MountId): void {
    if (this.glbLoadedMountId === mountId) return;
    this.glbLoadedMountId = mountId;
    const spec = resolveMountGlbId(mountId);
    void loadRealGlb(spec.glbId).then((gltf) => {
      if (this.isDisposed || !gltf || this.glbLoadedMountId !== mountId) return;
      while (this.glbMountHolder.children.length > 0) {
        this.glbMountHolder.remove(this.glbMountHolder.children[0]);
      }
      const inst = instantiateNormalizedGlb(gltf, {
        targetHeight: spec.targetHeight,
        rimProfile: this.rimProfile,
        isSkinned: true,
        rotationY: Math.PI / 2,
        tintHex: spec.tintHex,
        tintStrength: spec.tintStrength,
      });
      inst.wrapper.position.x = 0.08;
      this.fallbackGroup.visible = false;
      this.glbMountHolder.add(inst.wrapper);
      if (inst.animations.length > 0) {
        const ctrl = new GlbSkeletalAnimController(inst.modelRoot, inst.animations);
        ctrl.playState('RUN');
        this.glbAnim = ctrl;
      } else {
        this.glbAnim = null;
      }
      if (!this.glbCounted) {
        this.glbCounted = true;
        noteActiveGlb('mount', 1);
      }
    });
  }

  public sync(
    stables: MountsAndPetsState['stables'],
    mcPos: { x: number; z: number },
    mcFacing: number,
    dt: number,
    elapsedSec: number,
  ): void {
    this.root.visible = stables.mounted;
    if (!stables.mounted) return;

    if (stables.activeMountId !== this.lastMountId) {
      this.lastMountId = stables.activeMountId;
      const pal = MOUNT_PALETTE[stables.activeMountId] ?? MOUNT_PALETTE.dawnshire_steed;
      this.bodyMat.color.setHex(pal.coat);
      this.bardingMat.color.setHex(pal.accent);
      for (const w of this.wings) w.visible = Boolean(pal.winged);
      this.loadRealMountGlb(stables.activeMountId);
    }

    const totalBarding =
      stables.barding.SADDLE + stables.barding.BARDING_ARMOR + stables.barding.HORSESHOES;
    for (let i = 0; i < this.bardingMeshes.length; i++) {
      this.bardingMeshes[i].visible = totalBarding >= i + 1;
    }

    const prevX = this.root.position.x;
    const prevZ = this.root.position.z;
    const damp = 1 - Math.exp(-14 * dt);
    this.root.position.x = THREE.MathUtils.lerp(this.root.position.x, mcPos.x, damp);
    this.root.position.z = THREE.MathUtils.lerp(this.root.position.z, mcPos.z, damp);
    this.root.rotation.y = THREE.MathUtils.lerp(this.root.rotation.y, mcFacing - Math.PI / 2, damp);

    const moveStep = Math.hypot(this.root.position.x - prevX, this.root.position.z - prevZ) / Math.max(dt, 0.008);
    if (this.glbAnim) {
      this.root.position.y = 0;
      this.glbAnim.playState(moveStep > 0.35 || stables.chargeActiveTicks > 0 ? 'RUN' : 'IDLE');
      this.glbAnim.update(dt * (stables.chargeActiveTicks > 0 ? 1.45 : 1.0));
    } else {
      const speed = stables.chargeActiveTicks > 0 ? 18 : 11;
      this.root.position.y = Math.abs(Math.sin(elapsedSec * speed)) * 0.14;
      for (let i = 0; i < this.legs.length; i++) {
        const phase = i < 2 ? 0 : Math.PI;
        this.legs[i].rotation.z = Math.sin(elapsedSec * speed + phase + (i % 2) * 0.5) * 0.55;
      }
      for (let i = 0; i < this.wings.length; i++) {
        if (this.wings[i].visible) {
          const s = i === 0 ? -1 : 1;
          this.wings[i].rotation.x = s * (0.25 + Math.sin(elapsedSec * 7.5) * 0.45);
        }
      }
    }
  }

  public dispose(): void {
    this.isDisposed = true;
    if (this.glbCounted) {
      this.glbCounted = false;
      noteActiveGlb('mount', -1);
    }
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        safeDisposeMaterial(o.material);
      }
    });
  }
}

// =========================================================================
// 4. 3D 3-STAGE EVOLVING GUARDIAN COMBAT PET & GLOWING LOOT ORBS
// =========================================================================

const PET_COLORS: Record<PetSpeciesId, { body: number; accent: number }> = {
  timber_wolf_pup: { body: 0x78716c, accent: 0x38bdf8 },
  arcane_owl: { body: 0x4f46e5, accent: 0x67e8f9 },
  iron_boar: { body: 0x57534e, accent: 0xf59e0b },
  emerald_whelp: { body: 0x10b981, accent: 0xfde047 },
  shadow_panther: { body: 0x1e1b4b, accent: 0xc084fc },
  phoenix_hatchling: { body: 0xea580c, accent: 0xfef08a },
};

export class GuardianPet3DVisual {
  public readonly root = new THREE.Group();
  private readonly petBody = new THREE.Group();
  private readonly fallbackPetGroup = new THREE.Group();
  private readonly glbPetHolder = new THREE.Group();
  private readonly bodyMat: THREE.MeshStandardMaterial;
  private readonly accentMat: THREE.MeshStandardMaterial;
  private readonly stage3Crown: THREE.Mesh;
  private readonly orbMeshes = new Map<string, THREE.Mesh>();
  private readonly orbGeo = new THREE.OctahedronGeometry(0.24, 1);
  private readonly orbMat = new THREE.MeshStandardMaterial({
    color: 0xffd75e,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.15,
    metalness: 0.6,
  });
  private readonly sceneRef: THREE.Scene;
  private glbAnim: GlbSkeletalAnimController | null = null;
  private glbLoadedSpecies = '';
  private glbCounted = false;
  private isDisposed = false;
  private lastSpecies: PetSpeciesId = 'timber_wolf_pup';

  constructor(scene: THREE.Scene) {
    this.sceneRef = scene;
    this.root.name = 'GuardianCombatPet';
    this.root.add(this.petBody);
    this.petBody.add(this.fallbackPetGroup);
    this.petBody.add(this.glbPetHolder);

    if (typeof document !== 'undefined') {
      const shadowTex = createContactShadowTexture();
      const shadowDisc = new THREE.Mesh(
        new THREE.CircleGeometry(0.74, 18),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.65, depthWrite: false }),
      );
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.y = 0.02;
      this.root.add(shadowDisc);
    }

    this.bodyMat = makeMetalMat(0x78716c, 0.62, 0.15);
    this.accentMat = makeMetalMat(0x38bdf8, 0.22, 0.65, 0x38bdf8, 0.85);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.48, 5, 8), this.bodyMat);
    torso.rotation.z = Math.PI / 2;
    torso.position.y = 0.42;
    torso.castShadow = true;
    this.fallbackPetGroup.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), this.bodyMat);
    head.position.set(0.38, 0.62, 0);
    head.castShadow = true;
    this.fallbackPetGroup.add(head);

    for (const ez of [-0.11, 0.11]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 5), this.accentMat);
      ear.position.set(0.34, 0.84, ez);
      this.fallbackPetGroup.add(ear);
    }

    const maneRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 6, 12), this.accentMat);
    maneRing.rotation.y = Math.PI / 2;
    maneRing.position.set(0.22, 0.56, 0);
    maneRing.layers.enable(BLOOM_LAYER);
    this.fallbackPetGroup.add(maneRing);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 6), this.accentMat);
    tail.rotation.z = 1.0;
    tail.position.set(-0.46, 0.56, 0);
    this.fallbackPetGroup.add(tail);

    // Stage 3 Alpha Sovereign Floating Crown Halo
    this.stage3Crown = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 6, 16), this.accentMat);
    this.stage3Crown.rotation.x = Math.PI / 2;
    this.stage3Crown.position.set(0.2, 1.18, 0);
    this.stage3Crown.layers.enable(BLOOM_LAYER);
    this.stage3Crown.visible = false;
    this.petBody.add(this.stage3Crown);

    this.loadRealPetGlb('timber_wolf_pup');
  }

  private loadRealPetGlb(speciesId: PetSpeciesId): void {
    if (this.glbLoadedSpecies === speciesId) return;
    this.glbLoadedSpecies = speciesId;
    const spec = resolvePetGlbId(speciesId);
    void loadRealGlb(spec.glbId).then((gltf) => {
      if (this.isDisposed || !gltf || this.glbLoadedSpecies !== speciesId) return;
      while (this.glbPetHolder.children.length > 0) {
        this.glbPetHolder.remove(this.glbPetHolder.children[0]);
      }
      const inst = instantiateNormalizedGlb(gltf, {
        targetHeight: spec.baseHeight,
        rimProfile: 'HERO',
        isSkinned: true,
        rotationY: Math.PI / 2,
        tintHex: spec.tintHex,
        tintStrength: spec.tintStrength,
      });
      this.fallbackPetGroup.visible = false;
      this.glbPetHolder.add(inst.wrapper);
      if (inst.animations.length > 0) {
        const ctrl = new GlbSkeletalAnimController(inst.modelRoot, inst.animations);
        ctrl.playState('RUN');
        this.glbAnim = ctrl;
      } else {
        this.glbAnim = null;
      }
      if (!this.glbCounted) {
        this.glbCounted = true;
        noteActiveGlb('pet', 1);
      }
    });
  }

  public sync(pet: MountsAndPetsState['pet'], dt: number, elapsedSec: number): void {
    if (pet.activePetId !== this.lastSpecies) {
      this.lastSpecies = pet.activePetId;
      const pal = PET_COLORS[pet.activePetId] ?? PET_COLORS.timber_wolf_pup;
      this.bodyMat.color.setHex(pal.body);
      this.accentMat.color.setHex(pal.accent);
      this.accentMat.emissive.setHex(pal.accent);
      this.loadRealPetGlb(pet.activePetId);
    }

    const stageScale: Record<PetEvolutionStage, number> = { 1: 0.78, 2: 1.05, 3: 1.38 };
    const targetScale = stageScale[pet.stage] ?? 1.0;
    const damp = 1 - Math.exp(-10 * dt);
    this.petBody.scale.setScalar(THREE.MathUtils.lerp(this.petBody.scale.x, targetScale, damp));
    this.stage3Crown.visible = pet.stage === 3;
    if (this.stage3Crown.visible) {
      this.stage3Crown.rotation.z = elapsedSec * 2.4;
    }

    const dx = pet.pos.x - this.root.position.x;
    const dz = pet.pos.z - this.root.position.z;
    const dist = Math.hypot(dx, dz);
    this.root.position.x = THREE.MathUtils.lerp(this.root.position.x, pet.pos.x, damp);
    this.root.position.z = THREE.MathUtils.lerp(this.root.position.z, pet.pos.z, damp);
    if (dist > 0.02) {
      this.root.rotation.y = Math.atan2(-dz, dx);
    }
    if (this.glbAnim) {
      this.petBody.position.y = 0;
      this.glbAnim.playState(dist > 0.08 ? 'RUN' : 'IDLE');
      this.glbAnim.update(dt);
    } else {
      this.petBody.position.y = Math.abs(Math.sin(elapsedSec * 9.5)) * 0.12;
    }

    // Sync glowing ground Loot Orbs waiting to be fetched!
    const activeOrbIds = new Set<string>();
    for (const orb of pet.pendingLootOrbs) {
      activeOrbIds.add(orb.id);
      let mesh = this.orbMeshes.get(orb.id);
      if (!mesh) {
        mesh = new THREE.Mesh(this.orbGeo, this.orbMat);
        mesh.layers.enable(BLOOM_LAYER);
        this.sceneRef.add(mesh);
        this.orbMeshes.set(orb.id, mesh);
      }
      mesh.position.set(orb.x, 0.45 + Math.sin(elapsedSec * 5 + orb.x) * 0.14, orb.z);
      mesh.rotation.y = elapsedSec * 2.8;
    }
    for (const [id, mesh] of this.orbMeshes.entries()) {
      if (!activeOrbIds.has(id)) {
        this.sceneRef.remove(mesh);
        this.orbMeshes.delete(id);
      }
    }
  }

  public dispose(): void {
    this.isDisposed = true;
    if (this.glbCounted) {
      this.glbCounted = false;
      noteActiveGlb('pet', -1);
    }
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        safeDisposeMaterial(o.material);
      }
    });
    for (const m of this.orbMeshes.values()) this.sceneRef.remove(m);
    this.orbMeshes.clear();
    this.orbGeo.dispose();
    this.orbMat.dispose();
  }
}

// =========================================================================
// 5. 3D DESTRUCTIBLE FORTIFIED SIEGE GATE (KAYKIT DUNGEON REMASTERED GLB)
// =========================================================================

export class SiegeGate3DVisual {
  public readonly root = new THREE.Group();
  private readonly fallbackGroup = new THREE.Group();
  private readonly leftDoor: THREE.Mesh;
  private readonly rightDoor: THREE.Mesh;
  private readonly crackGlowMat: THREE.MeshStandardMaterial;
  private glbGateObj: THREE.Object3D | null = null;
  private isDisposed = false;

  constructor() {
    this.root.name = 'FortifiedSiegeGate';
    this.root.visible = false;
    this.root.add(this.fallbackGroup);

    const stoneMat = makeMetalMat(0x475569, 0.85, 0.1);
    const ironWoodMat = makeMetalMat(0x5c3a21, 0.72, 0.25);
    this.crackGlowMat = makeMetalMat(0xff5500, 0.3, 0.2, 0xff4500, 0);

    for (const z of [-2.4, 2.4]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 4.4, 8), stoneMat);
      tower.position.set(0, 2.2, z);
      tower.castShadow = true;
      this.fallbackGroup.add(tower);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 5.2), stoneMat);
    lintel.position.set(0, 4.1, 0);
    this.fallbackGroup.add(lintel);

    this.leftDoor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.6, 1.85), ironWoodMat);
    this.leftDoor.position.set(0, 1.8, -0.95);
    this.leftDoor.castShadow = true;
    this.fallbackGroup.add(this.leftDoor);

    this.rightDoor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.6, 1.85), ironWoodMat);
    this.rightDoor.position.set(0, 1.8, 0.95);
    this.rightDoor.castShadow = true;
    this.fallbackGroup.add(this.rightDoor);

    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.48, 3.2, 0.16), this.crackGlowMat);
    seam.position.set(-0.08, 1.8, 0);
    seam.layers.enable(BLOOM_LAYER);
    this.root.add(seam);

    // Mount authentic KayKit Dungeon Remastered gated stone wall + flanking walls + lit torches + banners!
    void Promise.all([
      loadRealGlb('prop_wall_gated'),
      loadRealGlb('prop_wall_stone'),
      loadRealGlb('prop_torch_lit'),
      loadRealGlb('prop_banner_red'),
    ]).then(([gateGltf, wallGltf, torchGltf, bannerGltf]) => {
      if (this.isDisposed || !gateGltf) return;
      this.fallbackGroup.visible = false;

      const gateInst = instantiateNormalizedGlb(gateGltf, {
        targetHeight: 4.8,
        rimProfile: 'PROP',
        rotationY: Math.PI / 2,
      });
      this.glbGateObj = gateInst.wrapper;
      this.root.add(gateInst.wrapper);

      if (wallGltf) {
        for (const wz of [-4.2, 4.2]) {
          const wInst = instantiateNormalizedGlb(wallGltf, {
            targetHeight: 4.4,
            rimProfile: 'PROP',
            rotationY: Math.PI / 2,
          });
          wInst.wrapper.position.set(0, 0, wz);
          this.root.add(wInst.wrapper);
        }
      }
      if (torchGltf) {
        for (const tz of [-2.2, 2.2]) {
          const tInst = instantiateNormalizedGlb(torchGltf, {
            targetHeight: 1.5,
            rimProfile: 'PROP',
          });
          tInst.wrapper.position.set(-0.7, 2.1, tz);
          this.root.add(tInst.wrapper);
        }
      }
      if (bannerGltf) {
        for (const bz of [-3.4, 3.4]) {
          const bInst = instantiateNormalizedGlb(bannerGltf, {
            targetHeight: 2.3,
            rimProfile: 'PROP',
            rotationY: -Math.PI / 2,
          });
          bInst.wrapper.position.set(-0.68, 1.65, bz);
          this.root.add(bInst.wrapper);
        }
      }
      noteActiveGlb('prop', 1);
    });
  }

  public sync(siege: ActiveSiegeInvasion | null, dt: number): void {
    this.root.visible = Boolean(siege && !siege.completed && !siege.failed);
    if (!siege || !this.root.visible) return;

    this.root.position.set(siege.gatePos.x, 0, siege.gatePos.z);
    const damp = 1 - Math.exp(-8 * dt);

    if (siege.gateStage === 'COLLAPSED') {
      this.leftDoor.rotation.y = THREE.MathUtils.lerp(this.leftDoor.rotation.y, 1.35, damp);
      this.rightDoor.rotation.y = THREE.MathUtils.lerp(this.rightDoor.rotation.y, -1.35, damp);
      this.leftDoor.position.y = THREE.MathUtils.lerp(this.leftDoor.position.y, 0.55, damp);
      this.rightDoor.position.y = THREE.MathUtils.lerp(this.rightDoor.position.y, 0.55, damp);
      if (this.glbGateObj) this.glbGateObj.position.y = THREE.MathUtils.lerp(this.glbGateObj.position.y, -2.2, damp);
      this.crackGlowMat.emissiveIntensity = 1.6;
    } else if (siege.gateStage === 'BREACHED') {
      this.leftDoor.rotation.y = THREE.MathUtils.lerp(this.leftDoor.rotation.y, 0.42, damp);
      this.rightDoor.rotation.y = THREE.MathUtils.lerp(this.rightDoor.rotation.y, -0.42, damp);
      if (this.glbGateObj) this.glbGateObj.position.y = THREE.MathUtils.lerp(this.glbGateObj.position.y, -0.6, damp);
      this.crackGlowMat.emissiveIntensity = 1.1;
    } else if (siege.gateStage === 'CRACKED') {
      this.leftDoor.rotation.y = THREE.MathUtils.lerp(this.leftDoor.rotation.y, 0.12, damp);
      this.rightDoor.rotation.y = THREE.MathUtils.lerp(this.rightDoor.rotation.y, -0.12, damp);
      this.crackGlowMat.emissiveIntensity = 0.55;
    } else {
      this.leftDoor.rotation.y = 0;
      this.rightDoor.rotation.y = 0;
      this.leftDoor.position.y = 1.8;
      this.rightDoor.position.y = 1.8;
      if (this.glbGateObj) this.glbGateObj.position.y = 0;
      this.crackGlowMat.emissiveIntensity = 0.05;
    }
  }

  public dispose(): void {
    this.isDisposed = true;
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        safeDisposeMaterial(o.material);
      }
    });
  }
}

export { _tmpVec, _tmpVec2 };
