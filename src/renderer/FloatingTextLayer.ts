import * as THREE from 'three';
import { localizeEnemyName, localizeHeroName, localizeSkillName } from '../i18n/locale';
import type { FellowPlayerState } from '../sim/systems/fellowPlayersEngine';
import type { UnitState } from '../sim/types';
import { renderBridge } from '../store/useGameStore';

interface FloatingEntry {
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  elapsed: number;
  duration: number;
  isCrit: boolean;
  driftX: number;
  riseSpeed: number;
  active: boolean;
}

interface PlateNodes {
  root: HTMLDivElement;
  nameEl: HTMLSpanElement;
  hpFill: HTMLDivElement;
  castWrap: HTMLDivElement;
  castFill: HTMLDivElement;
  castLabel: HTMLSpanElement;
  castBadge: HTMLSpanElement;
}

interface FellowPlateNodes {
  root: HTMLDivElement;
  bubbleEl: HTMLDivElement;
  nameEl: HTMLSpanElement;
  guildEl: HTMLSpanElement;
}

const _proj = new THREE.Vector3();

/**
 * Direct-DOM 3D-projected overlay layer for WoW-style Floating Combat Text (FCT),
 * crisp overhead Unit Plates & Cast Bars, and friendly MMO Fellow Player Nameplates + Chat Bubbles.
 * Mutates pooled DOM nodes at 60fps with ZERO React re-renders.
 */
export class FloatingTextLayer {
  private container: HTMLDivElement;
  private fctPool: FloatingEntry[] = [];
  private plates: Map<string, PlateNodes> = new Map();
  private fellowPlates: Map<string, FellowPlateNodes> = new Map();

  constructor(container: HTMLDivElement) {
    this.container = container;

    // Pre-allocate 36 floating combat text nodes
    for (let i = 0; i < 36; i++) {
      const el = document.createElement('div');
      el.style.position = 'absolute';
      el.style.left = '0';
      el.style.top = '0';
      el.style.pointerEvents = 'none';
      el.style.whiteSpace = 'nowrap';
      el.style.fontFamily = '"JetBrains Mono", monospace';
      el.style.fontVariantNumeric = 'tabular-nums';
      el.style.fontWeight = '700';
      el.style.textShadow = '0 2px 4px rgba(0,0,0,0.95), 0 0 8px rgba(0,0,0,0.85)';
      el.style.willChange = 'transform, opacity';
      el.style.display = 'none';
      this.container.appendChild(el);
      this.fctPool.push({
        el,
        worldPos: new THREE.Vector3(),
        elapsed: 0,
        duration: 0.95,
        isCrit: false,
        driftX: 0,
        riseSpeed: 1.5,
        active: false,
      });
    }
  }

  public spawnText(
    worldPos: { x: number; y: number; z: number },
    text: string,
    color: string,
    options: { isCrit?: boolean; sizePx?: number; duration?: number } = {},
  ): void {
    const slot = this.fctPool.find((f) => !f.active) ?? this.fctPool[0];
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = options.duration ?? (options.isCrit ? 1.15 : 0.85);
    slot.isCrit = Boolean(options.isCrit);
    slot.driftX = (Math.random() - 0.5) * 34;
    slot.riseSpeed = options.isCrit ? 48 : 38;
    slot.worldPos.set(worldPos.x, worldPos.y, worldPos.z);

    slot.el.textContent = text;
    slot.el.style.color = color;
    slot.el.style.fontSize = `${options.sizePx ?? (options.isCrit ? 22 : 14)}px`;
    slot.el.style.zIndex = options.isCrit ? '20' : '10';
    slot.el.style.display = 'block';
    slot.el.style.opacity = '1';
  }

  private getOrCreatePlate(unitId: string, isBoss: boolean, isPlayer: boolean): PlateNodes {
    let nodes = this.plates.get(unitId);
    if (nodes) return nodes;

    const root = document.createElement('div');
    root.style.position = 'absolute';
    root.style.left = '0';
    root.style.top = '0';
    root.style.pointerEvents = 'none';
    root.style.willChange = 'transform';
    root.style.width = isBoss ? '156px' : '92px';
    root.style.display = 'flex';
    root.style.flexDirection = 'column';
    root.style.alignItems = 'center';
    root.style.gap = '2px';

    const nameEl = document.createElement('span');
    nameEl.style.fontSize = isBoss ? '11px' : '10px';
    nameEl.style.fontWeight = '700';
    nameEl.style.letterSpacing = '0.02em';
    nameEl.style.color = isBoss ? '#ffd166' : isPlayer ? '#e8e3d5' : '#f8d7da';
    nameEl.style.textShadow = '0 1px 3px rgba(0,0,0,0.95)';
    nameEl.style.whiteSpace = 'nowrap';
    root.appendChild(nameEl);

    const hpTrack = document.createElement('div');
    hpTrack.style.width = '100%';
    hpTrack.style.height = isBoss ? '8px' : '5px';
    hpTrack.style.background = 'rgba(10, 12, 18, 0.88)';
    hpTrack.style.border = isBoss ? '1px solid rgba(200, 155, 60, 0.8)' : '1px solid rgba(255,255,255,0.22)';
    hpTrack.style.borderRadius = '2px';
    hpTrack.style.overflow = 'hidden';

    const hpFill = document.createElement('div');
    hpFill.style.height = '100%';
    hpFill.style.width = '100%';
    hpFill.style.background = isPlayer ? '#38b000' : isBoss ? '#d90429' : '#e03e3e';
    hpTrack.appendChild(hpFill);
    root.appendChild(hpTrack);

    // Cast bar container
    const castWrap = document.createElement('div');
    castWrap.style.width = isBoss ? '164px' : '108px';
    castWrap.style.display = 'none';
    castWrap.style.marginTop = '2px';
    castWrap.style.background = 'rgba(11, 13, 20, 0.94)';
    castWrap.style.borderRadius = '3px';
    castWrap.style.padding = '1px';
    castWrap.style.position = 'relative';

    const castBarTrack = document.createElement('div');
    castBarTrack.style.width = '100%';
    castBarTrack.style.height = '13px';
    castBarTrack.style.background = 'rgba(20, 22, 32, 0.9)';
    castBarTrack.style.position = 'relative';
    castBarTrack.style.overflow = 'hidden';
    castBarTrack.style.borderRadius = '2px';

    const castFill = document.createElement('div');
    castFill.style.height = '100%';
    castFill.style.width = '0%';
    castBarTrack.appendChild(castFill);

    const castOverlay = document.createElement('div');
    castOverlay.style.position = 'absolute';
    castOverlay.style.inset = '0';
    castOverlay.style.display = 'flex';
    castOverlay.style.alignItems = 'center';
    castOverlay.style.justifyContent = 'space-between';
    castOverlay.style.padding = '0 4px';
    castOverlay.style.fontSize = '9px';
    castOverlay.style.fontWeight = '700';
    castOverlay.style.color = '#ffffff';
    castOverlay.style.textShadow = '0 1px 2px rgba(0,0,0,0.95)';

    const castBadge = document.createElement('span');
    castBadge.style.marginRight = '3px';
    const castLabel = document.createElement('span');
    castLabel.style.overflow = 'hidden';
    castLabel.style.textOverflow = 'ellipsis';
    castLabel.style.whiteSpace = 'nowrap';

    castOverlay.appendChild(castBadge);
    castOverlay.appendChild(castLabel);
    castBarTrack.appendChild(castOverlay);
    castWrap.appendChild(castBarTrack);
    root.appendChild(castWrap);

    this.container.appendChild(root);
    nodes = { root, nameEl, hpFill, castWrap, castFill, castLabel, castBadge };
    this.plates.set(unitId, nodes);
    return nodes;
  }

  private getOrCreateFellowPlate(fellowId: string): FellowPlateNodes {
    let nodes = this.fellowPlates.get(fellowId);
    if (nodes) return nodes;

    const root = document.createElement('div');
    root.style.position = 'absolute';
    root.style.left = '0';
    root.style.top = '0';
    root.style.pointerEvents = 'none';
    root.style.willChange = 'transform';
    root.style.display = 'flex';
    root.style.flexDirection = 'column';
    root.style.alignItems = 'center';
    root.style.gap = '1px';
    root.style.zIndex = '8';

    const bubbleEl = document.createElement('div');
    bubbleEl.style.display = 'none';
    bubbleEl.style.marginBottom = '3px';
    bubbleEl.style.padding = '2px 7px';
    bubbleEl.style.borderRadius = '4px';
    bubbleEl.style.background = 'rgba(13, 18, 28, 0.92)';
    bubbleEl.style.border = '1px solid rgba(56, 189, 248, 0.65)';
    bubbleEl.style.color = '#e0f2fe';
    bubbleEl.style.fontSize = '10px';
    bubbleEl.style.fontWeight = '600';
    bubbleEl.style.whiteSpace = 'nowrap';
    bubbleEl.style.boxShadow = '0 2px 6px rgba(0,0,0,0.65)';
    root.appendChild(bubbleEl);

    const nameEl = document.createElement('span');
    nameEl.style.fontSize = '10px';
    nameEl.style.fontWeight = '700';
    nameEl.style.color = '#5eead4';
    nameEl.style.textShadow = '0 1px 3px rgba(0,0,0,0.95)';
    nameEl.style.whiteSpace = 'nowrap';
    root.appendChild(nameEl);

    const guildEl = document.createElement('span');
    guildEl.style.fontSize = '9px';
    guildEl.style.fontWeight = '600';
    guildEl.style.color = '#93c5fd';
    guildEl.style.textShadow = '0 1px 3px rgba(0,0,0,0.95)';
    guildEl.style.whiteSpace = 'nowrap';
    root.appendChild(guildEl);

    this.container.appendChild(root);
    nodes = { root, bubbleEl, nameEl, guildEl };
    this.fellowPlates.set(fellowId, nodes);
    return nodes;
  }

  public update(
    dt: number,
    camera: THREE.Camera,
    width: number,
    height: number,
    unitPositions: Map<string, { x: number; y: number; z: number; unit: UnitState }>,
    showPlates: boolean,
    fellowPositions?: Map<string, { x: number; y: number; z: number; fellow: FellowPlayerState }>,
  ): void {
    // 1. Update Floating Combat Text
    for (const f of this.fctPool) {
      if (!f.active) continue;
      f.elapsed += dt;
      const t = f.elapsed / f.duration;
      if (t >= 1) {
        f.active = false;
        f.el.style.display = 'none';
        continue;
      }

      _proj.copy(f.worldPos).project(camera);
      if (_proj.z < -1 || _proj.z > 1) {
        f.el.style.display = 'none';
        continue;
      }
      f.el.style.display = 'block';
      const sx = (_proj.x * 0.5 + 0.5) * width + f.driftX * t;
      const sy = (-_proj.y * 0.5 + 0.5) * height - f.riseSpeed * t;

      // WoW-style crit pop: 1.6x -> 1.0x quickly, then hold
      let scale = 1.0;
      if (f.isCrit) {
        scale = t < 0.18 ? 1.6 - (t / 0.18) * 0.6 : 1.0;
      }
      const opacity = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;

      f.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(2)})`;
      f.el.style.opacity = opacity.toFixed(2);
    }

    // 2. Update Overhead Unit Nameplates & Cast Bars
    const activeIds = new Set<string>();
    if (showPlates) {
      for (const [id, entry] of unitPositions.entries()) {
        const u = entry.unit;
        if (u.hp <= 0) continue;
        // Show overhead plates for all enemies + any casting player hero
        if (u.isPlayer && !u.castState) continue;

        activeIds.add(id);
        const plate = this.getOrCreatePlate(id, Boolean(u.isBoss), u.isPlayer);

        _proj.set(entry.x, entry.y, entry.z).project(camera);
        if (_proj.z < -1 || _proj.z > 1) {
          plate.root.style.display = 'none';
          continue;
        }
        plate.root.style.display = 'flex';
        const sx = (_proj.x * 0.5 + 0.5) * width;
        const sy = (-_proj.y * 0.5 + 0.5) * height;
        plate.root.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;

        const lang = renderBridge.lang;
        const displayName = u.isPlayer
          ? localizeHeroName(lang, u.classId, u.name)
          : localizeEnemyName(lang, u.archetypeId, u.name);
        const isHardTarget = !u.isPlayer && renderBridge.snapshot?.manualControl.hardTargetId === u.id;
        plate.nameEl.textContent = u.isBoss
          ? `★ ${displayName} (Lv ${u.level})`
          : isHardTarget
          ? `▸ ${displayName} ◂`
          : displayName;
        plate.nameEl.style.color = isHardTarget
          ? '#ffea75'
          : u.isBoss
          ? '#ffd166'
          : u.isPlayer
          ? '#e8e3d5'
          : '#f8d7da';
        const hpPct = Math.max(0, Math.min(100, (u.hp / Math.max(1, u.maxHp)) * 100));
        plate.hpFill.style.width = `${hpPct.toFixed(1)}%`;

        if (u.castState) {
          plate.castWrap.style.display = 'block';
          const progress = Math.max(
            0,
            Math.min(100, ((u.castState.totalTicks - u.castState.remainingTicks) / Math.max(1, u.castState.totalTicks)) * 100),
          );
          plate.castFill.style.width = `${progress.toFixed(1)}%`;
          plate.castLabel.textContent = localizeSkillName(lang, u.castState.skillId, u.castState.skillName);

          if (u.castState.interruptible) {
            plate.castWrap.style.border = '1px solid #ffd166';
            plate.castWrap.style.boxShadow = '0 0 8px rgba(255, 209, 102, 0.55)';
            plate.castFill.style.background = u.isPlayer ? '#38bdf8' : '#f59e0b';
            plate.castBadge.textContent = '✦'; // Glowing Spark = Interruptible
            plate.castBadge.style.color = '#ffd166';
          } else {
            plate.castWrap.style.border = '1px solid #94a3b8';
            plate.castWrap.style.boxShadow = 'none';
            plate.castFill.style.background = '#94a3b8';
            plate.castBadge.textContent = '🛡'; // Shield Icon = Uninterruptible
            plate.castBadge.style.color = '#cbd5e1';
          }
        } else {
          plate.castWrap.style.display = 'none';
        }
      }
    }

    // Remove stale unit plates
    for (const [id, plate] of this.plates.entries()) {
      if (!activeIds.has(id)) {
        plate.root.remove();
        this.plates.delete(id);
      }
    }

    // 3. Update Simulated MMO Fellow Player Nameplates & Speech Bubbles
    const activeFellowIds = new Set<string>();
    if (showPlates && fellowPositions) {
      for (const [id, entry] of fellowPositions.entries()) {
        activeFellowIds.add(id);
        const fp = this.getOrCreateFellowPlate(id);
        _proj.set(entry.x, entry.y, entry.z).project(camera);
        if (_proj.z < -1 || _proj.z > 1) {
          fp.root.style.display = 'none';
          continue;
        }
        fp.root.style.display = 'flex';
        const sx = (_proj.x * 0.5 + 0.5) * width;
        const sy = (-_proj.y * 0.5 + 0.5) * height;
        fp.root.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        fp.nameEl.textContent = `${entry.fellow.name} Lv.${entry.fellow.level}`;
        fp.guildEl.textContent = `<${entry.fellow.guild}>`;
        if (entry.fellow.emoteText) {
          fp.bubbleEl.style.display = 'block';
          fp.bubbleEl.textContent = entry.fellow.emoteText;
        } else {
          fp.bubbleEl.style.display = 'none';
        }
      }
    }
    for (const [id, fp] of this.fellowPlates.entries()) {
      if (!activeFellowIds.has(id)) {
        fp.root.remove();
        this.fellowPlates.delete(id);
      }
    }
  }

  public dispose(): void {
    for (const f of this.fctPool) f.el.remove();
    this.fctPool = [];
    for (const p of this.plates.values()) p.root.remove();
    this.plates.clear();
    for (const fp of this.fellowPlates.values()) fp.root.remove();
    this.fellowPlates.clear();
  }
}
