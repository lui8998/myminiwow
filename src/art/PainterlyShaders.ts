/**
 * Chronicles of Dawnshire (v4.0 Titan Architecture)
 * Custom GLSL Painterly Warcraft Shaders:
 *   1. Stylized Armor Rim-Light + Fresnel + Combat Hit-Flash (PBR onBeforeCompile extension)
 *   2. 4-Layer Terrain Splatmap Shader (Meadow Grass / Dirt Road / Dungeon Cobble / Volcanic Crust)
 *   3. Stylized Flowing Water & Caustics Shader
 *   4. Additive Loot Sky-Beam Pillar Shader (Rare / Epic / Legendary / Rune)
 */

import * as THREE from 'three';
import { RARITY_HEX, type ItemRarity } from '../assets/assetManifest';

export interface PainterlyRimUniforms {
  uRimColor: { value: THREE.Color };
  uRimPower: { value: number };
  uRimStrength: { value: number };
  uHitFlash: { value: number };
  uEnabled: { value: number };
}

export interface PainterlyRimOptions {
  rimColor?: string | number;
  rimPower?: number;
  rimStrength?: number;
}

/**
 * Extends a Three.js MeshStandardMaterial via `onBeforeCompile` so it keeps
 * 100% of PBR lighting, shadows, and RoomEnvironment reflections while adding:
 *  - Hand-painted Warcraft Fresnel rim highlight along grazing silhouettes
 *  - Subtle warm/cool stylized shadow-to-highlight color-temperature shift
 *  - Zero-allocation `uHitFlash` uniform for crisp combat impact flashes
 */
export function applyPainterlyRimShader(
  material: THREE.MeshStandardMaterial,
  options: PainterlyRimOptions = {},
): PainterlyRimUniforms {
  const uniforms: PainterlyRimUniforms = {
    uRimColor: { value: new THREE.Color(options.rimColor ?? '#f6d584') },
    uRimPower: { value: options.rimPower ?? 2.6 },
    uRimStrength: { value: options.rimStrength ?? 0.58 },
    uHitFlash: { value: 0.0 },
    uEnabled: { value: 1.0 },
  };

  material.userData.painterlyRimUniforms = uniforms;
  material.customProgramCacheKey = () => 'dawnshire_painterly_rim_v4';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = uniforms.uRimColor;
    shader.uniforms.uRimPower = uniforms.uRimPower;
    shader.uniforms.uRimStrength = uniforms.uRimStrength;
    shader.uniforms.uHitFlash = uniforms.uHitFlash;
    shader.uniforms.uEnabled = uniforms.uEnabled;

    shader.fragmentShader =
      `
      uniform vec3 uRimColor;
      uniform float uRimPower;
      uniform float uRimStrength;
      uniform float uHitFlash;
      uniform float uEnabled;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      if (uEnabled > 0.5) {
        vec3 pViewDir = normalize(vViewPosition);
        vec3 pNormal = normalize(normal);
        float pNdotV = clamp(dot(pNormal, pViewDir), 0.0, 1.0);
        float pFresnel = pow(1.0 - pNdotV, uRimPower);
        // Quantized painterly stepping blended smoothly for hand-painted Warcraft armor feel
        float pStepRim = mix(pFresnel, smoothstep(0.18, 0.72, pFresnel), 0.45);
        gl_FragColor.rgb += uRimColor * pStepRim * uRimStrength;
        // Subtle shadow-cool / highlight-warm painterly grade
        float pLuma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
        vec3 pCoolShadow = gl_FragColor.rgb * vec3(0.92, 0.95, 1.06);
        vec3 pWarmLight = gl_FragColor.rgb * vec3(1.04, 1.01, 0.94);
        gl_FragColor.rgb = mix(pCoolShadow, pWarmLight, smoothstep(0.15, 0.75, pLuma));
      }
      if (uHitFlash > 0.001) {
        vec3 flashTint = mix(vec3(1.0, 0.28, 0.18), vec3(1.0, 0.97, 0.88), uHitFlash);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, flashTint, clamp(uHitFlash * 0.85, 0.0, 0.9));
      }
      #include <dithering_fragment>
      `,
    );
  };

  material.needsUpdate = true;
  return uniforms;
}

// ============================================================================
// 2. 4-LAYER PROCEDURAL TERRAIN SPLATMAP SHADER (GLSL)
// ============================================================================

export const TERRAIN_SPLAT_VERTEX_GLSL = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const TERRAIN_SPLAT_FRAGMENT_GLSL = /* glsl */ `
  uniform float uTime;
  uniform vec4 uLayerWeights; // x: Grass, y: Dirt Road, z: Dungeon Cobble, w: Volcanic Crust
  uniform vec3 uSunDir;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 3; i++) {
      v += amp * valueNoise(p);
      p *= 2.07;
      amp *= 0.5;
    }
    return v;
  }

  // Layer 1: Goldbrook Painterly Meadow Grass
  vec3 sampleGrass(vec2 p) {
    float brush = fbm(vec2(p.x * 2.2, p.y * 5.8));
    float patchN = fbm(p * 0.45);
    vec3 deepGreen = vec3(0.16, 0.30, 0.14);
    vec3 sunlitGreen = vec3(0.35, 0.50, 0.21);
    vec3 goldenTip = vec3(0.54, 0.58, 0.24);
    vec3 col = mix(deepGreen, sunlitGreen, smoothstep(0.25, 0.78, brush));
    return mix(col, goldenTip, smoothstep(0.55, 0.9, patchN) * 0.45);
  }

  // Layer 2: Worn Shire Dirt Country Road with Wheel Rut Grain
  vec3 sampleDirtRoad(vec2 p) {
    float grit = fbm(p * 3.4);
    float pebble = valueNoise(p * 11.0);
    vec3 loamy = vec3(0.32, 0.24, 0.16);
    vec3 ochre = vec3(0.53, 0.41, 0.27);
    vec3 col = mix(loamy, ochre, smoothstep(0.2, 0.8, grit));
    return col * (0.9 + 0.2 * pebble);
  }

  // Layer 3: Ironcove Mossy Dungeon Cobblestone
  vec3 sampleCobble(vec2 p) {
    vec2 cell = fract(p * 1.45);
    vec2 id = floor(p * 1.45);
    float jitter = hash21(id) * 0.18;
    vec2 d = abs(cell - 0.5);
    float mortar = smoothstep(0.42, 0.47, max(d.x, d.y));
    float stoneTint = 0.85 + 0.3 * hash21(id + 7.1);
    vec3 stone = vec3(0.32, 0.35, 0.40) * stoneTint;
    vec3 moss = vec3(0.16, 0.25, 0.15);
    float grain = fbm(p * 4.5 + jitter);
    stone *= (0.85 + 0.28 * grain);
    return mix(stone, moss, mortar * 0.88);
  }

  // Layer 4: Blackcrag Volcanic Basalt + Glowing Magma Cracks
  vec3 sampleVolcanic(vec2 p) {
    float n1 = fbm(p * 1.6);
    float n2 = fbm(p * 3.2 + vec2(uTime * 0.08, -uTime * 0.05));
    float crack = 1.0 - smoothstep(0.0, 0.09, abs(n1 - 0.5));
    vec3 basalt = vec3(0.14, 0.12, 0.15) * (0.8 + 0.4 * n2);
    vec3 magma = vec3(1.15, 0.38, 0.06) * (0.85 + 0.3 * sin(uTime * 2.2 + p.x));
    return mix(basalt, magma, crack * 0.92);
  }

  void main() {
    vec2 wp = vWorldPos.xz;
    float distCenter = length(wp);

    // Procedural spatial splat distribution modulated by uLayerWeights
    float roadMask = exp(-pow(wp.x * 0.42 - sin(wp.y * 0.35) * 0.7, 2.0)) * uLayerWeights.y;
    float cobbleMask = (1.0 - smoothstep(1.8, 3.6, distCenter)) * uLayerWeights.z;
    float volcanicMask = smoothstep(4.2, 7.6, distCenter) * uLayerWeights.w;
    float grassMask = max(0.05, uLayerWeights.x * (1.0 - roadMask * 0.75) * (1.0 - cobbleMask * 0.85));

    vec4 w = vec4(grassMask, roadMask, cobbleMask, volcanicMask);
    float sumW = max(0.001, w.x + w.y + w.z + w.w);
    w /= sumW;

    vec3 col =
      sampleGrass(wp) * w.x +
      sampleDirtRoad(wp) * w.y +
      sampleCobble(wp) * w.z +
      sampleVolcanic(wp) * w.w;

    // Stylized Warcraft directional lighting ramp + radial pedestal vignette
    float ndl = clamp(dot(normalize(vWorldNormal), normalize(uSunDir)), 0.0, 1.0);
    float ramp = mix(0.62, 1.12, smoothstep(0.05, 0.85, ndl));
    col *= ramp;

    // Circular soft border fade into stage floor
    float edgeDist = length(vWorldPos.xz);
    float fogFactor = smoothstep(uFogNear, uFogFar, edgeDist);
    col = mix(col, uFogColor, fogFactor);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createTerrainSplatMaterial(
  initialWeights = new THREE.Vector4(1.0, 0.7, 0.9, 0.45),
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uLayerWeights: { value: initialWeights.clone() },
      uSunDir: { value: new THREE.Vector3(0.55, 0.82, 0.38).normalize() },
      uFogColor: { value: new THREE.Color('#0c1019') },
      uFogNear: { value: 6.5 },
      uFogFar: { value: 12.2 },
    },
    vertexShader: TERRAIN_SPLAT_VERTEX_GLSL,
    fragmentShader: TERRAIN_SPLAT_FRAGMENT_GLSL,
  });
}

// ============================================================================
// 3. STYLIZED FLOWING WATER & CAUSTICS SHADER (GLSL)
// ============================================================================

export const STYLIZED_WATER_VERTEX_GLSL = /* glsl */ `
  uniform float uTime;
  uniform float uWaveSpeed;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float wave = sin(pos.x * 2.6 + uTime * uWaveSpeed) * 0.025
               + cos(pos.y * 3.1 - uTime * uWaveSpeed * 0.85) * 0.02;
    pos.z += wave;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const STYLIZED_WATER_FRAGMENT_GLSL = /* glsl */ `
  uniform float uTime;
  uniform float uWaveSpeed;
  uniform vec3 uShallowColor;
  uniform vec3 uDeepColor;
  uniform vec3 uFoamColor;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  float causticPattern(vec2 p, float t) {
    float c1 = sin(p.x * 4.5 + t * 1.4) * cos(p.y * 4.2 - t * 1.1);
    float c2 = sin((p.x + p.y) * 3.6 - t * 1.7);
    return smoothstep(0.45, 0.92, (c1 + c2) * 0.5 + 0.5);
  }

  void main() {
    vec2 centered = vUv * 2.0 - 1.0;
    float r = length(centered);
    if (r > 1.0) discard;

    float t = uTime * uWaveSpeed;
    float caustics = causticPattern(vWorldPos.xz * 1.15, t);
    vec3 waterCol = mix(uDeepColor, uShallowColor, smoothstep(0.15, 0.95, r));
    waterCol += vec3(0.28, 0.56, 0.68) * caustics * 0.42;

    // Animated shoreline foam ring
    float foamWave = sin(atan(centered.y, centered.x) * 8.0 + t * 1.8) * 0.035;
    float foamMask = smoothstep(0.80 + foamWave, 0.96, r);
    waterCol = mix(waterCol, uFoamColor, foamMask * 0.85);

    float alpha = (1.0 - smoothstep(0.92, 1.0, r)) * 0.86;
    gl_FragColor = vec4(waterCol, alpha);
  }
`;

export function createStylizedWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWaveSpeed: { value: 1.35 },
      uShallowColor: { value: new THREE.Color('#2d95b5') },
      uDeepColor: { value: new THREE.Color('#0c3554') },
      uFoamColor: { value: new THREE.Color('#dff7ff') },
    },
    vertexShader: STYLIZED_WATER_VERTEX_GLSL,
    fragmentShader: STYLIZED_WATER_FRAGMENT_GLSL,
    transparent: true,
    depthWrite: false,
  });
}

// ============================================================================
// 4. ADDITIVE LOOT SKY-BEAM PILLAR SHADER (GLSL)
// ============================================================================

export const LOOT_PILLAR_VERTEX_GLSL = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vNormalView = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const LOOT_PILLAR_FRAGMENT_GLSL = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uIntensity;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vec3 viewDir = normalize(-vViewPos);
    float centerCore = pow(abs(dot(normalize(vNormalView), viewDir)), 1.35);

    // Rising energy ribbons
    float ribbonA = sin(vUv.x * 18.8495 + uTime * 2.2 - vUv.y * 8.0) * 0.5 + 0.5;
    float ribbonB = sin(vUv.x * 12.5663 - uTime * 1.5 - vUv.y * 14.0) * 0.5 + 0.5;
    float energy = 0.55 + 0.45 * smoothstep(0.2, 0.9, ribbonA * 0.65 + ribbonB * 0.35);

    float verticalFade = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.32, 1.0, vUv.y));
    float alpha = centerCore * verticalFade * energy * uIntensity;
    vec3 finalCol = mix(uColor, vec3(1.0, 0.97, 0.88), centerCore * 0.48);

    gl_FragColor = vec4(finalCol, clamp(alpha, 0.0, 0.92));
  }
`;

export function createLootPillarMaterial(rarity: ItemRarity = 'LEGENDARY'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(RARITY_HEX[rarity]) },
      uIntensity: { value: rarity === 'LEGENDARY' ? 0.92 : rarity === 'EPIC' ? 0.82 : 0.72 },
    },
    vertexShader: LOOT_PILLAR_VERTEX_GLSL,
    fragmentShader: LOOT_PILLAR_FRAGMENT_GLSL,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function setLootPillarRarity(material: THREE.ShaderMaterial, rarity: ItemRarity): void {
  const colUniform = material.uniforms.uColor;
  const intUniform = material.uniforms.uIntensity;
  if (colUniform?.value instanceof THREE.Color) {
    colUniform.value.set(RARITY_HEX[rarity]);
  }
  if (intUniform) {
    intUniform.value = rarity === 'LEGENDARY' ? 0.95 : rarity === 'EPIC' ? 0.84 : 0.72;
  }
}
