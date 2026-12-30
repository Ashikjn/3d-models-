import studioTypesRaw from '../types/studio.ts?raw';
import materialsRaw from './materials.ts?raw';
import characterRigRaw from './characterRig.ts?raw';
import animationsRaw from './animations.ts?raw';
import wasteCycleWorldRaw from './wasteCycleWorld.ts?raw';
import cowAndCalfRaw from './cowAndCalfRig.ts?raw';
import bearRigRaw from './bearRig.ts?raw';
import raccoonRigRaw from './raccoonRig.ts?raw';
import fishRigRaw from './fishRig.ts?raw';
import tigerRigRaw from './tigerRig.ts?raw';
import tigerCubRigRaw from './tigerCubRig.ts?raw';
import goatRigRaw from './goatRig.ts?raw';
import hilsaRigRaw from './hilsaRig.ts?raw';
import bdFishRigRaw from './bdFishCollectionRig.ts?raw';
import dragonFarmRigRaw from './dragonFruitFarmRig.ts?raw';
import appleDateFarmRigRaw from './appleDateFarmRig.ts?raw';
import hydroponicRooftopRigRaw from './hydroponicRooftopRig.ts?raw';
import machaGoatFarmRigRaw from './machaGoatFarmRig.ts?raw';
import rooftopPigeonFarmRigRaw from './rooftopPigeonFarmRig.ts?raw';
import { triggerBlobDownload } from './mp4Exporter';
import type { StudioState } from '../types/studio';

function stripLocalImports(code: string): string {
  return code
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*\n?/gm, '')
    .trim();
}

export function buildStandaloneCharacterModule(currentState: StudioState): string {
  const header = `/**
 * FlatCast 3D - Standalone Portable Three.js Character & Animation Rig
 *
 * Self-contained module with:
 * - Complete seamless SkinnedMesh base body (modesty swim shorts & bare feet with toes)
 * - Separate, removable SkinnedMesh clothing layers (Shirt, Belt, Pants, Shoes)
 * - Full 59-bone standard humanoid THREE.Skeleton (spine, limbs, 10 fingers, 10 toes)
 * - 4 original wardrobe styles + procedural CanvasTexture garment rendering
 * - 11 AnimationClips (idle, walk, run, squat, climb, swim, wave, explain, sit, celebrate, turnaround)
 * - 6 facial expressions, automatic blinking, lip-sync talking & articulated hand gestures
 * - Flat Vector Toon cel-shading + Soft 3D clay mode + vector outlines
 *
 * Usage in any Three.js / AI animation / video rendering project:
 *   import { createFlatCastCharacter } from './flatcast-character';
 *
 *   const character = createFlatCastCharacter(renderer);
 *   scene.add(character.root);
 *   character.play('squat');
 *   character.setLayerVisibility({ showPants: false, showBelt: false });
 *   // Pose any standard bone directly via character.bones['LeftUpperLeg'] or character.skeleton
 *
 *   // Inside your animation or MP4 frame render loop:
 *   character.update(deltaSeconds);
 *   // Or for deterministic frame-by-frame video export at exact time t:
 *   character.setTime(timeSeconds, 1 / 30);
 */

import * as THREE from 'three';
`;

  const typesSection = stripLocalImports(studioTypesRaw);
  const materialsSection = stripLocalImports(materialsRaw);
  const rigSection = stripLocalImports(characterRigRaw);
  const animationsSection = stripLocalImports(animationsRaw);

  const factorySection = `
export const SAVED_CHARACTER_STATE: StudioState = ${JSON.stringify(currentState, null, 2)};

export interface FlatCastCharacterController {
  root: THREE.Group;
  rig: CharacterRig;
  skeleton: THREE.Skeleton;
  bones: Record<string, THREE.Bone>;
  materials: CharacterMaterialLibrary;
  clips: Record<AnimationClipId, THREE.AnimationClip>;
  mixer: THREE.AnimationMixer;
  play: (animationId: AnimationClipId, fadeSeconds?: number) => void;
  setExpression: (expression: ExpressionId) => void;
  setTalking: (talking: boolean) => void;
  setHandGestures: (left: HandGestureId, right: HandGestureId) => void;
  setLayerVisibility: (
    layers: Partial<Pick<WardrobeConfig, 'showShirt' | 'showBelt' | 'showPants' | 'showShoes'>>
  ) => void;
  applyWardrobe: (patch: Partial<WardrobeConfig>) => void;
  update: (deltaSec: number) => void;
  setTime: (timeSec: number, dt?: number) => void;
  dispose: () => void;
}

export function createFlatCastCharacter(
  rendererOrMaxAnisotropy: THREE.WebGLRenderer | number = 4,
  overrides: Partial<StudioState> = {}
): FlatCastCharacterController {
  const maxAniso =
    typeof rendererOrMaxAnisotropy === 'number'
      ? rendererOrMaxAnisotropy
      : rendererOrMaxAnisotropy.capabilities.getMaxAnisotropy();

  let state: StudioState = {
    ...SAVED_CHARACTER_STATE,
    ...overrides,
    wardrobe: {
      ...SAVED_CHARACTER_STATE.wardrobe,
      ...(overrides.wardrobe ?? {}),
    },
  };

  const materials = new CharacterMaterialLibrary(state.wardrobe, maxAniso);
  const rig = new CharacterRig(materials);
  const clips = createCharacterAnimationClips();
  const mixer = new THREE.AnimationMixer(rig.root);

  const actions = {} as Record<AnimationClipId, THREE.AnimationAction>;
  (Object.keys(clips) as AnimationClipId[]).forEach((id) => {
    const action = mixer.clipAction(clips[id]);
    action.loop = THREE.LoopRepeat;
    actions[id] = action;
  });

  let activeId: AnimationClipId = state.animation;
  let activeAction = actions[activeId];
  activeAction.play();

  rig.applyWardrobe(state.wardrobe);
  rig.setExpression(state.expression);
  rig.setHandGestures(state.leftHand, state.rightHand);
  rig.setStoolVisible(activeId === 'sit');
  rig.snapHandGestures();

  let elapsed = 0;

  return {
    root: rig.root,
    rig,
    skeleton: rig.skeleton,
    bones: rig.bones,
    materials,
    clips,
    mixer,
    play(animationId: AnimationClipId, fadeSeconds = 0.28) {
      if (animationId === activeId) return;
      const next = actions[animationId];
      next.reset();
      next.setEffectiveTimeScale(1);
      next.setEffectiveWeight(1);
      next.play();
      if (fadeSeconds > 0) {
        activeAction.crossFadeTo(next, fadeSeconds, false);
      } else {
        activeAction.stop();
      }
      activeAction = next;
      activeId = animationId;
      state.animation = animationId;
      rig.setStoolVisible(animationId === 'sit');
    },
    setExpression(expression: ExpressionId) {
      state.expression = expression;
      rig.setExpression(expression);
    },
    setTalking(talking: boolean) {
      state.talking = talking;
    },
    setHandGestures(left: HandGestureId, right: HandGestureId) {
      state.leftHand = left;
      state.rightHand = right;
      rig.setHandGestures(left, right);
    },
    setLayerVisibility(layers) {
      state.wardrobe = { ...state.wardrobe, ...layers };
      rig.applyWardrobe(state.wardrobe);
    },
    applyWardrobe(patch: Partial<WardrobeConfig>) {
      state.wardrobe = { ...state.wardrobe, ...patch };
      rig.applyWardrobe(state.wardrobe);
    },
    update(deltaSec: number) {
      const scaled = deltaSec * state.playbackSpeed;
      elapsed += scaled;
      mixer.update(scaled);
      rig.updateProcedural(elapsed, deltaSec, state.talking);
    },
    setTime(timeSec: number, dt = 1 / 30) {
      const scaled = timeSec * state.playbackSpeed;
      elapsed = scaled;
      mixer.setTime(scaled);
      rig.updateProcedural(scaled, dt, state.talking);
    },
    dispose() {
      rig.dispose();
      materials.dispose();
    },
  };
}
`;

  return [
    header,
    '// --- Types & Presets ---',
    typesSection,
    '// --- Materials & Procedural Garment Texture ---',
    materialsSection,
    '// --- Articulated Flat-Vector Character Rig ---',
    rigSection,
    '// --- Keyframe Animation Clips ---',
    animationsSection,
    '// --- Portable Factory API ---',
    factorySection,
  ].join('\n\n');
}

export function downloadStandaloneCharacterModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'ts'
): void {
  const source = buildStandaloneCharacterModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const filename = `flatcast-character-${currentState.wardrobe.characterId}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneWasteCycleModule(currentState: StudioState): string {
  const header = `/**
 * Waste Cycle 3D - Standalone Modular Bangladeshi City & Rural-to-Urban World
 *
 * Three.js settings:
 *   renderer.outputColorSpace = THREE.SRGBColorSpace;
 *   renderer.toneMapping = THREE.NoToneMapping;
 *
 * Named toggleable groups (accessible via scene.getObjectByName(...)):
 *   old_dhaka_alley, dhaka_brick_drain, village_backyard_cutaway,
 *   polluted_riverbank, underground_pumping_station, treatment_plant_inlet,
 *   treatment_plant_tanks, treatment_plant_outflow, biogas_digester_dome,
 *   generator_to_bedroom, bangladeshi_wheat_field, dining_table, hallway_to_bathroom
 *
 * Character anchor markers (world.anchors[id]):
 *   window_2nd_floor, alley_center_to_rickshaw, outhouse_front, drain_sidewalk,
 *   river_ghat, pump_control_platform, inlet_catwalk, bedroom_bed,
 *   field_foreground, dining_chair, dining_to_bathroom_door
 */

import * as THREE from 'three';
`;

  const typesSection = stripLocalImports(studioTypesRaw);
  const worldSection = stripLocalImports(wasteCycleWorldRaw);

  const helpersSection = `
export const SAVED_WORLD_VISIBILITY: Record<WorldGroupId, boolean> = ${JSON.stringify(
    currentState.visibleWorldGroups,
    null,
    2
  )};

export function snapCharacterToWorldAnchor(
  characterRoot: THREE.Object3D,
  world: WasteCycleWorldController,
  anchorId: WorldAnchorId
): void {
  const anchor = world.anchors[anchorId];
  if (!anchor) return;
  const pos = new THREE.Vector3();
  anchor.getWorldPosition(pos);
  characterRoot.position.copy(pos);
  characterRoot.rotation.y = anchor.rotation.y;
}
`;

  return [
    header,
    '// --- Types & Shot Presets ---',
    typesSection,
    '// --- Waste Cycle 3D World Generator ---',
    worldSection,
    '// --- Anchor Snapping & Visibility Helpers ---',
    helpersSection,
  ].join('\n\n');
}

export function downloadStandaloneWasteCycleModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'txt'
): void {
  const source = buildStandaloneWasteCycleModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const filename = format === 'txt' ? 'waste-cycle-world.txt' : 'waste-cycle-world.ts';
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneCowModule(currentState: StudioState): string {
  const header = `/**
 * FlatCast 3D - Standalone 3D Flat-Vector Cattle Models (Bulls, Cows & Calf)
 *
 * Self-contained Three.js generator featuring:
 * - Distinct Bull & Cow anatomy (broader chest, muscular neck, dewlap & taller hump on bulls; udder on cows; no neck bells)
 * - 8 breed/coat patterns (holstein, desi-brown, brahman-white, golden-jersey, belted, red-angus, black-angus, hereford)
 * - Hereford white face blaze, Zebu drooping ears & humps, toggleable calf & horns
 * - 7 procedural animations (idle, graze, walk, run, moo, nuzzle, turnaround)
 * - 2-tone cel-shaded MeshToonMaterial + optional outline + Soft 3D clay PBR mode
 *
 * Usage:
 *   import { createFlatCastCowAndCalf, SAVED_COW_CONFIG } from './flatcast-cattle';
 *   const cattleScene = createFlatCastCowAndCalf(SAVED_COW_CONFIG, renderer.capabilities.getMaxAnisotropy());
 *   scene.add(cattleScene.root);
 *   // Inside render loop:
 *   cattleScene.update(elapsedSeconds, deltaSeconds);
 */

import * as THREE from 'three';
`;

  const typesSection = stripLocalImports(studioTypesRaw);
  const cowSection = stripLocalImports(cowAndCalfRaw);

  const savedSection = `
export const SAVED_COW_CONFIG: CowConfig = ${JSON.stringify(currentState.cow, null, 2)};
`;

  return [
    header,
    '// --- Types & Presets ---',
    typesSection,
    '// --- Flat-Vector Cattle Rig (Bulls, Cows & Calf) ---',
    cowSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneCowModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'txt'
): void {
  const source = buildStandaloneCowModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const filename = `flatcast-cattle-${currentState.cow.coat}-${currentState.cow.sex}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneBearModule(currentState: StudioState): string {
  const header = `/**
 * FlatCast 3D - Standalone Interactive 3D Flat Vector Bear Rig
 *
 * Self-contained Three.js module featuring:
 * - Anatomically proportioned bear with 6 enriched species palettes
 *   (grizzly, kodiak, black-bear, polar, spirit, honey-brown)
 * - Default lineless 3D Flat Vector 2-tone cel shading (MeshToonMaterial + NearestFilter gradientMap,
 *   zero black outlines, NoToneMapping) plus toggleable Soft Matte PBR shading (roughness: 0.9)
 * - Color-blocked 512x512 vector torso & 256x256 limb coat textures with seamless flank transitions
 * - Single continuous variable-radius SkinnedMesh torso (with breathe & swallow morph targets) flowing seamlessly
 *   into 4 continuous SkinnedMesh legs with zero bulky elbow, knee, wrist, or ankle ball joints
 * - Sculpted details: philtrum, vector nose highlight, twin eye catchlights, rounded paw knuckles & claw collars
 * - Independently controllable joints (12 offsets including spine flex, jaw, neck, ears, forelegs, hindlegs & tail)
 * - Refined twist-free 14-node Verlet ragdoll physics solver with obstacle collisions, volume braces & smooth stand-up recovery
 * - Stylized flat-vector forest clearing with stepped meadow rings, dirt clearing, boulders, fallen log, toadstools,
 *   ferns, wildflowers, 4-tier Pine Tree, stratified Rock Cliff, Timber Climbing Wall & instanced grass blades
 * - 17 dynamic behaviors (idle, walk, run, crawl, climb, sit, stand, lie-down, eat, jump, roll, fall, scratch, stretch, shake, groom, sniff)
 * - 7 expressive moods with blinking eyelids, brows, cursor eye/head tracking & sound-alert reactions
 * - 4 detailed flat-vector rigid-body props (salmon, apple, honey-jar, ball) with two-paw eating, grab, drop, push & throwObject
 *
 * Usage:
 *   import { createFlatCastBear, SAVED_BEAR_CONFIG } from './flatcast-bear';
 *   const bear = createFlatCastBear(SAVED_BEAR_CONFIG, renderer.capabilities.getMaxAnisotropy());
 *   scene.add(bear.root);
 *   // Inside render loop:
 *   bear.update(elapsedSeconds, deltaSeconds);
 */

import * as THREE from 'three';
`;

  const typesSection = stripLocalImports(studioTypesRaw);
  const bearSection = stripLocalImports(bearRigRaw);

  const savedSection = `
export const SAVED_BEAR_CONFIG: BearConfig = ${JSON.stringify(currentState.bear, null, 2)};
`;

  return [
    header,
    '// --- Types & Presets ---',
    typesSection,
    '// --- Interactive Realistic 3D Bear Rig ---',
    bearSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneBearModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'txt'
): void {
  const source = buildStandaloneBearModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const filename = `flatcast-bear-${currentState.bear.fur}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneRaccoonModule(currentState: StudioState): string {
  const header = `/**
 * FlatCast 3D - Standalone Interactive 3D Flat Vector Raccoon Rig
 *
 * Self-contained Three.js module featuring:
 * - Anatomically proportioned arched-back raccoon with 6 enriched fur palettes
 *   (classic, red-forest, blonde, melanistic, silver-frost, leucistic)
 * - Default lineless 3D Flat Vector 2-tone cel shading (MeshToonMaterial + NearestFilter gradientMap,
 *   zero black outlines, NoToneMapping) plus toggleable Soft Matte PBR shading (roughness: 0.9)
 * - Single continuous SkinnedMesh torso (with breathe & swallow morph targets) flowing seamlessly
 *   into 4 continuous SkinnedMesh legs with dark "bandit gloves" & zero bulky ball joints
 * - Seamless 4-bone bushy ringed SkinnedMesh tail with bold 6-band alternating flat-vector rings
 * - Iconic front-UV-projected bandit mask head, fluffy cheek ruffs, whiskers, nose shine & catchlights
 * - Dexterous 5-fingered paws with sculpted knuckles, claw collars & pads
 * - 15-node twist-free Verlet ragdoll physics solver (includes tail nodes!) & limb dragging
 * - Backyard woodland clearing with wash stone puddle & ripples, Hollow Oak Tree, Trash Can & Wood Fence
 * - 15 dynamic behaviors (idle, walk, run, sneak, wash, eat, climb, stand, sit, lie-down, jump, roll, rummage, groom, sniff)
 * - 4 detailed flat-vector rigid-body props (donut, apple, grapes, tin-can) with wash/eat/grab/push/throw/drop
 *
 * Usage:
 *   import { createFlatCastRaccoon, SAVED_RACCOON_CONFIG } from './flatcast-raccoon';
 *   const raccoon = createFlatCastRaccoon(SAVED_RACCOON_CONFIG, renderer.capabilities.getMaxAnisotropy());
 *   scene.add(raccoon.root);
 *   // Inside render loop:
 *   raccoon.update(elapsedSeconds, deltaSeconds);
 */

import * as THREE from 'three';
`;

  const typesSection = stripLocalImports(studioTypesRaw);
  const raccoonSection = stripLocalImports(raccoonRigRaw);

  const savedSection = `
export const SAVED_RACCOON_CONFIG: RaccoonConfig = ${JSON.stringify(currentState.raccoon, null, 2)};
`;

  return [
    header,
    '// --- Types & Presets ---',
    typesSection,
    '// --- Interactive 3D Flat Vector Raccoon Rig ---',
    raccoonSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneRaccoonModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'txt'
): void {
  const source = buildStandaloneRaccoonModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const filename = `flatcast-raccoon-${currentState.raccoon.fur}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneFishModule(currentState: StudioState): string {
  const header = `/**
 * FlatCast 3D - Standalone 3D Flat Vector Carp Fish Pack (4 Species × 3 Sizes)
 *
 * Self-contained Three.js module featuring:
 * - 4 distinct carp species:
 *   1. Grass Carp (Ctenopharyngodon idella): elongated torpedo body, large scales, olive-green back to silver belly
 *   2. Silver Carp (Hypophthalmichthys molitrix): deep compressed body, full belly keel, small scales, low-set eyes below mouth line
 *   3. Bighead Carp (Hypophthalmichthys nobilis): oversized broad head, low-set eyes, mottled dark blotches, long sweeping pectorals
 *   4. Common Carp (Cyprinus carpio): stout golden-bronze body, long dorsal fin, 4 animated barbels, orange-red lower fins
 * - 3 natural size variants (small, medium, large) with juvenile-to-adult proportion scaling
 * - Seamless SkinnedMesh bodies with 5-bone S-wave spine skeleton & rigged tail/pectoral/pelvic/dorsal/anal pivots
 * - 3 view modes (showcase 4×3 lineup, organic 12-fish school, single hero inspector) & toggleable stylized pond diorama
 * - Lineless 3D Flat Vector 2-tone cel shading (default) + Soft Matte PBR toggle + optional outline toggle
 *
 * Usage:
 *   import { createFlatCastFishPack, SAVED_FISH_CONFIG } from './flatcast-carp-pack';
 *   const fishPack = createFlatCastFishPack(SAVED_FISH_CONFIG, renderer.capabilities.getMaxAnisotropy());
 *   scene.add(fishPack.root);
 *   // Inside render loop:
 *   fishPack.update(elapsedSeconds, deltaSeconds);
 */

import * as THREE from 'three';
`;

  const typesSection = stripLocalImports(studioTypesRaw);
  const fishSection = stripLocalImports(fishRigRaw);

  const savedSection = `
export const SAVED_FISH_CONFIG: FishConfig = ${JSON.stringify(currentState.fish, null, 2)};
`;

  return [
    header,
    '// --- Types & Presets ---',
    typesSection,
    '// --- 4-Species 3D Flat Vector Carp Fish Pack ---',
    fishSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneFishModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'txt'
): void {
  const source = buildStandaloneFishModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const suffix =
    currentState.fish.viewMode === 'trio'
      ? `${currentState.fish.species}-trio`
      : currentState.fish.viewMode === 'single'
        ? `${currentState.fish.species}-${currentState.fish.size}`
        : currentState.fish.viewMode;
  const filename = `flatcast-carp-${suffix}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneTigerModule(currentState: StudioState): string {
  const header = `/**
 * FlatCast 3D - Standalone 3D Flat Vector Tiger Rig
 *
 * Self-contained Three.js module featuring:
 * - Seamless continuous SkinnedMesh torso, 4 muscular legs with sculpted 4-toe paws & curved claws,
 *   and 5-bone striped SkinnedMesh tail
 * - 6 authentic coat palettes (bengal, siberian, white, golden, sumatran, malayan) with organic stripes
 * - Hinged lower jaw with tongue & canine fangs, blinking amber/ice-blue eyes, cheek ruffs & whiskers
 * - Lineless 3D Flat Vector 2-tone cel shading (default) + Soft Matte PBR toggle + optional outline toggle
 * - 10 feline animations (idle, prowl, walk, run, pounce, roar, sit, lie-down, stretch, yawn)
 * - Toggleable stylized jungle clearing diorama with basking sandstone rocks & swaying bamboo
 *
 * Usage:
 *   import { createFlatCastTiger, SAVED_TIGER_CONFIG } from './flatcast-tiger';
 *   const tiger = createFlatCastTiger(SAVED_TIGER_CONFIG, renderer.capabilities.getMaxAnisotropy());
 *   scene.add(tiger.root);
 *   // Inside render loop:
 *   tiger.update(elapsedSeconds, deltaSeconds);
 */

import * as THREE from 'three';
`;

  const typesSection = stripLocalImports(studioTypesRaw);
  const tigerSection = stripLocalImports(tigerRigRaw);

  const savedSection = `
export const SAVED_TIGER_CONFIG: TigerConfig = ${JSON.stringify(currentState.tiger, null, 2)};
`;

  return [
    header,
    '// --- Types & Presets ---',
    typesSection,
    '// --- 3D Flat Vector Tiger Rig ---',
    tigerSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneTigerModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'txt'
): void {
  const source = buildStandaloneTigerModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const filename = `flatcast-tiger-${currentState.tiger.fur}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneTigerCubModule(currentState: StudioState): string {
  const header = `/**
 * FlatCast 3D - Standalone 3D Flat Vector Baby Tiger Cub Rig
 *
 * Self-contained Three.js module featuring:
 * - Authentic 3–5 month old wild tiger cub proportions with natural juvenile skull & almond eyes
 * - Rounded feline ears with white rear ocellus spots, muted terracotta nose & fine whiskers
 * - Seamless continuous SkinnedMesh torso, 4 closed-top sturdy legs with charcoal pads & 5-bone tail
 * - 6 natural pelage palettes (bengal, siberian, white, golden, sumatran, malayan)
 * - 8 agile cub animations (idle, waddle, bound, play-pounce, sit, roll, nap, curious)
 * - Toggleable naturalistic jungle clearing with mossy rocks, pebbles, bamboo & ferns
 *
 * Usage:
 *   import { createFlatCastTigerCub, SAVED_TIGER_CUB_CONFIG } from './flatcast-tiger-cub';
 *   const cub = createFlatCastTigerCub(SAVED_TIGER_CUB_CONFIG, renderer.capabilities.getMaxAnisotropy());
 *   scene.add(cub.root);
 *   // Inside render loop:
 *   cub.update(elapsedSeconds, deltaSeconds);
 */

import * as THREE from 'three';
`;

  const typesSection = stripLocalImports(studioTypesRaw);
  const cubSection = stripLocalImports(tigerCubRigRaw);

  const savedSection = `
export const SAVED_TIGER_CUB_CONFIG: TigerCubConfig = ${JSON.stringify(currentState.tigerCub, null, 2)};
`;

  return [
    header,
    '// --- Types & Presets ---',
    typesSection,
    '// --- 3D Flat Vector Baby Tiger Cub Rig ---',
    cubSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneTigerCubModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'txt'
): void {
  const source = buildStandaloneTigerCubModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const filename = `flatcast-tiger-cub-${currentState.tigerCub.fur}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneGoatModule(currentState: StudioState): string {
  const header = `/**
 * FlatCast 3D - Standalone 3D Flat Vector Dairy Goat & Twin Kids Rig
 *
 * Self-contained Three.js module featuring:
 * - Realistic dairy mother goat (doe) with upright neck, deep barrel belly, udder & twin teats
 * - Horizontal rectangular goat pupils, cupped ears, split cloven hooves with dewclaws & toggleable horns
 * - Two toggleable realistic baby goat kids (twins) with lively juvenile proportions
 * - 6 domestic goat breed palettes (saanen, black-bengal, alpine, boer, nubian, toggenburg)
 * - 7 family animations (idle, walk, graze, nurse, hop, rest, alert)
 * - Toggleable sunlit pasture clearing with split-rail fence, stones & hay tuft
 *
 * Usage:
 *   import { createFlatCastGoat, SAVED_GOAT_CONFIG } from './flatcast-goat-family';
 *   const goats = createFlatCastGoat(SAVED_GOAT_CONFIG, renderer.capabilities.getMaxAnisotropy());
 *   scene.add(goats.root);
 *   // Inside render loop:
 *   goats.update(elapsedSeconds, deltaSeconds);
 */

import * as THREE from 'three';
`;

  const typesSection = stripLocalImports(studioTypesRaw);
  const goatSection = stripLocalImports(goatRigRaw);

  const savedSection = `
export const SAVED_GOAT_CONFIG: GoatConfig = ${JSON.stringify(currentState.goat, null, 2)};
`;

  return [
    header,
    '// --- Types & Presets ---',
    typesSection,
    '// --- 3D Flat Vector Goat & Twin Kids Rig ---',
    goatSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneGoatModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'txt'
): void {
  const source = buildStandaloneGoatModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const filename = `flatcast-goat-family-${currentState.goat.coat}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneHilsaModule(currentState: StudioState): string {
  const header = `/**
 * FlatCast 3D - Standalone Faceted 3D Flat-Vector Hilsa (Ilish) Fish Rig
 *
 * Self-contained Three.js documentary module featuring:
 * - Sleek laterally compressed torpedo body facing +Z with crisp flatShading: true facets
 * - Sapphire-cobalt (#2563EB) -> sea-teal (#0D9488) -> metallic silver-white (#F1F5F9/#CBD5E1)
 * - Warm rose-pink gill plate highlights (#FDA4AF) & semi-translucent icy cyan-white fins (#E0F2FE)
 * - Matte-satin PBR surface (roughness: 0.45, metalness: 0.25) with optional flat-vector toon mode
 * - 6-bone segmented spine SkinnedMesh skeleton for smooth sinusoidal swimming deformation
 * - Articulated gill flaps (opercula) revealing rose-pink gill arches for breathing & osmotic shock
 * - Articulated lower jaw for upturned mouth breathing, deeply forked V-tail, angular dorsal/pectoral/pelvic/anal fins
 *
 * Usage:
 *   import { createFlatCastHilsa, SAVED_HILSA_CONFIG } from './flatcast-hilsa-ilish';
 *   const hilsa = createFlatCastHilsa(SAVED_HILSA_CONFIG);
 *   scene.add(hilsa.root);
 *   // Inside render loop:
 *   hilsa.update(elapsedSeconds, deltaSeconds);
 */

import * as THREE from 'three';
`;

  const typesSection = stripLocalImports(studioTypesRaw);
  const hilsaSection = stripLocalImports(hilsaRigRaw);

  const savedSection = `
export const SAVED_HILSA_CONFIG: HilsaConfig = ${JSON.stringify(currentState.hilsa, null, 2)};
`;

  return [
    header,
    '// --- Types & Presets ---',
    typesSection,
    '// --- 3D Flat-Vector Faceted Hilsa (Ilish) Rig ---',
    hilsaSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneHilsaModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'txt'
): void {
  const source = buildStandaloneHilsaModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const filename = `flatcast-hilsa-ilish-${currentState.hilsa.variant}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneBdFishModule(currentState: StudioState): string {
  const header = `/**
 * FlatCast 3D - Standalone 6-Species Bangladeshi Freshwater Fish Collection
 *
 * Self-contained Three.js flat-vector cel-shaded module featuring 6 properly scaled,
 * anatomically accurate species all facing +Z with origin centered at body mass:
 *   1. Rui (Labeo rohita)     - 1.00x (~1.80u): coppery-silver scalloped scales, reddish-orange fins
 *   2. Katla (Catla catla)    - 1.05x (~1.89u): deep broad body, large head, upturned mouth, dark-edged fins
 *   3. Chital (Chitala chitala) - 1.22x (~2.20u): humped knife-fish, dark ocelli spots, undulating ribbon anal fin
 *   4. Puti (Puntius)         - 0.21x (~0.38u): ~1/5 scale silver-gold minnow, caudal spot, schooling flicks
 *   5. Tengra (Mystus)        - 0.40x (~0.72u): scaleless catfish, 4 pairs (8) animated barbels, dorsal/pectoral spines
 *   6. Taki (Channa punctata) - 0.48x (~0.86u): mottled snakehead, wide flattened head, rounded fins, hover/burst
 *
 * Aesthetic: Soft cel-shaded / matte-satin flat vector (zero dark black outlines, zero harsh glare).
 *
 * Usage:
 *   import { createBdFishCollection, SAVED_BD_FISH_CONFIG } from './flatcast-bd-fish-collection';
 *   const collection = createBdFishCollection(SAVED_BD_FISH_CONFIG);
 *   scene.add(collection.root);
 *   // Inside render loop:
 *   collection.update(elapsedSeconds, deltaSeconds);
 */

import * as THREE from 'three';
`;

  const typesSection = stripLocalImports(studioTypesRaw);
  const rigSection = stripLocalImports(bdFishRigRaw);

  const savedSection = `
export const SAVED_BD_FISH_CONFIG: BdFishCollectionConfig = ${JSON.stringify(currentState.bdFish, null, 2)};
`;

  return [
    header,
    '// --- Types & Presets ---',
    typesSection,
    '// --- 6-Species Bangladeshi Freshwater Fish Collection Rig ---',
    rigSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneBdFishModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'ts'
): void {
  const source = buildStandaloneBdFishModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const suffix =
    currentState.bdFish.viewMode === 'single'
      ? currentState.bdFish.selectedSpecies
      : currentState.bdFish.viewMode;
  const filename = `flatcast-bd-fish-${suffix}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneDragonFarmModule(currentState: StudioState): string {
  const header = `/**
 * FlatCast 3D - Standalone Twilight Dragon Fruit Farm in Bangladesh (3D Flat Vector)
 *
 * Self-contained Three.js isometric diorama featuring:
 * - 4 raised matte brown soil beds with bamboo edging & irrigation lines
 * - 12 chamfered grey concrete pillars topped with old black rubber tires
 * - Climbing 3-ribbed cactus vines draping over the tires like umbrellas
 * - Plump bright magenta dragon fruits with lime-green bracts & night blossoms
 * - Catenary strings of warm glowing yellow LED bulbs with soft halo pools
 * - Stylized Bangladeshi farmer wearing a traditional checkered gamcha & lungi tending crops
 * - Swaying coconut palms, rolling soft green rural horizon, distant village huts, twilight sky dome & fireflies
 *
 * Usage:
 *   import { createDragonFruitFarm, SAVED_DRAGON_FARM_CONFIG } from './flatcast-dragon-fruit-farm';
 *   const farm = createDragonFruitFarm(SAVED_DRAGON_FARM_CONFIG);
 *   scene.add(farm.root);
 *   // Inside render loop:
 *   farm.update(elapsedSeconds, deltaSeconds);
 */

import * as THREE from 'three';
`;

  const typesSection = stripLocalImports(studioTypesRaw);
  const rigSection = stripLocalImports(dragonFarmRigRaw);

  const savedSection = `
export const SAVED_DRAGON_FARM_CONFIG: DragonFarmConfig = ${JSON.stringify(currentState.dragonFarm, null, 2)};
`;

  return [
    header,
    '// --- Types & Presets ---',
    typesSection,
    '// --- Twilight Dragon Fruit Farm 3D Flat Vector Rig ---',
    rigSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneDragonFarmModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'ts'
): void {
  const source = buildStandaloneDragonFarmModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const filename = `flatcast-dragon-fruit-farm-${currentState.dragonFarm.mood}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneAppleDateFarmModule(currentState: StudioState): string {
  const header = `/**
 * FlatCast 3D - Standalone Mymensingh & Gazipur Apple and Saudi Date Palm Farm (3D Flat Vector)
 *
 * Self-contained Three.js bright flat-vector PBR module featuring:
 * - Close-Up Fruits pedestal: high-detail crimson red apples & golden Saudi date clusters
 * - Hero Trees: heat-tolerant grafted Apple Tree (visible grafting union wrap) & ringed-trunk Saudi Date Palm
 * - Full Bangladeshi Farm: raised tilled soil beds, orchard rows, farmer in checked lungi (closed smile), village cottages
 * - 3 Instant Environments: Kashmir Snowy Mountains, Arabian Desert Dunes, Mymensingh / Gazipur Lush Orchard
 * - 4 Bright Weather Presets: Sunny Daylight, Humid Scorching Heatwave, Bright Monsoon Rain, Golden Hour Harvest Sunset
 *
 * Usage:
 *   import { createAppleDateFarm, SAVED_APPLE_DATE_CONFIG } from './flatcast-apple-date-farm';
 *   const farm = createAppleDateFarm(SAVED_APPLE_DATE_CONFIG);
 *   scene.add(farm.root);
 *   // Inside render loop:
 *   farm.update(elapsedSeconds, deltaSeconds);
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
`;

  const typesSection = stripLocalImports(studioTypesRaw);
  const rigSection = stripLocalImports(appleDateFarmRigRaw);

  const savedSection = `
export const SAVED_APPLE_DATE_CONFIG: AppleDateFarmConfig = ${JSON.stringify(currentState.appleDateFarm, null, 2)};
`;

  return [
    header,
    '// --- Types & Presets ---',
    typesSection,
    '// --- Apple & Saudi Date Palm Farm 3D Flat Vector Rig ---',
    rigSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneAppleDateFarmModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'ts'
): void {
  const source = buildStandaloneAppleDateFarmModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const filename = `flatcast-apple-date-farm-${currentState.appleDateFarm.environment}-${currentState.appleDateFarm.weather}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneHydroponicRooftopModule(currentState: StudioState): string {
  const rigSection = stripLocalImports(hydroponicRooftopRigRaw);
  const savedSection = `export const SAVED_HYDRO_CONFIG = ${JSON.stringify(currentState.hydroponicRooftop, null, 2)} as const;`;
  return [
    '/**',
    ' * Standalone Hydroponic Strawberry Rooftop Farm (Bangladesh) — Three.js r186',
    ' * Exported from FlatCast 3D Studio',
    ' *',
    ' * Usage:',
    ' *   import { createHydroponicRooftop, SAVED_HYDRO_CONFIG } from "./flatcast-hydroponic-rooftop";',
    ' *   const farm = createHydroponicRooftop(SAVED_HYDRO_CONFIG);',
    ' *   scene.add(farm.root);',
    ' *   // In animation loop:',
    ' *   farm.update(elapsedSeconds, deltaSeconds);',
    ' */',
    "import * as THREE from 'three';",
    '// --- Hydroponic Strawberry Rooftop Farm 3D Rig ---',
    rigSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneHydroponicRooftopModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'ts'
): void {
  const source = buildStandaloneHydroponicRooftopModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const filename = `flatcast-hydroponic-rooftop-${currentState.hydroponicRooftop.shot}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneMachaGoatFarmModule(currentState: StudioState): string {
  const rigSection = stripLocalImports(machaGoatFarmRigRaw);
  const savedSection = `export const SAVED_MACHA_GOAT_CONFIG = ${JSON.stringify(currentState.machaGoatFarm, null, 2)} as const;`;
  return [
    '/**',
    ' * Standalone Modern Goat Farm in Bangladesh (Macha System) — Three.js r186',
    ' * Exported from FlatCast 3D Studio',
    ' *',
    ' * Usage:',
    ' *   import { createMachaGoatFarm, SAVED_MACHA_GOAT_CONFIG } from "./flatcast-macha-goat-farm";',
    ' *   const farm = createMachaGoatFarm(SAVED_MACHA_GOAT_CONFIG);',
    ' *   scene.add(farm.root);',
    ' *   // In animation loop:',
    ' *   farm.update(elapsedSeconds, deltaSeconds);',
    ' */',
    "import * as THREE from 'three';",
    "import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';",
    '// --- Modern Macha Goat Farm 3D Rig ---',
    rigSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneMachaGoatFarmModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'ts'
): void {
  const source = buildStandaloneMachaGoatFarmModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const filename = `flatcast-macha-goat-farm-${currentState.machaGoatFarm.shot}-${currentState.machaGoatFarm.weather}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

export function buildStandaloneRooftopPigeonFarmModule(currentState: StudioState): string {
  const rigSection = stripLocalImports(rooftopPigeonFarmRigRaw);
  const savedSection = `export const SAVED_PIGEON_FARM_CONFIG = ${JSON.stringify(currentState.rooftopPigeonFarm, null, 2)} as const;`;
  return [
    '/**',
    ' * Standalone Rooftop Pigeon Farm in Bangladesh — Three.js r186',
    ' * Exported from FlatCast 3D Studio',
    ' *',
    ' * Usage:',
    ' *   import { createRooftopPigeonFarm, SAVED_PIGEON_FARM_CONFIG } from "./flatcast-rooftop-pigeon-farm";',
    ' *   const farm = createRooftopPigeonFarm(SAVED_PIGEON_FARM_CONFIG);',
    ' *   scene.add(farm.root);',
    ' *   // In animation loop:',
    ' *   farm.update(elapsedSeconds, deltaSeconds);',
    ' */',
    "import * as THREE from 'three';",
    '// --- Rooftop Pigeon Farm 3D Rig ---',
    rigSection,
    '// --- Saved Default Configuration ---',
    savedSection,
  ].join('\n\n');
}

export function downloadStandaloneRooftopPigeonFarmModule(
  currentState: StudioState,
  format: 'ts' | 'txt' = 'ts'
): void {
  const source = buildStandaloneRooftopPigeonFarmModule(currentState);
  const mime =
    format === 'txt' ? 'text/plain;charset=utf-8' : 'text/typescript;charset=utf-8';
  const ext = format === 'txt' ? 'txt' : 'ts';
  const filename = `flatcast-rooftop-pigeon-farm-${currentState.rooftopPigeonFarm.scene}-${currentState.rooftopPigeonFarm.lighting}.${ext}`;
  const blob = new Blob([source], { type: mime });
  triggerBlobDownload(blob, filename);
}

