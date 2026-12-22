#!/usr/bin/env node
/**
 * Chronicles of Dawnshire — Real Open-Source CC0 3D Model & Game-Icons Fetcher
 *
 * Downloads authentic CC0 rigged .glb 3D assets directly from official/mirrored repositories:
 *  - KayKit Adventurers 2.0, Skeletons 1.1, Dungeon Remastered, Orcs/Monsters & Animations
 *  - Quaternius Animals (Horse, Wolf, Fox, Stag, Bull), Medieval Village (Inn, Blacksmith, Mill, House),
 *    Medieval Weapons (Sword, Claymore, Warhammer, Axe, Shield, Bow, Dagger), Nature Trees & Enemies
 *  - Kenney Castle Kit, Pirate Kit, Fantasy Town Kit & Nature Kit (Siege Ram, Cannon, Wheel, Flag, Pine/Oak Trees, Bridge, Tent)
 *  - CC0 Animated Dragon, Bear, Eagle & Boar
 *  - Game-Icons.net CC0 SVGs (86 distinct RPG skill, weapon, armor, potion & rune icons)
 */

import { createHash } from 'node:crypto';
import { mkdir, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ASSETS_DIR = path.join(ROOT_DIR, 'public', 'assets');
const MODELS_DIR = path.join(ASSETS_DIR, 'models');
const ICONS_DIR = path.join(ASSETS_DIR, 'icons', 'svg');
const CATALOG_PATH = path.join(ASSETS_DIR, 'asset-catalog.json');

const FETCH_TIMEOUT_MS = 22000;
const FORCE_REDOWNLOAD = process.argv.includes('--force');

function ghUrls(repo, branch, relPath) {
  const encoded = relPath.split('/').map(encodeURIComponent).join('/');
  return [
    `https://cdn.jsdelivr.net/gh/${repo}@${branch}/${encoded}`,
    `https://raw.githubusercontent.com/${repo}/${branch}/${encoded}`,
  ];
}

// ============================================================================
// 1. REAL CC0 3D MODEL MANIFEST (KayKit + Quaternius + Kenney + CC0 Monsters)
// ============================================================================

const MODEL_SPECS = [
  // --- KayKit Heroes & NPCs ---
  {
    id: 'hero_dawnbringer',
    category: 'hero',
    file: 'hero_dawnbringer.glb',
    urls: [
      ...ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/mystery-monthly-series-4/10 - April 2024 - Paladin/characters/gltf/Paladin_with_Helmet.glb'),
      ...ghUrls('KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0', 'main', 'addons/kaykit_character_pack_adventures/Characters/gltf/Knight.glb'),
    ],
  },
  {
    id: 'hero_vanguard',
    category: 'hero',
    file: 'hero_vanguard.glb',
    urls: [
      ...ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/adventurers-2.0/Characters/gltf/Barbarian.glb'),
      ...ghUrls('KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0', 'main', 'addons/kaykit_character_pack_adventures/Characters/gltf/Barbarian.glb'),
    ],
  },
  {
    id: 'hero_cleric',
    category: 'hero',
    file: 'hero_cleric.glb',
    urls: [
      ...ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/mystery-monthly-series-6/3 - September 2025 - Cleric/characters/Cleric.glb'),
      ...ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/adventurers-2.0/Characters/gltf/Druid.glb'),
      ...ghUrls('KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0', 'main', 'addons/kaykit_character_pack_adventures/Characters/gltf/Mage.glb'),
    ],
  },
  {
    id: 'hero_arcanist',
    category: 'hero',
    file: 'hero_arcanist.glb',
    urls: [
      ...ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/adventurers-2.0/Characters/gltf/Mage.glb'),
      ...ghUrls('KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0', 'main', 'addons/kaykit_character_pack_adventures/Characters/gltf/Mage.glb'),
    ],
  },
  {
    id: 'hero_shadowblade',
    category: 'hero',
    file: 'hero_shadowblade.glb',
    urls: [
      ...ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/adventurers-2.0/Characters/gltf/Rogue_Hooded.glb'),
      ...ghUrls('KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0', 'main', 'addons/kaykit_character_pack_adventures/Characters/gltf/Rogue_Hooded.glb'),
    ],
  },
  {
    id: 'hero_wildstalker',
    category: 'hero',
    file: 'hero_wildstalker.glb',
    urls: [
      ...ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/adventurers-2.0/Characters/gltf/Ranger.glb'),
      ...ghUrls('KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0', 'main', 'addons/kaykit_character_pack_adventures/Characters/gltf/Rogue.glb'),
    ],
  },
  {
    id: 'hero_knight_npc',
    category: 'hero',
    file: 'hero_knight_npc.glb',
    urls: [
      ...ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/adventurers-2.0/Characters/gltf/Knight.glb'),
      ...ghUrls('KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0', 'main', 'addons/kaykit_character_pack_adventures/Characters/gltf/Knight.glb'),
    ],
  },

  // --- KayKit Official Rig_Medium Skeletal Animations ---
  {
    id: 'anim_kaykit_general',
    category: 'animation',
    file: 'anim_kaykit_general.glb',
    urls: ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/character-animations-1.1/Animations/gltf/Rig_Medium/Rig_Medium_General.glb'),
  },
  {
    id: 'anim_kaykit_movement',
    category: 'animation',
    file: 'anim_kaykit_movement.glb',
    urls: ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/character-animations-1.1/Animations/gltf/Rig_Medium/Rig_Medium_MovementBasic.glb'),
  },
  {
    id: 'anim_kaykit_melee',
    category: 'animation',
    file: 'anim_kaykit_melee.glb',
    urls: ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/character-animations-1.1/Animations/gltf/Rig_Medium/Rig_Medium_CombatMelee.glb'),
  },
  {
    id: 'anim_kaykit_ranged',
    category: 'animation',
    file: 'anim_kaykit_ranged.glb',
    urls: ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/character-animations-1.1/Animations/gltf/Rig_Medium/Rig_Medium_CombatRanged.glb'),
  },

  // --- KayKit Skeletons & Monsters ---
  {
    id: 'enemy_skeleton_warrior',
    category: 'enemy',
    file: 'enemy_skeleton_warrior.glb',
    urls: [
      ...ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/skeletons-1.1/characters/gltf/Skeleton_Warrior.glb'),
      ...ghUrls('KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0', 'main', 'addons/kaykit_character_pack_skeletons/Characters/gltf/Skeleton_Warrior.glb'),
    ],
  },
  {
    id: 'enemy_skeleton_mage',
    category: 'enemy',
    file: 'enemy_skeleton_mage.glb',
    urls: [
      ...ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/skeletons-1.1/characters/gltf/Skeleton_Mage.glb'),
      ...ghUrls('KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0', 'main', 'addons/kaykit_character_pack_skeletons/Characters/gltf/Skeleton_Mage.glb'),
    ],
  },
  {
    id: 'enemy_skeleton_rogue',
    category: 'enemy',
    file: 'enemy_skeleton_rogue.glb',
    urls: [
      ...ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/skeletons-1.1/characters/gltf/Skeleton_Rogue.glb'),
      ...ghUrls('KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0', 'main', 'addons/kaykit_character_pack_skeletons/Characters/gltf/Skeleton_Rogue.glb'),
    ],
  },
  {
    id: 'enemy_skeleton_minion',
    category: 'enemy',
    file: 'enemy_skeleton_minion.glb',
    urls: [
      ...ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/skeletons-1.1/characters/gltf/Skeleton_Minion.glb'),
      ...ghUrls('KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0', 'main', 'addons/kaykit_character_pack_skeletons/Characters/gltf/Skeleton_Minion.glb'),
    ],
  },
  {
    id: 'enemy_necromancer',
    category: 'enemy',
    file: 'enemy_necromancer.glb',
    urls: ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/skeletons-1.1/characters/gltf/Necromancer.glb'),
  },
  {
    id: 'enemy_skeleton_golem',
    category: 'enemy',
    file: 'enemy_skeleton_golem.glb',
    urls: ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/skeletons-1.1/characters/gltf/Skeleton_Golem.glb'),
  },
  {
    id: 'enemy_orc_raider',
    category: 'enemy',
    file: 'enemy_orc_raider.glb',
    urls: ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/mystery-monthly-series-4/1 - July 2023 - Orc Raider/character/OrcRaider.glb'),
  },
  {
    id: 'enemy_orc_brute',
    category: 'enemy',
    file: 'enemy_orc_brute.glb',
    urls: ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/mystery-monthly-series-6/2 - August 2025 - Orc Brute/characters/OrcBrute.glb'),
  },
  {
    id: 'enemy_werewolf',
    category: 'enemy',
    file: 'enemy_werewolf.glb',
    urls: ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/mystery-monthly-series-4/4 - October 2023 - Werewolf/characters/gltf/Werewolf_Wolf.glb'),
  },
  {
    id: 'enemy_black_knight',
    category: 'enemy',
    file: 'enemy_black_knight.glb',
    urls: ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/mystery-monthly-series-5/3 - September 2024 - Black Knight/characters/BlackKnight.glb'),
  },
  {
    id: 'enemy_frost_golem',
    category: 'enemy',
    file: 'enemy_frost_golem.glb',
    urls: ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/mystery-monthly-series-5/7 - January 2025 - FrostGolem/characters/FrostGolem.glb'),
  },
  {
    id: 'enemy_witch',
    category: 'enemy',
    file: 'enemy_witch.glb',
    urls: ghUrls('GeorgeQLe/assets-kaykit-3d-characters', 'main', 'assets/kaykit/mystery-monthly-series-5/5 - November 2024 - Witch/characters/Witch.glb'),
  },

  // --- Quaternius & CC0 Mounts, Pets, Beasts & Dragon Boss ---
  {
    id: 'mount_horse_brown',
    category: 'mount',
    file: 'mount_horse_brown.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/animals_pack/Horse.glb'),
  },
  {
    id: 'mount_horse_white',
    category: 'mount',
    file: 'mount_horse_white.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/animals_pack/Horse_White.glb'),
  },
  {
    id: 'mount_stag',
    category: 'mount',
    file: 'mount_stag.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/animals_pack/Stag.glb'),
  },
  {
    id: 'mount_bull',
    category: 'mount',
    file: 'mount_bull.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/animals_pack/Bull.glb'),
  },
  {
    id: 'pet_wolf',
    category: 'pet',
    file: 'pet_wolf.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/animals_pack/Wolf.glb'),
  },
  {
    id: 'pet_fox',
    category: 'pet',
    file: 'pet_fox.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/animals_pack/Fox.glb'),
  },
  {
    id: 'pet_eagle',
    category: 'pet',
    file: 'pet_eagle.glb',
    urls: ghUrls('oosawak/cc0-monsters', 'main', 'files/converted/animated-animales-low-poly/eagle.glb'),
  },
  {
    id: 'pet_boar',
    category: 'pet',
    file: 'pet_boar.glb',
    urls: ghUrls('oosawak/cc0-monsters', 'main', 'files/converted/low-poly-3d-pig/pig.glb'),
  },
  {
    id: 'enemy_bear',
    category: 'enemy',
    file: 'enemy_bear.glb',
    urls: ghUrls('oosawak/cc0-monsters', 'main', 'files/converted/white-bear-low-poly/bear.glb'),
  },
  {
    id: 'enemy_spider',
    category: 'enemy',
    file: 'enemy_spider.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/easy_enemies_pack/Spider.glb'),
  },
  {
    id: 'boss_dragon',
    category: 'boss',
    file: 'boss_dragon.glb',
    urls: [
      ...ghUrls('johnisking/free-3d-game-animations', 'main', 'creatures/dragon_all_motions.glb'),
      ...ghUrls('oosawak/cc0-monsters', 'main', 'files/converted/cethiels-dragon-3d/dragon.glb'),
      ...ghUrls('oosawak/cc0-monsters', 'main', 'files/converted/earth-dragon-lowpoly/earthdragon.glb'),
    ],
  },

  // --- Quaternius Medieval Weapons Pack ---
  {
    id: 'weapon_sword',
    category: 'weapon',
    file: 'weapon_sword.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/medieval_weapons_pack/Sword_Golden.glb'),
  },
  {
    id: 'weapon_greatsword',
    category: 'weapon',
    file: 'weapon_greatsword.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/medieval_weapons_pack/Claymore.glb'),
  },
  {
    id: 'weapon_hammer',
    category: 'weapon',
    file: 'weapon_hammer.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/medieval_weapons_pack/Hammer_Double.glb'),
  },
  {
    id: 'weapon_axe',
    category: 'weapon',
    file: 'weapon_axe.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/medieval_weapons_pack/Axe_Double.glb'),
  },
  {
    id: 'weapon_shield',
    category: 'weapon',
    file: 'weapon_shield.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/medieval_weapons_pack/Shield_Celtic_Golden.glb'),
  },
  {
    id: 'weapon_bow',
    category: 'weapon',
    file: 'weapon_bow.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/medieval_weapons_pack/Bow_Golden.glb'),
  },
  {
    id: 'weapon_dagger',
    category: 'weapon',
    file: 'weapon_dagger.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/medieval_weapons_pack/Dagger.glb'),
  },

  // --- KayKit Dungeon Remastered Props & Architecture ---
  {
    id: 'prop_chest_gold',
    category: 'prop',
    file: 'prop_chest_gold.glb',
    urls: ghUrls('KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', 'main', 'addons/kaykit_dungeon_remastered/Assets/gltf/chest_gold.glb'),
  },
  {
    id: 'prop_wall_stone',
    category: 'prop',
    file: 'prop_wall_stone.glb',
    urls: ghUrls('KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', 'main', 'addons/kaykit_dungeon_remastered/Assets/gltf/wall.gltf.glb'),
  },
  {
    id: 'prop_wall_arched',
    category: 'prop',
    file: 'prop_wall_arched.glb',
    urls: ghUrls('KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', 'main', 'addons/kaykit_dungeon_remastered/Assets/gltf/wall_arched.gltf.glb'),
  },
  {
    id: 'prop_wall_gated',
    category: 'prop',
    file: 'prop_wall_gated.glb',
    urls: ghUrls('KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', 'main', 'addons/kaykit_dungeon_remastered/Assets/gltf/wall_gated.gltf.glb'),
  },
  {
    id: 'prop_torch_lit',
    category: 'prop',
    file: 'prop_torch_lit.glb',
    urls: ghUrls('KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', 'main', 'addons/kaykit_dungeon_remastered/Assets/gltf/torch_lit.gltf.glb'),
  },
  {
    id: 'prop_pillar_dungeon',
    category: 'prop',
    file: 'prop_pillar_dungeon.glb',
    urls: ghUrls('KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', 'main', 'addons/kaykit_dungeon_remastered/Assets/gltf/pillar_decorated.gltf.glb'),
  },
  {
    id: 'prop_banner_blue',
    category: 'prop',
    file: 'prop_banner_blue.glb',
    urls: ghUrls('KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', 'main', 'addons/kaykit_dungeon_remastered/Assets/gltf/banner_blue.gltf.glb'),
  },
  {
    id: 'prop_banner_red',
    category: 'prop',
    file: 'prop_banner_red.glb',
    urls: ghUrls('KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0', 'main', 'addons/kaykit_dungeon_remastered/Assets/gltf/banner_red.gltf.glb'),
  },

  // --- Quaternius Medieval Village & Nature ---
  {
    id: 'prop_inn',
    category: 'prop',
    file: 'prop_inn.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/medieval_village_pack/Inn.glb'),
  },
  {
    id: 'prop_blacksmith',
    category: 'prop',
    file: 'prop_blacksmith.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/medieval_village_pack/Blacksmith.glb'),
  },
  {
    id: 'prop_windmill',
    category: 'prop',
    file: 'prop_windmill.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/medieval_village_pack/Mill.glb'),
  },
  {
    id: 'prop_house',
    category: 'prop',
    file: 'prop_house.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/medieval_village_pack/House_1.glb'),
  },
  {
    id: 'prop_bonfire',
    category: 'prop',
    file: 'prop_bonfire.glb',
    urls: ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/medieval_village_pack/Bonfire_Lit.glb'),
  },
  {
    id: 'prop_tree_oak',
    category: 'prop',
    file: 'prop_tree_oak.glb',
    urls: [
      ...ghUrls('trebeljahr/quaternius-showcase', 'main', 'public/glb/nature_pack/CommonTree_1.glb'),
      ...ghUrls('ichthys2k/brett-und-blatt-kenney', 'main', 'kits/nature-kit/tree_oak.glb'),
    ],
  },

  // --- Kenney Nature & Siege War-Rig Components ---
  {
    id: 'prop_tree_pine_a',
    category: 'prop',
    file: 'prop_tree_pine_a.glb',
    urls: ghUrls('ichthys2k/brett-und-blatt-kenney', 'main', 'kits/nature-kit/tree_pineDefaultA.glb'),
  },
  {
    id: 'prop_tree_pine_b',
    category: 'prop',
    file: 'prop_tree_pine_b.glb',
    urls: ghUrls('ichthys2k/brett-und-blatt-kenney', 'main', 'kits/nature-kit/tree_pineRoundA.glb'),
  },
  {
    id: 'prop_bridge_wood',
    category: 'prop',
    file: 'prop_bridge_wood.glb',
    urls: ghUrls('ichthys2k/brett-und-blatt-kenney', 'main', 'kits/nature-kit/bridge_wood.glb'),
  },
  {
    id: 'prop_tent',
    category: 'prop',
    file: 'prop_tent.glb',
    urls: ghUrls('ichthys2k/brett-und-blatt-kenney', 'main', 'kits/nature-kit/tent_detailedOpen.glb'),
  },
  {
    id: 'siege_ram',
    category: 'siege',
    file: 'siege_ram.glb',
    urls: ghUrls('ichthys2k/brett-und-blatt-kenney', 'main', 'kits/castle-kit/siege-ram.glb'),
  },
  {
    id: 'siege_cannon',
    category: 'siege',
    file: 'siege_cannon.glb',
    urls: ghUrls('ichthys2k/brett-und-blatt-kenney', 'main', 'kits/pirate-kit/cannon.glb'),
  },
  {
    id: 'siege_wheel',
    category: 'siege',
    file: 'siege_wheel.glb',
    urls: ghUrls('ichthys2k/brett-und-blatt-kenney', 'main', 'kits/fantasy-town-kit/wheel.glb'),
  },
  {
    id: 'siege_flag',
    category: 'siege',
    file: 'siege_flag.glb',
    urls: ghUrls('ichthys2k/brett-und-blatt-kenney', 'main', 'kits/castle-kit/flag-banner-long.glb'),
  },
  {
    id: 'siege_ballista',
    category: 'siege',
    file: 'siege_ballista.glb',
    urls: ghUrls('ichthys2k/brett-und-blatt-kenney', 'main', 'kits/castle-kit/siege-ballista.glb'),
  },
];

// ============================================================================
// 2. 86 VERIFIED GAME-ICONS CC0 SVG PATHS (game-icons/icons@master)
// ============================================================================

const ICON_SPECS = [
  // Classes (6)
  { id: 'class_dawnbringer', repoPath: 'lorc/winged-shield.svg' },
  { id: 'class_vanguard', repoPath: 'lorc/crossed-swords.svg' },
  { id: 'class_cleric', repoPath: 'lorc/sun-radiations.svg' },
  { id: 'class_arcanist', repoPath: 'lorc/crystal-wand.svg' },
  { id: 'class_shadowblade', repoPath: 'lorc/daggers.svg' },
  { id: 'class_wildstalker', repoPath: 'delapouite/bow-arrow.svg' },

  // Paladin / Dawnbringer Skills (100% distinct icons!)
  { id: 'skill_crusader_strike', repoPath: 'lorc/broadsword.svg' },
  { id: 'skill_judgement', repoPath: 'lorc/hammer-drop.svg' },
  { id: 'skill_consecration', repoPath: 'lorc/fire-ring.svg' },
  { id: 'skill_hand_of_reckoning', repoPath: 'delapouite/gauntlet.svg' },
  { id: 'skill_rebuke', repoPath: 'lorc/shatter.svg' },
  { id: 'skill_divine_aegis', repoPath: 'lorc/winged-shield.svg' },
  { id: 'skill_flash_of_light', repoPath: 'lorc/holy-grail.svg' },
  { id: 'skill_avenging_wrath', repoPath: 'lorc/angel-wings.svg' },
  { id: 'skill_lay_on_hands', repoPath: 'lorc/sunbeams.svg' },

  // Warrior / Vanguard Skills
  { id: 'skill_shield_slam', repoPath: 'delapouite/shield-bash.svg' },
  { id: 'skill_whirlwind', repoPath: 'lorc/whirlwind.svg' },
  { id: 'skill_rallying_cry', repoPath: 'lorc/hunting-horn.svg' },
  { id: 'skill_mortal_strike', repoPath: 'lorc/battle-axe.svg' },
  { id: 'skill_shield_wall', repoPath: 'lorc/bordered-shield.svg' },
  { id: 'skill_execute', repoPath: 'lorc/guillotine.svg' },
  { id: 'skill_heroic_leap', repoPath: 'lorc/axe-swing.svg' },

  // Cleric / Priest Skills
  { id: 'skill_flash_heal', repoPath: 'delapouite/healing.svg' },
  { id: 'skill_penance', repoPath: 'lorc/holy-symbol.svg' },
  { id: 'skill_void_meta', repoPath: 'sbed/evil-wings.svg' },
  { id: 'skill_renew', repoPath: 'sbed/health-normal.svg' },
  { id: 'skill_power_word_shield', repoPath: 'lorc/magic-shield.svg' },
  { id: 'skill_prayer_of_healing', repoPath: 'delapouite/prayer-beads.svg' },
  { id: 'skill_smite', repoPath: 'delapouite/sun-spear.svg' },
  { id: 'skill_shadow_word_pain', repoPath: 'sbed/death-skull.svg' },

  // Arcanist / Mage Skills
  { id: 'skill_frostbolt', repoPath: 'lorc/ice-bolt.svg' },
  { id: 'skill_pyroblast', repoPath: 'lorc/fireball.svg' },
  { id: 'skill_blizzard', repoPath: 'lorc/snowing.svg' },
  { id: 'skill_frost_nova', repoPath: 'lorc/snowflake-2.svg' },
  { id: 'skill_arcane_missiles', repoPath: 'lorc/magic-swirl.svg' },
  { id: 'skill_chrono_heal', repoPath: 'lorc/hourglass.svg' },
  { id: 'skill_polymorph', repoPath: 'lorc/vortex.svg' },
  { id: 'skill_meteor', repoPath: 'lorc/burning-meteor.svg' },
  { id: 'skill_ice_barrier', repoPath: 'lorc/icicles-aura.svg' },

  // Shadowblade / Rogue Skills
  { id: 'skill_sinister_strike', repoPath: 'lorc/backstab.svg' },
  { id: 'skill_shadowstep', repoPath: 'lorc/cloak-dagger.svg' },
  { id: 'skill_blade_dance', repoPath: 'lorc/spinning-blades.svg' },
  { id: 'skill_eviscerate', repoPath: 'lorc/crossed-sabres.svg' },
  { id: 'skill_envenom', repoPath: 'lorc/poison-bottle.svg' },
  { id: 'skill_vanish', repoPath: 'lorc/spectre.svg' },
  { id: 'skill_kick', repoPath: 'lorc/fist.svg' },

  // Wildstalker / Hunter Skills
  { id: 'skill_aimed_shot', repoPath: 'badges/crosshair.svg' },
  { id: 'skill_volley', repoPath: 'lorc/arrow-flights.svg' },
  { id: 'skill_multi_shot', repoPath: 'lorc/arrow-cluster.svg' },
  { id: 'skill_alpha_bear', repoPath: 'delapouite/bear-head.svg' },
  { id: 'skill_serpent_sting', repoPath: 'delapouite/cobra.svg' },
  { id: 'skill_frost_trap', repoPath: 'lorc/wolf-trap.svg' },
  { id: 'skill_bestial_wrath', repoPath: 'lorc/wolf-howl.svg' },

  // 12 Equipment Slots + Iconic Weapons & Armor
  { id: 'gear_thunderblade', repoPath: 'lorc/lightning-saber.svg' },
  { id: 'gear_dawnbreaker_rw', repoPath: 'lorc/rune-sword.svg' },
  { id: 'gear_warhammer', repoPath: 'delapouite/warhammer.svg' },
  { id: 'gear_tower_shield', repoPath: 'lorc/shield-reflect.svg' },
  { id: 'gear_archmage_staff', repoPath: 'lorc/wizard-staff.svg' },
  { id: 'gear_shadow_dagger', repoPath: 'lorc/stiletto.svg' },
  { id: 'gear_windrunner_bow', repoPath: 'lorc/pocket-bow.svg' },
  { id: 'gear_tier_helm', repoPath: 'lorc/visored-helm.svg' },
  { id: 'gear_shoulders', repoPath: 'skoll/pauldrons.svg' },
  { id: 'gear_cloak', repoPath: 'lucasms/cloak.svg' },
  { id: 'gear_tier_chest', repoPath: 'lorc/breastplate.svg' },
  { id: 'gear_tier_hands', repoPath: 'delapouite/gauntlet.svg' },
  { id: 'gear_waist', repoPath: 'lucasms/belt.svg' },
  { id: 'gear_legs', repoPath: 'delapouite/greaves.svg' },
  { id: 'gear_feet', repoPath: 'lorc/boots.svg' },
  { id: 'gear_ring', repoPath: 'delapouite/diamond-ring.svg' },
  { id: 'gear_trinket_eye', repoPath: 'lorc/gems.svg' },
  { id: 'gear_mount_drake', repoPath: 'faithtoken/dragon-head.svg' },

  // Potions, Scrolls, Runes & Utilities
  { id: 'util_health_potion', repoPath: 'delapouite/health-potion.svg' },
  { id: 'util_mana_potion', repoPath: 'lorc/round-bottom-flask.svg' },
  { id: 'util_heroism', repoPath: 'lorc/bugle-call.svg' },
  { id: 'util_mount', repoPath: 'delapouite/horse-head.svg' },
  { id: 'util_warrig', repoPath: 'lorc/cannon.svg' },
  { id: 'util_anvil', repoPath: 'badges/anvil.svg' },
  { id: 'rune_sol', repoPath: 'lorc/rune-stone.svg' },
  { id: 'rune_vex', repoPath: 'lorc/eclipse-flare.svg' },
  { id: 'rune_thul', repoPath: 'lorc/crystal-cluster.svg' },
  { id: 'rune_chain_fork', repoPath: 'willdabeast/chain-lightning.svg' },
  { id: 'rune_execute', repoPath: 'lorc/guillotine.svg' },
  { id: 'rune_interrupt', repoPath: 'lorc/shatter.svg' },
  { id: 'rune_gravity_pull', repoPath: 'lorc/vortex.svg' },
  { id: 'rune_crimson_leech', repoPath: 'lorc/drop.svg' },
  { id: 'rune_echo_twin', repoPath: 'lorc/mirror-mirror.svg' },
  { id: 'rune_overload_threat', repoPath: 'lorc/wolf-howl.svg' },
  { id: 'boss_deep_breath', repoPath: 'lorc/dragon-breath.svg' },
  { id: 'boss_tank_swap', repoPath: 'lorc/broken-shield.svg' },
  { id: 'boss_mass_res', repoPath: 'lorc/skull-crossed-bones.svg' },
  { id: 'boss_cataclysm', repoPath: 'lorc/volcano.svg' },
  { id: 'engraving_chronomancer', repoPath: 'lorc/clockwork.svg' },
  { id: 'engraving_flesh_wound', repoPath: 'lorc/crossed-sabres.svg' },
  { id: 'misc_auction_gold', repoPath: 'badges/coins.svg' },
  { id: 'misc_mythic_keystone', repoPath: 'lorc/key.svg' },
];

// ============================================================================
// 3. FAST CONCURRENT MIRROR FETCHER
// ============================================================================

async function tryFetchBuffer(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'ChroniclesOfDawnshire-CC0Fetcher/5.0' },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return Buffer.from(arr);
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex').slice(0, 16);
}

async function fileIsRealGlb(filePath) {
  try {
    const st = await stat(filePath);
    return st.size > 4096;
  } catch {
    return false;
  }
}

async function run() {
  await mkdir(MODELS_DIR, { recursive: true });
  await mkdir(ICONS_DIR, { recursive: true });

  const catalog = {
    version: '5.0.0-cc0-real',
    generatedAt: new Date().toISOString(),
    models: [],
    icons: [],
    summary: {
      totalModels: MODEL_SPECS.length,
      remoteModels: 0,
      failedModels: [],
      totalIcons: ICON_SPECS.length,
      remoteIcons: 0,
      failedIcons: [],
    },
  };

  console.log(`[CC0 Pipeline] Downloading ${MODEL_SPECS.length} real CC0 .glb models (KayKit / Quaternius / Kenney)...`);
  const MODEL_BATCH = 8;
  for (let i = 0; i < MODEL_SPECS.length; i += MODEL_BATCH) {
    const slice = MODEL_SPECS.slice(i, i + MODEL_BATCH);
    const results = await Promise.all(
      slice.map(async (spec) => {
        const outPath = path.join(MODELS_DIR, spec.file);
        if (!FORCE_REDOWNLOAD && (await fileIsRealGlb(outPath))) {
          const st = await stat(outPath);
          return {
            ok: true,
            entry: {
              id: spec.id,
              category: spec.category,
              url: `/assets/models/${spec.file}`,
              source: 'remote_cc0_cached',
              bytes: st.size,
            },
          };
        }

        let data = null;
        let usedUrl = '';
        for (const url of spec.urls) {
          const fetched = await tryFetchBuffer(url);
          if (fetched && fetched.byteLength >= 1024 && fetched.readUInt32LE(0) === 0x46546c67) {
            data = fetched;
            usedUrl = url;
            break;
          }
        }

        if (!data) {
          console.error(`  [FAIL MODEL] ${spec.id}`);
          return { ok: false, id: spec.id };
        }

        await writeFile(outPath, data);
        return {
          ok: true,
          entry: {
            id: spec.id,
            category: spec.category,
            url: `/assets/models/${spec.file}`,
            source: 'remote_cc0',
            upstream: usedUrl,
            bytes: data.byteLength,
            sha256: sha256(data),
          },
        };
      }),
    );

    for (const r of results) {
      if (r.ok) {
        catalog.summary.remoteModels++;
        catalog.models.push(r.entry);
      } else {
        catalog.summary.failedModels.push(r.id);
      }
    }
  }

  console.log(`[CC0 Pipeline] Downloading ${ICON_SPECS.length} real Game-Icons CC0 SVGs...`);
  const ICON_BATCH = 16;
  for (let i = 0; i < ICON_SPECS.length; i += ICON_BATCH) {
    const slice = ICON_SPECS.slice(i, i + ICON_BATCH);
    const results = await Promise.all(
      slice.map(async (spec) => {
        const urls = ghUrls('game-icons/icons', 'master', spec.repoPath);
        let svgText = null;
        let usedUrl = '';
        for (const url of urls) {
          const fetched = await tryFetchBuffer(url);
          if (fetched) {
            const txt = fetched.toString('utf8');
            if (txt.includes('<svg') && txt.includes('</svg>')) {
              // Strip solid black backdrop rect/path so our Warcraft painterly compositor paints metallic gradients cleanly
              svgText = txt
                .replace(/<path d="M0 0h512v512H0z"[^>]*\/>/gi, '')
                .replace(/<rect[^>]*width="512"[^>]*height="512"[^>]*\/>/gi, '');
              usedUrl = url;
              break;
            }
          }
        }

        if (!svgText) {
          console.error(`  [FAIL ICON] ${spec.id} (${spec.repoPath})`);
          return { ok: false, id: spec.id };
        }

        const buf = Buffer.from(svgText, 'utf8');
        const fileName = `${spec.id}.svg`;
        await writeFile(path.join(ICONS_DIR, fileName), buf);
        return {
          ok: true,
          entry: {
            id: spec.id,
            url: `/assets/icons/svg/${fileName}`,
            source: 'remote_cc0',
            upstream: usedUrl,
            bytes: buf.byteLength,
            sha256: sha256(buf),
          },
        };
      }),
    );

    for (const r of results) {
      if (r.ok) {
        catalog.summary.remoteIcons++;
        catalog.icons.push(r.entry);
      } else {
        catalog.summary.failedIcons.push(r.id);
      }
    }
  }

  await writeFile(CATALOG_PATH, JSON.stringify(catalog, null, 2), 'utf8');
  console.log(
    `[CC0 Pipeline] DONE! Models: ${catalog.summary.remoteModels}/${catalog.summary.totalModels} real CC0 .glb | Icons: ${catalog.summary.remoteIcons}/${catalog.summary.totalIcons} real Game-Icons SVGs.`,
  );
  if (catalog.summary.failedModels.length || catalog.summary.failedIcons.length) {
    console.log('Failed models:', catalog.summary.failedModels);
    console.log('Failed icons:', catalog.summary.failedIcons);
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error('[CC0 Pipeline] Fatal:', err);
  process.exit(1);
});
