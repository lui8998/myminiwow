import * as THREE from 'three';
import { localizeEnemyName, localizeHeroName, localizeSkillName, type Locale } from '../i18n/locale';
import type { FellowPlayerState } from '../sim/systems/fellowPlayersEngine';
import type { Role, SimSnapshot, UnitState } from '../sim/types';

export type FloatingTextKind =
  | 'NORMAL'
  | 'CRIT'
  | 'HEAL'
  | 'ENEMY_HIT'
  | 'INTERRUPT'
  | 'TAUNT'
  | 'DODGE'
  | 'LEVEL_UP'
  | 'PROC';

interface ActiveText {
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  vy: number;
  age: number;
  maxAge: number;
  kind: FloatingTextKind;
  offsetX: number;
}

interface UnitPlate {
  root: HTMLDivElement;
  raidMarkerEl: HTMLDivElement;
  speechBubbleEl: HTMLDivElement;
  otBubbleEl: HTMLDivElement;
  dragonSvg: SVGSVGElement;
  nameRow: HTMLDivElement;
  roleIconWrap: HTMLSpanElement;
  nameEl: HTMLSpanElement;
  hpTrack: HTMLDivElement;
  hpFill: HTMLDivElement;
  resTrack: HTMLDivElement;
  resFill: HTMLDivElement;
  castWrap: HTMLDivElement;
  castFill: HTMLDivElement;
  castLabel: HTMLDivElement;
  // Diff caches to eliminate redundant per-frame DOM mutations
  lastVisualKey: string;
  lastDragonKind: '' | 'GOLD' | 'SILVER';
  lastMarkerKind: RaidMarkerKind | '';
  lastNameText: string;
  lastOtText: string;
  lastHpPct: number;
  lastResPct: number;
  lastCastKey: string;
  lastX: number;
  lastY: number;
  visible: boolean;
}

interface ActivePartySpeech {
  text: string;
  remainingSec: number;
  maxSec: number;
}

interface FellowPlate {
  root: HTMLDivElement;
  guildEl: HTMLSpanElement;
  nameEl: HTMLSpanElement;
  bubbleEl: HTMLDivElement;
  lastTextKey: string;
  lastBubble: string;
  lastX: number;
  lastY: number;
  visible: boolean;
}

export type RaidMarkerKind = 'CIRCLE' | 'SKULL';

export type UnitPlateCategory =
  | 'MAIN_CHARACTER'
  | 'PARTY_MEMBER'
  | 'ENEMY_BOSS_ELITE'
  | 'ENEMY_RARE_ELITE'
  | 'ENEMY_GOLDEN_GOBLIN'
  | 'ENEMY_HOSTILE'
  | 'ENEMY_NEUTRAL';

/**
 * Pure helper for Classic Warcraft Raid Target Markers (大饼 on Main Tank, 骷髅 on Focus Target).
 */
export function resolveRaidMarker(
  unit: UnitState,
  primaryFocusEnemyId: string | null,
  mainTankId: string | null,
): RaidMarkerKind | null {
  if (unit.hp <= 0) return null;
  if (unit.isPlayer) {
    if (unit.id === mainTankId) return 'CIRCLE';
    return null;
  }
  if (primaryFocusEnemyId && unit.id === primaryFocusEnemyId) return 'SKULL';
  return null;
}

/**
 * Pure helper for unit nameplate classification (exported for unit tests).
 * Distinguishes Gold-Dragon Bosses, Silver-Dragon Rare Elites, Golden Treasure Goblins,
 * Hostile Red Mobs, Neutral Yellow Mobs, Main Character, and Party Members.
 */
export function classifyUnitPlate(unit: UnitState): UnitPlateCategory {
  if (unit.isPlayer) {
    return unit.isMainCharacter ? 'MAIN_CHARACTER' : 'PARTY_MEMBER';
  }
  const arch = (unit.archetypeId ?? '').toLowerCase();
  if (
    Boolean(unit.isTreasureGoblin) ||
    arch === 'treasure_goblin' ||
    /treasure_goblin|盗宝哥布林|藏宝地精/i.test(unit.name)
  ) {
    return 'ENEMY_GOLDEN_GOBLIN';
  }
  if (
    Boolean(unit.isBoss) ||
    Boolean(arch.startsWith('boss_'))
  ) {
    return 'ENEMY_BOSS_ELITE';
  }
  const isRare =
    Boolean((unit as { isRareElite?: boolean }).isRareElite) ||
    arch.startsWith('rare_') ||
    /稀有精英|rare/i.test(unit.name);
  if (isRare) {
    return 'ENEMY_RARE_ELITE';
  }
  const isElite =
    Boolean((unit as { isElite?: boolean }).isElite) ||
    unit.maxHp >= 420 ||
    /elite|champion|lord|warlord|foreman|archmage|broodmother|ragnok/i.test(unit.name);
  if (isElite) return 'ENEMY_BOSS_ELITE';

  const hasThreat = Object.values(unit.threatTable).some((v) => v > 0);
  const damaged = unit.hp < unit.maxHp;
  if (hasThreat || damaged || unit.currentTargetId !== null) {
    return 'ENEMY_HOSTILE';
  }
  return 'ENEMY_NEUTRAL';
}

const ROLE_ICON_SVG: Record<Role, string> = {
  TANK: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8 1.2L2.2 3.6V7.8C2.2 11.6 4.7 14.3 8 15.2C11.3 14.3 13.8 11.6 13.8 7.8V3.6L8 1.2Z" fill="#38bdf8" stroke="#08111f" stroke-width="1.3"/><path d="M8 3.0V13.4" stroke="#e0f2fe" stroke-width="1.2"/></svg>`,
  HEALER: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="5.8" y="1.8" width="4.4" height="12.4" rx="1" fill="#4ade80" stroke="#062111" stroke-width="1.2"/><rect x="1.8" y="5.8" width="12.4" height="4.4" rx="1" fill="#4ade80" stroke="#062111" stroke-width="1.2"/></svg>`,
  DPS: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2.8 13.2L13.2 2.8M9.8 2.8H13.2V6.2M13.2 13.2L2.8 2.8M6.2 2.8H2.8V6.2" stroke="#fde047" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

const RAID_MARKER_SVG: Record<RaidMarkerKind, string> = {
  // Classic WoW Orange/Gold Circle (大饼) — Main Tank Anchor!
  CIRCLE: `<svg width="24" height="24" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="14" cy="14" r="12" fill="rgba(251,146,60,0.28)"/><circle cx="14" cy="14" r="9.6" fill="url(#rmCircle)" stroke="#431407" stroke-width="2.2"/><circle cx="14" cy="14" r="5.4" fill="none" stroke="#fef9c3" stroke-width="2.3"/><circle cx="14" cy="14" r="2.1" fill="#fffbeb"/><defs><radialGradient id="rmCircle" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f97316"/><stop offset="100%" stop-color="#c2410c"/></radialGradient></defs></svg>`,
  // Classic WoW Focus Skull (骷髅) — Primary Kill Target!
  SKULL: `<svg width="24" height="24" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="14" cy="14" r="12.5" fill="rgba(220,38,38,0.24)"/><path d="M14 3.2C8.2 3.2 4.5 7.0 4.5 12.1C4.5 15.3 6.2 17.8 8.3 19.2V22.4C8.3 23.3 9.0 24 9.9 24H18.1C19.0 24 19.7 23.3 19.7 22.4V19.2C21.8 17.8 23.5 15.3 23.5 12.1C23.5 7.0 19.8 3.2 14 3.2Z" fill="#ffffff" stroke="#450a0a" stroke-width="2.1"/><circle cx="10.4" cy="12.6" r="2.5" fill="#dc2626"/><circle cx="17.6" cy="12.6" r="2.5" fill="#dc2626"/><path d="M12.5 17.3L14 15.3L15.5 17.3H12.5Z" fill="#1e293b"/><path d="M10.9 20.6V23.4M14 20.6V23.4M17.1 20.6V23.4" stroke="#334155" stroke-width="1.7"/></svg>`,
};

const GOLDEN_DRAGON_BORDER_SVG = `
  <path d="M12 15C6 15 2 11.5 1 6.5C3.8 8.2 6.8 8.4 9.5 6.8C7.8 4.4 8.6 1.8 11.8 1C11 3.6 12.2 5.4 14.8 6.4L19 7.8L16.5 12.5C15 14.2 13.5 15 12 15Z" fill="url(#dragGold)" stroke="#4a2b06" stroke-width="1"/>
  <path d="M128 15C134 15 138 11.5 139 6.5C136.2 8.2 133.2 8.4 130.5 6.8C132.2 4.4 131.4 1.8 128.2 1C129 3.6 127.8 5.4 125.2 6.4L121 7.8L123.5 12.5C125 14.2 126.5 15 128 15Z" fill="url(#dragGold)" stroke="#4a2b06" stroke-width="1"/>
  <rect x="16" y="6" width="108" height="11" rx="2.5" fill="none" stroke="url(#dragGold)" stroke-width="1.8"/>
  <path d="M64 3L70 0.8L76 3L73 6.2H67L64 3Z" fill="#fde047" stroke="#5c3605" stroke-width="0.9"/>
  <defs>
    <linearGradient id="dragGold" x1="0" y1="0" x2="140" y2="16" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#f59e0b"/>
      <stop offset="50%" stop-color="#fef08a"/>
      <stop offset="100%" stop-color="#d97706"/>
    </linearGradient>
  </defs>
`;

const SILVER_DRAGON_BORDER_SVG = `
  <path d="M12 15C6 15 2 11.5 1 6.5C3.8 8.2 6.8 8.4 9.5 6.8C7.8 4.4 8.6 1.8 11.8 1C11 3.6 12.2 5.4 14.8 6.4L19 7.8L16.5 12.5C15 14.2 13.5 15 12 15Z" fill="url(#dragSilver)" stroke="#1e293b" stroke-width="1"/>
  <path d="M128 15C134 15 138 11.5 139 6.5C136.2 8.2 133.2 8.4 130.5 6.8C132.2 4.4 131.4 1.8 128.2 1C129 3.6 127.8 5.4 125.2 6.4L121 7.8L123.5 12.5C125 14.2 126.5 15 128 15Z" fill="url(#dragSilver)" stroke="#1e293b" stroke-width="1"/>
  <rect x="16" y="6" width="108" height="11" rx="2.5" fill="none" stroke="url(#dragSilver)" stroke-width="1.8"/>
  <path d="M64 3L70 0.8L76 3L73 6.2H67L64 3Z" fill="#e2e8f0" stroke="#334155" stroke-width="0.9"/>
  <defs>
    <linearGradient id="dragSilver" x1="0" y1="0" x2="140" y2="16" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#94a3b8"/>
      <stop offset="50%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#64748b"/>
    </linearGradient>
  </defs>
`;

const RESOURCE_COLORS: Record<string, string> = {
  MANA: '#3b82f6',
  RAGE: '#dc2626',
  ENERGY: '#eab308',
  FOCUS: '#f97316',
};

/**
 * Pure-DOM floating combat text & authentic Warcraft 3D-projected Nameplate overlay.
 * - Main Character & 4 Party Teammates: Always-visible high-clarity sky-blue / emerald-gold name,
 *   SVG class-role icon, crisp HP bar + Resource bar, and cast bar.
 * - Fellow Players: Restrained background name + <Guild> tag ONLY (NO bulky HP bar).
 * - Enemies: Neutral yellow slim bar vs Hostile crimson bar, with ornate Golden Dragon relief frame on Elites & Bosses.
 * - Diff-cached DOM updates + reusable Sets to avoid per-frame layout/GC stutter.
 */
export class FloatingTextLayer {
  private container: HTMLElement;
  private texts: ActiveText[] = [];
  private textPool: HTMLDivElement[] = [];
  private plates: Map<string, UnitPlate> = new Map();
  private fellowPlates: Map<string, FellowPlate> = new Map();
  private partySpeeches: Map<string, ActivePartySpeech> = new Map();
  private partySpeechCooldowns: Map<string, number> = new Map();
  private tmpVec = new THREE.Vector3();
  private activeUnitIds: Set<string> = new Set();
  private activeFellowIds: Set<string> = new Set();

  constructor(container: HTMLElement) {
    this.container = container;
  }

  /**
   * Triggers a brief, crisp Warcraft party tactical speech bubble above a hero (rate-limited per hero).
   */
  public triggerPartySpeech(unitId: string, text: string, durationSec = 2.8, force = false): void {
    const cd = this.partySpeechCooldowns.get(unitId) ?? 0;
    if (!force && cd > 0) return;
    this.partySpeeches.set(unitId, { text, remainingSec: durationSec, maxSec: durationSec });
    this.partySpeechCooldowns.set(unitId, 6.5);
  }

  public spawnText(
    worldPos: { x: number; y: number; z: number },
    text: string,
    color: string,
    opts?: { isCrit?: boolean; sizePx?: number; duration?: number },
  ): void {
    if (this.texts.length >= 28) {
      const oldest = this.texts.shift();
      if (oldest) this.recycleTextElement(oldest.el);
    }

    const isCrit = Boolean(opts?.isCrit);
    const sizePx = opts?.sizePx ?? (isCrit ? 20 : 13);
    const maxAge = opts?.duration ?? (isCrit ? 1.15 : 0.85);

    const el = this.textPool.pop() ?? document.createElement('div');
    el.className = 'mmo-text-stroke';
    el.style.position = 'absolute';
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.pointerEvents = 'none';
    el.style.whiteSpace = 'nowrap';
    el.style.fontFamily = "'JetBrains Mono', 'Inter', monospace";
    el.style.fontWeight = isCrit ? '800' : '700';
    el.style.fontSize = `${sizePx}px`;
    el.style.color = color;
    el.style.willChange = 'transform, opacity';
    el.style.zIndex = isCrit ? '18' : '15';
    el.style.opacity = '1';
    el.textContent = text;

    if (!el.parentElement) {
      this.container.appendChild(el);
    } else {
      el.style.display = 'block';
    }

    const jitterX = (Math.random() - 0.5) * (isCrit ? 52 : 36);
    this.texts.push({
      el,
      worldPos: new THREE.Vector3(worldPos.x, worldPos.y + 0.55, worldPos.z),
      vy: isCrit ? 1.55 : 1.15,
      age: 0,
      maxAge,
      kind: isCrit ? 'CRIT' : 'NORMAL',
      offsetX: jitterX,
    });
  }

  public spawn(
    worldX: number,
    worldY: number,
    worldZ: number,
    label: string,
    kind: FloatingTextKind,
  ): void {
    const colorMap: Record<FloatingTextKind, string> = {
      CRIT: '#ffd75e',
      NORMAL: '#f8f4e8',
      HEAL: '#4ade80',
      ENEMY_HIT: '#f87171',
      INTERRUPT: '#38bdf8',
      TAUNT: '#fb923c',
      DODGE: '#cbd5e1',
      LEVEL_UP: '#fde047',
      PROC: '#c084fc',
    };
    const sizeMap: Record<FloatingTextKind, number> = {
      CRIT: 20,
      NORMAL: 13,
      HEAL: 13,
      ENEMY_HIT: 13,
      INTERRUPT: 15,
      TAUNT: 13,
      DODGE: 11,
      LEVEL_UP: 19,
      PROC: 13,
    };
    this.spawnText({ x: worldX, y: worldY, z: worldZ }, label, colorMap[kind], {
      isCrit: kind === 'CRIT' || kind === 'LEVEL_UP',
      sizePx: sizeMap[kind],
      duration: kind === 'LEVEL_UP' ? 1.65 : kind === 'CRIT' ? 1.15 : 0.85,
    });
  }

  private recycleTextElement(el: HTMLDivElement): void {
    el.style.display = 'none';
    if (this.textPool.length < 36) {
      this.textPool.push(el);
    } else {
      el.remove();
    }
  }

  private getOrCreatePlate(unitId: string): UnitPlate {
    const existing = this.plates.get(unitId);
    if (existing) return existing;

    const root = document.createElement('div');
    root.style.position = 'absolute';
    root.style.left = '0px';
    root.style.top = '0px';
    root.style.pointerEvents = 'none';
    root.style.willChange = 'transform';
    root.style.display = 'flex';
    root.style.flexDirection = 'column';
    root.style.alignItems = 'center';
    root.style.gap = '2px';

    const nameRow = document.createElement('div');
    nameRow.style.display = 'flex';
    nameRow.style.alignItems = 'center';
    nameRow.style.gap = '3px';
    nameRow.style.whiteSpace = 'nowrap';

    const roleIconWrap = document.createElement('span');
    roleIconWrap.style.display = 'inline-flex';
    roleIconWrap.style.alignItems = 'center';
    roleIconWrap.style.flexShrink = '0';

    const nameEl = document.createElement('span');
    nameEl.className = 'mmo-text-stroke';
    nameEl.style.fontFamily = "'Inter', sans-serif";
    nameEl.style.fontWeight = '800';
    nameEl.style.letterSpacing = '0.015em';
    nameEl.style.lineHeight = '1';

    nameRow.appendChild(roleIconWrap);
    nameRow.appendChild(nameEl);

    const barStack = document.createElement('div');
    barStack.style.position = 'relative';
    barStack.style.display = 'flex';
    barStack.style.flexDirection = 'column';
    barStack.style.alignItems = 'center';

    const dragonSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    dragonSvg.setAttribute('viewBox', '0 0 140 18');
    dragonSvg.setAttribute('width', '140');
    dragonSvg.setAttribute('height', '18');
    dragonSvg.style.position = 'absolute';
    dragonSvg.style.top = '-5px';
    dragonSvg.style.left = '50%';
    dragonSvg.style.transform = 'translateX(-50%)';
    dragonSvg.style.pointerEvents = 'none';
    dragonSvg.style.display = 'none';
    dragonSvg.innerHTML = GOLDEN_DRAGON_BORDER_SVG;

    const hpTrack = document.createElement('div');
    hpTrack.style.background = 'rgba(8, 10, 15, 0.92)';
    hpTrack.style.borderRadius = '2px';
    hpTrack.style.overflow = 'hidden';
    hpTrack.style.position = 'relative';
    hpTrack.style.zIndex = '1';

    const hpFill = document.createElement('div');
    hpFill.style.height = '100%';
    hpFill.style.width = '100%';
    hpTrack.appendChild(hpFill);

    const resTrack = document.createElement('div');
    resTrack.style.height = '3px';
    resTrack.style.background = 'rgba(8, 10, 15, 0.92)';
    resTrack.style.border = '1px solid rgba(15, 23, 42, 0.9)';
    resTrack.style.borderTop = 'none';
    resTrack.style.borderRadius = '0 0 2px 2px';
    resTrack.style.overflow = 'hidden';
    resTrack.style.display = 'none';

    const resFill = document.createElement('div');
    resFill.style.height = '100%';
    resFill.style.width = '100%';
    resTrack.appendChild(resFill);

    barStack.appendChild(dragonSvg);
    barStack.appendChild(hpTrack);
    barStack.appendChild(resTrack);

    const castWrap = document.createElement('div');
    castWrap.style.width = '88px';
    castWrap.style.height = '11px';
    castWrap.style.background = 'rgba(10, 12, 18, 0.94)';
    castWrap.style.border = '1px solid #f59e0b';
    castWrap.style.borderRadius = '2px';
    castWrap.style.position = 'relative';
    castWrap.style.overflow = 'hidden';
    castWrap.style.display = 'none';

    const castFill = document.createElement('div');
    castFill.style.height = '100%';
    castFill.style.width = '0%';
    castFill.style.background = 'linear-gradient(90deg, #d97706, #fbbf24)';

    const castLabel = document.createElement('div');
    castLabel.className = 'mmo-text-stroke';
    castLabel.style.position = 'absolute';
    castLabel.style.inset = '0';
    castLabel.style.fontSize = '8.5px';
    castLabel.style.lineHeight = '10px';
    castLabel.style.textAlign = 'center';
    castLabel.style.color = '#fffbeb';
    castLabel.style.fontWeight = '700';

    castWrap.appendChild(castFill);
    castWrap.appendChild(castLabel);

    // Raid Target Marker (大饼 on Main Tank, 骷髅 on Focus Target!)
    const raidMarkerEl = document.createElement('div');
    raidMarkerEl.style.display = 'none';
    raidMarkerEl.style.position = 'relative';
    raidMarkerEl.style.zIndex = '65';
    raidMarkerEl.style.marginBottom = '2px';
    raidMarkerEl.style.transform = 'scale(1.22)';
    raidMarkerEl.style.filter = 'drop-shadow(0 2px 5px rgba(0,0,0,0.95))';

    // Warm ornate tactical party speech bubble (auto-fading, non-obstructive)
    const speechBubbleEl = document.createElement('div');
    speechBubbleEl.style.display = 'none';
    speechBubbleEl.style.marginBottom = '3px';
    speechBubbleEl.style.padding = '2px 8px';
    speechBubbleEl.style.borderRadius = '8px';
    speechBubbleEl.style.background = 'linear-gradient(180deg, rgba(28, 22, 16, 0.94) 0%, rgba(16, 13, 10, 0.96) 100%)';
    speechBubbleEl.style.border = '1px solid #d4a442';
    speechBubbleEl.style.boxShadow = '0 2px 10px rgba(0,0,0,0.7)';
    speechBubbleEl.style.color = '#fef3c7';
    speechBubbleEl.style.fontFamily = "'Inter', sans-serif";
    speechBubbleEl.style.fontSize = '10px';
    speechBubbleEl.style.fontWeight = '700';
    speechBubbleEl.style.whiteSpace = 'nowrap';
    speechBubbleEl.style.lineHeight = '1.2';

    // Crisp Comic-Style OT Exclamation Callout Bubble above squishy party members!
    const otBubbleEl = document.createElement('div');
    otBubbleEl.style.display = 'none';
    otBubbleEl.style.marginBottom = '3px';
    otBubbleEl.style.padding = '2px 7px';
    otBubbleEl.style.borderRadius = '8px';
    otBubbleEl.style.background = 'linear-gradient(180deg, #dc2626 0%, #991b1b 100%)';
    otBubbleEl.style.border = '1.5px solid #fde047';
    otBubbleEl.style.boxShadow = '0 2px 8px rgba(0,0,0,0.65)';
    otBubbleEl.style.color = '#fffbeb';
    otBubbleEl.style.fontFamily = "'Inter', sans-serif";
    otBubbleEl.style.fontSize = '10px';
    otBubbleEl.style.fontWeight = '900';
    otBubbleEl.style.letterSpacing = '0.02em';
    otBubbleEl.style.whiteSpace = 'nowrap';
    otBubbleEl.style.lineHeight = '1.15';

    root.appendChild(speechBubbleEl);
    root.appendChild(otBubbleEl);
    root.appendChild(raidMarkerEl);
    root.appendChild(nameRow);
    root.appendChild(barStack);
    root.appendChild(castWrap);
    this.container.appendChild(root);

    const plate: UnitPlate = {
      root,
      raidMarkerEl,
      speechBubbleEl,
      otBubbleEl,
      dragonSvg,
      nameRow,
      roleIconWrap,
      nameEl,
      hpTrack,
      hpFill,
      resTrack,
      resFill,
      castWrap,
      castFill,
      castLabel,
      lastVisualKey: '',
      lastDragonKind: '',
      lastMarkerKind: '',
      lastNameText: '',
      lastOtText: '',
      lastHpPct: -1,
      lastResPct: -1,
      lastCastKey: '',
      lastX: -9999,
      lastY: -9999,
      visible: true,
    };
    this.plates.set(unitId, plate);
    return plate;
  }

  private getOrCreateFellowPlate(fellowId: string): FellowPlate {
    const existing = this.fellowPlates.get(fellowId);
    if (existing) return existing;

    // Ultra-quiet background passerby indicator — ZERO HP bar, ZERO chat bubbles over combat
    const root = document.createElement('div');
    root.style.position = 'absolute';
    root.style.left = '0px';
    root.style.top = '0px';
    root.style.pointerEvents = 'none';
    root.style.willChange = 'transform';
    root.style.display = 'flex';
    root.style.flexDirection = 'column';
    root.style.alignItems = 'center';
    root.style.gap = '1px';
    root.style.zIndex = '3';
    root.style.opacity = '0.42';

    const bubbleEl = document.createElement('div');
    bubbleEl.style.display = 'none';

    const row = document.createElement('div');
    row.className = 'mmo-text-stroke';
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.style.gap = '2px';
    row.style.whiteSpace = 'nowrap';
    row.style.fontFamily = "'Inter', sans-serif";
    row.style.fontSize = '8.5px';
    row.style.fontWeight = '600';
    row.style.lineHeight = '1';

    const guildEl = document.createElement('span');
    guildEl.style.display = 'none';

    const nameEl = document.createElement('span');
    nameEl.style.color = '#94a3b8';

    row.appendChild(guildEl);
    row.appendChild(nameEl);
    root.appendChild(bubbleEl);
    root.appendChild(row);
    this.container.appendChild(root);

    const fp: FellowPlate = {
      root,
      guildEl,
      nameEl,
      bubbleEl,
      lastTextKey: '',
      lastBubble: '',
      lastX: -9999,
      lastY: -9999,
      visible: true,
    };
    this.fellowPlates.set(fellowId, fp);
    return fp;
  }

  public update(
    dtSec: number,
    camera: THREE.Camera,
    width: number,
    height: number,
    snapshot: SimSnapshot | null,
    unitPositions: Map<string, { x: number; y: number; z: number }>,
    showPlates: boolean,
    lang: Locale,
    fellowPositions?: Map<string, { x: number; y: number; z: number }>,
  ): void {
    // 1. Update floating combat numbers
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const item = this.texts[i];
      item.age += dtSec;
      if (item.age >= item.maxAge) {
        this.recycleTextElement(item.el);
        this.texts.splice(i, 1);
        continue;
      }
      item.worldPos.y += item.vy * dtSec;
      const progress = item.age / item.maxAge;
      this.tmpVec.copy(item.worldPos).project(camera);

      if (this.tmpVec.z < -1 || this.tmpVec.z > 1) {
        item.el.style.opacity = '0';
        continue;
      }

      const sx = (this.tmpVec.x * 0.5 + 0.5) * width + item.offsetX;
      const sy = (-this.tmpVec.y * 0.5 + 0.5) * height;
      const scale =
        item.kind === 'CRIT'
          ? progress < 0.16
            ? 1.38 - progress * 1.4
            : 1.05
          : 1.0;
      const alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1;

      item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(2)})`;
      item.el.style.opacity = alpha.toFixed(2);
    }

    if (!snapshot || !showPlates) {
      for (const plate of this.plates.values()) {
        if (plate.visible) {
          plate.root.style.display = 'none';
          plate.visible = false;
        }
      }
      for (const fp of this.fellowPlates.values()) {
        if (fp.visible) {
          fp.root.style.display = 'none';
          fp.visible = false;
        }
      }
      return;
    }

    // Tick party tactical speech bubble timers & per-hero cooldowns
    for (const [uid, cd] of this.partySpeechCooldowns.entries()) {
      const next = cd - dtSec;
      if (next <= 0) this.partySpeechCooldowns.delete(uid);
      else this.partySpeechCooldowns.set(uid, next);
    }
    for (const [uid, sp] of this.partySpeeches.entries()) {
      sp.remainingSec -= dtSec;
      if (sp.remainingSec <= 0) this.partySpeeches.delete(uid);
    }

    this.activeUnitIds.clear();
    const hardTargetId = snapshot.manualControl?.hardTargetId ?? null;
    const isWarRigDeployed = Boolean(snapshot.warRig?.deployed);

    // Determine Main Tank (大饼) and Primary Focus Target (骷髅)
    const mainTankUnit =
      snapshot.party.find((p) => p.hp > 0 && p.role === 'TANK' && p.isMainCharacter) ??
      snapshot.party.find((p) => p.hp > 0 && p.role === 'TANK') ??
      null;
    const mainTankId = mainTankUnit?.id ?? null;

    const livingEnemies = snapshot.enemies.filter((e) => e.hp > 0);
    const primaryFocusEnemy =
      (hardTargetId ? livingEnemies.find((e) => e.id === hardTargetId) : null) ??
      livingEnemies.find((e) => e.isBoss) ??
      livingEnemies.find((e) => (e as { isRareElite?: boolean }).isRareElite) ??
      (mainTankUnit?.currentTargetId
        ? livingEnemies.find((e) => e.id === mainTankUnit.currentTargetId)
        : null) ??
      livingEnemies[0] ??
      null;
    const primaryFocusEnemyId = primaryFocusEnemy?.id ?? null;

    // Track which non-tank party heroes currently have enemy aggro (OT!) for crisp comic exclamation callouts
    const otTargetedIds = new Set<string>();
    for (let i = 0; i < snapshot.enemies.length; i++) {
      const e = snapshot.enemies[i];
      if (e.hp > 0 && e.currentTargetId) {
        otTargetedIds.add(e.currentTargetId);
      }
    }

    const processUnit = (u: UnitState) => {
      if (u.hp <= 0) return;
      if (u.isPlayer && isWarRigDeployed) return;

      const pos = unitPositions.get(u.id);
      if (!pos) return;

      const category = classifyUnitPlate(u);
      const isHardTarget = !u.isPlayer && hardTargetId === u.id;
      const raidMarker = resolveRaidMarker(u, primaryFocusEnemyId, mainTankId);

      // Note: unitPositions.y is already rig.heightOffset (top of character head)
      const yOffset =
        category === 'ENEMY_BOSS_ELITE' || category === 'ENEMY_RARE_ELITE'
          ? 0.52
          : u.isPlayer
          ? 0.34
          : 0.24;

      this.tmpVec.set(pos.x, pos.y + yOffset, pos.z).project(camera);
      if (
        this.tmpVec.z < -1 ||
        this.tmpVec.z > 1 ||
        this.tmpVec.x < -1.12 ||
        this.tmpVec.x > 1.12 ||
        this.tmpVec.y < -1.12 ||
        this.tmpVec.y > 1.12
      ) {
        return;
      }

      this.activeUnitIds.add(u.id);
      const plate = this.getOrCreatePlate(u.id);
      if (!plate.visible) {
        plate.root.style.display = 'flex';
        plate.visible = true;
      }

      const sx = (this.tmpVec.x * 0.5 + 0.5) * width;
      const sy = (-this.tmpVec.y * 0.5 + 0.5) * height;
      if (Math.abs(sx - plate.lastX) > 0.35 || Math.abs(sy - plate.lastY) > 0.35) {
        plate.root.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        plate.lastX = sx;
        plate.lastY = sy;
      }

      // Raid Target Marker (大饼 on Main Tank, 骷髅 on Focus Target!)
      const nextMarker: RaidMarkerKind | '' = raidMarker ?? '';
      if (plate.lastMarkerKind !== nextMarker) {
        plate.lastMarkerKind = nextMarker;
        if (nextMarker) {
          plate.raidMarkerEl.innerHTML = RAID_MARKER_SVG[nextMarker];
          plate.raidMarkerEl.setAttribute('data-raid-marker', nextMarker);
          plate.raidMarkerEl.style.display = 'block';
        } else {
          plate.raidMarkerEl.removeAttribute('data-raid-marker');
          plate.raidMarkerEl.style.display = 'none';
        }
      }

      const rawName = u.isPlayer
        ? localizeHeroName(lang, u.classId, u.name)
        : localizeEnemyName(lang, u.archetypeId, u.name);
      const shortHero = rawName.split(/\s+/)[0] ?? rawName;
      const fullLabel =
        category === 'MAIN_CHARACTER'
          ? `★ ${shortHero}`
          : category === 'PARTY_MEMBER'
          ? shortHero
          : category === 'ENEMY_GOLDEN_GOBLIN'
          ? lang === 'zh'
            ? `✦ 藏宝地精 ${u.level}级`
            : `✦ Goblin Lv.${u.level}`
          : category === 'ENEMY_RARE_ELITE'
          ? lang === 'zh'
            ? `◆ 银龙稀有 ${u.level}级`
            : `◆ Rare Lv.${u.level}`
          : category === 'ENEMY_BOSS_ELITE'
          ? lang === 'zh'
            ? `☠ ${u.level}级`
            : `☠ Lv.${u.level}`
          : lang === 'zh'
          ? `${u.level}级`
          : `Lv.${u.level}`;

      if (plate.lastNameText !== fullLabel) {
        plate.nameEl.textContent = fullLabel;
        plate.lastNameText = fullLabel;
      }

      const hasStagger = !u.isPlayer && Boolean(u.maxStagger && u.maxStagger > 0);
      const isStaggered = Boolean(u.staggeredTicks && u.staggeredTicks > 0);
      const visualKey = `${category}|${u.role}|${u.resourceType}|${isHardTarget ? '1' : '0'}|${hasStagger ? '1' : '0'}|${isStaggered ? '1' : '0'}`;
      if (plate.lastVisualKey !== visualKey) {
        plate.lastVisualKey = visualKey;
        const desiredDragon: '' | 'GOLD' | 'SILVER' =
          category === 'ENEMY_BOSS_ELITE'
            ? 'GOLD'
            : category === 'ENEMY_RARE_ELITE'
            ? 'SILVER'
            : '';
        if (plate.lastDragonKind !== desiredDragon) {
          plate.lastDragonKind = desiredDragon;
          if (desiredDragon === 'GOLD') {
            plate.dragonSvg.innerHTML = GOLDEN_DRAGON_BORDER_SVG;
            plate.dragonSvg.style.display = 'block';
          } else if (desiredDragon === 'SILVER') {
            plate.dragonSvg.innerHTML = SILVER_DRAGON_BORDER_SVG;
            plate.dragonSvg.style.display = 'block';
          } else {
            plate.dragonSvg.style.display = 'none';
          }
        }

        if (category === 'MAIN_CHARACTER') {
          plate.root.style.zIndex = '16';
          plate.roleIconWrap.style.display = 'inline-flex';
          plate.roleIconWrap.innerHTML = ROLE_ICON_SVG[u.role];
          plate.nameEl.style.fontSize = '10.5px';
          plate.nameEl.style.color = '#fde047';
          plate.hpTrack.style.width = '82px';
          plate.hpTrack.style.height = '7px';
          plate.hpTrack.style.border = '1.5px solid #fde047';
          plate.hpFill.style.background = 'linear-gradient(90deg, #16a34a, #4ade80)';
          plate.resTrack.style.display = 'block';
          plate.resTrack.style.width = '82px';
          plate.resFill.style.background = RESOURCE_COLORS[u.resourceType] ?? '#3b82f6';
        } else if (category === 'PARTY_MEMBER') {
          plate.root.style.zIndex = '15';
          plate.roleIconWrap.style.display = 'inline-flex';
          plate.roleIconWrap.innerHTML = ROLE_ICON_SVG[u.role];
          plate.nameEl.style.fontSize = '9.5px';
          plate.nameEl.style.color = '#67e8f9';
          plate.hpTrack.style.width = '72px';
          plate.hpTrack.style.height = '6px';
          plate.hpTrack.style.border = '1px solid #38bdf8';
          plate.hpFill.style.background = 'linear-gradient(90deg, #15803d, #22c55e)';
          plate.resTrack.style.display = 'block';
          plate.resTrack.style.width = '72px';
          plate.resFill.style.background = RESOURCE_COLORS[u.resourceType] ?? '#3b82f6';
        } else if (category === 'ENEMY_RARE_ELITE') {
          // Authentic Silver-Dragon Rare Elite Nameplate!
          plate.root.style.zIndex = isHardTarget ? '15' : '13';
          plate.roleIconWrap.style.display = 'none';
          plate.nameEl.style.fontSize = '10px';
          plate.nameEl.style.color = '#e2e8f0';
          plate.hpTrack.style.width = '106px';
          plate.hpTrack.style.height = '8px';
          plate.hpTrack.style.border = isHardTarget ? '1.5px solid #f8fafc' : '1px solid #94a3b8';
          plate.hpFill.style.background = 'linear-gradient(90deg, #7f1d1d, #dc2626)';
          plate.resTrack.style.display = hasStagger ? 'block' : 'none';
          plate.resTrack.style.width = '106px';
          plate.resFill.style.background = 'linear-gradient(90deg, #64748b, #cbd5e1)';
        } else if (category === 'ENEMY_GOLDEN_GOBLIN') {
          plate.root.style.zIndex = '15';
          plate.roleIconWrap.style.display = 'none';
          plate.nameEl.style.fontSize = '10px';
          plate.nameEl.style.color = '#fef08a';
          plate.hpTrack.style.width = '86px';
          plate.hpTrack.style.height = '7px';
          plate.hpTrack.style.border = '1.5px solid #fde047';
          plate.hpFill.style.background = 'linear-gradient(90deg, #ca8a04, #facc15)';
          plate.resTrack.style.display = 'none';
        } else if (category === 'ENEMY_BOSS_ELITE') {
          plate.root.style.zIndex = isHardTarget ? '14' : '12';
          plate.roleIconWrap.style.display = 'none';
          plate.nameEl.style.fontSize = '10px';
          plate.nameEl.style.color = '#fef08a';
          plate.hpTrack.style.width = '106px';
          plate.hpTrack.style.height = '8px';
          plate.hpTrack.style.border = isHardTarget
            ? '1.5px solid #fde047'
            : '1px solid #d97706';
          plate.hpFill.style.background = 'linear-gradient(90deg, #991b1b, #ef4444)';
          plate.resTrack.style.display = hasStagger ? 'block' : 'none';
          plate.resTrack.style.width = '106px';
          plate.resFill.style.background = isStaggered
            ? 'linear-gradient(90deg, #ef4444, #fde047)'
            : 'linear-gradient(90deg, #b45309, #f59e0b)';
        } else if (category === 'ENEMY_HOSTILE') {
          plate.root.style.zIndex = isHardTarget ? '12' : '9';
          plate.roleIconWrap.style.display = 'none';
          plate.nameEl.style.fontSize = '8.5px';
          plate.nameEl.style.color = isHardTarget ? '#fee2e2' : '#fca5a5';
          plate.hpTrack.style.width = isHardTarget ? '72px' : '60px';
          plate.hpTrack.style.height = isHardTarget ? '6.5px' : '5.5px';
          plate.hpTrack.style.border = isHardTarget
            ? '1.5px solid #fca5a5'
            : '1px solid rgba(220, 38, 38, 0.85)';
          plate.hpFill.style.background = 'linear-gradient(90deg, #b91c1c, #ef4444)';
          plate.resTrack.style.display = 'none';
        } else {
          // Neutral unengaged mob — restrained slim yellow bar
          plate.root.style.zIndex = '7';
          plate.roleIconWrap.style.display = 'none';
          plate.nameEl.style.fontSize = '8.5px';
          plate.nameEl.style.color = '#fde68a';
          plate.hpTrack.style.width = '52px';
          plate.hpTrack.style.height = '4.5px';
          plate.hpTrack.style.border = '1px solid rgba(202, 138, 4, 0.65)';
          plate.hpFill.style.background = '#eab308';
          plate.resTrack.style.display = 'none';
        }
      }

      const hpPct = Math.round(Math.max(0, Math.min(100, (u.hp / Math.max(1, u.maxHp)) * 100)) * 2) / 2;
      if (hpPct !== plate.lastHpPct) {
        plate.hpFill.style.width = `${hpPct}%`;
        plate.lastHpPct = hpPct;
      }

      if (u.isPlayer) {
        const resPct = Math.round(
          Math.max(0, Math.min(100, (u.resource / Math.max(1, u.maxResource)) * 100)) * 2,
        ) / 2;
        if (resPct !== plate.lastResPct) {
          plate.resFill.style.width = `${resPct}%`;
          plate.lastResPct = resPct;
        }
      } else if (hasStagger && u.maxStagger) {
        const stPct = isStaggered
          ? Math.round(Math.min(100, ((u.staggeredTicks ?? 0) / 40) * 100))
          : Math.round(Math.max(0, Math.min(100, ((u.stagger ?? 0) / u.maxStagger) * 100)));
        if (stPct !== plate.lastResPct) {
          plate.resFill.style.width = `${stPct}%`;
          plate.lastResPct = stPct;
        }
      }

      if (u.castState) {
        const pct = Math.round(
          Math.max(0, Math.min(100, ((u.castState.totalTicks - u.castState.remainingTicks) / Math.max(1, u.castState.totalTicks)) * 100)),
        );
        const castKey = `${u.castState.skillId}:${pct}:${u.castState.interruptible ? '1' : '0'}`;
        if (plate.lastCastKey !== castKey) {
          plate.castWrap.style.display = 'block';
          plate.castFill.style.width = `${pct}%`;
          plate.castFill.style.background = u.castState.interruptible
            ? 'linear-gradient(90deg, #b91c1c, #f59e0b)'
            : 'linear-gradient(90deg, #0284c7, #38bdf8)';
          plate.castLabel.textContent = u.castState.interruptible ? '⚡ !' : '✦';
          plate.lastCastKey = castKey;
        }
      } else if (plate.lastCastKey !== '') {
        plate.castWrap.style.display = 'none';
        plate.lastCastKey = '';
      }
      // Comic-crisp OT Exclamation Bubble above ranged/healer heroes when a monster chases them!
      const isOtAlert = u.isPlayer && u.role !== 'TANK' && otTargetedIds.has(u.id);
      const otText = isOtAlert
        ? lang === 'zh'
          ? u.role === 'HEALER'
            ? '! 救命！治疗OT了！'
            : '! 救命！OT了！'
          : u.role === 'HEALER'
          ? '! HELP! HEALER AGGRO!'
          : '! HELP! AGGRO!'
        : '';
      if (plate.lastOtText !== otText) {
        plate.lastOtText = otText;
        if (otText) {
          plate.otBubbleEl.textContent = otText;
          plate.otBubbleEl.style.display = 'block';
        } else {
          plate.otBubbleEl.style.display = 'none';
        }
      }

      // Party Tactical Speech Bubble (shown when no urgent OT bubble is covering the unit)
      const speech = u.isPlayer && !otText ? this.partySpeeches.get(u.id) : undefined;
      if (speech) {
        plate.speechBubbleEl.textContent = speech.text;
        plate.speechBubbleEl.style.display = 'block';
        const fade = speech.remainingSec < 0.45 ? Math.max(0, speech.remainingSec / 0.45) : 1;
        plate.speechBubbleEl.style.opacity = fade.toFixed(2);
      } else if (plate.speechBubbleEl.style.display !== 'none') {
        plate.speechBubbleEl.style.display = 'none';
      }
    };

    for (let i = 0; i < snapshot.party.length; i++) {
      processUnit(snapshot.party[i]);
    }
    for (let i = 0; i < snapshot.enemies.length; i++) {
      processUnit(snapshot.enemies[i]);
    }

    for (const [id, plate] of this.plates) {
      if (!this.activeUnitIds.has(id)) {
        if (plate.visible) {
          plate.root.style.display = 'none';
          plate.visible = false;
        }
      }
    }

    // 3. Restrained Fellow Player Tags (NO HP bar — subtle <Guild> Name + occasional emote bubble)
    this.activeFellowIds.clear();
    const fellows: FellowPlayerState[] = snapshot.fellowRealm?.players ?? [];
    for (let i = 0; i < fellows.length; i++) {
      const f = fellows[i];
      const pos = fellowPositions?.get(f.id) ?? unitPositions.get(f.id);
      if (!pos) continue;

      this.tmpVec.set(pos.x, pos.y + 0.16, pos.z).project(camera);
      if (
        this.tmpVec.z < -1 ||
        this.tmpVec.z > 1 ||
        this.tmpVec.x < -1.1 ||
        this.tmpVec.x > 1.1 ||
        this.tmpVec.y < -1.1 ||
        this.tmpVec.y > 1.1
      ) {
        continue;
      }

      this.activeFellowIds.add(f.id);
      const fp = this.getOrCreateFellowPlate(f.id);
      if (!fp.visible) {
        fp.root.style.display = 'flex';
        fp.visible = true;
      }

      const sx = (this.tmpVec.x * 0.5 + 0.5) * width;
      const sy = (-this.tmpVec.y * 0.5 + 0.5) * height;
      if (Math.abs(sx - fp.lastX) > 0.45 || Math.abs(sy - fp.lastY) > 0.45) {
        fp.root.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        fp.lastX = sx;
        fp.lastY = sy;
      }

      const nText = f.name;
      if (fp.lastTextKey !== nText) {
        fp.nameEl.textContent = nText;
        fp.lastTextKey = nText;
      }
      // Keep battlefield clean — fellow chat stays inside collapsible Realm Chat panel, never over 3D combat
      if (fp.lastBubble !== '') {
        fp.bubbleEl.style.display = 'none';
        fp.lastBubble = '';
      }
    }

    for (const [id, fp] of this.fellowPlates) {
      if (!this.activeFellowIds.has(id) && fp.visible) {
        fp.root.style.display = 'none';
        fp.visible = false;
      }
    }
  }

  public clear(): void {
    for (const item of this.texts) {
      item.el.remove();
    }
    this.texts = [];
    for (const el of this.textPool) {
      el.remove();
    }
    this.textPool = [];
    for (const plate of this.plates.values()) {
      plate.root.remove();
    }
    this.plates.clear();
    for (const fp of this.fellowPlates.values()) {
      fp.root.remove();
    }
    this.fellowPlates.clear();
  }

  public dispose(): void {
    this.clear();
  }
}
