/**
 * Procedural 128x128 Painterly Warcraft Icon Generator.
 * Produces rich, beveled metallic-framed spell, class, rune, and loot icons
 * cached as Canvas2D data URLs with zero external image dependencies.
 */

import type { ClassId, DamageSchool, EquipSlot, GeneratedItem, Rarity, SkillDelivery, SkillRuneDef } from '../sim/types';
import {
  getLoadedGameIconImage,
  resolveClassGameIconSvg,
  resolveItemGameIconSvg,
  resolveRuneGameIconSvg,
  resolveSkillGameIconSvg,
  resolveUtilityGameIconSvg,
  setIconCacheInvalidator,
  useGameIconsVersion,
  type RealGameIconId,
} from './GameIconsSvgLoader';

export { useGameIconsVersion };

const iconCache = new Map<string, string>();
setIconCacheInvalidator(() => iconCache.clear());

let svgScratchCanvas: HTMLCanvasElement | null = null;
function drawGameIconSvgMotif(
  ctx: CanvasRenderingContext2D,
  svgId: RealGameIconId,
  palette: { bgDark: string; bgMid: string; bgBright: string; accent: string; highlight: string },
): boolean {
  const img = getLoadedGameIconImage(svgId);
  if (!img || !img.complete || img.naturalWidth === 0) return false;

  if (!svgScratchCanvas && typeof document !== 'undefined') {
    svgScratchCanvas = document.createElement('canvas');
    svgScratchCanvas.width = 128;
    svgScratchCanvas.height = 128;
  }
  const sCtx = svgScratchCanvas?.getContext('2d');
  if (!svgScratchCanvas || !sCtx) return false;

  // Render crisp tinted metallic-painterly gradient silhouette onto scratch buffer
  sCtx.clearRect(0, 0, 128, 128);
  sCtx.globalCompositeOperation = 'source-over';
  sCtx.drawImage(img, 18, 18, 92, 92);

  sCtx.globalCompositeOperation = 'source-in';
  const grad = sCtx.createLinearGradient(18, 16, 110, 112);
  grad.addColorStop(0, palette.highlight);
  grad.addColorStop(0.52, palette.accent);
  grad.addColorStop(1, palette.bgBright);
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  sCtx.globalCompositeOperation = 'source-over';

  // Composite dark grounding shadow + elemental outer glow + crisp artwork onto main icon canvas
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.88)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(svgScratchCanvas, 0, 0);

  ctx.shadowColor = palette.accent;
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 0;
  ctx.drawImage(svgScratchCanvas, 0, 0);

  // Subtle top-left specular highlight rim
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.24;
  ctx.drawImage(svgScratchCanvas, -1.5, -1.5);
  ctx.restore();
  return true;
}

const SCHOOL_PALETTE: Record<
  DamageSchool,
  { bgDark: string; bgMid: string; bgBright: string; accent: string; highlight: string }
> = {
  PHYSICAL: { bgDark: '#1c1714', bgMid: '#4c2c20', bgBright: '#b55632', accent: '#f5b878', highlight: '#fff1d6' },
  FIRE: { bgDark: '#200a06', bgMid: '#7d1f0a', bgBright: '#ef5b1a', accent: '#ffba42', highlight: '#fff4c2' },
  FROST: { bgDark: '#071524', bgMid: '#124675', bgBright: '#3ea8e8', accent: '#9ae4ff', highlight: '#eefaff' },
  ARCANE: { bgDark: '#140b29', bgMid: '#472185', bgBright: '#9d5cff', accent: '#e0aaff', highlight: '#f8ebff' },
  HOLY: { bgDark: '#231a08', bgMid: '#7a5713', bgBright: '#e8b638', accent: '#ffe57f', highlight: '#fffbe6' },
  SHADOW: { bgDark: '#11071a', bgMid: '#3d155c', bgBright: '#8833bf', accent: '#d28eff', highlight: '#f5e1ff' },
  NATURE: { bgDark: '#091b10', bgMid: '#1f5c2d', bgBright: '#4cb553', accent: '#a8f07a', highlight: '#e9ffd6' },
};

const RARITY_BORDER: Record<Rarity, [string, string]> = {
  POOR: ['#6b7280', '#374151'],
  COMMON: ['#d6d3d1', '#78716c'],
  UNCOMMON: ['#22c55e', '#14532d'],
  RARE: ['#3b82f6', '#1e3a8a'],
  EPIC: ['#a855f7', '#581c87'],
  LEGENDARY: ['#ff8c00', '#7c2d12'],
};

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return [canvas, ctx];
}

function drawPainterlyBackdrop(
  ctx: CanvasRenderingContext2D,
  palette: { bgDark: string; bgMid: string; bgBright: string; accent: string; highlight: string },
  rand: () => number,
): void {
  const grad = ctx.createRadialGradient(64, 58, 8, 64, 64, 72);
  grad.addColorStop(0, palette.bgBright);
  grad.addColorStop(0.55, palette.bgMid);
  grad.addColorStop(1, palette.bgDark);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Hand-painted energy brushstroke arcs
  ctx.save();
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    const cx = 64 + (rand() - 0.5) * 32;
    const cy = 64 + (rand() - 0.5) * 32;
    const r = 18 + rand() * 34;
    const a0 = rand() * Math.PI * 2;
    ctx.arc(cx, cy, r, a0, a0 + 0.8 + rand() * 1.4);
    ctx.strokeStyle = i % 2 === 0 ? palette.accent : palette.highlight;
    ctx.globalAlpha = 0.14 + rand() * 0.16;
    ctx.lineWidth = 3 + rand() * 5;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Glowing painterly sparks
  for (let i = 0; i < 14; i++) {
    const x = 14 + rand() * 100;
    const y = 14 + rand() * 100;
    const rad = 1.2 + rand() * 2.4;
    ctx.globalAlpha = 0.25 + rand() * 0.55;
    ctx.fillStyle = i % 3 === 0 ? palette.highlight : palette.accent;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBeveledFrame(ctx: CanvasRenderingContext2D, borderColors?: [string, string]): void {
  const [lightCol, darkCol] = borderColors ?? ['#e7c067', '#5a3d14'];

  // Top glossy sheen
  const sheen = ctx.createLinearGradient(0, 0, 0, 62);
  sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(0.55, 'rgba(255,255,255,0.04)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(6, 6, 116, 56);

  // Inner dark inset shadow
  ctx.strokeStyle = 'rgba(0,0,0,0.72)';
  ctx.lineWidth = 5;
  ctx.strokeRect(7.5, 7.5, 113, 113);

  // Outer metallic bevel border
  const frameGrad = ctx.createLinearGradient(0, 0, 128, 128);
  frameGrad.addColorStop(0, lightCol);
  frameGrad.addColorStop(0.5, darkCol);
  frameGrad.addColorStop(1, lightCol);
  ctx.strokeStyle = frameGrad;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 122, 122);

  // Corner iron-gold rivets
  const corners = [
    [8, 8],
    [120, 8],
    [8, 120],
    [120, 120],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = lightCol;
    ctx.beginPath();
    ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#18120c';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

export type MotifKind =
  | 'HAMMER'
  | 'SWORD'
  | 'HOLY_SWORD_SLASH'
  | 'JUDGEMENT_METEOR'
  | 'CONSECRATION_CRACKS'
  | 'TAUNT_GAUNTLET'
  | 'REBUKE_SHOCK'
  | 'WINGED_SHIELD'
  | 'HOLY_CHALICE'
  | 'FORGED_RUNE_SMITE'
  | 'SPIKED_BUCKLER'
  | 'FORTRESS_SHIELD'
  | 'EMERALD_MEND'
  | 'SHADOW_CLOAK'
  | 'BLIZZARD_STORM'
  | 'PYRO_METEOR'
  | 'HEX_CROWN'
  | 'CRIMSON_FANG'
  | 'WHIRLWIND_BLADES'
  | 'SKULL_DAGGER'
  | 'CROSSHAIR_ARROW'
  | 'VOLLEY_ARROWS'
  | 'FROST_TRAP'
  | 'SHIELD'
  | 'SUNBURST'
  | 'CHALICE'
  | 'FIREBALL'
  | 'FROST_CRYSTAL'
  | 'ARCANE_EYE'
  | 'DAGGERS'
  | 'BOW'
  | 'SERPENT'
  | 'NOVA'
  | 'BEAM'
  | 'LIGHTNING'
  | 'BOOT_KICK'
  | 'HELM'
  | 'SHOULDERS'
  | 'CLOAK'
  | 'CHEST'
  | 'GLOVES'
  | 'WAIST'
  | 'LEGS'
  | 'FEET'
  | 'RING'
  | 'TRINKET'
  | 'STAFF';

function drawMotif(
  ctx: CanvasRenderingContext2D,
  motif: MotifKind,
  palette: { bgDark: string; bgMid: string; bgBright: string; accent: string; highlight: string },
): void {
  ctx.save();
  ctx.translate(64, 64);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = palette.accent;
  ctx.shadowBlur = 12;

  const fillMetal = (c1 = palette.highlight, c2 = palette.accent, c3 = palette.bgMid) => {
    const g = ctx.createLinearGradient(-34, -34, 34, 34);
    g.addColorStop(0, c1);
    g.addColorStop(0.55, c2);
    g.addColorStop(1, c3);
    return g;
  };

  switch (motif) {
    case 'HAMMER': {
      ctx.rotate(-0.62);
      // Haft
      ctx.fillStyle = '#734824';
      ctx.strokeStyle = '#1d1007';
      ctx.lineWidth = 3.5;
      ctx.fillRect(-5, -14, 10, 56);
      ctx.strokeRect(-5, -14, 10, 56);
      // Gilded hammer head
      ctx.fillStyle = fillMetal('#fff9db', '#f5c542', '#7a5210');
      ctx.beginPath();
      ctx.roundRect(-28, -36, 56, 26, 5);
      ctx.fill();
      ctx.stroke();
      // Center holy crest
      ctx.fillStyle = '#fffef0';
      ctx.beginPath();
      ctx.arc(0, -23, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'SWORD': {
      ctx.rotate(0.75);
      ctx.fillStyle = fillMetal('#f8fafc', '#cbd5e1', '#475569');
      ctx.strokeStyle = '#15120f';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, -46);
      ctx.lineTo(10, -28);
      ctx.lineTo(8, 16);
      ctx.lineTo(-8, 16);
      ctx.lineTo(-10, -28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Crossguard
      ctx.fillStyle = '#d9a441';
      ctx.beginPath();
      ctx.roundRect(-22, 14, 44, 8, 3);
      ctx.fill();
      ctx.stroke();
      // Pommel
      ctx.fillStyle = '#5c3317';
      ctx.fillRect(-4.5, 22, 9, 18);
      ctx.strokeRect(-4.5, 22, 9, 18);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 42, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'SHIELD': {
      ctx.fillStyle = fillMetal(palette.highlight, palette.accent, '#3b2b1a');
      ctx.strokeStyle = '#18120c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(32, -26);
      ctx.quadraticCurveTo(30, 18, 0, 42);
      ctx.quadraticCurveTo(-30, 18, -32, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Inner emblem cross
      ctx.strokeStyle = '#1e160d';
      ctx.fillStyle = palette.highlight;
      ctx.lineWidth = 2.5;
      ctx.fillRect(-5, -24, 10, 44);
      ctx.fillRect(-18, -10, 36, 10);
      ctx.strokeRect(-5, -24, 10, 44);
      break;
    }

    case 'SUNBURST': {
      // Radiant golden rays
      ctx.fillStyle = fillMetal('#ffffff', '#fde047', '#b45309');
      ctx.strokeStyle = '#3b2307';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const spikes = 12;
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? 40 : 18;
        const a = (i * Math.PI) / spikes;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'CHALICE': {
      // Glowing Holy Wings + Cross
      ctx.fillStyle = fillMetal('#ffffff', '#fef08a', '#ca8a04');
      ctx.strokeStyle = '#2b1b08';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-40, -14);
      ctx.quadraticCurveTo(-18, -30, -8, -4);
      ctx.lineTo(-8, 12);
      ctx.quadraticCurveTo(-24, 10, -34, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(40, -14);
      ctx.quadraticCurveTo(18, -30, 8, -4);
      ctx.lineTo(8, 12);
      ctx.quadraticCurveTo(24, 10, 34, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Center luminous cross
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6, -34, 12, 68);
      ctx.fillRect(-20, -16, 40, 12);
      ctx.strokeRect(-6, -34, 12, 68);
      break;
    }

    case 'FIREBALL': {
      // Sweeping comet flame tail
      ctx.fillStyle = fillMetal('#fff7c2', '#ff8c24', '#b91c1c');
      ctx.strokeStyle = '#2d0804';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(36, -34);
      ctx.quadraticCurveTo(18, -6, 28, 10);
      ctx.quadraticCurveTo(16, 38, -14, 34);
      ctx.quadraticCurveTo(-40, 26, -30, -4);
      ctx.quadraticCurveTo(-24, -28, 36, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Hot molten core
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(-6, 8, 14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'FROST_CRYSTAL': {
      ctx.strokeStyle = '#e0f7ff';
      ctx.lineWidth = 5;
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -38);
        ctx.moveTo(0, -24);
        ctx.lineTo(-10, -32);
        ctx.moveTo(0, -24);
        ctx.lineTo(10, -32);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = fillMetal('#ffffff', '#7dd3fc', '#0284c7');
      ctx.strokeStyle = '#0c2742';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(14, 0);
      ctx.lineTo(0, 18);
      ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'ARCANE_EYE': {
      ctx.fillStyle = fillMetal('#f5d0fe', '#c084fc', '#581c87');
      ctx.strokeStyle = '#1b072e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-40, 0);
      ctx.quadraticCurveTo(0, -34, 40, 0);
      ctx.quadraticCurveTo(0, 34, -40, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3b0764';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fdf4ff';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'DAGGERS': {
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.rotate(dir * 0.72);
        ctx.fillStyle = fillMetal('#f8fafc', '#a855f7', '#3b0764');
        ctx.strokeStyle = '#14091c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -42);
        ctx.lineTo(8, -16);
        ctx.lineTo(5, 16);
        ctx.lineTo(-5, 16);
        ctx.lineTo(-8, -16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e5b84b';
        ctx.fillRect(-13, 14, 26, 6);
        ctx.fillStyle = '#3b2416';
        ctx.fillRect(-3.5, 20, 7, 16);
        ctx.restore();
      }
      break;
    }

    case 'BOW': {
      ctx.rotate(-0.35);
      // Curved wooden recurve bow
      ctx.strokeStyle = '#d99b43';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(-8, 0, 36, -1.25, 1.25);
      ctx.stroke();
      // Bowstring
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(4, -34);
      ctx.lineTo(-18, 0);
      ctx.lineTo(4, 34);
      ctx.stroke();
      // Glowing arrow
      ctx.strokeStyle = palette.highlight;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.lineTo(38, 0);
      ctx.stroke();
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.moveTo(44, 0);
      ctx.lineTo(28, -9);
      ctx.lineTo(32, 0);
      ctx.lineTo(28, 9);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'SERPENT': {
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(-28, 32);
      ctx.bezierCurveTo(-36, 4, 24, 16, 18, -10);
      ctx.bezierCurveTo(12, -32, -22, -26, 6, -34);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(12, -32, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'NOVA': {
      ctx.strokeStyle = palette.highlight;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
        ctx.lineTo(Math.cos(a) * 40, Math.sin(a) * 40);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'BEAM': {
      ctx.rotate(-0.65);
      ctx.fillStyle = fillMetal('#ffffff', palette.accent, palette.bgBright);
      ctx.beginPath();
      ctx.roundRect(-48, -10, 96, 20, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-46, -4, 92, 8);
      break;
    }

    case 'LIGHTNING': {
      ctx.fillStyle = fillMetal('#ffffff', '#fde047', '#f59e0b');
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(8, -42);
      ctx.lineTo(-18, 2);
      ctx.lineTo(2, 2);
      ctx.lineTo(-10, 42);
      ctx.lineTo(22, -6);
      ctx.lineTo(2, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'BOOT_KICK': {
      ctx.fillStyle = fillMetal('#f59e0b', '#b45309', '#451a03');
      ctx.strokeStyle = '#18100a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-22, -26);
      ctx.lineTo(4, -26);
      ctx.lineTo(8, 6);
      ctx.lineTo(34, 14);
      ctx.lineTo(34, 30);
      ctx.lineTo(-22, 30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Impact shock lines
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(36, -6);
      ctx.lineTo(44, -14);
      ctx.moveTo(40, 8);
      ctx.lineTo(48, 8);
      ctx.stroke();
      break;
    }

    case 'HELM': {
      ctx.fillStyle = fillMetal('#e2e8f0', '#94a3b8', '#334155');
      ctx.strokeStyle = '#12151a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -4, 28, Math.PI, 0);
      ctx.lineTo(28, 24);
      ctx.lineTo(10, 32);
      ctx.lineTo(10, 12);
      ctx.lineTo(-10, 12);
      ctx.lineTo(-10, 32);
      ctx.lineTo(-28, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e1b18';
      ctx.fillRect(-18, -4, 36, 9);
      break;
    }

    case 'CHEST': {
      ctx.fillStyle = fillMetal('#f1f5f9', '#94a3b8', '#334155');
      ctx.strokeStyle = '#12151a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-34, -28);
      ctx.lineTo(-14, -34);
      ctx.lineTo(0, -22);
      ctx.lineTo(14, -34);
      ctx.lineTo(34, -28);
      ctx.lineTo(26, 34);
      ctx.lineTo(-26, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(0, -2, 8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'GLOVES': {
      ctx.fillStyle = fillMetal('#e2e8f0', '#a8a29e', '#44403c');
      ctx.strokeStyle = '#14110f';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-22, -26, 44, 52, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-24, 12, 48, 12);
      ctx.strokeRect(-24, 12, 48, 12);
      break;
    }

    case 'LEGS': {
      ctx.fillStyle = fillMetal('#cbd5e1', '#64748b', '#1e293b');
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-26, -32);
      ctx.lineTo(26, -32);
      ctx.lineTo(22, 34);
      ctx.lineTo(5, 34);
      ctx.lineTo(0, -4);
      ctx.lineTo(-5, 34);
      ctx.lineTo(-22, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'SHOULDERS': {
      // Sculpted Warcraft Twin Pauldrons with golden rim spikes
      ctx.fillStyle = fillMetal('#f8fafc', '#94a3b8', '#334155');
      ctx.strokeStyle = '#12151a';
      ctx.lineWidth = 3.5;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 4, -22);
        ctx.quadraticCurveTo(side * 38, -28, side * 38, 12);
        ctx.quadraticCurveTo(side * 22, 26, side * 6, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#eab308';
        ctx.beginPath();
        ctx.arc(side * 22, -4, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = fillMetal('#f8fafc', '#94a3b8', '#334155');
      }
      break;
    }

    case 'CLOAK': {
      // Flowing royal heraldic cape with golden clasp
      ctx.fillStyle = fillMetal(palette.highlight, palette.bgBright, palette.bgDark);
      ctx.strokeStyle = '#18110c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-18, -34);
      ctx.lineTo(18, -34);
      ctx.quadraticCurveTo(32, -2, 34, 34);
      ctx.lineTo(12, 26);
      ctx.lineTo(0, 38);
      ctx.lineTo(-12, 26);
      ctx.lineTo(-34, 34);
      ctx.quadraticCurveTo(-32, -2, -18, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -26, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'WAIST': {
      // Heavy buckled warbelt
      ctx.fillStyle = fillMetal('#b45309', '#78350f', '#291504');
      ctx.strokeStyle = '#140c05';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-40, -14, 80, 28, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fillMetal('#fef08a', '#f59e0b', '#854d0e');
      ctx.beginPath();
      ctx.roundRect(-16, -20, 32, 40, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'FEET': {
      // Armored Sabatons / Greave Boots
      ctx.fillStyle = fillMetal('#e2e8f0', '#94a3b8', '#334155');
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-20, -34);
      ctx.lineTo(8, -34);
      ctx.lineTo(10, 6);
      ctx.lineTo(34, 14);
      ctx.lineTo(34, 32);
      ctx.lineTo(-22, 32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-20, -12, 28, 8);
      break;
    }

    case 'RING': {
      // Signet Ring with glowing gemstone
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, 8, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 8, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = fillMetal('#ffffff', palette.accent, palette.bgBright);
      ctx.strokeStyle = '#181008';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, -30);
      ctx.lineTo(14, -14);
      ctx.lineTo(0, -2);
      ctx.lineTo(-14, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'TRINKET': {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 4, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = fillMetal('#ffffff', palette.accent, palette.bgBright);
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(14, 4);
      ctx.lineTo(0, 26);
      ctx.lineTo(-14, 4);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'STAFF': {
      ctx.rotate(0.65);
      ctx.fillStyle = '#7c4a21';
      ctx.strokeStyle = '#1c1006';
      ctx.lineWidth = 3;
      ctx.fillRect(-4, -18, 8, 60);
      ctx.strokeRect(-4, -18, 8, 60);
      ctx.fillStyle = fillMetal('#ffffff', palette.accent, palette.bgBright);
      ctx.beginPath();
      ctx.arc(0, -26, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'HOLY_SWORD_SLASH': {
      // Sweeping Crimson-Gold Dawn Cleave Arc + Gleaming Templar Greatsword
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 10;
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(-4, 6, 40, -2.35, -0.35);
      ctx.stroke();
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-4, 6, 40, -2.25, -0.45);
      ctx.stroke();
      ctx.restore();

      ctx.rotate(0.72);
      ctx.fillStyle = fillMetal('#ffffff', '#fef08a', '#b45309');
      ctx.strokeStyle = '#1f1207';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(11, -24);
      ctx.lineTo(8, 18);
      ctx.lineTo(-8, 18);
      ctx.lineTo(-11, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Fuller groove
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(0, 12);
      ctx.stroke();
      // Winged crossguard
      ctx.fillStyle = fillMetal('#fde68a', '#d97706', '#5c2b09');
      ctx.strokeStyle = '#1f1207';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-24, 15);
      ctx.lineTo(24, 15);
      ctx.lineTo(18, 24);
      ctx.lineTo(-18, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Grip & ruby pommel
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(-4.5, 24, 9, 16);
      ctx.strokeRect(-4.5, 24, 9, 16);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 42, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'JUDGEMENT_METEOR': {
      // Celestial Descending Golden War-Hammer Meteor falling from heaven with azure-gold speed streaks
      ctx.save();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 3.5;
      for (const sx of [-28, -14, 14, 28]) {
        ctx.beginPath();
        ctx.moveTo(sx, -48);
        ctx.lineTo(sx * 0.72, -6);
        ctx.stroke();
      }
      ctx.restore();
      // Radiant impact starburst beneath hammer head
      ctx.fillStyle = '#fef08a';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.ellipse(0, 34, 34, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Vertical descending hammer shaft
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#181006';
      ctx.lineWidth = 3.2;
      ctx.fillRect(-4.5, -44, 9, 44);
      ctx.strokeRect(-4.5, -44, 9, 44);
      // Heavy winged judgement warhead pointing down
      ctx.fillStyle = fillMetal('#ffffff', '#fbbf24', '#92400e');
      ctx.beginPath();
      ctx.moveTo(-28, -4);
      ctx.lineTo(28, -4);
      ctx.lineTo(22, 26);
      ctx.lineTo(0, 34);
      ctx.lineTo(-22, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing azure sapphire core inset
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(9, 13);
      ctx.lineTo(0, 24);
      ctx.lineTo(-9, 13);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'CONSECRATION_CRACKS': {
      // Cracked Molten-Gold Runic Earth with glowing lava fissures & floating embers
      ctx.fillStyle = '#291c12';
      ctx.strokeStyle = '#120b06';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 14, 44, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Molten holy cracks radiating from center
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 16;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 5;
      const rays: Array<[number, number, number, number]> = [
        [0, 14, -34, 4],
        [0, 14, 36, 6],
        [0, 14, -22, 32],
        [0, 14, 24, 31],
        [0, 14, -10, -8],
        [0, 14, 14, -6],
      ];
      for (const [x1, y1, x2, y2] of rays) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo((x1 + x2) * 0.5 + 4, (y1 + y2) * 0.5 - 3);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      // Rising golden flames / pillars from the consecrated cracks
      for (const [fx, fy, fh] of [[-22, -2, 28], [0, -10, 38], [22, 0, 26]]) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(fx, fy - fh);
        ctx.quadraticCurveTo(fx + 10, fy - fh * 0.35, fx, fy + 10);
        ctx.quadraticCurveTo(fx - 10, fy - fh * 0.35, fx, fy - fh);
        ctx.fill();
      }
      break;
    }

    case 'TAUNT_GAUNTLET': {
      // Blazing Crimson-Gold Provocation Gauntlet (Hand of Reckoning / Taunt)
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI + (i / 5) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 32, Math.sin(a) * 32 - 4);
        ctx.lineTo(Math.cos(a) * 45, Math.sin(a) * 45 - 4);
        ctx.stroke();
      }
      ctx.fillStyle = fillMetal('#fed7aa', '#ea580c', '#7c2d12');
      ctx.strokeStyle = '#1f0b05';
      ctx.lineWidth = 3.5;
      // Armored palm & wrist
      ctx.beginPath();
      ctx.roundRect(-22, -6, 44, 34, 7);
      ctx.fill();
      ctx.stroke();
      // Raised clenched gauntlet fingers
      for (const fx of [-18, -7, 4, 15]) {
        ctx.beginPath();
        ctx.roundRect(fx - 4.5, -28, 10, 24, 4);
        ctx.fill();
        ctx.stroke();
      }
      // Armored thumb
      ctx.beginPath();
      ctx.roundRect(-30, 0, 12, 18, 4);
      ctx.fill();
      ctx.stroke();
      // Blazing crimson eye/rune in palm
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 10, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'REBUKE_SHOCK': {
      // Shattering Violet-Gold Interrupt Gauntlet & Broken Spell Ring (Rebuke / Counterspell / Shield Bash)
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 34, -0.4, 2.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 34, 2.7, 5.4);
      ctx.stroke();
      // Jagged interrupting golden-cyan lightning bolt slicing clean through the spell ring
      ctx.shadowColor = '#f472b6';
      ctx.shadowBlur = 16;
      ctx.fillStyle = fillMetal('#ffffff', '#e879f9', '#7e22ce');
      ctx.strokeStyle = '#1f0836';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(14, -44);
      ctx.lineTo(-18, -2);
      ctx.lineTo(2, -2);
      ctx.lineTo(-16, 44);
      ctx.lineTo(22, -8);
      ctx.lineTo(2, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'WINGED_SHIELD': {
      // Radiant Sapphire-and-Gold Winged Angelic Paladin Shield (Divine Aegis)
      ctx.fillStyle = fillMetal('#ffffff', '#bae6fd', '#38bdf8');
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 2.8;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 16, -6);
        ctx.quadraticCurveTo(side * 42, -32, side * 46, -12);
        ctx.quadraticCurveTo(side * 40, 2, side * 38, 12);
        ctx.quadraticCurveTo(side * 28, 18, side * 16, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Central azure-gold kite shield
      ctx.fillStyle = fillMetal('#fef9c3', '#f59e0b', '#78350f');
      ctx.strokeStyle = '#1e1307';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.lineTo(26, -24);
      ctx.lineTo(22, 10);
      ctx.quadraticCurveTo(14, 30, 0, 40);
      ctx.quadraticCurveTo(-14, 30, -22, 10);
      ctx.lineTo(-26, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sapphire inner crest + bright white cross
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(17, -18);
      ctx.lineTo(14, 8);
      ctx.quadraticCurveTo(8, 22, 0, 29);
      ctx.quadraticCurveTo(-8, 22, -14, 8);
      ctx.lineTo(-17, -18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -18, 8, 36);
      ctx.fillRect(-12, -5, 24, 8);
      break;
    }

    case 'HOLY_CHALICE': {
      // Radiant Warm-Emerald & Gold Cupped Healing Chalice overflowing with light
      ctx.shadowColor = '#4ade80';
      ctx.shadowBlur = 16;
      // Glowing healing orb levitating above chalice
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(0, -28, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -28, 19, 0.3, Math.PI - 0.3, true);
      ctx.stroke();
      // Golden chalice cup
      ctx.fillStyle = fillMetal('#fef9c3', '#facc15', '#854d0e');
      ctx.strokeStyle = '#291504';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-24, -12);
      ctx.lineTo(24, -12);
      ctx.quadraticCurveTo(22, 14, 0, 18);
      ctx.quadraticCurveTo(-22, 14, -24, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-5, 16, 10, 18);
      ctx.strokeRect(-5, 16, 10, 18);
      ctx.beginPath();
      ctx.roundRect(-20, 32, 40, 10, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'FORGED_RUNE_SMITE': {
      // Mythic Runic Star-Halberd / Arcane-Gold Forged Crest (never duplicates class hammers!)
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 16;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
      // 4-point runic star prism
      ctx.fillStyle = fillMetal('#ffffff', '#e879f9', '#6d28d9');
      ctx.strokeStyle = '#1e0a3c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 40 : 14;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'SPIKED_BUCKLER': {
      ctx.fillStyle = fillMetal('#e2e8f0', '#64748b', '#1e293b');
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.16) * 28, Math.sin(a - 0.16) * 28);
        ctx.lineTo(Math.cos(a) * 44, Math.sin(a) * 44);
        ctx.lineTo(Math.cos(a + 0.16) * 28, Math.sin(a + 0.16) * 28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'FORTRESS_SHIELD': {
      ctx.fillStyle = fillMetal('#cbd5e1', '#475569', '#0f172a');
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-30, -34);
      ctx.lineTo(-14, -34);
      ctx.lineTo(-14, -22);
      ctx.lineTo(14, -22);
      ctx.lineTo(14, -34);
      ctx.lineTo(30, -34);
      ctx.lineTo(30, 26);
      ctx.lineTo(0, 42);
      ctx.lineTo(-30, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'EMERALD_MEND': {
      ctx.fillStyle = fillMetal('#dcfce7', '#22c55e', '#14532d');
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.quadraticCurveTo(32, -14, 18, 28);
      ctx.quadraticCurveTo(0, 40, -18, 28);
      ctx.quadraticCurveTo(-32, -14, 0, -40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(0, 24);
      ctx.moveTo(-14, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      break;
    }

    case 'SHADOW_CLOAK': {
      ctx.fillStyle = fillMetal('#e9d5ff', '#6b21a8', '#1e0b36');
      ctx.strokeStyle = '#0c0517';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.quadraticCurveTo(34, -8, 36, 36);
      ctx.lineTo(12, 24);
      ctx.lineTo(0, 38);
      ctx.lineTo(-12, 24);
      ctx.lineTo(-36, 36);
      ctx.quadraticCurveTo(-34, -8, 0, -40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Two glowing violet eyes inside hood
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(-8, -10, 4.5, 2.5, 0.2, 0, Math.PI * 2);
      ctx.ellipse(8, -10, 4.5, 2.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'BLIZZARD_STORM': {
      ctx.fillStyle = fillMetal('#f0f9ff', '#38bdf8', '#0369a1');
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = 3;
      for (const [ix, iy, sc] of [[-22, -18, 0.85], [4, -4, 1.05], [24, -22, 0.78]]) {
        ctx.save();
        ctx.translate(ix, iy);
        ctx.rotate(0.45);
        ctx.scale(sc, sc);
        ctx.beginPath();
        ctx.moveTo(0, -22);
        ctx.lineTo(9, 4);
        ctx.lineTo(0, 26);
        ctx.lineTo(-9, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'PYRO_METEOR': {
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 18;
      ctx.fillStyle = fillMetal('#fef9c3', '#f97316', '#991b1b');
      ctx.strokeStyle = '#290803';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(38, -38);
      ctx.quadraticCurveTo(22, 8, -10, 32);
      ctx.quadraticCurveTo(-36, 18, -28, -8);
      ctx.quadraticCurveTo(-4, -24, 38, -38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-8, 12, 12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'HEX_CROWN': {
      ctx.fillStyle = fillMetal('#f5d0fe', '#c026d3', '#4a044e');
      ctx.strokeStyle = '#1d0321';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0.4, Math.PI * 1.8);
      ctx.stroke();
      break;
    }

    case 'CRIMSON_FANG': {
      ctx.fillStyle = fillMetal('#fecaca', '#dc2626', '#7f1d1d');
      ctx.strokeStyle = '#240505';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-26, -34);
      ctx.quadraticCurveTo(28, -14, 24, 38);
      ctx.quadraticCurveTo(-2, 10, -26, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'WHIRLWIND_BLADES': {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 5;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(0, 0, 32, a, a + 1.35);
        ctx.stroke();
      }
      ctx.fillStyle = fillMetal('#ffffff', '#cbd5e1', '#475569');
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(12, 0);
      ctx.lineTo(0, 34);
      ctx.lineTo(-12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'SKULL_DAGGER': {
      ctx.fillStyle = fillMetal('#f1f5f9', '#94a3b8', '#334155');
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -8, 22, Math.PI, 0);
      ctx.lineTo(18, 16);
      ctx.lineTo(10, 26);
      ctx.lineTo(-10, 26);
      ctx.lineTo(-18, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.arc(-8, -4, 5, 0, Math.PI * 2);
      ctx.arc(8, -4, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'CROSSHAIR_ARROW': {
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-40, 0);
      ctx.lineTo(40, 0);
      ctx.moveTo(0, -40);
      ctx.lineTo(0, 40);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'VOLLEY_ARROWS': {
      for (const ang of [-0.36, 0, 0.36]) {
        ctx.save();
        ctx.rotate(ang);
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 36);
        ctx.lineTo(0, -32);
        ctx.stroke();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.moveTo(0, -42);
        ctx.lineTo(9, -24);
        ctx.lineTo(-9, -24);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'FROST_TRAP': {
      ctx.fillStyle = fillMetal('#e0f2fe', '#38bdf8', '#0c4a6e');
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 4, 30, Math.PI, 0);
      ctx.lineTo(30, 20);
      ctx.lineTo(-30, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      for (const tx of [-18, -6, 6, 18]) {
        ctx.beginPath();
        ctx.moveTo(tx - 5, 4);
        ctx.lineTo(tx, -14);
        ctx.lineTo(tx + 5, 4);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
}

const SKILL_CUSTOM_PALETTE: Record<
  string,
  { bgDark: string; bgMid: string; bgBright: string; accent: string; highlight: string }
> = {
  // Dawnbringer: 6 completely distinct color harmonies so slots 1-6 pop apart immediately!
  crusader_strike: { bgDark: '#260b08', bgMid: '#7f1d1d', bgBright: '#dc2626', accent: '#fbbf24', highlight: '#fffbeb' },
  holy_judgement: { bgDark: '#091b34', bgMid: '#1d4ed8', bgBright: '#38bdf8', accent: '#fde047', highlight: '#ffffff' },
  consecration: { bgDark: '#241205', bgMid: '#7c2d12', bgBright: '#ea580c', accent: '#fde047', highlight: '#fff7ed' },
  hand_of_reckoning: { bgDark: '#2a0808', bgMid: '#991b1b', bgBright: '#f97316', accent: '#fed7aa', highlight: '#fff7ed' },
  rebuke: { bgDark: '#1c0a2e', bgMid: '#6b21a8', bgBright: '#c026d3', accent: '#f0abfc', highlight: '#ffffff' },
  divine_aegis: { bgDark: '#071d36', bgMid: '#0369a1', bgBright: '#22d3ee', accent: '#fde047', highlight: '#ffffff' },
  // Cleric: distinct warm green / white-gold / sky-blue / violet harmonies
  flash_heal: { bgDark: '#062116', bgMid: '#15803d', bgBright: '#4ade80', accent: '#fef08a', highlight: '#ffffff' },
  renew: { bgDark: '#06261a', bgMid: '#047857', bgBright: '#34d399', accent: '#bbf7d0', highlight: '#ffffff' },
  fortitude_blessing: { bgDark: '#0b1e38', bgMid: '#1d4ed8', bgBright: '#60a5fa', accent: '#fef08a', highlight: '#ffffff' },
  fade: { bgDark: '#120826', bgMid: '#4c1d95', bgBright: '#8b5cf6', accent: '#c4b5fd', highlight: '#ffffff' },
  // Vanguard: iron, crimson, storm-blue, bronze
  thunder_clap: { bgDark: '#081a30', bgMid: '#1e40af', bgBright: '#38bdf8', accent: '#bae6fd', highlight: '#ffffff' },
  taunt: { bgDark: '#2b0909', bgMid: '#991b1b', bgBright: '#ef4444', accent: '#fca5a5', highlight: '#fff1f2' },
  shield_bash: { bgDark: '#1e0b2e', bgMid: '#6d28d9', bgBright: '#a855f7', accent: '#fde047', highlight: '#ffffff' },
  shield_wall: { bgDark: '#18181b', bgMid: '#3f3f46', bgBright: '#71717a', accent: '#fbbf24', highlight: '#ffffff' },
};

export function pickSkillMotif(
  skillId: string,
  school: DamageSchool,
  delivery?: SkillDelivery,
  isForged = false,
): MotifKind {
  // 1. ALWAYS check explicit per-skill iconic silhouette FIRST so class kits never collide!
  const map: Record<string, MotifKind> = {
    // Dawnbringer (Paladin) — 6 100% unique silhouettes
    crusader_strike: 'HOLY_SWORD_SLASH',
    holy_judgement: 'JUDGEMENT_METEOR',
    consecration: 'CONSECRATION_CRACKS',
    hand_of_reckoning: 'TAUNT_GAUNTLET',
    rebuke: 'REBUKE_SHOCK',
    divine_aegis: 'WINGED_SHIELD',
    // Vanguard (Warrior) — 6 unique silhouettes
    sunder_strike: 'SWORD',
    shield_slam: 'SPIKED_BUCKLER',
    taunt: 'TAUNT_GAUNTLET',
    thunder_clap: 'LIGHTNING',
    shield_bash: 'REBUKE_SHOCK',
    shield_wall: 'FORTRESS_SHIELD',
    // Cleric (Priest) — 7 unique silhouettes
    flash_heal: 'HOLY_CHALICE',
    greater_heal: 'SUNBURST',
    renew: 'EMERALD_MEND',
    holy_radiance: 'CONSECRATION_CRACKS',
    fortitude_blessing: 'WINGED_SHIELD',
    smite: 'JUDGEMENT_METEOR',
    fade: 'SHADOW_CLOAK',
    // Arcanist (Mage) — 7 unique silhouettes
    fireball: 'FIREBALL',
    frostbolt: 'FROST_CRYSTAL',
    blizzard: 'BLIZZARD_STORM',
    pyroblast: 'PYRO_METEOR',
    counterspell: 'REBUKE_SHOCK',
    arcane_brilliance: 'ARCANE_EYE',
    polymorph: 'HEX_CROWN',
    // Shadowblade (Rogue) — 8 unique silhouettes
    sinister_strike: 'DAGGERS',
    eviscerate: 'CRIMSON_FANG',
    kick: 'BOOT_KICK',
    blade_flurry: 'WHIRLWIND_BLADES',
    evasion: 'SHADOW_CLOAK',
    shadow_ambush: 'SKULL_DAGGER',
    feint: 'SPIKED_BUCKLER',
    sap: 'HEX_CROWN',
    // Wildstalker (Hunter) — 8 unique silhouettes
    steady_shot: 'BOW',
    aimed_shot: 'CROSSHAIR_ARROW',
    multi_shot: 'VOLLEY_ARROWS',
    serpent_sting: 'SERPENT',
    counter_shot: 'REBUKE_SHOCK',
    rapid_fire: 'LIGHTNING',
    feign_death: 'SKULL_DAGGER',
    freezing_trap: 'FROST_TRAP',
  };
  if (map[skillId]) return map[skillId];

  // 2. Forged custom skills get distinctive star/beam/meteor/runic silhouettes rather than cloning hammers
  if (isForged) {
    if (delivery === 'CHANNELED_BEAM') return 'BEAM';
    if (delivery === 'GROUND_NOVA_AOE') return 'CONSECRATION_CRACKS';
    if (delivery === 'HOLY_MEND_OR_WARD') return 'HOLY_CHALICE';
    if (delivery === 'PROJECTILE_BOLT') return school === 'FROST' ? 'BLIZZARD_STORM' : 'PYRO_METEOR';
    return 'FORGED_RUNE_SMITE';
  }

  // 3. Generic fallback by delivery / school for any future skills
  if (delivery) {
    if (delivery === 'MELEE_STRIKE') return school === 'HOLY' ? 'HOLY_SWORD_SLASH' : 'SWORD';
    if (delivery === 'PROJECTILE_BOLT') return school === 'FROST' ? 'FROST_CRYSTAL' : school === 'NATURE' ? 'BOW' : 'FIREBALL';
    if (delivery === 'GROUND_NOVA_AOE') return 'NOVA';
    if (delivery === 'CHANNELED_BEAM') return 'BEAM';
    if (delivery === 'HOLY_MEND_OR_WARD') return 'HOLY_CHALICE';
  }
  if (school === 'FIRE') return 'FIREBALL';
  if (school === 'FROST') return 'FROST_CRYSTAL';
  if (school === 'HOLY') return 'SUNBURST';
  if (school === 'ARCANE') return 'ARCANE_EYE';
  if (school === 'NATURE') return 'BOW';
  if (school === 'SHADOW') return 'DAGGERS';
  return 'SWORD';
}

export function getSkillIconUrl(
  skillId: string,
  school: DamageSchool = 'PHYSICAL',
  delivery?: SkillDelivery,
  isForged = false,
): string {
  const key = `skill:v2:${skillId}:${school}:${delivery ?? ''}:${isForged ? 1 : 0}`;
  const cached = iconCache.get(key);
  if (cached) return cached;

  const pair = createCanvas();
  if (!pair) return '';
  const [canvas, ctx] = pair;
  const palette = isForged
    ? { bgDark: '#1a0a2e', bgMid: '#581c87', bgBright: '#a855f7', accent: '#fde047', highlight: '#ffffff' }
    : (SKILL_CUSTOM_PALETTE[skillId] ?? SCHOOL_PALETTE[school] ?? SCHOOL_PALETTE.PHYSICAL);
  const rand = seededRand(hashSeed(key));

  drawPainterlyBackdrop(ctx, palette, rand);

  if (isForged) {
    // Runic outer ring behind forged skill motif
    ctx.save();
    ctx.strokeStyle = palette.highlight;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(64, 64, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const svgId = resolveSkillGameIconSvg(skillId, school, delivery, isForged);
  if (!drawGameIconSvgMotif(ctx, svgId, palette)) {
    drawMotif(ctx, pickSkillMotif(skillId, school, delivery, isForged), palette);
  }
  drawBeveledFrame(ctx, isForged ? ['#facc15', '#7c3aed'] : [palette.accent, palette.bgMid]);

  const url = canvas.toDataURL('image/png');
  iconCache.set(key, url);
  return url;
}

export function getClassIconUrl(classId: ClassId): string {
  const key = `class:${classId}`;
  const cached = iconCache.get(key);
  if (cached) return cached;

  const pair = createCanvas();
  if (!pair) return '';
  const [canvas, ctx] = pair;

  const config: Record<ClassId, { school: DamageSchool; motif: MotifKind; frame: [string, string] }> = {
    DAWNBRINGER: { school: 'HOLY', motif: 'HAMMER', frame: ['#f58cba', '#8a3d61'] },
    VANGUARD: { school: 'PHYSICAL', motif: 'SHIELD', frame: ['#c79c6e', '#5d4226'] },
    CLERIC: { school: 'HOLY', motif: 'CHALICE', frame: ['#f8fafc', '#94a3b8'] },
    ARCANIST: { school: 'FROST', motif: 'ARCANE_EYE', frame: ['#69ccf0', '#1e5b7d'] },
    SHADOWBLADE: { school: 'SHADOW', motif: 'DAGGERS', frame: ['#fff569', '#7d6b14'] },
    WILDSTALKER: { school: 'NATURE', motif: 'BOW', frame: ['#abd473', '#3c611e'] },
  };
  const cfg = config[classId];
  const palette = SCHOOL_PALETTE[cfg.school];
  drawPainterlyBackdrop(ctx, palette, seededRand(hashSeed(key)));
  if (!drawGameIconSvgMotif(ctx, resolveClassGameIconSvg(classId), palette)) {
    drawMotif(ctx, cfg.motif, palette);
  }
  drawBeveledFrame(ctx, cfg.frame);

  const url = canvas.toDataURL('image/png');
  iconCache.set(key, url);
  return url;
}

export function getItemIconUrl(item: Pick<GeneratedItem, 'slot' | 'rarity' | 'visualStyle' | 'name'>): string {
  const key = `item:${item.slot}:${item.rarity}:${item.visualStyle ?? ''}:${item.name}`;
  const cached = iconCache.get(key);
  if (cached) return cached;

  const pair = createCanvas();
  if (!pair) return '';
  const [canvas, ctx] = pair;

  const raritySchool: Record<Rarity, DamageSchool> = {
    POOR: 'PHYSICAL',
    COMMON: 'PHYSICAL',
    UNCOMMON: 'NATURE',
    RARE: 'FROST',
    EPIC: 'ARCANE',
    LEGENDARY: 'FIRE',
  };
  const palette = SCHOOL_PALETTE[raritySchool[item.rarity]];

  let motif: MotifKind = 'SWORD';
  const style = item.visualStyle;
  if (style === 'MACE') motif = 'HAMMER';
  else if (style === 'BOW') motif = 'BOW';
  else if (style === 'STAFF') motif = 'STAFF';
  else if (style === 'DAGGER') motif = 'DAGGERS';
  else if (style === 'SHIELD') motif = 'SHIELD';
  else if (style === 'TRINKET') motif = 'TRINKET';
  else {
    const slotMap: Record<EquipSlot, MotifKind> = {
      MainHand: 'SWORD',
      OffHand: 'SHIELD',
      Head: 'HELM',
      Shoulders: 'SHOULDERS',
      Cloak: 'CLOAK',
      Chest: 'CHEST',
      Hands: 'GLOVES',
      Waist: 'WAIST',
      Legs: 'LEGS',
      Feet: 'FEET',
      Ring: 'RING',
      Trinket: 'TRINKET',
    };
    motif = slotMap[item.slot] ?? 'SWORD';
  }

  drawPainterlyBackdrop(ctx, palette, seededRand(hashSeed(key)));
  if (!drawGameIconSvgMotif(ctx, resolveItemGameIconSvg(item), palette)) {
    drawMotif(ctx, motif, palette);
  }
  drawBeveledFrame(ctx, RARITY_BORDER[item.rarity]);

  const url = canvas.toDataURL('image/png');
  iconCache.set(key, url);
  return url;
}

export function getRuneIconUrl(rune: Pick<SkillRuneDef, 'id' | 'category' | 'iconGlyph' | 'accentHex'>): string {
  const key = `rune:${rune.id}`;
  const cached = iconCache.get(key);
  if (cached) return cached;

  const pair = createCanvas();
  if (!pair) return '';
  const [canvas, ctx] = pair;

  const catSchool: Record<SkillRuneDef['category'], DamageSchool> = {
    POWER: 'FIRE',
    ELEMENTAL: 'FROST',
    TACTICAL: 'ARCANE',
    SUPPORT: 'HOLY',
  };
  const palette = SCHOOL_PALETTE[catSchool[rune.category]];
  drawPainterlyBackdrop(ctx, palette, seededRand(hashSeed(key)));

  if (!drawGameIconSvgMotif(ctx, resolveRuneGameIconSvg(rune.id), palette)) {
    // Fallback carved stone tablet while SVG decodes
    ctx.save();
    ctx.translate(64, 64);
    ctx.fillStyle = '#25212b';
    ctx.strokeStyle = rune.accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(30, -22);
    ctx.lineTo(24, 34);
    ctx.lineTo(-24, 34);
    ctx.lineTo(-30, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.shadowColor = rune.accentHex;
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rune.iconGlyph, 0, 4);
    ctx.restore();
  }

  drawBeveledFrame(ctx, [rune.accentHex, '#2c2233']);

  const url = canvas.toDataURL('image/png');
  iconCache.set(key, url);
  return url;
}

export type UtilityIconKind =
  | 'DASH'
  | 'AEGIS'
  | 'HEROISM'
  | 'BANNER'
  | 'WAR_RIG'
  | 'WAR_RIG_CANNON'
  | 'WAR_RIG_RAM'
  | 'WAR_RIG_VENT'
  | 'WAR_RIG_GARAGE'
  | 'MOUNT'
  | 'CAVALRY_CHARGE'
  | 'PET_SOUL'
  | 'FORGE';

/**
 * Generates rich 128x128 hand-painted beveled Warcraft icons for every Tactics,
 * Siege War-Rig, Royal Mount, Guardian Pet, and Runic Forge command deck button.
 */
export function getUtilityIconUrl(kind: UtilityIconKind): string {
  const key = `util:${kind}`;
  const cached = iconCache.get(key);
  if (cached) return cached;

  const pair = createCanvas();
  if (!pair) return '';
  const [canvas, ctx] = pair;

  const schoolMap: Record<UtilityIconKind, DamageSchool> = {
    DASH: 'FROST',
    AEGIS: 'HOLY',
    HEROISM: 'FIRE',
    BANNER: 'HOLY',
    WAR_RIG: 'FIRE',
    WAR_RIG_CANNON: 'FIRE',
    WAR_RIG_RAM: 'FIRE',
    WAR_RIG_VENT: 'FROST',
    WAR_RIG_GARAGE: 'PHYSICAL',
    MOUNT: 'HOLY',
    CAVALRY_CHARGE: 'FIRE',
    PET_SOUL: 'ARCANE',
    FORGE: 'ARCANE',
  };

  const borderMap: Record<UtilityIconKind, [string, string]> = {
    DASH: ['#7dd3fc', '#0c4a6e'],
    AEGIS: ['#fde047', '#713f12'],
    HEROISM: ['#fb923c', '#7c2d12'],
    BANNER: ['#f0d078', '#5c4012'],
    WAR_RIG: ['#f59e0b', '#5c2b09'],
    WAR_RIG_CANNON: ['#fb923c', '#7c2d12'],
    WAR_RIG_RAM: ['#f97316', '#5c1f09'],
    WAR_RIG_VENT: ['#7dd3fc', '#0e3a5c'],
    WAR_RIG_GARAGE: ['#e5c16c', '#4b3617'],
    MOUNT: ['#f0d078', '#5c4012'],
    CAVALRY_CHARGE: ['#fb923c', '#7c2d12'],
    PET_SOUL: ['#d8b4fe', '#4c1d95'],
    FORGE: ['#c084fc', '#3b0764'],
  };

  const palette = SCHOOL_PALETTE[schoolMap[kind]];
  drawPainterlyBackdrop(ctx, palette, seededRand(hashSeed(key)));

  if (drawGameIconSvgMotif(ctx, resolveUtilityGameIconSvg(kind), palette)) {
    drawBeveledFrame(ctx, borderMap[kind]);
    const url = canvas.toDataURL('image/png');
    iconCache.set(key, url);
    return url;
  }

  ctx.save();
  ctx.translate(64, 64);

  const metalGrad = (hi: string, mid: string, dark: string) => {
    const g = ctx.createLinearGradient(-34, -34, 34, 34);
    g.addColorStop(0, hi);
    g.addColorStop(0.52, mid);
    g.addColorStop(1, dark);
    return g;
  };

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (kind) {
    case 'DASH': {
      // Azure Wind-Streaked Winged Boot
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 4;
      for (const y of [-22, -4, 14]) {
        ctx.beginPath();
        ctx.moveTo(-44, y);
        ctx.lineTo(-14, y - 4);
        ctx.stroke();
      }
      ctx.fillStyle = metalGrad('#e0f2fe', '#38bdf8', '#0c4a6e');
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-12, -26);
      ctx.lineTo(14, -26);
      ctx.lineTo(16, 4);
      ctx.lineTo(36, 12);
      ctx.lineTo(36, 28);
      ctx.lineTo(-16, 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Golden wing on ankle
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-34, -24);
      ctx.lineTo(-24, -4);
      ctx.lineTo(-32, 8);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'AEGIS': {
      // Radiant Golden Heater Shield + Holy Cross
      ctx.shadowColor = '#ffd100';
      ctx.shadowBlur = 16;
      ctx.fillStyle = metalGrad('#fef9c3', '#eab308', '#78350f');
      ctx.strokeStyle = '#291504';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(34, -26);
      ctx.lineTo(30, 8);
      ctx.quadraticCurveTo(22, 30, 0, 42);
      ctx.quadraticCurveTo(-22, 30, -30, 8);
      ctx.lineTo(-34, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-5, -24, 10, 48);
      ctx.fillRect(-18, -8, 36, 10);
      break;
    }

    case 'HEROISM': {
      // Blazing Warhorn & Storm Lightning
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 14;
      ctx.fillStyle = metalGrad('#fef08a', '#f97316', '#7c2d12');
      ctx.strokeStyle = '#2b0d04';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-34, 24);
      ctx.quadraticCurveTo(-18, 12, 8, -28);
      ctx.lineTo(32, -8);
      ctx.quadraticCurveTo(-6, 18, -24, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Shockwave rings
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(22, -20, 14, -1.1, 0.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(26, -24, 24, -1.0, 0.7);
      ctx.stroke();
      break;
    }

    case 'BANNER': {
      // Royal Gold-Trimmed Alliance Battle Standard
      ctx.strokeStyle = '#d99b43';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-22, 42);
      ctx.lineTo(-22, -40);
      ctx.stroke();
      ctx.fillStyle = metalGrad('#60a5fa', '#2563eb', '#1e3a8a');
      ctx.strokeStyle = '#f0d078';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-18, -34);
      ctx.lineTo(34, -24);
      ctx.lineTo(20, -2);
      ctx.lineTo(34, 20);
      ctx.lineTo(-18, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(4, -6, 8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'WAR_RIG': {
      // Dwarven Brass Steam Tank Silhouette with Twin Chimneys & Treads
      ctx.fillStyle = metalGrad('#fde68a', '#d97706', '#5c2b09');
      ctx.strokeStyle = '#1c1008';
      ctx.lineWidth = 3.5;
      // Armored hull
      ctx.beginPath();
      ctx.roundRect(-34, -10, 68, 28, 6);
      ctx.fill();
      ctx.stroke();
      // Turret cupola & cannon barrel
      ctx.beginPath();
      ctx.roundRect(-16, -28, 32, 20, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(14, -23, 28, 9);
      ctx.strokeRect(14, -23, 28, 9);
      // Heavy iron treads
      ctx.fillStyle = '#27272a';
      ctx.beginPath();
      ctx.roundRect(-38, 14, 76, 18, 9);
      ctx.fill();
      ctx.stroke();
      for (const wx of [-24, 0, 24]) {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(wx, 23, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'WAR_RIG_CANNON': {
      // Siege Mortar Barrel + Blazing Shell Explosion
      ctx.rotate(-0.42);
      ctx.fillStyle = metalGrad('#cbd5e1', '#475569', '#1e293b');
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-38, -14, 52, 28, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-10, -16, 10, 32);
      // Muzzle blast
      ctx.shadowColor = '#fb923c';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(26, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'WAR_RIG_RAM': {
      // Spiked Iron Steam Plow crashing forward with sparks
      ctx.fillStyle = metalGrad('#fed7aa', '#ea580c', '#5c1808');
      ctx.strokeStyle = '#1c0c04';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-34, -28);
      ctx.lineTo(14, -24);
      ctx.lineTo(38, 0);
      ctx.lineTo(14, 24);
      ctx.lineTo(-34, 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(28, 0);
      ctx.stroke();
      break;
    }

    case 'WAR_RIG_VENT': {
      // Brass Steam Valve releasing cooling cyan jets
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 5;
      for (const a of [-0.6, 0, 0.6, Math.PI - 0.6, Math.PI, Math.PI + 0.6]) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
        ctx.lineTo(Math.cos(a) * 40, Math.sin(a) * 40);
        ctx.stroke();
      }
      ctx.fillStyle = metalGrad('#fde68a', '#d97706', '#78350f');
      ctx.strokeStyle = '#1c1008';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'WAR_RIG_GARAGE': {
      // Golden Cogwheel & Dwarven Wrench
      ctx.fillStyle = metalGrad('#fef08a', '#d97706', '#713f12');
      ctx.strokeStyle = '#1c1206';
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.fillRect(-6, -38, 12, 14);
        ctx.strokeRect(-6, -38, 12, 14);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#18141a';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'MOUNT': {
      // Royal Armored Warhorse Head Profile + Golden Barding Crown
      ctx.fillStyle = metalGrad('#fef3c7', '#c89b3c', '#5c3c12');
      ctx.strokeStyle = '#1f1407';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-24, 34);
      ctx.lineTo(-22, -6);
      ctx.lineTo(-10, -34);
      ctx.lineTo(4, -22);
      ctx.lineTo(30, -8);
      ctx.lineTo(26, 8);
      ctx.lineTo(4, 6);
      ctx.lineTo(8, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing bridle eye
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(4, -12, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'CAVALRY_CHARGE': {
      // Blazing Golden Lance & Shockwave Chevron
      ctx.rotate(-0.4);
      ctx.fillStyle = metalGrad('#fef9c3', '#f97316', '#9a3412');
      ctx.strokeStyle = '#290c04';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-40, 6);
      ctx.lineTo(-40, -6);
      ctx.lineTo(14, -12);
      ctx.lineTo(42, 0);
      ctx.lineTo(14, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'PET_SOUL': {
      // Glowing Violet-Gold Spirit Beast Paw
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 14;
      ctx.fillStyle = metalGrad('#f3e8ff', '#a855f7', '#4c1d95');
      ctx.strokeStyle = '#1e0a38';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 12, 22, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const toes: Array<[number, number]> = [
        [-24, -10],
        [-9, -24],
        [9, -24],
        [24, -10],
      ];
      for (const [tx, ty] of toes) {
        ctx.beginPath();
        ctx.ellipse(tx, ty, 8, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'FORGE': {
      // Molten Runic Anvil & Glowing Arcane Flame
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 14;
      ctx.fillStyle = metalGrad('#e9d5ff', '#9333ea', '#3b0764');
      ctx.strokeStyle = '#1a062e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-36, -6);
      ctx.lineTo(36, -6);
      ctx.lineTo(24, 10);
      ctx.lineTo(14, 10);
      ctx.lineTo(22, 32);
      ctx.lineTo(-22, 32);
      ctx.lineTo(-14, 10);
      ctx.lineTo(-26, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Floating Golden Forge Flame above anvil
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.quadraticCurveTo(16, -22, 0, -10);
      ctx.quadraticCurveTo(-16, -22, 0, -40);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
  drawBeveledFrame(ctx, borderMap[kind]);

  const url = canvas.toDataURL('image/png');
  iconCache.set(key, url);
  return url;
}

