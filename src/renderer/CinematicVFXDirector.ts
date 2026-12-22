/**
 * Gate 5 (Overhaul 4 — Refined) — Cinematic 3-Stage Spell VFX & Dynamic Lighting Director
 *
 * Stage 1 (Cast Gathering):
 *   - High-contrast dual-layer GLSL Runic Cast Circle (dark shadow backing halo + counter-rotating
 *     chromatic rune rings + radial charge-progress meter) + rising twisted energy spiral cone
 *   - Dynamic cast-charge PointLight that ramps smoothly with cast progress (0 -> 1)
 * Stage 2 (Ballistic Flight):
 *   - Sculpted 3-part projectile (calibrated HDR core + Fresnel plasma shell + velocity-aligned energy wake)
 *   - Pooled dynamic PointLight illuminating grass, cobblestones, and hero armor along the flight arc
 * Stage 3 (Impact Detonation):
 *   - Sharp decaying Impact Flash PointLight (~0.22s quadratic punch)
 *   - Custom GLSL contrast-rimmed shockwave ring (zero additive white-out on stacked hits)
 *   - School-authentic persistent ground decals (Scorch / Frost Rime / Arcane Sigil / Consecrate)
 *     that visibly cool from hot incandescent fissures to dark soot/etching before fading.
 */

import * as THREE from 'three';
import type { DamageSchool } from '../sim/types';
import { BLOOM_LAYER } from './UltraHeroRig';
import {
  BLOOM_AND_CONTRAST_CONFIG,
  computeDecalCoolingFactor,
  computeStage1CastLighting,
  computeStage2FlightLighting,
  computeStage3ImpactLighting,
  type ImpactDecalStyle,
  SCHOOL_VFX_PALETTES,
} from './vfxLightingConfig';

export interface ActiveCastAuraInput {
  x: number;
  z: number;
  school: DamageSchool;
  progress: number;
  isBoss: boolean;
}

interface PooledSpellLight {
  light: THREE.PointLight;
  owner: 'NONE' | 'CAST' | 'PROJECTILE' | 'IMPACT';
  priority: number;
}

interface CastAuraSlot {
  group: THREE.Group;
  discMesh: THREE.Mesh;
  discMat: THREE.ShaderMaterial;
  spiralMesh: THREE.Mesh;
  spiralMat: THREE.ShaderMaterial;
}

interface LitProjectile {
  active: boolean;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  shellMat: THREE.ShaderMaterial;
  wakeMat: THREE.ShaderMaterial;
  lightIndex: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
  arcHeight: number;
  age: number;
  duration: number;
  scale: number;
  school: DamageSchool;
  craterRadius: number;
}

interface ShockwaveRing {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  lightIndex: number;
  age: number;
  maxAge: number;
  radius: number;
  power: number;
  x: number;
  z: number;
}

interface ScorchedDecal {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  maxAge: number;
}

const _nextPos = new THREE.Vector3();
const _currPos = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);

function createFallbackTexture(): THREE.DataTexture {
  const data = new Uint8Array([255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates dual-channel procedural impact decal texture per spell school style:
 * - Red/Alpha channels hold dark scorch/soot/etching body
 * - Green channel holds incandescent fissure/rune glow mask that cools down over time in GLSL!
 */
function createSchoolImpactTexture(style: ImpactDecalStyle): THREE.Texture {
  if (typeof document === 'undefined') return createFallbackTexture();
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return createFallbackTexture();

  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  if (style === 'SCORCH') {
    const pit = ctx.createRadialGradient(cx, cy, 6, cx, cy, size * 0.48);
    pit.addColorStop(0.0, 'rgba(210, 90, 0, 0.94)');
    pit.addColorStop(0.42, 'rgba(180, 40, 0, 0.82)');
    pit.addColorStop(0.76, 'rgba(120, 10, 0, 0.36)');
    pit.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = pit;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + (i % 3) * 0.13;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      let r = 0;
      for (let s = 1; s <= 4; s++) {
        r += 16 + ((i * 7 + s * 13) % 10);
        const jitter = (s % 2 === 0 ? 1 : -1) * 0.14;
        ctx.lineTo(Math.cos(ang + jitter) * r, Math.sin(ang + jitter) * r);
      }
      ctx.strokeStyle = 'rgba(160, 255, 0, 0.92)';
      ctx.lineWidth = 3.0;
      ctx.stroke();
    }
    ctx.restore();
  } else if (style === 'FROST_RIME') {
    const rime = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.47);
    rime.addColorStop(0.0, 'rgba(190, 140, 0, 0.88)');
    rime.addColorStop(0.5, 'rgba(155, 85, 0, 0.65)');
    rime.addColorStop(0.84, 'rgba(95, 40, 0, 0.25)');
    rime.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = rime;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.rotate(ang);
      ctx.strokeStyle = 'rgba(170, 255, 0, 0.94)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(size * 0.42, 0);
      ctx.moveTo(size * 0.18, 0);
      ctx.lineTo(size * 0.27, -14);
      ctx.moveTo(size * 0.18, 0);
      ctx.lineTo(size * 0.27, 14);
      ctx.moveTo(size * 0.3, 0);
      ctx.lineTo(size * 0.38, -10);
      ctx.moveTo(size * 0.3, 0);
      ctx.lineTo(size * 0.38, 10);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (style === 'ARCANE_SIGIL') {
    const base = ctx.createRadialGradient(cx, cy, 6, cx, cy, size * 0.48);
    base.addColorStop(0.0, 'rgba(215, 110, 0, 0.88)');
    base.addColorStop(0.58, 'rgba(160, 45, 0, 0.64)');
    base.addColorStop(0.88, 'rgba(90, 18, 0, 0.24)');
    base.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(180, 255, 0, 0.95)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.25, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      for (let v = 0; v <= 3; v++) {
        const a = (v / 3) * Math.PI * 2 + (k * Math.PI) / 3;
        const px = Math.cos(a) * size * 0.37;
        const py = Math.sin(a) * size * 0.37;
        if (v === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  } else {
    const base = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.48);
    base.addColorStop(0.0, 'rgba(195, 115, 0, 0.86)');
    base.addColorStop(0.55, 'rgba(145, 55, 0, 0.62)');
    base.addColorStop(0.86, 'rgba(80, 20, 0, 0.22)');
    base.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(180, 255, 0, 0.95)';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.39, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * size * 0.16, Math.sin(a) * size * 0.16);
      ctx.lineTo(Math.cos(a) * size * 0.38, Math.sin(a) * size * 0.38);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStage1DiscMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0.5 },
      uCoreColor: { value: new THREE.Color(0x7ce3ff) },
      uRimColor: { value: new THREE.Color(0x0ea5e9) },
      uDarkColor: { value: new THREE.Color(0x0b1f3a) },
      uContrastOpacity: { value: 0.45 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform vec3 uDarkColor;
      uniform float uContrastOpacity;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float angle = atan(p.y, p.x);

        float darkDisc = smoothstep(0.98, 0.35, r) * (1.0 - smoothstep(0.0, 0.22, r) * 0.45);
        vec3 col = uDarkColor;
        float alpha = darkDisc * uContrastOpacity;

        float outerRing = smoothstep(0.055, 0.012, abs(r - 0.80));
        float outerTicks = 0.55 + 0.45 * sin(angle * 12.0 + uTime * 2.8);
        float outerGlyph = outerRing * smoothstep(0.28, 0.65, outerTicks);

        float innerTarget = mix(0.58, 0.44, uProgress);
        float innerRing = smoothstep(0.048, 0.010, abs(r - innerTarget));
        float innerTicks = 0.55 + 0.45 * cos(angle * 8.0 - uTime * 4.2);
        float innerGlyph = innerRing * (0.45 + 0.55 * innerTicks);

        float normAng = fract((angle + 3.14159265) / 6.2831853);
        float progArc = smoothstep(0.04, 0.01, abs(r - 0.68)) * step(normAng, clamp(uProgress, 0.05, 1.0));

        float spokes = smoothstep(0.82, 0.99, abs(cos(angle * 3.0 + uTime * 1.4))) * smoothstep(0.80, 0.36, r) * smoothstep(0.18, 0.32, r) * 0.55;

        float runeEnergy = clamp(outerGlyph + innerGlyph * 0.95 + progArc * 1.1 + spokes, 0.0, 1.0);
        vec3 runeCol = mix(uRimColor, uCoreColor, clamp(progArc * 0.7 + uProgress * 0.45, 0.0, 1.0));

        col = mix(col, runeCol, runeEnergy);
        alpha = clamp(max(alpha, runeEnergy * (0.72 + uProgress * 0.22)), 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createStage1SpiralMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0.5 },
      uCoreColor: { value: new THREE.Color(0x7ce3ff) },
      uRimColor: { value: new THREE.Color(0x0ea5e9) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vUv = uv;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;

      void main() {
        float ndotv = abs(dot(normalize(vN), normalize(vV)));
        float edge = pow(clamp(ndotv, 0.0, 1.0), 1.3);
        float vert = smoothstep(0.0, 0.16, vUv.y) * pow(1.0 - vUv.y, 1.45);
        float strandA = sin((vUv.x * 3.0 - vUv.y * 2.2) * 6.2831853 + uTime * (3.2 + uProgress * 4.0));
        float strandB = sin((vUv.x * 5.0 + vUv.y * 1.6) * 6.2831853 - uTime * 2.6);
        float ribbons = smoothstep(0.52, 0.94, strandA * 0.72 + strandB * 0.28);
        vec3 col = mix(uRimColor, uCoreColor, ribbons * 0.7 + uProgress * 0.25);
        float alpha = edge * vert * ribbons * (0.28 + uProgress * 0.34);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createProjectileShellMaterial(coreHex: number, rimHex: number, darkHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uDarkColor: { value: new THREE.Color(darkHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform vec3 uDarkColor;
      varying vec3 vN;
      varying vec3 vV;
      varying vec2 vUv;
      void main() {
        float ndotv = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 1.8);
        float swirl = 0.5 + 0.5 * sin(vUv.x * 18.0 + vUv.y * 12.0 - uTime * 12.0);
        vec3 col = mix(uDarkColor, uRimColor, smoothstep(0.15, 0.75, fresnel + swirl * 0.25));
        col = mix(col, uCoreColor, pow(fresnel, 2.4) * 0.85);
        float alpha = clamp(0.24 + fresnel * 0.68, 0.0, 0.88);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createProjectileWakeMaterial(coreHex: number, rimHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uCoreColor: { value: new THREE.Color(coreHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      varying vec2 vUv;
      void main() {
        float tailFade = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.85);
        float rib = 0.75 + 0.25 * sin(vUv.x * 18.84955);
        vec3 col = mix(uRimColor, uCoreColor, tailFade * 0.65);
        gl_FragColor = vec4(col, tailFade * rib * 0.58);
      }
    `,
  });
}

function createShockwaveMaterial(coreHex: number, rimHex: number, darkHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uCoreColor: { value: new THREE.Color(coreHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uDarkColor: { value: new THREE.Color(darkHex) },
      uOpacity: { value: 0.72 },
      uProgress: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform vec3 uDarkColor;
      uniform float uOpacity;
      uniform float uProgress;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0 || r < 0.35) discard;
        float ang = atan(p.y, p.x);

        float outerDark = smoothstep(1.0, 0.84, r) * smoothstep(0.62, 0.82, r);
        float brightCrest = smoothstep(0.085, 0.015, abs(r - 0.76));
        float innerTrail = smoothstep(0.42, 0.74, r) * (1.0 - smoothstep(0.75, 0.86, r));
        float streaks = 0.78 + 0.22 * sin(ang * 16.0 + uProgress * 6.0);

        vec3 col = mix(uDarkColor, uRimColor, innerTrail * 0.85);
        col = mix(col, uCoreColor, brightCrest * streaks);
        float alpha = clamp(outerDark * 0.42 + innerTrail * 0.34 + brightCrest * 0.92, 0.0, 0.94) * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createCoolingDecalMaterial(
  tex: THREE.Texture,
  coreHex: number,
  rimHex: number,
  darkHex: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      uMap: { value: tex },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uDarkColor: { value: new THREE.Color(darkHex) },
      uGlowHeat: { value: 1.0 },
      uOpacity: { value: 0.9 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform vec3 uDarkColor;
      uniform float uGlowHeat;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        vec4 s = texture2D(uMap, vUv);
        if (s.a < 0.02) discard;
        vec3 cooledBase = mix(uDarkColor * 0.65, uRimColor * 0.38, s.r * 0.25);
        vec3 hotEmber = mix(uRimColor, uCoreColor, 0.65) * (0.28 + uGlowHeat * 0.95);
        float fissureMask = smoothstep(0.18, 0.85, s.g);
        vec3 col = mix(cooledBase, hotEmber, fissureMask * (0.25 + uGlowHeat * 0.75));
        gl_FragColor = vec4(col, s.a * uOpacity);
      }
    `,
  });
}

export class CinematicVFXDirector {
  private readonly scene: THREE.Scene;
  private readonly decalTextures: Record<ImpactDecalStyle, THREE.Texture>;

  // Shared geometries (allocated once, disposed cleanly)
  private readonly castDiscGeo = new THREE.PlaneGeometry(2.7, 2.7);
  private readonly castSpiralGeo = new THREE.CylinderGeometry(0.45, 0.95, 1.85, 16, 1, true);
  private readonly projCoreGeo = new THREE.OctahedronGeometry(0.13, 1);
  private readonly projShellGeo = new THREE.SphereGeometry(0.22, 12, 10);
  private readonly projWakeGeo = new THREE.ConeGeometry(0.17, 0.95, 10, 1, true);
  private readonly shockGeo = new THREE.PlaneGeometry(2.0, 2.0);
  private readonly decalGeo = new THREE.PlaneGeometry(1, 1);

  // 100% Zero-Allocation Pre-Allocated Object Pools (ZERO runtime new Material / scene.add / dispose!)
  private readonly lightPool: PooledSpellLight[] = [];
  private readonly castAuras: CastAuraSlot[] = [];
  private readonly castLightIndices: number[] = [];
  private readonly projectilePool: LitProjectile[] = [];
  private readonly shockwavePool: ShockwaveRing[] = [];
  private readonly decalPool: ScorchedDecal[] = [];
  private readonly maxProjectiles = 16;
  private readonly maxShockwaves = 12;
  private readonly maxDecals = 18;
  private activeMaxProjectiles = 16;
  private activeMaxShockwaves = 12;
  private activeMaxLights = BLOOM_AND_CONTRAST_CONFIG.maxPooledSpellLights;
  private decalCursor = 0;
  private elapsedSec = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.decalTextures = {
      SCORCH: createSchoolImpactTexture('SCORCH'),
      FROST_RIME: createSchoolImpactTexture('FROST_RIME'),
      ARCANE_SIGIL: createSchoolImpactTexture('ARCANE_SIGIL'),
      CONSECRATE: createSchoolImpactTexture('CONSECRATE'),
    };

    this.castDiscGeo.rotateX(-Math.PI / 2);
    this.castSpiralGeo.translate(0, 0.92, 0);
    this.projWakeGeo.rotateX(-Math.PI / 2);
    this.projWakeGeo.translate(0, 0, -0.52);

    // 1. Pre-allocate pooled dynamic PointLights
    const poolSize = BLOOM_AND_CONTRAST_CONFIG.maxPooledSpellLights;
    for (let i = 0; i < poolSize; i++) {
      const light = new THREE.PointLight(0xff7722, 0, 5.5, 2.0);
      light.visible = false;
      this.scene.add(light);
      this.lightPool.push({ light, owner: 'NONE', priority: 0 });
    }

    // 2. Pre-allocate 6 Stage-1 Cast Aura slots
    for (let i = 0; i < 6; i++) {
      const group = new THREE.Group();
      const discMat = createStage1DiscMaterial();
      const discMesh = new THREE.Mesh(this.castDiscGeo, discMat);
      discMesh.position.y = 0.055;
      discMesh.renderOrder = 3;
      group.add(discMesh);

      const spiralMat = createStage1SpiralMaterial();
      const spiralMesh = new THREE.Mesh(this.castSpiralGeo, spiralMat);
      spiralMesh.position.y = 0.06;
      spiralMesh.renderOrder = 4;
      group.add(spiralMesh);

      group.visible = false;
      this.scene.add(group);
      this.castAuras.push({ group, discMesh, discMat, spiralMesh, spiralMat });
    }

    // 3. Pre-allocate 16 Stage-2 Lit Projectile slots (zero runtime allocations!)
    const defaultPal = SCHOOL_VFX_PALETTES.FIRE;
    for (let i = 0; i < this.maxProjectiles; i++) {
      const group = new THREE.Group();
      const coreMat = new THREE.MeshStandardMaterial({
        color: defaultPal.coreHex,
        emissive: defaultPal.coreHex,
        emissiveIntensity: defaultPal.emissiveIntensity,
        roughness: 0.16,
        metalness: 0.15,
      });
      const coreMesh = new THREE.Mesh(this.projCoreGeo, coreMat);
      coreMesh.layers.enable(BLOOM_LAYER);
      group.add(coreMesh);

      const shellMat = createProjectileShellMaterial(
        defaultPal.coreHex,
        defaultPal.rimHex,
        defaultPal.darkContrastHex,
      );
      const shellMesh = new THREE.Mesh(this.projShellGeo, shellMat);
      shellMesh.renderOrder = 5;
      group.add(shellMesh);

      const wakeMat = createProjectileWakeMaterial(defaultPal.coreHex, defaultPal.rimHex);
      const wakeMesh = new THREE.Mesh(this.projWakeGeo, wakeMat);
      wakeMesh.renderOrder = 4;
      group.add(wakeMesh);

      group.visible = false;
      this.scene.add(group);
      this.projectilePool.push({
        active: false,
        group,
        coreMesh,
        coreMat,
        shellMat,
        wakeMat,
        lightIndex: -1,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
        arcHeight: 1.6,
        age: 0,
        duration: 0.32,
        scale: 1,
        school: 'FIRE',
        craterRadius: 2.0,
      });
    }

    // 4. Pre-allocate 12 Stage-3 Shockwave Ring slots (zero runtime allocations!)
    for (let i = 0; i < this.maxShockwaves; i++) {
      const mat = createShockwaveMaterial(
        defaultPal.coreHex,
        defaultPal.rimHex,
        defaultPal.darkContrastHex,
      );
      const mesh = new THREE.Mesh(this.shockGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 5;
      mesh.layers.enable(BLOOM_LAYER);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwavePool.push({
        active: false,
        mesh,
        mat,
        lightIndex: -1,
        age: 0,
        maxAge: 0.4,
        radius: 2.4,
        power: 1,
        x: 0,
        z: 0,
      });
    }

    // 5. Pre-allocate 18 Persistent Cooling Ground Decal slots (ring buffer, zero runtime GC!)
    for (let i = 0; i < this.maxDecals; i++) {
      const mat = createCoolingDecalMaterial(
        this.decalTextures.SCORCH,
        defaultPal.coreHex,
        defaultPal.rimHex,
        defaultPal.darkContrastHex,
      );
      const mesh = new THREE.Mesh(this.decalGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.decalPool.push({
        active: false,
        mesh,
        mat,
        age: 0,
        maxAge: 18.0,
      });
    }
  }

  public setCrowdLimits(maxProjectiles: number, maxShockwaves: number, maxLights: number): void {
    this.activeMaxProjectiles = Math.max(2, Math.min(this.maxProjectiles, maxProjectiles));
    this.activeMaxShockwaves = Math.max(2, Math.min(this.maxShockwaves, maxShockwaves));
    this.activeMaxLights = Math.max(1, Math.min(this.lightPool.length, maxLights));
  }

  public getLightPoolStats(): { total: number; active: number } {
    let active = 0;
    for (const lp of this.lightPool) {
      if (lp.owner !== 'NONE' && lp.light.visible) active += 1;
    }
    return { total: this.lightPool.length, active };
  }

  public getActiveCounts(): { castAuras: number; projectiles: number; shockwaves: number; decals: number } {
    let castAuras = 0;
    for (let i = 0; i < this.castAuras.length; i++) {
      if (this.castAuras[i].group.visible) castAuras += 1;
    }
    let projectiles = 0;
    for (let i = 0; i < this.projectilePool.length; i++) {
      if (this.projectilePool[i].active) projectiles += 1;
    }
    let shockwaves = 0;
    for (let i = 0; i < this.shockwavePool.length; i++) {
      if (this.shockwavePool[i].active) shockwaves += 1;
    }
    let decals = 0;
    for (let i = 0; i < this.decalPool.length; i++) {
      if (this.decalPool[i].active) decals += 1;
    }
    return { castAuras, projectiles, shockwaves, decals };
  }

  private acquireLight(
    owner: 'CAST' | 'PROJECTILE' | 'IMPACT',
    priority: number,
    colorHex: number,
    intensity: number,
    distance: number,
  ): number {
    const lightLimit = Math.min(this.lightPool.length, this.activeMaxLights);
    for (let i = 0; i < lightLimit; i++) {
      if (this.lightPool[i].owner === 'NONE') {
        const slot = this.lightPool[i];
        slot.owner = owner;
        slot.priority = priority;
        slot.light.color.setHex(colorHex);
        slot.light.intensity = intensity;
        slot.light.distance = distance;
        slot.light.visible = true;
        return i;
      }
    }
    let victimIdx = -1;
    let lowestPrio = priority;
    for (let i = 0; i < lightLimit; i++) {
      if (this.lightPool[i].owner === 'CAST' && this.lightPool[i].priority < lowestPrio) {
        lowestPrio = this.lightPool[i].priority;
        victimIdx = i;
      }
    }
    if (victimIdx >= 0) {
      const slot = this.lightPool[victimIdx];
      slot.owner = owner;
      slot.priority = priority;
      slot.light.color.setHex(colorHex);
      slot.light.intensity = intensity;
      slot.light.distance = distance;
      slot.light.visible = true;
      return victimIdx;
    }
    return -1;
  }

  private releaseLight(idx: number): void {
    if (idx < 0 || idx >= this.lightPool.length) return;
    const slot = this.lightPool[idx];
    slot.owner = 'NONE';
    slot.priority = 0;
    slot.light.intensity = 0;
    slot.light.visible = false;
  }

  /**
   * Stage 1: Sync high-contrast rotating Runic Ground Cast Circles, rising energy spirals,
   * and dynamic cast-charge ground PointLights for all currently casting heroes & bosses.
   */
  public syncCastAuras(casters: ActiveCastAuraInput[], elapsedSec: number): void {
    for (const idx of this.castLightIndices) {
      if (this.lightPool[idx]?.owner === 'CAST') {
        this.releaseLight(idx);
      }
    }
    this.castLightIndices.length = 0;

    let castLightsAssigned = 0;
    for (let i = 0; i < this.castAuras.length; i++) {
      const slot = this.castAuras[i];
      const info = casters[i];
      if (!info) {
        if (slot.group.visible) slot.group.visible = false;
        continue;
      }

      const pal = SCHOOL_VFX_PALETTES[info.school] ?? SCHOOL_VFX_PALETTES.ARCANE;
      const cfg = computeStage1CastLighting(info.progress, info.isBoss);

      slot.group.visible = true;
      slot.group.position.set(info.x, 0, info.z);
      slot.discMesh.scale.setScalar(cfg.ringScale);
      slot.discMat.uniforms.uTime.value = elapsedSec;
      slot.discMat.uniforms.uProgress.value = info.progress;
      slot.discMat.uniforms.uCoreColor.value.setHex(pal.coreHex);
      slot.discMat.uniforms.uRimColor.value.setHex(pal.rimHex);
      slot.discMat.uniforms.uDarkColor.value.setHex(pal.darkContrastHex);
      slot.discMat.uniforms.uContrastOpacity.value = cfg.contrastOpacity;

      slot.spiralMesh.scale.set(cfg.ringScale * 0.88, 0.85 + info.progress * 0.4, cfg.ringScale * 0.88);
      slot.spiralMesh.rotation.y = elapsedSec * cfg.spiralSpeed * (i % 2 === 0 ? 1 : -1);
      slot.spiralMat.uniforms.uTime.value = elapsedSec;
      slot.spiralMat.uniforms.uProgress.value = info.progress;
      slot.spiralMat.uniforms.uCoreColor.value.setHex(pal.coreHex);
      slot.spiralMat.uniforms.uRimColor.value.setHex(pal.rimHex);

      if (castLightsAssigned < 2) {
        const lIdx = this.acquireLight(
          'CAST',
          info.isBoss ? 2 : 1,
          pal.lightHex,
          cfg.lightIntensity,
          cfg.lightDistance,
        );
        if (lIdx >= 0) {
          this.lightPool[lIdx].light.position.set(info.x, 1.15, info.z);
          this.castLightIndices.push(lIdx);
          castLightsAssigned += 1;
        }
      }
    }
  }

  /**
   * Stage 2: Launches a pooled 3-part lit ballistic projectile with ZERO runtime allocations.
   */
  public launchLitSpellProjectile(
    from: { x: number; y: number; z: number },
    to: { x: number; z: number },
    school: DamageSchool,
    options: { arcHeight?: number; duration?: number; craterRadius?: number; scale?: number } = {},
  ): void {
    const pal = SCHOOL_VFX_PALETTES[school] ?? SCHOOL_VFX_PALETTES.FIRE;
    const scale = options.scale ?? 1.0;

    // Acquire an inactive slot within the current high-crowd limit (or recycle oldest active slot)
    const projLimit = Math.min(this.projectilePool.length, this.activeMaxProjectiles);
    let slot: LitProjectile | undefined;
    for (let i = 0; i < projLimit; i++) {
      if (!this.projectilePool[i].active) {
        slot = this.projectilePool[i];
        break;
      }
    }
    if (!slot) {
      slot = this.projectilePool[0];
      for (let i = 1; i < projLimit; i++) {
        if (this.projectilePool[i].age > slot.age) slot = this.projectilePool[i];
      }
      if (slot.lightIndex >= 0 && this.lightPool[slot.lightIndex]?.owner === 'PROJECTILE') {
        this.releaseLight(slot.lightIndex);
      }
    }

    slot.coreMat.color.setHex(pal.coreHex);
    slot.coreMat.emissive.setHex(pal.coreHex);
    slot.coreMat.emissiveIntensity = pal.emissiveIntensity;
    slot.shellMat.uniforms.uCoreColor.value.setHex(pal.coreHex);
    slot.shellMat.uniforms.uRimColor.value.setHex(pal.rimHex);
    slot.shellMat.uniforms.uDarkColor.value.setHex(pal.darkContrastHex);
    slot.wakeMat.uniforms.uCoreColor.value.setHex(pal.coreHex);
    slot.wakeMat.uniforms.uRimColor.value.setHex(pal.rimHex);

    slot.group.position.set(from.x, from.y, from.z);
    slot.group.scale.setScalar(scale);
    slot.group.visible = true;

    const initLight = computeStage2FlightLighting(0, options.arcHeight ?? 1.6, scale);
    const lightIndex = this.acquireLight('PROJECTILE', 3, pal.lightHex, initLight.lightIntensity, initLight.lightDistance);
    if (lightIndex >= 0) {
      this.lightPool[lightIndex].light.position.set(from.x, from.y, from.z);
    }

    slot.active = true;
    slot.lightIndex = lightIndex;
    slot.start.set(from.x, from.y, from.z);
    slot.end.set(to.x, 0.42, to.z);
    slot.arcHeight = options.arcHeight ?? 1.6;
    slot.age = 0;
    slot.duration = options.duration ?? 0.32;
    slot.scale = scale;
    slot.school = school;
    slot.craterRadius = options.craterRadius ?? 2.0;
  }

  /**
   * Stage 3: Impact detonation using pre-allocated shockwave & cooling decal pools (ZERO GC!).
   */
  public spawnImpactShockwaveAndCrater(
    x: number,
    z: number,
    school: DamageSchool,
    radius = 2.4,
    spawnCrater = true,
  ): void {
    const pal = SCHOOL_VFX_PALETTES[school] ?? SCHOOL_VFX_PALETTES.FIRE;
    const power = Math.max(0.85, Math.min(1.5, radius / 2.2));
    const initImpact = computeStage3ImpactLighting(0, 0.4, radius, power);

    const lightIndex = this.acquireLight(
      'IMPACT',
      4,
      pal.lightHex,
      initImpact.flashIntensity,
      initImpact.lightDistance,
    );
    if (lightIndex >= 0) {
      this.lightPool[lightIndex].light.position.set(x, 0.95, z);
    }

    // Acquire inactive shockwave slot within current high-crowd limit (or recycle oldest)
    const swLimit = Math.min(this.shockwavePool.length, this.activeMaxShockwaves);
    let sw: ShockwaveRing | undefined;
    for (let i = 0; i < swLimit; i++) {
      if (!this.shockwavePool[i].active) {
        sw = this.shockwavePool[i];
        break;
      }
    }
    if (!sw) {
      sw = this.shockwavePool[0];
      for (let i = 1; i < swLimit; i++) {
        if (this.shockwavePool[i].age > sw.age) sw = this.shockwavePool[i];
      }
      if (sw.lightIndex >= 0 && this.lightPool[sw.lightIndex]?.owner === 'IMPACT') {
        this.releaseLight(sw.lightIndex);
      }
    }

    sw.mat.uniforms.uCoreColor.value.setHex(pal.coreHex);
    sw.mat.uniforms.uRimColor.value.setHex(pal.rimHex);
    sw.mat.uniforms.uDarkColor.value.setHex(pal.darkContrastHex);
    sw.mat.uniforms.uOpacity.value = initImpact.shockwaveOpacity;
    sw.mat.uniforms.uProgress.value = 0;
    sw.mesh.position.set(x, 0.08, z);
    sw.mesh.scale.setScalar(initImpact.shockwaveScale);
    sw.mesh.visible = true;
    sw.active = true;
    sw.lightIndex = lightIndex;
    sw.age = 0;
    sw.maxAge = 0.4;
    sw.radius = radius;
    sw.power = power;
    sw.x = x;
    sw.z = z;

    if (spawnCrater) {
      const decal = this.decalPool[this.decalCursor];
      this.decalCursor = (this.decalCursor + 1) % this.maxDecals;
      const tex = this.decalTextures[pal.decalStyle];
      decal.mat.uniforms.uMap.value = tex;
      decal.mat.uniforms.uCoreColor.value.setHex(pal.coreHex);
      decal.mat.uniforms.uRimColor.value.setHex(pal.rimHex);
      decal.mat.uniforms.uDarkColor.value.setHex(pal.darkContrastHex);
      decal.mat.uniforms.uGlowHeat.value = 1.0;
      decal.mat.uniforms.uOpacity.value = 0.9;
      decal.mesh.rotation.z = Math.random() * Math.PI * 2;
      decal.mesh.position.set(x, 0.032, z);
      decal.mesh.scale.setScalar(Math.max(1.65, radius * 1.08));
      decal.mesh.visible = true;
      decal.active = true;
      decal.age = 0;
      decal.maxAge = 18.0;
    }
  }

  public update(dt: number): void {
    this.elapsedSec += dt;

    // 1. Advance Stage 2 Pooled Projectiles
    for (let i = 0; i < this.projectilePool.length; i++) {
      const p = this.projectilePool[i];
      if (!p.active) continue;
      p.age += dt;
      const t = Math.min(1, p.age / Math.max(0.001, p.duration));
      const flight = computeStage2FlightLighting(t, p.arcHeight, p.scale);

      const x = THREE.MathUtils.lerp(p.start.x, p.end.x, t);
      const z = THREE.MathUtils.lerp(p.start.z, p.end.z, t);
      const y = THREE.MathUtils.lerp(p.start.y, p.end.y, t) + flight.heightOffset;
      _currPos.set(x, y, z);
      p.group.position.copy(_currPos);
      p.group.scale.setScalar(flight.coreScale);

      const tNext = Math.min(1, t + 0.05);
      const nx = THREE.MathUtils.lerp(p.start.x, p.end.x, tNext);
      const nz = THREE.MathUtils.lerp(p.start.z, p.end.z, tNext);
      const ny = THREE.MathUtils.lerp(p.start.y, p.end.y, tNext) + Math.sin(tNext * Math.PI) * p.arcHeight;
      _nextPos.set(nx, ny, nz);
      _tmpDir.subVectors(_nextPos, _currPos);
      if (_tmpDir.lengthSq() > 0.0001) {
        p.group.lookAt(_nextPos);
      }

      p.shellMat.uniforms.uTime.value = this.elapsedSec;
      p.coreMesh.rotation.z += dt * 11;
      p.coreMesh.rotation.x += dt * 7;

      if (p.lightIndex >= 0 && this.lightPool[p.lightIndex].owner === 'PROJECTILE') {
        const lp = this.lightPool[p.lightIndex].light;
        lp.position.set(x, Math.max(0.65, y * 0.72 + 0.35), z);
        lp.intensity = flight.lightIntensity;
        lp.distance = flight.lightDistance;
      }

      if (t >= 1) {
        p.active = false;
        p.group.visible = false;
        if (p.lightIndex >= 0 && this.lightPool[p.lightIndex].owner === 'PROJECTILE') {
          this.releaseLight(p.lightIndex);
        }
        p.lightIndex = -1;
        this.spawnImpactShockwaveAndCrater(p.end.x, p.end.z, p.school, p.craterRadius, true);
      }
    }

    // 2. Advance Stage 3 Pooled Shockwave Rings
    for (let i = 0; i < this.shockwavePool.length; i++) {
      const s = this.shockwavePool[i];
      if (!s.active) continue;
      s.age += dt;
      const t = Math.min(1, s.age / Math.max(0.001, s.maxAge));
      const impact = computeStage3ImpactLighting(s.age, s.maxAge, s.radius, s.power);

      s.mesh.scale.setScalar(impact.shockwaveScale);
      s.mat.uniforms.uOpacity.value = impact.shockwaveOpacity;
      s.mat.uniforms.uProgress.value = t;

      if (s.lightIndex >= 0 && this.lightPool[s.lightIndex].owner === 'IMPACT') {
        if (impact.flashIntensity <= 0.02) {
          this.releaseLight(s.lightIndex);
          s.lightIndex = -1;
        } else {
          const lp = this.lightPool[s.lightIndex].light;
          lp.intensity = impact.flashIntensity;
          lp.position.set(s.x, 0.9 + t * 0.45, s.z);
        }
      }

      if (t >= 1) {
        s.active = false;
        s.mesh.visible = false;
        if (s.lightIndex >= 0 && this.lightPool[s.lightIndex].owner === 'IMPACT') {
          this.releaseLight(s.lightIndex);
        }
        s.lightIndex = -1;
      }
    }

    // 3. Age & Cool Pooled Persistent Ground Decals
    for (let i = 0; i < this.decalPool.length; i++) {
      const d = this.decalPool[i];
      if (!d.active) continue;
      d.age += dt;
      const cooling = computeDecalCoolingFactor(d.age, d.maxAge);
      d.mat.uniforms.uGlowHeat.value = cooling.glowHeat;
      d.mat.uniforms.uOpacity.value = cooling.opacity;
      if (d.age >= d.maxAge) {
        d.active = false;
        d.mesh.visible = false;
      }
    }
  }

  public dispose(): void {
    for (const c of this.castAuras) {
      this.scene.remove(c.group);
      c.discMat.dispose();
      c.spiralMat.dispose();
    }
    this.castAuras.length = 0;

    for (const p of this.projectilePool) {
      this.scene.remove(p.group);
      p.coreMat.dispose();
      p.shellMat.dispose();
      p.wakeMat.dispose();
    }
    this.projectilePool.length = 0;

    for (const s of this.shockwavePool) {
      this.scene.remove(s.mesh);
      s.mat.dispose();
    }
    this.shockwavePool.length = 0;

    for (const d of this.decalPool) {
      this.scene.remove(d.mesh);
      d.mat.dispose();
    }
    this.decalPool.length = 0;

    for (const lp of this.lightPool) {
      this.scene.remove(lp.light);
    }
    this.lightPool.length = 0;

    this.castDiscGeo.dispose();
    this.castSpiralGeo.dispose();
    this.projCoreGeo.dispose();
    this.projShellGeo.dispose();
    this.projWakeGeo.dispose();
    this.shockGeo.dispose();
    this.decalGeo.dispose();
    this.decalTextures.SCORCH.dispose();
    this.decalTextures.FROST_RIME.dispose();
    this.decalTextures.ARCANE_SIGIL.dispose();
    this.decalTextures.CONSECRATE.dispose();
  }
}

// Keep unused axis helper referenced cleanly if needed for future orientations
void _upAxis;
