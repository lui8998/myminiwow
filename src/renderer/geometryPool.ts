/**
 * SOTA Shared GPU BufferGeometry Pool
 *
 * Deduplicates procedural Three.js geometries across heroes, fellow adventurers,
 * monster rigs, weapons, foliage, and architectural props so spawning/recycling entities
 * allocates ZERO duplicate GPU vertex buffers and eliminates frame-spike GC stalls.
 */

import * as THREE from 'three';

const SHARED_GEO_CACHE = new Map<string, THREE.BufferGeometry>();

function q(n: number): string {
  return Math.round(n * 1000).toString();
}

function getOrCreate<T extends THREE.BufferGeometry>(key: string, factory: () => T): T {
  const existing = SHARED_GEO_CACHE.get(key);
  if (existing) return existing as T;
  const created = factory();
  created.userData.isSharedCached = true;
  SHARED_GEO_CACHE.set(key, created);
  return created;
}

export function getSharedGeometryCacheSize(): number {
  return SHARED_GEO_CACHE.size;
}

/**
 * Disposes a geometry only if it is NOT owned by the shared GPU geometry cache.
 */
export function safeDisposeGeometry(geo: THREE.BufferGeometry | null | undefined): void {
  if (!geo) return;
  if (geo.userData?.isSharedCached) return;
  geo.dispose();
}

export function getSharedNamedGeo<T extends THREE.BufferGeometry>(
  key: string,
  factory: () => T,
): T {
  return getOrCreate(`named|${key}`, factory);
}

export function getSharedBoxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
  return getOrCreate(`box|${q(w)}|${q(h)}|${q(d)}`, () => new THREE.BoxGeometry(w, h, d));
}

export function getSharedSphereGeo(
  radius: number,
  widthSegments = 12,
  heightSegments = 10,
  phiStart = 0,
  phiLength = Math.PI * 2,
  thetaStart = 0,
  thetaLength = Math.PI,
): THREE.SphereGeometry {
  const key = `sph|${q(radius)}|${widthSegments}|${heightSegments}|${q(phiStart)}|${q(phiLength)}|${q(thetaStart)}|${q(thetaLength)}`;
  return getOrCreate(
    key,
    () =>
      new THREE.SphereGeometry(
        radius,
        widthSegments,
        heightSegments,
        phiStart,
        phiLength,
        thetaStart,
        thetaLength,
      ),
  );
}

export function getSharedCylinderGeo(
  rTop: number,
  rBot: number,
  height: number,
  radialSegs = 10,
  heightSegs = 1,
  openEnded = false,
  thetaStart = 0,
  thetaLength = Math.PI * 2,
): THREE.CylinderGeometry {
  const key = `cyl|${q(rTop)}|${q(rBot)}|${q(height)}|${radialSegs}|${heightSegs}|${openEnded ? 1 : 0}|${q(thetaStart)}|${q(thetaLength)}`;
  return getOrCreate(
    key,
    () =>
      new THREE.CylinderGeometry(
        rTop,
        rBot,
        height,
        radialSegs,
        heightSegs,
        openEnded,
        thetaStart,
        thetaLength,
      ),
  );
}

export function getSharedConeGeo(
  radius: number,
  height: number,
  radialSegs = 8,
): THREE.ConeGeometry {
  return getOrCreate(
    `cone|${q(radius)}|${q(height)}|${radialSegs}`,
    () => new THREE.ConeGeometry(radius, height, radialSegs),
  );
}

export function getSharedCapsuleGeo(
  radius: number,
  length: number,
  capSegs = 6,
  radialSegs = 10,
): THREE.CapsuleGeometry {
  return getOrCreate(
    `cap|${q(radius)}|${q(length)}|${capSegs}|${radialSegs}`,
    () => new THREE.CapsuleGeometry(radius, length, capSegs, radialSegs),
  );
}

export function getSharedTorusGeo(
  radius: number,
  tube: number,
  radialSegs = 8,
  tubularSegs = 16,
  arc = Math.PI * 2,
): THREE.TorusGeometry {
  return getOrCreate(
    `tor|${q(radius)}|${q(tube)}|${radialSegs}|${tubularSegs}|${q(arc)}`,
    () => new THREE.TorusGeometry(radius, tube, radialSegs, tubularSegs, arc),
  );
}

export function getSharedOctaGeo(radius: number, detail = 0): THREE.OctahedronGeometry {
  return getOrCreate(`oct|${q(radius)}|${detail}`, () => new THREE.OctahedronGeometry(radius, detail));
}

export function getSharedDodecaGeo(radius: number, detail = 0): THREE.DodecahedronGeometry {
  return getOrCreate(`dod|${q(radius)}|${detail}`, () => new THREE.DodecahedronGeometry(radius, detail));
}

export function getSharedCircleGeo(radius: number, segments = 16): THREE.CircleGeometry {
  return getOrCreate(`cir|${q(radius)}|${segments}`, () => new THREE.CircleGeometry(radius, segments));
}

export function getSharedRingGeo(
  innerR: number,
  outerR: number,
  thetaSegs = 24,
): THREE.RingGeometry {
  return getOrCreate(
    `rng|${q(innerR)}|${q(outerR)}|${thetaSegs}`,
    () => new THREE.RingGeometry(innerR, outerR, thetaSegs),
  );
}

export function getSharedPlaneGeo(w: number, h: number): THREE.PlaneGeometry {
  return getOrCreate(`pln|${q(w)}|${q(h)}`, () => new THREE.PlaneGeometry(w, h));
}
