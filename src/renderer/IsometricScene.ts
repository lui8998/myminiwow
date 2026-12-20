import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createLootPillarMaterial } from '../art/PainterlyShaders';
import type { ItemRarity } from '../assets/assetManifest';
import { localizeItemName, t } from '../i18n/locale';
import { CAMPAIGN_QUESTS } from '../sim/data/journey';
import { DUNGEONS, getZone } from '../sim/data/zones';
import { RARITY_COLORS } from '../sim/lootGenerator';
import type { FellowPlayerState } from '../sim/systems/fellowPlayersEngine';
import type { BattlefieldObject, RealmTheme, SimEvent, SimSnapshot, UnitState } from '../sim/types';
import { renderBridge } from '../store/useGameStore';
import { FloatingTextLayer } from './FloatingTextLayer';
import {
  type CharacterRigInstance,
  createQuestGiverRig,
  createRallyBannerMesh,
  proceduralRigAdapter,
  type QuestGiverRig,
} from './ProceduralRig';
import {
  createContactShadowTexture,
  createGroundTextures,
  createRunicSigilTexture,
  THEME_PALETTES,
} from './textures';
import { VFXManager } from './VFXManager';
import {
  attachHeroPauldronsAndVerletCape,
  GuardianPet3DVisual,
  Mount3DVisual,
  SiegeGate3DVisual,
  VerletCapeRig,
  WarRig3DVisual,
} from './UltraHeroRig';
import { CinematicVFXDirector } from './CinematicVFXDirector';
import {
  CathedralGodRays,
  InteractiveGrassField,
  SelectiveBloomPipeline,
  type TramplerFootprint,
} from './RichWorldStage';

export interface SceneInteractionCallbacks {
  onHeroSelect: (heroId: string) => void;
  onEnemyTarget?: (enemyId: string) => void;
  onGroundMove?: (x: number, z: number) => void;
  onQuestGiverClick?: () => void;
  onBattlefieldObjectClick?: (objectId: string) => void;
}

const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _groundHit = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * 2.5D Isometric Three.js Warcraft-Style Diorama Engine.
 * - 10 distinct biomes with bespoke landmarks (Watchtower, War Banners, Campfire, Ziggurat,
 *   Glacier Spires, Volcanic Lava Pillars, Floating Horizon Islets)
 * - Articulated 14–18 part Warcraft miniatures + Dragon & Emberlord raid rigs
 * - True isometric OrthographicCamera + smooth wheel zoom [10, 28]
 * - Software-WebGL guarded (afterDraw fence sync loop, identical scene on all devices)
 */
export class IsometricScene {
  private mountEl: HTMLDivElement;
  private overlayEl: HTMLDivElement;
  private callbacks: SceneInteractionCallbacks;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private vfx: VFXManager;
  private fctLayer: FloatingTextLayer;
  private shadowTex: THREE.CanvasTexture;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private crystalLight: THREE.PointLight;
  private campLight: THREE.PointLight;

  // Diorama island references for dynamic 10-biome theme swaps
  private islandGroup = new THREE.Group();
  private topSlabMat!: THREE.MeshStandardMaterial;
  private cliffMat!: THREE.MeshStandardMaterial;
  private foliageMatA!: THREE.MeshStandardMaterial;
  private foliageMatB!: THREE.MeshStandardMaterial;
  private crystalMat!: THREE.MeshStandardMaterial;
  private bannerMat!: THREE.MeshStandardMaterial;
  private moteMat!: THREE.MeshBasicMaterial;
  private grassInstanced!: THREE.InstancedMesh;
  private motesInstanced!: THREE.InstancedMesh;
  private moteOffsets: Array<{ x: number; y: number; z: number; phase: number; speed: number }> = [];
  private activeTheme: RealmTheme = 'SUNSPIRE';

  // Animated environment props & v2.0 interactive landmarks
  private bannerCloths: THREE.Mesh[] = [];
  private campfireFlames: THREE.Mesh[] = [];
  private chimneySmokes: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  private swayingTrees: Array<{ group: THREE.Group; phase: number }> = [];
  private sunbeamMeshes: THREE.Mesh[] = [];
  private sunbeamMat!: THREE.ShaderMaterial;
  private skyMat!: THREE.ShaderMaterial;
  private waterMat!: THREE.ShaderMaterial;
  private lanternGlowMats: THREE.MeshBasicMaterial[] = [];
  private floatingIslets: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  private spireCrystal!: THREE.Mesh;
  private questGiver!: QuestGiverRig;
  private rallyBanner!: { group: THREE.Group; cloth: THREE.Mesh; ring: THREE.Mesh };
  private hardTargetRing!: THREE.Mesh;
  private lastMoveRippleMs = 0;

  // Interactive 3D Battlefield Objects (Chests & Shrines)
  private worldObjectMeshes: Map<
    string,
    { group: THREE.Group; core: THREE.Object3D; ring: THREE.Mesh; kind: BattlefieldObject['kind'] }
  > = new Map();
  private worldSigilTex!: THREE.CanvasTexture;

  // Biome-specific architectural setpiece groups
  private setpieceTrees = new THREE.Group();
  private setpieceZiggurat = new THREE.Group();
  private setpieceGlacier = new THREE.Group();
  private setpieceVolcanic = new THREE.Group();

  // Character rigs keyed by unitId
  private rigs: Map<string, CharacterRigInstance> = new Map();
  private heroVerletCapes: Map<string, VerletCapeRig> = new Map();
  private lastKnownPositions: Map<string, { x: number; y: number; z: number; unit: UnitState }> = new Map();
  // Simulated MMO Fellow Player 3D Rigs (with capes & mounts)
  private fellowRigs: Map<
    string,
    { rig: CharacterRigInstance; cape: VerletCapeRig; mount: Mount3DVisual }
  > = new Map();
  private fellowPositions: Map<string, { x: number; y: number; z: number; fellow: FellowPlayerState }> = new Map();
  private lootBeamGeo = new THREE.CylinderGeometry(0.1, 0.28, 3.8, 14, 1, true);
  private activeLootBeams: Array<{ mesh: THREE.Mesh; mat: THREE.ShaderMaterial; age: number; maxAge: number }> = [];

  // Gate 5 Overhaul 4 Ultra-VFX, Interactive Grass, God Rays, Selective Bloom & 3D Siege/Mount/Pet Rigs
  private cinematicVfx!: CinematicVFXDirector;
  private interactiveGrass!: InteractiveGrassField;
  private cathedralRays!: CathedralGodRays;
  private bloomPipeline!: SelectiveBloomPipeline;
  private warRig3D!: WarRig3DVisual;
  private mount3D!: Mount3DVisual;
  private pet3D!: GuardianPet3DVisual;
  private siegeGate3D!: SiegeGate3DVisual;
  private tramplersBuffer: TramplerFootprint[] = [];

  // Camera & impact feel state
  private frustumSize = 18.0;
  private targetFrustumSize = 18.0;
  private cameraTrauma = 0;
  private hitstopTimer = 0;
  private titleOrbitAngle = 0.74;
  private currentCamPos = new THREE.Vector3(20, 19.5, 19.5);
  private currentLookAt = new THREE.Vector3(-2.0, 0.7, 0.2);

  // Lifecycle
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();
  private elapsedSec = 0;
  private resizeObserver: ResizeObserver;
  private width = 1280;
  private height = 720;
  private currentGroundMaps: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;

  constructor(
    mountEl: HTMLDivElement,
    overlayEl: HTMLDivElement,
    callbacks: SceneInteractionCallbacks | ((heroId: string) => void),
  ) {
    this.mountEl = mountEl;
    this.overlayEl = overlayEl;
    this.callbacks =
      typeof callbacks === 'function' ? { onHeroSelect: callbacks } : callbacks;

    this.width = Math.max(1, mountEl.clientWidth || window.innerWidth);
    this.height = Math.max(1, mountEl.clientHeight || window.innerHeight);

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.width, this.height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    // Subtle IBL so metallic armor gleams crisply without washing out the battlefield
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    const aspect = this.width / this.height;
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * aspect) / 2,
      (this.frustumSize * aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      0.1,
      160,
    );
    this.camera.position.set(20, 20, 20);
    this.camera.lookAt(0, 0.6, 0);

    const pal = THEME_PALETTES.SUNSPIRE;
    this.scene.background = new THREE.Color(pal.skyHex);
    this.scene.fog = new THREE.FogExp2(pal.fogHex, pal.fogDensity);

    this.hemiLight = new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, 0.48);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(pal.sunColor, pal.sunIntensity * 0.62);
    this.sunLight.position.set(16, 26, 12);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 68;
    const d = 17;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x88b4ff, 0.26);
    this.rimLight.position.set(-18, 12, -16);
    this.scene.add(this.rimLight);

    this.crystalLight = new THREE.PointLight(pal.crystalColor, 0.85, 14, 1.8);
    this.crystalLight.position.set(-9.4, 4.2, -5.6);
    this.scene.add(this.crystalLight);

    this.campLight = new THREE.PointLight(0xff8c33, 1.05, 10, 1.8);
    this.campLight.position.set(-7.6, 1.4, 5.8);
    this.scene.add(this.campLight);

    this.shadowTex = createContactShadowTexture();
    this.worldSigilTex = createRunicSigilTexture();
    this.buildSkyAndSunbeams();
    this.buildDioramaIsland();
    this.vfx = new VFXManager(this.scene);
    this.cinematicVfx = new CinematicVFXDirector(this.scene);
    this.fctLayer = new FloatingTextLayer(this.overlayEl);

    // Gate 5 Overhaul 4: Interactive Trampled Grass, Cathedral Volumetric God-Rays, Selective Bloom & 3D Entities
    this.interactiveGrass = new InteractiveGrassField(2200);
    this.islandGroup.add(this.interactiveGrass.mesh);
    this.cathedralRays = new CathedralGodRays();
    this.scene.add(this.cathedralRays.group);
    this.warRig3D = new WarRig3DVisual();
    this.scene.add(this.warRig3D.root);
    this.mount3D = new Mount3DVisual();
    this.scene.add(this.mount3D.root);
    this.pet3D = new GuardianPet3DVisual(this.scene);
    this.scene.add(this.pet3D.root);
    this.siegeGate3D = new SiegeGate3DVisual();
    this.scene.add(this.siegeGate3D.root);

    this.bloomPipeline = new SelectiveBloomPipeline(
      this.renderer,
      this.scene,
      this.camera,
      this.width,
      this.height,
      this.isSoftwareGl,
    );

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: false });
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.mountEl);

    this.lastTimeMs = performance.now();
    this.tick();
  }

  private buildSkyAndSunbeams(): void {
    const pal = THEME_PALETTES.SUNSPIRE;

    // 1. Custom GLSL Atmospheric Warcraft Sky Dome (zenith -> horizon -> sun halo -> drifting clouds)
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: new THREE.Color(pal.skyZenith) },
        uHorizon: { value: new THREE.Color(pal.skyHorizon) },
        uSunGlow: { value: new THREE.Color(pal.sunGlow) },
        uSunDir: { value: new THREE.Vector3(0.55, 0.62, 0.42).normalize() },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uSunGlow;
        uniform vec3 uSunDir;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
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
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y * 0.65 + 0.35, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.85));

          // Warm horizon mist band
          float band = exp(-abs(dir.y + 0.04) * 5.2);
          col = mix(col, uHorizon * 1.18, band * 0.48);

          // Sun halo glow
          float sunDot = max(dot(dir, uSunDir), 0.0);
          col += uSunGlow * pow(sunDot, 7.0) * 0.32;
          col += uSunGlow * pow(sunDot, 36.0) * 0.45;

          // Subtle drifting painterly clouds
          vec2 uv = dir.xz / (abs(dir.y) + 0.38) * 1.6 + vec2(uTime * 0.015, uTime * 0.008);
          float c = noise(uv) * 0.65 + noise(uv * 2.1 + 4.3) * 0.35;
          float cloudMask = smoothstep(0.56, 0.82, c) * smoothstep(-0.15, 0.35, dir.y);
          col = mix(col, mix(uHorizon, uSunGlow, 0.42), cloudMask * 0.32);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(96, 24, 16), this.skyMat);
    skyDome.renderOrder = -10;
    this.scene.add(skyDome);

    // 2. Silky Volumetric God-Ray Sunbeam Shafts (soft-feathered Fresnel + vertical fade GLSL — zero hard rims)
    this.sunbeamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(pal.sunGlow) },
        uOpacity: { value: 0.14 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vViewNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewPos;
        void main() {
          // Soft silhouette fade so cylinder edges vanish completely
          float ndotv = abs(dot(normalize(vViewNormal), normalize(vViewPos)));
          float edgeFade = pow(clamp(ndotv, 0.0, 1.0), 2.4);
          // Smooth vertical bell fade at both top and bottom ends
          float vFade = pow(sin(clamp(vUv.y, 0.0, 1.0) * 3.14159265), 2.0);
          // Subtle drifting sun-shaft striations
          float rays = 0.78 + 0.22 * sin(vUv.x * 18.84955 + uTime * 0.45);
          float alpha = edgeFade * vFade * rays * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    const beamConfigs: Array<[number, number, number, number]> = [
      [-3.2, 5.6, -2.4, 1.15],
      [2.4, 5.9, 0.8, 1.38],
      [6.2, 5.4, -4.0, 1.02],
    ];
    for (const [bx, by, bz, sc] of beamConfigs) {
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95 * sc, 2.55 * sc, 15.0, 20, 1, true),
        this.sunbeamMat,
      );
      shaft.position.set(bx, by, bz);
      shaft.rotation.set(0.24, 0.1, -0.34);
      shaft.renderOrder = 4;
      shaft.visible = false; // CathedralGodRays provides calm atmosphere without double glare
      this.scene.add(shaft);
      this.sunbeamMeshes.push(shaft);
    }
  }

  private buildDioramaIsland(): void {
    this.scene.add(this.islandGroup);
    const pal = THEME_PALETTES.SUNSPIRE;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.currentGroundMaps = createGroundTextures('SUNSPIRE', maxAniso);

    // 1. Main 24x24 Floating Island Slab (grounded matte tone for crisp figure-ground contrast)
    this.topSlabMat = new THREE.MeshStandardMaterial({
      color: 0xd0d6ca,
      map: this.currentGroundMaps.map,
      bumpMap: this.currentGroundMaps.bumpMap,
      bumpScale: 0.18,
      roughness: 0.92,
      metalness: 0.02,
    });
    const topSlab = new THREE.Mesh(new THREE.BoxGeometry(24, 0.9, 24), this.topSlabMat);
    topSlab.position.y = -0.45;
    topSlab.receiveShadow = true;
    this.islandGroup.add(topSlab);

    // 2. Layered Cliff Rim & Tapered Floating Underside
    this.cliffMat = new THREE.MeshStandardMaterial({
      color: pal.stoneEdge,
      roughness: 0.85,
      metalness: 0.08,
    });
    const cliffTrim = new THREE.Mesh(new THREE.BoxGeometry(24.6, 1.4, 24.6), this.cliffMat);
    cliffTrim.position.y = -1.2;
    this.islandGroup.add(cliffTrim);

    const midStrata = new THREE.Mesh(new THREE.BoxGeometry(22.4, 2.0, 22.4), this.cliffMat);
    midStrata.position.y = -2.65;
    this.islandGroup.add(midStrata);

    const deepRockMat = new THREE.MeshStandardMaterial({ color: 0x2c2824, roughness: 0.92, metalness: 0.05 });
    const lowerCone = new THREE.Mesh(new THREE.ConeGeometry(13.8, 6.6, 4), deepRockMat);
    lowerCone.position.y = -6.9;
    lowerCone.rotation.x = Math.PI;
    lowerCone.rotation.y = Math.PI / 4;
    this.islandGroup.add(lowerCone);

    // Distant Floating Satellite Islets (grand Azerothian sky-island depth!)
    const isletConfigs: Array<[number, number, number, number]> = [
      [-21, -2.8, -16, 2.8],
      [20, -3.5, -18, 3.2],
      [-20, -4.2, 14, 2.2],
      [18, -5.0, 18, 2.5],
    ];
    for (let i = 0; i < isletConfigs.length; i++) {
      const [ix, iy, iz, sc] = isletConfigs[i];
      const ig = new THREE.Group();
      ig.position.set(ix, iy, iz);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(sc * 0.9, sc * 0.72, 0.65, 6), this.cliffMat);
      ig.add(cap);
      const base = new THREE.Mesh(new THREE.ConeGeometry(sc * 0.7, sc * 1.4, 5), deepRockMat);
      base.position.y = -sc * 0.85;
      base.rotation.x = Math.PI;
      ig.add(base);
      const miniTree = new THREE.Mesh(new THREE.ConeGeometry(sc * 0.28, sc * 0.75, 6), this.cliffMat);
      miniTree.position.set(sc * 0.2, sc * 0.55, 0);
      ig.add(miniTree);
      this.scene.add(ig);
      this.floatingIslets.push({ group: ig, baseY: iy, phase: i * 1.7 });
    }

    // Perimeter Sculpted Boulders
    const borderRockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const borderRockMat = new THREE.MeshStandardMaterial({ color: 0x67635c, roughness: 0.82, metalness: 0.1 });
    const rockCoords: Array<[number, number, number]> = [
      [-11.2, -10.8, 1.35],
      [-6.5, -11.4, 0.98],
      [2.8, -11.3, 1.15],
      [9.6, -10.9, 1.35],
      [11.3, -4.2, 1.05],
      [11.2, 6.4, 1.25],
      [8.2, 11.2, 1.0],
      [-9.8, 10.6, 1.2],
      [-11.3, 3.2, 0.92],
      [-11.1, -4.5, 1.1],
    ];
    for (const [rx, rz, rs] of rockCoords) {
      const rock = new THREE.Mesh(borderRockGeo, borderRockMat);
      rock.position.set(rx, rs * 0.42, rz);
      rock.scale.set(rs * 1.1, rs * 0.72, rs * 0.95);
      rock.rotation.set(rx * 0.3, rz * 0.4, 0.2);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.islandGroup.add(rock);
    }

    // 3. Ancient Runic Waypoint Obelisk + Floating Crystal (West-North Ridge)
    const obeliskGroup = new THREE.Group();
    obeliskGroup.position.set(-9.4, 0, -5.6);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.85, 0.55, 6), borderRockMat);
    plinth.position.y = 0.275;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    obeliskGroup.add(plinth);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.88, 3.8, 6), this.cliffMat);
    pillar.position.y = 2.4;
    pillar.castShadow = true;
    obeliskGroup.add(pillar);

    this.crystalMat = new THREE.MeshStandardMaterial({
      color: pal.crystalColor,
      emissive: pal.crystalColor,
      emissiveIntensity: 1.0,
      roughness: 0.15,
      metalness: 0.35,
    });
    this.spireCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), this.crystalMat);
    this.spireCrystal.position.y = 5.0;
    obeliskGroup.add(this.spireCrystal);

    const goldRingMat = new THREE.MeshStandardMaterial({ color: 0xd4a442, roughness: 0.25, metalness: 0.86 });
    const runeBand = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.085, 6, 12), goldRingMat);
    runeBand.position.y = 3.15;
    runeBand.rotation.x = Math.PI / 2;
    obeliskGroup.add(runeBand);
    this.islandGroup.add(obeliskGroup);

    // 4. Weathered Stone Archway Ruin (North-East Boss Portal Framing)
    const archGroup = new THREE.Group();
    archGroup.position.set(8.8, 0, -7.8);
    archGroup.rotation.y = -Math.PI / 4;
    const colGeo = new THREE.BoxGeometry(0.98, 3.8, 0.98);
    const colL = new THREE.Mesh(colGeo, borderRockMat);
    colL.position.set(-1.65, 1.9, 0);
    colL.castShadow = true;
    archGroup.add(colL);
    const colR = colL.clone();
    colR.position.x = 1.65;
    archGroup.add(colR);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.76, 1.18), borderRockMat);
    lintel.position.set(0, 4.05, 0);
    lintel.castShadow = true;
    archGroup.add(lintel);
    const keystone = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), this.crystalMat);
    keystone.position.set(0, 4.05, 0.65);
    archGroup.add(keystone);
    this.islandGroup.add(archGroup);

    // 5. Hero Sanctuary Campfire & Warm Brazier (South-West Hero Camp!)
    const campGroup = new THREE.Group();
    campGroup.position.set(-7.6, 0, 5.8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), borderRockMat);
      st.position.set(Math.cos(a) * 0.78, 0.12, Math.sin(a) * 0.78);
      campGroup.add(st);
    }
    const logMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1d, roughness: 0.9 });
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.15, 6), logMat);
      log.position.y = 0.16;
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i * Math.PI) / 3;
      campGroup.add(log);
    }
    const flameColors = [0xff6b00, 0xffae00, 0xfff08a];
    for (let i = 0; i < 3; i++) {
      const fMat = new THREE.MeshBasicMaterial({ color: flameColors[i] });
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32 - i * 0.08, 0.92 - i * 0.14, 5), fMat);
      flame.position.set((i - 1) * 0.08, 0.5 + i * 0.06, (i % 2) * 0.06);
      campGroup.add(flame);
      this.campfireFlames.push(flame);
    }
    this.islandGroup.add(campGroup);

    // 6. Fluttering Faction War Banners (3 poles framing the battlefield!)
    this.bannerMat = new THREE.MeshStandardMaterial({
      color: pal.bannerColor,
      roughness: 0.7,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.82 });
    const bannerSpots: Array<[number, number, number]> = [
      [-8.6, 2.4, 0.35],
      [-5.2, -8.8, 0.15],
      [6.2, -9.2, -0.4],
    ];
    for (const [bx, bz, rot] of bannerSpots) {
      const bg = new THREE.Group();
      bg.position.set(bx, 0, bz);
      bg.rotation.y = rot;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.6, 6), poleMat);
      pole.position.y = 1.8;
      pole.castShadow = true;
      bg.add(pole);
      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.08), goldRingMat);
      crossbar.position.y = 3.35;
      bg.add(crossbar);
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), goldRingMat);
      finial.position.y = 3.72;
      bg.add(finial);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.55, 0.05), this.bannerMat);
      cloth.position.set(0, 2.52, 0.04);
      cloth.castShadow = true;
      bg.add(cloth);
      this.bannerCloths.push(cloth);
      this.islandGroup.add(bg);
    }

    // 7. Biome Setpiece A: Organic Multi-Cluster Stylized Warcraft Trees (swaying in the breeze!)
    this.foliageMatA = new THREE.MeshStandardMaterial({ color: pal.foliageA, roughness: 0.78, metalness: 0.02 });
    this.foliageMatB = new THREE.MeshStandardMaterial({ color: pal.foliageB, roughness: 0.72, metalness: 0.04 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x523421, roughness: 0.9, metalness: 0.02 });

    const treeSpots: Array<[number, number, number, boolean]> = [
      [-10.2, -2.4, 1.22, true],
      [-5.2, -10.2, 1.32, false],
      [-1.0, -10.5, 1.04, true],
      [3.8, -10.1, 1.18, false],
      [10.2, -1.8, 1.26, true],
      [10.0, 3.4, 1.06, false],
      [-9.6, 8.2, 1.12, true],
    ];
    const crownGeo = new THREE.DodecahedronGeometry(1.0, 1);
    for (let ti = 0; ti < treeSpots.length; ti++) {
      const [tx, tz, sc, isOak] = treeSpots[ti];
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);

      // Gnarled tapered trunk + 3 root buttresses
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.36, 1.9, 8), trunkMat);
      trunk.position.y = 0.95;
      trunk.rotation.z = (ti % 2 === 0 ? 1 : -1) * 0.06;
      trunk.castShadow = true;
      tree.add(trunk);

      for (let r = 0; r < 3; r++) {
        const ra = (r / 3) * Math.PI * 2 + ti;
        const root = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.17, 0.75, 5), trunkMat);
        root.position.set(Math.cos(ra) * 0.28, 0.22, Math.sin(ra) * 0.28);
        root.rotation.z = Math.cos(ra) * 0.65;
        root.rotation.x = Math.sin(ra) * 0.65;
        tree.add(root);
      }

      if (isOak) {
        // Lush multi-cluster Warcraft Elwynn Oak crown (5 asymmetric sunlit puffs)
        const clusters: Array<[number, number, number, number, boolean]> = [
          [0, 2.55, 0, 1.15, false],
          [-0.68, 2.25, 0.42, 0.85, true],
          [0.72, 2.32, -0.35, 0.88, false],
          [0.12, 3.25, 0.15, 0.78, true],
          [-0.35, 2.85, -0.58, 0.72, true],
        ];
        for (const [cx, cy, cz, cr, bright] of clusters) {
          const puff = new THREE.Mesh(crownGeo, bright ? this.foliageMatB : this.foliageMatA);
          puff.position.set(cx, cy, cz);
          puff.scale.set(cr * 1.12, cr * 0.86, cr * 1.05);
          puff.castShadow = true;
          puff.receiveShadow = true;
          tree.add(puff);
        }
      } else {
        // Sculpted tiered stylized Alpine Pine with organic bevels
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.32, 1.85, 8), this.foliageMatA);
        c1.position.y = 2.05;
        c1.castShadow = true;
        tree.add(c1);
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.02, 1.65, 8), this.foliageMatB);
        c2.position.y = 3.08;
        c2.rotation.y = 0.4;
        c2.castShadow = true;
        tree.add(c2);
        const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.66, 1.25, 8), this.foliageMatB);
        c3.position.y = 3.95;
        c3.rotation.y = 0.8;
        c3.castShadow = true;
        tree.add(c3);
      }

      tree.scale.setScalar(sc);
      this.setpieceTrees.add(tree);
      this.swayingTrees.push({ group: tree, phase: ti * 1.35 });
    }
    this.islandGroup.add(this.setpieceTrees);

    // 8. Biome Setpiece B: Stepped Jungle Ziggurat Altar (STRANGLETHORN / ZIGGURAT)
    const sandMat = new THREE.MeshStandardMaterial({ color: 0x857b5b, roughness: 0.85, metalness: 0.08 });
    const zigBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.9, 4.2), sandMat);
    zigBase.position.set(0, 0.45, -9.8);
    this.setpieceZiggurat.add(zigBase);
    const zigMid = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.9, 2.9), sandMat);
    zigMid.position.set(0, 1.35, -9.8);
    this.setpieceZiggurat.add(zigMid);
    const zigTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 1.6), sandMat);
    zigTop.position.set(0, 2.2, -9.8);
    this.setpieceZiggurat.add(zigTop);
    const zigOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), this.crystalMat);
    zigOrb.position.set(0, 3.15, -9.8);
    this.setpieceZiggurat.add(zigOrb);
    this.setpieceZiggurat.visible = false;
    this.islandGroup.add(this.setpieceZiggurat);

    // 9. Biome Setpiece C: Glacial Ice Spires (FROSTPEAK / FROSTCROWN)
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0284c7,
      emissiveIntensity: 0.32,
      roughness: 0.16,
      metalness: 0.25,
    });
    const spireCoords: Array<[number, number, number]> = [
      [-5.2, -9.8, 1.3],
      [0.4, -10.2, 1.6],
      [5.5, -9.5, 1.15],
      [10.2, 1.2, 1.25],
      [-10.2, 1.6, 1.1],
    ];
    for (const [sx, sz, sh] of spireCoords) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.72, 3.6 * sh, 5), iceMat);
      sp.position.set(sx, 1.8 * sh, sz);
      sp.rotation.z = (sx > 0 ? -1 : 1) * 0.12;
      sp.castShadow = true;
      this.setpieceGlacier.add(sp);
    }
    this.setpieceGlacier.visible = false;
    this.islandGroup.add(this.setpieceGlacier);

    // 10. Biome Setpiece D: Volcanic Magma Pillars & Lava Pools (ASHEN / MOLTEN / DRAGONSPINE)
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x211b1e, roughness: 0.42, metalness: 0.55 });
    const lavaPoolMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    const pillarCoords: Array<[number, number, number]> = [
      [-4.8, -9.8, 1.3],
      [1.2, -10.0, 1.5],
      [6.4, -9.2, 1.2],
      [10.0, 2.2, 1.15],
    ];
    for (const [vx, vz, vh] of pillarCoords) {
      const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 3.4 * vh, 6), obsidianMat);
      ob.position.set(vx, 1.7 * vh, vz);
      ob.castShadow = true;
      this.setpieceVolcanic.add(ob);
      const lavaPool = new THREE.Mesh(new THREE.CircleGeometry(1.45, 14), lavaPoolMat);
      lavaPool.rotation.x = -Math.PI / 2;
      lavaPool.position.set(vx, 0.025, vz + 1.5);
      this.setpieceVolcanic.add(lavaPool);
    }
    this.setpieceVolcanic.visible = false;
    this.islandGroup.add(this.setpieceVolcanic);

    // 11. InstancedMesh Stylized Grass / Snow / Cinder Tufts
    const grassGeo = new THREE.ConeGeometry(0.16, 0.52, 4);
    grassGeo.translate(0, 0.26, 0);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.02 });
    const grassCount = 120;
    this.grassInstanced = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    let seed = 88421;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < grassCount; i++) {
      let gx = (rand() - 0.5) * 21.5;
      let gz = (rand() - 0.5) * 21.5;
      if (Math.hypot(gx, gz) < 4.8 && rand() < 0.72) {
        gx *= 1.9;
        gz *= 1.9;
      }
      gx = Math.max(-10.8, Math.min(10.8, gx));
      gz = Math.max(-10.8, Math.min(10.8, gz));
      _dummy.position.set(gx, 0, gz);
      _dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
      const s = 0.85 + rand() * 0.38;
      _dummy.scale.set(s, s * (0.8 + rand() * 0.5), s);
      _dummy.updateMatrix();
      this.grassInstanced.setMatrixAt(i, _dummy.matrix);

      _color.setHex(rand() > 0.45 ? pal.foliageB : pal.foliageA);
      _color.offsetHSL(0, 0, (rand() - 0.5) * 0.08);
      this.grassInstanced.setColorAt(i, _color);
    }
    this.grassInstanced.instanceMatrix.needsUpdate = true;
    if (this.grassInstanced.instanceColor) this.grassInstanced.instanceColor.needsUpdate = true;
    this.grassInstanced.computeBoundingSphere();
    this.islandGroup.add(this.grassInstanced);

    // 12. Instanced Atmospheric Fireflies / Snowflakes / Volcanic Embers (calm subtle motes)
    const moteGeo = new THREE.OctahedronGeometry(0.065, 0);
    this.moteMat = new THREE.MeshBasicMaterial({ color: pal.moteColor, transparent: true, opacity: 0.28 });
    const moteCount = 40;
    this.motesInstanced = new THREE.InstancedMesh(moteGeo, this.moteMat, moteCount);
    this.motesInstanced.frustumCulled = false;
    for (let i = 0; i < moteCount; i++) {
      this.moteOffsets.push({
        x: (rand() - 0.5) * 21,
        y: 0.8 + rand() * 4.6,
        z: (rand() - 0.5) * 21,
        phase: rand() * Math.PI * 2,
        speed: 0.5 + rand() * 0.75,
      });
    }
    this.islandGroup.add(this.motesInstanced);

    // 13. 12-Part Goldbrook Shire Timber-Framed Warcraft Tavern Cottage (North-West Landmark!)
    const tavernGroup = new THREE.Group();
    tavernGroup.position.set(-8.1, 0, -9.1);
    tavernGroup.rotation.y = 0.45;
    const stoneBaseMat = new THREE.MeshStandardMaterial({ color: 0x6f6a61, roughness: 0.88, metalness: 0.08 });
    const plasterMat = new THREE.MeshStandardMaterial({ color: 0xebd9bc, roughness: 0.84, metalness: 0.04 });
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x4b2e19, roughness: 0.85, metalness: 0.06 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e3f78, roughness: 0.65, metalness: 0.16 });
    const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0xd4a442, roughness: 0.32, metalness: 0.78 });
    const windowGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

    // Stone foundation + ground floor
    const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.95, 2.8), stoneBaseMat);
    stoneBase.position.y = 0.48;
    stoneBase.castShadow = true;
    stoneBase.receiveShadow = true;
    tavernGroup.add(stoneBase);

    // Cantilevered half-timbered 2nd story (authentic Stormwind/Goldshire silhouette!)
    const upperStory = new THREE.Mesh(new THREE.BoxGeometry(3.9, 1.65, 3.05), plasterMat);
    upperStory.position.y = 1.75;
    upperStory.castShadow = true;
    upperStory.receiveShadow = true;
    tavernGroup.add(upperStory);

    // Vertical & horizontal timber framing trusses
    for (const bx of [-1.92, -0.65, 0.65, 1.92]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.72, 3.12), timberMat);
      post.position.set(bx, 1.75, 0);
      tavernGroup.add(post);
    }
    const beltBeam = new THREE.Mesh(new THREE.BoxGeometry(4.02, 0.16, 3.16), timberMat);
    beltBeam.position.y = 0.98;
    tavernGroup.add(beltBeam);

    // Dark-timber eaves cornice anchoring the steep pitched roof snugly onto the 2nd story
    const eavesCornice = new THREE.Mesh(new THREE.BoxGeometry(4.24, 0.16, 3.36), timberMat);
    eavesCornice.position.y = 2.56;
    eavesCornice.castShadow = true;
    tavernGroup.add(eavesCornice);

    // Steep pitched roof prism + golden ridge cap
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.05, 1.88, 4), roofMat);
    roof.position.y = 3.52;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.1, 1.0, 0.9);
    roof.castShadow = true;
    tavernGroup.add(roof);

    const roofFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), roofTrimMat);
    roofFinial.position.y = 4.54;
    tavernGroup.add(roofFinial);

    // Stone chimney + animated rising smoke puffs!
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.2, 0.62), stoneBaseMat);
    chimney.position.set(-1.15, 3.4, -0.75);
    chimney.castShadow = true;
    tavernGroup.add(chimney);

    const smokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.38 });
    for (let s = 0; s < 4; s++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 + s * 0.06, 0), smokeMat);
      puff.position.set(-1.15, 4.7 + s * 0.55, -0.75);
      tavernGroup.add(puff);
      this.chimneySmokes.push({ mesh: puff, baseY: 4.65, phase: s * 1.55 });
    }

    // Arched oak front door + front porch awning + hanging golden inn sign
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.25, 0.14), timberMat);
    door.position.set(0, 0.64, 1.42);
    tavernGroup.add(door);

    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 0.85), roofMat);
    awning.position.set(0, 1.38, 1.72);
    awning.rotation.x = 0.25;
    tavernGroup.add(awning);

    const signArm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.08), timberMat);
    signArm.position.set(1.95, 2.05, 1.25);
    tavernGroup.add(signArm);
    const innSign = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.06), roofTrimMat);
    innSign.position.set(2.22, 1.78, 1.25);
    tavernGroup.add(innSign);

    // Glowing mullioned windows with timber frames
    for (const wx of [-1.22, 1.22]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.14), timberMat);
      frame.position.set(wx, 1.82, 1.52);
      tavernGroup.add(frame);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.16), windowGlowMat);
      win.position.set(wx, 1.82, 1.53);
      tavernGroup.add(win);
    }
    this.setpieceTrees.add(tavernGroup);

    // 13B. Shimmering Animated GLSL Brook / Moat Stream + Wooden Arch Footbridge + 4 Glowing Lantern Posts!
    this.waterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uColor: { value: new THREE.Color(pal.waterColor) },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float flow = sin(vUv.x * 26.0 - uTime * 3.4 + sin(vUv.y * 12.0)) * 0.5 + 0.5;
          float foam = smoothstep(0.78, 0.98, flow) * 0.38;
          float edge = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
          vec3 col = mix(uColor * 0.72, uColor * 1.32, flow * 0.65) + vec3(0.85, 0.96, 1.0) * foam;
          gl_FragColor = vec4(col, edge * 0.86);
        }
      `,
    });
    const brookGeo = new THREE.PlaneGeometry(23.2, 2.35);
    brookGeo.rotateX(-Math.PI / 2);
    const brookMesh = new THREE.Mesh(brookGeo, this.waterMat);
    brookMesh.position.set(0.4, 0.025, 8.95);
    brookMesh.rotation.y = 0.08;
    brookMesh.renderOrder = 2;
    this.islandGroup.add(brookMesh);

    // Wooden Arch Footbridge spanning the shimmering brook
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(1.2, 0.08, 8.95);
    bridgeGroup.rotation.y = 0.08;
    for (let p = -3; p <= 3; p++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.38), timberMat);
      const archY = Math.cos((p / 3.5) * (Math.PI / 2)) * 0.28;
      plank.position.set(0, archY, p * 0.44);
      plank.castShadow = true;
      plank.receiveShadow = true;
      bridgeGroup.add(plank);
    }
    for (const sx of [-0.98, 0.98]) {
      for (const sz of [-1.25, 0, 1.25]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 0.12), timberMat);
        post.position.set(sx, 0.45, sz);
        bridgeGroup.add(post);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.75), timberMat);
      rail.position.set(sx, 0.78, 0);
      bridgeGroup.add(rail);
    }
    this.islandGroup.add(bridgeGroup);

    // 4 Warm Iron & Oak Warcraft Street Lantern Posts framing the plaza & bridge
    const lanternPositions: Array<[number, number]> = [
      [-6.8, -5.8],
      [6.4, -5.6],
      [-0.6, 7.2],
      [3.1, 7.2],
    ];
    for (const [lx, lz] of lanternPositions) {
      const lg = new THREE.Group();
      lg.position.set(lx, 0, lz);
      const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.45, 6), timberMat);
      lPost.position.y = 1.22;
      lPost.castShadow = true;
      lg.add(lPost);
      const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.07), timberMat);
      lArm.position.set(0.24, 2.38, 0);
      lg.add(lArm);
      const lGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
      this.lanternGlowMats.push(lGlowMat);
      const lGlobe = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), lGlowMat);
      lGlobe.position.set(0.46, 2.15, 0);
      lg.add(lGlobe);
      const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 4), stoneBaseMat);
      lCap.position.set(0.46, 2.36, 0);
      lg.add(lCap);
      this.islandGroup.add(lg);
    }

    // 14. Interactive Alliance Quest Giver NPC (Marshal Rowan) with hovering golden '!' / '?'
    this.questGiver = createQuestGiverRig(this.shadowTex);
    this.questGiver.root.position.set(-5.8, 0, 5.4);
    this.questGiver.root.rotation.y = 0.75;
    this.islandGroup.add(this.questGiver.root);

    // 15. 3D Command Rally Banner & Hard Target Red Ring
    this.rallyBanner = createRallyBannerMesh();
    this.scene.add(this.rallyBanner.group);

    this.hardTargetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.2, 28),
      new THREE.MeshBasicMaterial({
        color: 0xff2a3c,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.hardTargetRing.rotation.x = -Math.PI / 2;
    this.hardTargetRing.position.y = 0.04;
    this.hardTargetRing.visible = false;
    this.scene.add(this.hardTargetRing);
  }

  private applyTheme(theme: RealmTheme): void {
    if (theme === this.activeTheme) return;
    this.activeTheme = theme;
    const pal = THEME_PALETTES[theme];

    this.scene.background = new THREE.Color(pal.skyHex);
    this.scene.fog = new THREE.FogExp2(pal.fogHex, pal.fogDensity);
    if (this.skyMat) {
      this.skyMat.uniforms.uZenith.value.setHex(pal.skyZenith);
      this.skyMat.uniforms.uHorizon.value.setHex(pal.skyHorizon);
      this.skyMat.uniforms.uSunGlow.value.setHex(pal.sunGlow);
    }
    if (this.sunbeamMat) {
      this.sunbeamMat.uniforms.uColor.value.setHex(pal.sunGlow);
    }
    if (this.waterMat) {
      this.waterMat.uniforms.uColor.value.setHex(pal.waterColor);
    }
    this.sunLight.color.setHex(pal.sunColor);
    this.sunLight.intensity = pal.sunIntensity * 0.62;
    this.hemiLight.color.setHex(pal.hemiSky);
    this.hemiLight.groundColor.setHex(pal.hemiGround);
    this.crystalLight.color.setHex(pal.crystalColor);

    this.cliffMat.color.setHex(pal.stoneEdge);
    this.foliageMatA.color.setHex(pal.foliageA);
    this.foliageMatB.color.setHex(pal.foliageB);
    this.crystalMat.color.setHex(pal.crystalColor);
    this.crystalMat.emissive.setHex(pal.crystalColor);
    this.bannerMat.color.setHex(pal.bannerColor);
    this.moteMat.color.setHex(pal.moteColor);

    // Toggle biome-authentic 3D landmark setpieces
    this.setpieceTrees.visible =
      theme === 'SUNSPIRE' || theme === 'WESTFALL' || theme === 'STRANGLETHORN' || theme === 'FROSTPEAK';
    this.setpieceZiggurat.visible = theme === 'STRANGLETHORN' || theme === 'ZIGGURAT';
    this.setpieceGlacier.visible = theme === 'FROSTPEAK' || theme === 'FROSTCROWN';
    this.setpieceVolcanic.visible = theme === 'ASHEN' || theme === 'MOLTEN' || theme === 'DRAGONSPINE';

    if (this.currentGroundMaps) {
      this.currentGroundMaps.map.dispose();
      this.currentGroundMaps.bumpMap.dispose();
    }
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.currentGroundMaps = createGroundTextures(theme, maxAniso);
    this.topSlabMat.map = this.currentGroundMaps.map;
    this.topSlabMat.bumpMap = this.currentGroundMaps.bumpMap;
    this.topSlabMat.needsUpdate = true;

    for (let i = 0; i < this.grassInstanced.count; i++) {
      _color.setHex(i % 2 === 0 ? pal.foliageB : pal.foliageA);
      this.grassInstanced.setColorAt(i, _color);
    }
    if (this.grassInstanced.instanceColor) this.grassInstanced.instanceColor.needsUpdate = true;
    this.interactiveGrass?.setThemeTint(pal.foliageA, pal.foliageB);
    this.cathedralRays?.setColor(pal.sunGlow);
  }

  private processSimEvents(events: SimEvent[], snapshot: SimSnapshot): void {
    const lang = renderBridge.lang;
    const unitMap = new Map<string, UnitState>();
    for (const u of snapshot.party) unitMap.set(u.id, u);
    for (const u of snapshot.enemies) unitMap.set(u.id, u);

    for (const ev of events) {
      if (ev.type === 'DAMAGE') {
        const srcRig = this.rigs.get(ev.sourceId);
        const tgtRig = this.rigs.get(ev.targetId);
        const srcUnit = unitMap.get(ev.sourceId);
        const tgtUnit = unitMap.get(ev.targetId);

        srcRig?.triggerAttackSwing();

        if (tgtRig && !ev.isDodge) {
          tgtRig.triggerHitFlash();
        }

        if (srcUnit && tgtUnit) {
          if (ev.school !== 'PHYSICAL' || srcUnit.attackRange > 4) {
            this.vfx.spawnProjectile(srcUnit.pos, tgtUnit.pos, ev.school, ev.skillId === 'pyroblast');
            // Gate 5 Stage 2+3 Lit Spell Projectile -> Dynamic Ground PointLight -> Scorched Impact Decal
            if (ev.school !== 'PHYSICAL' && (ev.isCrit || ev.isAoE || ev.skillId === 'pyroblast' || ev.skillId === 'fireball')) {
              this.cinematicVfx.launchLitSpellProjectile(
                { x: srcUnit.pos.x, y: 1.35, z: srcUnit.pos.z },
                tgtUnit.pos,
                ev.school,
                {
                  arcHeight: ev.skillId === 'pyroblast' ? 2.6 : 1.5,
                  duration: 0.3,
                  craterRadius: ev.isAoE ? 2.8 : 1.8,
                  scale: ev.isCrit ? 1.35 : 0.95,
                },
              );
            }
            if (ev.school === 'ARCANE' || ev.school === 'NATURE' || ev.isCrit) {
              this.vfx.spawnLightningArc(
                srcUnit.pos,
                tgtUnit.pos,
                ev.school === 'FIRE' ? 0xff9f43 : ev.school === 'HOLY' ? 0xffe066 : 0x7dd3fc,
              );
            }
          } else {
            // Dynamic Glowing Weapon Slash Arc Ribbon on melee hits & crits!
            const slashCol = ev.isCrit
              ? 0xffd75e
              : srcUnit.isPlayer
              ? 0xfff0c2
              : 0xff5a5a;
            this.vfx.spawnSlashArc(srcUnit.pos, tgtUnit.pos, slashCol, ev.isCrit);
          }
        }

        if (ev.isAoE && tgtUnit) {
          const ringColor = ev.school === 'FROST' ? 0x4cc9f0 : ev.school === 'FIRE' ? 0xff6b2b : 0xf4a261;
          this.vfx.spawnRing(tgtUnit.pos, ringColor, 4.4, 0.45);
        }

        if (tgtUnit && !ev.isDodge) {
          const burstColor =
            ev.school === 'FIRE'
              ? 0xff7b29
              : ev.school === 'FROST'
              ? 0x62e6ff
              : ev.school === 'SHADOW'
              ? 0xb56dff
              : ev.isCrit
              ? 0xffd100
              : 0xf4e3c1;
          this.vfx.spawnBurst(tgtUnit.pos, burstColor, ev.isCrit ? 16 : 6, ev.isCrit ? 3.4 : 2.1);
          if (ev.isCrit && srcUnit?.isPlayer) {
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.26);
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
          }
        }

        if (tgtRig && tgtUnit) {
          const yTop = tgtRig.heightOffset + 0.15;
          if (ev.isDodge) {
            this.fctLayer.spawnText(
              { x: tgtRig.root.position.x, y: yTop, z: tgtRig.root.position.z },
              t(lang, 'fctDodge'),
              '#cbd5e1',
              { sizePx: 13 },
            );
          } else if (ev.isParry) {
            this.fctLayer.spawnText(
              { x: tgtRig.root.position.x, y: yTop, z: tgtRig.root.position.z },
              t(lang, 'fctParry'),
              '#fde047',
              { sizePx: 14 },
            );
          } else {
            const color = ev.isCrit
              ? '#ffd100'
              : tgtUnit.isPlayer
              ? '#ff6b6b'
              : ev.school === 'FIRE'
              ? '#ff9f43'
              : ev.school === 'FROST'
              ? '#74d7ff'
              : ev.school === 'ARCANE'
              ? '#d8b4fe'
              : ev.school === 'NATURE'
              ? '#86efac'
              : ev.school === 'HOLY'
              ? '#ffe680'
              : '#ffffff';
            const label = ev.isBlock
              ? `${ev.amount} (${t(lang, 'fctBlock')})`
              : ev.isCrit
              ? `${ev.amount}!`
              : `${ev.amount}`;
            this.fctLayer.spawnText(
              { x: tgtRig.root.position.x, y: yTop, z: tgtRig.root.position.z },
              label,
              color,
              { isCrit: ev.isCrit },
            );
          }
        }
      } else if (ev.type === 'HEAL') {
        const srcUnit = unitMap.get(ev.sourceId);
        const tgtUnit = unitMap.get(ev.targetId);
        const tgtRig = this.rigs.get(ev.targetId);
        if (srcUnit && tgtUnit && ev.skillId !== 'renew') {
          this.vfx.spawnHealBeam(srcUnit.pos, tgtUnit.pos);
        }
        if (tgtRig && ev.amount > 0) {
          this.fctLayer.spawnText(
            { x: tgtRig.root.position.x, y: tgtRig.heightOffset + 0.2, z: tgtRig.root.position.z },
            `+${ev.amount}${ev.isCrit ? '!' : ''}`,
            '#4ade80',
            { isCrit: ev.isCrit, sizePx: ev.isCrit ? 20 : 14 },
          );
        }
      } else if (ev.type === 'INTERRUPT') {
        const tgtRig = this.rigs.get(ev.targetId);
        const tgtUnit = unitMap.get(ev.targetId);
        if (tgtUnit) {
          this.vfx.spawnRing(tgtUnit.pos, 0x38bdf8, 3.4, 0.5);
          this.vfx.spawnBurst(tgtUnit.pos, 0x38bdf8, 16, 3.6);
        }
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
        if (tgtRig) {
          this.fctLayer.spawnText(
            { x: tgtRig.root.position.x, y: tgtRig.heightOffset + 0.45, z: tgtRig.root.position.z },
            t(lang, 'fctInterrupted'),
            '#38bdf8',
            { isCrit: true, sizePx: 18, duration: 1.3 },
          );
        }
      } else if (ev.type === 'TAUNT') {
        const tgtRig = this.rigs.get(ev.targetId);
        const tgtUnit = unitMap.get(ev.targetId);
        if (tgtUnit) {
          this.vfx.spawnRing(tgtUnit.pos, 0xf97316, 2.2, 0.42);
        }
        if (tgtRig) {
          this.fctLayer.spawnText(
            { x: tgtRig.root.position.x, y: tgtRig.heightOffset + 0.35, z: tgtRig.root.position.z },
            t(lang, 'fctTaunted'),
            '#fb923c',
            { sizePx: 14, duration: 1.0 },
          );
        }
      } else if (ev.type === 'COMBO_TRIGGERED') {
        const tgtRig = this.rigs.get(ev.targetId);
        const pos = tgtRig ? { x: tgtRig.root.position.x, z: tgtRig.root.position.z } : { x: 0, z: 0 };
        const ringCol =
          ev.comboId === 'glacial_shatter' ? 0x62e6ff : ev.comboId === 'sanctified_conduit' ? 0xffd75e : 0xf97316;
        this.vfx.spawnRing(pos, ringCol, 3.8, 0.55);
        this.vfx.spawnBurst(pos, ringCol, 18, 3.6);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.28);
        this.fctLayer.spawnText(
          { x: pos.x, y: (tgtRig?.heightOffset ?? 1.8) + 0.65, z: pos.z },
          `✦ ${ev.label}`,
          ev.comboId === 'glacial_shatter' ? '#7dd3fc' : '#fde047',
          { isCrit: true, sizePx: 18, duration: 1.35 },
        );
      } else if (ev.type === 'RALLY_BANNER') {
        this.vfx.spawnRing({ x: ev.x, z: ev.z }, 0xffd100, 3.4, 0.65);
        this.vfx.spawnBurst({ x: ev.x, z: ev.z }, 0xffd100, 16, 2.8);
        this.fctLayer.spawnText(
          { x: ev.x, y: 2.8, z: ev.z },
          t(lang, 'fctRally'),
          '#ffd75e',
          { isCrit: true, sizePx: 18, duration: 1.2 },
        );
      } else if (ev.type === 'LEVEL_UP') {
        const rig = this.rigs.get(ev.unitId);
        if (rig) {
          this.vfx.spawnLevelUpPillar({ x: rig.root.position.x, z: rig.root.position.z });
          this.fctLayer.spawnText(
            { x: rig.root.position.x, y: rig.heightOffset + 0.65, z: rig.root.position.z },
            `${t(lang, 'fctLevelUp')} Lv.${ev.newLevel}`,
            '#ffd75e',
            { isCrit: true, sizePx: 20, duration: 1.6 },
          );
        }
      } else if (ev.type === 'PROC') {
        const rig = this.rigs.get(ev.unitId);
        if (rig) {
          this.fctLayer.spawnText(
            { x: rig.root.position.x, y: rig.heightOffset + 0.45, z: rig.root.position.z },
            ev.effectText,
            '#d8b4fe',
            { isCrit: true, sizePx: 15, duration: 1.2 },
          );
        }
      } else if (ev.type === 'LOOT_DROPPED' && !ev.autoSalvaged) {
        this.fctLayer.spawnText(
          { x: 0, y: 2.3, z: 0 },
          `[${localizeItemName(lang, ev.item)}]`,
          RARITY_COLORS[ev.item.rarity],
          { sizePx: ev.item.rarity === 'LEGENDARY' ? 18 : 14, isCrit: ev.item.rarity === 'LEGENDARY', duration: 1.65 },
        );
        if (ev.item.rarity === 'RARE' || ev.item.rarity === 'EPIC' || ev.item.rarity === 'LEGENDARY') {
          this.spawnLootSkyBeam(
            ev.item.rarity,
            2.2 + (Math.random() - 0.5) * 3.0,
            (Math.random() - 0.5) * 3.0,
          );
        }
      } else if (ev.type === 'RUNE_DROPPED') {
        const beamRarity: ItemRarity = ev.isHighRune ? 'LEGENDARY' : 'RARE';
        this.fctLayer.spawnText(
          { x: 1.6, y: 2.6, z: 0.4 },
          `✦ ${ev.runeId} RUNE`,
          ev.isHighRune ? '#ff8000' : '#f0d078',
          { isCrit: ev.isHighRune, sizePx: ev.isHighRune ? 18 : 15, duration: 1.7 },
        );
        this.spawnLootSkyBeam(beamRarity, 2.0 + (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4);
      } else if (ev.type === 'TACTICAL_DASH') {
        this.vfx.spawnDashTrail({ x: ev.fromX, z: ev.fromZ }, { x: ev.toX, z: ev.toZ });
        this.fctLayer.spawnText(
          { x: ev.toX, y: 2.4, z: ev.toZ },
          lang === 'zh' ? '⚡ 战术闪避!' : '⚡ HEROIC DASH!',
          '#7dd3fc',
          { isCrit: true, sizePx: 16, duration: 1.0 },
        );
      } else if (ev.type === 'WARBAND_ULTIMATE') {
        const col = ev.kind === 'HEROISM' ? 0xff5a1f : 0xffd75e;
        this.vfx.spawnRing({ x: -1.5, z: 0 }, col, 8.2, 0.85);
        this.vfx.spawnBurst({ x: -1.5, z: 0 }, col, 32, 4.5);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.048);
        this.fctLayer.spawnText(
          { x: -1.2, y: 3.1, z: 0 },
          ev.kind === 'HEROISM'
            ? lang === 'zh'
              ? '🔥 嗜血狂怒超载!'
              : '🔥 HEROISM OVERDRIVE!'
            : lang === 'zh'
            ? '🛡 圣盾战团壁垒!'
            : '🛡 AEGIS RALLY WALL!',
          ev.kind === 'HEROISM' ? '#ff8a4c' : '#ffd75e',
          { isCrit: true, sizePx: 22, duration: 1.6 },
        );
      } else if (ev.type === 'BATTLEFIELD_INTERACT') {
        const col =
          ev.kind === 'TREASURE_CHEST'
            ? 0xffd75e
            : ev.kind === 'SHRINE_FRENZY'
            ? 0xff5a1f
            : ev.kind === 'SHRINE_AEGIS'
            ? 0x38bdf8
            : 0x4ade80;
        this.vfx.spawnTreasureBurst({ x: ev.x, z: ev.z }, col);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.3);
        this.fctLayer.spawnText(
          { x: ev.x, y: 2.8, z: ev.z },
          ev.kind === 'TREASURE_CHEST'
            ? lang === 'zh'
              ? '✦ 宝箱开启!'
              : '✦ TREASURE CLAIMED!'
            : lang === 'zh'
            ? '✦ 圣坛祝福激活!'
            : '✦ SHRINE ACTIVATED!',
          '#ffd75e',
          { isCrit: true, sizePx: 19, duration: 1.5 },
        );
      } else if (ev.type === 'HAZARD_DETONATE') {
        const col =
          ev.school === 'SHADOW' ? 0xa855f7 : ev.school === 'FROST' ? 0x38bdf8 : 0xff4500;
        this.vfx.spawnRing({ x: ev.x, z: ev.z }, col, ev.radius * 1.45, 0.55);
        this.vfx.spawnBurst({ x: ev.x, z: ev.z }, col, 22, 3.8);
        this.cinematicVfx.spawnImpactShockwaveAndCrater(ev.x, ev.z, ev.school, ev.radius, true);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.32);
        if (ev.dodgedByMc) {
          this.fctLayer.spawnText(
            { x: ev.x, y: 2.5, z: ev.z },
            lang === 'zh' ? '★ 完美闪避 +20% 充能!' : '★ PERFECT DODGE +20%!',
            '#7dd3fc',
            { isCrit: true, sizePx: 19, duration: 1.4 },
          );
        }
      } else if (ev.type === 'ELITE_AMBUSH') {
        this.vfx.spawnRing({ x: 4.5, z: 0 }, 0xff3b30, 6.2, 0.7);
        this.vfx.spawnBurst({ x: 4.5, z: 0 }, 0xffd75e, 26, 4.0);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.38);
      } else if (ev.type === 'WAR_RIG_CANNON_IMPACT') {
        const rigPos = snapshot.warRig?.pos ?? { x: -2, z: 0 };
        this.cinematicVfx.launchLitSpellProjectile(
          { x: rigPos.x, y: 2.1, z: rigPos.z },
          { x: ev.x, z: ev.z },
          'FIRE',
          { arcHeight: 3.4, duration: 0.28, craterRadius: ev.radius, scale: 1.65 },
        );
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.42);
      } else if (ev.type === 'WAR_RIG_STEAM_VENT') {
        this.cinematicVfx.spawnImpactShockwaveAndCrater(ev.x, ev.z, 'FIRE', 4.2, false);
        this.vfx.spawnBurst({ x: ev.x, z: ev.z }, 0xe2e8f0, 24, 4.2);
      } else if (ev.type === 'CAVALRY_CHARGE') {
        this.cinematicVfx.spawnImpactShockwaveAndCrater(ev.toX, ev.toZ, 'HOLY', 3.4, true);
        this.vfx.spawnBurst({ x: ev.toX, z: ev.toZ }, 0xffd75e, 24, 4.0);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.36);
      } else if (ev.type === 'PET_BEAST_SOUL') {
        this.cinematicVfx.spawnImpactShockwaveAndCrater(ev.x, ev.z, 'NATURE', 3.6, true);
        this.vfx.spawnBurst({ x: ev.x, z: ev.z }, 0x67e8f9, 22, 3.8);
      } else if (ev.type === 'SIEGE_GATE_BREACHED') {
        this.cinematicVfx.spawnImpactShockwaveAndCrater(9.5, 0, 'FIRE', 4.8, true);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.65);
      } else if (ev.type === 'FELLOW_ASSIST') {
        const fr = this.fellowRigs.get(ev.fellowId);
        const tgtUnit = unitMap.get(ev.targetId);
        if (fr) {
          fr.rig.triggerAttackSwing();
        }
        if (fr && tgtUnit) {
          const srcPos = { x: fr.rig.root.position.x, z: fr.rig.root.position.z };
          if (ev.kind === 'HEAL_ALLY') {
            this.vfx.spawnHealBeam(srcPos, tgtUnit.pos);
          } else {
            this.vfx.spawnProjectile(srcPos, tgtUnit.pos, ev.school, false);
          }
        }
      }
    }
  }

  private spawnLootSkyBeam(rarity: ItemRarity, x: number, z: number): void {
    // Cap active sky-beams to keep draw calls low
    if (this.activeLootBeams.length >= 6) {
      const oldest = this.activeLootBeams.shift();
      if (oldest) {
        this.scene.remove(oldest.mesh);
        oldest.mat.dispose();
      }
    }
    const mat = createLootPillarMaterial(rarity);
    const mesh = new THREE.Mesh(this.lootBeamGeo, mat);
    mesh.position.set(x, 1.9, z);
    mesh.renderOrder = 8;
    this.scene.add(mesh);
    this.activeLootBeams.push({
      mesh,
      mat,
      age: 0,
      maxAge: rarity === 'LEGENDARY' ? 6.5 : 4.2,
    });
  }

  private syncRigsFromSnapshot(snapshot: SimSnapshot, dt: number): void {
    const targetTheme: RealmTheme =
      snapshot.mode === 'DUNGEON'
        ? DUNGEONS[snapshot.dungeonId]?.theme ?? 'IRONDEEP'
        : getZone(snapshot.zoneId).theme;
    this.applyTheme(targetTheme);

    const allUnits = [...snapshot.party, ...snapshot.enemies];
    const presentIds = new Set<string>();

    const targetedPlayers = new Set<string>();
    for (const enemy of snapshot.enemies) {
      if (enemy.hp > 0 && enemy.currentTargetId) {
        targetedPlayers.add(enemy.currentTargetId);
      }
    }

    let castingBossInfo: { pos: { x: number; z: number }; progress: number; interruptible: boolean } | null = null;
    this.lastKnownPositions.clear();

    const posDamp = 1 - Math.exp(-12 * dt);

    for (const unit of allUnits) {
      presentIds.add(unit.id);
      let rig = this.rigs.get(unit.id);
      if (!rig) {
        rig = proceduralRigAdapter.createRig(unit, this.shadowTex);
        if (unit.isPlayer && unit.classId) {
          // Gate 5 Overhaul 4: Layered 3D Warcraft Pauldrons + Real-Time Verlet Physics Cloth Cape
          const { cape } = attachHeroPauldronsAndVerletCape(rig.bodyGroup, unit.classId);
          this.heroVerletCapes.set(unit.id, cape);
        }
        this.rigs.set(unit.id, rig);
        this.scene.add(rig.root);
      }

      const prevX = rig.root.position.x;
      const prevZ = rig.root.position.z;
      rig.root.position.x = THREE.MathUtils.lerp(prevX, unit.pos.x, posDamp);
      rig.root.position.z = THREE.MathUtils.lerp(prevZ, unit.pos.z, posDamp);

      const moveDist = Math.hypot(rig.root.position.x - prevX, rig.root.position.z - prevZ);
      rig.walkPhase += moveDist * 7.2 + dt * 2.4;

      const targetRot = unit.facing;
      let diff = targetRot - rig.bodyGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rig.bodyGroup.rotation.y += diff * Math.min(1, dt * 14);

      if (unit.isPlayer) {
        const mh = unit.equipment.MainHand;
        rig.updateWeaponVisual(mh?.rarity, mh?.id, mh?.enchantId);
        rig.selectRing.visible =
          renderBridge.screen === 'playing' && unit.id === renderBridge.selectedHeroId && unit.hp > 0;
      }

      if (unit.hp <= 0) {
        rig.isDeadVisual = true;
        rig.deathTimer = Math.min(1, rig.deathTimer + dt * 2.4);
        rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(0, -Math.PI / 2, rig.deathTimer);
        rig.bodyGroup.position.y = THREE.MathUtils.lerp(0, -0.18, rig.deathTimer);
        rig.aggroRingMat.opacity = 0;
      } else {
        if (rig.isDeadVisual) {
          rig.isDeadVisual = false;
          rig.deathTimer = 0;
          rig.bodyGroup.rotation.x = 0;
        }
        const isMoving = moveDist > 0.008;
        const bob = Math.abs(Math.sin(rig.walkPhase)) * Math.min(0.14, moveDist * 1.4 + 0.03);
        rig.bodyGroup.position.y = bob;

        // Articulated limb gait & cape wind flutter!
        const stride = isMoving ? Math.sin(rig.walkPhase * 1.5) * 0.52 : 0;
        if (rig.leftLegPivot && rig.rightLegPivot) {
          rig.leftLegPivot.rotation.x = THREE.MathUtils.lerp(rig.leftLegPivot.rotation.x, stride, dt * 14);
          rig.rightLegPivot.rotation.x = THREE.MathUtils.lerp(rig.rightLegPivot.rotation.x, -stride, dt * 14);
        }
        if (rig.capePivot) {
          const flutter = 0.1 + Math.sin(this.elapsedSec * 3.4 + rig.root.position.x) * 0.08 + (isMoving ? 0.24 : 0);
          rig.capePivot.rotation.x = flutter;
        }
        const verletCape = this.heroVerletCapes.get(unit.id);
        if (verletCape) {
          verletCape.update(
            dt,
            this.elapsedSec,
            rig.root.position.x,
            rig.root.position.z,
            rig.bodyGroup.rotation.y,
          );
        }
        // Raise MC onto Royal Mount when [Z] Mounted and not inside War-Rig
        if (unit.isPlayer && unit.isMainCharacter && snapshot.mountsAndPets?.stables.mounted && !snapshot.warRig?.deployed) {
          rig.bodyGroup.position.y += 1.05;
        }
        if (rig.wingLeftPivot && rig.wingRightPivot) {
          const flap = Math.sin(this.elapsedSec * 4.5) * 0.34;
          rig.wingLeftPivot.rotation.z = flap;
          rig.wingRightPivot.rotation.z = -flap;
        }

        // Attack swing animation (articulated arm swing for heroes, socket swing for bosses)
        if (rig.attackSwingTimer > 0) {
          rig.attackSwingTimer = Math.max(0, rig.attackSwingTimer - dt);
          const swingT = Math.sin((rig.attackSwingTimer / 0.24) * Math.PI);
          if (rig.rightArmPivot) {
            rig.rightArmPivot.rotation.x = -swingT * 1.35;
          } else {
            rig.weaponSocket.rotation.x = -swingT * 1.15;
          }
          rig.bodyGroup.scale.y = 1 + swingT * 0.06;
        } else {
          if (rig.rightArmPivot) {
            const idleArm = unit.castState ? -0.85 : -stride * 0.4;
            rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.x, idleArm, dt * 12);
          } else {
            rig.weaponSocket.rotation.x = THREE.MathUtils.lerp(rig.weaponSocket.rotation.x, 0, dt * 12);
          }
          if (rig.leftArmPivot) {
            const idleLeft = unit.castState ? -0.65 : stride * 0.4;
            rig.leftArmPivot.rotation.x = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.x, idleLeft, dt * 12);
          }
          rig.bodyGroup.scale.y = THREE.MathUtils.lerp(rig.bodyGroup.scale.y, 1, dt * 12);
        }

        // Hit flash decay
        if (rig.hitFlashTimer > 0) {
          rig.hitFlashTimer = Math.max(0, rig.hitFlashTimer - dt);
          for (const fm of rig.flashMaterials) {
            fm.mat.emissive.setHex(0xffffff);
            fm.mat.emissiveIntensity = 0.72;
          }
        } else {
          for (const fm of rig.flashMaterials) {
            fm.mat.emissive.copy(fm.baseEmissive);
            fm.mat.emissiveIntensity = fm.baseEmissive.getHex() === 0 ? 0 : 0.42;
          }
        }

        // Aggro indicator ring
        if (unit.isPlayer && targetedPlayers.has(unit.id)) {
          const isOverThreat = unit.role !== 'TANK';
          rig.aggroRingMat.color.setHex(isOverThreat ? 0xff8c00 : 0xe63946);
          const pulse = 0.55 + Math.sin(this.elapsedSec * (isOverThreat ? 14 : 6)) * 0.3;
          rig.aggroRingMat.opacity = isOverThreat ? Math.min(0.95, pulse + 0.2) : pulse * 0.72;
          const ringScale = 1 + Math.sin(this.elapsedSec * (isOverThreat ? 14 : 6)) * 0.07;
          rig.aggroRing.scale.setScalar(ringScale);
        } else {
          rig.aggroRingMat.opacity = 0;
        }

        if (unit.isBoss && unit.castState && unit.castState.isAoE) {
          castingBossInfo = {
            pos: { x: rig.root.position.x, z: rig.root.position.z },
            progress:
              (unit.castState.totalTicks - unit.castState.remainingTicks) /
              Math.max(1, unit.castState.totalTicks),
            interruptible: unit.castState.interruptible,
          };
        }
      }

      // Hide all 5 party rigs & floating nameplates while boarded inside the Dwarven Steam War-Rig!
      const isBoardedHero = Boolean(unit.isPlayer && snapshot.warRig?.deployed);
      if (unit.isPlayer) {
        rig.root.visible = !isBoardedHero;
      }

      if (isBoardedHero) {
        this.lastKnownPositions.delete(unit.id);
      } else {
        this.lastKnownPositions.set(unit.id, {
          x: rig.root.position.x,
          y: rig.heightOffset,
          z: rig.root.position.z,
          unit,
        });
      }
    }

    this.vfx.updateBossTelegraph(castingBossInfo, this.elapsedSec);

    // Sync Rotating Runic Ground Cast Sigils under casting heroes & bosses
    const activeCasters: Array<{ x: number; z: number; colorHex: number; scale: number }> = [];
    for (const unit of allUnits) {
      if (unit.isPlayer && snapshot.warRig?.deployed) continue;
      if (unit.hp > 0 && unit.castState) {
        const rig = this.rigs.get(unit.id);
        if (rig) {
          activeCasters.push({
            x: rig.root.position.x,
            z: rig.root.position.z,
            colorHex: unit.isPlayer
              ? unit.role === 'HEALER'
                ? 0x4ade80
                : 0x7dd3fc
              : 0xff4500,
            scale: unit.isBoss ? 1.55 : 0.95,
          });
        }
      }
    }
    this.vfx.updateCastSigils(activeCasters, this.elapsedSec);

    // Sync Tactical Ground Hazards, Aegis Dome, Heroism Aura, and Clickable Battlefield Objects
    if (snapshot.tactical) {
      this.vfx.updateGroundHazards(snapshot.tactical.hazards, this.elapsedSec);
      const livingParty = snapshot.party.filter((p) => p.hp > 0);
      const centerX =
        livingParty.reduce((acc, p) => acc + (this.rigs.get(p.id)?.root.position.x ?? p.pos.x), 0) /
        Math.max(1, livingParty.length);
      const centerZ =
        livingParty.reduce((acc, p) => acc + (this.rigs.get(p.id)?.root.position.z ?? p.pos.z), 0) /
        Math.max(1, livingParty.length);
      this.vfx.updateWarbandAuras(
        snapshot.tactical.aegisWallTicks > 0,
        snapshot.tactical.heroismTicks > 0,
        { x: centerX, z: centerZ },
        this.elapsedSec,
      );
      this.syncBattlefieldObjects(snapshot.tactical.objects);
    }

    // Sync 3D Hard Target Ring under hard-targeted enemy
    const htId = snapshot.manualControl?.hardTargetId;
    const htRig = htId ? this.rigs.get(htId) : undefined;
    if (htRig && !htRig.isDeadVisual && renderBridge.screen === 'playing') {
      this.hardTargetRing.visible = true;
      this.hardTargetRing.position.set(htRig.root.position.x, 0.04, htRig.root.position.z);
      const pulse = 1 + Math.sin(this.elapsedSec * 7) * 0.09;
      this.hardTargetRing.scale.setScalar(pulse);
      this.hardTargetRing.rotation.z = this.elapsedSec * 1.4;
    } else {
      this.hardTargetRing.visible = false;
    }

    // Sync 3D Command Rally Banner
    const banner = snapshot.manualControl?.rallyBanner;
    if (banner && banner.remainingTicks > 0) {
      this.rallyBanner.group.visible = true;
      this.rallyBanner.group.position.set(banner.x, 0, banner.z);
      this.rallyBanner.cloth.rotation.x = 0.08 + Math.sin(this.elapsedSec * 5.2) * 0.14;
      this.rallyBanner.ring.scale.setScalar(0.95 + Math.sin(this.elapsedSec * 6) * 0.06);
    } else {
      this.rallyBanner.group.visible = false;
    }

    // Sync Right-Click ground move ripple
    if (renderBridge.moveRipple && renderBridge.moveRipple.timeMs !== this.lastMoveRippleMs) {
      this.lastMoveRippleMs = renderBridge.moveRipple.timeMs;
      this.vfx.spawnMoveRipple(renderBridge.moveRipple);
    }

    // Update Quest Giver '!' vs '?' depending on whether current story quest is ready to turn in
    const nextQuest = CAMPAIGN_QUESTS.find((q) => !snapshot.completedQuestIds.includes(q.id));
    let questReady = false;
    if (nextQuest) {
      if (nextQuest.kind === 'KILL_IN_ZONE' && nextQuest.targetZoneId) {
        questReady = (snapshot.killsInZone[nextQuest.targetZoneId] ?? 0) >= nextQuest.requiredCount;
      } else if (nextQuest.kind === 'CLEAR_DUNGEON' && nextQuest.targetDungeonId) {
        questReady = (snapshot.dungeonClearsById[nextQuest.targetDungeonId] ?? 0) >= nextQuest.requiredCount;
      } else if (nextQuest.kind === 'REACH_LEVEL') {
        questReady = Math.max(1, ...snapshot.party.map((h) => h.level)) >= nextQuest.requiredCount;
      } else if (nextQuest.kind === 'EQUIP_UPGRADE') {
        questReady = (snapshot.craftCount ?? 0) >= nextQuest.requiredCount;
      }
    }
    this.questGiver.root.visible = snapshot.mode === 'FIELD';
    this.questGiver.exclamationStem.visible = !questReady;
    this.questGiver.questionLoop.visible = questReady;

    // Sync Gate 5 3D War-Rig, Royal Mount, 3-Stage Guardian Pet, Siege Gate & Interactive Grass Tramplers
    this.tramplersBuffer.length = 0;
    if (snapshot.warRig && snapshot.warRigSpecs) {
      const targetEnemy =
        snapshot.enemies.find((e) => e.id === snapshot.manualControl?.hardTargetId && e.hp > 0) ??
        snapshot.enemies.find((e) => e.hp > 0);
      this.warRig3D.sync(
        snapshot.warRig,
        snapshot.warRigSpecs,
        dt,
        this.elapsedSec,
        targetEnemy?.pos ?? null,
      );
      if (snapshot.warRig.deployed) {
        this.tramplersBuffer.push({
          x: this.warRig3D.root.position.x,
          z: this.warRig3D.root.position.z,
          radius: 2.85,
          strength: 1.25,
        });
      }
    }
    if (snapshot.mountsAndPets) {
      const mc = snapshot.party.find((p) => p.isMainCharacter) ?? snapshot.party[0];
      const mcRig = mc ? this.rigs.get(mc.id) : undefined;
      if (mc && mcRig) {
        this.mount3D.sync(
          snapshot.mountsAndPets.stables,
          { x: mcRig.root.position.x, z: mcRig.root.position.z },
          mcRig.bodyGroup.rotation.y,
          dt,
          this.elapsedSec,
        );
        if (snapshot.warRig?.deployed) {
          this.mount3D.root.visible = false;
        }
      }
      this.pet3D.sync(snapshot.mountsAndPets.pet, dt, this.elapsedSec);
      this.tramplersBuffer.push({
        x: this.pet3D.root.position.x,
        z: this.pet3D.root.position.z,
        radius: 0.9,
        strength: 0.75,
      });
    }
    this.siegeGate3D.sync(snapshot.endgame?.activeSiege ?? null, dt);

    // Sync Simulated MMO Fellow Players in 3D (real SOTA hero rigs + capes + mounts!)
    this.fellowPositions.clear();
    const aliveFellowIds = new Set<string>();
    const fellows = snapshot.fellowRealm?.players ?? [];
    for (const fp of fellows) {
      aliveFellowIds.add(fp.id);
      let entry = this.fellowRigs.get(fp.id);
      if (!entry) {
        const pseudoUnit: UnitState = {
          id: fp.id,
          name: fp.name,
          isPlayer: true,
          classId: fp.classId,
          role: fp.classId === 'CLERIC' ? 'HEALER' : fp.classId === 'VANGUARD' || fp.classId === 'DAWNBRINGER' ? 'TANK' : 'DPS',
          level: fp.level,
          xp: 0,
          xpToNext: 100,
          hp: 100,
          maxHp: 100,
          resource: 100,
          maxResource: 100,
          resourceType: 'MANA',
          baseStats: { stamina: 10, strength: 10, agility: 10, intellect: 10, spirit: 10, armor: 10 },
          computedStats: { stamina: 10, strength: 10, agility: 10, intellect: 10, spirit: 10, armor: 10 },
          weaponDamage: 10,
          attackRange: 2.2,
          moveSpeed: 0.5,
          pos: { ...fp.pos },
          facing: fp.facing,
          gcdRemainingTicks: 0,
          autoAttackTimerTicks: 0,
          autoAttackIntervalTicks: 24,
          ticksSinceManaSpend: 0,
          cooldowns: {},
          buffs: [],
          castState: null,
          currentTargetId: null,
          threatTable: {},
          tauntedByUnitId: null,
          tauntRemainingTicks: 0,
          gambits: [],
          equipment: {},
          talents: {},
          talentPointsAvailable: 0,
        };
        const rig = proceduralRigAdapter.createRig(pseudoUnit, this.shadowTex);
        rig.root.position.set(fp.pos.x, 0, fp.pos.z);
        rig.selectRing.visible = false;
        const { cape } = attachHeroPauldronsAndVerletCape(rig.bodyGroup, fp.classId);
        const mount = new Mount3DVisual();
        mount.root.visible = false;
        this.scene.add(rig.root);
        this.scene.add(mount.root);
        entry = { rig, cape, mount };
        this.fellowRigs.set(fp.id, entry);
      }

      const prevX = entry.rig.root.position.x;
      const prevZ = entry.rig.root.position.z;
      entry.rig.root.position.x = THREE.MathUtils.lerp(prevX, fp.pos.x, posDamp);
      entry.rig.root.position.z = THREE.MathUtils.lerp(prevZ, fp.pos.z, posDamp);
      const mDist = Math.hypot(entry.rig.root.position.x - prevX, entry.rig.root.position.z - prevZ);
      entry.rig.walkPhase += mDist * 7.0 + dt * 2.2;

      let fDiff = fp.facing - entry.rig.bodyGroup.rotation.y;
      while (fDiff > Math.PI) fDiff -= Math.PI * 2;
      while (fDiff < -Math.PI) fDiff += Math.PI * 2;
      entry.rig.bodyGroup.rotation.y += fDiff * Math.min(1, dt * 12);

      const isMoving = mDist > 0.008;
      const bob = Math.abs(Math.sin(entry.rig.walkPhase)) * Math.min(0.11, mDist * 1.2 + 0.02);
      entry.rig.bodyGroup.position.y = bob + (fp.mounted ? 0.96 : 0);
      const stride = isMoving ? Math.sin(entry.rig.walkPhase * 1.45) * 0.46 : 0;
      if (entry.rig.leftLegPivot && entry.rig.rightLegPivot) {
        entry.rig.leftLegPivot.rotation.x = fp.mounted ? -0.42 : THREE.MathUtils.lerp(entry.rig.leftLegPivot.rotation.x, stride, dt * 12);
        entry.rig.rightLegPivot.rotation.x = fp.mounted ? -0.42 : THREE.MathUtils.lerp(entry.rig.rightLegPivot.rotation.x, -stride, dt * 12);
      }
      if (fp.attackSwingTicks > 0 && entry.rig.attackSwingTimer <= 0) {
        entry.rig.triggerAttackSwing();
      }
      if (entry.rig.attackSwingTimer > 0) {
        entry.rig.attackSwingTimer = Math.max(0, entry.rig.attackSwingTimer - dt);
        const swingT = Math.sin((entry.rig.attackSwingTimer / 0.24) * Math.PI);
        if (entry.rig.rightArmPivot) entry.rig.rightArmPivot.rotation.x = -swingT * 1.25;
      } else if (entry.rig.rightArmPivot) {
        entry.rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(entry.rig.rightArmPivot.rotation.x, -stride * 0.35, dt * 10);
      }
      entry.cape.update(
        dt,
        this.elapsedSec,
        entry.rig.root.position.x,
        entry.rig.root.position.z,
        entry.rig.bodyGroup.rotation.y,
      );
      entry.mount.sync(
        {
          mounted: fp.mounted,
          activeMountId: fp.classId === 'DAWNBRINGER' ? 'royal_armored_destrier' : 'irondeep_ram',
          unlockedMountIds: ['royal_armored_destrier', 'irondeep_ram'],
          barding: { SADDLE: 1, BARDING_ARMOR: 1, HORSESHOES: 1 },
          chargeCooldownTicks: 0,
          chargeActiveTicks: 0,
          totalCavalryCharges: 0,
        },
        { x: entry.rig.root.position.x, z: entry.rig.root.position.z },
        entry.rig.bodyGroup.rotation.y,
        dt,
        this.elapsedSec,
      );

      this.fellowPositions.set(fp.id, {
        x: entry.rig.root.position.x,
        y: entry.rig.heightOffset + (fp.mounted ? 0.95 : 0.1),
        z: entry.rig.root.position.z,
        fellow: fp,
      });
      this.tramplersBuffer.push({
        x: entry.rig.root.position.x,
        z: entry.rig.root.position.z,
        radius: 0.9,
        strength: 0.65,
      });
    }
    for (const [id, entry] of this.fellowRigs.entries()) {
      if (!aliveFellowIds.has(id)) {
        this.scene.remove(entry.rig.root);
        this.scene.remove(entry.mount.root);
        entry.rig.dispose();
        entry.cape.dispose();
        entry.mount.dispose();
        this.fellowRigs.delete(id);
      }
    }

    if (!snapshot.warRig?.deployed) {
      for (const h of snapshot.party) {
        if (h.hp <= 0) continue;
        const r = this.rigs.get(h.id);
        if (r && this.tramplersBuffer.length < 8) {
          this.tramplersBuffer.push({
            x: r.root.position.x,
            z: r.root.position.z,
            radius: h.isMainCharacter && snapshot.mountsAndPets?.stables.mounted ? 1.85 : 1.15,
            strength: h.isMainCharacter && snapshot.mountsAndPets?.stables.mounted ? 1.1 : 0.85,
          });
        }
      }
    }
    this.interactiveGrass.update(this.elapsedSec, this.tramplersBuffer);

    for (const [id, rig] of this.rigs.entries()) {
      if (!presentIds.has(id)) {
        this.scene.remove(rig.root);
        rig.dispose();
        this.rigs.delete(id);
        const cape = this.heroVerletCapes.get(id);
        if (cape) {
          cape.dispose();
          this.heroVerletCapes.delete(id);
        }
      }
    }
  }

  private updateCamera(dt: number): void {
    const damp = 1 - Math.exp(-8 * dt);
    this.frustumSize = THREE.MathUtils.lerp(this.frustumSize, this.targetFrustumSize, damp);

    const aspect = this.width / Math.max(1, this.height);
    this.camera.left = (-this.frustumSize * aspect) / 2;
    this.camera.right = (this.frustumSize * aspect) / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();

    if (renderBridge.screen === 'title') {
      // Atmospheric Live World Camera gently orbiting with the 5 heroes framed in the right 2/3
      this.titleOrbitAngle += dt * 0.1;
      const radius = 26.5;
      _targetCamPos.set(Math.cos(this.titleOrbitAngle) * radius, 18.6, Math.sin(this.titleOrbitAngle) * radius);
      _targetLookAt.set(-2.4, 0.7, 0.2);
      const tDamp = 1 - Math.exp(-3.5 * dt);
      this.currentCamPos.lerp(_targetCamPos, tDamp);
      this.currentLookAt.lerp(_targetLookAt, tDamp);
    } else {
      _targetCamPos.set(20, 20, 20);
      _targetLookAt.set(0, 0.6, 0);
      const pDamp = 1 - Math.exp(-5.5 * dt);
      this.currentCamPos.lerp(_targetCamPos, pDamp);
      this.currentLookAt.lerp(_targetLookAt, pDamp);
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraTrauma > 0.001) {
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
      const mag = this.cameraTrauma * this.cameraTrauma * 0.55;
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
    }

    this.camera.position.set(
      this.currentCamPos.x + shakeX,
      this.currentCamPos.y + shakeY,
      this.currentCamPos.z,
    );
    this.camera.lookAt(this.currentLookAt);
  }

  private updateAmbientProps(): void {
    // Floating fireflies / snowflakes / embers
    for (let i = 0; i < this.moteOffsets.length; i++) {
      const m = this.moteOffsets[i];
      const y = m.y + Math.sin(this.elapsedSec * m.speed + m.phase) * 0.48;
      const x = m.x + Math.cos(this.elapsedSec * m.speed * 0.6 + m.phase) * 0.38;
      _dummy.position.set(x, y, m.z);
      _dummy.rotation.set(this.elapsedSec, this.elapsedSec * 0.7, 0);
      _dummy.scale.setScalar(0.8 + Math.sin(this.elapsedSec * 2 + m.phase) * 0.25);
      _dummy.updateMatrix();
      this.motesInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.motesInstanced.instanceMatrix.needsUpdate = true;

    // Rotating waypoint crystal
    if (this.spireCrystal) {
      this.spireCrystal.rotation.y = this.elapsedSec * 0.85;
      this.spireCrystal.position.y = 5.0 + Math.sin(this.elapsedSec * 1.8) * 0.14;
    }

    // Swaying faction war banners
    for (let i = 0; i < this.bannerCloths.length; i++) {
      this.bannerCloths[i].rotation.x = 0.06 + Math.sin(this.elapsedSec * 2.6 + i * 1.4) * 0.09;
    }

    // Flickering hero campfire flames & warm light
    for (let i = 0; i < this.campfireFlames.length; i++) {
      const f = this.campfireFlames[i];
      const sc = 0.88 + Math.sin(this.elapsedSec * 11 + i * 2.1) * 0.18;
      f.scale.set(1, sc, 1);
    }
    this.campLight.intensity = 1.0 + Math.sin(this.elapsedSec * 13) * 0.16;

    // Gently bobbing horizon satellite islets
    for (const is of this.floatingIslets) {
      is.group.position.y = is.baseY + Math.sin(this.elapsedSec * 0.55 + is.phase) * 0.35;
    }

    // Hovering rotating Golden Quest Giver '!' / '?' Marker
    if (this.questGiver?.root.visible) {
      this.questGiver.markerGroup.rotation.y = this.elapsedSec * 1.9;
      this.questGiver.markerGroup.position.y = 2.45 + Math.sin(this.elapsedSec * 3.1) * 0.16;
    }

    // Animate Sky Dome clouds & Shimmering Water Brook
    if (this.skyMat) this.skyMat.uniforms.uTime.value = this.elapsedSec;
    if (this.waterMat) this.waterMat.uniforms.uTime.value = this.elapsedSec;

    // Gentle tree breeze sway
    for (const tr of this.swayingTrees) {
      tr.group.rotation.z = Math.sin(this.elapsedSec * 1.15 + tr.phase) * 0.025;
      tr.group.rotation.x = Math.cos(this.elapsedSec * 0.9 + tr.phase) * 0.018;
    }

    // Rising tavern chimney smoke puffs
    for (const sm of this.chimneySmokes) {
      const cycle = ((this.elapsedSec * 0.45 + sm.phase) % 2.4) / 2.4;
      sm.mesh.position.y = sm.baseY + cycle * 2.2;
      sm.mesh.position.x = -1.15 + Math.sin(cycle * 4 + sm.phase) * 0.25;
      sm.mesh.scale.setScalar(0.65 + cycle * 1.15);
    }

    // Subtle volumetric sunbeam shimmer
    if (this.sunbeamMat) {
      this.sunbeamMat.uniforms.uTime.value = this.elapsedSec;
      this.sunbeamMat.uniforms.uOpacity.value = 0.02;
    }
  }

  private syncBattlefieldObjects(objects: BattlefieldObject[]): void {
    const aliveIds = new Set<string>();
    for (const obj of objects) {
      aliveIds.add(obj.id);
      let entry = this.worldObjectMeshes.get(obj.id);
      if (!entry) {
        const g = new THREE.Group();
        g.position.set(obj.x, 0, obj.z);
        g.userData.battlefieldObjectId = obj.id;

        const accentHex =
          obj.kind === 'TREASURE_CHEST'
            ? 0xffd75e
            : obj.kind === 'SHRINE_FRENZY'
            ? 0xff5a1f
            : obj.kind === 'SHRINE_AEGIS'
            ? 0x38bdf8
            : 0x4ade80;

        // Grounded runic ring (crisp without blinding additive flare)
        const ring = new THREE.Mesh(
          new THREE.PlaneGeometry(2.0, 2.0),
          new THREE.MeshBasicMaterial({
            map: this.worldSigilTex,
            color: accentHex,
            transparent: true,
            opacity: 0.52,
            blending: THREE.NormalBlending,
            depthWrite: false,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.05;
        g.add(ring);

        // Restrained slender vertical marker (never washes out surrounding characters)
        const beacon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.24, 3.6, 12, 1, true),
          new THREE.MeshBasicMaterial({
            color: accentHex,
            transparent: true,
            opacity: 0.11,
            blending: THREE.NormalBlending,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        beacon.position.y = 1.8;
        g.add(beacon);

        let core: THREE.Object3D;
        if (obj.kind === 'TREASURE_CHEST') {
          const chest = new THREE.Group();
          const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3e1b, roughness: 0.72, metalness: 0.12 });
          const goldMat = new THREE.MeshStandardMaterial({
            color: 0xffd154,
            emissive: 0x996515,
            emissiveIntensity: 0.45,
            roughness: 0.24,
            metalness: 0.88,
          });
          const body = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.56, 0.72), woodMat);
          body.position.y = 0.3;
          body.castShadow = true;
          chest.add(body);
          const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.06, 8, 1, false, 0, Math.PI), woodMat);
          lid.rotation.z = Math.PI / 2;
          lid.position.y = 0.58;
          chest.add(lid);
          // Gold bands + glowing lock
          for (const bx of [-0.36, 0, 0.36]) {
            const band = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.64, 0.76), goldMat);
            band.position.set(bx, 0.34, 0);
            chest.add(band);
          }
          const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), goldMat);
          clasp.position.set(0, 0.55, 0.39);
          chest.add(clasp);
          g.add(chest);
          core = chest;
        } else {
          const shrine = new THREE.Group();
          const pedMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72, metalness: 0.22 });
          const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 0.9, 6), pedMat);
          ped.position.y = 0.45;
          ped.castShadow = true;
          shrine.add(ped);
          const gemMat = new THREE.MeshStandardMaterial({
            color: accentHex,
            emissive: accentHex,
            emissiveIntensity: 1.1,
            roughness: 0.14,
            metalness: 0.35,
          });
          const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), gemMat);
          gem.position.y = 1.45;
          shrine.add(gem);
          g.add(shrine);
          core = gem;
        }

        this.scene.add(g);
        entry = { group: g, core, ring, kind: obj.kind };
        this.worldObjectMeshes.set(obj.id, entry);
      }

      entry.ring.rotation.z = this.elapsedSec * 1.4;
      if (entry.kind === 'TREASURE_CHEST') {
        entry.core.position.y = Math.abs(Math.sin(this.elapsedSec * 3.2)) * 0.14;
        entry.core.rotation.y = Math.sin(this.elapsedSec * 1.8) * 0.22;
      } else {
        entry.core.position.y = 1.45 + Math.sin(this.elapsedSec * 3.4) * 0.18;
        entry.core.rotation.y = this.elapsedSec * 2.2;
      }
    }

    for (const [id, entry] of this.worldObjectMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(entry.group);
        entry.group.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.geometry.dispose();
            if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
            else o.material.dispose();
          }
        });
        this.worldObjectMeshes.delete(id);
      }
    }
  }

  private updateLootBeams(dt: number): void {
    for (let i = this.activeLootBeams.length - 1; i >= 0; i--) {
      const b = this.activeLootBeams[i];
      b.age += dt;
      if (b.age >= b.maxAge) {
        this.scene.remove(b.mesh);
        b.mat.dispose();
        this.activeLootBeams.splice(i, 1);
        continue;
      }
      if (b.mat.uniforms.uTime) {
        b.mat.uniforms.uTime.value = this.elapsedSec;
      }
      const fade = b.age > b.maxAge - 1.2 ? Math.max(0, (b.maxAge - b.age) / 1.2) : 1.0;
      if (b.mat.uniforms.uIntensity) {
        b.mat.uniforms.uIntensity.value = 0.85 * fade;
      }
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 40);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const clampedDt = Math.min(Math.max(rawDt, 0.001), 0.14);

    // Tactile micro-hitstop on critical strikes / warband ultimates
    let dt = clampedDt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - clampedDt);
      dt = clampedDt * 0.18;
    }
    this.elapsedSec += dt;

    const snap = renderBridge.snapshot;
    if (snap) {
      this.syncRigsFromSnapshot(snap, dt);
      if (renderBridge.pendingEvents.length > 0) {
        const batch = renderBridge.pendingEvents.splice(0, renderBridge.pendingEvents.length);
        if (renderBridge.screen === 'playing') {
          this.processSimEvents(batch, snap);
        }
      }
    }

    this.vfx.update(dt);
    this.cinematicVfx.update(dt);
    this.cathedralRays.update(this.elapsedSec);
    this.updateLootBeams(dt);
    this.updateAmbientProps();
    this.updateCamera(clampedDt);

    this.bloomPipeline.render();

    this.fctLayer.update(
      dt,
      this.camera,
      this.width,
      this.height,
      this.lastKnownPositions,
      renderBridge.screen === 'playing',
      this.fellowPositions,
    );

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (renderBridge.screen !== 'playing') return;
    e.preventDefault();
    this.targetFrustumSize = THREE.MathUtils.clamp(
      this.targetFrustumSize + e.deltaY * 0.012,
      10,
      28,
    );
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (renderBridge.screen !== 'playing') return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointer, this.camera);

    // Right-Click on ground -> Click-to-Move MC + green ground ripple!
    if (e.button === 2) {
      if (_raycaster.ray.intersectPlane(_groundPlane, _groundHit)) {
        const clampedX = THREE.MathUtils.clamp(_groundHit.x, -9.8, 9.8);
        const clampedZ = THREE.MathUtils.clamp(_groundHit.z, -9.2, 9.2);
        this.callbacks.onGroundMove?.(clampedX, clampedZ);
      }
      return;
    }

    if (e.button !== 0) return;

    // 1. Check Clickable 3D Battlefield Objects (Treasure Chests & Shrines) first!
    if (this.worldObjectMeshes.size > 0) {
      const objGroups: THREE.Object3D[] = [];
      for (const entry of this.worldObjectMeshes.values()) objGroups.push(entry.group);
      const objHits = _raycaster.intersectObjects(objGroups, true);
      if (objHits.length > 0) {
        let cur: THREE.Object3D | null = objHits[0].object;
        while (cur) {
          if (cur.userData?.battlefieldObjectId) {
            this.callbacks.onBattlefieldObjectClick?.(cur.userData.battlefieldObjectId as string);
            return;
          }
          cur = cur.parent;
        }
      }
    }

    // 2. Check Quest Giver NPC click
    if (this.questGiver?.root.visible) {
      const qHits = _raycaster.intersectObject(this.questGiver.root, true);
      if (qHits.length > 0) {
        this.callbacks.onQuestGiverClick?.();
        return;
      }
    }

    // 3. Check all unit rigs (Enemies -> Hard Target; Heroes -> Inspect/Select)
    const unitGroups: THREE.Object3D[] = [];
    for (const rig of this.rigs.values()) {
      if (!rig.isDeadVisual) unitGroups.push(rig.bodyGroup);
    }
    const hits = _raycaster.intersectObjects(unitGroups, true);
    if (hits.length > 0) {
      let cur: THREE.Object3D | null = hits[0].object;
      while (cur) {
        for (const [id, rig] of this.rigs.entries()) {
          if (rig.bodyGroup === cur) {
            if (id.startsWith('hero-')) {
              this.callbacks.onHeroSelect(id);
            } else {
              this.callbacks.onEnemyTarget?.(id);
            }
            return;
          }
        }
        cur = cur.parent;
      }
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize(): void {
    if (this.disposed) return;
    this.width = Math.max(1, this.mountEl.clientWidth || window.innerWidth);
    this.height = Math.max(1, this.mountEl.clientHeight || window.innerHeight);
    this.renderer.setSize(this.width, this.height);
    this.bloomPipeline?.resize(this.width, this.height);
    const aspect = this.width / Math.max(1, this.height);
    this.camera.left = (-this.frustumSize * aspect) / 2;
    this.camera.right = (this.frustumSize * aspect) / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    for (const rig of this.rigs.values()) rig.dispose();
    this.rigs.clear();
    for (const cape of this.heroVerletCapes.values()) cape.dispose();
    this.heroVerletCapes.clear();
    for (const fr of this.fellowRigs.values()) {
      this.scene.remove(fr.rig.root);
      this.scene.remove(fr.mount.root);
      fr.rig.dispose();
      fr.cape.dispose();
      fr.mount.dispose();
    }
    this.fellowRigs.clear();
    this.cinematicVfx?.dispose();
    this.interactiveGrass?.dispose();
    this.cathedralRays?.dispose();
    this.warRig3D?.dispose();
    this.mount3D?.dispose();
    this.pet3D?.dispose();
    this.siegeGate3D?.dispose();
    this.bloomPipeline?.dispose();
    for (const beam of this.activeLootBeams) {
      this.scene.remove(beam.mesh);
      beam.mat.dispose();
    }
    this.activeLootBeams = [];
    this.lootBeamGeo.dispose();
    for (const entry of this.worldObjectMeshes.values()) {
      this.scene.remove(entry.group);
    }
    this.worldObjectMeshes.clear();
    this.worldSigilTex?.dispose();
    this.vfx.dispose();
    this.fctLayer.dispose();
    this.shadowTex.dispose();
    if (this.currentGroundMaps) {
      this.currentGroundMaps.map.dispose();
      this.currentGroundMaps.bumpMap.dispose();
    }
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
