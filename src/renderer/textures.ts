import * as THREE from 'three';
import type { RealmTheme } from '../sim/types';

export interface ThemePalette {
  skyHex: number;
  skyZenith: number;
  skyHorizon: number;
  sunGlow: number;
  waterColor: number;
  fogHex: number;
  fogDensity: number;
  groundBase: string;
  groundPatchA: string;
  groundPatchB: string;
  stoneEdge: number;
  foliageA: number;
  foliageB: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  crystalColor: number;
  moteColor: number;
  bannerColor: number;
}

export const THEME_PALETTES: Record<RealmTheme, ThemePalette> = {
  SUNSPIRE: {
    skyHex: 0x203b5c,
    skyZenith: 0x1b3a63,
    skyHorizon: 0x76a8c4,
    sunGlow: 0xffe6a3,
    waterColor: 0x1b5c7a,
    fogHex: 0x2e4d6b,
    fogDensity: 0.0072,
    groundBase: '#2f492b',
    groundPatchA: '#3d5c35',
    groundPatchB: '#21361e',
    stoneEdge: 0x524a3f,
    foliageA: 0x244d28,
    foliageB: 0x3e6b33,
    sunColor: 0xffe4ad,
    sunIntensity: 2.35,
    hemiSky: 0x9ed8f5,
    hemiGround: 0x3a3125,
    crystalColor: 0x56cfe1,
    moteColor: 0xffe999,
    bannerColor: 0x1d4ed8,
  },
  WESTFALL: {
    skyHex: 0x402a1d,
    skyZenith: 0x38251c,
    skyHorizon: 0xc27c44,
    sunGlow: 0xffd58a,
    waterColor: 0x457b80,
    fogHex: 0x4d3422,
    fogDensity: 0.0085,
    groundBase: '#5c4a28',
    groundPatchA: '#725b31',
    groundPatchB: '#45371d',
    stoneEdge: 0x65533e,
    foliageA: 0x8a6d2b,
    foliageB: 0xac8336,
    sunColor: 0xffcf7a,
    sunIntensity: 2.45,
    hemiSky: 0xf7b267,
    hemiGround: 0x4d3522,
    crystalColor: 0xf59e0b,
    moteColor: 0xfde047,
    bannerColor: 0xb45309,
  },
  STRANGLETHORN: {
    skyHex: 0x12332b,
    skyZenith: 0x0d2b24,
    skyHorizon: 0x3b7a62,
    sunGlow: 0xd9f7b5,
    waterColor: 0x168075,
    fogHex: 0x16382f,
    fogDensity: 0.009,
    groundBase: '#244a34',
    groundPatchA: '#306144',
    groundPatchB: '#183625',
    stoneEdge: 0x455349,
    foliageA: 0x1b5e3c,
    foliageB: 0x32824e,
    sunColor: 0xe6f7cc,
    sunIntensity: 2.2,
    hemiSky: 0x7ae0ad,
    hemiGround: 0x1a382b,
    crystalColor: 0x34d399,
    moteColor: 0x6ee7b7,
    bannerColor: 0x047857,
  },
  FROSTPEAK: {
    skyHex: 0x1a3052,
    skyZenith: 0x122342,
    skyHorizon: 0x6ca1cc,
    sunGlow: 0xe0f5ff,
    waterColor: 0x2d7ab8,
    fogHex: 0x253e63,
    fogDensity: 0.0085,
    groundBase: '#9db4c9',
    groundPatchA: '#b8ccdf',
    groundPatchB: '#7a95b0',
    stoneEdge: 0x4f6378,
    foliageA: 0x295263,
    foliageB: 0x4d7d91,
    sunColor: 0xe8f6ff,
    sunIntensity: 2.2,
    hemiSky: 0xc2ecff,
    hemiGround: 0x384961,
    crystalColor: 0x38bdf8,
    moteColor: 0xe0f2fe,
    bannerColor: 0x0284c7,
  },
  ASHEN: {
    skyHex: 0x2b1512,
    skyZenith: 0x1f0d0c,
    skyHorizon: 0x7d321c,
    sunGlow: 0xff8a47,
    waterColor: 0xc93b12,
    fogHex: 0x301713,
    fogDensity: 0.01,
    groundBase: '#382c29',
    groundPatchA: '#4f3c37',
    groundPatchB: '#261d1b',
    stoneEdge: 0x302624,
    foliageA: 0x633328,
    foliageB: 0x8c422c,
    sunColor: 0xffa066,
    sunIntensity: 2.25,
    hemiSky: 0xfb923c,
    hemiGround: 0x2e1714,
    crystalColor: 0xff5a1f,
    moteColor: 0xff9457,
    bannerColor: 0x991b1b,
  },
  DRAGONSPINE: {
    skyHex: 0x1c1438,
    skyZenith: 0x130d29,
    skyHorizon: 0x563985,
    sunGlow: 0xe2c2ff,
    waterColor: 0x5d389e,
    fogHex: 0x211840,
    fogDensity: 0.0095,
    groundBase: '#302b45',
    groundPatchA: '#433b5e',
    groundPatchB: '#211d30',
    stoneEdge: 0x343047,
    foliageA: 0x4d3673,
    foliageB: 0x6e4ea3,
    sunColor: 0xdec2ff,
    sunIntensity: 2.1,
    hemiSky: 0xb197fc,
    hemiGround: 0x221b36,
    crystalColor: 0xc084fc,
    moteColor: 0xe9d5ff,
    bannerColor: 0x6d28d9,
  },
  IRONDEEP: {
    skyHex: 0x111524,
    skyZenith: 0x0c0f1a,
    skyHorizon: 0x2b3652,
    sunGlow: 0xffc078,
    waterColor: 0x265e78,
    fogHex: 0x141929,
    fogDensity: 0.011,
    groundBase: '#383c4a',
    groundPatchA: '#4a5063',
    groundPatchB: '#292c38',
    stoneEdge: 0x303340,
    foliageA: 0x3d4357,
    foliageB: 0x555d78,
    sunColor: 0xffbc70,
    sunIntensity: 2.1,
    hemiSky: 0x7689bf,
    hemiGround: 0x29201c,
    crystalColor: 0x4cc9f0,
    moteColor: 0x7dd3fc,
    bannerColor: 0xb45309,
  },
  ZIGGURAT: {
    skyHex: 0x0d241e,
    skyZenith: 0x081a15,
    skyHorizon: 0x235c48,
    sunGlow: 0xb7f78d,
    waterColor: 0x147052,
    fogHex: 0x0f2921,
    fogDensity: 0.0105,
    groundBase: '#404f3d',
    groundPatchA: '#546950',
    groundPatchB: '#2d382b',
    stoneEdge: 0x3d4a3c,
    foliageA: 0x216343,
    foliageB: 0x349162,
    sunColor: 0xd9f99d,
    sunIntensity: 2.05,
    hemiSky: 0x74edb9,
    hemiGround: 0x1e291f,
    crystalColor: 0x10b981,
    moteColor: 0x6ee7b7,
    bannerColor: 0x047857,
  },
  FROSTCROWN: {
    skyHex: 0x0e1c36,
    skyZenith: 0x081226,
    skyHorizon: 0x274f7d,
    sunGlow: 0xaee4ff,
    waterColor: 0x1f6ba3,
    fogHex: 0x122240,
    fogDensity: 0.0105,
    groundBase: '#3b526e',
    groundPatchA: '#537096',
    groundPatchB: '#293b52',
    stoneEdge: 0x364c69,
    foliageA: 0x315c7d,
    foliageB: 0x5089b3,
    sunColor: 0xc2ecff,
    sunIntensity: 2.15,
    hemiSky: 0x85dbff,
    hemiGround: 0x192840,
    crystalColor: 0x38bdf8,
    moteColor: 0xbae6fd,
    bannerColor: 0x0369a1,
  },
  MOLTEN: {
    skyHex: 0x240b07,
    skyZenith: 0x170605,
    skyHorizon: 0x8a260e,
    sunGlow: 0xff7b29,
    waterColor: 0xff4500,
    fogHex: 0x2b0d09,
    fogDensity: 0.011,
    groundBase: '#291b18',
    groundPatchA: '#3d2723',
    groundPatchB: '#1a1110',
    stoneEdge: 0x261816,
    foliageA: 0x662516,
    foliageB: 0xa83816,
    sunColor: 0xff9147,
    sunIntensity: 2.35,
    hemiSky: 0xff7b29,
    hemiGround: 0x30100a,
    crystalColor: 0xff4500,
    moteColor: 0xffb347,
    bannerColor: 0xdc2626,
  },
};

// Fix numeric hex on SUNSPIRE foliageA
THEME_PALETTES.SUNSPIRE.foliageA = 0x2e6a34;

/**
 * Generates high-resolution 1024x1024 painterly Warcraft PBR albedo + bump CanvasTextures
 * featuring carved stone plaza medallions, wagon roads, mossy cobbles, sunlit dapples, and wildflowers.
 */
export function createGroundTextures(
  theme: RealmTheme,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const palette = THEME_PALETTES[theme];
  const size = 1024;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = palette.groundBase;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = theme.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 1337) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const isDungeonSlab =
    theme === 'IRONDEEP' || theme === 'ZIGGURAT' || theme === 'FROSTCROWN' || theme === 'DRAGONSPINE';
  const isVolcanic = theme === 'ASHEN' || theme === 'MOLTEN';
  const isSnow = theme === 'FROSTPEAK';

  if (isDungeonSlab) {
    const tile = 96;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        const offset = (y / tile) % 2 === 0 ? 0 : tile / 2;
        const rx = (x + offset) % size;
        ctx.fillStyle = rand() > 0.5 ? palette.groundPatchA : palette.groundPatchB;
        ctx.fillRect(rx + 3, y + 3, tile - 6, tile - 6);
        // Beveled sunlit top-left stone edge
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx + 5, y + 5, tile - 10, tile - 10);
        // Deep mortar seam
        ctx.strokeStyle = 'rgba(8, 10, 16, 0.68)';
        ctx.lineWidth = 4;
        ctx.strokeRect(rx + 2, y + 2, tile - 4, tile - 4);

        bCtx.fillStyle = rand() > 0.5 ? '#a8a8a8' : '#747474';
        bCtx.fillRect(rx + 4, y + 4, tile - 8, tile - 8);
        bCtx.strokeStyle = '#242424';
        bCtx.lineWidth = 4;
        bCtx.strokeRect(rx + 2, y + 2, tile - 4, tile - 4);
      }
    }

    // Center Carved Runic Boss Arena Circle with compass ticks
    const ringCol =
      theme === 'ZIGGURAT'
        ? 'rgba(52, 211, 153, 0.42)'
        : theme === 'FROSTCROWN'
        ? 'rgba(56, 189, 248, 0.44)'
        : theme === 'DRAGONSPINE'
        ? 'rgba(192, 132, 252, 0.46)'
        : 'rgba(220, 174, 72, 0.38)';
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.24, 0, Math.PI * 2);
    ctx.stroke();

    // 12 radial rune spokes
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * size * 0.24, Math.sin(a) * size * 0.24);
      ctx.lineTo(Math.cos(a) * size * 0.34, Math.sin(a) * size * 0.34);
      ctx.stroke();
    }
    ctx.restore();
  } else if (isVolcanic) {
    // Cracked basalt plates with glowing magma rivers
    for (let i = 0; i < 200; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const r = 24 + rand() * 82;
      ctx.fillStyle = rand() > 0.5 ? palette.groundPatchA : palette.groundPatchB;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const crackCount = theme === 'MOLTEN' ? 20 : 12;
    for (let c = 0; c < crackCount; c++) {
      let x = rand() * size;
      let y = rand() * size;
      ctx.strokeStyle = theme === 'MOLTEN' ? 'rgba(255, 84, 16, 0.92)' : 'rgba(255, 110, 38, 0.62)';
      ctx.lineWidth = theme === 'MOLTEN' ? 9 : 5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (rand() - 0.5) * 145;
        y += (rand() - 0.5) * 145;
        ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Inner incandescent core
      ctx.strokeStyle = 'rgba(255, 232, 130, 0.85)';
      ctx.lineWidth = theme === 'MOLTEN' ? 3 : 1.8;
      ctx.stroke();
    }

    // Scorched obsidian raid medallion
    ctx.strokeStyle = 'rgba(255, 110, 32, 0.45)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.33, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // 1. Rich multi-layered painterly Warcraft ground washes
    for (let i = 0; i < 260; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const r = 34 + rand() * 104;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      const col = rand() > 0.45 ? palette.groundPatchA : palette.groundPatchB;
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.25 + rand() * 0.22;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = rand() > 0.5 ? '#9e9e9e' : '#646464';
      bCtx.globalAlpha = 0.16;
      bCtx.beginPath();
      bCtx.arc(cx, cy, r * 0.75, 0, Math.PI * 2);
      bCtx.fill();
    }
    ctx.globalAlpha = 1;
    bCtx.globalAlpha = 1;

    // 2. Warm sunlit dappled glade pools (signature Elwynn / Sunspire look)
    if (!isSnow) {
      for (let i = 0; i < 18; i++) {
        const sx = size * (0.15 + rand() * 0.7);
        const sy = size * (0.15 + rand() * 0.7);
        const sr = 48 + rand() * 88;
        const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, sr);
        sg.addColorStop(0, 'rgba(255, 240, 165, 0.16)');
        sg.addColorStop(1, 'rgba(255, 240, 165, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Worn battle clearing + Goldbrook dirt road with wagon wheel ruts
    const grad = ctx.createRadialGradient(size / 2, size / 2, 42, size / 2, size / 2, size * 0.38);
    if (isSnow) {
      grad.addColorStop(0, 'rgba(130, 165, 198, 0.46)');
      grad.addColorStop(0.65, 'rgba(155, 188, 218, 0.22)');
      grad.addColorStop(1, 'rgba(155, 188, 218, 0)');
    } else {
      grad.addColorStop(0, 'rgba(158, 126, 82, 0.62)');
      grad.addColorStop(0.62, 'rgba(126, 100, 64, 0.26)');
      grad.addColorStop(1, 'rgba(126, 100, 64, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    if (!isSnow) {
      ctx.save();
      ctx.strokeStyle = 'rgba(138, 108, 68, 0.48)';
      ctx.lineWidth = 112;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, size * 0.54);
      ctx.bezierCurveTo(size * 0.35, size * 0.46, size * 0.65, size * 0.58, size, size * 0.48);
      ctx.stroke();

      // Parallel wagon wheel ruts
      ctx.strokeStyle = 'rgba(84, 62, 36, 0.45)';
      ctx.lineWidth = 7;
      for (const offset of [-24, 24]) {
        ctx.beginPath();
        ctx.moveTo(0, size * 0.54 + offset);
        ctx.bezierCurveTo(
          size * 0.35,
          size * 0.46 + offset,
          size * 0.65,
          size * 0.58 + offset,
          size,
          size * 0.48 + offset,
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Sculpted Ancient Stone Battle Plaza Medallion at center
    ctx.save();
    ctx.translate(size / 2, size / 2);
    const ringRadius = size * 0.21;
    const stoneCount = 20;
    for (let s = 0; s < stoneCount; s++) {
      const a = (s / stoneCount) * Math.PI * 2;
      const sx = Math.cos(a) * ringRadius;
      const sy = Math.sin(a) * ringRadius;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = isSnow ? 'rgba(126, 148, 174, 0.55)' : 'rgba(148, 140, 124, 0.58)';
      ctx.fillRect(-16, -9, 32, 18);
      ctx.strokeStyle = 'rgba(42, 46, 36, 0.48)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-16, -9, 32, 18);
      ctx.restore();

      bCtx.save();
      bCtx.translate(size / 2 + sx, size / 2 + sy);
      bCtx.rotate(a + Math.PI / 2);
      bCtx.fillStyle = '#c8c8c8';
      bCtx.fillRect(-15, -8, 30, 16);
      bCtx.restore();
    }
    // Subtle inlaid golden crest circle inside plaza
    ctx.strokeStyle = isSnow ? 'rgba(147, 197, 253, 0.34)' : 'rgba(232, 192, 92, 0.34)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 5. Mossy stepping cobblestones along the hero-to-enemy lane
    for (let s = 0; s < 58; s++) {
      const sx = size * 0.12 + rand() * size * 0.76;
      const sy = size * 0.36 + rand() * size * 0.28;
      const sw = 16 + rand() * 24;
      const sh = 11 + rand() * 16;
      ctx.fillStyle = isSnow ? 'rgba(104, 128, 156, 0.45)' : 'rgba(142, 134, 118, 0.48)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, sw * 0.5, sh * 0.5, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(38, 44, 32, 0.36)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 6. Painterly directional grass / snow brushstrokes
    ctx.lineCap = 'round';
    for (let i = 0; i < 820; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 8 + rand() * 15;
      const tilt = (rand() - 0.5) * 0.65;
      ctx.strokeStyle = rand() > 0.46 ? 'rgba(255,255,232,0.13)' : 'rgba(14,28,12,0.15)';
      ctx.lineWidth = 2 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.sin(tilt) * len, y - len);
      ctx.stroke();

      bCtx.fillStyle = rand() > 0.5 ? '#c4c4c4' : '#4a4a4a';
      bCtx.fillRect(x, y, 3, 4);
    }

    // 7. Hand-painted Wildflower clusters along the lush edges (marigold, skybell, clover)
    if (!isSnow) {
      const flowerColors = ['#ffd95e', '#f8fafc', '#7dd3fc', '#fb7185'];
      for (let f = 0; f < 95; f++) {
        const ang = rand() * Math.PI * 2;
        const dist = size * (0.27 + rand() * 0.21);
        const fx = size / 2 + Math.cos(ang) * dist;
        const fy = size / 2 + Math.sin(ang) * dist;
        ctx.fillStyle = flowerColors[Math.floor(rand() * flowerColors.length)];
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.5 + rand() * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Generates a soft radial blob contact shadow texture (no external PNGs).
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(4, 8, 14, 0.82)');
  grad.addColorStop(0.36, 'rgba(4, 8, 14, 0.48)');
  grad.addColorStop(0.68, 'rgba(4, 8, 14, 0.14)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a luminous concentric Arcane/Holy Runic Cast Sigil texture for ground cast circles & shrines.
 */
export function createRunicSigilTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Soft outer glow
  const glow = ctx.createRadialGradient(c, c, c * 0.45, c, c, c * 0.96);
  glow.addColorStop(0, 'rgba(255,255,255,0.0)');
  glow.addColorStop(0.65, 'rgba(255,255,255,0.22)');
  glow.addColorStop(0.86, 'rgba(255,255,255,0.52)');
  glow.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.7, 0, Math.PI * 2);
  ctx.stroke();

  // Inner hexagram star
  ctx.lineWidth = 2.2;
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = (i / 3) * Math.PI * 2 + (pass * Math.PI) / 3;
      const x = c + Math.cos(a) * c * 0.68;
      const y = c + Math.sin(a) * c * 0.68;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 16 tick glyphs between rings
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * c * 0.72, c + Math.sin(a) * c * 0.72);
    ctx.lineTo(c + Math.cos(a) * c * 0.84, c + Math.sin(a) * c * 0.84);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
