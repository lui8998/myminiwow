/**
 * Chronicles of Dawnshire (v4.0 Titan Architecture)
 * Strongly-Typed Asset Manifest Registry.
 *
 * Central source of truth for all CC0 rigged .glb models, bone sockets,
 * 3D weapons/shields/mounts, modular dungeon tiles, and 54 vector RPG icons.
 */

export type TitanClassId =
  | 'DAWNBRINGER'
  | 'VANGUARD'
  | 'CLERIC'
  | 'ARCANIST'
  | 'SHADOWBLADE'
  | 'WILDSTALKER';

export type MagicSchool =
  | 'PHYSICAL'
  | 'FIRE'
  | 'FROST'
  | 'ARCANE'
  | 'HOLY'
  | 'SHADOW'
  | 'NATURE';

export type ItemRarity =
  | 'POOR'
  | 'COMMON'
  | 'UNCOMMON'
  | 'RARE'
  | 'EPIC'
  | 'LEGENDARY';

export type WeaponEnchantId =
  | 'NONE'
  | 'CRUSADER'
  | 'MONGOOSE'
  | 'FIERY'
  | 'LIFESTEALING';

export type MountId =
  | 'NONE'
  | 'CHESTNUT_WARHORSE'
  | 'PALADIN_CHARGER'
  | 'OBSIDIAN_DRAKE';

export type BoneSocketName =
  | 'RightHand_Socket'
  | 'LeftHand_Socket'
  | 'Back_Socket'
  | 'Head_Socket'
  | 'Saddle_Socket';

export type RigAnimState = 'Idle' | 'Walk' | 'Attack' | 'Cast' | 'MountedGallop';

export type WeaponKind =
  | 'GREATSWORD'
  | 'WARHAMMER'
  | 'TOWER_SHIELD'
  | 'STAFF'
  | 'DAGGER'
  | 'RECURVE_BOW'
  | 'LEGENDARY_THUNDERBLADE'
  | 'LEGENDARY_SULFURON_HAMMER';

export type IconCategory =
  | 'CLASS'
  | 'SKILL'
  | 'GEAR'
  | 'RUNE'
  | 'BOSS_MECHANIC'
  | 'ENGRAVING';

export interface HeroRigSpec {
  id: string;
  classId: TitanClassId;
  nameEn: string;
  nameZh: string;
  roleEn: string;
  roleZh: string;
  glbUrl: string;
  primaryColor: string;
  accentColor: string;
  trimColor: string;
  rimColor: string;
  armorStyle: 'PLATE' | 'CLOTH' | 'LEATHER' | 'MAIL';
  defaultMainHand: WeaponKind;
  defaultOffHand: WeaponKind | null;
  sockets: readonly BoneSocketName[];
  animations: readonly RigAnimState[];
}

export interface WeaponAssetSpec {
  id: WeaponKind;
  nameEn: string;
  nameZh: string;
  slot: 'MAIN_HAND' | 'OFF_HAND' | 'BOTH';
  glbUrl: string;
  rarity: ItemRarity;
  primaryColor: string;
  accentColor: string;
  bladeLength: number;
  defaultEnchant: WeaponEnchantId;
}

export interface MountAssetSpec {
  id: Exclude<MountId, 'NONE'>;
  nameEn: string;
  nameZh: string;
  glbUrl: string;
  speedBonusPct: number;
  bodyColor: string;
  bardingColor: string;
  accentColor: string;
  flying: boolean;
}

export interface DungeonTileAssetSpec {
  id: string;
  nameEn: string;
  nameZh: string;
  glbUrl: string;
  footprintMeters: readonly [number, number];
}

export interface IconAssetSpec {
  id: string;
  category: IconCategory;
  labelEn: string;
  labelZh: string;
  sublabelEn: string;
  sublabelZh: string;
  svgUrl: string;
  school: MagicSchool;
  rarity: ItemRarity;
  /** Synchronous SVG path (512x512 viewBox) used immediately before async SVG loads or offline */
  fallbackPath: string;
  defaultEnchant?: WeaponEnchantId;
}

export const RARITY_HEX: Record<ItemRarity, string> = {
  POOR: '#9d9d9d',
  COMMON: '#f4f4f5',
  UNCOMMON: '#22c55e',
  RARE: '#3b82f6',
  EPIC: '#a855f7',
  LEGENDARY: '#ff8000',
};

export const ENCHANT_META: Record<
  WeaponEnchantId,
  {
    nameEn: string;
    nameZh: string;
    primaryHex: string;
    secondaryHex: string;
    particleCount: number;
  }
> = {
  NONE: {
    nameEn: 'Unenchanted',
    nameZh: '无附魔',
    primaryHex: '#94a3b8',
    secondaryHex: '#cbd5e1',
    particleCount: 0,
  },
  CRUSADER: {
    nameEn: 'Crusader (Holy)',
    nameZh: '十字军（圣光）',
    primaryHex: '#fde047',
    secondaryHex: '#fffbeb',
    particleCount: 28,
  },
  MONGOOSE: {
    nameEn: 'Mongoose (Lightning)',
    nameZh: '猫鼬（苍蓝雷霆）',
    primaryHex: '#38bdf8',
    secondaryHex: '#e0f2fe',
    particleCount: 34,
  },
  FIERY: {
    nameEn: 'Fiery Blaze (Ember)',
    nameZh: '灼热武器（烈焰）',
    primaryHex: '#f97316',
    secondaryHex: '#fef08a',
    particleCount: 32,
  },
  LIFESTEALING: {
    nameEn: 'Lifestealing (Void)',
    nameZh: '生命偷取（暗影）',
    primaryHex: '#a855f7',
    secondaryHex: '#f0abfc',
    particleCount: 26,
  },
};

export const HERO_RIG_MANIFEST: Record<TitanClassId, HeroRigSpec> = {
  DAWNBRINGER: {
    id: 'hero_dawnbringer',
    classId: 'DAWNBRINGER',
    nameEn: 'Dawnbringer',
    nameZh: '破晓圣骑',
    roleEn: 'Paladin · Protection / Holy',
    roleZh: '圣骑士 · 防护 / 神圣',
    glbUrl: '/assets/models/hero_dawnbringer.glb',
    primaryColor: '#d9b55b',
    accentColor: '#1d4ed8',
    trimColor: '#fef3c7',
    rimColor: '#fde047',
    armorStyle: 'PLATE',
    defaultMainHand: 'WARHAMMER',
    defaultOffHand: 'TOWER_SHIELD',
    sockets: ['RightHand_Socket', 'LeftHand_Socket', 'Back_Socket', 'Head_Socket'],
    animations: ['Idle', 'Walk', 'Attack', 'Cast', 'MountedGallop'],
  },
  VANGUARD: {
    id: 'hero_vanguard',
    classId: 'VANGUARD',
    nameEn: 'Vanguard',
    nameZh: '铁壁战神',
    roleEn: 'Warrior · Shieldwall / Arms',
    roleZh: '战士 · 盾墙 / 武器',
    glbUrl: '/assets/models/hero_vanguard.glb',
    primaryColor: '#7c6f64',
    accentColor: '#b91c1c',
    trimColor: '#c89b3c',
    rimColor: '#fb923c',
    armorStyle: 'PLATE',
    defaultMainHand: 'GREATSWORD',
    defaultOffHand: 'TOWER_SHIELD',
    sockets: ['RightHand_Socket', 'LeftHand_Socket', 'Back_Socket', 'Head_Socket'],
    animations: ['Idle', 'Walk', 'Attack', 'Cast', 'MountedGallop'],
  },
  CLERIC: {
    id: 'hero_cleric',
    classId: 'CLERIC',
    nameEn: 'Cleric',
    nameZh: '圣辉牧师',
    roleEn: 'Priest · Discipline / Void Tank',
    roleZh: '牧师 · 戒律 / 虚空坦克',
    glbUrl: '/assets/models/hero_cleric.glb',
    primaryColor: '#e7e2d3',
    accentColor: '#c89b3c',
    trimColor: '#fef08a',
    rimColor: '#f8fafc',
    armorStyle: 'CLOTH',
    defaultMainHand: 'STAFF',
    defaultOffHand: null,
    sockets: ['RightHand_Socket', 'LeftHand_Socket', 'Back_Socket', 'Head_Socket'],
    animations: ['Idle', 'Walk', 'Attack', 'Cast', 'MountedGallop'],
  },
  ARCANIST: {
    id: 'hero_arcanist',
    classId: 'ARCANIST',
    nameEn: 'Arcanist',
    nameZh: '秘法奥师',
    roleEn: 'Mage · Frost / Chrono Healer',
    roleZh: '法师 · 冰霜 / 时光治疗',
    glbUrl: '/assets/models/hero_arcanist.glb',
    primaryColor: '#2563eb',
    accentColor: '#7e22ce',
    trimColor: '#93c5fd',
    rimColor: '#38bdf8',
    armorStyle: 'CLOTH',
    defaultMainHand: 'STAFF',
    defaultOffHand: null,
    sockets: ['RightHand_Socket', 'LeftHand_Socket', 'Back_Socket', 'Head_Socket'],
    animations: ['Idle', 'Walk', 'Attack', 'Cast', 'MountedGallop'],
  },
  SHADOWBLADE: {
    id: 'hero_shadowblade',
    classId: 'SHADOWBLADE',
    nameEn: 'Shadowblade',
    nameZh: '暗影潜行者',
    roleEn: 'Rogue · Combat / Parry Tank',
    roleZh: '潜行者 · 战斗 / 招架坦克',
    glbUrl: '/assets/models/hero_shadowblade.glb',
    primaryColor: '#272c38',
    accentColor: '#881337',
    trimColor: '#eab308',
    rimColor: '#c084fc',
    armorStyle: 'LEATHER',
    defaultMainHand: 'DAGGER',
    defaultOffHand: 'DAGGER',
    sockets: ['RightHand_Socket', 'LeftHand_Socket', 'Back_Socket', 'Head_Socket'],
    animations: ['Idle', 'Walk', 'Attack', 'Cast', 'MountedGallop'],
  },
  WILDSTALKER: {
    id: 'hero_wildstalker',
    classId: 'WILDSTALKER',
    nameEn: 'Wildstalker',
    nameZh: '荒野游侠',
    roleEn: 'Ranger · Marksmanship / Beast',
    roleZh: '游侠 · 射击 / 兽王',
    glbUrl: '/assets/models/hero_wildstalker.glb',
    primaryColor: '#2c5e3b',
    accentColor: '#92400e',
    trimColor: '#d97706',
    rimColor: '#4ade80',
    armorStyle: 'MAIL',
    defaultMainHand: 'RECURVE_BOW',
    defaultOffHand: null,
    sockets: ['RightHand_Socket', 'LeftHand_Socket', 'Back_Socket', 'Head_Socket'],
    animations: ['Idle', 'Walk', 'Attack', 'Cast', 'MountedGallop'],
  },
};

export const WEAPON_MANIFEST: Record<WeaponKind, WeaponAssetSpec> = {
  GREATSWORD: {
    id: 'GREATSWORD',
    nameEn: 'Dawnbreaker Runesword',
    nameZh: '破晓符文巨剑',
    slot: 'MAIN_HAND',
    glbUrl: '/assets/models/weapon_dawnbreaker.glb',
    rarity: 'EPIC',
    primaryColor: '#dbeafe',
    accentColor: '#d4a644',
    bladeLength: 1.45,
    defaultEnchant: 'CRUSADER',
  },
  WARHAMMER: {
    id: 'WARHAMMER',
    nameEn: 'Sunspire Warhammer',
    nameZh: '旭日圣锤',
    slot: 'MAIN_HAND',
    glbUrl: '/assets/models/weapon_dawnbreaker.glb',
    rarity: 'RARE',
    primaryColor: '#cbd5e1',
    accentColor: '#f59e0b',
    bladeLength: 1.25,
    defaultEnchant: 'CRUSADER',
  },
  TOWER_SHIELD: {
    id: 'TOWER_SHIELD',
    nameEn: 'Aegis of Stormguard',
    nameZh: '风暴守卫塔盾',
    slot: 'OFF_HAND',
    glbUrl: '/assets/models/weapon_aegis_shield.glb',
    rarity: 'EPIC',
    primaryColor: '#1e3a8a',
    accentColor: '#eab308',
    bladeLength: 0.9,
    defaultEnchant: 'NONE',
  },
  STAFF: {
    id: 'STAFF',
    nameEn: 'Spire of the Archmage',
    nameZh: '大法师尖塔法杖',
    slot: 'MAIN_HAND',
    glbUrl: '/assets/models/weapon_dawnbreaker.glb',
    rarity: 'EPIC',
    primaryColor: '#7c3aed',
    accentColor: '#38bdf8',
    bladeLength: 1.7,
    defaultEnchant: 'MONGOOSE',
  },
  DAGGER: {
    id: 'DAGGER',
    nameEn: 'Shadowfang Stiletto',
    nameZh: '暗影之牙短刃',
    slot: 'BOTH',
    glbUrl: '/assets/models/weapon_dawnbreaker.glb',
    rarity: 'RARE',
    primaryColor: '#475569',
    accentColor: '#a855f7',
    bladeLength: 0.78,
    defaultEnchant: 'LIFESTEALING',
  },
  RECURVE_BOW: {
    id: 'RECURVE_BOW',
    nameEn: 'Windrunner Longbow',
    nameZh: '风行者反曲长弓',
    slot: 'MAIN_HAND',
    glbUrl: '/assets/models/weapon_dawnbreaker.glb',
    rarity: 'EPIC',
    primaryColor: '#92400e',
    accentColor: '#4ade80',
    bladeLength: 1.35,
    defaultEnchant: 'NONE',
  },
  LEGENDARY_THUNDERBLADE: {
    id: 'LEGENDARY_THUNDERBLADE',
    nameEn: 'Stormseeker, Windlord Blade',
    nameZh: '逐风者·风暴领主圣剑',
    slot: 'MAIN_HAND',
    glbUrl: '/assets/models/weapon_dawnbreaker.glb',
    rarity: 'LEGENDARY',
    primaryColor: '#bae6fd',
    accentColor: '#ff8000',
    bladeLength: 1.82,
    defaultEnchant: 'MONGOOSE',
  },
  LEGENDARY_SULFURON_HAMMER: {
    id: 'LEGENDARY_SULFURON_HAMMER',
    nameEn: 'Sulfuron, Obsidian Flame',
    nameZh: '萨弗隆·黑曜炎魔之手',
    slot: 'MAIN_HAND',
    glbUrl: '/assets/models/weapon_dawnbreaker.glb',
    rarity: 'LEGENDARY',
    primaryColor: '#3f2e2b',
    accentColor: '#f97316',
    bladeLength: 1.72,
    defaultEnchant: 'FIERY',
  },
};

export const MOUNT_MANIFEST: Record<Exclude<MountId, 'NONE'>, MountAssetSpec> = {
  CHESTNUT_WARHORSE: {
    id: 'CHESTNUT_WARHORSE',
    nameEn: 'Chestnut Shire Steed (+60%)',
    nameZh: '栗色战马（移速 +60%）',
    glbUrl: '/assets/models/mount_warhorse.glb',
    speedBonusPct: 60,
    bodyColor: '#6f3e20',
    bardingColor: '#1e3a8a',
    accentColor: '#d4a644',
    flying: false,
  },
  PALADIN_CHARGER: {
    id: 'PALADIN_CHARGER',
    nameEn: 'Dawnshire Armored Charger (+100%)',
    nameZh: '黎明重甲圣骑马（移速 +100%）',
    glbUrl: '/assets/models/mount_warhorse.glb',
    speedBonusPct: 100,
    bodyColor: '#e2e8f0',
    bardingColor: '#b8860b',
    accentColor: '#38bdf8',
    flying: false,
  },
  OBSIDIAN_DRAKE: {
    id: 'OBSIDIAN_DRAKE',
    nameEn: 'Obsidian Sanctum Drake (+100%)',
    nameZh: '黑曜石圣殿巨龙（移速 +100%）',
    glbUrl: '/assets/models/boss_obsidian_drake.glb',
    speedBonusPct: 100,
    bodyColor: '#1f1b29',
    bardingColor: '#7c2d12',
    accentColor: '#f97316',
    flying: true,
  },
};

export const DUNGEON_TILE_MANIFEST: readonly DungeonTileAssetSpec[] = [
  {
    id: 'tile_dungeon_stone',
    nameEn: 'Ironcove Cobble Floor',
    nameZh: '铁湾石砖地坪',
    glbUrl: '/assets/models/tile_dungeon_stone.glb',
    footprintMeters: [4, 4],
  },
];

// Reusable 512x512 fallback SVG path library (matches scripts/fetch-real-assets.mjs)
const P = {
  shield_sun:
    'M256 38 L428 106 L402 310 C388 394 328 450 256 476 C184 450 124 394 110 310 L84 106 Z M256 126 L284 214 L368 214 L300 264 L326 350 L256 298 L186 350 L212 264 L144 214 L228 214 Z',
  crossed_swords:
    'M96 76 L146 66 L268 228 L390 66 L440 76 L310 262 L416 396 L384 426 L268 308 L152 426 L120 396 L226 262 Z',
  holy_chalice:
    'M256 48 L286 140 L382 140 L304 196 L334 286 L256 230 L178 286 L208 196 L130 140 L226 140 Z M228 286 L284 286 L284 398 L354 434 L354 464 L158 464 L158 434 L228 398 Z',
  arcane_staff:
    'M352 54 L416 118 L342 192 L292 142 Z M282 152 L322 192 L124 448 L84 408 Z',
  twin_daggers:
    'M138 66 L216 256 L176 286 L120 144 Z M158 296 L228 264 L244 294 L194 316 L228 410 L192 424 L158 332 L126 346 L112 316 Z M374 66 L392 144 L336 286 L296 256 Z M354 296 L400 316 L386 346 L354 332 L320 424 L284 410 L318 316 L268 294 L284 264 Z',
  recurve_bow:
    'M156 58 C312 106 364 190 364 256 C364 322 312 406 156 454 L138 416 C268 372 312 308 312 256 C312 204 268 140 138 96 Z M84 242 L416 242 L374 204 L448 256 L374 308 L416 270 L84 270 Z',
  warhammer:
    'M134 78 L378 78 L412 128 L412 206 L378 242 L134 242 L100 206 L100 128 Z M228 242 L284 242 L292 456 L220 456 Z',
  holy_nova:
    'M256 34 L294 176 L438 146 L332 248 L452 332 L308 320 L256 474 L204 320 L60 332 L180 248 L74 146 L218 176 Z',
  winged_shield:
    'M256 84 L366 134 L348 292 C338 358 298 408 256 436 C214 408 174 358 164 292 L146 134 Z M42 118 C96 118 134 148 152 192 L124 236 C82 222 48 192 34 150 Z M470 118 C416 118 378 148 360 192 L388 236 C430 222 464 192 478 150 Z',
  tower_shield:
    'M108 58 L404 58 L404 296 C404 388 334 446 256 474 C178 446 108 388 108 296 Z M162 112 L162 292 C162 350 204 394 256 416 C308 394 350 350 350 292 L350 112 Z',
  cyclone_blade:
    'M256 54 C374 54 452 138 452 248 C452 336 392 406 312 426 L336 356 C378 338 402 296 402 248 C402 168 338 108 256 108 Z M256 458 C138 458 60 374 60 264 C60 176 120 106 200 86 L176 156 C134 174 110 216 110 264 C110 344 174 404 256 404 Z',
  war_horn:
    'M84 316 C126 306 168 274 206 218 C258 142 320 96 412 72 L442 224 C346 238 286 274 234 334 C194 380 144 406 84 414 Z',
  emerald_cross:
    'M204 64 L308 64 L308 204 L448 204 L448 308 L308 308 L308 448 L204 448 L204 308 L64 308 L64 204 L204 204 Z',
  tri_beam:
    'M256 54 L296 454 L216 454 Z M104 96 L186 436 L124 446 Z M408 96 L388 446 L326 436 Z',
  void_crown:
    'M72 362 L114 148 L196 246 L256 88 L316 246 L398 148 L440 362 Z M92 392 L420 392 L404 448 L108 448 Z',
  frost_lance:
    'M428 62 L322 252 L366 286 L256 346 L220 392 L124 452 L176 346 L220 310 L264 198 L304 234 Z',
  meteor_orb:
    'M286 64 C374 88 434 166 434 256 C434 358 352 440 250 440 C150 440 72 362 72 262 C72 192 114 128 178 96 C154 144 164 188 198 206 C192 146 228 96 286 64 Z',
  chrono_glass:
    'M124 62 L388 62 L388 104 L344 104 C338 174 302 222 276 256 C302 290 338 338 344 408 L388 408 L388 450 L124 450 L124 408 L168 408 C174 338 210 290 236 256 C210 222 174 174 168 104 L124 104 Z',
  crimson_fang:
    'M396 58 L286 304 L216 274 L124 454 L158 242 L226 266 L312 68 Z',
  shadow_step:
    'M256 58 C326 58 378 118 378 192 L416 436 L320 392 L256 444 L192 392 L96 436 L134 192 C134 118 186 58 256 58 Z',
  parry_blades:
    'M84 106 L136 74 L424 388 L374 422 Z M428 106 L376 74 L88 388 L138 422 Z',
  hawk_arrow:
    'M432 80 L306 112 L334 142 L152 324 L94 316 L66 364 L132 380 L148 446 L196 418 L188 360 L370 178 L400 206 Z',
  arrow_rain:
    'M174 62 L92 222 L134 222 L76 340 L188 214 L144 214 Z M302 82 L220 242 L262 242 L204 360 L316 234 L272 234 Z M420 122 L338 282 L380 282 L322 400 L434 274 L390 274 Z',
  spirit_beast:
    'M116 112 L176 78 L212 132 L300 132 L336 78 L396 112 L428 242 L382 374 L256 446 L130 374 L84 242 Z',
  storm_blade:
    'M388 46 L444 96 L284 278 L324 316 L296 346 L256 312 L134 446 L94 410 L218 276 L180 240 L208 210 L246 244 Z M136 96 L224 146 L176 178 L244 224 L134 186 L182 152 Z',
  runed_sword:
    'M256 42 L298 106 L284 328 L368 328 L368 366 L282 366 L282 448 L230 448 L230 366 L144 366 L144 328 L228 328 L214 106 Z',
  winged_helm:
    'M156 144 C156 88 202 58 256 58 C310 58 356 88 356 144 L366 364 L288 446 L288 286 L224 286 L224 446 L146 364 Z M54 106 L144 156 L138 242 L68 206 Z M458 106 L368 156 L374 242 L444 206 Z',
  plate_cuirass:
    'M126 74 L196 74 L256 134 L316 74 L386 74 L436 164 L384 222 L374 434 L256 466 L138 434 L128 222 L76 164 Z',
  gauntlet:
    'M158 76 L202 76 L202 222 L222 222 L222 58 L266 58 L266 222 L286 222 L286 76 L330 76 L330 232 L352 232 L352 134 L394 134 L394 316 L348 446 L164 446 L118 316 L118 176 L158 176 Z',
  dragon_trinket:
    'M256 76 C366 76 446 162 466 256 C446 350 366 436 256 436 C146 436 66 350 46 256 C66 162 146 76 256 76 Z',
  obsidian_drake:
    'M74 176 L184 114 L256 186 L328 114 L438 176 L412 316 L334 268 L292 436 L256 382 L220 436 L178 268 L100 316 Z',
  rune_sol:
    'M256 54 L404 148 L368 424 L144 424 L108 148 Z M256 126 L316 256 L256 364 L196 256 Z',
  rune_vex:
    'M256 54 L404 148 L368 424 L144 424 L108 148 Z M184 166 L256 346 L328 166 L290 166 L256 266 L222 166 Z',
  rune_thul:
    'M256 54 L404 148 L368 424 L144 424 L108 148 Z M176 166 L336 166 L336 208 L278 208 L278 364 L234 364 L234 208 L176 208 Z',
  chain_bolt:
    'M294 46 L118 274 L236 274 L182 466 L396 226 L272 226 Z',
  execute_axe:
    'M226 56 L286 56 L286 456 L226 456 Z M94 96 C156 126 196 136 226 136 L226 264 C186 264 142 286 94 316 C70 246 70 166 94 96 Z M418 96 C442 166 442 246 418 316 C370 286 326 264 286 264 L286 136 C316 136 356 126 418 96 Z',
  spell_shatter:
    'M256 46 L306 166 L436 146 L346 246 L446 356 L306 336 L256 466 L206 336 L66 356 L166 246 L76 146 L206 166 Z',
  vortex_pull:
    'M256 62 C366 62 450 146 450 256 C450 342 396 414 318 440 L298 386 C356 366 394 316 394 256 C394 176 332 118 256 118 C196 118 148 164 148 224 C148 272 186 308 232 308 C264 308 292 282 292 248 L246 248 L246 156 C302 156 344 196 344 250 C344 314 294 362 230 362 C152 362 94 302 94 224 C94 132 166 62 256 62 Z',
  blood_drop:
    'M256 54 C256 54 404 222 404 326 C404 408 338 466 256 466 C174 466 108 408 108 326 C108 222 256 54 256 54 Z',
  twin_echo:
    'M84 96 L284 96 L284 326 L84 326 Z M228 186 L428 186 L428 416 L228 416 Z',
  threat_roar:
    'M256 66 C356 66 436 146 436 246 C436 306 406 360 360 392 L382 456 L296 426 L256 446 L216 426 L130 456 L152 392 C106 360 76 306 76 246 C76 146 156 66 256 66 Z',
  dragon_breath:
    'M74 256 L196 144 L176 214 L326 96 L286 216 L448 166 L346 286 L448 356 L276 336 L316 426 L176 316 L196 386 Z',
  sunder_shield:
    'M104 68 L234 68 L214 214 L256 264 L224 454 C156 420 104 360 104 286 Z M278 68 L408 68 L408 286 C408 360 356 420 288 454 L318 256 L276 206 Z',
  cathedral_skull:
    'M256 58 C354 58 424 128 424 224 C424 282 394 332 352 362 L352 436 L160 436 L160 362 C118 332 88 282 88 224 C88 128 158 58 256 58 Z',
  volcano_nova:
    'M256 56 L306 146 L266 146 L326 216 L186 216 L246 146 L206 146 Z M176 236 L336 236 L448 446 L64 446 Z',
  gold_coins:
    'M256 84 C346 84 418 116 418 156 C418 196 346 228 256 228 C166 228 94 196 94 156 C94 116 166 84 256 84 Z M94 206 C94 246 166 278 256 278 C346 278 418 246 418 206 L418 266 C418 306 346 338 256 338 C166 338 94 306 94 266 Z',
  mythic_key:
    'M186 86 C254 86 308 140 308 208 C308 258 278 302 234 320 L234 456 L176 456 L176 414 L132 414 L132 370 L176 370 L176 320 C114 306 66 262 66 208 C66 140 118 86 186 86 Z',
} as const;

export const ICON_MANIFEST: readonly IconAssetSpec[] = [
  // === 6 CLASSES ===
  { id: 'class_dawnbringer', category: 'CLASS', labelEn: 'Dawnbringer', labelZh: '破晓圣骑', sublabelEn: 'Paladin', sublabelZh: '圣骑士', svgUrl: '/assets/icons/svg/class_dawnbringer.svg', school: 'HOLY', rarity: 'EPIC', fallbackPath: P.shield_sun },
  { id: 'class_vanguard', category: 'CLASS', labelEn: 'Vanguard', labelZh: '铁壁战神', sublabelEn: 'Warrior', sublabelZh: '战士', svgUrl: '/assets/icons/svg/class_vanguard.svg', school: 'PHYSICAL', rarity: 'EPIC', fallbackPath: P.crossed_swords },
  { id: 'class_cleric', category: 'CLASS', labelEn: 'Cleric', labelZh: '圣辉牧师', sublabelEn: 'Priest', sublabelZh: '牧师', svgUrl: '/assets/icons/svg/class_cleric.svg', school: 'HOLY', rarity: 'RARE', fallbackPath: P.holy_chalice },
  { id: 'class_arcanist', category: 'CLASS', labelEn: 'Arcanist', labelZh: '秘法奥师', sublabelEn: 'Mage', sublabelZh: '法师', svgUrl: '/assets/icons/svg/class_arcanist.svg', school: 'ARCANE', rarity: 'EPIC', fallbackPath: P.arcane_staff },
  { id: 'class_shadowblade', category: 'CLASS', labelEn: 'Shadowblade', labelZh: '暗影潜行者', sublabelEn: 'Rogue', sublabelZh: '潜行者', svgUrl: '/assets/icons/svg/class_shadowblade.svg', school: 'SHADOW', rarity: 'RARE', fallbackPath: P.twin_daggers },
  { id: 'class_wildstalker', category: 'CLASS', labelEn: 'Wildstalker', labelZh: '荒野游侠', sublabelEn: 'Ranger', sublabelZh: '游侠', svgUrl: '/assets/icons/svg/class_wildstalker.svg', school: 'NATURE', rarity: 'RARE', fallbackPath: P.recurve_bow },

  // === 18 CORE CLASS SKILLS ===
  { id: 'skill_crusader_strike', category: 'SKILL', labelEn: 'Crusader Strike', labelZh: '十字军打击', sublabelEn: 'Paladin', sublabelZh: '圣骑士', svgUrl: '/assets/icons/svg/skill_crusader_strike.svg', school: 'HOLY', rarity: 'RARE', fallbackPath: P.warhammer },
  { id: 'skill_consecration', category: 'SKILL', labelEn: 'Consecration', labelZh: '奉献', sublabelEn: 'Paladin AoE', sublabelZh: '圣骑范围', svgUrl: '/assets/icons/svg/skill_consecration.svg', school: 'HOLY', rarity: 'EPIC', fallbackPath: P.holy_nova },
  { id: 'skill_divine_aegis', category: 'SKILL', labelEn: 'Divine Aegis', labelZh: '圣盾守护', sublabelEn: 'Defensive CD', sublabelZh: '减伤大招', svgUrl: '/assets/icons/svg/skill_divine_aegis.svg', school: 'HOLY', rarity: 'EPIC', fallbackPath: P.winged_shield },
  { id: 'skill_shield_slam', category: 'SKILL', labelEn: 'Shield Slam', labelZh: '盾牌猛击', sublabelEn: 'Warrior Threat', sublabelZh: '高仇恨打击', svgUrl: '/assets/icons/svg/skill_shield_slam.svg', school: 'PHYSICAL', rarity: 'RARE', fallbackPath: P.tower_shield },
  { id: 'skill_whirlwind', category: 'SKILL', labelEn: 'Whirlwind', labelZh: '旋风斩', sublabelEn: 'Warrior Cleave', sublabelZh: '顺劈爆发', svgUrl: '/assets/icons/svg/skill_whirlwind.svg', school: 'PHYSICAL', rarity: 'UNCOMMON', fallbackPath: P.cyclone_blade },
  { id: 'skill_rallying_cry', category: 'SKILL', labelEn: 'Rallying Warcry', labelZh: '集结呐喊', sublabelEn: 'Raid +20% HP', sublabelZh: '团血大招', svgUrl: '/assets/icons/svg/skill_rallying_cry.svg', school: 'FIRE', rarity: 'EPIC', fallbackPath: P.war_horn },
  { id: 'skill_flash_heal', category: 'SKILL', labelEn: 'Flash Heal', labelZh: '快速治疗', sublabelEn: 'Cleric', sublabelZh: '牧师', svgUrl: '/assets/icons/svg/skill_flash_heal.svg', school: 'NATURE', rarity: 'UNCOMMON', fallbackPath: P.emerald_cross },
  { id: 'skill_penance', category: 'SKILL', labelEn: 'Penance', labelZh: '苦修', sublabelEn: 'Tri-Bolt', sublabelZh: '三连圣光', svgUrl: '/assets/icons/svg/skill_penance.svg', school: 'HOLY', rarity: 'EPIC', fallbackPath: P.tri_beam },
  { id: 'skill_void_meta', category: 'SKILL', labelEn: 'Void Metamorphosis', labelZh: '虚空变身', sublabelEn: 'Role-Bend Tank', sublabelZh: '暗牧坦形态', svgUrl: '/assets/icons/svg/skill_void_meta.svg', school: 'SHADOW', rarity: 'LEGENDARY', fallbackPath: P.void_crown },
  { id: 'skill_frostbolt', category: 'SKILL', labelEn: 'Frostbolt', labelZh: '寒冰箭', sublabelEn: 'Arcanist', sublabelZh: '法师', svgUrl: '/assets/icons/svg/skill_frostbolt.svg', school: 'FROST', rarity: 'RARE', fallbackPath: P.frost_lance },
  { id: 'skill_pyroblast', category: 'SKILL', labelEn: 'Pyroblast', labelZh: '炎爆术', sublabelEn: 'Hot Streak', sublabelZh: '瞬发炙热', svgUrl: '/assets/icons/svg/skill_pyroblast.svg', school: 'FIRE', rarity: 'EPIC', fallbackPath: P.meteor_orb },
  { id: 'skill_chrono_heal', category: 'SKILL', labelEn: 'Chronostatic Mend', labelZh: '时空倒流', sublabelEn: 'Arcane Healer', sublabelZh: '奥法治疗', svgUrl: '/assets/icons/svg/skill_chrono_heal.svg', school: 'ARCANE', rarity: 'LEGENDARY', fallbackPath: P.chrono_glass },
  { id: 'skill_sinister_strike', category: 'SKILL', labelEn: 'Sinister Strike', labelZh: '影袭', sublabelEn: 'Combo Builder', sublabelZh: '连击点数', svgUrl: '/assets/icons/svg/skill_sinister_strike.svg', school: 'PHYSICAL', rarity: 'COMMON', fallbackPath: P.crimson_fang },
  { id: 'skill_shadowstep', category: 'SKILL', labelEn: 'Shadowstep', labelZh: '暗影步', sublabelEn: 'Teleport Kick', sublabelZh: '背刺打断', svgUrl: '/assets/icons/svg/skill_shadowstep.svg', school: 'SHADOW', rarity: 'EPIC', fallbackPath: P.shadow_step },
  { id: 'skill_blade_dance', category: 'SKILL', labelEn: 'Blade Dance', labelZh: '剑刃乱舞', sublabelEn: 'Parry Tank', sublabelZh: '招架坦克', svgUrl: '/assets/icons/svg/skill_blade_dance.svg', school: 'PHYSICAL', rarity: 'EPIC', fallbackPath: P.parry_blades },
  { id: 'skill_aimed_shot', category: 'SKILL', labelEn: 'Aimed Shot', labelZh: '瞄准射击', sublabelEn: 'Wildstalker', sublabelZh: '游侠', svgUrl: '/assets/icons/svg/skill_aimed_shot.svg', school: 'NATURE', rarity: 'RARE', fallbackPath: P.hawk_arrow },
  { id: 'skill_volley', category: 'SKILL', labelEn: 'Starfall Volley', labelZh: '乱射箭雨', sublabelEn: 'Ranged AoE', sublabelZh: '范围箭雨', svgUrl: '/assets/icons/svg/skill_volley.svg', school: 'NATURE', rarity: 'RARE', fallbackPath: P.arrow_rain },
  { id: 'skill_alpha_bear', category: 'SKILL', labelEn: 'Alpha Bear Tank', labelZh: '巨熊兽王守护', sublabelEn: 'Off-Tank Pet', sublabelZh: '副坦战宠', svgUrl: '/assets/icons/svg/skill_alpha_bear.svg', school: 'NATURE', rarity: 'EPIC', fallbackPath: P.spirit_beast },

  // === 12 WEAPONS, ARMOR & MOUNTS ===
  { id: 'gear_thunderblade', category: 'GEAR', labelEn: 'Thunderblade', labelZh: '逐风者雷霆之剑', sublabelEn: 'Legendary 1H', sublabelZh: '橙色传奇单手剑', svgUrl: '/assets/icons/svg/gear_thunderblade.svg', school: 'FROST', rarity: 'LEGENDARY', fallbackPath: P.storm_blade, defaultEnchant: 'MONGOOSE' },
  { id: 'gear_dawnbreaker_rw', category: 'GEAR', labelEn: 'Dawnbreaker (RW)', labelZh: '破晓符文之语', sublabelEn: 'SOL+VEX+THUL', sublabelZh: '三孔符文之语', svgUrl: '/assets/icons/svg/gear_dawnbreaker_rw.svg', school: 'HOLY', rarity: 'LEGENDARY', fallbackPath: P.runed_sword, defaultEnchant: 'CRUSADER' },
  { id: 'gear_warhammer', category: 'GEAR', labelEn: 'Sunspire Maul', labelZh: '旭日圣锤', sublabelEn: 'MainHand', sublabelZh: '主手战锤', svgUrl: '/assets/icons/svg/gear_warhammer.svg', school: 'HOLY', rarity: 'RARE', fallbackPath: P.warhammer },
  { id: 'gear_tower_shield', category: 'GEAR', labelEn: 'Stormguard Aegis', labelZh: '风暴守卫壁垒', sublabelEn: 'OffHand Shield', sublabelZh: '副手塔盾', svgUrl: '/assets/icons/svg/gear_tower_shield.svg', school: 'PHYSICAL', rarity: 'EPIC', fallbackPath: P.tower_shield },
  { id: 'gear_archmage_staff', category: 'GEAR', labelEn: 'Archmage Spire', labelZh: '大法师尖塔', sublabelEn: '2H Staff', sublabelZh: '双手魔杖', svgUrl: '/assets/icons/svg/gear_archmage_staff.svg', school: 'ARCANE', rarity: 'EPIC', fallbackPath: P.arcane_staff },
  { id: 'gear_shadow_dagger', category: 'GEAR', labelEn: 'Shadowfang', labelZh: '暗影之牙', sublabelEn: 'Dagger', sublabelZh: '匕首', svgUrl: '/assets/icons/svg/gear_shadow_dagger.svg', school: 'SHADOW', rarity: 'RARE', fallbackPath: P.twin_daggers, defaultEnchant: 'LIFESTEALING' },
  { id: 'gear_windrunner_bow', category: 'GEAR', labelEn: 'Windrunner Bow', labelZh: '风行者长弓', sublabelEn: 'Ranged', sublabelZh: '远程长弓', svgUrl: '/assets/icons/svg/gear_windrunner_bow.svg', school: 'NATURE', rarity: 'EPIC', fallbackPath: P.recurve_bow },
  { id: 'gear_tier_helm', category: 'GEAR', labelEn: 'T1 Lawbringer Helm', labelZh: 'T1 秩序头盔', sublabelEn: '4-Piece Set', sublabelZh: '四件套装', svgUrl: '/assets/icons/svg/gear_tier_helm.svg', school: 'HOLY', rarity: 'EPIC', fallbackPath: P.winged_helm },
  { id: 'gear_tier_chest', category: 'GEAR', labelEn: 'T1 Might Cuirass', labelZh: 'T1 力量胸甲', sublabelEn: '4-Piece Set', sublabelZh: '四件套装', svgUrl: '/assets/icons/svg/gear_tier_chest.svg', school: 'PHYSICAL', rarity: 'EPIC', fallbackPath: P.plate_cuirass },
  { id: 'gear_tier_hands', category: 'GEAR', labelEn: 'Engraved Gauntlets', labelZh: '铭文护手', sublabelEn: 'Glove Slot', sublabelZh: '手套槽位', svgUrl: '/assets/icons/svg/gear_tier_hands.svg', school: 'FIRE', rarity: 'RARE', fallbackPath: P.gauntlet },
  { id: 'gear_trinket_eye', category: 'GEAR', labelEn: 'Eye of Nyxaria', labelZh: '尼克萨莉亚之眼', sublabelEn: 'Raid Trinket', sublabelZh: '团本饰品', svgUrl: '/assets/icons/svg/gear_trinket_eye.svg', school: 'FIRE', rarity: 'LEGENDARY', fallbackPath: P.dragon_trinket },
  { id: 'gear_mount_drake', category: 'GEAR', labelEn: 'Obsidian Drake', labelZh: '黑曜石巨龙缰绳', sublabelEn: '+100% Mount', sublabelZh: '百速坐骑', svgUrl: '/assets/icons/svg/gear_mount_drake.svg', school: 'SHADOW', rarity: 'LEGENDARY', fallbackPath: P.obsidian_drake },

  // === 10 FORGE RUNES & DIABLO RUNEWORD STONES ===
  { id: 'rune_sol', category: 'RUNE', labelEn: 'SOL Rune', labelZh: '索尔符文', sublabelEn: 'Runeword Stone', sublabelZh: '符文之语石', svgUrl: '/assets/icons/svg/rune_sol.svg', school: 'HOLY', rarity: 'RARE', fallbackPath: P.rune_sol },
  { id: 'rune_vex', category: 'RUNE', labelEn: 'VEX Rune', labelZh: '伐克斯符文', sublabelEn: 'High Rune', sublabelZh: '高阶符文', svgUrl: '/assets/icons/svg/rune_vex.svg', school: 'FIRE', rarity: 'EPIC', fallbackPath: P.rune_vex },
  { id: 'rune_thul', category: 'RUNE', labelEn: 'THUL Rune', labelZh: '书尔符文', sublabelEn: 'Frost Rune', sublabelZh: '冰霜符文', svgUrl: '/assets/icons/svg/rune_thul.svg', school: 'FROST', rarity: 'UNCOMMON', fallbackPath: P.rune_thul },
  { id: 'rune_chain_fork', category: 'RUNE', labelEn: 'Chain Fork +2', labelZh: '闪电连锁 +2', sublabelEn: 'Skill Forge', sublabelZh: '技能锻造', svgUrl: '/assets/icons/svg/rune_chain_fork.svg', school: 'FROST', rarity: 'EPIC', fallbackPath: P.chain_bolt },
  { id: 'rune_execute', category: 'RUNE', labelEn: 'Execute <25%', labelZh: '斩杀 <25%', sublabelEn: 'Skill Forge', sublabelZh: '技能锻造', svgUrl: '/assets/icons/svg/rune_execute.svg', school: 'PHYSICAL', rarity: 'EPIC', fallbackPath: P.execute_axe },
  { id: 'rune_interrupt', category: 'RUNE', labelEn: 'Off-GCD Kick', labelZh: '无共CD打断', sublabelEn: 'Skill Forge', sublabelZh: '技能锻造', svgUrl: '/assets/icons/svg/rune_interrupt.svg', school: 'ARCANE', rarity: 'RARE', fallbackPath: P.spell_shatter },
  { id: 'rune_gravity_pull', category: 'RUNE', labelEn: 'Gravity Pull-In', labelZh: '引力聚怪', sublabelEn: 'Skill Forge', sublabelZh: '技能锻造', svgUrl: '/assets/icons/svg/rune_gravity_pull.svg', school: 'SHADOW', rarity: 'EPIC', fallbackPath: P.vortex_pull },
  { id: 'rune_crimson_leech', category: 'RUNE', labelEn: 'Crimson Leech', labelZh: '绯红吸血', sublabelEn: 'Skill Forge', sublabelZh: '技能锻造', svgUrl: '/assets/icons/svg/rune_crimson_leech.svg', school: 'SHADOW', rarity: 'RARE', fallbackPath: P.blood_drop },
  { id: 'rune_echo_twin', category: 'RUNE', labelEn: 'Echo Twin-Cast', labelZh: '双生回响', sublabelEn: '35% Double', sublabelZh: '35%连发', svgUrl: '/assets/icons/svg/rune_echo_twin.svg', school: 'ARCANE', rarity: 'LEGENDARY', fallbackPath: P.twin_echo },
  { id: 'rune_overload_threat', category: 'RUNE', labelEn: 'Overload +300%', labelZh: '过载仇恨', sublabelEn: 'Tank Forge', sublabelZh: '坦克铭文', svgUrl: '/assets/icons/svg/rune_overload_threat.svg', school: 'FIRE', rarity: 'RARE', fallbackPath: P.threat_roar },

  // === 8 BOSS MECHANICS, ENGRAVINGS & META ===
  { id: 'boss_deep_breath', category: 'BOSS_MECHANIC', labelEn: 'Deep Breath', labelZh: '深呼吸吐息', sublabelEn: 'DBM Alert', sublabelZh: '团本预警', svgUrl: '/assets/icons/svg/boss_deep_breath.svg', school: 'FIRE', rarity: 'LEGENDARY', fallbackPath: P.dragon_breath },
  { id: 'boss_tank_swap', category: 'BOSS_MECHANIC', labelEn: 'Searing Brand', labelZh: '灼热烙印换坦', sublabelEn: 'Tank Swap x3', sublabelZh: '3层换坦', svgUrl: '/assets/icons/svg/boss_tank_swap.svg', school: 'FIRE', rarity: 'EPIC', fallbackPath: P.sunder_shield },
  { id: 'boss_mass_res', category: 'BOSS_MECHANIC', labelEn: 'Mass Resurrection', labelZh: '群体复活', sublabelEn: 'Interrupt!', sublabelZh: '必须打断', svgUrl: '/assets/icons/svg/boss_mass_res.svg', school: 'HOLY', rarity: 'EPIC', fallbackPath: P.cathedral_skull },
  { id: 'boss_cataclysm', category: 'BOSS_MECHANIC', labelEn: 'Cataclysm Roar', labelZh: '大灾变怒吼', sublabelEn: 'MRT Raid CD', sublabelZh: '团减时间轴', svgUrl: '/assets/icons/svg/boss_cataclysm.svg', school: 'FIRE', rarity: 'LEGENDARY', fallbackPath: P.volcano_nova },
  { id: 'engraving_chronomancer', category: 'ENGRAVING', labelEn: 'Chronostatic', labelZh: '时空稳态铭文', sublabelEn: 'Mage Healer', sublabelZh: '法师治疗', svgUrl: '/assets/icons/svg/engraving_chronomancer.svg', school: 'ARCANE', rarity: 'LEGENDARY', fallbackPath: P.chrono_glass },
  { id: 'engraving_flesh_wound', category: 'ENGRAVING', labelEn: 'Just a Flesh Wound', labelZh: '皮肉之伤铭文', sublabelEn: 'Rogue Tank', sublabelZh: '盗贼坦克', svgUrl: '/assets/icons/svg/engraving_flesh_wound.svg', school: 'PHYSICAL', rarity: 'EPIC', fallbackPath: P.parry_blades },
  { id: 'misc_auction_gold', category: 'ENGRAVING', labelEn: 'Auction Ledger', labelZh: '拍卖行金库', sublabelEn: '12 AI Guilds', sublabelZh: '动态经济', svgUrl: '/assets/icons/svg/misc_auction_gold.svg', school: 'HOLY', rarity: 'UNCOMMON', fallbackPath: P.gold_coins },
  { id: 'misc_mythic_keystone', category: 'ENGRAVING', labelEn: 'Mythic+ Keystone', labelZh: '史诗大秘境钥石', sublabelEn: '+1 to +25', sublabelZh: '大秘境冲层', svgUrl: '/assets/icons/svg/misc_mythic_keystone.svg', school: 'ARCANE', rarity: 'EPIC', fallbackPath: P.mythic_key },
];

export const ICON_BY_ID: Record<string, IconAssetSpec> = Object.fromEntries(
  ICON_MANIFEST.map((spec) => [spec.id, spec]),
);
