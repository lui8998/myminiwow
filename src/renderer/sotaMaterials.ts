/**
 * SOTA Procedural PBR Hand-Painted Warcraft Material Texture Library
 * Generates tileable CanvasTexture bump/roughness/albedo micro-detail maps once and caches them,
 * giving forged armor plate, hammered iron, woven robes, cracked wood, mossy stone, leather straps,
 * fur, and scales genuine tactile PBR micro-relief with zero external 404 dependencies.
 *
 * Includes cinematic dual-tone Rim Backlighting profiles (HERO / ENEMY / FELLOW / PROP) so characters
 * pop with crisp three-dimensional volume against both dark dungeons and sunlit valleys.
 */

import * as THREE from 'three';

interface CachedPbrMaps {
  plateBump: THREE.CanvasTexture;
  clothBump: THREE.CanvasTexture;
  furBump: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  rivetedMetalBump: THREE.CanvasTexture;
  stoneMossBump: THREE.CanvasTexture;
  woodCrackBump: THREE.CanvasTexture;
  ironHammeredBump: THREE.CanvasTexture;
}

let cachedMaps: CachedPbrMaps | null = null;

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  return [c, ctx];
}

function finalizeBumpTexture(canvas: HTMLCanvasElement, repeat = 2): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildPlateBump(): THREE.CanvasTexture {
  const S = 256;
  const pair = createCanvas(S);
  if (!pair) return new THREE.CanvasTexture(new ImageData(2, 2) as unknown as HTMLCanvasElement);
  const [c, ctx] = pair;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);

  // Brushed Damascus steel directional micro-grain
  for (let i = 0; i < 1100; i++) {
    const x = (i * 59) % S;
    const y = (i * 83) % S;
    const v = 104 + ((i * 23) % 48);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 14 + (i % 24), 1.5);
  }
  // Forged chamfered outer & inner armor bevel trim
  ctx.strokeStyle = '#262626';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, S - 16, S - 16);
  ctx.strokeStyle = '#dcdcdc';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(14, 14, S - 28, S - 28);
  ctx.strokeStyle = '#484848';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, S - 40, S - 40);

  // Gothic Warcraft filigree diamond & fleur-de-lis center scroll
  ctx.strokeStyle = '#424242';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(S / 2, 34);
  ctx.lineTo(S - 34, S / 2);
  ctx.lineTo(S / 2, S - 34);
  ctx.lineTo(34, S / 2);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = '#c8c8c8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(S / 2, 46);
  ctx.lineTo(S - 46, S / 2);
  ctx.lineTo(S / 2, S - 46);
  ctx.lineTo(46, S / 2);
  ctx.closePath();
  ctx.stroke();

  // Corner specular rivets
  ctx.fillStyle = '#efefef';
  for (const [rx, ry] of [[24, 24], [S - 24, 24], [24, S - 24], [S - 24, S - 24]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeBumpTexture(c, 2);
}

function buildClothBump(): THREE.CanvasTexture {
  const S = 256;
  const pair = createCanvas(S);
  if (!pair) return new THREE.CanvasTexture(new ImageData(2, 2) as unknown as HTMLCanvasElement);
  const [c, ctx] = pair;
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, S, S);
  // Tight royal tapestry weave + subtle embroidered trim bands
  for (let y = 0; y < S; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? '#9c9c9c' : '#5b5b5b';
    ctx.fillRect(0, y, S, 2);
  }
  for (let x = 0; x < S; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(200,200,200,0.42)' : 'rgba(48,48,48,0.42)';
    ctx.fillRect(x, 0, 2, S);
  }
  // Subtle embroidered geometric brocade stripe
  ctx.strokeStyle = 'rgba(220,220,220,0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, S - 20, S - 20);
  return finalizeBumpTexture(c, 3);
}

function buildFurBump(): THREE.CanvasTexture {
  const S = 256;
  const pair = createCanvas(S);
  if (!pair) return new THREE.CanvasTexture(new ImageData(2, 2) as unknown as HTMLCanvasElement);
  const [c, ctx] = pair;
  ctx.fillStyle = '#666666';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 1400; i++) {
    const x = (i * 53) % S;
    const y = (i * 37) % S;
    const shade = 64 + ((i * 29) % 120);
    ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 3) - 1) * 5, y + 10 + (i % 9));
    ctx.stroke();
  }
  return finalizeBumpTexture(c, 2);
}

function buildWoodBump(): THREE.CanvasTexture {
  const S = 256;
  const pair = createCanvas(S);
  if (!pair) return new THREE.CanvasTexture(new ImageData(2, 2) as unknown as HTMLCanvasElement);
  const [c, ctx] = pair;
  ctx.fillStyle = '#757575';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) {
    const v = 86 + Math.round(Math.sin(y * 0.16) * 32 + Math.cos(y * 0.45) * 18);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, S, 2);
  }
  // Organic knot rings
  ctx.strokeStyle = 'rgba(42,42,42,0.45)';
  ctx.lineWidth = 2;
  for (const [kx, ky, kr] of [[72, 92, 16], [190, 178, 12]]) {
    ctx.beginPath();
    ctx.ellipse(kx, ky, kr * 1.8, kr * 0.7, 0.15, 0, Math.PI * 2);
    ctx.stroke();
  }
  return finalizeBumpTexture(c, 2);
}

function buildWoodCrackBump(): THREE.CanvasTexture {
  const S = 256;
  const pair = createCanvas(S);
  if (!pair) return new THREE.CanvasTexture(new ImageData(2, 2) as unknown as HTMLCanvasElement);
  const [c, ctx] = pair;
  ctx.fillStyle = '#828282';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) {
    const v = 96 + Math.round(Math.sin(y * 0.14) * 28 + Math.cos(y * 0.42) * 14);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, S, 2);
  }
  ctx.strokeStyle = '#1b1b1b';
  ctx.lineWidth = 4;
  for (const py of [64, 128, 192]) {
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(S, py);
    ctx.stroke();
  }
  ctx.strokeStyle = '#2b2b2b';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const sx = (i * 47 + 15) % (S - 36);
    const sy = (i * 31 + 11) % (S - 16);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 24, sy + ((i % 2) * 2 - 1) * 5);
    ctx.lineTo(sx + 52, sy + ((i % 3) - 1) * 4);
    ctx.stroke();
  }
  return finalizeBumpTexture(c, 2);
}

function buildStoneMossBump(): THREE.CanvasTexture {
  const S = 256;
  const pair = createCanvas(S);
  if (!pair) return new THREE.CanvasTexture(new ImageData(2, 2) as unknown as HTMLCanvasElement);
  const [c, ctx] = pair;
  ctx.fillStyle = '#7a7a7a';
  ctx.fillRect(0, 0, S, S);
  const rowH = 64;
  for (let r = 0; r < 4; r++) {
    const y = r * rowH;
    const off = (r % 2) * 64;
    for (let x = -64; x < S; x += 128) {
      const shade = 108 + ((r * 23 + x) & 35);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x + off + 5, y + 5, 118, rowH - 10);
      ctx.strokeStyle = '#d0d0d0';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + off + 7, y + 7, 114, rowH - 14);
      ctx.strokeStyle = '#191919';
      ctx.lineWidth = 5;
      ctx.strokeRect(x + off + 2.5, y + 2.5, 123, rowH - 5);
    }
  }
  for (let i = 0; i < 360; i++) {
    const mx = (i * 67) % S;
    const my = ((i % 4) * 64) + ((i * 11) % 14) - 7;
    const v = 148 + (i % 56);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(mx, my, 4, 4);
  }
  return finalizeBumpTexture(c, 2);
}

function buildIronHammeredBump(): THREE.CanvasTexture {
  const S = 256;
  const pair = createCanvas(S);
  if (!pair) return new THREE.CanvasTexture(new ImageData(2, 2) as unknown as HTMLCanvasElement);
  const [c, ctx] = pair;
  ctx.fillStyle = '#707070';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) {
    const x = (i * 73 + 11) % S;
    const y = (i * 53 + 19) % S;
    const r = 4 + (i % 7);
    const g = ctx.createRadialGradient(x, y, 0.8, x, y, r);
    g.addColorStop(0, '#3e3e3e');
    g.addColorStop(0.72, '#888888');
    g.addColorStop(1, '#b2b2b2');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeBumpTexture(c, 2);
}

function buildRivetedMetalBump(): THREE.CanvasTexture {
  const S = 256;
  const pair = createCanvas(S);
  if (!pair) return new THREE.CanvasTexture(new ImageData(2, 2) as unknown as HTMLCanvasElement);
  const [c, ctx] = pair;
  ctx.fillStyle = '#7e7e7e';
  ctx.fillRect(0, 0, S, S);

  ctx.strokeStyle = '#242424';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, S - 8, S - 8);
  ctx.beginPath();
  ctx.moveTo(0, S / 2);
  ctx.lineTo(S, S / 2);
  ctx.moveTo(S / 2, 0);
  ctx.lineTo(S / 2, S);
  ctx.stroke();

  ctx.fillStyle = '#f0f0f0';
  for (const rx of [22, 104, 152, 234]) {
    for (const ry of [22, 104, 152, 234]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 6.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return finalizeBumpTexture(c, 2);
}

export function getSotaPbrMaps(): CachedPbrMaps | null {
  if (typeof document === 'undefined') return null;
  if (!cachedMaps) {
    cachedMaps = {
      plateBump: buildPlateBump(),
      clothBump: buildClothBump(),
      furBump: buildFurBump(),
      woodBump: buildWoodBump(),
      rivetedMetalBump: buildRivetedMetalBump(),
      stoneMossBump: buildStoneMossBump(),
      woodCrackBump: buildWoodCrackBump(),
      ironHammeredBump: buildIronHammeredBump(),
    };
  }
  return cachedMaps;
}

export type SotaSurfaceKind =
  | 'PLATE'
  | 'CLOTH'
  | 'FUR'
  | 'WOOD'
  | 'RIVETED'
  | 'STONE_MOSS'
  | 'WOOD_CRACK'
  | 'IRON_HAMMERED'
  | 'SKIN'
  | 'NONE';

export type RimLightProfile = 'HERO' | 'ENEMY' | 'FELLOW' | 'PROP';

export interface RimLightConfig {
  intensity: number;
  power: number;
  coolRgb: [number, number, number];
  warmRgb: [number, number, number];
}

export const RIM_LIGHT_PROFILES: Record<RimLightProfile, RimLightConfig> = {
  // Crisp cinematic dual-tone rim backlight so Our 5 Heroes pop like gleaming porcelain/gold figurines
  HERO: {
    intensity: 0.62,
    power: 1.95,
    coolRgb: [0.42, 0.88, 1.0],
    warmRgb: [1.0, 0.91, 0.56],
  },
  // Distinct menacing crimson-ember rim for Monsters & Bosses so hostile silhouettes read in 0.1s
  ENEMY: {
    intensity: 0.42,
    power: 2.25,
    coolRgb: [0.95, 0.24, 0.24],
    warmRgb: [1.0, 0.5, 0.26],
  },
  // Restrained low-contrast rim for Fellow Players so they enrich the world without competing with our squad
  FELLOW: {
    intensity: 0.06,
    power: 3.5,
    coolRgb: [0.34, 0.46, 0.58],
    warmRgb: [0.58, 0.56, 0.50],
  },
  // Subtle environmental prop edge shading — keeps background calm so units pop forward
  PROP: {
    intensity: 0.03,
    power: 3.8,
    coolRgb: [0.24, 0.34, 0.46],
    warmRgb: [0.54, 0.48, 0.38],
  },
};

const SOTA_MATERIAL_CACHE = new Map<string, THREE.MeshStandardMaterial>();

export function getSotaMaterialCacheSize(): number {
  return SOTA_MATERIAL_CACHE.size;
}

/**
 * Safely disposes a material or array of materials without tearing down
 * shared cached materials that are still referenced by other scene meshes.
 */
export function safeDisposeMaterial(mat: THREE.Material | THREE.Material[] | null | undefined): void {
  if (!mat) return;
  if (Array.isArray(mat)) {
    for (let i = 0; i < mat.length; i++) {
      const m = mat[i];
      if (m && !m.userData?.isSharedCached) {
        m.dispose();
      }
    }
    return;
  }
  if (!mat.userData?.isSharedCached) {
    mat.dispose();
  }
}

/**
 * Creates (or retrieves from the shared GPU material cache) a richly shaded, grounded PBR material
 * with procedural micro-relief and calibrated cinematic Fresnel rim backlighting.
 * Pass `unique = true` only when the caller mutates material properties per-instance (e.g. unit hit-flash).
 */
export function makeSotaMaterial(
  color: number | string,
  roughness: number,
  metalness: number,
  surface: SotaSurfaceKind = 'PLATE',
  emissive?: number | string,
  emissiveIntensity = 0,
  rimProfile: RimLightProfile = 'HERO',
  unique = false,
): THREE.MeshStandardMaterial {
  const cacheKey = unique
    ? ''
    : `${color}|${roughness.toFixed(3)}|${metalness.toFixed(3)}|${surface}|${emissive ?? 'none'}|${emissiveIntensity.toFixed(3)}|${rimProfile}`;

  if (!unique) {
    const cached = SOTA_MATERIAL_CACHE.get(cacheKey);
    if (cached) return cached;
  }

  const maps = getSotaPbrMaps();
  const bumpMap =
    !maps || surface === 'SKIN' || surface === 'NONE'
      ? null
      : surface === 'PLATE'
        ? maps.plateBump
        : surface === 'CLOTH'
          ? maps.clothBump
          : surface === 'FUR'
            ? maps.furBump
            : surface === 'WOOD'
              ? maps.woodBump
              : surface === 'WOOD_CRACK'
                ? maps.woodCrackBump
                : surface === 'STONE_MOSS'
                  ? maps.stoneMossBump
                  : surface === 'IRON_HAMMERED'
                    ? maps.ironHammeredBump
                    : maps.rivetedMetalBump;

  const bumpScale =
    surface === 'RIVETED'
      ? 0.048
      : surface === 'STONE_MOSS' || surface === 'WOOD_CRACK'
        ? 0.055
        : surface === 'IRON_HAMMERED' || surface === 'FUR'
          ? 0.038
          : 0.025;

  const baseColor = new THREE.Color(color);
  if (rimProfile === 'FELLOW') {
    // Muted cool-slate backdrop tint so fellow players never blur with our vibrant 5-man squad
    baseColor.lerp(new THREE.Color(0x526071), 0.44);
  }

  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: rimProfile === 'FELLOW' ? Math.min(0.95, roughness + 0.14) : roughness,
    metalness: rimProfile === 'FELLOW' ? metalness * 0.55 : metalness,
    bumpMap,
    bumpScale,
    emissive: emissive !== undefined ? new THREE.Color(emissive) : new THREE.Color(0x000000),
    emissiveIntensity: rimProfile === 'FELLOW' ? emissiveIntensity * 0.45 : emissiveIntensity,
  });

  const rim = RIM_LIGHT_PROFILES[rimProfile] ?? RIM_LIGHT_PROFILES.HERO;
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      vec3 rimNormal = normalize(vNormal);
      vec3 rimView = normalize(vViewPosition);
      float rimFresnel = pow(1.0 - max(dot(rimNormal, rimView), 0.0), ${rim.power.toFixed(2)});
      vec3 rimTint = mix(
        vec3(${rim.coolRgb[0].toFixed(2)}, ${rim.coolRgb[1].toFixed(2)}, ${rim.coolRgb[2].toFixed(2)}),
        vec3(${rim.warmRgb[0].toFixed(2)}, ${rim.warmRgb[1].toFixed(2)}, ${rim.warmRgb[2].toFixed(2)}),
        clamp(rimNormal.y * 0.5 + 0.5, 0.0, 1.0)
      );
      gl_FragColor.rgb += rimTint * rimFresnel * ${rim.intensity.toFixed(2)};
      #include <dithering_fragment>
      `,
    );
  };
  mat.customProgramCacheKey = () => `sota_warcraft_pbr_${surface}_${rimProfile}_v3`;

  if (!unique) {
    mat.userData.isSharedCached = true;
    SOTA_MATERIAL_CACHE.set(cacheKey, mat);
  }
  return mat;
}
