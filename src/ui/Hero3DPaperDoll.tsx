import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RotateCcw } from 'lucide-react';
import { getClassIconUrl } from '../art/WarcraftIconGenerator';
import { localizeClass, localizeHeroName, type Locale } from '../i18n/locale';
import { proceduralRigAdapter } from '../renderer/ProceduralRig';
import { createContactShadowTexture } from '../renderer/textures';
import type { UnitState } from '../sim/types';

export interface Hero3DPaperDollProps {
  hero: UnitState;
  lang: Locale;
  avgIlvl: number;
}

export const Hero3DPaperDoll: React.FC<Hero3DPaperDollProps> = ({ hero, lang, avgIlvl }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rotYRef = useRef<number>(0.35);
  const draggingRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const [webglFailed, setWebglFailed] = useState(false);

  const mainHand = hero.equipment.MainHand;
  const weaponKey = `${mainHand?.id ?? 'none'}-${mainHand?.rarity ?? 'COMMON'}-${mainHand?.enchantId ?? 'none'}`;
  const classId = hero.classId ?? 'VANGUARD';
  const heroName = localizeHeroName(lang, hero.classId, hero.name);
  const cls = localizeClass(lang, classId);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(220, container.clientWidth || 260);
    const height = Math.max(280, container.clientHeight || 340);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 1.54, 4.25);
    camera.lookAt(0, 1.06, 0);

    // Warm Warcraft Armory 3-point stage lighting
    const hemi = new THREE.HemisphereLight(0xffe6b3, 0x1c2540, 1.25);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.4);
    keyLight.position.set(2.8, 4.5, 3.6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.65);
    rimLight.position.set(-3.2, 2.8, -2.6);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xf59e0b, 1.35, 8);
    fillLight.position.set(0, 0.9, 2.4);
    scene.add(fillLight);

    // Ornate Circular Hero Pedestal
    const pedestalGroup = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x1e2536,
      roughness: 0.72,
      metalness: 0.28,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd4a442,
      roughness: 0.28,
      metalness: 0.84,
      emissive: 0x5c3e08,
      emissiveIntensity: 0.25,
    });
    const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.24, 0.16, 32), stoneMat);
    baseDisc.position.y = -0.08;
    pedestalGroup.add(baseDisc);

    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(1.13, 0.035, 10, 48), goldTrimMat);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.01;
    pedestalGroup.add(goldRing);

    const runeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.82, 32),
      new THREE.MeshBasicMaterial({
        color: 0xf5c542,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      }),
    );
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.y = 0.015;
    pedestalGroup.add(runeRing);
    scene.add(pedestalGroup);

    // Hero 3D Rig
    const shadowTex = createContactShadowTexture();
    const rig = proceduralRigAdapter.createRig(hero, shadowTex);
    rig.root.position.set(0, 0, 0);
    rig.root.scale.setScalar(1.0);
    rig.formationRingGroup.visible = false;
    rig.aggroRing.visible = false;
    rig.selectRing.visible = false;
    rig.updateWeaponVisual(mainHand?.rarity, mainHand?.id, mainHand?.enchantId);
    scene.add(rig.root);

    const glCtx = renderer.getContext();
    const rendererStr = String(glCtx?.getParameter(glCtx.RENDERER) ?? '');
    const isSoftwareGl = /swiftshader|llvmpipe|softpipe|mesa/i.test(rendererStr);

    let rafId = 0;
    let lastRenderAt = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      if (isSoftwareGl && now - lastRenderAt < 180) return;
      lastRenderAt = now;

      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      if (!draggingRef.current.active) {
        rotYRef.current += dt * 0.35;
      }
      rig.root.rotation.y = rotYRef.current;
      if (rig.glbAnim) {
        rig.bodyGroup.position.y = 0;
        rig.glbAnim.update(dt);
      } else {
        rig.bodyGroup.position.y = Math.sin(elapsed * 2.4) * 0.022;
        if (rig.capePivot) {
          rig.capePivot.rotation.x = 0.1 + Math.sin(elapsed * 2.1) * 0.05;
        }
        if (rig.arcaneHalo) {
          rig.arcaneHalo.rotation.z = elapsed * 0.9;
        }
      }
      runeRing.rotation.z = -elapsed * 0.25;
      renderer?.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container || !renderer) return;
      const w = Math.max(200, container.clientWidth || 260);
      const h = Math.max(260, container.clientHeight || 340);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer?.domElement.removeEventListener('webglcontextlost', onContextLost);
      rig.dispose();
      shadowTex.dispose();
      stoneMat.dispose();
      goldTrimMat.dispose();
      renderer?.dispose();
    };
  }, [hero.id, classId, weaponKey]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = { active: true, lastX: e.clientX };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current.active) return;
    const dx = e.clientX - draggingRef.current.lastX;
    draggingRef.current.lastX = e.clientX;
    rotYRef.current += dx * 0.014;
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div
      data-testid="hero-3d-paperdoll"
      className="relative flex flex-col items-center justify-between h-full min-h-[330px] rounded-md border border-[#c89b3c]/35 overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 35%, rgba(45,62,102,0.52) 0%, rgba(16,21,34,0.92) 58%, rgba(9,11,18,0.98) 100%)',
      }}
    >
      {/* Top nameplate overlay */}
      <div className="w-full px-3 pt-2.5 pb-1 flex items-center justify-between z-10 pointer-events-none">
        <div>
          <div className="font-display text-sm font-bold text-[#ffe28a] leading-tight">
            {heroName}
          </div>
          <div className="text-[10px] text-[#b8b09c]">
            {lang === 'zh' ? `${hero.level}级` : `Lv.${hero.level}`} · {cls.className}
          </div>
        </div>
        <div className="px-2 py-0.5 rounded bg-[#161c2a]/90 border border-[#c89b3c]/50 text-[11px] font-mono-nums font-bold text-[#ffd166]">
          {lang === 'zh' ? `装等 ${avgIlvl}` : `iLvl ${avgIlvl}`}
        </div>
      </div>

      {/* Interactive 3D Stage */}
      {webglFailed ? (
        <div className="flex-1 flex flex-col items-center justify-center p-4">
          <img
            src={getClassIconUrl(classId)}
            alt={heroName}
            className="w-28 h-28 rounded-full border-2 border-[#c89b3c] shadow-lg"
          />
        </div>
      ) : (
        <div
          ref={containerRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="flex-1 w-full cursor-grab active:cursor-grabbing touch-none"
          title={lang === 'zh' ? '按住鼠标左右拖动旋转英雄' : 'Drag horizontally to rotate 3D hero'}
        />
      )}

      {/* Bottom drag hint & reset rotation */}
      <div className="w-full px-2.5 py-1.5 flex items-center justify-between bg-[#0a0d14]/85 border-t border-[#c89b3c]/20 text-[10px] text-[#9f9785] z-10">
        <span>{lang === 'zh' ? '↔ 拖拽旋转 3D 英雄全身像' : '↔ Drag to rotate 3D hero'}</span>
        <button
          type="button"
          onClick={() => {
            rotYRef.current = 0.35;
          }}
          className="p-1 text-[#c89b3c] hover:text-[#ffe28a] cursor-pointer"
          title={lang === 'zh' ? '重置视角' : 'Reset angle'}
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
