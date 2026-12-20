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
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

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
  private readonly uniforms: {
    uTime: { value: number };
    uTramplers: { value: THREE.Vector4[] };
  };

  constructor(count = 2200) {
    // Sculpted 3-blade crossed grass tuft BufferGeometry (pivoted at bottom-center y=0)
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];

    const addBlade = (rotY: number, lean: number, h: number, w: number) => {
      const c = Math.cos(rotY);
      const s = Math.sin(rotY);
      const p0x = -w * 0.5 * c;
      const p0z = -w * 0.5 * s;
      const p1x = w * 0.5 * c;
      const p1z = w * 0.5 * s;
      const tipX = -s * lean;
      const tipZ = c * lean;

      positions.push(p0x, 0, p0z, p1x, 0, p1z, tipX, h, tipZ);
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      uvs.push(0, 0, 1, 0, 0.5, 1);
    };

    addBlade(0, 0.08, 0.52, 0.14);
    addBlade(Math.PI / 3, 0.11, 0.44, 0.13);
    addBlade((2 * Math.PI) / 3, 0.09, 0.48, 0.13);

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
      roughness: 0.94,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    this.mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.uniforms.uTime;
      shader.uniforms.uTramplers = this.uniforms.uTramplers;

      shader.vertexShader =
        `uniform float uTime;\nuniform vec4 uTramplers[${MAX_TRAMPLERS}];\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float tipFactor = clamp(position.y * 2.1, 0.0, 1.0);
          vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          // Organic Meadow Wind Wave
          float breeze = sin(uTime * 2.1 + instWorld.x * 0.55 + instWorld.z * 0.42) * 0.13;
          transformed.x += breeze * tipFactor;
          transformed.z += cos(uTime * 1.7 + instWorld.z * 0.5) * 0.08 * tipFactor;

          // Physical Trampling Bend (Heroes, Mounts, Guardian Pet & Dwarven War-Rig!)
          for (int ti = 0; ti < ${MAX_TRAMPLERS}; ti++) {
            vec4 tr = uTramplers[ti];
            vec2 delta = instWorld.xz - tr.xy;
            float d = length(delta);
            if (d < tr.z && tr.w > 0.01) {
              float push = (1.0 - smoothstep(0.0, tr.z, d)) * tr.w * tipFactor;
              vec2 pushDir = d > 0.001 ? (delta / d) : vec2(1.0, 0.0);
              transformed.x += pushDir.x * push * 0.55;
              transformed.z += pushDir.y * push * 0.55;
              transformed.y *= max(0.18, 1.0 - push * 0.72);
            }
          }
          `,
        );
    };
    this.mat.customProgramCacheKey = () => 'interactive_trampled_grass_v1';

    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, count);
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    let placed = 0;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    let attempts = 0;
    while (placed < count && attempts < count * 12) {
      attempts += 1;
      const x = (rand() * 2 - 1) * 10.6;
      const z = -8.4 + rand() * 19.0;
      // Exclude the brook band running across the front edge of the diorama
      const brookZ = 8.95 - (x - 0.4) * 0.08;
      if (Math.abs(z - brookZ) < 1.65) continue;
      // Exclude the stone bridge and approach
      if (Math.abs(x - 1.2) < 1.75 && z > 6.6) continue;
      // Leave cobblestone central battle road mostly clear for silhouette contrast
      if (Math.abs(z) < 1.45 && Math.abs(x) < 9.2 && rand() < 0.82) continue;

      dummy.position.set(x, 0.01, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const sc = 0.68 + rand() * 0.48;
      dummy.scale.set(sc, sc * (0.82 + rand() * 0.36), sc);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(placed, dummy.matrix);

      tint.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.46 + rand() * 0.16, 0.22 + rand() * 0.1);
      this.mesh.setColorAt(placed, tint);
      placed += 1;
    }
    this.mesh.count = placed;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.computeBoundingSphere();
  }

  public setThemeTint(hexA: number, hexB: number): void {
    const cA = new THREE.Color(hexA).multiplyScalar(0.62);
    const cB = new THREE.Color(hexB).multiplyScalar(0.62);
    const mix = new THREE.Color();
    for (let i = 0; i < this.mesh.count; i++) {
      mix.copy(cA).lerp(cB, (i % 11) / 10);
      this.mesh.setColorAt(i, mix);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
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
 * Dramatic warm Cathedral / Abbey Volumetric God-Rays slanting across the battle diorama.
 */
export class CathedralGodRays {
  public readonly group = new THREE.Group();
  private readonly mat: THREE.ShaderMaterial;
  private readonly geo: THREE.CylinderGeometry;

  constructor() {
    this.group.name = 'CathedralVolumetricGodRays';
    this.geo = new THREE.CylinderGeometry(0.65, 2.65, 19.0, 18, 1, true);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0xffe6a3) },
        uOpacity: { value: 0.14 },
      },
      vertexShader: `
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
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          float edgeSoft = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 1.6);
          float vertFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
          float shimmer = 0.8 + 0.2 * sin(vUv.x * 18.0 + uTime * 0.75);
          float alpha = edgeSoft * vertFade * shimmer * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const configs = [
      { x: -5.5, y: 7.4, z: -2.8, rotZ: -0.34, rotX: 0.16, scale: 1.15 },
      { x: 1.8, y: 7.8, z: -1.4, rotZ: -0.34, rotX: 0.14, scale: 1.35 },
      { x: 7.2, y: 7.2, z: 1.5, rotZ: -0.32, rotX: 0.18, scale: 0.95 },
    ];
    for (const c of configs) {
      const shaft = new THREE.Mesh(this.geo, this.mat);
      shaft.position.set(c.x, c.y, c.z);
      shaft.rotation.set(c.rotX, 0, c.rotZ);
      shaft.scale.setScalar(c.scale);
      this.group.add(shaft);
    }
  }

  public setColor(hex: number): void {
    this.mat.uniforms.uColor.value.setHex(hex);
  }

  public update(elapsedSec: number): void {
    this.mat.uniforms.uTime.value = elapsedSec;
    this.mat.uniforms.uOpacity.value = 0.026 + Math.sin(elapsedSec * 0.65) * 0.008;
  }

  public dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}

/**
 * Selective Bloom Post-Processing Wrapper:
 * - On hardware GPUs: renders full scene through EffectComposer + UnrealBloomPass (threshold 0.88,
 *   so ONLY emissive spell cores, runes, weapon enchants, shield domes, and loot beams bloom!) + OutputPass.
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
        0.18, // restrained crisp highlight bloom (never washes out characters/ground)
        0.22, // tight radius
        1.22, // strict HDR threshold so ONLY true emissive spells subtly glow
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }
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
    if (this.isSoftwareGl || !this.composer) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }

  public dispose(): void {
    this.bloomPass?.dispose();
    this.composer?.dispose();
  }
}
