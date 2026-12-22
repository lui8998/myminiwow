import type {
  AutoSalvageThreshold,
  ClassId,
  EquipSlot,
  GambitCondition,
  GambitTargetSelector,
  GatheringSpecialty,
  GeneratedItem,
  GuildPerkId,
  PrimaryStats,
  Rarity,
  ResourceType,
  Role,
} from '../sim/types';

export type Locale = 'en' | 'zh';

const LOCALE_STORAGE_KEY = 'sunspire_chronicles_locale';

export function loadSavedLocale(): Locale {
  if (typeof window === 'undefined') return 'zh';
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'zh';
}

export function saveLocale(lang: Locale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

export const UI_TEXT: Record<Locale, Record<string, string>> = {
  en: {
    brandShort: 'Sunspire',
    titleLine1: 'SUNSPIRE',
    titleLine2: 'CHRONICLES',
    titleTagline:
      'Embark on a complete 1–60 epic RPG journey across six realms. Master Holy Trinity threat, interrupts, gambit macros, blacksmithing, alchemy, and raid bosses.',
    enterRealm: 'Enter the Realm',
    continueParty: 'Continue Journey (Lv {lv})',
    titleControls:
      'Enter / Space Start · Scroll Zoom · Click Hero Inspect · W World Map · Q Quests · C Sanctuary · U Guild · B Bag · G Gambits · T Talents · Esc Pause',

    goldUnit: 'g',
    dustLabel: 'Dust',
    kills: 'Kills',
    challengeDungeon: 'Challenge Dungeon',
    challengeRaid: 'Enter Raid',
    autoFarm: 'Auto-Farm',
    pushBoss: 'Push Boss',
    retreatField: 'Retreat to Field',
    worldMap: 'World Map',
    quests: 'Quests',
    sanctuary: 'Sanctuary',
    guild: 'Guild',
    bag: 'Bag',
    gambits: 'Gambits',
    talents: 'Talents',
    log: 'Log',
    save: 'Save',
    fallen: 'FALLEN',
    dps: 'DPS',
    hps: 'HPS',
    threat: 'Threat',
    partyWiped: 'Party Wiped — Resurrecting in {sec}s',
    chapterProgress: 'Ch.{n}/12',
    questReady: 'Turn In!',
    claimReward: 'Claim Reward',
    completed: 'Completed',
    inProgress: 'In Progress',
    locked: 'Locked',
    active: 'Active',
    travelHere: 'Travel Here',
    enterInstance: 'Enter Instance',
    recommendedLv: 'Rec. Lv {lv}',
    clearedTimes: 'Cleared {n}x',
    unlockHint: 'Defeat {n} enemies in {zone} to unlock',
    raidTag: 'ENDGAME RAID',
    dungeonTag: '5-MAN DUNGEON',
    fieldZoneTag: 'FIELD REALM',

    // Bag & Armory
    armoryTitle: 'Armory & Adventurer Pack',
    gold: 'Gold',
    arcaneDust: 'Arcane Dust',
    avgIlvl: 'Avg iLvl',
    emptySlot: 'Empty Slot',
    empty: 'Empty',
    weaponDamage: 'Weapon Damage',
    equipBonus: 'Equip',
    enchantedWith: 'Enchant',
    salvageValue: 'Salvage',
    attributesOf: "{name}'s Attributes",
    attackPower: 'Attack Power',
    spellPower: 'Spell Power',
    critChance: 'Crit Chance',
    threatMult: 'Threat Mult',
    autoSalvageFilter: 'Auto-Salvage Filter:',
    salvageMatching: 'Salvage Matching',
    equipBest: 'Auto-Equip Best',
    equippedLabel: 'Equipped ({slot})',
    selectedBagItem: 'Selected Bag Item',
    equipOn: 'Equip on {name}',
    emptyPackHint:
      'Your pack is empty. Defeat enemies across the realms or claim campaign quests to acquire epic gear.',
    salvageOff: 'Off (Keep All)',
    salvagePoor: 'Poor (Gray)',
    salvageCommon: 'Common & Below',
    salvageUncommon: 'Uncommon & Below',
    salvageRare: 'Rare & Below',

    // Gambits
    gambitTitle: 'Tactical Gambit Macros',
    gambitSub:
      'Rules evaluate top-to-bottom every 100ms tick. Off-GCD Interrupts & Taunt fire immediately.',
    partyPresets: 'Party Presets:',
    addRuleFor: 'Add Priority Rule for {name}',
    targetLabel: 'Target',
    conditionLabel: 'Condition',
    enemyCountLabel: 'Enemy Count',
    thresholdLabel: 'Threshold',
    buffLabel: 'Buff',
    castSkillLabel: 'Cast Skill',
    addRuleTop: 'Add Rule at Top',
    noGambits: 'No Gambit rules configured. {name} will only perform basic auto-attacks.',
    ifWord: 'IF',
    castWord: '→ CAST',
    offGcd: 'Off-GCD',

    // Talents
    talentTitle: 'Talent Specializations',
    talentSub:
      'Heroes earn +1 Talent Point every level. Invest 2 points in a branch to unlock Tier 2, and 4 points for Capstone Tier 3.',
    availablePoints: 'Available Points:',
    resetBtn: 'Reset',
    ptsUnit: 'pts',
    requiresBranch: 'Requires {n} pts in {branch}',

    // World Map
    atlasTitle: 'World Atlas of Sunspire',
    atlasSub:
      'Chart your 1–60 expedition across six regions, three 5-man dungeons, and the Molten Sanctum Raid.',
    fieldRealmsHeader: 'Field Realms (Lv 1–60)',
    instancesHeader: 'Dungeons & Endgame Raid',
    currentLocation: 'Current Location',
    factionStanding: 'Faction',

    // Quests
    questJournalTitle: 'Chronicle Quest Journal',
    questJournalSub:
      'Follow the 12-chapter main campaign from Sunspire Woods to the Molten Sanctum for massive XP, gold, reputation, and guaranteed relics.',
    activeChapter: 'Active Chapter',
    questGiver: 'Quest Giver',
    rewards: 'Rewards',
    completedChapters: 'Completed Chapters',
    upcomingChapters: 'Upcoming Journey',
    allQuestsDone: 'All 12 Chapters Conquered! You are Champion of Sunspire.',

    // Sanctuary (Town Camp)
    sanctuaryTitle: 'Sunspire Sanctuary Camp',
    sanctuarySub:
      'Visit the Blacksmith Forge, Royal Alchemist, and Faction Quartermaster to empower your party between pulls.',
    tabForge: 'Blacksmith & Enchants',
    tabAlchemy: 'Alchemist & Inn',
    tabQuartermaster: 'Reputation Quartermaster',
    upgradeGear: 'Forge Upgrade',
    maxUpgrade: 'Max +5',
    weaponEnchantHeader: 'Weapon Enchanting (MainHand)',
    applyEnchant: 'Enchant',
    activeWorldBuffs: 'Active World Buffs & Flasks',
    noActiveBuffs: 'No active Sanctuary flasks. Brew elixirs below for a 10-minute party aura.',
    brewFlask: 'Brew & Drink',
    activeBuffBadge: 'Active ({min}m left)',
    quartermasterSub:
      'Earn Faction Reputation by slaying foes, completing quests, and clearing dungeons to unlock guaranteed Epic relics.',
    purchaseRelic: 'Claim Relic',
    ownedRelic: 'Claimed',
    requiresStanding: 'Requires {standing}',

    // Log, Save, Pause, Offline
    combatLogTitle: 'Combat Chronicle',
    filterAll: 'All',
    filterAlert: 'Alerts',
    filterLoot: 'Loot',
    filterCombat: 'Combat',
    filterSystem: 'System',
    noLogEntries: 'No log entries yet.',
    saveTitle: 'Chronicle Save & Transfer',
    saveSub: 'Auto-saves to IndexedDB every 5 seconds.',
    lastSavedAt: 'Last saved at {time}.',
    exportSave: 'Export Save String (Base64)',
    refresh: 'Refresh',
    copy: 'Copy',
    copied: 'Copied',
    importSave: 'Import Save String',
    importPlaceholder: 'Paste a Base64 save string here...',
    resetProgress: 'Reset Progress',
    eraseConfirm: 'Erase save?',
    confirmReset: 'Confirm Reset',
    cancel: 'Cancel',
    loadSave: 'Load Save String',
    pauseTitle: 'Battle Paused',
    pauseSub: 'Simulation suspended. Party progress is safely stored.',
    clearsLabel: 'Clears',
    resumeBattle: 'Resume Battle',
    returnTitle: 'Return to Title',
    offlineTitle: 'Welcome Back, Commander',
    offlineAway: 'Away for {dur}',
    offlineExact: 'Exact {n} ticks simulated',
    offlineBench: 'Benchmark {kpm} KPM · {rate}% survival',
    partyXp: 'Party XP',
    lootKept: 'Loot Kept ({n})',
    autoSalvagedCount: 'Auto-Salvaged: {n}',
    allSalvagedHint: 'All drops were converted by your Auto-Salvage filter into Gold and Arcane Dust.',
    claimSpoils: 'Claim Spoils & Resume',

    // 3D FCT Labels
    fctDodge: 'DODGE',
    fctInterrupted: 'INTERRUPTED!',
    fctTaunted: 'TAUNTED',
    fctLevelUp: 'LEVEL UP!',
    fctQuestComplete: 'QUEST READY!',

    // Toasts
    toastPreset: 'Tactical Gambit preset applied.',
    toastSalvaged: 'Auto-salvaged matching items.',
    toastSaveImported: 'Save imported successfully!',
    toastSaveInvalid: 'Invalid save string. Please paste a complete Base64 export.',
    toastReset: 'Progress reset to Sunspire Woods.',
    toastEquipBest: 'Equipped best gear upgrades!',
    toastNoBetterGear: 'Your heroes are already wearing the best available gear.',
    toastQuestClaimed: 'Quest completed! Rewards claimed.',
    toastUpgraded: 'Blacksmith reforged item successfully!',
    toastEnchanted: 'Weapon enchanted with arcane power!',
    toastFlaskActive: 'Party world buff activated!',
    toastRelicPurchased: 'Faction relic added to your pack!',
    toastNotEnoughRes: 'Not enough Gold or Arcane Dust.',

    // Guild Hall, Perks & Gathering Missions
    guildTitle: 'Guild Hall & Gathering Missions',
    guildSub:
      'Unlock passive global buffs for your entire party and dispatch auxiliary guild members on idle gathering expeditions.',
    guildLevel: 'Guild Lv {lv}',
    guildXpLabel: 'Guild XP',
    guildPerkPoints: 'Perk Points',
    guildDonateBtn: 'Donate {gold}g (+{xp} XP)',
    guildRenamePlaceholder: 'Enter guild name...',
    guildSaveName: 'Save',
    guildEditName: 'Rename',
    guildTabPerks: 'Guild Perks',
    guildTabMissions: 'Gathering Missions',
    guildTabRoster: 'Guild Roster',
    guildActiveBuffs: 'Active Global Guild Buffs',
    guildNoActiveBuffs: 'No passive perks unlocked yet. Spend your Perk Points below to empower the party!',
    guildPerkRank: 'Rank {cur}/{max}',
    guildPerkCurrent: 'Current',
    guildPerkNext: 'Next Rank',
    guildPerkUnlock: 'Unlock (1 Pt)',
    guildPerkUpgrade: 'Upgrade (1 Pt · {gold}g)',
    guildPerkMaxed: 'Max Rank',
    guildActiveExpeditions: 'Active Expeditions',
    guildNoActiveExpeditions:
      'No auxiliary members are currently deployed. Assign idle members to gathering missions below.',
    guildAvailableMissions: 'Gathering Missions Board',
    guildAssignMember: 'Assign Member',
    guildNoIdleMembers: 'All recruited members are on missions',
    guildSpecialtyMatch: 'Specialty Match +{pct}%',
    guildAutoRepeat: 'Auto-Repeat',
    guildDispatch: 'Dispatch',
    guildClaimSpoils: 'Claim Spoils',
    guildRecall: 'Recall',
    guildReadyToClaim: 'Ready to Claim!',
    guildReqLevel: 'Requires Guild Lv {lv}',
    guildGearChance: '{pct}% {rarity}+ Gear',
    guildMemberIdle: 'Idle',
    guildMemberOnMission: 'On Mission',
    guildMemberAvailable: 'Available to Recruit',
    guildMemberRecruitBtn: 'Recruit ({gold}g)',
    guildMemberStats: 'Lv {lv} · +{spd}% Speed · +{yld}% Yield',
    guildMemberMissionsDone: '{n} missions completed',
    guildTotalMissions: '{n} Expeditions Completed',
    toastGuildRenamed: 'Guild charter renamed!',
    toastGuildDonated: 'Treasury donation granted Guild XP!',
    toastGuildPerkUpgraded: 'Guild Perk upgraded! Passive party bonus active.',
    toastGuildMemberRecruited: 'New auxiliary member joined your Guild!',
    toastGuildMissionDispatched: 'Guild member dispatched on gathering mission!',
    toastGuildMissionClaimed: 'Gathering spoils claimed!',

    // v2.0 Chronicles of Dawnshire — Character Creation, Action Bar, Skill Forge, Tavern, Parchment Quest
    titleChroniclesLine1: 'CHRONICLES OF',
    titleChroniclesLine2: 'DAWNSHIRE',
    titleChroniclesTagline:
      'Forge your Main Character, command a 5-man Tavern Warband, craft custom Runic Skills, and seamlessly blend hands-on Warcraft combat with deep idle progression.',
    charNameLabel: 'Champion Name',
    charNamePlaceholder: 'Aldric Dawncrest',
    chooseClassLabel: 'Choose Your Calling',
    raidBuffLabel: 'Party Aura',
    startAdventureBtn: 'Enter Goldbrook Shire',
    continueAdventureBtn: 'Resume Campaign (Lv {lv})',
    modeFullIdle: 'FULL IDLE',
    modeSemiAuto: 'SEMI-AUTO',
    modeFullManual: 'FULL MANUAL',
    rallyBannerBtn: 'Rally [G]',
    rightClickAutoHint: 'Right-click slot: toggle auto-cast · 1-9: manual cast · Tab: target · WASD/R-Click: move',
    autoCastOn: 'AUTO',
    autoCastOff: 'MAN',
    mcBadge: 'LEADER',
    targetOfTarget: 'Targeting',
    interruptibleCast: 'INTERRUPTIBLE',
    menuGear: 'Gear',
    menuTalents: 'Talents',
    menuForge: 'Forge',
    menuTavern: 'Tavern',
    menuGambits: 'Gambits',
    menuQuests: 'Quests',
    menuGuild: 'Guild',
    menuSanctuary: 'Camp',
    menuAtlas: 'Atlas',
    skillForgeTitle: 'Runic Skill Forge Workshop',
    skillForgeSub:
      'Craft up to 3 custom abilities for your Main Character. Combine Delivery, Magic School, and up to 3 Runes — bound directly to Action Bar slots 7–9.',
    forgedSlotTab: 'Rune Slot {n} (Key {key})',
    skillNameLabel: 'Forged Ability Name',
    deliveryArchetype: 'Delivery Archetype',
    magicSchool: 'Elemental School',
    selectRunesHint: 'Modifier Runes ({cur}/3 Selected)',
    dummyPreviewTitle: '30-Second Target Dummy Simulation',
    estDps: 'Est. DPS',
    estHps: 'Est. HPS',
    powerBudget: 'Power Budget',
    efficiencyGrade: 'Combat Grade',
    forgeAndBindBtn: 'Forge & Bind to Action Bar',
    tavernTitle: 'Goldbrook Tavern — 5-Man Warband',
    tavernSub:
      'Your Main Character leads Slot 1. Swap any of the 10 named Tavern Companions into Slots 2–5 to stack Raid Buffs and unlock Cross-Class Combos.',
    activeWarband: 'Active 5-Man Warband',
    partyLeaderTag: 'Main Character (Locked)',
    activeRaidBuffsTitle: 'Active Party Raid Buffs',
    partySynergiesTitle: 'Cross-Class Combat Combos',
    tavernBenchTitle: 'Goldbrook Tavern Roster (10 Companions)',
    swapIntoSlot: 'Swap into Slot {n}',
    selectSlotPrompt: 'Select a Warband slot (2–5) above, then recruit a Tavern companion into it.',
    inPartyBadge: 'In Warband',
    synergyActive: 'ACTIVE',
    synergyInactive: 'LOCKED',
    parchmentGiverPrefix: 'Marshal of the Realm',
    parchmentObjectives: 'Quest Objectives',
    parchmentChooseReward: 'Choose One Class Gear Reward',
    parchmentCompleteQuest: 'Complete Quest & Claim',
    parchmentAcceptClose: 'Continue Adventure',
    parchmentActLabel: 'ACT {n}',
    fctParry: 'PARRY',
    fctBlock: 'BLOCK',
    fctRally: 'RALLY!',
    toastCompanionSwapped: 'Tavern companion joined your 5-man Warband!',
    toastSkillForged: 'Custom Runic Skill forged & bound to Action Bar!',
    toastRallyBanner: 'Command Rally Banner planted! Squad repositioning.',
  },
  zh: {
    brandShort: '旭日编年史',
    titleLine1: '旭日尖塔',
    titleLine2: '编年史',
    titleTagline:
      '踏上完整的 1–60 级艾泽拉斯风史诗征程。跨越六大疆域与团队副本，精通战法牧仇恨循环、打断链、战术宏、铁匠附魔与合剂增益。',
    enterRealm: '踏入艾泽征程',
    continueParty: '继续冒险 ({lv}级)',
    titleControls:
      'Enter / 空格 开始 · 滚轮缩放 · 点击英雄查看 · W 世界地图 · Q 任务日志 · C 圣所营地 · U 公会大厅 · B 背包 · G 战术宏 · T 天赋 · Esc 暂停',

    goldUnit: '金',
    dustLabel: '奥术之尘',
    kills: '击杀',
    challengeDungeon: '挑战地下城',
    challengeRaid: '进军团本',
    autoFarm: '自动刷怪',
    pushBoss: '自动推本',
    retreatField: '撤回野外',
    worldMap: '世界地图',
    quests: '任务',
    sanctuary: '圣所营地',
    guild: '公会',
    bag: '背包',
    gambits: '战术宏',
    talents: '天赋',
    log: '战报',
    save: '存档',
    fallen: '阵亡',
    dps: '秒伤',
    hps: '治疗',
    threat: '仇恨',
    partyWiped: '小队团灭 — {sec}秒后灵魂复活',
    chapterProgress: '第{n}/12章',
    questReady: '可交付!',
    claimReward: '交付任务并领奖',
    completed: '已完成',
    inProgress: '进行中',
    locked: '未解锁',
    active: '当前所在',
    travelHere: '传送至此',
    enterInstance: '进入副本',
    recommendedLv: '推荐 {lv}级',
    clearedTimes: '已通关 {n} 次',
    unlockHint: '在{zone}击败 {n} 名敌人解锁',
    raidTag: '终局团队副本',
    dungeonTag: '五人地下城',
    fieldZoneTag: '野外疆域',

    // Bag & Armory
    armoryTitle: '英雄军械库与行囊',
    gold: '金币',
    arcaneDust: '奥术之尘',
    avgIlvl: '平均装等',
    emptySlot: '空装备栏',
    empty: '未装备',
    weaponDamage: '武器伤害',
    equipBonus: '装备特效',
    enchantedWith: '附魔',
    salvageValue: '分解可得',
    attributesOf: '{name} 的角色属性',
    attackPower: '攻击强度',
    spellPower: '法术强度',
    critChance: '暴击几率',
    threatMult: '仇恨系数',
    autoSalvageFilter: '自动分解品质：',
    salvageMatching: '一键分解低品质',
    equipBest: '一键换装',
    equippedLabel: '当前装备（{slot}）',
    selectedBagItem: '选中背包物品',
    equipOn: '为 {name} 装备',
    emptyPackHint: '背包空空如也。击败野外怪物、通关副本或交付主线任务获取史诗装备。',
    salvageOff: '关闭（全部保留）',
    salvagePoor: '粗糙（灰色）',
    salvageCommon: '普通及以下（白/灰）',
    salvageUncommon: '优秀及以下（绿/白/灰）',
    salvageRare: '精良及以下（蓝及以下）',

    // Gambits
    gambitTitle: '战术宏指令系统',
    gambitSub: '每 100ms 按优先级自上而下判定。非共CD的打断与嘲讽会立刻触发。',
    partyPresets: '小队战术预设：',
    addRuleFor: '为 {name} 添加优先规则',
    targetLabel: '目标选择',
    conditionLabel: '触发条件',
    enemyCountLabel: '敌人数量',
    thresholdLabel: '阈值',
    buffLabel: '增益状态',
    castSkillLabel: '施放技能',
    addRuleTop: '置顶添加规则',
    noGambits: '未配置任何战术宏，{name} 将仅执行普通攻击。',
    ifWord: '若',
    castWord: '→ 施放',
    offGcd: '无共CD',

    // Talents
    talentTitle: '职业天赋专精树',
    talentSub: '英雄每次升级获得 1 点天赋。单系投入 2 点解锁第二层，投入 4 点解锁终极第三层。',
    availablePoints: '可用天赋点：',
    resetBtn: '洗点重置',
    ptsUnit: '点',
    requiresBranch: '需要本系已投入 {n} 点（{branch}）',

    // World Map
    atlasTitle: '旭日大陆 · 世界舆图',
    atlasSub: '纵览 1–60 级完整魔兽征程：六大野外疆域、三大五人地下城与终局熔火团队副本。',
    fieldRealmsHeader: '野外探索疆域 (1–60级)',
    instancesHeader: '地下城与终局团队副本',
    currentLocation: '当前所在',
    factionStanding: '所属声望',

    // Quests
    questJournalTitle: '史诗编年史 · 任务日志',
    questJournalSub: '追随十二章主线战役，从旭日林地一路征战至熔火圣殿，赢取海量经验、声望与传奇圣物。',
    activeChapter: '当前主线章节',
    questGiver: '任务发布官',
    rewards: '任务奖励',
    completedChapters: '已完成章节',
    upcomingChapters: '后续征程',
    allQuestsDone: '十二章史诗主线已全部征服！你已是旭日大陆的传奇冠军！',

    // Sanctuary (Town Camp)
    sanctuaryTitle: '旭日圣所 · 城镇营地',
    sanctuarySub: '在铁匠铺强化附魔、向皇家炼金师调配世界合剂，并向阵营军需官兑换史诗声望圣物。',
    tabForge: '铁匠锻造与附魔',
    tabAlchemy: '炼金合剂与旅店',
    tabQuartermaster: '阵营声望军需官',
    upgradeGear: '锻造强化',
    maxUpgrade: '已满级 +5',
    weaponEnchantHeader: '主手武器附魔',
    applyEnchant: '施加附魔',
    activeWorldBuffs: '当前生效的世界增益与合剂',
    noActiveBuffs: '当前无生效合剂。在下方调配药剂，为全队赋予长达 10 分钟的强力光环。',
    brewFlask: '调配并饮用',
    activeBuffBadge: '生效中（剩余 {min} 分）',
    quartermasterSub: '通过野外讨伐、主线任务与副本通关提升四大阵营声望，解锁专属史诗圣物。',
    purchaseRelic: '兑换圣物',
    ownedRelic: '已拥有',
    requiresStanding: '需要声望：{standing}',

    // Log, Save, Pause, Offline
    combatLogTitle: '战斗编年史日志',
    filterAll: '全部',
    filterAlert: '警报',
    filterLoot: '拾取',
    filterCombat: '战斗',
    filterSystem: '系统',
    noLogEntries: '暂无战斗记录。',
    saveTitle: '编年史存档与迁移',
    saveSub: '每 5 秒自动保存至本地 IndexedDB 数据库。',
    lastSavedAt: '上次保存：{time}',
    exportSave: '导出存档码（Base64）',
    refresh: '刷新',
    copy: '复制',
    copied: '已复制',
    importSave: '导入存档码',
    importPlaceholder: '在此粘贴完整的 Base64 存档字符串...',
    resetProgress: '重置进度',
    eraseConfirm: '确认清空存档？',
    confirmReset: '确认重置',
    cancel: '取消',
    loadSave: '载入存档码',
    pauseTitle: '战斗已暂停',
    pauseSub: '战斗模拟已挂起，小队冒险进度已安全保存。',
    clearsLabel: '通关数',
    resumeBattle: '继续战斗',
    returnTitle: '返回主界面',
    offlineTitle: '欢迎归来，指挥官',
    offlineAway: '离线时长 {dur}',
    offlineExact: '精确演算 {n} 个战斗刻',
    offlineBench: '效率 {kpm} 击杀/分 · {rate}% 存活率',
    partyXp: '小队经验',
    lootKept: '保留战利品 ({n})',
    autoSalvagedCount: '自动分解：{n} 件',
    allSalvagedHint: '所有掉落装备已按自动分解过滤规则转化为金币与奥术之尘。',
    claimSpoils: '收取战利品并继续',

    // 3D FCT Labels
    fctDodge: '闪避',
    fctInterrupted: '打断!',
    fctTaunted: '嘲讽',
    fctLevelUp: '升级!',
    fctQuestComplete: '任务完成!',

    // Toasts
    toastPreset: '已应用小队战术宏预设。',
    toastSalvaged: '已自动分解符合条件的低品质装备。',
    toastSaveImported: '存档导入成功！',
    toastSaveInvalid: '存档码无效，请粘贴完整的 Base64 导出字符串。',
    toastReset: '冒险进度已重置至旭日林地。',
    toastEquipBest: '已为当前英雄一键穿戴最强装备！',
    toastNoBetterGear: '当前英雄已穿戴背包中最强的装备。',
    toastQuestClaimed: '任务已交付！丰厚奖励已收入囊中。',
    toastUpgraded: '铁匠锻造强化成功！装备属性大幅提升。',
    toastEnchanted: '武器附魔成功！秘法光辉已注入兵刃。',
    toastFlaskActive: '世界增益合剂已为全队激活！',
    toastRelicPurchased: '阵营传奇圣物已放入背包！',
    toastNotEnoughRes: '金币或奥术之尘不足。',

    // 公会大厅、全局技能与挂机采集任务
    guildTitle: '公会大厅与挂机采集远征',
    guildSub: '解锁全队常驻的公会全局被动技能，并指派后勤公会成员前往各大疆域执行离线采集任务。',
    guildLevel: '公会 {lv}级',
    guildXpLabel: '公会经验',
    guildPerkPoints: '技能点数',
    guildDonateBtn: '捐献 {gold}金 (+{xp} 经验)',
    guildRenamePlaceholder: '输入公会名称...',
    guildSaveName: '保存',
    guildEditName: '改名',
    guildTabPerks: '公会全局技能',
    guildTabMissions: '挂机采集任务',
    guildTabRoster: '公会成员名册',
    guildActiveBuffs: '当前生效的公会全局增益',
    guildNoActiveBuffs: '尚未解锁任何公会技能。在下方消耗技能点解锁强力全队常驻光环！',
    guildPerkRank: '等级 {cur}/{max}',
    guildPerkCurrent: '当前加成',
    guildPerkNext: '下一等级',
    guildPerkUnlock: '解锁 (1 点)',
    guildPerkUpgrade: '升级 (1 点 · {gold}金)',
    guildPerkMaxed: '已满级',
    guildActiveExpeditions: '进行中的采集远征',
    guildNoActiveExpeditions: '当前没有外派中的后勤成员。请在下方选择采集任务并指派空闲成员出发。',
    guildAvailableMissions: '公会采集任务公告板',
    guildAssignMember: '指派成员',
    guildNoIdleMembers: '所有已招募成员均在执行任务',
    guildSpecialtyMatch: '专长契合 +{pct}%',
    guildAutoRepeat: '自动续派',
    guildDispatch: '派遣出发',
    guildClaimSpoils: '收取收获',
    guildRecall: '召回',
    guildReadyToClaim: '已凯旋，可收取！',
    guildReqLevel: '需要公会 {lv}级',
    guildGearChance: '{pct}% 概率掉落 {rarity}+ 装备',
    guildMemberIdle: '空闲待命',
    guildMemberOnMission: '外出采集中',
    guildMemberAvailable: '可招募',
    guildMemberRecruitBtn: '招募 ({gold}金)',
    guildMemberStats: '{lv}级 · 采集速度 +{spd}% · 产出 +{yld}%',
    guildMemberMissionsDone: '已完成 {n} 次采集',
    guildTotalMissions: '累计完成 {n} 次远征',
    toastGuildRenamed: '公会徽章名称已更新！',
    toastGuildDonated: '已向公会金库捐献金币，公会经验提升！',
    toastGuildPerkUpgraded: '公会全局技能已升级！全队被动增益生效。',
    toastGuildMemberRecruited: '新后勤成员已加入公会！',
    toastGuildMissionDispatched: '已派遣公会成员出发执行采集任务！',
    toastGuildMissionClaimed: '采集任务战利品已收入囊中！',

    // v2.0 黎明郡编年史 — 主角创建、动作条、符文技能熔炉、酒馆五人小队、羊皮纸任务书
    titleChroniclesLine1: '黎明郡',
    titleChroniclesLine2: '编年史',
    titleChroniclesTagline:
      '创建你的主角，统率五人酒馆战团，亲手锻造专属符文技能，在硬核魔兽式手动微操与轻松全自动挂机间无缝切换。',
    charNameLabel: '主角姓名',
    charNamePlaceholder: '奥德里克·黎明纹章',
    chooseClassLabel: '选择你的天命职业',
    raidBuffLabel: '团队光环',
    startAdventureBtn: '踏入溪金郡',
    continueAdventureBtn: '继续史诗征程 ({lv}级)',
    modeFullIdle: '全自动挂机',
    modeSemiAuto: '半自动微操',
    modeFullManual: '纯手动掌控',
    rallyBannerBtn: '战旗集合 [G]',
    rightClickAutoHint: '右键技能格切换自动施放 · 1-9 手动施法 · Tab 切目标 · WASD/右键移动',
    autoCastOn: '自动',
    autoCastOff: '手动',
    mcBadge: '主角',
    targetOfTarget: '当前目标',
    interruptibleCast: '可打断施法',
    menuGear: '装备',
    menuTalents: '天赋',
    menuForge: '熔炉',
    menuTavern: '酒馆',
    menuGambits: '战术宏',
    menuQuests: '任务',
    menuGuild: '公会',
    menuSanctuary: '营地',
    menuAtlas: '舆图',
    skillForgeTitle: '主角符文技能工坊',
    skillForgeSub:
      '为主角锻造最多 3 个自定义专属技能：自由组合释放形态、魔法学派与最多 3 枚符文，直接绑定至动作条 7–9 号快捷键！',
    forgedSlotTab: '符文槽 {n} (按键 {key})',
    skillNameLabel: '自定义技能名称',
    deliveryArchetype: '释放形态模板',
    magicSchool: '元素与魔法学派',
    selectRunesHint: '修饰符文库（已选 {cur}/3 枚）',
    dummyPreviewTitle: '30 秒训练假人实时演算预览',
    estDps: '预估秒伤',
    estHps: '预估秒疗',
    powerBudget: '能量预算分',
    efficiencyGrade: '实战评级',
    forgeAndBindBtn: '锻造并绑定至动作条',
    tavernTitle: '溪金镇酒馆 · 五人战团编组',
    tavernSub:
      '主角坐镇 1 号领袖位；可随时从 10 位酒馆名宿中换防 2–5 号位，叠加全队团队光环并激活跨职业连锁连击！',
    activeWarband: '当前五人出战战团',
    partyLeaderTag: '主角领袖（锁定）',
    activeRaidBuffsTitle: '当前生效的团队光环',
    partySynergiesTitle: '跨职业连锁连击体系',
    tavernBenchTitle: '溪金镇酒馆名宿名册（10 位伙伴）',
    swapIntoSlot: '编入第 {n} 战位',
    selectSlotPrompt: '先在上方点选 2–5 号战位，再点击下方酒馆伙伴一键换防。',
    inPartyBadge: '已在队中',
    synergyActive: '已激活',
    synergyInactive: '未激活',
    parchmentGiverPrefix: '王国前线执政官',
    parchmentObjectives: '任务目标进度',
    parchmentChooseReward: '三选一职业专属装备奖励',
    parchmentCompleteQuest: '交付任务并领取奖励',
    parchmentAcceptClose: '继续冒险',
    parchmentActLabel: '第 {n} 幕',
    fctParry: '招架',
    fctBlock: '格挡',
    fctRally: '战旗集合!',
    toastCompanionSwapped: '酒馆伙伴已编入你的五人战团！',
    toastSkillForged: '专属符文技能已锻造并绑定至动作条！',
    toastRallyBanner: '指挥官战旗已插下！全队向旗帜集结。',
  },
};

export function t(lang: Locale, key: string, vars?: Record<string, string | number>): string {
  let str = UI_TEXT[lang]?.[key] ?? UI_TEXT.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replaceAll(`{${k}}`, String(v));
    }
  }
  return str;
}

const CLASS_ZH: Record<ClassId, { name: string; heroName: string; title: string; className: string; role: string }> = {
  DAWNBRINGER: { name: '奥德里克', heroName: '奥德里克', title: '黎明圣骑士', className: '黎明圣骑士', role: '圣盾坦克' },
  VANGUARD: { name: '加勒特', heroName: '加勒特', title: '先锋战士', className: '先锋战士', role: '钢铁坦克' },
  CLERIC: { name: '艾拉拉', heroName: '艾拉拉', title: '圣光牧师', className: '圣光牧师', role: '团队治疗' },
  ARCANIST: { name: '菲兹班', heroName: '菲兹班', title: '奥术法师', className: '奥术法师', role: '法系爆发' },
  SHADOWBLADE: { name: '维恩', heroName: '维恩', title: '暗影刺客', className: '暗影刺客', role: '近战刺杀' },
  WILDSTALKER: { name: '丝瓦娜', heroName: '丝瓦娜', title: '荒野游侠', className: '荒野游侠', role: '远程射手' },
};

const CLASS_EN: Record<ClassId, { name: string; heroName: string; title: string; className: string; role: string }> = {
  DAWNBRINGER: { name: 'Aldric', heroName: 'Aldric', title: 'Dawnbringer', className: 'Dawnbringer', role: 'Paladin Tank' },
  VANGUARD: { name: 'Garret', heroName: 'Garret', title: 'Vanguard', className: 'Vanguard', role: 'Warrior Tank' },
  CLERIC: { name: 'Elara', heroName: 'Elara', title: 'Cleric', className: 'Cleric', role: 'Healer' },
  ARCANIST: { name: 'Fizzlebang', heroName: 'Fizzlebang', title: 'Arcanist', className: 'Arcanist', role: 'Ranged Mage' },
  SHADOWBLADE: { name: 'Vane', heroName: 'Vane', title: 'Shadowblade', className: 'Shadowblade', role: 'Melee Rogue' },
  WILDSTALKER: { name: 'Sylvara', heroName: 'Sylvara', title: 'Wildstalker', className: 'Wildstalker', role: 'Ranged Hunter' },
};

const COMPANION_NAME_ZH: Record<string, string> = {
  'Aldric Dawncrest': '奥德里克·黎明',
  'Marshal Garret': '元帅加勒特',
  'Sister Elara': '艾拉拉修女',
  'Fizzlebang Sparks': '火花·菲兹班',
  'Vane Quickblade': '迅刃维恩',
  'Sylvara Windbow': '风弓丝瓦娜',
  'Sir Gideon Lightsworn': '基甸·光誓爵士',
  'Brother Malakai': '马拉凯修士',
  'Thane Ironbrow': '铁眉领主',
  'Lyra Frostweaver': '织霜者莱拉',
  'Kaelen Duskstalker': '暮行者凯伦',
};

export function localizeClass(lang: Locale, classId: ClassId) {
  return lang === 'zh' ? CLASS_ZH[classId] : CLASS_EN[classId];
}

export function localizeHeroName(lang: Locale, classId?: ClassId, fallback = ''): string {
  if (fallback) {
    if (lang === 'zh' && COMPANION_NAME_ZH[fallback]) {
      return COMPANION_NAME_ZH[fallback];
    }
    return fallback;
  }
  if (!classId) return fallback;
  return localizeClass(lang, classId).name;
}

export function localizeRole(lang: Locale, role: Role): string {
  if (lang === 'en') return role;
  if (role === 'TANK') return '坦克';
  if (role === 'HEALER') return '治疗';
  return '输出';
}

export function localizeResource(lang: Locale, res: ResourceType): string {
  if (lang === 'en') return res;
  if (res === 'RAGE') return '怒气';
  if (res === 'ENERGY') return '能量';
  if (res === 'FOCUS') return '集中值';
  return '法力';
}

export function localizeSlot(lang: Locale, slot: EquipSlot): string {
  if (lang === 'en') return slot;
  const map: Record<EquipSlot, string> = {
    MainHand: '主手',
    OffHand: '副手',
    Head: '头盔',
    Shoulders: '护肩',
    Cloak: '披风',
    Chest: '胸甲',
    Hands: '护手',
    Waist: '腰带',
    Legs: '护腿',
    Feet: '战靴',
    Ring: '戒指',
    Trinket: '饰品',
  };
  return map[slot];
}

export function localizeRarity(lang: Locale, rarity: Rarity): string {
  if (lang === 'en') return rarity;
  const map: Record<Rarity, string> = {
    POOR: '粗糙',
    COMMON: '普通',
    UNCOMMON: '优秀',
    RARE: '精良',
    EPIC: '史诗',
    LEGENDARY: '传说',
  };
  return map[rarity];
}

export function localizeStat(lang: Locale, key: keyof PrimaryStats): string {
  const map: Record<keyof PrimaryStats, [string, string]> = {
    stamina: ['Stamina', '耐力'],
    strength: ['Strength', '力量'],
    agility: ['Agility', '敏捷'],
    intellect: ['Intellect', '智力'],
    spirit: ['Spirit', '精神'],
    armor: ['Armor', '护甲'],
  };
  return lang === 'zh' ? map[key][1] : map[key][0];
}

export function localizeSalvageOption(lang: Locale, id: AutoSalvageThreshold): string {
  const keyMap: Record<AutoSalvageThreshold, string> = {
    NONE: 'salvageOff',
    POOR: 'salvagePoor',
    COMMON: 'salvageCommon',
    UNCOMMON: 'salvageUncommon',
    RARE: 'salvageRare',
  };
  return t(lang, keyMap[id]);
}

export const ZONE_ZH: Record<string, { name: string; subtitle: string; lore: string }> = {
  stormwind_citadel: {
    name: '暴风王城',
    subtitle: '联盟安全主城 · 铁匠与贸易广场 · 1–10级',
    lore: '巍峨的白石城墙与蓝顶尖塔矗立在海湾之畔，英雄们在此休整锻造、补给药剂并接受王城悬赏。',
  },
  sunspire_woods: {
    name: '艾尔文 · 闪金林地',
    subtitle: '阳光斑驳的翡翠林间 · 1–10级',
    lore: '古老的哨塔与狮王旅店俯瞰着石板大道，森林恶狼与荆棘掠夺者正悄然逼近前哨营地。',
  },
  irondeep_ore_valley: {
    name: '铁炉富矿谷',
    subtitle: '矮人精金矿场与锻造山道 · 8–16级',
    lore: '群山深处的矮人矿道回荡着铁锤敲击声，富锡与精金矿脉吸引了无数矿工与劫掠者。',
  },
  argent_stronghold: {
    name: '银色要塞',
    subtitle: '圣光十字军阵营堡垒 · 14–22级',
    lore: '高悬圣光战旗的边境要塞，圣骑士团在此集结远征军并向勇士发放阵营委任状。',
  },
  westfall_plains: {
    name: '西部荒野',
    subtitle: '风吹麦浪的琥珀边疆 · 10–20级',
    lore: '荒废的风车与金色麦田间，失控的收割傀儡与赤带强盗占领了昔日的粮仓。',
  },
  booty_bay_harbor: {
    name: '藏宝海湾中立港',
    subtitle: '地精自由贸易港与海盗海湾 · 18–26级',
    lore: '帆影林立的南海商港，海风裹挟着朗姆酒与火药气息，热砂财团与血帆海盗在此明争暗斗。',
  },
  stranglethorn_wilds: {
    name: '荆棘谷密林',
    subtitle: '远古巨魔神庙丛林 · 20–30级',
    lore: '湿热的古老雨林深处矗立着苔藓覆盖的阶梯神庙，血鳞巨魔在此举行秘法仪式。',
  },
  bloodring_arena_isle: {
    name: '血环竞技岛',
    subtitle: '古拉巴什冠军角斗场 · 28–36级',
    lore: '碧海环抱的环形角斗孤岛，唯有连克强敌的冠军战团才能开启竞技场中央的黄金宝箱。',
  },
  frostpeak_crags: {
    name: '霜峰雪岭',
    subtitle: '寒风呼啸的矮人雪峰 · 30–40级',
    lore: '终年积雪的山脊上燃着矮人符文火盆，霜峰巨人与冰霜元素封锁了通往圣殿的栈道。',
  },
  ashen_wastes: {
    name: '黑石焦土',
    subtitle: '岩浆裂谷与黑曜荒原 · 40–50级',
    lore: '灼热的火山裂隙不断喷涌余烬，黑曜魔像与熔火恶犬守卫着通往地心圣殿的裂门。',
  },
  dragonspine_citadel: {
    name: '龙脊堡垒',
    subtitle: '暮光笼罩的龙族绝顶 · 50–60级',
    lore: '悬浮于高空云海之巅的玄石祭坛，唯有最精锐的传奇小队方能直面远古龙裔与虚空领主。',
  },
  obsidian_world_boss: {
    name: '古龙世界首领巢穴',
    subtitle: '远古黑曜巨龙领域 · 58–60级',
    lore: '火山绝壁之巅的焦黑龙巢，黑曜龙母的吐息照亮整片天穹，静候传奇远征团的终极挑战。',
  },
};

export const ZONE_EN: Record<string, { name: string; subtitle: string; lore: string }> = {
  stormwind_citadel: {
    name: 'Stormwind Royal Citadel',
    subtitle: 'Capital Safe Hub · Trade & Forge Square · Lv 1–10',
    lore: 'White-stone ramparts and sapphire spires overlooking the western bay.',
  },
  sunspire_woods: {
    name: 'Goldbrook Shire',
    subtitle: 'Sun-dappled emerald glades · Lv 1–10',
    lore: 'Ancient watchtowers guard sunlit clearings where wolves and briar raiders prowl.',
  },
  irondeep_ore_valley: {
    name: 'Ironforge Rich-Ore Valley',
    subtitle: 'Dwarven quarries & forge mines · Lv 8–16',
    lore: 'Hammer echoes ring from rich tin and mithril veins carved into the northern ridge.',
  },
  argent_stronghold: {
    name: 'Argent Dawn Stronghold',
    subtitle: 'Paladin Faction Fortress · Lv 14–22',
    lore: 'A sunlit bastion of paladins rallying crusaders against frontier darkness.',
  },
  westfall_plains: {
    name: 'Westfall Plains',
    subtitle: 'Amber windswept farmlands · Lv 10–20',
    lore: 'Abandoned windmills and golden ridges overrun by harvest golems and Redband outlaws.',
  },
  booty_bay_harbor: {
    name: 'Booty Bay Neutral Harbor',
    subtitle: 'Goblin Corsair Free Port · Lv 18–26',
    lore: 'Bustling timber piers and pirate sails anchored in the emerald southern cove.',
  },
  stranglethorn_wilds: {
    name: 'Stranglethorn Wilds',
    subtitle: 'Ancient troll temple jungle · Lv 20–30',
    lore: 'Dense emerald canopy hiding moss-covered ziggurats and Bloodscale warbands.',
  },
  bloodring_arena_isle: {
    name: 'Bloodring Arena Isle',
    subtitle: 'Champions Coliseum Isle · Lv 28–36',
    lore: 'An island coliseum where elite warbands clash for arena chests and glory.',
  },
  frostpeak_crags: {
    name: 'Frostpeak Crags',
    subtitle: 'Howling dwarven alpine ridge · Lv 30–40',
    lore: 'Bitter alpine heights lit by dwarven rune braziers against frostborn giants.',
  },
  ashen_wastes: {
    name: 'Ashen Wastes',
    subtitle: 'Volcanic basalt & magma rifts · Lv 40–50',
    lore: 'Cracked volcanic basalt and glowing magma fissures leading toward the core.',
  },
  dragonspine_citadel: {
    name: 'Dragonspine Citadel',
    subtitle: 'Twilight obsidian summit · Lv 50–60',
    lore: 'Obsidian spires above the twilight clouds where ancient drakes test champions.',
  },
  obsidian_world_boss: {
    name: 'Obsidian Wyrm Lair',
    subtitle: 'Ancient World Boss Domain · Lv 58–60',
    lore: 'The scorched volcanic roost of the ancient Obsidian Broodmother.',
  },
};

export function localizeZone(
  lang: Locale,
  zoneId: string,
  fallbackName?: string,
  fallbackSubtitle?: string,
): { name: string; subtitle: string; lore: string } {
  if (lang === 'zh' && ZONE_ZH[zoneId]) return ZONE_ZH[zoneId];
  if (ZONE_EN[zoneId]) return ZONE_EN[zoneId];
  return {
    name: fallbackName ?? zoneId,
    subtitle: fallbackSubtitle ?? '',
    lore: '',
  };
}

export const DUNGEON_EN: Record<string, { name: string; subtitle: string }> = {
  irondeep_mines: {
    name: 'The Irondeep Mines',
    subtitle: '5-Man Tactical Dungeon · 3 Packs + 2 Bosses',
  },
  scarlet_monastery: {
    name: 'Scarlet Cathedral Cloister',
    subtitle: '5-Man Crusade Dungeon · 2 Packs + 2 Bosses',
  },
  sunken_ziggurat: {
    name: 'Sunken Ziggurat',
    subtitle: '5-Man Jungle Dungeon · 2 Packs + 2 Bosses',
  },
  frostcrown_sanctum: {
    name: 'Frostcrown Sanctum',
    subtitle: '5-Man Alpine Dungeon · 2 Packs + 2 Bosses',
  },
  blackrock_depths: {
    name: 'Blackrock Foundry Depths',
    subtitle: '5-Man Volcanic Dungeon · 2 Packs + 2 Bosses',
  },
  molten_sanctum: {
    name: 'Molten Sanctum (Raid)',
    subtitle: 'Endgame Raid · 5 Legendary Volcanic Bosses',
  },
};

export const DUNGEON_ZH: Record<string, { name: string; subtitle: string }> = {
  irondeep_mines: {
    name: '死亡矿井 · 铁湾船坞',
    subtitle: '5人战术地下城 · 3波巡逻 + 2位首领',
  },
  scarlet_monastery: {
    name: '血色修道院 · 大教堂',
    subtitle: '5人十字军地下城 · 2波护卫 + 2位首领',
  },
  sunken_ziggurat: {
    name: '沉没神庙 · 祖尔祭坛',
    subtitle: '5人雨林地下城 · 2波护卫 + 2位首领',
  },
  frostcrown_sanctum: {
    name: '霜冠圣殿',
    subtitle: '5人极寒地下城 · 2波巨像 + 2位首领',
  },
  blackrock_depths: {
    name: '黑石深渊 · 暗炉城',
    subtitle: '5人熔火地下城 · 2波黑铁卫队 + 2位首领',
  },
  molten_sanctum: {
    name: '熔火圣殿 · 黑曜龙巢（团本）',
    subtitle: '终局史诗团队副本 · 5位传奇巨龙与炎魔首领',
  },
};

export function localizeDungeon(
  lang: Locale,
  dungeonId: string,
  fallbackName?: string,
  fallbackSubtitle?: string,
): { name: string; subtitle: string } {
  if (lang === 'zh' && DUNGEON_ZH[dungeonId]) return DUNGEON_ZH[dungeonId];
  if (DUNGEON_EN[dungeonId]) return DUNGEON_EN[dungeonId];
  return { name: fallbackName ?? dungeonId, subtitle: fallbackSubtitle ?? '' };
}

export const ENCOUNTER_ZH: Record<string, string> = {
  'Tunnel Sentries (1/5)': '坑道哨兵 (1/5)',
  'Ore-Cart Ambush (2/5)': '矿车伏击 (2/5)',
  'Smelter Guard (3/5)': '熔炉卫队 (3/5)',
  'Boss: Foreman Kragg (4/5)': '首领：工头克拉格 (4/5)',
  'Final Boss: Archmage Vaelen (5/5)': '最终首领：大法师维伦 (5/5)',
  'Cathedral Zealots (1/4)': '大教堂狂热者 (1/4)',
  'Armory Sentinels (2/4)': '武器库哨卫 (2/4)',
  'Temple Wardens (1/4)': '神庙守卫 (1/4)',
  'Venom Ritualists (2/4)': '毒血祭司团 (2/4)',
  "Boss: High Priest Zul'kar (3/4)": '首领：高阶祭司祖尔卡 (3/4)',
  'Final Boss: Serpent Lord Hakkaris (4/4)': '最终首领：蛇神哈卡里斯 (4/4)',
  'Glacier Vanguard (1/4)': '冰川前锋 (1/4)',
  'Runebound Frostkin (2/4)': '符文冰裔 (2/4)',
  'Boss: Jarl Skadi (3/4)': '首领：冰霜领主斯卡迪 (3/4)',
  'Final Boss: Frostmaw the Wyrm (4/4)': '最终首领：冰川巨龙霜喉 (4/4)',
  'Blackiron Forgemasters (1/4)': '黑铁锻造卫队 (1/4)',
  'Shadowforge Guard (2/4)': '暗炉守卫 (2/4)',
  'Raid Boss 1: Magmadar the Hound (1/4)': '团本首领 1：熔岩巨犬玛格曼达 (1/4)',
  'Raid Boss 2: Baron Ashflare (2/4)': '团本首领 2：灰焰男爵 (2/4)',
  'Raid Boss 3: Majordomo Solarius (3/4)': '团本首领 3：管理者索拉里斯 (3/4)',
  'Final Raid Boss: Emberlord Ragnok (4/4)': '终局首领：炎魔领主拉格诺克 (4/4)',
  'Raid Boss 1: Magmadar the Hound (1/5)': '团本首领 1：熔岩巨犬玛格曼达 (1/5)',
  'Raid Boss 2: Baron Ashflare (2/5)': '团本首领 2：灰焰男爵 (2/5)',
  'Raid Boss 3: Majordomo Solarius (3/5)': '团本首领 3：管理者索拉里斯 (3/5)',
  'Raid Boss 4: Emberlord Ragnok (4/5)': '团本首领 4：炎魔领主拉格诺克 (4/5)',
  'Final Raid Boss: Broodmother Nyxaria (5/5)': '终局巨龙：黑曜龙母尼克萨莉亚 (5/5)',
  'Pinnacle Boss: Broodmother Nyxaria (5/5)': '终局巨龙：黑曜龙母尼克萨莉亚 (5/5)',
};

export function localizeEncounterName(lang: Locale, name: string): string {
  if (lang === 'zh') return ENCOUNTER_ZH[name] ?? name;
  return name;
}

export const ENEMY_ZH: Record<string, string> = {
  timber_wolf: '森林恶狼',
  briar_goblin: '荆棘掠夺者',
  thorn_hexer: '荆棘妖术师',
  harvest_golem: '收割傀儡',
  plains_cutthroat: '赤带割喉者',
  dust_hexer: '赤带劫掠法师',
  jungle_panther: '暗影猎豹',
  bloodscale_troll: '血鳞狂战士',
  troll_witchdoctor: '血鳞织咒者',
  frost_wolf: '冰原雪狼',
  frost_giant: '霜峰巨人',
  ice_caller: '寒冰唤潮者',
  cinder_hound: '余烬猎犬',
  obsidian_golem: '黑曜魔像',
  ash_pyromancer: '灰烬炎术师',
  twilight_drake: '暮光幼龙',
  dragonkin_knight: '龙裔战卫',
  void_invoker: '虚空唤魔师',
  irondeep_miner: '铁深监工',
  irondeep_arcanist: '符文铁匠学徒',
  arcane_spark: '奥术火花',
  obsidian_whelp: '黑曜雏龙',
  boss_foreman_kragg: '工头克拉格',
  boss_archmage_vaelen: '大法师维伦',
  boss_high_priest_zulkar: '高阶祭司祖尔卡',
  boss_serpent_hakkaris: '蛇神哈卡里斯',
  boss_jarl_skadi: '冰霜领主斯卡迪',
  boss_frostmaw: '冰川巨龙霜喉',
  boss_magmadar: '熔岩巨犬玛格曼达',
  boss_baron_ashflare: '灰焰男爵',
  boss_majordomo: '管理者索拉里斯',
  boss_ragnok: '炎魔领主拉格诺克',
  boss_broodmother_nyxaria: '黑曜龙母尼克萨莉亚',
  treasure_goblin: '黄金藏宝地精',
  rare_silver_elite: '银龙稀有精英',
};

export function localizeEnemyName(lang: Locale, archetypeId?: string, fallback = ''): string {
  if (lang === 'zh' && archetypeId && ENEMY_ZH[archetypeId]) {
    return ENEMY_ZH[archetypeId];
  }
  return fallback;
}

export const SKILL_ZH: Record<string, { name: string; desc: string }> = {
  sunder_strike: { name: '破甲打击', desc: '沉重的盾刃重击，造成物理伤害并制造高额额外仇恨。' },
  shield_slam: { name: '盾牌猛击', desc: '基于力量与护甲的粉碎重击，制造巨额仇恨并获得 12 点怒气。' },
  taunt: { name: '嘲讽', desc: '无共CD强嘲：立即追平最高仇恨并+10%，强制目标攻击自己 3 秒。' },
  thunder_clap: { name: '雷霆一击', desc: '重踏大地对所有敌人造成范围伤害并建立群体仇恨。' },
  shield_bash: { name: '盾击', desc: '无共CD打断技：猛击施法中的敌人，立即中断其读条。' },
  shield_wall: { name: '盾墙守护', desc: '立即使所有承受伤害降低 40%，持续 6 秒。' },
  flash_heal: { name: '快速治疗', desc: '1.2 秒快速圣光愈合，用于紧急单抬救场。' },
  greater_heal: { name: '强效治疗术', desc: '2.0 秒高法力效率重度治疗，用于稳住坦克血线。' },
  renew: { name: '恢复', desc: '瞬发祝福，每秒为目标回复生命值，持续 8 秒。' },
  holy_radiance: { name: '神圣光辉', desc: '同时为全体小队成员恢复生命值。' },
  fortitude_blessing: { name: '真言术·坚韧', desc: '提高目标耐力与护甲，持续 30 秒。' },
  smite: { name: '惩击', desc: '小队血线安全时以圣光灼烧敌人。' },
  fireball: { name: '火球术', desc: '掷出炽热火球，造成高额火焰伤害。' },
  frostbolt: { name: '寒冰箭', desc: '1.3 秒低蓝耗寒冰飞弹，稳定输出。' },
  blizzard: { name: '暴风雪', desc: '召唤极寒冰风暴打击场上所有敌人。' },
  pyroblast: { name: '炎爆术', desc: '炽烈巨石轰击，可由余烬石法杖特效瞬发触发。' },
  counterspell: { name: '法术反制', desc: '无共CD远程奥术沉默，立即打断敌人施法。' },
  arcane_brilliance: { name: '奥术专注', desc: '为自身赋予 +8 智力与 +6 精神，持续 30 秒。' },
  sinister_strike: { name: '影袭', desc: '迅捷刁钻的近战斩击，造成凌厉物理伤害。' },
  eviscerate: { name: '剔骨', desc: '高暴击率终结爆发伤害。' },
  kick: { name: '脚踢', desc: '无共CD近战打断技，迅速破坏敌人施法。' },
  blade_flurry: { name: '剑刃乱舞', desc: '旋风双刃斩击近战范围内全部敌人。' },
  evasion: { name: '闪避', desc: '5 秒内提升 45% 闪避几率。' },
  goblin_slash: { name: '锈刃劈斩', desc: '锯齿斩击。' },
  dark_bolt: { name: '暗影箭', desc: '可打断的暗影法术。' },
  crushing_blow: { name: '粉碎重击', desc: '对当前坦克的沉重锤击。' },
  skullshatter_roar: { name: '碎颅咆哮', desc: '工头克拉格引导 2.5 秒地震咆哮，未被打断将导致灭团！' },
  summon_sparks: { name: '召唤奥术火花', desc: '大法师维伦召唤 3 只奥术火花扑向治疗，需尽快群攻清理。' },
  arcane_barrage: { name: '奥术浩劫', desc: '可打断的高额全团奥术爆裂。' },
  spark_zap: { name: '奥术电涌', desc: '不稳定的火花放电。' },
  venom_nova: { name: '剧毒新星', desc: '可打断的致命群体毒素爆发！' },
  frost_breath: { name: '极寒龙息', desc: '冰川巨龙喷吐冻结全场的致命冰息，必须打断！' },
  magma_eruption: { name: '熔岩喷发', desc: '炎魔领主拉格诺克引导的灭世熔岩爆发，务必打断！' },
  obsidian_flame_breath: { name: '黑曜深呼吸', desc: '龙母尼克萨莉亚深吸烈焰席卷全场，必须打断或插旗躲避！' },
  summon_whelps: { name: '龙巢孵化', desc: '召唤黑曜雏龙增援，需群攻迅速清理！' },
  crusader_strike: { name: '十字军打击', desc: '神圣重击并制造高额仇恨，触发神圣之火联动标记。' },
  holy_judgement: { name: '圣光审判', desc: '远程神圣裁决，与牧师惩击联动可恢复全队法力！' },
  consecration: { name: '奉献', desc: '以圣光净化脚下大地，对全体敌人造成神圣范围伤害与仇恨。' },
  hand_of_reckoning: { name: '清算之手', desc: '无共CD强嘲：立即追平最高仇恨并+10%，强制目标攻击圣骑士。' },
  rebuke: { name: '责难', desc: '无共CD圣光打断技：立即打断敌人的致命读条。' },
  divine_aegis: { name: '圣盾守护', desc: '召唤神圣护盾，减免 40% 伤害并持续恢复生命值。' },
  steady_shot: { name: '稳固射击', desc: '稳定精准的远程箭矢，恢复 18 点集中值。' },
  aimed_shot: { name: '瞄准射击', desc: '蓄力穿透劲箭，对冰冻目标或残血敌军造成毁灭暴击！' },
  multi_shot: { name: '多重射击', desc: '扇形齐射箭雨打击场上所有敌人。' },
  serpent_sting: { name: '毒蛇钉刺', desc: '淬毒自然之箭，对目标施加持续 8 秒的自然毒素伤害。' },
  counter_shot: { name: '反制射击', desc: '无共CD远程打断箭，瞬发中断敌人施法。' },
  rapid_fire: { name: '急速射击', desc: '激发野性迅捷，大幅提升敏捷与暴击几率。' },
  shadow_ambush: { name: '暗影伏击', desc: '极高暴击率的致命背刺斩击。' },
  fade: { name: '渐隐术', desc: '无共CD暗影遮蔽：临时压制 60% + 220 点治疗仇恨，持续 6 秒。' },
  polymorph: { name: '变形术', desc: '将次要非首领敌人变为绵羊 8 秒（受伤害立即打破）。' },
  feint: { name: '佯攻', desc: '无共CD闪身卸仇：立即降低当前目标 38% 仇恨，防止近战 OT。' },
  sap: { name: '闷棍', desc: '瘫痪次要非首领敌人 6 秒（受伤害立即惊醒）。' },
  feign_death: { name: '假死', desc: '无共CD经典猎人假死：瞬间清空所有敌人 80% 仇恨！' },
  freezing_trap: { name: '冰冻陷阱', desc: '将次要非首领敌人冰封 7 秒（受伤害立即碎裂）。' },
  auto_attack: { name: '普通攻击', desc: '基础攻击。' },
};

export function localizeSkillName(lang: Locale, skillId: string, fallback: string): string {
  if (lang === 'zh' && SKILL_ZH[skillId]) return SKILL_ZH[skillId].name;
  return fallback;
}

export function localizeBuffName(lang: Locale, buffId: string, fallback: string): string {
  if (lang === 'en') return fallback;
  const map: Record<string, string> = {
    renew: '恢复',
    aegis_blessing: '坚韧祝福',
    arcane_focus: '奥术专注',
    bastion_guard: '盾墙',
    divine_aegis: '圣盾守护',
    rapid_fire: '急速射击',
    evasion: '闪避',
    frozen_chill: '寒冰冻伤',
    sundered_armor: '破甲裂痕',
    holy_fire: '圣火烙印',
    serpent_sting: '毒蛇钉刺',
    fade: '渐隐遮蔽',
    cc_polymorph: '变形术',
    cc_sap: '闷棍',
    cc_freezing_trap: '冰冻陷阱',
  };
  return map[buffId] ?? fallback;
}

export function localizeGambitTarget(lang: Locale, target: GambitTargetSelector): string {
  const map: Record<GambitTargetSelector, [string, string]> = {
    CURRENT_TARGET: ['Current Enemy (Active)', '当前主目标（非控场）'],
    HIGHEST_THREAT_LOOSE_ENEMY: ['Loose Enemy (Not on Tank)', 'OT散怪（未攻击坦克）'],
    SECONDARY_THREAT_ENEMY: ['Secondary Add (Tab-Tank)', '副目标小怪（切目标补仇恨）'],
    CC_CANDIDATE_ENEMY: ['Secondary Add (CC Target)', '副目标小怪（控场候选）'],
    CASTING_ENEMY: ['Casting Enemy', '正在施法的敌人'],
    LOWEST_HP_ALLY: ['Lowest HP Ally', '血量最低队友'],
    TRIAGE_ALLY: ['Triage Ally (Tank/OT Priority)', '危机分诊队友（坦克/OT优先）'],
    TANK_ALLY: ['Tank Ally', '坦克队友'],
    SELF: ['Self', '自身'],
  };
  return lang === 'zh' ? map[target][1] : map[target][0];
}

export function localizeConditionType(lang: Locale, type: GambitCondition['type']): string {
  const map: Record<GambitCondition['type'], [string, string]> = {
    ALWAYS: ['Always', '始终触发'],
    TARGET_IS_CASTING: ['Target Is Casting', '目标正在施法'],
    HP_BELOW_PCT: ['Target HP Below %', '目标生命低于 %'],
    RESOURCE_ABOVE: ['My Resource At Least', '自身资源至少'],
    ENEMY_COUNT_AT_LEAST: ['Active Non-CC Enemies ≥', '非控场活跃敌人数至少'],
    MISSING_BUFF: ['Target Missing Buff', '目标缺少增益'],
    THREAT_PCT_ABOVE: ['My Threat % ≥', '自身仇恨占比至少 %'],
    SELF_HAS_AGGRO: ['Self Has Aggro (OT)', '自身正被敌人攻击(OT)'],
    PARTY_INJURED_AT_LEAST: ['Injured Allies ≥ Count', '残血队友人数至少'],
    NO_CC_ACTIVE: ['No Active Hard CC', '场上尚无硬控目标'],
  };
  return lang === 'zh' ? map[type][1] : map[type][0];
}

export function formatLocalizedCondition(lang: Locale, cond: GambitCondition): string {
  if (lang === 'en') {
    switch (cond.type) {
      case 'ALWAYS':
        return 'Always';
      case 'TARGET_IS_CASTING':
        return 'Target is Casting (Interruptible)';
      case 'HP_BELOW_PCT':
        return `HP < ${cond.threshold}%`;
      case 'RESOURCE_ABOVE':
        return `Resource ≥ ${cond.threshold}`;
      case 'ENEMY_COUNT_AT_LEAST':
        return `Active Enemies ≥ ${cond.count}`;
      case 'MISSING_BUFF':
        return `Missing ${localizeBuffName('en', cond.buffId, cond.buffId)}`;
      case 'THREAT_PCT_ABOVE':
        return `Threat ≥ ${cond.threshold}%`;
      case 'SELF_HAS_AGGRO':
        return 'Self Has Aggro';
      case 'PARTY_INJURED_AT_LEAST':
        return `${cond.count}+ Allies < ${cond.hpPct}% HP`;
      case 'NO_CC_ACTIVE':
        return 'No Active CC';
    }
  }
  switch (cond.type) {
    case 'ALWAYS':
      return '始终触发';
    case 'TARGET_IS_CASTING':
      return '目标正在施法（可打断）';
    case 'HP_BELOW_PCT':
      return `生命值 < ${cond.threshold}%`;
    case 'RESOURCE_ABOVE':
      return `资源 ≥ ${cond.threshold}`;
    case 'ENEMY_COUNT_AT_LEAST':
      return `非控场敌人 ≥ ${cond.count}`;
    case 'MISSING_BUFF':
      return `缺少【${localizeBuffName('zh', cond.buffId, cond.buffId)}】`;
    case 'THREAT_PCT_ABOVE':
      return `仇恨占比 ≥ ${cond.threshold}%`;
    case 'SELF_HAS_AGGRO':
      return '自身正承受仇恨(OT)';
    case 'PARTY_INJURED_AT_LEAST':
      return `≥${cond.count}名队友血量 < ${cond.hpPct}%`;
    case 'NO_CC_ACTIVE':
      return '场上尚无控场目标';
  }
}

export const TALENT_BRANCH_ZH: Record<string, string> = {
  Protection: '神圣防护',
  Retribution: '惩戒圣印',
  Holy: '神圣光明',
  Bulwark: '钢铁壁垒',
  Warlord: '武器战神',
  Fury: '狂暴怒火',
  Sentinel: '铁卫哨兵',
  Light: '神圣圣光',
  Lightbearer: '圣光使者',
  Discipline: '戒律冥想',
  Smite: '神圣惩击',
  Radiance: '神圣光辉',
  Pyromancy: '烈焰火法',
  Cryomancy: '极寒冰法',
  Frostweave: '极寒冰法',
  Arcane: '奥术秘法',
  Arcana: '奥术秘法',
  Assassination: '奇袭刺杀',
  Combat: '剑刃战斗',
  Skirmisher: '剑刃战斗',
  Subtlety: '敏锐潜影',
  Marksmanship: '精准射击',
  Beastmaster: '野兽掌控',
  Survival: '荒野生存',
};

export const TALENT_ZH: Record<string, { name: string; desc: string }> = {
  // === 黎明圣骑士 (15) ===
  db_redoubt: { name: '盾牌壁垒', desc: '每级 +8% 护甲与 +5% 耐力。' },
  db_righteous_fury: { name: '正义之怒', desc: '每级 +16% 神圣仇恨制造。' },
  db_ardent_defender: { name: '炽热防御者', desc: '每级 +12% 耐力与 +12% 护甲。' },
  db_sanctuary_bulwark: { name: '王者庇护壁垒', desc: '每级 +14% 护甲、+10% 仇恨与 +6% 耐力。' },
  db_cap_aegis_sovereign: { name: '终极奥义·黎明神盾', desc: '大招强化：+25% 护甲、+20% 耐力并强化【圣盾守护】。' },
  db_divine_intellect: { name: '神圣智慧', desc: '每级 +6% 智力与 +8% 法力回复。' },
  db_illumination: { name: '圣光启迪', desc: '每级 +7% 治疗效果与 +3% 暴击。' },
  db_holy_shock: { name: '神圣震击', desc: '每级 +12% 治疗效果与 +12% 伤害。' },
  db_light_conduit: { name: '圣光道标', desc: '每级 +15% 治疗效果与 +12% 法力回复。' },
  db_cap_solar_nova: { name: '终极奥义·烈阳裁决', desc: '大招强化：+22% 治疗、+15% 智力并强化【圣光审判】。' },
  db_benediction: { name: '祈福圣印', desc: '每级 +6% 力量与 +4% 造成伤害。' },
  db_conviction: { name: '虔诚定罪', desc: '每级 +4% 暴击与 +6% 造成伤害。' },
  db_avenging_wrath: { name: '复仇之怒', desc: '每级 +15% 造成伤害与 +5% 暴击。' },
  db_crusade_zeal: { name: '十字军狂热', desc: '每级 +14% 力量与 +8% 暴击几率。' },
  db_cap_ashbringer: { name: '终极奥义·灰烬觉醒', desc: '大招强化：+28% 伤害、+12% 暴击并点燃【十字军打击】。' },

  // === 先锋战士 (15) ===
  vg_toughness: { name: '坚韧铁皮', desc: '每级 +8% 护甲与 +4% 耐力。' },
  vg_defiance: { name: '不屈挑衅', desc: '每级 +15% 仇恨制造。' },
  vg_fortress: { name: '行走堡垒', desc: '每级 +12% 耐力与 +15% 护甲。' },
  vg_bastion_oath: { name: '钢铁誓约', desc: '每级 +15% 护甲与 +14% 仇恨。' },
  vg_cap_colossus: { name: '终极奥义·山丘天神', desc: '大招强化：+30% 护甲、+22% 耐力并强化【盾墙守护】。' },
  vg_weapon_mastery: { name: '武器大师', desc: '每级 +6% 力量与 +4% 造成伤害。' },
  vg_impale: { name: '穿刺重击', desc: '每级 +4% 暴击几率与 +5% 伤害。' },
  vg_titan_grip: { name: '泰坦重击', desc: '每级 +14% 伤害与 +8% 力量。' },
  vg_mortal_cleave: { name: '致死顺劈', desc: '每级 +12% 力量与 +8% 暴击几率。' },
  vg_cap_bladestorm: { name: '终极奥义·泰坦剑刃风暴', desc: '大招强化：+26% 伤害、+12% 暴击并强化【雷霆一击】。' },
  vg_anger: { name: '怒不可遏', desc: '每级 +15% 命中与受击怒气获取。' },
  vg_cruelty: { name: '残忍嗜血', desc: '每级 +4% 近战暴击几率。' },
  vg_bloodthirst: { name: '势不可挡', desc: '每级 +10% 伤害与 +10% 耐力。' },
  vg_rampage: { name: '狂乱暴怒', desc: '每级 +14% 伤害与 +20% 怒气获取。' },
  vg_cap_recklessness: { name: '终极奥义·鲁莽战吼', desc: '大招强化：+25% 伤害、+15% 暴击并强化【破甲打击】。' },

  // === 圣光牧师 (15) ===
  cl_healing_focus: { name: '圣光专注', desc: '每级 +8% 治疗效果。' },
  cl_inspiration: { name: '神圣灵感', desc: '每级 +4% 法术暴击与 +5% 治疗效果。' },
  cl_seraph: { name: '炽天使合唱', desc: '每级 +15% 治疗效果与 +10% 智力。' },
  cl_wellspring: { name: '圣泉涌流', desc: '每级 +14% 治疗效果与 +12% 精神。' },
  cl_cap_divine_hymn: { name: '终极奥义·神圣赞美诗', desc: '大招强化：+28% 治疗、+15% 回蓝并强化【神圣光辉】。' },
  cl_meditation: { name: '深度冥想', desc: '每级 +14% 精神法力回复。' },
  cl_mental_agility: { name: '心灵澄澈', desc: '每级 +8% 智力与 +8% 精神。' },
  cl_inner_fire: { name: '心灵之火', desc: '每级 +18% 护甲与 +12% 耐力。' },
  cl_pain_suppression: { name: '痛苦压制', desc: '每级 +12% 治疗、+15% 回蓝并 -12% 仇恨。' },
  cl_cap_power_infusion: { name: '终极奥义·能量灌注', desc: '大招强化：+20% 智力、+20% 治疗与 +20% 回蓝。' },
  cl_searing: { name: '灼热圣光', desc: '每级 +8% 神圣伤害。' },
  cl_zeal: { name: '圣光狂热', desc: '每级 +5% 暴击与 +6% 伤害。' },
  cl_wrath: { name: '黎明之怒', desc: '每级 +16% 伤害与 +10% 法力回复。' },
  cl_penance: { name: '烈阳苦修', desc: '每级 +14% 伤害、+10% 治疗与 +6% 暴击。' },
  cl_cap_archangel: { name: '终极奥义·大天使降临', desc: '大招强化：+26% 伤害、+18% 治疗与 +12% 暴击。' },

  // === 奥术法师 (15) ===
  ar_ignite: { name: '烈焰点燃', desc: '每级 +6% 法术伤害。' },
  ar_critical_mass: { name: '临界火焰', desc: '每级 +5% 法术暴击几率。' },
  ar_combustion: { name: '烈阳燃烧', desc: '每级 +15% 法术伤害与 +6% 暴击。' },
  ar_living_bomb: { name: '活体耀斑', desc: '每级 +14% 法术伤害与 +10% 智力。' },
  ar_cap_meteor: { name: '终极奥义·灭世炎爆', desc: '大招强化：+28% 法伤、+14% 暴击并强化【炎爆术】。' },
  ar_ice_shards: { name: '寒冰碎片', desc: '每级 +5% 法术伤害与 +3% 暴击。' },
  ar_winter_chill: { name: '深冬之寒', desc: '每级 +8% 智力。' },
  ar_shatter: { name: '碎冰精通', desc: '每级 +10% 暴击与 +10% 法术伤害。' },
  ar_arctic_winds: { name: '极地寒风', desc: '每级 +14% 法术伤害与 +12% 耐力。' },
  ar_cap_deep_freeze: { name: '终极奥义·冰川风暴', desc: '大招强化：+25% 法伤、+18% 暴击并强化【暴风雪】。' },
  ar_subtlety: { name: '奥术精妙', desc: '每级 -12% 仇恨制造（防止法师 OT！）。' },
  ar_mind: { name: '奥术心智', desc: '每级 +12% 法力回复与 +6% 智力。' },
  ar_power: { name: '奥术强化', desc: '每级 +18% 法术伤害。' },
  ar_ley_surge: { name: '魔网奔涌', desc: '每级 +15% 智力与 +18% 法力回复。' },
  ar_cap_arcane_surge: { name: '终极奥义·星界奇点', desc: '大招强化：+26% 法伤、+25% 回蓝并 -20% 仇恨。' },

  // === 暗影刺客 (15) ===
  sb_malice: { name: '恶意刺杀', desc: '每级 +4% 近战暴击几率。' },
  sb_lethality: { name: '致命毒刃', desc: '每级 +7% 造成伤害。' },
  sb_cold_blood: { name: '冷血处决', desc: '每级 +12% 暴击与 +12% 伤害。' },
  sb_seal_fate: { name: '封印命运', desc: '每级 +14% 敏捷与 +8% 暴击几率。' },
  sb_cap_vendetta: { name: '终极奥义·猩红宿敌', desc: '大招强化：+28% 伤害、+16% 暴击并强化【剔骨】。' },
  sb_precision: { name: '双刃精准', desc: '每级 +7% 敏捷。' },
  sb_aggression: { name: '剑刃节奏', desc: '每级 +6% 伤害与 +4% 耐力。' },
  sb_adrenaline: { name: '冲动锋芒', desc: '每级 +14% 敏捷与 +10% 伤害。' },
  sb_steel_flurry: { name: '钢铁旋风', desc: '每级 +16% 伤害与 +10% 护甲。' },
  sb_cap_killing_spree: { name: '终极奥义·杀戮盛宴', desc: '大招强化：+26% 伤害、+18% 敏捷并强化【剑刃乱舞】。' },
  sb_sleight: { name: '灵巧之手', desc: '每级 -12% 仇恨制造。' },
  sb_elusiveness: { name: '暗影斗篷', desc: '每级 +8% 敏捷与 +10% 护甲。' },
  sb_premed: { name: '暗影宗师', desc: '每级 +15% 伤害与 -15% 仇恨。' },
  sb_shadow_step: { name: '暗影步法', desc: '每级 +15% 敏捷与 +10% 暴击几率。' },
  sb_cap_shadow_dance: { name: '终极奥义·暗影之舞', desc: '大招强化：+28% 伤害、+15% 暴击并 -25% 仇恨。' },

  // === 荒野游侠 (15) ===
  ws_lethal_shots: { name: '致命射击', desc: '每级 +4% 暴击与 +4% 伤害。' },
  ws_mortal_shots: { name: '致死箭术', desc: '每级 +8% 远程伤害。' },
  ws_trueshot: { name: '强击光环专精', desc: '每级 +14% 伤害与 +10% 敏捷。' },
  ws_sniper_focus: { name: '神射手专注', desc: '每级 +14% 敏捷与 +9% 暴击几率。' },
  ws_cap_starfall_volley: { name: '终极奥义·星落齐射', desc: '大招强化：+28% 伤害、+15% 暴击并强化【瞄准射击】。' },
  ws_endurance: { name: '野性羁绊', desc: '每级 +7% 耐力与 +5% 敏捷。' },
  ws_ferocity: { name: '凶暴野性', desc: '每级 +5% 暴击与 +6% 伤害。' },
  ws_bestial_wrath: { name: '狂野怒火', desc: '每级 +16% 伤害与 +8% 耐力。' },
  ws_alpha_call: { name: '狼群领袖', desc: '每级 +15% 敏捷与 +12% 伤害。' },
  ws_cap_stampede: { name: '终极奥义·万兽奔腾', desc: '大招强化：+26% 伤害、+16% 耐力并强化【急速射击】。' },
  ws_pathfinding: { name: '寻路游侠', desc: '每级 +8% 敏捷并 -10% 仇恨。' },
  ws_savage_strikes: { name: '鹰眼洞察', desc: '每级 +5% 暴击与 +10% 护甲。' },
  ws_wyvern_mastery: { name: '荒野猎魂', desc: '每级 +15% 敏捷与 +10% 暴击。' },
  ws_black_arrow: { name: '蚀骨黑箭', desc: '每级 +16% 伤害并 -15% 仇恨。' },
  ws_cap_explosive_shot: { name: '终极奥义·爆裂箭雨', desc: '大招强化：+26% 伤害、+18% 敏捷并 -20% 仇恨。' },
};

export const PRESET_ZH: Record<string, { name: string; desc: string }> = {
  balanced_trinity: {
    name: '经典战法牧均衡',
    desc: '开荒标准配置：兼顾嘲讽、打断、群攻与稳健抬血。',
  },
  boss_interrupt_focus: {
    name: '首领打断攻坚',
    desc: '优先脚踢、盾击与法术反制克制首领灭团技，强化坦克生存。',
  },
  speed_aoe_farm: {
    name: '极速群攻刷怪',
    desc: '优先暴风雪、剑刃乱舞、雷霆一击与惩击，最大化清波速度。',
  },
  aoe_farm_speed: {
    name: '极速群攻刷怪',
    desc: '最大化奉献、雷霆一击、暴风雪、多重射击与剑刃乱舞清怪速度。',
  },
  classic_cc_threat_control: {
    name: '经典控场与仇恨控制',
    desc: '正宗 60 年代 5 人本纪律：副怪变羊/闷棍/冰冻控场、坦克切目标补仇恨、治疗分诊防过量、佯攻/渐隐/假死控仇。',
  },
};

export const NAMED_ITEM_ZH: Record<string, { name: string; procDesc?: string }> = {
  'Emberstone Staff': {
    name: '余烬石法杖',
    procDesc: '施放火球术时有 15% 几率瞬间免费掷出一发炎爆术。',
  },
  "Kragg's Ironwall Bulwark": {
    name: '克拉格的铁壁壁垒',
    procDesc: '被动：所有技能制造的仇恨提高 15%。',
  },
  'Duskfang Dirk': {
    name: '暮牙短刃',
    procDesc: '影袭命中时有 20% 几率返还 20 点能量。',
  },
  'Sunheart Scepter': {
    name: '旭日之心权杖',
    procDesc: '施放快速治疗时有 25% 几率免费附赠一层恢复效果。',
  },
  'Silverwind Recurve Bow': {
    name: '银风反曲神弓',
    procDesc: '被动：所有远程攻击暴击几率提高 8%。',
  },
  'Dawnshire Lighthammer': {
    name: '黎明郡圣光战锤',
    procDesc: '被动：神圣仇恨提高 16%，全暴击几率提高 5%。',
  },
  "Vaelen's Chrono-Signet": {
    name: '维伦的时光徽戒',
    procDesc: '被动：所有攻击与法术暴击几率提高 6%。',
  },
  'Sulfuras Emberhammer': {
    name: '萨弗拉斯·炎魔战锤',
    procDesc: '被动：全暴击几率提高 7%，所有仇恨制造提高 16%。',
  },
  'Frostmaw Scaleblade': {
    name: '霜喉龙鳞剑',
    procDesc: '被动：全攻击与法术暴击几率提高 8%。',
  },
  'Hakkaris Soul-Idol': {
    name: '哈卡里斯的灵魂神像',
    procDesc: '被动：所有攻击与法术暴击几率提高 7%。',
  },
  'Dawnshire Marshal Signet': {
    name: '黎明元帅徽记',
    procDesc: '被动：所有技能制造的仇恨提高 18%。',
  },
  'Sunspire Vanguard Signet': {
    name: '旭日先锋军徽记',
    procDesc: '被动：所有技能制造的仇恨提高 18%。',
  },
  'Ironforge Runed Aegis': {
    name: '铁炉符文圣盾',
    procDesc: '被动：所有技能制造的仇恨提高 20%。',
  },
  'Obsidian Heart Pendant': {
    name: '黑曜之心吊坠',
    procDesc: '被动：全暴击几率提高 8%。',
  },
  'Argent Dawnblade Greatstaff': {
    name: '银色黎明大法杖',
    procDesc: '施放火球术时有 22% 几率瞬间免费掷出一发炎爆术。',
  },
  'Goldbrook Marshal Broadsword': { name: '闪金元帅阔剑' },
  'Abbey Lantern Greatstaff': { name: '修道院圣灯法杖' },
  'Shire-Watcher Recurve Bow': { name: '郡境守望反曲弓' },
  'Runed Astral Staff': { name: '符文星界法杖' },
  'Dawncrest Crusader Maul': { name: '黎明纹章十字军重锤' },
  'Ironcove Twin Fang': { name: '铁湾双牙匕首' },
  'Gilded Dirk': { name: '镀金刺客短刃' },
  'Sunforged Chestplate': { name: '旭日锻造胸甲' },
};

const WORD_ZH: Record<string, string> = {
  // Prefixes
  Chipped: '破损',
  Worn: '陈旧',
  Cracked: '裂纹',
  Rusty: '生锈',
  Rusted: '锈蚀',
  Tattered: '残破',
  Sturdy: '坚固',
  Ironbound: '铁箍',
  Tempered: '精炼',
  Woven: '精织',
  Forged: '锻钢',
  Gilded: '镀金',
  Goldbrook: '闪金',
  Ironcove: '铁湾',
  Dawnshire: '黎明',
  Sunforged: '旭日',
  "Highlord's": '大领主',
  Runebound: '符文秘铸',
  Runeforged: '符文锻造',
  Radiant: '辉光',
  Obsidian: '黑曜',
  Runed: '符文',
  Astral: '星界',
  Dragonslayer: '屠龙',
  // Starter prefixes
  Starter: '新兵',
  Recruit: '见习',
  "Recruit's": '见习',
  "Squire's": '侍从',
  "Acolyte's": '侍僧',
  "Apprentice's": '学徒',
  "Initiate's": '初阶',
  Apprentice: '学徒',
  Novice: '初心',
  Training: '训练',
  Oaken: '橡木',
  Oak: '橡木',
  Ashwood: '梣木',
  Twin: '双锋',
  // Descriptors & compound words
  Dawn: '黎明',
  'Dawn-Hammer': '黎明战锤',
  Dawnbreaker: '破晓',
  Dawnmace: '黎明权锤',
  Nightsteel: '夜钢',
  Silverpine: '银松',
  Silverband: '银纹',
  Kite: '鸢尾',
  Luminous: '辉光',
  Parrying: '格挡',
  Ranger: '游侠',
  Ironcrest: '铁冠',
  Ironclad: '铁甲',
  Sunweave: '日纹',
  Shadowstalker: '影行者',
  Lioncrest: '雄狮',
  Mooncloth: '月布',
  Outrider: '斥候',
  Royal: '皇家',
  Guard: '近卫',
  Starweaver: '织星',
  Mistwalker: '雾行者',
  Bastion: '壁垒',
  Starlight: '星辉',
  Duskhide: '暮皮',
  Steelgrip: '钢握',
  Spellweaver: '织法',
  Quickstrike: '疾袭',
  Acolyte: '侍僧',
  Tracker: '追踪者',
  Vanguard: '先锋',
  Nightrunner: '夜奔',
  Citadel: '王城',
  Sanctum: '圣殿',
  Silentstep: '静步',
  Sunstone: '太阳石',
  Marshal: '元帅',
  Abbey: '修道院',
  Lantern: '圣灯',
  Greatstaff: '大法杖',
  'Shire-Watcher': '郡境守望',
  Dawncrest: '黎明纹章',
  Crusader: '十字军',
  Maul: '重锤',
  Fang: '毒牙',
  // Base item nouns
  Broadblade: '阔刃剑',
  Broadsword: '阔剑',
  Longsword: '长剑',
  Stave: '长杖',
  Staff: '法杖',
  Scepter: '权杖',
  Dagger: '匕首',
  Dirk: '短刃',
  Stiletto: '刺剑',
  Hammer: '战锤',
  Warhammer: '重战锤',
  Longbow: '长弓',
  Shortbow: '短弓',
  Recurve: '反曲弓',
  Bow: '猎弓',
  Quiver: '箭袋',
  Shield: '盾牌',
  Buckler: '圆盾',
  Bulwark: '塔盾',
  Tome: '圣典',
  Libram: '圣契',
  Helm: '头盔',
  Cowl: '法帽',
  Hood: '兜帽',
  Pauldrons: '重护肩',
  Mantle: '披肩',
  Spaulders: '轻护肩',
  Cloak: '披风',
  Drape: '长披肩',
  Cape: '斗篷',
  Breastplate: '胸甲',
  Chestplate: '重胸甲',
  Vestments: '圣袍',
  Tunic: '皮甲衣',
  Jerkin: '皮甲',
  Gauntlets: '铁护手',
  Gloves: '手套',
  Grips: '皮护手',
  Girdle: '重腰带',
  Sash: '丝腰带',
  Belt: '束带',
  Greaves: '铁护腿',
  Trousers: '布长裤',
  Leggings: '皮护腿',
  Sabatons: '板甲战靴',
  Slippers: '法履',
  Boots: '皮靴',
  Signet: '印戒',
  Ring: '指环',
  Band: '秘环',
  Emblem: '纹章',
  Talisman: '护符',
  Medallion: '勋章',
};

const SUFFIX_ZH: Record<string, string> = {
  'of the Bear': '雄熊之',
  'of the Owl': '枭兽之',
  'of the Tiger': '猛虎之',
  'of the Eagle': '雄鹰之',
  'of the Falcon': '猎隼之',
  'of the Gorilla': '巨猿之',
};

export function localizeItemName(lang: Locale, item: Pick<GeneratedItem, 'name' | 'upgradeLevel' | 'slot'>): string {
  const rawName = item.name;
  const upgradeTag = (item.upgradeLevel ?? 0) > 0 ? ` +${item.upgradeLevel}` : '';
  if (lang === 'en') return `${rawName}${upgradeTag}`;

  // Normalize curly apostrophes so Highlord’s === Highlord's
  const normalized = rawName.replace(/[’‘]/g, "'").trim();

  if (NAMED_ITEM_ZH[rawName]) {
    return `${NAMED_ITEM_ZH[rawName].name}${upgradeTag}`;
  }
  if (NAMED_ITEM_ZH[normalized]) {
    return `${NAMED_ITEM_ZH[normalized].name}${upgradeTag}`;
  }

  let working = normalized;
  let zhSuffix = '';
  for (const [enSuf, zhS] of Object.entries(SUFFIX_ZH)) {
    if (working.endsWith(enSuf)) {
      zhSuffix = zhS;
      working = working.slice(0, -enSuf.length).trim();
      break;
    }
  }

  const translatedWords = working
    .split(/\s+/)
    .map((w) => {
      if (WORD_ZH[w]) return WORD_ZH[w];
      // Handle hyphenated words safely
      if (w.includes('-')) {
        return w
          .split('-')
          .map((part) => WORD_ZH[part] ?? '')
          .join('');
      }
      return '';
    })
    .join('');

  // Zero-Latin guarantee: strip any stray ASCII letters and fallback to clean slot name if empty
  const cleanZh = `${zhSuffix}${translatedWords}`.replace(/[A-Za-z'’-]+/g, '').trim();
  const finalName = cleanZh.length >= 2 ? cleanZh : `秘铸${localizeSlot('zh', item.slot)}`;
  return `${finalName}${upgradeTag}`;
}

export function localizeItemProc(lang: Locale, item: Pick<GeneratedItem, 'name' | 'proc'>): string {
  if (!item.proc) return '';
  if (lang === 'zh') {
    const normalized = item.name.replace(/[’‘]/g, "'").trim();
    const mapped = NAMED_ITEM_ZH[item.name]?.procDesc ?? NAMED_ITEM_ZH[normalized]?.procDesc;
    if (mapped) return mapped;
    // Generic fallback translation for any proc effects
    const parts: string[] = [];
    if (item.proc.threatBonusPct) parts.push(`仇恨制造 +${item.proc.threatBonusPct}%`);
    if (item.proc.critBonusPct) parts.push(`全暴击几率 +${item.proc.critBonusPct}%`);
    if (item.proc.bonusEnergy) parts.push(`触发返还 ${item.proc.bonusEnergy} 点能量`);
    if (parts.length > 0) return `被动特效：${parts.join('，')}。`;
    return '史诗秘法触发特效。';
  }
  return item.proc.description;
}

export function localizeFactionRelic(
  lang: Locale,
  relic: { name: string; slot: EquipSlot; proc: { description: string; threatBonusPct?: number; critBonusPct?: number } },
): { name: string; procDesc: string } {
  if (lang === 'en') {
    return { name: relic.name, procDesc: relic.proc.description };
  }
  return {
    name: localizeItemName('zh', { name: relic.name, slot: relic.slot }),
    procDesc: localizeItemProc('zh', { name: relic.name, proc: { id: 'relic', chance: 1, ...relic.proc } }),
  };
}

export const ENCHANT_LOCALE: Record<string, { en: { name: string; desc: string }; zh: { name: string; desc: string } }> = {
  enchant_crusader: {
    en: { name: 'Crusader', desc: '+18 Strength & +12 Stamina' },
    zh: { name: '十字军', desc: '+18 力量，+12 耐力' },
  },
  enchant_spellpower: {
    en: { name: 'Major Spellpower', desc: '+22 Intellect & +12 Spirit' },
    zh: { name: '强效法术能量', desc: '+22 智力，+12 精神' },
  },
  enchant_mongoose: {
    en: { name: 'Mongoose', desc: '+22 Agility & +10 Stamina' },
    zh: { name: '猫鼬', desc: '+22 敏捷，+10 耐力' },
  },
  enchant_titan_guard: {
    en: { name: "Titan's Ward", desc: '+24 Stamina & +180 Armor' },
    zh: { name: '泰坦守护', desc: '+24 耐力，+180 护甲' },
  },
};

export function localizeEnchant(lang: Locale, enchantId: string): { name: string; desc: string } {
  const entry = ENCHANT_LOCALE[enchantId];
  if (!entry) return { name: enchantId, desc: '' };
  return entry[lang];
}

export const FLASK_LOCALE: Record<string, { en: { name: string; desc: string }; zh: { name: string; desc: string } }> = {
  flask_titans: {
    en: { name: 'Flask of the Titans', desc: '+18% Party Max HP & +12% Armor for 10m' },
    zh: { name: '泰坦合剂', desc: '全队最大生命值 +18%，护甲 +12%（持续10分钟）' },
  },
  flask_supreme_power: {
    en: { name: 'Flask of Supreme Power', desc: '+20% Party Damage & Healing for 10m' },
    zh: { name: '超级能量合剂', desc: '全队伤害与治疗效果 +20%（持续10分钟）' },
  },
  elixir_mongoose: {
    en: { name: 'Elixir of the Mongoose', desc: '+10% Party Critical Strike Chance for 10m' },
    zh: { name: '猫鼬药剂', desc: '全队物理与法术暴击率 +10%（持续10分钟）' },
  },
  inn_feast: {
    en: { name: "Innkeeper's Hearth Feast", desc: '+30% XP & +30% Gold Gain for 10m' },
    zh: { name: '旅店炉石盛宴', desc: '全队经验获取 +30%，金币掉落 +30%（持续10分钟）' },
  },
};

export function localizeFlask(lang: Locale, flaskId: string): { name: string; desc: string } {
  const entry = FLASK_LOCALE[flaskId];
  if (!entry) return { name: flaskId, desc: '' };
  return entry[lang];
}

export const FACTION_LOCALE: Record<string, { en: { name: string; desc: string }; zh: { name: string; desc: string } }> = {
  sunspire_vanguard: {
    en: { name: 'Sunspire Vanguard', desc: 'Defenders of Sunspire Woods & Westfall Plains.' },
    zh: { name: '旭日先锋军', desc: '守卫旭日林地与西荒原野的王国前哨军团。' },
  },
  emerald_expedition: {
    en: { name: 'Emerald Expedition', desc: 'Explorers braving Stranglethorn Wilds & the Sunken Ziggurat.' },
    zh: { name: '翡翠远征队', desc: '深入荆棘荒野与沉没神庙的先遣学者与猎手。' },
  },
  ironforge_hearthguard: {
    en: { name: 'Ironforge Hearthguard', desc: 'Dwarven defenders of Frostpeak Crags & Frostcrown Sanctum.' },
    zh: { name: '铁炉炉卫', desc: '镇守霜峰雪岭与霜冠圣殿的矮人符文铁卫。' },
  },
  argent_dawnblade: {
    en: { name: 'Argent Dawnblade', desc: 'Champions assaulting Ashen Wastes, Dragonspine & Molten Sanctum.' },
    zh: { name: '银色黎明之刃', desc: '远征灰烬焦土、龙脊堡垒与熔火圣殿的传奇誓言骑士团。' },
  },
};

export function localizeFaction(lang: Locale, factionId: string): { name: string; desc: string } {
  const entry = FACTION_LOCALE[factionId];
  if (!entry) return { name: factionId, desc: '' };
  return entry[lang];
}

export function localizeStanding(lang: Locale, standing: string): string {
  if (lang === 'en') return standing;
  const map: Record<string, string> = {
    Neutral: '中立',
    Friendly: '友善',
    Honored: '尊敬',
    Revered: '崇敬',
    Exalted: '崇拜',
  };
  return map[standing] ?? standing;
}

export const GUILD_PERK_LOCALE: Record<
  GuildPerkId,
  {
    en: { name: string; desc: string; shortBonus: (rank: number) => string };
    zh: { name: string; desc: string; shortBonus: (rank: number) => string };
  }
> = {
  fast_track: {
    en: {
      name: 'Fast Track',
      desc: '+6% Party Combat & Quest XP per rank.',
      shortBonus: (r) => `+${r * 6}% XP`,
    },
    zh: {
      name: '快速通道',
      desc: '每级提高全队战斗与任务经验获取 +6%。',
      shortBonus: (r) => `+${r * 6}% 经验`,
    },
  },
  cash_flow: {
    en: {
      name: 'Cash Flow',
      desc: '+8% Gold from kills, salvage, quests & gathering missions per rank.',
      shortBonus: (r) => `+${r * 8}% Gold`,
    },
    zh: {
      name: '财源滚滚',
      desc: '每级提高击杀、分解、任务与采集任务的金币收益 +8%。',
      shortBonus: (r) => `+${r * 8}% 金币`,
    },
  },
  guild_war_banner: {
    en: {
      name: 'Guild War Banner',
      desc: '+4% Party Max HP, Damage & Healing per rank.',
      shortBonus: (r) => `+${r * 4}% Combat`,
    },
    zh: {
      name: '公会战旗',
      desc: '每级提高全队最大生命值、伤害与治疗效果 +4%。',
      shortBonus: (r) => `+${r * 4}% 战力`,
    },
  },
  arcane_reclamation: {
    en: {
      name: 'Arcane Reclamation',
      desc: '+12% Arcane Dust from salvaging & gathering missions per rank.',
      shortBonus: (r) => `+${r * 12}% Dust`,
    },
    zh: {
      name: '奥术回收',
      desc: '每级提高分解装备与采集任务的奥术之尘产出 +12%。',
      shortBonus: (r) => `+${r * 12}% 魔尘`,
    },
  },
  for_great_justice: {
    en: {
      name: 'For Great Justice',
      desc: '+10% Reputation gained with all four factions per rank.',
      shortBonus: (r) => `+${r * 10}% Rep`,
    },
    zh: {
      name: '为了正义',
      desc: '每级提高四大阵营所有声望获取速度 +10%。',
      shortBonus: (r) => `+${r * 10}% 声望`,
    },
  },
  bountiful_harvest: {
    en: {
      name: 'Bountiful Harvest',
      desc: '-8% Gathering Mission duration & +10% Mission yields per rank.',
      shortBonus: (r) => `-${r * 8}% Time / +${r * 10}% Yield`,
    },
    zh: {
      name: '丰饶采集',
      desc: '每级缩短采集任务耗时 -8% 并提升采集产出 +10%。',
      shortBonus: (r) => `-${r * 8}% 耗时 / +${r * 10}% 产出`,
    },
  },
};

export function localizeGuildPerk(lang: Locale, perkId: GuildPerkId) {
  return GUILD_PERK_LOCALE[perkId][lang];
}

export function localizeSpecialty(lang: Locale, spec: GatheringSpecialty): string {
  const map: Record<GatheringSpecialty, [string, string]> = {
    MINING: ['Mining', '采矿'],
    HERBALISM: ['Herbalism', '草药学'],
    ENCHANTING: ['Enchanting', '附魔萃取'],
    SCOUTING: ['Scouting', '荒野斥候'],
    EXPEDITION: ['All Specialties', '全能远征'],
  };
  return lang === 'zh' ? map[spec][1] : map[spec][0];
}

export const GATHERING_MISSION_LOCALE: Record<
  string,
  { en: { name: string; desc: string }; zh: { name: string; desc: string } }
> = {
  mis_copper_vein: {
    en: {
      name: 'Copper Vein Excavation',
      desc: 'Prospect rich Sunspire ore seams for quick Gold, Arcane Dust, and Vanguard standing.',
    },
    zh: {
      name: '铜矿脉勘探',
      desc: '开采旭日林地浅层富矿脉，快速获取金币、奥术之尘与先锋军声望。',
    },
  },
  mis_sunleaf_herbs: {
    en: {
      name: 'Sunleaf Herb Foraging',
      desc: 'Harvest dew-kissed alchemy blossoms across Sunspire glades for strong faction rep.',
    },
    zh: {
      name: '旭日草采摘',
      desc: '在旭日林间采集晨露炼金草药，赢得丰厚先锋军声望与金币。',
    },
  },
  mis_leyline_siphon: {
    en: {
      name: 'Leyline Shard Siphon',
      desc: 'Distill pure Arcane Dust from ancient jungle obelisks along Stranglethorn.',
    },
    zh: {
      name: '魔网碎片汲取',
      desc: '从荆棘荒野的远古方尖碑中提炼高纯度奥术之尘。',
    },
  },
  mis_wilds_pelts: {
    en: {
      name: 'Stranglethorn Trophy Hunt',
      desc: 'Track rare beasts and sunken caches for Gold, Expedition rep, and gear drops.',
    },
    zh: {
      name: '荆棘荒野狩猎',
      desc: '追踪珍稀野兽与丛林密藏，带回金币、远征声望与精良装备。',
    },
  },
  mis_frostcore_haul: {
    en: {
      name: 'Frostcore Mithril Haul',
      desc: 'Deep-delve Frostpeak tunnels for high-yield Gold, Dust, and Hearthguard rep.',
    },
    zh: {
      name: '霜核秘银矿运',
      desc: '深入霜峰雪岭矿道运出秘银与霜核，斩获海量金币与铁炉炉卫声望。',
    },
  },
  mis_molten_salvage: {
    en: {
      name: 'Molten Reliquary Expedition',
      desc: 'Retrieve scorched volcanic relics with a guaranteed Rare+ gear haul and Dawnblade rep.',
    },
    zh: {
      name: '熔火遗物远征',
      desc: '深入火山裂隙打捞远古遗物，必定带回精良以上装备与银色黎明声望。',
    },
  },
};

export function localizeGatheringMission(lang: Locale, missionId: string): { name: string; desc: string } {
  const entry = GATHERING_MISSION_LOCALE[missionId];
  if (!entry) return { name: missionId, desc: '' };
  return entry[lang];
}
