import * as THREE from 'three';
import { WEAPON_ENCHANTS } from '../sim/data/journey';
import { ENEMY_ARCHETYPES } from '../sim/data/zones';
import { RARITY_COLORS } from '../sim/lootGenerator';
import type { ClassId, Rarity, UnitState } from '../sim/types';
import {
  getSharedBoxGeo,
  getSharedCapsuleGeo,
  getSharedCircleGeo,
  getSharedConeGeo,
  getSharedCylinderGeo,
  getSharedDodecaGeo,
  getSharedNamedGeo,
  getSharedOctaGeo,
  getSharedRingGeo,
  getSharedSphereGeo,
  getSharedTorusGeo,
  safeDisposeGeometry,
} from './geometryPool';
import { makeSotaMaterial, safeDisposeMaterial, type RimLightProfile, type SotaSurfaceKind } from './sotaMaterials';
import {
  attachWeaponsToKayKitBones,
  GlbSkeletalAnimController,
  instantiateNormalizedGlb,
  loadKayKitAnimationClips,
  loadRealGlb,
  noteActiveGlb,
  resolveEnemyGlbSpec,
  resolveHeroGlbId,
  resolveHeroTargetHeight,
  resolveHeroWeaponGlbs,
} from './RealGlbLibrary';

/**
 * Adapter interface so external .glb rigs (KayKit / Quaternius) can cleanly replace
 * the procedural mesh factory in the future without touching scene orchestration.
 */
export interface RigModelAdapter {
  createRig(unit: UnitState, shadowTex: THREE.CanvasTexture): CharacterRigInstance;
}

export interface CharacterRigInstance {
  unitId: string;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  weaponSocket: THREE.Group;
  offhandSocket: THREE.Group;
  leftLegPivot: THREE.Group | null;
  rightLegPivot: THREE.Group | null;
  leftArmPivot: THREE.Group | null;
  rightArmPivot: THREE.Group | null;
  capePivot: THREE.Group | null;
  wingLeftPivot: THREE.Group | null;
  wingRightPivot: THREE.Group | null;
  arcaneHalo: THREE.Group | null;
  candleFlame: THREE.Mesh | null;
  sawBlade: THREE.Group | null;
  soulfireCore: THREE.Mesh | null;
  smokePuffs: THREE.Mesh[];
  isFloatingLich: boolean;
  weaponEnchantGroup: THREE.Group | null;
  aggroRing: THREE.Mesh;
  aggroRingMat: THREE.MeshBasicMaterial;
  selectRing: THREE.Mesh;
  formationRingGroup: THREE.Group;
  soulTombstoneGroup: THREE.Group | null;
  soulWispMesh: THREE.Mesh | null;
  weaponGlowMesh: THREE.Mesh | null;
  weaponBladeMat: THREE.MeshStandardMaterial | null;
  flashMaterials: Array<{ mat: THREE.MeshStandardMaterial; baseEmissive: THREE.Color }>;
  hitFlashTimer: number;
  attackSwingTimer: number;
  recoilOffsetX: number;
  recoilOffsetZ: number;
  deathLaunchVx: number;
  deathLaunchVy: number;
  deathLaunchVz: number;
  deathLaunchPosY: number;
  frostShellMesh: THREE.Mesh | null;
  deathTimer: number;
  isDeadVisual: boolean;
  lastWeaponKey: string;
  walkPhase: number;
  heightOffset: number;
  shadowDisc: THREE.Mesh;
  shadowRadius: number;
  pendingAnimDt: number;
  glbAnim: GlbSkeletalAnimController | null;
  isRealGlb: boolean;
  glbIsRanged: boolean;
  glbIsCaster: boolean;
  glbIsDualWield: boolean;
  onRealGlbMounted?: () => void;
  setCastShadowEnabled: (enabled: boolean) => void;
  updateWeaponVisual: (
    rarity: Rarity | undefined,
    itemId: string | undefined,
    enchantId?: string,
  ) => void;
  triggerHitFlash: () => void;
  triggerHitRecoil: (dirX: number, dirZ: number, strength?: number) => void;
  triggerDeathLaunch: (dirX: number, dirZ: number, strength?: number) => void;
  triggerAttackSwing: () => void;
  dispose: () => void;
}

function makeMat(
  color: number | string,
  roughness: number,
  metalness: number,
  emissive?: number | string,
  emissiveIntensity = 0,
  surface: SotaSurfaceKind = 'NONE',
  rimProfile: RimLightProfile = 'HERO',
): THREE.MeshStandardMaterial {
  const autoSurface: SotaSurfaceKind =
    surface !== 'NONE' ? surface : metalness >= 0.45 ? 'PLATE' : roughness >= 0.7 ? 'CLOTH' : 'NONE';
  return makeSotaMaterial(
    color,
    roughness,
    metalness,
    autoSurface,
    emissive,
    Math.min(emissiveIntensity, 0.55),
    rimProfile,
    true,
  );
}

// Reusable sculpted Lathe profiles for SOTA heroic silhouettes (allocated once!)
const CUIRASS_LATHE_POINTS = [
  new THREE.Vector2(0.01, 0.0),
  new THREE.Vector2(0.24, 0.03),
  new THREE.Vector2(0.22, 0.18), // tapered heroic waist
  new THREE.Vector2(0.32, 0.44), // broad chest
  new THREE.Vector2(0.34, 0.58), // sculpted upper pectorals
  new THREE.Vector2(0.21, 0.68), // gorget collar
  new THREE.Vector2(0.14, 0.72),
];
const ROBE_LATHE_POINTS = [
  new THREE.Vector2(0.01, 0.0),
  new THREE.Vector2(0.42, 0.02), // flared skirt hem
  new THREE.Vector2(0.34, 0.28),
  new THREE.Vector2(0.24, 0.56), // belted waist
  new THREE.Vector2(0.31, 0.84), // shoulders
  new THREE.Vector2(0.20, 0.96), // mantle collar
  new THREE.Vector2(0.14, 1.0),
];
const HEATER_SHIELD_SHAPE = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.29, 0.36);
  s.quadraticCurveTo(0, 0.42, 0.29, 0.36);
  s.lineTo(0.27, -0.04);
  s.quadraticCurveTo(0.22, -0.34, 0, -0.46);
  s.quadraticCurveTo(-0.22, -0.34, -0.27, -0.04);
  s.closePath();
  return s;
})();
const SWORD_BLADE_SHAPE = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.075, 0);
  s.lineTo(0.075, 0);
  s.lineTo(0.06, 0.92);
  s.lineTo(0, 1.15);
  s.lineTo(-0.06, 0.92);
  s.closePath();
  return s;
})();
const DRAGON_WING_SHAPE = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.85, 0.42);
  s.lineTo(1.55, 0.16);
  s.quadraticCurveTo(1.18, -0.22, 0.98, -0.48);
  s.quadraticCurveTo(0.68, -0.22, 0.46, -0.52);
  s.quadraticCurveTo(0.24, -0.22, 0, -0.38);
  s.closePath();
  return s;
})();

function buildSwordMesh(rim: RimLightProfile = 'HERO'): { group: THREE.Group; bladeMat: THREE.MeshStandardMaterial; glowMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const hiltMat = makeMat(0x4b3220, 0.84, 0.12, undefined, 0, 'WOOD', rim);
  const guardMat = makeMat(0xc99a3a, 0.26, 0.9, undefined, 0, 'PLATE', rim);
  const bladeMat = makeMat(0xd4dde8, 0.22, 0.9, undefined, 0, 'PLATE', rim);
  const fullerMat = makeMat(0x3a4659, 0.42, 0.78, undefined, 0, 'IRON_HAMMERED', rim);
  const pommelGemMat = makeMat(0xdc2626, 0.18, 0.3, 0xb91c1c, 0.35, 'NONE', rim);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.078, 1), guardMat);
  pommel.position.y = -0.13;
  g.add(pommel);
  const pommelGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), pommelGemMat);
  pommelGem.position.set(0, -0.13, 0.055);
  g.add(pommelGem);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.3, 10), hiltMat);
  grip.position.y = 0.05;
  g.add(grip);
  // Leather wire grip rings
  for (const gy of [-0.02, 0.06, 0.14]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.011, 5, 10), guardMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = gy;
    g.add(ring);
  }

  // Sculpted winged crossguard + center medallion
  const guardCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.13, 8), guardMat);
  guardCenter.rotation.x = Math.PI / 2;
  guardCenter.position.y = 0.22;
  g.add(guardCenter);
  const guardGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), pommelGemMat);
  guardGem.position.set(0, 0.22, 0.072);
  g.add(guardGem);
  for (const side of [-1, 1]) {
    const quillon = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.26, 6), guardMat);
    quillon.position.set(side * 0.16, 0.24, 0);
    quillon.rotation.z = -side * 1.22;
    g.add(quillon);
  }

  // Beveled ExtrudeGeometry broadsword blade (shared GPU buffer) + recessed dark fuller groove
  const bladeGeo = getSharedNamedGeo('sota_sword_blade_v2', () => {
    const geo = new THREE.ExtrudeGeometry(SWORD_BLADE_SHAPE, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    geo.translate(0, 0.23, -0.011);
    return geo;
  });
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.castShadow = true;
  g.add(blade);

  const fuller = new THREE.Mesh(getSharedBoxGeo(0.028, 0.72, 0.052), fullerMat);
  fuller.position.set(0, 0.64, 0);
  g.add(fuller);
  // Engraved gilded ricasso collar above crossguard
  const ricasso = new THREE.Mesh(getSharedBoxGeo(0.145, 0.12, 0.068), guardMat);
  ricasso.position.set(0, 0.3, 0);
  g.add(ricasso);

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const glowMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 1.05, 8), glowMat);
  glowMesh.position.y = 0.78;
  glowMesh.visible = false;
  g.add(glowMesh);

  g.rotation.x = Math.PI * 0.34;
  return { group: g, bladeMat, glowMesh };
}

function buildStaffMesh(orbHex: number): { group: THREE.Group; bladeMat: THREE.MeshStandardMaterial; glowMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const woodMat = makeMat(0x52341e, 0.82, 0.08, undefined, 0, 'WOOD');
  const goldMat = makeMat(0xc99a3a, 0.28, 0.86, undefined, 0, 'PLATE');
  const orbMat = makeMat(orbHex, 0.16, 0.25, orbHex, 0.42);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 1.72, 10), woodMat);
  shaft.position.y = 0.62;
  shaft.castShadow = true;
  g.add(shaft);

  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.22, 10), goldMat);
  ferrule.position.y = -0.18;
  g.add(ferrule);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 8, 16), goldMat);
  collar.position.y = 1.48;
  collar.rotation.x = Math.PI / 2;
  g.add(collar);

  // Curved crescent cradle holding faceted focus gem
  const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 8, 16, Math.PI * 1.15), goldMat);
  cradle.position.y = 1.66;
  cradle.rotation.z = Math.PI * 0.92;
  g.add(cradle);

  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 1), orbMat);
  orb.position.y = 1.68;
  g.add(orb);

  // Subtle enchant aura (disabled by default so idle staves never create blinding glare!)
  const glowMat = new THREE.MeshBasicMaterial({
    color: orbHex,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const glowMesh = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), glowMat);
  glowMesh.position.y = 1.68;
  glowMesh.visible = false;
  g.add(glowMesh);

  g.rotation.x = Math.PI * 0.14;
  return { group: g, bladeMat: orbMat, glowMesh };
}

function buildDaggerMesh(): { group: THREE.Group; bladeMat: THREE.MeshStandardMaterial; glowMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const hiltMat = makeMat(0x232630, 0.82, 0.2, undefined, 0, 'WOOD');
  const guardMat = makeMat(0xc49538, 0.3, 0.82, undefined, 0, 'PLATE');
  const bladeMat = makeMat(0xcbd5e1, 0.2, 0.9, undefined, 0, 'PLATE');

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.22, 8), hiltMat);
  g.add(grip);

  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 6, 10, Math.PI), guardMat);
  guard.position.y = 0.12;
  g.add(guard);

  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.66, 4), bladeMat);
  blade.position.y = 0.45;
  blade.scale.set(1.0, 1.0, 0.42);
  blade.castShadow = true;
  g.add(blade);

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xa335ee,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const glowMesh = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.72, 6), glowMat);
  glowMesh.position.y = 0.46;
  glowMesh.visible = false;
  g.add(glowMesh);

  g.rotation.x = Math.PI * 0.44;
  return { group: g, bladeMat, glowMesh };
}

function buildShieldMesh(rim: RimLightProfile = 'HERO'): THREE.Group {
  const g = new THREE.Group();
  const metalMat = makeMat(0x43536b, 0.3, 0.84, undefined, 0, 'IRON_HAMMERED', rim);
  const trimMat = makeMat(0xd4a43f, 0.24, 0.9, undefined, 0, 'PLATE', rim);
  const crestMat = makeMat(0x1e40af, 0.56, 0.24, undefined, 0, 'CLOTH', rim);

  const shieldGeo = getSharedNamedGeo('sota_heater_shield_v2', () => {
    const geo = new THREE.ExtrudeGeometry(HEATER_SHIELD_SHAPE, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    geo.translate(0, 0, -0.03);
    return geo;
  });
  const body = new THREE.Mesh(shieldGeo, metalMat);
  body.castShadow = true;
  g.add(body);

  const inlay = new THREE.Mesh(shieldGeo, crestMat);
  inlay.scale.set(0.76, 0.76, 1.15);
  inlay.position.z = 0.01;
  g.add(inlay);

  // Raised golden heraldic cross-relief bars + central lion boss
  const vBar = new THREE.Mesh(getSharedBoxGeo(0.055, 0.62, 0.03), trimMat);
  vBar.position.set(0, -0.02, 0.052);
  g.add(vBar);
  const hBar = new THREE.Mesh(getSharedBoxGeo(0.42, 0.055, 0.03), trimMat);
  hBar.position.set(0, 0.06, 0.052);
  g.add(hBar);

  const boss = new THREE.Mesh(
    getSharedSphereGeo(0.125, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    trimMat,
  );
  boss.rotation.x = Math.PI / 2;
  boss.position.z = 0.055;
  g.add(boss);

  const rimRing = new THREE.Mesh(getSharedTorusGeo(0.135, 0.022, 6, 14), trimMat);
  rimRing.position.z = 0.058;
  g.add(rimRing);

  // Forged perimeter iron rivets
  const rivetGeo = getSharedSphereGeo(0.024, 6, 5);
  const rivetCoords: Array<[number, number]> = [
    [-0.22, 0.3],
    [0, 0.34],
    [0.22, 0.3],
    [-0.23, 0.02],
    [0.23, 0.02],
    [-0.14, -0.24],
    [0.14, -0.24],
    [0, -0.38],
  ];
  for (const [rx, ry] of rivetCoords) {
    const rivet = new THREE.Mesh(rivetGeo, trimMat);
    rivet.position.set(rx, ry, 0.052);
    g.add(rivet);
  }

  return g;
}

function buildWarhammerMesh(): { group: THREE.Group; bladeMat: THREE.MeshStandardMaterial; glowMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const haftMat = makeMat(0x5d3a1e, 0.82, 0.12, undefined, 0, 'WOOD');
  const steelMat = makeMat(0x64748b, 0.3, 0.86, undefined, 0, 'PLATE');
  const goldMat = makeMat(0xdca93e, 0.26, 0.88, undefined, 0, 'PLATE');
  const gemMat = makeMat(0xf59e0b, 0.18, 0.24, 0xd97706, 0.45);

  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.054, 1.38, 10), haftMat);
  haft.position.y = 0.52;
  haft.castShadow = true;
  g.add(haft);

  const gripCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.16, 10), goldMat);
  gripCollar.position.y = 0.96;
  g.add(gripCollar);

  // Octagonal forged hammer head with flared strike faces
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.48, 8), steelMat);
  head.rotation.z = Math.PI / 2;
  head.position.y = 1.18;
  head.castShadow = true;
  g.add(head);

  for (const side of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.08, 8), goldMat);
    face.rotation.z = Math.PI / 2;
    face.position.set(side * 0.24, 1.18, 0);
    g.add(face);
  }

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), goldMat);
  spire.position.y = 1.44;
  g.add(spire);

  const coreGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), gemMat);
  coreGem.position.set(0, 1.18, 0.16);
  g.add(coreGem);

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffd75e,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const glowMesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), glowMat);
  glowMesh.position.y = 1.18;
  glowMesh.visible = false;
  g.add(glowMesh);

  g.rotation.x = Math.PI * 0.3;
  return { group: g, bladeMat: goldMat, glowMesh };
}

function buildBowMesh(): { group: THREE.Group; bladeMat: THREE.MeshStandardMaterial; glowMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const woodMat = makeMat(0x8c5a2b, 0.65, 0.18);
  const tipMat = makeMat(0xd4a442, 0.25, 0.85, 0x84cc16, 0.25);
  const stringMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });

  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.042, 6, 14, Math.PI * 1.1), woodMat);
  arc.rotation.z = -Math.PI * 0.55;
  arc.position.y = 0.35;
  arc.castShadow = true;
  g.add(arc);

  const bowString = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.04, 4), stringMat);
  bowString.position.set(-0.08, 0.35, 0);
  g.add(bowString);

  const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 5), tipMat);
  arrow.rotation.z = Math.PI / 2;
  arrow.position.set(0.28, 0.35, 0);
  g.add(arrow);

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x84cc16,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const glowMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), glowMat);
  glowMesh.position.set(0.5, 0.35, 0);
  glowMesh.visible = false;
  g.add(glowMesh);

  g.rotation.y = Math.PI * 0.5;
  return { group: g, bladeMat: tipMat, glowMesh };
}

function buildHeroComposite(
  classId: ClassId,
  bodyGroup: THREE.Group,
  weaponSocket: THREE.Group,
  offhandSocket: THREE.Group,
  rimProfile: RimLightProfile = 'HERO',
): {
  bladeMat: THREE.MeshStandardMaterial | null;
  glowMesh: THREE.Mesh | null;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  capePivot: THREE.Group;
  arcaneHalo: THREE.Group | null;
  weaponEnchantGroup: THREE.Group;
} {
  const skinMat = makeMat(0xf2cba6, 0.75, 0.04, undefined, 0, 'SKIN', rimProfile);
  const darkBootMat = makeMat(0x25232b, 0.78, 0.22, undefined, 0, 'IRON_HAMMERED', rimProfile);

  const paletteByClass: Record<ClassId, { primary: number; secondary: number; accent: number; metal: number }> = {
    DAWNBRINGER: { primary: 0xe9e2cc, secondary: 0x1e40af, accent: 0xf3c64f, metal: 0.84 },
    VANGUARD: { primary: 0x3b4d68, secondary: 0x8b2626, accent: 0xd9a844, metal: 0.82 },
    CLERIC: { primary: 0xf0ead8, secondary: 0x385280, accent: 0xebc04f, metal: 0.28 },
    ARCANIST: { primary: 0x223868, secondary: 0x172140, accent: 0x4cc9f0, metal: 0.22 },
    SHADOWBLADE: { primary: 0x252836, secondary: 0x5c2237, accent: 0xffc857, metal: 0.36 },
    WILDSTALKER: { primary: 0x2b5434, secondary: 0x5c3e26, accent: 0xabd473, metal: 0.26 },
  };
  const pal = paletteByClass[classId];

  const armorMat = makeMat(
    pal.primary,
    pal.metal > 0.5 ? 0.3 : 0.78,
    pal.metal,
    undefined,
    0,
    pal.metal > 0.5 ? 'PLATE' : 'CLOTH',
    rimProfile,
  );
  const clothMat = makeMat(pal.secondary, 0.84, 0.05, undefined, 0, 'CLOTH', rimProfile);
  const leatherMat = makeMat(0x47301e, 0.82, 0.12, undefined, 0, 'WOOD', rimProfile);
  const trimMat = makeMat(pal.accent, 0.26, 0.88, undefined, 0, 'PLATE', rimProfile);
  const visorMat = makeMat(0x0c0e14, 0.35, 0.3, undefined, 0, 'NONE', rimProfile);

  // 1. Sculpted Articulated Legs + Knee Cops + Greave Wings + Sabaton Boots (shared cached geometries!)
  const buildLeg = (side: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, 0.46, 0);

    const thigh = new THREE.Mesh(getSharedCapsuleGeo(0.105, 0.16, 6, 10), armorMat);
    thigh.position.y = -0.14;
    thigh.castShadow = true;
    pivot.add(thigh);

    const kneeCop = new THREE.Mesh(getSharedSphereGeo(0.11, 10, 8), trimMat);
    kneeCop.position.set(0, -0.22, 0.045);
    kneeCop.scale.set(0.95, 0.85, 0.85);
    pivot.add(kneeCop);

    // Sculpted gilded knee winglet fin
    const kneeFin = new THREE.Mesh(getSharedConeGeo(0.045, 0.14, 5), trimMat);
    kneeFin.position.set(side * 0.095, -0.2, 0.02);
    kneeFin.rotation.z = -side * 0.65;
    pivot.add(kneeFin);

    const greave = new THREE.Mesh(getSharedCylinderGeo(0.095, 0.118, 0.24, 10), darkBootMat);
    greave.position.y = -0.34;
    greave.castShadow = true;
    pivot.add(greave);

    // Armored shin ridge guard
    const shinRidge = new THREE.Mesh(getSharedBoxGeo(0.04, 0.22, 0.05), trimMat);
    shinRidge.position.set(0, -0.34, 0.095);
    pivot.add(shinRidge);

    const sabaton = new THREE.Mesh(getSharedCapsuleGeo(0.085, 0.14, 5, 8), darkBootMat);
    sabaton.rotation.x = Math.PI / 2;
    sabaton.position.set(0, -0.42, 0.06);
    pivot.add(sabaton);

    return pivot;
  };
  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);
  bodyGroup.add(leftLegPivot);
  bodyGroup.add(rightLegPivot);

  // 2. Sculpted Contoured Hero Torso (Shared LatheGeometry V-Taper Cuirass or Flowing Archmage Robes!)
  const isRobeClass = classId === 'CLERIC' || classId === 'ARCANIST';
  if (isRobeClass) {
    const robeGeo = getSharedNamedGeo('sota_robe_lathe_v2', () => new THREE.LatheGeometry(ROBE_LATHE_POINTS, 18));
    const robe = new THREE.Mesh(robeGeo, armorMat);
    robe.position.y = 0.08;
    robe.scale.set(1.0, 1.02, 0.86);
    robe.castShadow = true;
    bodyGroup.add(robe);

    const stole = new THREE.Mesh(
      getSharedCylinderGeo(0.27, 0.36, 0.68, 12, 1, true, -0.45, 0.9),
      clothMat,
    );
    stole.position.set(0, 0.52, 0.04);
    bodyGroup.add(stole);
  } else {
    const cuirassGeo = getSharedNamedGeo('sota_cuirass_lathe_v2', () => new THREE.LatheGeometry(CUIRASS_LATHE_POINTS, 18));
    const cuirass = new THREE.Mesh(cuirassGeo, armorMat);
    cuirass.position.y = 0.42;
    cuirass.scale.set(1.04, 1.0, 0.78);
    cuirass.castShadow = true;
    bodyGroup.add(cuirass);

    // Sculpted central chest keel ridge + diagonal baldric strap + forged armor rivets
    const keel = new THREE.Mesh(getSharedBoxGeo(0.052, 0.44, 0.08), trimMat);
    keel.position.set(0, 0.78, 0.24);
    bodyGroup.add(keel);
    const baldric = new THREE.Mesh(getSharedTorusGeo(0.32, 0.032, 6, 16), leatherMat);
    baldric.position.set(0, 0.78, 0.01);
    baldric.rotation.y = Math.PI / 2;
    baldric.rotation.x = 0.72;
    baldric.scale.set(0.84, 1.08, 1.0);
    bodyGroup.add(baldric);
    for (const [rx, ry] of [[-0.17, 0.94], [0.17, 0.94], [-0.15, 0.68], [0.15, 0.68]]) {
      const rv = new THREE.Mesh(getSharedSphereGeo(0.025, 6, 5), trimMat);
      rv.position.set(rx, ry, 0.23);
      bodyGroup.add(rv);
    }

    // Sculpted waist tassets (hip armor plates) with gilded lower rim
    for (const side of [-1, 1]) {
      const tasset = new THREE.Mesh(
        getSharedCylinderGeo(0.14, 0.19, 0.28, 6, 1, false, 0, Math.PI),
        armorMat,
      );
      tasset.position.set(side * 0.22, 0.42, 0);
      tasset.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      tasset.rotation.z = -side * 0.18;
      bodyGroup.add(tasset);

      // Side leather belt pouch
      const pouch = new THREE.Mesh(getSharedBoxGeo(0.11, 0.14, 0.09), leatherMat);
      pouch.position.set(side * 0.28, 0.47, 0.09);
      bodyGroup.add(pouch);
    }

    // Draped front & back cloth tabard
    const tabard = new THREE.Mesh(
      getSharedCylinderGeo(0.19, 0.22, 0.64, 8, 1, true, -0.42, 0.84),
      clothMat,
    );
    tabard.position.set(0, 0.56, 0.06);
    bodyGroup.add(tabard);
  }

  // Sculpted Gorget Collar, Leather/Plate Belt, Buckle & Heraldic Sunburst Chest Medallion
  const gorget = new THREE.Mesh(getSharedTorusGeo(0.22, 0.055, 8, 16), trimMat);
  gorget.rotation.x = Math.PI / 2;
  gorget.position.y = 1.06;
  bodyGroup.add(gorget);

  const belt = new THREE.Mesh(getSharedTorusGeo(0.255, 0.058, 8, 16), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.04, 0.82, 1.0);
  belt.position.y = 0.5;
  bodyGroup.add(belt);

  const buckle = new THREE.Mesh(getSharedOctaGeo(0.085, 0), trimMat);
  buckle.position.set(0, 0.5, 0.24);
  buckle.scale.set(1.2, 0.9, 0.55);
  bodyGroup.add(buckle);

  const chestEmblem = new THREE.Mesh(getSharedOctaGeo(0.1, 0), trimMat);
  chestEmblem.position.set(0, 0.84, 0.26);
  chestEmblem.scale.set(1.0, 1.15, 0.48);
  bodyGroup.add(chestEmblem);
  const chestRing = new THREE.Mesh(getSharedTorusGeo(0.115, 0.018, 6, 14), trimMat);
  chestRing.position.set(0, 0.84, 0.255);
  bodyGroup.add(chestRing);

  // 3. Cape Pivot (Verlet cloth cape attaches cleanly in IsometricScene; keep lightweight pivot anchor)
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.02, -0.22);
  bodyGroup.add(capePivot);

  // 4. Sculpted Articulated Arms + Flared Vambraces + Gauntlets
  const buildArm = (side: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.41, 0.98, 0);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.2, 6, 10), armorMat);
    upperArm.position.set(side * 0.02, -0.15, 0.02);
    upperArm.castShadow = true;
    pivot.add(upperArm);

    const vambrace = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.2, 10), trimMat);
    vambrace.position.set(side * 0.02, -0.32, 0.07);
    vambrace.rotation.x = 0.18;
    pivot.add(vambrace);

    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), darkBootMat);
    fist.position.set(side * 0.02, -0.43, 0.1);
    pivot.add(fist);

    return pivot;
  };
  const rightArmPivot = buildArm(1);
  const leftArmPivot = buildArm(-1);

  weaponSocket.position.set(0.03, -0.42, 0.14);
  offhandSocket.position.set(-0.03, -0.42, 0.14);
  rightArmPivot.add(weaponSocket);
  leftArmPivot.add(offhandSocket);
  bodyGroup.add(rightArmPivot);
  bodyGroup.add(leftArmPivot);

  // 5. Sculpted Anatomical Head & Expressive Eyes (Rounded SphereGeometry, NOT Minecraft cube!)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 10), skinMat);
  neck.position.y = 1.12;
  bodyGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), skinMat);
  head.position.y = 1.32;
  head.scale.set(0.96, 1.05, 0.98);
  head.castShadow = true;
  bodyGroup.add(head);

  const eyeMat = makeMat(
    classId === 'ARCANIST' ? 0x38bdf8 : classId === 'CLERIC' ? 0xfbbf24 : 0x1e222d,
    0.22,
    0.1,
    classId === 'ARCANIST' ? 0x38bdf8 : classId === 'CLERIC' ? 0xf59e0b : 0x000000,
    classId === 'ARCANIST' ? 0.5 : classId === 'CLERIC' ? 0.35 : 0,
  );
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
    eye.position.set(side * 0.088, 1.33, 0.21);
    eye.scale.set(1.15, 0.85, 0.55);
    bodyGroup.add(eye);
  }

  // 6. SOTA Sculpted Class-Iconic Headgear
  let arcaneHalo: THREE.Group | null = null;
  if (classId === 'DAWNBRINGER') {
    // Winged Crusader Greathelm + Visor Slit + Flowing Royal Plume
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.275, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.68), armorMat);
    dome.position.y = 1.34;
    dome.castShadow = true;
    bodyGroup.add(dome);
    const browBand = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.036, 8, 18), trimMat);
    browBand.rotation.x = Math.PI / 2;
    browBand.position.y = 1.39;
    bodyGroup.add(browBand);
    const visorSlit = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.048, 0.06), visorMat);
    visorSlit.position.set(0, 1.33, 0.24);
    bodyGroup.add(visorSlit);
    const nasal = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.15, 4, 8), trimMat);
    nasal.position.set(0, 1.32, 0.26);
    bodyGroup.add(nasal);
    const plume = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 6, 8), clothMat);
    plume.position.set(0, 1.66, -0.14);
    plume.rotation.x = -0.68;
    bodyGroup.add(plume);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.34, 5), trimMat);
      wing.position.set(side * 0.29, 1.54, -0.02);
      wing.rotation.z = -side * 0.52;
      wing.scale.set(0.55, 1.0, 1.25);
      bodyGroup.add(wing);
    }
  } else if (classId === 'VANGUARD') {
    // Horned Steel Barbute Helm + Recessed T-Visor + Crimson Horsehair Crest
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.74), armorMat);
    helm.position.y = 1.34;
    helm.castShadow = true;
    bodyGroup.add(helm);
    const visorSlit = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.052, 0.06), visorMat);
    visorSlit.position.set(0, 1.33, 0.245);
    bodyGroup.add(visorSlit);
    const crest = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 8, 16, Math.PI * 0.9), clothMat);
    crest.rotation.y = Math.PI / 2;
    crest.rotation.z = 0.22;
    crest.position.set(0, 1.48, -0.04);
    bodyGroup.add(crest);
    const tailPlume = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 7), clothMat);
    tailPlume.position.set(0, 1.44, -0.34);
    tailPlume.rotation.x = -1.1;
    bodyGroup.add(tailPlume);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 8), trimMat);
      horn.position.set(side * 0.26, 1.5, 0.04);
      horn.rotation.z = -side * 0.72;
      horn.rotation.x = 0.22;
      bodyGroup.add(horn);
    }
  } else if (classId === 'ARCANIST') {
    // Sculpted Archmage Pointed Hat + Curved Tip + Gilded Band + Gold Robe Embroidery + Floating Arcane Halo!
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.49, 0.045, 20), armorMat);
    brim.position.y = 1.5;
    brim.rotation.x = -0.08;
    bodyGroup.add(brim);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 8, 18), trimMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.54;
    bodyGroup.add(band);
    const hatMid = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.44, 16), armorMat);
    hatMid.position.set(0, 1.72, -0.03);
    hatMid.rotation.x = -0.18;
    hatMid.castShadow = true;
    bodyGroup.add(hatMid);
    const hatTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 12), armorMat);
    hatTip.position.set(0, 1.94, -0.14);
    hatTip.rotation.x = -0.58;
    bodyGroup.add(hatTip);

    // Gold embroidered robe hem & front stole
    const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.025, 6, 22), trimMat);
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.position.y = 0.14;
    bodyGroup.add(hemTrim);
    const frontStole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.04), trimMat);
    frontStole.position.set(0, 0.56, 0.28);
    bodyGroup.add(frontStole);

    // Floating Rotating Arcane Rune Halo behind shoulders
    arcaneHalo = new THREE.Group();
    arcaneHalo.position.set(0, 1.38, -0.28);
    const haloMat = makeMat(0x60a5fa, 0.15, 0.2, 0x38bdf8, 0.55);
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.026, 8, 28), haloMat);
    arcaneHalo.add(haloRing);
    for (let r = 0; r < 4; r++) {
      const a = (r / 4) * Math.PI * 2;
      const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), haloMat);
      rune.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0);
      arcaneHalo.add(rune);
    }
    bodyGroup.add(arcaneHalo);
  } else if (classId === 'CLERIC') {
    // Veiled Cathedral Hood + Gilded Circlet Diadem + Radiant Cathedral Halo Crown
    const hood = new THREE.Mesh(getSharedSphereGeo(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.78), armorMat);
    hood.position.set(0, 1.35, -0.03);
    hood.scale.set(1.04, 1.05, 1.08);
    bodyGroup.add(hood);
    const diadem = new THREE.Mesh(getSharedTorusGeo(0.24, 0.032, 8, 18), trimMat);
    diadem.rotation.x = Math.PI / 2;
    diadem.position.y = 1.54;
    bodyGroup.add(diadem);
    const jewel = new THREE.Mesh(getSharedOctaGeo(0.065, 0), trimMat);
    jewel.position.set(0, 1.55, 0.24);
    bodyGroup.add(jewel);
    // Floating golden cathedral sunburst halo
    arcaneHalo = new THREE.Group();
    arcaneHalo.position.set(0, 1.46, -0.26);
    const holyHaloMat = makeMat(0xfde047, 0.2, 0.82, 0xf59e0b, 0.42, 'PLATE', rimProfile);
    const holyRing = new THREE.Mesh(getSharedTorusGeo(0.46, 0.022, 6, 24), holyHaloMat);
    arcaneHalo.add(holyRing);
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      const ray = new THREE.Mesh(getSharedConeGeo(0.032, 0.16, 4), holyHaloMat);
      ray.position.set(Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0);
      ray.rotation.z = a - Math.PI / 2;
      arcaneHalo.add(ray);
    }
    bodyGroup.add(arcaneHalo);
  } else if (classId === 'WILDSTALKER') {
    // Draped Ranger Cowl + Fletched Quiver with Arrows + Sculpted Spirit Wolf
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.5, 12), armorMat);
    hood.position.set(0, 1.56, -0.05);
    hood.rotation.x = -0.26;
    bodyGroup.add(hood);
    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.62, 10), leatherMat);
    quiver.position.set(0.22, 0.88, -0.26);
    quiver.rotation.z = -0.28;
    bodyGroup.add(quiver);
    for (let a = -1; a <= 1; a++) {
      const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 5), trimMat);
      fletch.position.set(0.29 + a * 0.04, 1.22, -0.25 + a * 0.02);
      fletch.rotation.z = -0.28;
      bodyGroup.add(fletch);
    }
    // Sculpted Spirit Wolf (CapsuleGeometry body + tapered muzzle + ears, zero cubes!)
    const wolfMat = makeMat(0x7aa9c9, 0.56, 0.12, 0x38bdf8, 0.18, 'FUR');
    const wolfBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.32, 6, 10), wolfMat);
    wolfBody.rotation.x = Math.PI / 2;
    wolfBody.position.set(-0.78, 0.3, 0.18);
    wolfBody.castShadow = true;
    bodyGroup.add(wolfBody);
    const wolfHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), wolfMat);
    wolfHead.position.set(-0.78, 0.42, 0.42);
    bodyGroup.add(wolfHead);
  } else {
    // Shadowblade Cowl + Lower Face Mask + Trailing Scarf
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.72), armorMat);
    hood.position.set(0, 1.35, -0.03);
    bodyGroup.add(hood);
    const hoodTip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 8), armorMat);
    hoodTip.position.set(0, 1.44, -0.26);
    hoodTip.rotation.x = -1.1;
    bodyGroup.add(hoodTip);
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.2, 0.16, 12, 1, false, -1.1, 2.2), clothMat);
    mask.position.set(0, 1.22, 0.04);
    bodyGroup.add(mask);
  }

  // 7. Class Weapons & Offhands
  let bladeMat: THREE.MeshStandardMaterial | null = null;
  let glowMesh: THREE.Mesh | null = null;

  if (classId === 'DAWNBRINGER') {
    const hammer = buildWarhammerMesh();
    weaponSocket.add(hammer.group);
    bladeMat = hammer.bladeMat;
    glowMesh = hammer.glowMesh;
    offhandSocket.add(buildShieldMesh(rimProfile));
  } else if (classId === 'VANGUARD') {
    const sword = buildSwordMesh(rimProfile);
    weaponSocket.add(sword.group);
    bladeMat = sword.bladeMat;
    glowMesh = sword.glowMesh;
    offhandSocket.add(buildShieldMesh(rimProfile));
  } else if (classId === 'ARCANIST') {
    const staff = buildStaffMesh(0x4cc9f0);
    weaponSocket.add(staff.group);
    bladeMat = staff.bladeMat;
    glowMesh = staff.glowMesh;
  } else if (classId === 'CLERIC') {
    const staff = buildStaffMesh(0xffd166);
    weaponSocket.add(staff.group);
    bladeMat = staff.bladeMat;
    glowMesh = staff.glowMesh;
    const tome = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.1), trimMat);
    tome.rotation.y = 0.4;
    offhandSocket.add(tome);
  } else if (classId === 'WILDSTALKER') {
    const bow = buildBowMesh();
    weaponSocket.add(bow.group);
    bladeMat = bow.bladeMat;
    glowMesh = bow.glowMesh;
  } else {
    const d1 = buildDaggerMesh();
    const d2 = buildDaggerMesh();
    weaponSocket.add(d1.group);
    offhandSocket.add(d2.group);
    bladeMat = d1.bladeMat;
    glowMesh = d1.glowMesh;
  }

  // Orbiting weapon enchant rune motes (visible when weapon is Rare/Epic/Enchanted)
  const weaponEnchantGroup = new THREE.Group();
  weaponEnchantGroup.position.set(0, 0.72, 0);
  weaponEnchantGroup.visible = false;
  const encMoteMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85 });
  for (let m = 0; m < 3; m++) {
    const a = (m / 3) * Math.PI * 2;
    const mote = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), encMoteMat);
    mote.position.set(Math.cos(a) * 0.19, (m - 1) * 0.18, Math.sin(a) * 0.19);
    weaponEnchantGroup.add(mote);
  }
  weaponSocket.add(weaponEnchantGroup);

  return {
    bladeMat,
    glowMesh,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    capePivot,
    arcaneHalo,
    weaponEnchantGroup,
  };
}

function buildEnemyComposite(
  unit: UnitState,
  bodyGroup: THREE.Group,
  weaponSocket: THREE.Group,
): {
  heightOffset: number;
  wingLeftPivot: THREE.Group | null;
  wingRightPivot: THREE.Group | null;
  candleFlame: THREE.Mesh | null;
  sawBlade: THREE.Group | null;
  soulfireCore: THREE.Mesh | null;
  smokePuffs: THREE.Mesh[];
  isFloatingLich: boolean;
} {
  const arch = unit.archetypeId ? ENEMY_ARCHETYPES[unit.archetypeId] : undefined;
  const archId = unit.archetypeId ?? '';
  const kind = arch?.visualKind ?? 'GOBLIN';
  const makeEnemyMat = (
    color: number | string,
    roughness: number,
    metalness: number,
    emissive?: number | string,
    emissiveIntensity = 0,
    surface: SotaSurfaceKind = 'NONE',
  ) => makeMat(color, roughness, metalness, emissive, emissiveIntensity, surface, 'ENEMY');
  const primaryMat = makeEnemyMat(arch?.colorPrimary ?? '#5a7d4c', 0.72, 0.18);
  const accentMat = makeEnemyMat(arch?.colorAccent ?? '#b5835a', 0.3, 0.6);
  const darkMat = makeEnemyMat(0x21232b, 0.82, 0.2);
  const eyeMat = makeEnemyMat(0xff4d4d, 0.2, 0.1, 0xff2a2a, 1.1);
  const scale = arch?.scale ?? 1;
  const emptyExtras = {
    candleFlame: null as THREE.Mesh | null,
    sawBlade: null as THREE.Group | null,
    soulfireCore: null as THREE.Mesh | null,
    smokePuffs: [] as THREE.Mesh[],
    isFloatingLich: false,
  };

  // === ICONIC MONSTER 1: KOBOLD CANDLE MINER (Flickering helmet wax candle + ore basket + pickaxe!) ===
  if (
    archId === 'briar_goblin' ||
    archId === 'irondeep_miner' ||
    (kind === 'GOBLIN' && !archId.includes('hexer'))
  ) {
    const furMat = makeMat(0x8a6443, 0.86, 0.06, undefined, 0, 'FUR');
    const vestMat = makeMat(0x4b3828, 0.82, 0.12, undefined, 0, 'CLOTH');
    const waxMat = makeMat(0xf5e9cc, 0.65, 0.04, undefined, 0, 'NONE');
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc642 });
    const basketMat = makeMat(0x6b4725, 0.88, 0.05, undefined, 0, 'WOOD');
    const oreGoldMat = makeMat(0xf4b942, 0.28, 0.86, 0xd97706, 0.25, 'PLATE');
    const steelMat = makeMat(0x94a3b8, 0.32, 0.82, undefined, 0, 'PLATE');

    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.18, 5, 8), darkMat);
      leg.position.set(side * 0.14, 0.2, 0);
      leg.castShadow = true;
      bodyGroup.add(leg);
    }
    // Hunched miner torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.28, 6, 10), vestMat);
    torso.position.set(0, 0.56, 0.06);
    torso.rotation.x = 0.24;
    torso.castShadow = true;
    bodyGroup.add(torso);

    // Woven Ore Basket overflowing with gold nuggets on back!
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.44, 10), basketMat);
    basket.position.set(0, 0.68, -0.28);
    basket.rotation.x = -0.18;
    basket.castShadow = true;
    bodyGroup.add(basket);
    for (let o = 0; o < 4; o++) {
      const nugget = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), oreGoldMat);
      nugget.position.set((o - 1.5) * 0.08, 0.9 + (o % 2) * 0.05, -0.28 + (o % 2 ? 0.06 : -0.04));
      bodyGroup.add(nugget);
    }

    // Snouted Kobold head + big pointed ears
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), furMat);
    head.position.set(0, 0.96, 0.14);
    head.castShadow = true;
    bodyGroup.add(head);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 8), furMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.92, 0.34);
    bodyGroup.add(snout);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 6), furMat);
      ear.position.set(side * 0.22, 1.02, 0.1);
      ear.rotation.z = -side * 0.95;
      bodyGroup.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), eyeMat);
      eye.position.set(side * 0.085, 0.99, 0.31);
      bodyGroup.add(eye);
    }

    // "You no take candle!" — Iron Miner Cap + Dripping Wax Rivulets + Flickering Flame!
    const cap = new THREE.Mesh(getSharedSphereGeo(0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), steelMat);
    cap.position.set(0, 1.0, 0.14);
    bodyGroup.add(cap);
    const waxPool = new THREE.Mesh(getSharedCylinderGeo(0.11, 0.13, 0.04, 8), waxMat);
    waxPool.position.set(0, 1.18, 0.14);
    bodyGroup.add(waxPool);
    for (const [wx, wz, wh] of [[-0.08, 0.18, 0.14], [0.09, 0.16, 0.11], [0.02, 0.23, 0.16]]) {
      const drip = new THREE.Mesh(getSharedCapsuleGeo(0.018, wh, 4, 5), waxMat);
      drip.position.set(wx, 1.14 - wh * 0.35, wz);
      bodyGroup.add(drip);
    }
    const candle = new THREE.Mesh(getSharedCylinderGeo(0.055, 0.065, 0.32, 8), waxMat);
    candle.position.set(0, 1.32, 0.14);
    bodyGroup.add(candle);
    const candleFlame = new THREE.Mesh(getSharedConeGeo(0.075, 0.24, 7), flameMat);
    candleFlame.position.set(0, 1.56, 0.14);
    bodyGroup.add(candleFlame);

    // Forged Dual-Prong Mining Pickaxe in right hand (curved pick tip + hammer poll + collar)
    weaponSocket.position.set(0.36, 0.62, 0.22);
    const shaft = new THREE.Mesh(getSharedCylinderGeo(0.032, 0.036, 0.95, 7), basketMat);
    shaft.position.y = 0.36;
    weaponSocket.add(shaft);
    const pickCollar = new THREE.Mesh(getSharedBoxGeo(0.14, 0.13, 0.11), steelMat);
    pickCollar.position.y = 0.8;
    weaponSocket.add(pickCollar);
    for (const side of [-1, 1]) {
      const prong = new THREE.Mesh(getSharedConeGeo(0.052, 0.36, 5), steelMat);
      prong.position.set(side * 0.22, 0.78, 0);
      prong.rotation.z = -side * 1.42;
      prong.castShadow = true;
      weaponSocket.add(prong);
    }
    weaponSocket.rotation.x = Math.PI * 0.32;
    bodyGroup.add(weaponSocket);

    bodyGroup.scale.setScalar(scale * 1.04);
    return {
      ...emptyExtras,
      heightOffset: 1.85 * scale,
      wingLeftPivot: null,
      wingRightPivot: null,
      candleFlame,
    };
  }

  // === ICONIC MONSTER 2: HARVEST GOLEM AUTOMATON (Glowing furnace chest + dark smoke + spinning circular saw!) ===
  if (kind === 'GOLEM' || archId.includes('golem')) {
    const ironMat = makeMat(0x4b4642, 0.44, 0.76, undefined, 0, 'PLATE');
    const burlapMat = makeMat(0x9a7b4f, 0.9, 0.04, undefined, 0, 'CLOTH');
    const furnaceMat = makeMat(0xff4d1a, 0.18, 0.1, 0xff5a1f, 0.55);
    const sawMat = makeMat(0xdbe3ec, 0.22, 0.92, undefined, 0, 'PLATE');
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0x26262a, transparent: true, opacity: 0.48 });

    // Heavy piston legs
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.58, 8), ironMat);
      leg.position.set(side * 0.24, 0.29, 0);
      leg.castShadow = true;
      bodyGroup.add(leg);
    }

    // Iron barrel chassis + glowing ember furnace grate chest
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.86, 10), ironMat);
    chest.position.set(0, 0.95, 0);
    chest.castShadow = true;
    bodyGroup.add(chest);
    const furnaceCore = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.12), furnaceMat);
    furnaceCore.position.set(0, 0.96, 0.36);
    bodyGroup.add(furnaceCore);
    // Iron furnace grate bars over glowing embers
    for (const gx of [-0.14, 0, 0.14]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.46, 0.15), ironMat);
      bar.position.set(gx, 0.96, 0.38);
      bodyGroup.add(bar);
    }

    // Burlap Scarecrow Hooded Head + Straw Collar + Glowing Eyes
    const strawCollar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 6, 12), burlapMat);
    strawCollar.rotation.x = Math.PI / 2;
    strawCollar.position.y = 1.4;
    bodyGroup.add(strawCollar);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.38, 9), burlapMat);
    head.position.y = 1.62;
    head.castShadow = true;
    bodyGroup.add(head);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.36, 8), burlapMat);
    hat.position.y = 1.94;
    bodyGroup.add(hat);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), furnaceMat);
      eye.position.set(side * 0.09, 1.66, 0.21);
      bodyGroup.add(eye);
    }

    // Chimney smokestack on back + animated dark smoke puffs!
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.56, 8), ironMat);
    stack.position.set(-0.24, 1.54, -0.26);
    bodyGroup.add(stack);
    const smokePuffs: THREE.Mesh[] = [];
    for (let s = 0; s < 3; s++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), smokeMat);
      puff.position.set(-0.24, 1.9 + s * 0.26, -0.26);
      bodyGroup.add(puff);
      smokePuffs.push(puff);
    }

    // Left heavy iron claw arm
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.68, 8), ironMat);
    leftArm.position.set(-0.56, 0.98, 0.12);
    leftArm.rotation.z = 0.26;
    bodyGroup.add(leftArm);

    // Right arm mounted with Spinning Circular Saw Blade!
    weaponSocket.position.set(0.56, 0.98, 0.22);
    const sawArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.52, 8), ironMat);
    sawArm.rotation.x = Math.PI / 2;
    sawArm.position.z = 0.24;
    weaponSocket.add(sawArm);

    const sawBlade = new THREE.Group();
    sawBlade.position.set(0, 0, 0.54);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 16), sawMat);
    disc.rotation.z = Math.PI / 2;
    disc.castShadow = true;
    sawBlade.add(disc);
    for (let t = 0; t < 8; t++) {
      const a = (t / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), sawMat);
      tooth.position.set(0, Math.cos(a) * 0.38, Math.sin(a) * 0.38);
      tooth.rotation.x = a;
      sawBlade.add(tooth);
    }
    weaponSocket.add(sawBlade);
    bodyGroup.add(weaponSocket);

    bodyGroup.scale.setScalar(scale * 1.05);
    return {
      ...emptyExtras,
      heightOffset: 2.35 * scale,
      wingLeftPivot: null,
      wingRightPivot: null,
      sawBlade,
      smokePuffs,
    };
  }

  // === ICONIC MONSTER 2B: ARMORED WARCRAFT SKELETON WARRIOR (Heavy iron greaves, tattered tabard, glowing soul-core ribcage, spiked dual pauldrons, horned war-helm skull, kite shield & cleaver!) ===
  if (
    archId === 'thorn_hexer' ||
    archId === 'irondeep_arcanist' ||
    archId === 'ice_caller' ||
    archId.includes('skeleton')
  ) {
    const boneMat = makeEnemyMat(0xe2d9c3, 0.6, 0.08, undefined, 0, 'STONE_MOSS');
    const socketMat = makeEnemyMat(0x090a0e, 0.92, 0.05, undefined, 0, 'NONE');
    const rustIronMat = makeEnemyMat(0x3f444e, 0.44, 0.82, undefined, 0, 'IRON_HAMMERED');
    const bronzeTrimMat = makeEnemyMat(0x9a7538, 0.34, 0.84, undefined, 0, 'PLATE');
    const clothScrapMat = makeEnemyMat(0x4c1d24, 0.86, 0.06, undefined, 0, 'CLOTH');
    const eerieEyeMat = makeEnemyMat(0x34d399, 0.12, 0.1, 0x10b981, 0.95, 'NONE');

    // Sturdy Armored Skeletal Legs: iron sabaton boots + spiked knee-cops + bone thighs (zero matchstick look!)
    for (const side of [-1, 1]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.24), rustIronMat);
      boot.position.set(side * 0.18, 0.07, 0.04);
      boot.castShadow = true;
      bodyGroup.add(boot);

      const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.34, 7), rustIronMat);
      greave.position.set(side * 0.18, 0.26, 0);
      greave.castShadow = true;
      bodyGroup.add(greave);

      const kneeCop = new THREE.Mesh(new THREE.OctahedronGeometry(0.088, 0), bronzeTrimMat);
      kneeCop.position.set(side * 0.18, 0.42, 0.055);
      bodyGroup.add(kneeCop);

      const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.24, 7), boneMat);
      femur.position.set(side * 0.17, 0.54, 0);
      bodyGroup.add(femur);
    }

    // Broad Iron-Plated Pelvis Belt + Layered Tattered Crimson Battle Tabard (front & back!)
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.3), rustIronMat);
    pelvis.position.set(0, 0.64, 0);
    pelvis.castShadow = true;
    bodyGroup.add(pelvis);

    const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), bronzeTrimMat);
    buckle.position.set(0, 0.64, 0.16);
    buckle.scale.set(1.15, 0.95, 0.5);
    bodyGroup.add(buckle);

    const frontTabard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.44, 0.055), clothScrapMat);
    frontTabard.position.set(0, 0.42, 0.155);
    frontTabard.rotation.x = -0.06;
    bodyGroup.add(frontTabard);
    const backTabard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.46, 0.055), clothScrapMat);
    backTabard.position.set(0, 0.43, -0.155);
    backTabard.rotation.x = 0.08;
    bodyGroup.add(backTabard);

    // Broad Armored Undead Ribcage Cuirass + Pulsing Emerald Soul Core inside ribs!
    const innerChestShadow = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.48, 8), socketMat);
    innerChestShadow.position.set(0, 0.96, 0);
    bodyGroup.add(innerChestShadow);

    const soulCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), eerieEyeMat);
    soulCore.position.set(0, 0.98, 0.06);
    bodyGroup.add(soulCore);

    const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.07), boneMat);
    sternum.position.set(0, 0.98, 0.21);
    bodyGroup.add(sternum);

    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.245 - r * 0.015, 0.036, 6, 12, Math.PI * 1.6), boneMat);
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = -Math.PI * 0.3;
      rib.position.set(0, 1.13 - r * 0.105, 0.01);
      rib.castShadow = true;
      bodyGroup.add(rib);
    }

    // Iron Gorget Collar + Heavy Asymmetric Spiked Dual Pauldrons + Armored Arms
    const gorget = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.32, 0.14, 8), rustIronMat);
    gorget.position.set(0, 1.24, 0);
    bodyGroup.add(gorget);

    for (const side of [-1, 1]) {
      const pScale = side < 0 ? 1.16 : 0.94;
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.28 * pScale, 0.22 * pScale, 0.3 * pScale), rustIronMat);
      pauldron.position.set(side * 0.38, 1.21, 0);
      pauldron.rotation.z = -side * 0.34;
      pauldron.castShadow = true;
      bodyGroup.add(pauldron);

      const pTrim = new THREE.Mesh(new THREE.BoxGeometry(0.3 * pScale, 0.055, 0.32 * pScale), bronzeTrimMat);
      pTrim.position.set(side * 0.39, 1.12, 0);
      pTrim.rotation.z = -side * 0.34;
      bodyGroup.add(pTrim);

      const pSpike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 5), boneMat);
      pSpike.position.set(side * 0.46, 1.36, 0);
      pSpike.rotation.z = -side * 0.45;
      bodyGroup.add(pSpike);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.055, 0.32, 7), boneMat);
      upperArm.position.set(side * 0.39, 0.98, 0.05);
      upperArm.rotation.x = -0.25;
      bodyGroup.add(upperArm);

      const vambrace = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.26, 7), rustIronMat);
      vambrace.position.set(side * 0.41, 0.78, 0.14);
      vambrace.rotation.x = -0.52;
      vambrace.castShadow = true;
      bodyGroup.add(vambrace);
    }

    // Iconic Warcraft Grinning Skull + Horned Iron War-Helm + Recessed Glowing Emerald Eyes
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.32), boneMat);
    cranium.position.set(0, 1.48, 0.02);
    cranium.castShadow = true;
    bodyGroup.add(cranium);

    const browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.14), boneMat);
    browRidge.position.set(0, 1.54, 0.14);
    bodyGroup.add(browRidge);

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.22), boneMat);
    jaw.position.set(0, 1.3, 0.08);
    bodyGroup.add(jaw);

    for (const side of [-1, 1]) {
      const eyeSocket = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.08, 0.06), socketMat);
      eyeSocket.position.set(side * 0.085, 1.47, 0.17);
      bodyGroup.add(eyeSocket);
      const pinpoint = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), eerieEyeMat);
      pinpoint.position.set(side * 0.085, 1.47, 0.205);
      bodyGroup.add(pinpoint);
    }

    // Jagged Horned Undead War-Helm
    const helmDome = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.2, 7), rustIronMat);
    helmDome.position.set(0, 1.64, 0.01);
    helmDome.castShadow = true;
    bodyGroup.add(helmDome);
    const helmRim = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.38), bronzeTrimMat);
    helmRim.position.set(0, 1.56, 0.01);
    bodyGroup.add(helmRim);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.32, 5), boneMat);
      horn.position.set(side * 0.24, 1.72, 0.02);
      horn.rotation.z = -side * 0.68;
      bodyGroup.add(horn);
    }

    // Heavy Iron-Banded Undead Kite Shield with Embossed Skull Boss
    const shieldGroup = new THREE.Group();
    shieldGroup.position.set(-0.48, 0.88, 0.26);
    shieldGroup.rotation.y = -0.34;
    const shieldBody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.68, 0.075), rustIronMat);
    shieldBody.castShadow = true;
    shieldGroup.add(shieldBody);
    const shieldBorder = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.09), bronzeTrimMat);
    shieldBorder.position.y = 0.28;
    shieldGroup.add(shieldBorder);
    const shieldBoss = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), boneMat);
    shieldBoss.position.set(0, 0.04, 0.06);
    shieldBoss.scale.set(1.0, 1.15, 0.55);
    shieldGroup.add(shieldBoss);
    bodyGroup.add(shieldGroup);

    // Broad Notched Undead Runeblade Cleaver in Right Hand
    weaponSocket.position.set(0.46, 0.78, 0.26);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.02, 0.04), rustIronMat);
    blade.position.y = 0.54;
    blade.castShadow = true;
    weaponSocket.add(blade);
    const runeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.78, 0.052), eerieEyeMat);
    runeEdge.position.set(0, 0.54, 0);
    weaponSocket.add(runeEdge);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.075, 0.08), bronzeTrimMat);
    guard.position.y = 0.05;
    weaponSocket.add(guard);
    weaponSocket.rotation.x = Math.PI * 0.34;
    bodyGroup.add(weaponSocket);

    bodyGroup.scale.setScalar(scale * 1.06);
    return { ...emptyExtras, heightOffset: 2.08 * scale, wingLeftPivot: null, wingRightPivot: null };
  }

  // === ICONIC MONSTER 3: UNDEAD LICH / NECROMANCER (Levitating tattered dark robe + exposed ribcage with glowing emerald soulfire!) ===
  if (
    archId === 'dust_hexer' ||
    archId === 'troll_witchdoctor' ||
    archId === 'ash_pyromancer' ||
    archId === 'void_invoker' ||
    kind === 'BOSS_VAELEN'
  ) {
    const robeMat = makeEnemyMat(0x1f192c, 0.86, 0.08, undefined, 0, 'CLOTH');
    const boneMat = makeEnemyMat(0xd8d0be, 0.68, 0.08, undefined, 0, 'NONE');
    const soulfireMat = makeEnemyMat(0x22c55e, 0.12, 0.1, 0x10b981, 0.55);
    const crownMat = makeEnemyMat(0x9ca3af, 0.28, 0.84, undefined, 0, 'PLATE');

    // Tattered levitating lower robe (no feet touching ground!)
    const lowerRobe = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.92, 10, 1, true), robeMat);
    lowerRobe.position.y = 0.72;
    lowerRobe.castShadow = true;
    bodyGroup.add(lowerRobe);

    // Exposed skeletal ribcage cradling pulsing emerald soulfire!
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.58, 7), boneMat);
    spine.position.set(0, 1.24, -0.08);
    bodyGroup.add(spine);
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.22 - r * 0.015, 0.026, 5, 14, Math.PI * 1.45), boneMat);
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = -Math.PI * 0.22;
      rib.position.set(0, 1.42 - r * 0.11, 0.02);
      bodyGroup.add(rib);
    }
    const soulfireCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 1), soulfireMat);
    soulfireCore.position.set(0, 1.25, 0.06);
    bodyGroup.add(soulfireCore);

    // Spiked necromancer pauldrons + draped mantle
    for (const side of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.36, 7), robeMat);
      sh.position.set(side * 0.42, 1.54, 0);
      sh.rotation.z = -side * 0.65;
      bodyGroup.add(sh);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.34, 5, 7), boneMat);
      arm.position.set(side * 0.44, 1.22, 0.12);
      arm.rotation.x = -0.35;
      bodyGroup.add(arm);
    }

    // Skull head + glowing emerald eyes + spiked iron phylactery crown
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), boneMat);
    skull.position.y = 1.72;
    skull.scale.set(0.92, 1.08, 0.98);
    skull.castShadow = true;
    bodyGroup.add(skull);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), soulfireMat);
      eye.position.set(side * 0.08, 1.74, 0.19);
      bodyGroup.add(eye);
    }
    const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.032, 6, 14), crownMat);
    crownBand.rotation.x = Math.PI / 2;
    crownBand.position.y = 1.9;
    bodyGroup.add(crownBand);
    for (let c = 0; c < 5; c++) {
      const a = (c / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.24, 5), crownMat);
      spike.position.set(Math.cos(a) * 0.2, 2.04, Math.sin(a) * 0.2);
      bodyGroup.add(spike);
    }

    // Necrotic Staff
    weaponSocket.position.set(0.5, 1.18, 0.22);
    const staff = buildStaffMesh(0x22c55e);
    weaponSocket.add(staff.group);
    bodyGroup.add(weaponSocket);

    bodyGroup.scale.setScalar(scale);
    return {
      ...emptyExtras,
      heightOffset: 2.35 * scale,
      wingLeftPivot: null,
      wingRightPivot: null,
      soulfireCore,
      isFloatingLich: true,
    };
  }

  // === ICONIC MONSTER 4: BLACK DRAGONKIN EXECUTIONER (Glossy obsidian scale armor + horned draconic head + flapping wings!) ===
  if (archId === 'dragonkin_knight') {
    const obsidianScaleMat = makeMat(0x1b1d24, 0.22, 0.86, undefined, 0, 'PLATE');
    const wingMembraneMat = makeMat(0x5c1919, 0.56, 0.18, undefined, 0, 'CLOTH');
    const crimsonTrimMat = makeMat(0xb91c1c, 0.34, 0.65, 0x991b1b, 0.25, 'PLATE');

    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.3, 6, 8), obsidianScaleMat);
      leg.position.set(side * 0.2, 0.28, 0);
      leg.castShadow = true;
      bodyGroup.add(leg);
    }
    const torso = new THREE.Mesh(
      getSharedNamedGeo('sota_cuirass_lathe_v2', () => new THREE.LatheGeometry(CUIRASS_LATHE_POINTS, 18)),
      obsidianScaleMat,
    );
    torso.position.y = 0.44;
    torso.scale.set(1.24, 1.18, 1.0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    // Dorsal draconic spine ridge plates
    for (let sp = 0; sp < 4; sp++) {
      const crestPlate = new THREE.Mesh(getSharedConeGeo(0.06, 0.2, 4), crimsonTrimMat);
      crestPlate.position.set(0, 1.24 - sp * 0.2, -0.34);
      crestPlate.rotation.x = -1.25;
      bodyGroup.add(crestPlate);
    }

    const head = new THREE.Mesh(getSharedConeGeo(0.24, 0.58, 7), obsidianScaleMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 1.44, 0.16);
    head.castShadow = true;
    bodyGroup.add(head);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(getSharedConeGeo(0.065, 0.42, 6), crimsonTrimMat);
      horn.position.set(side * 0.2, 1.66, -0.02);
      horn.rotation.x = -0.45;
      horn.rotation.z = -side * 0.35;
      bodyGroup.add(horn);
      const eye = new THREE.Mesh(getSharedSphereGeo(0.04, 6, 6), eyeMat);
      eye.position.set(side * 0.12, 1.48, 0.28);
      bodyGroup.add(eye);
      const pauldron = new THREE.Mesh(getSharedDodecaGeo(0.26, 0), obsidianScaleMat);
      pauldron.position.set(side * 0.48, 1.12, 0);
      bodyGroup.add(pauldron);
    }

    // Flapping leathery dragon wings (shared cached ExtrudeGeometry!) + articulated bone spars
    const wingGeo = getSharedNamedGeo('sota_dragon_wing_v2', () =>
      new THREE.ExtrudeGeometry(DRAGON_WING_SHAPE, {
        depth: 0.035,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 1,
      }),
    );
    const wingLeftPivot = new THREE.Group();
    wingLeftPivot.position.set(-0.24, 1.08, -0.22);
    const wL = new THREE.Mesh(wingGeo, wingMembraneMat);
    wL.scale.set(-0.78, 0.78, 0.78);
    wL.rotation.x = -0.25;
    wingLeftPivot.add(wL);
    bodyGroup.add(wingLeftPivot);

    const wingRightPivot = new THREE.Group();
    wingRightPivot.position.set(0.24, 1.08, -0.22);
    const wR = new THREE.Mesh(wingGeo, wingMembraneMat);
    wR.scale.set(0.78, 0.78, 0.78);
    wR.rotation.x = -0.25;
    wingRightPivot.add(wR);
    bodyGroup.add(wingRightPivot);

    weaponSocket.position.set(0.56, 0.82, 0.24);
    const sw = buildSwordMesh();
    sw.group.scale.setScalar(1.22);
    weaponSocket.add(sw.group);
    weaponSocket.rotation.x = Math.PI * 0.25;
    bodyGroup.add(weaponSocket);

    bodyGroup.scale.setScalar(scale);
    return { ...emptyExtras, heightOffset: 2.15 * scale, wingLeftPivot, wingRightPivot };
  }

  if (kind === 'WOLF' || kind === 'PANTHER') {
    // Organic SOTA Quadruped Predator (Capsule ribcage, ruff mane, tapered muzzle, articulated limbs)
    const furMat = makeMat(arch?.colorPrimary ?? '#5a544c', 0.86, 0.04, undefined, 0, 'FUR');
    const maneMat = makeMat(arch?.colorAccent ?? '#8a7a64', 0.82, 0.06, undefined, 0, 'FUR');

    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.42, 8, 12), furMat);
    chest.rotation.x = Math.PI / 2;
    chest.position.set(0, 0.56, 0.12);
    chest.castShadow = true;
    bodyGroup.add(chest);

    const haunch = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.34, 8, 12), furMat);
    haunch.rotation.x = Math.PI / 2;
    haunch.position.set(0, 0.52, -0.26);
    haunch.castShadow = true;
    bodyGroup.add(haunch);

    const ruff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 1), maneMat);
    ruff.position.set(0, 0.64, 0.34);
    ruff.scale.set(1.05, 0.96, 0.85);
    bodyGroup.add(ruff);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), furMat);
    skull.position.set(0, 0.74, 0.56);
    skull.scale.set(0.95, 0.9, 1.15);
    skull.castShadow = true;
    bodyGroup.add(skull);

    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.32, 8), maneMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.68, 0.8);
    bodyGroup.add(snout);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 6), furMat);
      ear.position.set(side * 0.12, 0.94, 0.5);
      ear.rotation.z = -side * 0.16;
      bodyGroup.add(ear);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), eyeMat);
      eye.position.set(side * 0.1, 0.78, 0.72);
      bodyGroup.add(eye);
    }

    for (const [lx, lz] of [
      [-0.18, 0.32],
      [0.18, 0.32],
      [-0.18, -0.34],
      [0.18, -0.34],
    ]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.3, 5, 8), darkMat);
      leg.position.set(lx, 0.22, lz);
      leg.castShadow = true;
      bodyGroup.add(leg);
    }

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.52, 8), maneMat);
    tail.position.set(0, 0.64, -0.66);
    tail.rotation.x = -1.15;
    bodyGroup.add(tail);

    bodyGroup.scale.setScalar(scale);
    return { ...emptyExtras, heightOffset: 1.35 * scale, wingLeftPivot: null, wingRightPivot: null };
  }

  if (kind === 'SPARK') {
    const coreMat = makeMat(0x38bdf8, 0.18, 0.4, 0x38bdf8, 0.55);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 1), coreMat);
    core.position.y = 0.95;
    bodyGroup.add(core);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 8, 20), accentMat);
    ring.position.y = 0.95;
    ring.rotation.x = Math.PI / 3;
    bodyGroup.add(ring);

    const ring2 = ring.clone();
    ring2.rotation.y = Math.PI / 2;
    bodyGroup.add(ring2);
    return { ...emptyExtras, heightOffset: 1.55, wingLeftPivot: null, wingRightPivot: null };
  }

  if (kind === 'DRAGON') {
    // SOTA Winged Azerothian Drake / Frost Wyrm (Sculpted organic torso, horned skull, swept ExtrudeGeometry wings!)
    const wingMat = makeMat(arch?.colorAccent ?? '#38bdf8', 0.52, 0.18, undefined, 0, 'CLOTH');

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.88, 10, 14), primaryMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.y = 0.8;
    torso.castShadow = true;
    bodyGroup.add(torso);

    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.48, 8, 10), primaryMat);
    neck.position.set(0, 1.2, 0.68);
    neck.rotation.x = 0.42;
    bodyGroup.add(neck);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 6), primaryMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, 1.48, 1.06);
    head.castShadow = true;
    bodyGroup.add(head);

    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.5, 7), accentMat);
      horn.position.set(side * 0.2, 1.74, 0.84);
      horn.rotation.x = -0.52;
      horn.rotation.z = -side * 0.28;
      bodyGroup.add(horn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), eyeMat);
      eye.position.set(side * 0.15, 1.54, 1.18);
      bodyGroup.add(eye);
    }

    for (const [lx, lz] of [
      [-0.36, 0.42],
      [0.36, 0.42],
      [-0.36, -0.42],
      [0.36, -0.42],
    ]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.4, 6, 8), darkMat);
      leg.position.set(lx, 0.3, lz);
      leg.castShadow = true;
      bodyGroup.add(leg);
    }

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.35, 8), primaryMat);
    tail.position.set(0, 0.66, -1.2);
    tail.rotation.x = -Math.PI * 0.44;
    bodyGroup.add(tail);

    const wingGeo = new THREE.ExtrudeGeometry(DRAGON_WING_SHAPE, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1,
    });
    const wingLeftPivot = new THREE.Group();
    wingLeftPivot.position.set(-0.34, 1.04, 0.1);
    const wL = new THREE.Mesh(wingGeo, wingMat);
    wL.scale.x = -1;
    wL.rotation.x = -Math.PI / 2 + 0.22;
    wL.castShadow = true;
    wingLeftPivot.add(wL);
    bodyGroup.add(wingLeftPivot);

    const wingRightPivot = new THREE.Group();
    wingRightPivot.position.set(0.34, 1.04, 0.1);
    const wR = new THREE.Mesh(wingGeo, wingMat);
    wR.rotation.x = -Math.PI / 2 + 0.22;
    wR.castShadow = true;
    wingRightPivot.add(wR);
    bodyGroup.add(wingRightPivot);

    bodyGroup.scale.setScalar(scale);
    return { ...emptyExtras, heightOffset: 2.1 * scale, wingLeftPivot, wingRightPivot };
  }

  if (kind === 'EMBERLORD') {
    const magmaMat = makeMat(0xea580c, 0.25, 0.15, 0xea580c, 0.55);
    const obsidianMat = makeMat(0x1f191a, 0.36, 0.78, undefined, 0, 'PLATE');
    const goldMat = makeMat(0xd99626, 0.26, 0.88, undefined, 0, 'PLATE');

    const vortex = new THREE.Mesh(new THREE.ConeGeometry(0.86, 1.15, 14), magmaMat);
    vortex.position.y = 0.58;
    vortex.rotation.x = Math.PI;
    bodyGroup.add(vortex);

    const torso = new THREE.Mesh(new THREE.LatheGeometry(CUIRASS_LATHE_POINTS, 16), obsidianMat);
    torso.position.y = 1.06;
    torso.scale.set(1.65, 1.38, 1.35);
    torso.castShadow = true;
    bodyGroup.add(torso);

    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), obsidianMat);
      p.position.set(side * 0.78, 1.88, 0);
      bodyGroup.add(p);
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), magmaMat);
    head.position.y = 2.24;
    bodyGroup.add(head);

    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.075, 8, 14), goldMat);
    crown.position.y = 2.54;
    crown.rotation.x = Math.PI / 2;
    bodyGroup.add(crown);

    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.56, 7), obsidianMat);
      horn.position.set(side * 0.34, 2.7, 0);
      horn.rotation.z = -side * 0.38;
      bodyGroup.add(horn);
    }

    weaponSocket.position.set(0.82, 1.52, 0.24);
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 2.0, 10), obsidianMat);
    haft.position.y = 0.6;
    weaponSocket.add(haft);
    const hammer = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.72, 8), goldMat);
    hammer.rotation.z = Math.PI / 2;
    hammer.position.y = 1.58;
    hammer.castShadow = true;
    weaponSocket.add(hammer);
    const magmaCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), magmaMat);
    magmaCore.position.set(0, 1.58, 0.25);
    weaponSocket.add(magmaCore);
    weaponSocket.rotation.x = Math.PI * 0.28;
    bodyGroup.add(weaponSocket);

    bodyGroup.scale.setScalar(scale);
    return { ...emptyExtras, heightOffset: 3.1 * scale, wingLeftPivot: null, wingRightPivot: null };
  }

  // === ICONIC MONSTER 5: ORC GRUNT / WARBAND RAIDER (Broad hunched green-skinned torso, spiked leather pauldrons, lower tusks, horned brow helm & notched double-bit battleaxe!) ===
  const isBoss = Boolean(unit.isBoss);
  const orcSkinMat = makeEnemyMat(arch?.colorPrimary ?? '#4d7340', 0.72, 0.08, undefined, 0, 'SKIN');
  const leatherStrapMat = makeEnemyMat(0x4a2f1d, 0.84, 0.12, undefined, 0, 'WOOD');
  const forgedIronMat = makeEnemyMat(0x3a414c, 0.38, 0.82, undefined, 0, 'IRON_HAMMERED');
  const tuskMat = makeEnemyMat(0xefe6cf, 0.48, 0.08, undefined, 0, 'NONE');

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.24, 6, 8), darkMat);
    leg.position.set(side * 0.2, 0.24, 0);
    leg.castShadow = true;
    bodyGroup.add(leg);
  }

  // Broad hunched muscular Orc torso + crossed leather war-straps
  const torso = new THREE.Mesh(new THREE.LatheGeometry(CUIRASS_LATHE_POINTS, 14), orcSkinMat);
  torso.position.set(0, 0.42, 0.04);
  torso.rotation.x = 0.14;
  torso.scale.set(1.28, 1.08, 1.02);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const strapA = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.56), leatherStrapMat);
  strapA.position.set(0, 0.84, 0.06);
  strapA.rotation.z = 0.62;
  bodyGroup.add(strapA);
  const strapB = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.56), leatherStrapMat);
  strapB.position.set(0, 0.84, 0.06);
  strapB.rotation.z = -0.62;
  bodyGroup.add(strapB);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.068, 6, 14), leatherStrapMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.52;
  bodyGroup.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.08), forgedIronMat);
  buckle.position.set(0, 0.52, 0.34);
  bodyGroup.add(buckle);

  // Oversized spiked iron-bound leather pauldrons + muscular arms
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(isBoss ? 0.34 : 0.25, 10, 8), leatherStrapMat);
    pauldron.position.set(side * 0.5, 1.06, 0.04);
    pauldron.scale.set(1.15, 0.9, 1.05);
    pauldron.castShadow = true;
    bodyGroup.add(pauldron);

    for (let sp = 0; sp < 2; sp++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.24, 5), forgedIronMat);
      spike.position.set(side * (0.58 + sp * 0.06), 1.24 - sp * 0.08, 0.04 + (sp - 0.5) * 0.14);
      spike.rotation.z = -side * (0.45 + sp * 0.3);
      bodyGroup.add(spike);
    }

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.28, 6, 8), orcSkinMat);
    arm.position.set(side * 0.52, 0.74, 0.1);
    arm.castShadow = true;
    bodyGroup.add(arm);
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.18, 8), forgedIronMat);
    bracer.position.set(side * 0.52, 0.58, 0.14);
    bodyGroup.add(bracer);
  }

  // Heavy-browed Orc head + jutting ivory lower tusks + horned iron brow helm
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.255, 14, 12), orcSkinMat);
  head.position.set(0, 1.32, 0.12);
  head.scale.set(1.06, 0.96, 1.04);
  head.castShadow = true;
  bodyGroup.add(head);

  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.22), orcSkinMat);
  lowerJaw.position.set(0, 1.18, 0.22);
  bodyGroup.add(lowerJaw);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), eyeMat);
    eye.position.set(side * 0.1, 1.35, 0.34);
    bodyGroup.add(eye);
    // Jutting ivory tusks!
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.16, 6), tuskMat);
    tusk.position.set(side * 0.1, 1.25, 0.33);
    tusk.rotation.x = 0.24;
    tusk.rotation.z = -side * 0.2;
    bodyGroup.add(tusk);
    // Horned iron helm horns
    const horn = new THREE.Mesh(new THREE.ConeGeometry(isBoss ? 0.095 : 0.065, isBoss ? 0.46 : 0.32, 7), tuskMat);
    horn.position.set(side * 0.27, 1.5, 0.14);
    horn.rotation.z = -side * 0.64;
    horn.rotation.x = 0.25;
    bodyGroup.add(horn);
  }

  const browHelm = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54),
    forgedIronMat,
  );
  browHelm.position.set(0, 1.36, 0.12);
  bodyGroup.add(browHelm);

  // Heavy Notched Double-Bit Orc Battleaxe
  weaponSocket.position.set(0.58, 0.78, 0.24);
  const axeShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, isBoss ? 1.58 : 1.24, 8), leatherStrapMat);
  axeShaft.position.y = 0.48;
  axeShaft.castShadow = true;
  weaponSocket.add(axeShaft);
  for (const side of [-1, 1]) {
    const axeBlade = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.16, 0.065, 6), forgedIronMat);
    axeBlade.rotation.x = Math.PI / 2;
    axeBlade.position.set(side * 0.2, isBoss ? 1.12 : 0.92, 0);
    axeBlade.scale.set(1.25, 1.0, 1.35);
    axeBlade.castShadow = true;
    weaponSocket.add(axeBlade);
  }
  const axeSpike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.24, 5), forgedIronMat);
  axeSpike.position.y = isBoss ? 1.36 : 1.14;
  weaponSocket.add(axeSpike);
  weaponSocket.rotation.x = Math.PI * 0.32;
  bodyGroup.add(weaponSocket);

  bodyGroup.scale.setScalar(scale);
  return { ...emptyExtras, heightOffset: 1.98 * scale, wingLeftPivot: null, wingRightPivot: null };
}

export const proceduralRigAdapter: RigModelAdapter = {
  createRig(unit: UnitState, shadowTex: THREE.CanvasTexture): CharacterRigInstance {
    const root = new THREE.Group();
    root.position.set(unit.pos.x, 0, unit.pos.z);

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const weaponSocket = new THREE.Group();
    const offhandSocket = new THREE.Group();

    const isFellow = unit.id.startsWith('fellow-');
    const shadowRadius = unit.isBoss ? 1.65 : 0.88;
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: isFellow ? 0.64 : 0.78,
      depthWrite: false,
    });
    const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(shadowRadius, 22), shadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.014;
    root.add(shadowDisc);

    // Clean, Refined Ground Faction Beacons (ZERO cluttered stacked rings!):
    // - MC: Subtle soft golden glow + slim imperial gold ring
    // - 4 Party Teammates: Whisper-soft sky-blue thin ring
    // - Regular Untargeted Enemies: NO permanent floor ring (only Bosses get a restrained gold-red trim; active target uses hardTargetRing!)
    // - Fellow Passersby: ZERO Ground Rings
    const formationRingGroup = new THREE.Group();
    formationRingGroup.position.y = 0.022;
    if (unit.isPlayer && !isFellow) {
      if (unit.isMainCharacter) {
        const mcFloorDisc = new THREE.Mesh(
          getSharedCircleGeo(0.84, 24),
          new THREE.MeshBasicMaterial({
            color: 0xfacc15,
            transparent: true,
            opacity: 0.12,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        mcFloorDisc.rotation.x = -Math.PI / 2;
        formationRingGroup.add(mcFloorDisc);

        const innerGold = new THREE.Mesh(
          getSharedRingGeo(0.78, 0.85, 28),
          new THREE.MeshBasicMaterial({
            color: 0xffe27a,
            transparent: true,
            opacity: 0.56,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        innerGold.rotation.x = -Math.PI / 2;
        formationRingGroup.add(innerGold);
      } else {
        const allyDisc = new THREE.Mesh(
          getSharedCircleGeo(0.76, 20),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.08,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        allyDisc.rotation.x = -Math.PI / 2;
        formationRingGroup.add(allyDisc);

        const allyCyan = new THREE.Mesh(
          getSharedRingGeo(0.72, 0.78, 24),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.34,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        allyCyan.rotation.x = -Math.PI / 2;
        formationRingGroup.add(allyCyan);
      }
    } else if (!unit.isPlayer && unit.isBoss) {
      // Only Bosses get a clean subtle gold-crimson floor trim; regular mobs stay ring-free until targeted!
      const eRad = 1.44;
      const bossTrimRing = new THREE.Mesh(
        getSharedRingGeo(eRad * 0.92, eRad, 28),
        new THREE.MeshBasicMaterial({
          color: 0xea580c,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      bossTrimRing.rotation.x = -Math.PI / 2;
      formationRingGroup.add(bossTrimRing);
    } else {
      formationRingGroup.visible = false;
    }
    root.add(formationRingGroup);

    // Heroic Fallen Soul Tombstone + Spectral Spirit Wisp (replaces flattened corpse pancakes for party heroes!)
    let soulTombstoneGroup: THREE.Group | null = null;
    let soulWispMesh: THREE.Mesh | null = null;
    if (unit.isPlayer && !isFellow) {
      soulTombstoneGroup = new THREE.Group();
      soulTombstoneGroup.visible = false;

      const stoneMat = makeSotaMaterial(0x525866, 0.86, 0.14, 'STONE_MOSS', undefined, 0, 'PROP');
      const runeGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const spiritOrbMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.78,
      });

      const plinth = new THREE.Mesh(getSharedBoxGeo(0.74, 0.18, 0.44), stoneMat);
      plinth.position.y = 0.09;
      plinth.castShadow = true;
      soulTombstoneGroup.add(plinth);

      const slab = new THREE.Mesh(getSharedBoxGeo(0.56, 0.84, 0.2), stoneMat);
      slab.position.y = 0.56;
      slab.castShadow = true;
      soulTombstoneGroup.add(slab);

      const archTop = new THREE.Mesh(getSharedCylinderGeo(0.28, 0.28, 0.2, 10), stoneMat);
      archTop.rotation.x = Math.PI / 2;
      archTop.position.y = 0.98;
      soulTombstoneGroup.add(archTop);

      // Glowing etched Warcraft spectral cross rune on front & back of gravestone
      const crossV = new THREE.Mesh(getSharedBoxGeo(0.08, 0.44, 0.22), runeGlowMat);
      crossV.position.y = 0.68;
      soulTombstoneGroup.add(crossV);
      const crossH = new THREE.Mesh(getSharedBoxGeo(0.26, 0.08, 0.22), runeGlowMat);
      crossH.position.y = 0.78;
      soulTombstoneGroup.add(crossH);

      // Levitating spectral blue spirit wisp + soft ground aura halo
      soulWispMesh = new THREE.Mesh(getSharedOctaGeo(0.18, 1), spiritOrbMat);
      soulWispMesh.position.set(0, 1.56, 0);
      soulTombstoneGroup.add(soulWispMesh);

      const spiritRing = new THREE.Mesh(
        getSharedRingGeo(0.62, 0.74, 24),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.44,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      spiritRing.rotation.x = -Math.PI / 2;
      spiritRing.position.y = 0.035;
      soulTombstoneGroup.add(spiritRing);

      root.add(soulTombstoneGroup);
    }

    const ringRadius = unit.isBoss ? 1.55 : 0.82;
    const aggroRingMat = new THREE.MeshBasicMaterial({
      color: 0xe63946,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const aggroRing = new THREE.Mesh(
      new THREE.RingGeometry(ringRadius * 0.9, ringRadius, 24),
      aggroRingMat,
    );
    aggroRing.rotation.x = -Math.PI / 2;
    aggroRing.position.y = 0.03;
    aggroRing.visible = !isFellow;
    root.add(aggroRing);

    const selectMat = new THREE.MeshBasicMaterial({
      color: 0xf0d078,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const selectRing = new THREE.Mesh(
      new THREE.RingGeometry(ringRadius * 1.06, ringRadius * 1.12, 24),
      selectMat,
    );
    selectRing.rotation.x = -Math.PI / 2;
    selectRing.position.y = 0.034;
    selectRing.visible = false;
    root.add(selectRing);

    let bladeMat: THREE.MeshStandardMaterial | null = null;
    let glowMesh: THREE.Mesh | null = null;
    let leftLegPivot: THREE.Group | null = null;
    let rightLegPivot: THREE.Group | null = null;
    let leftArmPivot: THREE.Group | null = null;
    let rightArmPivot: THREE.Group | null = null;
    let capePivot: THREE.Group | null = null;
    let wingLeftPivot: THREE.Group | null = null;
    let wingRightPivot: THREE.Group | null = null;
    let arcaneHalo: THREE.Group | null = null;
    let candleFlame: THREE.Mesh | null = null;
    let sawBlade: THREE.Group | null = null;
    let soulfireCore: THREE.Mesh | null = null;
    let smokePuffs: THREE.Mesh[] = [];
    let isFloatingLich = false;
    let weaponEnchantGroup: THREE.Group | null = null;
    let heightOffset = 2.0;

    const proceduralFallbackGroup = new THREE.Group();
    bodyGroup.add(proceduralFallbackGroup);

    if (unit.isPlayer && unit.classId) {
      const res = buildHeroComposite(
        unit.classId,
        proceduralFallbackGroup,
        weaponSocket,
        offhandSocket,
        isFellow ? 'FELLOW' : 'HERO',
      );
      bladeMat = res.bladeMat;
      glowMesh = res.glowMesh;
      leftLegPivot = res.leftLegPivot;
      rightLegPivot = res.rightLegPivot;
      leftArmPivot = res.leftArmPivot;
      rightArmPivot = res.rightArmPivot;
      capePivot = res.capePivot;
      arcaneHalo = res.arcaneHalo;
      weaponEnchantGroup = res.weaponEnchantGroup;
      heightOffset = 2.02;
    } else {
      const enemyRes = buildEnemyComposite(unit, proceduralFallbackGroup, weaponSocket);
      heightOffset = enemyRes.heightOffset;
      wingLeftPivot = enemyRes.wingLeftPivot;
      wingRightPivot = enemyRes.wingRightPivot;
      candleFlame = enemyRes.candleFlame;
      sawBlade = enemyRes.sawBlade;
      soulfireCore = enemyRes.soulfireCore;
      smokePuffs = enemyRes.smokePuffs;
      isFloatingLich = enemyRes.isFloatingLich;
    }

    const flashMaterials: Array<{ mat: THREE.MeshStandardMaterial; baseEmissive: THREE.Color }> = [];
    proceduralFallbackGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        flashMaterials.push({ mat: obj.material, baseEmissive: obj.material.emissive.clone() });
      }
    });

    let isDisposed = false;
    let countedActiveGlb = false;
    let currentCastShadow = true;

    const applyCastShadowToBody = (enabled: boolean) => {
      bodyGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = enabled;
        }
      });
    };

    const instance: CharacterRigInstance = {
      unitId: unit.id,
      root,
      bodyGroup,
      weaponSocket,
      offhandSocket,
      leftLegPivot,
      rightLegPivot,
      leftArmPivot,
      rightArmPivot,
      capePivot,
      wingLeftPivot,
      wingRightPivot,
      arcaneHalo,
      candleFlame,
      sawBlade,
      soulfireCore,
      smokePuffs,
      isFloatingLich,
      weaponEnchantGroup,
      aggroRing,
      aggroRingMat,
      selectRing,
      formationRingGroup,
      soulTombstoneGroup,
      soulWispMesh,
      weaponGlowMesh: glowMesh,
      weaponBladeMat: bladeMat,
      flashMaterials,
      hitFlashTimer: 0,
      attackSwingTimer: 0,
      recoilOffsetX: 0,
      recoilOffsetZ: 0,
      deathLaunchVx: 0,
      deathLaunchVy: 0,
      deathLaunchVz: 0,
      deathLaunchPosY: 0,
      frostShellMesh: null,
      deathTimer: 0,
      isDeadVisual: false,
      lastWeaponKey: '',
      walkPhase: 0,
      heightOffset,
      shadowDisc,
      shadowRadius,
      pendingAnimDt: 0,
      glbAnim: null,
      isRealGlb: false,
      glbIsRanged: false,
      glbIsCaster: false,
      glbIsDualWield: false,

      setCastShadowEnabled(enabled: boolean) {
        if (currentCastShadow === enabled) return;
        currentCastShadow = enabled;
        applyCastShadowToBody(enabled);
      },

      updateWeaponVisual(
        rarity: Rarity | undefined,
        itemId: string | undefined,
        enchantId?: string,
      ) {
        const key = `${rarity ?? 'NONE'}-${itemId ?? ''}-${enchantId ?? ''}`;
        if (key === instance.lastWeaponKey) return;
        instance.lastWeaponKey = key;

        const encDef = enchantId ? WEAPON_ENCHANTS.find((e) => e.id === enchantId) : undefined;
        const rarityHex = rarity ? RARITY_COLORS[rarity] : '#d4dce6';
        const auraHex = encDef ? encDef.glowHex : rarityHex;

        // Dynamically scale weapon presence slightly for higher-tier epic/rare loot swaps!
        const tierScale = rarity === 'EPIC' ? 1.18 : rarity === 'RARE' ? 1.1 : rarity === 'UNCOMMON' ? 1.04 : 1.0;
        instance.weaponSocket.scale.setScalar(tierScale);

        if (instance.weaponBladeMat) {
          if (encDef) {
            instance.weaponBladeMat.color.set(auraHex);
            instance.weaponBladeMat.emissive.set(auraHex);
            instance.weaponBladeMat.emissiveIntensity = 0.55;
          } else if (rarity === 'RARE' || rarity === 'EPIC') {
            instance.weaponBladeMat.color.set(rarityHex);
            instance.weaponBladeMat.emissive.set(rarityHex);
            instance.weaponBladeMat.emissiveIntensity = rarity === 'EPIC' ? 0.52 : 0.36;
          } else if (rarity === 'UNCOMMON') {
            instance.weaponBladeMat.color.set(0xc8f5c4);
            instance.weaponBladeMat.emissive.set(0x1eff00);
            instance.weaponBladeMat.emissiveIntensity = 0.18;
          } else {
            instance.weaponBladeMat.color.set(0xdce4ee);
            instance.weaponBladeMat.emissive.set(0x000000);
            instance.weaponBladeMat.emissiveIntensity = 0;
          }
        }
        const showAura = Boolean(encDef) || rarity === 'RARE' || rarity === 'EPIC';
        if (instance.weaponGlowMesh) {
          instance.weaponGlowMesh.visible = showAura;
          if (showAura && instance.weaponGlowMesh.material instanceof THREE.MeshBasicMaterial) {
            instance.weaponGlowMesh.material.color.set(auraHex);
            instance.weaponGlowMesh.material.opacity = encDef ? 0.44 : rarity === 'EPIC' ? 0.38 : 0.28;
          }
        }
        if (instance.weaponEnchantGroup) {
          instance.weaponEnchantGroup.visible = showAura;
          instance.weaponEnchantGroup.traverse((c) => {
            if (c instanceof THREE.Mesh && c.material instanceof THREE.MeshBasicMaterial) {
              c.material.color.set(auraHex);
            }
          });
        }
      },

      triggerHitFlash() {
        instance.hitFlashTimer = 0.095;
      },

      triggerHitRecoil(dirX: number, dirZ: number, strength = 0.34) {
        const len = Math.hypot(dirX, dirZ) || 1;
        instance.recoilOffsetX = (dirX / len) * strength;
        instance.recoilOffsetZ = (dirZ / len) * strength;
      },

      triggerDeathLaunch(dirX: number, dirZ: number, strength = 4.6) {
        const len = Math.hypot(dirX, dirZ) || 1;
        instance.deathLaunchVx = (dirX / len) * strength;
        instance.deathLaunchVz = (dirZ / len) * strength;
        instance.deathLaunchVy = 3.2;
        instance.deathLaunchPosY = 0;
      },

      triggerAttackSwing() {
        instance.attackSwingTimer = 0.26;
      },

      dispose() {
        isDisposed = true;
        if (countedActiveGlb) {
          countedActiveGlb = false;
          noteActiveGlb('rig', -1);
        }
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            safeDisposeGeometry(obj.geometry);
            safeDisposeMaterial(obj.material);
          }
        });
      },
    };

    // Translucent Frost Crystal Encasement shell (shown when rooted/frozen by Frost Nova / Ice Trap!)
    const frostShellGeo = new THREE.OctahedronGeometry(0.76, 1);
    frostShellGeo.scale(0.92, 1.48, 0.92);
    const frostShellMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.48,
      roughness: 0.12,
      metalness: 0.22,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    const frostShellMesh = new THREE.Mesh(frostShellGeo, frostShellMat);
    frostShellMesh.position.y = 0.98;
    frostShellMesh.visible = false;
    root.add(frostShellMesh);
    instance.frostShellMesh = frostShellMesh;

    const mh = unit.equipment.MainHand;
    instance.updateWeaponVisual(mh?.rarity, mh?.id, mh?.enchantId);

    // Mount authentic KayKit / Quaternius rigged CC0 .glb character or monster model!
    if (unit.isPlayer && unit.classId) {
      const glbId = resolveHeroGlbId(unit.classId);
      const weapons = resolveHeroWeaponGlbs(unit.classId);
      const rimProfile: RimLightProfile = isFellow ? 'FELLOW' : 'HERO';
      const targetHeight = resolveHeroTargetHeight({
        isMainCharacter: unit.isMainCharacter,
        role: unit.role,
        classId: unit.classId,
        isFellow,
      });

      void Promise.all([loadRealGlb(glbId), loadKayKitAnimationClips()]).then(([gltf, kaykitClips]) => {
        if (isDisposed || !gltf) return;
        const inst = instantiateNormalizedGlb(gltf, {
          targetHeight,
          rimProfile,
          isSkinned: true,
        });
        proceduralFallbackGroup.visible = false;
        bodyGroup.add(inst.wrapper);
        attachWeaponsToKayKitBones(inst.modelRoot, weapons.mainHand, weapons.offHand, rimProfile);

        const ctrl = new GlbSkeletalAnimController(
          inst.modelRoot,
          kaykitClips.size > 0 ? kaykitClips : inst.animations,
        );
        ctrl.playState('IDLE', Boolean(weapons.isDualWield));

        instance.glbAnim = ctrl;
        instance.isRealGlb = true;
        instance.glbIsRanged = Boolean(weapons.isRanged);
        instance.glbIsCaster = Boolean(weapons.isCaster);
        instance.glbIsDualWield = Boolean(weapons.isDualWield);
        instance.heightOffset = targetHeight + 0.16;
        instance.flashMaterials.length = 0;
        instance.flashMaterials.push(...inst.flashMaterials);

        countedActiveGlb = true;
        noteActiveGlb('rig', 1);
        if (!currentCastShadow) applyCastShadowToBody(false);
        instance.onRealGlbMounted?.();
      });
    } else {
      const spec = resolveEnemyGlbSpec(unit);
      void Promise.all([
        loadRealGlb(spec.glbId),
        spec.usesKayKitAnims ? loadKayKitAnimationClips() : Promise.resolve(null),
      ]).then(([gltf, kaykitClips]) => {
        if (isDisposed || !gltf) return;
        const inst = instantiateNormalizedGlb(gltf, {
          targetHeight: spec.targetHeight,
          rimProfile: 'ENEMY',
          isSkinned: true,
          tintHex: spec.tintHex,
          tintStrength: spec.tintStrength,
          rotationY: spec.rotationY,
        });
        proceduralFallbackGroup.visible = false;
        bodyGroup.add(inst.wrapper);

        if (spec.usesKayKitAnims && (spec.weaponMain || spec.weaponOff)) {
          attachWeaponsToKayKitBones(inst.modelRoot, spec.weaponMain ?? null, spec.weaponOff ?? null, 'ENEMY');
        }

        const clipSource = spec.usesKayKitAnims && kaykitClips && kaykitClips.size > 0 ? kaykitClips : inst.animations;
        if ((Array.isArray(clipSource) ? clipSource.length : clipSource.size) > 0) {
          const ctrl = new GlbSkeletalAnimController(inst.modelRoot, clipSource);
          ctrl.playState('IDLE');
          instance.glbAnim = ctrl;
        }

        instance.isRealGlb = true;
        instance.isFloatingLich = false;
        instance.heightOffset = Math.max(1.72, spec.targetHeight + 0.18);
        instance.flashMaterials.length = 0;
        instance.flashMaterials.push(...inst.flashMaterials);

        countedActiveGlb = true;
        noteActiveGlb('rig', 1);
        if (!currentCastShadow) applyCastShadowToBody(false);
        instance.onRealGlbMounted?.();
      });
    }

    return instance;
  },
};

export interface QuestGiverRig {
  root: THREE.Group;
  markerGroup: THREE.Group;
  exclamationStem: THREE.Mesh;
  questionLoop: THREE.Mesh;
  markerMat: THREE.MeshStandardMaterial;
  update?: (dt: number) => void;
}

/**
 * Marshal Rowan — interactive Alliance Quest Giver stationed by Goldbrook camp
 * with a hovering, rotating 3D golden '!' / '?' quest icon above his head.
 */
export function createQuestGiverRig(shadowTex: THREE.CanvasTexture): QuestGiverRig {
  const root = new THREE.Group();
  const armorMat = makeMat(0x23447e, 0.34, 0.72, undefined, 0, 'PLATE');
  const goldMat = makeMat(0xe5b742, 0.24, 0.86, undefined, 0, 'PLATE');
  const skinMat = makeMat(0xe8be94, 0.75, 0.04, undefined, 0, 'SKIN');
  const bootMat = makeMat(0x222026, 0.82, 0.18, undefined, 0, 'PLATE');
  const capeMat = makeMat(0x8c1919, 0.84, 0.05, undefined, 0, 'CLOTH');

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const fallbackNpcGroup = new THREE.Group();
  root.add(fallbackNpcGroup);

  // Articulated Armored Greaves
  const legGeo = new THREE.CapsuleGeometry(0.11, 0.28, 6, 10);
  const legL = new THREE.Mesh(legGeo, bootMat);
  legL.position.set(-0.14, 0.25, 0);
  legL.castShadow = true;
  fallbackNpcGroup.add(legL);
  const legR = legL.clone();
  legR.position.x = 0.14;
  fallbackNpcGroup.add(legR);

  // Sculpted Heroic Cuirass (LatheGeometry) + Gold Belt + Tabard
  const torso = new THREE.Mesh(new THREE.LatheGeometry(CUIRASS_LATHE_POINTS, 14), armorMat);
  torso.position.y = 0.44;
  torso.scale.set(1.06, 1.15, 0.92);
  torso.castShadow = true;
  fallbackNpcGroup.add(torso);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.045, 6, 14), goldMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.52;
  fallbackNpcGroup.add(belt);

  // Armored Arms
  const armGeo = new THREE.CapsuleGeometry(0.085, 0.28, 6, 10);
  const armL = new THREE.Mesh(armGeo, armorMat);
  armL.position.set(-0.38, 0.82, 0.04);
  armL.rotation.z = 0.16;
  fallbackNpcGroup.add(armL);
  const armR = armL.clone();
  armR.position.x = 0.38;
  armR.rotation.z = -0.16;
  fallbackNpcGroup.add(armR);

  // Flowing Tapered Crimson Royal Cloak
  const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 0.82, 10, 1, true, Math.PI * 0.7, Math.PI * 0.6), capeMat);
  cape.material.side = THREE.DoubleSide;
  cape.position.set(0, 0.72, -0.06);
  cape.rotation.x = 0.14;
  fallbackNpcGroup.add(cape);

  // Layered Curved Lion-Crest Pauldrons
  const pauldronGeo = new THREE.SphereGeometry(0.21, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const pL = new THREE.Mesh(pauldronGeo, goldMat);
  pL.position.set(-0.39, 1.03, 0);
  pL.rotation.z = 0.32;
  fallbackNpcGroup.add(pL);
  const pR = pL.clone();
  pR.position.x = 0.39;
  pR.rotation.z = -0.32;
  fallbackNpcGroup.add(pR);

  // Sculpted Head + Lion-Crest Marshal Helm & Crimson Plume
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skinMat);
  head.position.y = 1.32;
  head.castShadow = true;
  fallbackNpcGroup.add(head);

  const helm = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    goldMat,
  );
  helm.position.y = 1.35;
  fallbackNpcGroup.add(helm);

  const plume = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.24, 6, 8), capeMat);
  plume.position.set(0, 1.62, -0.08);
  plume.rotation.x = -0.52;
  fallbackNpcGroup.add(plume);

  // Subtle golden clickable base ring
  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.82, 24),
    new THREE.MeshBasicMaterial({
      color: 0xe6b835,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.03;
  root.add(baseRing);

  // Hovering 3D Golden '!' / '?' Marker
  const markerGroup = new THREE.Group();
  markerGroup.position.y = 2.62;
  const markerMat = makeMat(0xffd700, 0.22, 0.55, 0xd48c00, 0.45);

  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), markerMat);
  dot.position.y = -0.34;
  markerGroup.add(dot);

  const exclamationStem = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.065, 0.62, 10), markerMat);
  exclamationStem.position.y = 0.16;
  markerGroup.add(exclamationStem);

  const questionLoop = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.075, 6, 12, Math.PI * 1.45), markerMat);
  questionLoop.position.y = 0.24;
  questionLoop.rotation.z = -0.4;
  questionLoop.visible = false;
  markerGroup.add(questionLoop);

  root.add(markerGroup);

  let npcAnim: GlbSkeletalAnimController | null = null;
  let npcIdleCycle = 0;
  void Promise.all([loadRealGlb('hero_knight_npc'), loadKayKitAnimationClips()]).then(([gltf, clips]) => {
    if (!gltf) return;
    const inst = instantiateNormalizedGlb(gltf, {
      targetHeight: 2.08,
      rimProfile: 'HERO',
      isSkinned: true,
    });
    fallbackNpcGroup.visible = false;
    root.add(inst.wrapper);
    attachWeaponsToKayKitBones(inst.modelRoot, 'weapon_sword', 'weapon_shield', 'HERO');
    npcAnim = new GlbSkeletalAnimController(inst.modelRoot, clips.size > 0 ? clips : inst.animations);
    npcAnim.playState('IDLE');
    noteActiveGlb('rig', 1);
  });

  return {
    root,
    markerGroup,
    exclamationStem,
    questionLoop,
    markerMat,
    update(dt: number) {
      if (!npcAnim) return;
      npcIdleCycle = (npcIdleCycle + dt) % 9.5;
      npcAnim.playState(npcIdleCycle > 7.4 ? 'WAVE' : 'IDLE', false, dt);
      npcAnim.update(dt);
    },
  };
}

/**
 * 3D Alliance Command Rally Banner planted via [G] to reposition the 5-man squad.
 */
export function createRallyBannerMesh(): { group: THREE.Group; cloth: THREE.Mesh; ring: THREE.Mesh } {
  const group = new THREE.Group();
  const poleMat = makeMat(0x6b4628, 0.78, 0.16);
  const goldMat = makeMat(0xf5c542, 0.2, 0.88, 0xf59e0b, 0.4);
  const clothMat = makeMat(0x1d4ed8, 0.62, 0.12, 0x3b82f6, 0.28);
  clothMat.side = THREE.DoubleSide;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 3.2, 6), poleMat);
  pole.position.y = 1.6;
  pole.castShadow = true;
  group.add(pole);

  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.08), goldMat);
  cross.position.y = 2.95;
  group.add(cross);

  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), goldMat);
  finial.position.y = 3.32;
  group.add(finial);

  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.38, 0.05), clothMat);
  cloth.position.set(0, 2.22, 0.04);
  group.add(cloth);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.9, 2.25, 28),
    new THREE.MeshBasicMaterial({
      color: 0xffd100,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.045;
  group.add(ring);

  group.visible = false;
  return { group, cloth, ring };
}
