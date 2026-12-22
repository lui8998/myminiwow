import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createInitialMountsAndPetsState } from '../../sim/systems/mountsAndPetsEngine';
import { createActiveSiegeInvasion, getSiegeInvasionDef } from '../../sim/systems/siegeAndRaidEngine';
import { computeWarRigSpecs, createInitialWarRigState } from '../../sim/systems/siegeVehicleEngine';
import { CathedralGodRays, InteractiveGrassField } from '../RichWorldStage';
import {
  attachHeroPauldronsAndVerletCape,
  GuardianPet3DVisual,
  Mount3DVisual,
  SiegeGate3DVisual,
  WarRig3DVisual,
} from '../UltraHeroRig';

describe('Gate 5 — Overhaul 4 Ultra-Fidelity 3D Rigs, Verlet Cloth, War-Rig, Mounts/Pets & Interactive Grass', () => {
  it('1. Attaches layered Warcraft 3D Pauldrons & runs stable zero-NaN Verlet physics cloth simulation', () => {
    const body = new THREE.Group();
    const { cape, pauldronsGroup } = attachHeroPauldronsAndVerletCape(body, 'DAWNBRINGER');

    expect(pauldronsGroup.children.length).toBe(2); // Left + Right multi-layered pauldrons
    expect(pauldronsGroup.children[0].children.length).toBeGreaterThanOrEqual(4); // Dome + Outer Plate + Finial + Bloom Gem + Embossed Medallion & Rivets

    // Step Verlet cape through a sprint forward & turn
    for (let i = 0; i < 40; i++) {
      cape.update(0.016, i * 0.016, i * 0.14, Math.sin(i * 0.1) * 0.3, 0.35);
    }

    const posAttr = cape.mesh.geometry.attributes.position as THREE.BufferAttribute;
    expect(posAttr.count).toBe(35); // 5x7 vertex grid
    let finiteCount = 0;
    let movedBack = false;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) finiteCount += 1;
      if (z < -0.05) movedBack = true;
    }
    expect(finiteCount).toBe(35);
    expect(movedBack).toBe(true);
    cape.dispose();
  });

  it('2. Builds 3D Dwarven Steam War-Rig & dynamically upgrades all 4 modular visual attachments Tier 1 -> Tier 5', () => {
    const rig3D = new WarRig3DVisual();
    const state = createInitialWarRigState();
    state.deployed = true;
    const specs = computeWarRigSpecs(state.upgrades, [], state.crewAssignments);

    rig3D.sync(state, specs, 0.016, 1.0, { x: 6, z: 0 });
    expect(rig3D.root.visible).toBe(true);

    let meshCountTier1 = 0;
    rig3D.root.traverse((o) => {
      if (o instanceof THREE.Mesh) meshCountTier1 += 1;
    });

    // Upgrade all 4 Garage slots to Tier 5 (Twin Cannon, 4 Shield Pylons, Dual Stacks, 7 Plow Spikes)
    state.upgrades = {
      CHASSIS_RAM: 5,
      MAIN_CANNON: 5,
      TURRET_SHIELD: 5,
      STEAM_ENGINE: 5,
    };
    rig3D.sync(state, specs, 0.016, 2.0, { x: 8, z: 1 });

    let meshCountTier5 = 0;
    rig3D.root.traverse((o) => {
      if (o instanceof THREE.Mesh) meshCountTier5 += 1;
    });
    expect(meshCountTier5).toBeGreaterThan(meshCountTier1);
    rig3D.dispose();
  });

  it('3. Renders 3D Royal Mount with Barding, 3-Stage Evolving Pet with Loot Orbs, and Destructible Siege Gate', () => {
    const scene = new THREE.Scene();
    const mount3D = new Mount3DVisual();
    const pet3D = new GuardianPet3DVisual(scene);
    const gate3D = new SiegeGate3DVisual();
    const mp = createInitialMountsAndPetsState();

    // Mount with Barding Armor
    mp.stables.mounted = true;
    mp.stables.activeMountId = 'stormwing_gryphon';
    mp.stables.barding = { SADDLE: 2, BARDING_ARMOR: 2, HORSESHOES: 2 };
    mount3D.sync(mp.stables, { x: 2, z: -1 }, 0.4, 0.016, 1.2);
    expect(mount3D.root.visible).toBe(true);

    // 3-Stage Evolving Pet + Ground Loot Orb sync
    mp.pet.stage = 3;
    mp.pet.pos = { x: 4.2, z: 1.5 };
    mp.pet.pendingLootOrbs = [
      { id: 'orb_1', x: 5.0, z: 2.0, goldBonus: 12, dustBonus: 3, label: 'Loot', remainingTicks: 200 },
    ];
    for (let i = 0; i < 30; i++) pet3D.sync(mp.pet, 0.05, i * 0.05);
    expect(scene.children.length).toBe(1); // 1 glowing Loot Orb spawned in scene

    // Siege Gate damage stages (INTACT -> COLLAPSED)
    const siege = createActiveSiegeInvasion(getSiegeInvasionDef('siege_goldbrook_gate'));
    siege.gateStage = 'COLLAPSED';
    gate3D.sync(siege, 0.1);
    expect(gate3D.root.visible).toBe(true);

    mount3D.dispose();
    pet3D.dispose();
    gate3D.dispose();
  });

  it('4. Builds 2,200-tuft Interactive Trampled Grass Field & Cathedral Volumetric God-Rays', () => {
    const grass = new InteractiveGrassField(2200);
    const rays = new CathedralGodRays();

    expect(grass.mesh.count).toBe(2200);
    expect(rays.group.children.length).toBe(3);

    grass.setThemeTint(0x3a6b35, 0x528f44);
    grass.update(2.5, [
      { x: 0, z: 0, radius: 2.85, strength: 1.25 },
      { x: 3.5, z: -1.2, radius: 1.15, strength: 0.85 },
    ]);
    rays.setColor(0xffe6a3);
    rays.update(2.5);

    grass.dispose();
    rays.dispose();
  });
});
