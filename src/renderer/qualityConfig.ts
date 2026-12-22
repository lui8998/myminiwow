/**
 * Graphics Quality Preset Configuration
 * Allows instant switching between:
 * - ULTRA (极致画质): High-DPI crispness, soft shadows, Selective Bloom, full interactive grass & cloth physics
 * - SMOOTH (电竞丝滑流畅): Zero-stutter 1.0x render scale, baked deep contact shadows, direct single-pass render,
 *   trimmed grass/particles & lightweight fellow-player cloth animation for rock-solid high FPS.
 */

export type GraphicsQualityPreset = 'ULTRA' | 'SMOOTH';

export interface GraphicsQualityBudget {
  preset: GraphicsQualityPreset;
  labelEn: string;
  labelZh: string;
  pixelRatioCap: number;
  enableShadows: boolean;
  enableBloom: boolean;
  enableVolumetricFog: boolean;
  grassVisibleRatio: number;      // 0..1 fraction of instanced grass tufts rendered
  ambientMoteVisibleRatio: number; // 0..1 fraction of floating motes rendered
  enableFellowVerletCape: boolean; // False = cheap trigonometric sway for distant/fellow capes
  maxParticleBursts: number;
  horizonUpdateStride: number;     // 1 = every frame, 2 = every 2nd frame for distant patrols
}

export const GRAPHICS_QUALITY_PRESETS: Record<GraphicsQualityPreset, GraphicsQualityBudget> = {
  ULTRA: {
    preset: 'ULTRA',
    labelEn: 'Ultra',
    labelZh: '极致画质',
    pixelRatioCap: 2,
    enableShadows: true,
    enableBloom: true,
    enableVolumetricFog: true,
    grassVisibleRatio: 1.0,
    ambientMoteVisibleRatio: 1.0,
    enableFellowVerletCape: true,
    maxParticleBursts: 140,
    horizonUpdateStride: 1,
  },
  SMOOTH: {
    preset: 'SMOOTH',
    labelEn: 'Esports Smooth',
    labelZh: '电竞丝滑流畅',
    pixelRatioCap: 1.0,
    enableShadows: false,
    enableBloom: false,
    enableVolumetricFog: false,
    grassVisibleRatio: 0.32,
    ambientMoteVisibleRatio: 0.35,
    enableFellowVerletCape: false,
    maxParticleBursts: 56,
    horizonUpdateStride: 2,
  },
};

const STORAGE_KEY = 'dawnshire_graphics_quality_v1';

export function loadSavedQualityPreset(): GraphicsQualityPreset {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw === 'SMOOTH' || raw === 'ULTRA') return raw;
  } catch {
    // Ignore storage access errors in sandboxed iframes
  }
  return 'ULTRA';
}

export function saveQualityPreset(preset: GraphicsQualityPreset): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, preset);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function getQualityBudget(preset: GraphicsQualityPreset): GraphicsQualityBudget {
  return GRAPHICS_QUALITY_PRESETS[preset] ?? GRAPHICS_QUALITY_PRESETS.ULTRA;
}
