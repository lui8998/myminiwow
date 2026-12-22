/**
 * Real Open-Source CC0 3D GLB Asset Library & Skeletal Animation Engine
 *
 * Loads and caches authentic CC0 .glb models from `/assets/models/`:
 *  - KayKit Adventurers 2.0 & Skeletons 1.1 & Dungeon Remastered & Orcs/Monsters + 68 official skeletal animations
 *  - Quaternius Animals (Horse, Wolf, Fox, Stag, Bull), Medieval Village (Inn, Blacksmith, Mill, House),
 *    Medieval Weapons (Sword, Claymore, Warhammer, Axe, Shield, Bow, Dagger), Nature Trees & Enemies
 *  - Kenney Castle/Pirate/FantasyTown/Nature Kits (Siege Ram, Cannon, Wheel, Flag, Pine Trees, Bridge, Tent)
 *  - CC0 Animated Dragon Boss, Bear, Eagle & Boar
 *
 * Enforces:
 *  - Exact Box3 bottom-center grounding (y = 0) & target height normalization across mixed-scale packs
 *  - SkeletonUtils.clone for safe multi-instance rigged characters & animals
 *  - Warcraft dual-tone Fresnel rim-lighting while preserving original albedo textures
 *  - Smooth AnimationMixer crossfading across Idle / Run / Attack / Cast / Block / Death clips
 */

import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { ClassId, UnitState } from '../sim/types';
import type { RimLightProfile } from './sotaMaterials';

export type RealGlbId =
  // KayKit Heroes & NPCs
  | 'hero_dawnbringer'
  | 'hero_vanguard'
  | 'hero_cleric'
  | 'hero_arcanist'
  | 'hero_shadowblade'
  | 'hero_wildstalker'
  | 'hero_knight_npc'
  // KayKit Rig_Medium Animation Packs
  | 'anim_kaykit_general'
  | 'anim_kaykit_movement'
  | 'anim_kaykit_melee'
  | 'anim_kaykit_ranged'
  // KayKit Skeletons & Monsters
  | 'enemy_skeleton_warrior'
  | 'enemy_skeleton_mage'
  | 'enemy_skeleton_rogue'
  | 'enemy_skeleton_minion'
  | 'enemy_necromancer'
  | 'enemy_skeleton_golem'
  | 'enemy_orc_raider'
  | 'enemy_orc_brute'
  | 'enemy_werewolf'
  | 'enemy_black_knight'
  | 'enemy_frost_golem'
  | 'enemy_witch'
  // Quaternius & CC0 Animals / Mounts / Pets / Boss Dragon
  | 'mount_horse_brown'
  | 'mount_horse_white'
  | 'mount_stag'
  | 'mount_bull'
  | 'pet_wolf'
  | 'pet_fox'
  | 'pet_eagle'
  | 'pet_boar'
  | 'enemy_bear'
  | 'enemy_spider'
  | 'boss_dragon'
  // Quaternius Medieval Weapons
  | 'weapon_sword'
  | 'weapon_greatsword'
  | 'weapon_hammer'
  | 'weapon_axe'
  | 'weapon_shield'
  | 'weapon_bow'
  | 'weapon_dagger'
  // KayKit Dungeon Remastered
  | 'prop_chest_gold'
  | 'prop_wall_stone'
  | 'prop_wall_arched'
  | 'prop_wall_gated'
  | 'prop_torch_lit'
  | 'prop_pillar_dungeon'
  | 'prop_banner_blue'
  | 'prop_banner_red'
  // Quaternius Medieval Village & Nature
  | 'prop_inn'
  | 'prop_blacksmith'
  | 'prop_windmill'
  | 'prop_house'
  | 'prop_bonfire'
  | 'prop_tree_oak'
  // Kenney Nature & Siege Components
  | 'prop_tree_pine_a'
  | 'prop_tree_pine_b'
  | 'prop_bridge_wood'
  | 'prop_tent'
  | 'siege_ram'
  | 'siege_cannon'
  | 'siege_wheel'
  | 'siege_flag'
  | 'siege_ballista';

export const REAL_GLB_URLS: Record<RealGlbId, string> = {
  hero_dawnbringer: '/assets/models/hero_dawnbringer.glb',
  hero_vanguard: '/assets/models/hero_vanguard.glb',
  hero_cleric: '/assets/models/hero_cleric.glb',
  hero_arcanist: '/assets/models/hero_arcanist.glb',
  hero_shadowblade: '/assets/models/hero_shadowblade.glb',
  hero_wildstalker: '/assets/models/hero_wildstalker.glb',
  hero_knight_npc: '/assets/models/hero_knight_npc.glb',

  anim_kaykit_general: '/assets/models/anim_kaykit_general.glb',
  anim_kaykit_movement: '/assets/models/anim_kaykit_movement.glb',
  anim_kaykit_melee: '/assets/models/anim_kaykit_melee.glb',
  anim_kaykit_ranged: '/assets/models/anim_kaykit_ranged.glb',

  enemy_skeleton_warrior: '/assets/models/enemy_skeleton_warrior.glb',
  enemy_skeleton_mage: '/assets/models/enemy_skeleton_mage.glb',
  enemy_skeleton_rogue: '/assets/models/enemy_skeleton_rogue.glb',
  enemy_skeleton_minion: '/assets/models/enemy_skeleton_minion.glb',
  enemy_necromancer: '/assets/models/enemy_necromancer.glb',
  enemy_skeleton_golem: '/assets/models/enemy_skeleton_golem.glb',
  enemy_orc_raider: '/assets/models/enemy_orc_raider.glb',
  enemy_orc_brute: '/assets/models/enemy_orc_brute.glb',
  enemy_werewolf: '/assets/models/enemy_werewolf.glb',
  enemy_black_knight: '/assets/models/enemy_black_knight.glb',
  enemy_frost_golem: '/assets/models/enemy_frost_golem.glb',
  enemy_witch: '/assets/models/enemy_witch.glb',

  mount_horse_brown: '/assets/models/mount_horse_brown.glb',
  mount_horse_white: '/assets/models/mount_horse_white.glb',
  mount_stag: '/assets/models/mount_stag.glb',
  mount_bull: '/assets/models/mount_bull.glb',
  pet_wolf: '/assets/models/pet_wolf.glb',
  pet_fox: '/assets/models/pet_fox.glb',
  pet_eagle: '/assets/models/pet_eagle.glb',
  pet_boar: '/assets/models/pet_boar.glb',
  enemy_bear: '/assets/models/enemy_bear.glb',
  enemy_spider: '/assets/models/enemy_spider.glb',
  boss_dragon: '/assets/models/boss_dragon.glb',

  weapon_sword: '/assets/models/weapon_sword.glb',
  weapon_greatsword: '/assets/models/weapon_greatsword.glb',
  weapon_hammer: '/assets/models/weapon_hammer.glb',
  weapon_axe: '/assets/models/weapon_axe.glb',
  weapon_shield: '/assets/models/weapon_shield.glb',
  weapon_bow: '/assets/models/weapon_bow.glb',
  weapon_dagger: '/assets/models/weapon_dagger.glb',

  prop_chest_gold: '/assets/models/prop_chest_gold.glb',
  prop_wall_stone: '/assets/models/prop_wall_stone.glb',
  prop_wall_arched: '/assets/models/prop_wall_arched.glb',
  prop_wall_gated: '/assets/models/prop_wall_gated.glb',
  prop_torch_lit: '/assets/models/prop_torch_lit.glb',
  prop_pillar_dungeon: '/assets/models/prop_pillar_dungeon.glb',
  prop_banner_blue: '/assets/models/prop_banner_blue.glb',
  prop_banner_red: '/assets/models/prop_banner_red.glb',

  prop_inn: '/assets/models/prop_inn.glb',
  prop_blacksmith: '/assets/models/prop_blacksmith.glb',
  prop_windmill: '/assets/models/prop_windmill.glb',
  prop_house: '/assets/models/prop_house.glb',
  prop_bonfire: '/assets/models/prop_bonfire.glb',
  prop_tree_oak: '/assets/models/prop_tree_oak.glb',

  prop_tree_pine_a: '/assets/models/prop_tree_pine_a.glb',
  prop_tree_pine_b: '/assets/models/prop_tree_pine_b.glb',
  prop_bridge_wood: '/assets/models/prop_bridge_wood.glb',
  prop_tent: '/assets/models/prop_tent.glb',
  siege_ram: '/assets/models/siege_ram.glb',
  siege_cannon: '/assets/models/siege_cannon.glb',
  siege_wheel: '/assets/models/siege_wheel.glb',
  siege_flag: '/assets/models/siege_flag.glb',
  siege_ballista: '/assets/models/siege_ballista.glb',
};

const RIM_SPECS: Record<
  RimLightProfile,
  { power: number; intensity: number; coolRgb: [number, number, number]; warmRgb: [number, number, number] }
> = {
  HERO: { power: 2.15, intensity: 0.74, coolRgb: [0.68, 0.88, 1.0], warmRgb: [1.0, 0.9, 0.54] },
  ENEMY: { power: 2.35, intensity: 0.56, coolRgb: [0.95, 0.42, 0.34], warmRgb: [1.0, 0.62, 0.28] },
  FELLOW: { power: 3.1, intensity: 0.24, coolRgb: [0.58, 0.72, 0.86], warmRgb: [0.76, 0.82, 0.9] },
  PROP: { power: 3.4, intensity: 0.16, coolRgb: [0.68, 0.78, 0.88], warmRgb: [0.92, 0.86, 0.72] },
};

const gltfPromiseCache = new Map<RealGlbId, Promise<GLTF | null>>();
const gltfLoadedCache = new Map<RealGlbId, GLTF>();
const failedGlbIds = new Set<RealGlbId>();
const sharedLoader = new GLTFLoader();

let kaykitClipsPromise: Promise<Map<string, THREE.AnimationClip>> | null = null;
let kaykitClipsLoaded: Map<string, THREE.AnimationClip> | null = null;

// Live runtime instrumentation for verification
const glbStats = {
  loadedModels: 0,
  activeGlbRigs: 0,
  activeGlbProps: 0,
  activeGlbMounts: 0,
  activeGlbPets: 0,
  activeGlbWarRig: false,
  kaykitAnimClips: 0,
  failedIds: [] as string[],
};

function syncWindowStats() {
  if (typeof window !== 'undefined') {
    (window as unknown as Record<string, unknown>).__DAWNSHIRE_GLB_STATS__ = {
      ...glbStats,
      failedIds: Array.from(failedGlbIds),
    };
  }
}

export function getRealGlbStats() {
  return {
    ...glbStats,
    failedIds: Array.from(failedGlbIds),
  };
}

export function noteActiveGlb(kind: 'rig' | 'prop' | 'mount' | 'pet' | 'warrig', delta = 1): void {
  if (kind === 'rig') glbStats.activeGlbRigs = Math.max(0, glbStats.activeGlbRigs + delta);
  else if (kind === 'prop') glbStats.activeGlbProps = Math.max(0, glbStats.activeGlbProps + delta);
  else if (kind === 'mount') glbStats.activeGlbMounts = Math.max(0, glbStats.activeGlbMounts + delta);
  else if (kind === 'pet') glbStats.activeGlbPets = Math.max(0, glbStats.activeGlbPets + delta);
  else if (kind === 'warrig') glbStats.activeGlbWarRig = delta > 0;
  syncWindowStats();
}

export function loadRealGlb(id: RealGlbId): Promise<GLTF | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const existing = gltfPromiseCache.get(id);
  if (existing) return existing;

  const url = REAL_GLB_URLS[id];
  const p = new Promise<GLTF | null>((resolve) => {
    sharedLoader.load(
      url,
      (gltf) => {
        gltfLoadedCache.set(id, gltf);
        glbStats.loadedModels = gltfLoadedCache.size;
        syncWindowStats();
        resolve(gltf);
      },
      undefined,
      () => {
        failedGlbIds.add(id);
        syncWindowStats();
        resolve(null);
      },
    );
  });
  gltfPromiseCache.set(id, p);
  return p;
}

export function getLoadedRealGlb(id: RealGlbId): GLTF | null {
  return gltfLoadedCache.get(id) ?? null;
}

/**
 * Loads all 4 official KayKit Rig_Medium animation packs once and merges them into a shared clip map.
 */
export function loadKayKitAnimationClips(): Promise<Map<string, THREE.AnimationClip>> {
  if (kaykitClipsLoaded) return Promise.resolve(kaykitClipsLoaded);
  if (kaykitClipsPromise) return kaykitClipsPromise;

  kaykitClipsPromise = Promise.all([
    loadRealGlb('anim_kaykit_general'),
    loadRealGlb('anim_kaykit_movement'),
    loadRealGlb('anim_kaykit_melee'),
    loadRealGlb('anim_kaykit_ranged'),
  ]).then((packs) => {
    const map = new Map<string, THREE.AnimationClip>();
    for (const gltf of packs) {
      if (!gltf) continue;
      for (const clip of gltf.animations) {
        if (!map.has(clip.name)) {
          map.set(clip.name, clip);
        }
      }
    }
    kaykitClipsLoaded = map;
    glbStats.kaykitAnimClips = map.size;
    syncWindowStats();
    return map;
  });

  return kaykitClipsPromise;
}

/**
 * Preload core battlefield GLBs immediately on app startup so heroes, monsters, trees,
 * tavern, bridge, chest, horses, pets, and weapons appear crisp with minimal pop-in.
 */
export function preloadBattlefieldGlbAssets(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  const coreIds: RealGlbId[] = [
    // Heroes & Animations
    'hero_dawnbringer',
    'hero_vanguard',
    'hero_cleric',
    'hero_arcanist',
    'hero_shadowblade',
    'hero_wildstalker',
    'hero_knight_npc',
    // Common Enemies
    'enemy_skeleton_warrior',
    'enemy_skeleton_mage',
    'enemy_skeleton_rogue',
    'enemy_orc_raider',
    'enemy_orc_brute',
    'enemy_werewolf',
    'enemy_witch',
    'pet_wolf',
    // Mounts & Pets & Siege
    'mount_horse_brown',
    'mount_horse_white',
    'siege_ram',
    'siege_cannon',
    'siege_wheel',
    'siege_flag',
    // Core Weapons
    'weapon_sword',
    'weapon_greatsword',
    'weapon_hammer',
    'weapon_shield',
    'weapon_bow',
    'weapon_dagger',
    // Core World Props
    'prop_tree_pine_a',
    'prop_tree_pine_b',
    'prop_tree_oak',
    'prop_inn',
    'prop_blacksmith',
    'prop_windmill',
    'prop_bridge_wood',
    'prop_chest_gold',
    'prop_bonfire',
    'prop_tent',
    'prop_torch_lit',
    'prop_wall_stone',
    'prop_wall_arched',
    'prop_wall_gated',
  ];
  return Promise.all([
    loadKayKitAnimationClips(),
    ...coreIds.map((id) => loadRealGlb(id)),
  ]).then(() => undefined);
}

/**
 * Applies Warcraft painterly Fresnel rim-light + shadow casting + sRGB texture integrity
 * onto every MeshStandardMaterial in a cloned GLB scene.
 */
export function enhanceGlbMaterials(
  root: THREE.Object3D,
  rimProfile: RimLightProfile,
  options?: {
    tintHex?: number;
    tintStrength?: number;
    overrideColorHex?: number;
    overrideKeepWood?: boolean;
    uniqueMaterials?: boolean;
    castShadow?: boolean;
    receiveShadow?: boolean;
  },
): Array<{ mat: THREE.MeshStandardMaterial; baseEmissive: THREE.Color }> {
  const flashMaterials: Array<{ mat: THREE.MeshStandardMaterial; baseEmissive: THREE.Color }> = [];
  const rim = RIM_SPECS[rimProfile] ?? RIM_SPECS.PROP;
  const castShadow = options?.castShadow ?? true;
  const receiveShadow = options?.receiveShadow ?? true;
  const tintColor = options?.tintHex !== undefined ? new THREE.Color(options.tintHex) : null;
  const tintStrength = options?.tintStrength ?? 0;
  const overrideColor = options?.overrideColorHex !== undefined ? new THREE.Color(options.overrideColorHex) : null;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = castShadow;
    obj.receiveShadow = receiveShadow;
    obj.frustumCulled = false;

    const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const outMats = srcMats.map((rawMat) => {
      if (!rawMat) return rawMat;
      const mat =
        rawMat instanceof THREE.MeshStandardMaterial
          ? options?.uniqueMaterials
            ? rawMat.clone()
            : rawMat.clone()
          : new THREE.MeshStandardMaterial({
              color: (rawMat as THREE.MeshBasicMaterial).color ?? new THREE.Color(0xd8d0c4),
              map: (rawMat as THREE.MeshBasicMaterial).map ?? null,
              roughness: 0.62,
              metalness: 0.16,
            });

      if (mat.map) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.map.anisotropy = 4;
      }

      const matName = (mat.name ?? '').toLowerCase();
      if (rimProfile === 'FELLOW') {
        mat.color.lerp(new THREE.Color(0x64748b), 0.36);
        mat.roughness = Math.min(0.95, Math.max(mat.roughness, 0.68));
      } else if (overrideColor && !mat.map) {
        const isTrunk = options?.overrideKeepWood && /wood|bark|trunk|brown|stem/.test(matName);
        if (isTrunk) {
          mat.color.setHex(0x4b311d);
        } else {
          mat.color.copy(overrideColor);
        }
      } else if (tintColor && tintStrength > 0) {
        mat.color.lerp(tintColor, tintStrength);
      }

      // Kenney Nature Kit exports wood/leaf/stone/tent with metallicFactor: 1.0 and no texture map.
      // Force organic/untextured prop materials to warm non-metallic matte PBR so they don't wash out white.
      const isOrganicMat =
        !mat.map &&
        (/wood|bark|leaf|foliage|tree|grass|stone|rock|cloth|color|tent|roof|dirt|fur|bone/.test(matName) ||
          rimProfile === 'PROP');
      if (isOrganicMat) {
        mat.metalness = Math.min(mat.metalness, 0.06);
        mat.roughness = Math.max(mat.roughness, 0.8);
      } else {
        // Prevent overly mirror-dark black metallic surfaces on low-roughness GLBs
        mat.roughness = THREE.MathUtils.clamp(mat.roughness, 0.24, 0.92);
        mat.metalness = THREE.MathUtils.clamp(mat.metalness, 0.0, 0.65);
      }

      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
          vec3 rimNormal = normalize(vNormal);
          vec3 rimView = normalize(vViewPosition);
          float rimFresnel = pow(1.0 - max(dot(rimNormal, rimView), 0.0), ${rim.power.toFixed(2)});
          vec3 rimTint = mix(
            vec3(${rim.coolRgb[0].toFixed(2)}, ${rim.coolRgb[1].toFixed(2)}, ${rim.coolRgb[2].toFixed(2)}),
            vec3(${rim.warmRgb[0].toFixed(2)}, ${rim.warmRgb[1].toFixed(2)}, ${rim.warmRgb[2].toFixed(2)}),
            clamp(rimNormal.y * 0.5 + 0.5, 0.0, 1.0)
          );
          gl_FragColor.rgb += rimTint * rimFresnel * ${rim.intensity.toFixed(2)};
          #include <dithering_fragment>
          `,
        );
      };
      mat.customProgramCacheKey = () => `real_glb_rim_${rimProfile}_v1`;
      mat.needsUpdate = true;

      flashMaterials.push({ mat, baseEmissive: mat.emissive.clone() });
      return mat;
    });

    obj.material = Array.isArray(obj.material) ? outMats : outMats[0];
  });

  return flashMaterials;
}

export interface ClonedGlbResult {
  wrapper: THREE.Group;
  modelRoot: THREE.Object3D;
  size: THREE.Vector3;
  flashMaterials: Array<{ mat: THREE.MeshStandardMaterial; baseEmissive: THREE.Color }>;
  animations: THREE.AnimationClip[];
}

/**
 * Clones a loaded GLTF, normalizes its height to `targetHeight`, centers X/Z,
 * and grounds its bottom flush at `y = 0` inside a clean wrapper Group.
 */
export function instantiateNormalizedGlb(
  gltf: GLTF,
  options: {
    targetHeight: number;
    rimProfile: RimLightProfile;
    isSkinned?: boolean;
    rotationY?: number;
    tintHex?: number;
    tintStrength?: number;
    overrideColorHex?: number;
    overrideKeepWood?: boolean;
    castShadow?: boolean;
    receiveShadow?: boolean;
  },
): ClonedGlbResult {
  const modelRoot = options.isSkinned ? SkeletonUtils.clone(gltf.scene) : gltf.scene.clone(true);
  modelRoot.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(modelRoot);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);

  const safeH = rawSize.y > 0.0005 ? rawSize.y : Math.max(rawSize.x, rawSize.z, 1);
  const scaleFactor = options.targetHeight / safeH;

  modelRoot.scale.multiplyScalar(scaleFactor);
  modelRoot.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(modelRoot);
  const scaledCenter = new THREE.Vector3();
  const scaledSize = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  scaledBox.getSize(scaledSize);

  modelRoot.position.x -= scaledCenter.x;
  modelRoot.position.z -= scaledCenter.z;
  modelRoot.position.y -= scaledBox.min.y;

  const wrapper = new THREE.Group();
  if (options.rotationY) {
    wrapper.rotation.y = options.rotationY;
  }
  wrapper.add(modelRoot);

  const flashMaterials = enhanceGlbMaterials(modelRoot, options.rimProfile, {
    tintHex: options.tintHex,
    tintStrength: options.tintStrength,
    overrideColorHex: options.overrideColorHex,
    overrideKeepWood: options.overrideKeepWood,
    uniqueMaterials: options.isSkinned,
    castShadow: options.castShadow,
    receiveShadow: options.receiveShadow,
  });

  return {
    wrapper,
    modelRoot,
    size: scaledSize,
    flashMaterials,
    animations: gltf.animations ?? [],
  };
}

// ============================================================================
// UNIFIED WORLD SCALE HIERARCHY & SEMANTIC GLB MAPPERS (Pure, Testable)
// ============================================================================

export const WORLD_SCALE_METRICS = {
  HERO_MAIN_TANK: 2.08,
  HERO_MAIN_STANDARD: 1.94,
  HERO_PARTY_TANK: 2.02,
  HERO_PARTY_STANDARD: 1.86,
  FELLOW_PLAYER: 1.72,
  TRASH_MOB_BASE: 1.62,
  RARE_ELITE_MULT: 1.32,
  BOSS_MULT: 1.62,
  DRAGON_BOSS_HEIGHT: 4.15,
  MOUNT_HORSE_HEIGHT: 1.88,
  MOUNT_RIDER_SEAT_Y: 0.86,
  TREE_OAK_HEIGHT: 5.4,
  TREE_PINE_HEIGHT: 6.2,
  BUILDING_INN_HEIGHT: 6.2,
  BUILDING_BLACKSMITH_HEIGHT: 5.1,
  BUILDING_WINDMILL_HEIGHT: 7.8,
} as const;

export function resolveHeroTargetHeight(unit: {
  isMainCharacter?: boolean;
  role?: string;
  classId?: ClassId;
  isFellow?: boolean;
}): number {
  if (unit.isFellow) return WORLD_SCALE_METRICS.FELLOW_PLAYER;
  const isTank = unit.role === 'TANK' || unit.classId === 'DAWNBRINGER' || unit.classId === 'VANGUARD';
  if (unit.isMainCharacter) {
    return isTank ? WORLD_SCALE_METRICS.HERO_MAIN_TANK : WORLD_SCALE_METRICS.HERO_MAIN_STANDARD;
  }
  return isTank ? WORLD_SCALE_METRICS.HERO_PARTY_TANK : WORLD_SCALE_METRICS.HERO_PARTY_STANDARD;
}

export function resolveHeroGlbId(classId: ClassId | undefined): RealGlbId {
  switch (classId) {
    case 'DAWNBRINGER':
      return 'hero_dawnbringer';
    case 'VANGUARD':
      return 'hero_vanguard';
    case 'CLERIC':
      return 'hero_cleric';
    case 'ARCANIST':
      return 'hero_arcanist';
    case 'SHADOWBLADE':
      return 'hero_shadowblade';
    case 'WILDSTALKER':
      return 'hero_wildstalker';
    default:
      return 'hero_knight_npc';
  }
}

export function resolveHeroWeaponGlbs(classId: ClassId | undefined): {
  mainHand: RealGlbId | null;
  offHand: RealGlbId | null;
  isRanged?: boolean;
  isCaster?: boolean;
  isDualWield?: boolean;
  isTwoHanded?: boolean;
} {
  switch (classId) {
    case 'DAWNBRINGER':
      return { mainHand: 'weapon_hammer', offHand: 'weapon_shield' };
    case 'VANGUARD':
      return { mainHand: 'weapon_axe', offHand: 'weapon_shield' };
    case 'CLERIC':
      return { mainHand: 'weapon_hammer', offHand: null, isCaster: true };
    case 'ARCANIST':
      return { mainHand: 'weapon_sword', offHand: null, isCaster: true };
    case 'SHADOWBLADE':
      return { mainHand: 'weapon_dagger', offHand: 'weapon_dagger', isDualWield: true };
    case 'WILDSTALKER':
      // Bow sits naturally in left hand (handslot.l) to match KayKit Ranged_Bow_Release animation
      return { mainHand: null, offHand: 'weapon_bow', isRanged: true };
    default:
      return { mainHand: 'weapon_sword', offHand: 'weapon_shield' };
  }
}

export interface EnemyGlbSpec {
  glbId: RealGlbId;
  targetHeight: number;
  usesKayKitAnims: boolean;
  weaponMain?: RealGlbId;
  weaponOff?: RealGlbId;
  tintHex?: number;
  tintStrength?: number;
  rotationY?: number;
}

export function resolveEnemyGlbSpec(unit: {
  archetypeId?: string;
  name?: string;
  isBoss?: boolean;
  isRareElite?: boolean;
  isElite?: boolean;
}): EnemyGlbSpec {
  const arch = (unit.archetypeId ?? '').toLowerCase();
  const nm = (unit.name ?? '').toLowerCase();
  const key = `${arch} ${nm}`;

  const scaleBoost = unit.isBoss
    ? WORLD_SCALE_METRICS.BOSS_MULT
    : unit.isRareElite || unit.isElite
      ? WORLD_SCALE_METRICS.RARE_ELITE_MULT
      : 1.0;

  // Golden Treasure Goblin -> Agile gleaming gold raider!
  if (/treasure_goblin|盗宝哥布林|loot_goblin/.test(key)) {
    return {
      glbId: 'enemy_orc_raider',
      targetHeight: 1.48,
      usesKayKitAnims: true,
      weaponMain: 'weapon_dagger',
      tintHex: 0xfacc15,
      tintStrength: 0.62,
    };
  }

  // Dragons & Wyrms -> Real Animated Dragon GLB towering majestically over the arena!
  if (/dragon|drake|wyrm|onyxia|nefarian|obsidian_drake|flame_lord|magma_drake|ragnaros/.test(key)) {
    return {
      glbId: 'boss_dragon',
      targetHeight: unit.isBoss ? WORLD_SCALE_METRICS.DRAGON_BOSS_HEIGHT : 3.2,
      usesKayKitAnims: false,
      tintHex: /frost|ice/.test(key) ? 0x7dd3fc : /obsidian|shadow/.test(key) ? 0x6b21a8 : undefined,
      tintStrength: /frost|ice|obsidian|shadow/.test(key) ? 0.35 : 0,
    };
  }

  // Wolves / Dire Wolves / Hounds -> Quaternius Animated Wolf!
  if (/wolf|hound|worg|hyena|beast|panther|tiger|raptor|lynx/.test(key)) {
    return {
      glbId: 'pet_wolf',
      targetHeight: 1.14 * scaleBoost,
      usesKayKitAnims: false,
      tintHex: /timber|brown/.test(key) ? 0x7c5838 : /shadow|dire/.test(key) ? 0x4c1d95 : undefined,
      tintStrength: /timber|brown|shadow|dire/.test(key) ? 0.25 : 0,
    };
  }

  // Bears / Yeti -> Real CC0 Bear!
  if (/bear|yeti|wendigo|grizzly/.test(key)) {
    return {
      glbId: 'enemy_bear',
      targetHeight: 1.56 * scaleBoost,
      usesKayKitAnims: false,
      tintHex: /frost|ice|yeti/.test(key) ? 0xdbeafe : 0x6b4423,
      tintStrength: /frost|ice|yeti/.test(key) ? 0.2 : 0.45,
    };
  }

  // Spiders / Scorpids / Beetles -> Quaternius Animated Spider!
  if (/spider|arachnid|brood|scorpion|crawler/.test(key)) {
    return {
      glbId: 'enemy_spider',
      targetHeight: 1.02 * scaleBoost,
      usesKayKitAnims: false,
    };
  }

  // Skeletons / Undead / Lich / Necromancers -> Official KayKit Skeletons 1.1!
  if (/lich|necromancer|cultist|acolyte|wraith|banshee|dark_priest/.test(key)) {
    return {
      glbId: 'enemy_necromancer',
      targetHeight: 1.84 * scaleBoost,
      usesKayKitAnims: true,
      weaponMain: 'weapon_sword',
    };
  }
  if (/skeleton[\s_]*mage|bone[\s_]*mage|frost[\s_]*mage|hexer[\s_]*undead/.test(key)) {
    return {
      glbId: 'enemy_skeleton_mage',
      targetHeight: 1.68 * scaleBoost,
      usesKayKitAnims: true,
    };
  }
  if (/skeleton[\s_]*archer|skeleton[\s_]*rogue|bone[\s_]*archer|ghoul|crypt/.test(key)) {
    return {
      glbId: 'enemy_skeleton_rogue',
      targetHeight: 1.64 * scaleBoost,
      usesKayKitAnims: true,
      weaponOff: 'weapon_bow',
    };
  }
  if (/bone[\s_]*golem|abomination|flesh[\s_]*golem|skeletal[\s_]*titan/.test(key)) {
    return {
      glbId: 'enemy_skeleton_golem',
      targetHeight: 2.22 * scaleBoost,
      usesKayKitAnims: true,
      weaponMain: 'weapon_axe',
    };
  }
  if (/skeleton|undead|bone|scourge|zombie|risen/.test(key)) {
    return {
      glbId: 'enemy_skeleton_warrior',
      targetHeight: 1.68 * scaleBoost,
      usesKayKitAnims: true,
      weaponMain: 'weapon_sword',
      weaponOff: 'weapon_shield',
    };
  }

  // Golems / Elementals / Rock Giants / Iron Shredders -> KayKit FrostGolem!
  if (/golem|elemental|giant|shredder|construct|titan|stone|molten|lava|infernal|core_hound/.test(key)) {
    return {
      glbId: 'enemy_frost_golem',
      targetHeight: 2.18 * scaleBoost,
      usesKayKitAnims: true,
      tintHex: /molten|lava|fire|infernal|magma/.test(key) ? 0xf97316 : /stone|iron|mine/.test(key) ? 0x78716c : undefined,
      tintStrength: /molten|lava|fire|infernal|magma|stone|iron|mine/.test(key) ? 0.55 : 0,
    };
  }

  // Dark Knights / Scarlet Crusaders / Dread Captains / Pirates -> KayKit BlackKnight!
  if (/knight|captain|commander|crusader|champion|inquisitor|vancleef|defias|bandit|pirate|buccaneer|warden|executioner/.test(key)) {
    return {
      glbId: 'enemy_black_knight',
      targetHeight: 1.82 * scaleBoost,
      usesKayKitAnims: true,
      weaponMain: 'weapon_greatsword',
      weaponOff: unit.isBoss ? undefined : 'weapon_shield',
    };
  }

  // Casters / Hexers / Witches / Shamans / Warlocks -> KayKit Witch!
  if (/hexer|shaman|witch|mage|warlock|caster|seer|oracle|druid|priest|flamecaller/.test(key)) {
    return {
      glbId: 'enemy_witch',
      targetHeight: 1.7 * scaleBoost,
      usesKayKitAnims: true,
    };
  }

  // Gnolls / Kobolds / Werewolves -> KayKit Werewolf!
  if (/gnoll|kobold|hogger|werewolf|worgen|jackal/.test(key)) {
    return {
      glbId: 'enemy_werewolf',
      targetHeight: 1.72 * scaleBoost,
      usesKayKitAnims: true,
      weaponMain: 'weapon_axe',
    };
  }

  // Ogres / Trolls / Brutes / Warlords -> KayKit OrcBrute!
  if (/ogre|brute|warlord|chieftain|troll|berserker|juggernaut|crusher|boss/.test(key) || unit.isBoss) {
    return {
      glbId: 'enemy_orc_brute',
      targetHeight: 2.08 * scaleBoost,
      usesKayKitAnims: true,
      weaponMain: 'weapon_hammer',
    };
  }

  // Goblins / Orcs / Raiders / Default -> KayKit OrcRaider (distinctly smaller than Main Tank!)
  return {
    glbId: 'enemy_orc_raider',
    targetHeight: WORLD_SCALE_METRICS.TRASH_MOB_BASE * scaleBoost,
    usesKayKitAnims: true,
    weaponMain: 'weapon_axe',
    weaponOff: 'weapon_shield',
  };
}

export function resolveMountGlbId(mountId: string): { glbId: RealGlbId; targetHeight: number; tintHex?: number; tintStrength?: number } {
  const m = mountId.toLowerCase();
  if (/drake|dragon|wyrm|wyvern/.test(m)) {
    return { glbId: 'boss_dragon', targetHeight: 2.25 };
  }
  if (/ram|kodo|bull|boar/.test(m)) {
    return { glbId: 'mount_bull', targetHeight: 1.62 };
  }
  if (/stag|saber|tiger|wolf|talbuk/.test(m)) {
    return { glbId: 'mount_stag', targetHeight: 1.84 };
  }
  if (/paladin|charger|white|silver|dawn|royal/.test(m)) {
    return { glbId: 'mount_horse_white', targetHeight: WORLD_SCALE_METRICS.MOUNT_HORSE_HEIGHT };
  }
  return { glbId: 'mount_horse_brown', targetHeight: WORLD_SCALE_METRICS.MOUNT_HORSE_HEIGHT };
}

export function resolvePetGlbId(speciesId: string): { glbId: RealGlbId; baseHeight: number; tintHex?: number; tintStrength?: number } {
  const s = speciesId.toLowerCase();
  if (/owl|phoenix|eagle|hawk|bird/.test(s)) {
    return {
      glbId: 'pet_eagle',
      baseHeight: 0.96,
      tintHex: /phoenix/.test(s) ? 0xf97316 : /owl|arcane/.test(s) ? 0xa855f7 : undefined,
      tintStrength: /phoenix|owl|arcane/.test(s) ? 0.42 : 0,
    };
  }
  if (/whelp|dragon|drake/.test(s)) {
    return { glbId: 'boss_dragon', baseHeight: 1.05, tintHex: 0x10b981, tintStrength: 0.45 };
  }
  if (/boar|pig/.test(s)) {
    return { glbId: 'pet_boar', baseHeight: 0.82, tintHex: 0x7c4a21, tintStrength: 0.42 };
  }
  if (/panther|fox|lynx|cat/.test(s)) {
    return { glbId: 'pet_fox', baseHeight: 0.88, tintHex: /shadow|panther/.test(s) ? 0x312e81 : undefined, tintStrength: /shadow|panther/.test(s) ? 0.52 : 0 };
  }
  return { glbId: 'pet_wolf', baseHeight: 0.96 };
}

export interface WeaponGripCalibration {
  targetLen: number;
  pos: [number, number, number];
  rot: [number, number, number];
}

/**
 * Pure calibrated handslot transform table (exported for unit verification).
 * Aligns Quaternius Medieval Weapons cleanly inside KayKit `handslot.r` / `handslot.l`:
 * - Swords/Axes/Hammers/Daggers: grip centered in palm, blade extending forward/up along strike plane
 * - Shield: rests on outer forearm facing outward, zero torso/belly clipping
 * - Bow: vertical stave gripped dead-center in left bow-hand (`handslot.l`)
 */
export function resolveWeaponGripCalibration(weaponId: RealGlbId, isLeft: boolean): WeaponGripCalibration {
  switch (weaponId) {
    case 'weapon_shield':
      return {
        targetLen: 0.92,
        pos: [isLeft ? 0.14 : -0.14, -0.44, 0.08],
        rot: [0.08, isLeft ? Math.PI * 0.52 : -Math.PI * 0.52, 0],
      };
    case 'weapon_bow':
      return {
        targetLen: 1.24,
        pos: [isLeft ? 0.03 : -0.03, -0.58, 0.08],
        rot: [0.06, isLeft ? Math.PI * 0.5 : -Math.PI * 0.5, 0],
      };
    case 'weapon_greatsword':
      return {
        targetLen: 1.48,
        pos: [0, -0.14, -0.06],
        rot: [Math.PI * 0.48, 0, 0],
      };
    case 'weapon_hammer':
      return {
        targetLen: 1.24,
        pos: [0, -0.12, -0.06],
        rot: [Math.PI * 0.48, 0, 0],
      };
    case 'weapon_dagger':
      return {
        targetLen: 0.62,
        pos: [0, -0.06, -0.04],
        rot: [Math.PI * 0.48, isLeft ? Math.PI : 0, 0],
      };
    case 'weapon_axe':
      return {
        targetLen: 1.12,
        pos: [0, -0.1, -0.06],
        rot: [Math.PI * 0.48, 0, 0],
      };
    default:
      return {
        targetLen: 1.12,
        pos: [0, -0.1, -0.06],
        rot: [Math.PI * 0.48, 0, 0],
      };
  }
}

/**
 * Attaches real Quaternius Medieval Weapon .glb meshes directly to KayKit `handslot.r` / `handslot.l` bones!
 */
export function attachWeaponsToKayKitBones(
  modelRoot: THREE.Object3D,
  mainHandId: RealGlbId | null,
  offHandId: RealGlbId | null,
  rimProfile: RimLightProfile,
): void {
  const rightSlot = modelRoot.getObjectByName('handslot.r') ?? modelRoot.getObjectByName('hand.r');
  const leftSlot = modelRoot.getObjectByName('handslot.l') ?? modelRoot.getObjectByName('hand.l');

  const mountOne = (slot: THREE.Object3D | undefined, weaponId: RealGlbId | null, isLeft: boolean) => {
    if (!slot || !weaponId) return;
    const old = slot.getObjectByName('__real_glb_weapon__');
    if (old) slot.remove(old);

    void loadRealGlb(weaponId).then((gltf) => {
      if (!gltf) return;
      const existing = slot.getObjectByName('__real_glb_weapon__');
      if (existing) slot.remove(existing);

      const cal = resolveWeaponGripCalibration(weaponId, isLeft);
      const inst = instantiateNormalizedGlb(gltf, {
        targetHeight: cal.targetLen,
        rimProfile,
        isSkinned: false,
      });
      inst.wrapper.name = '__real_glb_weapon__';
      inst.wrapper.position.set(cal.pos[0], cal.pos[1], cal.pos[2]);
      inst.wrapper.rotation.set(cal.rot[0], cal.rot[1], cal.rot[2]);
      slot.add(inst.wrapper);
    });
  };

  mountOne(rightSlot, mainHandId, false);
  mountOne(leftSlot, offHandId, true);
}

export type GlbAnimStateName =
  | 'IDLE'
  | 'RUN'
  | 'WALK'
  | 'ATTACK_MELEE'
  | 'ATTACK_RANGED'
  | 'CAST'
  | 'BLOCK'
  | 'DEATH'
  | 'WORK'
  | 'WAVE';

/**
 * Pure state-transition hysteresis helper so characters never snap/jitter rapidly
 * between RUN and IDLE during micro-positioning around melee targets.
 */
export function resolveSmoothedAnimState(
  prevState: GlbAnimStateName,
  desiredState: GlbAnimStateName,
  idleHoldSec: number,
  dt: number,
): { nextState: GlbAnimStateName; nextIdleHoldSec: number } {
  if (desiredState === 'DEATH' || desiredState === 'CAST' || desiredState === 'ATTACK_MELEE' || desiredState === 'ATTACK_RANGED' || desiredState === 'BLOCK') {
    return { nextState: desiredState, nextIdleHoldSec: 0 };
  }
  if (desiredState === 'RUN' || desiredState === 'WALK') {
    return { nextState: desiredState, nextIdleHoldSec: 0 };
  }
  // Returning to IDLE from RUN requires 0.16s continuous stillness so legs never stutter
  if (prevState === 'RUN' && desiredState === 'IDLE') {
    const nextHold = idleHoldSec + dt;
    if (nextHold < 0.16) {
      return { nextState: 'RUN', nextIdleHoldSec: nextHold };
    }
    return { nextState: 'IDLE', nextIdleHoldSec: 0 };
  }
  return { nextState: desiredState, nextIdleHoldSec: 0 };
}

/**
 * Helper controller that crossfades skeletal AnimationClips smoothly (Idle / Walk / Run / Attack / Cast / Block / Death / Work / Wave)
 * for both KayKit rigs (sharing Rig_Medium clips) and Quaternius/Dragon models (using embedded clips).
 */
export class GlbSkeletalAnimController {
  public readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private currentState: GlbAnimStateName | '' = '';
  private activeAction: THREE.AnimationAction | null = null;
  private idleHoldSec = 0;

  constructor(modelRoot: THREE.Object3D, clips: Map<string, THREE.AnimationClip> | THREE.AnimationClip[]) {
    this.mixer = new THREE.AnimationMixer(modelRoot);
    const clipList = Array.isArray(clips) ? clips : Array.from(clips.values());
    for (const clip of clipList) {
      const action = this.mixer.clipAction(clip);
      this.actions.set(clip.name, action);
    }
  }

  private findAction(candidates: string[]): THREE.AnimationAction | null {
    for (const name of candidates) {
      const exact = this.actions.get(name);
      if (exact) return exact;
    }
    for (const name of candidates) {
      const lower = name.toLowerCase();
      for (const [k, act] of this.actions.entries()) {
        if (k.toLowerCase().includes(lower)) return act;
      }
    }
    return this.actions.values().next().value ?? null;
  }

  public playState(
    desiredState: GlbAnimStateName,
    isDualWield = false,
    dt = 0.016,
  ): void {
    const prevState: GlbAnimStateName = this.currentState === '' ? 'IDLE' : this.currentState;
    const smoothed = resolveSmoothedAnimState(prevState, desiredState, this.idleHoldSec, dt);
    this.idleHoldSec = smoothed.nextIdleHoldSec;
    const state = smoothed.nextState;

    if (this.currentState === state) return;
    let candidates: string[];
    switch (state) {
      case 'RUN':
        candidates = ['Running_A', 'Running_B', 'Gallop', 'run-loop', 'walk-loop', 'Spider_Walk', 'Flying', 'Walking_A'];
        break;
      case 'WALK':
        candidates = ['Walking_A', 'Walking_B', 'Walk', 'walk-loop', 'Running_A'];
        break;
      case 'ATTACK_MELEE':
        candidates = isDualWield
          ? ['Melee_Dualwield_Attack_Slice', 'Melee_1H_Attack_Chop', 'Attack', 'swipe']
          : ['Melee_1H_Attack_Chop', 'Melee_1H_Attack_Slice_Diagonal', 'Attack', 'swipe', 'Spider_Attack', 'Attack_Headbutt'];
        break;
      case 'ATTACK_RANGED':
        candidates = ['Ranged_Bow_Release', 'Ranged_1H_Shoot', 'Ranged_Magic_Shoot', 'roar'];
        break;
      case 'CAST':
        candidates = ['Ranged_Magic_Spellcasting', 'Ranged_Magic_Raise', 'roar', 'Idle_B'];
        break;
      case 'BLOCK':
        candidates = ['Melee_Blocking', 'Melee_Block', 'Idle_A'];
        break;
      case 'WORK':
        candidates = ['Melee_1H_Attack_Chop', 'Use_Item', 'Interact', 'Idle_B'];
        break;
      case 'WAVE':
        candidates = ['Cheer', 'Interact', 'Idle_B', 'Idle_A'];
        break;
      case 'DEATH':
        candidates = ['Death_A', 'Death', 'Spider_Death'];
        break;
      default:
        candidates = ['Idle_A', 'Idle_B', 'Idle', 'idle-loop', 'Spider_Idle'];
        break;
    }

    const next = this.findAction(candidates);
    if (!next) return;

    const prev = this.activeAction;
    this.currentState = state;
    this.activeAction = next;

    if (state === 'DEATH') {
      next.setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = true;
      next.timeScale = 1.05;
    } else if (state === 'ATTACK_MELEE' || state === 'ATTACK_RANGED') {
      next.setLoop(THREE.LoopRepeat, Infinity);
      next.timeScale = 1.32;
    } else if (state === 'WORK') {
      next.setLoop(THREE.LoopRepeat, Infinity);
      next.timeScale = 0.72;
    } else if (state === 'WALK') {
      next.setLoop(THREE.LoopRepeat, Infinity);
      next.timeScale = 0.88;
    } else {
      next.setLoop(THREE.LoopRepeat, Infinity);
      next.timeScale = 1.0;
    }

    const fadeSec =
      state === 'DEATH'
        ? 0.16
        : state === 'ATTACK_MELEE' || state === 'ATTACK_RANGED'
          ? 0.14
          : 0.22;

    if (prev && prev !== next) {
      next.reset().setEffectiveTimeScale(next.timeScale).setEffectiveWeight(1).play();
      prev.crossFadeTo(next, fadeSec, false);
    } else {
      next.reset().setEffectiveTimeScale(next.timeScale).setEffectiveWeight(1).play();
    }
  }

  public update(dt: number): void {
    this.mixer.update(Math.min(dt, 0.08));
  }
}
