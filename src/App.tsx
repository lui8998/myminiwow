import { useEffect, useRef } from 'react';
import { IsometricScene } from './renderer/IsometricScene';
import { useGameStore } from './store/useGameStore';
import { DawnLogsWCLModal } from './ui/DawnLogsWCLModal';
import { EndgameSiegeAndAuctionModal } from './ui/EndgameSiegeAndAuctionModal';
import { GambitEditorModal } from './ui/GambitEditorModal';
import { GuildModal } from './ui/GuildModal';
import { HUDLayout } from './ui/HUDLayout';
import { InventoryAndPaperDoll } from './ui/InventoryAndPaperDoll';
import { OfflineReportModal } from './ui/OfflineReportModal';
import { ParchmentQuestDialog } from './ui/ParchmentQuestDialog';
import { PartyCompositionModal } from './ui/PartyCompositionModal';
import { QuestJournalModal } from './ui/QuestJournalModal';
import { SanctuaryModal } from './ui/SanctuaryModal';
import { SkillForgeWorkshop } from './ui/SkillForgeWorkshop';
import { StablesAndPetsModal } from './ui/StablesAndPetsModal';
import { TalentTreeModal } from './ui/TalentTreeModal';
import { TitanRelicsModal } from './ui/TitanRelicsModal';
import { TitleScreen } from './ui/TitleScreen';
import { CombatLogModal, PauseModal, SaveDataModal } from './ui/UtilityModals';
import { WarRigGarageModal } from './ui/WarRigGarageModal';
import { WorldMapModal } from './ui/WorldMapModal';

export function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const fctOverlayRef = useRef<HTMLDivElement | null>(null);

  const boot = useGameStore((s) => s.boot);
  const screen = useGameStore((s) => s.screen);

  // Sync top-level screen state to document.body.dataset.state for deterministic inspection
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  // Boot simulation worker & IndexedDB persistence once
  useEffect(() => {
    void boot();
  }, [boot]);

  // Mount Three.js 2.5D Isometric World once into isolated mount container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    const overlayEl = fctOverlayRef.current;
    if (!mountEl || !overlayEl) return;

    const scene = new IsometricScene(mountEl, overlayEl, {
      onHeroSelect: (heroId: string) => {
        useGameStore.getState().selectHero(heroId);
      },
      onEnemyTarget: (enemyId: string) => {
        useGameStore.getState().setHardTarget(enemyId);
      },
      onGroundMove: (x: number, z: number) => {
        useGameStore.getState().setMoveTarget(x, z);
      },
      onQuestGiverClick: () => {
        useGameStore.getState().openParchmentQuest();
      },
      onBattlefieldObjectClick: (objectId: string) => {
        useGameStore.getState().interactBattlefieldObject(objectId);
      },
    });

    return () => {
      scene.dispose();
    };
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0c1018] select-none">
      {/* Isolated Full-Viewport WebGL Canvas Layer */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas"
        className="fixed inset-0 z-0"
      />

      {/* Projected Floating Combat Text Overlay */}
      <div
        ref={fctOverlayRef}
        className="fixed inset-0 z-10 pointer-events-none overflow-hidden"
      />

      {/* Title Diorama & Character Creator */}
      <TitleScreen />

      {/* Live Playing HUD (Unit Frames, Action Bar, Recount Meter, DBM Warning, Dock) */}
      <HUDLayout />

      {/* Game Modals */}
      <WarRigGarageModal />
      <StablesAndPetsModal />
      <DawnLogsWCLModal />
      <EndgameSiegeAndAuctionModal />
      <TitanRelicsModal />
      <SkillForgeWorkshop />
      <PartyCompositionModal />
      <InventoryAndPaperDoll />
      <GambitEditorModal />
      <TalentTreeModal />
      <QuestJournalModal />
      <ParchmentQuestDialog />
      <SanctuaryModal />
      <GuildModal />
      <WorldMapModal />
      <OfflineReportModal />
      <CombatLogModal />
      <SaveDataModal />
      <PauseModal />
    </div>
  );
}

export default App;
