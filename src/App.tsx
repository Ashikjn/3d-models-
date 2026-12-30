import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import { StudioEngine } from './three/StudioEngine';
import { exportCharacterVideo, triggerBlobDownload } from './three/mp4Exporter';
import {
  downloadStandaloneBearModule,
  downloadStandaloneCharacterModule,
  downloadStandaloneCowModule,
  downloadStandaloneFishModule,
  downloadStandaloneRaccoonModule,
  downloadStandaloneTigerModule,
  downloadStandaloneTigerCubModule,
  downloadStandaloneGoatModule,
  downloadStandaloneHilsaModule,
  downloadStandaloneBdFishModule,
  downloadStandaloneDragonFarmModule,
  downloadStandaloneAppleDateFarmModule,
  downloadStandaloneHydroponicRooftopModule,
  downloadStandaloneMachaGoatFarmModule,
  downloadStandaloneRooftopPigeonFarmModule,
  downloadStandaloneWasteCycleModule,
} from './three/standaloneExporter';
import { TopBar, type DockTabId } from './components/TopBar';
import { StudioDock } from './components/StudioDock';
import {
  ALL_WORLD_GROUPS_VISIBLE,
  CHARACTER_PRESETS,
  DEFAULT_BEAR_CONFIG,
  DEFAULT_COW_CONFIG,
  DEFAULT_FISH_CONFIG,
  DEFAULT_RACCOON_CONFIG,
  DEFAULT_TIGER_CONFIG,
  DEFAULT_TIGER_CUB_CONFIG,
  DEFAULT_GOAT_CONFIG,
  DEFAULT_HILSA_CONFIG,
  DEFAULT_BD_FISH_CONFIG,
  DEFAULT_DRAGON_FARM_CONFIG,
  DEFAULT_APPLE_DATE_CONFIG,
  DEFAULT_HYDRO_CONFIG,
  DEFAULT_MACHA_GOAT_CONFIG,
  DEFAULT_PIGEON_CONFIG,
  DEFAULT_WARDROBE,
  VIDEO_DIMENSIONS,
  WORLD_SHOT_PRESETS,
  type BdFishCollectionConfig,
  type DragonFarmConfig,
  type AppleDateFarmConfig,
  type HydroponicRooftopConfig,
  type MachaGoatFarmConfig,
  type RooftopPigeonFarmConfig,
  type BearConfig,
  type BearObjectId,
  type CameraPresetId,
  type CharacterArchetypeId,
  type CowConfig,
  type ExportProgressState,
  type FishConfig,
  type RaccoonConfig,
  type RaccoonObjectId,
  type StudioState,
  type TigerConfig,
  type TigerCubConfig,
  type GoatConfig,
  type HilsaConfig,
  type VideoExportSettings,
  type WardrobeConfig,
  type WorldGroupId,
  type WorldShotId,
} from './types/studio';

const INITIAL_STUDIO_STATE: StudioState = {
  mode: 'rooftop-pigeon-farm',
  worldShot: 'old-dhaka',
  worldAnchor: 'alley_center_to_rickshaw',
  visibleWorldGroups: { ...ALL_WORLD_GROUPS_VISIBLE },
  animation: 'wave',
  isPlaying: true,
  playbackSpeed: 1.0,
  expression: 'smile',
  talking: false,
  rightHand: 'open',
  leftHand: 'relaxed',
  backdrop: 'studio-light',
  cameraPreset: 'hero',
  wardrobe: DEFAULT_WARDROBE,
  cow: DEFAULT_COW_CONFIG,
  bear: DEFAULT_BEAR_CONFIG,
  raccoon: DEFAULT_RACCOON_CONFIG,
  fish: DEFAULT_FISH_CONFIG,
  tiger: DEFAULT_TIGER_CONFIG,
  tigerCub: DEFAULT_TIGER_CUB_CONFIG,
  goat: DEFAULT_GOAT_CONFIG,
  hilsa: DEFAULT_HILSA_CONFIG,
  bdFish: DEFAULT_BD_FISH_CONFIG,
  dragonFarm: DEFAULT_DRAGON_FARM_CONFIG,
  appleDateFarm: DEFAULT_APPLE_DATE_CONFIG,
  hydroponicRooftop: DEFAULT_HYDRO_CONFIG,
  machaGoatFarm: DEFAULT_MACHA_GOAT_CONFIG,
  rooftopPigeonFarm: DEFAULT_PIGEON_CONFIG,
};

const INITIAL_EXPORT_SETTINGS: VideoExportSettings = {
  aspect: '16:9',
  fps: 30,
  durationSec: 4.0,
  cameraMotion: 'static',
};

const IDLE_EXPORT_PROGRESS: ExportProgressState = {
  isExporting: false,
  phase: 'idle',
  progress: 0,
  currentFrame: 0,
  totalFrames: 0,
  message: '',
  formatLabel: 'MP4',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StudioEngine | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [studio, setStudio] = useState<StudioState>(INITIAL_STUDIO_STATE);
  const [activeTab, setActiveTab] = useState<DockTabId>('motion');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const [exportSettings, setExportSettings] =
    useState<VideoExportSettings>(INITIAL_EXPORT_SETTINGS);
  const [exportProgress, setExportProgress] =
    useState<ExportProgressState>(IDLE_EXPORT_PROGRESS);

  const [renderedVideo, setRenderedVideo] = useState<{
    url: string;
    blob: Blob;
    filename: string;
    format: 'MP4' | 'WEBM';
  } | null>(null);
  const [showVideoModal, setShowVideoModal] = useState(false);

  // Mount Three.js engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new StudioEngine(container, INITIAL_STUDIO_STATE, (lost) => {
      setContextLost(lost);
    });
    engineRef.current = engine;

    return () => {
      abortControllerRef.current?.abort();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync studio state changes into engine without tearing down canvas
  useEffect(() => {
    engineRef.current?.applyState(studio, false);
  }, [studio]);

  // Cleanup object URL on unmount or replacement
  useEffect(() => {
    return () => {
      if (renderedVideo?.url) {
        URL.revokeObjectURL(renderedVideo.url);
      }
    };
  }, [renderedVideo]);

  // Keyboard shortcuts: H to collapse/expand controls, Space to play/pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setStudio((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleUpdateStudio = useCallback((patch: Partial<StudioState>) => {
    setStudio((prev) => {
      const next = { ...prev, ...patch };
      // Smart hand pose pairing when switching primary clips
      if (patch.animation && patch.animation !== prev.animation) {
        if (patch.animation === 'wave') {
          next.rightHand = 'open';
          next.leftHand = 'relaxed';
          next.expression = 'smile';
        } else if (patch.animation === 'explain') {
          next.rightHand = 'open';
          next.leftHand = 'open';
          next.talking = true;
        } else if (patch.animation === 'celebrate') {
          next.rightHand = 'thumbsUp';
          next.leftHand = 'peace';
          next.expression = 'grin';
        } else if (
          patch.animation === 'idle' ||
          patch.animation === 'walk' ||
          patch.animation === 'run' ||
          patch.animation === 'squat'
        ) {
          next.rightHand = 'relaxed';
          next.leftHand = 'relaxed';
        } else if (patch.animation === 'climb' || patch.animation === 'swim') {
          next.rightHand = 'open';
          next.leftHand = 'open';
        }
      }
      return next;
    });
  }, []);

  const handleUpdateWardrobe = useCallback((patch: Partial<WardrobeConfig>) => {
    setStudio((prev) => ({
      ...prev,
      wardrobe: { ...prev.wardrobe, ...patch },
    }));
  }, []);

  const handleUpdateCow = useCallback((patch: Partial<CowConfig>) => {
    setStudio((prev) => ({
      ...prev,
      cow: { ...prev.cow, ...patch },
    }));
  }, []);

  const handleUpdateBear = useCallback((patch: Partial<BearConfig>) => {
    setStudio((prev) => ({
      ...prev,
      bear: { ...prev.bear, ...patch },
    }));
  }, []);

  const handleUpdateRaccoon = useCallback((patch: Partial<RaccoonConfig>) => {
    setStudio((prev) => ({
      ...prev,
      raccoon: { ...prev.raccoon, ...patch },
    }));
  }, []);

  const handleUpdateFish = useCallback((patch: Partial<FishConfig>) => {
    setStudio((prev) => ({
      ...prev,
      fish: { ...prev.fish, ...patch },
    }));
  }, []);

  const handleUpdateTiger = useCallback((patch: Partial<TigerConfig>) => {
    setStudio((prev) => ({
      ...prev,
      tiger: { ...prev.tiger, ...patch },
    }));
  }, []);

  const handleUpdateTigerCub = useCallback((patch: Partial<TigerCubConfig>) => {
    setStudio((prev) => ({
      ...prev,
      tigerCub: { ...prev.tigerCub, ...patch },
    }));
  }, []);

  const handleUpdateGoat = useCallback((patch: Partial<GoatConfig>) => {
    setStudio((prev) => ({
      ...prev,
      goat: { ...prev.goat, ...patch },
    }));
  }, []);

  const handleUpdateHilsa = useCallback((patch: Partial<HilsaConfig>) => {
    setStudio((prev) => ({
      ...prev,
      hilsa: { ...prev.hilsa, ...patch },
    }));
  }, []);

  const handleUpdateBdFish = useCallback((patch: Partial<BdFishCollectionConfig>) => {
    setStudio((prev) => ({
      ...prev,
      bdFish: { ...prev.bdFish, ...patch },
    }));
  }, []);

  const handleUpdateDragonFarm = useCallback((patch: Partial<DragonFarmConfig>) => {
    setStudio((prev) => ({
      ...prev,
      dragonFarm: { ...prev.dragonFarm, ...patch },
    }));
  }, []);

  const handleUpdateAppleDateFarm = useCallback((patch: Partial<AppleDateFarmConfig>) => {
    setStudio((prev) => ({
      ...prev,
      appleDateFarm: { ...prev.appleDateFarm, ...patch },
    }));
  }, []);

  const handleUpdateHydroponicRooftop = useCallback((patch: Partial<HydroponicRooftopConfig>) => {
    setStudio((prev) => ({
      ...prev,
      hydroponicRooftop: { ...prev.hydroponicRooftop, ...patch },
    }));
  }, []);

  const handleUpdateMachaGoatFarm = useCallback((patch: Partial<MachaGoatFarmConfig>) => {
    setStudio((prev) => ({
      ...prev,
      machaGoatFarm: { ...prev.machaGoatFarm, ...patch },
    }));
  }, []);

  const handleUpdateRooftopPigeonFarm = useCallback((patch: Partial<RooftopPigeonFarmConfig>) => {
    setStudio((prev) => ({
      ...prev,
      rooftopPigeonFarm: { ...prev.rooftopPigeonFarm, ...patch },
    }));
  }, []);

  const handleRaccoonAction = useCallback(
    (
      action: 'grab' | 'drop' | 'push' | 'throw' | 'eat' | 'wash' | 'poke' | 'sound' | 'reset',
      objectId?: RaccoonObjectId
    ) => {
      const engine = engineRef.current;
      if (action === 'grab') {
        const target = objectId ?? studio.raccoon.selectedObject;
        engine?.raccoonGrab(target);
        setStudio((prev) => ({
          ...prev,
          raccoon: {
            ...prev.raccoon,
            selectedObject: target,
            heldObject: target,
            expression: 'curious',
          },
        }));
      } else if (action === 'drop') {
        engine?.raccoonDrop();
        setStudio((prev) => ({
          ...prev,
          raccoon: { ...prev.raccoon, heldObject: null },
        }));
      } else if (action === 'push') {
        const target = objectId ?? studio.raccoon.selectedObject;
        engine?.raccoonPush(target);
        setStudio((prev) => ({
          ...prev,
          raccoon: {
            ...prev.raccoon,
            selectedObject: target,
            heldObject: prev.raccoon.heldObject === target ? null : prev.raccoon.heldObject,
            expression: 'mischievous',
          },
        }));
      } else if (action === 'throw') {
        const target = objectId ?? studio.raccoon.selectedObject;
        engine?.raccoonThrow(target);
        setStudio((prev) => ({
          ...prev,
          isPlaying: true,
          raccoon: {
            ...prev.raccoon,
            selectedObject: target,
            heldObject: prev.raccoon.heldObject === target ? null : prev.raccoon.heldObject,
            expression: 'alert',
          },
        }));
      } else if (action === 'eat') {
        const target = objectId ?? studio.raccoon.selectedObject;
        engine?.raccoonEat(target);
        setStudio((prev) => ({
          ...prev,
          isPlaying: true,
          raccoon: {
            ...prev.raccoon,
            selectedObject: target,
            heldObject: target,
            animation: 'eat',
            expression: 'chomp',
            ragdollEnabled: false,
          },
        }));
      } else if (action === 'wash') {
        const target = objectId ?? studio.raccoon.selectedObject;
        engine?.raccoonWash(target);
        setStudio((prev) => ({
          ...prev,
          isPlaying: true,
          raccoon: {
            ...prev.raccoon,
            selectedObject: target,
            heldObject: target,
            animation: 'wash',
            expression: 'happy',
            ragdollEnabled: false,
          },
        }));
      } else if (action === 'poke') {
        engine?.raccoonPoke();
        setStudio((prev) => ({
          ...prev,
          raccoon: { ...prev.raccoon, expression: 'alert' },
        }));
      } else if (action === 'sound') {
        engine?.raccoonReactSound();
        setStudio((prev) => ({
          ...prev,
          raccoon: { ...prev.raccoon, expression: 'alert' },
        }));
      } else if (action === 'reset') {
        engine?.raccoonReset();
        setStudio((prev) => ({
          ...prev,
          raccoon: {
            ...prev.raccoon,
            heldObject: null,
            ragdollEnabled: false,
            animation: 'idle',
            expression: 'mischievous',
          },
        }));
      }
    },
    [studio.raccoon.selectedObject]
  );

  const handleBearAction = useCallback(
    (
      action: 'grab' | 'drop' | 'push' | 'throw' | 'eat' | 'poke' | 'sound' | 'reset',
      objectId?: BearObjectId
    ) => {
      const engine = engineRef.current;
      if (action === 'grab') {
        const target = objectId ?? studio.bear.selectedObject;
        engine?.bearGrab(target);
        setStudio((prev) => ({
          ...prev,
          bear: {
            ...prev.bear,
            selectedObject: target,
            heldObject: target,
            expression: 'curious',
          },
        }));
      } else if (action === 'drop') {
        engine?.bearDrop();
        setStudio((prev) => ({
          ...prev,
          bear: {
            ...prev.bear,
            heldObject: null,
          },
        }));
      } else if (action === 'push') {
        const target = objectId ?? studio.bear.selectedObject;
        engine?.bearPush(target);
        setStudio((prev) => ({
          ...prev,
          bear: {
            ...prev.bear,
            selectedObject: target,
            heldObject: prev.bear.heldObject === target ? null : prev.bear.heldObject,
            expression: 'curious',
          },
        }));
      } else if (action === 'throw') {
        const target = objectId ?? studio.bear.selectedObject;
        engine?.bearThrow(target);
        setStudio((prev) => ({
          ...prev,
          isPlaying: true,
          bear: {
            ...prev.bear,
            selectedObject: target,
            heldObject: prev.bear.heldObject === target ? null : prev.bear.heldObject,
            expression: 'alert',
          },
        }));
      } else if (action === 'eat') {
        const target = objectId ?? studio.bear.selectedObject;
        engine?.bearEat(target);
        setStudio((prev) => ({
          ...prev,
          isPlaying: true,
          bear: {
            ...prev.bear,
            selectedObject: target,
            heldObject: target,
            animation: 'eat',
            expression: 'chomp',
            ragdollEnabled: false,
          },
        }));
      } else if (action === 'poke') {
        engine?.bearPoke();
        setStudio((prev) => ({
          ...prev,
          bear: {
            ...prev.bear,
            expression: 'alert',
          },
        }));
      } else if (action === 'sound') {
        engine?.bearReactSound();
        setStudio((prev) => ({
          ...prev,
          bear: {
            ...prev.bear,
            expression: 'alert',
          },
        }));
      } else if (action === 'reset') {
        engine?.bearReset();
        setStudio((prev) => ({
          ...prev,
          bear: {
            ...prev.bear,
            heldObject: null,
            ragdollEnabled: false,
            animation: 'idle',
            expression: 'calm',
          },
        }));
      }
    },
    [studio.bear.selectedObject]
  );

  const handleSelectCharacter = useCallback((characterId: CharacterArchetypeId) => {
    const preset = CHARACTER_PRESETS.find((p) => p.id === characterId);
    if (!preset) return;
    setStudio((prev) => ({
      ...prev,
      expression: preset.defaultExpression,
      wardrobe: {
        ...preset.wardrobe,
        shadingMode: prev.wardrobe.shadingMode,
        showOutline: prev.wardrobe.showOutline,
      },
    }));
  }, []);

  const handleUpdateExportSettings = useCallback(
    (patch: Partial<VideoExportSettings>) => {
      setExportSettings((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const handleSelectTab = useCallback((tab: DockTabId) => {
    setActiveTab(tab);
    setDockCollapsed(false);
  }, []);

  const handleSelectCameraPreset = useCallback((preset: CameraPresetId) => {
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handleSelectWorldShot = useCallback((shotId: WorldShotId) => {
    const shot = WORLD_SHOT_PRESETS.find((s) => s.id === shotId) ?? WORLD_SHOT_PRESETS[0];
    setStudio((prev) => ({
      ...prev,
      mode: 'world',
      worldShot: shotId,
      worldAnchor: shot.anchor,
    }));
    engineRef.current?.setWorldShot(shotId);
  }, []);

  const handleToggleWorldGroup = useCallback((groupId: WorldGroupId) => {
    setStudio((prev) => ({
      ...prev,
      visibleWorldGroups: {
        ...prev.visibleWorldGroups,
        [groupId]: !prev.visibleWorldGroups[groupId],
      },
    }));
  }, []);

  const handleShowAllWorldGroups = useCallback(() => {
    setStudio((prev) => ({
      ...prev,
      visibleWorldGroups: { ...ALL_WORLD_GROUPS_VISIBLE },
    }));
  }, []);

  const handleFocusCharacter = useCallback(() => {
    engineRef.current?.focusOnCharacter();
  }, []);

  const handleWorldFreeAngle = useCallback(
    (angle: 'birds-eye' | 'street-level' | 'reverse' | 'orbit') => {
      engineRef.current?.setWorldFreeAngle(angle);
    },
    []
  );

  const handleStartExportMP4 = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || exportProgress.isExporting) return;

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setActiveTab('render');
    setDockCollapsed(false);
    setExportProgress({
      isExporting: true,
      phase: 'rendering',
      progress: 0,
      currentFrame: 0,
      totalFrames: Math.round(exportSettings.durationSec * exportSettings.fps),
      message: 'Preparing video encoder...',
      formatLabel: 'MP4',
    });

    try {
      const result = await exportCharacterVideo(
        engine.getExportContext(),
        exportSettings,
        (state) => setExportProgress(state),
        controller.signal
      );

      const url = URL.createObjectURL(result.blob);
      setRenderedVideo({
        url,
        blob: result.blob,
        filename: result.filename,
        format: result.format,
      });

      triggerBlobDownload(result.blob, result.filename);

      setExportProgress({
        isExporting: false,
        phase: 'done',
        progress: 1,
        currentFrame: Math.round(exportSettings.durationSec * exportSettings.fps),
        totalFrames: Math.round(exportSettings.durationSec * exportSettings.fps),
        message: `Saved ${result.filename}`,
        formatLabel: result.format,
      });
      setShowVideoModal(true);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setExportProgress(IDLE_EXPORT_PROGRESS);
      } else {
        setExportProgress({
          isExporting: false,
          phase: 'error',
          progress: 0,
          currentFrame: 0,
          totalFrames: 0,
          message: err instanceof Error ? err.message : 'Video export failed',
          formatLabel: 'MP4',
        });
      }
    } finally {
      abortControllerRef.current = null;
    }
  }, [exportProgress.isExporting, exportSettings]);

  const handleCancelExportMP4 = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const handleExportGLB = useCallback(async () => {
    await engineRef.current?.exportGLB();
  }, []);

  const handleExportJSON = useCallback(async () => {
    await engineRef.current?.exportJSON();
  }, []);

  const handleExportAssetJSON = useCallback(
    async (asset: 'rooftop-pigeon-farm' | 'macha-goat-farm' | 'hydroponic-rooftop' | 'apple-date-farm' | 'dragon-farm' | 'bd-fish' | 'hilsa' | 'goat' | 'tiger' | 'tiger-cub' | 'fish' | 'raccoon' | 'bear' | 'cow-calf' | 'world' | 'character') => {
      const engine = engineRef.current;
      if (!engine) return;
      if (asset === 'world') {
        await engine.exportWorldJSON();
      } else if (asset === 'cow-calf') {
        await engine.exportCattleJSON();
      } else if (asset === 'bear') {
        await engine.exportBearJSON();
      } else if (asset === 'raccoon') {
        await engine.exportRaccoonJSON();
      } else if (asset === 'fish') {
        await engine.exportFishJSON();
      } else if (asset === 'tiger') {
        await engine.exportTigerJSON();
      } else if (asset === 'tiger-cub') {
        await engine.exportTigerCubJSON();
      } else if (asset === 'goat') {
        await engine.exportGoatJSON();
      } else if (asset === 'hilsa') {
        await engine.exportHilsaJSON();
      } else if (asset === 'bd-fish') {
        const sp = studio.bdFish.viewMode === 'single' ? studio.bdFish.selectedSpecies : undefined;
        await engine.exportBdFishJSON(sp);
      } else if (asset === 'dragon-farm') {
        await engine.exportDragonFarmJSON();
      } else if (asset === 'apple-date-farm') {
        await engine.exportAppleDateFarmJSON();
      } else if (asset === 'hydroponic-rooftop') {
        await engine.exportHydroponicRooftopJSON();
      } else if (asset === 'macha-goat-farm') {
        await engine.exportMachaGoatFarmJSON();
      } else if (asset === 'rooftop-pigeon-farm') {
        await engine.exportRooftopPigeonFarmJSON();
      } else {
        await engine.exportCharacterJSON();
      }
    },
    [studio.bdFish.selectedSpecies, studio.bdFish.viewMode]
  );

  const handleExportAssetTXT = useCallback(
    (asset: 'rooftop-pigeon-farm' | 'macha-goat-farm' | 'hydroponic-rooftop' | 'apple-date-farm' | 'dragon-farm' | 'bd-fish' | 'hilsa' | 'goat' | 'tiger' | 'tiger-cub' | 'fish' | 'raccoon' | 'bear' | 'cow-calf' | 'world' | 'character') => {
      if (asset === 'world') {
        downloadStandaloneWasteCycleModule(studio, 'txt');
      } else if (asset === 'cow-calf') {
        downloadStandaloneCowModule(studio, 'txt');
      } else if (asset === 'bear') {
        downloadStandaloneBearModule(studio, 'txt');
      } else if (asset === 'raccoon') {
        downloadStandaloneRaccoonModule(studio, 'txt');
      } else if (asset === 'fish') {
        downloadStandaloneFishModule(studio, 'txt');
      } else if (asset === 'tiger') {
        downloadStandaloneTigerModule(studio, 'txt');
      } else if (asset === 'tiger-cub') {
        downloadStandaloneTigerCubModule(studio, 'txt');
      } else if (asset === 'goat') {
        downloadStandaloneGoatModule(studio, 'txt');
      } else if (asset === 'hilsa') {
        downloadStandaloneHilsaModule(studio, 'txt');
      } else if (asset === 'bd-fish') {
        downloadStandaloneBdFishModule(studio, 'txt');
      } else if (asset === 'dragon-farm') {
        downloadStandaloneDragonFarmModule(studio, 'txt');
      } else if (asset === 'apple-date-farm') {
        downloadStandaloneAppleDateFarmModule(studio, 'txt');
      } else if (asset === 'hydroponic-rooftop') {
        downloadStandaloneHydroponicRooftopModule(studio, 'txt');
      } else if (asset === 'macha-goat-farm') {
        downloadStandaloneMachaGoatFarmModule(studio, 'txt');
      } else if (asset === 'rooftop-pigeon-farm') {
        downloadStandaloneRooftopPigeonFarmModule(studio, 'txt');
      } else {
        downloadStandaloneCharacterModule(studio, 'txt');
      }
    },
    [studio]
  );

  const handleExportStandalone = useCallback(
    (format: 'ts' | 'txt') => {
      if (studio.mode === 'world') {
        downloadStandaloneWasteCycleModule(studio, format);
      } else if (studio.mode === 'cow-calf') {
        downloadStandaloneCowModule(studio, format);
      } else if (studio.mode === 'bear') {
        downloadStandaloneBearModule(studio, format);
      } else if (studio.mode === 'raccoon') {
        downloadStandaloneRaccoonModule(studio, format);
      } else if (studio.mode === 'fish') {
        downloadStandaloneFishModule(studio, format);
      } else if (studio.mode === 'tiger') {
        downloadStandaloneTigerModule(studio, format);
      } else if (studio.mode === 'tiger-cub') {
        downloadStandaloneTigerCubModule(studio, format);
      } else if (studio.mode === 'goat') {
        downloadStandaloneGoatModule(studio, format);
      } else if (studio.mode === 'hilsa') {
        downloadStandaloneHilsaModule(studio, format);
      } else if (studio.mode === 'bd-fish') {
        downloadStandaloneBdFishModule(studio, format);
      } else if (studio.mode === 'dragon-farm') {
        downloadStandaloneDragonFarmModule(studio, format);
      } else if (studio.mode === 'apple-date-farm') {
        downloadStandaloneAppleDateFarmModule(studio, format);
      } else if (studio.mode === 'hydroponic-rooftop') {
        downloadStandaloneHydroponicRooftopModule(studio, format);
      } else if (studio.mode === 'macha-goat-farm') {
        downloadStandaloneMachaGoatFarmModule(studio, format);
      } else if (studio.mode === 'rooftop-pigeon-farm') {
        downloadStandaloneRooftopPigeonFarmModule(studio, format);
      } else {
        downloadStandaloneCharacterModule(studio, format);
      }
    },
    [studio]
  );

  const handleExportCharacterStandalone = useCallback(
    (format: 'ts' | 'txt') => {
      downloadStandaloneCharacterModule(studio, format);
    },
    [studio]
  );

  const isDarkBackdrop = studio.mode !== 'world' && studio.backdrop === 'slate-dark';
  const activeDim = VIDEO_DIMENSIONS[exportSettings.aspect];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#EEF1F5] select-none">
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        className="absolute inset-0 pt-14"
        aria-label="3D Flat Vector Character and Waste Cycle City Viewport"
      />

      {/* Safe Frame Aspect Overlay when Render Tab is open */}
      {activeTab === 'render' && !exportProgress.isExporting && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center pt-14 pb-44">
          <div
            className="relative border border-dashed border-[#0D9488]/60 shadow-[0_0_0_9999px_rgba(15,23,42,0.08)] transition-all duration-200"
            style={{
              aspectRatio: `${activeDim.width} / ${activeDim.height}`,
              height:
                activeDim.height >= activeDim.width
                  ? 'min(62vh, 520px)'
                  : 'min(48vh, 420px)',
              maxWidth: '82vw',
            }}
          >
            <div className="absolute -top-6 left-0 text-[11px] font-medium text-[#0F766E] font-mono-tabular">
              {activeDim.tag} · {activeDim.label}
            </div>
          </div>
        </div>
      )}

      {/* Optional 9:16 YouTube Shorts Safe-Zone Guide (middle 70% framed) */}
      {((studio.mode === 'hydroponic-rooftop' && studio.hydroponicRooftop.showSafeZone) ||
        (studio.mode === 'macha-goat-farm' && studio.machaGoatFarm.showSafeZone) ||
        (studio.mode === 'rooftop-pigeon-farm' && studio.rooftopPigeonFarm.showSafeZone)) &&
        activeTab !== 'render' &&
        !exportProgress.isExporting && (
          <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center pt-14 pb-28">
            <div
              className="relative border-2 border-dashed border-emerald-400/80 shadow-[0_0_0_9999px_rgba(15,23,42,0.12)]"
              style={{ aspectRatio: '9 / 16', height: 'min(76vh, 640px)', maxWidth: '90vw' }}
            >
              <div className="absolute inset-x-0 top-[15%] bottom-[15%] border-y border-dashed border-white/75" />
              <div className="absolute -top-6 left-0 text-[11px] font-semibold text-emerald-700 font-mono-tabular">
                9:16 · 1080×1920 Safe Zone (70% center)
              </div>
            </div>
          </div>
        )}

      {/* WebGL Context Lost Graceful Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/80 p-6 text-center text-white">
          <div className="max-w-sm space-y-2 rounded-xl border border-white/15 bg-slate-900 p-6">
            <h2 className="text-base font-semibold">3D Graphics Context Paused</h2>
            <p className="text-xs text-slate-300">
              WebGL context was temporarily suspended by the browser. Reload the page or wait a moment for restoration.
            </p>
          </div>
        </div>
      )}

      {/* Top Navigation Contract */}
      <TopBar
        activeTab={activeTab}
        isExporting={exportProgress.isExporting}
        isDarkBackdrop={isDarkBackdrop}
        onSelectTab={handleSelectTab}
        onQuickRender={() => {
          if (activeTab !== 'render') {
            handleSelectTab('render');
          } else {
            void handleStartExportMP4();
          }
        }}
      />

      {/* Collapsible Bottom Control Dock */}
      <StudioDock
        activeTab={activeTab}
        collapsed={dockCollapsed}
        studio={studio}
        exportSettings={exportSettings}
        exportProgress={exportProgress}
        lastRenderedVideoUrl={renderedVideo?.url ?? null}
        lastRenderedFilename={renderedVideo?.filename ?? null}
        onTabChange={handleSelectTab}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        onUpdateStudio={handleUpdateStudio}
        onUpdateWardrobe={handleUpdateWardrobe}
        onUpdateCow={handleUpdateCow}
        onUpdateBear={handleUpdateBear}
        onBearAction={handleBearAction}
        onUpdateRaccoon={handleUpdateRaccoon}
        onRaccoonAction={handleRaccoonAction}
        onUpdateFish={handleUpdateFish}
        onUpdateTiger={handleUpdateTiger}
        onUpdateTigerCub={handleUpdateTigerCub}
        onUpdateGoat={handleUpdateGoat}
        onUpdateHilsa={handleUpdateHilsa}
        onUpdateBdFish={handleUpdateBdFish}
        onUpdateDragonFarm={handleUpdateDragonFarm}
        onUpdateAppleDateFarm={handleUpdateAppleDateFarm}
        onUpdateHydroponicRooftop={handleUpdateHydroponicRooftop}
        onUpdateMachaGoatFarm={handleUpdateMachaGoatFarm}
        onUpdateRooftopPigeonFarm={handleUpdateRooftopPigeonFarm}
        onSelectCharacter={handleSelectCharacter}
        onUpdateExportSettings={handleUpdateExportSettings}
        onSelectCameraPreset={handleSelectCameraPreset}
        onSelectWorldShot={handleSelectWorldShot}
        onToggleWorldGroup={handleToggleWorldGroup}
        onShowAllWorldGroups={handleShowAllWorldGroups}
        onFocusCharacter={handleFocusCharacter}
        onWorldFreeAngle={handleWorldFreeAngle}
        onStartExportMP4={() => void handleStartExportMP4()}
        onCancelExportMP4={handleCancelExportMP4}
        onExportGLB={() => void handleExportGLB()}
        onExportJSON={() => void handleExportJSON()}
        onExportAssetJSON={(asset) => void handleExportAssetJSON(asset)}
        onExportAssetTXT={handleExportAssetTXT}
        onExportStandalone={handleExportStandalone}
        onExportCharacterStandalone={handleExportCharacterStandalone}
        onPreviewRenderedVideo={() => setShowVideoModal(true)}
      />

      {/* Rendered MP4 Preview Modal */}
      {showVideoModal && renderedVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Rendered MP4 Video Preview"
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <span>Rendered {renderedVideo.format} Preview</span>
                <span className="text-xs font-normal text-slate-500 font-mono-tabular">
                  · {(renderedVideo.blob.size / (1024 * 1024)).toFixed(2)} MB
                </span>
              </div>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setShowVideoModal(false)}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="bg-slate-950 flex items-center justify-center p-4">
              <video
                src={renderedVideo.url}
                controls
                autoPlay
                loop
                playsInline
                className="max-h-[60vh] w-auto rounded-lg"
              />
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-slate-200 px-5 py-3.5">
              <span className="truncate text-xs text-slate-500 font-mono-tabular">
                {renderedVideo.filename}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowVideoModal(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Continue Editing
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerBlobDownload(renderedVideo.blob, renderedVideo.filename)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Save {renderedVideo.format}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
