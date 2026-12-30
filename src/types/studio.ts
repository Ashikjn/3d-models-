export type AnimationClipId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'squat'
  | 'climb'
  | 'swim'
  | 'wave'
  | 'explain'
  | 'sit'
  | 'celebrate'
  | 'turnaround';

export type ExpressionId =
  | 'smile'
  | 'grin'
  | 'surprised'
  | 'sad'
  | 'whistle'
  | 'masked';

export type HandGestureId =
  | 'relaxed'
  | 'open'
  | 'point'
  | 'thumbsUp'
  | 'peace'
  | 'ok';

export type CharacterArchetypeId =
  | 'classic'
  | 'engineer'
  | 'construction'
  | 'woman'
  | 'boy'
  | 'girl'
  | 'old-man'
  | 'npc'
  | 'village-man';

export type HairStyleId =
  | 'curly-crop'
  | 'neat-part'
  | 'short-buzz'
  | 'long-wavy'
  | 'boy-fringe'
  | 'girl-pigtails'
  | 'elder-balding'
  | 'npc-swept';

export type FacialHairId = 'none' | 'goatee' | 'elder-beard' | 'mustache';

export type OutfitStyleId =
  | 'colorblock-hoodie'
  | 'varsity-jacket'
  | 'overshirt-tee'
  | 'studio-crewneck'
  | 'engineer-jacket'
  | 'construction-vest'
  | 'woman-blazer'
  | 'girl-overalls'
  | 'elder-cardigan'
  | 'village-panjabi';

export type EyewearId = 'none' | 'round' | 'square';

export type HeadwearId =
  | 'none'
  | 'beanie'
  | 'hardhat-yellow'
  | 'hardhat-white'
  | 'cap';

export type ShadingMode = 'toon' | 'clay';

export type BackdropId =
  | 'studio-light'
  | 'warm-sand'
  | 'slate-dark'
  | 'chroma-green'
  | 'chroma-blue';

export type CameraPresetId =
  | 'hero'
  | 'front'
  | 'side'
  | 'back'
  | 'portrait'
  | 'orbit';

export type VideoAspectId = '16:9' | '9:16' | '1:1' | '720p';

export interface WardrobeConfig {
  characterId: CharacterArchetypeId;
  hairStyle: HairStyleId;
  facialHair: FacialHairId;
  hasEyelashes: boolean;
  outfitStyle: OutfitStyleId;
  showShirt: boolean;
  showBelt: boolean;
  showPants: boolean;
  showShoes: boolean;
  topColor: string;
  topAccentColor: string;
  pantsColor: string;
  beltColor: string;
  shoeColor: string;
  skinColor: string;
  hairColor: string;
  eyewear: EyewearId;
  headwear: HeadwearId;
  hasWatch: boolean;
  shadingMode: ShadingMode;
  showOutline: boolean;
}

export type StudioMode = 'character' | 'world' | 'cow-calf' | 'bear' | 'raccoon' | 'fish' | 'tiger' | 'tiger-cub' | 'goat' | 'hilsa' | 'bd-fish' | 'dragon-farm' | 'apple-date-farm' | 'hydroponic-rooftop' | 'macha-goat-farm' | 'rooftop-pigeon-farm';

export type FishSpeciesId =
  | 'grass-carp'
  | 'silver-carp'
  | 'bighead-carp'
  | 'common-carp';

export type FishSizeId = 'small' | 'medium' | 'large';

export type FishViewMode = 'showcase' | 'trio' | 'school' | 'single';

export type FishAnimationId = 'swim' | 'glide' | 'turn' | 'dart' | 'feed' | 'leap' | 'idle';

export interface FishSizeSpec {
  lengthCm: number;
  lengthRangeCm: string;
  bodyDepthCm: number;
  weightKg: number;
  modelUnits: number;
  stage: string;
}

export interface FishConfig {
  viewMode: FishViewMode;
  species: FishSpeciesId;
  size: FishSizeId;
  animation: FishAnimationId;
  showPond: boolean;
  showLabels: boolean;
  showOutline: boolean;
  shadingMode: ShadingMode;
  swimSpeed: number;
}

export type TigerFurId =
  | 'bengal'
  | 'siberian'
  | 'white'
  | 'golden'
  | 'sumatran'
  | 'malayan';

export type TigerAnimationId =
  | 'idle'
  | 'prowl'
  | 'walk'
  | 'run'
  | 'pounce'
  | 'roar'
  | 'sit'
  | 'lie-down'
  | 'stretch'
  | 'yawn';

export interface TigerConfig {
  fur: TigerFurId;
  animation: TigerAnimationId;
  showJungle: boolean;
  showOutline: boolean;
  shadingMode: ShadingMode;
  speed: number;
}

export type TigerCubAnimationId =
  | 'idle'
  | 'waddle'
  | 'bound'
  | 'play-pounce'
  | 'sit'
  | 'roll'
  | 'nap'
  | 'curious';

export interface TigerCubConfig {
  fur: TigerFurId;
  animation: TigerCubAnimationId;
  showMeadow: boolean;
  showOutline: boolean;
  shadingMode: ShadingMode;
  speed: number;
}

export type GoatCoatId =
  | 'saanen'
  | 'black-bengal'
  | 'alpine'
  | 'boer'
  | 'nubian'
  | 'toggenburg';

export type GoatAnimationId =
  | 'idle'
  | 'walk'
  | 'graze'
  | 'nurse'
  | 'hop'
  | 'rest'
  | 'alert';

export interface GoatConfig {
  coat: GoatCoatId;
  animation: GoatAnimationId;
  showKids: boolean;
  hasHorns: boolean;
  showPasture: boolean;
  showOutline: boolean;
  shadingMode: ShadingMode;
  speed: number;
}

export type RaccoonFurId =
  | 'classic'
  | 'red-forest'
  | 'blonde'
  | 'melanistic'
  | 'silver-frost'
  | 'leucistic';

export type RaccoonAnimationId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sneak'
  | 'wash'
  | 'stand'
  | 'sit'
  | 'lie-down'
  | 'eat'
  | 'climb'
  | 'jump'
  | 'roll'
  | 'rummage'
  | 'groom'
  | 'sniff';

export type RaccoonClimbTarget = 'tree' | 'can' | 'fence';

export type RaccoonExpressionId =
  | 'mischievous'
  | 'curious'
  | 'happy'
  | 'chomp'
  | 'alert'
  | 'sleepy'
  | 'sassy';

export type RaccoonObjectId = 'donut' | 'apple' | 'grapes' | 'tin-can';

export interface RaccoonJointOffsets {
  bodyPitch: number;
  bodyYaw: number;
  spineFlex: number;
  headPitch: number;
  headYaw: number;
  jawOpen: number;
  tailLift: number;
  tailSway: number;
  leftArmPitch: number;
  rightArmPitch: number;
  leftLegPitch: number;
  rightLegPitch: number;
}

export interface RaccoonConfig {
  fur: RaccoonFurId;
  animation: RaccoonAnimationId;
  climbTarget: RaccoonClimbTarget;
  expression: RaccoonExpressionId;
  selectedObject: RaccoonObjectId;
  heldObject: RaccoonObjectId | null;
  ragdollEnabled: boolean;
  showClearing: boolean;
  showOutline: boolean;
  soundEnabled: boolean;
  shadingMode: ShadingMode;
  joints: RaccoonJointOffsets;
}

export type BearFurId =
  | 'grizzly'
  | 'kodiak'
  | 'black-bear'
  | 'polar'
  | 'spirit'
  | 'honey-brown';

export type BearAnimationId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'crawl'
  | 'sit'
  | 'stand'
  | 'lie-down'
  | 'eat'
  | 'climb'
  | 'jump'
  | 'roll'
  | 'fall'
  | 'scratch'
  | 'stretch'
  | 'shake'
  | 'groom'
  | 'sniff';

export type BearClimbTarget = 'tree' | 'rock' | 'wall';

export type BearExpressionId =
  | 'calm'
  | 'happy'
  | 'curious'
  | 'chomp'
  | 'alert'
  | 'sleepy'
  | 'grumpy';

export type BearObjectId = 'salmon' | 'apple' | 'honey-jar' | 'ball';

export interface BearJointOffsets {
  bodyPitch: number;
  bodyYaw: number;
  spineFlex: number;
  headPitch: number;
  headYaw: number;
  jawOpen: number;
  leftArmPitch: number;
  rightArmPitch: number;
  leftLegPitch: number;
  rightLegPitch: number;
  leftPawBend: number;
  rightPawBend: number;
}

export interface BearConfig {
  fur: BearFurId;
  animation: BearAnimationId;
  climbTarget: BearClimbTarget;
  expression: BearExpressionId;
  selectedObject: BearObjectId;
  heldObject: BearObjectId | null;
  ragdollEnabled: boolean;
  showMeadow: boolean;
  showOutline: boolean;
  soundEnabled: boolean;
  shadingMode: ShadingMode;
  joints: BearJointOffsets;
}

export type CattleSex = 'cow' | 'bull';

export type CowCoatId =
  | 'holstein'
  | 'desi-brown'
  | 'brahman-white'
  | 'golden-jersey'
  | 'belted'
  | 'red-angus'
  | 'black-angus'
  | 'hereford';

export type CowAnimationId =
  | 'idle'
  | 'graze'
  | 'walk'
  | 'run'
  | 'moo'
  | 'nuzzle'
  | 'turnaround';

export interface CowConfig {
  sex: CattleSex;
  coat: CowCoatId;
  calfCoat: CowCoatId;
  showCalf: boolean;
  hasHorns: boolean;
  showPasture: boolean;
  shadingMode: ShadingMode;
  showOutline: boolean;
  animation: CowAnimationId;
}

export interface CattlePresetDefinition {
  id: string;
  label: string;
  sex: CattleSex;
  coat: CowCoatId;
  calfCoat: CowCoatId;
  showCalf: boolean;
  hasHorns: boolean;
}

export type WorldGroupId =
  | 'old_dhaka_alley'
  | 'dhaka_brick_drain'
  | 'village_backyard_cutaway'
  | 'polluted_riverbank'
  | 'underground_pumping_station'
  | 'treatment_plant_inlet'
  | 'treatment_plant_tanks'
  | 'treatment_plant_outflow'
  | 'biogas_digester_dome'
  | 'generator_to_bedroom'
  | 'bangladeshi_wheat_field'
  | 'dining_table'
  | 'hallway_to_bathroom';

export type WorldAnchorId =
  | 'window_2nd_floor'
  | 'alley_center_to_rickshaw'
  | 'outhouse_front'
  | 'drain_sidewalk'
  | 'river_ghat'
  | 'pump_control_platform'
  | 'inlet_catwalk'
  | 'bedroom_bed'
  | 'field_foreground'
  | 'dining_chair'
  | 'dining_to_bathroom_door';

export type WorldShotId =
  | 'overview'
  | 'old-dhaka'
  | 'village-outhouse'
  | 'river-pump'
  | 'treatment-plant'
  | 'biogas-bedroom'
  | 'wheat-dining';

export interface StudioState {
  mode: StudioMode;
  worldShot: WorldShotId;
  worldAnchor: WorldAnchorId;
  visibleWorldGroups: Record<WorldGroupId, boolean>;
  animation: AnimationClipId;
  isPlaying: boolean;
  playbackSpeed: number;
  expression: ExpressionId;
  talking: boolean;
  rightHand: HandGestureId;
  leftHand: HandGestureId;
  backdrop: BackdropId;
  cameraPreset: CameraPresetId;
  wardrobe: WardrobeConfig;
  cow: CowConfig;
  bear: BearConfig;
  raccoon: RaccoonConfig;
  fish: FishConfig;
  tiger: TigerConfig;
  tigerCub: TigerCubConfig;
  goat: GoatConfig;
  hilsa: HilsaConfig;
  bdFish: BdFishCollectionConfig;
  dragonFarm: DragonFarmConfig;
  appleDateFarm: AppleDateFarmConfig;
  hydroponicRooftop: HydroponicRooftopConfig;
  machaGoatFarm: MachaGoatFarmConfig;
  rooftopPigeonFarm: RooftopPigeonFarmConfig;
}

export interface VideoExportSettings {
  aspect: VideoAspectId;
  fps: 30 | 60;
  durationSec: number;
  cameraMotion: 'static' | 'slow-orbit' | 'push-in';
}

export interface ExportProgressState {
  isExporting: boolean;
  phase: 'idle' | 'rendering' | 'muxing' | 'done' | 'error';
  progress: number;
  currentFrame: number;
  totalFrames: number;
  message: string;
  formatLabel: 'MP4' | 'WEBM';
}

export interface CharacterPresetDefinition {
  id: CharacterArchetypeId;
  label: string;
  rootScale: [number, number, number];
  headScale: number;
  defaultExpression: ExpressionId;
  wardrobe: WardrobeConfig;
}

export const DEFAULT_WARDROBE: WardrobeConfig = {
  characterId: 'classic',
  hairStyle: 'curly-crop',
  facialHair: 'none',
  hasEyelashes: false,
  outfitStyle: 'colorblock-hoodie',
  showShirt: true,
  showBelt: true,
  showPants: true,
  showShoes: true,
  topColor: '#1E6F6B',
  topAccentColor: '#F3EDE2',
  pantsColor: '#273142',
  beltColor: '#1A2130',
  shoeColor: '#D96B43',
  skinColor: '#F48971',
  hairColor: '#1D273B',
  eyewear: 'round',
  headwear: 'none',
  hasWatch: true,
  shadingMode: 'toon',
  showOutline: true,
};

export const CHARACTER_PRESETS: CharacterPresetDefinition[] = [
  {
    id: 'classic',
    label: 'Original',
    rootScale: [1.0, 1.0, 1.0],
    headScale: 1.0,
    defaultExpression: 'smile',
    wardrobe: { ...DEFAULT_WARDROBE },
  },
  {
    id: 'engineer',
    label: 'Engineer',
    rootScale: [1.01, 1.01, 1.01],
    headScale: 0.99,
    defaultExpression: 'smile',
    wardrobe: {
      ...DEFAULT_WARDROBE,
      characterId: 'engineer',
      hairStyle: 'neat-part',
      facialHair: 'none',
      hasEyelashes: false,
      outfitStyle: 'engineer-jacket',
      topColor: '#1D4ED8',
      topAccentColor: '#F8FAFC',
      pantsColor: '#334155',
      beltColor: '#1E293B',
      shoeColor: '#334155',
      skinColor: '#F19279',
      hairColor: '#2B211D',
      eyewear: 'square',
      headwear: 'hardhat-white',
      hasWatch: true,
    },
  },
  {
    id: 'construction',
    label: 'Worker',
    rootScale: [1.05, 1.0, 1.05],
    headScale: 1.0,
    defaultExpression: 'grin',
    wardrobe: {
      ...DEFAULT_WARDROBE,
      characterId: 'construction',
      hairStyle: 'short-buzz',
      facialHair: 'goatee',
      hasEyelashes: false,
      outfitStyle: 'construction-vest',
      topColor: '#F97316',
      topAccentColor: '#1E293B',
      pantsColor: '#3B4A3E',
      beltColor: '#4A3222',
      shoeColor: '#92400E',
      skinColor: '#EB886B',
      hairColor: '#231D1A',
      eyewear: 'none',
      headwear: 'hardhat-yellow',
      hasWatch: false,
    },
  },
  {
    id: 'woman',
    label: 'Woman',
    rootScale: [0.92, 0.96, 0.90],
    headScale: 0.98,
    defaultExpression: 'smile',
    wardrobe: {
      ...DEFAULT_WARDROBE,
      characterId: 'woman',
      hairStyle: 'long-wavy',
      facialHair: 'none',
      hasEyelashes: true,
      outfitStyle: 'woman-blazer',
      topColor: '#C85A3B',
      topAccentColor: '#FAF5F0',
      pantsColor: '#1E293B',
      beltColor: '#4A3222',
      shoeColor: '#E06D53',
      skinColor: '#F6967E',
      hairColor: '#3B231A',
      eyewear: 'none',
      headwear: 'none',
      hasWatch: true,
    },
  },
  {
    id: 'boy',
    label: 'Boy',
    rootScale: [0.76, 0.72, 0.76],
    headScale: 1.2,
    defaultExpression: 'grin',
    wardrobe: {
      ...DEFAULT_WARDROBE,
      characterId: 'boy',
      hairStyle: 'boy-fringe',
      facialHair: 'none',
      hasEyelashes: false,
      outfitStyle: 'varsity-jacket',
      topColor: '#2563EB',
      topAccentColor: '#F8FAFC',
      pantsColor: '#29487D',
      beltColor: '#1A2130',
      shoeColor: '#EF4444',
      skinColor: '#F79880',
      hairColor: '#3E2723',
      eyewear: 'none',
      headwear: 'none',
      hasWatch: false,
    },
  },
  {
    id: 'girl',
    label: 'Girl',
    rootScale: [0.74, 0.70, 0.74],
    headScale: 1.22,
    defaultExpression: 'smile',
    wardrobe: {
      ...DEFAULT_WARDROBE,
      characterId: 'girl',
      hairStyle: 'girl-pigtails',
      facialHair: 'none',
      hasEyelashes: true,
      outfitStyle: 'girl-overalls',
      topColor: '#EC4899',
      topAccentColor: '#29487D',
      pantsColor: '#29487D',
      beltColor: '#1E293B',
      shoeColor: '#F43F5E',
      skinColor: '#F89B84',
      hairColor: '#4A2C20',
      eyewear: 'none',
      headwear: 'none',
      hasWatch: false,
    },
  },
  {
    id: 'old-man',
    label: 'Old Man',
    rootScale: [0.97, 0.94, 0.98],
    headScale: 1.03,
    defaultExpression: 'smile',
    wardrobe: {
      ...DEFAULT_WARDROBE,
      characterId: 'old-man',
      hairStyle: 'elder-balding',
      facialHair: 'elder-beard',
      hasEyelashes: false,
      outfitStyle: 'elder-cardigan',
      topColor: '#64748B',
      topAccentColor: '#F3EDE2',
      pantsColor: '#7C6D5E',
      beltColor: '#4A3222',
      shoeColor: '#5C4033',
      skinColor: '#F0917B',
      hairColor: '#E2E8F0',
      eyewear: 'round',
      headwear: 'none',
      hasWatch: true,
    },
  },
  {
    id: 'npc',
    label: 'NPC',
    rootScale: [0.99, 0.99, 0.99],
    headScale: 1.0,
    defaultExpression: 'smile',
    wardrobe: {
      ...DEFAULT_WARDROBE,
      characterId: 'npc',
      hairStyle: 'npc-swept',
      facialHair: 'none',
      hasEyelashes: false,
      outfitStyle: 'overshirt-tee',
      topColor: '#D97706',
      topAccentColor: '#F8FAFC',
      pantsColor: '#334155',
      beltColor: '#1E293B',
      shoeColor: '#475569',
      skinColor: '#E88B72',
      hairColor: '#2D3748',
      eyewear: 'none',
      headwear: 'cap',
      hasWatch: false,
    },
  },
  {
    id: 'village-man',
    label: 'Village Man',
    rootScale: [0.99, 0.99, 0.99],
    headScale: 1.0,
    defaultExpression: 'smile',
    wardrobe: {
      ...DEFAULT_WARDROBE,
      characterId: 'village-man',
      hairStyle: 'neat-part',
      facialHair: 'mustache',
      hasEyelashes: false,
      outfitStyle: 'village-panjabi',
      showBelt: false,
      topColor: '#F5F0E3',
      topAccentColor: '#1E6F6B',
      pantsColor: '#1E4E6E',
      beltColor: '#1E4E6E',
      shoeColor: '#6B442A',
      skinColor: '#C68256',
      hairColor: '#1C222D',
      eyewear: 'none',
      headwear: 'none',
      hasWatch: false,
    },
  },
];

export const OUTFIT_PRESETS: Array<{
  id: string;
  label: string;
  patch: Partial<WardrobeConfig>;
}> = [
  {
    id: 'sage-hoodie',
    label: 'Sage Colorblock',
    patch: {
      outfitStyle: 'colorblock-hoodie',
      showShirt: true,
      showBelt: true,
      showPants: true,
      showShoes: true,
      topColor: '#1E6F6B',
      topAccentColor: '#F3EDE2',
      pantsColor: '#273142',
      beltColor: '#1A2130',
      shoeColor: '#D96B43',
    },
  },
  {
    id: 'cobalt-varsity',
    label: 'Cobalt Varsity',
    patch: {
      outfitStyle: 'varsity-jacket',
      showShirt: true,
      showBelt: true,
      showPants: true,
      showShoes: true,
      topColor: '#29487D',
      topAccentColor: '#F5F2EB',
      pantsColor: '#B89F80',
      beltColor: '#4A3222',
      shoeColor: '#29487D',
    },
  },
  {
    id: 'terracotta-overshirt',
    label: 'Terracotta Layer',
    patch: {
      outfitStyle: 'overshirt-tee',
      showShirt: true,
      showBelt: true,
      showPants: true,
      showShoes: true,
      topColor: '#C85A3B',
      topAccentColor: '#F8FAFC',
      pantsColor: '#3B4A3E',
      beltColor: '#3B281B',
      shoeColor: '#4B5563',
    },
  },
  {
    id: 'swim-base',
    label: 'Swim / Base Body',
    patch: {
      showShirt: false,
      showBelt: false,
      showPants: false,
      showShoes: false,
      eyewear: 'none',
      headwear: 'none',
    },
  },
];

export const VIDEO_DIMENSIONS: Record<
  VideoAspectId,
  { width: number; height: number; label: string; tag: string }
> = {
  '16:9': { width: 1920, height: 1080, label: '1920 × 1080', tag: '16:9 Full HD' },
  '9:16': { width: 1080, height: 1920, label: '1080 × 1920', tag: '9:16 Reels / Shorts' },
  '1:1': { width: 1080, height: 1080, label: '1080 × 1080', tag: '1:1 Square' },
  '720p': { width: 1280, height: 720, label: '1280 × 720', tag: '16:9 Fast Render' },
};

export const ANIMATION_OPTIONS: Array<{
  id: AnimationClipId;
  label: string;
  duration: number;
}> = [
  { id: 'idle', label: 'Idle Breathe', duration: 3.0 },
  { id: 'walk', label: 'Walk Cycle', duration: 1.0 },
  { id: 'run', label: 'Run Jog', duration: 0.65 },
  { id: 'squat', label: 'Deep Squat', duration: 2.2 },
  { id: 'climb', label: 'Climb Ladder', duration: 1.6 },
  { id: 'swim', label: 'Freestyle Swim', duration: 1.8 },
  { id: 'wave', label: 'Wave Greet', duration: 2.4 },
  { id: 'explain', label: 'Explain Talk', duration: 3.6 },
  { id: 'sit', label: 'Sit Pose', duration: 3.0 },
  { id: 'celebrate', label: 'Celebrate', duration: 1.6 },
  { id: 'turnaround', label: '360° Turn', duration: 4.0 },
];

export const EXPRESSION_OPTIONS: Array<{ id: ExpressionId; label: string }> = [
  { id: 'smile', label: 'Smile' },
  { id: 'grin', label: 'Big Grin' },
  { id: 'surprised', label: 'Surprised' },
  { id: 'sad', label: 'Worried' },
  { id: 'whistle', label: 'Whistle' },
  { id: 'masked', label: 'Masked' },
];

export const HAND_GESTURE_OPTIONS: Array<{ id: HandGestureId; label: string }> = [
  { id: 'relaxed', label: 'Relaxed' },
  { id: 'open', label: 'Open Wave' },
  { id: 'point', label: 'Point' },
  { id: 'thumbsUp', label: 'Thumbs Up' },
  { id: 'peace', label: 'Peace' },
  { id: 'ok', label: 'OK' },
];

export const ALL_WORLD_GROUPS_VISIBLE: Record<WorldGroupId, boolean> = {
  old_dhaka_alley: true,
  dhaka_brick_drain: true,
  village_backyard_cutaway: true,
  polluted_riverbank: true,
  underground_pumping_station: true,
  treatment_plant_inlet: true,
  treatment_plant_tanks: true,
  treatment_plant_outflow: true,
  biogas_digester_dome: true,
  generator_to_bedroom: true,
  bangladeshi_wheat_field: true,
  dining_table: true,
  hallway_to_bathroom: true,
};

export const WORLD_GROUP_OPTIONS: Array<{ id: WorldGroupId; label: string }> = [
  { id: 'old_dhaka_alley', label: 'old_dhaka_alley' },
  { id: 'dhaka_brick_drain', label: 'dhaka_brick_drain' },
  { id: 'village_backyard_cutaway', label: 'village_backyard_cutaway' },
  { id: 'polluted_riverbank', label: 'polluted_riverbank' },
  { id: 'underground_pumping_station', label: 'underground_pumping_station' },
  { id: 'treatment_plant_inlet', label: 'treatment_plant_inlet' },
  { id: 'treatment_plant_tanks', label: 'treatment_plant_tanks' },
  { id: 'treatment_plant_outflow', label: 'treatment_plant_outflow' },
  { id: 'biogas_digester_dome', label: 'biogas_digester_dome' },
  { id: 'generator_to_bedroom', label: 'generator_to_bedroom' },
  { id: 'bangladeshi_wheat_field', label: 'bangladeshi_wheat_field' },
  { id: 'dining_table', label: 'dining_table' },
  { id: 'hallway_to_bathroom', label: 'hallway_to_bathroom' },
];

export const WORLD_ANCHOR_OPTIONS: Array<{ id: WorldAnchorId; label: string }> = [
  { id: 'alley_center_to_rickshaw', label: 'Alley / Rickshaw' },
  { id: 'window_2nd_floor', label: '2nd Floor Window' },
  { id: 'drain_sidewalk', label: 'Drain Sidewalk' },
  { id: 'outhouse_front', label: 'Village Outhouse' },
  { id: 'river_ghat', label: 'River Ghat' },
  { id: 'pump_control_platform', label: 'Pump Control Panel' },
  { id: 'inlet_catwalk', label: 'Inlet Catwalk' },
  { id: 'bedroom_bed', label: 'Bedroom Bed' },
  { id: 'field_foreground', label: 'Wheat Field' },
  { id: 'dining_chair', label: 'Dining Table' },
  { id: 'dining_to_bathroom_door', label: 'Bathroom Door' },
];

export interface WorldShotPreset {
  id: WorldShotId;
  label: string;
  anchor: WorldAnchorId;
  recommendedCharacter: CharacterArchetypeId;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

export const WORLD_SHOT_PRESETS: WorldShotPreset[] = [
  {
    id: 'overview',
    label: 'Full World',
    anchor: 'alley_center_to_rickshaw',
    recommendedCharacter: 'classic',
    cameraPos: [4, 34, 60],
    cameraTarget: [2, 1.5, 1.5],
  },
  {
    id: 'old-dhaka',
    label: '1. Old Dhaka',
    anchor: 'alley_center_to_rickshaw',
    recommendedCharacter: 'npc',
    cameraPos: [-19, 4.8, 10.5],
    cameraTarget: [-19, 2.3, -3.5],
  },
  {
    id: 'village-outhouse',
    label: '2. Village',
    anchor: 'outhouse_front',
    recommendedCharacter: 'boy',
    cameraPos: [-36.5, 3.0, 11.2],
    cameraTarget: [-37.5, 0.8, -1.0],
  },
  {
    id: 'river-pump',
    label: '3. River & Pump',
    anchor: 'pump_control_platform',
    recommendedCharacter: 'engineer',
    cameraPos: [-2.2, 2.4, 18.0],
    cameraTarget: [-1.5, -1.0, 6.2],
  },
  {
    id: 'treatment-plant',
    label: '4. Treatment',
    anchor: 'inlet_catwalk',
    recommendedCharacter: 'construction',
    cameraPos: [17.5, 5.6, 20.5],
    cameraTarget: [17.5, 1.1, 6.2],
  },
  {
    id: 'biogas-bedroom',
    label: '5. Biogas & Room',
    anchor: 'bedroom_bed',
    recommendedCharacter: 'girl',
    cameraPos: [18.5, 3.8, 7.0],
    cameraTarget: [18.5, 1.0, -6.0],
  },
  {
    id: 'wheat-dining',
    label: '6. Wheat & Home',
    anchor: 'dining_chair',
    recommendedCharacter: 'woman',
    cameraPos: [34.5, 4.2, 8.2],
    cameraTarget: [34.5, 1.1, -5.8],
  },
];

export const DEFAULT_COW_CONFIG: CowConfig = {
  sex: 'cow',
  coat: 'holstein',
  calfCoat: 'holstein',
  showCalf: true,
  hasHorns: true,
  showPasture: true,
  shadingMode: 'toon',
  showOutline: true,
  animation: 'idle',
};

export const COW_COAT_OPTIONS: Array<{
  id: CowCoatId;
  label: string;
  baseHex: string;
  spotHex: string;
}> = [
  { id: 'holstein', label: 'Holstein', baseHex: '#F7F5F0', spotHex: '#1F2937' },
  { id: 'desi-brown', label: 'Desi Sahiwal', baseHex: '#C27446', spotHex: '#F1E2CE' },
  { id: 'brahman-white', label: 'White Brahman', baseHex: '#F2F3F0', spotHex: '#94A3B8' },
  { id: 'golden-jersey', label: 'Golden Jersey', baseHex: '#D8A262', spotHex: '#7A4A28' },
  { id: 'belted', label: 'Belted Cocoa', baseHex: '#4A332A', spotHex: '#F5F2EB' },
  { id: 'red-angus', label: 'Red Angus', baseHex: '#9D3F2A', spotHex: '#6E2618' },
  { id: 'black-angus', label: 'Black Angus', baseHex: '#252932', spotHex: '#11151D' },
  { id: 'hereford', label: 'Hereford', baseHex: '#9E4229', spotHex: '#F7F5F0' },
];

export const CATTLE_PRESETS: CattlePresetDefinition[] = [
  {
    id: 'holstein-cow',
    label: 'Holstein Cow',
    sex: 'cow',
    coat: 'holstein',
    calfCoat: 'holstein',
    showCalf: true,
    hasHorns: true,
  },
  {
    id: 'desi-cow',
    label: 'Desi Cow',
    sex: 'cow',
    coat: 'desi-brown',
    calfCoat: 'desi-brown',
    showCalf: true,
    hasHorns: true,
  },
  {
    id: 'brahman-bull',
    label: 'Brahman Bull',
    sex: 'bull',
    coat: 'brahman-white',
    calfCoat: 'brahman-white',
    showCalf: false,
    hasHorns: true,
  },
  {
    id: 'red-angus-bull',
    label: 'Red Angus Bull',
    sex: 'bull',
    coat: 'red-angus',
    calfCoat: 'red-angus',
    showCalf: false,
    hasHorns: false,
  },
  {
    id: 'black-angus-bull',
    label: 'Black Angus Bull',
    sex: 'bull',
    coat: 'black-angus',
    calfCoat: 'black-angus',
    showCalf: false,
    hasHorns: true,
  },
  {
    id: 'hereford-bull',
    label: 'Hereford Bull',
    sex: 'bull',
    coat: 'hereford',
    calfCoat: 'hereford',
    showCalf: false,
    hasHorns: true,
  },
  {
    id: 'jersey-cow',
    label: 'Jersey Cow',
    sex: 'cow',
    coat: 'golden-jersey',
    calfCoat: 'golden-jersey',
    showCalf: true,
    hasHorns: true,
  },
  {
    id: 'belted-cow',
    label: 'Belted Cow',
    sex: 'cow',
    coat: 'belted',
    calfCoat: 'belted',
    showCalf: true,
    hasHorns: true,
  },
];

export const COW_ANIMATION_OPTIONS: Array<{
  id: CowAnimationId;
  label: string;
  duration: number;
}> = [
  { id: 'idle', label: 'Idle Breathe', duration: 3.2 },
  { id: 'graze', label: 'Graze Grass', duration: 3.6 },
  { id: 'walk', label: 'Walk Gait', duration: 1.4 },
  { id: 'run', label: 'Playful Trot', duration: 0.85 },
  { id: 'moo', label: 'Head-Up Moo', duration: 2.8 },
  { id: 'nuzzle', label: 'Nuzzle Calf', duration: 3.4 },
  { id: 'turnaround', label: '360° Turn', duration: 4.5 },
];

export const DEFAULT_BEAR_JOINTS: BearJointOffsets = {
  bodyPitch: 0,
  bodyYaw: 0,
  spineFlex: 0,
  headPitch: 0,
  headYaw: 0,
  jawOpen: 0,
  leftArmPitch: 0,
  rightArmPitch: 0,
  leftLegPitch: 0,
  rightLegPitch: 0,
  leftPawBend: 0,
  rightPawBend: 0,
};

export const DEFAULT_BEAR_CONFIG: BearConfig = {
  fur: 'grizzly',
  animation: 'idle',
  climbTarget: 'tree',
  expression: 'calm',
  selectedObject: 'salmon',
  heldObject: null,
  ragdollEnabled: false,
  showMeadow: true,
  showOutline: false,
  soundEnabled: true,
  shadingMode: 'toon',
  joints: { ...DEFAULT_BEAR_JOINTS },
};

export const BEAR_CLIMB_TARGETS: Array<{
  id: BearClimbTarget;
  label: string;
}> = [
  { id: 'tree', label: 'Pine Tree' },
  { id: 'rock', label: 'Rock Cliff' },
  { id: 'wall', label: 'Timber Wall' },
];

export const BEAR_FUR_OPTIONS: Array<{
  id: BearFurId;
  label: string;
  bodyHex: string;
  accentHex: string;
}> = [
  { id: 'grizzly', label: 'Grizzly', bodyHex: '#7A5136', accentHex: '#B68960' },
  { id: 'kodiak', label: 'Kodiak', bodyHex: '#8C5832', accentHex: '#C89660' },
  { id: 'black-bear', label: 'Black Bear', bodyHex: '#2E323B', accentHex: '#9C7350' },
  { id: 'polar', label: 'Polar Bear', bodyHex: '#EDEBE4', accentHex: '#C9D2D9' },
  { id: 'spirit', label: 'Spirit Bear', bodyHex: '#EAE0CC', accentHex: '#C7AF8E' },
  { id: 'honey-brown', label: 'Cinnamon', bodyHex: '#9B5A32', accentHex: '#D39562' },
];

export const BEAR_ANIMATION_OPTIONS: Array<{
  id: BearAnimationId;
  label: string;
  group: 'posture' | 'eat' | 'behavior';
  duration: number;
}> = [
  { id: 'idle', label: 'Idle', group: 'posture', duration: 3.6 },
  { id: 'walk', label: 'Walk', group: 'posture', duration: 1.5 },
  { id: 'run', label: 'Run', group: 'posture', duration: 0.78 },
  { id: 'crawl', label: 'Crawl', group: 'posture', duration: 2.2 },
  { id: 'climb', label: 'Climb', group: 'behavior', duration: 5.4 },
  { id: 'stand', label: 'Rear Up', group: 'posture', duration: 3.2 },
  { id: 'sit', label: 'Sit', group: 'posture', duration: 3.4 },
  { id: 'lie-down', label: 'Lie Down', group: 'posture', duration: 4.0 },
  { id: 'eat', label: 'Eat Food', group: 'eat', duration: 3.4 },
  { id: 'jump', label: 'Jump', group: 'behavior', duration: 1.25 },
  { id: 'roll', label: 'Roll', group: 'behavior', duration: 2.4 },
  { id: 'fall', label: 'Fall', group: 'behavior', duration: 2.6 },
  { id: 'scratch', label: 'Scratch', group: 'behavior', duration: 2.2 },
  { id: 'stretch', label: 'Stretch', group: 'behavior', duration: 3.2 },
  { id: 'shake', label: 'Shake Fur', group: 'behavior', duration: 1.8 },
  { id: 'groom', label: 'Groom', group: 'behavior', duration: 2.8 },
  { id: 'sniff', label: 'Sniff', group: 'behavior', duration: 2.6 },
];

export const BEAR_EXPRESSION_OPTIONS: Array<{
  id: BearExpressionId;
  label: string;
}> = [
  { id: 'calm', label: 'Calm' },
  { id: 'curious', label: 'Curious' },
  { id: 'happy', label: 'Content' },
  { id: 'chomp', label: 'Chewing' },
  { id: 'alert', label: 'Alert' },
  { id: 'sleepy', label: 'Sleepy' },
  { id: 'grumpy', label: 'Defensive' },
];

export const BEAR_OBJECT_OPTIONS: Array<{
  id: BearObjectId;
  label: string;
  edible: boolean;
  swatch: string;
}> = [
  { id: 'salmon', label: 'Chinook Salmon', edible: true, swatch: '#4B828D' },
  { id: 'apple', label: 'Wild Apple', edible: true, swatch: '#B83A32' },
  { id: 'honey-jar', label: 'Honey Pot', edible: true, swatch: '#D69A28' },
  { id: 'ball', label: 'Field Ball', edible: false, swatch: '#7A5439' },
];

export const DEFAULT_RACCOON_JOINTS: RaccoonJointOffsets = {
  bodyPitch: 0,
  bodyYaw: 0,
  spineFlex: 0,
  headPitch: 0,
  headYaw: 0,
  jawOpen: 0,
  tailLift: 0,
  tailSway: 0,
  leftArmPitch: 0,
  rightArmPitch: 0,
  leftLegPitch: 0,
  rightLegPitch: 0,
};

export const DEFAULT_RACCOON_CONFIG: RaccoonConfig = {
  fur: 'classic',
  animation: 'idle',
  climbTarget: 'tree',
  expression: 'mischievous',
  selectedObject: 'donut',
  heldObject: null,
  ragdollEnabled: false,
  showClearing: true,
  showOutline: false,
  soundEnabled: true,
  shadingMode: 'toon',
  joints: { ...DEFAULT_RACCOON_JOINTS },
};

export const RACCOON_CLIMB_TARGETS: Array<{
  id: RaccoonClimbTarget;
  label: string;
}> = [
  { id: 'tree', label: 'Oak Tree' },
  { id: 'can', label: 'Trash Can' },
  { id: 'fence', label: 'Wood Fence' },
];

export const RACCOON_FUR_OPTIONS: Array<{
  id: RaccoonFurId;
  label: string;
  bodyHex: string;
  maskHex: string;
}> = [
  { id: 'classic', label: 'Classic Grey', bodyHex: '#8C919A', maskHex: '#2B3038' },
  { id: 'red-forest', label: 'Cinnamon', bodyHex: '#A8623E', maskHex: '#432518' },
  { id: 'blonde', label: 'Golden', bodyHex: '#CFB17E', maskHex: '#694F30' },
  { id: 'melanistic', label: 'Charcoal', bodyHex: '#3B4049', maskHex: '#181B21' },
  { id: 'silver-frost', label: 'Frost Silver', bodyHex: '#BCC4CE', maskHex: '#47505C' },
  { id: 'leucistic', label: 'Cream Ivory', bodyHex: '#EAE2D2', maskHex: '#8C7A68' },
];

export const RACCOON_ANIMATION_OPTIONS: Array<{
  id: RaccoonAnimationId;
  label: string;
  group: 'posture' | 'eat' | 'behavior';
  duration: number;
}> = [
  { id: 'idle', label: 'Idle', group: 'posture', duration: 3.2 },
  { id: 'walk', label: 'Waddle', group: 'posture', duration: 1.15 },
  { id: 'run', label: 'Scamper', group: 'posture', duration: 0.65 },
  { id: 'sneak', label: 'Bandit Sneak', group: 'posture', duration: 1.8 },
  { id: 'wash', label: 'Wash Food', group: 'eat', duration: 2.8 },
  { id: 'eat', label: 'Nibble', group: 'eat', duration: 2.9 },
  { id: 'climb', label: 'Climb', group: 'behavior', duration: 4.8 },
  { id: 'stand', label: 'Stand Up', group: 'posture', duration: 3.0 },
  { id: 'sit', label: 'Sit', group: 'posture', duration: 3.2 },
  { id: 'lie-down', label: 'Curl Up', group: 'posture', duration: 3.8 },
  { id: 'jump', label: 'Pounce', group: 'behavior', duration: 1.1 },
  { id: 'roll', label: 'Tumble', group: 'behavior', duration: 2.0 },
  { id: 'rummage', label: 'Rummage', group: 'behavior', duration: 2.1 },
  { id: 'groom', label: 'Groom Mask', group: 'behavior', duration: 2.6 },
  { id: 'sniff', label: 'Sniff', group: 'behavior', duration: 2.2 },
];

export const RACCOON_EXPRESSION_OPTIONS: Array<{
  id: RaccoonExpressionId;
  label: string;
}> = [
  { id: 'mischievous', label: 'Mischievous' },
  { id: 'curious', label: 'Curious' },
  { id: 'happy', label: 'Happy' },
  { id: 'chomp', label: 'Nibbling' },
  { id: 'alert', label: 'Alert' },
  { id: 'sleepy', label: 'Sleepy' },
  { id: 'sassy', label: 'Sassy' },
];

export const RACCOON_OBJECT_OPTIONS: Array<{
  id: RaccoonObjectId;
  label: string;
  edible: boolean;
  swatch: string;
}> = [
  { id: 'donut', label: 'Pink Donut', edible: true, swatch: '#F07DA4' },
  { id: 'apple', label: 'Crisp Apple', edible: true, swatch: '#C9413A' },
  { id: 'grapes', label: 'Grape Bunch', edible: true, swatch: '#7A4BA3' },
  { id: 'tin-can', label: 'Tin Can', edible: false, swatch: '#9AA7B4' },
];

export const DEFAULT_FISH_CONFIG: FishConfig = {
  viewMode: 'showcase',
  species: 'common-carp',
  size: 'medium',
  animation: 'swim',
  showPond: false,
  showLabels: true,
  showOutline: false,
  shadingMode: 'toon',
  swimSpeed: 1.0,
};

export const FISH_SPECIES_OPTIONS: Array<{
  id: FishSpeciesId;
  label: string;
  scientific: string;
  bodyHex: string;
  accentHex: string;
  summary: string;
}> = [
  {
    id: 'grass-carp',
    label: 'Grass Carp',
    scientific: 'Ctenopharyngodon idella',
    bodyHex: '#6E824A',
    accentHex: '#E9EDE2',
    summary: 'Elongated torpedo body, large scales, olive back',
  },
  {
    id: 'silver-carp',
    label: 'Silver Carp',
    scientific: 'Hypophthalmichthys molitrix',
    bodyHex: '#C7D6E4',
    accentHex: '#6D859B',
    summary: 'Deep silver body, belly keel, low-set eyes',
  },
  {
    id: 'bighead-carp',
    label: 'Bighead Carp',
    scientific: 'Hypophthalmichthys nobilis',
    bodyHex: '#8E969E',
    accentHex: '#434A52',
    summary: 'Oversized head, dark blotches, long pectorals',
  },
  {
    id: 'common-carp',
    label: 'Common Carp',
    scientific: 'Cyprinus carpio',
    bodyHex: '#CE9B3E',
    accentHex: '#DE6536',
    summary: 'Golden-bronze body, long dorsal fin, barbels',
  },
];

export const FISH_SIZE_OPTIONS: Array<{
  id: FishSizeId;
  label: string;
  scaleLabel: string;
}> = [
  { id: 'small', label: 'Small', scaleLabel: 'Juvenile' },
  { id: 'medium', label: 'Medium', scaleLabel: 'Sub-adult' },
  { id: 'large', label: 'Large', scaleLabel: 'Adult' },
];

export const FISH_VIEW_OPTIONS: Array<{
  id: FishViewMode;
  label: string;
}> = [
  { id: 'showcase', label: 'All 4 × 3' },
  { id: 'trio', label: 'By Species' },
  { id: 'school', label: 'School' },
  { id: 'single', label: 'Inspect' },
];

export const FISH_SIZE_SPECS: Record<FishSpeciesId, Record<FishSizeId, FishSizeSpec>> = {
  'grass-carp': {
    small: { lengthCm: 28, lengthRangeCm: '25–32 cm', bodyDepthCm: 6.2, weightKg: 0.35, modelUnits: 1.19, stage: 'Juvenile' },
    medium: { lengthCm: 58, lengthRangeCm: '50–68 cm', bodyDepthCm: 13.5, weightKg: 2.8, modelUnits: 1.92, stage: 'Sub-adult' },
    large: { lengthCm: 98, lengthRangeCm: '85–115 cm', bodyDepthCm: 24.5, weightKg: 14.5, modelUnits: 2.61, stage: 'Adult' },
  },
  'silver-carp': {
    small: { lengthCm: 24, lengthRangeCm: '20–28 cm', bodyDepthCm: 7.8, weightKg: 0.28, modelUnits: 1.09, stage: 'Juvenile' },
    medium: { lengthCm: 52, lengthRangeCm: '45–60 cm', bodyDepthCm: 18.6, weightKg: 2.4, modelUnits: 1.76, stage: 'Sub-adult' },
    large: { lengthCm: 86, lengthRangeCm: '75–100 cm', bodyDepthCm: 33.5, weightKg: 11.2, modelUnits: 2.39, stage: 'Adult' },
  },
  'bighead-carp': {
    small: { lengthCm: 26, lengthRangeCm: '22–30 cm', bodyDepthCm: 8.4, weightKg: 0.38, modelUnits: 1.13, stage: 'Juvenile' },
    medium: { lengthCm: 56, lengthRangeCm: '48–65 cm', bodyDepthCm: 19.5, weightKg: 3.6, modelUnits: 1.82, stage: 'Sub-adult' },
    large: { lengthCm: 94, lengthRangeCm: '82–112 cm', bodyDepthCm: 35.2, weightKg: 18.0, modelUnits: 2.48, stage: 'Adult' },
  },
  'common-carp': {
    small: { lengthCm: 22, lengthRangeCm: '18–26 cm', bodyDepthCm: 7.0, weightKg: 0.32, modelUnits: 1.03, stage: 'Juvenile' },
    medium: { lengthCm: 46, lengthRangeCm: '40–54 cm', bodyDepthCm: 16.2, weightKg: 2.2, modelUnits: 1.66, stage: 'Sub-adult' },
    large: { lengthCm: 78, lengthRangeCm: '68–92 cm', bodyDepthCm: 29.8, weightKg: 9.8, modelUnits: 2.26, stage: 'Adult' },
  },
};

export const FISH_ANIMATION_OPTIONS: Array<{
  id: FishAnimationId;
  label: string;
  duration: number;
}> = [
  { id: 'swim', label: 'Steady Swim', duration: 2.0 },
  { id: 'glide', label: 'Calm Glide', duration: 3.4 },
  { id: 'dart', label: 'Fast Dart', duration: 1.1 },
  { id: 'turn', label: 'Bank Turn', duration: 2.8 },
  { id: 'feed', label: 'Surface Feed', duration: 2.6 },
  { id: 'leap', label: 'Leap & Dive', duration: 3.2 },
  { id: 'idle', label: 'Hover Hold', duration: 3.2 },
];

export const DEFAULT_TIGER_CONFIG: TigerConfig = {
  fur: 'bengal',
  animation: 'idle',
  showJungle: true,
  showOutline: false,
  shadingMode: 'toon',
  speed: 1.0,
};

export const TIGER_FUR_OPTIONS: Array<{
  id: TigerFurId;
  label: string;
  coatHex: string;
  stripeHex: string;
}> = [
  { id: 'bengal', label: 'Bengal', coatHex: '#E57A25', stripeHex: '#1F1A17' },
  { id: 'siberian', label: 'Siberian', coatHex: '#DDA059', stripeHex: '#2E2219' },
  { id: 'white', label: 'White Tiger', coatHex: '#F1EDE6', stripeHex: '#35312F' },
  { id: 'golden', label: 'Golden Tabby', coatHex: '#EBB060', stripeHex: '#8E4A1E' },
  { id: 'sumatran', label: 'Sumatran', coatHex: '#CF5E1A', stripeHex: '#191412' },
  { id: 'malayan', label: 'Malayan', coatHex: '#D97222', stripeHex: '#1E1815' },
];

export const TIGER_ANIMATION_OPTIONS: Array<{
  id: TigerAnimationId;
  label: string;
  duration: number;
}> = [
  { id: 'idle', label: 'Idle Breathe', duration: 3.4 },
  { id: 'prowl', label: 'Stealth Prowl', duration: 2.0 },
  { id: 'walk', label: 'Walk Stride', duration: 1.4 },
  { id: 'run', label: 'Gallop Run', duration: 0.72 },
  { id: 'pounce', label: 'Pounce Leap', duration: 2.4 },
  { id: 'roar', label: 'Roar', duration: 2.6 },
  { id: 'sit', label: 'Sit Regal', duration: 3.2 },
  { id: 'lie-down', label: 'Lounge', duration: 4.0 },
  { id: 'stretch', label: 'Bow Stretch', duration: 3.4 },
  { id: 'yawn', label: 'Yawn', duration: 3.2 },
];

export const DEFAULT_TIGER_CUB_CONFIG: TigerCubConfig = {
  fur: 'bengal',
  animation: 'idle',
  showMeadow: true,
  showOutline: false,
  shadingMode: 'toon',
  speed: 1.0,
};

export const TIGER_CUB_ANIMATION_OPTIONS: Array<{
  id: TigerCubAnimationId;
  label: string;
  duration: number;
}> = [
  { id: 'idle', label: 'Idle Breathe', duration: 3.2 },
  { id: 'waddle', label: 'Cub Walk', duration: 1.3 },
  { id: 'bound', label: 'Playful Bound', duration: 0.9 },
  { id: 'play-pounce', label: 'Stalk Pounce', duration: 2.8 },
  { id: 'sit', label: 'Sit Alert', duration: 3.0 },
  { id: 'roll', label: 'Belly Roll', duration: 2.8 },
  { id: 'nap', label: 'Rest Nap', duration: 4.0 },
  { id: 'curious', label: 'Head Tilt', duration: 2.6 },
];

export const DEFAULT_GOAT_CONFIG: GoatConfig = {
  coat: 'saanen',
  animation: 'idle',
  showKids: true,
  hasHorns: true,
  showPasture: true,
  showOutline: false,
  shadingMode: 'toon',
  speed: 1.0,
};

export const GOAT_COAT_OPTIONS: Array<{
  id: GoatCoatId;
  label: string;
  coatHex: string;
  accentHex: string;
}> = [
  { id: 'saanen', label: 'Saanen White', coatHex: '#F3EEE4', accentHex: '#DDD4C4' },
  { id: 'black-bengal', label: 'Black Bengal', coatHex: '#282524', accentHex: '#6E5038' },
  { id: 'alpine', label: 'Alpine Brown', coatHex: '#B8895A', accentHex: '#2A231E' },
  { id: 'boer', label: 'Boer Red-Head', coatHex: '#F2ECE1', accentHex: '#8B4527' },
  { id: 'nubian', label: 'Nubian Spotted', coatHex: '#E7D8C2', accentHex: '#6E3E26' },
  { id: 'toggenburg', label: 'Toggenburg', coatHex: '#7D5C43', accentHex: '#F0EAE0' },
];

export const GOAT_ANIMATION_OPTIONS: Array<{
  id: GoatAnimationId;
  label: string;
  duration: number;
}> = [
  { id: 'idle', label: 'Idle Chew', duration: 3.4 },
  { id: 'walk', label: 'Walk & Trot', duration: 1.4 },
  { id: 'graze', label: 'Graze Grass', duration: 3.0 },
  { id: 'nurse', label: 'Nurse Kid', duration: 3.2 },
  { id: 'hop', label: 'Kids Hop', duration: 2.0 },
  { id: 'rest', label: 'Rest Together', duration: 4.0 },
  { id: 'alert', label: 'Alert Watch', duration: 2.8 },
];

export type HilsaVariantId = 'ilish-classic' | 'padma-silver' | 'estuary-blue';

export type HilsaSizeId = 'juvenile' | 'medium' | 'large';

export type HilsaWaterModeId = 'ocean-to-river' | 'ocean' | 'freshwater';

export type HilsaAnimationId =
  | 'swim'
  | 'migrate'
  | 'breathe'
  | 'osmotic-shock'
  | 'dart'
  | 'inspect'
  | 'neutral';

export type HilsaShadingMode = 'realistic-pbr' | 'flat-vector';

export interface HilsaConfig {
  variant: HilsaVariantId;
  size: HilsaSizeId;
  animation: HilsaAnimationId;
  speed: number;
  gillFlare: number;
  showParticles: boolean;
  showUnderwater: boolean;
  showSchool: boolean;
  crossSection: boolean;
  waterMode: HilsaWaterModeId;
  showEdges: boolean;
  shadingMode: HilsaShadingMode;
}

export const DEFAULT_HILSA_CONFIG: HilsaConfig = {
  variant: 'ilish-classic',
  size: 'medium',
  animation: 'swim',
  speed: 1.0,
  gillFlare: 0.0,
  showParticles: true,
  showUnderwater: true,
  showSchool: false,
  crossSection: false,
  waterMode: 'ocean-to-river',
  showEdges: false,
  shadingMode: 'realistic-pbr',
};

export const HILSA_SIZE_OPTIONS: Array<{
  id: HilsaSizeId;
  label: string;
  scaleLabel: string;
}> = [
  { id: 'juvenile', label: 'Juvenile (Jatka)', scaleLabel: '0.6×' },
  { id: 'medium', label: 'Medium Adult', scaleLabel: '1.0×' },
  { id: 'large', label: 'Large Padma', scaleLabel: '1.3×' },
];

export const HILSA_WATER_MODE_OPTIONS: Array<{
  id: HilsaWaterModeId;
  label: string;
  hint: string;
}> = [
  { id: 'ocean-to-river', label: 'Ocean → River', hint: 'Auto Transition' },
  { id: 'ocean', label: 'Ocean Salt', hint: 'Excreting Na⁺/Cl⁻' },
  { id: 'freshwater', label: 'River Fresh', hint: 'Retaining Salts' },
];

export const HILSA_VARIANT_OPTIONS: Array<{
  id: HilsaVariantId;
  label: string;
  dorsalHex: string;
  tealHex: string;
  bellyHex: string;
  gillHex: string;
}> = [
  {
    id: 'ilish-classic',
    label: 'Classic Ilish',
    dorsalHex: '#1F4F6B',
    tealHex: '#3B7F86',
    bellyHex: '#E5EBF0',
    gillHex: '#D8B7A6',
  },
  {
    id: 'padma-silver',
    label: 'Padma Silver',
    dorsalHex: '#1D4E7A',
    tealHex: '#2C8C8C',
    bellyHex: '#F4F7FA',
    gillHex: '#E2C4BA',
  },
  {
    id: 'estuary-blue',
    label: 'Estuary Deep',
    dorsalHex: '#163554',
    tealHex: '#1F6A73',
    bellyHex: '#D4DFE8',
    gillHex: '#C99C92',
  },
];

export const HILSA_ANIMATION_OPTIONS: Array<{
  id: HilsaAnimationId;
  label: string;
  duration: number;
}> = [
  { id: 'swim', label: 'Carangiform Cruise', duration: 2.0 },
  { id: 'migrate', label: 'High-Speed Run', duration: 1.4 },
  { id: 'breathe', label: 'Gill Respiration', duration: 2.6 },
  { id: 'osmotic-shock', label: 'Osmotic Shift', duration: 2.8 },
  { id: 'dart', label: 'Burst Dart', duration: 1.8 },
  { id: 'inspect', label: 'Glide & Inspect', duration: 4.2 },
  { id: 'neutral', label: 'Slow Buoyancy', duration: 3.4 },
];

export type BdFishSpeciesId = 'rui' | 'katla' | 'chital' | 'puti' | 'tengra' | 'taki';

export type BdFishViewMode = 'lineup' | 'single' | 'school';

export type BdFishShadingMode = 'cel-matte' | 'soft-pbr';

export type BdFishAnimationId =
  | 'natural'
  | 'cruise'
  | 'burst'
  | 'hover'
  | 'reverse'
  | 'neutral';

export interface BdFishCollectionConfig {
  selectedSpecies: BdFishSpeciesId;
  viewMode: BdFishViewMode;
  animation: BdFishAnimationId;
  shadingMode: BdFishShadingMode;
  showWaterTint: boolean;
  showParticles: boolean;
  showScaleGrid: boolean;
  gillIntensity: number;
}

export const DEFAULT_BD_FISH_CONFIG: BdFishCollectionConfig = {
  selectedSpecies: 'rui',
  viewMode: 'lineup',
  animation: 'natural',
  shadingMode: 'cel-matte',
  showWaterTint: true,
  showParticles: true,
  showScaleGrid: true,
  gillIntensity: 0.75,
};

export interface BdFishSpeciesMeta {
  id: BdFishSpeciesId;
  label: string;
  scientific: string;
  relativeScale: number;
  lengthLabel: string;
  dorsalHex: string;
  flankHex: string;
  bellyHex: string;
  finHex: string;
  motionNote: string;
}

export const BD_FISH_SPECIES_OPTIONS: BdFishSpeciesMeta[] = [
  {
    id: 'rui',
    label: 'Rui',
    scientific: 'Labeo rohita',
    relativeScale: 1.0,
    lengthLabel: '1.0× (~1.80u)',
    dorsalHex: '#596852',
    flankHex: '#C5B89B',
    bellyHex: '#ECE6DA',
    finHex: '#D86C4A',
    motionNote: 'Carangiform tail cruise',
  },
  {
    id: 'katla',
    label: 'Katla',
    scientific: 'Catla catla',
    relativeScale: 1.05,
    lengthLabel: '1.05× (~1.88u)',
    dorsalHex: '#434B49',
    flankHex: '#B6C0C3',
    bellyHex: '#EFF3F5',
    finHex: '#555E63',
    motionNote: 'Wide slow tail sweeps',
  },
  {
    id: 'chital',
    label: 'Chital',
    scientific: 'Chitala chitala',
    relativeScale: 1.22,
    lengthLabel: '1.22× (~2.20u)',
    dorsalHex: '#6E7A85',
    flankHex: '#C9D2D9',
    bellyHex: '#E9EEF2',
    finHex: '#8E9BA6',
    motionNote: 'Ribbon anal-fin undulation',
  },
  {
    id: 'puti',
    label: 'Puti',
    scientific: 'Puntius',
    relativeScale: 0.21,
    lengthLabel: '0.21× (~0.38u · 1/5)',
    dorsalHex: '#A69D6E',
    flankHex: '#E8E0C0',
    bellyHex: '#F9F5E8',
    finHex: '#E6C27A',
    motionNote: 'Quick schooling tail flicks',
  },
  {
    id: 'tengra',
    label: 'Tengra',
    scientific: 'Mystus',
    relativeScale: 0.40,
    lengthLabel: '0.40× (~0.72u)',
    dorsalHex: '#5A4A2F',
    flankHex: '#D1AA58',
    bellyHex: '#EFE2B8',
    finHex: '#8E7344',
    motionNote: 'Agile dart + 8 barbels',
  },
  {
    id: 'taki',
    label: 'Taki',
    scientific: 'Channa punctata',
    relativeScale: 0.48,
    lengthLabel: '0.48× (~0.86u)',
    dorsalHex: '#3B4A34',
    flankHex: '#7A7C52',
    bellyHex: '#C9C4A0',
    finHex: '#4E5840',
    motionNote: 'Pectoral hover & bursts',
  },
];

export const BD_FISH_VIEW_OPTIONS: Array<{
  id: BdFishViewMode;
  label: string;
}> = [
  { id: 'lineup', label: 'All 6 Lineup' },
  { id: 'single', label: 'Single Inspect' },
  { id: 'school', label: 'River School' },
];

export const BD_FISH_ANIMATION_OPTIONS: Array<{
  id: BdFishAnimationId;
  label: string;
}> = [
  { id: 'natural', label: 'Species Natural' },
  { id: 'cruise', label: 'Carangiform Cruise' },
  { id: 'burst', label: 'Burst Sprint' },
  { id: 'hover', label: 'Fin Hover & Gill' },
  { id: 'reverse', label: 'Reverse Glide' },
  { id: 'neutral', label: 'Neutral Pose' },
];

export type DragonFarmMoodId = 'twilight' | 'blue-hour' | 'golden-dusk';

export type DragonFarmViewId = 'isometric' | 'farmer' | 'row' | 'overhead';

export type DragonFarmShadingMode = 'flat-cel' | 'soft-matte';

export interface DragonFarmConfig {
  mood: DragonFarmMoodId;
  view: DragonFarmViewId;
  shadingMode: DragonFarmShadingMode;
  showLights: boolean;
  showFireflies: boolean;
  showBasket: boolean;
  lightIntensity: number;
  breezeStrength: number;
}

export const DEFAULT_DRAGON_FARM_CONFIG: DragonFarmConfig = {
  mood: 'twilight',
  view: 'isometric',
  shadingMode: 'flat-cel',
  showLights: true,
  showFireflies: true,
  showBasket: true,
  lightIntensity: 1.0,
  breezeStrength: 0.75,
};

export const DRAGON_FARM_MOOD_OPTIONS: Array<{
  id: DragonFarmMoodId;
  label: string;
  zenithHex: string;
  midHex: string;
  horizonHex: string;
  fogHex: string;
  keyHex: string;
  keyIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
}> = [
  {
    id: 'twilight',
    label: 'Twilight Glow',
    zenithHex: '#1F244A',
    midHex: '#593F73',
    horizonHex: '#E88F68',
    fogHex: '#7A5476',
    keyHex: '#FFC28A',
    keyIntensity: 1.35,
    hemiSkyHex: '#8E84C9',
    hemiGroundHex: '#5A3F32',
    hemiIntensity: 1.05,
  },
  {
    id: 'blue-hour',
    label: 'Blue Hour',
    zenithHex: '#111C38',
    midHex: '#2C4270',
    horizonHex: '#6F86A8',
    fogHex: '#354A73',
    keyHex: '#A6C4F0',
    keyIntensity: 0.90,
    hemiSkyHex: '#5B7BB8',
    hemiGroundHex: '#332C32',
    hemiIntensity: 0.85,
  },
  {
    id: 'golden-dusk',
    label: 'Golden Dusk',
    zenithHex: '#2F3260',
    midHex: '#8A5268',
    horizonHex: '#F7B86A',
    fogHex: '#C27A69',
    keyHex: '#FFD28C',
    keyIntensity: 1.75,
    hemiSkyHex: '#B89AC9',
    hemiGroundHex: '#6B4830',
    hemiIntensity: 1.15,
  },
];

export const DRAGON_FARM_VIEW_OPTIONS: Array<{
  id: DragonFarmViewId;
  label: string;
}> = [
  { id: 'isometric', label: 'Isometric 16:9' },
  { id: 'farmer', label: 'Farmer & Crop' },
  { id: 'row', label: 'LED Row Glide' },
  { id: 'overhead', label: 'Farm Overview' },
];

// ============================================================================
// Mymensingh & Gazipur Apple & Saudi Date Palm Farm Turnaround Story
// ============================================================================
export type AppleDateFocusId = 'fruits' | 'trees' | 'farm';

export type AppleDateEnvId = 'kashmir' | 'desert' | 'mymensingh';

export type AppleDateWeatherId = 'sunny' | 'heatwave' | 'monsoon' | 'golden-hour';

export interface AppleDateFarmConfig {
  focus: AppleDateFocusId;
  environment: AppleDateEnvId;
  weather: AppleDateWeatherId;
  wiltedSaplings: boolean;
  showClouds: boolean;
  showFarmer: boolean;
  breezeStrength: number;
}

export const DEFAULT_APPLE_DATE_CONFIG: AppleDateFarmConfig = {
  focus: 'farm',
  environment: 'mymensingh',
  weather: 'sunny',
  wiltedSaplings: false,
  showClouds: true,
  showFarmer: true,
  breezeStrength: 0.75,
};

export const APPLE_DATE_FOCUS_OPTIONS: Array<{
  id: AppleDateFocusId;
  label: string;
  shortLabel: string;
}> = [
  { id: 'fruits', label: 'Close-Up Fruits', shortLabel: 'Fruits' },
  { id: 'trees', label: 'Hero Trees', shortLabel: 'Trees' },
  { id: 'farm', label: 'Full Bangladeshi Farm', shortLabel: 'Full Farm' },
];

export const APPLE_DATE_ENV_OPTIONS: Array<{
  id: AppleDateEnvId;
  label: string;
  shortLabel: string;
  tag: string;
}> = [
  { id: 'kashmir', label: 'Kashmir Snowy Mountains', shortLabel: 'Kashmir', tag: 'Hook Contrast' },
  { id: 'desert', label: 'Arabian Desert Dunes', shortLabel: 'Arabian Desert', tag: 'Hook Contrast' },
  { id: 'mymensingh', label: 'Mymensingh / Gazipur Orchard', shortLabel: 'Mymensingh', tag: 'Main Story' },
];

export const APPLE_DATE_WEATHER_OPTIONS: Array<{
  id: AppleDateWeatherId;
  label: string;
  shortLabel: string;
  skyTopHex: string;
  skyMidHex: string;
  skyHorizonHex: string;
  fogHex: string;
  keyHex: string;
  keyIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  rimHex: string;
  rimIntensity: number;
  swatchHex: string;
}> = [
  {
    id: 'sunny',
    label: 'Bright Sunny Daylight',
    shortLabel: 'Sunny',
    skyTopHex: '#2F9CE2',
    skyMidHex: '#56B4E9',
    skyHorizonHex: '#D8F1FF',
    fogHex: '#CBEBFA',
    keyHex: '#FFF3B0',
    keyIntensity: 2.4,
    hemiSkyHex: '#8FD3FF',
    hemiGroundHex: '#8CC45B',
    hemiIntensity: 1.15,
    rimHex: '#FFF8D4',
    rimIntensity: 0.45,
    swatchHex: '#56B4E9',
  },
  {
    id: 'heatwave',
    label: 'Humid Scorching Heatwave',
    shortLabel: 'Heatwave',
    skyTopHex: '#5DA6D6',
    skyMidHex: '#F3C77C',
    skyHorizonHex: '#FFE9B8',
    fogHex: '#F7DAA0',
    keyHex: '#FFE08A',
    keyIntensity: 2.85,
    hemiSkyHex: '#FFE5B4',
    hemiGroundHex: '#B68A4C',
    hemiIntensity: 1.25,
    rimHex: '#FFB703',
    rimIntensity: 0.65,
    swatchHex: '#FFB703',
  },
  {
    id: 'monsoon',
    label: 'Bright Monsoon Rain',
    shortLabel: 'Monsoon',
    skyTopHex: '#356684',
    skyMidHex: '#457B9D',
    skyHorizonHex: '#8FB6C9',
    fogHex: '#7EA8BD',
    keyHex: '#E5F2F8',
    keyIntensity: 1.65,
    hemiSkyHex: '#9AC2D6',
    hemiGroundHex: '#5D7A56',
    hemiIntensity: 1.32,
    rimHex: '#CBE7F4',
    rimIntensity: 0.55,
    swatchHex: '#457B9D',
  },
  {
    id: 'golden-hour',
    label: 'Golden Hour Harvest Sunset',
    shortLabel: 'Golden Hour',
    skyTopHex: '#D97B48',
    skyMidHex: '#F4A261',
    skyHorizonHex: '#FFF9D7',
    fogHex: '#F9CF98',
    keyHex: '#FFCD73',
    keyIntensity: 2.55,
    hemiSkyHex: '#FFD59E',
    hemiGroundHex: '#8E6743',
    hemiIntensity: 1.12,
    rimHex: '#FFB703',
    rimIntensity: 1.35,
    swatchHex: '#F4A261',
  },
];// ============================================================================
// Hydroponic Strawberry Rooftop Farm (Bangladesh) — 9:16 Explainer Scene
// ============================================================================
export type HydroShotId =
  | 'overview'
  | 'shot-1'
  | 'shot-2'
  | 'shot-3'
  | 'shot-4'
  | 'shot-5'
  | 'shot-6';

export type HydroShirtId = 'teal' | 'marigold';

export type HydroPropId = 'brush' | 'basket' | 'tds-meter';

export interface HydroponicRooftopConfig {
  shot: HydroShotId;
  autoPlayShots: boolean;
  xrayCutaway: boolean;
  showWaterFlow: boolean;
  showOrganicShield: boolean;
  showShadeNet: boolean;
  showEntrepreneur: boolean;
  shirtColor: HydroShirtId;
  activeProp: HydroPropId;
  showSafeZone: boolean;
  flowSpeed: number;
}

export const DEFAULT_HYDRO_CONFIG: HydroponicRooftopConfig = {
  shot: 'overview',
  autoPlayShots: false,
  xrayCutaway: false,
  showWaterFlow: true,
  showOrganicShield: false,
  showShadeNet: true,
  showEntrepreneur: true,
  shirtColor: 'teal',
  activeProp: 'brush',
  showSafeZone: false,
  flowSpeed: 1.0,
};

export const HYDRO_SHOT_OPTIONS: Array<{
  id: HydroShotId;
  shortLabel: string;
  label: string;
  durationSec: number;
  hint: string;
}> = [
  { id: 'overview', shortLabel: 'Hero Farm', label: 'Wide Rooftop Overview', durationSec: 4.0, hint: 'Full 3-Zone Setup' },
  { id: 'shot-1', shortLabel: '1. Hook', label: 'Shot 1 · Strawberry Hook & Pullback', durationSec: 4.5, hint: 'Loop Anchor' },
  { id: 'shot-2', shortLabel: '2. X-Ray Pipe', label: 'Shot 2 · Cut-Away Roots & Nutrients', durationSec: 4.5, hint: '16-Nutrient Flow' },
  { id: 'shot-3', shortLabel: '3. 90% Loop', label: 'Shot 3 · Tank, Pump & Water Recycling', durationSec: 4.5, hint: 'TDS + Pump' },
  { id: 'shot-4', shortLabel: '4. No Spray', label: 'Shot 4 · 100% Pesticide-Free Shield', durationSec: 4.2, hint: 'Bug Deflection' },
  { id: 'shot-5', shortLabel: '5. Pollinate', label: 'Shot 5 · Hand Pollination & Vertical Tilt', durationSec: 5.0, hint: 'Flower → Berry' },
  { id: 'shot-6', shortLabel: '6. Loop Out', label: 'Shot 6 · Seamless Outro Return', durationSec: 4.0, hint: 'Matches Shot 1' },
];

export const HYDRO_SHIRT_OPTIONS: Array<{
  id: HydroShirtId;
  label: string;
  hex: string;
}> = [
  { id: 'teal', label: 'Teal Casual', hex: '#1B7F80' },
  { id: 'marigold', label: 'Marigold Orange', hex: '#E88322' },
];

export const HYDRO_PROP_OPTIONS: Array<{
  id: HydroPropId;
  label: string;
}> = [
  { id: 'brush', label: 'Pollination Brush' },
  { id: 'basket', label: 'Harvest Basket' },
  { id: 'tds-meter', label: 'TDS Meter' },
];

// ============================================================================
// Modern Goat Farm in Bangladesh (Macha System) — 9:16 Explainer Scene
// ============================================================================
export type MachaShotId =
  | 'overview'
  | 'shot-1'
  | 'shot-2'
  | 'shot-3'
  | 'shot-4'
  | 'shot-5'
  | 'shot-6'
  | 'shot-7'
  | 'shot-8';

export type MachaWeatherId = 'sunny' | 'monsoon';

export type MachaShirtId = 'teal' | 'orange';

export type MachaBottomId = 'trousers' | 'lungi';

export type MachaPropId = 'grass-bundle' | 'vaccine';

export interface MachaGoatFarmConfig {
  shot: MachaShotId;
  autoPlayShots: boolean;
  weather: MachaWeatherId;
  showRoof: boolean;
  showFarmer: boolean;
  farmerShirt: MachaShirtId;
  farmerBottom: MachaBottomId;
  farmerProp: MachaPropId;
  showSafeZone: boolean;
  herdScale: number;
}

export const DEFAULT_MACHA_GOAT_CONFIG: MachaGoatFarmConfig = {
  shot: 'overview',
  autoPlayShots: false,
  weather: 'sunny',
  showRoof: true,
  showFarmer: true,
  farmerShirt: 'teal',
  farmerBottom: 'trousers',
  farmerProp: 'grass-bundle',
  showSafeZone: false,
  herdScale: 1.0,
};

export const MACHA_SHOT_OPTIONS: Array<{
  id: MachaShotId;
  shortLabel: string;
  label: string;
  durationSec: number;
  hint: string;
}> = [
  { id: 'overview', shortLabel: 'Hero Farm', label: 'Full Macha Goat Farm', durationSec: 4.0, hint: 'All 3 Zones' },
  { id: 'shot-1', shortLabel: '1. Hook (0:00)', label: 'Shot 1 · The Hook & Perfect Loop Anchor', durationSec: 4.0, hint: '0:00–0:04 · Zoom Out' },
  { id: 'shot-2', shortLabel: '2. Rain Mud', label: 'Shot 2 · The Ground-Level Rain Problem', durationSec: 5.0, hint: '0:04–0:09 · Lateral Pan' },
  { id: 'shot-3', shortLabel: '3. Macha Reveal', label: 'Shot 3 · The Elevated "Macha" Reveal', durationSec: 5.0, hint: '0:09–0:14 · Tilt Up' },
  { id: 'shot-4', shortLabel: '4. Under-Floor', label: 'Shot 4 · Under-Floor Hygiene Cut-Away', durationSec: 4.0, hint: '0:14–0:18 · Z Dolly' },
  { id: 'shot-5', shortLabel: '5. Nursery Pen', label: 'Shot 5 · Mother & Baby Goats Nursery Pen', durationSec: 5.0, hint: '0:18–0:23 · 18° Arc' },
  { id: 'shot-6', shortLabel: '6. Napier Cut', label: 'Shot 6 · Napier Grass Harvest & Chaff Cutter', durationSec: 5.0, hint: '0:23–0:28 · Whip-Pan' },
  { id: 'shot-7', shortLabel: '7. Feed & Vax', label: 'Shot 7 · Feeding Trough & Vaccination Care', durationSec: 5.0, hint: '0:28–0:33 · Dolly + Cut' },
  { id: 'shot-8', shortLabel: '8. Loop Return', label: 'Shot 8 · Thriving Farm & Loop Return', durationSec: 4.5, hint: '0:33–End · Dive-In' },
];

export const MACHA_WEATHER_OPTIONS: Array<{
  id: MachaWeatherId;
  label: string;
}> = [
  { id: 'sunny', label: 'Bright Sunny' },
  { id: 'monsoon', label: 'Monsoon Rain' },
];

export const MACHA_SHIRT_OPTIONS: Array<{
  id: MachaShirtId;
  label: string;
  hex: string;
}> = [
  { id: 'teal', label: 'Teal Polo', hex: '#1B7F80' },
  { id: 'orange', label: 'Orange Polo', hex: '#E87822' },
];

export const MACHA_PROP_OPTIONS: Array<{
  id: MachaPropId;
  label: string;
}> = [
  { id: 'grass-bundle', label: 'Napier Grass' },
  { id: 'vaccine', label: 'Vaccine Syringe' },
];

// ============================================================================
// Rooftop Pigeon Farm in Bangladesh — 6-Scene 9:16 3D Flat-Vector Story
// ============================================================================
export type PigeonSceneId =
  | 'overview'
  | 'scene-1'
  | 'scene-2'
  | 'scene-3'
  | 'scene-4'
  | 'scene-5'
  | 'scene-6';

export type PigeonLightingId = 'daylight' | 'golden-hour';

export type PigeonShirtId = 'teal' | 'marigold' | 'emerald';

export type PigeonBottomId = 'trousers' | 'lungi';

export interface RooftopPigeonFarmConfig {
  scene: PigeonSceneId;
  autoPlayScenes: boolean;
  lighting: PigeonLightingId;
  showWingTape: boolean;
  showColorDoors: boolean;
  showFarmer: boolean;
  farmerShirt: PigeonShirtId;
  farmerBottom: PigeonBottomId;
  showSafeZone: boolean;
}

export const DEFAULT_PIGEON_CONFIG: RooftopPigeonFarmConfig = {
  scene: 'scene-1',
  autoPlayScenes: true,
  lighting: 'daylight',
  showWingTape: true,
  showColorDoors: true,
  showFarmer: true,
  farmerShirt: 'teal',
  farmerBottom: 'trousers',
  showSafeZone: false,
};

export const PIGEON_SCENE_OPTIONS: Array<{
  id: PigeonSceneId;
  shortLabel: string;
  label: string;
  durationSec: number;
  hint: string;
}> = [
  { id: 'overview', shortLabel: 'Hero Roof', label: 'Full Dhaka Rooftop Loft', durationSec: 4.5, hint: 'Garden + 20 Birds' },
  { id: 'scene-1', shortLabel: '1. Intro (20)', label: 'Scene 1 · Sunny Rooftop & 20 Pigeons', durationSec: 6.0, hint: '0:00–0:06 · Push-In' },
  { id: 'scene-2', shortLabel: '2. Wing Tape', label: 'Scene 2 · Escape & Wing-Tape Fix', durationSec: 8.0, hint: '0:06–0:14 · Escape → Fix' },
  { id: 'scene-3', shortLabel: '3. Dummy Egg', label: 'Scene 3 · Dummy Egg Trick (Macro)', durationSec: 8.0, hint: '0:14–0:22 · Clay Nest' },
  { id: 'scene-4', shortLabel: '4. Vax & Grit', label: 'Scene 4 · Disease, Eye-Drop & Grit', durationSec: 8.0, hint: '0:22–0:30 · Care Station' },
  { id: 'scene-5', shortLabel: '5. Color Doors', label: 'Scene 5 · Fight Box → Color-Coded Loft', durationSec: 8.0, hint: '0:30–0:38 · 4 Homes' },
  { id: 'scene-6', shortLabel: '6. Market Finale', label: 'Scene 6 · Golden-Hour Sale & Montage', durationSec: 12.0, hint: '0:38–0:50 · Aerial Out' },
];

export const PIGEON_LIGHTING_OPTIONS: Array<{
  id: PigeonLightingId;
  label: string;
}> = [
  { id: 'daylight', label: 'Bright Daylight' },
  { id: 'golden-hour', label: 'Golden Hour' },
];

export const PIGEON_SHIRT_OPTIONS: Array<{
  id: PigeonShirtId;
  label: string;
  hex: string;
}> = [
  { id: 'teal', label: 'Teal Polo', hex: '#1B7F80' },
  { id: 'marigold', label: 'Marigold', hex: '#E88322' },
  { id: 'emerald', label: 'Emerald', hex: '#2F8F62' },
];



