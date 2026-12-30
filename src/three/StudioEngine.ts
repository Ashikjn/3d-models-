import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CharacterRig } from './characterRig';
import { createCharacterAnimationClips } from './animations';
import { CharacterMaterialLibrary } from './materials';
import {
  exportBearGLB,
  exportBearJSON,
  exportCharacterGLB,
  exportCharacterJSON,
  exportCowGLB,
  exportCowJSON,
  exportFishGLB,
  exportFishJSON,
  exportRaccoonGLB,
  exportRaccoonJSON,
  exportTigerGLB,
  exportTigerJSON,
  exportTigerCubGLB,
  exportTigerCubJSON,
  exportGoatGLB,
  exportGoatJSON,
  exportHilsaGLB,
  exportHilsaJSON,
  exportBdFishGLB,
  exportBdFishJSON,
  exportDragonFarmGLB,
  exportDragonFarmJSON,
  exportAppleDateFarmGLB,
  exportAppleDateFarmJSON,
  exportHydroponicRooftopGLB,
  exportHydroponicRooftopJSON,
  exportMachaGoatFarmGLB,
  exportMachaGoatFarmJSON,
  exportRooftopPigeonFarmGLB,
  exportRooftopPigeonFarmJSON,
  exportWorldGLB,
  exportWorldJSON,
} from './glbExporter';
import { buildWasteCycleWorld, type WasteCycleWorldController } from './wasteCycleWorld';
import { createFlatCastCowAndCalf, type CowAndCalfController } from './cowAndCalfRig';
import { createFlatCastBear, type BearController } from './bearRig';
import { createFlatCastRaccoon, type RaccoonController } from './raccoonRig';
import { createFlatCastFishPack, type FishPackController } from './fishRig';
import { createFlatCastTiger, type TigerController } from './tigerRig';
import { createFlatCastTigerCub, type TigerCubController } from './tigerCubRig';
import { createFlatCastGoat, type GoatController } from './goatRig';
import { createFlatCastHilsa, type HilsaController } from './hilsaRig';
import { createBdFishCollection, type BdFishCollectionController } from './bdFishCollectionRig';
import { createDragonFruitFarm, type DragonFarmController } from './dragonFruitFarmRig';
import { createAppleDateFarm, type AppleDateFarmController } from './appleDateFarmRig';
import { createHydroponicRooftop, type HydroponicRooftopController } from './hydroponicRooftopRig';
import { createMachaGoatFarm, type MachaGoatFarmController } from './machaGoatFarmRig';
import { createRooftopPigeonFarm, type RooftopPigeonFarmController } from './rooftopPigeonFarmRig';
import type { FrameRenderContext } from './mp4Exporter';
import {
  APPLE_DATE_WEATHER_OPTIONS,
  DRAGON_FARM_MOOD_OPTIONS,
  HYDRO_SHOT_OPTIONS,
  MACHA_SHOT_OPTIONS,
  PIGEON_SCENE_OPTIONS,
  WORLD_SHOT_PRESETS,
  type AnimationClipId,
  type BackdropId,
  type BdFishSpeciesId,
  type BearObjectId,
  type CameraPresetId,
  type RaccoonObjectId,
  type StudioState,
  type VideoExportSettings,
  type WorldShotId,
} from '../types/studio';

function solveCubicBezier(u: number, x1: number, y1: number, x2: number, y2: number): number {
  const cx = Math.max(0, Math.min(1, u));
  if (cx === 0 || cx === 1) return cx;
  const sampleX = (t: number) => {
    const it = 1 - t;
    return 3 * it * it * t * x1 + 3 * it * t * t * x2 + t * t * t;
  };
  const sampleDX = (t: number) => {
    const it = 1 - t;
    return 3 * it * it * x1 + 6 * it * t * (x2 - x1) + 3 * t * t * (1 - x2);
  };
  const sampleY = (t: number) => {
    const it = 1 - t;
    return 3 * it * it * t * y1 + 3 * it * t * t * y2 + t * t * t;
  };
  let t = cx;
  for (let i = 0; i < 6; i++) {
    const err = sampleX(t) - cx;
    if (Math.abs(err) < 1e-5) break;
    const dx = sampleDX(t);
    if (Math.abs(dx) < 1e-6) break;
    t = Math.max(0, Math.min(1, t - err / dx));
  }
  return sampleY(t);
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

const BACKDROP_CONFIG: Record<
  BackdropId,
  { bg: string; floor: string; isChroma: boolean; shadowOpacity: number }
> = {
  'studio-light': { bg: '#EEF1F5', floor: '#E3E8EF', isChroma: false, shadowOpacity: 0.32 },
  'warm-sand': { bg: '#F4EFE6', floor: '#EAE1D3', isChroma: false, shadowOpacity: 0.34 },
  'slate-dark': { bg: '#151B26', floor: '#1D2534', isChroma: false, shadowOpacity: 0.5 },
  'chroma-green': { bg: '#00B140', floor: '#00B140', isChroma: true, shadowOpacity: 0.22 },
  'chroma-blue': { bg: '#0047BB', floor: '#0047BB', isChroma: true, shadowOpacity: 0.22 },
};

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  hero: { pos: [0.85, 1.25, 2.75], target: [0, 0.92, 0] },
  front: { pos: [0, 1.08, 2.85], target: [0, 0.92, 0] },
  side: { pos: [2.85, 1.08, 0], target: [0, 0.92, 0] },
  back: { pos: [0, 1.08, -2.85], target: [0, 0.92, 0] },
  portrait: { pos: [0.22, 1.48, 1.15], target: [0, 1.42, 0] },
  orbit: { pos: [0.95, 1.22, 2.65], target: [0, 0.92, 0] },
};

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.65)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.24)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class StudioEngine {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private readonly container: HTMLElement;
  private readonly mats: CharacterMaterialLibrary;
  private readonly rig: CharacterRig;
  private readonly world: WasteCycleWorldController;
  private readonly cowCalf: CowAndCalfController;
  private readonly bear: BearController;
  private readonly raccoon: RaccoonController;
  private readonly fish: FishPackController;
  private readonly tiger: TigerController;
  private readonly tigerCub: TigerCubController;
  private readonly goat: GoatController;
  private readonly hilsa: HilsaController;
  private readonly bdFish: BdFishCollectionController;
  private readonly dragonFarm: DragonFarmController;
  private readonly appleDateFarm: AppleDateFarmController;
  private readonly hydroponicRooftop: HydroponicRooftopController;
  private hydroShotClock = 0;
  private readonly machaGoatFarm: MachaGoatFarmController;
  private machaShotClock = 0;
  private readonly rooftopPigeonFarm: RooftopPigeonFarmController;
  private pigeonSceneClock = 0;
  private readonly clips: Record<AnimationClipId, THREE.AnimationClip>;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Record<AnimationClipId, THREE.AnimationAction>;
  private readonly envTexture: THREE.Texture;

  private readonly floorMesh: THREE.Mesh;
  private readonly floorMat: THREE.MeshStandardMaterial;
  private readonly chromaShadowMat: THREE.ShadowMaterial;
  private readonly contactShadowMesh: THREE.Mesh;
  private readonly contactShadowMat: THREE.MeshBasicMaterial;
  private readonly contactShadowTex: THREE.CanvasTexture;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;

  private activeClipId: AnimationClipId = 'idle';
  private activeAction: THREE.AnimationAction;
  private state: StudioState;
  private isDisposed = false;
  private isExporting = false;
  private frameId = 0;
  private lastTimestamp = 0;
  private animElapsed = 0;

  // Camera transition state
  private transitioningCamera = false;
  private useBezierCam = false;
  private camTransitionElapsed = 0;
  private readonly camTransitionDuration = 0.95;
  private camStartPos = new THREE.Vector3(0.85, 1.25, 2.75);
  private ctrlStartPos = new THREE.Vector3(0, 0.92, 0);
  private targetCamPos = new THREE.Vector3(0.85, 1.25, 2.75);
  private targetCtrlPos = new THREE.Vector3(0, 0.92, 0);
  private orbitCameraEnabled = false;

  // Backup during MP4 export
  private savedCamPos = new THREE.Vector3();
  private savedCtrlTarget = new THREE.Vector3();
  private savedAspect = 1;

  // Free-fly keyboard navigation state
  private pressedKeys = new Set<string>();
  private readonly flyForward = new THREE.Vector3();
  private readonly flyRight = new THREE.Vector3();
  private readonly flyUp = new THREE.Vector3(0, 1, 0);

  // Bear pointer raycasting & ragdoll limb drag state
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNDC = new THREE.Vector2();
  private readonly dragPlane = new THREE.Plane();
  private readonly dragHitPoint = new THREE.Vector3();
  private readonly camForward = new THREE.Vector3();
  private isDraggingBear = false;
  private isDraggingRaccoon = false;

  private readonly onContextStatus?: (lost: boolean) => void;

  constructor(
    container: HTMLElement,
    initialState: StudioState,
    onContextStatus?: (lost: boolean) => void
  ) {
    this.container = container;
    this.state = initialState;
    this.onContextStatus = onContextStatus;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 600);
    const heroPreset = CAMERA_PRESETS[initialState.cameraPreset];
    this.camera.position.set(...heroPreset.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...heroPreset.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.5;
    this.controls.maxDistance = 210.0;
    this.controls.minPolarAngle = 0.02;
    this.controls.maxPolarAngle = Math.PI * 0.96;
    this.controls.screenSpacePanning = true;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.transitioningCamera = false;
      this.useBezierCam = false;
      this.orbitCameraEnabled = false;
    });

    // 3-Point Warm/Cool Studio Lighting Rig
    this.hemiLight = new THREE.HemisphereLight('#E6F3FF', '#8B95A5', 0.95);
    this.hemiLight.position.set(0, 8, 0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFF6EA', 1.65);
    this.keyLight.position.set(2.8, 4.4, 3.2);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 14;
    const d = 1.8;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#D8EAFF', 0.85);
    this.rimLight.position.set(-2.5, 2.8, -2.8);
    this.scene.add(this.rimLight);

    // Studio floor & contact shadow grounding
    const floorGeo = new THREE.CircleGeometry(9, 48);
    floorGeo.rotateX(-Math.PI / 2);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: '#E3E8EF',
      roughness: 0.94,
      metalness: 0.0,
    });
    this.chromaShadowMat = new THREE.ShadowMaterial({ opacity: 0.16 });
    this.floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    this.floorMesh.receiveShadow = true;
    this.floorMesh.position.y = 0;
    this.scene.add(this.floorMesh);

    this.contactShadowTex = createContactShadowTexture();
    this.contactShadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.34,
    });
    const csGeo = new THREE.PlaneGeometry(0.95, 0.95);
    csGeo.rotateX(-Math.PI / 2);
    this.contactShadowMesh = new THREE.Mesh(csGeo, this.contactShadowMat);
    this.contactShadowMesh.position.y = 0.003;
    this.scene.add(this.contactShadowMesh);

    // Character Rig, Waste Cycle World & Animations
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.mats = new CharacterMaterialLibrary(initialState.wardrobe, maxAniso);
    this.rig = new CharacterRig(this.mats);
    this.scene.add(this.rig.root);

    this.world = buildWasteCycleWorld();
    this.scene.add(this.world.root);

    this.cowCalf = createFlatCastCowAndCalf(initialState.cow, maxAniso);
    this.scene.add(this.cowCalf.root);

    this.bear = createFlatCastBear(initialState.bear, maxAniso);
    this.scene.add(this.bear.root);

    this.raccoon = createFlatCastRaccoon(initialState.raccoon, maxAniso);
    this.scene.add(this.raccoon.root);

    this.fish = createFlatCastFishPack(initialState.fish, maxAniso);
    this.scene.add(this.fish.root);

    this.tiger = createFlatCastTiger(initialState.tiger, maxAniso);
    this.scene.add(this.tiger.root);

    this.tigerCub = createFlatCastTigerCub(initialState.tigerCub, maxAniso);
    this.scene.add(this.tigerCub.root);

    this.goat = createFlatCastGoat(initialState.goat, maxAniso);
    this.scene.add(this.goat.root);

    this.hilsa = createFlatCastHilsa(initialState.hilsa);
    this.scene.add(this.hilsa.root);

    this.bdFish = createBdFishCollection(initialState.bdFish);
    this.scene.add(this.bdFish.root);

    this.dragonFarm = createDragonFruitFarm(initialState.dragonFarm);
    this.scene.add(this.dragonFarm.root);

    this.appleDateFarm = createAppleDateFarm(initialState.appleDateFarm);
    this.scene.add(this.appleDateFarm.root);

    this.hydroponicRooftop = createHydroponicRooftop(initialState.hydroponicRooftop);
    this.scene.add(this.hydroponicRooftop.root);

    this.machaGoatFarm = createMachaGoatFarm(initialState.machaGoatFarm);
    this.scene.add(this.machaGoatFarm.root);

    this.rooftopPigeonFarm = createRooftopPigeonFarm(initialState.rooftopPigeonFarm);
    this.scene.add(this.rooftopPigeonFarm.root);

    this.clips = createCharacterAnimationClips();
    this.mixer = new THREE.AnimationMixer(this.rig.root);
    this.actions = {} as Record<AnimationClipId, THREE.AnimationAction>;

    (Object.keys(this.clips) as AnimationClipId[]).forEach((id) => {
      const action = this.mixer.clipAction(this.clips[id]);
      action.loop = THREE.LoopRepeat;
      this.actions[id] = action;
    });

    this.activeClipId = initialState.animation;
    this.activeAction = this.actions[this.activeClipId];
    this.activeAction.play();

    this.applyState(initialState, true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);

    this.lastTimestamp = performance.now();
    this.tick();
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'SELECT' ||
        target.tagName === 'TEXTAREA')
    ) {
      return;
    }
    this.pressedKeys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.pressedKeys.delete(e.code);
  };

  private handleWindowBlur = (): void => {
    this.pressedKeys.clear();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.onContextStatus?.(true);
  };

  private handleContextRestored = (): void => {
    this.onContextStatus?.(false);
  };

  private updatePointerNDC(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if ((this.state.mode !== 'bear' && this.state.mode !== 'raccoon') || e.button !== 0 || this.isExporting) return;

    this.updatePointerNDC(e);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    if (this.state.mode === 'raccoon') {
      const hits = this.raycaster.intersectObjects(this.raccoon.pickableMeshes, true);
      if (hits.length === 0) return;
      const hit = hits[0];
      let curr: THREE.Object3D | null = hit.object;
      let partName: string | undefined;
      while (curr) {
        if (typeof curr.userData?.raccoonPart === 'string') {
          partName = curr.userData.raccoonPart as string;
          break;
        }
        curr = curr.parent;
      }
      if (!partName) return;
      if (partName.startsWith('prop:')) {
        this.raccoon.pushObject(partName.slice(5) as RaccoonObjectId);
        return;
      }
      if (this.state.raccoon.ragdollEnabled) {
        this.camera.getWorldDirection(this.camForward);
        this.dragPlane.setFromNormalAndCoplanarPoint(this.camForward, hit.point);
        this.raccoon.startDrag(partName, hit.point);
        this.isDraggingRaccoon = true;
        this.controls.enabled = false;
        this.transitioningCamera = false;
        this.orbitCameraEnabled = false;
      } else {
        const impulseDir = this.raycaster.ray.direction.clone();
        impulseDir.y = Math.max(impulseDir.y + 0.35, 0.25);
        impulseDir.normalize();
        this.raccoon.poke(impulseDir, 1.0, partName);
      }
      return;
    }

    const hits = this.raycaster.intersectObjects(this.bear.pickableMeshes, true);
    if (hits.length === 0) return;

    const hit = hits[0];
    let curr: THREE.Object3D | null = hit.object;
    let partName: string | undefined;
    while (curr) {
      if (typeof curr.userData?.bearPart === 'string') {
        partName = curr.userData.bearPart as string;
        break;
      }
      curr = curr.parent;
    }
    if (!partName) return;

    if (partName.startsWith('prop:')) {
      const propId = partName.slice(5) as BearObjectId;
      this.bear.pushObject(propId);
      return;
    }

    if (this.state.bear.ragdollEnabled) {
      this.camera.getWorldDirection(this.camForward);
      this.dragPlane.setFromNormalAndCoplanarPoint(this.camForward, hit.point);
      this.bear.startDrag(partName, hit.point);
      this.isDraggingBear = true;
      this.controls.enabled = false;
      this.transitioningCamera = false;
      this.orbitCameraEnabled = false;
    } else {
      const impulseDir = this.raycaster.ray.direction.clone();
      impulseDir.y = Math.max(impulseDir.y + 0.35, 0.25);
      impulseDir.normalize();
      this.bear.poke(impulseDir, 1.0, partName);
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    this.updatePointerNDC(e);
    if (this.state.mode === 'bear') {
      this.bear.setLookTarget(this.pointerNDC.x, this.pointerNDC.y);
    } else if (this.state.mode === 'raccoon') {
      this.raccoon.setLookTarget(this.pointerNDC.x, this.pointerNDC.y);
    }
    if (this.isDraggingBear) {
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      if (this.raycaster.ray.intersectPlane(this.dragPlane, this.dragHitPoint)) {
        this.bear.moveDrag(this.dragHitPoint);
      }
    } else if (this.isDraggingRaccoon) {
      this.raycaster.setFromCamera(this.pointerNDC, this.camera);
      if (this.raycaster.ray.intersectPlane(this.dragPlane, this.dragHitPoint)) {
        this.raccoon.moveDrag(this.dragHitPoint);
      }
    }
  };

  private handlePointerUp = (): void => {
    if (this.isDraggingBear) {
      this.isDraggingBear = false;
      this.bear.endDrag();
      this.controls.enabled = true;
    }
    if (this.isDraggingRaccoon) {
      this.isDraggingRaccoon = false;
      this.raccoon.endDrag();
      this.controls.enabled = true;
    }
  };

  public handleResize = (): void => {
    if (this.isDisposed || this.isExporting) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  };

  public applyState(next: StudioState, immediate = false): void {
    const prev = this.state;
    this.state = next;

    this.rig.applyWardrobe(next.wardrobe);
    this.rig.setExpression(next.expression);
    this.rig.setHandGestures(next.leftHand, next.rightHand);
    this.rig.setStoolVisible(next.animation === 'sit');
    if (immediate) {
      this.rig.snapHandGestures();
    }

    if (next.animation !== this.activeClipId) {
      const nextAction = this.actions[next.animation];
      nextAction.reset();
      nextAction.setEffectiveTimeScale(1);
      nextAction.setEffectiveWeight(1);
      nextAction.play();
      if (immediate) {
        this.activeAction.stop();
      } else {
        this.activeAction.crossFadeTo(nextAction, 0.28, false);
      }
      this.activeAction = nextAction;
      this.activeClipId = next.animation;
    }

    const isWorld = next.mode === 'world';
    const isCow = next.mode === 'cow-calf';
    const isBear = next.mode === 'bear';
    const isRaccoon = next.mode === 'raccoon';
    const isFish = next.mode === 'fish';
    const isTiger = next.mode === 'tiger';
    const isTigerCub = next.mode === 'tiger-cub';
    const isGoat = next.mode === 'goat';
    const isHilsa = next.mode === 'hilsa';
    const isBdFish = next.mode === 'bd-fish';
    const isDragonFarm = next.mode === 'dragon-farm';
    const isAppleDate = next.mode === 'apple-date-farm';
    const isHydro = next.mode === 'hydroponic-rooftop';
    const isMacha = next.mode === 'macha-goat-farm';
    const isPigeon = next.mode === 'rooftop-pigeon-farm';

    this.world.root.visible = isWorld;
    this.rig.root.visible =
      !isCow && !isBear && !isRaccoon && !isFish && !isTiger && !isTigerCub && !isGoat && !isHilsa && !isBdFish && !isDragonFarm && !isAppleDate && !isHydro && !isMacha && !isPigeon;
    this.cowCalf.root.visible = isCow;
    this.bear.root.visible = isBear;
    this.raccoon.root.visible = isRaccoon;
    this.fish.root.visible = isFish;
    this.tiger.root.visible = isTiger;
    this.tigerCub.root.visible = isTigerCub;
    this.goat.root.visible = isGoat;
    this.hilsa.root.visible = isHilsa;
    this.bdFish.root.visible = isBdFish;
    this.dragonFarm.root.visible = isDragonFarm;
    this.appleDateFarm.root.visible = isAppleDate;
    this.hydroponicRooftop.root.visible = isHydro;
    this.machaGoatFarm.root.visible = isMacha;
    this.rooftopPigeonFarm.root.visible = isPigeon;
    this.floorMesh.visible =
      !isWorld &&
      !isFish &&
      !isHilsa &&
      !isBdFish &&
      !isDragonFarm &&
      !isAppleDate &&
      !isHydro &&
      !isMacha &&
      !isPigeon &&
      !(isTiger && next.tiger.showJungle) &&
      !(isTigerCub && next.tigerCub.showMeadow) &&
      !(isGoat && next.goat.showPasture);
    this.contactShadowMesh.visible =
      !isWorld && !isCow && !isBear && !isRaccoon && !isFish && !isTiger && !isTigerCub && !isGoat && !isHilsa && !isBdFish && !isDragonFarm && !isAppleDate && !isHydro && !isMacha && !isPigeon;

    // Crisp Cinema 4D / Blender isometric FOV in dragon-farm mode; 36° cinematic bright framing in apple-date-farm; 44°/46° safe-zone framing in vertical shorts
    const desiredFov = isDragonFarm ? 30 : isAppleDate ? 36 : isHydro || isPigeon ? 44 : isMacha ? 46 : 40;
    if (this.camera.fov !== desiredFov) {
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }

    this.renderer.toneMapping =
      isWorld ||
      (isBear && next.bear.shadingMode === 'toon') ||
      (isRaccoon && next.raccoon.shadingMode === 'toon') ||
      (isFish && next.fish.shadingMode === 'toon') ||
      (isTiger && next.tiger.shadingMode === 'toon') ||
      (isTigerCub && next.tigerCub.shadingMode === 'toon') ||
      (isGoat && next.goat.shadingMode === 'toon') ||
      (isHilsa && next.hilsa.shadingMode === 'flat-vector') ||
      (isBdFish && next.bdFish.shadingMode === 'cel-matte') ||
      (isDragonFarm && next.dragonFarm.shadingMode === 'flat-cel')
        ? THREE.NoToneMapping
        : THREE.ACESFilmicToneMapping;
    this.controls.minDistance = isWorld ? 0.5 : isCow ? 1.2 : isBear ? 1.2 : isRaccoon ? 0.95 : isFish ? 1.0 : isDragonFarm ? 1.8 : isAppleDate ? 1.4 : isHydro ? 0.85 : isPigeon ? 0.9 : isMacha ? 2.2 : isBdFish ? 0.35 : isHilsa ? 0.85 : isTiger ? 1.15 : isTigerCub ? 0.8 : isGoat ? 1.05 : 0.9;
    this.controls.maxDistance = isWorld ? 210.0 : isCow ? 12.0 : isBear ? 10.0 : isRaccoon ? 9.5 : isFish ? 22.0 : isDragonFarm ? 88.0 : isAppleDate ? 220.0 : isHydro ? 68.0 : isPigeon ? 58.0 : isMacha ? 72.0 : isBdFish ? 14.0 : isHilsa ? 10.5 : isTiger ? 11.5 : isTigerCub ? 9.5 : isGoat ? 11.5 : 6.0;
    this.controls.minPolarAngle = isWorld || isFish || isHilsa || isBdFish ? 0.04 : isDragonFarm || isAppleDate || isHydro || isMacha || isPigeon ? 0.14 : 0.12;
    this.controls.maxPolarAngle = isWorld || isFish || isHilsa || isBdFish ? Math.PI * 0.96 : isAppleDate ? Math.PI * 0.49 : isHydro || isMacha || isPigeon ? Math.PI * 0.52 : isDragonFarm ? Math.PI * 0.48 : Math.PI * 0.56;
    this.controls.screenSpacePanning = isWorld || isFish || isHilsa || isBdFish || isDragonFarm || isAppleDate || isHydro || isMacha || isPigeon;
    this.controls.panSpeed = isWorld ? 1.25 : 0.85;
    this.controls.zoomSpeed = isWorld ? 1.35 : 1.0;

    if (!isBear && this.isDraggingBear) {
      this.isDraggingBear = false;
      this.bear.endDrag();
      this.controls.enabled = true;
    }
    if (!isRaccoon && this.isDraggingRaccoon) {
      this.isDraggingRaccoon = false;
      this.raccoon.endDrag();
      this.controls.enabled = true;
    }

    this.cowCalf.applyConfig(next.cow);
    this.bear.applyConfig(next.bear);
    this.raccoon.applyConfig(next.raccoon);
    this.fish.applyConfig(next.fish);
    this.tiger.applyConfig(next.tiger);
    this.tigerCub.applyConfig(next.tigerCub);
    this.goat.applyConfig(next.goat);
    this.hilsa.applyConfig(next.hilsa);
    this.bdFish.applyConfig(next.bdFish);
    this.dragonFarm.applyConfig(next.dragonFarm);
    this.appleDateFarm.applyConfig(next.appleDateFarm);
    this.hydroponicRooftop.applyConfig(next.hydroponicRooftop);
    this.machaGoatFarm.applyConfig(next.machaGoatFarm);
    this.rooftopPigeonFarm.applyConfig(next.rooftopPigeonFarm);

    if (!isDragonFarm && !isAppleDate && !isHydro && !isMacha && !isPigeon) {
      this.keyLight.color.set('#FFF6EA');
      this.hemiLight.color.set('#E6F3FF');
      this.hemiLight.groundColor.set('#8B95A5');
      this.hemiLight.intensity = 0.95;
      this.rimLight.color.set('#D8EAFF');
      this.rimLight.intensity = 0.85;
      this.rimLight.position.set(-2.5, 2.8, -2.8);
    }

    if (isWorld) {
      this.world.setGroupVisibility(next.visibleWorldGroups);
      const anchor = this.world.anchors[next.worldAnchor];
      if (anchor) {
        anchor.getWorldPosition(_vec3A);
        this.rig.root.position.copy(_vec3A);
        this.rig.root.rotation.set(0, anchor.rotation.y, 0);
      }
      this.keyLight.position.set(28, 48, 34);
      this.keyLight.shadow.camera.far = 175;
      const d = 68;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.camera.updateProjectionMatrix();
    } else if (isCow) {
      this.keyLight.position.set(4.5, 6.2, 4.8);
      this.keyLight.shadow.camera.far = 20;
      const d = 3.6;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.camera.updateProjectionMatrix();
    } else if (isDragonFarm) {
      const mood =
        DRAGON_FARM_MOOD_OPTIONS.find((m) => m.id === next.dragonFarm.mood) ??
        DRAGON_FARM_MOOD_OPTIONS[0];
      this.keyLight.color.set(mood.keyHex);
      this.keyLight.intensity = mood.keyIntensity;
      this.keyLight.position.set(-18.0, 15.0, -22.0);
      this.keyLight.shadow.camera.far = 68;
      const d = 18.0;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.camera.updateProjectionMatrix();
      this.hemiLight.color.set(mood.hemiSkyHex);
      this.hemiLight.groundColor.set(mood.hemiGroundHex);
      this.hemiLight.intensity = mood.hemiIntensity;
      this.rimLight.color.set('#D8EAFF');
      this.rimLight.intensity = 0.72;
      this.rimLight.position.set(16.0, 10.0, 18.0);
    } else if (isAppleDate) {
      const weather =
        APPLE_DATE_WEATHER_OPTIONS.find((w) => w.id === next.appleDateFarm.weather) ??
        APPLE_DATE_WEATHER_OPTIONS[0];
      this.keyLight.color.set(weather.keyHex);
      this.keyLight.intensity = weather.keyIntensity;
      if (weather.id === 'golden-hour') {
        this.keyLight.position.set(-60.0, 18.0, -42.0);
      } else {
        this.keyLight.position.set(-36.0, 48.0, 32.0);
      }
      this.keyLight.shadow.camera.far = 165;
      const d = 56.0;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.camera.updateProjectionMatrix();
      this.hemiLight.color.set(weather.hemiSkyHex);
      this.hemiLight.groundColor.set(weather.hemiGroundHex);
      this.hemiLight.intensity = weather.hemiIntensity;
      this.rimLight.color.set(weather.rimHex);
      this.rimLight.intensity = weather.rimIntensity;
      this.rimLight.position.set(42.0, 22.0, -34.0);
    } else if (isHydro) {
      // Bright balanced daytime sunlight + cool sky-blue shadows for crisp depth separation
      this.keyLight.color.set('#FFF6E3');
      this.keyLight.intensity = 2.05;
      this.keyLight.position.set(8.5, 13.5, 10.5);
      this.keyLight.shadow.camera.far = 58;
      const d = 16.5;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.camera.updateProjectionMatrix();
      this.hemiLight.color.set('#9CD6FF');
      this.hemiLight.groundColor.set('#7BA2B8');
      this.hemiLight.intensity = 1.22;
      this.rimLight.color.set('#CBE8FF');
      this.rimLight.intensity = 0.65;
      this.rimLight.position.set(-9.0, 7.5, -10.0);
    } else if (isMacha) {
      const isRain = next.machaGoatFarm.weather === 'monsoon';
      this.keyLight.color.set(isRain ? '#E6F1FA' : '#FFF6E0');
      this.keyLight.intensity = isRain ? 1.55 : 2.0;
      this.keyLight.position.set(11.5, 18.0, 14.0);
      this.keyLight.shadow.camera.far = 72;
      const d = 22.0;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.camera.updateProjectionMatrix();
      this.hemiLight.color.set(isRain ? '#C4D7E6' : '#9FD8FF');
      this.hemiLight.groundColor.set(isRain ? '#788B96' : '#8BAE6E');
      this.hemiLight.intensity = isRain ? 1.38 : 1.18;
      this.rimLight.color.set('#D6EDFF');
      this.rimLight.intensity = 0.62;
      this.rimLight.position.set(-14.0, 9.0, -12.0);
    } else if (isPigeon) {
      const isGolden = next.rooftopPigeonFarm.lighting === 'golden-hour';
      this.keyLight.color.set(isGolden ? '#FFD09A' : '#FFF8E6');
      this.keyLight.intensity = isGolden ? 2.15 : 1.95;
      this.keyLight.position.set(isGolden ? -12.0 : 10.5, isGolden ? 9.5 : 17.0, isGolden ? 11.0 : 13.0);
      this.keyLight.shadow.camera.far = 68;
      const d = 18.0;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.camera.updateProjectionMatrix();
      this.hemiLight.color.set(isGolden ? '#FFD8B0' : '#9AD8FF');
      this.hemiLight.groundColor.set(isGolden ? '#B68A6E' : '#8BA4B8');
      this.hemiLight.intensity = isGolden ? 1.15 : 1.25;
      this.rimLight.color.set(isGolden ? '#FFC996' : '#CCE9FF');
      this.rimLight.intensity = isGolden ? 0.85 : 0.65;
      this.rimLight.position.set(isGolden ? 11.0 : -11.0, 8.0, -10.0);
    } else if (isBear || isRaccoon || isTiger || isTigerCub || isGoat || isHilsa || isBdFish) {
      this.keyLight.position.set(3.8, 5.6, 4.2);
      this.keyLight.shadow.camera.far = 22;
      const d = isRaccoon ? 3.2 : isTiger ? 3.6 : isGoat ? 3.4 : isHilsa ? 2.8 : isBdFish ? 4.4 : isTigerCub ? 2.6 : 2.8;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.camera.updateProjectionMatrix();
    } else if (isFish) {
      this.keyLight.position.set(4.2, 6.8, 5.5);
      this.keyLight.shadow.camera.far = 26;
      const d = 5.5;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.camera.updateProjectionMatrix();
    } else {
      this.rig.root.position.set(0, 0, 0);
      this.rig.root.rotation.set(0, 0, 0);
      this.keyLight.position.set(2.8, 4.4, 3.2);
      this.keyLight.shadow.camera.far = 14;
      const d = 1.8;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.camera.updateProjectionMatrix();
    }

    const sx = this.rig.root.scale.x;
    this.contactShadowMesh.scale.set(sx, 1, sx);

    if (
      immediate ||
      next.backdrop !== prev.backdrop ||
      next.mode !== prev.mode ||
      next.fish.showPond !== prev.fish.showPond ||
      next.tiger.showJungle !== prev.tiger.showJungle ||
      next.tigerCub.showMeadow !== prev.tigerCub.showMeadow ||
      next.goat.showPasture !== prev.goat.showPasture ||
      next.hilsa.showParticles !== prev.hilsa.showParticles ||
      next.hilsa.showUnderwater !== prev.hilsa.showUnderwater ||
      next.hilsa.waterMode !== prev.hilsa.waterMode ||
      next.bdFish.showWaterTint !== prev.bdFish.showWaterTint ||
      next.dragonFarm.mood !== prev.dragonFarm.mood ||
      next.appleDateFarm.weather !== prev.appleDateFarm.weather ||
      next.appleDateFarm.environment !== prev.appleDateFarm.environment
    ) {
      this.applyBackdrop(next.backdrop);
    }

    const characterChanged = next.wardrobe.characterId !== prev.wardrobe.characterId;
    if (isWorld) {
      if (immediate || next.mode !== prev.mode || next.worldShot !== prev.worldShot) {
        const shot = WORLD_SHOT_PRESETS.find((s) => s.id === next.worldShot) ?? WORLD_SHOT_PRESETS[0];
        this.targetCamPos.set(...shot.cameraPos);
        this.targetCtrlPos.set(...shot.cameraTarget);
        this.orbitCameraEnabled = false;
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
        } else {
          this.transitioningCamera = true;
        }
      }
    } else if (isCow) {
      if (immediate || next.mode !== prev.mode || next.cameraPreset !== prev.cameraPreset) {
        const cp = next.cameraPreset;
        if (cp === 'front') {
          this.targetCamPos.set(0.08, 1.32, 4.35);
          this.targetCtrlPos.set(0.08, 0.72, 0.08);
        } else if (cp === 'side') {
          this.targetCamPos.set(4.15, 1.25, 0.08);
          this.targetCtrlPos.set(0.0, 0.74, 0.08);
        } else if (cp === 'back') {
          this.targetCamPos.set(0.08, 1.35, -4.35);
          this.targetCtrlPos.set(0.08, 0.72, 0.08);
        } else if (cp === 'portrait') {
          this.targetCamPos.set(1.15, 1.38, 2.2);
          this.targetCtrlPos.set(0.05, 0.96, 0.65);
        } else {
          this.targetCamPos.set(2.55, 1.55, 3.65);
          this.targetCtrlPos.set(0.08, 0.74, 0.08);
        }
        this.orbitCameraEnabled = cp === 'orbit';
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
        } else {
          this.transitioningCamera = true;
        }
      }
    } else if (isBear) {
      if (immediate || next.mode !== prev.mode || next.cameraPreset !== prev.cameraPreset) {
        const cp = next.cameraPreset;
        if (cp === 'front') {
          this.targetCamPos.set(0.05, 1.18, 3.65);
          this.targetCtrlPos.set(0, 0.78, 0.12);
        } else if (cp === 'side') {
          this.targetCamPos.set(3.55, 1.08, 0.08);
          this.targetCtrlPos.set(0, 0.76, 0.08);
        } else if (cp === 'back') {
          this.targetCamPos.set(0.05, 1.25, -3.65);
          this.targetCtrlPos.set(0, 0.78, 0.05);
        } else if (cp === 'portrait') {
          this.targetCamPos.set(0.55, 1.22, 2.05);
          this.targetCtrlPos.set(0, 1.02, 0.78);
        } else {
          this.targetCamPos.set(2.35, 1.52, 3.05);
          this.targetCtrlPos.set(0, 0.74, 0.12);
        }
        this.orbitCameraEnabled = cp === 'orbit';
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
        } else {
          this.transitioningCamera = true;
        }
      }
    } else if (isRaccoon) {
      if (immediate || next.mode !== prev.mode || next.cameraPreset !== prev.cameraPreset) {
        const cp = next.cameraPreset;
        if (cp === 'front') {
          this.targetCamPos.set(0.05, 1.02, 3.05);
          this.targetCtrlPos.set(0, 0.62, 0.05);
        } else if (cp === 'side') {
          this.targetCamPos.set(3.05, 0.96, 0.0);
          this.targetCtrlPos.set(0, 0.60, -0.05);
        } else if (cp === 'back') {
          this.targetCamPos.set(0.05, 1.12, -3.15);
          this.targetCtrlPos.set(0, 0.62, -0.1);
        } else if (cp === 'portrait') {
          this.targetCamPos.set(0.45, 1.02, 1.88);
          this.targetCtrlPos.set(0, 0.78, 0.72);
        } else {
          this.targetCamPos.set(2.05, 1.32, 2.65);
          this.targetCtrlPos.set(0, 0.60, 0.02);
        }
        this.orbitCameraEnabled = cp === 'orbit';
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
        } else {
          this.transitioningCamera = true;
        }
      }
    } else if (isTiger) {
      if (immediate || next.mode !== prev.mode || next.cameraPreset !== prev.cameraPreset) {
        const cp = next.cameraPreset;
        if (cp === 'front') {
          this.targetCamPos.set(0.0, 0.78, 3.05);
          this.targetCtrlPos.set(0, 0.56, 0.10);
        } else if (cp === 'side') {
          this.targetCamPos.set(3.25, 0.66, -0.06);
          this.targetCtrlPos.set(0, 0.55, -0.06);
        } else if (cp === 'back') {
          this.targetCamPos.set(0.0, 0.88, -3.55);
          this.targetCtrlPos.set(0, 0.56, -0.15);
        } else if (cp === 'portrait') {
          this.targetCamPos.set(0.58, 0.88, 1.72);
          this.targetCtrlPos.set(0, 0.80, 0.80);
        } else {
          this.targetCamPos.set(2.15, 0.92, 2.75);
          this.targetCtrlPos.set(0, 0.56, 0.02);
        }
        this.orbitCameraEnabled = cp === 'orbit';
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
        } else {
          this.transitioningCamera = true;
        }
      }
    } else if (isTigerCub) {
      if (immediate || next.mode !== prev.mode || next.cameraPreset !== prev.cameraPreset) {
        const cp = next.cameraPreset;
        if (cp === 'front') {
          this.targetCamPos.set(0.0, 0.64, 2.35);
          this.targetCtrlPos.set(0, 0.44, 0.08);
        } else if (cp === 'side') {
          this.targetCamPos.set(2.55, 0.58, -0.04);
          this.targetCtrlPos.set(0, 0.44, -0.04);
        } else if (cp === 'back') {
          this.targetCamPos.set(0.0, 0.72, -2.75);
          this.targetCtrlPos.set(0, 0.44, -0.10);
        } else if (cp === 'portrait') {
          this.targetCamPos.set(0.42, 0.66, 1.38);
          this.targetCtrlPos.set(0, 0.55, 0.56);
        } else {
          this.targetCamPos.set(1.65, 0.80, 2.25);
          this.targetCtrlPos.set(0, 0.44, 0.04);
        }
        this.orbitCameraEnabled = cp === 'orbit';
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
        } else {
          this.transitioningCamera = true;
        }
      }
    } else if (isGoat) {
      if (immediate || next.mode !== prev.mode || next.cameraPreset !== prev.cameraPreset) {
        const cp = next.cameraPreset;
        if (cp === 'front') {
          this.targetCamPos.set(0.0, 0.92, 3.35);
          this.targetCtrlPos.set(0, 0.58, 0.08);
        } else if (cp === 'side') {
          this.targetCamPos.set(3.45, 0.85, 0.06);
          this.targetCtrlPos.set(0, 0.58, 0.06);
        } else if (cp === 'back') {
          this.targetCamPos.set(0.0, 0.98, -3.45);
          this.targetCtrlPos.set(0, 0.58, -0.04);
        } else if (cp === 'portrait') {
          this.targetCamPos.set(0.75, 1.15, 1.65);
          this.targetCtrlPos.set(0, 0.96, 0.62);
        } else {
          this.targetCamPos.set(-2.05, 1.12, 2.75);
          this.targetCtrlPos.set(0.02, 0.58, 0.08);
        }
        this.orbitCameraEnabled = cp === 'orbit';
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
        } else {
          this.transitioningCamera = true;
        }
      }
    } else if (isHilsa) {
      if (
        immediate ||
        next.mode !== prev.mode ||
        next.cameraPreset !== prev.cameraPreset ||
        next.hilsa.showSchool !== prev.hilsa.showSchool
      ) {
        const cp = next.cameraPreset;
        const schoolPull = next.hilsa.showSchool ? 1.65 : 1.0;
        if (cp === 'front') {
          this.targetCamPos.set(0.0, 0.62, 2.45 * schoolPull);
          this.targetCtrlPos.set(0, 0.58, 0.25);
        } else if (cp === 'side') {
          this.targetCamPos.set(2.95 * schoolPull, 0.62, -0.02);
          this.targetCtrlPos.set(0, 0.58, -0.02);
        } else if (cp === 'back') {
          this.targetCamPos.set(0.0, 0.68, -2.65 * schoolPull);
          this.targetCtrlPos.set(0, 0.58, -0.06);
        } else if (cp === 'portrait') {
          this.targetCamPos.set(0.92, 0.68, 1.24);
          this.targetCtrlPos.set(0, 0.58, 0.64);
        } else {
          this.targetCamPos.set(2.55 * schoolPull, 0.92, 1.95 * schoolPull);
          this.targetCtrlPos.set(0, 0.58, next.hilsa.showSchool ? -0.65 : -0.02);
        }
        this.orbitCameraEnabled = cp === 'orbit';
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
        } else {
          this.transitioningCamera = true;
        }
      }
    } else if (isDragonFarm) {
      const farmViewChanged = next.dragonFarm.view !== prev.dragonFarm.view;
      if (
        immediate ||
        next.mode !== prev.mode ||
        next.cameraPreset !== prev.cameraPreset ||
        farmViewChanged
      ) {
        const fv = next.dragonFarm.view;
        const cp = next.cameraPreset;
        if (fv === 'farmer') {
          this.targetCamPos.set(3.45, 2.65, 9.55);
          this.targetCtrlPos.set(-0.22, 1.45, 4.95);
        } else if (fv === 'row') {
          this.targetCamPos.set(-0.15, 2.95, 16.5);
          this.targetCtrlPos.set(0.0, 1.85, -18.0);
        } else if (fv === 'overhead') {
          this.targetCamPos.set(0.0, 32.0, 26.0);
          this.targetCtrlPos.set(0.0, 1.0, -12.0);
        } else if (cp === 'front') {
          this.targetCamPos.set(0.0, 10.5, 29.0);
          this.targetCtrlPos.set(0.0, 1.6, -8.0);
        } else if (cp === 'side') {
          this.targetCamPos.set(28.0, 9.2, -2.0);
          this.targetCtrlPos.set(0.0, 1.6, -6.0);
        } else if (cp === 'back') {
          this.targetCamPos.set(0.0, 10.8, -32.0);
          this.targetCtrlPos.set(0.0, 1.6, 2.0);
        } else if (cp === 'portrait') {
          this.targetCamPos.set(3.15, 2.55, 9.25);
          this.targetCtrlPos.set(-0.15, 1.45, 4.95);
        } else {
          // Sweeping Cinema 4D isometric 16:9 vista framing miles of glowing orchard rows!
          this.targetCamPos.set(20.5, 12.6, 22.8);
          this.targetCtrlPos.set(-1.5, 1.4, -7.5);
        }
        this.orbitCameraEnabled = cp === 'orbit';
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
          this.useBezierCam = false;
        } else {
          this.transitioningCamera = true;
          this.useBezierCam = false;
        }
      }
    } else if (isAppleDate) {
      const focusChanged = next.appleDateFarm.focus !== prev.appleDateFarm.focus;
      const envChanged = next.appleDateFarm.environment !== prev.appleDateFarm.environment;
      if (
        immediate ||
        next.mode !== prev.mode ||
        next.cameraPreset !== prev.cameraPreset ||
        focusChanged ||
        (envChanged && next.appleDateFarm.focus === 'farm')
      ) {
        const focus = next.appleDateFarm.focus;
        const env = next.appleDateFarm.environment;
        const cp = next.cameraPreset;
        if (focus === 'fruits') {
          this.targetCamPos.set(0.25, 1.42, 3.65);
          this.targetCtrlPos.set(0.0, 0.72, 0.05);
        } else if (focus === 'trees') {
          this.targetCamPos.set(0.6, 3.8, 12.6);
          this.targetCtrlPos.set(0.0, 2.75, 0.0);
        } else if (cp === 'front') {
          this.targetCamPos.set(0.0, 25.0, 74.0);
          this.targetCtrlPos.set(0.0, 1.5, -20.0);
        } else if (cp === 'side') {
          this.targetCamPos.set(82.0, 24.0, -18.0);
          this.targetCtrlPos.set(0.0, 1.8, -22.0);
        } else if (cp === 'back') {
          this.targetCamPos.set(0.0, 27.0, -108.0);
          this.targetCtrlPos.set(0.0, 1.8, -8.0);
        } else if (cp === 'portrait') {
          this.targetCamPos.set(0.25, 1.42, 3.65);
          this.targetCtrlPos.set(0.0, 0.72, 0.05);
        } else if (env === 'kashmir' || env === 'desert') {
          this.targetCamPos.set(18.0, 17.5, 44.0);
          this.targetCtrlPos.set(0.0, 3.0, -22.0);
        } else {
          this.targetCamPos.set(26.0, 28.0, 68.0);
          this.targetCtrlPos.set(0.0, 1.5, -18.0);
        }
        this.orbitCameraEnabled = cp === 'orbit';
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
          this.useBezierCam = false;
        } else {
          this.camStartPos.copy(this.camera.position);
          this.ctrlStartPos.copy(this.controls.target);
          this.camTransitionElapsed = 0;
          this.useBezierCam = true;
          this.transitioningCamera = true;
        }
      }
    } else if (isHydro) {
      const shotChanged = next.hydroponicRooftop.shot !== prev.hydroponicRooftop.shot;
      if (immediate || next.mode !== prev.mode || shotChanged || next.cameraPreset !== prev.cameraPreset) {
        this.hydroShotClock = 0;
        const camPose = this.hydroponicRooftop.getShotCamera(next.hydroponicRooftop.shot, 0);
        this.targetCamPos.copy(camPose.pos);
        this.targetCtrlPos.copy(camPose.target);
        if (this.camera.fov !== camPose.fov) {
          this.camera.fov = camPose.fov;
          this.camera.updateProjectionMatrix();
        }
        this.orbitCameraEnabled = next.cameraPreset === 'orbit';
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
          this.useBezierCam = false;
        } else {
          this.camStartPos.copy(this.camera.position);
          this.ctrlStartPos.copy(this.controls.target);
          this.camTransitionElapsed = 0;
          this.useBezierCam = true;
          this.transitioningCamera = true;
        }
      }
    } else if (isMacha) {
      const shotChanged = next.machaGoatFarm.shot !== prev.machaGoatFarm.shot;
      if (immediate || next.mode !== prev.mode || shotChanged || next.cameraPreset !== prev.cameraPreset) {
        this.machaShotClock = 0;
        this.machaGoatFarm.setShotProgress(next.machaGoatFarm.shot, 0);
        const camPose = this.machaGoatFarm.getShotCamera(next.machaGoatFarm.shot, 0);
        this.targetCamPos.copy(camPose.position);
        this.targetCtrlPos.copy(camPose.target);
        if (this.camera.fov !== camPose.fov) {
          this.camera.fov = camPose.fov;
          this.camera.updateProjectionMatrix();
        }
        this.orbitCameraEnabled = next.cameraPreset === 'orbit';
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
          this.useBezierCam = false;
        } else {
          this.camStartPos.copy(this.camera.position);
          this.ctrlStartPos.copy(this.controls.target);
          this.camTransitionElapsed = 0;
          this.useBezierCam = true;
          this.transitioningCamera = true;
        }
      }
    } else if (isPigeon) {
      const sceneChanged = next.rooftopPigeonFarm.scene !== prev.rooftopPigeonFarm.scene;
      if (immediate || next.mode !== prev.mode || sceneChanged || next.cameraPreset !== prev.cameraPreset) {
        this.pigeonSceneClock = 0;
        this.rooftopPigeonFarm.setSceneProgress(next.rooftopPigeonFarm.scene, 0);
        const camPose = this.rooftopPigeonFarm.getSceneCamera(next.rooftopPigeonFarm.scene, 0);
        this.targetCamPos.copy(camPose.position);
        this.targetCtrlPos.copy(camPose.target);
        if (this.camera.fov !== camPose.fov) {
          this.camera.fov = camPose.fov;
          this.camera.updateProjectionMatrix();
        }
        this.orbitCameraEnabled = next.cameraPreset === 'orbit';
        if (immediate || camPose.instantCut) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
          this.useBezierCam = false;
        } else {
          this.camStartPos.copy(this.camera.position);
          this.ctrlStartPos.copy(this.controls.target);
          this.camTransitionElapsed = 0;
          this.useBezierCam = true;
          this.transitioningCamera = true;
        }
      }
    } else if (isBdFish) {
      const viewChanged = next.bdFish.viewMode !== prev.bdFish.viewMode;
      const speciesChanged =
        next.bdFish.viewMode === 'single' &&
        next.bdFish.selectedSpecies !== prev.bdFish.selectedSpecies;
      if (
        immediate ||
        next.mode !== prev.mode ||
        next.cameraPreset !== prev.cameraPreset ||
        viewChanged ||
        speciesChanged
      ) {
        const cp = next.cameraPreset;
        const vm = next.bdFish.viewMode;
        if (vm === 'single') {
          const dist = this.bdFish.getSpeciesRecommendedDistance(next.bdFish.selectedSpecies);
          if (cp === 'front') {
            this.targetCamPos.set(0, dist * 0.14, dist * 1.05);
          } else if (cp === 'side') {
            this.targetCamPos.set(dist * 1.12, dist * 0.08, 0);
          } else if (cp === 'back') {
            this.targetCamPos.set(0, dist * 0.16, -dist * 1.10);
          } else if (cp === 'portrait') {
            this.targetCamPos.set(dist * 0.45, dist * 0.18, dist * 0.62);
          } else {
            this.targetCamPos.set(dist * 0.92, dist * 0.34, dist * 0.72);
          }
          this.targetCtrlPos.set(0, 0.02, 0);
        } else {
          const pull = vm === 'school' ? 1.12 : 1.0;
          if (cp === 'front') {
            this.targetCamPos.set(0, 0.55 * pull, 4.5 * pull);
          } else if (cp === 'side') {
            this.targetCamPos.set(4.8 * pull, 0.62 * pull, 0.2);
          } else if (cp === 'back') {
            this.targetCamPos.set(0, 0.72 * pull, -4.6 * pull);
          } else if (cp === 'portrait') {
            this.targetCamPos.set(1.9, 0.55, 2.2);
          } else {
            this.targetCamPos.set(3.45 * pull, 1.38 * pull, 3.25 * pull);
          }
          this.targetCtrlPos.set(0.08, 0.16, 0.08);
        }
        this.orbitCameraEnabled = cp === 'orbit';
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
        } else {
          this.transitioningCamera = true;
        }
      }
    } else if (isFish) {
      const fishViewChanged = next.fish.viewMode !== prev.fish.viewMode;
      const fishLeapChanged =
        (next.fish.animation === 'leap') !== (prev.fish.animation === 'leap');
      if (
        immediate ||
        next.mode !== prev.mode ||
        next.cameraPreset !== prev.cameraPreset ||
        fishViewChanged ||
        fishLeapChanged
      ) {
        const vm = next.fish.viewMode;
        const cp = next.cameraPreset;
        if (vm === 'showcase') {
          if (cp === 'side') {
            this.targetCamPos.set(9.8, 0.35, 0.0);
            this.targetCtrlPos.set(-0.55, 0.15, 0);
          } else if (cp === 'back') {
            this.targetCamPos.set(-0.55, 0.35, -10.6);
            this.targetCtrlPos.set(-0.55, 0.15, 0);
          } else if (cp === 'portrait') {
            this.targetCamPos.set(2.25, 0.65, 3.65);
            this.targetCtrlPos.set(2.25, 0.15, 0);
          } else if (cp === 'hero') {
            this.targetCamPos.set(-0.55, 0.48, 10.6);
            this.targetCtrlPos.set(-0.55, 0.15, 0);
          } else {
            this.targetCamPos.set(-0.55, 0.42, 10.6);
            this.targetCtrlPos.set(-0.55, 0.15, 0);
          }
        } else if (vm === 'trio') {
          if (cp === 'side') {
            this.targetCamPos.set(6.8, 0.45, 0.0);
            this.targetCtrlPos.set(0.05, 0.18, 0);
          } else if (cp === 'back') {
            this.targetCamPos.set(0.05, 0.45, -6.5);
            this.targetCtrlPos.set(0.05, 0.18, 0);
          } else if (cp === 'portrait') {
            this.targetCamPos.set(2.55, 0.48, 2.85);
            this.targetCtrlPos.set(2.55, 0.18, 0);
          } else {
            this.targetCamPos.set(0.05, 0.45, 6.4);
            this.targetCtrlPos.set(0.05, 0.18, 0);
          }
        } else if (vm === 'school') {
          if (cp === 'side') {
            this.targetCamPos.set(7.8, 0.85, 0.0);
            this.targetCtrlPos.set(0, 0.1, 0);
          } else if (cp === 'back') {
            this.targetCamPos.set(0, 0.85, -7.8);
            this.targetCtrlPos.set(0, 0.1, 0);
          } else if (cp === 'portrait') {
            this.targetCamPos.set(3.2, 0.9, 3.2);
            this.targetCtrlPos.set(0, 0.2, 0);
          } else {
            this.targetCamPos.set(4.8, 1.55, 6.2);
            this.targetCtrlPos.set(0, 0.1, 0);
          }
        } else if (next.fish.animation === 'leap') {
          this.targetCamPos.set(0.35, 0.95, 5.95);
          this.targetCtrlPos.set(0, 0.25, 0.18);
        } else {
          // Single inspector view
          const sizeFactor =
            next.fish.size === 'small' ? 0.72 : next.fish.size === 'large' ? 1.24 : 1.0;
          if (cp === 'front') {
            this.targetCamPos.set(0, 0.28, 3.1 * sizeFactor);
            this.targetCtrlPos.set(0, 0.15, 0);
          } else if (cp === 'side') {
            this.targetCamPos.set(3.2 * sizeFactor, 0.25, 0);
            this.targetCtrlPos.set(0, 0.15, 0);
          } else if (cp === 'back') {
            this.targetCamPos.set(0, 0.28, -3.1 * sizeFactor);
            this.targetCtrlPos.set(0, 0.15, 0);
          } else if (cp === 'portrait') {
            this.targetCamPos.set(0.75 * sizeFactor, 0.32, 1.55 * sizeFactor);
            this.targetCtrlPos.set(0.32 * sizeFactor, 0.15, 0.15 * sizeFactor);
          } else {
            this.targetCamPos.set(1.35 * sizeFactor, 0.58 * sizeFactor, 2.95 * sizeFactor);
            this.targetCtrlPos.set(0, 0.15, 0);
          }
        }
        this.orbitCameraEnabled = cp === 'orbit';
        if (immediate) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.controls.update();
          this.transitioningCamera = false;
        } else {
          this.transitioningCamera = true;
        }
      }
    } else if (
      next.cameraPreset !== prev.cameraPreset ||
      immediate ||
      next.mode !== prev.mode ||
      (characterChanged && next.cameraPreset === 'portrait')
    ) {
      const preset = CAMERA_PRESETS[next.cameraPreset];
      const yScale = next.cameraPreset === 'portrait' ? this.rig.root.scale.y : 1;
      this.targetCamPos.set(preset.pos[0], preset.pos[1] * yScale, preset.pos[2]);
      this.targetCtrlPos.set(preset.target[0], preset.target[1] * yScale, preset.target[2]);
      this.orbitCameraEnabled = next.cameraPreset === 'orbit';
      if (immediate) {
        this.camera.position.copy(this.targetCamPos);
        this.controls.target.copy(this.targetCtrlPos);
        this.controls.update();
        this.transitioningCamera = false;
      } else {
        this.transitioningCamera = true;
      }
    }
  }

  public setWorldShot(shotId: WorldShotId): void {
    const shot = WORLD_SHOT_PRESETS.find((s) => s.id === shotId) ?? WORLD_SHOT_PRESETS[0];
    this.targetCamPos.set(...shot.cameraPos);
    this.targetCtrlPos.set(...shot.cameraTarget);
    this.orbitCameraEnabled = false;
    this.transitioningCamera = true;
  }

  public focusOnCharacter(): void {
    const pos = _vec3A.copy(this.rig.root.position);
    const ry = this.rig.root.rotation.y;
    const targetY = pos.y + 0.95 * this.rig.root.scale.y;
    this.targetCtrlPos.set(pos.x, targetY, pos.z);
    const dist = 3.4;
    this.targetCamPos.set(
      pos.x + Math.sin(ry + 0.35) * dist,
      targetY + 0.45,
      pos.z + Math.cos(ry + 0.35) * dist
    );
    this.orbitCameraEnabled = false;
    this.transitioningCamera = true;
  }

  public setWorldFreeAngle(angle: 'birds-eye' | 'street-level' | 'reverse' | 'orbit'): void {
    if (angle === 'orbit') {
      this.transitioningCamera = false;
      this.orbitCameraEnabled = !this.orbitCameraEnabled;
      return;
    }

    this.orbitCameraEnabled = false;
    const tgt = this.controls.target;
    this.targetCtrlPos.copy(tgt);

    if (angle === 'birds-eye') {
      this.targetCamPos.set(tgt.x, Math.max(tgt.y + 24, 24), tgt.z + 4.5);
    } else if (angle === 'street-level') {
      _vec3A.copy(this.camera.position).sub(tgt);
      _vec3A.y = 0;
      if (_vec3A.lengthSq() < 0.01) _vec3A.set(0, 0, 1);
      _vec3A.normalize().multiplyScalar(5.5);
      this.targetCamPos.set(tgt.x + _vec3A.x, Math.max(tgt.y + 0.65, 1.75), tgt.z + _vec3A.z);
    } else if (angle === 'reverse') {
      _vec3A.copy(this.camera.position).sub(tgt);
      this.targetCamPos.set(tgt.x - _vec3A.x, this.camera.position.y, tgt.z - _vec3A.z);
    }
    this.transitioningCamera = true;
  }

  public setCameraPreset(presetId: CameraPresetId): void {
    if (this.state.mode === 'cow-calf') {
      if (presetId === 'front') {
        this.targetCamPos.set(0.08, 1.32, 4.35);
        this.targetCtrlPos.set(0.08, 0.72, 0.08);
      } else if (presetId === 'side') {
        this.targetCamPos.set(4.15, 1.25, 0.08);
        this.targetCtrlPos.set(0.0, 0.74, 0.08);
      } else if (presetId === 'back') {
        this.targetCamPos.set(0.08, 1.35, -4.35);
        this.targetCtrlPos.set(0.08, 0.72, 0.08);
      } else if (presetId === 'portrait') {
        this.targetCamPos.set(1.15, 1.38, 2.2);
        this.targetCtrlPos.set(0.05, 0.96, 0.65);
      } else {
        this.targetCamPos.set(2.55, 1.55, 3.65);
        this.targetCtrlPos.set(0.08, 0.74, 0.08);
      }
      this.orbitCameraEnabled = presetId === 'orbit';
      this.transitioningCamera = true;
      return;
    }

    if (this.state.mode === 'bear') {
      if (presetId === 'front') {
        this.targetCamPos.set(0.05, 1.18, 3.65);
        this.targetCtrlPos.set(0, 0.78, 0.12);
      } else if (presetId === 'side') {
        this.targetCamPos.set(3.55, 1.08, 0.08);
        this.targetCtrlPos.set(0, 0.76, 0.08);
      } else if (presetId === 'back') {
        this.targetCamPos.set(0.05, 1.25, -3.65);
        this.targetCtrlPos.set(0, 0.78, 0.05);
      } else if (presetId === 'portrait') {
        this.targetCamPos.set(0.55, 1.22, 2.05);
        this.targetCtrlPos.set(0, 1.02, 0.78);
      } else {
        this.targetCamPos.set(2.35, 1.52, 3.05);
        this.targetCtrlPos.set(0, 0.74, 0.12);
      }
      this.orbitCameraEnabled = presetId === 'orbit';
      this.transitioningCamera = true;
      return;
    }

    if (this.state.mode === 'raccoon') {
      if (presetId === 'front') {
        this.targetCamPos.set(0.05, 1.02, 3.05);
        this.targetCtrlPos.set(0, 0.62, 0.05);
      } else if (presetId === 'side') {
        this.targetCamPos.set(3.05, 0.96, 0.0);
        this.targetCtrlPos.set(0, 0.60, -0.05);
      } else if (presetId === 'back') {
        this.targetCamPos.set(0.05, 1.12, -3.15);
        this.targetCtrlPos.set(0, 0.62, -0.1);
      } else if (presetId === 'portrait') {
        this.targetCamPos.set(0.45, 1.02, 1.88);
        this.targetCtrlPos.set(0, 0.78, 0.72);
      } else {
        this.targetCamPos.set(2.05, 1.32, 2.65);
        this.targetCtrlPos.set(0, 0.60, 0.02);
      }
      this.orbitCameraEnabled = presetId === 'orbit';
      this.transitioningCamera = true;
      return;
    }

    if (this.state.mode === 'tiger') {
      if (presetId === 'front') {
        this.targetCamPos.set(0.0, 0.78, 3.05);
        this.targetCtrlPos.set(0, 0.56, 0.10);
      } else if (presetId === 'side') {
        this.targetCamPos.set(3.25, 0.66, -0.06);
        this.targetCtrlPos.set(0, 0.55, -0.06);
      } else if (presetId === 'back') {
        this.targetCamPos.set(0.0, 0.88, -3.55);
        this.targetCtrlPos.set(0, 0.56, -0.15);
      } else if (presetId === 'portrait') {
        this.targetCamPos.set(0.58, 0.88, 1.72);
        this.targetCtrlPos.set(0, 0.80, 0.80);
      } else {
        this.targetCamPos.set(2.15, 0.92, 2.75);
        this.targetCtrlPos.set(0, 0.56, 0.02);
      }
      this.orbitCameraEnabled = presetId === 'orbit';
      this.transitioningCamera = true;
      return;
    }

    if (this.state.mode === 'tiger-cub') {
      if (presetId === 'front') {
        this.targetCamPos.set(0.0, 0.64, 2.35);
        this.targetCtrlPos.set(0, 0.44, 0.08);
      } else if (presetId === 'side') {
        this.targetCamPos.set(2.55, 0.58, -0.04);
        this.targetCtrlPos.set(0, 0.44, -0.04);
      } else if (presetId === 'back') {
        this.targetCamPos.set(0.0, 0.72, -2.75);
        this.targetCtrlPos.set(0, 0.44, -0.10);
      } else if (presetId === 'portrait') {
        this.targetCamPos.set(0.42, 0.66, 1.38);
        this.targetCtrlPos.set(0, 0.55, 0.56);
      } else {
        this.targetCamPos.set(1.65, 0.80, 2.25);
        this.targetCtrlPos.set(0, 0.44, 0.04);
      }
      this.orbitCameraEnabled = presetId === 'orbit';
      this.transitioningCamera = true;
      return;
    }

    if (this.state.mode === 'goat') {
      if (presetId === 'front') {
        this.targetCamPos.set(0.0, 0.92, 3.35);
        this.targetCtrlPos.set(0, 0.58, 0.08);
      } else if (presetId === 'side') {
        this.targetCamPos.set(3.45, 0.85, 0.06);
        this.targetCtrlPos.set(0, 0.58, 0.06);
      } else if (presetId === 'back') {
        this.targetCamPos.set(0.0, 0.98, -3.45);
        this.targetCtrlPos.set(0, 0.58, -0.04);
      } else if (presetId === 'portrait') {
        this.targetCamPos.set(0.75, 1.15, 1.65);
        this.targetCtrlPos.set(0, 0.96, 0.62);
      } else {
        this.targetCamPos.set(-2.05, 1.12, 2.75);
        this.targetCtrlPos.set(0.02, 0.58, 0.08);
      }
      this.orbitCameraEnabled = presetId === 'orbit';
      this.transitioningCamera = true;
      return;
    }

    if (this.state.mode === 'hilsa') {
      if (presetId === 'front') {
        this.targetCamPos.set(0.0, 0.58, 2.35);
        this.targetCtrlPos.set(0, 0.55, 0.25);
      } else if (presetId === 'side') {
        this.targetCamPos.set(2.85, 0.56, -0.02);
        this.targetCtrlPos.set(0, 0.55, -0.02);
      } else if (presetId === 'back') {
        this.targetCamPos.set(0.0, 0.62, -2.55);
        this.targetCtrlPos.set(0, 0.55, -0.06);
      } else if (presetId === 'portrait') {
        this.targetCamPos.set(0.92, 0.64, 1.18);
        this.targetCtrlPos.set(0, 0.54, 0.66);
      } else {
        this.targetCamPos.set(2.45, 0.88, 1.85);
        this.targetCtrlPos.set(0, 0.55, -0.02);
      }
      this.orbitCameraEnabled = presetId === 'orbit';
      this.transitioningCamera = true;
      return;
    }

    if (this.state.mode === 'dragon-farm') {
      if (presetId === 'front') {
        this.targetCamPos.set(0.0, 7.8, 17.8);
        this.targetCtrlPos.set(0.0, 1.4, -0.4);
      } else if (presetId === 'side') {
        this.targetCamPos.set(17.5, 6.8, 0.0);
        this.targetCtrlPos.set(0.0, 1.4, 0.0);
      } else if (presetId === 'back') {
        this.targetCamPos.set(0.0, 7.8, -17.8);
        this.targetCtrlPos.set(0.0, 1.4, 0.4);
      } else if (presetId === 'portrait') {
        this.targetCamPos.set(3.15, 2.45, 7.45);
        this.targetCtrlPos.set(-0.25, 1.35, 2.95);
      } else {
        this.targetCamPos.set(12.8, 8.2, 13.4);
        this.targetCtrlPos.set(-0.35, 1.25, 0.15);
      }
      this.orbitCameraEnabled = presetId === 'orbit';
      this.useBezierCam = false;
      this.transitioningCamera = true;
      return;
    }

    if (this.state.mode === 'apple-date-farm') {
      const focus = this.state.appleDateFarm.focus;
      const env = this.state.appleDateFarm.environment;
      if (focus === 'fruits') {
        this.targetCamPos.set(0.25, 1.42, 3.65);
        this.targetCtrlPos.set(0.0, 0.72, 0.05);
      } else if (focus === 'trees') {
        this.targetCamPos.set(0.6, 3.8, 12.6);
        this.targetCtrlPos.set(0.0, 2.75, 0.0);
      } else if (presetId === 'front') {
        this.targetCamPos.set(0.0, 25.0, 74.0);
        this.targetCtrlPos.set(0.0, 1.5, -20.0);
      } else if (presetId === 'side') {
        this.targetCamPos.set(82.0, 24.0, -18.0);
        this.targetCtrlPos.set(0.0, 1.8, -22.0);
      } else if (presetId === 'back') {
        this.targetCamPos.set(0.0, 27.0, -108.0);
        this.targetCtrlPos.set(0.0, 1.8, -8.0);
      } else if (presetId === 'portrait') {
        this.targetCamPos.set(0.25, 1.42, 3.65);
        this.targetCtrlPos.set(0.0, 0.72, 0.05);
      } else if (env === 'kashmir' || env === 'desert') {
        this.targetCamPos.set(18.0, 17.5, 44.0);
        this.targetCtrlPos.set(0.0, 3.0, -22.0);
      } else {
        this.targetCamPos.set(26.0, 28.0, 68.0);
        this.targetCtrlPos.set(0.0, 1.5, -18.0);
      }
      this.orbitCameraEnabled = presetId === 'orbit';
      this.camStartPos.copy(this.camera.position);
      this.ctrlStartPos.copy(this.controls.target);
      this.camTransitionElapsed = 0;
      this.useBezierCam = true;
      this.transitioningCamera = true;
      return;
    }

    if (this.state.mode === 'bd-fish') {
      const vm = this.state.bdFish.viewMode;
      if (vm === 'single') {
        const dist = this.bdFish.getSpeciesRecommendedDistance(this.state.bdFish.selectedSpecies);
        if (presetId === 'front') {
          this.targetCamPos.set(0, dist * 0.14, dist * 1.05);
        } else if (presetId === 'side') {
          this.targetCamPos.set(dist * 1.12, dist * 0.08, 0);
        } else if (presetId === 'back') {
          this.targetCamPos.set(0, dist * 0.16, -dist * 1.10);
        } else if (presetId === 'portrait') {
          this.targetCamPos.set(dist * 0.45, dist * 0.18, dist * 0.62);
        } else {
          this.targetCamPos.set(dist * 0.92, dist * 0.34, dist * 0.72);
        }
        this.targetCtrlPos.set(0, 0.02, 0);
      } else {
        const pull = vm === 'school' ? 1.12 : 1.0;
        if (presetId === 'front') {
          this.targetCamPos.set(0, 0.55 * pull, 4.5 * pull);
        } else if (presetId === 'side') {
          this.targetCamPos.set(4.8 * pull, 0.62 * pull, 0.2);
        } else if (presetId === 'back') {
          this.targetCamPos.set(0, 0.72 * pull, -4.6 * pull);
        } else if (presetId === 'portrait') {
          this.targetCamPos.set(1.9, 0.55, 2.2);
        } else {
          this.targetCamPos.set(3.45 * pull, 1.38 * pull, 3.25 * pull);
        }
        this.targetCtrlPos.set(0.08, 0.16, 0.08);
      }
      this.orbitCameraEnabled = presetId === 'orbit';
      this.transitioningCamera = true;
      return;
    }

    if (this.state.mode === 'fish') {
      const vm = this.state.fish.viewMode;
      if (vm === 'showcase') {
        if (presetId === 'side') {
          this.targetCamPos.set(9.8, 0.35, 0.0);
          this.targetCtrlPos.set(-0.55, 0.15, 0);
        } else if (presetId === 'back') {
          this.targetCamPos.set(-0.55, 0.35, -10.6);
          this.targetCtrlPos.set(-0.55, 0.15, 0);
        } else if (presetId === 'portrait') {
          this.targetCamPos.set(2.25, 0.65, 3.65);
          this.targetCtrlPos.set(2.25, 0.15, 0);
        } else {
          this.targetCamPos.set(-0.55, 0.42, 10.6);
          this.targetCtrlPos.set(-0.55, 0.15, 0);
        }
      } else if (vm === 'trio') {
        if (presetId === 'side') {
          this.targetCamPos.set(6.8, 0.45, 0.0);
          this.targetCtrlPos.set(0.05, 0.18, 0);
        } else if (presetId === 'back') {
          this.targetCamPos.set(0.05, 0.45, -6.5);
          this.targetCtrlPos.set(0.05, 0.18, 0);
        } else if (presetId === 'portrait') {
          this.targetCamPos.set(2.55, 0.48, 2.85);
          this.targetCtrlPos.set(2.55, 0.18, 0);
        } else {
          this.targetCamPos.set(0.05, 0.45, 6.4);
          this.targetCtrlPos.set(0.05, 0.18, 0);
        }
      } else if (vm === 'school') {
        if (presetId === 'side') {
          this.targetCamPos.set(7.8, 0.85, 0.0);
          this.targetCtrlPos.set(0, 0.1, 0);
        } else if (presetId === 'back') {
          this.targetCamPos.set(0, 0.85, -7.8);
          this.targetCtrlPos.set(0, 0.1, 0);
        } else if (presetId === 'portrait') {
          this.targetCamPos.set(3.2, 0.9, 3.2);
          this.targetCtrlPos.set(0, 0.2, 0);
        } else {
          this.targetCamPos.set(4.8, 1.55, 6.2);
          this.targetCtrlPos.set(0, 0.1, 0);
        }
      } else {
        const sizeFactor =
          this.state.fish.size === 'small' ? 0.72 : this.state.fish.size === 'large' ? 1.24 : 1.0;
        if (presetId === 'front') {
          this.targetCamPos.set(0, 0.28, 3.1 * sizeFactor);
          this.targetCtrlPos.set(0, 0.15, 0);
        } else if (presetId === 'side') {
          this.targetCamPos.set(3.2 * sizeFactor, 0.25, 0);
          this.targetCtrlPos.set(0, 0.15, 0);
        } else if (presetId === 'back') {
          this.targetCamPos.set(0, 0.28, -3.1 * sizeFactor);
          this.targetCtrlPos.set(0, 0.15, 0);
        } else if (presetId === 'portrait') {
          this.targetCamPos.set(0.75 * sizeFactor, 0.32, 1.55 * sizeFactor);
          this.targetCtrlPos.set(0.32 * sizeFactor, 0.15, 0.15 * sizeFactor);
        } else {
          this.targetCamPos.set(1.35 * sizeFactor, 0.58 * sizeFactor, 2.95 * sizeFactor);
          this.targetCtrlPos.set(0, 0.15, 0);
        }
      }
      this.orbitCameraEnabled = presetId === 'orbit';
      this.transitioningCamera = true;
      return;
    }

    const preset = CAMERA_PRESETS[presetId];
    const yScale = presetId === 'portrait' ? this.rig.root.scale.y : 1;
    this.targetCamPos.set(preset.pos[0], preset.pos[1] * yScale, preset.pos[2]);
    this.targetCtrlPos.set(preset.target[0], preset.target[1] * yScale, preset.target[2]);
    this.orbitCameraEnabled = presetId === 'orbit';
    this.transitioningCamera = true;
  }

  private applyBackdrop(id: BackdropId): void {
    if (this.state.mode === 'world') {
      const cfg = BACKDROP_CONFIG[id];
      if (cfg.isChroma) {
        this.world.skyDome.visible = false;
        this.scene.background = new THREE.Color(cfg.bg);
        this.scene.fog = null;
      } else {
        this.world.skyDome.visible = true;
        this.scene.background = new THREE.Color('#D4EEF7');
        this.scene.fog = new THREE.Fog('#D4EEF7', 75, 235);
      }
      return;
    }

    const cfg = BACKDROP_CONFIG[id];
    if (this.state.mode === 'fish' && !cfg.isChroma) {
      if (this.state.fish.showPond) {
        this.scene.background = new THREE.Color('#BFE4EE');
        this.scene.fog = new THREE.Fog('#BFE4EE', 12.5, 29);
      } else {
        this.scene.background = new THREE.Color(cfg.bg);
        this.scene.fog = new THREE.Fog(cfg.bg, 13.5, 32);
      }
      return;
    }
    if (this.state.mode === 'tiger' && this.state.tiger.showJungle && !cfg.isChroma) {
      this.scene.background = new THREE.Color('#DCECE2');
      this.scene.fog = new THREE.Fog('#DCECE2', 11.5, 28);
      return;
    }
    if (this.state.mode === 'tiger-cub' && this.state.tigerCub.showMeadow && !cfg.isChroma) {
      this.scene.background = new THREE.Color('#E8F5EC');
      this.scene.fog = new THREE.Fog('#E8F5EC', 9.0, 22);
      return;
    }
    if (this.state.mode === 'goat' && this.state.goat.showPasture && !cfg.isChroma) {
      this.scene.background = new THREE.Color('#E9F4E8');
      this.scene.fog = new THREE.Fog('#E9F4E8', 11.0, 26);
      return;
    }
    if (this.state.mode === 'hilsa' && !cfg.isChroma) {
      if (this.state.hilsa.showUnderwater) {
        const bgHex =
          this.state.hilsa.waterMode === 'ocean'
            ? '#10445C'
            : this.state.hilsa.waterMode === 'freshwater'
            ? '#1F6E78'
            : '#14586E';
        this.scene.background = new THREE.Color(bgHex);
        this.scene.fog = new THREE.Fog(bgHex, 4.8, 14.5);
      } else {
        this.scene.background = new THREE.Color('#EEF2F6');
        this.scene.fog = null;
      }
      return;
    }
    if (this.state.mode === 'dragon-farm' && !cfg.isChroma) {
      const m =
        DRAGON_FARM_MOOD_OPTIONS.find((x) => x.id === this.state.dragonFarm.mood) ??
        DRAGON_FARM_MOOD_OPTIONS[0];
      this.scene.background = new THREE.Color(m.horizonHex);
      this.scene.fog = new THREE.Fog(m.fogHex, 42.0, 178.0);
      return;
    }
    if (this.state.mode === 'apple-date-farm' && !cfg.isChroma) {
      const w =
        APPLE_DATE_WEATHER_OPTIONS.find((x) => x.id === this.state.appleDateFarm.weather) ??
        APPLE_DATE_WEATHER_OPTIONS[0];
      this.scene.background = new THREE.Color(w.skyHorizonHex);
      this.scene.fog = new THREE.Fog(w.fogHex, 92.0, 275.0);
      return;
    }
    if (this.state.mode === 'hydroponic-rooftop' && !cfg.isChroma) {
      this.scene.background = new THREE.Color('#DFF2FF');
      this.scene.fog = new THREE.Fog('#D4ECFA', 52.0, 150.0);
      return;
    }
    if (this.state.mode === 'macha-goat-farm' && !cfg.isChroma) {
      const isRain = this.state.machaGoatFarm.weather === 'monsoon';
      this.scene.background = new THREE.Color(isRain ? '#AEC3D4' : '#7ECBF2');
      this.scene.fog = new THREE.Fog(isRain ? '#B6C9D8' : '#BCE4F8', 48.0, 138.0);
      return;
    }
    if (this.state.mode === 'rooftop-pigeon-farm' && !cfg.isChroma) {
      const isGolden = this.state.rooftopPigeonFarm.lighting === 'golden-hour';
      this.scene.background = new THREE.Color(isGolden ? '#F2B47A' : '#7ECBF2');
      this.scene.fog = new THREE.Fog(isGolden ? '#FAD0A4' : '#BCE4F8', 46.0, 132.0);
      return;
    }
    if (this.state.mode === 'bd-fish' && !cfg.isChroma) {
      if (this.state.bdFish.showWaterTint) {
        this.scene.background = new THREE.Color('#DCEEF2');
        this.scene.fog = new THREE.Fog('#DCEEF2', 8.5, 24.0);
      } else {
        this.scene.background = new THREE.Color('#EEF3F6');
        this.scene.fog = null;
      }
      return;
    }

    const bgColor = new THREE.Color(cfg.bg);
    this.scene.background = bgColor;

    if (cfg.isChroma) {
      this.scene.fog = null;
      this.floorMesh.material = this.chromaShadowMat;
      this.contactShadowMat.opacity = cfg.shadowOpacity;
    } else {
      this.scene.fog = new THREE.Fog(cfg.bg, 5.5, 16);
      this.floorMat.color.set(cfg.floor);
      this.floorMesh.material = this.floorMat;
      this.contactShadowMat.opacity = cfg.shadowOpacity;
    }
  }

  public getExportContext(): FrameRenderContext {
    return {
      canvas: this.renderer.domElement,
      beginExportSize: (width: number, height: number) => {
        this.isExporting = true;
        this.savedCamPos.copy(this.camera.position);
        this.savedCtrlTarget.copy(this.controls.target);
        this.savedAspect = this.camera.aspect;

        this.renderer.setPixelRatio(1);
        this.renderer.setSize(width, height, false);
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();

        // Set exact active action weight 1 with zero crossfade residual
        (Object.keys(this.actions) as AnimationClipId[]).forEach((k) => {
          if (k === this.activeClipId) {
            this.actions[k].enabled = true;
            this.actions[k].setEffectiveWeight(1);
            this.actions[k].play();
          } else {
            this.actions[k].stop();
          }
        });
      },
      endExportSize: () => {
        this.camera.position.copy(this.savedCamPos);
        this.controls.target.copy(this.savedCtrlTarget);
        this.camera.aspect = this.savedAspect;
        this.camera.updateProjectionMatrix();
        this.controls.update();

        this.renderer.setPixelRatio(
          this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
        );
        this.isExporting = false;
        this.handleResize();
        this.lastTimestamp = performance.now();
        this.tick();
      },
      renderAtTime: (
        timeSec: number,
        dt: number,
        progress01: number,
        cameraMotion: VideoExportSettings['cameraMotion']
      ) => {
        const scaledTime = timeSec * this.state.playbackSpeed;
        this.mixer.setTime(scaledTime);
        this.rig.updateProcedural(scaledTime, dt, this.state.talking);
        if (this.state.mode === 'world') {
          this.world.update(scaledTime);
        } else if (this.state.mode === 'cow-calf') {
          this.cowCalf.update(scaledTime, dt);
        } else if (this.state.mode === 'bear') {
          this.bear.update(scaledTime, dt);
        } else if (this.state.mode === 'raccoon') {
          this.raccoon.update(scaledTime, dt);
        } else if (this.state.mode === 'fish') {
          this.fish.update(scaledTime, dt);
        } else if (this.state.mode === 'tiger') {
          this.tiger.update(scaledTime, dt);
        } else if (this.state.mode === 'tiger-cub') {
          this.tigerCub.update(scaledTime, dt);
        } else if (this.state.mode === 'goat') {
          this.goat.update(scaledTime, dt);
        } else if (this.state.mode === 'hilsa') {
          this.hilsa.update(scaledTime, dt);
        } else if (this.state.mode === 'bd-fish') {
          this.bdFish.update(scaledTime, dt);
        } else if (this.state.mode === 'dragon-farm') {
          this.dragonFarm.update(scaledTime, dt);
        } else if (this.state.mode === 'apple-date-farm') {
          this.appleDateFarm.update(scaledTime, dt);
        } else if (this.state.mode === 'hydroponic-rooftop') {
          this.hydroponicRooftop.update(scaledTime, dt);
        } else if (this.state.mode === 'macha-goat-farm') {
          this.machaGoatFarm.update(scaledTime, dt);
        } else if (this.state.mode === 'rooftop-pigeon-farm') {
          this.rooftopPigeonFarm.update(scaledTime, dt);
        }

        // Apply deterministic export camera choreography
        if (cameraMotion === 'slow-orbit') {
          const baseOffset = _vec3A.copy(this.savedCamPos).sub(this.savedCtrlTarget);
          const angle = progress01 * Math.PI * 2;
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          const rx = baseOffset.x * cos - baseOffset.z * sin;
          const rz = baseOffset.x * sin + baseOffset.z * cos;
          this.camera.position.set(
            this.savedCtrlTarget.x + rx,
            this.savedCamPos.y,
            this.savedCtrlTarget.z + rz
          );
          this.camera.lookAt(this.savedCtrlTarget);
        } else if (cameraMotion === 'push-in') {
          _vec3A.copy(this.savedCamPos).sub(this.savedCtrlTarget);
          const scale = THREE.MathUtils.lerp(1.08, 0.82, progress01);
          this.camera.position.copy(this.savedCtrlTarget).addScaledVector(_vec3A, scale);
          this.camera.lookAt(this.savedCtrlTarget);
        } else {
          this.camera.position.copy(this.savedCamPos);
          this.camera.lookAt(this.savedCtrlTarget);
        }

        this.renderer.render(this.scene, this.camera);
      },
    };
  }

  public async exportCattleGLB(): Promise<void> {
    const filename = `flatcast-cattle-${this.state.cow.coat}-${this.state.cow.sex}.glb`;
    await exportCowGLB(this.cowCalf, filename);
  }

  public async exportCattleJSON(): Promise<void> {
    const filename = `flatcast-cattle-${this.state.cow.coat}-${this.state.cow.sex}.json`;
    await exportCowJSON(this.cowCalf, filename);
  }

  public async exportWorldGLB(): Promise<void> {
    await exportWorldGLB(this.world.root, 'waste-cycle-world.glb');
  }

  public async exportWorldJSON(): Promise<void> {
    await exportWorldJSON(this.world.root, 'waste-cycle-world.json');
  }

  public async exportCharacterGLB(): Promise<void> {
    await exportCharacterGLB(
      this.rig,
      this.state.wardrobe,
      Object.values(this.clips),
      `flatcast-character-${this.state.wardrobe.characterId}.glb`
    );
  }

  public async exportCharacterJSON(): Promise<void> {
    await exportCharacterJSON(
      this.rig,
      this.state.wardrobe,
      Object.values(this.clips),
      `flatcast-character-${this.state.wardrobe.characterId}.json`
    );
  }

  public bearGrab(id?: BearObjectId): void {
    this.bear.grabObject(id);
  }

  public bearDrop(): void {
    this.bear.dropObject();
  }

  public bearPush(id?: BearObjectId): void {
    this.bear.pushObject(id);
  }

  public bearThrow(id?: BearObjectId): void {
    this.bear.throwObject(id);
  }

  public bearEat(id?: BearObjectId): void {
    this.bear.triggerEat(id);
  }

  public bearPoke(): void {
    const dir = new THREE.Vector3(
      (Math.random() - 0.5) * 0.9,
      0.7,
      (Math.random() - 0.5) * 0.6 + 0.2
    ).normalize();
    this.bear.poke(dir, 1.35, 'body');
  }

  public bearReactSound(): void {
    this.bear.reactToSound();
  }

  public bearReset(): void {
    this.bear.resetAll();
  }

  public async exportBearGLB(): Promise<void> {
    await exportBearGLB(this.bear, `flatcast-bear-${this.state.bear.fur}.glb`);
  }

  public async exportBearJSON(): Promise<void> {
    await exportBearJSON(this.bear, `flatcast-bear-${this.state.bear.fur}.json`);
  }

  public raccoonGrab(id?: RaccoonObjectId): void {
    this.raccoon.grabObject(id);
  }
  public raccoonDrop(): void {
    this.raccoon.dropObject();
  }
  public raccoonPush(id?: RaccoonObjectId): void {
    this.raccoon.pushObject(id);
  }
  public raccoonThrow(id?: RaccoonObjectId): void {
    this.raccoon.throwObject(id);
  }
  public raccoonEat(id?: RaccoonObjectId): void {
    this.raccoon.triggerEat(id);
  }
  public raccoonWash(id?: RaccoonObjectId): void {
    this.raccoon.triggerWash(id);
  }
  public raccoonPoke(): void {
    const dir = new THREE.Vector3(
      (Math.random() - 0.5) * 0.9,
      0.7,
      (Math.random() - 0.5) * 0.6 + 0.2
    ).normalize();
    this.raccoon.poke(dir, 1.2, 'body');
  }
  public raccoonReactSound(): void {
    this.raccoon.reactToSound();
  }
  public raccoonReset(): void {
    this.raccoon.resetAll();
  }
  public async exportRaccoonGLB(): Promise<void> {
    await exportRaccoonGLB(this.raccoon, `flatcast-raccoon-${this.state.raccoon.fur}.glb`);
  }
  public async exportRaccoonJSON(): Promise<void> {
    await exportRaccoonJSON(this.raccoon, `flatcast-raccoon-${this.state.raccoon.fur}.json`);
  }

  public async exportFishGLB(): Promise<void> {
    const suffix =
      this.state.fish.viewMode === 'trio'
        ? `${this.state.fish.species}-trio`
        : this.state.fish.viewMode === 'single'
          ? `${this.state.fish.species}-${this.state.fish.size}`
          : this.state.fish.viewMode;
    await exportFishGLB(this.fish, `flatcast-carp-${suffix}.glb`);
  }
  public async exportFishJSON(): Promise<void> {
    const suffix =
      this.state.fish.viewMode === 'trio'
        ? `${this.state.fish.species}-trio`
        : this.state.fish.viewMode === 'single'
          ? `${this.state.fish.species}-${this.state.fish.size}`
          : this.state.fish.viewMode;
    await exportFishJSON(this.fish, `flatcast-carp-${suffix}.json`);
  }

  public async exportTigerGLB(): Promise<void> {
    await exportTigerGLB(this.tiger, `flatcast-tiger-${this.state.tiger.fur}.glb`);
  }
  public async exportTigerJSON(): Promise<void> {
    await exportTigerJSON(this.tiger, `flatcast-tiger-${this.state.tiger.fur}.json`);
  }

  public async exportTigerCubGLB(): Promise<void> {
    await exportTigerCubGLB(this.tigerCub, `flatcast-tiger-cub-${this.state.tigerCub.fur}.glb`);
  }
  public async exportTigerCubJSON(): Promise<void> {
    await exportTigerCubJSON(this.tigerCub, `flatcast-tiger-cub-${this.state.tigerCub.fur}.json`);
  }

  public async exportGoatGLB(): Promise<void> {
    await exportGoatGLB(this.goat, `flatcast-goat-family-${this.state.goat.coat}.glb`);
  }
  public async exportGoatJSON(): Promise<void> {
    await exportGoatJSON(this.goat, `flatcast-goat-family-${this.state.goat.coat}.json`);
  }

  public async exportHilsaGLB(): Promise<void> {
    await exportHilsaGLB(this.hilsa, `flatcast-hilsa-ilish-${this.state.hilsa.variant}.glb`);
  }
  public async exportHilsaJSON(): Promise<void> {
    await exportHilsaJSON(this.hilsa, `flatcast-hilsa-ilish-${this.state.hilsa.variant}.json`);
  }

  public async exportBdFishGLB(singleSpeciesId?: BdFishSpeciesId): Promise<void> {
    const suffix = singleSpeciesId ?? this.state.bdFish.viewMode;
    await exportBdFishGLB(this.bdFish, `flatcast-bd-fish-${suffix}.glb`, singleSpeciesId);
  }
  public async exportBdFishJSON(singleSpeciesId?: BdFishSpeciesId): Promise<void> {
    const suffix = singleSpeciesId ?? this.state.bdFish.viewMode;
    await exportBdFishJSON(this.bdFish, `flatcast-bd-fish-${suffix}.json`, singleSpeciesId);
  }

  public async exportDragonFarmGLB(): Promise<void> {
    await exportDragonFarmGLB(
      this.dragonFarm,
      `flatcast-dragon-fruit-farm-${this.state.dragonFarm.mood}.glb`
    );
  }
  public async exportDragonFarmJSON(): Promise<void> {
    await exportDragonFarmJSON(
      this.dragonFarm,
      `flatcast-dragon-fruit-farm-${this.state.dragonFarm.mood}.json`
    );
  }

  public async exportAppleDateFarmGLB(): Promise<void> {
    await exportAppleDateFarmGLB(
      this.appleDateFarm,
      `flatcast-apple-date-farm-${this.state.appleDateFarm.environment}-${this.state.appleDateFarm.weather}.glb`
    );
  }
  public async exportAppleDateFarmJSON(): Promise<void> {
    await exportAppleDateFarmJSON(
      this.appleDateFarm,
      `flatcast-apple-date-farm-${this.state.appleDateFarm.environment}-${this.state.appleDateFarm.weather}.json`
    );
  }

  public async exportHydroponicRooftopGLB(): Promise<void> {
    await exportHydroponicRooftopGLB(
      this.hydroponicRooftop,
      `flatcast-hydroponic-rooftop-${this.state.hydroponicRooftop.shot}.glb`
    );
  }
  public async exportHydroponicRooftopJSON(): Promise<void> {
    await exportHydroponicRooftopJSON(
      this.hydroponicRooftop,
      `flatcast-hydroponic-rooftop-${this.state.hydroponicRooftop.shot}.json`
    );
  }

  public async exportMachaGoatFarmGLB(): Promise<void> {
    await exportMachaGoatFarmGLB(
      this.machaGoatFarm,
      `flatcast-macha-goat-farm-${this.state.machaGoatFarm.shot}-${this.state.machaGoatFarm.weather}.glb`
    );
  }
  public async exportMachaGoatFarmJSON(): Promise<void> {
    await exportMachaGoatFarmJSON(
      this.machaGoatFarm,
      `flatcast-macha-goat-farm-${this.state.machaGoatFarm.shot}-${this.state.machaGoatFarm.weather}.json`
    );
  }

  public async exportRooftopPigeonFarmGLB(): Promise<void> {
    await exportRooftopPigeonFarmGLB(
      this.rooftopPigeonFarm,
      `flatcast-rooftop-pigeon-farm-${this.state.rooftopPigeonFarm.scene}-${this.state.rooftopPigeonFarm.lighting}.glb`
    );
  }
  public async exportRooftopPigeonFarmJSON(): Promise<void> {
    await exportRooftopPigeonFarmJSON(
      this.rooftopPigeonFarm,
      `flatcast-rooftop-pigeon-farm-${this.state.rooftopPigeonFarm.scene}-${this.state.rooftopPigeonFarm.lighting}.json`
    );
  }

  public async exportGLB(): Promise<void> {
    if (this.state.mode === 'world') {
      await this.exportWorldGLB();
    } else if (this.state.mode === 'cow-calf') {
      await this.exportCattleGLB();
    } else if (this.state.mode === 'bear') {
      await this.exportBearGLB();
    } else if (this.state.mode === 'raccoon') {
      await this.exportRaccoonGLB();
    } else if (this.state.mode === 'fish') {
      await this.exportFishGLB();
    } else if (this.state.mode === 'tiger') {
      await this.exportTigerGLB();
    } else if (this.state.mode === 'tiger-cub') {
      await this.exportTigerCubGLB();
    } else if (this.state.mode === 'goat') {
      await this.exportGoatGLB();
    } else if (this.state.mode === 'hilsa') {
      await this.exportHilsaGLB();
    } else if (this.state.mode === 'bd-fish') {
      const sp = this.state.bdFish.viewMode === 'single' ? this.state.bdFish.selectedSpecies : undefined;
      await this.exportBdFishGLB(sp);
    } else if (this.state.mode === 'dragon-farm') {
      await this.exportDragonFarmGLB();
    } else if (this.state.mode === 'apple-date-farm') {
      await this.exportAppleDateFarmGLB();
    } else if (this.state.mode === 'hydroponic-rooftop') {
      await this.exportHydroponicRooftopGLB();
    } else if (this.state.mode === 'macha-goat-farm') {
      await this.exportMachaGoatFarmGLB();
    } else if (this.state.mode === 'rooftop-pigeon-farm') {
      await this.exportRooftopPigeonFarmGLB();
    } else {
      await this.exportCharacterGLB();
    }
  }

  public async exportJSON(): Promise<void> {
    if (this.state.mode === 'world') {
      await this.exportWorldJSON();
    } else if (this.state.mode === 'cow-calf') {
      await this.exportCattleJSON();
    } else if (this.state.mode === 'bear') {
      await this.exportBearJSON();
    } else if (this.state.mode === 'raccoon') {
      await this.exportRaccoonJSON();
    } else if (this.state.mode === 'fish') {
      await this.exportFishJSON();
    } else if (this.state.mode === 'tiger') {
      await this.exportTigerJSON();
    } else if (this.state.mode === 'tiger-cub') {
      await this.exportTigerCubJSON();
    } else if (this.state.mode === 'goat') {
      await this.exportGoatJSON();
    } else if (this.state.mode === 'hilsa') {
      await this.exportHilsaJSON();
    } else if (this.state.mode === 'bd-fish') {
      const sp = this.state.bdFish.viewMode === 'single' ? this.state.bdFish.selectedSpecies : undefined;
      await this.exportBdFishJSON(sp);
    } else if (this.state.mode === 'dragon-farm') {
      await this.exportDragonFarmJSON();
    } else if (this.state.mode === 'apple-date-farm') {
      await this.exportAppleDateFarmJSON();
    } else if (this.state.mode === 'hydroponic-rooftop') {
      await this.exportHydroponicRooftopJSON();
    } else if (this.state.mode === 'macha-goat-farm') {
      await this.exportMachaGoatFarmJSON();
    } else if (this.state.mode === 'rooftop-pigeon-farm') {
      await this.exportRooftopPigeonFarmJSON();
    } else {
      await this.exportCharacterJSON();
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.isDisposed || this.isExporting) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.isDisposed || this.isExporting) return;

    const now = performance.now();
    const rawDelta = Math.min((now - this.lastTimestamp) / 1000, 0.1);
    this.lastTimestamp = now;

    if (this.state.isPlaying) {
      const scaledDelta = rawDelta * this.state.playbackSpeed;
      this.animElapsed += scaledDelta;
      this.mixer.update(scaledDelta);
      this.rig.updateProcedural(this.animElapsed, rawDelta, this.state.talking);
      if (this.state.mode === 'world') {
        this.world.update(this.animElapsed);
      } else if (this.state.mode === 'cow-calf') {
        this.cowCalf.update(this.animElapsed, rawDelta);
      } else if (this.state.mode === 'bear') {
        this.bear.update(this.animElapsed, rawDelta);
      } else if (this.state.mode === 'raccoon') {
        this.raccoon.update(this.animElapsed, rawDelta);
      } else if (this.state.mode === 'fish') {
        this.fish.update(this.animElapsed, rawDelta);
      } else if (this.state.mode === 'tiger') {
        this.tiger.update(this.animElapsed, rawDelta);
      } else if (this.state.mode === 'tiger-cub') {
        this.tigerCub.update(this.animElapsed, rawDelta);
      } else if (this.state.mode === 'goat') {
        this.goat.update(this.animElapsed, rawDelta);
      } else if (this.state.mode === 'hilsa') {
        this.hilsa.update(this.animElapsed, rawDelta);
        this.keyLight.intensity = this.state.hilsa.showUnderwater
          ? 1.75 + Math.sin(this.animElapsed * 3.1) * 0.16 + Math.cos(this.animElapsed * 5.3) * 0.08
          : 1.65;
      } else if (this.state.mode === 'bd-fish') {
        this.bdFish.update(this.animElapsed, rawDelta);
      } else if (this.state.mode === 'dragon-farm') {
        this.dragonFarm.update(this.animElapsed, rawDelta);
      } else if (this.state.mode === 'apple-date-farm') {
        this.appleDateFarm.update(this.animElapsed, rawDelta);
      } else if (this.state.mode === 'hydroponic-rooftop') {
        this.hydroponicRooftop.update(this.animElapsed, rawDelta);
        if (this.state.hydroponicRooftop.autoPlayShots || this.state.hydroponicRooftop.shot !== 'overview') {
          const activeSpec =
            HYDRO_SHOT_OPTIONS.find((s) => s.id === this.state.hydroponicRooftop.shot) ??
            HYDRO_SHOT_OPTIONS[0];
          this.hydroShotClock += rawDelta;
          const tShot = Math.min(1, this.hydroShotClock / activeSpec.durationSec);
          if (this.state.hydroponicRooftop.shot !== 'overview' && !this.transitioningCamera && !this.orbitCameraEnabled) {
            const pose = this.hydroponicRooftop.getShotCamera(this.state.hydroponicRooftop.shot, tShot);
            this.camera.position.lerp(pose.pos, 1 - Math.exp(-5 * rawDelta));
            this.controls.target.lerp(pose.target, 1 - Math.exp(-5 * rawDelta));
            if (Math.abs(this.camera.fov - pose.fov) > 0.05) {
              this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, pose.fov, 1 - Math.exp(-5 * rawDelta));
              this.camera.updateProjectionMatrix();
            }
          }
          if (this.state.hydroponicRooftop.autoPlayShots && this.hydroShotClock >= activeSpec.durationSec) {
            this.hydroShotClock = 0;
            const order = HYDRO_SHOT_OPTIONS.filter((s) => s.id !== 'overview');
            const curIdx = order.findIndex((s) => s.id === this.state.hydroponicRooftop.shot);
            const nextShot = order[(curIdx + 1) % order.length].id;
            this.state = {
              ...this.state,
              hydroponicRooftop: { ...this.state.hydroponicRooftop, shot: nextShot },
            };
            this.hydroponicRooftop.applyConfig(this.state.hydroponicRooftop);
          }
        }
      } else if (this.state.mode === 'macha-goat-farm') {
        if (this.state.machaGoatFarm.autoPlayShots || this.state.machaGoatFarm.shot !== 'overview') {
          const activeSpec =
            MACHA_SHOT_OPTIONS.find((s) => s.id === this.state.machaGoatFarm.shot) ??
            MACHA_SHOT_OPTIONS[0];
          this.machaShotClock += rawDelta;
          const tShot = Math.min(1, this.machaShotClock / activeSpec.durationSec);
          this.machaGoatFarm.setShotProgress(this.state.machaGoatFarm.shot, tShot);
          if (this.state.machaGoatFarm.shot !== 'overview' && !this.transitioningCamera && !this.orbitCameraEnabled) {
            const pose = this.machaGoatFarm.getShotCamera(this.state.machaGoatFarm.shot, tShot);
            if (pose.instantCut) {
              this.camera.position.copy(pose.position);
              this.controls.target.copy(pose.target);
              this.camera.fov = pose.fov;
              this.camera.updateProjectionMatrix();
            } else {
              this.camera.position.lerp(pose.position, 1 - Math.exp(-5 * rawDelta));
              this.controls.target.lerp(pose.target, 1 - Math.exp(-5 * rawDelta));
              if (Math.abs(this.camera.fov - pose.fov) > 0.05) {
                this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, pose.fov, 1 - Math.exp(-5 * rawDelta));
                this.camera.updateProjectionMatrix();
              }
            }
          }
          if (this.state.machaGoatFarm.autoPlayShots && this.machaShotClock >= activeSpec.durationSec) {
            this.machaShotClock = 0;
            const order = MACHA_SHOT_OPTIONS.filter((s) => s.id !== 'overview');
            const curIdx = order.findIndex((s) => s.id === this.state.machaGoatFarm.shot);
            const nextShot = order[(curIdx + 1) % order.length].id;
            const nextWeather = nextShot === 'shot-2' || nextShot === 'shot-4' ? 'monsoon' : 'sunny';
            this.state = {
              ...this.state,
              machaGoatFarm: {
                ...this.state.machaGoatFarm,
                shot: nextShot,
                weather: nextWeather,
              },
            };
            this.machaGoatFarm.setShotProgress(nextShot, 0);
            this.machaGoatFarm.applyConfig(this.state.machaGoatFarm);
            const isRain = nextWeather === 'monsoon';
            this.keyLight.color.set(isRain ? '#E6F1FA' : '#FFF6E0');
            this.keyLight.intensity = isRain ? 1.55 : 2.0;
            this.hemiLight.color.set(isRain ? '#C4D7E6' : '#9FD8FF');
            this.hemiLight.groundColor.set(isRain ? '#788B96' : '#8BAE6E');
            this.hemiLight.intensity = isRain ? 1.38 : 1.18;
            this.applyBackdrop(this.state.backdrop);
          }
        } else {
          this.machaGoatFarm.setShotProgress('overview', 0);
        }
        this.machaGoatFarm.update(this.animElapsed, rawDelta);
      } else if (this.state.mode === 'rooftop-pigeon-farm') {
        if (this.state.rooftopPigeonFarm.autoPlayScenes || this.state.rooftopPigeonFarm.scene !== 'overview') {
          const activeSpec =
            PIGEON_SCENE_OPTIONS.find((s) => s.id === this.state.rooftopPigeonFarm.scene) ??
            PIGEON_SCENE_OPTIONS[0];
          this.pigeonSceneClock += rawDelta;
          const tScene = Math.min(1, this.pigeonSceneClock / activeSpec.durationSec);
          this.rooftopPigeonFarm.setSceneProgress(this.state.rooftopPigeonFarm.scene, tScene);
          if (this.state.rooftopPigeonFarm.scene !== 'overview' && !this.transitioningCamera && !this.orbitCameraEnabled) {
            const pose = this.rooftopPigeonFarm.getSceneCamera(this.state.rooftopPigeonFarm.scene, tScene);
            if (pose.instantCut) {
              this.camera.position.copy(pose.position);
              this.controls.target.copy(pose.target);
              this.camera.fov = pose.fov;
              this.camera.updateProjectionMatrix();
            } else {
              this.camera.position.lerp(pose.position, 1 - Math.exp(-5 * rawDelta));
              this.controls.target.lerp(pose.target, 1 - Math.exp(-5 * rawDelta));
              if (Math.abs(this.camera.fov - pose.fov) > 0.05) {
                this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, pose.fov, 1 - Math.exp(-5 * rawDelta));
                this.camera.updateProjectionMatrix();
              }
            }
          }
          if (this.state.rooftopPigeonFarm.autoPlayScenes && this.pigeonSceneClock >= activeSpec.durationSec) {
            this.pigeonSceneClock = 0;
            const order = PIGEON_SCENE_OPTIONS.filter((s) => s.id !== 'overview');
            const curIdx = order.findIndex((s) => s.id === this.state.rooftopPigeonFarm.scene);
            const nextScene = order[(curIdx + 1) % order.length].id;
            const nextLighting = nextScene === 'scene-6' ? 'golden-hour' : 'daylight';
            this.state = {
              ...this.state,
              rooftopPigeonFarm: {
                ...this.state.rooftopPigeonFarm,
                scene: nextScene,
                lighting: nextLighting,
              },
            };
            this.rooftopPigeonFarm.setSceneProgress(nextScene, 0);
            this.rooftopPigeonFarm.applyConfig(this.state.rooftopPigeonFarm);
            const isGolden = nextLighting === 'golden-hour';
            this.keyLight.color.set(isGolden ? '#FFD09A' : '#FFF8E6');
            this.keyLight.intensity = isGolden ? 2.15 : 1.95;
            this.keyLight.position.set(isGolden ? -12.0 : 10.5, isGolden ? 9.5 : 17.0, isGolden ? 11.0 : 13.0);
            this.hemiLight.color.set(isGolden ? '#FFD8B0' : '#9AD8FF');
            this.hemiLight.groundColor.set(isGolden ? '#B68A6E' : '#8BA4B8');
            this.hemiLight.intensity = isGolden ? 1.15 : 1.25;
            this.rimLight.color.set(isGolden ? '#FFC996' : '#CCE9FF');
            this.rimLight.intensity = isGolden ? 0.85 : 0.65;
            this.rimLight.position.set(isGolden ? 11.0 : -11.0, 8.0, -10.0);
            this.applyBackdrop(this.state.backdrop);
          }
        } else {
          this.rooftopPigeonFarm.setSceneProgress('overview', 0);
        }
        this.rooftopPigeonFarm.update(this.animElapsed, rawDelta);
      }
      if (this.state.mode !== 'hilsa' && this.state.mode !== 'dragon-farm' && this.state.mode !== 'apple-date-farm' && this.state.mode !== 'hydroponic-rooftop' && this.state.mode !== 'macha-goat-farm' && this.state.mode !== 'rooftop-pigeon-farm') {
        this.keyLight.intensity = this.state.mode === 'bd-fish' ? 1.55 : 1.65;
      }
    } else {
      this.rig.updateProcedural(this.animElapsed, rawDelta, false);
      if (this.state.mode === 'bear') {
        // Keep physics, ragdoll limb dragging, poke impulses & props interactive while paused
        this.bear.update(this.animElapsed, rawDelta);
      } else if (this.state.mode === 'raccoon') {
        this.raccoon.update(this.animElapsed, rawDelta);
      } else if (this.state.mode === 'hilsa') {
        this.hilsa.update(this.animElapsed, 0);
      } else if (this.state.mode === 'bd-fish') {
        this.bdFish.update(this.animElapsed, 0);
      } else if (this.state.mode === 'dragon-farm') {
        this.dragonFarm.update(this.animElapsed, 0);
      } else if (this.state.mode === 'apple-date-farm') {
        this.appleDateFarm.update(this.animElapsed, 0);
      } else if (this.state.mode === 'hydroponic-rooftop') {
        this.hydroponicRooftop.update(this.animElapsed, 0);
      } else if (this.state.mode === 'macha-goat-farm') {
        this.machaGoatFarm.update(this.animElapsed, 0);
      } else if (this.state.mode === 'rooftop-pigeon-farm') {
        this.rooftopPigeonFarm.update(this.animElapsed, 0);
      }
    }

    // Free-fly WASD / Arrow / Q / E camera navigation in World mode
    if (this.state.mode === 'world' && this.pressedKeys.size > 0) {
      const speedMult =
        this.pressedKeys.has('ShiftLeft') || this.pressedKeys.has('ShiftRight') ? 2.4 : 1.0;
      const moveDist = 11.5 * speedMult * rawDelta;

      let fwdInput = 0;
      let rightInput = 0;
      let upInput = 0;

      if (this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp')) fwdInput += 1;
      if (this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown')) fwdInput -= 1;
      if (this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight')) rightInput += 1;
      if (this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft')) rightInput -= 1;
      if (this.pressedKeys.has('KeyE') || this.pressedKeys.has('PageUp')) upInput += 1;
      if (this.pressedKeys.has('KeyQ') || this.pressedKeys.has('PageDown')) upInput -= 1;

      if (fwdInput !== 0 || rightInput !== 0 || upInput !== 0) {
        this.transitioningCamera = false;
        this.orbitCameraEnabled = false;

        this.camera.getWorldDirection(this.flyForward);
        this.flyForward.y = 0;
        if (this.flyForward.lengthSq() > 0.0001) {
          this.flyForward.normalize();
        } else {
          this.flyForward.set(0, 0, -1);
        }
        this.flyRight.crossVectors(this.flyForward, this.flyUp).normalize();

        _vec3A.set(0, 0, 0);
        if (fwdInput !== 0) _vec3A.addScaledVector(this.flyForward, fwdInput * moveDist);
        if (rightInput !== 0) _vec3A.addScaledVector(this.flyRight, rightInput * moveDist);
        if (upInput !== 0) _vec3A.y += upInput * moveDist * 0.8;

        this.camera.position.add(_vec3A);
        this.controls.target.add(_vec3A);
      }
    }

    // Smooth camera preset transition (cubic-bezier(0.22, 1, 0.36, 1) for Apple & Date Farm)
    if (this.transitioningCamera) {
      if (this.useBezierCam) {
        this.camTransitionElapsed += rawDelta;
        const u = Math.min(1, this.camTransitionElapsed / this.camTransitionDuration);
        const ease = solveCubicBezier(u, 0.22, 1, 0.36, 1);
        this.camera.position.lerpVectors(this.camStartPos, this.targetCamPos, ease);
        this.controls.target.lerpVectors(this.ctrlStartPos, this.targetCtrlPos, ease);
        if (u >= 1) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.transitioningCamera = false;
          this.useBezierCam = false;
        }
      } else {
        const alpha = 1 - Math.exp(-7 * rawDelta);
        this.camera.position.lerp(this.targetCamPos, alpha);
        this.controls.target.lerp(this.targetCtrlPos, alpha);
        if (
          this.camera.position.distanceTo(this.targetCamPos) < 0.005 &&
          this.controls.target.distanceTo(this.targetCtrlPos) < 0.005
        ) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetCtrlPos);
          this.transitioningCamera = false;
        }
      }
    } else if (this.orbitCameraEnabled) {
      _vec3B.copy(this.camera.position).sub(this.controls.target);
      const rot = rawDelta * 0.45;
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      const nx = _vec3B.x * c - _vec3B.z * s;
      const nz = _vec3B.x * s + _vec3B.z * c;
      this.camera.position.set(
        this.controls.target.x + nx,
        this.camera.position.y,
        this.controls.target.z + nz
      );
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);

    this.controls.dispose();
    this.rig.dispose();
    this.world.dispose();
    this.cowCalf.dispose();
    this.bear.dispose();
    this.raccoon.dispose();
    this.fish.dispose();
    this.tiger.dispose();
    this.tigerCub.dispose();
    this.goat.dispose();
    this.hilsa.dispose();
    this.bdFish.dispose();
    this.dragonFarm.dispose();
    this.appleDateFarm.dispose();
    this.hydroponicRooftop.dispose();
    this.machaGoatFarm.dispose();
    this.rooftopPigeonFarm.dispose();
    this.mats.dispose();
    this.floorMesh.geometry.dispose();
    this.floorMat.dispose();
    this.chromaShadowMat.dispose();
    this.contactShadowMesh.geometry.dispose();
    this.contactShadowMat.dispose();
    this.contactShadowTex.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
