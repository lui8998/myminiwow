/**
 * Chronicles of Dawnshire (v4.0 Titan Architecture)
 * Multi-Pass 128x128 HiDPI Warcraft Painterly Bevel & Enchant Glow Compositor.
 *
 * Pass 1: Seeded oil-brushstroke & energy-mote magic school backdrop
 * Pass 2: Crisp CC0 SVG glyph (async loaded from public/assets/icons/svg + sync Path2D safety net)
 *         sculpted with metallic inner gradient, drop-shadow, and rim highlight
 * Pass 3: Multi-stop beveled metallic Warcraft rarity frame + corner filigree studs
 * Pass 4: Optional Weapon Enchant Sheen, Radial Cooldown Sweep, Proc Marching Ants & Badges
 */

import {
  ENCHANT_META,
  ICON_BY_ID,
  ICON_MANIFEST,
  type IconAssetSpec,
  type ItemRarity,
  type MagicSchool,
  type WeaponEnchantId,
} from '../assets/assetManifest';

export interface IconComposeOptions {
  iconId: string;
  size?: number;
  hiDpiScale?: number;
  rarityOverride?: ItemRarity;
  schoolOverride?: MagicSchool;
  enchant?: WeaponEnchantId;
  /** 0 = ready (no sweep), 0..1 = remaining cooldown ratio */
  cooldownProgress?: number;
  /** Enables golden Warcraft proc marching-ants border */
  isProcced?: boolean;
  /** Animation phase in seconds for proc ants & enchant shimmer */
  animPhase?: number;
  /** Optional corner stack / charge number */
  stackCount?: number;
  /** Optional top-left hotkey stamp */
  keybind?: string;
}

export interface SchoolPalette {
  bgDeep: string;
  bgMid: string;
  bgGlow: string;
  glyphTop: string;
  glyphBottom: string;
  rimHighlight: string;
}

export const SCHOOL_PALETTES: Record<MagicSchool, SchoolPalette> = {
  PHYSICAL: {
    bgDeep: '#1a1310',
    bgMid: '#522c1b',
    bgGlow: '#b95a2a',
    glyphTop: '#fff3df',
    glyphBottom: '#d4a170',
    rimHighlight: '#ffd89e',
  },
  FIRE: {
    bgDeep: '#210906',
    bgMid: '#8a1f0b',
    bgGlow: '#f96816',
    glyphTop: '#fff7c7',
    glyphBottom: '#ff922e',
    rimHighlight: '#ffe066',
  },
  FROST: {
    bgDeep: '#071426',
    bgMid: '#124a82',
    bgGlow: '#3cb4f2',
    glyphTop: '#f2fcff',
    glyphBottom: '#78d2ff',
    rimHighlight: '#ccf2ff',
  },
  ARCANE: {
    bgDeep: '#14092a',
    bgMid: '#4c1d95',
    bgGlow: '#a855f7',
    glyphTop: '#faf0ff',
    glyphBottom: '#d896ff',
    rimHighlight: '#f0abfc',
  },
  HOLY: {
    bgDeep: '#211807',
    bgMid: '#7c5310',
    bgGlow: '#eab308',
    glyphTop: '#fffce8',
    glyphBottom: '#f7ca48',
    rimHighlight: '#fef08a',
  },
  SHADOW: {
    bgDeep: '#10061a',
    bgMid: '#3f125e',
    bgGlow: '#8b2fc9',
    glyphTop: '#f5e6ff',
    glyphBottom: '#b96be8',
    rimHighlight: '#e879f9',
  },
  NATURE: {
    bgDeep: '#081a0f',
    bgMid: '#1a5c2d',
    bgGlow: '#3fbf5a',
    glyphTop: '#eeffdf',
    glyphBottom: '#7be077',
    rimHighlight: '#bef264',
  },
};

export interface RarityFrameStyle {
  outerLight: string;
  outerDark: string;
  innerGlow: string;
  studHex: string;
}

export const RARITY_FRAME_STYLES: Record<ItemRarity, RarityFrameStyle> = {
  POOR: {
    outerLight: '#8c8d94',
    outerDark: '#3c3e45',
    innerGlow: 'rgba(157, 157, 157, 0.25)',
    studHex: '#6b7280',
  },
  COMMON: {
    outerLight: '#e5e7eb',
    outerDark: '#6b7280',
    innerGlow: 'rgba(255, 255, 255, 0.28)',
    studHex: '#d1d5db',
  },
  UNCOMMON: {
    outerLight: '#4ade80',
    outerDark: '#14532d',
    innerGlow: 'rgba(34, 197, 94, 0.42)',
    studHex: '#86efac',
  },
  RARE: {
    outerLight: '#60a5fa',
    outerDark: '#1e3a8a',
    innerGlow: 'rgba(59, 130, 246, 0.48)',
    studHex: '#93c5fd',
  },
  EPIC: {
    outerLight: '#d8b4fe',
    outerDark: '#581c87',
    innerGlow: 'rgba(168, 85, 247, 0.56)',
    studHex: '#e9d5ff',
  },
  LEGENDARY: {
    outerLight: '#ffd266',
    outerDark: '#9a3412',
    innerGlow: 'rgba(255, 128, 0, 0.68)',
    studHex: '#fff3b0',
  },
};

// ============================================================================
// DETERMINISTIC SEEDING & CACHE KEY UTILITIES (Pure — Unit Testable)
// ============================================================================

export function fnv1aHash(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRng(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildCompositorCacheKey(opts: IconComposeOptions): string {
  const size = opts.size ?? 128;
  const dpr = opts.hiDpiScale ?? 2;
  const rarity = opts.rarityOverride ?? 'DEF';
  const school = opts.schoolOverride ?? 'DEF';
  const enchant = opts.enchant ?? 'NONE';
  const cdBucket = Math.round(Math.max(0, Math.min(1, opts.cooldownProgress ?? 0)) * 100);
  const procBucket = opts.isProcced ? Math.round(((opts.animPhase ?? 0) % 1) * 16) : -1;
  const stack = opts.stackCount ?? 0;
  const kb = opts.keybind ?? '';
  return `${opts.iconId}|${size}x${dpr}|${rarity}|${school}|${enchant}|cd${cdBucket}|p${procBucket}|s${stack}|k${kb}`;
}

export function computeCooldownSweepAngles(cooldownProgress: number): {
  active: boolean;
  startAngle: number;
  endAngle: number;
} {
  const clamped = Math.max(0, Math.min(1, cooldownProgress));
  if (clamped <= 0.001) {
    return { active: false, startAngle: -Math.PI / 2, endAngle: -Math.PI / 2 };
  }
  const startAngle = -Math.PI / 2;
  const endAngle = startAngle + clamped * Math.PI * 2;
  return { active: true, startAngle, endAngle };
}

// ============================================================================
// RUNTIME SVG CACHE & MULTI-PASS CANVAS COMPOSITOR
// ============================================================================

const svgImageCache = new Map<string, HTMLImageElement>();
const svgPendingLoads = new Map<string, Promise<HTMLImageElement | null>>();
const renderedDataUrlCache = new Map<string, string>();
let totalCacheHits = 0;
let totalComposites = 0;

export function getCompositorStats(): {
  cachedUrls: number;
  loadedSvgs: number;
  totalComposites: number;
  totalCacheHits: number;
} {
  return {
    cachedUrls: renderedDataUrlCache.size,
    loadedSvgs: svgImageCache.size,
    totalComposites,
    totalCacheHits,
  };
}

export function clearCompositorCache(): void {
  renderedDataUrlCache.clear();
}

export function loadSvgGlyphImage(spec: IconAssetSpec): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  const cached = svgImageCache.get(spec.id);
  if (cached) return Promise.resolve(cached);

  const existingPromise = svgPendingLoads.get(spec.id);
  if (existingPromise) return existingPromise;

  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      svgImageCache.set(spec.id, img);
      svgPendingLoads.delete(spec.id);
      resolve(img);
    };
    img.onerror = () => {
      svgPendingLoads.delete(spec.id);
      resolve(null);
    };
    img.src = spec.svgUrl;
  });

  svgPendingLoads.set(spec.id, p);
  return p;
}

export async function preloadAllIconSvgs(): Promise<number> {
  const results = await Promise.all(ICON_MANIFEST.map((spec) => loadSvgGlyphImage(spec)));
  return results.filter((img): img is HTMLImageElement => img !== null).length;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Pass 1: Hand-painted oil brushstroke backdrop + warm light pool + magical embers.
 */
function renderBackdropPass(
  ctx: CanvasRenderingContext2D,
  size: number,
  palette: SchoolPalette,
  rng: () => number,
): void {
  const half = size * 0.5;
  const radGrad = ctx.createRadialGradient(half, size * 0.44, size * 0.06, half, half, size * 0.64);
  radGrad.addColorStop(0, palette.bgGlow);
  radGrad.addColorStop(0.54, palette.bgMid);
  radGrad.addColorStop(1, palette.bgDeep);
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, size, size);

  // Diagonal impasto oil-paint brushwork
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const cx = half + (rng() - 0.5) * size * 0.42;
    const cy = half + (rng() - 0.5) * size * 0.42;
    const radius = size * (0.14 + rng() * 0.28);
    const a0 = rng() * Math.PI * 2;
    const span = 0.7 + rng() * 1.45;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, a0, a0 + span);
    ctx.strokeStyle = i % 2 === 0 ? palette.rimHighlight : palette.bgGlow;
    ctx.globalAlpha = 0.14 + rng() * 0.16;
    ctx.lineWidth = size * (0.025 + rng() * 0.04);
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Atmospheric sparkle motes
  for (let i = 0; i < 16; i++) {
    const mx = size * (0.12 + rng() * 0.76);
    const my = size * (0.12 + rng() * 0.76);
    const mr = size * (0.009 + rng() * 0.017);
    ctx.globalAlpha = 0.28 + rng() * 0.52;
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : palette.rimHighlight;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Pass 2: Sculpted metallic/painterly glyph silhouette using real SVG (or Path2D fallback).
 */
function renderGlyphPass(
  ctx: CanvasRenderingContext2D,
  size: number,
  spec: IconAssetSpec,
  palette: SchoolPalette,
  svgImg: HTMLImageElement | null,
): void {
  // Render onto an offscreen scratch canvas so we can tint the SVG with a rich vertical metallic gradient
  const scratch = document.createElement('canvas');
  scratch.width = size;
  scratch.height = size;
  const sctx = scratch.getContext('2d');
  if (!sctx) return;

  const pad = size * 0.16;
  const drawSize = size - pad * 2;

  if (svgImg && svgImg.complete && svgImg.naturalWidth > 0) {
    sctx.drawImage(svgImg, pad, pad, drawSize, drawSize);
  } else {
    sctx.save();
    sctx.translate(pad, pad);
    const scale = drawSize / 512;
    sctx.scale(scale, scale);
    sctx.fillStyle = '#ffffff';
    const p2d = new Path2D(spec.fallbackPath);
    sctx.fill(p2d, 'evenodd');
    sctx.restore();
  }

  // Tint silhouette with painterly top-to-bottom metallic sheen
  sctx.globalCompositeOperation = 'source-in';
  const fillGrad = sctx.createLinearGradient(0, pad, 0, size - pad);
  fillGrad.addColorStop(0, palette.glyphTop);
  fillGrad.addColorStop(0.55, palette.glyphBottom);
  fillGrad.addColorStop(1, palette.bgMid);
  sctx.fillStyle = fillGrad;
  sctx.fillRect(0, 0, size, size);
  sctx.globalCompositeOperation = 'source-over';

  // Cast deep embossed shadow onto main canvas
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = size * 0.085;
  ctx.shadowOffsetX = size * 0.015;
  ctx.shadowOffsetY = size * 0.032;
  ctx.drawImage(scratch, 0, 0);

  // Second warm painterly rim-glow pass
  ctx.shadowColor = palette.rimHighlight;
  ctx.shadowBlur = size * 0.045;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = -size * 0.008;
  ctx.globalAlpha = 0.88;
  ctx.drawImage(scratch, 0, 0);
  ctx.restore();
}

/**
 * Pass 3: Iconic Warcraft multi-stop metallic beveled border + glass top sheen + corner studs.
 */
function renderWarcraftBevelPass(
  ctx: CanvasRenderingContext2D,
  size: number,
  rarity: ItemRarity,
): void {
  const frame = RARITY_FRAME_STYLES[rarity];
  const inset = size * 0.042;
  const radius = size * 0.095;

  ctx.save();

  // Inner vignette + top glossy specular arc (classic Warcraft icon dome polish)
  const glossGrad = ctx.createLinearGradient(0, inset, 0, size * 0.52);
  glossGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
  glossGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.05)');
  glossGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  drawRoundedRectPath(ctx, inset, inset, size - inset * 2, size * 0.48, radius * 0.7);
  ctx.fillStyle = glossGrad;
  ctx.fill();

  // Inner dark chisel groove
  drawRoundedRectPath(ctx, inset * 1.35, inset * 1.35, size - inset * 2.7, size - inset * 2.7, radius * 0.72);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.86)';
  ctx.lineWidth = size * 0.036;
  ctx.stroke();

  // Inner rarity aura
  drawRoundedRectPath(ctx, inset * 1.4, inset * 1.4, size - inset * 2.8, size - inset * 2.8, radius * 0.7);
  ctx.strokeStyle = frame.innerGlow;
  ctx.lineWidth = size * 0.022;
  ctx.stroke();

  // Outer sculpted metallic bevel gradient
  const metalGrad = ctx.createLinearGradient(0, 0, size, size);
  metalGrad.addColorStop(0, frame.outerLight);
  metalGrad.addColorStop(0.32, frame.outerDark);
  metalGrad.addColorStop(0.65, frame.outerLight);
  metalGrad.addColorStop(1, frame.outerDark);

  drawRoundedRectPath(ctx, inset * 0.6, inset * 0.6, size - inset * 1.2, size - inset * 1.2, radius);
  ctx.strokeStyle = metalGrad;
  ctx.lineWidth = size * 0.058;
  ctx.stroke();

  // Crisp 1px outer obsidian rim
  drawRoundedRectPath(ctx, 1, 1, size - 2, size - 2, radius * 1.05);
  ctx.strokeStyle = 'rgba(6, 8, 12, 0.95)';
  ctx.lineWidth = Math.max(1.5, size * 0.015);
  ctx.stroke();

  // Ornate forged corner rivets for Rare / Epic / Legendary
  if (rarity === 'RARE' || rarity === 'EPIC' || rarity === 'LEGENDARY') {
    const studOffset = size * 0.075;
    const studRadius = size * (rarity === 'LEGENDARY' ? 0.028 : 0.021);
    const corners: Array<[number, number]> = [
      [studOffset, studOffset],
      [size - studOffset, studOffset],
      [studOffset, size - studOffset],
      [size - studOffset, size - studOffset],
    ];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, studRadius, 0, Math.PI * 2);
      ctx.fillStyle = frame.studHex;
      ctx.fill();
      ctx.strokeStyle = '#090b10';
      ctx.lineWidth = Math.max(1, size * 0.01);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Pass 4: Enchant shimmer, Radial Cooldown Sweep, Proc Marching-Ants & Stack/Keybind Badges.
 */
function renderOverlayPass(
  ctx: CanvasRenderingContext2D,
  size: number,
  opts: IconComposeOptions,
  rng: () => number,
): void {
  const enchant = opts.enchant ?? 'NONE';
  const phase = opts.animPhase ?? 0;

  // 4A. Weapon Enchant Aura Sheen
  if (enchant !== 'NONE') {
    const meta = ENCHANT_META[enchant];
    ctx.save();
    const diagShift = ((phase * 0.65) % 1) * size * 1.8 - size * 0.4;
    const sheen = ctx.createLinearGradient(diagShift - size * 0.22, 0, diagShift + size * 0.22, size);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, `${meta.primaryHex}66`);
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(size * 0.06, size * 0.06, size * 0.88, size * 0.88);

    // Floating enchant sparks
    for (let i = 0; i < 8; i++) {
      const sx = size * (0.14 + rng() * 0.72);
      const sy = size * (0.14 + rng() * 0.72);
      ctx.fillStyle = i % 2 === 0 ? meta.secondaryHex : meta.primaryHex;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(sx, sy, size * 0.018, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4B. Radial Cooldown Sweep
  const sweep = computeCooldownSweepAngles(opts.cooldownProgress ?? 0);
  if (sweep.active) {
    const half = size * 0.5;
    ctx.save();
    drawRoundedRectPath(ctx, size * 0.05, size * 0.05, size * 0.9, size * 0.9, size * 0.07);
    ctx.clip();

    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.arc(half, half, size * 0.78, sweep.startAngle, sweep.endAngle, false);
    ctx.closePath();
    ctx.fillStyle = 'rgba(5, 8, 15, 0.72)';
    ctx.fill();

    // Glowing leading sweep edge
    ctx.beginPath();
    ctx.moveTo(half, half);
    ctx.lineTo(half + Math.cos(sweep.endAngle) * size * 0.75, half + Math.sin(sweep.endAngle) * size * 0.75);
    ctx.strokeStyle = 'rgba(248, 224, 140, 0.92)';
    ctx.lineWidth = Math.max(1.5, size * 0.018);
    ctx.stroke();
    ctx.restore();
  }

  // 4C. Warcraft Proc Marching-Ants Golden Glow
  if (opts.isProcced) {
    const inset = size * 0.055;
    ctx.save();
    ctx.shadowColor = '#ffd700';
    ctx.shadowBlur = size * 0.09;
    drawRoundedRectPath(ctx, inset, inset, size - inset * 2, size - inset * 2, size * 0.08);
    ctx.strokeStyle = '#fff3a0';
    ctx.lineWidth = size * 0.038;
    ctx.setLineDash([size * 0.11, size * 0.065]);
    ctx.lineDashOffset = -(phase * size * 0.55);
    ctx.stroke();
    ctx.restore();
  }

  // 4D. Keybind (Top-Left) & Stack Count (Bottom-Right)
  if (opts.keybind) {
    ctx.save();
    ctx.font = `700 ${Math.round(size * 0.16)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.lineWidth = size * 0.025;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.95)';
    ctx.strokeText(opts.keybind, size * 0.11, size * 0.09);
    ctx.fillStyle = '#f8f4e6';
    ctx.fillText(opts.keybind, size * 0.11, size * 0.09);
    ctx.restore();
  }

  if (opts.stackCount !== undefined && opts.stackCount > 0) {
    const label = String(opts.stackCount);
    ctx.save();
    ctx.font = `800 ${Math.round(size * 0.19)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = size * 0.028;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.96)';
    ctx.strokeText(label, size * 0.89, size * 0.91);
    ctx.fillStyle = '#fde047';
    ctx.fillText(label, size * 0.89, size * 0.91);
    ctx.restore();
  }
}

/**
 * Renders a complete multi-pass 128px HiDPI Warcraft icon directly onto a target canvas.
 */
export function composeIconToCanvas(
  canvas: HTMLCanvasElement,
  opts: IconComposeOptions,
): void {
  const spec = ICON_BY_ID[opts.iconId] ?? ICON_MANIFEST[0];
  if (!spec) return;

  const logicalSize = opts.size ?? 128;
  const scale = opts.hiDpiScale ?? 2;
  const pixelSize = Math.round(logicalSize * scale);

  if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
    canvas.width = pixelSize;
    canvas.height = pixelSize;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const school = opts.schoolOverride ?? spec.school;
  const rarity = opts.rarityOverride ?? spec.rarity;
  const palette = SCHOOL_PALETTES[school];
  const rng = createSeededRng(fnv1aHash(`${spec.id}:${school}`));
  const svgImg = svgImageCache.get(spec.id) ?? null;

  ctx.clearRect(0, 0, pixelSize, pixelSize);
  renderBackdropPass(ctx, pixelSize, palette, rng);
  renderGlyphPass(ctx, pixelSize, spec, palette, svgImg);
  renderWarcraftBevelPass(ctx, pixelSize, rarity);
  renderOverlayPass(ctx, pixelSize, opts, rng);

  totalComposites++;
}

/**
 * Synchronous cached Data-URL generator for 128x128 HiDPI Warcraft icons.
 */
export function getComposedIconUrl(opts: IconComposeOptions): string {
  if (typeof document === 'undefined') return '';
  const key = buildCompositorCacheKey(opts);
  const cached = renderedDataUrlCache.get(key);
  if (cached) {
    totalCacheHits++;
    return cached;
  }

  const canvas = document.createElement('canvas');
  composeIconToCanvas(canvas, opts);
  const url = canvas.toDataURL('image/png');
  // Cap cache size cleanly so animated previews don't bloat memory
  if (renderedDataUrlCache.size > 400) {
    const firstKey = renderedDataUrlCache.keys().next().value;
    if (firstKey) renderedDataUrlCache.delete(firstKey);
  }
  renderedDataUrlCache.set(key, url);
  return url;
}
