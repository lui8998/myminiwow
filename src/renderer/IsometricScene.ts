import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createLootPillarMaterial } from '../art/PainterlyShaders';
import { spatialAudio } from '../art/SpatialAudioSynth';
import type { ItemRarity } from '../assets/assetManifest';
import { localizeItemName, t } from '../i18n/locale';
import { CAMPAIGN_QUESTS } from '../sim/data/journey';
import { DUNGEONS, getZone } from '../sim/data/zones';
import { SKILLS } from '../sim/data/skills';
import { RARITY_COLORS } from '../sim/lootGenerator';
import type { FellowPlayerState } from '../sim/systems/fellowPlayersEngine';
import type { BattlefieldObject, DamageSchool, RealmTheme, SimEvent, SimSnapshot, UnitState } from '../sim/types';
import { renderBridge } from '../store/useGameStore';
import { FloatingTextLayer } from './FloatingTextLayer';
import {
  getSharedBoxGeo,
  getSharedConeGeo,
  getSharedCylinderGeo,
  getSharedDodecaGeo,
  getSharedOctaGeo,
  getSharedPlaneGeo,
  safeDisposeGeometry,
} from './geometryPool';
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
import { type ActiveCastAuraInput, CinematicVFXDirector } from './CinematicVFXDirector';
import {
  CathedralGodRays,
  InteractiveGrassField,
  SelectiveBloomPipeline,
  type TramplerFootprint,
  VolumetricFogLayer,
} from './RichWorldStage';
import { AzerothWorldHorizon } from './AzerothWorldHorizon';
import { BIOME_ATMOSPHERE_PROFILES, BLOOM_AND_CONTRAST_CONFIG } from './vfxLightingConfig';
import { getQualityBudget, type GraphicsQualityBudget, type GraphicsQualityPreset } from './qualityConfig';
import {
  computeCrowdAdaptiveBudget,
  computeUnitAnimStride,
  consumeVfxEventAllowance,
  resetFrameVfxAllowance,
  shouldCastUnitDynamicShadow,
  updateEmaFrameMs,
  type CrowdRenderBudget,
  type FrameVfxAllowance,
} from './renderBatchScheduler';
import { makeSotaMaterial, safeDisposeMaterial } from './sotaMaterials';
import {
  attachWeaponsToKayKitBones,
  GlbSkeletalAnimController,
  instantiateNormalizedGlb,
  loadKayKitAnimationClips,
  loadRealGlb,
  noteActiveGlb,
  preloadBattlefieldGlbAssets,
  type RealGlbId,
  WORLD_SCALE_METRICS,
} from './RealGlbLibrary';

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
  private hardTargetRing!: THREE.Group;
  private campRespiteGroup = new THREE.Group();
  private campRespiteFlames: THREE.Mesh[] = [];
  private campRespiteLight!: THREE.PointLight;
  private lastMoveRippleMs = 0;

  // Living Village NPCs (Blacksmith hammering at forge + Patrolling Lantern Guard by Inn)
  private blacksmithNpcGroup: THREE.Group | null = null;
  private blacksmithNpcAnim: GlbSkeletalAnimController | null = null;
  private blacksmithSparkTimer = 0;
  private patrolGuardGroup: THREE.Group | null = null;
  private patrolGuardAnim: GlbSkeletalAnimController | null = null;
  private patrolGuardPhase = 0;
  private healerManaSpeechCooldown = 0;

  // Pillar 3: Graphics quality preset budget + high-crowd adaptive scheduler & zero-GC scratch collections
  private appliedQualityPreset: GraphicsQualityPreset | null = null;
  private currentBudget: GraphicsQualityBudget = getQualityBudget('ULTRA');
  private emaFrameMs = 16.67;
  private crowdBudget: CrowdRenderBudget = computeCrowdAdaptiveBudget(0, 5, 16.67, 'ULTRA');
  private readonly _vfxAllowance: FrameVfxAllowance = {
    damageVfxEmitted: 0,
    nonCritProjectilesEmitted: 0,
    impactBurstsEmitted: 0,
  };
  private readonly _zeroVec2 = new THREE.Vector2(0, 0);
  private readonly _unitMap = new Map<string, UnitState>();
  private readonly _presentIds = new Set<string>();
  private readonly _targetedPlayers = new Set<string>();
  private readonly _aliveFellowIds = new Set<string>();
  private readonly _aliveObjIds = new Set<string>();
  private readonly _activeCastAuras: ActiveCastAuraInput[] = [];
  private readonly _partyCenterScratch = { x: 0, z: 0 };
  private readonly _mountPosScratch = { x: 0, z: 0 };
  private readonly _fellowPosScratch = { x: 0, z: 0 };
  private readonly _fellowStablesScratch: NonNullable<SimSnapshot['mountsAndPets']>['stables'] = {
    mounted: false,
    activeMountId: 'royal_armored_destrier',
    unlockedMountIds: ['royal_armored_destrier', 'irondeep_ram'],
    barding: { SADDLE: 1, BARDING_ARMOR: 1, HORSESHOES: 1 },
    chargeCooldownTicks: 0,
    chargeActiveTicks: 0,
    totalCavalryCharges: 0,
  };
  private readonly _castingBossScratch = {
    pos: { x: 0, z: 0 },
    progress: 0,
    interruptible: false,
  };
  private readonly _lastKnownPool: Map<string, { x: number; y: number; z: number; unit: UnitState }> = new Map();
  private readonly _fellowPosPool: Map<string, { x: number; y: number; z: number; fellow: FellowPlayerState }> = new Map();
  private lastProjFrustum = -1;
  private lastProjAspect = -1;
  private lastBatchedShadowCount = 0;
  private lastActiveEnemyCount = 0;
  private pooledEnemyTotal = 0;

  // Interactive 3D Battlefield Objects (Chests & Shrines — pooled by kind for zero GC!)
  private worldObjectMeshes: Map<
    string,
    { group: THREE.Group; core: THREE.Object3D; ring: THREE.Mesh; kind: BattlefieldObject['kind'] }
  > = new Map();
  private worldObjectPool: Map<
    BattlefieldObject['kind'],
    Array<{ group: THREE.Group; core: THREE.Object3D; ring: THREE.Mesh; kind: BattlefieldObject['kind'] }>
  > = new Map();
  private worldSigilTex!: THREE.CanvasTexture;

  // Biome-specific architectural setpiece groups
  private setpieceTrees = new THREE.Group();
  private villageHubGroup = new THREE.Group();
  private setpieceWestfall = new THREE.Group();
  private glbTreeFoliageMats: Array<{ mat: THREE.MeshStandardMaterial; isOak: boolean }> = [];
  private setpieceZiggurat = new THREE.Group();
  private setpieceGlacier = new THREE.Group();
  private setpieceVolcanic = new THREE.Group();
  private setpieceDungeon = new THREE.Group();

  // Character rigs keyed by unitId + archetype enemy rig pool (zero-GC high-crowd wave recycling!)
  private rigs: Map<string, CharacterRigInstance> = new Map();
  private enemyRigPool: Map<string, CharacterRigInstance[]> = new Map();
  private rigPoolKeyByUnitId: Map<string, string> = new Map();
  private ambientFrameCounter = 0;
  private heroVerletCapes: Map<string, VerletCapeRig> = new Map();

  // GPU-Instanced Batched Contact Shadows (1 draw call for ALL heroes, enemies & fellows!)
  private batchedShadowMesh!: THREE.InstancedMesh;
  private readonly maxBatchedShadows = 64;

  // GPU-Instanced Batched Hero Gear Resonance Auras (2 draw calls total instead of 25 meshes!)
  private batchedResonanceRings!: THREE.InstancedMesh;
  private batchedResonanceOrbs!: THREE.InstancedMesh;
  private resonanceRingGeo = new THREE.RingGeometry(0.56, 0.72, 24);

  private lastKnownPositions: Map<string, { x: number; y: number; z: number; unit: UnitState }> = new Map();
  // Simulated MMO Fellow Player 3D Rigs (with capes & mounts)
  private fellowRigs: Map<
    string,
    { rig: CharacterRigInstance; cape: VerletCapeRig; mount: Mount3DVisual }
  > = new Map();
  private fellowPositions: Map<string, { x: number; y: number; z: number; fellow: FellowPlayerState }> = new Map();

  // Pre-allocated Loot Sky-Beam Pool (zero runtime new ShaderMaterial / scene.add / dispose!)
  private lootBeamGeo = new THREE.CylinderGeometry(0.025, 0.105, 3.6, 12, 1, true);
  private lootBeamPool: Array<{
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
    age: number;
    maxAge: number;
    active: boolean;
  }> = [];

  // Gate 5 Overhaul 4 Ultra-VFX, Interactive Grass, God Rays, Selective Bloom & 3D Siege/Mount/Pet Rigs
  private cinematicVfx!: CinematicVFXDirector;
  private interactiveGrass!: InteractiveGrassField;
  private cathedralRays!: CathedralGodRays;
  private volumetricFog!: VolumetricFogLayer;
  private bloomPipeline!: SelectiveBloomPipeline;
  private warRig3D!: WarRig3DVisual;
  private mount3D!: Mount3DVisual;
  private pet3D!: GuardianPet3DVisual;
  private siegeGate3D!: SiegeGate3DVisual;
  private worldHorizon!: AzerothWorldHorizon;
  private tramplersBuffer: TramplerFootprint[] = [];
  private readonly _allUnitsScratch: UnitState[] = [];

  // Ultra-wide Warcraft camera & impact feel state (zoom [6.5, 58], free 360° orbit + scouting pan)
  private frustumSize = 19.0;
  private targetFrustumSize = 19.0;
  private cameraAzimuth = Math.PI / 4;
  private targetCameraAzimuth = Math.PI / 4;
  private cameraPitch = 0.68;
  private targetCameraPitch = 0.68;
  private cameraPanOffset = new THREE.Vector2(0, 0);
  private targetCameraPanOffset = new THREE.Vector2(0, 0);
  private lastResetPanToken = 0;
  private dragMode: 'NONE' | 'ORBIT' | 'PAN' = 'NONE';
  private dragStartX = 0;
  private dragStartY = 0;
  private dragLastX = 0;
  private dragLastY = 0;
  private dragDistance = 0;
  private dragButton = -1;

  private cameraTrauma = 0;
  private hitstopTimer = 0;
  private titleOrbitAngle = 0.74;
  private currentCamPos = new THREE.Vector3(24, 24, 24);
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
    void preloadBattlefieldGlbAssets();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = BLOOM_AND_CONTRAST_CONFIG.toneMappingExposure;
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
    this.scene.environmentIntensity = 0.4;
    pmrem.dispose();

    const aspect = this.width / this.height;
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * aspect) / 2,
      (this.frustumSize * aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      0.1,
      420,
    );
    this.camera.position.set(24, 24, 24);
    this.camera.lookAt(0, 0.6, 0);

    const pal = THEME_PALETTES.SUNSPIRE;
    const atmo = BIOME_ATMOSPHERE_PROFILES.SUNSPIRE;
    this.scene.background = new THREE.Color(pal.skyHex);
    this.scene.fog = new THREE.FogExp2(atmo.fogHex, atmo.fogDensity);

    this.hemiLight = new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, 0.44);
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

    this.rimLight = new THREE.DirectionalLight(atmo.rimLightHex, atmo.rimLightIntensity);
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
    this.initBatchedVisualPools();

    // Gate 5 Overhaul 4: Interactive Trampled Grass, Cathedral Volumetric God-Rays, Selective Bloom & 3D Entities
    this.interactiveGrass = new InteractiveGrassField(620);
    this.islandGroup.add(this.interactiveGrass.mesh);
    this.cathedralRays = new CathedralGodRays();
    this.scene.add(this.cathedralRays.group);
    this.volumetricFog = new VolumetricFogLayer();
    this.scene.add(this.volumetricFog.group);
    this.warRig3D = new WarRig3DVisual();
    this.scene.add(this.warRig3D.root);
    this.mount3D = new Mount3DVisual();
    this.scene.add(this.mount3D.root);
    this.pet3D = new GuardianPet3DVisual(this.scene);
    this.scene.add(this.pet3D.root);
    this.siegeGate3D = new SiegeGate3DVisual();
    this.scene.add(this.siegeGate3D.root);
    this.worldHorizon = new AzerothWorldHorizon(this.scene);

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
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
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
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 28, 18), this.skyMat);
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

    // 1. Seamless Central Meadow Pad with smooth radial alphaMap feathering into the 260x260 AzerothWorldHorizon valley!
    const alphaCanvas = document.createElement('canvas');
    alphaCanvas.width = 256;
    alphaCanvas.height = 256;
    const actx = alphaCanvas.getContext('2d');
    if (actx) {
      const grad = actx.createRadialGradient(128, 128, 72, 128, 128, 126);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.72, '#ffffff');
      grad.addColorStop(0.92, '#555555');
      grad.addColorStop(1, '#000000');
      actx.fillStyle = grad;
      actx.fillRect(0, 0, 256, 256);
    }
    const radialAlphaMap = new THREE.CanvasTexture(alphaCanvas);

    this.topSlabMat = new THREE.MeshStandardMaterial({
      color: 0xb4bcb2,
      map: this.currentGroundMaps.map,
      bumpMap: this.currentGroundMaps.bumpMap,
      bumpScale: 0.16,
      alphaMap: radialAlphaMap,
      transparent: true,
      roughness: 0.93,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const topSlab = new THREE.Mesh(new THREE.CircleGeometry(19.0, 48), this.topSlabMat);
    topSlab.rotation.x = -Math.PI / 2;
    topSlab.position.y = 0.005;
    topSlab.receiveShadow = true;
    this.islandGroup.add(topSlab);

    // Material retained for biome obelisk/ruin pillars & theme swaps
    this.cliffMat = makeSotaMaterial(pal.stoneEdge, 0.88, 0.06, 'STONE_MOSS', undefined, 0, 'PROP');

    // Perimeter Sculpted Boulders (GPU InstancedMesh -> 1 draw call for all 10 boulders!)
    const borderRockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const borderRockMat = makeSotaMaterial(0x5e5a53, 0.86, 0.08, 'STONE_MOSS', undefined, 0, 'PROP');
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
    const borderRocksInst = new THREE.InstancedMesh(borderRockGeo, borderRockMat, rockCoords.length);
    borderRocksInst.castShadow = true;
    borderRocksInst.receiveShadow = true;
    for (let i = 0; i < rockCoords.length; i++) {
      const [rx, rz, rs] = rockCoords[i];
      _dummy.position.set(rx, rs * 0.42, rz);
      _dummy.scale.set(rs * 1.1, rs * 0.72, rs * 0.95);
      _dummy.rotation.set(rx * 0.3, rz * 0.4, 0.2);
      _dummy.updateMatrix();
      borderRocksInst.setMatrixAt(i, _dummy.matrix);
    }
    borderRocksInst.instanceMatrix.needsUpdate = true;
    borderRocksInst.computeBoundingSphere();
    this.islandGroup.add(borderRocksInst);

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

    // 7. Biome Setpiece A: Sculpted Hand-Crafted Warcraft Oaks & Jagged Drooping Pines (ZERO smooth balls or plain cones!)
    this.foliageMatA = makeSotaMaterial(pal.foliageA, 0.84, 0.02, 'CLOTH', undefined, 0, 'PROP');
    this.foliageMatB = makeSotaMaterial(pal.foliageB, 0.76, 0.03, 'CLOTH', undefined, 0, 'PROP');
    const foliageSunlitMat = makeSotaMaterial(0x639945, 0.72, 0.03, 'CLOTH', undefined, 0, 'PROP');
    const trunkMat = makeSotaMaterial(0x4e321e, 0.9, 0.03, 'WOOD_CRACK', undefined, 0, 'PROP');
    const rootStoneMat = makeSotaMaterial(0x636058, 0.88, 0.06, 'STONE_MOSS', undefined, 0, 'PROP');

    // Custom sculpted faceted Warcraft oak bough clump (angular leaf-bough silhouette, flat mossy underside!)
    const oakBoughGeo = new THREE.IcosahedronGeometry(1.0, 1);
    const obPos = oakBoughGeo.attributes.position;
    for (let i = 0; i < obPos.count; i++) {
      const vx = obPos.getX(i);
      const vy = obPos.getY(i);
      const vz = obPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const ripple = 0.82 + 0.25 * Math.sin(ang * 3.0 + 0.7) * Math.cos(vy * 1.6) + 0.14 * Math.cos(ang * 5.0 - vy * 2.1);
      const ySculpt = vy < 0 ? vy * 0.48 : vy * 0.84;
      obPos.setXYZ(i, vx * ripple * 1.15, ySculpt * ripple, vz * ripple * 1.08);
    }
    oakBoughGeo.computeVertexNormals();

    // Custom sculpted jagged pine frond whorl (irregular drooping branch spikes, never a plain cone!)
    const buildPineTierGeo = (radius: number, height: number, seedOffset: number) => {
      const geo = new THREE.ConeGeometry(radius, height, 10, 3);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i);
        const vy = p.getY(i);
        const vz = p.getZ(i);
        const r = Math.hypot(vx, vz);
        if (r > 0.04) {
          const ang = Math.atan2(vz, vx);
          const jagged = 0.76 + 0.34 * Math.pow(Math.abs(Math.sin(ang * 4.0 + seedOffset)), 0.85);
          const droop = vy < 0 ? -0.18 * jagged : 0;
          p.setXYZ(i, vx * jagged, vy + droop, vz * jagged);
        }
      }
      geo.computeVertexNormals();
      return geo;
    };
    const pineTierGeos = [
      buildPineTierGeo(1.42, 1.56, 0.2),
      buildPineTierGeo(1.16, 1.44, 1.1),
      buildPineTierGeo(0.86, 1.32, 2.0),
      buildPineTierGeo(0.56, 1.08, 2.9),
    ];

    const treeSpots: Array<[number, number, number, boolean]> = [
      [-10.2, -2.4, 1.24, true],
      [-5.2, -10.2, 1.34, false],
      [-1.0, -10.5, 1.08, true],
      [3.8, -10.1, 1.22, false],
      [10.2, -1.8, 1.28, true],
      [10.0, 3.4, 1.1, false],
      [-9.6, 8.2, 1.16, true],
    ];
    const trunkGeo = getSharedCylinderGeo(0.2, 0.42, 2.0, 8);
    const rootGeo = getSharedCylinderGeo(0.085, 0.2, 0.86, 5);
    const boughGeo = getSharedCylinderGeo(0.08, 0.16, 1.25, 6);
    const boulderGeo = getSharedDodecaGeo(0.36, 0);
    for (let ti = 0; ti < treeSpots.length; ti++) {
      const [tx, tz, sc, isOak] = treeSpots[ti];
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);

      // Temporary fallback tree hidden immediately once real Kenney/Quaternius CC0 Tree GLB loads
      const fallbackTree = new THREE.Group();
      tree.add(fallbackTree);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.98;
      trunk.rotation.z = (ti % 2 === 0 ? 1 : -1) * 0.07;
      trunk.castShadow = true;
      fallbackTree.add(trunk);

      const rootRock = new THREE.Mesh(boulderGeo, rootStoneMat);
      rootRock.position.set((ti % 2 === 0 ? 1 : -1) * 0.56, 0.16, 0.38);
      rootRock.scale.set(1.25, 0.72, 0.95);
      rootRock.rotation.y = ti * 1.1;
      tree.add(rootRock);

      if (isOak) {
        const boughMesh = new THREE.Mesh(oakBoughGeo, this.foliageMatA);
        boughMesh.position.set(0, 2.5, 0);
        boughMesh.castShadow = true;
        fallbackTree.add(boughMesh);
      } else {
        const whorl = new THREE.Mesh(pineTierGeos[0], this.foliageMatA);
        whorl.position.y = 2.0;
        whorl.castShadow = true;
        fallbackTree.add(whorl);
      }

      const treeGlbId: RealGlbId = isOak ? 'prop_tree_oak' : ti % 2 === 0 ? 'prop_tree_pine_a' : 'prop_tree_pine_b';
      const treeTargetH = isOak ? WORLD_SCALE_METRICS.TREE_OAK_HEIGHT : WORLD_SCALE_METRICS.TREE_PINE_HEIGHT;
      void loadRealGlb(treeGlbId).then((gltf) => {
        if (!gltf) return;
        const inst = instantiateNormalizedGlb(gltf, {
          targetHeight: treeTargetH,
          rimProfile: 'PROP',
          rotationY: ti * 1.18,
          // Override Kenney winter-pine cyan foliage with biome-authentic Warcraft canopy tint while keeping trunks rich bark brown
          overrideColorHex: isOak ? undefined : ti % 2 === 0 ? 0x245529 : 0x2e6331,
          overrideKeepWood: !isOak,
        });
        const activeHex = this.getTreeFoliageHex(this.activeTheme, isOak);
        for (const fm of inst.flashMaterials) {
          const mn = (fm.mat.name ?? '').toLowerCase();
          if (!/wood|bark|trunk|brown|stem/.test(mn)) {
            fm.mat.color.setHex(activeHex);
            this.glbTreeFoliageMats.push({ mat: fm.mat, isOak });
          }
        }
        fallbackTree.visible = false;
        tree.add(inst.wrapper);
        noteActiveGlb('prop', 1);
      });

      tree.scale.setScalar(sc);
      this.setpieceTrees.add(tree);
      this.swayingTrees.push({ group: tree, phase: ti * 1.35 });
    }
    this.islandGroup.add(this.setpieceTrees);

    // 7B. Authentic KayKit Dungeon Remastered Architectural Backdrop (visible in Dungeon & Crypt biomes!)
    const dungeonWallLayout: Array<{ id: RealGlbId; x: number; z: number; h: number; ry: number }> = [
      { id: 'prop_wall_arched', x: 0, z: -10.5, h: 4.8, ry: 0 },
      { id: 'prop_wall_stone', x: -4.8, z: -10.5, h: 4.6, ry: 0 },
      { id: 'prop_wall_stone', x: 4.8, z: -10.5, h: 4.6, ry: 0 },
      { id: 'prop_wall_gated', x: -10.2, z: -4.2, h: 4.6, ry: Math.PI / 2 },
      { id: 'prop_wall_stone', x: 10.2, z: -4.2, h: 4.6, ry: -Math.PI / 2 },
      { id: 'prop_pillar_dungeon', x: -2.4, z: -9.8, h: 4.9, ry: 0 },
      { id: 'prop_pillar_dungeon', x: 2.4, z: -9.8, h: 4.9, ry: 0 },
      { id: 'prop_torch_lit', x: -2.4, z: -9.1, h: 1.5, ry: 0 },
      { id: 'prop_torch_lit', x: 2.4, z: -9.1, h: 1.5, ry: 0 },
      { id: 'prop_banner_red', x: -4.8, z: -9.9, h: 2.3, ry: 0 },
      { id: 'prop_banner_red', x: 4.8, z: -9.9, h: 2.3, ry: 0 },
    ];
    for (const dp of dungeonWallLayout) {
      void loadRealGlb(dp.id).then((gltf) => {
        if (!gltf) return;
        const inst = instantiateNormalizedGlb(gltf, {
          targetHeight: dp.h,
          rimProfile: 'PROP',
          rotationY: dp.ry,
        });
        inst.wrapper.position.set(dp.x, dp.id === 'prop_torch_lit' ? 1.8 : 0, dp.z);
        this.setpieceDungeon.add(inst.wrapper);
        noteActiveGlb('prop', 1);
      });
    }
    this.setpieceDungeon.visible = false;
    this.islandGroup.add(this.setpieceDungeon);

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

    // 11. Clustered Woodland Shrubs & Meadow Wildflower Bushes (nested ONLY around tree roots, stones & road edges — zero scattered toothpicks!)
    const shrubGeo = new THREE.DodecahedronGeometry(0.42, 0);
    shrubGeo.scale(1.25, 0.72, 1.15);
    shrubGeo.translate(0, 0.24, 0);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.02 });
    const shrubAnchors: Array<[number, number, number]> = [
      [-9.4, -3.1, 1.15], [-9.8, -1.6, 0.92], [-8.8, -6.8, 1.05],
      [-5.9, -9.5, 1.12], [-4.3, -9.8, 0.95], [-1.8, -9.9, 1.02],
      [3.1, -9.5, 1.1], [4.7, -9.6, 0.94], [8.8, -6.5, 1.08],
      [9.4, -2.5, 1.12], [9.6, -0.9, 0.9], [9.3, 2.7, 1.05],
      [9.5, 4.3, 0.92], [-9.6, 2.4, 1.02], [-9.4, 4.1, 0.88],
      [-8.7, 7.5, 1.04], [-6.6, 7.6, 0.86], [5.4, 6.9, 0.96],
      [8.2, 6.6, 1.08], [-4.8, 10.3, 0.82], [6.6, 9.8, 0.88],
    ];
    let seed = 88421;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const grassCount = shrubAnchors.length * 2;
    this.grassInstanced = new THREE.InstancedMesh(shrubGeo, grassMat, grassCount);
    const flowerGeo = new THREE.OctahedronGeometry(0.085, 0);
    const flowerColors = [0xfbbf24, 0xf472b6, 0x93c5fd, 0xfef08a];
    const flowerMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const flowersInst = new THREE.InstancedMesh(flowerGeo, flowerMat, shrubAnchors.length * 2);
    let fi = 0;
    for (let i = 0; i < shrubAnchors.length; i++) {
      const [sx, sz, baseSc] = shrubAnchors[i];
      for (let sub = 0; sub < 2; sub++) {
        const idx = i * 2 + sub;
        const ox = sub === 0 ? 0 : (rand() - 0.5) * 0.85;
        const oz = sub === 0 ? 0 : (rand() - 0.5) * 0.85;
        const s = baseSc * (sub === 0 ? 1.0 : 0.68 + rand() * 0.25);
        _dummy.position.set(sx + ox, 0.0, sz + oz);
        _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        _dummy.scale.set(s, s * (0.85 + rand() * 0.28), s);
        _dummy.updateMatrix();
        this.grassInstanced.setMatrixAt(idx, _dummy.matrix);

        _color.setHex(sub === 0 ? pal.foliageA : pal.foliageB);
        _color.offsetHSL((rand() - 0.5) * 0.03, 0.04, (rand() - 0.5) * 0.05);
        this.grassInstanced.setColorAt(idx, _color);

        // Tuck small warm meadow wildflower blossoms into the sunny edge of each bush
        _dummy.position.set(sx + ox + (rand() - 0.5) * 0.36, 0.26 * s, sz + oz + (rand() - 0.5) * 0.36);
        _dummy.rotation.set(rand(), rand(), rand());
        _dummy.scale.setScalar(0.85 + rand() * 0.45);
        _dummy.updateMatrix();
        flowersInst.setMatrixAt(fi, _dummy.matrix);
        _color.setHex(flowerColors[(i + sub) % flowerColors.length]);
        flowersInst.setColorAt(fi, _color);
        fi += 1;
      }
    }
    this.grassInstanced.instanceMatrix.needsUpdate = true;
    if (this.grassInstanced.instanceColor) this.grassInstanced.instanceColor.needsUpdate = true;
    this.grassInstanced.computeBoundingSphere();
    flowersInst.instanceMatrix.needsUpdate = true;
    if (flowersInst.instanceColor) flowersInst.instanceColor.needsUpdate = true;
    flowersInst.computeBoundingSphere();
    this.islandGroup.add(this.grassInstanced);
    this.islandGroup.add(flowersInst);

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

    // 13. Authentic Quaternius Medieval Village Landmarks (Goldbrook Inn + Blacksmith Forge + Windmill + Alliance Banners!)
    const tavernGroup = new THREE.Group();
    tavernGroup.position.set(-8.1, 0, -9.1);
    tavernGroup.rotation.y = 0.45;
    const stoneBaseMat = makeSotaMaterial(0x68635a, 0.88, 0.08, 'STONE_MOSS', undefined, 0, 'PROP');
    const plasterMat = makeSotaMaterial(0xdfd0b4, 0.86, 0.03, 'NONE', undefined, 0, 'PROP');
    const timberMat = makeSotaMaterial(0x4b2e19, 0.85, 0.06, 'WOOD_CRACK', undefined, 0, 'PROP');
    const roofMat = makeSotaMaterial(0x1e3f78, 0.68, 0.14, 'CLOTH', undefined, 0, 'PROP');
    const roofTrimMat = makeSotaMaterial(0xc89a38, 0.3, 0.8, 'PLATE', undefined, 0, 'PROP');
    const ironPropMat = makeSotaMaterial(0x2c323d, 0.44, 0.8, 'IRON_HAMMERED', undefined, 0, 'PROP');

    const tavernFallback = new THREE.Group();
    tavernGroup.add(tavernFallback);

    const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.95, 2.8), stoneBaseMat);
    stoneBase.position.y = 0.48;
    stoneBase.castShadow = true;
    stoneBase.receiveShadow = true;
    tavernFallback.add(stoneBase);

    const upperStory = new THREE.Mesh(new THREE.BoxGeometry(3.9, 1.65, 3.05), plasterMat);
    upperStory.position.y = 1.75;
    upperStory.castShadow = true;
    tavernFallback.add(upperStory);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.05, 1.88, 4), roofMat);
    roof.position.y = 3.52;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    tavernFallback.add(roof);

    const smokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.34 });
    for (let s = 0; s < 4; s++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 + s * 0.06, 0), smokeMat);
      puff.position.set(-1.15, 4.9 + s * 0.55, -0.75);
      tavernGroup.add(puff);
      this.chimneySmokes.push({ mesh: puff, baseY: 4.85, phase: s * 1.55 });
    }

    // Mount real Quaternius Medieval Inn, Blacksmith, Windmill & KayKit Alliance Banners (unified monumental architecture scale!)
    void loadRealGlb('prop_inn').then((gltf) => {
      if (!gltf) return;
      const inst = instantiateNormalizedGlb(gltf, {
        targetHeight: WORLD_SCALE_METRICS.BUILDING_INN_HEIGHT,
        rimProfile: 'PROP',
      });
      tavernFallback.visible = false;
      tavernGroup.add(inst.wrapper);
      noteActiveGlb('prop', 1);
    });
    void loadRealGlb('prop_blacksmith').then((gltf) => {
      if (!gltf) return;
      const inst = instantiateNormalizedGlb(gltf, {
        targetHeight: WORLD_SCALE_METRICS.BUILDING_BLACKSMITH_HEIGHT,
        rimProfile: 'PROP',
        rotationY: -0.62,
      });
      inst.wrapper.position.set(8.4, 0, -8.8);
      this.villageHubGroup.add(inst.wrapper);
      noteActiveGlb('prop', 1);
    });
    void loadRealGlb('prop_windmill').then((gltf) => {
      if (!gltf) return;
      const inst = instantiateNormalizedGlb(gltf, {
        targetHeight: WORLD_SCALE_METRICS.BUILDING_WINDMILL_HEIGHT,
        rimProfile: 'PROP',
        rotationY: 0.32,
      });
      inst.wrapper.position.set(0.6, 0, -11.4);
      this.villageHubGroup.add(inst.wrapper);
      noteActiveGlb('prop', 1);
    });
    void loadRealGlb('prop_banner_blue').then((gltf) => {
      if (!gltf) return;
      for (const [bx, bz, ry] of [[-5.4, -7.2, 0.35], [6.2, -7.0, -0.35]] as Array<[number, number, number]>) {
        const inst = instantiateNormalizedGlb(gltf, { targetHeight: 2.55, rimProfile: 'PROP', rotationY: ry });
        inst.wrapper.position.set(bx, 0, bz);
        this.villageHubGroup.add(inst.wrapper);
      }
      noteActiveGlb('prop', 1);
    });

    // Living Village NPC 1: Forging Blacksmith hammering beside the Forge Anvil (sparks every ~1.25s!)
    const blacksmithGroup = new THREE.Group();
    blacksmithGroup.position.set(6.75, 0, -7.45);
    blacksmithGroup.rotation.y = 0.72;
    const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.36), ironPropMat);
    anvilBase.position.set(0.55, 0.22, 0.55);
    anvilBase.castShadow = true;
    blacksmithGroup.add(anvilBase);
    const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.4), ironPropMat);
    anvilTop.position.set(0.55, 0.5, 0.55);
    blacksmithGroup.add(anvilTop);
    const emberMat = new THREE.MeshBasicMaterial({ color: 0xff7b29 });
    const hotIngot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.12), emberMat);
    hotIngot.position.set(0.55, 0.61, 0.55);
    blacksmithGroup.add(hotIngot);
    this.blacksmithNpcGroup = blacksmithGroup;
    this.villageHubGroup.add(blacksmithGroup);

    void Promise.all([loadRealGlb('hero_vanguard'), loadKayKitAnimationClips()]).then(([gltf, clips]) => {
      if (!gltf) return;
      const inst = instantiateNormalizedGlb(gltf, {
        targetHeight: WORLD_SCALE_METRICS.FELLOW_PLAYER + 0.08,
        rimProfile: 'FELLOW',
        isSkinned: true,
      });
      blacksmithGroup.add(inst.wrapper);
      attachWeaponsToKayKitBones(inst.modelRoot, 'weapon_hammer', null, 'FELLOW');
      const ctrl = new GlbSkeletalAnimController(inst.modelRoot, clips);
      this.blacksmithNpcAnim = ctrl;
      ctrl.playState('WORK', false, 0.016);
      noteActiveGlb('rig', 1);
    });

    // Living Village NPC 2: Patrolling Lantern Guard walking watch in front of Goldbrook Inn!
    const guardGroup = new THREE.Group();
    guardGroup.position.set(-6.0, 0, -5.85);
    const lanternPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 6), timberMat);
    lanternPole.position.set(-0.34, 1.32, 0.28);
    guardGroup.add(lanternPole);
    const lanternGlassMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    const lanternCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), lanternGlassMat);
    lanternCore.position.set(-0.34, 1.68, 0.34);
    guardGroup.add(lanternCore);
    const lanternHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.68),
      new THREE.MeshBasicMaterial({
        color: 0xffb703,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    lanternHalo.rotation.x = -Math.PI / 2;
    lanternHalo.position.set(0, 0.04, 0.2);
    guardGroup.add(lanternHalo);
    this.patrolGuardGroup = guardGroup;
    this.villageHubGroup.add(guardGroup);

    void Promise.all([loadRealGlb('hero_knight_npc'), loadKayKitAnimationClips()]).then(([gltf, clips]) => {
      if (!gltf) return;
      const inst = instantiateNormalizedGlb(gltf, {
        targetHeight: WORLD_SCALE_METRICS.FELLOW_PLAYER + 0.06,
        rimProfile: 'FELLOW',
        isSkinned: true,
      });
      guardGroup.add(inst.wrapper);
      attachWeaponsToKayKitBones(inst.modelRoot, 'weapon_sword', null, 'FELLOW');
      const ctrl = new GlbSkeletalAnimController(inst.modelRoot, clips);
      this.patrolGuardAnim = ctrl;
      ctrl.playState('WALK', false, 0.016);
      noteActiveGlb('rig', 1);
    });

    this.villageHubGroup.add(tavernGroup);
    this.islandGroup.add(this.villageHubGroup);

    // 13A-bis. Bespoke Westfall Golden Wheat Fields, Hay Bales & Frontier Windmill (GPU InstancedMesh batched!)
    const wheatMat = makeSotaMaterial(0xe3a832, 0.86, 0.02, 'CLOTH', undefined, 0, 'PROP');
    const hayMat = makeSotaMaterial(0xd1952c, 0.9, 0.02, 'WOOD', undefined, 0, 'PROP');
    const fenceMat = makeSotaMaterial(0x6c4626, 0.88, 0.04, 'WOOD_CRACK', undefined, 0, 'PROP');
    const wheatGeo = new THREE.ConeGeometry(0.46, 1.18, 6);
    wheatGeo.translate(0, 0.58, 0);
    const wheatAnchors: Array<[number, number, number]> = [
      [-7.4, -6.2, 1.25], [-5.8, -6.8, 1.15], [-4.2, -6.9, 1.2],
      [-7.8, -3.8, 1.15], [-6.6, -4.4, 1.05], [5.4, -6.6, 1.22],
      [6.8, -5.8, 1.18], [7.8, -4.6, 1.08], [4.2, -7.2, 1.12],
      [-6.8, 4.4, 1.15], [-5.4, 5.2, 1.08], [6.2, 4.2, 1.16], [7.2, 3.0, 1.08],
    ];
    const wheatInst = new THREE.InstancedMesh(wheatGeo, wheatMat, wheatAnchors.length * 3);
    wheatInst.castShadow = true;
    let wIdx = 0;
    for (const [wx, wz, ws] of wheatAnchors) {
      for (let k = 0; k < 3; k++) {
        _dummy.position.set(wx + (k - 1) * 0.44, 0, wz + (k % 2) * 0.36);
        _dummy.rotation.set(0, k * 1.1, 0);
        _dummy.scale.set(ws, ws * (0.88 + k * 0.12), ws);
        _dummy.updateMatrix();
        wheatInst.setMatrixAt(wIdx++, _dummy.matrix);
      }
    }
    wheatInst.instanceMatrix.needsUpdate = true;
    wheatInst.computeBoundingSphere();
    this.setpieceWestfall.add(wheatInst);

    const hayCoords: Array<[number, number, number]> = [
      [-4.8, -5.2, 0.4], [5.2, -5.4, -0.5], [-3.4, -6.2, 0.9], [6.4, -3.6, 0.2],
    ];
    const hayInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.58, 0.58, 0.96, 10), hayMat, hayCoords.length);
    hayInst.castShadow = true;
    for (let i = 0; i < hayCoords.length; i++) {
      const [hx, hz, ry] = hayCoords[i];
      _dummy.position.set(hx, 0.54, hz);
      _dummy.rotation.set(0, ry, Math.PI / 2);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      hayInst.setMatrixAt(i, _dummy.matrix);
    }
    hayInst.instanceMatrix.needsUpdate = true;
    hayInst.computeBoundingSphere();
    this.setpieceWestfall.add(hayInst);

    const fencePostInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 1.0, 0.15), fenceMat, 7);
    for (let f = -3; f <= 3; f++) {
      _dummy.position.set(f * 1.8, 0.5, -7.8);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      fencePostInst.setMatrixAt(f + 3, _dummy.matrix);
    }
    fencePostInst.instanceMatrix.needsUpdate = true;
    fencePostInst.computeBoundingSphere();
    this.setpieceWestfall.add(fencePostInst);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.11, 0.08), fenceMat);
    rail.position.set(0, 0.72, -7.8);
    this.setpieceWestfall.add(rail);
    void loadRealGlb('prop_windmill').then((gltf) => {
      if (!gltf) return;
      const inst = instantiateNormalizedGlb(gltf, {
        targetHeight: WORLD_SCALE_METRICS.BUILDING_WINDMILL_HEIGHT * 1.15,
        rimProfile: 'PROP',
        rotationY: 0.48,
      });
      inst.wrapper.position.set(-5.8, 0, -8.4);
      this.setpieceWestfall.add(inst.wrapper);
    });
    this.setpieceWestfall.visible = false;
    this.islandGroup.add(this.setpieceWestfall);

    // 13B. Calm Deep Forest Brook (dark translucent cerulean-teal water, muddy bank shoulders, mossy cobblestones, cattail reeds & hewn stone bridge piers!)
    const bankMudMat = makeSotaMaterial(0x4b3f30, 0.94, 0.02, 'STONE_MOSS', undefined, 0, 'PROP');
    const pebbleMat = makeSotaMaterial(0x6c726c, 0.86, 0.06, 'STONE_MOSS', undefined, 0, 'PROP');
    const reedStemMat = makeSotaMaterial(0x2d5e34, 0.84, 0.02, 'CLOTH', undefined, 0, 'PROP');
    const cattailHeadMat = makeSotaMaterial(0x52311c, 0.9, 0.02, 'WOOD', undefined, 0, 'PROP');

    // Earthen riverbed trough + sloping mud banks underneath the water plane so banks blend softly into grass!
    const bankBedGeo = new THREE.PlaneGeometry(23.4, 3.05);
    bankBedGeo.rotateX(-Math.PI / 2);
    const bankBedMesh = new THREE.Mesh(bankBedGeo, bankMudMat);
    bankBedMesh.position.set(0.4, 0.012, 8.95);
    bankBedMesh.rotation.y = 0.08;
    bankBedMesh.receiveShadow = true;
    this.islandGroup.add(bankBedMesh);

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
          // Gentle two-layer woodland stream current ripples (no blinding white zigzag foam!)
          float w1 = sin(vUv.x * 20.0 - uTime * 1.85 + sin(vUv.y * 9.0 + uTime * 0.7)) * 0.5 + 0.5;
          float w2 = sin(vUv.x * 34.0 - uTime * 2.4 - vUv.y * 14.0) * 0.5 + 0.5;
          float ripple = w1 * 0.62 + w2 * 0.38;
          // Serene translucent forest brook: mossy shallow rim -> calm cerulean-teal midstream
          float depthProfile = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.68, vUv.y);
          float bankShadow = mix(0.72, 1.0, depthProfile);
          float glint = smoothstep(0.80, 0.97, ripple) * 0.20 * depthProfile;
          vec3 deepCol = uColor * 0.85;
          vec3 midCol = uColor * 1.52;
          vec3 col = mix(deepCol, midCol, ripple * 0.52 + depthProfile * 0.42) * bankShadow + vec3(0.68, 0.88, 0.96) * glint;
          float edgeAlpha = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
          gl_FragColor = vec4(col, edgeAlpha * 0.78);
        }
      `,
    });
    const brookGeo = new THREE.PlaneGeometry(23.2, 2.28);
    brookGeo.rotateX(-Math.PI / 2);
    const brookMesh = new THREE.Mesh(brookGeo, this.waterMat);
    brookMesh.position.set(0.4, 0.032, 8.95);
    brookMesh.rotation.y = 0.08;
    brookMesh.renderOrder = 2;
    this.islandGroup.add(brookMesh);

    // Mossy rounded river cobblestones + emerald cattail reed clumps framing BOTH riverbanks!
    const cobbleGeo = new THREE.DodecahedronGeometry(0.22, 1);
    const cobbles = new THREE.InstancedMesh(cobbleGeo, pebbleMat, 52);
    let cIdx = 0;
    for (let s = 0; s < 26; s++) {
      const rx = -10.2 + s * 0.82;
      if (Math.abs(rx - 1.2) < 1.65) continue; // clear under bridge
      const brookCenterZ = 8.95 - (rx - 0.4) * 0.08;
      for (const side of [-1, 1]) {
        if (cIdx >= 52) break;
        const cz = brookCenterZ + side * (1.14 + ((s * 7) % 5) * 0.06);
        const sc = 0.65 + ((s * 13 + (side > 0 ? 3 : 0)) % 7) * 0.14;
        _dummy.position.set(rx + ((s % 3) - 1) * 0.14, 0.06 * sc, cz);
        _dummy.rotation.set(0.2 * side, s * 0.9, 0.15);
        _dummy.scale.set(sc * 1.35, sc * 0.58, sc * 1.05);
        _dummy.updateMatrix();
        cobbles.setMatrixAt(cIdx, _dummy.matrix);
        _color.setHex(s % 3 === 0 ? 0x5c6858 : 0x706c64);
        cobbles.setColorAt(cIdx, _color);
        cIdx += 1;
      }
    }
    cobbles.count = cIdx;
    cobbles.instanceMatrix.needsUpdate = true;
    if (cobbles.instanceColor) cobbles.instanceColor.needsUpdate = true;
    this.islandGroup.add(cobbles);

    // Clustered Riverbank Emerald Reeds & Cattails (2 InstancedMeshes instead of 49 separate draw calls!)
    const reedSpots: Array<[number, number]> = [
      [-8.6, 1], [-6.2, -1], [-3.8, 1], [-1.4, -1], [4.1, -1], [6.4, 1], [8.8, -1],
    ];
    const reedStemGeo = getSharedCylinderGeo(0.018, 0.028, 0.88, 5);
    const cattailGeo = getSharedCylinderGeo(0.036, 0.036, 0.22, 6);
    const reedStemsInst = new THREE.InstancedMesh(reedStemGeo, reedStemMat, reedSpots.length * 5);
    const cattailHeadsInst = new THREE.InstancedMesh(cattailGeo, cattailHeadMat, reedSpots.length * 2);
    let stemIdx = 0;
    let headIdx = 0;
    for (const [rx, side] of reedSpots) {
      const brookCenterZ = 8.95 - (rx - 0.4) * 0.08;
      const baseZ = brookCenterZ + side * 1.16;
      for (let r = 0; r < 5; r++) {
        const a = (r / 5) * Math.PI * 2;
        const hSc = 0.72 + (r % 3) * 0.22;
        _dummy.position.set(rx + Math.cos(a) * 0.16, 0.02 + 0.42 * hSc, baseZ + Math.sin(a) * 0.16);
        _dummy.rotation.set(Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18);
        _dummy.scale.set(1, hSc, 1);
        _dummy.updateMatrix();
        reedStemsInst.setMatrixAt(stemIdx++, _dummy.matrix);
        if (r < 2) {
          _dummy.position.set(rx + Math.cos(a) * 0.22, 0.02 + 0.72 * hSc, baseZ + Math.sin(a) * 0.22);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          cattailHeadsInst.setMatrixAt(headIdx++, _dummy.matrix);
        }
      }
    }
    reedStemsInst.instanceMatrix.needsUpdate = true;
    reedStemsInst.computeBoundingSphere();
    cattailHeadsInst.instanceMatrix.needsUpdate = true;
    cattailHeadsInst.computeBoundingSphere();
    this.islandGroup.add(reedStemsInst);
    this.islandGroup.add(cattailHeadsInst);

    // Authentic Kenney Wooden Arch Footbridge spanning the forest brook
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(1.2, -0.04, 8.95);
    bridgeGroup.rotation.y = 0.08;
    const bridgeFallback = new THREE.Group();
    bridgeGroup.add(bridgeFallback);
    const plankGeo = getSharedBoxGeo(2.14, 0.12, 0.38);
    for (let p = -3; p <= 3; p++) {
      const plank = new THREE.Mesh(plankGeo, timberMat);
      const archY = Math.cos((p / 3.5) * (Math.PI / 2)) * 0.28;
      plank.position.set(0, archY, p * 0.44);
      plank.castShadow = true;
      bridgeFallback.add(plank);
    }
    void loadRealGlb('prop_bridge_wood').then((gltf) => {
      if (!gltf) return;
      const inst = instantiateNormalizedGlb(gltf, {
        targetHeight: 1.08,
        rimProfile: 'PROP',
        rotationY: Math.PI / 2,
        // Override pale cream bridge material with warm hand-painted dark Warcraft oak timber
        overrideColorHex: 0x623d1e,
      });
      inst.wrapper.scale.set(1.28, 0.94, 1.48);
      bridgeFallback.visible = false;
      bridgeGroup.add(inst.wrapper);
      noteActiveGlb('prop', 1);
    });
    this.islandGroup.add(bridgeGroup);

    // 4 Sculpted Wrought-Iron & Oak Warcraft Street Lantern Posts framing the plaza & bridge
    const lanternPositions: Array<[number, number]> = [
      [-6.8, -5.8],
      [6.4, -5.6],
      [-0.6, 7.2],
      [3.1, 7.2],
    ];
    for (const [lx, lz] of lanternPositions) {
      const lg = new THREE.Group();
      lg.position.set(lx, 0, lz);
      const lPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.34, 6), stoneBaseMat);
      lPlinth.position.y = 0.17;
      lg.add(lPlinth);
      const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 2.45, 8), ironPropMat);
      lPost.position.y = 1.38;
      lPost.castShadow = true;
      lg.add(lPost);
      const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.065, 0.065), ironPropMat);
      lArm.position.set(0.26, 2.52, 0);
      lg.add(lArm);
      const lScroll = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 10, Math.PI * 0.75), ironPropMat);
      lScroll.position.set(0.14, 2.34, 0);
      lScroll.rotation.z = -0.35;
      lg.add(lScroll);
      const lGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
      this.lanternGlowMats.push(lGlowMat);
      const lGlobe = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 1), lGlowMat);
      lGlobe.position.set(0.48, 2.24, 0);
      lg.add(lGlobe);
      // Forged lantern cage frame
      const lCage = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.34, 6, 1, true), ironPropMat);
      lCage.material.wireframe = false;
      lCage.position.set(0.48, 2.24, 0);
      lCage.scale.set(0.14, 1.0, 0.14);
      lg.add(lCage);
      const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 6), ironPropMat);
      lCap.position.set(0.48, 2.46, 0);
      lg.add(lCap);
      this.islandGroup.add(lg);
    }

    // 14. Interactive Alliance Quest Giver NPC (Marshal Rowan) with hovering golden '!' / '?'
    this.questGiver = createQuestGiverRig(this.shadowTex);
    this.questGiver.root.position.set(-5.8, 0, 5.4);
    this.questGiver.root.rotation.y = 0.75;
    this.islandGroup.add(this.questGiver.root);

    // 15. 3D Command Rally Banner & Pillar 1 Red Directional Target-Lock Disc (4 Inward Arrows!)
    this.rallyBanner = createRallyBannerMesh();
    this.scene.add(this.rallyBanner.group);

    this.hardTargetRing = new THREE.Group();
    this.hardTargetRing.position.y = 0.045;
    const targetRedMat = new THREE.MeshBasicMaterial({
      color: 0xff2a3c,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const baseRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.12, 32), targetRedMat);
    baseRing.rotation.x = -Math.PI / 2;
    this.hardTargetRing.add(baseRing);
    const outerPulse = new THREE.Mesh(
      new THREE.RingGeometry(1.22, 1.3, 32),
      new THREE.MeshBasicMaterial({
        color: 0xff6b6b,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    outerPulse.rotation.x = -Math.PI / 2;
    this.hardTargetRing.add(outerPulse);
    // 4 sculpted inward-pointing crimson chevron arrows orbiting around the locked target
    const arrowGeo = new THREE.ConeGeometry(0.18, 0.36, 4);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const arrow = new THREE.Mesh(arrowGeo, targetRedMat);
      arrow.position.set(Math.cos(a) * 1.44, 0.04, Math.sin(a) * 1.44);
      arrow.rotation.z = Math.PI / 2;
      arrow.rotation.y = -a + Math.PI;
      this.hardTargetRing.add(arrow);
    }
    this.hardTargetRing.visible = false;
    this.scene.add(this.hardTargetRing);

    // 16. Pillar 4: 3D Campfire Safe Respite Camp (Central Crackling Brazier + Blacksmith Anvil & Forge + Merchant Supply Wagon!)
    this.buildCampRespiteProps(stoneBaseMat, timberMat, ironPropMat, roofTrimMat);
  }

  private buildCampRespiteProps(
    stoneMat: THREE.MeshStandardMaterial,
    woodMat: THREE.MeshStandardMaterial,
    ironMat: THREE.MeshStandardMaterial,
    brassMat: THREE.MeshStandardMaterial,
  ): void {
    this.campRespiteGroup.visible = false;
    this.campRespiteGroup.name = 'CampfireSafeRespiteProps';

    // A. Central Warm Crackling Camp Bonfire (Quaternius prop_bonfire.glb + real warm point light)
    const brazierGroup = new THREE.Group();
    brazierGroup.position.set(-3.2, 0, 1.6);
    const campGlowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 28),
      new THREE.MeshBasicMaterial({
        color: 0xff9b3d,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      }),
    );
    campGlowDisc.rotation.x = -Math.PI / 2;
    campGlowDisc.position.y = 0.03;
    brazierGroup.add(campGlowDisc);

    const bonfireFallback = new THREE.Group();
    brazierGroup.add(bonfireFallback);
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.25, 6), woodMat);
      log.position.y = 0.18;
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i * Math.PI) / 4;
      bonfireFallback.add(log);
    }
    const flameColors = [0xff5e00, 0xffa600, 0xfff39c];
    for (let i = 0; i < 3; i++) {
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.36 - i * 0.08, 1.1 - i * 0.16, 6),
        new THREE.MeshBasicMaterial({ color: flameColors[i] }),
      );
      flame.position.set((i - 1) * 0.09, 0.58 + i * 0.08, (i % 2) * 0.06);
      bonfireFallback.add(flame);
      this.campRespiteFlames.push(flame);
    }
    void loadRealGlb('prop_bonfire').then((gltf) => {
      if (!gltf) return;
      const inst = instantiateNormalizedGlb(gltf, { targetHeight: 1.45, rimProfile: 'PROP' });
      bonfireFallback.visible = false;
      brazierGroup.add(inst.wrapper);
      noteActiveGlb('prop', 1);
    });
    void loadRealGlb('prop_tent').then((gltf) => {
      if (!gltf) return;
      const inst = instantiateNormalizedGlb(gltf, { targetHeight: 2.35, rimProfile: 'PROP', rotationY: -0.55 });
      inst.wrapper.position.set(-0.6, 0, 4.1);
      this.campRespiteGroup.add(inst.wrapper);
      noteActiveGlb('prop', 1);
    });
    this.campRespiteLight = new THREE.PointLight(0xff8c2b, 1.45, 11, 1.7);
    this.campRespiteLight.position.set(0, 1.65, 0);
    brazierGroup.add(this.campRespiteLight);
    this.campRespiteGroup.add(brazierGroup);

    // B. Field Blacksmith Anvil, Coal Hearth & Weapon Rack at (-6.0, 0, 2.8)
    const smithGroup = new THREE.Group();
    smithGroup.position.set(-6.0, 0, 2.8);
    smithGroup.rotation.y = 0.5;
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.62, 10), woodMat);
    stump.position.y = 0.31;
    stump.castShadow = true;
    smithGroup.add(stump);
    const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.34), ironMat);
    anvilBase.position.y = 0.72;
    anvilBase.castShadow = true;
    smithGroup.add(anvilBase);
    const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.44, 6), ironMat);
    anvilHorn.rotation.z = -Math.PI / 2;
    anvilHorn.position.set(0.46, 0.76, 0);
    smithGroup.add(anvilHorn);
    const forgeHearth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.82), stoneMat);
    forgeHearth.position.set(-1.1, 0.36, -0.35);
    forgeHearth.castShadow = true;
    smithGroup.add(forgeHearth);
    const forgeCoals = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.14, 0.56),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f }),
    );
    forgeCoals.position.set(-1.1, 0.75, -0.35);
    smithGroup.add(forgeCoals);
    this.campRespiteGroup.add(smithGroup);

    // C. Covered Traveling Merchant Supply Wagon at (-0.6, 0, 4.1)
    const wagonGroup = new THREE.Group();
    wagonGroup.position.set(-0.6, 0, 4.1);
    wagonGroup.rotation.y = -0.42;
    const canvasMat = makeSotaMaterial(0xe6dcc5, 0.9, 0.02, 'CLOTH', undefined, 0, 'PROP');
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.46, 1.38), woodMat);
    bed.position.y = 0.78;
    bed.castShadow = true;
    wagonGroup.add(bed);
    // Arched canvas wagon canopy
    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.76, 2.28, 12, 1, false, 0, Math.PI),
      canvasMat,
    );
    canopy.rotation.z = Math.PI / 2;
    canopy.position.set(0, 1.02, 0);
    canopy.castShadow = true;
    wagonGroup.add(canopy);
    // 4 spoked iron-rimmed wagon wheels
    for (const [wx, wz] of [[-0.82, 0.76], [0.82, 0.76], [-0.82, -0.76], [0.82, -0.76]]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 6, 14), ironMat);
      wheel.position.set(wx, 0.42, wz);
      wheel.castShadow = true;
      wagonGroup.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 8), brassMat);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(wx, 0.42, wz);
      wagonGroup.add(hub);
    }
    // Merchant supply barrel + hanging brass lantern at rear of wagon
    const supplyBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.62, 10), woodMat);
    supplyBarrel.position.set(1.42, 0.31, 0.34);
    supplyBarrel.castShadow = true;
    wagonGroup.add(supplyBarrel);
    const wagonLantern = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd166 }),
    );
    wagonLantern.position.set(-1.26, 1.48, 0.58);
    wagonGroup.add(wagonLantern);
    this.campRespiteGroup.add(wagonGroup);

    this.scene.add(this.campRespiteGroup);
  }

  /**
   * Initializes GPU-instanced contact shadows, hero resonance auras, and pre-pooled loot sky-beams
   * so high-crowd combat never triggers runtime ShaderMaterial creation or per-unit shadow draw calls.
   */
  private initBatchedVisualPools(): void {
    // 1. Unified Batched Contact Shadow InstancedMesh (1 draw call for up to 64 heroes + enemies + fellows!)
    const shadowGeo = new THREE.CircleGeometry(1.0, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this.batchedShadowMesh = new THREE.InstancedMesh(shadowGeo, shadowMat, this.maxBatchedShadows);
    this.batchedShadowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.batchedShadowMesh.frustumCulled = false;
    this.batchedShadowMesh.count = 0;
    this.batchedShadowMesh.visible = false;
    this.batchedShadowMesh.renderOrder = 1;
    this.scene.add(this.batchedShadowMesh);

    // 2. Unified Batched Hero Gear Resonance Rings & Orbiting Crystals (2 draw calls total for entire 5-man party!)
    this.resonanceRingGeo.rotateX(-Math.PI / 2);
    const resRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.batchedResonanceRings = new THREE.InstancedMesh(this.resonanceRingGeo, resRingMat, 8);
    this.batchedResonanceRings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.batchedResonanceRings.frustumCulled = false;
    this.batchedResonanceRings.count = 0;
    this.batchedResonanceRings.visible = false;
    this.batchedResonanceRings.renderOrder = 3;
    _color.setHex(0xfde047);
    for (let i = 0; i < 8; i++) this.batchedResonanceRings.setColorAt(i, _color);
    if (this.batchedResonanceRings.instanceColor) {
      this.batchedResonanceRings.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.batchedResonanceRings.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.batchedResonanceRings);

    const resOrbMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.batchedResonanceOrbs = new THREE.InstancedMesh(getSharedOctaGeo(0.085, 0), resOrbMat, 32);
    this.batchedResonanceOrbs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.batchedResonanceOrbs.frustumCulled = false;
    this.batchedResonanceOrbs.count = 0;
    this.batchedResonanceOrbs.visible = false;
    this.batchedResonanceOrbs.renderOrder = 4;
    for (let i = 0; i < 32; i++) this.batchedResonanceOrbs.setColorAt(i, _color);
    if (this.batchedResonanceOrbs.instanceColor) {
      this.batchedResonanceOrbs.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.batchedResonanceOrbs.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.batchedResonanceOrbs);

    // 3. Pre-Allocated Loot Sky-Beam Pool (8 slots, zero runtime shader compile / scene.add / dispose!)
    for (let i = 0; i < 8; i++) {
      const mat = createLootPillarMaterial('EPIC');
      const mesh = new THREE.Mesh(this.lootBeamGeo, mat);
      mesh.renderOrder = 8;
      mesh.visible = false;
      this.scene.add(mesh);
      this.lootBeamPool.push({ mesh, mat, age: 0, maxAge: 4.2, active: false });
    }
  }

  private applyQualityPreset(preset: GraphicsQualityPreset): void {
    this.appliedQualityPreset = preset;
    this.currentBudget = getQualityBudget(preset);
    const budget = this.currentBudget;

    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, budget.pixelRatioCap),
    );
    const shadowsOn = budget.enableShadows && !this.isSoftwareGl;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunLight.castShadow = shadowsOn;
    this.bloomPipeline?.setEnabled(budget.enableBloom);
    if (this.volumetricFog) this.volumetricFog.group.visible = budget.enableVolumetricFog;
    if (this.cathedralRays) this.cathedralRays.group.visible = budget.enableVolumetricFog;
    this.interactiveGrass?.setDensityRatio(budget.grassVisibleRatio);
    if (this.motesInstanced) {
      this.motesInstanced.count = Math.max(
        6,
        Math.floor(this.moteOffsets.length * budget.ambientMoteVisibleRatio),
      );
    }
  }

  private getTreeFoliageHex(theme: RealmTheme, isOak: boolean): number {
    if (theme === 'WESTFALL') return isOak ? 0xdca038 : 0xc88628;
    if (theme === 'STRANGLETHORN') return isOak ? 0x217044 : 0x165a3c;
    if (theme === 'FROSTPEAK') return isOak ? 0xc4d8e5 : 0x9fc2d8;
    return isOak ? 0x45742c : 0x26592c;
  }

  private applyTheme(theme: RealmTheme): void {
    if (theme === this.activeTheme) return;
    this.activeTheme = theme;
    const pal = THEME_PALETTES[theme];
    const atmo = BIOME_ATMOSPHERE_PROFILES[theme] ?? BIOME_ATMOSPHERE_PROFILES.SUNSPIRE;

    this.scene.background = new THREE.Color(pal.skyHex);
    this.scene.fog = new THREE.FogExp2(atmo.fogHex, atmo.fogDensity);
    if (this.skyMat) {
      this.skyMat.uniforms.uZenith.value.setHex(pal.skyZenith);
      this.skyMat.uniforms.uHorizon.value.setHex(pal.skyHorizon);
      this.skyMat.uniforms.uSunGlow.value.setHex(pal.sunGlow);
    }
    if (this.sunbeamMat) {
      this.sunbeamMat.uniforms.uColor.value.setHex(pal.sunGlow);
    }
    if (this.waterMat) {
      const biomeWaterHex =
        theme === 'ASHEN' || theme === 'MOLTEN' || theme === 'DRAGONSPINE'
          ? 0xe84a0c
          : theme === 'FROSTPEAK' || theme === 'FROSTCROWN'
            ? 0x8ccce8
            : theme === 'STRANGLETHORN' || theme === 'ZIGGURAT'
              ? 0x1b7c64
              : pal.waterColor;
      this.waterMat.uniforms.uColor.value.setHex(biomeWaterHex);
    }
    this.sunLight.color.setHex(pal.sunColor);
    this.sunLight.intensity = pal.sunIntensity * 0.62;
    this.hemiLight.color.setHex(pal.hemiSky);
    this.hemiLight.groundColor.setHex(pal.hemiGround);
    this.rimLight.color.setHex(atmo.rimLightHex);
    this.rimLight.intensity = atmo.rimLightIntensity;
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
    this.villageHubGroup.visible = theme === 'SUNSPIRE';
    this.setpieceWestfall.visible = theme === 'WESTFALL';
    this.setpieceZiggurat.visible = theme === 'STRANGLETHORN' || theme === 'ZIGGURAT';
    this.setpieceGlacier.visible = theme === 'FROSTPEAK' || theme === 'FROSTCROWN';
    this.setpieceVolcanic.visible = theme === 'ASHEN' || theme === 'MOLTEN' || theme === 'DRAGONSPINE';
    this.setpieceDungeon.visible =
      theme === 'IRONDEEP' || theme === 'ZIGGURAT' || theme === 'FROSTCROWN' || theme === 'MOLTEN';

    // Dynamically re-tint all loaded GLB forest canopies to match each zone's unmistakable Warcraft biome palette!
    for (const entry of this.glbTreeFoliageMats) {
      entry.mat.color.setHex(this.getTreeFoliageHex(theme, entry.isOak));
    }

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
    this.cathedralRays?.applyTheme(theme);
    this.volumetricFog?.applyTheme(theme);
    this.worldHorizon?.applyTheme(theme);
  }

  private processSimEvents(events: SimEvent[], snapshot: SimSnapshot): void {
    const lang = renderBridge.lang;
    const unitMap = this._unitMap;
    unitMap.clear();
    for (const u of snapshot.party) unitMap.set(u.id, u);
    for (const u of snapshot.enemies) unitMap.set(u.id, u);

    // Reset per-frame high-crowd VFX allowance & cap burst replay on tab-return
    resetFrameVfxAllowance(this._vfxAllowance);
    const budget = this.crowdBudget;
    const maxReplay = budget.tier === 'EXTREME_SWARM' ? 18 : budget.tier === 'HIGH_CROWD' ? 26 : 36;
    const startIdx = events.length > maxReplay ? events.length - maxReplay : 0;
    for (let evIdx = startIdx; evIdx < events.length; evIdx++) {
      const ev = events[evIdx];
      if (ev.type === 'DAMAGE') {
        const srcRig = this.rigs.get(ev.sourceId);
        const tgtRig = this.rigs.get(ev.targetId);
        const srcUnit = unitMap.get(ev.sourceId);
        const tgtUnit = unitMap.get(ev.targetId);

        srcRig?.triggerAttackSwing();

        if (tgtRig && !ev.isDodge) {
          tgtRig.triggerHitFlash();
          if (srcUnit && tgtUnit) {
            const kdx = tgtUnit.pos.x - srcUnit.pos.x;
            const kdz = tgtUnit.pos.z - srcUnit.pos.z;
            tgtRig.triggerHitRecoil(kdx, kdz, ev.isCrit ? 0.54 : tgtUnit.isPlayer ? 0.16 : 0.28);
          }
        }

        const isPriorityEvent = Boolean(
          ev.isCrit ||
            ev.isAoE ||
            ev.skillId === 'pyroblast' ||
            ev.skillId === 'fireball' ||
            ev.skillId === 'frost_nova' ||
            srcUnit?.isBoss ||
            tgtUnit?.isBoss,
        );
        const allowDamageVfx = consumeVfxEventAllowance(
          this._vfxAllowance,
          budget,
          isPriorityEvent ? 'CRITICAL' : 'NORMAL_DAMAGE',
        );

        if (srcUnit && tgtUnit && allowDamageVfx) {
          if (ev.school !== 'PHYSICAL') {
            const isMajorSpell =
              ev.isCrit || ev.isAoE || ev.skillId === 'pyroblast' || ev.skillId === 'fireball' || ev.skillId === 'frost_nova';
            const allowProjectile =
              isMajorSpell ||
              consumeVfxEventAllowance(this._vfxAllowance, budget, 'NON_CRIT_PROJECTILE');
            if (allowProjectile) {
              this.cinematicVfx.launchLitSpellProjectile(
                { x: srcUnit.pos.x, y: 1.38, z: srcUnit.pos.z },
                tgtUnit.pos,
                ev.school,
                {
                  arcHeight: ev.skillId === 'pyroblast' ? 2.5 : isMajorSpell ? 1.65 : 1.05,
                  duration: isMajorSpell ? 0.32 : 0.25,
                  craterRadius: ev.isAoE ? 2.75 : isMajorSpell ? 2.05 : 1.5,
                  scale: ev.skillId === 'pyroblast' ? 1.48 : ev.isCrit ? 1.28 : 0.96,
                },
              );
            }
            if (
              (ev.isCrit || (budget.enableSecondaryLightning && (ev.school === 'ARCANE' || ev.school === 'NATURE')))
            ) {
              this.vfx.spawnLightningArc(
                srcUnit.pos,
                tgtUnit.pos,
                ev.school === 'FIRE' ? 0xff9f43 : ev.school === 'HOLY' ? 0xffe066 : 0x7dd3fc,
              );
            }
          } else if (srcUnit.attackRange > 4) {
            if (ev.isCrit || consumeVfxEventAllowance(this._vfxAllowance, budget, 'NON_CRIT_PROJECTILE')) {
              this.vfx.spawnProjectile(srcUnit.pos, tgtUnit.pos, ev.school, Boolean(ev.isCrit));
            }
          } else {
            // Dynamic Glowing Weapon Slash Arc Ribbon on melee hits & crits (GPU Instanced!)
            const slashCol = ev.isCrit
              ? 0xffd75e
              : srcUnit.isPlayer
              ? 0xfff0c2
              : 0xff5a5a;
            this.vfx.spawnSlashArc(srcUnit.pos, tgtUnit.pos, slashCol, Boolean(ev.isCrit));
          }
        }

        if (ev.isAoE && tgtUnit && ev.school === 'PHYSICAL') {
          this.vfx.spawnRing(tgtUnit.pos, 0xf4a261, 3.6, 0.42);
        }

        if (tgtUnit && !ev.isDodge) {
          const allowBurst =
            ev.isCrit || consumeVfxEventAllowance(this._vfxAllowance, budget, 'IMPACT_BURST');
          if (allowBurst) {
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
            this.vfx.spawnBurst(tgtUnit.pos, burstColor, ev.isCrit ? 18 : 6, ev.isCrit ? 3.8 : 2.1);
          }
          if (ev.isCrit && srcUnit?.isPlayer) {
            const isHeavyMelee = ev.school === 'PHYSICAL' && srcUnit.attackRange <= 4;
            this.cameraTrauma = Math.min(1, this.cameraTrauma + (isHeavyMelee ? 0.36 : 0.24));
            this.hitstopTimer = Math.max(this.hitstopTimer, isHeavyMelee ? 0.055 : 0.032);
            const pan = Math.max(-0.85, Math.min(0.85, tgtUnit.pos.x / 10));
            if (isHeavyMelee) {
              this.vfx.spawnRing(tgtUnit.pos, 0xffd100, 2.5, 0.34);
              spatialAudio.playSteelClang(pan, true);
            } else {
              spatialAudio.playSpellImpact(ev.school, pan);
            }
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
          this.vfx.spawnInterruptShatter(tgtUnit.pos);
        }
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
        if (ev.sourceId) {
          this.fctLayer.triggerPartySpeech(
            ev.sourceId,
            lang === 'zh' ? '脚踢已断，漂亮！' : 'Kick landed!',
            2.4,
          );
        }
        if (tgtRig) {
          this.fctLayer.spawnText(
            { x: tgtRig.root.position.x, y: tgtRig.heightOffset + 0.45, z: tgtRig.root.position.z },
            t(lang, 'fctInterrupted'),
            '#38bdf8',
            { isCrit: true, sizePx: 18, duration: 1.3 },
          );
        }
      } else if (ev.type === 'TAUNT') {
        const srcUnit = unitMap.get(ev.sourceId);
        const tgtRig = this.rigs.get(ev.targetId);
        const tgtUnit = unitMap.get(ev.targetId);
        if (srcUnit && tgtUnit) {
          this.vfx.spawnTauntChain(srcUnit.pos, tgtUnit.pos);
        } else if (tgtUnit) {
          this.vfx.spawnRing(tgtUnit.pos, 0xf97316, 2.2, 0.42);
        }
        if (srcUnit?.isPlayer) {
          this.fctLayer.triggerPartySpeech(
            srcUnit.id,
            lang === 'zh' ? '怪接稳了，集火骷髅！' : 'Aggro locked—focus Skull!',
            2.6,
          );
        }
        if (tgtRig) {
          this.fctLayer.spawnText(
            { x: tgtRig.root.position.x, y: tgtRig.heightOffset + 0.35, z: tgtRig.root.position.z },
            t(lang, 'fctTaunted'),
            '#fb923c',
            { sizePx: 14, duration: 1.0 },
          );
        }
      } else if (ev.type === 'CC_APPLIED') {
        const tgtUnit = unitMap.get(ev.targetId);
        if (tgtUnit && ev.durationTicks > 0) {
          const ccSchool: DamageSchool =
            ev.skillId === 'freezing_trap' || ev.ccKind === 'ROOT'
              ? 'FROST'
              : ev.skillId === 'sap'
                ? 'SHADOW'
                : 'ARCANE';
          this.cinematicVfx.spawnImpactShockwaveAndCrater(tgtUnit.pos.x, tgtUnit.pos.z, ccSchool, 2.1, true);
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
            `${t(lang, 'fctLevelUp')} ${lang === 'zh' ? `${ev.newLevel}级` : `Lv.${ev.newLevel}`}`,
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
        if (ev.item.rarity === 'RARE' || ev.item.rarity === 'EPIC' || ev.item.rarity === 'LEGENDARY') {
          const lx = 2.2 + (Math.random() - 0.5) * 3.0;
          const lz = (Math.random() - 0.5) * 3.0;
          const beamColorHex =
            ev.item.rarity === 'LEGENDARY'
              ? 0xff8000
              : ev.item.rarity === 'EPIC'
                ? 0xc084fc
                : 0x38bdf8;
          const calloutText =
            ev.item.rarity === 'LEGENDARY'
              ? lang === 'zh'
                ? '★ 传说神兵！'
                : '★ LEGENDARY!'
              : ev.item.rarity === 'EPIC'
                ? lang === 'zh'
                  ? '✦ 史诗掉宝！'
                  : '✦ EPIC LOOT!'
                : '✦';
          this.fctLayer.spawnText(
            { x: lx, y: 2.35, z: lz },
            calloutText,
            RARITY_COLORS[ev.item.rarity],
            {
              sizePx: ev.item.rarity === 'LEGENDARY' ? 20 : ev.item.rarity === 'EPIC' ? 16 : 14,
              isCrit: ev.item.rarity !== 'RARE',
              duration: ev.item.rarity === 'LEGENDARY' ? 1.5 : 1.15,
            },
          );
          this.spawnLootSkyBeam(ev.item.rarity, lx, lz);
          this.vfx.spawnRing({ x: lx, z: lz }, beamColorHex, ev.item.rarity === 'LEGENDARY' ? 3.2 : 2.1, 0.65);
          this.vfx.spawnBurst(
            { x: lx, z: lz },
            beamColorHex,
            ev.item.rarity === 'LEGENDARY' ? 28 : ev.item.rarity === 'EPIC' ? 18 : 10,
            ev.item.rarity === 'LEGENDARY' ? 4.4 : 3.2,
          );
          spatialAudio.playLootBeamChime(ev.item.rarity, Math.max(-0.8, Math.min(0.8, lx / 10)));
        }
      } else if (ev.type === 'RUNE_DROPPED') {
        const beamRarity: ItemRarity = ev.isHighRune ? 'LEGENDARY' : 'RARE';
        const rx = 2.0 + (Math.random() - 0.5) * 2.4;
        const rz = (Math.random() - 0.5) * 2.4;
        this.fctLayer.spawnText(
          { x: rx, y: 2.6, z: rz },
          `◆ ${ev.runeId}`,
          ev.isHighRune ? '#ff8000' : '#f0d078',
          { isCrit: ev.isHighRune, sizePx: 15, duration: 1.2 },
        );
        this.spawnLootSkyBeam(beamRarity, rx, rz);
        spatialAudio.playLootBeamChime(beamRarity, Math.max(-0.8, Math.min(0.8, rx / 10)));
      } else if (ev.type === 'TACTICAL_DASH') {
        this.vfx.spawnDashTrail({ x: ev.fromX, z: ev.fromZ }, { x: ev.toX, z: ev.toZ });
      } else if (ev.type === 'WARBAND_ULTIMATE') {
        const col = ev.kind === 'HEROISM' ? 0xff5a1f : 0xffd75e;
        this.vfx.spawnRing({ x: -1.5, z: 0 }, col, 8.2, 0.85);
        this.vfx.spawnBurst({ x: -1.5, z: 0 }, col, 32, 4.5);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.048);
        if (ev.kind === 'AEGIS_WALL') {
          spatialAudio.playShieldBlock(0);
        } else {
          spatialAudio.playSpellImpact('HOLY', 0);
        }
        const mc = snapshot.party.find((p) => p.isMainCharacter) ?? snapshot.party[0];
        if (mc) {
          this.fctLayer.triggerPartySpeech(
            mc.id,
            ev.kind === 'HEROISM'
              ? lang === 'zh'
                ? '全团爆发，冲锋！'
                : 'Heroism—burn them down!'
              : lang === 'zh'
                ? '圣盾护体，稳住血线！'
                : 'Aegis Wall up—hold the line!',
            2.8,
            true,
          );
        }
        this.fctLayer.spawnText(
          { x: -1.2, y: 3.0, z: 0 },
          ev.label || (ev.kind === 'HEROISM' ? '🔥 +40%' : '🛡 -50%'),
          ev.kind === 'HEROISM' ? '#ff8a4c' : '#ffd75e',
          { isCrit: true, sizePx: 17, duration: 1.25 },
        );
      } else if (ev.type === 'BATTLEFIELD_INTERACT') {
        const col =
          ev.kind === 'TREASURE_CHEST'
            ? 0xffd75e
            : ev.kind === 'ANCIENT_RUNIC_CHEST'
              ? 0x38bdf8
              : ev.kind === 'CARAVAN_RESCUE'
                ? 0x4ade80
                : ev.kind === 'SHRINE_FRENZY'
                  ? 0xff5a1f
                  : ev.kind === 'SHRINE_AEGIS'
                    ? 0x38bdf8
                    : 0x4ade80;
        this.vfx.spawnTreasureBurst({ x: ev.x, z: ev.z }, col);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.3);
      } else if (ev.type === 'WILD_ENCOUNTER_ANNOUNCED') {
        const encCol =
          ev.kind === 'GOLDEN_GOBLIN'
            ? 0xffd75e
            : ev.kind === 'SILVER_RARE_ELITE'
              ? 0xe2e8f0
              : ev.kind === 'RUNIC_CHEST'
                ? 0x38bdf8
                : 0x4ade80;
        const mcRig = this.rigs.get('hero_dawnbringer');
        const fxX = mcRig ? mcRig.root.position.x + 2.5 : 2.5;
        const fxZ = mcRig ? mcRig.root.position.z : 0;
        this.vfx.spawnRing({ x: fxX, z: fxZ }, encCol, 5.2, 0.75);
        this.vfx.spawnBurst({ x: fxX, z: fxZ }, encCol, 24, 4.2);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.28);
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
            '★ +20%',
            '#7dd3fc',
            { isCrit: true, sizePx: 16, duration: 1.0 },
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
        // Pillar 1: Restrained fellow player combat VFX so friendly passersby enrich ambience without cluttering party readability
        const fr = this.fellowRigs.get(ev.fellowId);
        const tgtUnit = unitMap.get(ev.targetId);
        if (fr) {
          fr.rig.triggerAttackSwing();
        }
        if (fr && tgtUnit && this.currentBudget.enableBloom) {
          const srcPos = { x: fr.rig.root.position.x, z: fr.rig.root.position.z };
          if (ev.kind !== 'HEAL_ALLY') {
            this.vfx.spawnProjectile(srcPos, tgtUnit.pos, ev.school, false);
          }
        }
      } else if (ev.type === 'ELEMENTAL_REACTION') {
        const rxCol =
          ev.school === 'FROST' ? 0x38bdf8 : ev.school === 'HOLY' ? 0xfacc15 : 0xff6b2b;
        const rxTextHex =
          ev.school === 'FROST' ? '#7dd3fc' : ev.school === 'HOLY' ? '#fde047' : '#fb923c';
        const rxGlyph = ev.school === 'FROST' ? '❄' : ev.school === 'HOLY' ? '☀' : '🔥';
        this.cinematicVfx.spawnImpactShockwaveAndCrater(ev.x, ev.z, ev.school, 3.4, true);
        this.vfx.spawnBurst({ x: ev.x, z: ev.z }, rxCol, 18, 3.6);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.24);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
        this.fctLayer.spawnText(
          { x: ev.x, y: 2.7, z: ev.z },
          `${rxGlyph} ${ev.damage}!`,
          rxTextHex,
          { isCrit: true, sizePx: 18, duration: 1.05 },
        );
      } else if (ev.type === 'PERFECT_COUNTER_STRIKE') {
        this.cinematicVfx.spawnImpactShockwaveAndCrater(ev.x, ev.z, 'HOLY', 3.6, true);
        this.vfx.spawnBurst({ x: ev.x, z: ev.z }, 0xfde047, 22, 4.2);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.34);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
        this.fctLayer.spawnText(
          { x: ev.x, y: 2.9, z: ev.z },
          `⚡ 2.5x ${ev.damage}`,
          '#fde047',
          { isCrit: true, sizePx: 19, duration: 1.15 },
        );
      } else if (ev.type === 'BOUNTY_COMPLETED') {
        const mc = snapshot.party.find((p) => p.isMainCharacter) ?? snapshot.party[0];
        const bx = mc?.pos.x ?? -2;
        const bz = mc?.pos.z ?? 0;
        this.vfx.spawnTreasureBurst({ x: bx, z: bz }, 0xffd75e);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.2);
        this.fctLayer.spawnText(
          { x: bx, y: 2.9, z: bz },
          `+${ev.rewardGold}g`,
          '#ffd75e',
          { isCrit: true, sizePx: 17, duration: 1.1 },
        );
      } else if (ev.type === 'SYNERGY_UNLOCKED') {
        const mc = snapshot.party.find((p) => p.isMainCharacter) ?? snapshot.party[0];
        if (mc) {
          this.vfx.spawnRing(mc.pos, 0xfacc15, 4.4, 0.65);
        }
      } else if (ev.type === 'BOSS_STAGGER_BREAK') {
        this.cinematicVfx.spawnImpactShockwaveAndCrater(ev.x, ev.z, 'HOLY', 4.6, true);
        this.vfx.spawnBurst({ x: ev.x, z: ev.z }, 0xffd75e, 28, 4.8);
        this.vfx.spawnRing({ x: ev.x, z: ev.z }, 0xf59e0b, 5.2, 0.72);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.06);
        this.fctLayer.spawnText(
          { x: ev.x, y: 3.1, z: ev.z },
          '💥 +50%!',
          '#fde047',
          { isCrit: true, sizePx: 22, duration: 1.4 },
        );
      } else if (ev.type === 'EMPOWERED_PROC_CAST') {
        this.vfx.spawnRing({ x: ev.x, z: ev.z }, 0xfde047, 2.8, 0.48);
        this.vfx.spawnBurst({ x: ev.x, z: ev.z }, 0xfbbf24, 14, 3.0);
        this.fctLayer.spawnText(
          { x: ev.x, y: 2.7, z: ev.z },
          '⚡ +65%',
          '#fef08a',
          { isCrit: true, sizePx: 17, duration: 1.0 },
        );
      } else if (ev.type === 'STANCE_CHANGED') {
        const mc = snapshot.party.find((p) => p.isMainCharacter) ?? snapshot.party[0];
        if (mc) {
          const stHex =
            ev.stance === 'SPEARHEAD' ? 0xf97316 : ev.stance === 'PHALANX' ? 0x38bdf8 : 0xa855f7;
          this.vfx.spawnRing(mc.pos, stHex, 3.8, 0.48);
        }
      }
    }
  }

  private spawnLootSkyBeam(rarity: ItemRarity, x: number, z: number): void {
    // Acquire inactive slot from pre-allocated pool (or recycle oldest — ZERO runtime allocation/shader compile!)
    let slot = this.lootBeamPool.find((b) => !b.active);
    if (!slot) {
      slot = this.lootBeamPool[0];
      for (let i = 1; i < this.lootBeamPool.length; i++) {
        if (this.lootBeamPool[i].age > slot.age) slot = this.lootBeamPool[i];
      }
    }
    const rarityHex =
      rarity === 'LEGENDARY'
        ? 0xff8000
        : rarity === 'EPIC'
          ? 0xa335ee
          : rarity === 'RARE'
            ? 0x0088ff
            : 0x22c55e;
    if (slot.mat.uniforms.uColor) {
      slot.mat.uniforms.uColor.value.setHex(rarityHex);
    }
    if (slot.mat.uniforms.uIntensity) {
      slot.mat.uniforms.uIntensity.value = 0.85;
    }
    if (slot.mat.uniforms.uTime) {
      slot.mat.uniforms.uTime.value = this.elapsedSec;
    }
    slot.mesh.position.set(x, 1.9, z);
    slot.mesh.visible = true;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = rarity === 'LEGENDARY' ? 6.5 : 4.2;
  }

  private syncRigsFromSnapshot(snapshot: SimSnapshot, dt: number): void {
    const targetTheme: RealmTheme =
      snapshot.mode === 'DUNGEON'
        ? DUNGEONS[snapshot.dungeonId]?.theme ?? 'IRONDEEP'
        : getZone(snapshot.zoneId).theme;
    this.applyTheme(targetTheme);

    const allUnits = this._allUnitsScratch;
    allUnits.length = 0;
    for (let i = 0; i < snapshot.party.length; i++) allUnits.push(snapshot.party[i]);
    let activeEnemyCount = 0;
    for (let i = 0; i < snapshot.enemies.length; i++) {
      const e = snapshot.enemies[i];
      allUnits.push(e);
      if (e.hp > 0) activeEnemyCount += 1;
    }
    this.lastActiveEnemyCount = activeEnemyCount;
    const fellows = snapshot.fellowRealm?.players ?? [];
    const totalActors = allUnits.length + fellows.length;

    // Adaptive High-Crowd Render Budget (smoothly scales VFX, lights, anim strides & dynamic shadow count!)
    this.crowdBudget = computeCrowdAdaptiveBudget(
      activeEnemyCount,
      totalActors,
      this.emaFrameMs,
      renderBridge.qualityPreset,
    );
    this.vfx.setParticleScaleFactor(this.crowdBudget.particleScaleFactor);
    this.cinematicVfx.setCrowdLimits(
      this.crowdBudget.cinematicMaxProjectiles,
      this.crowdBudget.cinematicMaxShockwaves,
      this.crowdBudget.cinematicMaxLights,
    );

    const presentIds = this._presentIds;
    presentIds.clear();

    const targetedPlayers = this._targetedPlayers;
    targetedPlayers.clear();
    for (let i = 0; i < snapshot.enemies.length; i++) {
      const enemy = snapshot.enemies[i];
      if (enemy.hp > 0 && enemy.currentTargetId) {
        targetedPlayers.add(enemy.currentTargetId);
      }
    }

    const mcUnit = snapshot.party.find((p) => p.isMainCharacter) ?? snapshot.party[0];
    const focusX = mcUnit ? mcUnit.pos.x : 0;
    const focusZ = mcUnit ? mcUnit.pos.z : 0;
    const hardTargetId = snapshot.manualControl?.hardTargetId ?? null;
    const shadowsEnabled = this.currentBudget.enableShadows && !this.isSoftwareGl;

    let hasCastingBoss = false;
    this.lastKnownPositions.clear();

    const posDamp = 1 - Math.exp(-12 * dt);
    let shadowIdx = 0;
    let resRingIdx = 0;
    let resOrbIdx = 0;
    let enemyShadowRank = 0;
    let unitIndex = 0;

    for (let ui = 0; ui < allUnits.length; ui++) {
      const unit = allUnits[ui];
      unitIndex += 1;
      presentIds.add(unit.id);
      let rig = this.rigs.get(unit.id);
      if (!rig) {
        const enemyPoolKey = !unit.isPlayer ? `${unit.archetypeId ?? unit.name}|${unit.isBoss ? 'B' : 'M'}` : null;
        if (enemyPoolKey) {
          const bucket = this.enemyRigPool.get(enemyPoolKey);
          if (bucket && bucket.length > 0) {
            rig = bucket.pop()!;
            this.pooledEnemyTotal = Math.max(0, this.pooledEnemyTotal - 1);
            rig.root.visible = true;
            rig.shadowDisc.visible = false; // Handled by unified GPU-instanced batchedShadowMesh!
            rig.root.position.set(unit.pos.x, 0, unit.pos.z);
            rig.bodyGroup.rotation.set(0, unit.facing, 0);
            rig.bodyGroup.position.set(0, 0, 0);
            rig.bodyGroup.visible = true;
            rig.isDeadVisual = false;
            rig.deathTimer = 0;
            rig.hitFlashTimer = 0;
            rig.attackSwingTimer = 0;
            rig.pendingAnimDt = 0;
            rig.deathLaunchVx = 0;
            rig.deathLaunchVy = 0;
            rig.deathLaunchVz = 0;
            rig.deathLaunchPosY = 0;
            if (rig.root.userData.unitId !== unit.id) {
              rig.root.userData.unitId = unit.id;
              rig.root.traverse((obj) => {
                obj.userData.unitId = unit.id;
              });
            }
            this.rigPoolKeyByUnitId.set(unit.id, enemyPoolKey);
          }
        }
        if (!rig) {
          rig = proceduralRigAdapter.createRig(unit, this.shadowTex);
          rig.shadowDisc.visible = false; // Handled by unified GPU-instanced batchedShadowMesh!
          if (unit.isPlayer && unit.classId) {
            const { cape, pauldronsGroup } = attachHeroPauldronsAndVerletCape(rig.bodyGroup, unit.classId);
            cape.mesh.position.set(0, 1.32, -0.22);
            if (rig.isRealGlb) {
              pauldronsGroup.visible = false;
            } else {
              rig.onRealGlbMounted = () => {
                pauldronsGroup.visible = false;
              };
            }
            this.heroVerletCapes.set(unit.id, cape);
          } else if (enemyPoolKey) {
            this.rigPoolKeyByUnitId.set(unit.id, enemyPoolKey);
          }
          this.scene.add(rig.root);
        }
        this.rigs.set(unit.id, rig);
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
        const justDied = !rig.isDeadVisual;
        rig.isDeadVisual = true;
        rig.deathTimer = Math.min(1, rig.deathTimer + dt * 2.4);
        if (rig.frostShellMesh) rig.frostShellMesh.visible = false;
        if (unit.isPlayer && rig.soulTombstoneGroup) {
          // Party Heroes rise as a glowing Runic Soul Tombstone + Floating Spirit Wisp (no flattened corpse pancake!)
          rig.bodyGroup.visible = false;
          rig.formationRingGroup.visible = false;
          rig.soulTombstoneGroup.visible = true;
          const riseT = Math.min(1, rig.deathTimer * 1.6);
          rig.soulTombstoneGroup.scale.set(1, 0.35 + riseT * 0.65, 1);
          if (rig.soulWispMesh) {
            rig.soulWispMesh.position.y = 1.54 + Math.sin(this.elapsedSec * 3.1 + rig.root.position.x) * 0.14;
            rig.soulWispMesh.rotation.y = this.elapsedSec * 1.9;
          }
        } else {
          rig.bodyGroup.visible = true;
          if (justDied) {
            const mc = snapshot.party.find((p) => p.isMainCharacter) ?? snapshot.party[0];
            const kdx = rig.root.position.x - (mc?.pos.x ?? -2);
            const kdz = rig.root.position.z - (mc?.pos.z ?? 0);
            rig.triggerDeathLaunch(kdx, kdz, unit.isBoss ? 2.1 : 4.2);
          }
          // Animate visceral killing-blow ballistic knockback + tumble until grounded!
          if (rig.deathLaunchPosY > 0 || rig.deathLaunchVy > 0 || Math.abs(rig.deathLaunchVx) > 0.05) {
            rig.deathLaunchVy -= 15.5 * dt;
            rig.deathLaunchPosY = Math.max(0, rig.deathLaunchPosY + rig.deathLaunchVy * dt);
            rig.root.position.x += rig.deathLaunchVx * dt;
            rig.root.position.z += rig.deathLaunchVz * dt;
            const drag = Math.exp(-5.2 * dt);
            rig.deathLaunchVx *= drag;
            rig.deathLaunchVz *= drag;
            if (rig.deathLaunchPosY <= 0.001) {
              rig.deathLaunchPosY = 0;
              rig.deathLaunchVy = 0;
            }
          }
          if (rig.glbAnim) {
            rig.bodyGroup.rotation.x = Math.min(0.45, rig.deathLaunchPosY * 0.65);
            rig.bodyGroup.position.set(0, rig.deathLaunchPosY, 0);
            rig.glbAnim.playState('DEATH', rig.glbIsDualWield, dt);
            rig.glbAnim.update(dt);
          } else {
            rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(0, -Math.PI / 2, rig.deathTimer);
            rig.bodyGroup.position.set(0, rig.deathLaunchPosY + THREE.MathUtils.lerp(0, -0.18, rig.deathTimer), 0);
          }
        }
        rig.aggroRingMat.opacity = 0;
      } else {
        if (rig.isDeadVisual) {
          rig.isDeadVisual = false;
          rig.deathTimer = 0;
          rig.deathLaunchVx = 0;
          rig.deathLaunchVy = 0;
          rig.deathLaunchVz = 0;
          rig.deathLaunchPosY = 0;
          rig.bodyGroup.rotation.x = 0;
          rig.bodyGroup.visible = true;
          if (unit.isPlayer) rig.formationRingGroup.visible = true;
          if (rig.soulTombstoneGroup) rig.soulTombstoneGroup.visible = false;
        }
        const isMoving = moveDist > 0.008;
        const isMountedMc = Boolean(
          unit.isPlayer && unit.isMainCharacter && snapshot.mountsAndPets?.stables.mounted && !snapshot.warRig?.deployed,
        );

        // Smooth recoil knockback decay applied cleanly in bodyGroup local space
        const recoilDecay = Math.exp(-16 * dt);
        rig.recoilOffsetX *= recoilDecay;
        rig.recoilOffsetZ *= recoilDecay;
        rig.bodyGroup.position.x = rig.recoilOffsetX;
        rig.bodyGroup.position.z = rig.recoilOffsetZ;

        // Visible Frost Crystal Ice-Block shell when unit is frozen/rooted!
        if (rig.frostShellMesh) {
          const isFrozen = unit.buffs.some(
            (b) => b.ccKind === 'ROOT' || b.ccKind === 'INCAPACITATE' || b.id === 'frost_nova' || b.id === 'freezing_trap',
          );
          rig.frostShellMesh.visible = isFrozen;
          if (isFrozen) {
            rig.frostShellMesh.rotation.y = this.elapsedSec * 0.8;
          }
        }

        if (rig.attackSwingTimer > 0) {
          rig.attackSwingTimer = Math.max(0, rig.attackSwingTimer - dt);
        }

        // Adaptive high-crowd animation stride & dynamic shadow cutoff
        const dxFocus = rig.root.position.x - focusX;
        const dzFocus = rig.root.position.z - focusZ;
        const distSqToFocus = dxFocus * dxFocus + dzFocus * dzFocus;
        const isHardTarget = unit.id === hardTargetId;
        const animStride = computeUnitAnimStride({
          isPlayer: unit.isPlayer,
          isFellow: false,
          isBoss: Boolean(unit.isBoss),
          isHardTarget,
          isDead: false,
          distSqToFocus,
          tier: this.crowdBudget.tier,
        });
        rig.pendingAnimDt += dt;
        const shouldStepAnim = animStride <= 1 || ((this.ambientFrameCounter + unitIndex) % animStride) === 0;
        const animDt = shouldStepAnim ? rig.pendingAnimDt : 0;
        if (shouldStepAnim) rig.pendingAnimDt = 0;

        if (!unit.isPlayer && !unit.isBoss && !isHardTarget) {
          const castDyn = shouldCastUnitDynamicShadow({
            shadowsEnabled,
            isPlayer: false,
            isFellow: false,
            isBoss: false,
            isHardTarget: false,
            enemyShadowRank,
            maxDynamicEnemyShadows: this.crowdBudget.maxDynamicEnemyShadows,
          });
          enemyShadowRank += 1;
          rig.setCastShadowEnabled(castDyn);
        } else {
          rig.setCastShadowEnabled(shadowsEnabled);
        }

        if (rig.glbAnim) {
          // Real KayKit / Quaternius Skeletal Animation Controller + Smooth Mount Damping!
          const targetSeatY = isMountedMc ? WORLD_SCALE_METRICS.MOUNT_RIDER_SEAT_Y : 0;
          rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, targetSeatY, 12, dt);
          rig.bodyGroup.rotation.z = 0;
          rig.bodyGroup.scale.y = 1;

          if (shouldStepAnim) {
            const animState = unit.castState
              ? 'CAST'
              : rig.attackSwingTimer > 0
                ? rig.glbIsRanged
                  ? 'ATTACK_RANGED'
                  : rig.glbIsCaster
                    ? 'CAST'
                    : 'ATTACK_MELEE'
                : isMoving && !isMountedMc
                  ? 'RUN'
                  : 'IDLE';
            rig.glbAnim.playState(animState, rig.glbIsDualWield, animDt);
            rig.glbAnim.update(animDt);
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
        } else if (shouldStepAnim) {
          const bob = Math.abs(Math.sin(rig.walkPhase)) * Math.min(0.14, moveDist * 1.4 + 0.03);
          rig.bodyGroup.position.y = bob;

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
          if (isMountedMc) {
            rig.bodyGroup.position.y += 1.05;
          }
          if (rig.wingLeftPivot && rig.wingRightPivot) {
            const flap = Math.sin(this.elapsedSec * 4.5) * 0.34;
            rig.wingLeftPivot.rotation.z = flap;
            rig.wingRightPivot.rotation.z = -flap;
          }
          if (rig.arcaneHalo) {
            rig.arcaneHalo.rotation.z = this.elapsedSec * 1.35;
            rig.arcaneHalo.position.y = 1.38 + Math.sin(this.elapsedSec * 2.6) * 0.05;
          }
          if (rig.weaponEnchantGroup?.visible) {
            rig.weaponEnchantGroup.rotation.y = this.elapsedSec * 3.8;
          }
          if (rig.candleFlame) {
            const fl = 0.85 + Math.sin(this.elapsedSec * 16 + rig.root.position.x) * 0.22;
            rig.candleFlame.scale.set(1, fl, 1);
            rig.candleFlame.rotation.z = Math.sin(this.elapsedSec * 11) * 0.14;
          }
          if (rig.sawBlade) {
            rig.sawBlade.rotation.x += dt * 11.5;
          }
          if (rig.soulfireCore) {
            const sc = 0.88 + Math.sin(this.elapsedSec * 5.2) * 0.18;
            rig.soulfireCore.scale.setScalar(sc);
            rig.soulfireCore.rotation.y = this.elapsedSec * 2.4;
          }
          if (rig.isFloatingLich) {
            rig.bodyGroup.position.y += 0.26 + Math.sin(this.elapsedSec * 2.8 + rig.root.position.z) * 0.12;
          }
          if (rig.smokePuffs.length > 0) {
            for (let s = 0; s < rig.smokePuffs.length; s++) {
              const puff = rig.smokePuffs[s];
              const cycle = (this.elapsedSec * 0.75 + s * 0.33) % 1.0;
              puff.position.y = 1.85 + cycle * 0.95;
              puff.position.x = -0.24 + Math.sin(cycle * 5 + s) * 0.12;
              puff.scale.setScalar(0.65 + cycle * 0.95);
            }
          }

          if (rig.attackSwingTimer > 0) {
            const swingT = Math.sin((rig.attackSwingTimer / 0.24) * Math.PI);
            if (rig.rightArmPivot) {
              rig.rightArmPivot.rotation.x = -swingT * 1.42;
              rig.rightArmPivot.rotation.y = swingT * 0.42;
              if (isMoving && unit.isPlayer) {
                rig.bodyGroup.rotation.z = swingT * 0.11;
              }
            } else {
              rig.weaponSocket.rotation.x = -swingT * 1.15;
            }
            rig.bodyGroup.scale.y = 1 + swingT * 0.06;
          } else {
            if (rig.rightArmPivot) {
              const idleArm = unit.castState ? -0.85 : -stride * 0.4;
              rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.x, idleArm, dt * 12);
              rig.rightArmPivot.rotation.y = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.y, 0, dt * 12);
            } else {
              rig.weaponSocket.rotation.x = THREE.MathUtils.lerp(rig.weaponSocket.rotation.x, 0, dt * 12);
            }
            if (rig.leftArmPivot) {
              const idleLeft = unit.castState ? -0.65 : stride * 0.4;
              rig.leftArmPivot.rotation.x = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.x, idleLeft, dt * 12);
            }
            rig.bodyGroup.rotation.z = THREE.MathUtils.lerp(rig.bodyGroup.rotation.z, 0, dt * 12);
            rig.bodyGroup.scale.y = THREE.MathUtils.lerp(rig.bodyGroup.scale.y, 1, dt * 12);
          }
        }

        // GPU-Batched 3D Full-Set Forge Enhancement & Epic Gear Resonance Aura (2 InstancedMesh draw calls total!)
        const isBoardedHeroPreview = Boolean(unit.isPlayer && snapshot.warRig?.deployed);
        if (unit.isPlayer && !isBoardedHeroPreview) {
          let forgeStars = 0;
          let epicCount = 0;
          const eq = unit.equipment;
          for (const slotKey in eq) {
            const it = eq[slotKey as keyof typeof eq];
            if (!it) continue;
            forgeStars += it.upgradeLevel ?? 0;
            if (it.rarity === 'EPIC' || it.rarity === 'LEGENDARY') epicCount += 1;
          }
          const tier =
            forgeStars >= 8
              ? 3
              : forgeStars >= 3 || epicCount >= 3
                ? 2
                : forgeStars >= 1 || epicCount >= 1
                  ? 1
                  : 0;
          if (tier > 0 && resRingIdx < 8) {
            const ringHex = tier === 3 ? 0xff8a1f : tier === 2 ? 0xc084fc : 0xfde047;
            const orbHex = tier === 3 ? 0xffd166 : tier === 2 ? 0xe9d5ff : 0xfef9c3;
            _dummy.position.set(rig.root.position.x, 0.08, rig.root.position.z);
            _dummy.rotation.set(0, this.elapsedSec * (1.2 + tier * 0.45), 0);
            _dummy.scale.setScalar(1.0);
            _dummy.updateMatrix();
            this.batchedResonanceRings.setMatrixAt(resRingIdx, _dummy.matrix);
            _color.setHex(ringHex);
            this.batchedResonanceRings.setColorAt(resRingIdx, _color);
            resRingIdx += 1;

            const activeOrbs = tier === 3 ? 4 : tier === 2 ? 3 : 2;
            _color.setHex(orbHex);
            for (let oi = 0; oi < activeOrbs && resOrbIdx < 32; oi++) {
              const ang = this.elapsedSec * (2.1 + tier * 0.4) + (oi * Math.PI * 2) / activeOrbs;
              const rad = 0.62 + Math.sin(this.elapsedSec * 3.0 + oi) * 0.06;
              _dummy.position.set(
                rig.root.position.x + Math.cos(ang) * rad,
                0.68 + Math.sin(this.elapsedSec * 3.4 + oi * 1.5) * 0.24,
                rig.root.position.z + Math.sin(ang) * rad,
              );
              _dummy.rotation.set(0, ang * 2, 0);
              _dummy.scale.setScalar(1.0);
              _dummy.updateMatrix();
              this.batchedResonanceOrbs.setMatrixAt(resOrbIdx, _dummy.matrix);
              this.batchedResonanceOrbs.setColorAt(resOrbIdx, _color);
              resOrbIdx += 1;
            }
          }
        }

        // Crisp white blade-impact flash (受击闪白) with zero-overhead transition-only restore!
        if (rig.hitFlashTimer > 0) {
          rig.hitFlashTimer = Math.max(0, rig.hitFlashTimer - dt);
          if (rig.hitFlashTimer > 0) {
            const intensity = 0.68 * Math.min(1, rig.hitFlashTimer / 0.08);
            for (let fi = 0; fi < rig.flashMaterials.length; fi++) {
              const fm = rig.flashMaterials[fi];
              fm.mat.emissive.setHex(0xfff4d6);
              fm.mat.emissiveIntensity = intensity;
            }
          } else {
            for (let fi = 0; fi < rig.flashMaterials.length; fi++) {
              const fm = rig.flashMaterials[fi];
              fm.mat.emissive.copy(fm.baseEmissive);
              fm.mat.emissiveIntensity = fm.baseEmissive.getHex() === 0 ? 0 : 0.42;
            }
          }
        }

        // Aggro indicator ring: only pulse on non-tank OT danger so floor stays crystal-clear!
        if (unit.isPlayer && unit.role !== 'TANK' && targetedPlayers.has(unit.id)) {
          rig.aggroRingMat.color.setHex(0xff6b2b);
          const pulse = 0.42 + Math.sin(this.elapsedSec * 12) * 0.24;
          rig.aggroRingMat.opacity = Math.min(0.75, pulse);
          const ringScale = 1 + Math.sin(this.elapsedSec * 12) * 0.06;
          rig.aggroRing.scale.setScalar(ringScale);
        } else if (rig.aggroRingMat.opacity !== 0) {
          rig.aggroRingMat.opacity = 0;
        }

        if (unit.isBoss && unit.castState && unit.castState.isAoE) {
          hasCastingBoss = true;
          this._castingBossScratch.pos.x = rig.root.position.x;
          this._castingBossScratch.pos.z = rig.root.position.z;
          this._castingBossScratch.progress =
            (unit.castState.totalTicks - unit.castState.remainingTicks) /
            Math.max(1, unit.castState.totalTicks);
          this._castingBossScratch.interruptible = unit.castState.interruptible;
        }
      }

      // Hide all 5 party rigs & floating nameplates while boarded inside the Dwarven Steam War-Rig!
      const isBoardedHero = Boolean(unit.isPlayer && snapshot.warRig?.deployed);
      if (unit.isPlayer) {
        rig.root.visible = !isBoardedHero;
      }

      // Push ground contact shadow into single GPU-instanced shadow batch (living, unboarded units only!)
      if (!isBoardedHero && unit.hp > 0 && shadowIdx < this.maxBatchedShadows) {
        _dummy.position.set(rig.root.position.x, 0.014, rig.root.position.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(rig.shadowRadius * 0.78 * rig.root.scale.x);
        _dummy.updateMatrix();
        this.batchedShadowMesh.setMatrixAt(shadowIdx, _dummy.matrix);
        shadowIdx += 1;
      }

      if (isBoardedHero) {
        this.lastKnownPositions.delete(unit.id);
      } else {
        let posRec = this._lastKnownPool.get(unit.id);
        if (!posRec) {
          posRec = { x: rig.root.position.x, y: rig.heightOffset, z: rig.root.position.z, unit };
          this._lastKnownPool.set(unit.id, posRec);
        } else {
          posRec.x = rig.root.position.x;
          posRec.y = rig.heightOffset;
          posRec.z = rig.root.position.z;
          posRec.unit = unit;
        }
        this.lastKnownPositions.set(unit.id, posRec);
      }
    }

    // Flush GPU-Batched Hero Resonance Auras (2 draw calls total, zero when inactive!)
    this.batchedResonanceRings.count = resRingIdx;
    this.batchedResonanceRings.visible = resRingIdx > 0;
    if (resRingIdx > 0) {
      this.batchedResonanceRings.instanceMatrix.needsUpdate = true;
      if (this.batchedResonanceRings.instanceColor) this.batchedResonanceRings.instanceColor.needsUpdate = true;
    }
    this.batchedResonanceOrbs.count = resOrbIdx;
    this.batchedResonanceOrbs.visible = resOrbIdx > 0;
    if (resOrbIdx > 0) {
      this.batchedResonanceOrbs.instanceMatrix.needsUpdate = true;
      if (this.batchedResonanceOrbs.instanceColor) this.batchedResonanceOrbs.instanceColor.needsUpdate = true;
    }

    // Living 5-Man Party Healer low-mana tactical callout
    this.healerManaSpeechCooldown = Math.max(0, this.healerManaSpeechCooldown - dt);
    if (this.healerManaSpeechCooldown <= 0 && renderBridge.screen === 'playing') {
      const healer = snapshot.party.find((p) => p.role === 'HEALER' && p.hp > 0 && p.resourceType === 'MANA');
      if (healer && healer.maxResource > 0 && healer.resource / healer.maxResource < 0.22) {
        this.healerManaSpeechCooldown = 14;
        this.fctLayer.triggerPartySpeech(
          healer.id,
          renderBridge.lang === 'zh' ? '蓝快空了，这波打完吃喝！' : 'Low mana—drink after pull!',
          2.8,
        );
      }
    }

    this.vfx.updateBossTelegraph(hasCastingBoss ? this._castingBossScratch : null, this.elapsedSec);

    // Stage 1: Sync high-contrast GLSL Runic Cast Circles, Rising Spirals & Dynamic Cast Lights
    const activeCastAuras = this._activeCastAuras;
    activeCastAuras.length = 0;
    for (let ui = 0; ui < allUnits.length; ui++) {
      const unit = allUnits[ui];
      if (unit.isPlayer && snapshot.warRig?.deployed) continue;
      if (unit.hp > 0 && unit.castState) {
        const rig = this.rigs.get(unit.id);
        if (rig) {
          const skillDef = SKILLS[unit.castState.skillId];
          const progress =
            (unit.castState.totalTicks - unit.castState.remainingTicks) /
            Math.max(1, unit.castState.totalTicks);
          const school: DamageSchool =
            skillDef?.school ??
            (unit.isPlayer
              ? unit.role === 'HEALER'
                ? 'HOLY'
                : unit.classId === 'ARCANIST'
                  ? 'ARCANE'
                  : 'FIRE'
              : 'SHADOW');
          activeCastAuras.push({
            x: rig.root.position.x,
            z: rig.root.position.z,
            school,
            progress,
            isBoss: Boolean(unit.isBoss),
          });
        }
      }
    }
    this.cinematicVfx.syncCastAuras(activeCastAuras, this.elapsedSec);
    // Avoid overlapping legacy additive cast sigils on top of Stage 1 GLSL cast auras
    this.vfx.updateCastSigils([], this.elapsedSec);

    // Sync Tactical Ground Hazards, Aegis Dome, Heroism Aura, and Clickable Battlefield Objects
    if (snapshot.tactical) {
      this.vfx.updateGroundHazards(snapshot.tactical.hazards, this.elapsedSec);
      let sumX = 0;
      let sumZ = 0;
      let livingCount = 0;
      for (let i = 0; i < snapshot.party.length; i++) {
        const p = snapshot.party[i];
        if (p.hp <= 0) continue;
        const pRig = this.rigs.get(p.id);
        sumX += pRig ? pRig.root.position.x : p.pos.x;
        sumZ += pRig ? pRig.root.position.z : p.pos.z;
        livingCount += 1;
      }
      const invLiving = livingCount > 0 ? 1 / livingCount : 1;
      this._partyCenterScratch.x = sumX * invLiving;
      this._partyCenterScratch.z = sumZ * invLiving;
      this.vfx.updateWarbandAuras(
        snapshot.tactical.aegisWallTicks > 0,
        snapshot.tactical.heroismTicks > 0,
        this._partyCenterScratch,
        this.elapsedSec,
      );
      this.syncBattlefieldObjects(snapshot.tactical.objects);
    }

    // Sync 3D Hard Target Disc + 4 Directional Crimson Inward Arrows under hard-targeted enemy
    const htId = snapshot.manualControl?.hardTargetId;
    const htRig = htId ? this.rigs.get(htId) : undefined;
    if (htRig && !htRig.isDeadVisual && renderBridge.screen === 'playing') {
      this.hardTargetRing.visible = true;
      this.hardTargetRing.position.set(htRig.root.position.x, 0.045, htRig.root.position.z);
      const pulse = 1 + Math.sin(this.elapsedSec * 7) * 0.07;
      this.hardTargetRing.scale.setScalar(pulse);
      this.hardTargetRing.rotation.y = this.elapsedSec * 1.45;
    } else {
      this.hardTargetRing.visible = false;
    }

    // Pillar 4: Reveal 3D Campfire Brazier, Blacksmith Anvil & Traveling Merchant Wagon during Safe Respite!
    const inRespite = Boolean(snapshot.wavePacing?.inRespite && renderBridge.screen === 'playing');
    this.campRespiteGroup.visible = inRespite;
    if (inRespite) {
      for (let i = 0; i < this.campRespiteFlames.length; i++) {
        const f = this.campRespiteFlames[i];
        f.scale.set(1, 0.86 + Math.sin(this.elapsedSec * 12 + i * 2.1) * 0.2, 1);
      }
      if (this.campRespiteLight) {
        this.campRespiteLight.intensity = 1.35 + Math.sin(this.elapsedSec * 11) * 0.22;
      }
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
    this.questGiver.update?.(dt);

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
      const mc = mcUnit;
      const mcRig = mc ? this.rigs.get(mc.id) : undefined;
      if (mc && mcRig) {
        this._mountPosScratch.x = mcRig.root.position.x;
        this._mountPosScratch.z = mcRig.root.position.z;
        this.mount3D.sync(
          snapshot.mountsAndPets.stables,
          this._mountPosScratch,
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

    // Sync Simulated MMO Fellow Players in 3D (batched contact shadows + adaptive stride + zero-GC scratch!)
    this.fellowPositions.clear();
    const aliveFellowIds = this._aliveFellowIds;
    aliveFellowIds.clear();
    let fellowIdx = 0;
    for (let fi = 0; fi < fellows.length; fi++) {
      const fp = fellows[fi];
      fellowIdx += 1;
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
        rig.shadowDisc.visible = false; // Handled by unified GPU-instanced batchedShadowMesh!
        rig.root.position.set(fp.pos.x, 0, fp.pos.z);
        rig.root.scale.setScalar(0.84);
        rig.selectRing.visible = false;
        rig.formationRingGroup.visible = false;
        const { cape, pauldronsGroup } = attachHeroPauldronsAndVerletCape(rig.bodyGroup, fp.classId, 'FELLOW');
        cape.mesh.position.set(0, 1.32, -0.22);
        if (rig.isRealGlb) {
          pauldronsGroup.visible = false;
        } else {
          rig.onRealGlbMounted = () => {
            pauldronsGroup.visible = false;
          };
        }
        const mount = new Mount3DVisual('FELLOW');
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
      if (fp.attackSwingTicks > 0 && entry.rig.attackSwingTimer <= 0) {
        entry.rig.triggerAttackSwing();
      }
      if (entry.rig.attackSwingTimer > 0) {
        entry.rig.attackSwingTimer = Math.max(0, entry.rig.attackSwingTimer - dt);
      }

      const fdx = entry.rig.root.position.x - focusX;
      const fdz = entry.rig.root.position.z - focusZ;
      const fellowStride = computeUnitAnimStride({
        isPlayer: true,
        isFellow: true,
        isBoss: false,
        isHardTarget: false,
        isDead: false,
        distSqToFocus: fdx * fdx + fdz * fdz,
        tier: this.crowdBudget.tier,
      });
      entry.rig.pendingAnimDt += dt;
      const shouldStepFellow = fellowStride <= 1 || ((this.ambientFrameCounter + fellowIdx) % fellowStride) === 0;
      const fAnimDt = shouldStepFellow ? entry.rig.pendingAnimDt : 0;
      if (shouldStepFellow) entry.rig.pendingAnimDt = 0;

      entry.rig.setCastShadowEnabled(
        shouldCastUnitDynamicShadow({
          shadowsEnabled,
          isPlayer: true,
          isFellow: true,
          isBoss: false,
          isHardTarget: false,
          enemyShadowRank: 0,
          maxDynamicEnemyShadows: this.crowdBudget.maxDynamicEnemyShadows,
        }),
      );

      if (entry.rig.glbAnim) {
        const targetFellowSeatY = fp.mounted ? WORLD_SCALE_METRICS.MOUNT_RIDER_SEAT_Y : 0;
        entry.rig.bodyGroup.position.y = THREE.MathUtils.damp(entry.rig.bodyGroup.position.y, targetFellowSeatY, 12, dt);
        if (shouldStepFellow) {
          const fState =
            entry.rig.attackSwingTimer > 0
              ? entry.rig.glbIsRanged
                ? 'ATTACK_RANGED'
                : entry.rig.glbIsCaster
                  ? 'CAST'
                  : 'ATTACK_MELEE'
              : isMoving && !fp.mounted
                ? 'RUN'
                : 'IDLE';
          entry.rig.glbAnim.playState(fState, entry.rig.glbIsDualWield, fAnimDt);
          entry.rig.glbAnim.update(fAnimDt);
        }
      } else if (shouldStepFellow) {
        const bob = Math.abs(Math.sin(entry.rig.walkPhase)) * Math.min(0.11, mDist * 1.2 + 0.02);
        entry.rig.bodyGroup.position.y = bob + (fp.mounted ? 0.96 : 0);
        const stride = isMoving ? Math.sin(entry.rig.walkPhase * 1.45) * 0.46 : 0;
        if (entry.rig.leftLegPivot && entry.rig.rightLegPivot) {
          entry.rig.leftLegPivot.rotation.x = fp.mounted ? -0.42 : THREE.MathUtils.lerp(entry.rig.leftLegPivot.rotation.x, stride, fAnimDt * 12);
          entry.rig.rightLegPivot.rotation.x = fp.mounted ? -0.42 : THREE.MathUtils.lerp(entry.rig.rightLegPivot.rotation.x, -stride, fAnimDt * 12);
        }
        if (entry.rig.attackSwingTimer > 0) {
          const swingT = Math.sin((entry.rig.attackSwingTimer / 0.24) * Math.PI);
          if (entry.rig.rightArmPivot) entry.rig.rightArmPivot.rotation.x = -swingT * 1.25;
        } else if (entry.rig.rightArmPivot) {
          entry.rig.rightArmPivot.rotation.x = THREE.MathUtils.lerp(entry.rig.rightArmPivot.rotation.x, -stride * 0.35, fAnimDt * 10);
        }
      }
      entry.cape.update(
        dt,
        this.elapsedSec,
        entry.rig.root.position.x,
        entry.rig.root.position.z,
        entry.rig.bodyGroup.rotation.y,
        !this.currentBudget.enableFellowVerletCape || this.crowdBudget.tier === 'EXTREME_SWARM',
      );
      this._fellowStablesScratch.mounted = fp.mounted;
      this._fellowStablesScratch.activeMountId =
        fp.classId === 'DAWNBRINGER' ? 'royal_armored_destrier' : 'irondeep_ram';
      this._fellowPosScratch.x = entry.rig.root.position.x;
      this._fellowPosScratch.z = entry.rig.root.position.z;
      entry.mount.sync(
        this._fellowStablesScratch,
        this._fellowPosScratch,
        entry.rig.bodyGroup.rotation.y,
        dt,
        this.elapsedSec,
      );

      // Push fellow ground contact shadow into unified single-draw-call InstancedMesh!
      if (shadowIdx < this.maxBatchedShadows) {
        _dummy.position.set(entry.rig.root.position.x, 0.014, entry.rig.root.position.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(entry.rig.shadowRadius * 0.76 * entry.rig.root.scale.x);
        _dummy.updateMatrix();
        this.batchedShadowMesh.setMatrixAt(shadowIdx, _dummy.matrix);
        shadowIdx += 1;
      }

      let fRec = this._fellowPosPool.get(fp.id);
      if (!fRec) {
        fRec = {
          x: entry.rig.root.position.x,
          y: entry.rig.heightOffset + (fp.mounted ? 0.95 : 0.1),
          z: entry.rig.root.position.z,
          fellow: fp,
        };
        this._fellowPosPool.set(fp.id, fRec);
      } else {
        fRec.x = entry.rig.root.position.x;
        fRec.y = entry.rig.heightOffset + (fp.mounted ? 0.95 : 0.1);
        fRec.z = entry.rig.root.position.z;
        fRec.fellow = fp;
      }
      this.fellowPositions.set(fp.id, fRec);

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
        this._fellowPosPool.delete(id);
      }
    }

    // Flush unified GPU-instanced contact shadows (1 draw call total for ALL units!)
    this.lastBatchedShadowCount = shadowIdx;
    this.batchedShadowMesh.count = shadowIdx;
    this.batchedShadowMesh.visible = shadowIdx > 0;
    if (shadowIdx > 0) {
      this.batchedShadowMesh.instanceMatrix.needsUpdate = true;
    }

    if (!snapshot.warRig?.deployed) {
      for (let i = 0; i < snapshot.party.length; i++) {
        const h = snapshot.party[i];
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
        this.rigs.delete(id);
        this._lastKnownPool.delete(id);
        const poolKey = this.rigPoolKeyByUnitId.get(id);
        this.rigPoolKeyByUnitId.delete(id);
        if (poolKey) {
          let bucket = this.enemyRigPool.get(poolKey);
          if (!bucket) {
            bucket = [];
            this.enemyRigPool.set(poolKey, bucket);
          }
          // High-crowd pool cap: 12 per archetype, 48 global (eliminates wave spawn/despawn hitches!)
          if (bucket.length < 12 && this.pooledEnemyTotal < 48) {
            rig.root.visible = false;
            rig.aggroRingMat.opacity = 0;
            rig.pendingAnimDt = 0;
            bucket.push(rig);
            this.pooledEnemyTotal += 1;
            continue;
          }
        }
        this.scene.remove(rig.root);
        rig.dispose();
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
    this.cameraAzimuth = THREE.MathUtils.lerp(this.cameraAzimuth, this.targetCameraAzimuth, damp);
    this.cameraPitch = THREE.MathUtils.lerp(this.cameraPitch, this.targetCameraPitch, damp);
    renderBridge.cameraAzimuth = this.cameraAzimuth;

    const aspect = this.width / Math.max(1, this.height);
    if (
      Math.abs(this.frustumSize - this.lastProjFrustum) > 0.0005 ||
      Math.abs(aspect - this.lastProjAspect) > 0.0005
    ) {
      this.lastProjFrustum = this.frustumSize;
      this.lastProjAspect = aspect;
      this.camera.left = (-this.frustumSize * aspect) / 2;
      this.camera.right = (this.frustumSize * aspect) / 2;
      this.camera.top = this.frustumSize / 2;
      this.camera.bottom = -this.frustumSize / 2;
      this.camera.updateProjectionMatrix();
    }

    if (renderBridge.screen === 'title') {
      // Atmospheric Live World Camera gently orbiting with the 5 heroes framed in the right 2/3
      this.titleOrbitAngle += dt * 0.1;
      const radius = 29.0;
      _targetCamPos.set(Math.cos(this.titleOrbitAngle) * radius, 19.6, Math.sin(this.titleOrbitAngle) * radius);
      _targetLookAt.set(-2.4, 0.7, 0.2);
      const tDamp = 1 - Math.exp(-3.5 * dt);
      this.currentCamPos.lerp(_targetCamPos, tDamp);
      this.currentLookAt.lerp(_targetLookAt, tDamp);
    } else {
      // Auto-recenter scouting pan when Home is pressed or WASD is actively held
      if (renderBridge.resetCameraPanToken !== this.lastResetPanToken) {
        this.lastResetPanToken = renderBridge.resetCameraPanToken;
        this.targetCameraPanOffset.set(0, 0);
      }
      const snap = renderBridge.snapshot;
      let focusX = 0;
      let focusZ = 0;
      if (snap) {
        const mc = snap.party.find((p) => p.isMainCharacter) ?? snap.party[0];
        if (mc) {
          focusX = mc.pos.x * 0.75;
          focusZ = mc.pos.z * 0.75;
        }
        const mi = snap.manualControl?.moveInput;
        if (mi && Math.hypot(mi.dx, mi.dz) > 0.05) {
          this.targetCameraPanOffset.lerp(this._zeroVec2, 1 - Math.exp(-4.5 * dt));
        }
      }

      this.cameraPanOffset.lerp(this.targetCameraPanOffset, damp);
      const lookX = focusX + this.cameraPanOffset.x;
      const lookZ = focusZ + this.cameraPanOffset.y;

      const camDist = 56;
      const horiz = Math.cos(this.cameraPitch) * camDist;
      const camY = Math.sin(this.cameraPitch) * camDist;
      _targetLookAt.set(lookX, 0.65, lookZ);
      _targetCamPos.set(
        lookX + Math.cos(this.cameraAzimuth) * horiz,
        camY,
        lookZ + Math.sin(this.cameraAzimuth) * horiz,
      );

      const pDamp = 1 - Math.exp(-7.5 * dt);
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
    this.ambientFrameCounter += 1;
    const isEvenFrame = (this.ambientFrameCounter & 1) === 0;
    const moteStride = Math.max(2, this.crowdBudget.ambientMoteUpdateStride);

    // Floating fireflies / snowflakes / embers (crowd-adaptive stride cuts matrix uploads!)
    if ((this.ambientFrameCounter % moteStride) === 0) {
      const activeMoteCount = this.motesInstanced.count;
      for (let i = 0; i < activeMoteCount; i++) {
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
    }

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

    // Hovering rotating Golden Quest Giver '!' / '?' Marker
    if (this.questGiver?.root.visible) {
      this.questGiver.markerGroup.rotation.y = this.elapsedSec * 1.9;
      this.questGiver.markerGroup.position.y = 2.45 + Math.sin(this.elapsedSec * 3.1) * 0.16;
    }

    // Animate Sky Dome clouds & Shimmering Water Brook
    if (this.skyMat) this.skyMat.uniforms.uTime.value = this.elapsedSec;
    if (this.waterMat) this.waterMat.uniforms.uTime.value = this.elapsedSec;

    // Distant ambient props (islets, swaying trees, chimney smoke) update on odd frames (30Hz)
    if (!isEvenFrame) {
      for (const is of this.floatingIslets) {
        is.group.position.y = is.baseY + Math.sin(this.elapsedSec * 0.55 + is.phase) * 0.35;
      }
      for (const tr of this.swayingTrees) {
        tr.group.rotation.z = Math.sin(this.elapsedSec * 1.15 + tr.phase) * 0.025;
        tr.group.rotation.x = Math.cos(this.elapsedSec * 0.9 + tr.phase) * 0.018;
      }
      for (const sm of this.chimneySmokes) {
        const cycle = ((this.elapsedSec * 0.45 + sm.phase) % 2.4) / 2.4;
        sm.mesh.position.y = sm.baseY + cycle * 2.2;
        sm.mesh.position.x = -1.15 + Math.sin(cycle * 4 + sm.phase) * 0.25;
        sm.mesh.scale.setScalar(0.65 + cycle * 1.15);
      }
    }

    if (this.sunbeamMat) {
      this.sunbeamMat.uniforms.uTime.value = this.elapsedSec;
      this.sunbeamMat.uniforms.uOpacity.value = 0.02;
    }

    // Animate Living Village NPCs (Blacksmith Forge Hammer + Sparks & Patrolling Inn Lantern Guard!)
    if (this.villageHubGroup.visible) {
      if (this.blacksmithNpcAnim) {
        this.blacksmithNpcAnim.update(0.016);
      }
      this.blacksmithSparkTimer += 0.016;
      if (this.blacksmithSparkTimer >= 1.25 && this.blacksmithNpcGroup) {
        this.blacksmithSparkTimer = 0;
        this.vfx.spawnAnvilSparks({
          x: this.blacksmithNpcGroup.position.x + 0.55,
          y: 0.68,
          z: this.blacksmithNpcGroup.position.z + 0.55,
        });
      }
      if (this.patrolGuardGroup) {
        this.patrolGuardPhase += 0.016 * 0.42;
        const patrolSpan = Math.sin(this.patrolGuardPhase);
        const patrolVel = Math.cos(this.patrolGuardPhase);
        this.patrolGuardGroup.position.x = -6.0 + patrolSpan * 2.45;
        this.patrolGuardGroup.position.z = -5.75 + Math.cos(this.patrolGuardPhase * 2) * 0.25;
        const targetYaw = patrolVel >= 0 ? Math.PI / 2 : -Math.PI / 2;
        let gDiff = targetYaw - this.patrolGuardGroup.rotation.y;
        while (gDiff > Math.PI) gDiff -= Math.PI * 2;
        while (gDiff < -Math.PI) gDiff += Math.PI * 2;
        this.patrolGuardGroup.rotation.y += gDiff * 0.12;
        this.patrolGuardAnim?.update(0.016);
      }
    }

    this.worldHorizon?.update(this.elapsedSec, this.currentBudget.horizonUpdateStride);
  }

  private syncBattlefieldObjects(objects: BattlefieldObject[]): void {
    const aliveIds = this._aliveObjIds;
    aliveIds.clear();
    for (let oi = 0; oi < objects.length; oi++) {
      const obj = objects[oi];
      aliveIds.add(obj.id);
      let entry = this.worldObjectMeshes.get(obj.id);
      if (!entry) {
        // Reuse pooled visual node by kind (ZERO runtime geometry/material churn on chest/shrine respawn!)
        const poolBucket = this.worldObjectPool.get(obj.kind);
        if (poolBucket && poolBucket.length > 0) {
          entry = poolBucket.pop()!;
          entry.group.position.set(obj.x, 0, obj.z);
          entry.group.userData.battlefieldObjectId = obj.id;
          entry.group.visible = true;
          this.worldObjectMeshes.set(obj.id, entry);
        } else {
          const g = new THREE.Group();
          g.position.set(obj.x, 0, obj.z);
          g.userData.battlefieldObjectId = obj.id;

          const accentHex =
            obj.kind === 'TREASURE_CHEST'
              ? 0xffd75e
              : obj.kind === 'ANCIENT_RUNIC_CHEST'
                ? 0x38bdf8
                : obj.kind === 'CARAVAN_RESCUE'
                  ? 0x4ade80
                  : obj.kind === 'SHRINE_FRENZY'
                    ? 0xff5a1f
                    : obj.kind === 'SHRINE_AEGIS'
                      ? 0x38bdf8
                      : 0x4ade80;

          // Grounded runic ring (shared PlaneGeometry from geometryPool)
          const ring = new THREE.Mesh(
            getSharedPlaneGeo(1.18, 1.18),
            new THREE.MeshBasicMaterial({
              map: this.worldSigilTex,
              color: accentHex,
              transparent: true,
              opacity: 0.36,
              blending: THREE.NormalBlending,
              depthWrite: false,
            }),
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.04;
          g.add(ring);

          // Slender crystalline vertical light shaft + fine luminous core filament (shared CylinderGeometry!)
          const beacon = new THREE.Mesh(
            getSharedCylinderGeo(0.018, 0.085, 3.2, 10, 1, true),
            new THREE.MeshBasicMaterial({
              color: accentHex,
              transparent: true,
              opacity: 0.22,
              blending: THREE.AdditiveBlending,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          );
          beacon.position.y = 1.62;
          g.add(beacon);

          const beaconCore = new THREE.Mesh(
            getSharedCylinderGeo(0.006, 0.026, 2.8, 8, 1, true),
            new THREE.MeshBasicMaterial({
              color: 0xfffbeb,
              transparent: true,
              opacity: 0.42,
              blending: THREE.AdditiveBlending,
              side: THREE.DoubleSide,
              depthWrite: false,
            }),
          );
          beaconCore.position.y = 1.42;
          g.add(beaconCore);

          let core: THREE.Object3D;
          if (
            obj.kind === 'TREASURE_CHEST' ||
            obj.kind === 'ANCIENT_RUNIC_CHEST' ||
            obj.kind === 'CARAVAN_RESCUE'
          ) {
            const chest = new THREE.Group();
            const fallbackChest = new THREE.Group();
            chest.add(fallbackChest);

            const woodMat = makeSotaMaterial(
              obj.kind === 'ANCIENT_RUNIC_CHEST' ? 0x1e3a5f : 0x5a3216,
              0.78,
              0.12,
              'WOOD_CRACK',
              obj.kind === 'ANCIENT_RUNIC_CHEST' ? 0x0284c7 : undefined,
              obj.kind === 'ANCIENT_RUNIC_CHEST' ? 0.35 : 0,
              'PROP',
            );
            const goldMat = makeSotaMaterial(0xf4c44e, 0.22, 0.9, 'PLATE', 0x996515, 0.25, 'HERO');
            const body = new THREE.Mesh(getSharedBoxGeo(0.64, 0.38, 0.44), woodMat);
            body.position.y = 0.19;
            body.castShadow = true;
            fallbackChest.add(body);
            const clasp = new THREE.Mesh(getSharedOctaGeo(0.068, 0), goldMat);
            clasp.position.set(0, 0.35, 0.24);
            fallbackChest.add(clasp);

            void loadRealGlb(obj.kind === 'CARAVAN_RESCUE' ? 'prop_banner_blue' : 'prop_chest_gold').then((gltf) => {
              if (!gltf) return;
              const inst = instantiateNormalizedGlb(gltf, {
                targetHeight: obj.kind === 'CARAVAN_RESCUE' ? 1.85 : 0.78,
                rimProfile: 'HERO',
              });
              fallbackChest.visible = false;
              chest.add(inst.wrapper);
              noteActiveGlb('prop', 1);
            });

            g.add(chest);
            core = chest;
          } else {
            const shrine = new THREE.Group();
            const pedMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72, metalness: 0.22 });
            const ped = new THREE.Mesh(getSharedCylinderGeo(0.42, 0.62, 0.9, 6), pedMat);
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
            const gem = new THREE.Mesh(getSharedOctaGeo(0.42, 0), gemMat);
            gem.position.y = 1.45;
            shrine.add(gem);
            g.add(shrine);
            core = gem;
          }

          this.scene.add(g);
          entry = { group: g, core, ring, kind: obj.kind };
          this.worldObjectMeshes.set(obj.id, entry);
        }
      }

      entry.ring.rotation.z = this.elapsedSec * 1.4;
      if (
        entry.kind === 'TREASURE_CHEST' ||
        entry.kind === 'ANCIENT_RUNIC_CHEST' ||
        entry.kind === 'CARAVAN_RESCUE'
      ) {
        entry.core.position.y =
          entry.kind === 'CARAVAN_RESCUE' ? 0 : Math.abs(Math.sin(this.elapsedSec * 3.2)) * 0.12;
        entry.core.rotation.y = Math.sin(this.elapsedSec * 1.8) * 0.2;
      } else {
        entry.core.position.y = 1.45 + Math.sin(this.elapsedSec * 3.4) * 0.18;
        entry.core.rotation.y = this.elapsedSec * 2.2;
      }
    }

    for (const [id, entry] of this.worldObjectMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.worldObjectMeshes.delete(id);
        let poolBucket = this.worldObjectPool.get(entry.kind);
        if (!poolBucket) {
          poolBucket = [];
          this.worldObjectPool.set(entry.kind, poolBucket);
        }
        if (poolBucket.length < 4) {
          entry.group.visible = false;
          entry.group.userData.battlefieldObjectId = undefined;
          poolBucket.push(entry);
        } else {
          this.scene.remove(entry.group);
          entry.group.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              safeDisposeGeometry(o.geometry);
              safeDisposeMaterial(o.material);
            }
          });
        }
      }
    }
  }

  private updateLootBeams(dt: number): void {
    for (let i = 0; i < this.lootBeamPool.length; i++) {
      const b = this.lootBeamPool[i];
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.maxAge) {
        b.active = false;
        b.mesh.visible = false;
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
        this.frameId = window.setTimeout(poll, 8);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 110);
      }
    };
    this.frameId = window.setTimeout(poll, 8);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawFrameMs = now - this.lastTimeMs;
    const rawDt = rawFrameMs / 1000;
    this.lastTimeMs = now;
    this.emaFrameMs = updateEmaFrameMs(this.emaFrameMs, rawFrameMs);
    const clampedDt = Math.min(Math.max(rawDt, 0.001), 0.14);

    // Tactile micro-hitstop on critical strikes / warband ultimates
    let dt = clampedDt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - clampedDt);
      dt = clampedDt * 0.18;
    }
    this.elapsedSec += dt;

    // Live-apply Graphics Quality Preset whenever the player toggles [Ultra Quality / Esports Smooth]
    if (renderBridge.qualityPreset !== this.appliedQualityPreset) {
      this.applyQualityPreset(renderBridge.qualityPreset);
    }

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
    this.volumetricFog.update(this.elapsedSec);
    this.updateLootBeams(dt);
    this.updateAmbientProps();
    this.updateCamera(clampedDt);

    this.bloomPipeline.render();

    // Non-UI read-only render batching snapshot for automated verification
    if (this.ambientFrameCounter === 1 || (this.ambientFrameCounter & 3) === 0) {
      (window as unknown as Record<string, unknown>).__RENDER_BATCH_STATS__ = {
        drawCalls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        geometries: this.renderer.info.memory.geometries,
        activeEnemies: this.lastActiveEnemyCount,
        pooledEnemies: this.pooledEnemyTotal,
        batchedShadows: this.lastBatchedShadowCount,
        crowdTier: this.crowdBudget.tier,
        emaFrameMs: Number(this.emaFrameMs.toFixed(2)),
        vfxBatch: this.vfx.getBatchStats(),
      };
    }

    this.fctLayer.update(
      dt,
      this.camera,
      this.width,
      this.height,
      snap,
      this.lastKnownPositions,
      renderBridge.screen === 'playing',
      renderBridge.lang,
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
    const zoomStep = Math.max(0.012, this.targetFrustumSize * 0.00115);
    this.targetFrustumSize = THREE.MathUtils.clamp(
      this.targetFrustumSize + e.deltaY * zoomStep,
      6.5,
      58.0,
    );
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (renderBridge.screen !== 'playing') return;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    this.dragDistance = 0;
    this.dragButton = e.button;

    // Right-button drag -> 360° camera orbit (short click executes ground move on pointerup)
    if (e.button === 2 || (e.button === 0 && e.altKey)) {
      this.dragMode = 'ORBIT';
      return;
    }

    // Middle-button drag -> smooth terrain scouting pan
    if (e.button === 1) {
      e.preventDefault();
      this.dragMode = 'PAN';
      return;
    }

    if (e.button !== 0) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointer, this.camera);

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

    // 4. Dragging open terrain with Left Mouse -> Scout/Pan across Azeroth!
    this.dragMode = 'PAN';
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.dragMode === 'NONE' || renderBridge.screen !== 'playing') return;
    const dx = e.clientX - this.dragLastX;
    const dy = e.clientY - this.dragLastY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    this.dragDistance += Math.hypot(dx, dy);

    if (this.dragDistance <= 5) return;

    if (this.dragMode === 'ORBIT') {
      this.targetCameraAzimuth -= dx * 0.0068;
      this.targetCameraPitch = THREE.MathUtils.clamp(
        this.targetCameraPitch + dy * 0.0046,
        0.38,
        1.14,
      );
    } else if (this.dragMode === 'PAN') {
      const scale = this.frustumSize / Math.max(320, this.height);
      const az = this.cameraAzimuth;
      // Screen right = (sin(az), -cos(az)), Screen forward = (-cos(az), -sin(az))
      const panWorldX = (-dx * Math.sin(az) - dy * Math.cos(az)) * scale * 1.12;
      const panWorldZ = (dx * Math.cos(az) - dy * Math.sin(az)) * scale * 1.12;
      this.targetCameraPanOffset.x = THREE.MathUtils.clamp(
        this.targetCameraPanOffset.x + panWorldX,
        -42,
        42,
      );
      this.targetCameraPanOffset.y = THREE.MathUtils.clamp(
        this.targetCameraPanOffset.y + panWorldZ,
        -42,
        42,
      );
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const mode = this.dragMode;
    const dist = this.dragDistance;
    const btn = this.dragButton;
    this.dragMode = 'NONE';
    this.dragButton = -1;

    // Clean Right-Click (no orbit drag) -> Click-to-Move MC anywhere across the ±16.5 arena!
    if (mode === 'ORBIT' && btn === 2 && dist <= 6 && renderBridge.screen === 'playing') {
      const rect = this.renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, this.camera);
      if (_raycaster.ray.intersectPlane(_groundPlane, _groundHit)) {
        const clampedX = THREE.MathUtils.clamp(_groundHit.x, -16.5, 16.5);
        const clampedZ = THREE.MathUtils.clamp(_groundHit.z, -16.5, 16.5);
        this.callbacks.onGroundMove?.(clampedX, clampedZ);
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
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    for (const rig of this.rigs.values()) rig.dispose();
    this.rigs.clear();
    for (const bucket of this.enemyRigPool.values()) {
      for (const rig of bucket) {
        this.scene.remove(rig.root);
        rig.dispose();
      }
    }
    this.enemyRigPool.clear();
    this.pooledEnemyTotal = 0;
    this.rigPoolKeyByUnitId.clear();
    for (const cape of this.heroVerletCapes.values()) cape.dispose();
    this.heroVerletCapes.clear();

    if (this.batchedShadowMesh) {
      this.scene.remove(this.batchedShadowMesh);
      this.batchedShadowMesh.geometry.dispose();
      (this.batchedShadowMesh.material as THREE.Material).dispose();
    }
    if (this.batchedResonanceRings) {
      this.scene.remove(this.batchedResonanceRings);
      (this.batchedResonanceRings.material as THREE.Material).dispose();
    }
    if (this.batchedResonanceOrbs) {
      this.scene.remove(this.batchedResonanceOrbs);
      (this.batchedResonanceOrbs.material as THREE.Material).dispose();
    }
    this.resonanceRingGeo.dispose();

    for (const fr of this.fellowRigs.values()) {
      this.scene.remove(fr.rig.root);
      this.scene.remove(fr.mount.root);
      fr.rig.dispose();
      fr.cape.dispose();
      fr.mount.dispose();
    }
    this.fellowRigs.clear();
    this._lastKnownPool.clear();
    this._fellowPosPool.clear();
    this.cinematicVfx?.dispose();
    this.interactiveGrass?.dispose();
    this.cathedralRays?.dispose();
    this.volumetricFog?.dispose();
    this.warRig3D?.dispose();
    this.mount3D?.dispose();
    this.pet3D?.dispose();
    this.siegeGate3D?.dispose();
    this.worldHorizon?.dispose();
    this.bloomPipeline?.dispose();
    for (const beam of this.lootBeamPool) {
      this.scene.remove(beam.mesh);
      beam.mat.dispose();
    }
    this.lootBeamPool = [];
    this.lootBeamGeo.dispose();
    for (const entry of this.worldObjectMeshes.values()) {
      this.scene.remove(entry.group);
      entry.group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          safeDisposeGeometry(o.geometry);
          safeDisposeMaterial(o.material);
        }
      });
    }
    this.worldObjectMeshes.clear();
    for (const bucket of this.worldObjectPool.values()) {
      for (const entry of bucket) {
        this.scene.remove(entry.group);
        entry.group.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            safeDisposeGeometry(o.geometry);
            safeDisposeMaterial(o.material);
          }
        });
      }
    }
    this.worldObjectPool.clear();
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
