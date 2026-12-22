import * as THREE from 'three';
import type { DamageSchool, GroundHazard } from '../sim/types';
import { createRunicSigilTexture } from './textures';
import { SCHOOL_VFX_PALETTES } from './vfxLightingConfig';

interface ActiveProjectile {
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
  start: THREE.Vector3;
  end: THREE.Vector3;
  elapsed: number;
  duration: number;
  arcHeight: number;
  schoolColor: number;
  trailTimer: number;
  active: boolean;
}

interface ActiveRingVFX {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  elapsed: number;
  duration: number;
  maxScale: number;
  active: boolean;
}

interface ActiveSlashVFX {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  elapsed: number;
  duration: number;
  baseRotY: number;
  sweepDir: number;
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
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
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

/**
 * Pooled zero-GC AAA Warcraft VFX manager:
 * - Additive Weapon Slash Arc Ribbons
 * - Jagged 3D Chain Lightning Arcs
 * - Rotating Runic Ground Cast Sigils
 * - Charging Ground Hazard Danger Circles
 * - Aegis Rally Golden Dome & Heroism Fiery Overdrive Aura
 * - Glowing Projectiles with Particle Trails, Heal Beams, Level-Up Pillars & Coin Fountains
 */
export class VFXManager {
  private group = new THREE.Group();
  private projectiles: ActiveProjectile[] = [];
  private rings: ActiveRingVFX[] = [];
  private slashes: ActiveSlashVFX[] = [];
  private lightnings: ActiveLightningVFX[] = [];
  private beams: ActiveBeamVFX[] = [];
  private pillars: ActivePillarVFX[] = [];
  private hazardSlots: HazardVisualSlot[] = [];
  private castSigils: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];

  private readonly maxParticles = 380;
  private particles: PooledParticle[] = [];
  private particleCursor = 0;
  private particleMesh: THREE.InstancedMesh;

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

    // 1. Pre-allocate pooled crisp projectiles (compact faceted core + subtle soft aura)
    const coreGeo = new THREE.OctahedronGeometry(0.08, 0);
    const haloGeo = new THREE.SphereGeometry(0.14, 8, 8);
    for (let i = 0; i < 24; i++) {
      const grp = new THREE.Group();
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xff6b2b,
        transparent: true,
        opacity: 0.26,
        blending: THREE.NormalBlending,
        depthWrite: false,
      });
      grp.add(new THREE.Mesh(coreGeo, coreMat));
      grp.add(new THREE.Mesh(haloGeo, haloMat));
      grp.visible = false;
      this.group.add(grp);
      this.projectiles.push({
        group: grp,
        coreMat,
        haloMat,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
        elapsed: 0,
        duration: 0.25,
        arcHeight: 1.0,
        schoolColor: 0xff6b2b,
        trailTimer: 0,
        active: false,
      });
    }

    // 2. Pre-allocate pooled Weapon Slash Arc Ribbons (crescent blade sweep!)
    const slashGeo = new THREE.RingGeometry(0.65, 1.38, 18, 1, -Math.PI * 0.42, Math.PI * 0.84);
    slashGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffe49c,
        transparent: true,
        opacity: 0.56,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(slashGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.slashes.push({ mesh, mat, elapsed: 0, duration: 0.2, baseRotY: 0, sweepDir: 1, active: false });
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

    // 4. Pre-allocate pooled AoE rings (sleek silhouette, never blows out melee piles)
    const ringGeo = new THREE.RingGeometry(0.76, 0.94, 32);
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x4cc9f0,
        transparent: true,
        opacity: 0.44,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.06;
      mesh.visible = false;
      this.group.add(mesh);
      this.rings.push({ mesh, mat, elapsed: 0, duration: 0.45, maxScale: 4, active: false });
    }

    // 5. Pre-allocate pooled heal/spell beams
    const beamGeo = new THREE.CylinderGeometry(0.08, 0.14, 1, 8, 1, true);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x52e088,
        transparent: true,
        opacity: 0.48,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(beamGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.beams.push({ mesh, mat, elapsed: 0, duration: 0.35, active: false });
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
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const outerRing = new THREE.Mesh(hazOuterGeo, outerMat);
      outerRing.position.y = 0.06;
      g.add(outerRing);

      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xdc2626,
        transparent: true,
        opacity: 0.3,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const fillDisc = new THREE.Mesh(hazFillGeo, fillMat);
      fillDisc.position.y = 0.05;
      g.add(fillDisc);

      g.visible = false;
      this.group.add(g);
      this.hazardSlots.push({ group: g, outerRing, outerMat, fillDisc, fillMat });
    }

    // 9. Aegis Rally Golden Dome (hemisphere + runic floor ring)
    this.aegisDomeMat = new THREE.MeshBasicMaterial({
      color: 0xf5b731,
      transparent: true,
      opacity: 0.13,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const domeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(4.85, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      this.aegisDomeMat,
    );
    this.aegisDomeGroup.add(domeMesh);

    const domeWire = new THREE.Mesh(
      new THREE.SphereGeometry(4.89, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xffdf78,
        wireframe: true,
        transparent: true,
        opacity: 0.28,
        blending: THREE.NormalBlending,
        depthWrite: false,
      }),
    );
    this.aegisDomeGroup.add(domeWire);

    this.aegisBaseMat = new THREE.MeshBasicMaterial({
      map: this.runicSigilTex,
      color: 0xffcf4d,
      transparent: true,
      opacity: 0.44,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    const domeBase = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 10.2), this.aegisBaseMat);
    domeBase.rotation.x = -Math.PI / 2;
    domeBase.position.y = 0.065;
    this.aegisDomeGroup.add(domeBase);
    this.aegisDomeGroup.visible = false;
    this.group.add(this.aegisDomeGroup);

    // 10. Heroism Overdrive Fiery Warband Sigil
    this.heroismSigilMat = new THREE.MeshBasicMaterial({
      map: this.runicSigilTex,
      color: 0xf94c10,
      transparent: true,
      opacity: 0.48,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    this.heroismSigilMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 9.6), this.heroismSigilMat);
    this.heroismSigilMesh.rotation.x = -Math.PI / 2;
    this.heroismSigilMesh.position.y = 0.055;
    this.heroismSigilMesh.visible = false;
    this.group.add(this.heroismSigilMesh);

    // 11. InstancedMesh particle pool (crisp compact combat sparks)
    const pGeo = new THREE.OctahedronGeometry(0.062, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        pos: new THREE.Vector3(0, -100, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5,
        scale: 0,
        color: new THREE.Color(0xffffff),
        active: false,
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, this.particles[i].color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.group.add(this.particleMesh);

    // 12. Boss AoE Cast Telegraph Ring
    this.bossTelegraphMat = new THREE.MeshBasicMaterial({
      color: 0xe63946,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.bossTelegraphMesh = new THREE.Mesh(new THREE.RingGeometry(0.4, 5.4, 36), this.bossTelegraphMat);
    this.bossTelegraphMesh.rotation.x = -Math.PI / 2;
    this.bossTelegraphMesh.position.y = 0.04;
    this.bossTelegraphMesh.visible = false;
    this.group.add(this.bossTelegraphMesh);
  }

  public spawnProjectile(
    from: { x: number; z: number },
    to: { x: number; z: number },
    school: DamageSchool,
    big = false,
  ): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    const hex = SCHOOL_HEX[school];
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = big ? 0.3 : 0.22;
    slot.arcHeight = big ? 2.0 : 0.95;
    slot.schoolColor = hex;
    slot.trailTimer = 0;
    slot.start.set(from.x, 1.2, from.z);
    slot.end.set(to.x, 1.05, to.z);
    const pal = SCHOOL_VFX_PALETTES[school] ?? SCHOOL_VFX_PALETTES.FIRE;
    slot.group.scale.setScalar(big ? 1.65 : 1.05);
    slot.coreMat.color.setHex(pal.coreHex);
    slot.haloMat.color.setHex(pal.rimHex);
    slot.group.position.copy(slot.start);
    slot.group.visible = true;
  }

  public spawnSlashArc(
    from: { x: number; z: number },
    to: { x: number; z: number },
    colorHex: number,
    isCrit = false,
  ): void {
    const slot = this.slashes.find((s) => !s.active);
    if (!slot) return;
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = isCrit ? 0.26 : 0.18;
    const angle = Math.atan2(to.x - from.x, to.z - from.z);
    slot.baseRotY = angle - Math.PI * 0.5;
    slot.sweepDir = Math.random() > 0.5 ? 1 : -1;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = isCrit ? 0.96 : 0.78;
    slot.mesh.position.set((from.x + to.x) * 0.5, 1.15, (from.z + to.z) * 0.5);
    slot.mesh.rotation.set((Math.random() - 0.5) * 0.45, slot.baseRotY, (Math.random() - 0.5) * 0.4);
    slot.mesh.scale.setScalar(isCrit ? 1.45 : 1.0);
    slot.mesh.visible = true;
  }

  public spawnLightningArc(
    from: { x: number; z: number },
    to: { x: number; z: number },
    colorHex = 0x7dd3fc,
  ): void {
    const slot = this.lightnings.find((l) => !l.active);
    if (!slot) return;
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = 0.24;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 1.0;

    const attr = slot.line.geometry.getAttribute('position') as THREE.BufferAttribute;
    const segments = 8;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const jitter = i === 0 || i === segments ? 0 : 0.42;
      const x = THREE.MathUtils.lerp(from.x, to.x, t) + (Math.random() - 0.5) * jitter;
      const y = THREE.MathUtils.lerp(1.25, 1.1, t) + Math.sin(t * Math.PI) * 0.5 + (Math.random() - 0.5) * jitter;
      const z = THREE.MathUtils.lerp(from.z, to.z, t) + (Math.random() - 0.5) * jitter;
      attr.setXYZ(i, x, y, z);
    }
    attr.needsUpdate = true;
    slot.line.visible = true;
  }

  public spawnRing(pos: { x: number; z: number }, colorHex: number, maxScale = 4.2, duration = 0.45): void {
    const slot = this.rings.find((r) => !r.active);
    if (!slot) return;
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = duration;
    slot.maxScale = maxScale;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.54;
    slot.mesh.position.set(pos.x, 0.06, pos.z);
    slot.mesh.scale.setScalar(0.3);
    slot.mesh.visible = true;
  }

  public spawnHealBeam(from: { x: number; z: number }, to: { x: number; z: number }): void {
    const slot = this.beams.find((b) => !b.active);
    if (slot) {
      slot.active = true;
      slot.elapsed = 0;
      slot.duration = 0.48;
      slot.mat.color.setHex(0x6ee7b7);

      _vecA.set(from.x, 1.38, from.z);
      _vecB.set(to.x, 1.12, to.z);
      const dist = Math.max(0.2, _vecA.distanceTo(_vecB));
      slot.mesh.position.copy(_vecA).lerp(_vecB, 0.5);
      slot.mesh.scale.set(1.15, dist, 1.15);
      _vecDir.subVectors(_vecB, _vecA).normalize();
      slot.mesh.quaternion.setFromUnitVectors(_up, _vecDir);
      slot.mat.opacity = 0.72;
      slot.mesh.visible = true;
    }

    // Flowing holy motes along the healing beam path
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      this.spawnBurst(
        { x: THREE.MathUtils.lerp(from.x, to.x, t), z: THREE.MathUtils.lerp(from.z, to.z, t) },
        i % 2 === 0 ? 0xfde047 : 0x4ade80,
        2,
        0.9,
      );
    }
    this.spawnRing(to, 0x4ade80, 1.75, 0.42);
    this.spawnBurst(to, 0x86efac, 8, 1.6);
  }

  /**
   * Golden-Crimson Taunt Chain linking Main Tank (大饼) to the taunted enemy!
   */
  public spawnTauntChain(from: { x: number; z: number }, to: { x: number; z: number }): void {
    const slot = this.beams.find((b) => !b.active);
    if (slot) {
      slot.active = true;
      slot.elapsed = 0;
      slot.duration = 0.55;
      slot.mat.color.setHex(0xf97316);

      _vecA.set(from.x, 1.22, from.z);
      _vecB.set(to.x, 1.15, to.z);
      const dist = Math.max(0.2, _vecA.distanceTo(_vecB));
      slot.mesh.position.copy(_vecA).lerp(_vecB, 0.5);
      slot.mesh.scale.set(1.35, dist, 1.35);
      _vecDir.subVectors(_vecB, _vecA).normalize();
      slot.mesh.quaternion.setFromUnitVectors(_up, _vecDir);
      slot.mat.opacity = 0.82;
      slot.mesh.visible = true;
    }
    // Fiery chain links + ground aggro ring
    this.spawnLightningArc(from, to, 0xfbbf24);
    this.spawnRing(to, 0xf97316, 2.2, 0.5);
    this.spawnBurst(to, 0xf59e0b, 12, 2.8);
  }

  /**
   * Crystalline Cyan-White Shatter Burst when a Hero kicks/interrupts an enemy spellcast!
   */
  public spawnInterruptShatter(pos: { x: number; z: number }): void {
    this.spawnRing(pos, 0x38bdf8, 2.9, 0.44);
    this.spawnRing(pos, 0xf8fafc, 1.8, 0.3);
    this.spawnBurst(pos, 0x7dd3fc, 16, 4.2);
    this.spawnBurst(pos, 0xfef08a, 8, 3.0);
  }

  /**
   * Warm rhythmic golden forge sparks bursting from the Blacksmith's anvil!
   */
  public spawnAnvilSparks(pos: { x: number; y: number; z: number }): void {
    for (let i = 0; i < 6; i++) {
      const idx = this.particleCursor;
      const p = this.particles[idx];
      this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.1 + Math.random() * 1.9;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.24;
      p.scale = 0.45 + Math.random() * 0.45;
      p.pos.set(pos.x, pos.y, pos.z);
      p.vel.set(Math.cos(ang) * spd, 2.0 + Math.random() * 2.1, Math.sin(ang) * spd);
      p.color.setHex(i % 2 === 0 ? 0xffd166 : 0xf97316);
      this.particleMesh.setColorAt(idx, p.color);
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  public spawnMoveRipple(pos: { x: number; z: number }): void {
    this.spawnRing(pos, 0x22c55e, 1.65, 0.5);
  }

  public spawnDashTrail(from: { x: number; z: number }, to: { x: number; z: number }): void {
    this.spawnLightningArc(from, to, 0xffe066);
    this.spawnRing(from, 0x7dd3fc, 2.0, 0.38);
    this.spawnRing(to, 0xffd75e, 2.4, 0.42);
    this.spawnBurst(from, 0x7dd3fc, 12, 2.6);
    this.spawnBurst(to, 0xffd75e, 16, 3.2);
  }

  public spawnTreasureBurst(pos: { x: number; z: number }, colorHex = 0xffd75e): void {
    this.spawnLevelUpPillar(pos);
    this.spawnRing(pos, colorHex, 4.4, 0.75);
    this.spawnBurst(pos, 0xffd75e, 26, 4.2);
    this.spawnBurst(pos, colorHex, 16, 3.2);
  }

  public spawnLevelUpPillar(pos: { x: number; z: number }): void {
    const slot = this.pillars.find((p) => !p.active);
    if (slot) {
      slot.active = true;
      slot.elapsed = 0;
      slot.duration = 1.05;
      slot.mesh.position.set(pos.x, 0.02, pos.z);
      slot.mesh.scale.set(1, 1, 1);
      slot.mat.uniforms.uOpacity.value = 0.44;
      slot.mesh.visible = true;
    }
    this.spawnRing(pos, 0xffcf4d, 2.4, 0.65);
    this.spawnBurst(pos, 0xffd75e, 14, 2.8);
  }

  public spawnBurst(pos: { x: number; z: number }, colorHex: number, count = 10, speed = 2.6): void {
    for (let i = 0; i < count; i++) {
      const idx = this.particleCursor;
      const p = this.particles[idx];
      this.particleCursor = (this.particleCursor + 1) % this.maxParticles;

      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = speed * (0.55 + Math.random() * 0.75);
      p.active = true;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.3;
      p.scale = 0.7 + Math.random() * 0.85;
      p.pos.set(pos.x, 0.95 + Math.random() * 0.4, pos.z);
      p.vel.set(Math.cos(angle) * spd, 1.8 + Math.random() * 2.5, Math.sin(angle) * spd);
      p.color.setHex(colorHex);
      this.particleMesh.setColorAt(idx, p.color);
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  public updateCastSigils(
    casters: Array<{ x: number; z: number; colorHex: number; scale: number }>,
    elapsedTime: number,
  ): void {
    for (let i = 0; i < this.castSigils.length; i++) {
      const slot = this.castSigils[i];
      const info = casters[i];
      if (!info) {
        slot.mesh.visible = false;
        continue;
      }
      slot.mesh.visible = true;
      slot.mesh.position.set(info.x, 0.055, info.z);
      slot.mesh.rotation.y = elapsedTime * 1.9 * (i % 2 === 0 ? 1 : -1);
      const pulse = info.scale * (0.94 + Math.sin(elapsedTime * 8 + i) * 0.08);
      slot.mesh.scale.setScalar(pulse);
      slot.mat.color.setHex(info.colorHex);
      slot.mat.opacity = 0.65 + Math.sin(elapsedTime * 10) * 0.15;
    }
  }

  public updateGroundHazards(hazards: GroundHazard[], elapsedTime: number): void {
    for (let i = 0; i < this.hazardSlots.length; i++) {
      const slot = this.hazardSlots[i];
      const haz = hazards[i];
      if (!haz) {
        slot.group.visible = false;
        continue;
      }
      slot.group.visible = true;
      slot.group.position.set(haz.x, 0.02, haz.z);
      const progress = Math.max(0.08, Math.min(1, (haz.totalTicks - haz.remainingTicks) / Math.max(1, haz.totalTicks)));
      const col =
        haz.kind === 'VOID_ERUPTION'
          ? 0xa855f7
          : haz.kind === 'FROST_NOVA'
          ? 0x38bdf8
          : haz.kind === 'CLEAVE_SLAM'
          ? 0xf59e0b
          : 0xff3b30;

      slot.outerMat.color.setHex(col);
      slot.outerRing.scale.setScalar(haz.radius);
      slot.outerMat.opacity = 0.75 + Math.sin(elapsedTime * 18) * 0.22;

      slot.fillMat.color.setHex(col);
      slot.fillDisc.scale.setScalar(haz.radius * progress);
      slot.fillMat.opacity = 0.24 + progress * 0.42;
    }
  }

  public updateWarbandAuras(
    aegisActive: boolean,
    heroismActive: boolean,
    partyCenter: { x: number; z: number },
    elapsedTime: number,
  ): void {
    this.aegisDomeGroup.visible = aegisActive;
    if (aegisActive) {
      this.aegisDomeGroup.position.set(partyCenter.x, 0, partyCenter.z);
      this.aegisDomeGroup.rotation.y = elapsedTime * 0.45;
      this.aegisDomeMat.opacity = 0.11 + Math.sin(elapsedTime * 6) * 0.03;
      this.aegisBaseMat.opacity = 0.38 + Math.sin(elapsedTime * 8) * 0.08;
    }

    this.heroismSigilMesh.visible = heroismActive;
    if (heroismActive) {
      this.heroismSigilMesh.position.set(partyCenter.x, 0.058, partyCenter.z);
      this.heroismSigilMesh.rotation.z = -elapsedTime * 1.4;
      const sc = 0.96 + Math.sin(elapsedTime * 11) * 0.05;
      this.heroismSigilMesh.scale.setScalar(sc);
      this.heroismSigilMat.opacity = 0.42 + Math.sin(elapsedTime * 9) * 0.12;
    }
  }

  public updateBossTelegraph(
    castingBoss: { pos: { x: number; z: number }; progress: number; interruptible: boolean } | null,
    elapsedTime: number,
  ): void {
    if (!castingBoss) {
      this.bossTelegraphMesh.visible = false;
      return;
    }
    this.bossTelegraphMesh.visible = true;
    this.bossTelegraphMesh.position.set(castingBoss.pos.x, 0.045, castingBoss.pos.z);
    const pulse = 0.85 + Math.sin(elapsedTime * 16) * 0.15;
    const scale = 0.35 + castingBoss.progress * 0.75;
    this.bossTelegraphMesh.scale.setScalar(scale);
    this.bossTelegraphMat.color.setHex(castingBoss.interruptible ? 0xff9f1c : 0xe63946);
    this.bossTelegraphMat.opacity = (0.28 + castingBoss.progress * 0.35) * pulse;
  }

  public update(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.elapsed += dt;
      const t = Math.min(1, p.elapsed / p.duration);
      p.group.position.lerpVectors(p.start, p.end, t);
      p.group.position.y += Math.sin(t * Math.PI) * p.arcHeight;
      p.trailTimer += dt;
      if (p.trailTimer >= 0.045) {
        p.trailTimer = 0;
        const idx = this.particleCursor;
        const pt = this.particles[idx];
        this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
        pt.active = true;
        pt.life = 0;
        pt.maxLife = 0.22;
        pt.scale = 0.55;
        pt.pos.copy(p.group.position);
        pt.vel.set((Math.random() - 0.5) * 0.6, 0.4, (Math.random() - 0.5) * 0.6);
        pt.color.setHex(p.schoolColor);
        this.particleMesh.setColorAt(idx, pt.color);
        if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
      }
      if (t >= 1) {
        p.active = false;
        p.group.visible = false;
      }
    }

    for (const s of this.slashes) {
      if (!s.active) continue;
      s.elapsed += dt;
      const t = Math.min(1, s.elapsed / s.duration);
      s.mesh.rotation.y = s.baseRotY + s.sweepDir * (t * 1.35 - 0.55);
      s.mat.opacity = 0.58 * (1 - t * t);
      if (t >= 1) {
        s.active = false;
        s.mesh.visible = false;
      }
    }

    for (const l of this.lightnings) {
      if (!l.active) continue;
      l.elapsed += dt;
      const t = Math.min(1, l.elapsed / l.duration);
      l.mat.opacity = 1 - t;
      if (t >= 1) {
        l.active = false;
        l.line.visible = false;
      }
    }

    for (const r of this.rings) {
      if (!r.active) continue;
      r.elapsed += dt;
      const t = Math.min(1, r.elapsed / r.duration);
      const easeOut = 1 - Math.pow(1 - t, 3);
      r.mesh.scale.setScalar(0.3 + easeOut * r.maxScale);
      r.mat.opacity = 0.46 * (1 - t);
      if (t >= 1) {
        r.active = false;
        r.mesh.visible = false;
      }
    }

    for (const b of this.beams) {
      if (!b.active) continue;
      b.elapsed += dt;
      const t = Math.min(1, b.elapsed / b.duration);
      b.mat.opacity = 0.48 * (1 - t);
      if (t >= 1) {
        b.active = false;
        b.mesh.visible = false;
      }
    }

    for (const pil of this.pillars) {
      if (!pil.active) continue;
      pil.elapsed += dt;
      const t = Math.min(1, pil.elapsed / pil.duration);
      const scaleXZ = 1 + t * 0.32;
      pil.mesh.scale.set(scaleXZ, 1 + t * 0.12, scaleXZ);
      pil.mesh.rotation.y += dt * 3.0;
      pil.mat.uniforms.uOpacity.value = 0.44 * (1 - t);
      if (t >= 1) {
        pil.active = false;
        pil.mesh.visible = false;
      }
    }

    let dirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      const t = p.life / p.maxLife;
      p.vel.y -= 6.8 * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < 0.08) p.pos.y = 0.08;
      _dummy.position.copy(p.pos);
      _dummy.rotation.set(p.life * 6, p.life * 4, 0);
      _dummy.scale.setScalar(p.scale * (1 - t));
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.runicSigilTex.dispose();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh || obj instanceof THREE.Line) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}
