import * as THREE from 'three';
import type {
  RaccoonAnimationId,
  RaccoonConfig,
  RaccoonExpressionId,
  RaccoonFurId,
  RaccoonObjectId,
} from '../types/studio';

interface VerletNode {
  id: string;
  pos: THREE.Vector3;
  prev: THREE.Vector3;
  radius: number;
  mass: number;
}

interface VerletLink {
  a: number;
  b: number;
  len: number;
  stiffness: number;
}

interface InteractiveProp {
  id: RaccoonObjectId;
  group: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  angVel: THREE.Vector3;
  homePos: THREE.Vector3;
  radius: number;
  restY: number;
  edible: boolean;
  heldByPaws: boolean;
  scale: number;
}

interface ParticleFx {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  isWater?: boolean;
}

export interface RaccoonController {
  root: THREE.Group;
  raccoonRoot: THREE.Group;
  clearingGroup: THREE.Group;
  bones: Record<string, THREE.Object3D>;
  pickableMeshes: THREE.Object3D[];
  applyConfig: (config: RaccoonConfig) => void;
  update: (elapsedSec: number, dt: number) => void;
  setLookTarget: (ndcX: number, ndcY: number) => void;
  grabObject: (id?: RaccoonObjectId) => void;
  dropObject: () => void;
  pushObject: (id?: RaccoonObjectId) => void;
  throwObject: (id?: RaccoonObjectId) => void;
  triggerEat: (id?: RaccoonObjectId) => void;
  triggerWash: (id?: RaccoonObjectId) => void;
  reactToSound: () => void;
  poke: (direction?: THREE.Vector3, strength?: number, partName?: string) => void;
  resetAll: () => void;
  startDrag: (partName: string, worldPoint: THREE.Vector3) => void;
  moveDrag: (worldPoint: THREE.Vector3) => void;
  endDrag: () => void;
  getHeldObject: () => RaccoonObjectId | null;
  setExportPBRMode: (enabled: boolean) => void;
  dispose: () => void;
}

interface RaccoonPalette {
  body: string;
  saddle: string;
  belly: string;
  cheek: string;
  mask: string;
  glove: string;
  tailLight: string;
  tailDark: string;
  earInner: string;
  earTrim: string;
  nose: string;
  lip: string;
  pad: string;
  claw: string;
  irisOuter: string;
  irisInner: string;
  sheen: string;
}

const RACCOON_PALETTES: Record<RaccoonFurId, RaccoonPalette> = {
  classic: {
    body: '#8F949C',
    saddle: '#5D636D',
    belly: '#C9CDD2',
    cheek: '#EAECEE',
    mask: '#262B34',
    glove: '#363C46',
    tailLight: '#BFC4CB',
    tailDark: '#262B34',
    earInner: '#6D6566',
    earTrim: '#F0F1F2',
    nose: '#1E2025',
    lip: '#333036',
    pad: '#2F2C33',
    claw: '#DDD4C3',
    irisOuter: '#3B2314',
    irisInner: '#9D6834',
    sheen: '#CFD4DC',
  },
  'red-forest': {
    body: '#AC6541',
    saddle: '#7A4228',
    belly: '#DEBA97',
    cheek: '#F4E4D1',
    mask: '#3F2316',
    glove: '#4E2E1F',
    tailLight: '#CFA07A',
    tailDark: '#3F2316',
    earInner: '#8E5A49',
    earTrim: '#F5E7D7',
    nose: '#231A18',
    lip: '#3D2722',
    pad: '#3B2822',
    claw: '#E6DAC4',
    irisOuter: '#422312',
    irisInner: '#BD7934',
    sheen: '#E4B894',
  },
  blonde: {
    body: '#D1B27E',
    saddle: '#A88753',
    belly: '#EDE0C5',
    cheek: '#F8F1E1',
    mask: '#644B2F',
    glove: '#7B5E3D',
    tailLight: '#E7D4AF',
    tailDark: '#644B2F',
    earInner: '#B49173',
    earTrim: '#F9F3E6',
    nose: '#322620',
    lip: '#4B382D',
    pad: '#4A392E',
    claw: '#ECE3CE',
    irisOuter: '#4E3118',
    irisInner: '#C38941',
    sheen: '#EFE0BE',
  },
  melanistic: {
    body: '#3C414A',
    saddle: '#252931',
    belly: '#565C66',
    cheek: '#727883',
    mask: '#15181E',
    glove: '#1D2128',
    tailLight: '#4C525C',
    tailDark: '#15181E',
    earInner: '#3E363A',
    earTrim: '#7D8490',
    nose: '#101216',
    lip: '#22242B',
    pad: '#1E1E24',
    claw: '#9A938A',
    irisOuter: '#352113',
    irisInner: '#8F5F30',
    sheen: '#6B727F',
  },
  'silver-frost': {
    body: '#BCC4CE',
    saddle: '#8A94A3',
    belly: '#E3E8EE',
    cheek: '#F5F7FA',
    mask: '#404A58',
    glove: '#535E6E',
    tailLight: '#DFE5EC',
    tailDark: '#404A58',
    earInner: '#9D969C',
    earTrim: '#F7F9FB',
    nose: '#242930',
    lip: '#3E424A',
    pad: '#3B3F48',
    claw: '#EAE4D9',
    irisOuter: '#333C4B',
    irisInner: '#7896B5',
    sheen: '#EEF2F7',
  },
  leucistic: {
    body: '#EAE2D2',
    saddle: '#D1C4AD',
    belly: '#F6F1E7',
    cheek: '#FCF9F3',
    mask: '#8B7968',
    glove: '#9F8D7B',
    tailLight: '#F3ECE0',
    tailDark: '#8B7968',
    earInner: '#C9A89B',
    earTrim: '#FFFFFF',
    nose: '#544038',
    lip: '#6B5248',
    pad: '#735B51',
    claw: '#EDE5D7',
    irisOuter: '#493120',
    irisInner: '#AD7B4D',
    sheen: '#FFFFFF',
  },
};

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function smoothstep01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function sampleKeyedProfile(
  keys: number[],
  values: number[],
  u: number,
  minVal = -Infinity
): number {
  const n = keys.length;
  if (u <= keys[0]) return Math.max(minVal, values[0]);
  if (u >= keys[n - 1]) return Math.max(minVal, values[n - 1]);
  let idx = 0;
  for (let i = 0; i < n - 1; i++) {
    if (u >= keys[i] && u <= keys[i + 1]) {
      idx = i;
      break;
    }
  }
  const k0 = keys[idx];
  const k1 = keys[idx + 1];
  const span = Math.max(1e-6, k1 - k0);
  const t = (u - k0) / span;
  const p0 = values[Math.max(0, idx - 1)];
  const p1 = values[idx];
  const p2 = values[idx + 1];
  const p3 = values[Math.min(n - 1, idx + 2)];
  const m1 = 0.5 * (p2 - p0);
  const m2 = 0.5 * (p3 - p1);
  const t2 = t * t;
  const t3 = t2 * t;
  const v =
    (2 * t3 - 3 * t2 + 1) * p1 +
    (t3 - 2 * t2 + t) * m1 +
    (-2 * t3 + 3 * t2) * p2 +
    (t3 - t2) * m2;
  return Math.max(minVal, v);
}

function stitchCylindricalNormals(
  geo: THREE.BufferGeometry,
  rings: number,
  radialSegs: number,
  startPoleNormal: THREE.Vector3,
  endPoleNormal: THREE.Vector3
): void {
  geo.computeVertexNormals();
  const nAttr = geo.attributes.normal as THREE.BufferAttribute;
  const stride = radialSegs + 1;
  for (let i = 1; i < rings; i++) {
    const a = i * stride;
    const b = a + radialSegs;
    const nx = nAttr.getX(a) + nAttr.getX(b);
    const ny = nAttr.getY(a) + nAttr.getY(b);
    const nz = nAttr.getZ(a) + nAttr.getZ(b);
    const inv = 1 / Math.max(1e-6, Math.hypot(nx, ny, nz));
    nAttr.setXYZ(a, nx * inv, ny * inv, nz * inv);
    nAttr.setXYZ(b, nx * inv, ny * inv, nz * inv);
  }
  for (let j = 0; j < stride; j++) {
    nAttr.setXYZ(j, startPoleNormal.x, startPoleNormal.y, startPoleNormal.z);
    const e = rings * stride + j;
    nAttr.setXYZ(e, endPoleNormal.x, endPoleNormal.y, endPoleNormal.z);
  }
  nAttr.needsUpdate = true;
}

function createNormalInflatedOutlineGeo(
  src: THREE.BufferGeometry,
  offset = 0.0085
): THREE.BufferGeometry {
  const g = src.clone();
  const pos = g.attributes.position as THREE.BufferAttribute;
  const norm = g.attributes.normal as THREE.BufferAttribute;
  if (pos && norm) {
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(
        i,
        pos.getX(i) + norm.getX(i) * offset,
        pos.getY(i) + norm.getY(i) * offset,
        pos.getZ(i) + norm.getZ(i) * offset
      );
    }
    pos.needsUpdate = true;
  }
  const morphPos = g.morphAttributes?.position;
  if (morphPos) {
    for (let m = 0; m < morphPos.length; m++) {
      const mp = morphPos[m] as THREE.BufferAttribute;
      for (let i = 0; i < mp.count; i++) {
        mp.setXYZ(
          i,
          mp.getX(i) + norm.getX(i) * offset,
          mp.getY(i) + norm.getY(i) * offset,
          mp.getZ(i) + norm.getZ(i) * offset
        );
      }
      mp.needsUpdate = true;
    }
  }
  return g;
}

function createTwoToneGradientMap(): THREE.DataTexture {
  const data = new Uint8Array([174, 174, 174, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function mixHex(a: string, b: string, t: number): string {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  ca.lerp(cb, t);
  return `#${ca.getHexString()}`;
}

/**
 * Color-blocked 3D Flat Vector torso texture:
 * - u = 0.25 -> dorsal spine saddle (arched dark raccoon back band + chevron scallops)
 * - u = 0.75 -> plush lighter cream belly & chest bib
 * - flanks stay pure palette.body so seamless SkinnedMesh legs blend with ZERO seam!
 */
function createVectorTorsoTexture(
  palette: RaccoonPalette,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = palette.body;
  ctx.fillRect(0, 0, w, h);

  // Darker dorsal saddle stripe along u = 0.25
  const dorsalX = w * 0.25;
  ctx.fillStyle = mixHex(palette.body, palette.saddle, 0.75);
  ctx.beginPath();
  ctx.ellipse(dorsalX, h * 0.48, w * 0.165, h * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp inner dorsal ridge stripe
  ctx.fillStyle = palette.saddle;
  ctx.beginPath();
  ctx.ellipse(dorsalX, h * 0.48, w * 0.095, h * 0.39, 0, 0, Math.PI * 2);
  ctx.fill();

  // Minimal flat-vector chevron scallops along shoulders, spine & rump
  ctx.fillStyle = mixHex(palette.saddle, palette.mask, 0.38);
  for (let i = 0; i < 5; i++) {
    const cy = h * (0.24 + i * 0.125);
    const span = w * (0.056 - i * 0.003);
    ctx.beginPath();
    ctx.moveTo(dorsalX, cy + 18);
    ctx.lineTo(dorsalX - span, cy - 8);
    ctx.lineTo(dorsalX, cy + 3);
    ctx.lineTo(dorsalX + span, cy - 8);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle curved shoulder & haunch flank tone blocks for extra flat-vector richness
  ctx.fillStyle = mixHex(palette.body, palette.saddle, 0.22);
  for (const fx of [0.05, 0.45]) {
    ctx.beginPath();
    ctx.ellipse(w * fx, h * 0.72, w * 0.068, h * 0.14, fx < 0.25 ? 0.18 : -0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Light cream belly & chest bib along u = 0.75 with soft scalloped edge
  const bellyX = w * 0.75;
  ctx.fillStyle = palette.belly;
  ctx.beginPath();
  ctx.ellipse(bellyX, h * 0.49, w * 0.135, h * 0.40, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp soft-white chest ruff shield near neck
  ctx.fillStyle = palette.cheek;
  ctx.beginPath();
  ctx.ellipse(bellyX, h * 0.22, w * 0.095, h * 0.145, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft fur V-notches where chest bib meets neck/shoulders
  ctx.fillStyle = palette.body;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(bellyX + s * w * 0.092, h * 0.16);
    ctx.lineTo(bellyX + s * w * 0.042, h * 0.24);
    ctx.lineTo(bellyX + s * w * 0.105, h * 0.26);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Limb coat texture transitioning cleanly from pure body flank color at upper socket (v=0)
 * into signature dark raccoon "gloves/socks" at lower wrists and paws (v=1).
 */
function createVectorLimbTexture(
  palette: RaccoonPalette,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = palette.body;
  ctx.fillRect(0, 0, w, h);

  // Scalloped transition band into mid-tone then dark glove (canvasY=0 is paw, canvasY=h is shoulder/haunch)
  const midCol = mixHex(palette.body, palette.glove, 0.52);
  ctx.fillStyle = midCol;
  ctx.fillRect(0, 0, w, h * 0.40);
  const bumps = 6;
  for (let i = 0; i <= bumps; i++) {
    ctx.beginPath();
    ctx.arc((i / bumps) * w, h * 0.40, w / (bumps * 1.9), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = palette.glove;
  ctx.fillRect(0, 0, w, h * 0.24);
  for (let i = 0; i <= bumps; i++) {
    ctx.beginPath();
    ctx.arc((i / bumps) * w, h * 0.24, w / (bumps * 2.0), 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Iconic flat-vector ringed raccoon tail texture (v=0 base -> v=1 tail tip at canvasY=0).
 * Crisp 6 alternating dark/light rings ending in a solid rounded dark tip!
 */
function createVectorTailTexture(
  palette: RaccoonPalette,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = palette.tailLight;
  ctx.fillRect(0, 0, w, h);

  // Subtle body blend deep inside rump root (canvasY=h -> embedded inside pelvis)
  ctx.fillStyle = palette.body;
  ctx.fillRect(0, h * 0.86, w, h * 0.14);

  // Bold alternating dark rings + solid dark tip (canvasY=0) with scalloped fringes
  const bands: Array<[number, number, string]> = [
    [0.0, 0.145, palette.tailDark],   // solid dark tip
    [0.215, 0.305, palette.tailDark], // ring 5
    [0.375, 0.465, palette.tailDark], // ring 4
    [0.535, 0.625, palette.tailDark], // ring 3
    [0.695, 0.775, palette.tailDark], // ring 2
    [0.835, 0.895, palette.saddle],   // root transition band
  ];

  for (const [y0, y1, col] of bands) {
    ctx.fillStyle = col;
    ctx.fillRect(0, y0 * h, w, (y1 - y0) * h);
    if (y0 > 0) {
      const waves = 8;
      for (let i = 0; i <= waves; i++) {
        ctx.beginPath();
        ctx.arc((i / waves) * w, y1 * h, w / (waves * 2.2), 0, Math.PI);
        ctx.fill();
      }
      // Subtle top edge scallops for fluffy flat-vector ring silhouette
      for (let i = 0; i <= waves; i++) {
        ctx.beginPath();
        ctx.arc(((i + 0.5) / waves) * w, y0 * h, w / (waves * 2.6), Math.PI, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Crisp lighter highlight strip on light rings
  ctx.fillStyle = palette.cheek;
  ctx.globalAlpha = 0.36;
  for (const [y0, y1] of [
    [0.145, 0.215],
    [0.305, 0.375],
    [0.465, 0.535],
    [0.625, 0.695],
    [0.775, 0.835],
  ]) {
    ctx.fillRect(w * 0.14, y0 * h + 4, w * 0.72, (y1 - y0) * h - 8);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Iconic symmetrical flat-vector raccoon face mask texture projected cleanly
 * onto createRaccoonHeadGeo() where u = 0.5 is dead-center front (+Z), v = 0.5 is eye horizon!
 */
function createVectorHeadTexture(
  palette: RaccoonPalette,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base head fur color
  ctx.fillStyle = palette.body;
  ctx.fillRect(0, 0, w, h);

  // Subtle darker forehead cap above brow
  ctx.fillStyle = mixHex(palette.body, palette.saddle, 0.56);
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.26, w * 0.28, h * 0.20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back-of-head crown tone for seamless neck blend
  ctx.fillStyle = palette.saddle;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.09, w * 0.48, h * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft wide cream lower-cheek & muzzle sweep matching real raccoon silhouette
  ctx.fillStyle = palette.cheek;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(w * (0.5 + s * 0.145), h * 0.625, w * 0.135, h * 0.105, s * -0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cream chin/under-muzzle wash
  ctx.fillStyle = palette.cheek;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.72, w * 0.18, h * 0.115, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp bright cream eyebrow highlights painted right above the bandit mask
  ctx.fillStyle = palette.cheek;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(w * (0.5 + s * 0.082), h * 0.39, w * 0.072, h * 0.028, s * -0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sleek, iconic symmetrical dark BANDIT MASK sweeping gently down toward outer cheeks
  ctx.fillStyle = palette.mask;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(w * (0.5 + s * 0.022), h * 0.445);
    ctx.quadraticCurveTo(w * (0.5 + s * 0.105), h * 0.405, w * (0.5 + s * 0.215), h * 0.485);
    ctx.quadraticCurveTo(w * (0.5 + s * 0.242), h * 0.545, w * (0.5 + s * 0.195), h * 0.585);
    ctx.quadraticCurveTo(w * (0.5 + s * 0.108), h * 0.592, w * (0.5 + s * 0.028), h * 0.548);
    ctx.quadraticCurveTo(w * (0.5 + s * 0.015), h * 0.495, w * (0.5 + s * 0.022), h * 0.445);
    ctx.closePath();
    ctx.fill();
  }

  // Narrow crisp forehead/nose-bridge stripe running cleanly down toward snout
  ctx.fillStyle = palette.mask;
  ctx.beginPath();
  ctx.moveTo(w * 0.485, h * 0.305);
  ctx.lineTo(w * 0.515, h * 0.305);
  ctx.lineTo(w * 0.522, h * 0.61);
  ctx.lineTo(w * 0.478, h * 0.61);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Smooth short fur texture for Soft Matte PBR toggle mode.
 */
function createSoftFurTexture(
  palette: RaccoonPalette,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = palette.body;
  ctx.fillRect(0, 0, size, size);
  const rng = seededRandom(4421);
  for (let i = 0; i < 1400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 5 + rng() * 9;
    ctx.strokeStyle = i % 3 === 0 ? palette.saddle : i % 3 === 1 ? palette.belly : palette.body;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 2.5, y + len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createRaccoonAudio() {
  let ctx: AudioContext | null = null;
  const ensureCtx = (): AudioContext | null => {
    try {
      if (!ctx) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  };

  const playTone = (
    f0: number,
    f1: number,
    dur: number,
    peak: number,
    wave: OscillatorType = 'triangle',
    cutoff = 1400
  ): void => {
    const ac = ensureCtx();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const filter = ac.createBiquadFilter();
    const gain = ac.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  const playNoise = (dur: number, peak: number, freq: number, q = 1.6): void => {
    const ac = ensureCtx();
    if (!ac) return;
    const n = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, n, ac.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ac.createGain();
    const t = ac.currentTime;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(t);
  };

  return {
    chitter: () => {
      playTone(540, 790, 0.09, 0.06, 'triangle', 1600);
      setTimeout(() => playTone(680, 920, 0.08, 0.05, 'triangle', 1800), 85);
    },
    chirp: () => playTone(460, 860, 0.14, 0.065, 'sine', 1900),
    splash: () => {
      playNoise(0.14, 0.05, 1650, 0.9);
      playTone(280, 180, 0.08, 0.025, 'sine', 900);
    },
    nibble: () => playNoise(0.065, 0.04, 1550, 2.0),
    patter: () => playTone(115, 58, 0.07, 0.032, 'sine', 280),
    clatter: () => {
      playTone(620, 440, 0.12, 0.05, 'square', 1400);
      playNoise(0.09, 0.045, 2400, 1.4);
    },
    dispose: () => {
      if (ctx) {
        void ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}

/**
 * Single continuous variable-radius raccoon torso SkinnedMesh:
 * signature arched high-rump posture flowing smoothly into plump belly,
 * tapered shoulders, neck & head socket.
 * Skinned across [0:Hips, 1:Spine, 2:Chest, 3:Neck, 4:Head].
 */
function createUnifiedRaccoonTorsoGeo(): THREE.BufferGeometry {
  const zKeys = [-0.54, -0.48, -0.39, -0.24, -0.06, 0.12, 0.27, 0.39, 0.49, 0.57, 0.62];
  const cyVals = [0.54, 0.55, 0.57, 0.585, 0.575, 0.555, 0.545, 0.565, 0.595, 0.62, 0.625];
  const rxVals = [0.004, 0.135, 0.228, 0.272, 0.268, 0.248, 0.218, 0.178, 0.145, 0.115, 0.004];
  const ryTopVals = [0.004, 0.120, 0.205, 0.248, 0.242, 0.215, 0.195, 0.158, 0.132, 0.105, 0.004];
  const ryBotVals = [0.004, 0.115, 0.195, 0.242, 0.258, 0.238, 0.202, 0.162, 0.135, 0.105, 0.004];

  const boneZ = [-0.30, -0.08, 0.18, 0.41, 0.58];
  const rings = 48;
  const radialSegs = 36;
  const stride = radialSegs + 1;
  const vCount = (rings + 1) * stride;

  const positions = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const skinIndices = new Uint16Array(vCount * 4);
  const skinWeights = new Float32Array(vCount * 4);
  const breathePos = new Float32Array(vCount * 3);
  const swallowPos = new Float32Array(vCount * 3);

  const zMin = zKeys[0];
  const zMax = zKeys[zKeys.length - 1];

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const tc = 0.5 - 0.5 * Math.cos(t * Math.PI);
    const z = THREE.MathUtils.lerp(zMin, zMax, tc);

    let cy = sampleKeyedProfile(zKeys, cyVals, z);
    let rx = sampleKeyedProfile(zKeys, rxVals, z, 0.004);
    let ryTop = sampleKeyedProfile(zKeys, ryTopVals, z, 0.004);
    let ryBot = sampleKeyedProfile(zKeys, ryBotVals, z, 0.004);

    if (i === 0 || i === rings) {
      rx = 0.003;
      ryTop = 0.003;
      ryBot = 0.003;
      cy = i === 0 ? cyVals[0] : cyVals[cyVals.length - 1];
    }

    const rawW = [0, 0, 0, 0, 0];
    if (z <= boneZ[0]) {
      rawW[0] = 1;
    } else if (z <= boneZ[1]) {
      const s = smoothstep01((z - boneZ[0]) / (boneZ[1] - boneZ[0]));
      rawW[0] = 1 - s;
      rawW[1] = s;
    } else if (z <= boneZ[2]) {
      const s = smoothstep01((z - boneZ[1]) / (boneZ[2] - boneZ[1]));
      rawW[1] = 1 - s;
      rawW[2] = s;
    } else if (z <= boneZ[3]) {
      const s = smoothstep01((z - boneZ[2]) / (boneZ[3] - boneZ[2]));
      rawW[2] = 1 - s;
      rawW[3] = s;
    } else if (z <= boneZ[4]) {
      const s = smoothstep01((z - boneZ[3]) / (boneZ[4] - boneZ[3]));
      rawW[3] = 1 - s;
      rawW[4] = s;
    } else {
      rawW[4] = 1;
    }

    const pairs = rawW
      .map((w, bi) => ({ bi, w }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 4);
    const wSum = pairs.reduce((acc, p) => acc + p.w, 0) || 1;

    const chestBreathe = Math.exp(-Math.pow((z - 0.04) / 0.25, 2));
    const neckSwallow = Math.exp(-Math.pow((z - 0.44) / 0.11, 2));

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const ry = sinT >= 0 ? ryTop : ryBot;
      const x = cosT * rx;
      const y = cy + sinT * ry;

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = tc;

      for (let k = 0; k < 4; k++) {
        skinIndices[idx * 4 + k] = pairs[k]?.bi ?? 0;
        skinWeights[idx * 4 + k] = (pairs[k]?.w ?? 0) / wSum;
      }

      const bAmt = chestBreathe * 0.022;
      breathePos[idx * 3] = x + cosT * bAmt;
      breathePos[idx * 3 + 1] = y + sinT * bAmt * 0.85;
      breathePos[idx * 3 + 2] = z;

      const sAmt = neckSwallow * (sinT < 0 ? 0.026 : 0.008);
      swallowPos[idx * 3] = x + cosT * sAmt * 0.45;
      swallowPos[idx * 3 + 1] = y + sinT * sAmt;
      swallowPos[idx * 3 + 2] = z;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.morphAttributes.position = [
    new THREE.BufferAttribute(breathePos, 3),
    new THREE.BufferAttribute(swallowPos, 3),
  ];

  stitchCylindricalNormals(
    geo,
    rings,
    radialSegs,
    new THREE.Vector3(0, 0, -1),
    new THREE.Vector3(0, 0, 1)
  );
  return geo;
}

/**
 * Seamless continuous variable-radius leg SkinnedMesh flowing directly from
 * torso shoulder/haunch down into wrist/ankle with ZERO bulky ball joints.
 */
function createSeamlessLimbGeo(
  isFront: boolean,
  side: -1 | 1,
  upperBoneIdx: number,
  lowerBoneIdx: number,
  pawBoneIdx: number
): THREE.BufferGeometry {
  // MUST be strictly ascending for sampleKeyedProfile (bottom inside paw -> top buried inside torso!)
  const yKeys = isFront
    ? [0.024, 0.095, 0.185, 0.285, 0.405, 0.515, 0.585]
    : [0.024, 0.090, 0.165, 0.255, 0.365, 0.485, 0.595];
  const kneeY = isFront ? 0.285 : 0.255;
  const ankleY = isFront ? 0.095 : 0.090;

  // Reference-matched raccoon limb proportions:
  // - Front legs: plush wide shoulder sleeve tapering cleanly into sturdy angled forearm & wrist
  // - Hind legs: huge wide curved haunch/thigh sweeping back into a distinct hock bend & forward ankle
  const rKeysX = isFront
    ? [0.044, 0.048, 0.056, 0.072, 0.096, 0.120, 0.112]
    : [0.046, 0.050, 0.058, 0.082, 0.116, 0.138, 0.125];
  const rKeysZ = isFront
    ? [0.048, 0.054, 0.064, 0.084, 0.114, 0.145, 0.135]
    : [0.054, 0.058, 0.072, 0.118, 0.168, 0.198, 0.182];
  const oxKeys = isFront
    ? [0.0, 0.0, 0.0, -side * 0.004, -side * 0.016, -side * 0.036, -side * 0.062]
    : [0.0, 0.0, 0.0, -side * 0.006, -side * 0.018, -side * 0.036, -side * 0.064];
  const ozKeys = isFront
    ? [0.026, 0.012, -0.002, -0.018, -0.002, 0.018, 0.010]
    : [-0.036, -0.068, -0.088, -0.034, 0.028, 0.024, -0.012];

  const rings = 30;
  const radialSegs = 24;
  const stride = radialSegs + 1;
  const vCount = (rings + 1) * stride;

  const positions = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const skinIndices = new Uint16Array(vCount * 4);
  const skinWeights = new Float32Array(vCount * 4);

  const yMin = yKeys[0];
  const yMax = yKeys[yKeys.length - 1];

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const tc = 0.5 - 0.5 * Math.cos(t * Math.PI);
    const y = THREE.MathUtils.lerp(yMax, yMin, tc);

    let rx = sampleKeyedProfile(yKeys, rKeysX, y, 0.028);
    let rz = sampleKeyedProfile(yKeys, rKeysZ, y, 0.030);
    const ox = sampleKeyedProfile(yKeys, oxKeys, y);
    const oz = sampleKeyedProfile(yKeys, ozKeys, y);

    if (i === 0 || i === rings) {
      rx = 0.003;
      rz = 0.003;
    }

    // Weight distribution across upper -> lower -> paw
    let wU = 0;
    let wL = 0;
    let wP = 0;
    if (y >= kneeY + 0.055) {
      wU = 1;
    } else if (y >= kneeY - 0.055) {
      const s = smoothstep01((kneeY + 0.055 - y) / 0.11);
      wU = 1 - s;
      wL = s;
    } else if (y >= ankleY + 0.032) {
      wL = 1;
    } else if (y >= ankleY - 0.032) {
      const s = smoothstep01((ankleY + 0.032 - y) / 0.064);
      wL = 1 - s;
      wP = s;
    } else {
      wP = 1;
    }

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const x = ox + Math.cos(theta) * rx;
      const z = oz + Math.sin(theta) * rz;

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      // v=0 at top shoulder/haunch (canvasY=h body coat), v=1 at bottom paw (canvasY=0 dark glove)
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = tc;

      skinIndices[idx * 4 + 0] = upperBoneIdx;
      skinIndices[idx * 4 + 1] = lowerBoneIdx;
      skinIndices[idx * 4 + 2] = pawBoneIdx;
      skinIndices[idx * 4 + 3] = 0;

      skinWeights[idx * 4 + 0] = wU;
      skinWeights[idx * 4 + 1] = wL;
      skinWeights[idx * 4 + 2] = wP;
      skinWeights[idx * 4 + 3] = 0;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);

  stitchCylindricalNormals(
    geo,
    rings,
    radialSegs,
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, -1, 0)
  );
  return geo;
}

/**
 * Lush, plump, continuous bushy raccoon tail SkinnedMesh with smooth arc,
 * skinned across 4 tail bones [Tail0, Tail1, Tail2, Tail3].
 */
function createUnifiedTailGeo(tailBoneIndices: [number, number, number, number]): THREE.BufferGeometry {
  // Tail root starts at z = +0.16 inside tail0 local coords so it stays deeply fused inside the rump
  // across ALL wag/lift angles (ZERO hovering or detached gap!).
  const sKeys = [0, 0.06, 0.16, 0.34, 0.54, 0.74, 0.90, 0.97, 1.0];
  const rKeys = [0.004, 0.135, 0.145, 0.165, 0.172, 0.156, 0.118, 0.068, 0.004];
  const zStart = 0.16;
  const zEnd = -0.72;

  const rings = 40;
  const radialSegs = 28;
  const stride = radialSegs + 1;
  const vCount = (rings + 1) * stride;

  const positions = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const skinIndices = new Uint16Array(vCount * 4);
  const skinWeights = new Float32Array(vCount * 4);

  const bStops = [0.0, 0.30, 0.62, 0.90];

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const tc = 0.5 - 0.5 * Math.cos(t * Math.PI);
    const r = i === 0 || i === rings ? 0.003 : sampleKeyedProfile(sKeys, rKeys, tc, 0.004);
    const z = THREE.MathUtils.lerp(zStart, zEnd, tc);
    // Gentle plush curve lifting gracefully behind the rump
    const cy = Math.sin(tc * Math.PI * 0.92) * 0.062 - tc * 0.015;

    const rawW = [0, 0, 0, 0];
    if (tc <= bStops[1]) {
      const s = smoothstep01(tc / bStops[1]);
      rawW[0] = 1 - s * 0.55;
      rawW[1] = s * 0.55;
    } else if (tc <= bStops[2]) {
      const s = smoothstep01((tc - bStops[1]) / (bStops[2] - bStops[1]));
      rawW[1] = 1 - s;
      rawW[2] = s;
    } else {
      const s = smoothstep01((tc - bStops[2]) / Math.max(0.01, 1 - bStops[2]));
      rawW[2] = 1 - s;
      rawW[3] = s;
    }

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const y = cy + Math.sin(theta) * (r * 0.92);

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = tc;

      for (let k = 0; k < 4; k++) {
        skinIndices[idx * 4 + k] = tailBoneIndices[k];
        skinWeights[idx * 4 + k] = rawW[k];
      }
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);

  stitchCylindricalNormals(
    geo,
    rings,
    radialSegs,
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(0, 0, -1)
  );
  return geo;
}

/**
 * Custom rounded broad-cheeked raccoon cranium geometry with seamless FRONT-centered UVs:
 * - u = 0.50 is dead-center front (+Z), seam is hidden directly behind (-Z).
 * - v = 0.50 is eye horizon so the bandit mask paints symmetrically and razor-sharp!
 */
function createRaccoonHeadGeo(): THREE.BufferGeometry {
  const latSegs = 28;
  const lonSegs = 36;
  const stride = lonSegs + 1;
  const vCount = (latSegs + 1) * stride;

  const positions = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);

  for (let i = 0; i <= latSegs; i++) {
    const v = i / latSegs; // 0 = chin pole, 1 = crown pole
    const phi = (v - 0.5) * Math.PI; // -pi/2 .. +pi/2
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);

    for (let j = 0; j <= lonSegs; j++) {
      const u = j / lonSegs; // 0 = -Z back, 0.5 = +Z front face, 1 = -Z back
      const theta = (u - 0.5) * Math.PI * 2; // -pi .. +pi (0 is +Z front!)
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Sleek heart-shaped plush raccoon skull: naturally broad cheeks tapering into a neat dome & snout
      const cheekBulge =
        Math.exp(-Math.pow((sinPhi + 0.18) / 0.38, 2)) *
        Math.pow(Math.abs(sinT), 1.25) *
        0.072;
      const crownFlat = sinPhi > 0.28 ? 1.0 - (sinPhi - 0.28) * 0.20 : 1.0;
      const frontTaper = cosT > 0 ? 1.0 - Math.pow(cosT, 2.2) * 0.14 : 1.0;

      const rx = (0.206 + cheekBulge) * frontTaper;
      const ry = 0.165 * crownFlat;
      const rz = 0.186 + Math.max(0, cosT) * 0.028;

      const x = cosPhi * sinT * rx;
      const y = sinPhi * ry;
      const z = cosPhi * cosT * rz;

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < latSegs; i++) {
    for (let j = 0; j < lonSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  stitchCylindricalNormals(
    geo,
    latSegs,
    lonSegs,
    new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(0, 1, 0)
  );
  return geo;
}

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _m4 = new THREE.Matrix4();
const _euler = new THREE.Euler();

export function createFlatCastRaccoon(
  initialConfig: RaccoonConfig,
  maxAnisotropy = 4
): RaccoonController {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  const audio = createRaccoonAudio();
  const root = new THREE.Group();
  root.name = 'FlatCastRaccoonScene';

  const raccoonRoot = new THREE.Group();
  raccoonRoot.name = 'FlatCastRaccoonRig';
  // Scale slightly above real life so every cute mask/paw/tail detail shines in viewport
  raccoonRoot.scale.setScalar(1.22);
  root.add(raccoonRoot);

  const clearingGroup = new THREE.Group();
  clearingGroup.name = 'RaccoonBackyardClearing';
  root.add(clearingGroup);

  const gradientMap = trackTex(createTwoToneGradientMap());
  const outlineMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#1E222A',
      side: THREE.BackSide,
    })
  );

  let currentConfig: RaccoonConfig = {
    ...initialConfig,
    joints: { ...initialConfig.joints },
  };
  let exportPBR = false;

  // Texture caches per fur palette (instant switching!)
  const torsoTexCache = new Map<RaccoonFurId, THREE.CanvasTexture>();
  const limbTexCache = new Map<RaccoonFurId, THREE.CanvasTexture>();
  const tailTexCache = new Map<RaccoonFurId, THREE.CanvasTexture>();
  const headTexCache = new Map<RaccoonFurId, THREE.CanvasTexture>();
  const softFurCache = new Map<RaccoonFurId, THREE.CanvasTexture>();

  const getTorsoTex = (fur: RaccoonFurId) => {
    if (!torsoTexCache.has(fur)) {
      torsoTexCache.set(fur, trackTex(createVectorTorsoTexture(RACCOON_PALETTES[fur], maxAnisotropy)));
    }
    return torsoTexCache.get(fur)!;
  };
  const getLimbTex = (fur: RaccoonFurId) => {
    if (!limbTexCache.has(fur)) {
      limbTexCache.set(fur, trackTex(createVectorLimbTexture(RACCOON_PALETTES[fur], maxAnisotropy)));
    }
    return limbTexCache.get(fur)!;
  };
  const getTailTex = (fur: RaccoonFurId) => {
    if (!tailTexCache.has(fur)) {
      tailTexCache.set(fur, trackTex(createVectorTailTexture(RACCOON_PALETTES[fur], maxAnisotropy)));
    }
    return tailTexCache.get(fur)!;
  };
  const getHeadTex = (fur: RaccoonFurId) => {
    if (!headTexCache.has(fur)) {
      headTexCache.set(fur, trackTex(createVectorHeadTexture(RACCOON_PALETTES[fur], maxAnisotropy)));
    }
    return headTexCache.get(fur)!;
  };
  const getSoftFurTex = (fur: RaccoonFurId) => {
    if (!softFurCache.has(fur)) {
      softFurCache.set(fur, trackTex(createSoftFurTexture(RACCOON_PALETTES[fur], maxAnisotropy)));
    }
    return softFurCache.get(fur)!;
  };

  const initPal = RACCOON_PALETTES[initialConfig.fur];

  // Toon (Flat Vector default) + Soft Matte PBR materials
  const bodyToon = trackMat(new THREE.MeshToonMaterial({ color: initPal.body, gradientMap }));
  const torsoToon = trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: getTorsoTex(initialConfig.fur), gradientMap }));
  const limbToon = trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: getLimbTex(initialConfig.fur), gradientMap }));
  const tailToon = trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: getTailTex(initialConfig.fur), gradientMap }));
  const headToon = trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: getHeadTex(initialConfig.fur), gradientMap }));
  const gloveToon = trackMat(new THREE.MeshToonMaterial({ color: initPal.glove, gradientMap }));
  const cheekToon = trackMat(new THREE.MeshToonMaterial({ color: initPal.cheek, gradientMap }));
  const earTrimToon = trackMat(new THREE.MeshToonMaterial({ color: initPal.earTrim, gradientMap }));
  const earInnerToon = trackMat(new THREE.MeshToonMaterial({ color: initPal.earInner, gradientMap }));
  const noseToon = trackMat(new THREE.MeshToonMaterial({ color: initPal.nose, gradientMap }));
  const lipToon = trackMat(new THREE.MeshToonMaterial({ color: initPal.lip, gradientMap }));
  const padToon = trackMat(new THREE.MeshToonMaterial({ color: initPal.pad, gradientMap }));
  const clawToon = trackMat(new THREE.MeshToonMaterial({ color: initPal.claw, gradientMap }));
  const maskToon = trackMat(new THREE.MeshToonMaterial({ color: initPal.mask, gradientMap }));
  const tongueToon = trackMat(new THREE.MeshToonMaterial({ color: '#D47278', gradientMap }));
  const toothToon = trackMat(new THREE.MeshToonMaterial({ color: '#F5EFE2', gradientMap }));
  const whiskerMat = trackMat(new THREE.MeshBasicMaterial({ color: '#EDEFF2' }));
  const noseShineMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
  const catchlightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
  const pupilMat = trackMat(new THREE.MeshBasicMaterial({ color: '#141519' }));
  const irisRingMat = trackMat(new THREE.MeshBasicMaterial({ color: initPal.irisInner }));

  const bodyPbr = trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: getSoftFurTex(initialConfig.fur), roughness: 0.9, metalness: 0 }));
  const torsoPbr = trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: getTorsoTex(initialConfig.fur), roughness: 0.9, metalness: 0 }));
  const limbPbr = trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: getLimbTex(initialConfig.fur), roughness: 0.9, metalness: 0 }));
  const tailPbr = trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: getTailTex(initialConfig.fur), roughness: 0.9, metalness: 0 }));
  const headPbr = trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: getHeadTex(initialConfig.fur), roughness: 0.9, metalness: 0 }));
  const glovePbr = trackMat(new THREE.MeshStandardMaterial({ color: initPal.glove, roughness: 0.9, metalness: 0 }));
  const cheekPbr = trackMat(new THREE.MeshStandardMaterial({ color: initPal.cheek, roughness: 0.9, metalness: 0 }));
  const earTrimPbr = trackMat(new THREE.MeshStandardMaterial({ color: initPal.earTrim, roughness: 0.9, metalness: 0 }));
  const earInnerPbr = trackMat(new THREE.MeshStandardMaterial({ color: initPal.earInner, roughness: 0.85, metalness: 0 }));
  const nosePbr = trackMat(new THREE.MeshPhysicalMaterial({ color: initPal.nose, roughness: 0.25, clearcoat: 0.65, clearcoatRoughness: 0.18 }));
  const lipPbr = trackMat(new THREE.MeshStandardMaterial({ color: initPal.lip, roughness: 0.62, metalness: 0 }));
  const padPbr = trackMat(new THREE.MeshStandardMaterial({ color: initPal.pad, roughness: 0.78, metalness: 0 }));
  const clawPbr = trackMat(new THREE.MeshStandardMaterial({ color: initPal.claw, roughness: 0.42, metalness: 0.02 }));
  const maskPbr = trackMat(new THREE.MeshStandardMaterial({ color: initPal.mask, roughness: 0.9, metalness: 0 }));
  const tonguePbr = trackMat(new THREE.MeshPhysicalMaterial({ color: '#C86268', roughness: 0.34, clearcoat: 0.5 }));
  const toothPbr = trackMat(new THREE.MeshStandardMaterial({ color: '#EEE7D5', roughness: 0.28, metalness: 0 }));

  const matBindings: Array<{
    mesh: THREE.Mesh | THREE.SkinnedMesh;
    toon: THREE.Material;
    pbr: THREE.Material;
  }> = [];
  const outlineMeshes: THREE.Mesh[] = [];
  const pickableMeshes: THREE.Object3D[] = [];
  const vectorOnlyDetails: THREE.Object3D[] = [];

  const bindMesh = (
    mesh: THREE.Mesh,
    toon: THREE.Material,
    pbr: THREE.Material,
    pickName?: string,
    addOutline = false,
    outlineScale = 1.02
  ): THREE.Mesh => {
    mesh.material = currentConfig.shadingMode === 'toon' ? toon : pbr;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    matBindings.push({ mesh, toon, pbr });
    if (addOutline) {
      const out = new THREE.Mesh(mesh.geometry, outlineMat);
      out.scale.setScalar(outlineScale);
      out.visible = currentConfig.showOutline;
      mesh.add(out);
      outlineMeshes.push(out);
    }
    if (pickName) {
      mesh.userData.raccoonPart = pickName;
      pickableMeshes.push(mesh);
    }
    return mesh;
  };

  // --- Skeleton & Joint Hierarchy ---
  const hips = new THREE.Bone();
  hips.name = 'Hips';
  hips.position.set(0, 0.585, -0.30);
  raccoonRoot.add(hips);

  const spine = new THREE.Bone();
  spine.name = 'Spine';
  spine.position.set(0, -0.01, 0.22);
  hips.add(spine);

  const chest = new THREE.Bone();
  chest.name = 'Chest';
  chest.position.set(0, -0.025, 0.26);
  spine.add(chest);

  const neck = new THREE.Bone();
  neck.name = 'Neck';
  neck.position.set(0, 0.045, 0.23);
  chest.add(neck);

  const head = new THREE.Bone();
  head.name = 'Head';
  head.position.set(0, 0.03, 0.17);
  neck.add(head);

  // Tail bone chain attached to hips
  const tail0 = new THREE.Bone();
  tail0.name = 'Tail0';
  tail0.position.set(0, -0.02, -0.20);
  hips.add(tail0);

  const tail1 = new THREE.Bone();
  tail1.name = 'Tail1';
  tail1.position.set(0, 0.01, -0.18);
  tail0.add(tail1);

  const tail2 = new THREE.Bone();
  tail2.name = 'Tail2';
  tail2.position.set(0, 0.02, -0.18);
  tail1.add(tail2);

  const tail3 = new THREE.Bone();
  tail3.name = 'Tail3';
  tail3.position.set(0, 0.00, -0.16);
  tail2.add(tail3);

  // Build 4 seamless limb bone chains
  const makeLimbBones = (
    namePrefix: string,
    isFront: boolean,
    side: -1 | 1,
    parent: THREE.Bone
  ) => {
    const hipX = side * (isFront ? 0.148 : 0.162);
    // CRITICAL: convert parent world position back into raccoonRoot LOCAL space
    // (raccoonRoot has scale 1.22! Subtracting worldPos directly previously pushed all 4 paws 12cm underground!)
    const parentPos = new THREE.Vector3();
    parent.getWorldPosition(parentPos);
    raccoonRoot.worldToLocal(parentPos);

    const worldHipY = isFront ? 0.515 : 0.535;
    const worldHipZ = isFront ? 0.22 : -0.24;

    const midY = isFront ? 0.285 : 0.255;
    const midDz = isFront ? -0.018 : -0.034;
    const pawY = isFront ? 0.095 : 0.090;
    const pawDz = isFront ? 0.030 : -0.034;

    const upper = new THREE.Bone();
    upper.name = `${namePrefix}Upper`;
    upper.position.set(hipX, worldHipY - parentPos.y, worldHipZ - parentPos.z);
    parent.add(upper);

    const mid = new THREE.Bone();
    mid.name = `${namePrefix}Mid`;
    mid.position.set(0, midY - worldHipY, midDz);
    upper.add(mid);

    const paw = new THREE.Bone();
    paw.name = `${namePrefix}Paw`;
    paw.position.set(0, pawY - midY, pawDz);
    mid.add(paw);

    return { upper, mid, paw, worldX: hipX, worldZ: worldHipZ };
  };

  raccoonRoot.updateMatrixWorld(true);
  const leftArm = makeLimbBones('LeftArm', true, 1, chest);
  const rightArm = makeLimbBones('RightArm', true, -1, chest);
  const leftLeg = makeLimbBones('LeftLeg', false, 1, hips);
  const rightLeg = makeLimbBones('RightLeg', false, -1, hips);

  const allBones: THREE.Bone[] = [
    hips,        // 0
    spine,       // 1
    chest,       // 2
    neck,        // 3
    head,        // 4
    tail0,       // 5
    tail1,       // 6
    tail2,       // 7
    tail3,       // 8
    leftArm.upper,  // 9
    leftArm.mid,    // 10
    leftArm.paw,    // 11
    rightArm.upper, // 12
    rightArm.mid,   // 13
    rightArm.paw,   // 14
    leftLeg.upper,  // 15
    leftLeg.mid,    // 16
    leftLeg.paw,    // 17
    rightLeg.upper, // 18
    rightLeg.mid,   // 19
    rightLeg.paw,   // 20
  ];

  raccoonRoot.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(allBones);

  const addSkinnedPart = (
    geo: THREE.BufferGeometry,
    toon: THREE.Material,
    pbr: THREE.Material,
    pickName: string,
    outlineOffset = 0.0085
  ): THREE.SkinnedMesh => {
    const tracked = trackGeo(geo);
    const sm = new THREE.SkinnedMesh(tracked, currentConfig.shadingMode === 'toon' ? toon : pbr);
    sm.castShadow = true;
    sm.receiveShadow = true;
    sm.frustumCulled = false;
    sm.bind(skeleton);
    matBindings.push({ mesh: sm, toon, pbr });

    const outGeo = trackGeo(createNormalInflatedOutlineGeo(tracked, outlineOffset));
    const out = new THREE.SkinnedMesh(outGeo, outlineMat);
    out.frustumCulled = false;
    out.bind(skeleton);
    out.visible = currentConfig.showOutline;
    if (sm.morphTargetInfluences && out.morphTargetInfluences) {
      out.morphTargetInfluences = sm.morphTargetInfluences;
    }
    raccoonRoot.add(out);
    outlineMeshes.push(out);

    sm.userData.raccoonPart = pickName;
    pickableMeshes.push(sm);
    raccoonRoot.add(sm);
    return sm;
  };

  // --- Single Continuous Torso ---
  const torsoMesh = addSkinnedPart(
    createUnifiedRaccoonTorsoGeo(),
    torsoToon,
    torsoPbr,
    'body',
    0.009
  );
  torsoMesh.name = 'UnifiedRaccoonTorso';

  // --- Seamless Bushy Ringed Tail ---
  const tailGeo = createUnifiedTailGeo([5, 6, 7, 8]);
  // Align tail root cleanly into the arched rump socket matching tail0 world position (0, 0.565, -0.50)
  tailGeo.translate(0, 0.565, -0.50);
  const tailMesh = addSkinnedPart(
    tailGeo,
    tailToon,
    tailPbr,
    'tail',
    0.009
  );
  tailMesh.name = 'UnifiedRaccoonTail';

  // --- 4 Seamless Continuous Legs ---
  const buildLegMesh = (
    isFront: boolean,
    side: -1 | 1,
    limb: { worldX: number; worldZ: number },
    uIdx: number,
    mIdx: number,
    pIdx: number,
    pickName: string
  ) => {
    const geo = createSeamlessLimbGeo(isFront, side, uIdx, mIdx, pIdx);
    // Offset leg geometry into raccoonRoot world coordinates so bind pose matches skeleton 1:1
    geo.translate(limb.worldX, 0, limb.worldZ);
    addSkinnedPart(geo, limbToon, limbPbr, pickName, 0.0075);
  };

  buildLegMesh(true, 1, leftArm, 9, 10, 11, 'leftArm');
  buildLegMesh(true, -1, rightArm, 12, 13, 14, 'rightArm');
  buildLegMesh(false, 1, leftLeg, 15, 16, 17, 'leftLeg');
  buildLegMesh(false, -1, rightLeg, 18, 19, 20, 'rightLeg');

  // --- Sleek Continuous Sculpted Raccoon Front Paws & Plantigrade Hind Feet ---
  // Single smooth variable-profile loft (flat sole at y=0, snug rounded heel flush with ankle,
  // smoothly sloped dorsal bridge into the forefoot — ZERO backward duck flipper or knuckle bumper!)
  const createUnifiedPawGeo = (isFront: boolean): THREE.BufferGeometry => {
    const zKeys = isFront
      ? [-0.044, -0.018, 0.014, 0.048, 0.076, 0.094]
      : [-0.056, -0.022, 0.020, 0.068, 0.106, 0.128];
    const rxKeys = isFront
      ? [0.036, 0.052, 0.058, 0.064, 0.058, 0.038]
      : [0.038, 0.052, 0.054, 0.060, 0.056, 0.038];
    const hKeys = isFront
      ? [0.040, 0.060, 0.052, 0.038, 0.028, 0.018]
      : [0.038, 0.062, 0.054, 0.038, 0.028, 0.018];

    const rings = 20;
    const radSegs = 20;
    const stride = radSegs + 1;
    const vCount = (rings + 1) * stride;
    const positions = new Float32Array(vCount * 3);
    const uvs = new Float32Array(vCount * 2);

    const zMin = zKeys[0];
    const zMax = zKeys[zKeys.length - 1];

    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      const tc = 0.5 - 0.5 * Math.cos(t * Math.PI);
      const z = THREE.MathUtils.lerp(zMin, zMax, tc);
      const rx = i === 0 || i === rings ? 0.003 : sampleKeyedProfile(zKeys, rxKeys, z, 0.012);
      const h = i === 0 || i === rings ? 0.003 : sampleKeyedProfile(zKeys, hKeys, z, 0.008);

      for (let j = 0; j <= radSegs; j++) {
        const u = j / radSegs;
        const theta = u * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        // Gently rounded dorsal arch + flat grounded sole sitting right at y = 0.002!
        const x = cosT * rx;
        const y = sinT >= 0 ? 0.008 + sinT * (h - 0.008) : 0.008 + sinT * 0.006;

        const idx = i * stride + j;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = z;
        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = tc;
      }
    }

    const indices: number[] = [];
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < radSegs; j++) {
        const a = i * stride + j;
        const b = a + 1;
        const c = (i + 1) * stride + j;
        const d = c + 1;
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    stitchCylindricalNormals(
      geo,
      rings,
      radSegs,
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0, 0, 1)
    );
    return geo;
  };

  // Sleek tapered gently arched raccoon finger/toe (zero puffy hotdog look!)
  const createSleekToeGeo = (): THREE.BufferGeometry => {
    const sKeys = [0.0, 0.25, 0.58, 0.85, 1.0];
    const rKeys = [0.0135, 0.0128, 0.0108, 0.0088, 0.004];
    const yArch = [0.014, 0.017, 0.015, 0.010, 0.007];
    const len = 0.072;
    const rings = 12;
    const radSegs = 12;
    const stride = radSegs + 1;
    const positions = new Float32Array((rings + 1) * stride * 3);
    const uvs = new Float32Array((rings + 1) * stride * 2);

    for (let i = 0; i <= rings; i++) {
      const tc = i / rings;
      const z = tc * len;
      const r = i === 0 || i === rings ? 0.0025 : sampleKeyedProfile(sKeys, rKeys, tc, 0.003);
      const cy = sampleKeyedProfile(sKeys, yArch, tc, 0.004);
      for (let j = 0; j <= radSegs; j++) {
        const u = j / radSegs;
        const th = u * Math.PI * 2;
        const x = Math.cos(th) * r * 0.92;
        const y = Math.max(0.002, cy + Math.sin(th) * r * 0.84);
        const idx = i * stride + j;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = z;
        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = tc;
      }
    }
    const indices: number[] = [];
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < radSegs; j++) {
        const a = i * stride + j;
        const b = a + 1;
        const c = (i + 1) * stride + j;
        const d = c + 1;
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    stitchCylindricalNormals(
      geo,
      rings,
      radSegs,
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0, 0, 1)
    );
    return geo;
  };

  const frontPawGeo = trackGeo(createUnifiedPawGeo(true));
  const hindFootGeo = trackGeo(createUnifiedPawGeo(false));
  const sleekToeGeo = trackGeo(createSleekToeGeo());
  const clawGeo = trackGeo(new THREE.ConeGeometry(0.0052, 0.022, 6));
  clawGeo.rotateX(Math.PI * 0.68);
  const palmPadGeo = trackGeo(new THREE.SphereGeometry(0.036, 12, 8));
  palmPadGeo.scale(1.0, 0.25, 1.25);

  const buildPaw = (pawBone: THREE.Bone, isFront: boolean, pickName: string) => {
    const grp = new THREE.Group();
    // Anchor paw sole precisely on ground y = 0 directly beneath pawBone (front: 0.095, hind: 0.090)
    grp.position.set(0, isFront ? -0.094 : -0.089, 0);
    pawBone.add(grp);

    const body = bindMesh(
      new THREE.Mesh(isFront ? frontPawGeo : hindFootGeo, gloveToon),
      gloveToon,
      glovePbr,
      pickName,
      true,
      1.04
    );
    grp.add(body);

    // Subtle recessed flat dark sole pad underneath
    const pad = bindMesh(new THREE.Mesh(palmPadGeo, padToon), padToon, padPbr);
    pad.position.set(0, 0.009, isFront ? 0.034 : 0.056);
    if (!isFront) pad.scale.set(0.92, 1.0, 1.38);
    grp.add(pad);

    // 5 slim, gracefully separated tapered toes emerging smoothly from inside the rounded forefoot!
    const toeBaseZ = isFront ? 0.068 : 0.098;
    const toes = isFront
      ? [-0.046, -0.023, 0, 0.023, 0.046]
      : [-0.042, -0.021, 0, 0.021, 0.042];
    toes.forEach((tx, idx) => {
      const fan = (idx - 2) * (isFront ? 0.14 : 0.08);
      const lenScale = (idx === 2 ? 1.12 : idx === 1 || idx === 3 ? 1.02 : 0.84) * (isFront ? 0.96 : 1.05);
      const curveZ = (1 - Math.abs(idx - 2) * 0.32) * 0.014;
      const toePivot = new THREE.Group();
      toePivot.position.set(tx, 0, toeBaseZ + curveZ);
      toePivot.rotation.y = fan;
      grp.add(toePivot);

      const finger = bindMesh(new THREE.Mesh(sleekToeGeo, gloveToon), gloveToon, glovePbr, pickName, true, 1.05);
      finger.scale.set(1.0, 1.0, lenScale);
      toePivot.add(finger);

      // Small neat downward-curved claw nestled right at the fingertip (no dark spot on top!)
      const claw = bindMesh(new THREE.Mesh(clawGeo, clawToon), clawToon, clawPbr);
      claw.position.set(0, 0.006, 0.072 * lenScale + 0.005);
      toePivot.add(claw);
    });
  };

  buildPaw(leftArm.paw, true, 'leftPaw');
  buildPaw(rightArm.paw, true, 'rightPaw');
  buildPaw(leftLeg.paw, false, 'leftLeg');
  buildPaw(rightLeg.paw, false, 'rightLeg');

  // --- Natural, Sleek Masked Raccoon Head (tucked organically into neck/shoulders!) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, -0.008, 0.005);
  head.add(headPivot);

  const craniumGeo = trackGeo(createRaccoonHeadGeo());
  const cranium = bindMesh(new THREE.Mesh(craniumGeo, headToon), headToon, headPbr, 'head', true, 1.024);
  cranium.name = 'RaccoonCranium';
  headPivot.add(cranium);

  // Subtle sleek lower-jaw cheek sweeps tucked smoothly into the skull (no puffy floating balls!)
  const cheekSweepGeo = trackGeo(new THREE.SphereGeometry(0.088, 16, 12));
  cheekSweepGeo.scale(1.12, 0.62, 0.72);
  for (const s of [-1, 1]) {
    const cs = bindMesh(new THREE.Mesh(cheekSweepGeo, cheekToon), cheekToon, cheekPbr, 'head');
    cs.position.set(s * 0.142, -0.056, 0.008);
    cs.rotation.set(0.08, s * 0.52, s * -0.18);
    headPivot.add(cs);
  }

  // Plush layered flat-vector chest ruff right under chin/neck (blends head seamlessly to chest!)
  const chestRuffMain = bindMesh(
    new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.125, 16, 12)), cheekToon),
    cheekToon,
    cheekPbr,
    'body'
  );
  chestRuffMain.scale.set(1.18, 0.96, 0.76);
  chestRuffMain.position.set(0, -0.032, 0.365);
  chestRuffMain.rotation.x = 0.22;
  chest.add(chestRuffMain);

  const chestRuffSub = bindMesh(
    new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.088, 12, 10)), cheekToon),
    cheekToon,
    cheekPbr,
    'body'
  );
  chestRuffSub.scale.set(1.16, 0.88, 0.68);
  chestRuffSub.position.set(0, -0.112, 0.335);
  chestRuffSub.rotation.x = 0.36;
  chest.add(chestRuffSub);

  // Natural tapered raccoon snout flowing directly out of the heart-shaped face mask
  const snoutGeo = trackGeo(new THREE.SphereGeometry(0.092, 20, 16));
  snoutGeo.scale(0.92, 0.68, 1.24);
  const snout = bindMesh(new THREE.Mesh(snoutGeo, cheekToon), cheekToon, cheekPbr, 'head', true, 1.03);
  snout.position.set(0, -0.044, 0.160);
  snout.rotation.x = 0.10;
  headPivot.add(snout);

  // Smoothly tapered dark nasal bridge stripe hugging top slope of snout
  const bridgeGeo = trackGeo(new THREE.SphereGeometry(0.034, 14, 12));
  bridgeGeo.scale(0.84, 0.38, 2.05);
  const bridge = bindMesh(new THREE.Mesh(bridgeGeo, maskToon), maskToon, maskPbr);
  bridge.position.set(0, -0.002, 0.185);
  bridge.rotation.x = 0.24;
  headPivot.add(bridge);

  // Clean glossy button nose + vector oval shine + subtle smile philtrum
  const noseGeo = trackGeo(new THREE.SphereGeometry(0.034, 16, 12));
  noseGeo.scale(1.22, 0.82, 0.92);
  const noseMesh = bindMesh(new THREE.Mesh(noseGeo, noseToon), noseToon, nosePbr, 'head');
  noseMesh.position.set(0, -0.032, 0.268);
  headPivot.add(noseMesh);

  const shineGeo = trackGeo(new THREE.SphereGeometry(0.0095, 10, 8));
  shineGeo.scale(1.5, 0.55, 0.32);
  const noseShine = new THREE.Mesh(shineGeo, noseShineMat);
  noseShine.position.set(-0.010, -0.020, 0.296);
  noseShine.rotation.set(-0.4, -0.25, 0.25);
  headPivot.add(noseShine);
  vectorOnlyDetails.push(noseShine);

  const philtrumGeo = trackGeo(new THREE.CapsuleGeometry(0.0045, 0.026, 4, 6));
  const philtrum = bindMesh(new THREE.Mesh(philtrumGeo, lipToon), lipToon, lipPbr);
  philtrum.position.set(0, -0.058, 0.258);
  philtrum.rotation.x = 0.38;
  headPivot.add(philtrum);

  // Delicate flat-vector whiskers (4 per side, sweeping softly back along cheeks)
  const whiskerGeo = trackGeo(new THREE.CylinderGeometry(0.0014, 0.0032, 0.165, 5));
  whiskerGeo.rotateZ(Math.PI / 2);
  for (const s of [-1, 1]) {
    for (let w = 0; w < 4; w++) {
      const wh = new THREE.Mesh(whiskerGeo, whiskerMat);
      wh.position.set(s * 0.105, -0.050 - w * 0.009, 0.214 - w * 0.010);
      wh.rotation.set(0.06, s * (-0.34 - w * 0.08), s * (0.08 - w * 0.10));
      headPivot.add(wh);
    }
  }

  // Lower movable jaw (tucked chin, rosy tongue & tiny teeth)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.080, 0.092);
  headPivot.add(jawPivot);

  const jawGeo = trackGeo(new THREE.SphereGeometry(0.062, 14, 12));
  jawGeo.scale(0.95, 0.46, 1.28);
  const jawMesh = bindMesh(new THREE.Mesh(jawGeo, cheekToon), cheekToon, cheekPbr, 'head');
  jawMesh.position.set(0, -0.012, 0.072);
  jawPivot.add(jawMesh);

  const tongueGeo = trackGeo(new THREE.SphereGeometry(0.024, 12, 10));
  tongueGeo.scale(0.95, 0.36, 1.25);
  const tongue = bindMesh(new THREE.Mesh(tongueGeo, tongueToon), tongueToon, tonguePbr);
  tongue.position.set(0, 0.005, 0.082);
  jawPivot.add(tongue);

  const toothGeo = trackGeo(new THREE.ConeGeometry(0.007, 0.018, 6));
  for (const s of [-1, 1]) {
    const tc = bindMesh(new THREE.Mesh(toothGeo, toothToon), toothToon, toothPbr);
    tc.position.set(s * 0.025, 0.013, 0.118);
    jawPivot.add(tc);
  }

  // Expressive Spherical Curved Eyes (no flat clipping discs!) + Twin Catchlights + Eyelids
  const eyeBallGeo = trackGeo(new THREE.SphereGeometry(0.029, 18, 16));
  const irisCapGeo = trackGeo(new THREE.SphereGeometry(0.0296, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.36));
  irisCapGeo.rotateX(Math.PI / 2);
  const pupilCapGeo = trackGeo(new THREE.SphereGeometry(0.0301, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.24));
  pupilCapGeo.rotateX(Math.PI / 2);
  const catchBigGeo = trackGeo(new THREE.SphereGeometry(0.0068, 10, 8));
  const catchSmallGeo = trackGeo(new THREE.SphereGeometry(0.0036, 8, 8));
  const lidGeo = trackGeo(new THREE.SphereGeometry(0.033, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const browGeo = trackGeo(new THREE.CapsuleGeometry(0.0065, 0.044, 4, 8));
  browGeo.rotateZ(Math.PI / 2);

  const eyeRigs: Array<{
    socket: THREE.Group;
    upperLid: THREE.Mesh;
    lowerLid: THREE.Mesh;
    brow: THREE.Mesh;
    side: -1 | 1;
  }> = [];

  for (const s of [-1, 1] as const) {
    const socket = new THREE.Group();
    socket.position.set(s * 0.076, 0.018, 0.160);
    socket.rotation.y = s * 0.28;
    headPivot.add(socket);

    const ball = new THREE.Mesh(eyeBallGeo, pupilMat);
    socket.add(ball);

    const iris = new THREE.Mesh(irisCapGeo, irisRingMat);
    socket.add(iris);

    const pupil = new THREE.Mesh(pupilCapGeo, pupilMat);
    socket.add(pupil);

    const cl1 = new THREE.Mesh(catchBigGeo, catchlightMat);
    cl1.position.set(-0.008, 0.009, 0.027);
    socket.add(cl1);
    const cl2 = new THREE.Mesh(catchSmallGeo, catchlightMat);
    cl2.position.set(0.008, -0.007, 0.027);
    socket.add(cl2);

    const upperLid = bindMesh(new THREE.Mesh(lidGeo, maskToon), maskToon, maskPbr);
    upperLid.rotation.x = -Math.PI * 0.42;
    socket.add(upperLid);

    const lowerLid = bindMesh(new THREE.Mesh(lidGeo, maskToon), maskToon, maskPbr);
    lowerLid.rotation.x = Math.PI * 1.42;
    socket.add(lowerLid);

    const brow = bindMesh(new THREE.Mesh(browGeo, cheekToon), cheekToon, cheekPbr);
    brow.position.set(s * 0.076, 0.068, 0.162);
    brow.rotation.z = s * -0.18;
    headPivot.add(brow);

    eyeRigs.push({ socket, upperLid, lowerLid, brow, side: s });
  }

  // Sleek beveled rounded-triangle Raccoon Ears seated snugly on upper skull corners
  const earShape = new THREE.Shape();
  earShape.moveTo(-0.062, -0.055);
  earShape.quadraticCurveTo(-0.064, 0.044, -0.015, 0.106);
  earShape.quadraticCurveTo(0.0, 0.125, 0.015, 0.106);
  earShape.quadraticCurveTo(0.064, 0.044, 0.062, -0.055);
  earShape.closePath();

  const earOuterGeo = trackGeo(
    new THREE.ExtrudeGeometry(earShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.009,
      bevelSegments: 4,
    })
  );
  earOuterGeo.center();
  earOuterGeo.translate(0, 0.022, 0);

  const earTrimShape = new THREE.Shape();
  earTrimShape.moveTo(-0.050, -0.042);
  earTrimShape.quadraticCurveTo(-0.052, 0.038, -0.012, 0.090);
  earTrimShape.quadraticCurveTo(0.0, 0.106, 0.012, 0.090);
  earTrimShape.quadraticCurveTo(0.052, 0.038, 0.050, -0.042);
  earTrimShape.closePath();

  const earTrimGeo = trackGeo(
    new THREE.ExtrudeGeometry(earTrimShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.005,
      bevelSegments: 3,
    })
  );
  earTrimGeo.center();
  earTrimGeo.translate(0, 0.019, 0.014);

  const earInnerShape = new THREE.Shape();
  earInnerShape.moveTo(-0.032, -0.030);
  earInnerShape.quadraticCurveTo(-0.032, 0.026, 0, 0.068);
  earInnerShape.quadraticCurveTo(0.032, 0.026, 0.032, -0.030);
  earInnerShape.closePath();

  const earInnerGeo = trackGeo(
    new THREE.ExtrudeGeometry(earInnerShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 2,
    })
  );
  earInnerGeo.center();
  earInnerGeo.translate(0, 0.010, 0.022);

  const earFuzzGeo = trackGeo(new THREE.ConeGeometry(0.012, 0.042, 7));
  earFuzzGeo.scale(1.0, 1.0, 0.42);

  const ears: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const earGrp = new THREE.Group();
    earGrp.position.set(s * 0.114, 0.092, -0.024);
    earGrp.rotation.set(-0.08, s * 0.24, s * -0.32);
    headPivot.add(earGrp);

    const outer = bindMesh(new THREE.Mesh(earOuterGeo, bodyToon), bodyToon, bodyPbr, 'head', true, 1.04);
    earGrp.add(outer);

    const trim = bindMesh(new THREE.Mesh(earTrimGeo, earTrimToon), earTrimToon, earTrimPbr);
    earGrp.add(trim);

    const inner = bindMesh(new THREE.Mesh(earInnerGeo, earInnerToon), earInnerToon, earInnerPbr);
    earGrp.add(inner);

    for (let f = 0; f < 2; f++) {
      const fz = bindMesh(new THREE.Mesh(earFuzzGeo, earTrimToon), earTrimToon, earTrimPbr);
      fz.position.set(-s * (0.020 + f * 0.007), 0.004 + f * 0.015, 0.027);
      fz.rotation.set(0.1, 0, s * (0.78 - f * 0.25));
      earGrp.add(fz);
    }

    ears.push(earGrp);
  }

  // Hold anchor centered squarely between both front paws
  const pawHoldAnchor = new THREE.Group();
  pawHoldAnchor.position.set(-0.148, -0.01, 0.08);
  leftArm.paw.add(pawHoldAnchor);

  // =========================================================================
  // STYLIZED 3D FLAT VECTOR BACKYARD WOODLAND CLEARING
  // =========================================================================
  const makeClearingToon = (color: string, polyOff = false) =>
    trackMat(
      new THREE.MeshToonMaterial({
        color,
        gradientMap,
        ...(polyOff
          ? { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }
          : {}),
      })
    );

  // Concentric stepped flat-vector lawn & warm dirt clearing (top surface flush at y = 0.001!)
  const outerLawn = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(5.6, 5.9, 0.12, 40)),
    makeClearingToon('#5A8748')
  );
  outerLawn.position.y = -0.065;
  outerLawn.receiveShadow = true;
  clearingGroup.add(outerLawn);

  const midMeadow = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(3.45, 3.6, 0.03, 36)),
    makeClearingToon('#72A156', true)
  );
  midMeadow.position.y = -0.017;
  midMeadow.receiveShadow = true;
  clearingGroup.add(midMeadow);

  const dirtCenter = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.72, 1.82, 0.022, 28)),
    makeClearingToon('#B69368', true)
  );
  dirtCenter.position.y = -0.011;
  dirtCenter.receiveShadow = true;
  clearingGroup.add(dirtCenter);

  const dirtWarmPatch = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(1.12, 24)),
    makeClearingToon('#CAA97E', true)
  );
  dirtWarmPatch.rotation.x = -Math.PI / 2;
  dirtWarmPatch.position.set(-0.1, 0.001, 0.18);
  dirtWarmPatch.receiveShadow = true;
  clearingGroup.add(dirtWarmPatch);

  // Flat stepping stones
  const stoneMat = makeClearingToon('#A5A8AA');
  const stoneAltMat = makeClearingToon('#8E9398');
  const stoneCoords: Array<[number, number, number, number]> = [
    [-0.95, 0.85, 0.18, 0.3],
    [-0.58, 1.15, 0.14, 1.1],
    [0.25, 1.25, 0.16, 0.5],
    [-1.45, -0.35, 0.15, 0.8],
    [1.35, -0.15, 0.17, 1.8],
    [-0.35, -1.25, 0.19, 0.2],
    [0.65, -1.35, 0.15, 2.2],
  ];
  stoneCoords.forEach(([sx, sz, sr, rot], idx) => {
    const st = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(sr, sr * 1.12, 0.04, 7)),
      idx % 2 === 0 ? stoneMat : stoneAltMat
    );
    st.scale.set(1.2, 1, 0.85);
    st.rotation.y = rot;
    st.position.set(sx, 0.018, sz);
    st.receiveShadow = true;
    clearingGroup.add(st);
  });

  // --- Wash Puddle / Creek Stone Basin (for iconic "Wash Food" action!) ---
  const washPuddlePos = new THREE.Vector3(0.84, 0, 1.02);
  const puddleGroup = new THREE.Group();
  puddleGroup.position.copy(washPuddlePos);
  clearingGroup.add(puddleGroup);

  const puddleRim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.58, 0.64, 0.06, 20)),
    makeClearingToon('#8A8F93')
  );
  puddleRim.position.y = 0.025;
  puddleRim.receiveShadow = true;
  puddleGroup.add(puddleRim);

  const puddleWater = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.49, 0.49, 0.045, 20)),
    trackMat(new THREE.MeshToonMaterial({ color: '#64B8DA', gradientMap }))
  );
  puddleWater.position.y = 0.04;
  puddleGroup.add(puddleWater);

  const rippleMat1 = trackMat(
    new THREE.MeshBasicMaterial({ color: '#DDF6FF', transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  const ripple1 = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.14, 0.175, 24)), rippleMat1);
  ripple1.rotation.x = -Math.PI / 2;
  ripple1.position.y = 0.068;
  puddleGroup.add(ripple1);

  const rippleMat2 = trackMat(
    new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  const ripple2 = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.27, 0.298, 24)), rippleMat2);
  ripple2.rotation.x = -Math.PI / 2;
  ripple2.position.y = 0.068;
  puddleGroup.add(ripple2);

  // Small rim pebbles around puddle
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const pb = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(0.08 + (i % 2) * 0.03, 0)),
      i % 2 === 0 ? stoneMat : stoneAltMat
    );
    pb.scale.set(1.2, 0.65, 1.0);
    pb.position.set(Math.cos(a) * 0.56, 0.055, Math.sin(a) * 0.54);
    pb.castShadow = true;
    puddleGroup.add(pb);
  }

  // --- Hollow Oak Tree (climbTarget: 'tree') ---
  const oakPos = new THREE.Vector3(-1.82, 0, -1.72);
  const oakGroup = new THREE.Group();
  oakGroup.position.copy(oakPos);
  clearingGroup.add(oakGroup);

  const barkMat = makeClearingToon('#6E4C34');
  const barkDarkMat = makeClearingToon('#533725');
  const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.42, 2.55, 12)), barkMat);
  trunk.position.y = 1.27;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  oakGroup.add(trunk);

  // Cute hollow burrow cavity facing the camera!
  const holeRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.16, 0.045, 8, 16)), barkDarkMat);
  holeRing.position.set(0.12, 1.15, 0.31);
  holeRing.rotation.y = 0.38;
  oakGroup.add(holeRing);

  const holeDark = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.145, 14)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#1F1510' }))
  );
  holeDark.position.set(0.115, 1.15, 0.305);
  holeDark.rotation.y = 0.38;
  oakGroup.add(holeDark);

  // Bark collar rings + roots
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    const rt = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.52, 7)), barkDarkMat);
    rt.position.set(Math.cos(a) * 0.36, 0.14, Math.sin(a) * 0.36);
    rt.rotation.z = -Math.cos(a) * 0.85;
    rt.rotation.x = Math.sin(a) * 0.85;
    rt.castShadow = true;
    oakGroup.add(rt);
  }

  // Stylized multi-puff flat-vector oak canopy
  const leafDark = makeClearingToon('#467A3B');
  const leafMid = makeClearingToon('#5D954B');
  const leafLight = makeClearingToon('#74AD58');
  const puffs: Array<[number, number, number, number, THREE.Material]> = [
    [0, 2.72, 0, 0.92, leafDark],
    [-0.55, 2.52, 0.32, 0.62, leafMid],
    [0.58, 2.58, 0.28, 0.66, leafMid],
    [0.12, 3.12, 0.18, 0.68, leafLight],
    [-0.35, 2.95, -0.35, 0.58, leafLight],
  ];
  puffs.forEach(([px, py, pz, pr, pm]) => {
    const p = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(pr, 1)), pm);
    p.scale.set(1.08, 0.88, 1.05);
    p.position.set(px, py, pz);
    p.castShadow = true;
    oakGroup.add(p);
  });

  // --- Galvanized Backyard Trash Can (climbTarget: 'can') ---
  const canPos = new THREE.Vector3(1.80, 0, -1.52);
  const canGroup = new THREE.Group();
  canGroup.position.copy(canPos);
  clearingGroup.add(canGroup);

  const steelMat = makeClearingToon('#909FAB');
  const steelDarkMat = makeClearingToon('#6C7B88');
  const canBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46, 0.40, 1.02, 20)), steelMat);
  canBody.position.y = 0.51;
  canBody.castShadow = true;
  canBody.receiveShadow = true;
  canGroup.add(canBody);

  // Fluted vertical ribs + rim rings
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.025, 0.72, 4, 6)), steelDarkMat);
    rib.position.set(Math.cos(a) * 0.435, 0.50, Math.sin(a) * 0.435);
    canGroup.add(rib);
  }
  const canRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.47, 0.036, 8, 22)), steelDarkMat);
  canRim.rotation.x = Math.PI / 2;
  canRim.position.y = 1.02;
  canGroup.add(canRim);

  // Tied peeking trash bag inside
  const bag = new THREE.Mesh(
    trackGeo(new THREE.DodecahedronGeometry(0.28, 1)),
    makeClearingToon('#3C4752')
  );
  bag.scale.set(1.1, 0.85, 1.0);
  bag.position.set(-0.08, 1.06, 0.06);
  bag.castShadow = true;
  canGroup.add(bag);

  // Propped crooked trash lid
  const lidGroup = new THREE.Group();
  lidGroup.position.set(0.28, 1.05, -0.05);
  lidGroup.rotation.set(0.28, 0.4, -0.58);
  canGroup.add(lidGroup);
  const lidDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.49, 0.50, 0.065, 22)), steelDarkMat);
  lidDisc.castShadow = true;
  lidGroup.add(lidDisc);
  const lidHandle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.09, 0.022, 6, 12, Math.PI)), steelMat);
  lidHandle.position.y = 0.035;
  lidGroup.add(lidHandle);

  // --- Split-Rail Wood Fence (climbTarget: 'fence') ---
  const fencePos = new THREE.Vector3(0, 0, -2.35);
  const fenceGroup = new THREE.Group();
  fenceGroup.position.copy(fencePos);
  clearingGroup.add(fenceGroup);

  const woodMat = makeClearingToon('#9B704B');
  const woodCapMat = makeClearingToon('#7B5636');
  for (const fx of [-1.05, 0, 1.05]) {
    const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 1.12, 0.16)), woodMat);
    post.position.set(fx, 0.56, 0);
    post.castShadow = true;
    post.receiveShadow = true;
    fenceGroup.add(post);

    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.20, 0.06, 0.20)), woodCapMat);
    cap.position.set(fx, 1.14, 0);
    fenceGroup.add(cap);
  }
  for (const ry of [0.36, 0.78]) {
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.38, 0.12, 0.08)), woodMat);
    rail.position.set(0, ry, 0.04);
    rail.castShadow = true;
    rail.receiveShadow = true;
    fenceGroup.add(rail);
  }

  // Toadstools, ferns, wildflowers & fallen autumn leaves
  const mushCapMat = makeClearingToon('#C8463B');
  const mushStemMat = makeClearingToon('#F1E8D6');
  const mushSpotsMat = trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
  const mushPos: Array<[number, number, number]> = [
    [-1.25, -1.12, 0.95],
    [-1.08, -1.04, 0.65],
    [1.18, -1.18, 0.85],
    [1.42, 0.65, 0.72],
  ];
  mushPos.forEach(([mx, mz, ms]) => {
    const mg = new THREE.Group();
    mg.position.set(mx, 0, mz);
    mg.scale.setScalar(ms);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.045, 0.12, 8)), mushStemMat);
    stem.position.y = 0.06;
    mg.add(stem);
    const cap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.088, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      mushCapMat
    );
    cap.position.y = 0.11;
    cap.castShadow = true;
    mg.add(cap);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1;
      const dot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.014, 6, 6)), mushSpotsMat);
      dot.position.set(Math.cos(a) * 0.048, 0.155, Math.sin(a) * 0.048);
      mg.add(dot);
    }
    clearingGroup.add(mg);
  });

  // Instanced flat-vector grass blades (200 blades!)
  const bladeGeo = trackGeo(new THREE.ConeGeometry(0.028, 0.17, 4));
  bladeGeo.translate(0, 0.085, 0);
  const bladeMat = trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', gradientMap }));
  const grassCount = 200;
  const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
  grassMesh.receiveShadow = true;
  const rngG = seededRandom(8192);
  const grassShades = [new THREE.Color('#5A8A43'), new THREE.Color('#6EA14E'), new THREE.Color('#80B25A')];
  let gi = 0;
  for (let i = 0; i < grassCount * 2 && gi < grassCount; i++) {
    const r = 1.65 + rngG() * 3.1;
    const a = rngG() * Math.PI * 2;
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    if (Math.hypot(gx - washPuddlePos.x, gz - washPuddlePos.z) < 0.72) continue;
    _vA.set(gx, 0, gz);
    _euler.set((rngG() - 0.5) * 0.25, rngG() * Math.PI * 2, (rngG() - 0.5) * 0.25);
    _qA.setFromEuler(_euler);
    const sc = 0.72 + rngG() * 0.75;
    _vB.set(sc, sc * (0.85 + rngG() * 0.5), sc);
    _m4.compose(_vA, _qA, _vB);
    grassMesh.setMatrixAt(gi, _m4);
    grassMesh.setColorAt(gi, grassShades[gi % grassShades.length]);
    gi++;
  }
  grassMesh.count = gi;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  clearingGroup.add(grassMesh);

  // Wildflowers (daisies & buttercups)
  const petalWhite = makeClearingToon('#F8FAFC');
  const petalYellow = makeClearingToon('#F3C447');
  const flowerCenter = makeClearingToon('#E5942B');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    const rad = 2.05 + (i % 2) * 0.65;
    const fg = new THREE.Group();
    fg.position.set(Math.cos(a) * rad, 0.02, Math.sin(a) * rad);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.012, 0.14, 5)), leafDark);
    stem.position.y = 0.07;
    fg.add(stem);
    const headF = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.052, 0.038, 0.018, 7)),
      i % 2 === 0 ? petalWhite : petalYellow
    );
    headF.position.y = 0.14;
    fg.add(headF);
    const core = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.022, 8, 8)), flowerCenter);
    core.position.y = 0.15;
    fg.add(core);
    clearingGroup.add(fg);
  }

  // =========================================================================
  // 4 INTERACTIVE FLAT-VECTOR RIGID-BODY PROPS
  // =========================================================================
  const buildDonutProp = (): THREE.Group => {
    const g = new THREE.Group();
    const dough = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.095, 0.044, 12, 22)),
      makeClearingToon('#D8A05E')
    );
    dough.rotation.x = Math.PI / 2;
    dough.castShadow = true;
    g.add(dough);
    const icing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.095, 0.045, 10, 22, Math.PI * 2)),
      makeClearingToon('#F282AA')
    );
    icing.rotation.x = Math.PI / 2;
    icing.scale.set(1.01, 1.01, 0.56);
    icing.position.y = 0.026;
    g.add(icing);
    const sprColors = ['#4ECDC4', '#FFE66D', '#FFFFFF', '#FF6B6B'];
    const sprGeo = trackGeo(new THREE.CapsuleGeometry(0.006, 0.018, 4, 5));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const sp = new THREE.Mesh(sprGeo, trackMat(new THREE.MeshBasicMaterial({ color: sprColors[i % sprColors.length] })));
      sp.position.set(Math.cos(a) * 0.092, 0.052, Math.sin(a) * 0.092);
      sp.rotation.set(Math.PI / 2, a * 1.7, 0.35);
      g.add(sp);
    }
    return g;
  };

  const buildAppleProp = (): THREE.Group => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.092, 16, 14)), makeClearingToon('#CC3E38'));
    body.scale.set(1.06, 0.96, 1.06);
    body.castShadow = true;
    g.add(body);
    const shine = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.018, 8, 8)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#FFD6D3' }))
    );
    shine.scale.set(1.4, 0.65, 0.3);
    shine.position.set(-0.042, 0.042, 0.078);
    shine.rotation.set(-0.4, -0.45, 0.35);
    g.add(shine);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.01, 0.055, 6)), barkDarkMat);
    stem.position.y = 0.095;
    stem.rotation.z = 0.18;
    g.add(stem);
    const leaf = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 8, 6)), leafLight);
    leaf.scale.set(1.4, 0.25, 0.72);
    leaf.position.set(0.028, 0.105, 0);
    leaf.rotation.z = 0.45;
    g.add(leaf);
    return g;
  };

  const buildGrapesProp = (): THREE.Group => {
    const g = new THREE.Group();
    const grapeMat = makeClearingToon('#7E49AC');
    const grapeHiMat = makeClearingToon('#9B64C8');
    const bGeo = trackGeo(new THREE.SphereGeometry(0.038, 12, 10));
    const offsets: Array<[number, number, number]> = [
      [0, 0.06, 0],
      [-0.048, 0.045, 0.015], [0.048, 0.045, 0.015],
      [0, 0.04, 0.052], [0, 0.04, -0.052],
      [-0.038, 0.0, 0.036], [0.038, 0.0, 0.036],
      [-0.038, 0.0, -0.036], [0.038, 0.0, -0.036],
      [0, -0.042, 0],
    ];
    offsets.forEach(([ox, oy, oz], idx) => {
      const b = new THREE.Mesh(bGeo, idx % 3 === 0 ? grapeHiMat : grapeMat);
      b.position.set(ox, oy + 0.02, oz);
      b.castShadow = true;
      g.add(b);
    });
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.01, 0.07, 6)), barkDarkMat);
    stem.position.set(0, 0.12, 0);
    g.add(stem);
    const leaf = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 8, 6)), leafMid);
    leaf.scale.set(1.3, 0.22, 0.85);
    leaf.position.set(0.035, 0.115, 0.02);
    leaf.rotation.z = 0.25;
    g.add(leaf);
    return g;
  };

  const buildTinCanProp = (): THREE.Group => {
    const g = new THREE.Group();
    const can = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.19, 18)), steelMat);
    can.castShadow = true;
    g.add(can);
    const label = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.090, 0.090, 0.11, 18)), makeClearingToon('#D14B3F'));
    g.add(label);
    const stripe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.091, 0.091, 0.036, 18)), makeClearingToon('#F7F1E5'));
    stripe.position.y = -0.01;
    g.add(stripe);
    const topRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.088, 0.01, 6, 18)), steelDarkMat);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = 0.095;
    g.add(topRim);
    return g;
  };

  const props: InteractiveProp[] = [
    {
      id: 'donut',
      group: buildDonutProp(),
      pos: new THREE.Vector3(-0.78, 0.046, 0.78),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      angVel: new THREE.Vector3(),
      homePos: new THREE.Vector3(-0.78, 0.046, 0.78),
      radius: 0.12,
      restY: 0.046,
      edible: true,
      heldByPaws: false,
      scale: 1,
    },
    {
      id: 'apple',
      group: buildAppleProp(),
      pos: new THREE.Vector3(-0.26, 0.09, 1.05),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      angVel: new THREE.Vector3(),
      homePos: new THREE.Vector3(-0.26, 0.09, 1.05),
      radius: 0.095,
      restY: 0.09,
      edible: true,
      heldByPaws: false,
      scale: 1,
    },
    {
      id: 'grapes',
      group: buildGrapesProp(),
      pos: new THREE.Vector3(0.32, 0.075, 0.85),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      angVel: new THREE.Vector3(),
      homePos: new THREE.Vector3(0.32, 0.075, 0.85),
      radius: 0.095,
      restY: 0.075,
      edible: true,
      heldByPaws: false,
      scale: 1,
    },
    {
      id: 'tin-can',
      group: buildTinCanProp(),
      pos: new THREE.Vector3(1.18, 0.095, 0.35),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(0, 0.4, 0),
      angVel: new THREE.Vector3(),
      homePos: new THREE.Vector3(1.18, 0.095, 0.35),
      radius: 0.11,
      restY: 0.095,
      edible: false,
      heldByPaws: false,
      scale: 1,
    },
  ];

  props.forEach((p) => {
    p.group.position.copy(p.pos);
    p.group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.userData.raccoonPart = `prop:${p.id}`;
        pickableMeshes.push(child);
      }
    });
    root.add(p.group);
  });

  // --- FX Particles (crumbs & water splash droplets!) ---
  const crumbGeo = trackGeo(new THREE.IcosahedronGeometry(0.022, 0));
  const crumbMat = trackMat(new THREE.MeshBasicMaterial({ color: '#F2C17B' }));
  const splashMat = trackMat(new THREE.MeshBasicMaterial({ color: '#AEE9FF' }));
  const particles: ParticleFx[] = [];
  const spawnFx = (origin: THREE.Vector3, count: number, isWater: boolean) => {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(crumbGeo, isWater ? splashMat : crumbMat);
      m.position.copy(origin);
      root.add(m);
      particles.push({
        mesh: m,
        pos: origin.clone(),
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * (isWater ? 1.8 : 1.1),
          (isWater ? 1.4 : 0.9) + Math.random() * 1.1,
          (Math.random() - 0.5) * (isWater ? 1.8 : 1.1)
        ),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.3,
        isWater,
      });
    }
  };

  // =========================================================================
  // 15-NODE TWIST-FREE VERLET RAGDOLL SOLVER (matched 1:1 to 1.22x world rig!)
  // =========================================================================
  const R_SC = 1.22;
  const restOffsets: Array<{ id: string; p: [number, number, number]; r: number; m: number }> = [
    { id: 'hips', p: [0, 0.585 * R_SC, -0.30 * R_SC], r: 0.21, m: 2.4 },
    { id: 'spine', p: [0, 0.575 * R_SC, -0.08 * R_SC], r: 0.22, m: 2.2 },
    { id: 'chest', p: [0, 0.550 * R_SC, 0.18 * R_SC], r: 0.20, m: 2.2 },
    { id: 'neck', p: [0, 0.595 * R_SC, 0.41 * R_SC], r: 0.13, m: 1.0 },
    { id: 'head', p: [0, 0.625 * R_SC, 0.58 * R_SC], r: 0.18, m: 1.3 },
    { id: 'tailMid', p: [0, 0.58 * R_SC, -0.78 * R_SC], r: 0.13, m: 0.6 },
    { id: 'tailTip', p: [0, 0.56 * R_SC, -1.16 * R_SC], r: 0.09, m: 0.3 },
    { id: 'lElbow', p: [0.148 * R_SC, 0.285 * R_SC, 0.202 * R_SC], r: 0.08, m: 0.7 },
    { id: 'lPaw', p: [0.148 * R_SC, 0.095 * R_SC, 0.232 * R_SC], r: 0.08, m: 0.55 },
    { id: 'rElbow', p: [-0.148 * R_SC, 0.285 * R_SC, 0.202 * R_SC], r: 0.08, m: 0.7 },
    { id: 'rPaw', p: [-0.148 * R_SC, 0.095 * R_SC, 0.232 * R_SC], r: 0.08, m: 0.55 },
    { id: 'lKnee', p: [0.162 * R_SC, 0.255 * R_SC, -0.274 * R_SC], r: 0.09, m: 0.8 },
    { id: 'lFoot', p: [0.162 * R_SC, 0.090 * R_SC, -0.308 * R_SC], r: 0.08, m: 0.55 },
    { id: 'rKnee', p: [-0.162 * R_SC, 0.255 * R_SC, -0.274 * R_SC], r: 0.09, m: 0.8 },
    { id: 'rFoot', p: [-0.162 * R_SC, 0.090 * R_SC, -0.308 * R_SC], r: 0.08, m: 0.55 },
  ];

  const vNodes: VerletNode[] = restOffsets.map((o) => ({
    id: o.id,
    pos: new THREE.Vector3(...o.p),
    prev: new THREE.Vector3(...o.p),
    radius: o.r,
    mass: o.m,
  }));

  const linkDefs: Array<[number, number, number]> = [
    [0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1],
    [0, 2, 0.92], [1, 3, 0.80], [0, 3, 0.55], // rigid anti-fold spine truss
    [0, 5, 0.90], [5, 6, 0.85], // tail chain
    [2, 7, 1], [7, 8, 1],
    [2, 9, 1], [9, 10, 1],
    [0, 11, 1], [11, 12, 1],
    [0, 13, 1], [13, 14, 1],
    // anti-collapse left/right limb spacing braces
    [7, 9, 0.45], [11, 13, 0.45],
    [8, 10, 0.18], [12, 14, 0.18],
    [7, 11, 0.35], [9, 13, 0.35],
    // soft diagonal limb anchors for realistic weight posture
    [2, 8, 0.12], [2, 10, 0.12], [0, 12, 0.12], [0, 14, 0.12],
  ];
  const vLinks: VerletLink[] = linkDefs.map(([a, b, s]) => ({
    a,
    b,
    len: vNodes[a].pos.distanceTo(vNodes[b].pos),
    stiffness: s,
  }));

  let activeDragNode = -1;
  const dragTarget = new THREE.Vector3();
  let ragdollBlend = 0;

  const seedRagdoll = () => {
    vNodes.forEach((n, i) => {
      n.pos.set(...restOffsets[i].p);
      n.prev.copy(n.pos);
    });
  };

  // Runtime interactive state
  let heldPropId: RaccoonObjectId | null = null;
  let lookNDC = new THREE.Vector2(0, 0);
  let smoothLook = new THREE.Vector2(0, 0);
  let blinkTimer = 2.4;
  let blinkAmount = 0;
  let lastActionTime = 0;
  let alertPulse = 0;
  let pokeImpulse = 0;
  let soundTimer = 0;

  const findProp = (id?: RaccoonObjectId) =>
    props.find((p) => p.id === (id ?? currentConfig.selectedObject));

  const syncPaletteAndShading = () => {
    const p = RACCOON_PALETTES[currentConfig.fur];
    const usePbr = exportPBR || currentConfig.shadingMode === 'clay';
    const showOut = !exportPBR && currentConfig.showOutline;

    bodyToon.color.set(p.body);
    torsoToon.map = getTorsoTex(currentConfig.fur);
    torsoToon.needsUpdate = true;
    limbToon.map = getLimbTex(currentConfig.fur);
    limbToon.needsUpdate = true;
    tailToon.map = getTailTex(currentConfig.fur);
    tailToon.needsUpdate = true;
    headToon.map = getHeadTex(currentConfig.fur);
    headToon.needsUpdate = true;
    gloveToon.color.set(p.glove);
    cheekToon.color.set(p.cheek);
    earTrimToon.color.set(p.earTrim);
    earInnerToon.color.set(p.earInner);
    noseToon.color.set(p.nose);
    lipToon.color.set(p.lip);
    padToon.color.set(p.pad);
    clawToon.color.set(p.claw);
    maskToon.color.set(p.mask);
    irisRingMat.color.set(p.irisInner);

    bodyPbr.map = getSoftFurTex(currentConfig.fur);
    bodyPbr.needsUpdate = true;
    torsoPbr.map = getTorsoTex(currentConfig.fur);
    torsoPbr.needsUpdate = true;
    limbPbr.map = getLimbTex(currentConfig.fur);
    limbPbr.needsUpdate = true;
    tailPbr.map = getTailTex(currentConfig.fur);
    tailPbr.needsUpdate = true;
    headPbr.map = getHeadTex(currentConfig.fur);
    headPbr.needsUpdate = true;
    glovePbr.color.set(p.glove);
    cheekPbr.color.set(p.cheek);
    earTrimPbr.color.set(p.earTrim);
    earInnerPbr.color.set(p.earInner);
    nosePbr.color.set(p.nose);
    lipPbr.color.set(p.lip);
    padPbr.color.set(p.pad);
    clawPbr.color.set(p.claw);
    maskPbr.color.set(p.mask);

    for (const b of matBindings) {
      b.mesh.material = usePbr ? b.pbr : b.toon;
    }
    for (const vd of vectorOnlyDetails) vd.visible = !usePbr;
    for (const om of outlineMeshes) om.visible = showOut;
  };

  const applyConfig = (cfg: RaccoonConfig) => {
    const furChanged = cfg.fur !== currentConfig.fur;
    const modeChanged = cfg.shadingMode !== currentConfig.shadingMode;
    const outChanged = cfg.showOutline !== currentConfig.showOutline;
    const enteringRagdoll = cfg.ragdollEnabled && !currentConfig.ragdollEnabled;

    currentConfig = { ...cfg, joints: { ...cfg.joints } };
    clearingGroup.visible = cfg.showClearing;

    if (furChanged || modeChanged || outChanged) {
      syncPaletteAndShading();
    }
    if (enteringRagdoll) {
      seedRagdoll();
      if (cfg.soundEnabled) audio.chitter();
    }
  };

  const grabObject = (id?: RaccoonObjectId) => {
    const p = findProp(id);
    if (!p) return;
    props.forEach((other) => (other.heldByPaws = false));
    p.heldByPaws = true;
    p.vel.set(0, 0, 0);
    p.angVel.set(0, 0, 0);
    heldPropId = p.id;
    if (currentConfig.soundEnabled) audio.chirp();
  };

  const dropObject = () => {
    if (!heldPropId) return;
    const p = findProp(heldPropId);
    if (p) {
      p.heldByPaws = false;
      p.vel.set((Math.random() - 0.5) * 0.6, 0.35, 0.45);
    }
    heldPropId = null;
  };

  const pushObject = (id?: RaccoonObjectId) => {
    const p = findProp(id);
    if (!p) return;
    if (p.heldByPaws) dropObject();
    const dir = _vA.set(p.pos.x, 0, p.pos.z).normalize();
    if (dir.lengthSq() < 0.01) dir.set(0.6, 0, 0.8).normalize();
    p.vel.set(dir.x * 2.2, 0.75, dir.z * 2.2);
    p.angVel.set(Math.random() * 6 - 3, Math.random() * 5, Math.random() * 6 - 3);
    if (currentConfig.soundEnabled) {
      if (p.id === 'tin-can') audio.clatter();
      else audio.patter();
    }
  };

  const throwObject = (id?: RaccoonObjectId) => {
    const p = findProp(id);
    if (!p) return;
    if (p.heldByPaws) {
      pawHoldAnchor.getWorldPosition(p.pos);
      p.heldByPaws = false;
      heldPropId = null;
    }
    p.vel.set((Math.random() - 0.5) * 2.4, 3.3, 2.7);
    p.angVel.set(8, 5, -6);
    if (currentConfig.soundEnabled) audio.chitter();
  };

  const triggerEat = (id?: RaccoonObjectId) => {
    grabObject(id);
    lastActionTime = 0;
    if (currentConfig.soundEnabled) audio.nibble();
  };

  const triggerWash = (id?: RaccoonObjectId) => {
    grabObject(id);
    lastActionTime = 0;
    if (currentConfig.soundEnabled) audio.splash();
  };

  const reactToSound = () => {
    alertPulse = 1.0;
    if (currentConfig.soundEnabled) audio.chirp();
  };

  const poke = (direction?: THREE.Vector3, strength = 1.0, partName?: string) => {
    pokeImpulse = Math.min(1.5, strength);
    alertPulse = 0.85;
    if (currentConfig.ragdollEnabled) {
      const idx = partName === 'head' ? 4 : partName === 'tail' ? 5 : 1;
      const d = direction ?? new THREE.Vector3(0.4, 0.7, 0.4).normalize();
      vNodes[idx].prev.addScaledVector(d, -0.09 * strength);
    }
    if (currentConfig.soundEnabled) audio.chitter();
  };

  const resetAll = () => {
    heldPropId = null;
    props.forEach((p) => {
      p.heldByPaws = false;
      p.pos.copy(p.homePos);
      p.vel.set(0, 0, 0);
      p.angVel.set(0, 0, 0);
      p.rot.set(0, 0, 0);
      p.group.position.copy(p.homePos);
      p.group.rotation.set(0, 0, 0);
      p.scale = 1;
      p.group.scale.setScalar(1);
    });
    seedRagdoll();
    raccoonRoot.position.set(0, 0, 0);
    raccoonRoot.rotation.set(0, 0, 0);
    alertPulse = 0;
    pokeImpulse = 0;
  };

  const partToNode = (part: string): number => {
    if (part === 'head') return 4;
    if (part === 'tail') return 5;
    if (part === 'leftArm' || part === 'leftPaw') return 8;
    if (part === 'rightArm' || part === 'rightPaw') return 10;
    if (part === 'leftLeg') return 12;
    if (part === 'rightLeg') return 14;
    return 1;
  };

  const startDrag = (partName: string, worldPoint: THREE.Vector3) => {
    activeDragNode = partToNode(partName);
    dragTarget.copy(worldPoint);
  };
  const moveDrag = (worldPoint: THREE.Vector3) => {
    dragTarget.copy(worldPoint);
  };
  const endDrag = () => {
    activeDragNode = -1;
  };

  // --- Sub-stepped Explosion-Proof Physics Step with Obstacle Collisions ---
  const resolveObstacleCollisions = (pos: THREE.Vector3, radius: number, bounceVel?: THREE.Vector3) => {
    // Oak tree trunk cylinder
    if (pos.y < 2.55) {
      const trunkR = THREE.MathUtils.lerp(0.43, 0.29, THREE.MathUtils.clamp(pos.y / 2.55, 0, 1)) + radius;
      const dx = pos.x - oakPos.x;
      const dz = pos.z - oakPos.z;
      const d = Math.hypot(dx, dz);
      if (d < trunkR && d > 1e-4) {
        const nx = dx / d;
        const nz = dz / d;
        pos.x = oakPos.x + nx * trunkR;
        pos.z = oakPos.z + nz * trunkR;
        if (bounceVel) {
          const vn = bounceVel.x * nx + bounceVel.z * nz;
          if (vn < 0) {
            bounceVel.x -= 1.45 * vn * nx;
            bounceVel.z -= 1.45 * vn * nz;
          }
        }
      }
    }
    // Galvanized trash can cylinder
    if (pos.y < 1.08) {
      const canR = THREE.MathUtils.lerp(0.42, 0.48, THREE.MathUtils.clamp(pos.y / 1.02, 0, 1)) + radius;
      const dx = pos.x - canPos.x;
      const dz = pos.z - canPos.z;
      const d = Math.hypot(dx, dz);
      if (d < canR && d > 1e-4) {
        const nx = dx / d;
        const nz = dz / d;
        pos.x = canPos.x + nx * canR;
        pos.z = canPos.z + nz * canR;
        if (bounceVel) {
          const vn = bounceVel.x * nx + bounceVel.z * nz;
          if (vn < 0) {
            bounceVel.x -= 1.55 * vn * nx;
            bounceVel.z -= 1.55 * vn * nz;
          }
        }
      }
    }
    // Split-rail wood fence slab
    if (pos.y < 1.18 && Math.abs(pos.x - fencePos.x) < 1.24 + radius) {
      const fDist = pos.z - (fencePos.z + 0.08);
      if (fDist < radius && fDist > -0.32) {
        pos.z = fencePos.z + 0.08 + radius;
        if (bounceVel && bounceVel.z < 0) bounceVel.z = -bounceVel.z * 0.45;
      }
    }
  };

  const stepRagdoll = (dt: number) => {
    const substeps = 3;
    const subDt = Math.min(dt, 0.036) / substeps;
    const gravity = -9.6;
    const maxStep = 0.08;

    for (let s = 0; s < substeps; s++) {
      for (let i = 0; i < vNodes.length; i++) {
        const n = vNodes[i];
        let vx = (n.pos.x - n.prev.x) * 0.968;
        let vy = (n.pos.y - n.prev.y) * 0.968;
        let vz = (n.pos.z - n.prev.z) * 0.968;
        const sp = Math.hypot(vx, vy, vz);
        if (sp > maxStep) {
          const k = maxStep / sp;
          vx *= k;
          vy *= k;
          vz *= k;
        }
        n.prev.copy(n.pos);
        n.pos.x += vx;
        n.pos.y += vy + gravity * subDt * subDt;
        n.pos.z += vz;
      }

      // Gentle buoyant upright spring while not dragging so torso & head resist flattening awkwardly
      if (activeDragNode < 0) {
        const chest = vNodes[2];
        const hips = vNodes[0];
        const head = vNodes[4];
        if (chest.pos.y < 0.48) chest.pos.y += (0.48 - chest.pos.y) * 0.06;
        if (hips.pos.y < 0.48) hips.pos.y += (0.48 - hips.pos.y) * 0.06;
        if (head.pos.y < chest.pos.y) head.pos.y += (chest.pos.y - head.pos.y) * 0.05;
      } else {
        vNodes[activeDragNode].pos.lerp(dragTarget, 0.52);
      }

      for (let iter = 0; iter < 8; iter++) {
        for (const l of vLinks) {
          const a = vNodes[l.a];
          const b = vNodes[l.b];
          _vA.subVectors(b.pos, a.pos);
          const dist = _vA.length() || 0.0001;
          const diff = ((dist - l.len) / dist) * l.stiffness;
          const wA = 1 / a.mass;
          const wB = 1 / b.mass;
          const wTot = wA + wB;
          a.pos.addScaledVector(_vA, diff * (wA / wTot));
          b.pos.addScaledVector(_vA, -diff * (wB / wTot));
        }

        for (const n of vNodes) {
          if (n.pos.y < n.radius) {
            n.pos.y = n.radius;
            // Realistic ground friction so body doesn't slide forever
            n.prev.x = THREE.MathUtils.lerp(n.prev.x, n.pos.x, 0.32);
            n.prev.z = THREE.MathUtils.lerp(n.prev.z, n.pos.z, 0.32);
          }
          resolveObstacleCollisions(n.pos, n.radius);
          const rad = Math.hypot(n.pos.x, n.pos.z);
          if (rad > 3.15) {
            const sc = 3.15 / rad;
            n.pos.x *= sc;
            n.pos.z *= sc;
          }
        }
      }
    }
  };

  // --- Main Animation & Physics Update ---
  const update = (elapsedSec: number, rawDt: number) => {
    const dt = Math.min(rawDt, 0.05);
    const anim: RaccoonAnimationId = currentConfig.animation;
    const expr: RaccoonExpressionId = currentConfig.expression;
    const j = currentConfig.joints;

    smoothLook.lerp(lookNDC, 1 - Math.exp(-8 * dt));
    alertPulse = Math.max(0, alertPulse - dt * 0.9);
    pokeImpulse = Math.max(0, pokeImpulse - dt * 2.2);
    lastActionTime += dt;
    soundTimer += dt;

    // Animated wash puddle concentric ripples
    const rPhase1 = (elapsedSec * 0.65) % 1;
    const rPhase2 = ((elapsedSec * 0.65) + 0.5) % 1;
    ripple1.scale.setScalar(0.55 + rPhase1 * 1.45);
    rippleMat1.opacity = (1 - rPhase1) * (anim === 'wash' ? 0.92 : 0.55);
    ripple2.scale.setScalar(0.45 + rPhase2 * 1.55);
    rippleMat2.opacity = (1 - rPhase2) * (anim === 'wash' ? 0.72 : 0.35);

    // Ragdoll blend
    const targetRag = currentConfig.ragdollEnabled ? 1 : 0;
    ragdollBlend = THREE.MathUtils.lerp(ragdollBlend, targetRag, 1 - Math.exp(-10 * dt));

    if (currentConfig.ragdollEnabled) {
      stepRagdoll(dt);
    }

    // Default procedural pose targets
    let rootX = 0;
    let rootY = 0;
    let rootZ = 0;
    let rootYaw = 0;
    let rootPitch = 0;
    let rootRoll = 0;

    let hipsPitch = 0;
    let spinePitch = 0;
    let chestPitch = 0;
    let headPitch = 0;
    let headYaw = 0;
    let headRoll = 0;
    let jawOpen = 0;

    let tailBaseX = 0.28;
    let tailBaseY = 0;
    let tailMidX = 0.22;
    let tailTipX = 0.14;
    let tailWave = Math.sin(elapsedSec * 2.1) * 0.16;

    let lArmX = 0;
    let rArmX = 0;
    let lArmMidX = 0;
    let rArmMidX = 0;
    let lArmZ = 0;
    let rArmZ = 0;

    let lLegX = 0;
    let rLegX = 0;
    let lLegMidX = 0;
    let rLegMidX = 0;

    let breatheAmt = 0.45 + Math.sin(elapsedSec * 2.2) * 0.35;
    let swallowAmt = 0;

    if (anim === 'idle') {
      hipsPitch = Math.sin(elapsedSec * 2.2) * 0.02;
      spinePitch = -0.02 + Math.sin(elapsedSec * 2.2 + 0.5) * 0.02;
      headPitch = -0.05 + Math.sin(elapsedSec * 1.4) * 0.04;
      headYaw = Math.sin(elapsedSec * 0.85) * 0.14;
      headRoll = Math.sin(elapsedSec * 1.1) * 0.06;
      tailBaseX = 0.38 + Math.sin(elapsedSec * 1.8) * 0.08;
      tailWave = Math.sin(elapsedSec * 2.4) * 0.22;
    } else if (anim === 'walk') {
      const p = elapsedSec * 5.8;
      rootY = Math.abs(Math.sin(p)) * 0.026;
      rootRoll = Math.sin(p) * 0.055; // jaunty raccoon waddle!
      hipsPitch = 0.05;
      spinePitch = 0.04;
      lArmX = Math.sin(p) * 0.44;
      rArmX = -Math.sin(p) * 0.44;
      lArmMidX = Math.max(0, -Math.cos(p)) * 0.38;
      rArmMidX = Math.max(0, Math.cos(p)) * 0.38;
      lLegX = -Math.sin(p) * 0.46;
      rLegX = Math.sin(p) * 0.46;
      lLegMidX = Math.max(0, Math.cos(p)) * 0.38;
      rLegMidX = Math.max(0, -Math.cos(p)) * 0.38;
      tailBaseX = 0.55;
      tailWave = Math.sin(p) * 0.28;
      headPitch = -0.08 + Math.sin(p * 2) * 0.03;
    } else if (anim === 'run') {
      const p = elapsedSec * 10.2;
      rootY = Math.max(0, Math.sin(p)) * 0.11;
      hipsPitch = Math.cos(p) * 0.18;
      spinePitch = -Math.cos(p) * 0.22;
      lArmX = Math.sin(p) * 0.72;
      rArmX = Math.sin(p + 0.25) * 0.72;
      lLegX = -Math.sin(p) * 0.78;
      rLegX = -Math.sin(p + 0.25) * 0.78;
      lArmMidX = 0.28;
      rArmMidX = 0.28;
      tailBaseX = 0.22;
      tailMidX = 0.1;
      tailTipX = -0.05;
      tailWave = Math.sin(p * 0.5) * 0.22;
      headPitch = -0.16;
    } else if (anim === 'sneak') {
      const p = elapsedSec * 3.6;
      rootY = -0.11 + Math.abs(Math.sin(p)) * 0.015;
      hipsPitch = 0.06;
      headPitch = 0.14;
      headYaw = Math.sin(p * 0.5) * 0.24;
      lArmX = Math.sin(p) * 0.36 - 0.15;
      rArmX = -Math.sin(p) * 0.36 - 0.15;
      lArmMidX = 0.55;
      rArmMidX = 0.55;
      lLegX = -Math.sin(p) * 0.38 - 0.22;
      rLegX = Math.sin(p) * 0.38 - 0.22;
      lLegMidX = 0.62;
      rLegMidX = 0.62;
      tailBaseX = -0.12;
      tailMidX = -0.08;
      tailWave = Math.sin(p) * 0.12;
    } else if (anim === 'wash') {
      // Iconic raccoon food-washing beside the stone water basin!
      const p = elapsedSec * 6.5;
      rootX = 0.26;
      rootZ = 0.36;
      rootYaw = 0.68;
      rootY = -0.06;
      hipsPitch = -0.28;
      spinePitch = 0.36;
      chestPitch = 0.26;
      headPitch = 0.32 + Math.sin(p * 0.5) * 0.08;
      lArmX = -0.78 + Math.sin(p) * 0.18;
      rArmX = -0.78 - Math.sin(p) * 0.18;
      lArmMidX = -0.35 + Math.cos(p) * 0.25;
      rArmMidX = -0.35 - Math.cos(p) * 0.25;
      lArmZ = -0.16 + Math.sin(p) * 0.16;
      rArmZ = 0.16 - Math.sin(p) * 0.16;
      lLegX = 0.25;
      rLegX = 0.25;
      tailBaseX = 0.45;
      tailWave = Math.sin(elapsedSec * 3.8) * 0.26;
      if (soundTimer > 0.72) {
        soundTimer = 0;
        spawnFx(new THREE.Vector3(0.76, 0.12, 0.92), 4, true);
        if (currentConfig.soundEnabled) audio.splash();
      }
    } else if (anim === 'eat') {
      const p = elapsedSec * 5.2;
      rootY = -0.08;
      hipsPitch = -0.58;
      spinePitch = 0.28;
      chestPitch = 0.16;
      headPitch = 0.22 + Math.abs(Math.sin(p)) * 0.12;
      jawOpen = Math.abs(Math.sin(p * 1.4)) * 0.38;
      swallowAmt = Math.max(0, Math.sin(p * 0.5));
      lArmX = -1.05 + Math.sin(p) * 0.06;
      rArmX = -1.05 + Math.sin(p) * 0.06;
      lArmMidX = -0.55;
      rArmMidX = -0.55;
      lArmZ = -0.22;
      rArmZ = 0.22;
      lLegX = 0.45;
      rLegX = 0.45;
      lLegMidX = 0.35;
      rLegMidX = 0.35;
      tailBaseX = -0.18;
      tailWave = Math.sin(elapsedSec * 3.1) * 0.22;
      if (soundTimer > 0.95) {
        soundTimer = 0;
        pawHoldAnchor.getWorldPosition(_vC);
        spawnFx(_vC, 2, false);
        if (currentConfig.soundEnabled) audio.nibble();
      }
    } else if (anim === 'stand') {
      const p = elapsedSec * 2.4;
      rootY = 0.10;
      hipsPitch = -1.08;
      spinePitch = 0.12;
      chestPitch = 0.10;
      headPitch = 0.88 + Math.sin(p) * 0.06;
      headYaw = Math.sin(elapsedSec * 1.1) * 0.24;
      lArmX = 0.55 + Math.sin(p) * 0.10;
      rArmX = 0.55 - Math.sin(p) * 0.10;
      lArmMidX = -0.82;
      rArmMidX = -0.82;
      lLegX = 1.05;
      rLegX = 1.05;
      tailBaseX = 0.72;
      tailMidX = 0.32;
      tailWave = Math.sin(p) * 0.14;
    } else if (anim === 'sit') {
      const p = elapsedSec * 1.8;
      rootY = -0.14;
      hipsPitch = -0.56;
      spinePitch = 0.26;
      headPitch = 0.28 + Math.sin(p) * 0.04;
      headYaw = Math.sin(elapsedSec * 0.75) * 0.15;
      lArmX = 0.36;
      rArmX = 0.36;
      lLegX = -0.35;
      rLegX = -0.35;
      lLegMidX = 0.85;
      rLegMidX = 0.85;
      tailBaseX = -0.24;
      tailBaseY = 0.45 + Math.sin(p) * 0.1;
      tailWave = 0.32;
    } else if (anim === 'lie-down') {
      const p = elapsedSec * 1.3;
      rootY = -0.27;
      breatheAmt = 0.55 + Math.sin(p) * 0.45;
      hipsPitch = 0.04;
      spinePitch = 0.05;
      headPitch = 0.16;
      headYaw = 0.38;
      headRoll = 0.14;
      lArmX = -0.85;
      rArmX = -0.85;
      lArmMidX = 0.65;
      rArmMidX = 0.65;
      lLegX = -0.85;
      rLegX = -0.85;
      lLegMidX = 1.05;
      rLegMidX = 1.05;
      tailBaseX = -0.18;
      tailBaseY = 0.68;
      tailWave = 0.48;
    } else if (anim === 'climb') {
      // Smooth eased ascend -> top peek pause -> descend cycle with exact surface-hugging paw contact!
      const rawC = (elapsedSec * 0.42) % 2.2;
      let climbFrac = 0;
      let peeking = false;
      if (rawC < 0.9) {
        climbFrac = smoothstep01(rawC / 0.9);
      } else if (rawC < 1.35) {
        climbFrac = 1;
        peeking = true;
      } else {
        climbFrac = 1 - smoothstep01((rawC - 1.35) / 0.85);
      }

      const gaitRate = peeking ? 0 : 1;
      const step = Math.sin(elapsedSec * 7.8) * gaitRate;
      const push = Math.cos(elapsedSec * 7.8) * gaitRate;

      // Facing -Z (rootYaw = PI) tilted upright (rootPitch = -1.38) puts paws (local y=0.095) at
      // worldZ ≈ rootZ + 0.095 * 1.22 * sin(1.38) = rootZ + 0.114. Offset so paws grip surface flush!
      const pawPlaneOffset = 0.095 * 1.22 * Math.sin(1.38);
      const t = currentConfig.climbTarget;
      let targetSurfZ = oakPos.z + 0.36;
      if (t === 'tree') {
        rootX = oakPos.x;
        rootY = 0.42 + climbFrac * 1.18;
        const trunkR = THREE.MathUtils.lerp(0.42, 0.28, THREE.MathUtils.clamp((rootY + 0.3) / 2.55, 0, 1));
        targetSurfZ = oakPos.z + trunkR + 0.03;
      } else if (t === 'can') {
        rootX = canPos.x;
        rootY = 0.32 + climbFrac * 0.56;
        const canR = THREE.MathUtils.lerp(0.40, 0.46, THREE.MathUtils.clamp((rootY + 0.2) / 1.02, 0, 1));
        targetSurfZ = canPos.z + canR + 0.03;
      } else {
        rootX = fencePos.x;
        rootY = 0.34 + climbFrac * 0.62;
        targetSurfZ = fencePos.z + 0.11;
      }
      rootZ = targetSurfZ - pawPlaneOffset;
      rootYaw = Math.PI;
      rootPitch = -1.38;
      // Subtle athletic hip sway during contralateral scramble
      rootRoll = step * 0.065;
      spinePitch = -0.06 + Math.abs(step) * 0.05;
      chestPitch = 0.08;

      // Contralateral raccoon grip gait: reach forward-high hugging around the trunk/can/post!
      lArmX = step * 0.48 - 0.32;
      rArmX = -step * 0.48 - 0.32;
      lArmMidX = -0.52 + Math.max(0, -push) * 0.28;
      rArmMidX = -0.52 + Math.max(0, push) * 0.28;
      lArmZ = 0.18;
      rArmZ = -0.18;

      lLegX = -step * 0.46 + 0.12;
      rLegX = step * 0.46 + 0.12;
      lLegMidX = 0.44 + Math.max(0, push) * 0.26;
      rLegMidX = 0.44 + Math.max(0, -push) * 0.26;

      headPitch = peeking ? -0.58 : -0.22;
      headYaw = peeking ? Math.sin(elapsedSec * 2.8) * 0.35 : step * 0.08;
      tailBaseX = 0.72;
      tailMidX = 0.24;
      tailWave = Math.sin(elapsedSec * 4.5) * 0.22;
    } else if (anim === 'jump') {
      const p = (elapsedSec * 1.45) % 1;
      const arc = Math.sin(p * Math.PI);
      rootY = arc * 0.68;
      rootPitch = (0.5 - p) * 0.55;
      lArmX = -0.65 * arc;
      rArmX = -0.65 * arc;
      lLegX = 0.55 * arc;
      rLegX = 0.55 * arc;
      tailBaseX = 0.15;
      tailWave = Math.sin(elapsedSec * 6.0) * 0.2;
    } else if (anim === 'roll') {
      const p = elapsedSec * 3.1;
      rootY = 0.25;
      rootRoll = p;
      lArmX = -0.8;
      rArmX = -0.8;
      lLegX = -0.8;
      rLegX = -0.8;
      headPitch = 0.4;
      tailBaseX = -0.35;
    } else if (anim === 'rummage') {
      const p = elapsedSec * 6.4;
      rootY = -0.05;
      hipsPitch = 0.14;
      spinePitch = 0.16;
      headPitch = 0.34 + Math.sin(p) * 0.08;
      headYaw = Math.sin(p * 0.5) * 0.22;
      lArmX = -0.58 + Math.sin(p) * 0.42;
      rArmX = -0.58 - Math.sin(p) * 0.42;
      lArmMidX = 0.38;
      rArmMidX = 0.38;
      tailBaseX = 0.68;
      tailWave = Math.sin(p * 0.8) * 0.28;
    } else if (anim === 'groom') {
      const p = elapsedSec * 4.5;
      rootY = -0.14;
      hipsPitch = -0.55;
      spinePitch = 0.24;
      headPitch = 0.26 + Math.sin(p) * 0.12;
      headRoll = 0.18 + Math.sin(p) * 0.14;
      rArmX = -1.35 + Math.sin(p) * 0.18;
      rArmMidX = -0.68;
      rArmZ = 0.26;
      lArmX = 0.25;
      tailBaseX = -0.22;
      tailBaseY = 0.42;
    } else if (anim === 'sniff') {
      const p = elapsedSec * 7.2;
      headPitch = -0.06 + Math.sin(p) * 0.09;
      headYaw = Math.sin(elapsedSec * 1.8) * 0.22;
      jawOpen = 0.04;
      tailBaseX = 0.48;
      tailWave = Math.sin(elapsedSec * 3.8) * 0.24;
    }

    // Apply pointer look tracking & alert ear perks
    headYaw += smoothLook.x * 0.32;
    headPitch -= smoothLook.y * 0.20;
    const earTwitch =
      (alertPulse > 0.1 ? 0.12 : 0) + Math.pow(Math.max(0, Math.sin(elapsedSec * 3.4)), 14) * 0.14;
    ears[0].rotation.z = 0.32 + earTwitch;
    ears[1].rotation.z = -0.32 - earTwitch * 0.7;

    // Expression-driven eyelids, brows & jaw
    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      blinkAmount = 1;
      blinkTimer = 2.6 + Math.random() * 2.5;
    } else {
      blinkAmount = Math.max(0, blinkAmount - dt * 9);
    }

    let lidClose = blinkAmount;
    let browTilt = 0.16;
    let browLift = 0;

    if (expr === 'mischievous') {
      browTilt = -0.22;
      lidClose = Math.max(lidClose, 0.24);
    } else if (expr === 'curious') {
      browLift = 0.015;
      headRoll += 0.12;
      browTilt = 0.26;
    } else if (expr === 'happy') {
      lidClose = Math.max(lidClose, 0.22);
      browLift = 0.01;
      browTilt = 0.2;
    } else if (expr === 'chomp') {
      jawOpen = Math.max(jawOpen, 0.18 + Math.abs(Math.sin(elapsedSec * 7)) * 0.2);
      lidClose = Math.max(lidClose, 0.18);
    } else if (expr === 'alert' || alertPulse > 0.2) {
      browLift = 0.022;
      browTilt = 0.34;
    } else if (expr === 'sleepy') {
      lidClose = Math.max(lidClose, 0.65);
      browTilt = 0.28;
    } else if (expr === 'sassy') {
      browTilt = -0.34;
      lidClose = Math.max(lidClose, 0.38);
      headYaw += 0.18;
    }

    eyeRigs.forEach((er) => {
      er.upperLid.rotation.x = -Math.PI * 0.42 + lidClose * 0.62;
      er.lowerLid.rotation.x = Math.PI * 1.42 - lidClose * 0.28;
      er.brow.rotation.z = er.side * browTilt * (er.side === -1 ? 1 : 0.85);
      er.brow.position.y = 0.068 + browLift;
    });

    // Apply pose + independent manual joint slider offsets
    if (ragdollBlend < 0.99) {
      raccoonRoot.position.set(rootX, rootY + pokeImpulse * 0.06, rootZ);
      raccoonRoot.rotation.set(rootPitch + j.bodyPitch, rootYaw + j.bodyYaw, rootRoll);

      hips.rotation.set(hipsPitch, 0, 0);
      spine.rotation.set(spinePitch + j.spineFlex * 0.5, 0, 0);
      chest.rotation.set(chestPitch + j.spineFlex * 0.5, 0, 0);
      head.rotation.set(headPitch + j.headPitch, headYaw + j.headYaw, headRoll);
      jawPivot.rotation.x = Math.max(0, jawOpen + j.jawOpen);

      tail0.rotation.set(tailBaseX + j.tailLift, tailBaseY + j.tailSway + tailWave * 0.6, 0);
      tail1.rotation.set(tailMidX + j.tailLift * 0.4, tailWave * 0.85, 0);
      tail2.rotation.set(tailTipX, tailWave * 0.6, 0);
      tail3.rotation.set(0.05, tailWave * 0.35, 0);

      leftArm.upper.rotation.set(lArmX + j.leftArmPitch, 0, lArmZ);
      leftArm.mid.rotation.set(lArmMidX, 0, 0);
      rightArm.upper.rotation.set(rArmX + j.rightArmPitch, 0, rArmZ);
      rightArm.mid.rotation.set(rArmMidX, 0, 0);

      leftLeg.upper.rotation.set(lLegX + j.leftLegPitch, 0, 0);
      leftLeg.mid.rotation.set(lLegMidX, 0, 0);
      rightLeg.upper.rotation.set(rLegX + j.rightLegPitch, 0, 0);
      rightLeg.mid.rotation.set(rLegMidX, 0, 0);
    }

    // Apply twist-free Verlet Ragdoll orientation across spine, head, tail & ALL 4 limbs!
    if (ragdollBlend > 0.01) {
      const hipsN = vNodes[0].pos;
      const spineN = vNodes[1].pos;
      const chestN = vNodes[2].pos;
      const headN = vNodes[4].pos;
      const tailMidN = vNodes[5].pos;
      const tailTipN = vNodes[6].pos;

      // Orthonormal upright-stabilized body basis (prevents wild flipping/twisting!)
      _vA.subVectors(chestN, hipsN).normalize(); // forward (+Z)
      const rightHint = _vB.subVectors(vNodes[7].pos, vNodes[9].pos); // leftArm - rightArm (+X)
      if (rightHint.lengthSq() < 1e-4) rightHint.set(1, 0, 0);
      rightHint.normalize();
      const upVec = _vC.crossVectors(_vA, rightHint);
      if (upVec.y < 0) upVec.negate();
      if (upVec.lengthSq() < 1e-4) upVec.set(0, 1, 0);
      upVec.normalize();
      const sideVec = _vD.crossVectors(upVec, _vA).normalize();
      _m4.makeBasis(sideVec, upVec, _vA);
      _qA.setFromRotationMatrix(_m4);

      const ragRootX = spineN.x;
      const ragRootZ = spineN.z;
      const ragRootY = Math.max(0, spineN.y - 0.575 * R_SC);
      raccoonRoot.position.lerp(_vB.set(ragRootX, ragRootY, ragRootZ), ragdollBlend);
      raccoonRoot.quaternion.slerp(_qA, ragdollBlend);

      const invRoot = _qB.copy(raccoonRoot.quaternion).invert();
      const localDir = (a: THREE.Vector3, b: THREE.Vector3, out: THREE.Vector3) =>
        out.subVectors(b, a).normalize().applyQuaternion(invRoot);

      // Head & tail physical sway
      localDir(chestN, headN, _vD);
      head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, THREE.MathUtils.clamp(-_vD.y * 1.15, -0.55, 0.55), ragdollBlend);
      head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, THREE.MathUtils.clamp(_vD.x * 1.1, -0.55, 0.55), ragdollBlend);

      localDir(hipsN, tailMidN, _vD);
      tail0.rotation.x = THREE.MathUtils.lerp(tail0.rotation.x, THREE.MathUtils.clamp(_vD.y * 1.3 + 0.25, -0.65, 1.05), ragdollBlend);
      tail0.rotation.y = THREE.MathUtils.lerp(tail0.rotation.y, THREE.MathUtils.clamp(-_vD.x * 1.3, -0.75, 0.75), ragdollBlend);
      localDir(tailMidN, tailTipN, _vD);
      tail2.rotation.y = THREE.MathUtils.lerp(tail2.rotation.y, THREE.MathUtils.clamp(-_vD.x * 1.1, -0.65, 0.65), ragdollBlend);

      // Drive all 4 limbs dynamically from Verlet elbow/knee/paw nodes (anatomically clamped!)
      const driveLimb = (
        upper: THREE.Bone,
        mid: THREE.Bone,
        parentN: THREE.Vector3,
        elbowN: THREE.Vector3,
        pawN: THREE.Vector3,
        isFront: boolean
      ) => {
        localDir(parentN, elbowN, _vD);
        const pitchU = THREE.MathUtils.clamp(Math.atan2(_vD.z, -_vD.y), -0.95, 0.95);
        const rollU = THREE.MathUtils.clamp(Math.atan2(_vD.x, Math.max(0.15, -_vD.y)) * 0.45, -0.35, 0.35);
        upper.rotation.x = THREE.MathUtils.lerp(upper.rotation.x, -pitchU, ragdollBlend);
        upper.rotation.z = THREE.MathUtils.lerp(upper.rotation.z, rollU, ragdollBlend);

        localDir(elbowN, pawN, _vC);
        const pitchL = THREE.MathUtils.clamp(Math.atan2(_vC.z, -_vC.y) - pitchU, isFront ? -0.95 : -0.15, isFront ? 0.25 : 0.95);
        mid.rotation.x = THREE.MathUtils.lerp(mid.rotation.x, -pitchL, ragdollBlend);
      };

      driveLimb(leftArm.upper, leftArm.mid, chestN, vNodes[7].pos, vNodes[8].pos, true);
      driveLimb(rightArm.upper, rightArm.mid, chestN, vNodes[9].pos, vNodes[10].pos, true);
      driveLimb(leftLeg.upper, leftLeg.mid, hipsN, vNodes[11].pos, vNodes[12].pos, false);
      driveLimb(rightLeg.upper, rightLeg.mid, hipsN, vNodes[13].pos, vNodes[14].pos, false);
    }

    // Drive morph targets (breathe & swallow)
    if (torsoMesh.morphTargetInfluences) {
      torsoMesh.morphTargetInfluences[0] = THREE.MathUtils.clamp(breatheAmt, 0, 1);
      torsoMesh.morphTargetInfluences[1] = THREE.MathUtils.clamp(swallowAmt, 0, 1);
    }

    // Update interactive rigid-body props (with obstacle + prop-to-prop collisions!)
    props.forEach((p, idx) => {
      if (p.heldByPaws) {
        pawHoldAnchor.getWorldPosition(p.pos);
        p.group.position.copy(p.pos);
        p.group.rotation.y = elapsedSec * 1.1;
        if (anim === 'eat') {
          const nibble = 1 - ((lastActionTime * 0.25) % 0.4);
          p.group.scale.setScalar(Math.max(0.68, nibble));
        } else {
          p.group.scale.setScalar(1);
        }
      } else {
        p.vel.y -= 9.8 * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.rot.x += p.angVel.x * dt;
        p.rot.y += p.angVel.y * dt;
        p.rot.z += p.angVel.z * dt;

        // Ground contact & realistic friction damping
        if (p.pos.y < p.restY) {
          p.pos.y = p.restY;
          if (Math.abs(p.vel.y) > 1.2 && currentConfig.soundEnabled) {
            if (p.id === 'tin-can') audio.clatter();
            else audio.patter();
          }
          p.vel.y = -p.vel.y * 0.34;
          p.vel.x *= 0.85;
          p.vel.z *= 0.85;
          p.angVel.multiplyScalar(0.82);
          if (Math.abs(p.vel.y) < 0.08) p.vel.y = 0;
        }

        // Solid collisions with clearing obstacles (tree, trash can, fence)
        resolveObstacleCollisions(p.pos, p.radius, p.vel);

        // Prop-to-prop collision bounce
        for (let k = idx + 1; k < props.length; k++) {
          const o = props[k];
          if (o.heldByPaws) continue;
          const dx = o.pos.x - p.pos.x;
          const dz = o.pos.z - p.pos.z;
          const dy = o.pos.y - p.pos.y;
          const d = Math.hypot(dx, dy, dz);
          const minD = p.radius + o.radius;
          if (d < minD && d > 1e-4) {
            const nx = dx / d;
            const nz = dz / d;
            const pen = (minD - d) * 0.5;
            p.pos.x -= nx * pen;
            p.pos.z -= nz * pen;
            o.pos.x += nx * pen;
            o.pos.z += nz * pen;
            const rvx = o.vel.x - p.vel.x;
            const rvz = o.vel.z - p.vel.z;
            const sep = rvx * nx + rvz * nz;
            if (sep < 0) {
              const imp = -sep * 0.65;
              p.vel.x -= imp * nx;
              p.vel.z -= imp * nz;
              o.vel.x += imp * nx;
              o.vel.z += imp * nz;
            }
          }
        }

        const dist = Math.hypot(p.pos.x, p.pos.z);
        if (dist > 3.2) {
          const s = 3.2 / dist;
          p.pos.x *= s;
          p.pos.z *= s;
          p.vel.x *= -0.5;
          p.vel.z *= -0.5;
        }
        p.group.position.copy(p.pos);
        p.group.rotation.copy(p.rot);
        p.group.scale.setScalar(p.scale);
      }
    });

    // Update FX particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const fx = particles[i];
      fx.life += dt;
      if (fx.life >= fx.maxLife) {
        root.remove(fx.mesh);
        particles.splice(i, 1);
        continue;
      }
      fx.vel.y -= 7.2 * dt;
      fx.pos.addScaledVector(fx.vel, dt);
      fx.mesh.position.copy(fx.pos);
      const s = 1 - fx.life / fx.maxLife;
      fx.mesh.scale.setScalar(Math.max(0.01, s));
    }

    // Keep unused scratch quaternion quiet
    void _qB;
  };

  // Apply initial palette & shading cleanly
  syncPaletteAndShading();
  clearingGroup.visible = initialConfig.showClearing;
  update(0, 0.016);

  return {
    root,
    raccoonRoot,
    clearingGroup,
    bones: {
      hips,
      spine,
      chest,
      neck,
      head,
      tail0,
      tail1,
      tail2,
      tail3,
      leftArmUpper: leftArm.upper,
      leftArmMid: leftArm.mid,
      leftArmPaw: leftArm.paw,
      rightArmUpper: rightArm.upper,
      rightArmMid: rightArm.mid,
      rightArmPaw: rightArm.paw,
      leftLegUpper: leftLeg.upper,
      leftLegMid: leftLeg.mid,
      leftLegPaw: leftLeg.paw,
      rightLegUpper: rightLeg.upper,
      rightLegMid: rightLeg.mid,
      rightLegPaw: rightLeg.paw,
    },
    pickableMeshes,
    applyConfig,
    update,
    setLookTarget: (nx, ny) => lookNDC.set(nx, ny),
    grabObject,
    dropObject,
    pushObject,
    throwObject,
    triggerEat,
    triggerWash,
    reactToSound,
    poke,
    resetAll,
    startDrag,
    moveDrag,
    endDrag,
    getHeldObject: () => heldPropId,
    setExportPBRMode: (enabled: boolean) => {
      exportPBR = enabled;
      syncPaletteAndShading();
    },
    dispose: () => {
      audio.dispose();
      for (const fx of particles) root.remove(fx.mesh);
      particles.length = 0;
      for (const d of disposables) d.dispose();
    },
  };
}
