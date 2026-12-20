/**
 * Procedural 128x128 Painterly Warcraft Icon Generator.
 * Produces rich, beveled metallic-framed spell, class, rune, and loot icons
 * cached as Canvas2D data URLs with zero external image dependencies.
 */

import type { ClassId, DamageSchool, EquipSlot, GeneratedItem, Rarity, SkillDelivery, SkillRuneDef } from '../sim/types';

const iconCache = new Map<string, string>();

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

type MotifKind =
  | 'HAMMER'
  | 'SWORD'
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
  | 'CHEST'
  | 'GLOVES'
  | 'LEGS'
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
  }

  ctx.restore();
}

function pickSkillMotif(skillId: string, school: DamageSchool, delivery?: SkillDelivery): MotifKind {
  if (delivery) {
    if (delivery === 'MELEE_STRIKE') return school === 'HOLY' ? 'HAMMER' : 'SWORD';
    if (delivery === 'PROJECTILE_BOLT') return school === 'FROST' ? 'FROST_CRYSTAL' : school === 'NATURE' ? 'BOW' : 'FIREBALL';
    if (delivery === 'GROUND_NOVA_AOE') return 'NOVA';
    if (delivery === 'CHANNELED_BEAM') return 'BEAM';
    if (delivery === 'HOLY_MEND_OR_WARD') return 'CHALICE';
  }
  const map: Record<string, MotifKind> = {
    crusader_strike: 'HAMMER',
    holy_judgement: 'SUNBURST',
    consecration: 'NOVA',
    hand_of_reckoning: 'SHIELD',
    rebuke: 'HAMMER',
    divine_aegis: 'SHIELD',
    sunder_strike: 'SWORD',
    shield_slam: 'SHIELD',
    taunt: 'SHIELD',
    thunder_clap: 'LIGHTNING',
    shield_bash: 'SHIELD',
    shield_wall: 'SHIELD',
    flash_heal: 'CHALICE',
    greater_heal: 'SUNBURST',
    renew: 'CHALICE',
    holy_radiance: 'NOVA',
    fortitude_blessing: 'SHIELD',
    smite: 'SUNBURST',
    fireball: 'FIREBALL',
    frostbolt: 'FROST_CRYSTAL',
    blizzard: 'FROST_CRYSTAL',
    pyroblast: 'FIREBALL',
    counterspell: 'ARCANE_EYE',
    arcane_brilliance: 'ARCANE_EYE',
    sinister_strike: 'DAGGERS',
    eviscerate: 'DAGGERS',
    kick: 'BOOT_KICK',
    blade_flurry: 'NOVA',
    evasion: 'DAGGERS',
    shadow_ambush: 'DAGGERS',
    steady_shot: 'BOW',
    aimed_shot: 'BOW',
    multi_shot: 'NOVA',
    serpent_sting: 'SERPENT',
    counter_shot: 'BOW',
    rapid_fire: 'LIGHTNING',
  };
  if (map[skillId]) return map[skillId];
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
  const key = `skill:${skillId}:${school}:${delivery ?? ''}:${isForged ? 1 : 0}`;
  const cached = iconCache.get(key);
  if (cached) return cached;

  const pair = createCanvas();
  if (!pair) return '';
  const [canvas, ctx] = pair;
  const palette = SCHOOL_PALETTE[school] ?? SCHOOL_PALETTE.PHYSICAL;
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

  drawMotif(ctx, pickSkillMotif(skillId, school, delivery), palette);
  drawBeveledFrame(ctx, isForged ? ['#facc15', '#7c3aed'] : undefined);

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
  drawMotif(ctx, cfg.motif, palette);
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
      Chest: 'CHEST',
      Hands: 'GLOVES',
      Legs: 'LEGS',
      Trinket: 'TRINKET',
    };
    motif = slotMap[item.slot] ?? 'SWORD';
  }

  drawPainterlyBackdrop(ctx, palette, seededRand(hashSeed(key)));
  drawMotif(ctx, motif, palette);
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

  // Carved stone tablet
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

  // Glowing carved rune glyph
  ctx.shadowColor = rune.accentHex;
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rune.iconGlyph, 0, 4);
  ctx.restore();

  drawBeveledFrame(ctx, [rune.accentHex, '#2c2233']);

  const url = canvas.toDataURL('image/png');
  iconCache.set(key, url);
  return url;
}
