/**
 * Gate 5 (Overhaul 4) — Rich World Stage Upgrades
 * - High-Density Interactive Trampled Grass (InstancedMesh + PBR onBeforeCompile vertex displacement)
 *   that physically bends & flattens under Heroes, Mounts, Pets, and the Dwarven Steam War-Rig!
 * - Cathedral Volumetric God-Rays (golden sunlit dust shafts)
 * - Selective Bloom Post-Processing Pipeline (EffectComposer + UnrealBloomPass on GPU; clean direct pass on Software WebGL)
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { RealmTheme } from '../sim/types';
import {
  BIOME_ATMOSPHERE_PROFILES,
  BLOOM_AND_CONTRAST_CONFIG,
} from './vfxLightingConfig';

export interface TramplerFootprint {
  x: number;
  z: number;
  radius: number;
  strength: number;
}

const MAX_TRAMPLERS = 8;

/**
 * 2,400-tuft high-density PBR interactive grass meadow whose blades dynamically bend
 * away from heroes, mounts, pets, and War-Rig treads while swaying in the breeze.
 */
export class InteractiveGrassField {
  public readonly mesh: THREE.InstancedMesh;
  private readonly mat: THREE.MeshStandardMaterial;
  private readonly geo: THREE.BufferGeometry;
  private maxPlacedCount = 0;
  private readonly uniforms: {
    uTime: { value: number };
    uTramplers: { value: THREE.Vector4[] };
  };

  constructor(count = 620) {
    // Broad, curved 4-blade woodland leaf-clump geometry (natural broad-leaf tuft, never thin white toothpicks!)
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];

    const addCurvedBlade = (rotY: number, lean: number, h: number, w: number, tiltOut: number) => {
      const c = Math.cos(rotY);
      const s = Math.sin(rotY);
      const rx = c;
      const rz = s;
      const fx = -s;
      const fz = c;

      const b0x = -w * 0.5 * rx + fx * tiltOut * 0.2;
      const b0z = -w * 0.5 * rz + fz * tiltOut * 0.2;
      const b1x = w * 0.5 * rx + fx * tiltOut * 0.2;
      const b1z = w * 0.5 * rz + fz * tiltOut * 0.2;

      const m0x = -w * 0.36 * rx + fx * (lean * 0.48 + tiltOut * 0.32);
      const m0z = -w * 0.36 * rz + fz * (lean * 0.48 + tiltOut * 0.32);
      const m1x = w * 0.36 * rx + fx * (lean * 0.48 + tiltOut * 0.32);
      const m1z = w * 0.36 * rz + fz * (lean * 0.48 + tiltOut * 0.32);
      const mh = h * 0.55;

      const tipX = fx * (lean + tiltOut * 0.42);
      const tipZ = fz * (lean + tiltOut * 0.42);

      // Lower quad (2 triangles) + tapered curved tip triangle
      positions.push(
        b0x, 0, b0z, b1x, 0, b1z, m1x, mh, m1z,
        b0x, 0, b0z, m1x, mh, m1z, m0x, mh, m0z,
        m0x, mh, m0z, m1x, mh, m1z, tipX, h, tipZ,
      );
      for (let k = 0; k < 9; k++) normals.push(0, 1, 0);
      uvs.push(0, 0, 1, 0, 1, 0.55, 0, 0, 1, 0.55, 0, 0.55, 0, 0.55, 1, 0.55, 0.5, 1);
    };

    addCurvedBlade(0.0, 0.16, 0.46, 0.22, 0.08);
    addCurvedBlade(Math.PI * 0.52, 0.18, 0.4, 0.2, 0.1);
    addCurvedBlade(Math.PI * 1.04, 0.17, 0.44, 0.21, 0.08);
    addCurvedBlade(Math.PI * 1.56, 0.19, 0.36, 0.19, 0.1);

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    this.geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

    this.uniforms = {
      uTime: { value: 0 },
      uTramplers: {
        value: Array.from({ length: MAX_TRAMPLERS }, () => new THREE.Vector4(999, 999, 0.1, 0)),
      },
    };

    this.mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    this.mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.uniforms.uTime;
      shader.uniforms.uTramplers = this.uniforms.uTramplers;

      shader.vertexShader =
        `uniform float uTime;\nuniform vec4 uTramplers[${MAX_TRAMPLERS}];\nvarying float vBladeH;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float tipFactor = clamp(position.y * 2.2, 0.0, 1.0);
          vBladeH = tipFactor;
          vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float breeze = sin(uTime * 1.85 + instWorld.x * 0.48 + instWorld.z * 0.36) * 0.1;
          transformed.x += breeze * tipFactor;
          transformed.z += cos(uTime * 1.45 + instWorld.z * 0.45) * 0.06 * tipFactor;

          for (int ti = 0; ti < ${MAX_TRAMPLERS}; ti++) {
            vec4 tr = uTramplers[ti];
            vec2 delta = instWorld.xz - tr.xy;
            float d = length(delta);
            if (d < tr.z && tr.w > 0.01) {
              float push = (1.0 - smoothstep(0.0, tr.z, d)) * tr.w * tipFactor;
              vec2 pushDir = d > 0.001 ? (delta / d) : vec2(1.0, 0.0);
              transformed.x += pushDir.x * push * 0.5;
              transformed.z += pushDir.y * push * 0.5;
              transformed.y *= max(0.22, 1.0 - push * 0.68);
            }
          }
          `,
        );

      // Rich root-to-tip painterly grass shading (deep shadow at roots, warm lush green tips — never pale white!)
      shader.fragmentShader =
        `varying float vBladeH;\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
          #include <color_fragment>
          diffuseColor.rgb *= mix(0.56, 1.08, vBladeH);
          `,
        );
    };
    this.mat.customProgramCacheKey = () => 'interactive_broad_meadow_clumps_v2';

    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, count);
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    let placed = 0;
    let seed = 4242;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Natural ecological anchor clusters: tree roots, perimeter hedges, tavern garden, stone boulders & riverbanks!
    const clusterCenters: Array<[number, number, number]> = [
      // Tree root halos
      [-10.2, -2.4, 2.3],
      [-5.2, -10.0, 2.5],
      [-1.0, -10.2, 2.4],
      [3.8, -9.9, 2.5],
      [10.1, -1.8, 2.4],
      [9.9, 3.4, 2.3],
      [-9.5, 7.6, 2.2],
      // Tavern porch & perimeter hedgerows
      [-8.6, -7.8, 2.4],
      [8.2, -7.4, 2.4],
      [-10.2, 2.8, 2.1],
      [9.8, 6.2, 2.0],
      // Lush riverbank reed-grass borders (hugging north & south edges of the brook!)
      [-7.4, 7.6, 1.8],
      [-4.2, 7.4, 1.8],
      [-1.6, 7.3, 1.5],
      [4.4, 6.9, 1.8],
      [7.6, 6.7, 1.8],
      [-6.8, 10.6, 1.5],
      [-3.4, 10.4, 1.5],
      [5.2, 9.9, 1.6],
      [8.4, 9.7, 1.6],
    ];

    let attempts = 0;
    while (placed < count && attempts < count * 8) {
      attempts += 1;
      const [cx, cz, radius] = clusterCenters[placed % clusterCenters.length];
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * radius;
      const x = cx + Math.cos(ang) * dist;
      const z = cz + Math.sin(ang) * dist;

      // Strictly keep inside island edges
      if (Math.abs(x) > 10.7 || z < -10.6 || z > 10.7) continue;
      // Exclude actual water channel & stone bridge planks
      const brookZ = 8.95 - (x - 0.4) * 0.08;
      if (Math.abs(z - brookZ) < 1.18) continue;
      if (Math.abs(x - 1.2) < 1.85 && z > 6.6) continue;
      // Keep the entire central combat arena glade & stone path completely clean and free of clutter!
      const gladeNorm = (x / 7.8) * (x / 7.8) + (z / 5.4) * (z / 5.4);
      if (gladeNorm < 1.0) continue;

      dummy.position.set(x, 0.0, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const sc = 0.72 + rand() * 0.46;
      dummy.scale.set(sc, sc * (0.68 + rand() * 0.34), sc);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(placed, dummy.matrix);

      // Rich deep-moss to sunlit-olive Warcraft meadow foliage palette (never pale/whitish)
      tint.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.38 + rand() * 0.14, 0.17 + rand() * 0.07);
      this.mesh.setColorAt(placed, tint);
      placed += 1;
    }
    this.maxPlacedCount = placed;
    this.mesh.count = placed;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.computeBoundingSphere();
  }

  public setThemeTint(hexA: number, hexB: number): void {
    const cA = new THREE.Color(hexA).multiplyScalar(0.62);
    const cB = new THREE.Color(hexB).multiplyScalar(0.68);
    const mix = new THREE.Color();
    for (let i = 0; i < this.mesh.count; i++) {
      mix.copy(cA).lerp(cB, (i % 11) / 10);
      this.mesh.setColorAt(i, mix);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public setDensityRatio(ratio: number): void {
    const clamped = Math.max(0.1, Math.min(1, ratio));
    this.mesh.count = Math.max(1, Math.floor(this.maxPlacedCount * clamped));
  }

  public update(elapsedSec: number, tramplers: TramplerFootprint[]): void {
    this.uniforms.uTime.value = elapsedSec;
    const arr = this.uniforms.uTramplers.value;
    for (let i = 0; i < MAX_TRAMPLERS; i++) {
      const tr = tramplers[i];
      if (tr) {
        arr[i].set(tr.x, tr.z, tr.radius, tr.strength);
      } else {
        arr[i].set(999, 999, 0.1, 0);
      }
    }
  }

  public dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}

/**
 * Glare-free Volumetric Cathedral / Abbey God-Rays with animated dust motes & soft Fresnel falloff.
 * Uses NormalBlending with two-tone atmospheric scatter so rays stay lush & visible without white-out glare.
 */
export class CathedralGodRays {
  public readonly group = new THREE.Group();
  private readonly mat: THREE.ShaderMaterial;
  private readonly geo: THREE.CylinderGeometry;
  private baseOpacity = BIOME_ATMOSPHERE_PROFILES.SUNSPIRE.godRayOpacity;

  constructor() {
    this.group.name = 'CathedralVolumetricGodRays';
    this.geo = new THREE.CylinderGeometry(0.75, 2.95, 21.0, 20, 1, true);
    const sunProfile = BIOME_ATMOSPHERE_PROFILES.SUNSPIRE;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(sunProfile.godRayHex) },
        uShadowColor: { value: new THREE.Color(sunProfile.mistShadowHex) },
        uOpacity: { value: sunProfile.godRayOpacity },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vNormalView = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColor;
        uniform vec3 uShadowColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        void main() {
          // Soft silhouette Fresnel feathering so shaft cylinder edges vanish seamlessly
          float ndotv = abs(dot(normalize(vNormalView), normalize(vViewPos)));
          float edgeSoft = pow(clamp(ndotv, 0.0, 1.0), 2.15);
          // Smooth vertical taper (rich near stained-glass apex, softly dissipating before ground)
          float vertFade = smoothstep(0.02, 0.34, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
          // Slow volumetric shaft striations + drifting sunlit dust specks
          float rays = 0.68 + 0.32 * sin(vUv.x * 18.84955 + uTime * 0.42);
          vec2 moteUv = vec2(vUv.x * 10.0, vUv.y * 8.0 - uTime * 0.22);
          float moteCell = hash21(floor(moteUv));
          float mote = smoothstep(0.92, 0.99, moteCell) * 0.45;
          vec3 scatterCol = mix(uShadowColor, uColor, clamp(0.45 + vUv.y * 0.55 + mote, 0.0, 1.0));
          float alpha = edgeSoft * vertFade * (rays + mote) * uOpacity;
          if (alpha < 0.002) discard;
          gl_FragColor = vec4(scatterCol, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });

    const configs = [
      { x: -6.2, y: 8.2, z: -4.2, rotZ: -0.36, rotX: 0.16, scale: 1.18 },
      { x: 1.6, y: 8.8, z: -3.2, rotZ: -0.35, rotX: 0.14, scale: 1.38 },
      { x: 8.0, y: 7.9, z: 0.8, rotZ: -0.33, rotX: 0.18, scale: 1.02 },
    ];
    for (const c of configs) {
      const shaft = new THREE.Mesh(this.geo, this.mat);
      shaft.position.set(c.x, c.y, c.z);
      shaft.rotation.set(c.rotX, 0, c.rotZ);
      shaft.scale.setScalar(c.scale);
      shaft.renderOrder = 6;
      this.group.add(shaft);
    }
  }

  public setColor(hex: number): void {
    this.mat.uniforms.uColor.value.setHex(hex);
  }

  public applyTheme(theme: RealmTheme): void {
    const profile = BIOME_ATMOSPHERE_PROFILES[theme] ?? BIOME_ATMOSPHERE_PROFILES.SUNSPIRE;
    this.baseOpacity = profile.godRayOpacity;
    this.mat.uniforms.uColor.value.setHex(profile.godRayHex);
    this.mat.uniforms.uShadowColor.value.setHex(profile.mistShadowHex);
    this.mat.uniforms.uOpacity.value = this.baseOpacity;
  }

  public update(elapsedSec: number): void {
    this.mat.uniforms.uTime.value = elapsedSec;
    this.mat.uniforms.uOpacity.value = this.baseOpacity * (0.9 + Math.sin(elapsedSec * 0.55) * 0.1);
  }

  public dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}

/**
 * Layered Ground-Hugging Volumetric Valley Mist:
 * - 2 drifting custom GLSL FBM mist planes hugging the brook, outer woods, hamlet edges & foothills.
 * - Radially cleared over the central combat arena (r < 11.5) so spell VFX & hero silhouettes stay
 *   100% razor-sharp while framing the battlefield with rich, glare-free painterly depth!
 */
export class VolumetricFogLayer {
  public readonly group = new THREE.Group();
  private readonly geo: THREE.PlaneGeometry;
  private readonly materials: THREE.ShaderMaterial[] = [];
  private driftSpeed = BIOME_ATMOSPHERE_PROFILES.SUNSPIRE.mistDriftSpeed;

  constructor() {
    this.group.name = 'AzerothVolumetricFogLayer';
    this.geo = new THREE.PlaneGeometry(220, 220, 1, 1);
    this.geo.rotateX(-Math.PI / 2);

    const profile = BIOME_ATMOSPHERE_PROFILES.SUNSPIRE;
    const layers = [
      { y: 0.48, opacityMul: 1.0, scale: 0.032, speedMul: 1.0, innerClear: 13.5, outerSoft: 34.0 },
      { y: 1.85, opacityMul: 0.58, scale: 0.021, speedMul: -0.68, innerClear: 18.0, outerSoft: 42.0 },
    ];

    for (let i = 0; i < layers.length; i++) {
      const cfg = layers[i];
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uMistColor: { value: new THREE.Color(profile.mistColorHex) },
          uShadowColor: { value: new THREE.Color(profile.mistShadowHex) },
          uOpacity: { value: profile.mistOpacity * cfg.opacityMul },
          uScale: { value: cfg.scale },
          uSpeedMul: { value: cfg.speedMul },
          uInnerClear: { value: cfg.innerClear },
          uOuterSoft: { value: cfg.outerSoft },
          uLayerSeed: { value: i * 17.3 + 2.1 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uMistColor;
          uniform vec3 uShadowColor;
          uniform float uOpacity;
          uniform float uScale;
          uniform float uSpeedMul;
          uniform float uInnerClear;
          uniform float uOuterSoft;
          uniform float uLayerSeed;
          varying vec3 vWorldPos;

          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
          }

          float vnoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
              mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }

          void main() {
            vec2 drift = vec2(uTime * 0.22 * uSpeedMul, uTime * 0.13 * uSpeedMul);
            vec2 p = vWorldPos.xz * uScale + drift + vec2(uLayerSeed);
            float n1 = vnoise(p);
            float n2 = vnoise(p * 2.15 - drift * 1.4 + vec2(5.2, 1.7));
            float fbm = n1 * 0.65 + n2 * 0.35;

            // Organically noise-warped clearing mask: crystal-clear combat center, natural drifting valley banks
            float dist = length(vWorldPos.xz) + (n1 - 0.5) * 11.5;
            float innerMask = smoothstep(uInnerClear, uOuterSoft, dist);
            float outerMask = smoothstep(115.0, 62.0, length(vWorldPos.xz));
            float radialMask = innerMask * outerMask;
            if (radialMask < 0.004) discard;

            float wisps = smoothstep(0.36, 0.86, fbm);

            // Soft horizon-matched two-tone mist (zero circular seam or milky washout)
            vec3 col = mix(uShadowColor, uMistColor, clamp(wisps * 0.82 + 0.18, 0.0, 1.0));
            float alpha = radialMask * wisps * uOpacity;
            if (alpha < 0.004) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.position.y = cfg.y;
      mesh.renderOrder = 3 + i;
      this.group.add(mesh);
      this.materials.push(mat);
    }
  }

  public applyTheme(theme: RealmTheme): void {
    const profile = BIOME_ATMOSPHERE_PROFILES[theme] ?? BIOME_ATMOSPHERE_PROFILES.SUNSPIRE;
    this.driftSpeed = profile.mistDriftSpeed;
    const opacityMuls = [1.0, 0.62];
    for (let i = 0; i < this.materials.length; i++) {
      const m = this.materials[i];
      m.uniforms.uMistColor.value.setHex(profile.mistColorHex);
      m.uniforms.uShadowColor.value.setHex(profile.mistShadowHex);
      m.uniforms.uOpacity.value = profile.mistOpacity * (opacityMuls[i] ?? 0.6);
    }
  }

  public update(elapsedSec: number): void {
    const t = elapsedSec * this.driftSpeed;
    for (const m of this.materials) {
      m.uniforms.uTime.value = t;
    }
  }

  public dispose(): void {
    this.geo.dispose();
    for (const m of this.materials) {
      m.dispose();
    }
    this.materials.length = 0;
  }
}

/**
 * Filmic Glare-Limiter & Magical Contrast Shader:
 * - Soft-knee compresses runaway highlight spikes above uHighlightKnee so stacked spells never blow out
 * - Applies subtle filmic contrast & chromatic saturation lift + gentle peripheral vignette
 */
const FilmicGlareAndContrastShader = {
  uniforms: {
    tDiffuse: { value: null },
    uHighlightKnee: { value: BLOOM_AND_CONTRAST_CONFIG.highlightKnee },
    uContrast: { value: BLOOM_AND_CONTRAST_CONFIG.contrastBoost },
    uSaturation: { value: BLOOM_AND_CONTRAST_CONFIG.saturationBoost },
    uVignette: { value: BLOOM_AND_CONTRAST_CONFIG.vignetteStrength },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uHighlightKnee;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVignette;
    varying vec2 vUv;

    vec3 softCompress(vec3 c, float knee) {
      float lum = max(max(c.r, c.g), c.b);
      if (lum <= knee) return c;
      float over = lum - knee;
      float compressedLum = knee + over / (1.0 + over * 2.35);
      return c * (compressedLum / max(lum, 0.0001));
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      // 1. Soft-knee glare roll-off (eliminates harsh bloom white-outs while preserving hue!)
      vec3 col = softCompress(max(tex.rgb, vec3(0.0)), uHighlightKnee);

      // 2. Subtle magical contrast S-curve around mid-gray
      col = max(vec3(0.0), (col - 0.18) * uContrast + 0.18);

      // 3. Preserve vivid chromatic spell hues (fire, frost, arcane, holy)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // 4. Gentle atmospheric edge vignette to deepen contrast toward the battlefield center
      vec2 centered = (vUv - 0.5) * vec2(1.25, 1.0);
      float vig = 1.0 - smoothstep(0.45, 0.96, length(centered)) * uVignette;
      col *= vig;

      gl_FragColor = vec4(col, tex.a);
    }
  `,
};

/**
 * Selective Bloom & Anti-Glare Post-Processing Wrapper:
 * - On hardware GPUs: renders scene through EffectComposer -> calibrated UnrealBloomPass
 *   (strict HDR threshold 1.08, restrained strength 0.22) -> FilmicGlareAndContrastShader -> OutputPass.
 * - On Software WebGL (SwiftShader/llvmpipe): bypasses multi-pass post-processing and renders directly
 *   per threejs SKILL.md §2.1 so screenshots stay fast, identical in layout/scene, and stall-free!
 */
export class SelectiveBloomPipeline {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.Camera;
  private readonly isSoftwareGl: boolean;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private contrastPass: ShaderPass | null = null;
  private enabled = true;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number,
    isSoftwareGl: boolean,
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.isSoftwareGl = isSoftwareGl;

    if (!isSoftwareGl) {
      this.composer = new EffectComposer(renderer);
      this.composer.addPass(new RenderPass(scene, camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, width), Math.max(1, height)),
        BLOOM_AND_CONTRAST_CONFIG.bloomStrength,
        BLOOM_AND_CONTRAST_CONFIG.bloomRadius,
        BLOOM_AND_CONTRAST_CONFIG.bloomThreshold,
      );
      this.composer.addPass(this.bloomPass);
      this.contrastPass = new ShaderPass(FilmicGlareAndContrastShader);
      this.composer.addPass(this.contrastPass);
      this.composer.addPass(new OutputPass());
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public resize(width: number, height: number): void {
    if (this.composer) {
      this.composer.setSize(Math.max(1, width), Math.max(1, height));
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(Math.max(1, width), Math.max(1, height));
    }
  }

  public render(): void {
    if (this.isSoftwareGl || !this.composer || !this.enabled) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }

  public dispose(): void {
    this.bloomPass?.dispose();
    this.contrastPass?.dispose();
    this.composer?.dispose();
  }
}
