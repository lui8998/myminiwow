/**
 * Chronicles of Dawnshire (v5.1 Living Realm Edition)
 * Simulated MMO Fellow Players Engine ("同服玩家陪伴系统")
 *
 * Strictly pure TypeScript — ZERO imports from three, react, window, or document.
 * Populates the battlefield with persistent named AI adventurers (<Guild> tags, classes,
 * mounts, roaming paths, combat assists, emergency heals/buffs, and interactive MMO chat).
 */

import type { SeededRNG } from '../rng';
import type { ClassId, UnitState } from '../types';

export type FellowActivity = 'ROAMING' | 'ASSISTING' | 'CAMP_REST' | 'CHEERING';
export type ChatChannel = 'WORLD' | 'SAY' | 'GUILD' | 'PARTY';

export interface FellowPlayerState {
  id: string;
  name: string;
  guild: string;
  classId: ClassId;
  level: number;
  pos: { x: number; z: number };
  targetPos: { x: number; z: number };
  facing: number;
  mounted: boolean;
  activity: FellowActivity;
  assistCooldownTicks: number;
  emoteText: string | null;
  emoteTicks: number;
  attackSwingTicks: number;
}

export interface RealmChatMessage {
  id: string;
  tick: number;
  channel: ChatChannel;
  senderName: string;
  senderGuild?: string;
  senderClass?: ClassId;
  isSelf?: boolean;
  text: string;
}

export interface FellowRealmState {
  players: FellowPlayerState[];
  chat: RealmChatMessage[];
  onlineCount: number;
  nextChatTick: number;
  totalAssists: number;
  chatSeq: number;
}

export interface FellowAssistAction {
  fellowId: string;
  fellowName: string;
  kind: 'HEAL_ALLY' | 'DAMAGE_ENEMY' | 'BUFF_PARTY';
  targetId: string;
  amount: number;
  skillName: string;
  school: 'HOLY' | 'FROST' | 'PHYSICAL' | 'NATURE';
}

interface FellowProfile {
  id: string;
  name: string;
  guild: string;
  classId: ClassId;
  levelDelta: number;
  homePos: { x: number; z: number };
  mountedByDefault: boolean;
}

export const FELLOW_ROSTER: readonly FellowProfile[] = [
  {
    id: 'fellow-paladin',
    name: '圣光阿强',
    guild: '银手骑士团',
    classId: 'DAWNBRINGER',
    levelDelta: 1,
    homePos: { x: -5.2, z: -5.8 },
    mountedByDefault: true,
  },
  {
    id: 'fellow-mage',
    name: '寒冰小雪',
    guild: '暴风城养老院',
    classId: 'ARCANIST',
    levelDelta: 0,
    homePos: { x: 4.8, z: -6.2 },
    mountedByDefault: false,
  },
  {
    id: 'fellow-cleric',
    name: '牧师甜甜',
    guild: '艾尔文钓鱼佬',
    classId: 'CLERIC',
    levelDelta: 1,
    homePos: { x: -6.8, z: 4.2 },
    mountedByDefault: false,
  },
  {
    id: 'fellow-rogue',
    name: '影刃零号',
    guild: '暗影议会',
    classId: 'SHADOWBLADE',
    levelDelta: 2,
    homePos: { x: 6.4, z: 5.4 },
    mountedByDefault: false,
  },
  {
    id: 'fellow-warrior',
    name: '狂战大锤',
    guild: '铁炉堡重工',
    classId: 'VANGUARD',
    levelDelta: 1,
    homePos: { x: -0.8, z: -7.0 },
    mountedByDefault: true,
  },
];

const AMBIENT_CHAT_LINES: Array<{
  channel: ChatChannel;
  fellowIndex: number;
  text: string;
}> = [
  { channel: 'WORLD', fellowIndex: 4, text: '铁深矿井4=1来个暴力奶或输出，战车已加满蓝铁燃料！' },
  { channel: 'SAY', fellowIndex: 2, text: '路过看到你们在拉怪，需要我顺手刷一口圣光术吗？' },
  { channel: 'WORLD', fellowIndex: 1, text: '刚才拍卖行蓝铁矿涨价了，还好早上囤了两车哈哈' },
  { channel: 'SAY', fellowIndex: 0, text: '这波怪伤害挺猛的，记得看红圈按 [Shift] 闪避或者开 [Q] 圣盾！' },
  { channel: 'GUILD', fellowIndex: 3, text: '刚打断了精英怪的暗影读条，爽！大家注意留控制技能' },
  { channel: 'WORLD', fellowIndex: 2, text: '金溪旅店篝火休整能攒双倍经验，血少别硬抗直接坐火堆吃面包~' },
  { channel: 'SAY', fellowIndex: 4, text: '兄弟这身大肩甲帅爆了！一会儿开蒸汽战车一起冲城门！' },
  { channel: 'WORLD', fellowIndex: 0, text: '秘银马刺锻造完了，骑乘冲锋撞飞小怪手感真带劲！' },
  { channel: 'SAY', fellowIndex: 1, text: '寒冰箭支援就绪，谁拉到精英怪喊我一声！' },
];

export function createInitialFellowRealmState(mcLevel: number = 1): FellowRealmState {
  const players: FellowPlayerState[] = FELLOW_ROSTER.map((p) => ({
    id: p.id,
    name: p.name,
    guild: p.guild,
    classId: p.classId,
    level: Math.max(1, mcLevel + p.levelDelta),
    pos: { x: p.homePos.x, z: p.homePos.z },
    targetPos: { x: p.homePos.x, z: p.homePos.z },
    facing: 0,
    mounted: p.mountedByDefault,
    activity: 'ROAMING',
    assistCooldownTicks: 25,
    emoteText: null,
    emoteTicks: 0,
    attackSwingTicks: 0,
  }));

  return {
    players,
    chat: [
      {
        id: 'chat-init-1',
        tick: 0,
        channel: 'WORLD',
        senderName: '圣光阿强',
        senderGuild: '银手骑士团',
        senderClass: 'DAWNBRINGER',
        text: '欢迎来到晨郡！附近几个老哥都在刷怪，扛不住随时喊支援！',
      },
      {
        id: 'chat-init-2',
        tick: 0,
        channel: 'SAY',
        senderName: '牧师甜甜',
        senderGuild: '艾尔文钓鱼佬',
        senderClass: 'CLERIC',
        text: '我就在旁边篝火巡逻，你们残血我会冲过来抬血哦~',
      },
    ],
    onlineCount: 148,
    nextChatTick: 75,
    totalAssists: 0,
    chatSeq: 3,
  };
}

export function normalizeFellowRealmState(
  raw: Partial<FellowRealmState> | undefined | null,
  mcLevel: number = 1,
): FellowRealmState {
  if (!raw || !Array.isArray(raw.players) || raw.players.length === 0) {
    return createInitialFellowRealmState(mcLevel);
  }
  return {
    players: raw.players.map((p) => ({
      ...p,
      pos: { x: p.pos?.x ?? -4, z: p.pos?.z ?? -5 },
      targetPos: { x: p.targetPos?.x ?? -4, z: p.targetPos?.z ?? -5 },
      emoteText: p.emoteText ?? null,
      emoteTicks: p.emoteTicks ?? 0,
      attackSwingTicks: p.attackSwingTicks ?? 0,
    })),
    chat: Array.isArray(raw.chat) ? raw.chat.slice(-24) : [],
    onlineCount: raw.onlineCount ?? 148,
    nextChatTick: raw.nextChatTick ?? 80,
    totalAssists: raw.totalAssists ?? 0,
    chatSeq: raw.chatSeq ?? 10,
  };
}

export function appendRealmChat(
  state: FellowRealmState,
  msg: Omit<RealmChatMessage, 'id'>,
): RealmChatMessage {
  const entry: RealmChatMessage = {
    ...msg,
    id: `chat-${state.chatSeq++}`,
  };
  state.chat.push(entry);
  if (state.chat.length > 26) {
    state.chat.splice(0, state.chat.length - 26);
  }
  return entry;
}

/**
 * Steps all simulated MMO fellow players (roaming, rushing to assist injured heroes or fight elites,
 * casting real supportive heals/spells, and chatting naturally).
 */
export function stepFellowRealmTick(
  state: FellowRealmState,
  tickCount: number,
  party: UnitState[],
  enemies: UnitState[],
  rng: SeededRNG,
  warRigDeployed: boolean,
): FellowAssistAction[] {
  const actions: FellowAssistAction[] = [];
  const mcLevel = Math.max(1, ...party.map((h) => h.level));
  const livingParty = party.filter((h) => h.hp > 0);
  const aliveEnemies = enemies.filter((e) => e.hp > 0);

  // Find most injured party member & primary threat enemy
  const injuredHero = [...livingParty].sort(
    (a, b) => a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp),
  )[0];
  const injuredRatio = injuredHero ? injuredHero.hp / Math.max(1, injuredHero.maxHp) : 1;
  const primaryEnemy = aliveEnemies.find((e) => e.isBoss) ?? aliveEnemies[0] ?? null;

  // Drift online player counter realistically every ~15s
  if (tickCount > 0 && tickCount % 150 === 0) {
    state.onlineCount = Math.max(92, Math.min(268, state.onlineCount + rng.int(-3, 4)));
  }

  for (let i = 0; i < state.players.length; i++) {
    const f = state.players[i];
    f.level = Math.max(1, mcLevel + (FELLOW_ROSTER[i]?.levelDelta ?? 0));
    if (f.assistCooldownTicks > 0) f.assistCooldownTicks -= 1;
    if (f.emoteTicks > 0) {
      f.emoteTicks -= 1;
      if (f.emoteTicks <= 0) f.emoteText = null;
    }
    if (f.attackSwingTicks > 0) f.attackSwingTicks -= 1;

    // Decide whether this fellow player rushes to help!
    const needsHealHelp = injuredHero && injuredRatio < 0.72 && (f.classId === 'CLERIC' || f.classId === 'DAWNBRINGER');
    const wantsCombatHelp = primaryEnemy && (primaryEnemy.isBoss || aliveEnemies.length >= 2 || warRigDeployed);

    if (needsHealHelp && f.assistCooldownTicks <= 0) {
      f.activity = 'ASSISTING';
      f.mounted = false;
      f.targetPos = {
        x: Math.max(-8.2, Math.min(8.2, injuredHero.pos.x - 1.6)),
        z: Math.max(-7.5, Math.min(7.5, injuredHero.pos.z + 1.4)),
      };
      const dist = Math.hypot(f.targetPos.x - f.pos.x, f.targetPos.z - f.pos.z);
      if (dist <= 3.6) {
        const healAmt = Math.max(24, Math.round(injuredHero.maxHp * 0.16));
        f.assistCooldownTicks = 55; // 5.5s CD
        f.attackSwingTicks = 6;
        f.emoteText = '圣光支援！';
        f.emoteTicks = 28;
        state.totalAssists += 1;
        actions.push({
          fellowId: f.id,
          fellowName: f.name,
          kind: 'HEAL_ALLY',
          targetId: injuredHero.id,
          amount: healAmt,
          skillName: f.classId === 'CLERIC' ? '快速治疗(路人支援)' : '圣光闪现(路人支援)',
          school: 'HOLY',
        });
      }
    } else if (wantsCombatHelp && primaryEnemy && (i === 1 || i === 3 || i === 4) && f.assistCooldownTicks <= 0) {
      f.activity = 'ASSISTING';
      const engageDist = f.classId === 'ARCANIST' ? 5.2 : 2.3;
      const dx = primaryEnemy.pos.x - f.pos.x;
      const dz = primaryEnemy.pos.z - f.pos.z;
      const dist = Math.hypot(dx, dz) || 0.01;
      if (dist > engageDist) {
        f.targetPos = {
          x: Math.max(-8.2, Math.min(8.2, primaryEnemy.pos.x - (dx / dist) * (engageDist * 0.8))),
          z: Math.max(-7.5, Math.min(7.5, primaryEnemy.pos.z - (dz / dist) * (engageDist * 0.8))),
        };
      } else {
        f.mounted = false;
        f.facing = Math.atan2(dx, dz);
        const dmgAmt = Math.max(14, Math.round(16 + f.level * 5.2));
        f.assistCooldownTicks = 48 + i * 6;
        f.attackSwingTicks = 6;
        f.emoteText = f.classId === 'ARCANIST' ? '冰箭帮忙！' : '吃我一斧！';
        f.emoteTicks = 22;
        state.totalAssists += 1;
        actions.push({
          fellowId: f.id,
          fellowName: f.name,
          kind: 'DAMAGE_ENEMY',
          targetId: primaryEnemy.id,
          amount: dmgAmt,
          skillName: f.classId === 'ARCANIST' ? '寒冰箭(路人)' : '顺劈斩(路人)',
          school: f.classId === 'ARCANIST' ? 'FROST' : 'PHYSICAL',
        });
      }
    } else {
      // Natural MMO meadow roaming around the perimeter / camp / bridge
      const distToTarget = Math.hypot(f.targetPos.x - f.pos.x, f.targetPos.z - f.pos.z);
      if (distToTarget < 0.45 && rng.chance(0.06)) {
        const home = FELLOW_ROSTER[i]?.homePos ?? { x: -5, z: -5 };
        f.targetPos = {
          x: Math.max(-9.2, Math.min(9.2, home.x + rng.range(-3.4, 3.4))),
          z: Math.max(-7.6, Math.min(6.4, home.z + rng.range(-2.6, 2.6))),
        };
        f.activity = rng.chance(0.18) ? 'CAMP_REST' : 'ROAMING';
        f.mounted = f.activity === 'ROAMING' && (FELLOW_ROSTER[i]?.mountedByDefault ?? false);
      }
    }

    // Smooth steering movement
    const mdx = f.targetPos.x - f.pos.x;
    const mdz = f.targetPos.z - f.pos.z;
    const mdist = Math.hypot(mdx, mdz);
    if (mdist > 0.14) {
      const spd = f.mounted ? 0.56 : 0.34;
      const step = Math.min(mdist, spd);
      f.pos.x += (mdx / mdist) * step;
      f.pos.z += (mdz / mdist) * step;
      f.facing = Math.atan2(mdx, mdz);
    }
  }

  // Periodic lively ambient World/Zone chat
  if (tickCount >= state.nextChatTick) {
    const pick = AMBIENT_CHAT_LINES[rng.int(0, AMBIENT_CHAT_LINES.length - 1)];
    const speaker = state.players[pick.fellowIndex] ?? state.players[0];
    if (speaker) {
      appendRealmChat(state, {
        tick: tickCount,
        channel: pick.channel,
        senderName: speaker.name,
        senderGuild: speaker.guild,
        senderClass: speaker.classId,
        text: pick.text,
      });
      if (pick.channel === 'SAY') {
        speaker.emoteText = pick.text.slice(0, 14) + (pick.text.length > 14 ? '…' : '');
        speaker.emoteTicks = 36;
      }
    }
    state.nextChatTick = tickCount + rng.int(95, 165);
  }

  return actions;
}

/**
 * Processes a player chat message or quick MMO callout, immediately eliciting contextual
 * replies AND in-world assistance/emotes from the simulated fellow players!
 */
export function handlePlayerRealmChat(
  state: FellowRealmState,
  tickCount: number,
  playerName: string,
  playerClass: ClassId,
  rawText: string,
  party: UnitState[],
  rng: SeededRNG,
): { reply: RealmChatMessage; bonusHealAllPct: number } {
  const text = rawText.trim().slice(0, 120);
  appendRealmChat(state, {
    tick: tickCount,
    channel: 'WORLD',
    senderName: playerName,
    senderGuild: '晨郡远征军',
    senderClass: playerClass,
    isSelf: true,
    text,
  });

  const lower = text.toLowerCase();
  let responder = state.players[rng.int(0, state.players.length - 1)];
  let replyText = '收到！兄弟稳住，我在旁边给你压阵！';
  let bonusHealAllPct = 0;

  if (/奶|血|救|heal|死|扛不住/.test(lower)) {
    responder = state.players.find((p) => p.classId === 'CLERIC') ?? state.players[0];
    replyText = '别慌！圣光赞美诗马上到位，快按 [Q] 圣盾减伤！';
    bonusHealAllPct = 0.18;
  } else if (/车|炮|战车|rig|tank|冲/.test(lower)) {
    responder = state.players.find((p) => p.classId === 'VANGUARD') ?? state.players[0];
    replyText = '铁炉堡重工集合！按 [V] 展开蒸汽战车，我给你挡侧翼！';
  } else if (/组|本|boss|111|刷|团/.test(lower)) {
    responder = state.players.find((p) => p.classId === 'DAWNBRINGER') ?? state.players[0];
    replyText = '111 进组！我圣骑能抗能奶，随时可以开怪打 Boss！';
  } else if (/谢|666|牛|帅|赞|gg/.test(lower)) {
    responder = state.players.find((p) => p.classId === 'ARCANIST') ?? state.players[0];
    replyText = '客气啦哈哈，大家同服冒险互相照应，祝早日出橙武！';
  } else if (/马|坐骑|宠|mount|pet/.test(lower)) {
    responder = state.players.find((p) => p.classId === 'SHADOWBLADE') ?? state.players[0];
    replyText = '按 [Z] 上马冲锋超爽的，记得给战马锻造马铠哦！';
  }

  // Move responder toward party & cheer
  const mc = party.find((p) => p.isMainCharacter) ?? party[0];
  if (responder && mc) {
    responder.activity = 'CHEERING';
    responder.targetPos = {
      x: Math.max(-8.2, Math.min(8.2, mc.pos.x - 1.8)),
      z: Math.max(-7.5, Math.min(7.5, mc.pos.z - 2.2)),
    };
    responder.emoteText = replyText.slice(0, 14) + '…';
    responder.emoteTicks = 40;
    responder.assistCooldownTicks = 0; // Immediate next-tick combat assist!
  }

  const reply = appendRealmChat(state, {
    tick: tickCount,
    channel: 'SAY',
    senderName: responder.name,
    senderGuild: responder.guild,
    senderClass: responder.classId,
    text: replyText,
  });

  return { reply, bonusHealAllPct };
}
