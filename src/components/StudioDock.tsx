import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Code2,
  Download,
  FileText,
  Film,
  Pause,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import {
  ANIMATION_OPTIONS,
  BEAR_ANIMATION_OPTIONS,
  BEAR_CLIMB_TARGETS,
  BEAR_EXPRESSION_OPTIONS,
  BEAR_FUR_OPTIONS,
  BEAR_OBJECT_OPTIONS,
  CATTLE_PRESETS,
  CHARACTER_PRESETS,
  COW_ANIMATION_OPTIONS,
  COW_COAT_OPTIONS,
  DEFAULT_BEAR_JOINTS,
  DEFAULT_RACCOON_JOINTS,
  EXPRESSION_OPTIONS,
  FISH_ANIMATION_OPTIONS,
  FISH_SIZE_OPTIONS,
  FISH_SIZE_SPECS,
  FISH_SPECIES_OPTIONS,
  FISH_VIEW_OPTIONS,
  HAND_GESTURE_OPTIONS,
  OUTFIT_PRESETS,
  RACCOON_ANIMATION_OPTIONS,
  RACCOON_CLIMB_TARGETS,
  RACCOON_EXPRESSION_OPTIONS,
  RACCOON_FUR_OPTIONS,
  RACCOON_OBJECT_OPTIONS,
  TIGER_ANIMATION_OPTIONS,
  TIGER_CUB_ANIMATION_OPTIONS,
  TIGER_FUR_OPTIONS,
  GOAT_ANIMATION_OPTIONS,
  GOAT_COAT_OPTIONS,
  HILSA_ANIMATION_OPTIONS,
  HILSA_SIZE_OPTIONS,
  HILSA_VARIANT_OPTIONS,
  HILSA_WATER_MODE_OPTIONS,
  BD_FISH_SPECIES_OPTIONS,
  BD_FISH_VIEW_OPTIONS,
  BD_FISH_ANIMATION_OPTIONS,
  DRAGON_FARM_MOOD_OPTIONS,
  DRAGON_FARM_VIEW_OPTIONS,
  APPLE_DATE_FOCUS_OPTIONS,
  APPLE_DATE_ENV_OPTIONS,
  APPLE_DATE_WEATHER_OPTIONS,
  HYDRO_SHOT_OPTIONS,
  HYDRO_SHIRT_OPTIONS,
  HYDRO_PROP_OPTIONS,
  MACHA_SHOT_OPTIONS,
  MACHA_WEATHER_OPTIONS,
  MACHA_SHIRT_OPTIONS,
  MACHA_PROP_OPTIONS,
  PIGEON_SCENE_OPTIONS,
  PIGEON_LIGHTING_OPTIONS,
  PIGEON_SHIRT_OPTIONS,
  VIDEO_DIMENSIONS,
  WORLD_ANCHOR_OPTIONS,
  WORLD_GROUP_OPTIONS,
  WORLD_SHOT_PRESETS,
  type BackdropId,
  type BearConfig,
  type BearJointOffsets,
  type BearObjectId,
  type CameraPresetId,
  type CattleSex,
  type CharacterArchetypeId,
  type CowConfig,
  type ExportProgressState,
  type EyewearId,
  type FishConfig,
  type HeadwearId,
  type OutfitStyleId,
  type RaccoonConfig,
  type RaccoonJointOffsets,
  type RaccoonObjectId,
  type ShadingMode,
  type StudioMode,
  type StudioState,
  type TigerConfig,
  type TigerCubConfig,
  type GoatConfig,
  type HilsaConfig,
  type HilsaShadingMode,
  type BdFishCollectionConfig,
  type BdFishShadingMode,
  type DragonFarmConfig,
  type DragonFarmShadingMode,
  type AppleDateFarmConfig,
  type HydroponicRooftopConfig,
  type MachaGoatFarmConfig,
  type RooftopPigeonFarmConfig,
  type VideoAspectId,
  type VideoExportSettings,
  type WardrobeConfig,
  type WorldAnchorId,
  type WorldGroupId,
  type WorldShotId,
} from '../types/studio';
import type { DockTabId } from './TopBar';

interface StudioDockProps {
  activeTab: DockTabId;
  collapsed: boolean;
  studio: StudioState;
  exportSettings: VideoExportSettings;
  exportProgress: ExportProgressState;
  lastRenderedVideoUrl: string | null;
  lastRenderedFilename: string | null;
  onTabChange: (tab: DockTabId) => void;
  onToggleCollapse: () => void;
  onUpdateStudio: (patch: Partial<StudioState>) => void;
  onUpdateWardrobe: (patch: Partial<WardrobeConfig>) => void;
  onUpdateCow: (patch: Partial<CowConfig>) => void;
  onUpdateBear: (patch: Partial<BearConfig>) => void;
  onBearAction: (
    action: 'grab' | 'drop' | 'push' | 'throw' | 'eat' | 'poke' | 'sound' | 'reset',
    objectId?: BearObjectId
  ) => void;
  onUpdateRaccoon: (patch: Partial<RaccoonConfig>) => void;
  onRaccoonAction: (
    action: 'grab' | 'drop' | 'push' | 'throw' | 'eat' | 'wash' | 'poke' | 'sound' | 'reset',
    objectId?: RaccoonObjectId
  ) => void;
  onUpdateFish: (patch: Partial<FishConfig>) => void;
  onUpdateTiger: (patch: Partial<TigerConfig>) => void;
  onUpdateTigerCub: (patch: Partial<TigerCubConfig>) => void;
  onUpdateGoat: (patch: Partial<GoatConfig>) => void;
  onUpdateHilsa: (patch: Partial<HilsaConfig>) => void;
  onUpdateBdFish: (patch: Partial<BdFishCollectionConfig>) => void;
  onUpdateDragonFarm: (patch: Partial<DragonFarmConfig>) => void;
  onUpdateAppleDateFarm: (patch: Partial<AppleDateFarmConfig>) => void;
  onUpdateHydroponicRooftop: (patch: Partial<HydroponicRooftopConfig>) => void;
  onUpdateMachaGoatFarm: (patch: Partial<MachaGoatFarmConfig>) => void;
  onUpdateRooftopPigeonFarm: (patch: Partial<RooftopPigeonFarmConfig>) => void;
  onSelectCharacter: (characterId: CharacterArchetypeId) => void;
  onUpdateExportSettings: (patch: Partial<VideoExportSettings>) => void;
  onSelectCameraPreset: (preset: CameraPresetId) => void;
  onSelectWorldShot: (shotId: WorldShotId) => void;
  onToggleWorldGroup: (groupId: WorldGroupId) => void;
  onShowAllWorldGroups: () => void;
  onFocusCharacter: () => void;
  onWorldFreeAngle: (angle: 'birds-eye' | 'street-level' | 'reverse' | 'orbit') => void;
  onStartExportMP4: () => void;
  onCancelExportMP4: () => void;
  onExportGLB: () => void;
  onExportJSON: () => void;
  onExportAssetJSON: (asset: 'rooftop-pigeon-farm' | 'macha-goat-farm' | 'hydroponic-rooftop' | 'apple-date-farm' | 'dragon-farm' | 'bd-fish' | 'hilsa' | 'goat' | 'tiger' | 'tiger-cub' | 'fish' | 'raccoon' | 'bear' | 'cow-calf' | 'world' | 'character') => void;
  onExportAssetTXT: (asset: 'rooftop-pigeon-farm' | 'macha-goat-farm' | 'hydroponic-rooftop' | 'apple-date-farm' | 'dragon-farm' | 'bd-fish' | 'hilsa' | 'goat' | 'tiger' | 'tiger-cub' | 'fish' | 'raccoon' | 'bear' | 'cow-calf' | 'world' | 'character') => void;
  onExportStandalone: (format: 'ts' | 'txt') => void;
  onExportCharacterStandalone: (format: 'ts' | 'txt') => void;
  onPreviewRenderedVideo: () => void;
}

const BACKDROP_SWATCHES: Array<{ id: BackdropId; label: string; color: string }> = [
  { id: 'studio-light', label: 'Studio Light', color: '#EEF1F5' },
  { id: 'warm-sand', label: 'Warm Sand', color: '#F4EFE6' },
  { id: 'slate-dark', label: 'Dark Studio', color: '#151B26' },
  { id: 'chroma-green', label: 'Green Screen', color: '#00B140' },
  { id: 'chroma-blue', label: 'Blue Screen', color: '#0047BB' },
];

const CAMERA_OPTIONS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'hero', label: '3/4 Hero' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'back', label: 'Back' },
  { id: 'portrait', label: 'Close-Up' },
  { id: 'orbit', label: 'Turntable' },
];

const OUTFIT_STYLES: Array<{ id: OutfitStyleId; label: string }> = [
  { id: 'colorblock-hoodie', label: 'Colorblock Hoodie' },
  { id: 'varsity-jacket', label: 'Varsity Jacket' },
  { id: 'overshirt-tee', label: 'Overshirt & Tee' },
  { id: 'studio-crewneck', label: 'Studio Crew' },
  { id: 'engineer-jacket', label: 'Engineer Jacket' },
  { id: 'construction-vest', label: 'Safety Vest' },
  { id: 'woman-blazer', label: 'Tailored Blazer' },
  { id: 'girl-overalls', label: 'Pinafore Overalls' },
  { id: 'elder-cardigan', label: 'Knit Cardigan' },
  { id: 'village-panjabi', label: 'Village Panjabi & Lungi' },
];

const HEADWEAR_OPTIONS: Array<{ id: HeadwearId; label: string }> = [
  { id: 'none', label: 'No Hat' },
  { id: 'hardhat-white', label: 'Engineer Hard Hat' },
  { id: 'hardhat-yellow', label: 'Safety Hard Hat' },
  { id: 'cap', label: 'Commuter Cap' },
  { id: 'beanie', label: 'Knit Beanie' },
];

const TOP_SWATCHES = ['#1E6F6B', '#29487D', '#C85A3B', '#E06D53', '#334155', '#6D4C9B'];
const PANTS_SWATCHES = ['#273142', '#3B4A3E', '#B89F80', '#334155', '#1F2937'];
const SHOE_SWATCHES = ['#D96B43', '#29487D', '#0D9488', '#4B5563', '#1E293B'];

const BEAR_JOINT_SLIDERS: Array<{
  key: keyof BearJointOffsets;
  label: string;
  min: number;
  max: number;
}> = [
  { key: 'bodyPitch', label: 'Body Tilt', min: -0.65, max: 0.65 },
  { key: 'bodyYaw', label: 'Body Turn', min: -1.1, max: 1.1 },
  { key: 'spineFlex', label: 'Spine Flex', min: -0.45, max: 0.45 },
  { key: 'headPitch', label: 'Head Tilt', min: -0.6, max: 0.6 },
  { key: 'headYaw', label: 'Head Turn', min: -1.1, max: 1.1 },
  { key: 'jawOpen', label: 'Jaw Open', min: 0.0, max: 0.58 },
  { key: 'leftArmPitch', label: 'Left Foreleg', min: -1.2, max: 1.2 },
  { key: 'rightArmPitch', label: 'Right Foreleg', min: -1.2, max: 1.2 },
  { key: 'leftLegPitch', label: 'Left Hindleg', min: -1.1, max: 1.1 },
  { key: 'rightLegPitch', label: 'Right Hindleg', min: -1.1, max: 1.1 },
  { key: 'leftPawBend', label: 'Left Paw', min: -0.9, max: 0.9 },
  { key: 'rightPawBend', label: 'Right Paw', min: -0.9, max: 0.9 },
];

const RACCOON_JOINT_SLIDERS: Array<{
  key: keyof RaccoonJointOffsets;
  label: string;
  min: number;
  max: number;
}> = [
  { key: 'bodyPitch', label: 'Body Tilt', min: -0.65, max: 0.65 },
  { key: 'bodyYaw', label: 'Body Turn', min: -1.1, max: 1.1 },
  { key: 'spineFlex', label: 'Spine Flex', min: -0.45, max: 0.45 },
  { key: 'headPitch', label: 'Head Tilt', min: -0.6, max: 0.6 },
  { key: 'headYaw', label: 'Head Turn', min: -1.1, max: 1.1 },
  { key: 'jawOpen', label: 'Jaw Open', min: 0.0, max: 0.55 },
  { key: 'tailLift', label: 'Tail Lift', min: -0.7, max: 0.9 },
  { key: 'tailSway', label: 'Tail Sway', min: -0.9, max: 0.9 },
  { key: 'leftArmPitch', label: 'Left Arm', min: -1.2, max: 1.2 },
  { key: 'rightArmPitch', label: 'Right Arm', min: -1.2, max: 1.2 },
  { key: 'leftLegPitch', label: 'Left Leg', min: -1.1, max: 1.1 },
  { key: 'rightLegPitch', label: 'Right Leg', min: -1.1, max: 1.1 },
];

export const StudioDock: React.FC<StudioDockProps> = ({
  activeTab,
  collapsed,
  studio,
  exportSettings,
  exportProgress,
  lastRenderedVideoUrl,
  lastRenderedFilename,
  onTabChange,
  onToggleCollapse,
  onUpdateStudio,
  onUpdateWardrobe,
  onUpdateCow,
  onUpdateBear,
  onBearAction,
  onUpdateRaccoon,
  onRaccoonAction,
  onUpdateFish,
  onUpdateTiger,
  onUpdateTigerCub,
  onUpdateGoat,
  onUpdateHilsa,
  onUpdateBdFish,
  onUpdateDragonFarm,
  onUpdateAppleDateFarm,
  onUpdateHydroponicRooftop,
  onUpdateMachaGoatFarm,
  onUpdateRooftopPigeonFarm,
  onSelectCharacter,
  onUpdateExportSettings,
  onSelectCameraPreset,
  onSelectWorldShot,
  onToggleWorldGroup,
  onShowAllWorldGroups,
  onFocusCharacter,
  onWorldFreeAngle,
  onStartExportMP4,
  onCancelExportMP4,
  onExportGLB,
  onExportJSON,
  onExportAssetJSON,
  onExportAssetTXT,
  onExportStandalone,
  onExportCharacterStandalone,
  onPreviewRenderedVideo,
}) => {
  return (
    <div
      className={`fixed bottom-4 left-1/2 z-20 -translate-x-1/2 transition-transform duration-200 ease-out ${
        collapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
      }`}
      style={{ width: 'min(920px, 94vw)' }}
    >
      {/* Collapse / Expand Handle */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          className="inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-slate-200 bg-white px-3.5 py-1 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 cursor-pointer"
        >
          {collapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hide Controls</span>
            </>
          )}
        </button>
      </div>

      {/* Main Dock Container */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
        {/* Mobile Tab Strip (on narrow screens where TopBar nav hides) */}
        <div className="mb-3 flex md:hidden items-center gap-1 overflow-x-auto border-b border-slate-100 pb-2">
          {(
            [
              ['motion', 'Motion'],
              ['face', 'Face'],
              ['wardrobe', 'Wardrobe'],
              ['stage', 'City & Stage'],
              ['render', 'Render MP4'],
            ] as Array<[DockTabId, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Global Scene Switcher */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap shrink-0">
              Scene
            </span>
            {(
              [
                ['rooftop-pigeon-farm', 'Rooftop Pigeons'],
                ['macha-goat-farm', 'Macha Goats'],
                ['hydroponic-rooftop', 'Hydro Rooftop'],
                ['apple-date-farm', 'Apple & Dates'],
                ['dragon-farm', 'Dragon Farm'],
                ['bd-fish', '6 Fish Pack'],
                ['hilsa', 'Hilsa (Ilish)'],
                ['goat', 'Goat & Kids'],
                ['tiger-cub', 'Baby Tiger'],
                ['tiger', 'Tiger'],
                ['fish', 'Fish'],
                ['raccoon', 'Raccoon'],
                ['bear', 'Bear'],
                ['cow-calf', 'Cattle'],
                ['world', 'Waste Cycle City'],
                ['character', 'Solo Character'],
              ] as Array<[StudioMode, string]>
            ).map(([modeId, label]) => {
              const active = studio.mode === modeId;
              return (
                <button
                  key={modeId}
                  type="button"
                  onClick={() => onUpdateStudio({ mode: modeId })}
                  className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {studio.mode === 'rooftop-pigeon-farm' ? (
            <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                Scene
              </span>
              {PIGEON_SCENE_OPTIONS.map((s) => {
                const active = studio.rooftopPigeonFarm.scene === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      onUpdateRooftopPigeonFarm({
                        scene: s.id,
                        autoPlayScenes: false,
                        lighting: s.id === 'scene-6' ? 'golden-hour' : 'daylight',
                      })
                    }
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#1B7F80] bg-[#1B7F80] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {s.shortLabel}
                  </button>
                );
              })}
            </div>
          ) : studio.mode === 'macha-goat-farm' ? (
            <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                Shot
              </span>
              {MACHA_SHOT_OPTIONS.map((s) => {
                const active = studio.machaGoatFarm.shot === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      onUpdateMachaGoatFarm({
                        shot: s.id,
                        autoPlayShots: false,
                        ...(s.id === 'shot-2' ? { weather: 'monsoon' } : {}),
                      })
                    }
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#1B7F80] bg-[#1B7F80] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {s.shortLabel}
                  </button>
                );
              })}
            </div>
          ) : studio.mode === 'hydroponic-rooftop' ? (
            <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                Shot
              </span>
              {HYDRO_SHOT_OPTIONS.map((s) => {
                const active = studio.hydroponicRooftop.shot === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onUpdateHydroponicRooftop({ shot: s.id, autoPlayShots: false })}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#E62B3B] bg-[#E62B3B] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {s.shortLabel}
                  </button>
                );
              })}
            </div>
          ) : studio.mode === 'apple-date-farm' ? (
            <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                Weather
              </span>
              {APPLE_DATE_WEATHER_OPTIONS.map((w) => {
                const active = studio.appleDateFarm.weather === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onUpdateAppleDateFarm({ weather: w.id })}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#E63946] bg-[#E63946] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{
                        background: `linear-gradient(135deg, ${w.skyTopHex} 10%, ${w.skyHorizonHex} 90%)`,
                      }}
                    />
                    <span>{w.label.replace(' Daylight', '').replace('Scorching ', '').replace('Harvest ', '')}</span>
                  </button>
                );
              })}
            </div>
          ) : studio.mode === 'dragon-farm' ? (
            <div className="flex items-center gap-1 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap shrink-0">
                Lighting
              </span>
              {DRAGON_FARM_MOOD_OPTIONS.map((m) => {
                const active = studio.dragonFarm.mood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateDragonFarm({ mood: m.id })}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#EA267C] bg-[#EA267C] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{
                        background: `linear-gradient(135deg, ${m.zenithHex} 20%, ${m.midHex} 55%, ${m.horizonHex} 100%)`,
                      }}
                    />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          ) : studio.mode === 'bd-fish' ? (
            <div className="flex items-center gap-1 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap shrink-0">
                Species
              </span>
              {BD_FISH_SPECIES_OPTIONS.map((sp) => {
                const active = studio.bdFish.selectedSpecies === sp.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() =>
                      onUpdateBdFish({
                        selectedSpecies: sp.id,
                        viewMode: 'single',
                      })
                    }
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{
                        background: `linear-gradient(135deg, ${sp.dorsalHex} 35%, ${sp.flankHex} 68%, ${sp.finHex} 100%)`,
                      }}
                    />
                    <span>{sp.label}</span>
                  </button>
                );
              })}
            </div>
          ) : studio.mode === 'hilsa' ? (
            <div className="flex items-center gap-1 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap shrink-0">
                Finish
              </span>
              {HILSA_VARIANT_OPTIONS.map((v) => {
                const active = studio.hilsa.variant === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onUpdateHilsa({ variant: v.id })}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#2563EB] bg-[#2563EB] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{
                        background: `linear-gradient(135deg, ${v.dorsalHex} 40%, ${v.tealHex} 60%, ${v.bellyHex} 100%)`,
                      }}
                    />
                    <span>{v.label}</span>
                  </button>
                );
              })}
            </div>
          ) : studio.mode === 'goat' ? (
            <div className="flex items-center gap-1 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap shrink-0">
                Breed
              </span>
              {GOAT_COAT_OPTIONS.map((c) => {
                const active = studio.goat.coat === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onUpdateGoat({ coat: c.id })}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{
                        background: `linear-gradient(135deg, ${c.coatHex} 55%, ${c.accentHex} 55%)`,
                      }}
                    />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
          ) : studio.mode === 'tiger-cub' ? (
            <div className="flex items-center gap-1 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap shrink-0">
                Coat
              </span>
              {TIGER_FUR_OPTIONS.map((fur) => {
                const active = studio.tigerCub.fur === fur.id;
                return (
                  <button
                    key={fur.id}
                    type="button"
                    onClick={() => onUpdateTigerCub({ fur: fur.id })}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{
                        background: `linear-gradient(135deg, ${fur.coatHex} 55%, ${fur.stripeHex} 55%)`,
                      }}
                    />
                    <span>{fur.label}</span>
                  </button>
                );
              })}
            </div>
          ) : studio.mode === 'tiger' ? (
            <div className="flex items-center gap-1 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap shrink-0">
                Coat
              </span>
              {TIGER_FUR_OPTIONS.map((fur) => {
                const active = studio.tiger.fur === fur.id;
                return (
                  <button
                    key={fur.id}
                    type="button"
                    onClick={() => onUpdateTiger({ fur: fur.id })}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{
                        background: `linear-gradient(135deg, ${fur.coatHex} 55%, ${fur.stripeHex} 55%)`,
                      }}
                    />
                    <span>{fur.label}</span>
                  </button>
                );
              })}
            </div>
          ) : studio.mode === 'fish' ? (
            <div className="flex items-center gap-1 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap shrink-0">
                View
              </span>
              {FISH_VIEW_OPTIONS.map((v) => {
                const active = studio.fish.viewMode === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onUpdateFish({ viewMode: v.id })}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          ) : studio.mode === 'raccoon' ? (
            <div className="flex items-center gap-1 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap shrink-0">
                Coat
              </span>
              {RACCOON_FUR_OPTIONS.map((fur) => {
                const active = studio.raccoon.fur === fur.id;
                return (
                  <button
                    key={fur.id}
                    type="button"
                    onClick={() => onUpdateRaccoon({ fur: fur.id })}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{
                        background: `linear-gradient(135deg, ${fur.bodyHex} 50%, ${fur.maskHex} 50%)`,
                      }}
                    />
                    <span>{fur.label}</span>
                  </button>
                );
              })}
            </div>
          ) : studio.mode === 'bear' ? (
            <div className="flex items-center gap-1 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap shrink-0">
                Fur
              </span>
              {BEAR_FUR_OPTIONS.map((fur) => {
                const active = studio.bear.fur === fur.id;
                return (
                  <button
                    key={fur.id}
                    type="button"
                    onClick={() => onUpdateBear({ fur: fur.id })}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{
                        background: `linear-gradient(135deg, ${fur.bodyHex} 50%, ${fur.accentHex} 50%)`,
                      }}
                    />
                    <span>{fur.label}</span>
                  </button>
                );
              })}
            </div>
          ) : studio.mode === 'cow-calf' ? (
            <div className="flex items-center gap-1 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap shrink-0">
                Breed
              </span>
              {CATTLE_PRESETS.map((preset) => {
                const active =
                  studio.cow.sex === preset.sex && studio.cow.coat === preset.coat;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onUpdateCow({
                        sex: preset.sex,
                        coat: preset.coat,
                        calfCoat: preset.calfCoat,
                        showCalf: preset.showCalf,
                        hasHorns: preset.hasHorns,
                      })
                    }
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-1 overflow-x-auto">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap shrink-0">
                Cast
              </span>
              {CHARACTER_PRESETS.map((char) => {
                const active = studio.wardrobe.characterId === char.id;
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => onSelectCharacter(char.id)}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {char.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* TAB 1: MOTION (APPLE & SAUDI DATE PALM FARM) */}
        {/* TAB 1: MOTION & SCENES (ROOFTOP PIGEON FARM IN BANGLADESH) */}
        {activeTab === 'motion' && studio.mode === 'rooftop-pigeon-farm' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextAuto = !studio.rooftopPigeonFarm.autoPlayScenes;
                    onUpdateRooftopPigeonFarm({
                      autoPlayScenes: nextAuto,
                      scene:
                        nextAuto && studio.rooftopPigeonFarm.scene === 'overview'
                          ? 'scene-1'
                          : studio.rooftopPigeonFarm.scene,
                    });
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.rooftopPigeonFarm.autoPlayScenes
                      ? 'border-[#1B7F80] bg-[#1B7F80] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.rooftopPigeonFarm.autoPlayScenes ? 'Auto-Tour: Playing' : 'Auto-Tour Scenes 1–6'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateRooftopPigeonFarm({ showSafeZone: !studio.rooftopPigeonFarm.showSafeZone })
                  }
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.rooftopPigeonFarm.showSafeZone
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.rooftopPigeonFarm.showSafeZone ? '9:16 Guide: On' : '9:16 Guide: Off'}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {PIGEON_LIGHTING_OPTIONS.map((l) => {
                  const active = studio.rooftopPigeonFarm.lighting === l.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => onUpdateRooftopPigeonFarm({ lighting: l.id })}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? l.id === 'golden-hour'
                            ? 'border-[#D97706] bg-[#D97706] text-white'
                            : 'border-[#0284C7] bg-[#0284C7] text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {l.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateRooftopPigeonFarm({ showWingTape: !studio.rooftopPigeonFarm.showWingTape })
                }
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  studio.rooftopPigeonFarm.showWingTape
                    ? 'border-[#B45309] bg-[#F59E0B]/15 text-[#92400E]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {studio.rooftopPigeonFarm.showWingTape ? 'Wing Tape: On' : 'Wing Tape: Off'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateRooftopPigeonFarm({ showColorDoors: !studio.rooftopPigeonFarm.showColorDoors })
                }
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  studio.rooftopPigeonFarm.showColorDoors
                    ? 'border-[#2563EB] bg-[#2563EB]/12 text-[#1D4ED8]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {studio.rooftopPigeonFarm.showColorDoors ? 'Color Doors: On' : 'Color Doors: Off'}
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: MOTION & SHOTS (MODERN MACHA GOAT FARM) */}
        {activeTab === 'motion' && studio.mode === 'macha-goat-farm' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextAuto = !studio.machaGoatFarm.autoPlayShots;
                    onUpdateMachaGoatFarm({
                      autoPlayShots: nextAuto,
                      shot:
                        nextAuto && studio.machaGoatFarm.shot === 'overview'
                          ? 'shot-1'
                          : studio.machaGoatFarm.shot,
                    });
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.machaGoatFarm.autoPlayShots
                      ? 'border-[#1B7F80] bg-[#1B7F80] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.machaGoatFarm.autoPlayShots ? 'Auto-Tour: Playing' : 'Auto-Tour Shots 1–8'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMachaGoatFarm({ showSafeZone: !studio.machaGoatFarm.showSafeZone })
                  }
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.machaGoatFarm.showSafeZone
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.machaGoatFarm.showSafeZone ? '9:16 Guide: On' : '9:16 Guide: Off'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="macha-herd-slider"
                  className="text-xs font-medium text-slate-600 whitespace-nowrap"
                >
                  Herd Scale
                </label>
                <input
                  id="macha-herd-slider"
                  type="range"
                  min={0.5}
                  max={1.3}
                  step={0.1}
                  value={studio.machaGoatFarm.herdScale}
                  onChange={(e) =>
                    onUpdateMachaGoatFarm({ herdScale: parseFloat(e.target.value) })
                  }
                  className="studio-slider w-20"
                />
                <span className="w-9 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                  {studio.machaGoatFarm.herdScale.toFixed(1)}×
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {MACHA_WEATHER_OPTIONS.map((w) => {
                const active = studio.machaGoatFarm.weather === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onUpdateMachaGoatFarm({ weather: w.id })}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? w.id === 'monsoon'
                          ? 'border-[#0284C7] bg-[#0284C7] text-white'
                          : 'border-[#D97706] bg-[#D97706] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {w.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() =>
                  onUpdateMachaGoatFarm({ showRoof: !studio.machaGoatFarm.showRoof })
                }
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  !studio.machaGoatFarm.showRoof
                    ? 'border-[#D97B29] bg-[#D97B29]/15 text-[#9A5318]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {studio.machaGoatFarm.showRoof ? 'Tin Roof: On' : 'Roof Cut-Away: Open'}
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: MOTION & SHOTS (HYDROPONIC STRAWBERRY ROOFTOP FARM) */}
        {activeTab === 'motion' && studio.mode === 'hydroponic-rooftop' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextAuto = !studio.hydroponicRooftop.autoPlayShots;
                    onUpdateHydroponicRooftop({
                      autoPlayShots: nextAuto,
                      shot:
                        nextAuto && studio.hydroponicRooftop.shot === 'overview'
                          ? 'shot-1'
                          : studio.hydroponicRooftop.shot,
                    });
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.hydroponicRooftop.autoPlayShots
                      ? 'border-[#E62B3B] bg-[#E62B3B] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.hydroponicRooftop.autoPlayShots ? 'Auto-Tour: Playing' : 'Auto-Tour Shots 1–6'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateHydroponicRooftop({ showSafeZone: !studio.hydroponicRooftop.showSafeZone })
                  }
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.hydroponicRooftop.showSafeZone
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.hydroponicRooftop.showSafeZone ? '9:16 Guide: On' : '9:16 Guide: Off'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="hydro-flow-slider"
                  className="text-xs font-medium text-slate-600 whitespace-nowrap"
                >
                  Flow Speed
                </label>
                <input
                  id="hydro-flow-slider"
                  type="range"
                  min={0.3}
                  max={2.2}
                  step={0.1}
                  value={studio.hydroponicRooftop.flowSpeed}
                  onChange={(e) =>
                    onUpdateHydroponicRooftop({ flowSpeed: parseFloat(e.target.value) })
                  }
                  className="studio-slider w-20"
                />
                <span className="w-9 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                  {studio.hydroponicRooftop.flowSpeed.toFixed(1)}×
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateHydroponicRooftop({ xrayCutaway: !studio.hydroponicRooftop.xrayCutaway })
                }
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  studio.hydroponicRooftop.xrayCutaway
                    ? 'border-[#19D3F2] bg-[#19D3F2]/20 text-[#0B6678]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {studio.hydroponicRooftop.xrayCutaway ? 'X-Ray Pipe: Open' : 'X-Ray Pipe: Closed'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateHydroponicRooftop({ showWaterFlow: !studio.hydroponicRooftop.showWaterFlow })
                }
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  studio.hydroponicRooftop.showWaterFlow
                    ? 'border-[#0284C7] bg-[#0284C7]/15 text-[#0369A1]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {studio.hydroponicRooftop.showWaterFlow ? 'Water Loop VFX: On' : 'Water Loop VFX: Off'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateHydroponicRooftop({
                    showOrganicShield: !studio.hydroponicRooftop.showOrganicShield,
                  })
                }
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  studio.hydroponicRooftop.showOrganicShield
                    ? 'border-[#10B96A] bg-[#10B96A]/15 text-[#047857]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {studio.hydroponicRooftop.showOrganicShield
                  ? 'Organic Shield: On'
                  : 'Organic Shield: Off'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateHydroponicRooftop({ showShadeNet: !studio.hydroponicRooftop.showShadeNet })
                }
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  studio.hydroponicRooftop.showShadeNet
                    ? 'border-[#34A948] bg-[#34A948]/12 text-[#1E6E2E]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {studio.hydroponicRooftop.showShadeNet ? 'Shade Net: On' : 'Shade Net: Off'}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'motion' && studio.mode === 'apple-date-farm' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                  {APPLE_DATE_FOCUS_OPTIONS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onUpdateAppleDateFarm({ focus: f.id })}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        studio.appleDateFarm.focus === f.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                  {APPLE_DATE_ENV_OPTIONS.map((env) => (
                    <button
                      key={env.id}
                      type="button"
                      onClick={() => onUpdateAppleDateFarm({ environment: env.id })}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        studio.appleDateFarm.environment === env.id
                          ? 'bg-[#55A630] text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {env.id === 'kashmir'
                        ? 'Kashmir'
                        : env.id === 'desert'
                        ? 'Desert'
                        : 'Mymensingh'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="appledate-breeze-slider"
                  className="text-xs font-medium text-slate-600 whitespace-nowrap"
                >
                  Breeze
                </label>
                <input
                  id="appledate-breeze-slider"
                  type="range"
                  min={0}
                  max={1.8}
                  step={0.1}
                  value={studio.appleDateFarm.breezeStrength}
                  onChange={(e) =>
                    onUpdateAppleDateFarm({ breezeStrength: parseFloat(e.target.value) })
                  }
                  className="studio-slider w-20"
                />
                <span className="w-8 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                  {Math.round(studio.appleDateFarm.breezeStrength * 100)}%
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateAppleDateFarm({
                    wiltedSaplings: !studio.appleDateFarm.wiltedSaplings,
                  })
                }
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  studio.appleDateFarm.wiltedSaplings
                    ? 'border-[#DDA15E] bg-[#DDA15E] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {studio.appleDateFarm.wiltedSaplings
                  ? 'Wilted Saplings: On'
                  : 'Wilted Saplings: Off'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateAppleDateFarm({ showClouds: !studio.appleDateFarm.showClouds })
                }
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  studio.appleDateFarm.showClouds
                    ? 'border-[#56B4E9] bg-[#56B4E9]/15 text-[#1D4E89]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {studio.appleDateFarm.showClouds ? 'Clouds: On' : 'Clouds: Off'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateAppleDateFarm({ showFarmer: !studio.appleDateFarm.showFarmer })
                }
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  studio.appleDateFarm.showFarmer
                    ? 'border-[#55A630] bg-[#55A630]/12 text-[#2F6A1A]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {studio.appleDateFarm.showFarmer ? 'Farmer: On' : 'Farmer: Off'}
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: MOTION (TWILIGHT DRAGON FRUIT FARM) */}
        {activeTab === 'motion' && studio.mode === 'dragon-farm' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                  {DRAGON_FARM_VIEW_OPTIONS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onUpdateDragonFarm({ view: v.id })}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        studio.dragonFarm.view === v.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="dfarm-led-slider"
                    className="text-xs font-medium text-slate-600 whitespace-nowrap"
                  >
                    LED Glow
                  </label>
                  <input
                    id="dfarm-led-slider"
                    type="range"
                    min={0.2}
                    max={1.8}
                    step={0.1}
                    value={studio.dragonFarm.lightIntensity}
                    onChange={(e) =>
                      onUpdateDragonFarm({ lightIntensity: parseFloat(e.target.value) })
                    }
                    className="studio-slider w-20"
                  />
                  <span className="w-8 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                    {Math.round(studio.dragonFarm.lightIntensity * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="dfarm-breeze-slider"
                    className="text-xs font-medium text-slate-600 whitespace-nowrap"
                  >
                    Breeze
                  </label>
                  <input
                    id="dfarm-breeze-slider"
                    type="range"
                    min={0}
                    max={1.6}
                    step={0.1}
                    value={studio.dragonFarm.breezeStrength}
                    onChange={(e) =>
                      onUpdateDragonFarm({ breezeStrength: parseFloat(e.target.value) })
                    }
                    className="studio-slider w-20"
                  />
                  <span className="w-8 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                    {Math.round(studio.dragonFarm.breezeStrength * 100)}%
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateDragonFarm({ showLights: !studio.dragonFarm.showLights })}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  studio.dragonFarm.showLights
                    ? 'border-amber-500 bg-amber-500 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {studio.dragonFarm.showLights ? 'LED Bulbs: On' : 'LED Bulbs: Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateDragonFarm({ showFireflies: !studio.dragonFarm.showFireflies })}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  studio.dragonFarm.showFireflies
                    ? 'border-[#EA267C] bg-[#EA267C]/10 text-[#C11862]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {studio.dragonFarm.showFireflies ? 'Fireflies: On' : 'Fireflies: Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateDragonFarm({ showBasket: !studio.dragonFarm.showBasket })}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  studio.dragonFarm.showBasket
                    ? 'border-[#38964A] bg-[#38964A]/10 text-[#267135]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {studio.dragonFarm.showBasket ? 'Harvest Basket: On' : 'Harvest Basket: Off'}
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: MOTION (6-SPECIES BD FISH COLLECTION) */}
        {activeTab === 'motion' && studio.mode === 'bd-fish' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                  {BD_FISH_VIEW_OPTIONS.map((vm) => (
                    <button
                      key={vm.id}
                      type="button"
                      onClick={() => onUpdateBdFish({ viewMode: vm.id })}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        studio.bdFish.viewMode === vm.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {vm.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="bdfish-gill-slider"
                    className="text-xs font-medium text-slate-600 whitespace-nowrap"
                  >
                    Gill Resp.
                  </label>
                  <input
                    id="bdfish-gill-slider"
                    type="range"
                    min={0}
                    max={1.2}
                    step={0.05}
                    value={studio.bdFish.gillIntensity}
                    onChange={(e) =>
                      onUpdateBdFish({ gillIntensity: parseFloat(e.target.value) })
                    }
                    className="studio-slider w-20"
                  />
                  <span className="w-8 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                    {Math.round(studio.bdFish.gillIntensity * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="bdfish-speed-slider"
                    className="text-xs font-medium text-slate-600 whitespace-nowrap"
                  >
                    Speed
                  </label>
                  <input
                    id="bdfish-speed-slider"
                    type="range"
                    min={0.4}
                    max={1.8}
                    step={0.1}
                    value={studio.playbackSpeed}
                    onChange={(e) =>
                      onUpdateStudio({ playbackSpeed: parseFloat(e.target.value) })
                    }
                    className="studio-slider w-20"
                  />
                  <span className="w-9 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                    {studio.playbackSpeed.toFixed(1)}×
                  </span>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
              {BD_FISH_ANIMATION_OPTIONS.map((anim) => {
                const active = studio.bdFish.animation === anim.id;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => {
                      onUpdateBdFish({ animation: anim.id });
                      onUpdateStudio({ isPlaying: true });
                    }}
                    className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {anim.label}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5 border-t border-slate-100 pt-2">
              {BD_FISH_SPECIES_OPTIONS.map((sp) => {
                const active =
                  studio.bdFish.viewMode === 'single' &&
                  studio.bdFish.selectedSpecies === sp.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() =>
                      onUpdateBdFish({
                        selectedSpecies: sp.id,
                        viewMode: 'single',
                      })
                    }
                    className={`flex flex-col items-start gap-0.5 rounded-lg border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 w-full">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
                        style={{
                          background: `linear-gradient(135deg, ${sp.dorsalHex} 35%, ${sp.flankHex} 70%, ${sp.finHex} 100%)`,
                        }}
                      />
                      <span className="text-[11px] font-semibold text-slate-900 truncate">
                        {sp.label}
                      </span>
                      <span className="ml-auto text-[9px] text-slate-400 font-mono-tabular">
                        {sp.relativeScale.toFixed(2)}×
                      </span>
                    </div>
                    <span className="text-[9px] text-slate-500 truncate w-full">
                      {sp.motionNote}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 1: MOTION (HILSA / ILISH) */}
        {activeTab === 'motion' && studio.mode === 'hilsa' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateHilsa({ crossSection: !studio.hilsa.crossSection })}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.hilsa.crossSection
                      ? 'border-amber-600 bg-amber-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.hilsa.crossSection ? 'X-Ray Osmoreg: On' : 'X-Ray Osmoreg'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateHilsa({ showSchool: !studio.hilsa.showSchool })}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.hilsa.showSchool
                      ? 'border-[#0D9488] bg-[#0D9488] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.hilsa.showSchool ? 'School (10): On' : 'School: Off'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateHilsa({ showUnderwater: !studio.hilsa.showUnderwater })}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.hilsa.showUnderwater
                      ? 'border-[#2563EB] bg-[#2563EB] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.hilsa.showUnderwater ? 'Underwater: On' : 'Underwater: Off'}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="hilsa-gill-slider"
                    className="text-xs font-medium text-slate-600 whitespace-nowrap"
                  >
                    Gill Flare
                  </label>
                  <input
                    id="hilsa-gill-slider"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={studio.hilsa.gillFlare}
                    onChange={(e) =>
                      onUpdateHilsa({ gillFlare: parseFloat(e.target.value) })
                    }
                    className="studio-slider w-20"
                  />
                  <span className="w-8 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                    {Math.round(studio.hilsa.gillFlare * 100)}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="hilsa-speed-slider"
                    className="text-xs font-medium text-slate-600 whitespace-nowrap"
                  >
                    Speed
                  </label>
                  <input
                    id="hilsa-speed-slider"
                    type="range"
                    min={0.4}
                    max={1.8}
                    step={0.1}
                    value={studio.playbackSpeed}
                    onChange={(e) =>
                      onUpdateStudio({ playbackSpeed: parseFloat(e.target.value) })
                    }
                    className="studio-slider w-20"
                  />
                  <span className="w-9 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                    {studio.playbackSpeed.toFixed(1)}×
                  </span>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {HILSA_ANIMATION_OPTIONS.map((anim) => {
                const active = studio.hilsa.animation === anim.id;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => {
                      onUpdateHilsa({ animation: anim.id });
                      onUpdateStudio({ isPlaying: true });
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#1D4ED8]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {anim.label}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                {HILSA_SIZE_OPTIONS.map((sz) => (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => onUpdateHilsa({ size: sz.id })}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      studio.hilsa.size === sz.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sz.label} ({sz.scaleLabel})
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                {HILSA_WATER_MODE_OPTIONS.map((wm) => (
                  <button
                    key={wm.id}
                    type="button"
                    onClick={() =>
                      onUpdateHilsa({ waterMode: wm.id, crossSection: true })
                    }
                    title={wm.hint}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      studio.hilsa.waterMode === wm.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {wm.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 1: MOTION (GOAT & KIDS) */}
        {activeTab === 'motion' && studio.mode === 'goat' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateGoat({ showKids: !studio.goat.showKids })}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.goat.showKids
                      ? 'border-[#0D9488] bg-[#0D9488] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.goat.showKids ? 'Kids: On' : 'Kids: Off'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateGoat({ hasHorns: !studio.goat.hasHorns })}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.goat.hasHorns
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.goat.hasHorns ? 'Horns: On' : 'Horns: Off'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateGoat({ showPasture: !studio.goat.showPasture })}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.goat.showPasture
                      ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.goat.showPasture ? 'Pasture: On' : 'Pasture: Off'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <label
                  htmlFor="goat-speed-slider"
                  className="text-xs font-medium text-slate-600 whitespace-nowrap"
                >
                  Speed
                </label>
                <input
                  id="goat-speed-slider"
                  type="range"
                  min={0.4}
                  max={1.8}
                  step={0.1}
                  value={studio.playbackSpeed}
                  onChange={(e) =>
                    onUpdateStudio({ playbackSpeed: parseFloat(e.target.value) })
                  }
                  className="studio-slider w-24"
                />
                <span className="w-9 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                  {studio.playbackSpeed.toFixed(1)}×
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {GOAT_ANIMATION_OPTIONS.map((anim) => {
                const active = studio.goat.animation === anim.id;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => {
                      onUpdateGoat({ animation: anim.id });
                      onUpdateStudio({ isPlaying: true });
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {anim.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 1: MOTION (BABY TIGER CUB) */}
        {activeTab === 'motion' && studio.mode === 'tiger-cub' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateTigerCub({ showMeadow: !studio.tigerCub.showMeadow })}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.tigerCub.showMeadow
                      ? 'border-[#0D9488] bg-[#0D9488] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.tigerCub.showMeadow ? 'Meadow: On' : 'Meadow: Off'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="cub-speed-slider"
                  className="text-xs font-medium text-slate-600 whitespace-nowrap"
                >
                  Speed
                </label>
                <input
                  id="cub-speed-slider"
                  type="range"
                  min={0.4}
                  max={1.8}
                  step={0.1}
                  value={studio.playbackSpeed}
                  onChange={(e) =>
                    onUpdateStudio({ playbackSpeed: parseFloat(e.target.value) })
                  }
                  className="studio-slider w-24"
                />
                <span className="w-9 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                  {studio.playbackSpeed.toFixed(1)}×
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {TIGER_CUB_ANIMATION_OPTIONS.map((anim) => {
                const active = studio.tigerCub.animation === anim.id;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => {
                      onUpdateTigerCub({ animation: anim.id });
                      onUpdateStudio({ isPlaying: true });
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {anim.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 1: MOTION (TIGER) */}
        {activeTab === 'motion' && studio.mode === 'tiger' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateTiger({ showJungle: !studio.tiger.showJungle })}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.tiger.showJungle
                      ? 'border-[#0D9488] bg-[#0D9488] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.tiger.showJungle ? 'Jungle: On' : 'Jungle: Off'}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="tiger-speed-slider"
                  className="text-xs font-medium text-slate-600 whitespace-nowrap"
                >
                  Speed
                </label>
                <input
                  id="tiger-speed-slider"
                  type="range"
                  min={0.4}
                  max={1.8}
                  step={0.1}
                  value={studio.playbackSpeed}
                  onChange={(e) =>
                    onUpdateStudio({ playbackSpeed: parseFloat(e.target.value) })
                  }
                  className="studio-slider w-24"
                />
                <span className="w-9 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                  {studio.playbackSpeed.toFixed(1)}×
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {TIGER_ANIMATION_OPTIONS.map((anim) => {
                const active = studio.tiger.animation === anim.id;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => {
                      onUpdateTiger({ animation: anim.id });
                      onUpdateStudio({ isPlaying: true });
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {anim.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 1: MOTION (FISH) */}
        {activeTab === 'motion' && studio.mode === 'fish' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateFish({ showPond: !studio.fish.showPond })}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.fish.showPond
                      ? 'border-[#0D9488] bg-[#0D9488] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.fish.showPond ? 'Pond: On' : 'Pond: Off'}
                </button>

                <button
                  type="button"
                  onClick={() => onUpdateFish({ showLabels: !studio.fish.showLabels })}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.fish.showLabels
                      ? 'border-[#0D9488] bg-[#0D9488] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.fish.showLabels ? 'Labels: On' : 'Labels: Off'}
                </button>

                {FISH_SIZE_OPTIONS.map((sz) => {
                  const active = studio.fish.size === sz.id;
                  const spSpec = FISH_SIZE_SPECS[studio.fish.species][sz.id];
                  return (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => onUpdateFish({ size: sz.id, viewMode: 'single' })}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        studio.fish.viewMode === 'single' && active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {sz.label} ({spSpec.lengthCm} cm)
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="fish-speed-slider"
                  className="text-[11px] font-medium text-slate-500 whitespace-nowrap"
                >
                  Swim Speed
                </label>
                <input
                  id="fish-speed-slider"
                  type="range"
                  min={0.3}
                  max={2.2}
                  step={0.05}
                  value={studio.fish.swimSpeed}
                  onChange={(e) => onUpdateFish({ swimSpeed: parseFloat(e.target.value) })}
                  className="w-24 accent-[#0D9488] cursor-pointer"
                />
                <span className="w-9 text-right text-[11px] font-medium text-slate-700 font-mono-tabular">
                  {studio.fish.swimSpeed.toFixed(1)}×
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-7 gap-1.5">
              {FISH_ANIMATION_OPTIONS.map((anim) => {
                const active = studio.fish.animation === anim.id;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => onUpdateFish({ animation: anim.id })}
                    className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {anim.label}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
              <span className="text-[11px] font-medium text-slate-500 mr-1 whitespace-nowrap">
                Isolate Species
              </span>
              {FISH_SPECIES_OPTIONS.map((sp) => {
                const active =
                  studio.fish.viewMode === 'trio' && studio.fish.species === sp.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() =>
                      onUpdateFish({ species: sp.id, viewMode: 'trio' })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{
                        background: `linear-gradient(135deg, ${sp.bodyHex} 55%, ${sp.accentHex} 55%)`,
                      }}
                    />
                    <span>{sp.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 1: MOTION (RACCOON) */}
        {activeTab === 'motion' && studio.mode === 'raccoon' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateRaccoon({ ragdollEnabled: !studio.raccoon.ragdollEnabled })
                  }
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.raccoon.ragdollEnabled
                      ? 'border-[#0D9488] bg-[#0D9488] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.raccoon.ragdollEnabled ? 'Ragdoll: On' : 'Ragdoll: Off'}
                </button>

                <button
                  type="button"
                  onClick={() => onRaccoonAction('poke')}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Poke
                </button>
                <button
                  type="button"
                  onClick={() => onRaccoonAction('sound')}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sound Alert
                </button>
                <button
                  type="button"
                  onClick={() => onRaccoonAction('wash')}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Wash Food
                </button>
                <button
                  type="button"
                  onClick={() => onRaccoonAction('eat')}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Nibble Food
                </button>
                <button
                  type="button"
                  onClick={() => onRaccoonAction('reset')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="raccoon-speed-slider"
                  className="text-xs font-medium text-slate-600 whitespace-nowrap"
                >
                  Speed
                </label>
                <input
                  id="raccoon-speed-slider"
                  type="range"
                  min={0.4}
                  max={1.8}
                  step={0.1}
                  value={studio.playbackSpeed}
                  onChange={(e) =>
                    onUpdateStudio({ playbackSpeed: parseFloat(e.target.value) })
                  }
                  className="studio-slider w-24"
                />
                <span className="w-9 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                  {studio.playbackSpeed.toFixed(1)}×
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {RACCOON_ANIMATION_OPTIONS.map((anim) => {
                const active =
                  !studio.raccoon.ragdollEnabled && studio.raccoon.animation === anim.id;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => {
                      onUpdateRaccoon({
                        animation: anim.id,
                        ragdollEnabled: false,
                        expression:
                          anim.id === 'eat'
                            ? 'chomp'
                            : anim.id === 'wash' || anim.id === 'groom' || anim.id === 'roll'
                            ? 'happy'
                            : anim.id === 'lie-down'
                            ? 'sleepy'
                            : anim.id === 'sneak' || anim.id === 'rummage'
                            ? 'mischievous'
                            : anim.id === 'sniff'
                            ? 'curious'
                            : anim.id === 'stand' || anim.id === 'climb'
                            ? 'alert'
                            : studio.raccoon.expression,
                      });
                      onUpdateStudio({ isPlaying: true });
                    }}
                    className={`rounded-lg border px-2 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {anim.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">
                Climb Surface
              </span>
              {RACCOON_CLIMB_TARGETS.map((target) => {
                const active = studio.raccoon.climbTarget === target.id;
                return (
                  <button
                    key={target.id}
                    type="button"
                    onClick={() => {
                      onUpdateRaccoon({
                        climbTarget: target.id,
                        animation: 'climb',
                        expression: 'alert',
                        ragdollEnabled: false,
                      });
                      onUpdateStudio({ isPlaying: true });
                    }}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {target.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 1: MOTION (BEAR) */}
        {activeTab === 'motion' && studio.mode === 'bear' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateBear({ ragdollEnabled: !studio.bear.ragdollEnabled })
                  }
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.bear.ragdollEnabled
                      ? 'border-[#0D9488] bg-[#0D9488] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {studio.bear.ragdollEnabled ? 'Ragdoll Physics: On' : 'Ragdoll Physics: Off'}
                </button>

                <button
                  type="button"
                  onClick={() => onBearAction('poke')}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Touch / Poke
                </button>

                <button
                  type="button"
                  onClick={() => onBearAction('sound')}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sound Alert
                </button>

                <button
                  type="button"
                  onClick={() => onBearAction('eat')}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Eat Food
                </button>

                <button
                  type="button"
                  onClick={() => onBearAction('reset')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="bear-speed-slider"
                  className="text-xs font-medium text-slate-600 whitespace-nowrap"
                >
                  Speed
                </label>
                <input
                  id="bear-speed-slider"
                  type="range"
                  min={0.4}
                  max={1.8}
                  step={0.1}
                  value={studio.playbackSpeed}
                  onChange={(e) =>
                    onUpdateStudio({ playbackSpeed: parseFloat(e.target.value) })
                  }
                  className="studio-slider w-24"
                />
                <span className="w-9 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                  {studio.playbackSpeed.toFixed(1)}×
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {BEAR_ANIMATION_OPTIONS.map((anim) => {
                const active =
                  !studio.bear.ragdollEnabled && studio.bear.animation === anim.id;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => {
                      onUpdateBear({
                        animation: anim.id,
                        ragdollEnabled: false,
                        expression:
                          anim.id === 'eat'
                            ? 'chomp'
                            : anim.id === 'lie-down' || anim.id === 'stretch'
                            ? 'sleepy'
                            : anim.id === 'sniff' || anim.id === 'crawl'
                            ? 'curious'
                            : anim.id === 'stand' || anim.id === 'climb' || anim.id === 'fall'
                            ? 'alert'
                            : anim.id === 'groom' || anim.id === 'scratch' || anim.id === 'roll'
                            ? 'happy'
                            : studio.bear.expression,
                      });
                      onUpdateStudio({ isPlaying: true });
                    }}
                    className={`rounded-lg border px-2 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {anim.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">
                Climb Surface
              </span>
              {BEAR_CLIMB_TARGETS.map((target) => {
                const active = studio.bear.climbTarget === target.id;
                return (
                  <button
                    key={target.id}
                    type="button"
                    onClick={() => {
                      onUpdateBear({
                        climbTarget: target.id,
                        animation: 'climb',
                        expression: 'alert',
                        ragdollEnabled: false,
                      });
                      onUpdateStudio({ isPlaying: true });
                    }}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {target.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 1: MOTION */}
        {activeTab === 'motion' && studio.mode === 'cow-calf' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <span className="text-xs text-slate-500 font-mono-tabular">
                  {COW_ANIMATION_OPTIONS.find((a) => a.id === studio.cow.animation)?.duration.toFixed(2)}s loop
                </span>
              </div>

              <div className="flex items-center gap-3">
                <label
                  htmlFor="cow-speed-slider"
                  className="text-xs font-medium text-slate-600 whitespace-nowrap"
                >
                  Speed
                </label>
                <input
                  id="cow-speed-slider"
                  type="range"
                  min={0.4}
                  max={1.8}
                  step={0.1}
                  value={studio.playbackSpeed}
                  onChange={(e) =>
                    onUpdateStudio({ playbackSpeed: parseFloat(e.target.value) })
                  }
                  className="studio-slider w-28"
                />
                <span className="w-10 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                  {studio.playbackSpeed.toFixed(1)}×
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {COW_ANIMATION_OPTIONS.map((anim) => {
                const active = studio.cow.animation === anim.id;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => {
                      onUpdateCow({ animation: anim.id });
                      onUpdateStudio({ isPlaying: true });
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {anim.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'motion' &&
          studio.mode !== 'cow-calf' &&
          studio.mode !== 'bear' &&
          studio.mode !== 'raccoon' &&
          studio.mode !== 'fish' &&
          studio.mode !== 'tiger' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ isPlaying: !studio.isPlaying })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {studio.isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <span className="text-xs text-slate-500 font-mono-tabular">
                  {ANIMATION_OPTIONS.find((a) => a.id === studio.animation)?.duration.toFixed(2)}s loop
                </span>
              </div>

              <div className="flex items-center gap-3">
                <label
                  htmlFor="speed-slider"
                  className="text-xs font-medium text-slate-600 whitespace-nowrap"
                >
                  Speed
                </label>
                <input
                  id="speed-slider"
                  type="range"
                  min={0.4}
                  max={1.8}
                  step={0.1}
                  value={studio.playbackSpeed}
                  onChange={(e) =>
                    onUpdateStudio({ playbackSpeed: parseFloat(e.target.value) })
                  }
                  className="studio-slider w-28"
                />
                <span className="w-10 text-right text-xs font-medium text-slate-800 font-mono-tabular">
                  {studio.playbackSpeed.toFixed(1)}×
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {ANIMATION_OPTIONS.map((anim) => {
                const active = studio.animation === anim.id;
                return (
                  <button
                    key={anim.id}
                    type="button"
                    onClick={() => onUpdateStudio({ animation: anim.id, isPlaying: true })}
                    className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {anim.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* CATTLE CUSTOMIZATION (Bulls, Cows & Calf — no neck bells) */}
        {(activeTab === 'face' || activeTab === 'wardrobe') && studio.mode === 'cow-calf' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                  {(['cow', 'bull'] as CattleSex[]).map((sexId) => (
                    <button
                      key={sexId}
                      type="button"
                      onClick={() =>
                        onUpdateCow({
                          sex: sexId,
                          showCalf: sexId === 'bull' ? false : studio.cow.showCalf,
                        })
                      }
                      className={`rounded-md px-3 py-1 text-xs font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer ${
                        studio.cow.sex === sexId
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {sexId}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      ['showCalf', 'Show Calf'],
                      ['hasHorns', 'Horns'],
                      ['showPasture', 'Pasture Patch'],
                      ['showOutline', 'Vector Outline'],
                    ] as const
                  ).map(([key, label]) => {
                    const enabled = studio.cow[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onUpdateCow({ [key]: !enabled })}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          enabled
                            ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                            : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(['toon', 'clay'] as ShadingMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateCow({ shadingMode: mode })}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      studio.cow.shadingMode === mode
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'toon' ? 'Flat Vector' : 'Soft 3D'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">
                  {studio.cow.sex === 'bull' ? 'Bull Coat' : 'Cow Coat'}
                </span>
                {COW_COAT_OPTIONS.map((coat) => {
                  const active = studio.cow.coat === coat.id;
                  return (
                    <button
                      key={coat.id}
                      type="button"
                      onClick={() => onUpdateCow({ coat: coat.id })}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-black/15"
                        style={{
                          background: `linear-gradient(135deg, ${coat.baseHex} 50%, ${coat.spotHex} 50%)`,
                        }}
                      />
                      <span>{coat.label}</span>
                    </button>
                  );
                })}
              </div>

              {studio.cow.showCalf && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">
                    Calf Coat
                  </span>
                  {COW_COAT_OPTIONS.map((coat) => {
                    const active = studio.cow.calfCoat === coat.id;
                    return (
                      <button
                        key={coat.id}
                        type="button"
                        onClick={() => onUpdateCow({ calfCoat: coat.id })}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-black/15"
                          style={{
                            background: `linear-gradient(135deg, ${coat.baseHex} 50%, ${coat.spotHex} 50%)`,
                          }}
                        />
                        <span>{coat.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: FACE & INTERACTIVE OBJECTS (RACCOON) */}
        {activeTab === 'face' && studio.mode === 'raccoon' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">
                  Mood
                </span>
                {RACCOON_EXPRESSION_OPTIONS.map((exp) => {
                  const active = studio.raccoon.expression === exp.id;
                  return (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => onUpdateRaccoon({ expression: exp.id })}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {exp.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-slate-500 whitespace-nowrap">
                Click raccoon to poke · Ragdoll drags limbs & tail · Click prop to push
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">
                  Object
                </span>
                {RACCOON_OBJECT_OPTIONS.map((obj) => {
                  const active = studio.raccoon.selectedObject === obj.id;
                  const held = studio.raccoon.heldObject === obj.id;
                  return (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => onUpdateRaccoon({ selectedObject: obj.id })}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/15"
                        style={{ backgroundColor: obj.swatch }}
                      />
                      <span>
                        {obj.label}
                        {held ? ' (Held)' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onRaccoonAction('grab', studio.raccoon.selectedObject)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  Grab
                </button>
                <button
                  type="button"
                  onClick={() => onRaccoonAction('wash', studio.raccoon.selectedObject)}
                  className="rounded-md border border-sky-300 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100 whitespace-nowrap cursor-pointer"
                >
                  Wash
                </button>
                <button
                  type="button"
                  onClick={() => onRaccoonAction('eat', studio.raccoon.selectedObject)}
                  className="rounded-md border border-[#0D9488]/40 bg-[#0D9488]/10 px-2.5 py-1 text-xs font-semibold text-[#0F766E] hover:bg-[#0D9488]/20 whitespace-nowrap cursor-pointer"
                >
                  Nibble
                </button>
                <button
                  type="button"
                  onClick={() => onRaccoonAction('push', studio.raccoon.selectedObject)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  Push
                </button>
                <button
                  type="button"
                  onClick={() => onRaccoonAction('throw', studio.raccoon.selectedObject)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  Throw
                </button>
                <button
                  type="button"
                  onClick={() => onRaccoonAction('drop')}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  Drop
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: FACE & INTERACTIVE OBJECTS (BEAR) */}
        {activeTab === 'face' && studio.mode === 'bear' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">
                  Mood
                </span>
                {BEAR_EXPRESSION_OPTIONS.map((exp) => {
                  const active = studio.bear.expression === exp.id;
                  return (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => onUpdateBear({ expression: exp.id })}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {exp.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-slate-500 whitespace-nowrap">
                Click bear to poke · Ragdoll mode lets you drag limbs · Click prop to push
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">
                  Object
                </span>
                {BEAR_OBJECT_OPTIONS.map((obj) => {
                  const active = studio.bear.selectedObject === obj.id;
                  const held = studio.bear.heldObject === obj.id;
                  return (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => onUpdateBear({ selectedObject: obj.id })}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/15"
                        style={{ backgroundColor: obj.swatch }}
                      />
                      <span>
                        {obj.label}
                        {held ? ' (Held)' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onBearAction('grab', studio.bear.selectedObject)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  Grab
                </button>
                <button
                  type="button"
                  onClick={() => onBearAction('eat', studio.bear.selectedObject)}
                  className="rounded-md border border-[#0D9488]/40 bg-[#0D9488]/10 px-2.5 py-1 text-xs font-semibold text-[#0F766E] hover:bg-[#0D9488]/20 whitespace-nowrap cursor-pointer"
                >
                  Eat
                </button>
                <button
                  type="button"
                  onClick={() => onBearAction('push', studio.bear.selectedObject)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  Push
                </button>
                <button
                  type="button"
                  onClick={() => onBearAction('throw', studio.bear.selectedObject)}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  Throw
                </button>
                <button
                  type="button"
                  onClick={() => onBearAction('drop')}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  Drop
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SPECIES & SIZES (FISH) */}
        {activeTab === 'face' && studio.mode === 'fish' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {FISH_SPECIES_OPTIONS.map((sp) => {
                const active = studio.fish.species === sp.id;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => onUpdateFish({ species: sp.id, viewMode: 'single' })}
                    className={`flex flex-col items-start gap-1 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                        <span
                          className="h-3 w-3 rounded-full border border-black/15 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${sp.bodyHex} 55%, ${sp.accentHex} 55%)`,
                          }}
                        />
                        <span>{sp.label}</span>
                      </span>
                    </div>
                    <span className="text-[10px] italic text-slate-500">{sp.scientific}</span>
                    <span className="text-[10px] text-slate-600 leading-tight">{sp.summary}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="grid flex-1 grid-cols-1 sm:grid-cols-3 gap-1.5">
                {FISH_SIZE_OPTIONS.map((sz) => {
                  const active = studio.fish.size === sz.id;
                  const spec = FISH_SIZE_SPECS[studio.fish.species][sz.id];
                  return (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => onUpdateFish({ size: sz.id, viewMode: 'single' })}
                      className={`flex flex-col items-start rounded-md border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="text-[11px] font-semibold">
                        {sz.label} · {spec.stage}
                      </span>
                      <span
                        className={`text-[10px] font-mono-tabular ${
                          active ? 'text-slate-200' : 'text-slate-600'
                        }`}
                      >
                        {spec.lengthCm} cm ({spec.lengthRangeCm}) · {spec.weightKg} kg
                      </span>
                      <span
                        className={`text-[10px] font-mono-tabular ${
                          active ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        Depth {spec.bodyDepthCm} cm · Rig {spec.modelUnits.toFixed(2)} u
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => onUpdateFish({ viewMode: 'trio' })}
                className="rounded-md border border-[#0D9488]/40 bg-[#0D9488]/10 px-2.5 py-2 text-xs font-semibold text-[#0F766E] hover:bg-[#0D9488]/20 shrink-0 cursor-pointer"
              >
                View Species Trio
              </button>
              <button
                type="button"
                onClick={() => onUpdateFish({ viewMode: 'showcase' })}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
              >
                Show All 4 × 3
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: COATS (TIGER) */}
        {activeTab === 'face' && studio.mode === 'tiger' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {TIGER_FUR_OPTIONS.map((fur) => {
              const active = studio.tiger.fur === fur.id;
              return (
                <button
                  key={fur.id}
                  type="button"
                  onClick={() => onUpdateTiger({ fur: fur.id })}
                  className={`flex flex-col items-start gap-1.5 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="h-5 w-full rounded-md border border-black/15"
                    style={{
                      background: `linear-gradient(125deg, ${fur.coatHex} 60%, ${fur.stripeHex} 60%)`,
                    }}
                  />
                  <span className="text-xs font-semibold text-slate-900">{fur.label}</span>
                  <span className="text-[10px] text-slate-500 leading-tight">Striped coat</span>
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 2: COATS (BABY TIGER CUB) */}
        {activeTab === 'face' && studio.mode === 'tiger-cub' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {TIGER_FUR_OPTIONS.map((fur) => {
              const active = studio.tigerCub.fur === fur.id;
              return (
                <button
                  key={fur.id}
                  type="button"
                  onClick={() => onUpdateTigerCub({ fur: fur.id })}
                  className={`flex flex-col items-start gap-1.5 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="h-5 w-full rounded-md border border-black/15"
                    style={{
                      background: `linear-gradient(125deg, ${fur.coatHex} 60%, ${fur.stripeHex} 60%)`,
                    }}
                  />
                  <span className="text-xs font-semibold text-slate-900">{fur.label}</span>
                  <span className="text-[10px] text-slate-500 leading-tight">Juvenile coat</span>
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 2: BREEDS (GOAT & KIDS) */}
        {activeTab === 'face' && studio.mode === 'goat' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {GOAT_COAT_OPTIONS.map((c) => {
              const active = studio.goat.coat === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onUpdateGoat({ coat: c.id })}
                  className={`flex flex-col items-start gap-1.5 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="h-5 w-full rounded-md border border-black/15"
                    style={{
                      background: `linear-gradient(125deg, ${c.coatHex} 60%, ${c.accentHex} 60%)`,
                    }}
                  />
                  <span className="text-xs font-semibold text-slate-900">{c.label}</span>
                  <span className="text-[10px] text-slate-500 leading-tight">Dairy & kid coat</span>
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 2: VARIANTS (HILSA / ILISH) */}
        {activeTab === 'face' && studio.mode === 'hilsa' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {HILSA_VARIANT_OPTIONS.map((v) => {
              const active = studio.hilsa.variant === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onUpdateHilsa({ variant: v.id })}
                  className={`flex flex-col items-start gap-1.5 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#1D4ED8]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="h-5 w-full rounded-md border border-black/15"
                    style={{
                      background: `linear-gradient(125deg, ${v.dorsalHex} 0%, ${v.tealHex} 42%, ${v.bellyHex} 78%, ${v.gillHex} 100%)`,
                    }}
                  />
                  <span className="text-xs font-semibold text-slate-900">{v.label}</span>
                  <span className="text-[10px] text-slate-500 leading-tight">
                    Sapphire-teal & silver facets
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 2: SPECIES (6-SPECIES BD FISH COLLECTION) */}
        {activeTab === 'face' && studio.mode === 'bd-fish' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {BD_FISH_SPECIES_OPTIONS.map((sp) => {
              const active =
                studio.bdFish.viewMode === 'single' &&
                studio.bdFish.selectedSpecies === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() =>
                    onUpdateBdFish({
                      selectedSpecies: sp.id,
                      viewMode: 'single',
                    })
                  }
                  className={`flex flex-col items-start gap-1 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0D9488] bg-[#0D9488]/10'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="h-4 w-full rounded border border-black/10"
                    style={{
                      background: `linear-gradient(115deg, ${sp.dorsalHex} 0%, ${sp.flankHex} 50%, ${sp.bellyHex} 78%, ${sp.finHex} 100%)`,
                    }}
                  />
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {sp.label}
                    </span>
                    <span className="text-[10px] font-mono-tabular text-slate-500">
                      {sp.lengthLabel}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 italic">
                    {sp.scientific}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 2: SCENES & STORYBOARD (ROOFTOP PIGEON FARM) */}
        {activeTab === 'face' && studio.mode === 'rooftop-pigeon-farm' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PIGEON_SCENE_OPTIONS.map((s) => {
              const active = studio.rooftopPigeonFarm.scene === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() =>
                    onUpdateRooftopPigeonFarm({
                      scene: s.id,
                      autoPlayScenes: false,
                      lighting: s.id === 'scene-6' ? 'golden-hour' : 'daylight',
                    })
                  }
                  className={`flex flex-col items-start gap-0.5 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#1B7F80] bg-[#1B7F80]/10'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xs font-semibold text-slate-900">{s.shortLabel}</span>
                  <span className="text-[10px] text-slate-500">{s.hint}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 2: SHOTS & STORYBOARD (MODERN MACHA GOAT FARM) */}
        {activeTab === 'face' && studio.mode === 'macha-goat-farm' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {MACHA_SHOT_OPTIONS.map((s) => {
              const active = studio.machaGoatFarm.shot === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() =>
                    onUpdateMachaGoatFarm({
                      shot: s.id,
                      autoPlayShots: false,
                      weather: s.id === 'shot-2' || s.id === 'shot-4' ? 'monsoon' : 'sunny',
                    })
                  }
                  className={`flex flex-col items-start gap-0.5 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#1B7F80] bg-[#1B7F80]/10'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xs font-semibold text-slate-900">{s.shortLabel}</span>
                  <span className="text-[10px] text-slate-500">{s.hint}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 2: SHOTS & STORYBOARD (HYDROPONIC STRAWBERRY ROOFTOP FARM) */}
        {activeTab === 'face' && studio.mode === 'hydroponic-rooftop' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {HYDRO_SHOT_OPTIONS.map((s) => {
              const active = studio.hydroponicRooftop.shot === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onUpdateHydroponicRooftop({ shot: s.id, autoPlayShots: false })}
                  className={`flex flex-col items-start gap-0.5 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#E62B3B] bg-[#E62B3B]/10'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xs font-semibold text-slate-900">{s.shortLabel}</span>
                  <span className="text-[10px] text-slate-500">{s.hint}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 2: ENVIRONMENTS & WEATHER (APPLE & DATE FARM) */}
        {activeTab === 'face' && studio.mode === 'apple-date-farm' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {APPLE_DATE_ENV_OPTIONS.map((env) => {
                const active = studio.appleDateFarm.environment === env.id;
                return (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => onUpdateAppleDateFarm({ environment: env.id })}
                    className={`flex flex-col items-start gap-1 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#55A630] bg-[#55A630]/10'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-xs font-semibold text-slate-900">{env.label}</span>
                    <span className="text-[10px] text-slate-500">{env.tag}</span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {APPLE_DATE_WEATHER_OPTIONS.map((w) => {
                const active = studio.appleDateFarm.weather === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onUpdateAppleDateFarm({ weather: w.id })}
                    className={`flex flex-col items-start gap-1 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#E63946] bg-[#E63946]/10'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="h-3.5 w-full rounded border border-black/10"
                      style={{
                        background: `linear-gradient(110deg, ${w.skyTopHex} 0%, ${w.skyHorizonHex} 100%)`,
                      }}
                    />
                    <span className="text-[11px] font-semibold text-slate-900">{w.label}</span>
                    <span className="text-[10px] text-slate-500">{w.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: MOODS (DRAGON FRUIT FARM) */}
        {activeTab === 'face' && studio.mode === 'dragon-farm' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {DRAGON_FARM_MOOD_OPTIONS.map((m) => {
              const active = studio.dragonFarm.mood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateDragonFarm({ mood: m.id })}
                  className={`flex flex-col items-start gap-1.5 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#EA267C] bg-[#EA267C]/10'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="h-5 w-full rounded border border-black/10"
                    style={{
                      background: `linear-gradient(110deg, ${m.zenithHex} 0%, ${m.midHex} 52%, ${m.horizonHex} 100%)`,
                    }}
                  />
                  <span className="text-xs font-semibold text-slate-900">{m.label}</span>
                  <span className="text-[10px] text-slate-500">
                    Twilight sky, horizon glow & warm LEDs
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 2: FACE & HANDS */}
        {activeTab === 'face' &&
          studio.mode !== 'cow-calf' &&
          studio.mode !== 'bear' &&
          studio.mode !== 'raccoon' &&
          studio.mode !== 'fish' &&
          studio.mode !== 'tiger' &&
          studio.mode !== 'tiger-cub' &&
          studio.mode !== 'goat' &&
          studio.mode !== 'hilsa' &&
          studio.mode !== 'bd-fish' &&
          studio.mode !== 'dragon-farm' &&
          studio.mode !== 'apple-date-farm' &&
          studio.mode !== 'hydroponic-rooftop' &&
          studio.mode !== 'macha-goat-farm' &&
          studio.mode !== 'rooftop-pigeon-farm' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {EXPRESSION_OPTIONS.map((exp) => {
                  const active = studio.expression === exp.id;
                  return (
                    <button
                      key={exp.id}
                      type="button"
                      onClick={() => onUpdateStudio({ expression: exp.id })}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {exp.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onUpdateStudio({ talking: !studio.talking })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  studio.talking
                    ? 'border-[#0D9488] bg-[#0D9488] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {studio.talking ? 'Lip-Sync Talking: On' : 'Lip-Sync Talking: Off'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
                  Right Hand
                </span>
                <div className="flex flex-wrap justify-end gap-1">
                  {HAND_GESTURE_OPTIONS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => onUpdateStudio({ rightHand: g.id })}
                      className={`rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        studio.rightHand === g.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
                  Left Hand
                </span>
                <div className="flex flex-wrap justify-end gap-1">
                  {HAND_GESTURE_OPTIONS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => onUpdateStudio({ leftHand: g.id })}
                      className={`rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        studio.leftHand === g.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: INDEPENDENT BODY JOINTS & STYLE (RACCOON) */}
        {activeTab === 'wardrobe' && studio.mode === 'raccoon' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateRaccoon({ showClearing: !studio.raccoon.showClearing })}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.raccoon.showClearing
                      ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                      : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  Backyard Clearing
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateRaccoon({ soundEnabled: !studio.raccoon.soundEnabled })}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.raccoon.soundEnabled
                      ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                      : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  {studio.raccoon.soundEnabled ? 'Raccoon Audio: On' : 'Raccoon Audio: Off'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateRaccoon({ showOutline: !studio.raccoon.showOutline })}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.raccoon.showOutline
                      ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                      : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  Outline
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateRaccoon({ joints: { ...DEFAULT_RACCOON_JOINTS } })}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset Joints</span>
                </button>
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(['toon', 'clay'] as ShadingMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateRaccoon({ shadingMode: mode })}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      studio.raccoon.shadingMode === mode
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'toon' ? 'Flat Vector' : 'Soft Matte'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-x-3 gap-y-2 border-t border-slate-100 pt-2">
              {RACCOON_JOINT_SLIDERS.map((slider) => {
                const val = studio.raccoon.joints[slider.key];
                return (
                  <div key={slider.key} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-600 truncate">
                        {slider.label}
                      </span>
                      <span className="font-mono-tabular text-slate-400">
                        {Math.round((val * 180) / Math.PI)}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={slider.min}
                      max={slider.max}
                      step={0.02}
                      value={val}
                      onChange={(e) =>
                        onUpdateRaccoon({
                          joints: {
                            ...studio.raccoon.joints,
                            [slider.key]: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="studio-slider w-full"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: INDEPENDENT BODY JOINTS & STYLE (BEAR) */}
        {activeTab === 'wardrobe' && studio.mode === 'bear' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateBear({ showMeadow: !studio.bear.showMeadow })}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.bear.showMeadow
                      ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                      : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  Forest Clearing
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateBear({ soundEnabled: !studio.bear.soundEnabled })}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.bear.soundEnabled
                      ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                      : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  {studio.bear.soundEnabled ? 'Bear Audio: On' : 'Bear Audio: Off'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateBear({ showOutline: !studio.bear.showOutline })}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    studio.bear.showOutline
                      ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                      : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  Outline
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateBear({ joints: { ...DEFAULT_BEAR_JOINTS } })}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset Joints</span>
                </button>
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(['toon', 'clay'] as ShadingMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateBear({ shadingMode: mode })}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      studio.bear.shadingMode === mode
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'toon' ? 'Flat Vector' : 'Soft Matte'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-6 gap-x-3 gap-y-2 border-t border-slate-100 pt-2">
              {BEAR_JOINT_SLIDERS.map((slider) => {
                const val = studio.bear.joints[slider.key];
                return (
                  <div key={slider.key} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-600 truncate">
                        {slider.label}
                      </span>
                      <span className="font-mono-tabular text-slate-400">
                        {Math.round((val * 180) / Math.PI)}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={slider.min}
                      max={slider.max}
                      step={0.02}
                      value={val}
                      onChange={(e) =>
                        onUpdateBear({
                          joints: {
                            ...studio.bear.joints,
                            [slider.key]: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="studio-slider w-full"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: STYLE (FISH) */}
        {activeTab === 'wardrobe' && studio.mode === 'fish' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateFish({ showPond: !studio.fish.showPond })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    studio.fish.showPond
                      ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {studio.fish.showPond ? 'Pond Diorama: On' : 'Pond Diorama: Off'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateFish({ showLabels: !studio.fish.showLabels })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    studio.fish.showLabels
                      ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {studio.fish.showLabels ? 'Name Labels: On' : 'Name Labels: Off'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateFish({ showOutline: !studio.fish.showOutline })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    studio.fish.showOutline
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {studio.fish.showOutline ? 'Outline: On' : 'Outline: Off'}
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500">Shading</span>
                {(['toon', 'clay'] as ShadingMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateFish({ shadingMode: mode })}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      studio.fish.shadingMode === mode
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {mode === 'toon' ? 'Flat Vector' : 'Soft Matte'}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500 mr-1">Layout</span>
              {FISH_VIEW_OPTIONS.map((v) => {
                const active = studio.fish.viewMode === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onUpdateFish({ viewMode: v.id })}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: STYLE (TIGER) */}
        {activeTab === 'wardrobe' && studio.mode === 'tiger' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateTiger({ showJungle: !studio.tiger.showJungle })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.tiger.showJungle
                    ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.tiger.showJungle ? 'Jungle Clearing: On' : 'Jungle Clearing: Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateTiger({ showOutline: !studio.tiger.showOutline })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.tiger.showOutline
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.tiger.showOutline ? 'Outline: On' : 'Outline: Off'}
              </button>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['toon', 'clay'] as ShadingMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateTiger({ shadingMode: mode })}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    studio.tiger.shadingMode === mode
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'toon' ? 'Flat Vector' : 'Soft Matte'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: STYLE (BABY TIGER CUB) */}
        {activeTab === 'wardrobe' && studio.mode === 'tiger-cub' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateTigerCub({ showMeadow: !studio.tigerCub.showMeadow })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.tigerCub.showMeadow
                    ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.tigerCub.showMeadow ? 'Meadow: On' : 'Meadow: Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateTigerCub({ showOutline: !studio.tigerCub.showOutline })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.tigerCub.showOutline
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.tigerCub.showOutline ? 'Outline: On' : 'Outline: Off'}
              </button>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['toon', 'clay'] as ShadingMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateTigerCub({ shadingMode: mode })}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    studio.tigerCub.shadingMode === mode
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'toon' ? 'Flat Vector' : 'Soft Matte'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: STYLE (GOAT & KIDS) */}
        {activeTab === 'wardrobe' && studio.mode === 'goat' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateGoat({ showKids: !studio.goat.showKids })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.goat.showKids
                    ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.goat.showKids ? 'Twin Kids: On' : 'Twin Kids: Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateGoat({ hasHorns: !studio.goat.hasHorns })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.goat.hasHorns
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.goat.hasHorns ? 'Horns: On' : 'Horns: Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateGoat({ showPasture: !studio.goat.showPasture })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.goat.showPasture
                    ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.goat.showPasture ? 'Pasture: On' : 'Pasture: Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateGoat({ showOutline: !studio.goat.showOutline })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.goat.showOutline
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.goat.showOutline ? 'Outline: On' : 'Outline: Off'}
              </button>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['toon', 'clay'] as ShadingMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateGoat({ shadingMode: mode })}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    studio.goat.shadingMode === mode
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'toon' ? 'Flat Vector' : 'Soft Matte'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: STYLE (HILSA / ILISH) */}
        {activeTab === 'wardrobe' && studio.mode === 'hilsa' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateHilsa({ showParticles: !studio.hilsa.showParticles })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.hilsa.showParticles
                    ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.hilsa.showParticles ? 'Current Motes: On' : 'Current Motes: Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateHilsa({ showUnderwater: !studio.hilsa.showUnderwater })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.hilsa.showUnderwater
                    ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#1D4ED8]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.hilsa.showUnderwater ? 'Underwater Caustics: On' : 'Underwater Caustics: Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateHilsa({ showEdges: !studio.hilsa.showEdges })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.hilsa.showEdges
                    ? 'border-[#2563EB] bg-[#2563EB] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.hilsa.showEdges ? 'Wireframe: On' : 'Wireframe: Off'}
              </button>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['realistic-pbr', 'flat-vector'] as HilsaShadingMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateHilsa({ shadingMode: mode })}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    studio.hilsa.shadingMode === mode
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'realistic-pbr' ? 'Realistic Silver PBR' : 'Flat Vector Toon'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: STYLE (6-SPECIES BD FISH COLLECTION) */}
        {activeTab === 'wardrobe' && studio.mode === 'bd-fish' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateBdFish({ showWaterTint: !studio.bdFish.showWaterTint })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.bdFish.showWaterTint
                    ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.bdFish.showWaterTint ? 'River Backdrop: On' : 'Neutral Studio'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateBdFish({ showParticles: !studio.bdFish.showParticles })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.bdFish.showParticles
                    ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.bdFish.showParticles ? 'Water Motes: On' : 'Water Motes: Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateBdFish({ showScaleGrid: !studio.bdFish.showScaleGrid })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.bdFish.showScaleGrid
                    ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.bdFish.showScaleGrid ? 'Scale Rings: On' : 'Scale Rings: Off'}
              </button>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['cel-matte', 'soft-pbr'] as BdFishShadingMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateBdFish({ shadingMode: mode })}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    studio.bdFish.shadingMode === mode
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'cel-matte' ? 'Cel Matte Vector' : 'Soft Satin PBR'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: FARMER OUTFIT (ROOFTOP PIGEON FARM) */}
        {activeTab === 'wardrobe' && studio.mode === 'rooftop-pigeon-farm' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onUpdateRooftopPigeonFarm({ showFarmer: !studio.rooftopPigeonFarm.showFarmer })
              }
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                studio.rooftopPigeonFarm.showFarmer
                  ? 'border-[#1B7F80] bg-[#1B7F80]/12 text-[#125657]'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {studio.rooftopPigeonFarm.showFarmer ? 'Farmer: On' : 'Farmer: Off'}
            </button>
            {PIGEON_SHIRT_OPTIONS.map((shirt) => (
              <button
                key={shirt.id}
                type="button"
                onClick={() => onUpdateRooftopPigeonFarm({ farmerShirt: shirt.id })}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.rooftopPigeonFarm.farmerShirt === shirt.id
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-white/40"
                  style={{ backgroundColor: shirt.hex }}
                />
                <span>{shirt.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                onUpdateRooftopPigeonFarm({
                  farmerBottom:
                    studio.rooftopPigeonFarm.farmerBottom === 'trousers' ? 'lungi' : 'trousers',
                })
              }
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {studio.rooftopPigeonFarm.farmerBottom === 'lungi' ? 'Plaid Lungi' : 'Trousers'}
            </button>
          </div>
        )}

        {/* TAB 3: FARMER & PROPS (MODERN MACHA GOAT FARM) */}
        {activeTab === 'wardrobe' && studio.mode === 'macha-goat-farm' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateMachaGoatFarm({ showFarmer: !studio.machaGoatFarm.showFarmer })
                }
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.machaGoatFarm.showFarmer
                    ? 'border-[#1B7F80] bg-[#1B7F80]/12 text-[#125657]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.machaGoatFarm.showFarmer ? 'Farmer: On' : 'Farmer: Off'}
              </button>
              {MACHA_SHIRT_OPTIONS.map((shirt) => (
                <button
                  key={shirt.id}
                  type="button"
                  onClick={() => onUpdateMachaGoatFarm({ farmerShirt: shirt.id })}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    studio.machaGoatFarm.farmerShirt === shirt.id
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/40"
                    style={{ backgroundColor: shirt.hex }}
                  />
                  <span>{shirt.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  onUpdateMachaGoatFarm({
                    farmerBottom:
                      studio.machaGoatFarm.farmerBottom === 'trousers' ? 'lungi' : 'trousers',
                  })
                }
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {studio.machaGoatFarm.farmerBottom === 'lungi' ? 'Plaid Lungi' : 'Trousers'}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {MACHA_PROP_OPTIONS.map((prop) => (
                <button
                  key={prop.id}
                  type="button"
                  onClick={() => onUpdateMachaGoatFarm({ farmerProp: prop.id })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    studio.machaGoatFarm.farmerProp === prop.id
                      ? 'border-[#3D9B72] bg-[#3D9B72]/12 text-[#1F6A4A]'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {prop.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: ENTREPRENEUR & PROPS (HYDROPONIC STRAWBERRY ROOFTOP FARM) */}
        {activeTab === 'wardrobe' && studio.mode === 'hydroponic-rooftop' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateHydroponicRooftop({
                    showEntrepreneur: !studio.hydroponicRooftop.showEntrepreneur,
                  })
                }
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.hydroponicRooftop.showEntrepreneur
                    ? 'border-[#1B7F80] bg-[#1B7F80]/12 text-[#125657]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.hydroponicRooftop.showEntrepreneur ? 'Entrepreneur: On' : 'Entrepreneur: Off'}
              </button>
              {HYDRO_SHIRT_OPTIONS.map((shirt) => (
                <button
                  key={shirt.id}
                  type="button"
                  onClick={() => onUpdateHydroponicRooftop({ shirtColor: shirt.id })}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    studio.hydroponicRooftop.shirtColor === shirt.id
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/40"
                    style={{ backgroundColor: shirt.hex }}
                  />
                  <span>{shirt.label}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {HYDRO_PROP_OPTIONS.map((prop) => (
                <button
                  key={prop.id}
                  type="button"
                  onClick={() => onUpdateHydroponicRooftop({ activeProp: prop.id })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    studio.hydroponicRooftop.activeProp === prop.id
                      ? 'border-[#E62B3B] bg-[#E62B3B]/10 text-[#B81F2B]'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {prop.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: STYLE (APPLE & SAUDI DATE PALM FARM) */}
        {activeTab === 'wardrobe' && studio.mode === 'apple-date-farm' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {APPLE_DATE_FOCUS_OPTIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onUpdateAppleDateFarm({ focus: f.id })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    studio.appleDateFarm.focus === f.id
                      ? 'border-[#E63946] bg-[#E63946]/10 text-[#B81F2B]'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateAppleDateFarm({
                    wiltedSaplings: !studio.appleDateFarm.wiltedSaplings,
                  })
                }
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.appleDateFarm.wiltedSaplings
                    ? 'border-[#DDA15E] bg-[#DDA15E]/15 text-[#9B6428]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.appleDateFarm.wiltedSaplings ? 'Wilted Saplings: On' : 'Wilted Saplings: Off'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateAppleDateFarm({ showClouds: !studio.appleDateFarm.showClouds })
                }
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.appleDateFarm.showClouds
                    ? 'border-[#56B4E9] bg-[#56B4E9]/15 text-[#1D4E89]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.appleDateFarm.showClouds ? 'Clouds: On' : 'Clouds: Off'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateAppleDateFarm({ showFarmer: !studio.appleDateFarm.showFarmer })
                }
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.appleDateFarm.showFarmer
                    ? 'border-[#55A630] bg-[#55A630]/12 text-[#2F6A1A]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.appleDateFarm.showFarmer ? 'Farmer: On' : 'Farmer: Off'}
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: STYLE (DRAGON FRUIT FARM) */}
        {activeTab === 'wardrobe' && studio.mode === 'dragon-farm' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onUpdateDragonFarm({ showLights: !studio.dragonFarm.showLights })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.dragonFarm.showLights
                    ? 'border-amber-500 bg-amber-500/10 text-amber-800'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.dragonFarm.showLights ? 'LED Bulbs: On' : 'LED Bulbs: Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateDragonFarm({ showFireflies: !studio.dragonFarm.showFireflies })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.dragonFarm.showFireflies
                    ? 'border-[#EA267C] bg-[#EA267C]/10 text-[#C11862]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.dragonFarm.showFireflies ? 'Fireflies: On' : 'Fireflies: Off'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateDragonFarm({ showBasket: !studio.dragonFarm.showBasket })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  studio.dragonFarm.showBasket
                    ? 'border-[#38964A] bg-[#38964A]/10 text-[#267135]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {studio.dragonFarm.showBasket ? 'Harvest Basket: On' : 'Harvest Basket: Off'}
              </button>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['flat-cel', 'soft-matte'] as DragonFarmShadingMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateDragonFarm({ shadingMode: mode })}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    studio.dragonFarm.shadingMode === mode
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'flat-cel' ? 'Flat Vector Cel' : 'Soft Matte Clay'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: WARDROBE & STYLE */}
        {activeTab === 'wardrobe' &&
          studio.mode !== 'cow-calf' &&
          studio.mode !== 'bear' &&
          studio.mode !== 'raccoon' &&
          studio.mode !== 'fish' &&
          studio.mode !== 'tiger' &&
          studio.mode !== 'tiger-cub' &&
          studio.mode !== 'goat' &&
          studio.mode !== 'hilsa' &&
          studio.mode !== 'bd-fish' &&
          studio.mode !== 'dragon-farm' &&
          studio.mode !== 'apple-date-farm' &&
          studio.mode !== 'hydroponic-rooftop' &&
          studio.mode !== 'macha-goat-farm' &&
          studio.mode !== 'rooftop-pigeon-farm' && (
          <div className="space-y-3">
            {/* Quick Original Outfit Presets + Style Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {OUTFIT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdateWardrobe(preset.patch)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {(['toon', 'clay'] as ShadingMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateWardrobe({ shadingMode: mode })}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer ${
                      studio.wardrobe.shadingMode === mode
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'toon' ? 'Flat Vector' : 'Soft 3D'}
                  </button>
                ))}
              </div>
            </div>

            {/* Removable Clothing Layers */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">
                Layers
              </span>
              {(
                [
                  ['showShirt', 'Shirt'],
                  ['showBelt', 'Belt'],
                  ['showPants', 'Pants'],
                  ['showShoes', 'Shoes'],
                ] as const
              ).map(([key, label]) => {
                const worn = studio.wardrobe[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onUpdateWardrobe({ [key]: !worn })}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      worn
                        ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                        : 'border-slate-200 bg-slate-50 text-slate-500 line-through hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 border-t border-slate-100">
              {/* Garment Cut & Hat */}
              <div className="space-y-2">
                <div className="space-y-1">
                  <label
                    htmlFor="outfit-style-select"
                    className="block text-xs font-medium text-slate-500"
                  >
                    Top Style
                  </label>
                  <select
                    id="outfit-style-select"
                    value={studio.wardrobe.outfitStyle}
                    onChange={(e) =>
                      onUpdateWardrobe({ outfitStyle: e.target.value as OutfitStyleId })
                    }
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                  >
                    {OUTFIT_STYLES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="headwear-select"
                    className="block text-xs font-medium text-slate-500"
                  >
                    Headwear
                  </label>
                  <select
                    id="headwear-select"
                    value={studio.wardrobe.headwear}
                    onChange={(e) =>
                      onUpdateWardrobe({ headwear: e.target.value as HeadwearId })
                    }
                    className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                  >
                    {HEADWEAR_OPTIONS.map((hw) => (
                      <option key={hw.id} value={hw.id}>
                        {hw.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Color Swatches */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-slate-500">
                  Top · Pants · Shoes
                </span>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    {TOP_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Top color ${hex}`}
                        onClick={() => onUpdateWardrobe({ topColor: hex })}
                        className={`h-5 w-5 rounded-full border cursor-pointer ${
                          studio.wardrobe.topColor === hex
                            ? 'ring-2 ring-[#0D9488] ring-offset-1 border-white'
                            : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {PANTS_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Pants color ${hex}`}
                        onClick={() => onUpdateWardrobe({ pantsColor: hex })}
                        className={`h-5 w-5 rounded-full border cursor-pointer ${
                          studio.wardrobe.pantsColor === hex
                            ? 'ring-2 ring-[#0D9488] ring-offset-1 border-white'
                            : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <span className="mx-1 text-slate-300">/</span>
                    {SHOE_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Shoe color ${hex}`}
                        onClick={() => onUpdateWardrobe({ shoeColor: hex })}
                        className={`h-5 w-5 rounded-full border cursor-pointer ${
                          studio.wardrobe.shoeColor === hex
                            ? 'ring-2 ring-[#0D9488] ring-offset-1 border-white'
                            : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Accessories & Outline */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-slate-500">
                  Eyewear & Line Art
                </span>
                <div className="flex flex-wrap gap-1">
                  {(['none', 'round', 'square'] as EyewearId[]).map((eye) => (
                    <button
                      key={eye}
                      type="button"
                      onClick={() => onUpdateWardrobe({ eyewear: eye })}
                      className={`rounded-md px-2 py-1 text-xs font-medium capitalize cursor-pointer ${
                        studio.wardrobe.eyewear === eye
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {eye === 'none' ? 'No Glasses' : `${eye} Glasses`}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateWardrobe({ showOutline: !studio.wardrobe.showOutline })
                    }
                    className={`rounded-md px-2 py-1 text-xs font-medium cursor-pointer ${
                      studio.wardrobe.showOutline
                        ? 'bg-[#0D9488] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    Vector Outline
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CITY & STAGE */}
        {activeTab === 'stage' && (
          <div className="space-y-3">
            {/* Mode Switcher + Quick Sky/Chroma */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'rooftop-pigeon-farm' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'rooftop-pigeon-farm'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Rooftop Pigeons
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'macha-goat-farm' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'macha-goat-farm'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Macha Goats
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'hydroponic-rooftop' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'hydroponic-rooftop'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Hydro Rooftop
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'apple-date-farm' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'apple-date-farm'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Apple & Dates
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'dragon-farm' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'dragon-farm'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Dragon Farm
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'bd-fish' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'bd-fish'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  6 Fish Pack
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'hilsa' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'hilsa'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Hilsa (Ilish)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'goat' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'goat'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Goat & Kids
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'tiger-cub' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'tiger-cub'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Baby Tiger
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'tiger' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'tiger'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tiger
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'fish' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'fish'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Fish
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'raccoon' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'raccoon'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Raccoon
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'bear' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'bear'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Bear
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'cow-calf' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'cow-calf'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cattle
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'world' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'world'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Waste Cycle City
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStudio({ mode: 'character' })}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    studio.mode === 'character'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Solo Character Studio
                </button>
              </div>

              {studio.mode === 'world' && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                    Sky
                  </span>
                  {(
                    [
                      ['studio-light', 'Day Sky', '#D4EEF7'],
                      ['chroma-green', 'Green Screen', '#00B140'],
                      ['chroma-blue', 'Blue Screen', '#0047BB'],
                    ] as Array<[BackdropId, string, string]>
                  ).map(([id, label, color]) => {
                    const active =
                      id === 'studio-light'
                        ? studio.backdrop !== 'chroma-green' && studio.backdrop !== 'chroma-blue'
                        : studio.backdrop === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onUpdateStudio({ backdrop: id })}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                          active
                            ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-sm border border-black/15"
                          style={{ backgroundColor: color }}
                        />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {studio.mode === 'world' ? (
              <div className="space-y-2.5">
                {/* Story Shots + Character Anchor */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-end">
                  <div className="md:col-span-2 space-y-1">
                    <span className="block text-xs font-medium text-slate-500">
                      Waste Cycle Story Shots
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {WORLD_SHOT_PRESETS.map((shot) => {
                        const active = studio.worldShot === shot.id;
                        return (
                          <button
                            key={shot.id}
                            type="button"
                            onClick={() => onSelectWorldShot(shot.id)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {shot.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="world-anchor-select"
                        className="text-xs font-medium text-slate-500"
                      >
                        Character Anchor
                      </label>
                      <button
                        type="button"
                        onClick={() => onSelectWorldShot(studio.worldShot)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>Reset Shot</span>
                      </button>
                    </div>
                    <select
                      id="world-anchor-select"
                      value={studio.worldAnchor}
                      onChange={(e) =>
                        onUpdateStudio({ worldAnchor: e.target.value as WorldAnchorId })
                      }
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                    >
                      {WORLD_ANCHOR_OPTIONS.map((anchor) => (
                        <option key={anchor.id} value={anchor.id}>
                          {anchor.label} ({anchor.id})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Free 360° Camera Angles & Navigation */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">
                      Free Camera
                    </span>
                    <button
                      type="button"
                      onClick={onFocusCharacter}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      Focus Character
                    </button>
                    <button
                      type="button"
                      onClick={() => onWorldFreeAngle('street-level')}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      Street Level
                    </button>
                    <button
                      type="button"
                      onClick={() => onWorldFreeAngle('birds-eye')}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      Bird&apos;s Eye
                    </button>
                    <button
                      type="button"
                      onClick={() => onWorldFreeAngle('reverse')}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      Flip 180°
                    </button>
                    <button
                      type="button"
                      onClick={() => onWorldFreeAngle('orbit')}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      360° Spin
                    </button>
                  </div>
                  <span className="text-[11px] text-slate-500 whitespace-nowrap">
                    Drag: Orbit · Right-Drag: Pan · Scroll: Zoom · WASD/QE: Fly
                  </span>
                </div>

                {/* 13 Toggleable Named City Sets */}
                <div className="space-y-1.5 border-t border-slate-100 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">
                      Environment Sets (13 Named Groups)
                    </span>
                    <button
                      type="button"
                      onClick={onShowAllWorldGroups}
                      className="text-[11px] font-medium text-[#0F766E] hover:underline cursor-pointer"
                    >
                      Show All Sets
                    </button>
                  </div>
                  <div className="flex max-h-20 flex-wrap gap-1 overflow-y-auto pr-1">
                    {WORLD_GROUP_OPTIONS.map((grp) => {
                      const visible = studio.visibleWorldGroups[grp.id];
                      return (
                        <button
                          key={grp.id}
                          type="button"
                          onClick={() => onToggleWorldGroup(grp.id)}
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium font-mono-tabular transition-colors whitespace-nowrap cursor-pointer ${
                            visible
                              ? 'border-[#0D9488]/50 bg-[#0D9488]/10 text-[#0F766E]'
                              : 'border-slate-200 bg-slate-50 text-slate-400 line-through hover:bg-slate-100'
                          }`}
                        >
                          {grp.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-slate-500">
                    Studio Backdrop & Chroma Key
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {BACKDROP_SWATCHES.map((bg) => {
                      const active = studio.backdrop === bg.id;
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() => onUpdateStudio({ backdrop: bg.id })}
                          className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-sm border border-black/15"
                            style={{ backgroundColor: bg.color }}
                          />
                          <span>{bg.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">Camera Angle</span>
                    <button
                      type="button"
                      onClick={() => onSelectCameraPreset(studio.cameraPreset)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Reset Angle</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {CAMERA_OPTIONS.map((cam) => {
                      const active = studio.cameraPreset === cam.id;
                      return (
                        <button
                          key={cam.id}
                          type="button"
                          onClick={() => {
                            onUpdateStudio({ cameraPreset: cam.id });
                            onSelectCameraPreset(cam.id);
                          }}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {cam.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: RENDER MP4 & EXPORT GLB */}
        {activeTab === 'render' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Aspect Ratio & Resolution */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-slate-500">
                  Video Resolution
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(VIDEO_DIMENSIONS) as VideoAspectId[]).map((id) => {
                    const dim = VIDEO_DIMENSIONS[id];
                    const active = exportSettings.aspect === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={exportProgress.isExporting}
                        onClick={() => onUpdateExportSettings({ aspect: id })}
                        className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors cursor-pointer disabled:opacity-50 ${
                          active
                            ? 'border-[#0D9488] bg-[#0D9488]/10 text-[#0F766E]'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <div className="text-xs font-semibold">{id}</div>
                        <div className="text-[11px] opacity-75 font-mono-tabular">
                          {dim.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* FPS, Duration, Camera Motion */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500">Frame Rate</span>
                  <div className="flex items-center gap-1 rounded-md bg-slate-100 p-0.5">
                    {([30, 60] as const).map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        disabled={exportProgress.isExporting}
                        onClick={() => onUpdateExportSettings({ fps })}
                        className={`rounded px-2.5 py-1 text-xs font-medium font-mono-tabular cursor-pointer ${
                          exportSettings.fps === fps
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-500">Duration</span>
                    <span className="font-semibold text-slate-800 font-mono-tabular">
                      {exportSettings.durationSec.toFixed(1)}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={0.5}
                    disabled={exportProgress.isExporting}
                    value={exportSettings.durationSec}
                    onChange={(e) =>
                      onUpdateExportSettings({
                        durationSec: parseFloat(e.target.value),
                      })
                    }
                    className="studio-slider w-full"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500">Camera</span>
                  <select
                    aria-label="Export camera motion"
                    disabled={exportProgress.isExporting}
                    value={exportSettings.cameraMotion}
                    onChange={(e) =>
                      onUpdateExportSettings({
                        cameraMotion: e.target.value as VideoExportSettings['cameraMotion'],
                      })
                    }
                    className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                  >
                    <option value="static">Locked Current View</option>
                    <option value="push-in">Gentle Push-In</option>
                    <option value="slow-orbit">360° Smooth Orbit</option>
                  </select>
                </div>
              </div>

              {/* Render Action & 3D Rig Download */}
              <div className="flex flex-col justify-between gap-2">
                {exportProgress.isExporting ? (
                  <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 truncate">
                        {exportProgress.message}
                      </span>
                      <span className="font-semibold text-[#0D9488] font-mono-tabular">
                        {Math.round(exportProgress.progress * 100)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full bg-[#0D9488] transition-all duration-150"
                        style={{ width: `${Math.round(exportProgress.progress * 100)}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={onCancelExportMP4}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <Square className="h-3 w-3" aria-hidden="true" />
                      <span>Cancel Render</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onStartExportMP4}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#0F766E] cursor-pointer"
                    >
                      <Film className="h-4 w-4" aria-hidden="true" />
                      <span>Render &amp; Download MP4</span>
                    </button>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onExportStandalone('ts')}
                        title="Download active scene standalone Three.js module (.ts)"
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                      >
                        <Code2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {studio.mode === 'world'
                            ? 'City (.TS)'
                            : studio.mode === 'cow-calf'
                            ? 'Cattle (.TS)'
                            : studio.mode === 'bear'
                            ? 'Bear (.TS)'
                            : studio.mode === 'raccoon'
                            ? 'Raccoon (.TS)'
                            : studio.mode === 'fish'
                            ? 'Fish (.TS)'
                            : studio.mode === 'tiger'
                            ? 'Tiger (.TS)'
                            : studio.mode === 'tiger-cub'
                            ? 'Cub (.TS)'
                            : studio.mode === 'goat'
                            ? 'Goat (.TS)'
                            : studio.mode === 'hilsa'
                            ? 'Hilsa (.TS)'
                            : studio.mode === 'bd-fish'
                            ? '6-Fish (.TS)'
                            : studio.mode === 'dragon-farm'
                            ? 'Farm (.TS)'
                            : studio.mode === 'apple-date-farm'
                            ? 'Orchard (.TS)'
                            : studio.mode === 'hydroponic-rooftop'
                            ? 'Hydro (.TS)'
                            : studio.mode === 'macha-goat-farm'
                            ? 'Macha (.TS)'
                            : studio.mode === 'rooftop-pigeon-farm'
                            ? 'Pigeons (.TS)'
                            : 'Char (.TS)'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={onExportGLB}
                        title="Download active scene as binary GLB (.glb)"
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {studio.mode === 'world'
                            ? 'City (.GLB)'
                            : studio.mode === 'cow-calf'
                            ? 'Cattle (.GLB)'
                            : studio.mode === 'bear'
                            ? 'Bear (.GLB)'
                            : studio.mode === 'raccoon'
                            ? 'Raccoon (.GLB)'
                            : studio.mode === 'fish'
                            ? 'Fish (.GLB)'
                            : studio.mode === 'tiger'
                            ? 'Tiger (.GLB)'
                            : studio.mode === 'tiger-cub'
                            ? 'Cub (.GLB)'
                            : studio.mode === 'goat'
                            ? 'Goat (.GLB)'
                            : studio.mode === 'hilsa'
                            ? 'Hilsa (.GLB)'
                            : studio.mode === 'bd-fish'
                            ? studio.bdFish.viewMode === 'single'
                              ? `${BD_FISH_SPECIES_OPTIONS.find((s) => s.id === studio.bdFish.selectedSpecies)?.label ?? 'Fish'} (.GLB)`
                              : '6-Fish (.GLB)'
                            : studio.mode === 'dragon-farm'
                            ? 'Farm (.GLB)'
                            : studio.mode === 'apple-date-farm'
                            ? 'Orchard (.GLB)'
                            : studio.mode === 'hydroponic-rooftop'
                            ? 'Hydro (.GLB)'
                            : studio.mode === 'macha-goat-farm'
                            ? 'Macha (.GLB)'
                            : studio.mode === 'rooftop-pigeon-farm'
                            ? 'Pigeons (.GLB)'
                            : 'Char (.GLB)'}
                        </span>
                      </button>
                    </div>

                    {lastRenderedVideoUrl && (
                      <button
                        type="button"
                        onClick={onPreviewRenderedVideo}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0F766E] hover:bg-slate-50 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Preview {lastRenderedFilename?.endsWith('.mp4') ? 'MP4' : 'Clip'}</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Dedicated Separate Exports per Scene (.JSON & .TXT) */}
            <div className="border-t border-slate-100 pt-2.5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Separate Scene Downloads (.JSON / .TXT)
                </span>
                <span className="text-[11px] text-slate-400">
                  Each asset downloads individually
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      Rooftop Pigeon Farm (BD)
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {PIGEON_SCENE_OPTIONS.find((s) => s.id === studio.rooftopPigeonFarm.scene)?.shortLabel} · {studio.rooftopPigeonFarm.lighting}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('rooftop-pigeon-farm')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('rooftop-pigeon-farm')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#1B7F80] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      Macha Goat Farm (BD)
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {MACHA_SHOT_OPTIONS.find((s) => s.id === studio.machaGoatFarm.shot)?.label} · {studio.machaGoatFarm.weather}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('macha-goat-farm')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('macha-goat-farm')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#1B7F80] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      Hydroponic Strawberry Rooftop
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {HYDRO_SHOT_OPTIONS.find((s) => s.id === studio.hydroponicRooftop.shot)?.label}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('hydroponic-rooftop')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('hydroponic-rooftop')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#E62B3B] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      Apple & Saudi Date Orchard
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {APPLE_DATE_ENV_OPTIONS.find((e) => e.id === studio.appleDateFarm.environment)?.label} · {APPLE_DATE_WEATHER_OPTIONS.find((w) => w.id === studio.appleDateFarm.weather)?.label}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('apple-date-farm')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('apple-date-farm')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#E63946] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      Dragon Fruit Farm (Twilight)
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {DRAGON_FARM_MOOD_OPTIONS.find((m) => m.id === studio.dragonFarm.mood)?.label} · 12 pillars & farmer
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('dragon-farm')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('dragon-farm')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#EA267C] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      6-Species BD Fish Pack
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {studio.bdFish.viewMode === 'single'
                        ? `${BD_FISH_SPECIES_OPTIONS.find((s) => s.id === studio.bdFish.selectedSpecies)?.label} only · cel-matte`
                        : 'Rui · Katla · Chital · Puti · Tengra · Taki'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('bd-fish')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('bd-fish')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0D9488] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      Hilsa (Ilish) High-Poly
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {HILSA_VARIANT_OPTIONS.find((v) => v.id === studio.hilsa.variant)?.label} · {studio.hilsa.size}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('hilsa')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('hilsa')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      Dairy Goat & Kids
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {GOAT_COAT_OPTIONS.find((c) => c.id === studio.goat.coat)?.label} · 7 actions
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('goat')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('goat')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      Baby Tiger Cub
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {TIGER_FUR_OPTIONS.find((f) => f.id === studio.tigerCub.fur)?.label} · 8 actions
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('tiger-cub')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('tiger-cub')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      3D Tiger Rig
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {TIGER_FUR_OPTIONS.find((f) => f.id === studio.tiger.fur)?.label} · 10 actions
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('tiger')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('tiger')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      Carp Fish Pack (4×3)
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      Grass · Silver · Bighead · Common
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('fish')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('fish')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      3D Raccoon Rig
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {RACCOON_FUR_OPTIONS.find((f) => f.id === studio.raccoon.fur)?.label} · Ragdoll
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('raccoon')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('raccoon')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      3D Bear Rig
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {BEAR_FUR_OPTIONS.find((f) => f.id === studio.bear.fur)?.label} · Ragdoll
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('bear')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('bear')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      Cattle ({studio.cow.sex === 'bull' ? 'Bull' : 'Cow'})
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {COW_COAT_OPTIONS.find((c) => c.id === studio.cow.coat)?.label}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('cow-calf')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('cow-calf')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      Waste Cycle City
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">13 sets · 11 anchors</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('world')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('world')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      Solo Character
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">
                      {CHARACTER_PRESETS.find((c) => c.id === studio.wardrobe.characterId)?.label}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onExportAssetJSON('character')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      .JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportAssetTXT('character')}
                      className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-slate-100 cursor-pointer"
                    >
                      .TXT
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {exportProgress.phase === 'error' && (
              <p className="text-xs font-medium text-rose-600">{exportProgress.message}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
