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
import { makeSotaMaterial, type SotaSurfaceKind } from './sotaMaterials';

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
): THREE.MeshStandardMaterial {
  return makeSotaMaterial(
    color,
    roughness,
    metalness,
    surface,
    emissive,
    Math.min(emissiveIntensity, 0.55),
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

  public update(dt: number, elapsedSec: number, worldX: number, worldZ: number, facingY: number): void {
    const stepDt = Math.min(dt, 0.033);
    if (!this.initialized) {
      this.lastWorldX = worldX;
      this.lastWorldZ = worldZ;
      this.initialized = true;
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
): { cape: VerletCapeRig; pauldronsGroup: THREE.Group } {
  const palette = CLASS_CAPE_COLORS[classId] ?? CLASS_CAPE_COLORS.DAWNBRINGER;
  const pauldronsGroup = new THREE.Group();
  pauldronsGroup.name = 'WarcraftLayeredPauldrons';

  const plateMat = makeMetalMat(palette.primary, 0.3, 0.78, 0x000000, 0, 'PLATE');
  const trimMat = makeMetalMat(palette.trim, 0.26, 0.88, 0x000000, 0, 'PLATE');
  const gemMat = makeMetalMat(palette.trim, 0.18, 0.35, palette.trim, 0.38, 'NONE');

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

    // Layer 2: Oversized flared outer crest plate
    const outerPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.31, 0.16, 8, 1, false, 0, Math.PI),
      trimMat,
    );
    outerPlate.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    outerPlate.position.set(side * 0.04, 0.06, 0);
    outerPlate.castShadow = true;
    shoulder.add(outerPlate);

    // Layer 3: Sculpted heroic horn / wing finial + glowing rune gem
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 5), trimMat);
    finial.position.set(side * 0.12, 0.22, 0);
    finial.rotation.z = -side * 0.42;
    shoulder.add(finial);

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), gemMat);
    gem.position.set(side * 0.18, 0.08, 0.12);
    gem.layers.enable(BLOOM_LAYER);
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
  private readonly mainTurretPivot = new THREE.Group();
  private readonly dorsalTurretPivot = new THREE.Group();
  private readonly shieldDome: THREE.Mesh;
  private readonly shieldMat: THREE.MeshStandardMaterial;
  private readonly wheels: THREE.Mesh[] = [];
  private readonly steamPuffs: Array<{ mesh: THREE.Mesh; phase: number }> = [];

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

    const ironMat = makeMetalMat(0x3a4352, 0.44, 0.8, 0x000000, 0, 'RIVETED');
    const brassMat = makeMetalMat(0xc89a38, 0.28, 0.88, 0x000000, 0, 'PLATE');
    const darkSteelMat = makeMetalMat(0x1e242e, 0.54, 0.74, 0x000000, 0, 'RIVETED');
    const furnaceMat = makeMetalMat(0xf97316, 0.25, 0.2, 0xea580c, 0.65, 'NONE');

    // 1. Primary Riveted Armored Hull + Sloped Front Glacis Plate
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.72, 1.95), ironMat);
    lowerHull.position.y = 0.78;
    lowerHull.castShadow = true;
    lowerHull.receiveShadow = true;
    this.chassis.add(lowerHull);

    const glacis = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.58, 1.88), ironMat);
    glacis.position.set(1.36, 0.94, 0);
    glacis.rotation.z = -0.58;
    glacis.castShadow = true;
    this.chassis.add(glacis);

    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.58, 1.62), ironMat);
    upperDeck.position.set(-0.12, 1.38, 0);
    upperDeck.castShadow = true;
    this.chassis.add(upperDeck);

    // Brass trim rails + glowing front boiler grate
    const trimRail = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.12, 2.02), brassMat);
    trimRail.position.y = 1.12;
    this.chassis.add(trimRail);

    const firebox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.92), furnaceMat);
    firebox.position.set(1.28, 0.78, 0);
    this.chassis.add(firebox);

    // 2. Dual Armored Tread Assemblies & 6 Rotating Wheels
    for (const sideZ of [-1.06, 1.06]) {
      const treadGuard = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.34, 0.38), darkSteelMat);
      treadGuard.position.set(0, 0.62, sideZ);
      this.chassis.add(treadGuard);

      for (const wx of [-0.95, 0, 0.95]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.34, 14), brassMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.38, sideZ);
        wheel.castShadow = true;
        this.chassis.add(wheel);
        this.wheels.push(wheel);
      }
    }

    // 3. Main Siege Cannon Turret (rotates toward target)
    this.mainTurretPivot.position.set(0.1, 1.72, 0);
    const turretCupola = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.82, 0.52, 12), ironMat);
    turretCupola.castShadow = true;
    this.mainTurretPivot.add(turretCupola);
    const hatchRim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 8, 14), brassMat);
    hatchRim.rotation.x = Math.PI / 2;
    hatchRim.position.y = 0.27;
    this.mainTurretPivot.add(hatchRim);
    this.mainTurretPivot.add(this.cannonBarrelGroup);
    this.chassis.add(this.mainTurretPivot);

    // 4. Dorsal Twin Gatling Crossbow Turret (rotates 360°)
    this.dorsalTurretPivot.position.set(-0.72, 1.98, 0.38);
    const dorsalBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.24, 10), brassMat);
    this.dorsalTurretPivot.add(dorsalBase);
    for (const dz of [-0.1, 0.1]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.72, 8), darkSteelMat);
      barrel.rotation.z = -Math.PI / 2;
      barrel.position.set(0.35, 0.08, dz);
      this.dorsalTurretPivot.add(barrel);
    }
    this.chassis.add(this.dorsalTurretPivot);

    // 5. Modular Garage Upgrade Containers
    this.chassis.add(this.ramGroup);
    this.chassis.add(this.shieldPylonsGroup);
    this.chassis.add(this.engineStacksGroup);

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
          if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
          else c.material.dispose();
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

    // Part 4: Boiler Smokestacks & Reactor Thrusters
    const stackCount = tEng >= 3 ? 2 : 1;
    for (let i = 0; i < stackCount; i++) {
      const sz = stackCount === 1 ? -0.45 : (i === 0 ? -0.52 : 0.52);
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.95 + tEng * 0.12, 8), goldMat);
      stack.position.set(-1.12, 1.82 + tEng * 0.06, sz);
      stack.castShadow = true;
      this.engineStacksGroup.add(stack);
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

    // Engine idle rumble + wheel spin
    this.chassis.position.y = Math.sin(elapsedSec * 22) * 0.025;
    for (const w of this.wheels) {
      w.rotation.y += dt * (2.5 + Math.abs(warRig.speedUps) * 1.4);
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
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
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
  private readonly bodyMat: THREE.MeshStandardMaterial;
  private readonly bardingMat: THREE.MeshStandardMaterial;
  private readonly legs: THREE.Mesh[] = [];
  private readonly bardingMeshes: THREE.Mesh[] = [];
  private readonly wings: THREE.Mesh[] = [];
  private lastMountId: MountId = 'dawnshire_steed';

  constructor() {
    this.root.name = 'RoyalStablesMount';
    this.root.visible = false;

    this.bodyMat = makeMetalMat(0x7c5028, 0.78, 0.06, 0x000000, 0, 'FUR');
    this.bardingMat = makeMetalMat(0xc89a38, 0.28, 0.88, 0x000000, 0, 'PLATE');
    const maneMat = makeMetalMat(0x281c12, 0.84, 0.05, 0x000000, 0, 'FUR');
    const hoofMat = makeMetalMat(0x242428, 0.68, 0.22, 0x000000, 0, 'NONE');

    // SOTA Organic Sculpted Warhorse: ribcage, rump, arched neck, tapered muzzle, ears, mane & tail
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.92, 8, 14), this.bodyMat);
    torso.rotation.z = Math.PI / 2;
    torso.position.set(0, 0.92, 0);
    torso.castShadow = true;
    this.root.add(torso);

    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.44, 8, 12), this.bodyMat);
    neck.position.set(0.58, 1.24, 0);
    neck.rotation.z = -0.48;
    neck.castShadow = true;
    this.root.add(neck);

    // Sculpted mane crest + flowing tail
    const mane = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.42, 6, 8), maneMat);
    mane.position.set(0.45, 1.34, 0);
    mane.rotation.z = -0.48;
    this.root.add(mane);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.62, 8), maneMat);
    tail.position.set(-0.78, 0.74, 0);
    tail.rotation.z = 0.42;
    this.root.add(tail);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), this.bodyMat);
    skull.position.set(0.78, 1.5, 0);
    skull.scale.set(1.18, 0.95, 0.88);
    this.root.add(skull);

    const muzzle = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.22, 6, 10), this.bodyMat);
    muzzle.rotation.z = Math.PI / 2 - 0.35;
    muzzle.position.set(0.98, 1.41, 0);
    this.root.add(muzzle);

    for (const ez of [-0.09, 0.09]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6), this.bodyMat);
      ear.position.set(0.72, 1.68, ez);
      this.root.add(ear);
    }

    // 4 Articulated Galloping Legs
    for (const [lx, lz] of [[0.46, 0.2], [0.46, -0.2], [-0.46, 0.2], [-0.46, -0.2]]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.64, 6, 8), hoofMat);
      leg.position.set(lx, 0.42, lz);
      leg.castShadow = true;
      this.root.add(leg);
      this.legs.push(leg);
    }

    // Upgradeable Sculpted Barding Armor Plates
    const saddlePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.56, 12, 1, false, -0.9, 1.8), this.bardingMat);
    saddlePlate.rotation.z = Math.PI / 2;
    saddlePlate.position.set(-0.02, 0.96, 0);
    this.root.add(saddlePlate);
    this.bardingMeshes.push(saddlePlate);

    const chestBarding = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10, 0, Math.PI), this.bardingMat);
    chestBarding.rotation.y = Math.PI / 2;
    chestBarding.position.set(0.42, 0.92, 0);
    this.root.add(chestBarding);
    this.bardingMeshes.push(chestBarding);

    const chamfron = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), this.bardingMat);
    chamfron.rotation.z = -Math.PI / 2 - 0.3;
    chamfron.position.set(1.06, 1.44, 0);
    this.root.add(chamfron);
    this.bardingMeshes.push(chamfron);

    // Optional Royal Gryphon / Obsidian Drake Wings
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.05, 5), this.bardingMat);
      wing.rotation.x = side * (Math.PI / 2);
      wing.scale.set(1.0, 1.0, 0.22);
      wing.position.set(0.05, 1.24, side * 0.58);
      wing.visible = false;
      this.root.add(wing);
      this.wings.push(wing);
    }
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
    }

    const totalBarding =
      stables.barding.SADDLE + stables.barding.BARDING_ARMOR + stables.barding.HORSESHOES;
    for (let i = 0; i < this.bardingMeshes.length; i++) {
      this.bardingMeshes[i].visible = totalBarding >= i + 1;
    }

    const damp = 1 - Math.exp(-14 * dt);
    this.root.position.x = THREE.MathUtils.lerp(this.root.position.x, mcPos.x, damp);
    this.root.position.z = THREE.MathUtils.lerp(this.root.position.z, mcPos.z, damp);
    this.root.rotation.y = THREE.MathUtils.lerp(this.root.rotation.y, mcFacing - Math.PI / 2, damp);

    // Galloping cycle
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

  public dispose(): void {
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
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
  private lastSpecies: PetSpeciesId = 'timber_wolf_pup';

  constructor(scene: THREE.Scene) {
    this.sceneRef = scene;
    this.root.name = 'GuardianCombatPet';
    this.root.add(this.petBody);

    this.bodyMat = makeMetalMat(0x78716c, 0.62, 0.15);
    this.accentMat = makeMetalMat(0x38bdf8, 0.22, 0.65, 0x38bdf8, 0.85);

    // Composite creature silhouette (body + head + ears/crest + tail + 4 paws)
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.48, 5, 8), this.bodyMat);
    torso.rotation.z = Math.PI / 2;
    torso.position.y = 0.42;
    torso.castShadow = true;
    this.petBody.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), this.bodyMat);
    head.position.set(0.38, 0.62, 0);
    head.castShadow = true;
    this.petBody.add(head);

    for (const ez of [-0.11, 0.11]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 5), this.accentMat);
      ear.position.set(0.34, 0.84, ez);
      this.petBody.add(ear);
    }

    const maneRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 6, 12), this.accentMat);
    maneRing.rotation.y = Math.PI / 2;
    maneRing.position.set(0.22, 0.56, 0);
    maneRing.layers.enable(BLOOM_LAYER);
    this.petBody.add(maneRing);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 6), this.accentMat);
    tail.rotation.z = 1.0;
    tail.position.set(-0.46, 0.56, 0);
    this.petBody.add(tail);

    // Stage 3 Alpha Sovereign Floating Crown Halo
    this.stage3Crown = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 6, 16), this.accentMat);
    this.stage3Crown.rotation.x = Math.PI / 2;
    this.stage3Crown.position.set(0.36, 1.04, 0);
    this.stage3Crown.layers.enable(BLOOM_LAYER);
    this.stage3Crown.visible = false;
    this.petBody.add(this.stage3Crown);
  }

  public sync(pet: MountsAndPetsState['pet'], dt: number, elapsedSec: number): void {
    if (pet.activePetId !== this.lastSpecies) {
      this.lastSpecies = pet.activePetId;
      const pal = PET_COLORS[pet.activePetId] ?? PET_COLORS.timber_wolf_pup;
      this.bodyMat.color.setHex(pal.body);
      this.accentMat.color.setHex(pal.accent);
      this.accentMat.emissive.setHex(pal.accent);
    }

    const stageScale: Record<PetEvolutionStage, number> = { 1: 0.68, 2: 1.0, 3: 1.38 };
    const targetScale = stageScale[pet.stage] ?? 1.0;
    const damp = 1 - Math.exp(-10 * dt);
    this.petBody.scale.setScalar(THREE.MathUtils.lerp(this.petBody.scale.x, targetScale, damp));
    this.stage3Crown.visible = pet.stage === 3;
    if (this.stage3Crown.visible) {
      this.stage3Crown.rotation.z = elapsedSec * 2.4;
    }

    const dx = pet.pos.x - this.root.position.x;
    const dz = pet.pos.z - this.root.position.z;
    this.root.position.x = THREE.MathUtils.lerp(this.root.position.x, pet.pos.x, damp);
    this.root.position.z = THREE.MathUtils.lerp(this.root.position.z, pet.pos.z, damp);
    if (Math.hypot(dx, dz) > 0.02) {
      this.root.rotation.y = Math.atan2(-dz, dx);
    }
    this.petBody.position.y = Math.abs(Math.sin(elapsedSec * 9.5)) * 0.12;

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
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
      }
    });
    for (const m of this.orbMeshes.values()) this.sceneRef.remove(m);
    this.orbMeshes.clear();
    this.orbGeo.dispose();
    this.orbMat.dispose();
  }
}

// =========================================================================
// 5. 3D DESTRUCTIBLE FORTIFIED SIEGE GATE (GATE 4 SYNERGY)
// =========================================================================

export class SiegeGate3DVisual {
  public readonly root = new THREE.Group();
  private readonly leftDoor: THREE.Mesh;
  private readonly rightDoor: THREE.Mesh;
  private readonly crackGlowMat: THREE.MeshStandardMaterial;

  constructor() {
    this.root.name = 'FortifiedSiegeGate';
    this.root.visible = false;

    const stoneMat = makeMetalMat(0x475569, 0.85, 0.1);
    const ironWoodMat = makeMetalMat(0x5c3a21, 0.72, 0.25);
    this.crackGlowMat = makeMetalMat(0xff5500, 0.3, 0.2, 0xff4500, 0);

    // Twin fortress gate towers
    for (const z of [-2.4, 2.4]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 4.4, 8), stoneMat);
      tower.position.set(0, 2.2, z);
      tower.castShadow = true;
      this.root.add(tower);
    }

    // Lintel arch
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 5.2), stoneMat);
    lintel.position.set(0, 4.1, 0);
    this.root.add(lintel);

    // Heavy iron-bound gate doors
    this.leftDoor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.6, 1.85), ironWoodMat);
    this.leftDoor.position.set(0, 1.8, -0.95);
    this.leftDoor.castShadow = true;
    this.root.add(this.leftDoor);

    this.rightDoor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.6, 1.85), ironWoodMat);
    this.rightDoor.position.set(0, 1.8, 0.95);
    this.rightDoor.castShadow = true;
    this.root.add(this.rightDoor);

    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.48, 3.2, 0.16), this.crackGlowMat);
    seam.position.set(-0.08, 1.8, 0);
    seam.layers.enable(BLOOM_LAYER);
    this.root.add(seam);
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
      this.crackGlowMat.emissiveIntensity = 1.6;
    } else if (siege.gateStage === 'BREACHED') {
      this.leftDoor.rotation.y = THREE.MathUtils.lerp(this.leftDoor.rotation.y, 0.42, damp);
      this.rightDoor.rotation.y = THREE.MathUtils.lerp(this.rightDoor.rotation.y, -0.42, damp);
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
      this.crackGlowMat.emissiveIntensity = 0.05;
    }
  }

  public dispose(): void {
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
      }
    });
  }
}

export { _tmpVec, _tmpVec2 };
