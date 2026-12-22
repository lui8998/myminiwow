/**
 * Azeroth Open-World Horizon & Living Countryside Stage
 * Replaces any floating diorama box cliff with a sprawling 240x240 rolling Azerothian valley:
 * - Endless terrain skirt + multi-ring instanced mountain ranges fading into morning mist
 * - Winding stone highway with glossy rain-slicked cobblestone puddles
 * - Lion's Pride Tavern hamlet with warm glowing orange streetlamps
 * - Golden wheatfields & animated rotating windmill sails
 * - Echo Ridge Mine entrance with flickering torchlight & ore rails
 * - 4 animated outer-perimeter patrolling monster squads visible when zooming far out
 */

import * as THREE from 'three';
import type { RealmTheme } from '../sim/types';
import { THEME_PALETTES } from './textures';
import { makeSotaMaterial } from './sotaMaterials';

interface PatrolMember {
  group: THREE.Group;
  angle: number;
  radiusX: number;
  radiusZ: number;
  centerX: number;
  centerZ: number;
  speed: number;
  phase: number;
}

export class AzerothWorldHorizon {
  public readonly root = new THREE.Group();

  private outerGroundMat: THREE.MeshStandardMaterial;
  private mountainMat: THREE.MeshStandardMaterial;
  private foothillMat: THREE.MeshStandardMaterial;
  private roadMat: THREE.MeshStandardMaterial;
  private puddleMat: THREE.MeshPhysicalMaterial;
  private treeCanopyMatA: THREE.MeshStandardMaterial;
  private treeCanopyMatB: THREE.MeshStandardMaterial;
  private wheatMat: THREE.MeshStandardMaterial;
  private roofMat: THREE.MeshStandardMaterial;

  private windmillBlades: THREE.Group | null = null;
  private mineTorchLight: THREE.PointLight | null = null;
  private mineFlameMesh: THREE.Mesh | null = null;
  private lanternFlames: THREE.Mesh[] = [];
  private wheatInstanced: THREE.InstancedMesh | null = null;
  private wheatBaseMatrices: THREE.Matrix4[] = [];
  private patrols: PatrolMember[] = [];

  private disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene) {
    const pal = THEME_PALETTES.SUNSPIRE;

    const meadowTex = this.createTiledMeadowTexture(pal.groundBase, pal.groundPatchA, pal.groundPatchB);
    this.outerGroundMat = new THREE.MeshStandardMaterial({
      color: 0xb0b8ac,
      map: meadowTex,
      roughness: 0.96,
      metalness: 0.01,
    });
    this.disposables.push(meadowTex);
    this.foothillMat = makeSotaMaterial(0x3b4d31, 0.94, 0.02, 'NONE', undefined, 0, 'PROP');
    this.mountainMat = makeSotaMaterial(0x4b5560, 0.92, 0.04, 'STONE_MOSS', undefined, 0, 'PROP');
    this.roadMat = makeSotaMaterial(0x696356, 0.9, 0.04, 'STONE_MOSS', undefined, 0, 'PROP');
    this.puddleMat = new THREE.MeshPhysicalMaterial({
      color: 0x344e63,
      roughness: 0.07,
      metalness: 0.68,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.treeCanopyMatA = makeSotaMaterial(pal.foliageA, 0.88, 0.02, 'CLOTH', undefined, 0, 'PROP');
    this.treeCanopyMatB = makeSotaMaterial(pal.foliageB, 0.9, 0.02, 'CLOTH', undefined, 0, 'PROP');
    this.wheatMat = makeSotaMaterial(0xb48c34, 0.86, 0.03, 'CLOTH', undefined, 0, 'PROP');
    this.roofMat = makeSotaMaterial(0x7a2f24, 0.82, 0.06, 'WOOD_CRACK', undefined, 0, 'PROP');

    this.disposables.push(
      this.outerGroundMat,
      this.foothillMat,
      this.mountainMat,
      this.roadMat,
      this.puddleMat,
      this.treeCanopyMatA,
      this.treeCanopyMatB,
      this.wheatMat,
      this.roofMat,
    );

    this.buildContinuousTerrain();
    this.buildWindingRoadAndPuddles();
    this.buildMountainRingAndFoothills();
    this.buildOuterForestRing();
    this.buildGoldshireHamletAndLanterns();
    this.buildWindmillAndWheatfields();
    this.buildEchoRidgeMine();
    this.buildOuterPatrolSquads();

    scene.add(this.root);
  }

  private createTiledMeadowTexture(baseHex: string, patchA: string, patchB: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, 256, 256);
      // Soft painterly grass patches & dappled soil
      let seed = 1337;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let i = 0; i < 65; i++) {
        const x = rand() * 256;
        const y = rand() * 256;
        const r = 14 + rand() * 28;
        ctx.fillStyle = i % 2 === 0 ? patchA : patchB;
        ctx.globalAlpha = 0.24;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle grass blade strokes & wildflower flecks
      ctx.globalAlpha = 0.22;
      for (let i = 0; i < 240; i++) {
        const x = rand() * 256;
        const y = rand() * 256;
        ctx.strokeStyle = i % 3 === 0 ? patchA : patchB;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * 4, y - 4 - rand() * 5);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    return tex;
  }

  private buildContinuousTerrain(): void {
    // Huge 260x260 gently undulating valley floor — ZERO void cliffs even at max zoom-out!
    const geo = new THREE.PlaneGeometry(260, 260, 48, 48);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.hypot(x, z);
      // Keep central battleground & village square flat (y = -0.04 below main combat slab)
      if (dist <= 20) {
        pos.setY(i, -0.04);
      } else {
        const t = Math.min(1, (dist - 20) / 55);
        const hills =
          Math.sin(x * 0.065) * Math.cos(z * 0.06) * 4.2 +
          Math.sin((x + z) * 0.035) * 3.1 +
          Math.cos(x * 0.12 - z * 0.09) * 1.4;
        const rimLift = Math.max(0, (dist - 58) * 0.22);
        pos.setY(i, -0.04 + (hills + rimLift) * t * t);
      }
    }
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, this.outerGroundMat);
    ground.receiveShadow = true;
    this.root.add(ground);
    this.disposables.push(geo);
  }

  private buildWindingRoadAndPuddles(): void {
    // Winding Azerothian stone road connecting Abbey (NW) -> Goldshire -> Southern Hills -> East Windmill
    const roadPts = [
      new THREE.Vector3(-56, 0.025, -48),
      new THREE.Vector3(-34, 0.025, -24),
      new THREE.Vector3(-16, 0.025, -8),
      new THREE.Vector3(-2, 0.025, 2),
      new THREE.Vector3(14, 0.025, 10),
      new THREE.Vector3(34, 0.025, 24),
      new THREE.Vector3(58, 0.025, 42),
    ];
    const roadCurve = new THREE.CatmullRomCurve3(roadPts);
    const segments = 44;
    const roadSlabGeo = new THREE.BoxGeometry(3.4, 0.05, 3.6);
    this.disposables.push(roadSlabGeo);
    const roadInst = new THREE.InstancedMesh(roadSlabGeo, this.roadMat, segments);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < segments; i++) {
      const u = i / (segments - 1);
      const p = roadCurve.getPoint(u);
      const tan = roadCurve.getTangent(u);
      // Skip directly over the central combat arena slab where textured road already exists
      const insideCenter = Math.abs(p.x) < 11.2 && Math.abs(p.z) < 11.2;
      dummy.position.set(p.x, insideCenter ? -0.5 : 0.02, p.z);
      dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
      dummy.scale.set(1.0 + Math.sin(i * 1.7) * 0.1, 1, 1.05);
      dummy.updateMatrix();
      roadInst.setMatrixAt(i, dummy.matrix);
    }
    roadInst.instanceMatrix.needsUpdate = true;
    roadInst.receiveShadow = true;
    roadInst.frustumCulled = false;
    this.root.add(roadInst);

    // Rain-slicked reflective cobblestone puddles along the central & town roads!
    const puddleGeo = new THREE.CircleGeometry(1.0, 16);
    puddleGeo.rotateX(-Math.PI / 2);
    this.disposables.push(puddleGeo);
    const puddleSpots: Array<[number, number, number, number, number]> = [
      [-6.2, 1.8, 1.25, 0.72, 0.4],
      [2.8, 4.9, 1.1, 0.65, -0.5],
      [-2.1, -4.6, 1.35, 0.78, 0.25],
      [6.4, -2.4, 0.95, 0.58, 0.9],
      [-14.5, -9.2, 1.7, 0.95, 0.3],
      [15.8, 11.4, 1.85, 1.05, -0.4],
      [-22.0, -15.5, 2.1, 1.1, 0.6],
    ];
    for (const [px, pz, sx, sz, rot] of puddleSpots) {
      const puddle = new THREE.Mesh(puddleGeo, this.puddleMat);
      puddle.position.set(px, 0.024, pz);
      puddle.scale.set(sx, 1, sz);
      puddle.rotation.y = rot;
      puddle.receiveShadow = true;
      this.root.add(puddle);
    }
  }

  private buildMountainRingAndFoothills(): void {
    // Multi-ring layered alpine peaks & pine foothills encircling the entire valley (r = 56..118)
    const peakGeo = new THREE.ConeGeometry(1.0, 1.0, 6);
    peakGeo.translate(0, 0.5, 0);
    const snowCapGeo = new THREE.ConeGeometry(0.42, 0.34, 6);
    snowCapGeo.translate(0, 0.84, 0);
    const snowMat = makeSotaMaterial(0xdde6ee, 0.75, 0.04, 'NONE');
    this.disposables.push(peakGeo, snowCapGeo, snowMat);

    const peakCount = 54;
    const peaks = new THREE.InstancedMesh(peakGeo, this.mountainMat, peakCount);
    const caps = new THREE.InstancedMesh(snowCapGeo, snowMat, peakCount);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < peakCount; i++) {
      const ring = i % 2 === 0 ? 74 : 98;
      const angle = (i / peakCount) * Math.PI * 2 + (i % 3) * 0.08;
      const r = ring + Math.sin(i * 2.7) * 11;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const rad = 11 + (i % 5) * 4.2;
      const h = 16 + (i % 4) * 7.5 + (ring > 80 ? 8 : 0);

      dummy.position.set(x, -0.8, z);
      dummy.rotation.set(0, angle * 1.3 + i, 0);
      dummy.scale.set(rad, h, rad * (0.85 + (i % 3) * 0.14));
      dummy.updateMatrix();
      peaks.setMatrixAt(i, dummy.matrix);
      caps.setMatrixAt(i, dummy.matrix);

      color.setHex(0x525d69).offsetHSL(0, 0, ((i % 5) - 2) * 0.03);
      peaks.setColorAt(i, color);
    }
    peaks.instanceMatrix.needsUpdate = true;
    if (peaks.instanceColor) peaks.instanceColor.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    peaks.frustumCulled = false;
    caps.frustumCulled = false;
    this.root.add(peaks, caps);

    // Rolling Green Foothills (r = 38..62)
    const hillGeo = new THREE.DodecahedronGeometry(1.0, 1);
    this.disposables.push(hillGeo);
    const hillCount = 30;
    const hills = new THREE.InstancedMesh(hillGeo, this.foothillMat, hillCount);
    for (let i = 0; i < hillCount; i++) {
      const a = (i / hillCount) * Math.PI * 2 + 0.12;
      const r = 46 + (i % 4) * 6.5;
      dummy.position.set(Math.cos(a) * r, -1.6, Math.sin(a) * r);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(9 + (i % 4) * 2.8, 3.6 + (i % 3) * 1.4, 8 + (i % 3) * 2.4);
      dummy.updateMatrix();
      hills.setMatrixAt(i, dummy.matrix);
    }
    hills.instanceMatrix.needsUpdate = true;
    hills.frustumCulled = false;
    this.root.add(hills);
  }

  private buildOuterForestRing(): void {
    // 140 instanced hand-sculpted Elwynn pine & oak silhouettes ringing the outer countryside (r = 16..68)
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 2.25, 7);
    trunkGeo.translate(0, 1.12, 0);

    // Sculpted jagged conifer silhouette: notched undulating bough whorls (never a plain smooth cone!)
    const pineGeo = new THREE.ConeGeometry(1.58, 4.35, 9, 5);
    const pPos = pineGeo.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const vx = pPos.getX(i);
      const vy = pPos.getY(i);
      const vz = pPos.getZ(i);
      const r = Math.hypot(vx, vz);
      if (r > 0.05) {
        const ang = Math.atan2(vz, vx);
        // 3 distinct stepped drooping bough tiers + radial jagged pine-branch notches
        const tierWave = 0.78 + 0.32 * Math.pow(Math.abs(Math.sin((vy + 2.15) * 2.15)), 0.75);
        const branchNotch = 0.86 + 0.22 * Math.sin(ang * 5.0 + vy * 1.6);
        const mul = tierWave * branchNotch;
        pPos.setXYZ(i, vx * mul, vy - (mul - 0.9) * 0.28, vz * mul);
      }
    }
    pineGeo.computeVertexNormals();
    pineGeo.translate(0, 3.42, 0);

    // Sculpted faceted Warcraft oak canopy: flattened wide crown with organic irregular leaf-bough lobes (zero round ball!)
    const crownGeo = new THREE.IcosahedronGeometry(1.58, 1);
    const cPos = crownGeo.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      const vx = cPos.getX(i);
      const vy = cPos.getY(i);
      const vz = cPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const lobe = 0.84 + 0.26 * Math.sin(ang * 3.0 + 0.6) * Math.cos(vy * 1.4) + 0.14 * Math.cos(ang * 5.0 - vy * 1.9);
      const flatY = vy < 0 ? vy * 0.56 : vy * 0.84;
      cPos.setXYZ(i, vx * lobe * 1.12, flatY * lobe, vz * lobe * 1.06);
    }
    crownGeo.computeVertexNormals();
    crownGeo.translate(0, 3.05, 0);

    const trunkMat = makeSotaMaterial(0x523924, 0.9, 0.04, 'WOOD');
    this.disposables.push(trunkGeo, pineGeo, crownGeo, trunkMat);

    const coords: Array<[number, number, number, boolean]> = [];
    for (let i = 0; i < 140; i++) {
      const a = i * 2.39996; // Golden angle scatter for natural woodland clusters
      const r = 17.5 + Math.sqrt(i / 140) * 48;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      // Keep town square (NW), windmill wheatfields (NE), and mine portal (W) unobstructed
      if (Math.hypot(x - -21, z - -19) < 8.5) continue;
      if (Math.hypot(x - 24, z - -16) < 9.5) continue;
      if (Math.hypot(x - -26, z - 8) < 7.5) continue;
      // Keep winding road corridor clear
      if (Math.abs(x * 0.72 - z) < 4.5 && r < 42) continue;
      coords.push([x, z, 0.82 + (i % 5) * 0.14, i % 2 === 0]);
    }

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, coords.length);
    const pines = new THREE.InstancedMesh(pineGeo, this.treeCanopyMatA, coords.length);
    const oaks = new THREE.InstancedMesh(crownGeo, this.treeCanopyMatB, coords.length);

    const dummy = new THREE.Object3D();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const tint = new THREE.Color();

    for (let i = 0; i < coords.length; i++) {
      const [x, z, sc, isPine] = coords[i];
      dummy.position.set(x, -0.05, z);
      dummy.rotation.set(0, (i * 1.37) % (Math.PI * 2), 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      tint.setHex(0xffffff).offsetHSL(((i % 7) - 3) * 0.014, 0.04, ((i % 5) - 2) * 0.045);
      if (isPine) {
        pines.setMatrixAt(i, dummy.matrix);
        pines.setColorAt(i, tint);
        oaks.setMatrixAt(i, zero);
      } else {
        oaks.setMatrixAt(i, dummy.matrix);
        oaks.setColorAt(i, tint);
        pines.setMatrixAt(i, zero);
      }
    }
    trunks.instanceMatrix.needsUpdate = true;
    pines.instanceMatrix.needsUpdate = true;
    oaks.instanceMatrix.needsUpdate = true;
    if (pines.instanceColor) pines.instanceColor.needsUpdate = true;
    if (oaks.instanceColor) oaks.instanceColor.needsUpdate = true;
    trunks.frustumCulled = false;
    pines.frustumCulled = false;
    oaks.frustumCulled = false;
    this.root.add(trunks, pines, oaks);
  }

  private buildGoldshireHamletAndLanterns(): void {
    // Goldshire / Lion's Pride Hamlet District visible NW & North of the battleground
    const plasterMat = makeSotaMaterial(0xd4cbb5, 0.86, 0.04, 'CLOTH');
    const timberMat = makeSotaMaterial(0x4a311e, 0.85, 0.06, 'WOOD');
    const stoneMat = makeSotaMaterial(0x6d6b66, 0.88, 0.08, 'PLATE');
    const windowGlowMat = makeSotaMaterial(0xf5a623, 0.25, 0.1, 'NONE', 0xf59e0b, 0.85);
    const ironMat = makeSotaMaterial(0x282b33, 0.42, 0.82, 'PLATE');
    const lampFlameMat = new THREE.MeshBasicMaterial({ color: 0xffc66d });
    this.disposables.push(plasterMat, timberMat, stoneMat, windowGlowMat, ironMat, lampFlameMat);

    const cottages: Array<[number, number, number, number]> = [
      [-21, -19, 0.35, 1.32], // Lion's Pride Grand Tavern
      [-28, -14, 0.9, 0.96],  // Blacksmith Forge House
      [-15, -24, -0.25, 0.92], // Guard Barracks
      [-32, -23, 0.45, 0.88],  // Town Bakery
      [9, -24, -0.5, 0.98],    // Northshire Chapel Outpost
    ];

    for (const [cx, cz, rot, sc] of cottages) {
      const house = new THREE.Group();
      house.position.set(cx, 0, cz);
      house.rotation.y = rot;
      house.scale.setScalar(sc);

      const foundation = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 4.4), stoneMat);
      foundation.position.y = 0.45;
      house.add(foundation);

      const walls = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 4.0), plasterMat);
      walls.position.y = 2.1;
      walls.castShadow = true;
      walls.receiveShadow = true;
      house.add(walls);

      // Half-timber crossbeams
      for (const bx of [-2.55, 0, 2.55]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.7, 4.15), timberMat);
        post.position.set(bx, 2.1, 0);
        house.add(post);
      }

      // Steep Warcraft gable roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 2.6, 4), this.roofMat);
      roof.position.y = 4.65;
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.18, 1, 0.94);
      roof.castShadow = true;
      house.add(roof);

      // Chimney
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.4, 0.75), stoneMat);
      chimney.position.set(-1.5, 4.7, -0.9);
      house.add(chimney);

      // Warm lit tavern windows
      for (const wx of [-1.25, 1.25]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.12), windowGlowMat);
        win.position.set(wx, 2.15, 2.02);
        house.add(win);
      }
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.75, 0.16), timberMat);
      door.position.set(0, 1.35, 2.04);
      house.add(door);

      this.root.add(house);
    }

    // Warm Glowing Tavern Streetlamps lining the hamlet & road!
    const lampCoords: Array<[number, number]> = [
      [-17.2, -16.2],
      [-23.8, -14.8],
      [-11.8, -11.5],
      [9.4, -13.2],
      [12.8, 7.6],
    ];
    for (const [lx, lz] of lampCoords) {
      const lamp = new THREE.Group();
      lamp.position.set(lx, 0, lz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.2, 7), ironMat);
      pole.position.y = 1.6;
      lamp.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.07, 0.07), ironMat);
      arm.position.set(0.32, 3.05, 0);
      lamp.add(arm);

      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), lampFlameMat);
      lantern.position.set(0.62, 2.82, 0);
      lamp.add(lantern);
      this.lanternFlames.push(lantern);

      // Warm orange ground pool disc beneath each streetlamp (zero extra PointLight overhead!)
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(2.3, 18),
        new THREE.MeshBasicMaterial({
          color: 0xffa63b,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
        }),
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0.5, 0.03, 0);
      lamp.add(pool);

      this.root.add(lamp);
    }
  }

  private buildWindmillAndWheatfields(): void {
    // Westfall / Dawnshire Golden Wheatfields & Rotating Windmill (NE hillside at x=24, z=-16)
    const stoneMat = makeSotaMaterial(0x7c766b, 0.88, 0.06, 'PLATE');
    const woodMat = makeSotaMaterial(0x5c3c22, 0.85, 0.05, 'WOOD');
    const sailMat = makeSotaMaterial(0xdfd3b4, 0.82, 0.03, 'CLOTH');
    this.disposables.push(stoneMat, woodMat, sailMat);

    const mill = new THREE.Group();
    mill.position.set(24, 0, -16);
    mill.rotation.y = -0.65;

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.7, 7.8, 10), stoneMat);
    tower.position.y = 3.9;
    tower.castShadow = true;
    mill.add(tower);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.15, 2.4, 10), this.roofMat);
    cap.position.y = 8.9;
    mill.add(cap);

    const blades = new THREE.Group();
    blades.position.set(0, 6.8, 1.9);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.6, 8), woodMat);
    hub.rotation.x = Math.PI / 2;
    blades.add(hub);

    for (let i = 0; i < 4; i++) {
      const armPivot = new THREE.Group();
      armPivot.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.6, 0.14), woodMat);
      spar.position.y = 2.3;
      armPivot.add(spar);
      const sail = new THREE.Mesh(new THREE.BoxGeometry(1.05, 3.6, 0.05), sailMat);
      sail.position.set(0.54, 2.55, 0.04);
      armPivot.add(sail);
      blades.add(armPivot);
    }
    mill.add(blades);
    this.windmillBlades = blades;
    this.root.add(mill);

    // Rich dark tilled farmland plot tucked neatly around the windmill (northeast of battlefield)
    const soilMat = makeSotaMaterial(0x4a3826, 0.94, 0.02, 'NONE', undefined, 0, 'PROP');
    this.disposables.push(soilMat);
    const farmPlot = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.08, 10.2), soilMat);
    farmPlot.position.set(24.5, 0.02, -16.2);
    this.root.add(farmPlot);

    // Sculpted low-profile golden wheat sheaf tufts (zero sharp yellow traffic cones!)
    const wheatGeo = new THREE.DodecahedronGeometry(0.36, 0);
    wheatGeo.scale(1.05, 0.72, 1.05);
    wheatGeo.translate(0, 0.24, 0);
    this.disposables.push(wheatGeo);

    const wheatCount = 96;
    const wheatInst = new THREE.InstancedMesh(wheatGeo, this.wheatMat, wheatCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < wheatCount; i++) {
      const row = Math.floor(i / 12);
      const col = i % 12;
      const wx = 19.4 + col * 0.92 + ((i % 3) - 1) * 0.14;
      const wz = -20.6 + row * 1.18 + ((i % 5) - 2) * 0.12;
      dummy.position.set(wx, 0.04, wz);
      dummy.rotation.set(0, (i * 0.85) % Math.PI, 0);
      dummy.scale.set(0.85 + (i % 3) * 0.14, 0.75 + (i % 4) * 0.12, 0.85 + (i % 3) * 0.14);
      dummy.updateMatrix();
      wheatInst.setMatrixAt(i, dummy.matrix);
      this.wheatBaseMatrices.push(dummy.matrix.clone());
    }
    wheatInst.instanceMatrix.needsUpdate = true;
    wheatInst.frustumCulled = false;
    this.wheatInstanced = wheatInst;
    this.root.add(wheatInst);
  }

  private buildEchoRidgeMine(): void {
    // Echo Ridge Kobold Mine Entrance (West craggy cliff at x=-26, z=8) with glowing torchlight, rails & gold ore cart
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x5d5852,
      roughness: 0.92,
      metalness: 0.06,
      flatShading: true,
    });
    const mossCapMat = makeSotaMaterial(0x4a6b38, 0.9, 0.03, 'NONE');
    const darkHoleMat = new THREE.MeshBasicMaterial({ color: 0x0d0908 });
    const timberMat = makeSotaMaterial(0x4c3018, 0.88, 0.04, 'WOOD');
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8c24 });
    const oreGoldMat = makeSotaMaterial(0xf4b942, 0.26, 0.88, 'PLATE', 0xd97706, 0.28);
    this.disposables.push(rockMat, mossCapMat, darkHoleMat, timberMat, flameMat, oreGoldMat);

    const mine = new THREE.Group();
    mine.position.set(-26, 0, 8);
    mine.rotation.y = 1.25;

    // Multi-facet craggy cliff outcrop (6 angular boulders + mossy ridge cap — zero smooth egg!)
    const crags: Array<[number, number, number, number, number, number, number]> = [
      [0, 2.8, -3.2, 3.6, 1.35, 1.05, 0.95],
      [-3.4, 1.8, -2.0, 2.5, 1.1, 0.95, 1.0],
      [3.3, 1.9, -2.1, 2.6, 1.15, 0.9, 0.95],
      [-2.4, 3.3, -3.6, 2.1, 1.0, 1.1, 0.9],
      [2.2, 3.1, -3.8, 2.2, 1.0, 1.0, 0.9],
      [0.2, 4.4, -4.1, 2.0, 1.3, 0.72, 0.9],
    ];
    for (let i = 0; i < crags.length; i++) {
      const [cx, cy, cz, rad, sx, sy, sz] = crags[i];
      const crag = new THREE.Mesh(
        new THREE.DodecahedronGeometry(rad, 0),
        i === 5 ? mossCapMat : rockMat,
      );
      crag.position.set(cx, cy, cz);
      crag.scale.set(sx, sy, sz);
      crag.rotation.set(i * 0.4, i * 0.9, i * 0.25);
      crag.castShadow = true;
      crag.receiveShadow = true;
      mine.add(crag);
    }

    // Dark tunnel cave mouth recessed cleanly into cliff face
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 1.6), darkHoleMat);
    mouth.position.set(0, 1.6, 0.2);
    mine.add(mouth);

    // Heavy Timber Mine Portal Arch + Cross-Braces
    for (const sx of [-1.75, 1.75]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.6, 0.45), timberMat);
      post.position.set(sx, 1.8, 1.15);
      mine.add(post);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.48, 0.58), timberMat);
    lintel.position.set(0, 3.55, 1.15);
    mine.add(lintel);

    // Iron minecart rails + wooden ore cart overflowing with gold nuggets!
    const railMat = makeSotaMaterial(0x4b5563, 0.35, 0.85, 'PLATE');
    this.disposables.push(railMat);
    for (const rx of [-0.65, 0.65]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 7.2), railMat);
      rail.position.set(rx, 0.06, 4.2);
      mine.add(rail);
    }
    const cart = new THREE.Group();
    cart.position.set(0, 0.55, 4.6);
    const cartBox = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.72, 1.75), timberMat);
    cart.add(cartBox);
    for (let o = 0; o < 5; o++) {
      const nug = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), oreGoldMat);
      nug.position.set(((o % 3) - 1) * 0.34, 0.44 + (o % 2) * 0.1, (Math.floor(o / 3) - 0.5) * 0.55);
      cart.add(nug);
    }
    mine.add(cart);

    // Flickering Mine Torch & Warm Fire Glow spilling from the tunnel
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.78, 7), flameMat);
    flame.position.set(-1.75, 2.85, 1.55);
    mine.add(flame);
    this.mineFlameMesh = flame;

    const mineGlow = new THREE.Mesh(
      new THREE.CircleGeometry(3.6, 18),
      new THREE.MeshBasicMaterial({
        color: 0xff7b24,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      }),
    );
    mineGlow.rotation.x = -Math.PI / 2;
    mineGlow.position.set(0, 0.04, 2.4);
    mine.add(mineGlow);

    const torchLight = new THREE.PointLight(0xff842b, 2.2, 14, 1.8);
    torchLight.position.set(0, 2.6, 2.2);
    mine.add(torchLight);
    this.mineTorchLight = torchLight;

    this.root.add(mine);
  }

  private buildOuterPatrolSquads(): void {
    // 4 Distant Ambient Patrolling Monster Bands visible when you scroll the camera far out!
    const squadDefs: Array<{ cx: number; cz: number; rx: number; rz: number; color: number; accent: number; speed: number }> = [
      { cx: -21, cz: 14, rx: 5.5, rz: 4.0, color: 0x8b6b42, accent: 0xffc83d, speed: 0.32 }, // Kobold Miners near Echo Ridge
      { cx: 22, cz: -4, rx: 6.2, rz: 4.5, color: 0x6e4a28, accent: 0xea580c, speed: 0.28 },  // Harvest Golems near Wheatfields
      { cx: 18, cz: 20, rx: 6.0, rz: 5.2, color: 0x5c6b42, accent: 0x991b1b, speed: 0.36 },  // Gnoll Raiders along South Road
      { cx: -6, cz: -26, rx: 7.5, rz: 3.8, color: 0x3f4f5c, accent: 0x38bdf8, speed: 0.3 },  // Defias / Wolf Pack North Hills
    ];

    const bodyGeo = new THREE.CapsuleGeometry(0.24, 0.5, 5, 8);
    const headGeo = new THREE.SphereGeometry(0.2, 8, 8);
    const torchGeo = new THREE.SphereGeometry(0.11, 6, 6);
    this.disposables.push(bodyGeo, headGeo, torchGeo);

    for (let s = 0; s < squadDefs.length; s++) {
      const def = squadDefs[s];
      const mat = makeSotaMaterial(def.color, 0.8, 0.12, 'CLOTH');
      const accMat = makeSotaMaterial(def.accent, 0.3, 0.5, 'NONE', def.accent, 0.45);
      this.disposables.push(mat, accMat);

      for (let m = 0; m < 3; m++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(bodyGeo, mat);
        body.position.y = 0.58;
        g.add(body);
        const head = new THREE.Mesh(headGeo, mat);
        head.position.y = 1.08;
        g.add(head);
        const crest = new THREE.Mesh(torchGeo, accMat);
        crest.position.set(0, 1.34, 0);
        g.add(crest);

        this.root.add(g);
        this.patrols.push({
          group: g,
          angle: s * 1.5 + m * 0.45,
          radiusX: def.rx,
          radiusZ: def.rz,
          centerX: def.cx,
          centerZ: def.cz,
          speed: def.speed,
          phase: s * 2.1 + m * 1.4,
        });
      }
    }
  }

  public applyTheme(theme: RealmTheme): void {
    const pal = THEME_PALETTES[theme];
    const newTex = this.createTiledMeadowTexture(pal.groundBase, pal.groundPatchA, pal.groundPatchB);
    this.outerGroundMat.map?.dispose();
    this.outerGroundMat.map = newTex;
    this.outerGroundMat.color.setHex(0xb0b8ac);
    this.outerGroundMat.needsUpdate = true;
    const baseGrass = new THREE.Color(pal.groundBase).multiplyScalar(0.84);
    this.foothillMat.color.copy(baseGrass).multiplyScalar(0.82);
    this.mountainMat.color.setHex(pal.stoneEdge).lerp(new THREE.Color(pal.fogHex), 0.28);
    this.treeCanopyMatA.color.setHex(pal.foliageA);
    this.treeCanopyMatB.color.setHex(pal.foliageB);
  }

  private frameCounter = 0;

  public update(elapsedSec: number, updateStride = 1): void {
    this.frameCounter++;
    if (updateStride > 1 && this.frameCounter % updateStride !== 0) {
      return;
    }

    // Rotate windmill blades steadily
    if (this.windmillBlades) {
      this.windmillBlades.rotation.z = -elapsedSec * 0.55;
    }

    // Flicker Echo Ridge Mine torch & Goldshire streetlamps
    if (this.mineFlameMesh) {
      const f = 0.88 + Math.sin(elapsedSec * 14) * 0.2;
      this.mineFlameMesh.scale.set(1, f, 1);
    }
    if (this.mineTorchLight) {
      this.mineTorchLight.intensity = 2.0 + Math.sin(elapsedSec * 13) * 0.35;
    }
    for (let i = 0; i < this.lanternFlames.length; i++) {
      const pulse = 0.92 + Math.sin(elapsedSec * 7 + i * 1.9) * 0.1;
      this.lanternFlames[i].scale.setScalar(pulse);
    }

    // Advance distant patrolling monster squads along outer valley routes
    for (const p of this.patrols) {
      const a = p.angle + elapsedSec * p.speed;
      const x = p.centerX + Math.cos(a) * p.radiusX;
      const z = p.centerZ + Math.sin(a) * p.radiusZ;
      const nx = p.centerX + Math.cos(a + 0.05) * p.radiusX;
      const nz = p.centerZ + Math.sin(a + 0.05) * p.radiusZ;
      p.group.position.set(x, Math.abs(Math.sin(elapsedSec * 6.5 + p.phase)) * 0.12, z);
      p.group.rotation.y = Math.atan2(nx - x, nz - z);
    }
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
