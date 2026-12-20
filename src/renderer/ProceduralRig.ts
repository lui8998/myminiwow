import * as THREE from 'three';
import { WEAPON_ENCHANTS } from '../sim/data/journey';
import { ENEMY_ARCHETYPES } from '../sim/data/zones';
import { RARITY_COLORS } from '../sim/lootGenerator';
import type { ClassId, Rarity, UnitState } from '../sim/types';
import { makeSotaMaterial, type SotaSurfaceKind } from './sotaMaterials';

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
  aggroRing: THREE.Mesh;
  aggroRingMat: THREE.MeshBasicMaterial;
  selectRing: THREE.Mesh;
  weaponGlowMesh: THREE.Mesh | null;
  weaponBladeMat: THREE.MeshStandardMaterial | null;
  flashMaterials: Array<{ mat: THREE.MeshStandardMaterial; baseEmissive: THREE.Color }>;
  hitFlashTimer: number;
  attackSwingTimer: number;
  deathTimer: number;
  isDeadVisual: boolean;
  lastWeaponKey: string;
  walkPhase: number;
  heightOffset: number;
  updateWeaponVisual: (
    rarity: Rarity | undefined,
    itemId: string | undefined,
    enchantId?: string,
  ) => void;
  triggerHitFlash: () => void;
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

function buildSwordMesh(): { group: THREE.Group; bladeMat: THREE.MeshStandardMaterial; glowMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const hiltMat = makeMat(0x4b3220, 0.84, 0.12, undefined, 0, 'WOOD');
  const guardMat = makeMat(0xc99a3a, 0.28, 0.88, undefined, 0, 'PLATE');
  const bladeMat = makeMat(0xcfd8e3, 0.24, 0.88, undefined, 0, 'PLATE');

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 1), guardMat);
  pommel.position.y = -0.12;
  g.add(pommel);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.3, 10), hiltMat);
  grip.position.y = 0.05;
  g.add(grip);

  // Winged curved crossguard
  const guardCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 8), guardMat);
  guardCenter.rotation.x = Math.PI / 2;
  guardCenter.position.y = 0.22;
  g.add(guardCenter);
  for (const side of [-1, 1]) {
    const quillon = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 6), guardMat);
    quillon.position.set(side * 0.15, 0.24, 0);
    quillon.rotation.z = -side * 1.25;
    g.add(quillon);
  }

  // Beveled ExtrudeGeometry broadsword blade
  const bladeGeo = new THREE.ExtrudeGeometry(SWORD_BLADE_SHAPE, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0.23, -0.011);
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.castShadow = true;
  g.add(blade);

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

function buildShieldMesh(): THREE.Group {
  const g = new THREE.Group();
  const metalMat = makeMat(0x43536b, 0.32, 0.82, undefined, 0, 'PLATE');
  const trimMat = makeMat(0xcfa03e, 0.26, 0.88, undefined, 0, 'PLATE');
  const crestMat = makeMat(0x1e40af, 0.56, 0.24, undefined, 0, 'CLOTH');

  const shieldGeo = new THREE.ExtrudeGeometry(HEATER_SHIELD_SHAPE, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  shieldGeo.translate(0, 0, -0.03);
  const body = new THREE.Mesh(shieldGeo, metalMat);
  body.castShadow = true;
  g.add(body);

  const inlay = new THREE.Mesh(shieldGeo, crestMat);
  inlay.scale.set(0.76, 0.76, 1.15);
  inlay.position.z = 0.01;
  g.add(inlay);

  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), trimMat);
  boss.rotation.x = Math.PI / 2;
  boss.position.z = 0.05;
  g.add(boss);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 6, 14), trimMat);
  rim.position.z = 0.055;
  g.add(rim);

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
): {
  bladeMat: THREE.MeshStandardMaterial | null;
  glowMesh: THREE.Mesh | null;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  capePivot: THREE.Group;
} {
  const skinMat = makeMat(0xf2cba6, 0.75, 0.04);
  const darkBootMat = makeMat(0x25232b, 0.8, 0.18);

  const paletteByClass: Record<ClassId, { primary: number; secondary: number; accent: number; metal: number }> = {
    DAWNBRINGER: { primary: 0xe9e2cc, secondary: 0x1e40af, accent: 0xf3c64f, metal: 0.82 },
    VANGUARD: { primary: 0x3b4d68, secondary: 0x8b2626, accent: 0xd9a844, metal: 0.8 },
    CLERIC: { primary: 0xf0ead8, secondary: 0x385280, accent: 0xebc04f, metal: 0.28 },
    ARCANIST: { primary: 0x223868, secondary: 0x172140, accent: 0x4cc9f0, metal: 0.22 },
    SHADOWBLADE: { primary: 0x252836, secondary: 0x5c2237, accent: 0xffc857, metal: 0.36 },
    WILDSTALKER: { primary: 0x2b5434, secondary: 0x5c3e26, accent: 0xabd473, metal: 0.26 },
  };
  const pal = paletteByClass[classId];

  const armorMat = makeMat(pal.primary, pal.metal > 0.5 ? 0.32 : 0.78, pal.metal, undefined, 0, pal.metal > 0.5 ? 'PLATE' : 'CLOTH');
  const clothMat = makeMat(pal.secondary, 0.84, 0.05, undefined, 0, 'CLOTH');
  const leatherMat = makeMat(0x47301e, 0.82, 0.12, undefined, 0, 'WOOD');
  const trimMat = makeMat(pal.accent, 0.28, 0.86, undefined, 0, 'PLATE');

  // 1. Sculpted Articulated Legs + Knee Cops + Sabaton Boots (CapsuleGeometry — zero blocky cubes!)
  const buildLeg = (side: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, 0.46, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.16, 6, 10), armorMat);
    thigh.position.y = -0.14;
    thigh.castShadow = true;
    pivot.add(thigh);

    const kneeCop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), trimMat);
    kneeCop.position.set(0, -0.22, 0.04);
    kneeCop.scale.set(0.95, 0.85, 0.8);
    pivot.add(kneeCop);

    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.24, 10), darkBootMat);
    greave.position.y = -0.34;
    greave.castShadow = true;
    pivot.add(greave);

    const sabaton = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.14, 5, 8), darkBootMat);
    sabaton.rotation.x = Math.PI / 2;
    sabaton.position.set(0, -0.42, 0.06);
    pivot.add(sabaton);

    return pivot;
  };
  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);
  bodyGroup.add(leftLegPivot);
  bodyGroup.add(rightLegPivot);

  // 2. Sculpted Contoured Hero Torso (LatheGeometry V-Taper Cuirass or Flowing Archmage Robes!)
  const isRobeClass = classId === 'CLERIC' || classId === 'ARCANIST';
  if (isRobeClass) {
    const robe = new THREE.Mesh(new THREE.LatheGeometry(ROBE_LATHE_POINTS, 16), armorMat);
    robe.position.y = 0.08;
    robe.scale.set(1.0, 1.02, 0.86);
    robe.castShadow = true;
    bodyGroup.add(robe);

    const stole = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.36, 0.68, 12, 1, true, -0.45, 0.9), clothMat);
    stole.position.set(0, 0.52, 0.04);
    bodyGroup.add(stole);
  } else {
    const cuirass = new THREE.Mesh(new THREE.LatheGeometry(CUIRASS_LATHE_POINTS, 16), armorMat);
    cuirass.position.y = 0.42;
    cuirass.scale.set(1.04, 1.0, 0.78);
    cuirass.castShadow = true;
    bodyGroup.add(cuirass);

    // Sculpted waist tassets (hip armor plates)
    for (const side of [-1, 1]) {
      const tasset = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.28, 6, 1, false, 0, Math.PI), armorMat);
      tasset.position.set(side * 0.22, 0.42, 0);
      tasset.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      tasset.rotation.z = -side * 0.18;
      bodyGroup.add(tasset);
    }

    // Draped front & back cloth tabard
    const tabard = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.64, 8, 1, true, -0.42, 0.84), clothMat);
    tabard.position.set(0, 0.56, 0.06);
    bodyGroup.add(tabard);
  }

  // Sculpted Gorget Collar, Leather/Plate Belt, Buckle & Chest Medallion
  const gorget = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 8, 16), trimMat);
  gorget.rotation.x = Math.PI / 2;
  gorget.position.y = 1.06;
  bodyGroup.add(gorget);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.058, 8, 16), leatherMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.04, 0.82, 1.0);
  belt.position.y = 0.5;
  bodyGroup.add(belt);

  const buckle = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), trimMat);
  buckle.position.set(0, 0.5, 0.24);
  buckle.scale.set(1.2, 0.9, 0.55);
  bodyGroup.add(buckle);

  const chestEmblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), trimMat);
  chestEmblem.position.set(0, 0.84, 0.26);
  chestEmblem.scale.set(1.0, 1.15, 0.48);
  bodyGroup.add(chestEmblem);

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
  if (classId === 'DAWNBRINGER') {
    // Winged Crusader Greathelm
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.275, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), armorMat);
    dome.position.y = 1.34;
    dome.castShadow = true;
    bodyGroup.add(dome);
    const browBand = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.036, 8, 18), trimMat);
    browBand.rotation.x = Math.PI / 2;
    browBand.position.y = 1.39;
    bodyGroup.add(browBand);
    const nasal = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.14, 4, 8), trimMat);
    nasal.position.set(0, 1.32, 0.25);
    bodyGroup.add(nasal);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.34, 5), trimMat);
      wing.position.set(side * 0.29, 1.54, -0.02);
      wing.rotation.z = -side * 0.52;
      wing.scale.set(0.55, 1.0, 1.25);
      bodyGroup.add(wing);
    }
  } else if (classId === 'VANGUARD') {
    // Horned Steel Barbute Helm + Crimson Horsehair Crest
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.72), armorMat);
    helm.position.y = 1.34;
    helm.castShadow = true;
    bodyGroup.add(helm);
    const crest = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.052, 8, 16, Math.PI * 0.85), clothMat);
    crest.rotation.y = Math.PI / 2;
    crest.rotation.z = 0.2;
    crest.position.set(0, 1.46, -0.02);
    bodyGroup.add(crest);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 8), trimMat);
      horn.position.set(side * 0.26, 1.5, 0.04);
      horn.rotation.z = -side * 0.72;
      horn.rotation.x = 0.22;
      bodyGroup.add(horn);
    }
  } else if (classId === 'ARCANIST') {
    // Sculpted Archmage Pointed Hat + Curved Tip + Gilded Band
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
  } else if (classId === 'CLERIC') {
    // Veiled Cathedral Hood + Gilded Circlet Diadem
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.78), armorMat);
    hood.position.set(0, 1.35, -0.03);
    hood.scale.set(1.04, 1.05, 1.08);
    bodyGroup.add(hood);
    const diadem = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 18), trimMat);
    diadem.rotation.x = Math.PI / 2;
    diadem.position.y = 1.54;
    bodyGroup.add(diadem);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), trimMat);
    jewel.position.set(0, 1.55, 0.24);
    bodyGroup.add(jewel);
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
    offhandSocket.add(buildShieldMesh());
  } else if (classId === 'VANGUARD') {
    const sword = buildSwordMesh();
    weaponSocket.add(sword.group);
    bladeMat = sword.bladeMat;
    glowMesh = sword.glowMesh;
    offhandSocket.add(buildShieldMesh());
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

  return { bladeMat, glowMesh, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot, capePivot };
}

function buildEnemyComposite(
  unit: UnitState,
  bodyGroup: THREE.Group,
  weaponSocket: THREE.Group,
): {
  heightOffset: number;
  wingLeftPivot: THREE.Group | null;
  wingRightPivot: THREE.Group | null;
} {
  const arch = unit.archetypeId ? ENEMY_ARCHETYPES[unit.archetypeId] : undefined;
  const kind = arch?.visualKind ?? 'GOBLIN';
  const primaryMat = makeMat(arch?.colorPrimary ?? '#5a7d4c', 0.72, 0.18);
  const accentMat = makeMat(arch?.colorAccent ?? '#b5835a', 0.3, 0.6);
  const darkMat = makeMat(0x21232b, 0.82, 0.2);
  const eyeMat = makeMat(0xff4d4d, 0.2, 0.1, 0xff2a2a, 1.1);
  const scale = arch?.scale ?? 1;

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
    return { heightOffset: 1.35 * scale, wingLeftPivot: null, wingRightPivot: null };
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
    return { heightOffset: 1.55, wingLeftPivot: null, wingRightPivot: null };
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
    return { heightOffset: 2.1 * scale, wingLeftPivot, wingRightPivot };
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
    return { heightOffset: 3.1 * scale, wingLeftPivot: null, wingRightPivot: null };
  }

  // SOTA Sculpted Humanoid / Gnoll / Bandit / Boss Composite (Lathe torso + Capsule limbs + Rounded head)
  const isBoss = Boolean(unit.isBoss);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.24, 6, 8), darkMat);
    leg.position.set(side * 0.17, 0.24, 0);
    leg.castShadow = true;
    bodyGroup.add(leg);
  }

  const torso =
    kind === 'BOSS_VAELEN'
      ? new THREE.Mesh(new THREE.LatheGeometry(ROBE_LATHE_POINTS, 14), primaryMat)
      : new THREE.Mesh(new THREE.LatheGeometry(CUIRASS_LATHE_POINTS, 14), primaryMat);
  torso.position.y = kind === 'BOSS_VAELEN' ? 0.1 : 0.42;
  torso.scale.set(1.12, 1.04, 0.88);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 6, 14), accentMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.52;
  bodyGroup.add(belt);

  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(isBoss ? 0.3 : 0.2, 10, 8), accentMat);
    pauldron.position.set(side * 0.44, 1.02, 0);
    pauldron.scale.set(1.1, 0.85, 1.0);
    pauldron.castShadow = true;
    bodyGroup.add(pauldron);

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.26, 5, 8), primaryMat);
    arm.position.set(side * 0.45, 0.74, 0.06);
    bodyGroup.add(arm);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), primaryMat);
  head.position.y = 1.32;
  head.scale.set(0.98, 1.04, 1.02);
  head.castShadow = true;
  bodyGroup.add(head);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), eyeMat);
    eye.position.set(side * 0.095, 1.34, 0.22);
    bodyGroup.add(eye);
  }

  if (kind === 'BOSS_KRAGG') {
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.44, 8), accentMat);
      horn.position.set(side * 0.26, 1.56, 0.04);
      horn.rotation.z = -side * 0.46;
      bodyGroup.add(horn);
    }
    weaponSocket.position.set(0.56, 0.82, 0.2);
    const maulShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 1.5, 10), darkMat);
    maulShaft.position.y = 0.45;
    weaponSocket.add(maulShaft);
    const maulHead = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.52, 8), accentMat);
    maulHead.rotation.z = Math.PI / 2;
    maulHead.position.y = 1.18;
    maulHead.castShadow = true;
    weaponSocket.add(maulHead);
    weaponSocket.rotation.x = Math.PI * 0.3;
    bodyGroup.add(weaponSocket);
  } else if (kind === 'BOSS_VAELEN') {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 10), accentMat);
    spire.position.y = 1.74;
    bodyGroup.add(spire);
    weaponSocket.position.set(0.52, 0.8, 0.22);
    const st = buildStaffMesh(0x38bdf8);
    weaponSocket.add(st.group);
    bodyGroup.add(weaponSocket);
  } else {
    // Hood/helm detail + curved bandit cleaver / war club
    const browHelm = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), accentMat);
    browHelm.position.y = 1.36;
    bodyGroup.add(browHelm);
    weaponSocket.position.set(0.46, 0.74, 0.2);
    const club = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.045, 0.92, 8), accentMat);
    club.position.y = 0.42;
    club.rotation.x = Math.PI * 0.35;
    weaponSocket.add(club);
    bodyGroup.add(weaponSocket);
  }

  bodyGroup.scale.setScalar(scale);
  return { heightOffset: 1.9 * scale, wingLeftPivot: null, wingRightPivot: null };
}

export const proceduralRigAdapter: RigModelAdapter = {
  createRig(unit: UnitState, shadowTex: THREE.CanvasTexture): CharacterRigInstance {
    const root = new THREE.Group();
    root.position.set(unit.pos.x, 0, unit.pos.z);

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const weaponSocket = new THREE.Group();
    const offhandSocket = new THREE.Group();

    const shadowRadius = unit.isBoss ? 1.45 : 0.74;
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(shadowRadius, 18), shadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.015;
    root.add(shadowDisc);

    const ringRadius = unit.isBoss ? 1.55 : 0.8;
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
      new THREE.RingGeometry(ringRadius * 0.8, ringRadius, 24),
      aggroRingMat,
    );
    aggroRing.rotation.x = -Math.PI / 2;
    aggroRing.position.y = 0.028;
    root.add(aggroRing);

    const selectMat = new THREE.MeshBasicMaterial({
      color: 0xf0d078,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const selectRing = new THREE.Mesh(
      new THREE.RingGeometry(ringRadius * 0.95, ringRadius * 1.14, 24),
      selectMat,
    );
    selectRing.rotation.x = -Math.PI / 2;
    selectRing.position.y = 0.032;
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
    let heightOffset = 2.0;

    if (unit.isPlayer && unit.classId) {
      const res = buildHeroComposite(unit.classId, bodyGroup, weaponSocket, offhandSocket);
      bladeMat = res.bladeMat;
      glowMesh = res.glowMesh;
      leftLegPivot = res.leftLegPivot;
      rightLegPivot = res.rightLegPivot;
      leftArmPivot = res.leftArmPivot;
      rightArmPivot = res.rightArmPivot;
      capePivot = res.capePivot;
      heightOffset = 2.02;
    } else {
      const enemyRes = buildEnemyComposite(unit, bodyGroup, weaponSocket);
      heightOffset = enemyRes.heightOffset;
      wingLeftPivot = enemyRes.wingLeftPivot;
      wingRightPivot = enemyRes.wingRightPivot;
    }

    const flashMaterials: Array<{ mat: THREE.MeshStandardMaterial; baseEmissive: THREE.Color }> = [];
    bodyGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        flashMaterials.push({ mat: obj.material, baseEmissive: obj.material.emissive.clone() });
      }
    });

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
      aggroRing,
      aggroRingMat,
      selectRing,
      weaponGlowMesh: glowMesh,
      weaponBladeMat: bladeMat,
      flashMaterials,
      hitFlashTimer: 0,
      attackSwingTimer: 0,
      deathTimer: 0,
      isDeadVisual: false,
      lastWeaponKey: '',
      walkPhase: 0,
      heightOffset,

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

        if (instance.weaponBladeMat) {
          if (encDef) {
            instance.weaponBladeMat.color.set(auraHex);
            instance.weaponBladeMat.emissive.set(auraHex);
            instance.weaponBladeMat.emissiveIntensity = 0.72;
          } else if (rarity === 'RARE' || rarity === 'EPIC') {
            instance.weaponBladeMat.color.set(rarityHex);
            instance.weaponBladeMat.emissive.set(rarityHex);
            instance.weaponBladeMat.emissiveIntensity = rarity === 'EPIC' ? 0.68 : 0.44;
          } else if (rarity === 'UNCOMMON') {
            instance.weaponBladeMat.color.set(0xc8f5c4);
            instance.weaponBladeMat.emissive.set(0x1eff00);
            instance.weaponBladeMat.emissiveIntensity = 0.2;
          } else {
            instance.weaponBladeMat.color.set(0xdce4ee);
            instance.weaponBladeMat.emissive.set(0x000000);
            instance.weaponBladeMat.emissiveIntensity = 0;
          }
        }
        if (instance.weaponGlowMesh) {
          const showAura = Boolean(encDef) || rarity === 'RARE' || rarity === 'EPIC';
          instance.weaponGlowMesh.visible = showAura;
          if (showAura && instance.weaponGlowMesh.material instanceof THREE.MeshBasicMaterial) {
            instance.weaponGlowMesh.material.color.set(auraHex);
            instance.weaponGlowMesh.material.opacity = encDef ? 0.52 : rarity === 'EPIC' ? 0.45 : 0.34;
          }
        }
      },

      triggerHitFlash() {
        instance.hitFlashTimer = 0.08;
      },

      triggerAttackSwing() {
        instance.attackSwingTimer = 0.24;
      },

      dispose() {
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
          }
        });
      },
    };

    const mh = unit.equipment.MainHand;
    instance.updateWeaponVisual(mh?.rarity, mh?.id, mh?.enchantId);

    return instance;
  },
};

export interface QuestGiverRig {
  root: THREE.Group;
  markerGroup: THREE.Group;
  exclamationStem: THREE.Mesh;
  questionLoop: THREE.Mesh;
  markerMat: THREE.MeshStandardMaterial;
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

  // Articulated Armored Greaves
  const legGeo = new THREE.CapsuleGeometry(0.11, 0.28, 6, 10);
  const legL = new THREE.Mesh(legGeo, bootMat);
  legL.position.set(-0.14, 0.25, 0);
  legL.castShadow = true;
  root.add(legL);
  const legR = legL.clone();
  legR.position.x = 0.14;
  root.add(legR);

  // Sculpted Heroic Cuirass (LatheGeometry) + Gold Belt + Tabard
  const torso = new THREE.Mesh(new THREE.LatheGeometry(CUIRASS_LATHE_POINTS, 14), armorMat);
  torso.position.y = 0.44;
  torso.scale.set(1.06, 1.15, 0.92);
  torso.castShadow = true;
  root.add(torso);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.045, 6, 14), goldMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.52;
  root.add(belt);

  // Armored Arms
  const armGeo = new THREE.CapsuleGeometry(0.085, 0.28, 6, 10);
  const armL = new THREE.Mesh(armGeo, armorMat);
  armL.position.set(-0.38, 0.82, 0.04);
  armL.rotation.z = 0.16;
  root.add(armL);
  const armR = armL.clone();
  armR.position.x = 0.38;
  armR.rotation.z = -0.16;
  root.add(armR);

  // Flowing Tapered Crimson Royal Cloak
  const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 0.82, 10, 1, true, Math.PI * 0.7, Math.PI * 0.6), capeMat);
  cape.material.side = THREE.DoubleSide;
  cape.position.set(0, 0.72, -0.06);
  cape.rotation.x = 0.14;
  root.add(cape);

  // Layered Curved Lion-Crest Pauldrons
  const pauldronGeo = new THREE.SphereGeometry(0.21, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const pL = new THREE.Mesh(pauldronGeo, goldMat);
  pL.position.set(-0.39, 1.03, 0);
  pL.rotation.z = 0.32;
  root.add(pL);
  const pR = pL.clone();
  pR.position.x = 0.39;
  pR.rotation.z = -0.32;
  root.add(pR);

  // Sculpted Head + Lion-Crest Marshal Helm & Crimson Plume
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skinMat);
  head.position.y = 1.32;
  head.castShadow = true;
  root.add(head);

  const helm = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    goldMat,
  );
  helm.position.y = 1.35;
  root.add(helm);

  const plume = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.24, 6, 8), capeMat);
  plume.position.set(0, 1.62, -0.08);
  plume.rotation.x = -0.52;
  root.add(plume);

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
  markerGroup.position.y = 2.48;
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
  return { root, markerGroup, exclamationStem, questionLoop, markerMat };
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
