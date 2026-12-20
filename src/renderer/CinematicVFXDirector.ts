/**
 * Gate 5 (Overhaul 4) — Cinematic 3-Stage Spell VFX Director
 * Stage 1: Rotating Runic Ground Cast Circle + rising energy spiral
 * Stage 2: Ballistic Projectile / Siege Cannon Shell carrying a pooled dynamic THREE.PointLight illuminating the ground
 * Stage 3: Impact Shockwave Ring + Spark Burst + Persistent Scorched Crater / Frost Rime / Holy Consecration Decals
 */

import * as THREE from 'three';
import type { DamageSchool } from '../sim/types';
import { BLOOM_LAYER } from './UltraHeroRig';

const SCHOOL_HEX: Record<DamageSchool, number> = {
  PHYSICAL: 0xfbbf24,
  FIRE: 0xff5a1f,
  FROST: 0x38bdf8,
  ARCANE: 0xc084fc,
  HOLY: 0xfef08a,
  SHADOW: 0x9333ea,
  NATURE: 0x4ade80,
};

function createScorchedCraterTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Outer charred scorch halo
  const scorch = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.48);
  scorch.addColorStop(0.0, 'rgba(18, 12, 10, 0.92)');
  scorch.addColorStop(0.45, 'rgba(30, 18, 14, 0.78)');
  scorch.addColorStop(0.75, 'rgba(55, 28, 16, 0.35)');
  scorch.addColorStop(1.0, 'rgba(20, 12, 8, 0.0)');
  ctx.fillStyle = scorch;
  ctx.fillRect(0, 0, size, size);

  // Glowing jagged lava / arcane impact cracks radiating from center
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + (i % 3) * 0.14;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    let r = 0;
    for (let s = 1; s <= 4; s++) {
      r += 16 + ((i * 7 + s * 13) % 10);
      const jitter = ((s % 2 === 0 ? 1 : -1) * 0.14);
      ctx.lineTo(Math.cos(ang + jitter) * r, Math.sin(ang + jitter) * r);
    }
    ctx.strokeStyle = 'rgba(255, 130, 40, 0.78)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface LitProjectile {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  lightIndex: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
  arcHeight: number;
  age: number;
  duration: number;
  school: DamageSchool;
  craterRadius: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface ScorchedDecal {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

export class CinematicVFXDirector {
  private readonly scene: THREE.Scene;
  private readonly craterTex: THREE.CanvasTexture;
  private readonly projGeo = new THREE.IcosahedronGeometry(0.24, 1);
  private readonly shockGeo = new THREE.RingGeometry(0.68, 0.82, 24);
  private readonly decalGeo = new THREE.PlaneGeometry(1, 1);

  // Pooled dynamic PointLights (max 4 simultaneous) so spells genuinely cast colored light onto the ground
  private readonly lightPool: Array<{ light: THREE.PointLight; inUse: boolean }> = [];
  private readonly projectiles: LitProjectile[] = [];
  private readonly shockwaves: ShockwaveRing[] = [];
  private readonly decals: ScorchedDecal[] = [];
  private readonly maxDecals = 18;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.craterTex = createScorchedCraterTexture();

    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight(0xff7722, 0, 5.2, 2.0);
      light.visible = false;
      this.scene.add(light);
      this.lightPool.push({ light, inUse: false });
    }
  }

  private acquireLight(colorHex: number, intensity: number): number {
    for (let i = 0; i < this.lightPool.length; i++) {
      if (!this.lightPool[i].inUse) {
        this.lightPool[i].inUse = true;
        this.lightPool[i].light.color.setHex(colorHex);
        this.lightPool[i].light.intensity = intensity;
        this.lightPool[i].light.visible = true;
        return i;
      }
    }
    return -1;
  }

  private releaseLight(idx: number): void {
    if (idx < 0 || idx >= this.lightPool.length) return;
    this.lightPool[idx].inUse = false;
    this.lightPool[idx].light.intensity = 0;
    this.lightPool[idx].light.visible = false;
  }

  /**
   * Launches Stage 2 lit ballistic projectile that illuminates the terrain in flight,
   * then automatically triggers Stage 3 Shockwave + Persistent Scorched Crater Decal upon impact!
   */
  public launchLitSpellProjectile(
    from: { x: number; y: number; z: number },
    to: { x: number; z: number },
    school: DamageSchool,
    options: { arcHeight?: number; duration?: number; craterRadius?: number; scale?: number } = {},
  ): void {
    const colorHex = SCHOOL_HEX[school] ?? 0xff7722;
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.85,
      roughness: 0.15,
      metalness: 0.2,
    });
    const mesh = new THREE.Mesh(this.projGeo, mat);
    mesh.scale.setScalar(options.scale ?? 1.0);
    mesh.position.set(from.x, from.y, from.z);
    mesh.layers.enable(BLOOM_LAYER);
    this.scene.add(mesh);

    const lightIndex = this.acquireLight(colorHex, options.scale && options.scale > 1.3 ? 1.7 : 1.15);
    if (lightIndex >= 0) {
      this.lightPool[lightIndex].light.position.set(from.x, from.y, from.z);
    }

    this.projectiles.push({
      mesh,
      mat,
      lightIndex,
      start: new THREE.Vector3(from.x, from.y, from.z),
      end: new THREE.Vector3(to.x, 0.35, to.z),
      arcHeight: options.arcHeight ?? 1.8,
      age: 0,
      duration: options.duration ?? 0.34,
      school,
      craterRadius: options.craterRadius ?? 2.0,
    });
  }

  /**
   * Stage 3 Impact: Expanding glowing shockwave ring + persistent ground scorched crater decal.
   */
  public spawnImpactShockwaveAndCrater(
    x: number,
    z: number,
    school: DamageSchool,
    radius = 2.4,
    spawnCrater = true,
  ): void {
    const colorHex = SCHOOL_HEX[school] ?? 0xff5a1f;

    // Crisp Shockwave Ring (controlled opacity & NormalBlending so stacked hits never white-out)
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.48,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.shockGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.08, z);
    ring.layers.enable(BLOOM_LAYER);
    this.scene.add(ring);
    this.shockwaves.push({
      mesh: ring,
      mat: ringMat,
      age: 0,
      maxAge: 0.38,
      maxScale: Math.min(2.25, Math.max(1.2, radius * 0.85)),
    });

    // Persistent Scorched Crater / Spell Decal (zero Z-fighting via polygonOffset)
    if (spawnCrater) {
      if (this.decals.length >= this.maxDecals) {
        const oldest = this.decals.shift()!;
        this.scene.remove(oldest.mesh);
        oldest.mat.dispose();
      }
      const tint =
        school === 'FROST'
          ? 0xbae6fd
          : school === 'ARCANE'
            ? 0xd8b4fe
            : school === 'HOLY'
              ? 0xfef08a
              : 0xffffff;
      const decalMat = new THREE.MeshBasicMaterial({
        map: this.craterTex,
        color: tint,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const decal = new THREE.Mesh(this.decalGeo, decalMat);
      decal.rotation.x = -Math.PI / 2;
      decal.rotation.z = Math.random() * Math.PI * 2;
      decal.position.set(x, 0.028, z);
      decal.scale.setScalar(Math.max(1.6, radius * 1.05));
      this.scene.add(decal);
      this.decals.push({ mesh: decal, mat: decalMat, age: 0, maxAge: 18.0 });
    }
  }

  public update(dt: number): void {
    // 1. Advance Lit Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      const t = Math.min(1, p.age / p.duration);
      const x = THREE.MathUtils.lerp(p.start.x, p.end.x, t);
      const z = THREE.MathUtils.lerp(p.start.z, p.end.z, t);
      const y = THREE.MathUtils.lerp(p.start.y, p.end.y, t) + Math.sin(t * Math.PI) * p.arcHeight;
      p.mesh.position.set(x, y, z);
      p.mesh.rotation.x += dt * 10;
      p.mesh.rotation.y += dt * 8;

      if (p.lightIndex >= 0) {
        this.lightPool[p.lightIndex].light.position.set(x, y + 0.3, z);
      }

      if (t >= 1) {
        this.scene.remove(p.mesh);
        p.mat.dispose();
        this.releaseLight(p.lightIndex);
        this.spawnImpactShockwaveAndCrater(p.end.x, p.end.z, p.school, p.craterRadius, true);
        this.projectiles.splice(i, 1);
      }
    }

    // 2. Advance Impact Shockwave Rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.age += dt;
      const t = Math.min(1, s.age / s.maxAge);
      const eased = 1 - (1 - t) * (1 - t);
      s.mesh.scale.setScalar(0.35 + eased * s.maxScale);
      s.mat.opacity = 0.5 * (1 - t);
      if (t >= 1) {
        this.scene.remove(s.mesh);
        s.mat.dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    // 3. Age & Cool Persistent Scorched Crater Decals
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.age += dt;
      if (d.age > d.maxAge - 4.0) {
        d.mat.opacity = Math.max(0, 0.88 * ((d.maxAge - d.age) / 4.0));
      }
      if (d.age >= d.maxAge) {
        this.scene.remove(d.mesh);
        d.mat.dispose();
        this.decals.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
      p.mat.dispose();
    }
    this.projectiles.length = 0;
    for (const s of this.shockwaves) {
      this.scene.remove(s.mesh);
      s.mat.dispose();
    }
    this.shockwaves.length = 0;
    for (const d of this.decals) {
      this.scene.remove(d.mesh);
      d.mat.dispose();
    }
    this.decals.length = 0;
    for (const lp of this.lightPool) {
      this.scene.remove(lp.light);
    }
    this.projGeo.dispose();
    this.shockGeo.dispose();
    this.decalGeo.dispose();
    this.craterTex.dispose();
  }
}
