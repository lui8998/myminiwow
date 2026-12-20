/**
 * Chronicles of Dawnshire (v4.0 Titan Architecture)
 * Phase 1 3D Rigging, Bone-Socket Attachment & Painterly Shader Stage.
 *
 * Implements:
 *  - Universal RoomEnvironment PMREM lighting (hardware + software WebGL)
 *  - Software WebGL detection + WebGL2 fenceSync afterDraw() frame pacing
 *  - 4-Layer Terrain Splatmap ground disc + Stylized Flowing Water pool + Additive Loot Sky-Beam Pillar
 *  - Live Hero Class / Weapon / OffHand / 3D Enchant / Mount / Animation / SkeletonHelper / Hit-Flash controls
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  HERO_RIG_MANIFEST,
  type ItemRarity,
  type MountId,
  type RigAnimState,
  type TitanClassId,
  type WeaponEnchantId,
  type WeaponKind,
} from '../assets/assetManifest';
import {
  createLootPillarMaterial,
  createStylizedWaterMaterial,
  createTerrainSplatMaterial,
  setLootPillarRarity,
} from '../art/PainterlyShaders';
import {
  attachWeaponToSocket,
  createRiggedHero,
  disposeObjectTree,
  setEntityMount,
  setHeroPainterlyRimEnabled,
  setWeaponEnchant,
  triggerHeroHitFlash,
  updateRiggedHero,
  type RiggedHeroInstance,
} from '../art/RiggedEntityFactory';

export interface RiggingStageReport {
  classId: TitanClassId;
  assetSource: 'glb_loaded' | 'procedural_safety_net';
  boneCount: number;
  sockets: string[];
  animState: RigAnimState;
  mountId: MountId;
  isSoftwareGl: boolean;
}

export interface TerrainWeights {
  grass: number;
  dirt: number;
  cobble: number;
  volcanic: number;
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    const isSw = /SwiftShader|llvmpipe|Software|Mesa|Microsoft Basic/i.test(renderer);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSw;
  } catch {
    return false;
  }
}

export class Phase1RiggingStage {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget;

  private terrainMat: THREE.ShaderMaterial;
  private waterMat: THREE.ShaderMaterial;
  private lootPillarMat: THREE.ShaderMaterial;
  private lootChestGem: THREE.Mesh;
  private contactShadow: THREE.Mesh;
  private hero: RiggedHeroInstance | null = null;

  private currentClass: TitanClassId = 'DAWNBRINGER';
  private currentMainHand: WeaponKind = 'LEGENDARY_THUNDERBLADE';
  private currentOffHand: WeaponKind | null = 'TOWER_SHIELD';
  private currentEnchant: WeaponEnchantId = 'MONGOOSE';
  private currentMount: MountId = 'NONE';
  private currentAnim: RigAnimState = 'Idle';
  private showSkeleton = false;
  private painterlyRimEnabled = true;
  private rimStrength = 0.6;
  private autoTurntable = false;

  private isSoftwareGl: boolean;
  private disposed = false;
  private rafId: number | null = null;
  private timerId: number | null = null;
  private lastTickMs = 0;
  private elapsed = 0;
  private loadGeneration = 0;
  private resizeObserver: ResizeObserver;
  private onReportChange?: (report: RiggingStageReport) => void;

  constructor(container: HTMLElement, onReportChange?: (report: RiggingStageReport) => void) {
    this.container = container;
    this.onReportChange = onReportChange;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(320, container.clientWidth || 960);
    const height = Math.max(240, container.clientHeight || 560);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & Horizon-matched atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c1019');
    this.scene.fog = new THREE.Fog('#0c1019', 14, 34);

    // Universal RoomEnvironment PMREM for rich metallic reflections on both GPU and SwiftShader
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;

    // Camera framed with generous clearance above the collapsible bottom dock
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    this.camera.position.set(3.9, 2.85, 5.45);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1.0, 0);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 2.6;
    this.controls.maxDistance = 12.5;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.update();

    // Warm Golden Sun Key + Cool Sky Hemisphere + Rim Accent Fill
    const hemi = new THREE.HemisphereLight('#8bb8e8', '#2a221c', 0.92);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff2d6', 2.25);
    sun.position.set(5.5, 9.5, 4.2);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 24;
    const d = 6;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const backRimLight = new THREE.DirectionalLight('#5aa9ff', 0.85);
    backRimLight.position.set(-5.0, 4.2, -5.5);
    this.scene.add(backRimLight);

    // 1. 4-Layer Terrain Splatmap Ground Plane
    this.terrainMat = createTerrainSplatMaterial(new THREE.Vector4(1.0, 0.72, 0.95, 0.48));
    const ground = new THREE.Mesh(new THREE.CircleGeometry(13.5, 48), this.terrainMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Raised stone dais ring (elevated cleanly above y=0 terrain plane to prevent z-fighting)
    const daisMat = new THREE.MeshStandardMaterial({
      color: '#2e3545',
      roughness: 0.72,
      metalness: 0.28,
    });
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.86, 0.08, 32), daisMat);
    dais.position.set(0, 0.04, 0);
    dais.receiveShadow = true;
    this.scene.add(dais);

    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.7, 0.036, 8, 44),
      new THREE.MeshStandardMaterial({ color: '#d4a644', roughness: 0.25, metalness: 0.88 }),
    );
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.set(0, 0.085, 0);
    this.scene.add(goldRing);

    // Grounded soft contact shadow resting cleanly on top of dais
    this.contactShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.88, 24),
      new THREE.MeshBasicMaterial({
        color: '#04060a',
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      }),
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.set(0, 0.086, 0);
    this.scene.add(this.contactShadow);

    // 2. Stylized Flowing Water Stream Pool (front-left of pedestal)
    this.waterMat = createStylizedWaterMaterial();
    const waterPool = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4, 24, 24), this.waterMat);
    waterPool.rotation.x = -Math.PI / 2;
    waterPool.position.set(-2.95, 0.032, 1.45);
    this.scene.add(waterPool);

    // Low-poly mossy boulders flanking the pool (distinct silhouette grounding)
    const rockMat = new THREE.MeshStandardMaterial({ color: '#47505c', roughness: 0.88, metalness: 0.08 });
    const rockPositions: Array<[number, number, number, number]> = [
      [-4.1, 0.22, 0.5, 0.42],
      [-3.5, 0.16, 2.8, 0.34],
      [3.4, 0.26, -1.8, 0.48],
    ];
    for (const [rx, ry, rz, rs] of rockPositions) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 0), rockMat);
      rock.position.set(rx, ry, rz);
      rock.scale.set(1.25, 0.72, 1.1);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.scene.add(rock);
    }

    // 3. Additive Loot Sky-Beam Pillar + Ornate Loot Chest (framed cleanly right-midground)
    const lootGroup = new THREE.Group();
    lootGroup.position.set(2.35, 0, -0.75);

    const chestBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.36, 0.44),
      new THREE.MeshStandardMaterial({ color: '#4a2c16', roughness: 0.78, metalness: 0.15 }),
    );
    chestBase.position.set(0, 0.18, 0);
    chestBase.castShadow = true;
    lootGroup.add(chestBase);

    const chestTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.08, 0.48),
      new THREE.MeshStandardMaterial({ color: '#d4a644', roughness: 0.25, metalness: 0.88 }),
    );
    chestTrim.position.set(0, 0.36, 0);
    lootGroup.add(chestTrim);

    this.lootChestGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshStandardMaterial({
        color: '#ff8000',
        emissive: '#ff8000',
        emissiveIntensity: 1.5,
        roughness: 0.1,
      }),
    );
    this.lootChestGem.position.set(0, 0.62, 0);
    lootGroup.add(this.lootChestGem);

    this.lootPillarMat = createLootPillarMaterial('LEGENDARY');
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.46, 6.2, 20, 1, true), this.lootPillarMat);
    pillar.position.set(0, 3.1, 0);
    lootGroup.add(pillar);

    this.scene.add(lootGroup);

    // Resize observer
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Load initial hero keeping initial Legendary Stormseeker Thunderblade + Mongoose aura synced with UI
    void this.setClass(this.currentClass, false);

    this.lastTickMs = performance.now();
    this.scheduleNextFrame();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth);
    const height = Math.max(240, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private emitReport(): void {
    if (!this.hero || !this.onReportChange) return;
    this.onReportChange({
      classId: this.hero.classId,
      assetSource: this.hero.assetSource,
      boneCount: this.hero.boneCount,
      sockets: Object.keys(this.hero.sockets),
      animState: this.hero.animState,
      mountId: this.hero.mountId,
      isSoftwareGl: this.isSoftwareGl,
    });
  }

  public async setClass(classId: TitanClassId, useDefaultGear = true): Promise<void> {
    this.currentClass = classId;
    const gen = ++this.loadGeneration;
    const nextHero = await createRiggedHero(classId);
    if (this.disposed || gen !== this.loadGeneration) {
      disposeObjectTree(nextHero.root);
      return;
    }

    if (this.hero) {
      this.scene.remove(this.hero.root);
      disposeObjectTree(this.hero.root);
    }

    this.hero = nextHero;
    nextHero.root.position.y = 0.08;
    this.scene.add(nextHero.root);

    if (useDefaultGear) {
      const spec = HERO_RIG_MANIFEST[classId];
      this.currentMainHand = spec.defaultMainHand;
      this.currentOffHand = spec.defaultOffHand;
      this.currentEnchant = spec.defaultMainHand === 'STAFF' ? 'MONGOOSE' : 'CRUSADER';
    }
    attachWeaponToSocket(nextHero, this.currentMainHand, 'right', this.currentEnchant);
    attachWeaponToSocket(nextHero, this.currentOffHand, 'left', 'NONE');
    if (this.currentMount !== 'NONE') {
      setEntityMount(nextHero, this.currentMount);
    }
    nextHero.animState = this.currentAnim;
    nextHero.skeletonHelper.visible = this.showSkeleton;
    setHeroPainterlyRimEnabled(nextHero, this.painterlyRimEnabled, this.rimStrength);
    this.updateContactShadowSize();
    this.emitReport();
  }

  public setMainHandWeapon(weapon: WeaponKind): void {
    this.currentMainHand = weapon;
    if (this.hero) {
      attachWeaponToSocket(this.hero, weapon, 'right', this.currentEnchant);
      setHeroPainterlyRimEnabled(this.hero, this.painterlyRimEnabled, this.rimStrength);
    }
  }

  public setOffHandWeapon(weapon: WeaponKind | null): void {
    this.currentOffHand = weapon;
    if (this.hero) {
      attachWeaponToSocket(this.hero, weapon, 'left', 'NONE');
      setHeroPainterlyRimEnabled(this.hero, this.painterlyRimEnabled, this.rimStrength);
    }
  }

  public setEnchant(enchant: WeaponEnchantId): void {
    this.currentEnchant = enchant;
    if (this.hero) {
      setWeaponEnchant(this.hero, this.currentMainHand, enchant);
      setHeroPainterlyRimEnabled(this.hero, this.painterlyRimEnabled, this.rimStrength);
    }
  }

  public setMount(mountId: MountId): void {
    this.currentMount = mountId;
    if (this.hero) {
      setEntityMount(this.hero, mountId);
      setHeroPainterlyRimEnabled(this.hero, this.painterlyRimEnabled, this.rimStrength);
      this.updateContactShadowSize();
      this.emitReport();
    }
  }

  private updateContactShadowSize(): void {
    const scale = this.currentMount === 'OBSIDIAN_DRAKE' ? 2.1 : this.currentMount !== 'NONE' ? 1.55 : 1.0;
    this.contactShadow.scale.set(scale, scale, 1);
  }

  public setAnimState(anim: RigAnimState): void {
    this.currentAnim = anim;
    if (this.hero) {
      this.hero.animState = anim;
      this.emitReport();
    }
  }

  public setShowSkeleton(visible: boolean): void {
    this.showSkeleton = visible;
    if (this.hero) {
      this.hero.skeletonHelper.visible = visible;
    }
  }

  public setPainterlyRim(enabled: boolean, strength: number): void {
    this.painterlyRimEnabled = enabled;
    this.rimStrength = strength;
    if (this.hero) {
      setHeroPainterlyRimEnabled(this.hero, enabled, strength);
    }
  }

  public setAutoTurntable(enabled: boolean): void {
    this.autoTurntable = enabled;
  }

  public triggerHitFlash(): void {
    if (this.hero) {
      triggerHeroHitFlash(this.hero);
    }
  }

  public setTerrainWeights(weights: TerrainWeights): void {
    const u = this.terrainMat.uniforms.uLayerWeights;
    if (u?.value instanceof THREE.Vector4) {
      u.value.set(weights.grass, weights.dirt, weights.cobble, weights.volcanic);
    }
  }

  public setWaterSpeed(speed: number): void {
    const u = this.waterMat.uniforms.uWaveSpeed;
    if (u) u.value = speed;
  }

  public setLootPillarRarity(rarity: ItemRarity): void {
    setLootPillarRarity(this.lootPillarMat, rarity);
    const mat = this.lootChestGem.material;
    if (mat instanceof THREE.MeshStandardMaterial) {
      const hex =
        rarity === 'LEGENDARY'
          ? '#ff8000'
          : rarity === 'EPIC'
          ? '#a855f7'
          : rarity === 'RARE'
          ? '#3b82f6'
          : '#22c55e';
      mat.color.set(hex);
      mat.emissive.set(hex);
    }
  }

  private stepFrame = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.08, Math.max(0.008, (now - this.lastTickMs) / 1000));
    this.lastTickMs = now;
    this.elapsed += dt;

    // Update shader uniforms
    if (this.terrainMat.uniforms.uTime) this.terrainMat.uniforms.uTime.value = this.elapsed;
    if (this.waterMat.uniforms.uTime) this.waterMat.uniforms.uTime.value = this.elapsed;
    if (this.lootPillarMat.uniforms.uTime) this.lootPillarMat.uniforms.uTime.value = this.elapsed;

    // Float & spin loot crystal
    this.lootChestGem.rotation.y = this.elapsed * 1.4;
    this.lootChestGem.position.y = 0.62 + Math.sin(this.elapsed * 2.4) * 0.08;

    // Update rigged hero bones & enchant particles
    if (this.hero) {
      updateRiggedHero(this.hero, dt);
      if (this.autoTurntable) {
        this.hero.root.rotation.y += dt * 0.65;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (!this.isSoftwareGl) {
      this.rafId = requestAnimationFrame(this.stepFrame);
      return;
    }

    // Software WebGL (SwiftShader): wait for GPU fence + cooldown so main thread stays silky responsive
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const pollFence = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        if (!sync || gl.clientWaitSync(sync, 0, 0) !== gl.TIMEOUT_EXPIRED) {
          if (sync) gl.deleteSync(sync);
          this.timerId = window.setTimeout(this.stepFrame, 80);
        } else {
          this.timerId = window.setTimeout(pollFence, 16);
        }
      };
      pollFence();
    } else {
      this.timerId = window.setTimeout(this.stepFrame, 120);
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.timerId !== null) clearTimeout(this.timerId);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    if (this.hero) {
      disposeObjectTree(this.hero.root);
      this.hero = null;
    }
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
