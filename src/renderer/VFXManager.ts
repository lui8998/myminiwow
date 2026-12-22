import * as THREE from 'three';
import type { DamageSchool, GroundHazard } from '../sim/types';
import { createRunicSigilTexture } from './textures';
import { SCHOOL_VFX_PALETTES } from './vfxLightingConfig';

interface ActiveProjectile {
  start: THREE.Vector3;
  end: THREE.Vector3;
  elapsed: number;
  duration: number;
  arcHeight: number;
  coreColor: THREE.Color;
  haloColor: THREE.Color;
  schoolColor: number;
  trailTimer: number;
  active: boolean;
}

interface ActiveRingVFX {
  x: number;
  z: number;
  color: THREE.Color;
  elapsed: number;
  duration: number;
  maxScale: number;
  active: boolean;
}

interface ActiveSlashVFX {
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
  elapsed: number;
  duration: number;
  baseRotY: number;
  sweepDir: number;
  scale: number;
  active: boolean;
}

interface ActiveLightningVFX {
  line: THREE.Line;
  mat: THREE.LineBasicMaterial;
  elapsed: number;
  duration: number;
  active: boolean;
}

interface ActiveBeamVFX {
  matrix: THREE.Matrix4;
  color: THREE.Color;
  elapsed: number;
  duration: number;
  active: boolean;
}

interface ActivePillarVFX {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  elapsed: number;
  duration: number;
  active: boolean;
}

interface HazardVisualSlot {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  fillDisc: THREE.Mesh;
  fillMat: THREE.MeshBasicMaterial;
}

interface PooledParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
  active: boolean;
}

interface BatchedInstancedLayer {
  mesh: THREE.InstancedMesh;
  colorAttr: THREE.InstancedBufferAttribute;
  opacityAttr: THREE.InstancedBufferAttribute;
  material: THREE.ShaderMaterial;
}

export interface VFXBatchStats {
  activeProjectiles: number;
  activeSlashes: number;
  activeRings: number;
  activeBeams: number;
  activeParticles: number;
  instancedDrawCalls: number;
}

const SCHOOL_HEX: Record<DamageSchool, number> = {
  PHYSICAL: 0xf7e3b5,
  FIRE: 0xff6b2b,
  FROST: 0x4cc9f0,
  ARCANE: 0xc084fc,
  HOLY: 0xffd75e,
  SHADOW: 0xa855f7,
  NATURE: 0x4ade80,
};

const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();

function createBatchedInstancedLayer(
  baseGeo: THREE.BufferGeometry,
  capacity: number,
  options: {
    transparent?: boolean;
    side?: THREE.Side;
    blending?: THREE.Blending;
    depthWrite?: boolean;
    renderOrder?: number;
  } = {},
): BatchedInstancedLayer {
  const geo = baseGeo.clone();
  const colors = new Float32Array(capacity * 3);
  const opacities = new Float32Array(capacity);
  const colorAttr = new THREE.InstancedBufferAttribute(colors, 3);
  const opacityAttr = new THREE.InstancedBufferAttribute(opacities, 1);
  colorAttr.setUsage(THREE.DynamicDrawUsage);
  opacityAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aColor', colorAttr);
  geo.setAttribute('aOpacity', opacityAttr);

  const material = new THREE.ShaderMaterial({
    transparent: options.transparent ?? true,
    side: options.side ?? THREE.FrontSide,
    blending: options.blending ?? THREE.NormalBlending,
    depthWrite: options.depthWrite ?? false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aOpacity;
      varying vec3 vColor;
      varying float vOpacity;
      void main() {
        vColor = aColor;
        vOpacity = aOpacity;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vOpacity;
      void main() {
        if (vOpacity <= 0.004) discard;
        gl_FragColor = vec4(vColor, vOpacity);
      }
    `,
  });

  const mesh = new THREE.InstancedMesh(geo, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  if (options.renderOrder !== undefined) {
    mesh.renderOrder = options.renderOrder;
  }

  return { mesh, colorAttr, opacityAttr, material };
}

/**
 * GPU-Instanced Zero-GC AAA Warcraft VFX Manager:
 * - Batched Projectiles (Cores + Halos -> 2 draw calls total for up to 32 simultaneous bolts)
 * - Batched Weapon Slash Arcs (1 draw call total for up to 24 simultaneous cleaves)
 * - Batched Expanding AoE Rings (1 draw call total for up to 32 simultaneous ripples)
 * - Batched Heal/Taunt Beams (1 draw call total for up to 16 simultaneous tethers)
 * - Compacted, Dirty-Coalesced GPU Instanced Particle Cloud (1 draw call, zero upload when idle)
 * - Jagged 3D Chain Lightning Arcs, Level-Up Pillars, Ground Hazards, Aegis Dome & Heroism Aura
 */
export class VFXManager {
  private group = new THREE.Group();

  private readonly maxProjectiles = 32;
  private readonly maxSlashes = 24;
  private readonly maxRings = 32;
  private readonly maxBeams = 16;

  private projectiles: ActiveProjectile[] = [];
  private rings: ActiveRingVFX[] = [];
  private slashes: ActiveSlashVFX[] = [];
  private lightnings: ActiveLightningVFX[] = [];
  private beams: ActiveBeamVFX[] = [];
  private pillars: ActivePillarVFX[] = [];
  private hazardSlots: HazardVisualSlot[] = [];
  private castSigils: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];

  private projCoreBatch: BatchedInstancedLayer;
  private projHaloBatch: BatchedInstancedLayer;
  private slashBatch: BatchedInstancedLayer;
  private ringBatch: BatchedInstancedLayer;
  private beamBatch: BatchedInstancedLayer;

  private readonly maxParticles = 380;
  private particles: PooledParticle[] = [];
  private particleCursor = 0;
  private particleMesh: THREE.InstancedMesh;
  private particleColorDirty = false;
  private particleScaleFactor = 1.0;

  private lastActiveProjectiles = 0;
  private lastActiveSlashes = 0;
  private lastActiveRings = 0;
  private lastActiveBeams = 0;
  private lastActiveParticles = 0;

  private bossTelegraphMesh: THREE.Mesh;
  private bossTelegraphMat: THREE.MeshBasicMaterial;

  // Warband Ultimate Visuals (Aegis Golden Dome + Heroism Fiery Ground Sigil)
  private aegisDomeGroup = new THREE.Group();
  private aegisDomeMat: THREE.MeshBasicMaterial;
  private aegisBaseMat: THREE.MeshBasicMaterial;
  private heroismSigilMesh: THREE.Mesh;
  private heroismSigilMat: THREE.MeshBasicMaterial;

  private runicSigilTex: THREE.CanvasTexture;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    this.runicSigilTex = createRunicSigilTexture();

    // 1. GPU-Batched Projectiles (2 InstancedMeshes total instead of 48+ individual meshes!)
    const coreGeo = new THREE.OctahedronGeometry(0.08, 0);
    const haloGeo = new THREE.SphereGeometry(0.14, 8, 8);
    this.projCoreBatch = createBatchedInstancedLayer(coreGeo, this.maxProjectiles, {
      transparent: false,
      depthWrite: true,
      renderOrder: 5,
    });
    this.projHaloBatch = createBatchedInstancedLayer(haloGeo, this.maxProjectiles, {
      transparent: true,
      depthWrite: false,
      renderOrder: 6,
    });
    coreGeo.dispose();
    haloGeo.dispose();
    this.group.add(this.projCoreBatch.mesh);
    this.group.add(this.projHaloBatch.mesh);

    for (let i = 0; i < this.maxProjectiles; i++) {
      this.projectiles.push({
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
        elapsed: 0,
        duration: 0.25,
        arcHeight: 1.0,
        coreColor: new THREE.Color(0xffe4b5),
        haloColor: new THREE.Color(0xff6b2b),
        schoolColor: 0xff6b2b,
        trailTimer: 0,
        active: false,
      });
    }

    // 2. GPU-Batched Weapon Slash Arc Ribbons (1 InstancedMesh total!)
    const slashGeo = new THREE.RingGeometry(0.65, 1.38, 18, 1, -Math.PI * 0.42, Math.PI * 0.84);
    slashGeo.rotateX(-Math.PI / 2);
    this.slashBatch = createBatchedInstancedLayer(slashGeo, this.maxSlashes, {
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      renderOrder: 5,
    });
    slashGeo.dispose();
    this.group.add(this.slashBatch.mesh);
    for (let i = 0; i < this.maxSlashes; i++) {
      this.slashes.push({
        x: 0,
        y: 1.0,
        z: 0,
        color: new THREE.Color(0xffe49c),
        elapsed: 0,
        duration: 0.2,
        baseRotY: 0,
        sweepDir: 1,
        scale: 1,
        active: false,
      });
    }

    // 3. Pre-allocate pooled Jagged 3D Chain Lightning Arcs
    for (let i = 0; i < 8; i++) {
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(9 * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.88,
        blending: THREE.NormalBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      this.group.add(line);
      this.lightnings.push({ line, mat, elapsed: 0, duration: 0.22, active: false });
    }

    // 4. GPU-Batched Expanding AoE Rings (1 InstancedMesh total!)
    const ringGeo = new THREE.RingGeometry(0.76, 0.94, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.ringBatch = createBatchedInstancedLayer(ringGeo, this.maxRings, {
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      renderOrder: 4,
    });
    ringGeo.dispose();
    this.group.add(this.ringBatch.mesh);
    for (let i = 0; i < this.maxRings; i++) {
      this.rings.push({
        x: 0,
        z: 0,
        color: new THREE.Color(0x4cc9f0),
        elapsed: 0,
        duration: 0.45,
        maxScale: 4,
        active: false,
      });
    }

    // 5. GPU-Batched Heal/Taunt Beams (1 InstancedMesh total!)
    const beamGeo = new THREE.CylinderGeometry(0.08, 0.14, 1, 8, 1, true);
    this.beamBatch = createBatchedInstancedLayer(beamGeo, this.maxBeams, {
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      renderOrder: 5,
    });
    beamGeo.dispose();
    this.group.add(this.beamBatch.mesh);
    for (let i = 0; i < this.maxBeams; i++) {
      this.beams.push({
        matrix: new THREE.Matrix4(),
        color: new THREE.Color(0x52e088),
        elapsed: 0,
        duration: 0.35,
        active: false,
      });
    }

    // 6. Pre-allocate pooled Level-Up Golden Pillars (sleek feathered Fresnel shafts — never overexpose!)
    const pillarGeo = new THREE.CylinderGeometry(0.38, 0.68, 4.4, 16, 1, true);
    pillarGeo.translate(0, 2.2, 0);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        uniforms: {
          uColor: { value: new THREE.Color(0xffcf56) },
          uOpacity: { value: 0.42 },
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
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
            float vert = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 1.65);
            vec3 col = mix(uColor, vec3(1.0, 0.96, 0.78), (1.0 - vUv.y) * 0.45);
            gl_FragColor = vec4(col, edge * vert * uOpacity);
          }
        `,
      });
      const mesh = new THREE.Mesh(pillarGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.pillars.push({ mesh, mat, elapsed: 0, duration: 1.05, active: false });
    }

    // 7. Pre-allocate Rotating Runic Ground Cast Sigils (up to 6 active casters)
    const sigilGeo = new THREE.PlaneGeometry(2.6, 2.6);
    sigilGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.runicSigilTex,
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.54,
        blending: THREE.NormalBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(sigilGeo, mat);
      mesh.position.y = 0.05;
      mesh.visible = false;
      this.group.add(mesh);
      this.castSigils.push({ mesh, mat });
    }

    // 8. Pre-allocate Live Ground Hazard Danger Circles (up to 4 simultaneous)
    const hazOuterGeo = new THREE.RingGeometry(0.88, 1.0, 32);
    hazOuterGeo.rotateX(-Math.PI / 2);
    const hazFillGeo = new THREE.CircleGeometry(0.96, 28);
    hazFillGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xff3b30,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const outerRing = new THREE.Mesh(hazOuterGeo, outerMat);
      outerRing.position.y = 0.055;
      g.add(outerRing);

      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xff6b2b,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const fillDisc = new THREE.Mesh(hazFillGeo, fillMat);
      fillDisc.position.y = 0.048;
      g.add(fillDisc);

      g.visible = false;
      this.group.add(g);
      this.hazardSlots.push({ group: g, outerRing, outerMat, fillDisc, fillMat });
    }

    // 9. Warband Ultimate Auras (Aegis Golden Dome & Heroism Overdrive Sigil)
    this.aegisDomeMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.16,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      wireframe: false,
    });
    const domeGeo = new THREE.SphereGeometry(4.2, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const domeMesh = new THREE.Mesh(domeGeo, this.aegisDomeMat);
    this.aegisDomeGroup.add(domeMesh);

    this.aegisBaseMat = new THREE.MeshBasicMaterial({
      map: this.runicSigilTex,
      color: 0xffd75e,
      transparent: true,
      opacity: 0.52,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    const domeBase = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 8.2), this.aegisBaseMat);
    domeBase.rotation.x = -Math.PI / 2;
    domeBase.position.y = 0.06;
    this.aegisDomeGroup.add(domeBase);
    this.aegisDomeGroup.visible = false;
    this.group.add(this.aegisDomeGroup);

    this.heroismSigilMat = new THREE.MeshBasicMaterial({
      map: this.runicSigilTex,
      color: 0xff5a1f,
      transparent: true,
      opacity: 0.48,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    this.heroismSigilMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), this.heroismSigilMat);
    this.heroismSigilMesh.rotation.x = -Math.PI / 2;
    this.heroismSigilMesh.position.y = 0.055;
    this.heroismSigilMesh.visible = false;
    this.group.add(this.heroismSigilMesh);

    // 10. Boss interruptible AoE danger zone telegraph
    this.bossTelegraphMat = new THREE.MeshBasicMaterial({
      color: 0xff2a3c,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.bossTelegraphMesh = new THREE.Mesh(new THREE.CircleGeometry(1, 32), this.bossTelegraphMat);
    this.bossTelegraphMesh.rotation.x = -Math.PI / 2;
    this.bossTelegraphMesh.position.y = 0.04;
    this.bossTelegraphMesh.visible = false;
    this.group.add(this.bossTelegraphMesh);

    // 11. GPU Instanced Particle Cloud (380 crisp sparks, compacted & dirty-coalesced!)
    const partGeo = new THREE.OctahedronGeometry(0.082, 0);
    const partMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    this.particleMesh = new THREE.InstancedMesh(partGeo, partMat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    const white = new THREE.Color(0xffffff);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    for (let i = 0; i < this.maxParticles; i++) {
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, white);
      this.particles.push({
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 1,
        color: new THREE.Color(0xffffff),
        active: false,
      });
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.particleMesh.instanceColor.needsUpdate = true;
    }
    this.particleMesh.count = 0;
    this.particleMesh.visible = false;
    this.group.add(this.particleMesh);
  }

  public setParticleScaleFactor(factor: number): void {
    this.particleScaleFactor = Math.max(0.25, Math.min(1.0, factor));
  }

  public getBatchStats(): VFXBatchStats {
    const instancedDrawCalls =
      (this.projCoreBatch.mesh.visible ? 1 : 0) +
      (this.projHaloBatch.mesh.visible ? 1 : 0) +
      (this.slashBatch.mesh.visible ? 1 : 0) +
      (this.ringBatch.mesh.visible ? 1 : 0) +
      (this.beamBatch.mesh.visible ? 1 : 0) +
      (this.particleMesh.visible ? 1 : 0);
    return {
      activeProjectiles: this.lastActiveProjectiles,
      activeSlashes: this.lastActiveSlashes,
      activeRings: this.lastActiveRings,
      activeBeams: this.lastActiveBeams,
      activeParticles: this.lastActiveParticles,
      instancedDrawCalls,
    };
  }

  public spawnProjectile(
    from: { x: number; y?: number; z: number },
    to: { x: number; y?: number; z: number },
    school: DamageSchool,
    isCrit = false,
  ): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    const pal = SCHOOL_VFX_PALETTES[school];
    const col = pal ? pal.rimHex : (SCHOOL_HEX[school] ?? 0xffb347);
    const coreHex = pal ? pal.coreHex : col;
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = isCrit ? 0.22 : 0.25;
    slot.start.set(from.x, from.y ?? 1.25, from.z);
    slot.end.set(to.x, to.y ?? 1.05, to.z);
    slot.arcHeight = school === 'PHYSICAL' ? 0.45 : isCrit ? 1.45 : 1.15;
    slot.schoolColor = col;
    slot.trailTimer = 0;
    slot.coreColor.setHex(coreHex);
    slot.haloColor.setHex(col);
  }

  public spawnSlashArc(
    from: { x: number; y?: number; z: number },
    to: { x: number; y?: number; z: number },
    colorHex: number,
    isCrit = false,
  ): void {
    const slot = this.slashes.find((s) => !s.active);
    if (!slot) return;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const facingY = Math.atan2(dx, dz);
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = isCrit ? 0.24 : 0.2;
    slot.baseRotY = facingY;
    slot.sweepDir = Math.random() > 0.5 ? 1 : -1;
    slot.scale = isCrit ? 1.28 : 0.96;
    slot.x = from.x + dx * 0.35;
    slot.y = from.y ?? 1.05;
    slot.z = from.z + dz * 0.35;
    slot.color.setHex(colorHex);
  }

  public spawnLightningArc(
    from: { x: number; y?: number; z: number },
    to: { x: number; y?: number; z: number },
    colorHex = 0x7dd3fc,
    duration = 0.22,
  ): void {
    const slot = this.lightnings.find((l) => !l.active);
    if (!slot) return;
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = duration;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.95;

    const fy = from.y ?? 1.25;
    const ty = to.y ?? 1.1;
    const attr = slot.line.geometry.getAttribute('position') as THREE.BufferAttribute;
    const segs = 8;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jitter = i === 0 || i === segs ? 0 : 0.48;
      const x = THREE.MathUtils.lerp(from.x, to.x, t) + (Math.random() - 0.5) * jitter;
      const y = THREE.MathUtils.lerp(fy, ty, t) + Math.sin(t * Math.PI) * 0.45 + (Math.random() - 0.5) * jitter;
      const z = THREE.MathUtils.lerp(from.z, to.z, t) + (Math.random() - 0.5) * jitter;
      attr.setXYZ(i, x, y, z);
    }
    attr.needsUpdate = true;
    slot.line.visible = true;
  }

  public spawnRing(
    pos: { x: number; z: number },
    colorHex: number,
    maxScale = 4.2,
    duration = 0.48,
  ): void {
    const slot = this.rings.find((r) => !r.active);
    if (!slot) return;
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = duration;
    slot.maxScale = maxScale;
    slot.x = pos.x;
    slot.z = pos.z;
    slot.color.setHex(colorHex);
  }

  public spawnHealBeam(
    from: { x: number; y?: number; z: number },
    to: { x: number; y?: number; z: number },
    colorHex = 0x4ade80,
  ): void {
    const slot = this.beams.find((b) => !b.active);
    if (!slot) return;
    _vecA.set(from.x, from.y ?? 1.15, from.z);
    _vecB.set(to.x, to.y ?? 1.05, to.z);
    _vecDir.subVectors(_vecB, _vecA);
    const len = Math.max(0.1, _vecDir.length());
    _dummy.position.addVectors(_vecA, _vecB).multiplyScalar(0.5);
    _quat.setFromUnitVectors(_up, _vecDir.normalize());
    _scaleVec.set(1, len, 1);
    slot.matrix.compose(_dummy.position, _quat, _scaleVec);
    slot.color.setHex(colorHex);
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = 0.36;
  }

  public spawnTauntChain(
    tankPos: { x: number; y?: number; z: number },
    enemyPos: { x: number; y?: number; z: number },
  ): void {
    this.spawnHealBeam(tankPos, enemyPos, 0xf97316);
    this.spawnLightningArc(tankPos, enemyPos, 0xfbbf24, 0.26);
    this.spawnRing({ x: enemyPos.x, z: enemyPos.z }, 0xf97316, 1.85, 0.32);
  }

  public spawnInterruptShatter(pos: { x: number; z: number }): void {
    this.spawnRing(pos, 0x38bdf8, 3.6, 0.42);
    this.spawnBurst(pos, 0x7dd3fc, 16, 3.6);
    this.spawnBurst(pos, 0xfde047, 8, 2.5);
  }

  public spawnAnvilSparks(pos: { x: number; y: number; z: number }, count = 7): void {
    const scaled = Math.max(2, Math.round(count * this.particleScaleFactor));
    for (let i = 0; i < scaled; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
      const angle = Math.random() * Math.PI * 2;
      const spd = 0.7 + Math.random() * 1.9;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.24;
      p.scale = 0.55 + Math.random() * 0.45;
      p.pos.set(pos.x + (Math.random() - 0.5) * 0.16, pos.y, pos.z + (Math.random() - 0.5) * 0.16);
      p.vel.set(Math.cos(angle) * spd, 1.8 + Math.random() * 2.1, Math.sin(angle) * spd);
      p.color.setHex(i % 2 === 0 ? 0xffd166 : 0xff7b29);
      this.particleMesh.setColorAt(this.particleCursor === 0 ? this.maxParticles - 1 : this.particleCursor - 1, p.color);
    }
    this.particleColorDirty = true;
  }

  public spawnMoveRipple(pos: { x: number; z: number }): void {
    this.spawnRing(pos, 0x4ade80, 1.45, 0.42);
    this.spawnRing(pos, 0xfacc15, 0.85, 0.28);
  }

  public spawnDashTrail(
    from: { x: number; z: number },
    to: { x: number; z: number },
    colorHex = 0x38bdf8,
  ): void {
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      this.spawnBurst(
        {
          x: THREE.MathUtils.lerp(from.x, to.x, t),
          z: THREE.MathUtils.lerp(from.z, to.z, t),
        },
        colorHex,
        4,
        1.4,
      );
    }
    this.spawnRing(to, colorHex, 2.2, 0.36);
  }

  public spawnTreasureBurst(pos: { x: number; z: number }, colorHex = 0xffd75e): void {
    this.spawnLevelUpPillar(pos, colorHex);
    this.spawnRing(pos, colorHex, 4.6, 0.65);
    this.spawnBurst(pos, 0xffd75e, 18, 4.2);
    this.spawnBurst(pos, colorHex, 12, 3.2);
  }

  public spawnLevelUpPillar(pos: { x: number; z: number }, colorHex = 0xffd75e): void {
    const slot = this.pillars.find((p) => !p.active);
    if (slot) {
      slot.active = true;
      slot.elapsed = 0;
      slot.duration = 1.05;
      slot.mat.uniforms.uColor.value.setHex(colorHex);
      slot.mat.uniforms.uOpacity.value = 0.42;
      slot.mesh.position.set(pos.x, 0.04, pos.z);
      slot.mesh.scale.set(0.85, 0.25, 0.85);
      slot.mesh.visible = true;
    }
    this.spawnRing(pos, colorHex, 3.4, 0.56);
    this.spawnBurst(pos, colorHex, 14, 3.0);
  }

  public spawnBurst(
    pos: { x: number; z: number },
    colorHex: number,
    count = 14,
    speed = 3.2,
  ): void {
    const scaledCount = Math.max(2, Math.round(count * this.particleScaleFactor));
    for (let i = 0; i < scaledCount; i++) {
      const idx = this.particleCursor;
      const p = this.particles[idx];
      this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
      const angle = Math.random() * Math.PI * 2;
      const rSpeed = speed * (0.4 + Math.random() * 0.7);
      p.active = true;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.32;
      p.scale = 0.65 + Math.random() * 0.85;
      p.pos.set(pos.x + (Math.random() - 0.5) * 0.3, 0.75 + Math.random() * 0.5, pos.z + (Math.random() - 0.5) * 0.3);
      p.vel.set(Math.cos(angle) * rSpeed, 1.8 + Math.random() * 2.8, Math.sin(angle) * rSpeed);
      p.color.setHex(colorHex);
      this.particleMesh.setColorAt(idx, p.color);
    }
    this.particleColorDirty = true;
  }

  public updateCastSigils(
    casters: Array<{ x: number; z: number; colorHex: number; progress: number }>,
    elapsedSec: number,
  ): void {
    for (let i = 0; i < this.castSigils.length; i++) {
      const slot = this.castSigils[i];
      const info = casters[i];
      if (!info) {
        if (slot.mesh.visible) slot.mesh.visible = false;
        continue;
      }
      slot.mesh.visible = true;
      slot.mesh.position.set(info.x, 0.05, info.z);
      slot.mesh.rotation.y = elapsedSec * (i % 2 === 0 ? 1.8 : -1.8);
      const s = 0.72 + info.progress * 0.42 + Math.sin(elapsedSec * 9) * 0.04;
      slot.mesh.scale.setScalar(s);
      slot.mat.color.setHex(info.colorHex);
      slot.mat.opacity = 0.45 + info.progress * 0.38;
    }
  }

  public updateGroundHazards(hazards: GroundHazard[], elapsedSec: number): void {
    for (let i = 0; i < this.hazardSlots.length; i++) {
      const slot = this.hazardSlots[i];
      const h = hazards[i];
      if (!h) {
        if (slot.group.visible) slot.group.visible = false;
        continue;
      }
      const progress = 1 - h.remainingTicks / Math.max(1, h.totalTicks);
      const col = h.school === 'FROST' ? 0x38bdf8 : h.school === 'SHADOW' ? 0xc084fc : 0xff3b30;
      slot.group.visible = true;
      slot.group.position.set(h.x, 0, h.z);
      slot.outerRing.scale.setScalar(h.radius);
      slot.outerMat.color.setHex(col);
      slot.outerMat.opacity = 0.65 + Math.sin(elapsedSec * 18) * 0.25;

      slot.fillDisc.scale.setScalar(Math.max(0.08, h.radius * progress));
      slot.fillMat.color.setHex(col);
      slot.fillMat.opacity = 0.16 + progress * 0.38;
    }
  }

  public updateWarbandAuras(
    aegisActive: boolean,
    heroismActive: boolean,
    partyCenter: { x: number; z: number },
    elapsedSec: number,
  ): void {
    this.aegisDomeGroup.visible = aegisActive;
    if (aegisActive) {
      this.aegisDomeGroup.position.set(partyCenter.x, 0, partyCenter.z);
      this.aegisDomeGroup.rotation.y = elapsedSec * 0.65;
      this.aegisDomeMat.opacity = 0.14 + Math.sin(elapsedSec * 7) * 0.04;
      this.aegisBaseMat.opacity = 0.45 + Math.sin(elapsedSec * 6) * 0.12;
    }

    this.heroismSigilMesh.visible = heroismActive;
    if (heroismActive) {
      this.heroismSigilMesh.position.set(partyCenter.x, 0.055, partyCenter.z);
      this.heroismSigilMesh.rotation.z = -elapsedSec * 1.4;
      const pulse = 0.96 + Math.sin(elapsedSec * 10) * 0.06;
      this.heroismSigilMesh.scale.setScalar(pulse);
      this.heroismSigilMat.opacity = 0.45 + Math.sin(elapsedSec * 9) * 0.15;
    }
  }

  public updateBossTelegraph(
    boss: { pos: { x: number; z: number }; progress: number; interruptible: boolean } | null,
    elapsedSec: number,
  ): void {
    if (!boss) {
      if (this.bossTelegraphMesh.visible) this.bossTelegraphMesh.visible = false;
      return;
    }
    this.bossTelegraphMesh.visible = true;
    this.bossTelegraphMesh.position.set(boss.pos.x, 0.045, boss.pos.z);
    const scale = 1.6 + boss.progress * 4.4;
    this.bossTelegraphMesh.scale.setScalar(scale);
    this.bossTelegraphMat.color.setHex(boss.interruptible ? 0xff2a3c : 0xff7b29);
    this.bossTelegraphMat.opacity = 0.24 + Math.sin(elapsedSec * 16) * 0.12 + boss.progress * 0.2;
  }

  public update(dt: number): void {
    // 1. Batched Projectiles (Cores + Halos -> 2 GPU draw calls total!)
    let projIdx = 0;
    const coreColorArr = this.projCoreBatch.colorAttr.array as Float32Array;
    const coreOpacityArr = this.projCoreBatch.opacityAttr.array as Float32Array;
    const haloColorArr = this.projHaloBatch.colorAttr.array as Float32Array;
    const haloOpacityArr = this.projHaloBatch.opacityAttr.array as Float32Array;

    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;
      p.elapsed += dt;
      const t = Math.min(1, p.elapsed / p.duration);
      const px = THREE.MathUtils.lerp(p.start.x, p.end.x, t);
      const pz = THREE.MathUtils.lerp(p.start.z, p.end.z, t);
      const py = THREE.MathUtils.lerp(p.start.y, p.end.y, t) + Math.sin(t * Math.PI) * p.arcHeight;

      p.trailTimer += dt;
      if (p.trailTimer >= 0.045) {
        p.trailTimer = 0;
        const pIdx = this.particleCursor;
        const pt = this.particles[pIdx];
        this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
        pt.active = true;
        pt.life = 0;
        pt.maxLife = 0.18;
        pt.scale = 0.36;
        pt.pos.set(px, py, pz);
        pt.vel.set((Math.random() - 0.5) * 0.35, 0.25, (Math.random() - 0.5) * 0.35);
        pt.color.setHex(p.schoolColor);
        this.particleMesh.setColorAt(pIdx, pt.color);
        this.particleColorDirty = true;
      }

      if (t >= 1) {
        p.active = false;
        this.spawnBurst({ x: p.end.x, z: p.end.z }, p.schoolColor, 5, 2.0);
        continue;
      }

      _dummy.position.set(px, py, pz);
      _dummy.rotation.set(p.elapsed * 12, p.elapsed * 16, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      this.projCoreBatch.mesh.setMatrixAt(projIdx, _dummy.matrix);
      this.projHaloBatch.mesh.setMatrixAt(projIdx, _dummy.matrix);

      const c3 = projIdx * 3;
      coreColorArr[c3] = p.coreColor.r;
      coreColorArr[c3 + 1] = p.coreColor.g;
      coreColorArr[c3 + 2] = p.coreColor.b;
      coreOpacityArr[projIdx] = 1.0;

      haloColorArr[c3] = p.haloColor.r;
      haloColorArr[c3 + 1] = p.haloColor.g;
      haloColorArr[c3 + 2] = p.haloColor.b;
      haloOpacityArr[projIdx] = 0.26;
      projIdx += 1;
    }
    this.lastActiveProjectiles = projIdx;
    this.projCoreBatch.mesh.count = projIdx;
    this.projHaloBatch.mesh.count = projIdx;
    this.projCoreBatch.mesh.visible = projIdx > 0;
    this.projHaloBatch.mesh.visible = projIdx > 0;
    if (projIdx > 0) {
      this.projCoreBatch.mesh.instanceMatrix.needsUpdate = true;
      this.projCoreBatch.colorAttr.needsUpdate = true;
      this.projCoreBatch.opacityAttr.needsUpdate = true;
      this.projHaloBatch.mesh.instanceMatrix.needsUpdate = true;
      this.projHaloBatch.colorAttr.needsUpdate = true;
      this.projHaloBatch.opacityAttr.needsUpdate = true;
    }

    // 2. Batched Weapon Slash Arcs (1 GPU draw call total!)
    let slashIdx = 0;
    const slashColorArr = this.slashBatch.colorAttr.array as Float32Array;
    const slashOpacityArr = this.slashBatch.opacityAttr.array as Float32Array;
    for (let i = 0; i < this.slashes.length; i++) {
      const s = this.slashes[i];
      if (!s.active) continue;
      s.elapsed += dt;
      const t = Math.min(1, s.elapsed / s.duration);
      if (t >= 1) {
        s.active = false;
        continue;
      }
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(0.2 * s.sweepDir, s.baseRotY + (t - 0.5) * 1.65 * s.sweepDir, 0);
      _dummy.scale.setScalar(s.scale * (0.78 + t * 0.48));
      _dummy.updateMatrix();
      this.slashBatch.mesh.setMatrixAt(slashIdx, _dummy.matrix);
      const c3 = slashIdx * 3;
      slashColorArr[c3] = s.color.r;
      slashColorArr[c3 + 1] = s.color.g;
      slashColorArr[c3 + 2] = s.color.b;
      slashOpacityArr[slashIdx] = (1 - t) * 0.62;
      slashIdx += 1;
    }
    this.lastActiveSlashes = slashIdx;
    this.slashBatch.mesh.count = slashIdx;
    this.slashBatch.mesh.visible = slashIdx > 0;
    if (slashIdx > 0) {
      this.slashBatch.mesh.instanceMatrix.needsUpdate = true;
      this.slashBatch.colorAttr.needsUpdate = true;
      this.slashBatch.opacityAttr.needsUpdate = true;
    }

    // 3. Chain Lightning Arcs
    for (let i = 0; i < this.lightnings.length; i++) {
      const l = this.lightnings[i];
      if (!l.active) continue;
      l.elapsed += dt;
      const t = Math.min(1, l.elapsed / l.duration);
      l.mat.opacity = (1 - t) * 0.95;
      if (t >= 1) {
        l.active = false;
        l.line.visible = false;
      }
    }

    // 4. Batched Expanding AoE Rings (1 GPU draw call total!)
    let ringIdx = 0;
    const ringColorArr = this.ringBatch.colorAttr.array as Float32Array;
    const ringOpacityArr = this.ringBatch.opacityAttr.array as Float32Array;
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.elapsed += dt;
      const t = Math.min(1, r.elapsed / r.duration);
      if (t >= 1) {
        r.active = false;
        continue;
      }
      const eased = 1 - Math.pow(1 - t, 3);
      const sc = 0.35 + eased * r.maxScale;
      _dummy.position.set(r.x, 0.06, r.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      this.ringBatch.mesh.setMatrixAt(ringIdx, _dummy.matrix);
      const c3 = ringIdx * 3;
      ringColorArr[c3] = r.color.r;
      ringColorArr[c3 + 1] = r.color.g;
      ringColorArr[c3 + 2] = r.color.b;
      ringOpacityArr[ringIdx] = (1 - t) * 0.42;
      ringIdx += 1;
    }
    this.lastActiveRings = ringIdx;
    this.ringBatch.mesh.count = ringIdx;
    this.ringBatch.mesh.visible = ringIdx > 0;
    if (ringIdx > 0) {
      this.ringBatch.mesh.instanceMatrix.needsUpdate = true;
      this.ringBatch.colorAttr.needsUpdate = true;
      this.ringBatch.opacityAttr.needsUpdate = true;
    }

    // 5. Batched Heal/Taunt Beams (1 GPU draw call total!)
    let beamIdx = 0;
    const beamColorArr = this.beamBatch.colorAttr.array as Float32Array;
    const beamOpacityArr = this.beamBatch.opacityAttr.array as Float32Array;
    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i];
      if (!b.active) continue;
      b.elapsed += dt;
      const t = Math.min(1, b.elapsed / b.duration);
      if (t >= 1) {
        b.active = false;
        continue;
      }
      this.beamBatch.mesh.setMatrixAt(beamIdx, b.matrix);
      const c3 = beamIdx * 3;
      beamColorArr[c3] = b.color.r;
      beamColorArr[c3 + 1] = b.color.g;
      beamColorArr[c3 + 2] = b.color.b;
      beamOpacityArr[beamIdx] = (1 - t) * 0.48;
      beamIdx += 1;
    }
    this.lastActiveBeams = beamIdx;
    this.beamBatch.mesh.count = beamIdx;
    this.beamBatch.mesh.visible = beamIdx > 0;
    if (beamIdx > 0) {
      this.beamBatch.mesh.instanceMatrix.needsUpdate = true;
      this.beamBatch.colorAttr.needsUpdate = true;
      this.beamBatch.opacityAttr.needsUpdate = true;
    }

    // 6. Level-Up Pillars
    for (let i = 0; i < this.pillars.length; i++) {
      const p = this.pillars[i];
      if (!p.active) continue;
      p.elapsed += dt;
      const t = Math.min(1, p.elapsed / p.duration);
      const rise = Math.min(1, t * 2.6);
      p.mesh.scale.set(0.85 + t * 0.42, 0.25 + rise * 1.0, 0.85 + t * 0.42);
      p.mesh.rotation.y += dt * 1.9;
      p.mat.uniforms.uOpacity.value = (1 - t) * 0.42;
      if (t >= 1) {
        p.active = false;
        p.mesh.visible = false;
      }
    }

    // 7. Compacted, Dirty-Coalesced GPU Instanced Particle Cloud (zero draw when idle!)
    let activeParticleCount = 0;
    let maxActiveSlot = -1;
    let anyMatrixDirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        anyMatrixDirty = true;
        continue;
      }
      p.vel.y -= 9.5 * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < 0.08) {
        p.pos.y = 0.08;
        p.vel.y *= -0.35;
      }
      const s = p.scale * (1 - p.life / p.maxLife);
      _dummy.position.copy(p.pos);
      _dummy.rotation.set(p.life * 8, p.life * 6, 0);
      _dummy.scale.setScalar(s);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      anyMatrixDirty = true;
      activeParticleCount += 1;
      maxActiveSlot = i;
    }

    this.lastActiveParticles = activeParticleCount;
    this.particleMesh.count = activeParticleCount > 0 ? maxActiveSlot + 1 : 0;
    this.particleMesh.visible = activeParticleCount > 0;
    if (anyMatrixDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.particleColorDirty && this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
      this.particleColorDirty = false;
    }
  }

  public dispose(): void {
    this.projCoreBatch.mesh.geometry.dispose();
    this.projCoreBatch.material.dispose();
    this.projHaloBatch.mesh.geometry.dispose();
    this.projHaloBatch.material.dispose();
    this.slashBatch.mesh.geometry.dispose();
    this.slashBatch.material.dispose();
    this.ringBatch.mesh.geometry.dispose();
    this.ringBatch.material.dispose();
    this.beamBatch.mesh.geometry.dispose();
    this.beamBatch.material.dispose();

    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.runicSigilTex.dispose();
    this.group.clear();
  }
}
