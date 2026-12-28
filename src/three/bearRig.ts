import * as THREE from 'three';
import type {
  BearAnimationId,
  BearConfig,
  BearExpressionId,
  BearFurId,
  BearObjectId,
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
  id: BearObjectId;
  group: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  angVel: THREE.Vector3;
  homePos: THREE.Vector3;
  radius: number;
  restY: number;
  edible: boolean;
  heldByRightPaw: boolean;
  scale: number;
}

interface ParticleFx {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface BearController {
  root: THREE.Group;
  bearRoot: THREE.Group;
  meadowGroup: THREE.Group;
  bones: Record<string, THREE.Object3D>;
  pickableMeshes: THREE.Object3D[];
  applyConfig: (config: BearConfig) => void;
  update: (elapsedSec: number, dt: number) => void;
  setLookTarget: (ndcX: number, ndcY: number) => void;
  grabObject: (id?: BearObjectId) => void;
  dropObject: () => void;
  pushObject: (id?: BearObjectId) => void;
  throwObject: (id?: BearObjectId) => void;
  triggerEat: (id?: BearObjectId) => void;
  reactToSound: () => void;
  poke: (direction?: THREE.Vector3, strength?: number, partName?: string) => void;
  resetAll: () => void;
  startDrag: (partName: string, worldPoint: THREE.Vector3) => void;
  moveDrag: (worldPoint: THREE.Vector3) => void;
  endDrag: () => void;
  getHeldObject: () => BearObjectId | null;
  setExportPBRMode: (enabled: boolean) => void;
  dispose: () => void;
}

interface SpeciesPalette {
  undercoat: string;
  body: string;
  guardTip: string;
  legs: string;
  muzzle: string;
  earInner: string;
  nose: string;
  lip: string;
  clawBase: string;
  clawTip: string;
  pad: string;
  irisOuter: string;
  irisInner: string;
  sheen: string;
  tuftTint: string;
}

const SPECIES_PALETTES: Record<BearFurId, SpeciesPalette> = {
  grizzly: {
    undercoat: '#563622',
    body: '#7A5136',
    guardTip: '#9D6E4C',
    legs: '#5E3B25',
    muzzle: '#B98C63',
    earInner: '#4F3222',
    nose: '#231D1A',
    lip: '#2E221D',
    clawBase: '#3A2E25',
    clawTip: '#E1D5BE',
    pad: '#2D2522',
    irisOuter: '#4D2B12',
    irisInner: '#B97834',
    sheen: '#C8A07A',
    tuftTint: '#8F6344',
  },
  kodiak: {
    undercoat: '#633B1F',
    body: '#8C5832',
    guardTip: '#B67B4A',
    legs: '#6D4224',
    muzzle: '#C89662',
    earInner: '#593620',
    nose: '#241D19',
    lip: '#33231A',
    clawBase: '#403123',
    clawTip: '#E5DAC2',
    pad: '#332721',
    irisOuter: '#542D10',
    irisInner: '#CA8434',
    sheen: '#D5A978',
    tuftTint: '#A36B3F',
  },
  'black-bear': {
    undercoat: '#1E2128',
    body: '#2E323B',
    guardTip: '#444956',
    legs: '#22252D',
    muzzle: '#A57C56',
    earInner: '#3E332D',
    nose: '#151416',
    lip: '#232024',
    clawBase: '#262426',
    clawTip: '#7B746E',
    pad: '#1E1D21',
    irisOuter: '#352012',
    irisInner: '#8D582E',
    sheen: '#676E7D',
    tuftTint: '#3B404C',
  },
  polar: {
    undercoat: '#CED5DC',
    body: '#ECEAE3',
    guardTip: '#FAF9F5',
    legs: '#DAE0E5',
    muzzle: '#DEDBD2',
    earInner: '#C6BCC0',
    nose: '#25262A',
    lip: '#323136',
    clawBase: '#333236',
    clawTip: '#64615E',
    pad: '#2B2C31',
    irisOuter: '#3A281A',
    irisInner: '#88623F',
    sheen: '#FFFFFF',
    tuftTint: '#F4F3EE',
  },
  spirit: {
    undercoat: '#CAB696',
    body: '#EAE0CC',
    guardTip: '#F7F1E5',
    legs: '#DACAAF',
    muzzle: '#F4ECDD',
    earInner: '#BF9D7C',
    nose: '#362924',
    lip: '#47362E',
    clawBase: '#634E3C',
    clawTip: '#D7C7AE',
    pad: '#44372F',
    irisOuter: '#4D3018',
    irisInner: '#AE763E',
    sheen: '#FCF7EC',
    tuftTint: '#F0E7D6',
  },
  'honey-brown': {
    undercoat: '#6D3C1E',
    body: '#9B5A32',
    guardTip: '#C67E4D',
    legs: '#7A4524',
    muzzle: '#D49E6D',
    earInner: '#6E4026',
    nose: '#261D19',
    lip: '#37271E',
    clawBase: '#453527',
    clawTip: '#E5D5B6',
    pad: '#362922',
    irisOuter: '#502C12',
    irisInner: '#C67F34',
    sheen: '#DCAB7B',
    tuftTint: '#B46F40',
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

/**
 * Crisp 2-tone DataTexture gradient map for clean lineless 3D Flat Vector cel shading.
 */
function createTwoToneGradientMap(): THREE.DataTexture {
  const data = new Uint8Array([172, 172, 172, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Clean 3D Flat Vector torso coat texture mapped seamlessly onto UnifiedBearTorso:
 * - u = 0.25 -> dorsal spine & grizzly shoulder hump (subtle lighter saddle & fur scallops)
 * - u = 0.75 -> chest bib & belly contour (clean warm lighter underbelly)
 * - v = 0.0 (rump) -> 1.0 (neck/skull) [canvasY=0 maps to v=1.0!]
 */
function createVectorTorsoTexture(
  palette: SpeciesPalette,
  furId: BearFurId,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const mixHex = (a: string, b: string, t: number): string => {
    const ca = new THREE.Color(a);
    const cb = new THREE.Color(b);
    ca.lerp(cb, t);
    return `#${ca.getHexString()}`;
  };

  // Pure base coat matching limbs at shoulder/hip socket (ZERO seam!)
  ctx.fillStyle = palette.body;
  ctx.fillRect(0, 0, w, h);

  // Clean dorsal grizzly shoulder hump saddle & back highlight band (u = 0.25)
  const dorsalX = w * 0.25;
  const dorsalCol = mixHex(palette.body, palette.guardTip, 0.62);
  ctx.fillStyle = dorsalCol;
  ctx.beginPath();
  ctx.ellipse(dorsalX, h * 0.34, w * 0.145, h * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle dorsal crest stripe tapering along spine toward rump
  ctx.fillStyle = mixHex(palette.body, palette.guardTip, 0.35);
  ctx.beginPath();
  ctx.ellipse(dorsalX, h * 0.56, w * 0.085, h * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  // Clean warm chest/belly contour panel (u = 0.75)
  const bellyX = w * 0.75;
  const bellyCol =
    furId === 'black-bear'
      ? mixHex(palette.body, palette.guardTip, 0.55)
      : mixHex(palette.body, palette.muzzle, 0.34);
  ctx.fillStyle = bellyCol;
  ctx.beginPath();
  ctx.ellipse(bellyX, h * 0.44, w * 0.145, h * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iconic subtle lighter chest V-blaze on black bear (or warm chest shield on others)
  ctx.fillStyle =
    furId === 'black-bear'
      ? '#CBB79C'
      : mixHex(palette.body, palette.muzzle, 0.56);
  ctx.beginPath();
  ctx.moveTo(bellyX, h * 0.28);
  ctx.quadraticCurveTo(bellyX - w * 0.08, h * 0.15, bellyX - w * 0.065, h * 0.09);
  ctx.quadraticCurveTo(bellyX, h * 0.17, bellyX + w * 0.065, h * 0.09);
  ctx.quadraticCurveTo(bellyX + w * 0.08, h * 0.15, bellyX, h * 0.28);
  ctx.closePath();
  ctx.fill();

  // Tasteful minimal flat-vector fur scallop marks along hump, flanks & rump
  const drawTuftChevron = (cx: number, cy: number, tw: number, th: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - tw * 0.5, cy);
    ctx.quadraticCurveTo(cx, cy + th, cx + tw * 0.5, cy);
    ctx.quadraticCurveTo(cx, cy + th * 0.32, cx - tw * 0.5, cy);
    ctx.closePath();
    ctx.fill();
  };

  const accentDark = mixHex(palette.body, palette.undercoat, 0.42);
  const accentLight = mixHex(palette.body, palette.guardTip, 0.72);
  const tufts: Array<[number, number, number, number, string]> = [
    // Shoulder hump soft layered fur crests
    [0.25, 0.25, 34, 15, accentLight],
    [0.20, 0.32, 26, 13, accentLight],
    [0.30, 0.32, 26, 13, accentLight],
    [0.25, 0.39, 32, 14, accentDark],
    // Back/loin subtle vector accents
    [0.25, 0.53, 28, 12, accentDark],
    [0.22, 0.64, 24, 11, accentDark],
    [0.28, 0.64, 24, 11, accentDark],
    // Flank clean editorial marks
    [0.08, 0.42, 24, 12, accentDark],
    [0.42, 0.42, 24, 12, accentDark],
    [0.04, 0.58, 22, 11, accentDark],
    [0.46, 0.58, 22, 11, accentDark],
    // Wraparound flank edge for seam continuity
    [0.0, 0.48, 20, 10, accentDark],
    [1.0, 0.48, 20, 10, accentDark],
  ];
  for (const [ux, vy, tw, th, col] of tufts) {
    drawTuftChevron(ux * w, vy * h, tw, th, col);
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
 * Clean 3D Flat Vector limb coat texture:
 * Matches palette.body 100% at top socket (v = 0 -> canvasY = h) for zero torso seam,
 * then gracefully transitions down via a soft scalloped cuff band into richer palette.legs.
 */
function createVectorLimbTexture(
  palette: SpeciesPalette,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const mixHex = (a: string, b: string, t: number): string => {
    const ca = new THREE.Color(a);
    const cb = new THREE.Color(b);
    ca.lerp(cb, t);
    return `#${ca.getHexString()}`;
  };

  // Upper leg = 100% pure body tone (ZERO seam where leg merges out of torso!)
  ctx.fillStyle = palette.body;
  ctx.fillRect(0, 0, w, h);

  // Scalloped flat-vector band transitioning gently into deeper lower-leg fur toward ankle/paw
  const sockTop = h * 0.42;
  ctx.fillStyle = mixHex(palette.body, palette.legs, 0.58);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, sockTop);
  const bumps = 6;
  for (let i = bumps; i >= 0; i--) {
    const x1 = (i / bumps) * w;
    const x0 = ((i - 0.5) / bumps) * w;
    const dip = i % 2 === 0 ? 18 : 10;
    if (i > 0) ctx.quadraticCurveTo(x0, sockTop - dip, x1 - w / bumps, sockTop);
  }
  ctx.closePath();
  ctx.fill();

  // Subtle ankle cuff deepening near paws (canvasY = 0 -> bottom of leg!)
  ctx.fillStyle = palette.legs;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h * 0.16);
  for (let i = bumps; i >= 0; i--) {
    const x1 = (i / bumps) * w;
    const x0 = ((i - 0.5) / bumps) * w;
    if (i > 0) ctx.quadraticCurveTo(x0, h * 0.16 - 10, x1 - w / bumps, h * 0.16);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates smooth, short, dense, well-groomed realistic bear fur maps:
 * - Albedo: rich uniform natural coat with fine short directional micro-strands
 * - Normal: gentle low-relief Sobel normal map (no harsh steel-wool streaks!)
 * - Roughness: soft plush matte coat variation
 */
function createProceduralFurMaps(
  maxAnisotropy: number
): {
  buildAlbedo: (palette: SpeciesPalette) => THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const rng = seededRandom(4242);

  // Subtle short-hair heightfield for gentle natural grain
  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;
  hCtx.fillStyle = '#7A7A7A';
  hCtx.fillRect(0, 0, size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#DCDCDC';
  rCtx.fillRect(0, 0, size, size);

  interface Strand {
    x: number;
    y: number;
    len: number;
    dx: number;
    w: number;
    layer: number; // 0 soft dense undercoat, 1 short smooth midcoat, 2 subtle sheen tip
    shade: number;
  }

  const strands: Strand[] = [];
  for (let i = 0; i < 6500; i++) {
    const layer = i < 2800 ? 0 : i < 5600 ? 1 : 2;
    const len = layer === 0 ? 7 + rng() * 6 : layer === 1 ? 9 + rng() * 7 : 10 + rng() * 7;
    strands.push({
      x: rng() * size,
      y: rng() * size,
      len,
      dx: (rng() - 0.5) * 1.6,
      w: layer === 0 ? 2.2 : layer === 1 ? 1.35 : 0.9,
      layer,
      shade: rng(),
    });
  }

  for (const s of strands) {
    const hVal = s.layer === 0 ? 112 : s.layer === 1 ? 132 : 150;
    const rVal = s.layer === 0 ? 232 : s.layer === 1 ? 214 : 196;

    const drawWrapped = (ctx: CanvasRenderingContext2D, color: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = s.w;
      ctx.lineCap = 'round';
      for (const oy of [-size, 0, size]) {
        const y0 = s.y + oy;
        if (y0 + s.len < -3 || y0 - 3 > size) continue;
        ctx.beginPath();
        ctx.moveTo(s.x, y0);
        ctx.lineTo(s.x + s.dx, y0 + s.len);
        ctx.stroke();
      }
    };

    const hs = Math.round(hVal + (s.shade - 0.5) * 18);
    drawWrapped(hCtx, `rgb(${hs},${hs},${hs})`);
    const rs = Math.min(248, Math.round(rVal + (s.shade - 0.5) * 14));
    drawWrapped(rCtx, `rgb(${rs},${rs},${rs})`);
  }

  // Convert heightfield to very gentle low-relief normal map via Sobel filter
  const hData = hCtx.getImageData(0, 0, size, size).data;
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);
  const sampleH = (x: number, y: number): number => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return hData[(wy * size + wx) * 4] / 255;
  };
  const strength = 0.72;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);
      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nz = 1.0;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + nz * nz);
      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round(((-dX * invLen) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((-dY * invLen) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const normal = new THREE.CanvasTexture(normalCanvas);
  normal.wrapS = THREE.RepeatWrapping;
  normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(3.2, 3.2);
  normal.anisotropy = maxAnisotropy;
  normal.needsUpdate = true;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(3.2, 3.2);
  roughness.anisotropy = maxAnisotropy;
  roughness.needsUpdate = true;

  const mixHex = (a: string, b: string, t: number): string => {
    const ca = new THREE.Color(a);
    const cb = new THREE.Color(b);
    ca.lerp(cb, t);
    return `#${ca.getHexString()}`;
  };

  const buildAlbedo = (palette: SpeciesPalette): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    // Rich smooth natural base coat
    ctx.fillStyle = palette.body;
    ctx.fillRect(0, 0, size, size);

    // Very soft organic tonal mottling so coat feels alive, never flat plastic
    const mrng = seededRandom(1337);
    for (let i = 0; i < 120; i++) {
      const mx = mrng() * size;
      const my = mrng() * size;
      const mr = 24 + mrng() * 52;
      const g = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
      const col = i % 2 === 0 ? palette.undercoat : palette.guardTip;
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine short well-groomed directional hairs blended harmoniously with base
    ctx.globalAlpha = 0.42;
    for (const s of strands) {
      let c: string;
      if (s.layer === 0) {
        c = mixHex(palette.undercoat, palette.body, 0.55 + s.shade * 0.3);
      } else if (s.layer === 1) {
        c = mixHex(palette.body, palette.guardTip, 0.1 + s.shade * 0.28);
      } else {
        c = mixHex(palette.body, palette.guardTip, 0.28 + s.shade * 0.32);
      }

      ctx.strokeStyle = c;
      ctx.lineWidth = s.w;
      ctx.lineCap = 'round';
      for (const oy of [-size, 0, size]) {
        const y0 = s.y + oy;
        if (y0 + s.len < -3 || y0 - 3 > size) continue;
        ctx.beginPath();
        ctx.moveTo(s.x, y0);
        ctx.lineTo(s.x + s.dx, y0 + s.len);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3.2, 3.2);
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  };

  return { buildAlbedo, normal, roughness };
}

function createEyeIrisTexture(outerHex: string, innerHex: string, maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#181412';
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(cx, cy, size * 0.14, cx, cy, size * 0.45);
  grad.addColorStop(0, '#090706');
  grad.addColorStop(0.28, '#090706');
  grad.addColorStop(0.32, innerHex);
  grad.addColorStop(0.68, outerHex);
  grad.addColorStop(0.92, '#1A130F');
  grad.addColorStop(1, '#2B2420');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Subtle iris radial fibers
  const rng = seededRandom(773);
  for (let i = 0; i < 90; i++) {
    const ang = (i / 90) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? innerHex : outerHex;
    ctx.globalAlpha = 0.25 + rng() * 0.25;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * size * 0.15, cy + Math.sin(ang) * size * 0.15);
    ctx.lineTo(cx + Math.cos(ang) * size * (0.31 + rng() * 0.08), cy + Math.sin(ang) * size * (0.31 + rng() * 0.08));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Deep black pupil center
  ctx.fillStyle = '#070606';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.15, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createLeatherNoseNormal(maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#8080FF';
  ctx.fillRect(0, 0, size, size);
  const rng = seededRandom(1212);
  for (let i = 0; i < 380; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1.5 + rng() * 3.0;
    const g = ctx.createRadialGradient(x, y, 0.3, x, y, r);
    g.addColorStop(0, '#9A9AFF');
    g.addColorStop(1, '#6868E0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createForestGroundTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, '#5B4A36');
  grad.addColorStop(0.5, '#59633F');
  grad.addColorStop(0.85, '#4A5B36');
  grad.addColorStop(1, '#3D4D2E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const rng = seededRandom(9001);
  for (let i = 0; i < 1800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1.5 + rng() * 7;
    const colors = ['#4E3D2B', '#68523A', '#56693B', '#6E7F45', '#827351', '#3E4B2B'];
    ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
    ctx.globalAlpha = 0.25 + rng() * 0.35;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tiny fallen pine needles & pebbles
  for (let i = 0; i < 650; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const a = rng() * Math.PI * 2;
    ctx.strokeStyle = i % 3 === 0 ? '#8C6C49' : '#6A5B40';
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createBarkTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4B3A2C';
  ctx.fillRect(0, 0, size, size);
  const rng = seededRandom(5512);
  for (let i = 0; i < 160; i++) {
    const x = rng() * size;
    const w = 3 + rng() * 8;
    ctx.fillStyle = i % 3 === 0 ? '#36281E' : i % 3 === 1 ? '#5F4936' : '#4C5A39';
    ctx.globalAlpha = 0.45 + rng() * 0.4;
    ctx.fillRect(x, 0, w, size);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createSalmonTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#2F5560');
  grad.addColorStop(0.28, '#558791');
  grad.addColorStop(0.55, '#B6C5C7');
  grad.addColorStop(0.76, '#D08B7B');
  grad.addColorStop(1, '#DCD9D2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  const rng = seededRandom(3301);
  ctx.fillStyle = '#1E3138';
  for (let i = 0; i < 120; i++) {
    ctx.globalAlpha = 0.35 + rng() * 0.4;
    ctx.beginPath();
    ctx.arc(rng() * 230, rng() * 56, 1.2 + rng() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createAppleTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#9E2B24');
  grad.addColorStop(0.45, '#BE3F30');
  grad.addColorStop(0.82, '#C8783C');
  grad.addColorStop(1, '#7D6D34');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const rng = seededRandom(4141);
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#E8C57B' : '#7E1E19';
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.arc(rng() * 256, rng() * 256, 1.2 + rng() * 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createHoneycombTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#B87B1E';
  ctx.fillRect(0, 0, 256, 256);
  const r = 14;
  const dx = r * 1.732;
  const dy = r * 1.5;
  for (let row = -1; row < 16; row++) {
    for (let col = -1; col < 14; col++) {
      const cx = col * dx + (row % 2 === 0 ? 0 : dx * 0.5);
      const cy = row * dy;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + Math.PI / 6;
        const px = cx + Math.cos(ang) * (r - 1.4);
        const py = cy + Math.sin(ang) * (r - 1.4);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = (row + col) % 3 === 0 ? '#E8AE2F' : '#D4921D';
      ctx.fill();
      ctx.strokeStyle = '#7E4E0B';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createFieldBallTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#6C4930';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#C9B18A';
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    const x = (i / 6) * 256;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(256, 64);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 120);
  grad.addColorStop(0, 'rgba(18, 16, 14, 0.56)');
  grad.addColorStop(0.55, 'rgba(18, 16, 14, 0.24)');
  grad.addColorStop(1, 'rgba(18, 16, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Lightweight zero-dependency procedural Web Audio bear foley synthesizer.
 */
function createBearAudioSynth() {
  let ctx: AudioContext | null = null;
  const ensureCtx = (): AudioContext | null => {
    try {
      if (!ctx) {
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return null;
        ctx = new AudioCtor();
      }
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  };

  const playToneBurst = (
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainPeak: number,
    wave: OscillatorType = 'sawtooth',
    filterFreq = 280
  ): void => {
    const ac = ensureCtx();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const filter = ac.createBiquadFilter();
    const gain = ac.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), t + duration);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(gainPeak, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  };

  const playNoise = (duration: number, gainPeak: number, filterFreq: number): void => {
    const ac = ensureCtx();
    if (!ac) return;
    const bufLen = Math.floor(ac.sampleRate * duration);
    const buffer = ac.createBuffer(1, bufLen, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.1;
    const gain = ac.createGain();
    const t = ac.currentTime;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(gainPeak, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(t);
  };

  return {
    grunt: () => {
      playToneBurst(95, 62, 0.28, 0.09, 'sawtooth', 260);
      playNoise(0.22, 0.03, 210);
    },
    snort: () => {
      playNoise(0.18, 0.09, 680);
      playToneBurst(125, 80, 0.16, 0.04, 'triangle', 220);
    },
    sniff: () => playNoise(0.11, 0.035, 920),
    chew: () => playNoise(0.08, 0.035, 1150),
    footstep: () => playToneBurst(68, 34, 0.12, 0.045, 'sine', 160),
    shake: () => playNoise(0.28, 0.045, 780),
    twigSnap: () => {
      playNoise(0.055, 0.12, 2200);
      playToneBurst(110, 72, 0.22, 0.06, 'sawtooth', 240);
    },
    dispose: () => {
      if (ctx) {
        void ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}

function smoothstep01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/**
 * Smooth Catmull-Rom interpolation across evenly/unevenly spaced profile stations
 * using parameter u in [0, 1], clamped gently so radii never dip negative.
 */
function sampleStationArray(values: number[], t: number, minVal = -Infinity): number {
  const n = values.length;
  if (n === 0) return 0;
  if (n === 1) return values[0];
  const f = THREE.MathUtils.clamp(t, 0, 1) * (n - 1);
  const idx = Math.min(n - 2, Math.floor(f));
  const lt = f - idx;
  const p0 = values[Math.max(0, idx - 1)];
  const p1 = values[idx];
  const p2 = values[idx + 1];
  const p3 = values[Math.min(n - 1, idx + 2)];
  const lt2 = lt * lt;
  const lt3 = lt2 * lt;
  const v =
    0.5 *
    (2 * p1 +
      (-p0 + p2) * lt +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * lt2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * lt3);
  return Math.max(minVal, v);
}

/**
 * Piecewise smooth interpolation across keyed station positions (monotonic x).
 */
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
  // Gentle tangent clamped Catmull-Rom to preserve silhouette without overshoot creases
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

/**
 * Welds vertex normals cleanly across cylindrical UV seam (j = 0 / j = radialSegs)
 * and sets uniform pole normals so continuous lofted tubes have zero seam lines.
 */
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

/**
 * Creates a smooth normal-inflated clone of a skinned BufferGeometry so toon
 * outlines follow curves and morph targets evenly with no offset artifacts.
 */
function createNormalInflatedOutlineGeo(
  src: THREE.BufferGeometry,
  offset = 0.011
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
    // Shift morph deltas identically along base normal so outline stays locked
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

/**
 * Builds ONE continuous, smoothly tapered variable-radius bear torso mesh
 * spanning rump -> pelvis -> deep barrel belly -> ribcage -> grizzly shoulder
 * hump -> thick tapered neck -> inside skull cranium.
 * Skinned smoothly across bones [0:Hips, 1:Spine, 2:Chest, 3:Neck, 4:Head].
 */
function createUnifiedTorsoGeo(): THREE.BufferGeometry {
  // Anatomical stations along bearRoot Z axis
  const zKeys = [-0.84, -0.78, -0.68, -0.46, -0.24, -0.04, 0.16, 0.31, 0.45, 0.58, 0.71, 0.82, 0.89];
  const cyVals = [0.81, 0.82, 0.82, 0.82, 0.84, 0.86, 0.90, 0.95, 0.98, 1.01, 1.03, 1.04, 1.04];
  const rxVals = [0.004, 0.185, 0.305, 0.365, 0.375, 0.392, 0.392, 0.378, 0.332, 0.268, 0.228, 0.188, 0.004];
  const ryTopVals = [0.004, 0.155, 0.265, 0.320, 0.315, 0.325, 0.362, 0.408, 0.332, 0.248, 0.208, 0.175, 0.004];
  const ryBotVals = [0.004, 0.145, 0.252, 0.315, 0.342, 0.388, 0.382, 0.356, 0.318, 0.255, 0.215, 0.168, 0.004];

  // Bone rest Z stations in bearRoot space
  const boneZ = [-0.44, -0.10, 0.28, 0.60, 0.85];
  const rings = 56;
  const radialSegs = 40;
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
    // Slightly cosine-concentrate rings near rounded rump/head caps for ultra-smooth curvature
    const tc = 0.5 - 0.5 * Math.cos(t * Math.PI);
    const z = THREE.MathUtils.lerp(zMin, zMax, tc);

    let cy = sampleKeyedProfile(zKeys, cyVals, z);
    let rx = sampleKeyedProfile(zKeys, rxVals, z, 0.004);
    let ryTop = sampleKeyedProfile(zKeys, ryTopVals, z, 0.004);
    let ryBot = sampleKeyedProfile(zKeys, ryBotVals, z, 0.004);

    // Guarantee clean rounded elliptical dome closing at poles
    if (i === 0 || i === rings) {
      rx = 0.003;
      ryTop = 0.003;
      ryBot = 0.003;
      cy = i === 0 ? cyVals[0] : cyVals[cyVals.length - 1];
    }

    // Smoothly distribute skin weights across Hips(0), Spine(1), Chest(2), Neck(3), Head(4)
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

    // Keep top grizzly shoulder hump proudly anchored to Chest bone
    const humpBand = Math.exp(-Math.pow((z - 0.30) / 0.14, 2));

    // Morph envelopes
    const breatheEnv = Math.exp(-Math.pow((z - 0.10) / 0.24, 2));
    const swallowEnv = Math.exp(-Math.pow((z - 0.68) / 0.11, 2));

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);

      // Subtle broad-shouldered organic cross-section rounding (softly fuller flanks)
      const fullSq = 1.0 + 0.045 * Math.cos(4 * theta);
      const rxUse = rx * fullSq;
      const ryBase = st >= 0 ? ryTop : ryBot;
      const ryUse = ryBase * (1.0 + 0.025 * Math.cos(2 * theta));

      const x = ct * rxUse;
      const y = cy + st * ryUse;

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = (z - zMin) / (zMax - zMin);

      // Blend slight extra chest stability on dorsal shoulder hump
      let w0 = rawW[0];
      let w1 = rawW[1];
      let w2 = rawW[2];
      let w3 = rawW[3];
      let w4 = rawW[4];
      if (st > 0.25 && humpBand > 0.05) {
        const boost = (st - 0.25) * 0.45 * humpBand;
        w2 += boost;
        w1 *= 1 - boost * 0.4;
        w3 *= 1 - boost * 0.6;
      }
      const wSum = w0 + w1 + w2 + w3 + w4;
      const nw = [w0 / wSum, w1 / wSum, w2 / wSum, w3 / wSum, w4 / wSum];

      // Pick top 4 weights (guaranteed normalized sum = 1)
      const pairs = [
        [0, nw[0]],
        [1, nw[1]],
        [2, nw[2]],
        [3, nw[3]],
        [4, nw[4]],
      ].sort((a, b) => b[1] - a[1]);
      const topSum = Math.max(1e-6, pairs[0][1] + pairs[1][1] + pairs[2][1] + pairs[3][1]);
      for (let k = 0; k < 4; k++) {
        skinIndices[idx * 4 + k] = pairs[k][0];
        skinWeights[idx * 4 + k] = pairs[k][1] / topSum;
      }

      // Morph 0: subtle ribcage breathing expansion
      const brLat = 0.022 * breatheEnv * (0.45 + 0.55 * Math.abs(ct));
      const brVert = 0.014 * breatheEnv * st;
      breathePos[idx * 3] = x + ct * brLat;
      breathePos[idx * 3 + 1] = y + brVert;
      breathePos[idx * 3 + 2] = z;

      // Morph 1: soft throat swallowing bulge on underside of neck
      const throatMask = Math.max(0, -st) * Math.max(0, -st);
      swallowPos[idx * 3] = x;
      swallowPos[idx * 3 + 1] = y - 0.042 * swallowEnv * throatMask;
      swallowPos[idx * 3 + 2] = z + 0.012 * swallowEnv * throatMask;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      // Verified outward CCW winding along +Z
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));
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

interface UnifiedLimbSpec {
  baseX: number;
  baseZ: number;
  side: 1 | -1;
  yKeys: number[];
  cxOffsets: number[];
  czOffsets: number[];
  rxVals: number[];
  rzVals: number[];
  // World Y positions of [topJoint, midJoint, endJoint]
  jointYs: [number, number, number];
  // Bone indices inside Skeleton: [torsoBone, topBone, midBone, endBone]
  boneIds: [number, number, number, number];
  blendTop: number;
  blendMid: number;
  blendEnd: number;
}

/**
 * Builds ONE continuous, smoothly tapered variable-radius leg mesh flowing
 * organically from inside the torso past the elbow/knee & wrist/ankle right
 * into the paw/foot — ZERO ball joints and ZERO segment creases.
 */
function createUnifiedLimbGeo(spec: UnifiedLimbSpec): THREE.BufferGeometry {
  const rings = 36;
  const radialSegs = 28;
  const stride = radialSegs + 1;
  const vCount = (rings + 1) * stride;

  const positions = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const skinIndices = new Uint16Array(vCount * 4);
  const skinWeights = new Float32Array(vCount * 4);

  const yMax = spec.yKeys[0];
  const yMin = spec.yKeys[spec.yKeys.length - 1];
  const [yTop, yMid, yEnd] = spec.jointYs;
  const [bTorso, bTop, bMid, bEnd] = spec.boneIds;

  // Descending keys array for sampleKeyedProfile (reverse to ascending internally)
  const ascKeys = [...spec.yKeys].reverse();
  const ascCx = [...spec.cxOffsets].reverse();
  const ascCz = [...spec.czOffsets].reverse();
  const ascRx = [...spec.rxVals].reverse();
  const ascRz = [...spec.rzVals].reverse();

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const tc = 0.5 - 0.5 * Math.cos(t * Math.PI);
    const y = THREE.MathUtils.lerp(yMax, yMin, tc);

    const cx = sampleKeyedProfile(ascKeys, ascCx, y);
    const cz = sampleKeyedProfile(ascKeys, ascCz, y);
    let rx = sampleKeyedProfile(ascKeys, ascRx, y, 0.004);
    let rz = sampleKeyedProfile(ascKeys, ascRz, y, 0.004);

    if (i === 0 || i === rings) {
      rx = 0.003;
      rz = 0.003;
    }

    // Smoothly blend weights from torso socket -> shoulder/hip -> elbow/knee -> paw/foot
    const w = [0, 0, 0, 0];
    if (y >= yTop) {
      // Top region blends gently into the torso so upper leg flows smoothly out of body!
      const s = smoothstep01((y - yTop) / Math.max(0.05, spec.blendTop));
      const torsoMix = 0.12 + 0.80 * s;
      w[0] = torsoMix;
      w[1] = 1 - torsoMix;
    } else if (y >= yMid + spec.blendMid) {
      // Blend residual upper-socket into torso near joint top
      const s = smoothstep01((y - (yTop - 0.12)) / 0.12);
      w[0] = 0.12 * s;
      w[1] = 1 - w[0];
    } else if (y >= yMid - spec.blendMid) {
      const s = smoothstep01((y - (yMid - spec.blendMid)) / (2 * spec.blendMid));
      w[1] = s;
      w[2] = 1 - s;
    } else if (y >= yEnd + spec.blendEnd) {
      w[2] = 1;
    } else if (y >= yEnd - spec.blendEnd) {
      const s = smoothstep01((y - (yEnd - spec.blendEnd)) / (2 * spec.blendEnd));
      w[2] = s;
      w[3] = 1 - s;
    } else {
      w[3] = 1;
    }

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const x = spec.baseX + cx + Math.cos(theta) * rx;
      const z = spec.baseZ + cz + Math.sin(theta) * rz;

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = (yMax - y) / Math.max(1e-4, yMax - yMin);

      skinIndices[idx * 4] = bTorso;
      skinIndices[idx * 4 + 1] = bTop;
      skinIndices[idx * 4 + 2] = bMid;
      skinIndices[idx * 4 + 3] = bEnd;

      skinWeights[idx * 4] = w[0];
      skinWeights[idx * 4 + 1] = w[1];
      skinWeights[idx * 4 + 2] = w[2];
      skinWeights[idx * 4 + 3] = w[3];
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      // Verified outward CCW winding along -Y
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));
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

// Keep unused reference silenced without changing API surface
void sampleStationArray;

/**
 * Sculpted curved bear digging claw geometry.
 */
function createBearClawGeo(length = 0.095, baseRadius = 0.014): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.005, 0),
    new THREE.Vector3(0, -0.002, length * 0.45),
    new THREE.Vector3(0, -length * 0.32, length * 0.85),
    new THREE.Vector3(0, -length * 0.62, length),
  ]);
  const geo = new THREE.TubeGeometry(curve, 10, baseRadius, 8, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(z / length, 0, 1);
    const taper = Math.max(0.12, 1 - t * 0.9);
    const center = curve.getPoint(t);
    pos.setX(i, center.x + (pos.getX(i) - center.x) * taper * 0.62);
    pos.setY(i, center.y + (pos.getY(i) - center.y) * taper);
  }
  geo.computeVertexNormals();
  return geo;
}

const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const _tmpC = new THREE.Vector3();
const _tmpD = new THREE.Vector3();
const _fwdVec = new THREE.Vector3(0, 0, 1);
const _downVec = new THREE.Vector3(0, -1, 0);
const _upVec = new THREE.Vector3(0, 1, 0);
const _quatA = new THREE.Quaternion();
const _quatB = new THREE.Quaternion();
const _dummy = new THREE.Object3D();

export function createFlatCastBear(
  initialConfig: BearConfig,
  maxAnisotropy = 4
): BearController {
  const root = new THREE.Group();
  root.name = 'flatcast_bear_scene';

  const bearRoot = new THREE.Group();
  bearRoot.name = 'bear_character';
  root.add(bearRoot);

  const geosToDispose: THREE.BufferGeometry[] = [];
  const matsToDispose: THREE.Material[] = [];
  const texsToDispose: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geosToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    matsToDispose.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texsToDispose.push(t);
    return t;
  };

  const gradientMap = trackTex(createTwoToneGradientMap());
  const furGen = createProceduralFurMaps(maxAnisotropy);
  trackTex(furGen.normal);
  trackTex(furGen.roughness);

  const noseNormal = trackTex(createLeatherNoseNormal(maxAnisotropy));
  const audio = createBearAudioSynth();

  // Cache per-species albedo textures cleanly
  const albedoCache = new Map<BearFurId, THREE.CanvasTexture>();
  const irisCache = new Map<BearFurId, THREE.CanvasTexture>();

  const getFurTex = (fur: BearFurId): THREE.CanvasTexture => {
    if (!albedoCache.has(fur)) {
      albedoCache.set(fur, trackTex(furGen.buildAlbedo(SPECIES_PALETTES[fur])));
    }
    return albedoCache.get(fur)!;
  };
  const getIrisTex = (fur: BearFurId): THREE.CanvasTexture => {
    if (!irisCache.has(fur)) {
      const p = SPECIES_PALETTES[fur];
      irisCache.set(fur, trackTex(createEyeIrisTexture(p.irisOuter, p.irisInner, maxAnisotropy)));
    }
    return irisCache.get(fur)!;
  };

  const outlineMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#1B1612'),
      side: THREE.BackSide,
    })
  );

  let currentConfig: BearConfig = {
    ...initialConfig,
    joints: { ...initialConfig.joints },
  };
  let exportPBR = false;

  const initPal = SPECIES_PALETTES[initialConfig.fur];

  // Smooth, soft matte realistic bear fur PBR materials (roughness: 0.9, zero harsh seam shadows)
  const bodyFurMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: getFurTex(initialConfig.fur),
      normalMap: furGen.normal,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughness: 0.9,
      metalness: 0.0,
      sheen: 0.22,
      sheenRoughness: 0.92,
      sheenColor: new THREE.Color(initPal.sheen),
    })
  );
  const legFurMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#F5F2EE',
      map: getFurTex(initialConfig.fur),
      normalMap: furGen.normal,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughness: 0.9,
      metalness: 0.0,
      sheen: 0.22,
      sheenRoughness: 0.92,
      sheenColor: new THREE.Color(initPal.sheen),
    })
  );
  const muzzleFurMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: initPal.muzzle,
      map: getFurTex(initialConfig.fur),
      normalMap: furGen.normal,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughness: 0.9,
      metalness: 0.0,
      sheen: 0.18,
      sheenRoughness: 0.92,
      sheenColor: new THREE.Color(initPal.sheen),
    })
  );
  const bodyFurToon = trackMat(
    new THREE.MeshToonMaterial({ color: '#FFFFFF', map: null, gradientMap })
  );
  const torsoFurToon = trackMat(
    new THREE.MeshToonMaterial({ color: '#FFFFFF', map: null, gradientMap })
  );
  const legFurToon = trackMat(
    new THREE.MeshToonMaterial({ color: '#FFFFFF', map: null, gradientMap })
  );
  const pawFurToon = trackMat(
    new THREE.MeshToonMaterial({ color: initPal.legs, gradientMap })
  );
  const muzzleFurToon = trackMat(
    new THREE.MeshToonMaterial({ color: initPal.muzzle, gradientMap })
  );

  // Vector coat texture caches (instant switching across all 6 bear species!)
  const vectorTorsoCache = new Map<BearFurId, THREE.CanvasTexture>();
  const vectorLimbCache = new Map<BearFurId, THREE.CanvasTexture>();
  const getVectorTorsoTex = (fur: BearFurId): THREE.CanvasTexture => {
    if (!vectorTorsoCache.has(fur)) {
      vectorTorsoCache.set(fur, trackTex(createVectorTorsoTexture(SPECIES_PALETTES[fur], fur, maxAnisotropy)));
    }
    return vectorTorsoCache.get(fur)!;
  };
  const getVectorLimbTex = (fur: BearFurId): THREE.CanvasTexture => {
    if (!vectorLimbCache.has(fur)) {
      vectorLimbCache.set(fur, trackTex(createVectorLimbTexture(SPECIES_PALETTES[fur], maxAnisotropy)));
    }
    return vectorLimbCache.get(fur)!;
  };
  bodyFurToon.color.set(initPal.body);
  torsoFurToon.map = getVectorTorsoTex(initialConfig.fur);
  legFurToon.map = getVectorLimbTex(initialConfig.fur);

  const noseMatPbr = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: initPal.nose,
      normalMap: noseNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.28,
      metalness: 0.0,
      clearcoat: 0.62,
      clearcoatRoughness: 0.22,
    })
  );
  const noseMatToon = trackMat(
    new THREE.MeshToonMaterial({ color: initPal.nose, gradientMap })
  );
  const lipMatPbr = trackMat(
    new THREE.MeshStandardMaterial({
      color: initPal.lip,
      roughness: 0.56,
      metalness: 0.0,
    })
  );
  const lipMatToon = trackMat(
    new THREE.MeshToonMaterial({ color: initPal.lip, gradientMap })
  );
  const padMatPbr = trackMat(
    new THREE.MeshStandardMaterial({
      color: initPal.pad,
      normalMap: noseNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.72,
      metalness: 0.0,
    })
  );
  const padMatToon = trackMat(
    new THREE.MeshToonMaterial({ color: initPal.pad, gradientMap })
  );
  const clawMatPbr = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: initPal.clawTip,
      roughness: 0.38,
      metalness: 0.02,
      clearcoat: 0.25,
    })
  );
  const clawMatToon = trackMat(
    new THREE.MeshToonMaterial({ color: initPal.clawTip, gradientMap })
  );
  const clawBaseMat = trackMat(
    new THREE.MeshToonMaterial({ color: initPal.clawBase, gradientMap })
  );
  const toothMatPbr = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#E9DFCB',
      roughness: 0.26,
      metalness: 0.0,
    })
  );
  const toothMatToon = trackMat(
    new THREE.MeshToonMaterial({ color: '#F5EFE2', gradientMap })
  );
  const tongueMatPbr = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#B55B60',
      roughness: 0.32,
      metalness: 0.0,
      clearcoat: 0.55,
      clearcoatRoughness: 0.24,
    })
  );
  const tongueMatToon = trackMat(
    new THREE.MeshToonMaterial({ color: '#CF6F76', gradientMap })
  );
  const earInnerMatPbr = trackMat(
    new THREE.MeshStandardMaterial({
      color: initPal.earInner,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  const earInnerMatToon = trackMat(
    new THREE.MeshToonMaterial({ color: initPal.earInner, gradientMap })
  );

  // Active detail aliases (bound cleanly inside syncPaletteAndShading!)
  const noseMat = noseMatPbr;
  const lipMat = lipMatPbr;
  const padMat = padMatPbr;
  const clawMat = clawMatPbr;
  const toothMat = toothMatPbr;
  const tongueMat = tongueMatPbr;
  const earInnerMat = earInnerMatPbr;

  const irisMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: getIrisTex(initialConfig.fur),
    })
  );
  const corneaMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.24,
      roughness: 0.04,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false,
    })
  );
  const catchlightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#FFFFFF' })
  );
  const noseHighlightMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.38,
    })
  );

  const furMeshBindings: Array<{
    mesh: THREE.Mesh;
    pbr: THREE.Material;
    toon: THREE.Material;
  }> = [];
  const outlineMeshes: THREE.Mesh[] = [];
  const pickableMeshes: THREE.Object3D[] = [];
  const vectorOnlyDetails: THREE.Object3D[] = [];

  const registerDetailMesh = (
    mesh: THREE.Mesh,
    pbr: THREE.Material,
    toon: THREE.Material
  ): THREE.Mesh => {
    mesh.material = currentConfig.shadingMode === 'toon' ? toon : pbr;
    furMeshBindings.push({ mesh, pbr, toon });
    return mesh;
  };

  const registerFurMesh = (
    geo: THREE.BufferGeometry,
    kind: 'body' | 'leg' | 'muzzle' | 'paw',
    pickName?: string,
    outlineScale = 1.018
  ): THREE.Mesh => {
    const pbr = kind === 'body' ? bodyFurMat : kind === 'muzzle' ? muzzleFurMat : legFurMat;
    const toon =
      kind === 'body'
        ? bodyFurToon
        : kind === 'muzzle'
        ? muzzleFurToon
        : kind === 'paw'
        ? pawFurToon
        : legFurToon;
    const mesh = new THREE.Mesh(trackGeo(geo), currentConfig.shadingMode === 'toon' ? toon : pbr);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    furMeshBindings.push({ mesh, pbr, toon });

    const out = new THREE.Mesh(geo, outlineMat);
    out.scale.setScalar(outlineScale);
    out.visible = currentConfig.showOutline;
    mesh.add(out);
    outlineMeshes.push(out);

    if (pickName) {
      mesh.userData.bearPart = pickName;
      pickableMeshes.push(mesh);
    }
    return mesh;
  };

  const registerSkinnedFurMesh = (
    geo: THREE.BufferGeometry,
    kind: 'torso' | 'leg',
    skeleton: THREE.Skeleton,
    pickName?: string,
    outlineOffset = 0.011
  ): THREE.SkinnedMesh => {
    const pbr = kind === 'torso' ? bodyFurMat : legFurMat;
    const toon = kind === 'torso' ? torsoFurToon : legFurToon;
    const tracked = trackGeo(geo);
    const mesh = new THREE.SkinnedMesh(tracked, currentConfig.shadingMode === 'toon' ? toon : pbr);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.bind(skeleton);
    furMeshBindings.push({ mesh, pbr, toon });

    const outGeo = trackGeo(createNormalInflatedOutlineGeo(tracked, outlineOffset));
    const out = new THREE.SkinnedMesh(outGeo, outlineMat);
    out.frustumCulled = false;
    out.bind(skeleton);
    out.visible = currentConfig.showOutline;
    if (mesh.morphTargetInfluences && out.morphTargetInfluences) {
      out.morphTargetInfluences = mesh.morphTargetInfluences;
    }
    bearRoot.add(out);
    outlineMeshes.push(out);

    if (pickName) {
      mesh.userData.bearPart = pickName;
      pickableMeshes.push(mesh);
    }
    return mesh;
  };

  // Soft contact shadow grounded under bear center of mass
  const csTex = trackTex(createContactShadowTexture());
  const csMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: csTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.42,
    })
  );
  const csGeo = trackGeo(new THREE.PlaneGeometry(1.75, 2.35));
  csGeo.rotateX(-Math.PI / 2);
  const bearShadow = new THREE.Mesh(csGeo, csMat);
  bearShadow.position.y = 0.008;
  root.add(bearShadow);

  // =========================================================================
  // SEAMLESS SKINNED QUADRUPED BEAR SKELETON (Ursus arctos)
  // Exact original pivot hierarchy converted to THREE.Bone for a SINGLE
  // continuous torso mesh + 4 continuous seamless legs (zero ball joints!).
  // Shoulder hump ~1.36 m | Nose-to-rump ~2.05 m | All 4 paws flush at Y = 0.00
  // =========================================================================
  const hips = new THREE.Bone();
  hips.name = 'Hips';
  hips.position.set(0, 0.80, -0.44);
  bearRoot.add(hips);

  // Short tucked bear stub tail
  const tailPivot = new THREE.Group();
  tailPivot.name = 'Tail';
  tailPivot.position.set(0, 0.06, -0.39);
  hips.add(tailPivot);
  const tailGeo = new THREE.SphereGeometry(0.072, 16, 12);
  tailGeo.scale(0.92, 0.85, 1.25);
  const tailMesh = registerFurMesh(tailGeo, 'body', 'body');
  tailMesh.position.set(0, -0.02, -0.03);
  tailPivot.add(tailMesh);

  // Mid-Spine bone pivot (exact bind world 0, 0.87, -0.10)
  const spine = new THREE.Bone();
  spine.name = 'Spine';
  spine.position.set(0, 0.07, 0.34);
  hips.add(spine);

  // Chest / Shoulder bone pivot (exact bind world 0, 0.97, 0.28)
  const chest = new THREE.Bone();
  chest.name = 'Chest';
  chest.position.set(0, 0.10, 0.38);
  spine.add(chest);

  // Thick Muscular Neck bone pivot (exact bind world 0, 1.02, 0.60)
  const neck = new THREE.Bone();
  neck.name = 'Neck';
  neck.position.set(0, 0.05, 0.32);
  chest.add(neck);

  // --- Realistic Bear Skull, Elongated Snout & Lifelike Face (preserved!) ---
  const head = new THREE.Bone();
  head.name = 'Head';
  head.position.set(0, 0.02, 0.25);
  neck.add(head);

  // Broad cranium with domed brow & heavy zygomatic cheeks (NOT a round ball!)
  const skullGeo = new THREE.SphereGeometry(0.205, 28, 22);
  skullGeo.scale(1.12, 0.94, 1.15);
  const skullMesh = registerFurMesh(skullGeo, 'body', 'head');
  skullMesh.position.set(0, 0.015, -0.01);
  head.add(skullMesh);

  // Left & Right heavy zygomatic cheek ruffs
  for (const side of [-1, 1] as const) {
    const cheekGeo = new THREE.SphereGeometry(0.132, 18, 14);
    cheekGeo.scale(0.95, 0.85, 1.12);
    const cheekMesh = registerFurMesh(cheekGeo, 'body', 'head');
    cheekMesh.position.set(side * 0.142, -0.04, 0.025);
    head.add(cheekMesh);
  }

  // Prominent sloped nasal bridge / dish-faced grizzly brow
  const bridgeGeo = new THREE.CylinderGeometry(0.072, 0.118, 0.28, 20);
  bridgeGeo.rotateX(Math.PI / 2 + 0.14);
  bridgeGeo.scale(1.15, 0.76, 1.0);
  const bridgeMesh = registerFurMesh(bridgeGeo, 'muzzle', 'head');
  bridgeMesh.position.set(0, -0.015, 0.22);
  head.add(bridgeMesh);

  // Broad upper muzzle fleshy pads (flehmen / upper lip sides)
  const upperMuzzleGeo = new THREE.SphereGeometry(0.095, 18, 14);
  upperMuzzleGeo.scale(1.18, 0.72, 1.38);
  const upperMuzzleMesh = registerFurMesh(upperMuzzleGeo, 'muzzle', 'head');
  upperMuzzleMesh.position.set(0, -0.048, 0.255);
  head.add(upperMuzzleMesh);

  // Dark upper lip rim
  const upperLipGeo = new THREE.TorusGeometry(0.072, 0.016, 8, 18, Math.PI);
  upperLipGeo.rotateX(Math.PI / 2 + 0.08);
  upperLipGeo.scale(1.18, 1.0, 1.25);
  const upperLip = registerDetailMesh(new THREE.Mesh(trackGeo(upperLipGeo), lipMat), lipMatPbr, lipMatToon);
  upperLip.position.set(0, -0.085, 0.255);
  head.add(upperLip);

  // Subtle vertical philtrum seam under nose for richer facial detail
  const philtrum = registerDetailMesh(
    new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.0055, 0.032, 4, 6)), lipMat),
    lipMatPbr,
    lipMatToon
  );
  philtrum.position.set(0, -0.068, 0.376);
  philtrum.rotation.x = 0.24;
  head.add(philtrum);

  // Upper teeth (canines + incisors tucked naturally beneath upper lip)
  const canineGeo = trackGeo(new THREE.ConeGeometry(0.011, 0.036, 8));
  canineGeo.rotateX(Math.PI);
  for (const side of [-1, 1] as const) {
    const uc = registerDetailMesh(new THREE.Mesh(canineGeo, toothMat), toothMatPbr, toothMatToon);
    uc.position.set(side * 0.046, -0.096, 0.305);
    head.add(uc);
  }
  const incisorGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.015, 0.01));
  for (let i = -2; i <= 2; i++) {
    const ti = registerDetailMesh(new THREE.Mesh(incisorGeo, toothMat), toothMatPbr, toothMatToon);
    ti.position.set(i * 0.014, -0.092, 0.326 - Math.abs(i) * 0.004);
    head.add(ti);
  }

  // Wet leathery textured Nose Pad (Rhinarium) with recessed nostrils + crisp vector highlight chip
  const noseGeo = new THREE.SphereGeometry(0.048, 18, 14);
  noseGeo.scale(1.32, 0.92, 0.88);
  const noseMesh = registerDetailMesh(new THREE.Mesh(trackGeo(noseGeo), noseMat), noseMatPbr, noseMatToon);
  noseMesh.position.set(0, -0.032, 0.382);
  noseMesh.castShadow = true;
  head.add(noseMesh);

  const noseShineGeo = trackGeo(new THREE.SphereGeometry(0.016, 10, 8));
  noseShineGeo.scale(1.55, 0.48, 0.35);
  const noseShine = new THREE.Mesh(noseShineGeo, noseHighlightMat);
  noseShine.position.set(-0.016, -0.006, 0.415);
  noseShine.rotation.set(-0.45, -0.25, 0.25);
  head.add(noseShine);
  vectorOnlyDetails.push(noseShine);

  const nostrilGeo = trackGeo(new THREE.SphereGeometry(0.014, 10, 8));
  const nostrilMat = trackMat(new THREE.MeshBasicMaterial({ color: '#090707' }));
  for (const side of [-1, 1] as const) {
    const nos = new THREE.Mesh(nostrilGeo, nostrilMat);
    nos.scale.set(0.82, 1.15, 0.65);
    nos.position.set(side * 0.025, -0.034, 0.415);
    nos.rotation.z = side * 0.38;
    head.add(nos);
  }

  // Articulated Lower Jaw with chin fur, lower lip, canines & movable tongue
  const jawPivot = new THREE.Group();
  jawPivot.name = 'Jaw';
  jawPivot.position.set(0, -0.095, 0.145);
  head.add(jawPivot);

  const jawGeo = new THREE.SphereGeometry(0.088, 18, 12);
  jawGeo.scale(1.08, 0.56, 1.72);
  const lowerJawMesh = registerFurMesh(jawGeo, 'muzzle', 'head');
  lowerJawMesh.position.set(0, -0.022, 0.095);
  jawPivot.add(lowerJawMesh);

  const lowerLip = registerDetailMesh(
    new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.062, 0.013, 8, 16, Math.PI)), lipMat),
    lipMatPbr,
    lipMatToon
  );
  lowerLip.rotation.x = Math.PI / 2;
  lowerLip.scale.set(1.1, 1.0, 1.45);
  lowerLip.position.set(0, 0.008, 0.115);
  jawPivot.add(lowerLip);

  const lowerCanineGeo = trackGeo(new THREE.ConeGeometry(0.009, 0.028, 8));
  for (const side of [-1, 1] as const) {
    const lc = registerDetailMesh(new THREE.Mesh(lowerCanineGeo, toothMat), toothMatPbr, toothMatToon);
    lc.position.set(side * 0.038, 0.018, 0.17);
    jawPivot.add(lc);
  }

  const tonguePivot = new THREE.Group();
  tonguePivot.position.set(0, 0.01, 0.09);
  jawPivot.add(tonguePivot);
  const tongueGeo = new THREE.SphereGeometry(0.044, 14, 10);
  tongueGeo.scale(0.95, 0.28, 1.75);
  const tongueMesh = registerDetailMesh(new THREE.Mesh(trackGeo(tongueGeo), tongueMat), tongueMatPbr, tongueMatToon);
  tongueMesh.position.set(0, 0.002, 0.055);
  tonguePivot.add(tongueMesh);

  // Lifelike Small Wide-Set Bear Eyes (amber iris + crisp vector catchlights + movable eyelids + brows)
  const eyeBalls: THREE.Group[] = [];
  const upperLids: THREE.Mesh[] = [];
  const lowerLids: THREE.Mesh[] = [];
  const browRidges: THREE.Mesh[] = [];

  const eyeSocketMat = trackMat(new THREE.MeshBasicMaterial({ color: '#130E0C' }));
  const socketGeo = trackGeo(new THREE.SphereGeometry(0.032, 14, 12));
  const irisSphereGeo = trackGeo(new THREE.SphereGeometry(0.025, 16, 14));
  const corneaGeo = trackGeo(new THREE.SphereGeometry(0.0275, 16, 14));
  const catchBigGeo = trackGeo(new THREE.SphereGeometry(0.0062, 8, 8));
  const catchSmallGeo = trackGeo(new THREE.SphereGeometry(0.0032, 6, 6));
  const lidGeo = trackGeo(new THREE.SphereGeometry(0.031, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56));
  const browGeo = trackGeo(new THREE.CapsuleGeometry(0.018, 0.062, 5, 10));

  for (const side of [-1, 1] as const) {
    const socket = new THREE.Mesh(socketGeo, eyeSocketMat);
    socket.scale.set(1.1, 0.9, 0.72);
    socket.position.set(side * 0.098, 0.048, 0.175);
    socket.rotation.y = side * 0.28;
    head.add(socket);

    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(side * 0.099, 0.048, 0.186);
    eyeGrp.rotation.y = side * 0.26;
    const irisMesh = new THREE.Mesh(irisSphereGeo, irisMat);
    // Rotate sphere UV pole so iris faces straight +Z
    irisMesh.rotation.y = -Math.PI / 2;
    eyeGrp.add(irisMesh);
    const cornea = new THREE.Mesh(corneaGeo, corneaMat);
    eyeGrp.add(cornea);

    // Crisp twin white catchlights for lively flat-vector charm
    const cl1 = new THREE.Mesh(catchBigGeo, catchlightMat);
    cl1.position.set(-0.0085, 0.0085, 0.0245);
    eyeGrp.add(cl1);
    const cl2 = new THREE.Mesh(catchSmallGeo, catchlightMat);
    cl2.position.set(0.008, -0.007, 0.0245);
    eyeGrp.add(cl2);

    head.add(eyeGrp);
    eyeBalls.push(eyeGrp);

    const uLid = new THREE.Mesh(lidGeo, currentConfig.shadingMode === 'toon' ? bodyFurToon : bodyFurMat);
    uLid.position.copy(eyeGrp.position);
    uLid.rotation.set(-0.9, side * 0.26, 0);
    head.add(uLid);
    upperLids.push(uLid);
    furMeshBindings.push({ mesh: uLid, pbr: bodyFurMat, toon: bodyFurToon });

    const lLid = new THREE.Mesh(lidGeo, currentConfig.shadingMode === 'toon' ? bodyFurToon : bodyFurMat);
    lLid.position.copy(eyeGrp.position);
    lLid.rotation.set(Math.PI + 1.0, side * 0.26, 0);
    head.add(lLid);
    lowerLids.push(lLid);
    furMeshBindings.push({ mesh: lLid, pbr: bodyFurMat, toon: bodyFurToon });

    const brow = new THREE.Mesh(browGeo, currentConfig.shadingMode === 'toon' ? bodyFurToon : bodyFurMat);
    brow.rotation.set(0, side * 0.28, Math.PI / 2 + side * -0.14);
    brow.position.set(side * 0.098, 0.095, 0.175);
    head.add(brow);
    browRidges.push(brow);
    furMeshBindings.push({ mesh: brow, pbr: bodyFurMat, toon: bodyFurToon });
  }

  // Subtle fine muzzle whiskers (vibrissae)
  const whiskerMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#C8BDAB', transparent: true, opacity: 0.65 })
  );
  const whiskerGeo = trackGeo(new THREE.CylinderGeometry(0.0012, 0.0005, 0.11, 4));
  whiskerGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1] as const) {
    for (let w = 0; w < 4; w++) {
      const wh = new THREE.Mesh(whiskerGeo, whiskerMat);
      wh.position.set(side * 0.105, -0.055 - w * 0.009, 0.305 - w * 0.012);
      wh.rotation.y = side * (-0.35 - w * 0.08);
      wh.rotation.z = side * (-0.12 - w * 0.06);
      head.add(wh);
    }
  }

  // Realistic SMALL Rounded Bear Ears set wide & back on the skull
  const earPivots: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const ep = new THREE.Group();
    ep.name = side === 1 ? 'LeftEar' : 'RightEar';
    ep.position.set(side * 0.155, 0.158, -0.045);
    ep.rotation.set(-0.18, side * 0.32, side * -0.35);

    const earOuterGeo = new THREE.SphereGeometry(0.058, 16, 12);
    earOuterGeo.scale(0.96, 1.02, 0.56);
    const earOuter = registerFurMesh(earOuterGeo, 'body', 'head');
    ep.add(earOuter);

    const earCupGeo = new THREE.SphereGeometry(0.036, 12, 10);
    earCupGeo.scale(0.92, 0.92, 0.32);
    const earCup = registerDetailMesh(
      new THREE.Mesh(trackGeo(earCupGeo), earInnerMat),
      earInnerMatPbr,
      earInnerMatToon
    );
    earCup.position.set(0, -0.004, 0.025);
    ep.add(earCup);

    head.add(ep);
    earPivots.push(ep);
  }

  // --- Shared Claw & Knuckle Geometry for Detailed Plantigrade Paws ---
  const clawGeo = trackGeo(createBearClawGeo(0.088, 0.0125));
  const hindClawGeo = trackGeo(createBearClawGeo(0.058, 0.0105));
  const toePadGeo = trackGeo(new THREE.SphereGeometry(0.024, 10, 8));
  const knuckleGeo = trackGeo(new THREE.SphereGeometry(0.028, 12, 10));
  const clawCollarGeo = trackGeo(new THREE.SphereGeometry(0.018, 8, 8));

  // --- Foreleg Bones (Left +1, Right -1): Zero Ball Joints, Flush at Y = 0 ---
  const buildForeleg = (side: 1 | -1) => {
    const prefix = side === 1 ? 'Left' : 'Right';
    const shoulder = new THREE.Bone();
    shoulder.name = `${prefix}Shoulder`;
    // World Y = 0.80 (hips) + 0.07 (spine) + 0.10 (chest) - 0.07 = 0.90
    shoulder.position.set(side * 0.245, -0.07, 0.10);
    chest.add(shoulder);

    const upperLen = 0.40;
    const elbow = new THREE.Bone();
    elbow.name = `${prefix}Elbow`;
    elbow.position.set(0, -upperLen, 0);
    shoulder.add(elbow);

    const foreLen = 0.40;
    const paw = new THREE.Bone();
    paw.name = `${prefix}Paw`;
    paw.position.set(0, -foreLen, 0);
    elbow.add(paw);

    // Broad plantigrade front paw resting flush on Y = 0 (0.90 - 0.40 - 0.40 - 0.10 = 0.00)
    const pawGeo = new THREE.SphereGeometry(0.114, 24, 16);
    pawGeo.scale(1.06, 0.46, 1.38);
    const pawMesh = registerFurMesh(pawGeo, 'paw', side === 1 ? 'leftPaw' : 'rightPaw');
    pawMesh.position.set(0, -0.048, 0.055);
    paw.add(pawMesh);

    // Metacarpal sole pad
    const palmPad = registerDetailMesh(
      new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.072, 12, 10)), padMat),
      padMatPbr,
      padMatToon
    );
    palmPad.scale.set(1.18, 0.24, 1.05);
    palmPad.position.set(0, -0.092, 0.05);
    paw.add(palmPad);

    // 5 sculpted rounded toe knuckles, sole pads, collars & long curved digging claws
    for (let t = 0; t < 5; t++) {
      const tx = (t - 2) * 0.042;
      const tz = 0.168 - Math.abs(t - 2) * 0.016;

      const knuckle = registerFurMesh(knuckleGeo.clone(), 'paw', side === 1 ? 'leftPaw' : 'rightPaw', 1.03);
      knuckle.scale.set(0.88, 0.85, 1.25);
      knuckle.position.set(tx, -0.068, tz - 0.025);
      paw.add(knuckle);

      const collar = new THREE.Mesh(clawCollarGeo, clawBaseMat);
      collar.scale.set(0.95, 0.82, 1.1);
      collar.position.set(tx, -0.062, tz - 0.004);
      paw.add(collar);

      const pad = registerDetailMesh(new THREE.Mesh(toePadGeo, padMat), padMatPbr, padMatToon);
      pad.scale.set(0.85, 0.48, 1.0);
      pad.position.set(tx, -0.088, tz - 0.015);
      paw.add(pad);

      const claw = registerDetailMesh(new THREE.Mesh(clawGeo, clawMat), clawMatPbr, clawMatToon);
      claw.position.set(tx, -0.06, tz);
      claw.rotation.y = (t - 2) * -0.08;
      claw.castShadow = true;
      paw.add(claw);
    }

    const holdAnchor = new THREE.Object3D();
    holdAnchor.position.set(side * -0.04, -0.02, 0.17);
    paw.add(holdAnchor);

    return { shoulder, elbow, paw, holdAnchor };
  };

  const leftArm = buildForeleg(1);
  const rightArm = buildForeleg(-1);

  // --- Hind Leg Bones (Left +1, Right -1): Zero Ball Joints, Flush at Y = 0 ---
  const buildHindLeg = (side: 1 | -1) => {
    const prefix = side === 1 ? 'Left' : 'Right';
    const hip = new THREE.Bone();
    hip.name = `${prefix}UpperLeg`;
    // World Y = 0.80 (hips) - 0.04 = 0.76
    hip.position.set(side * 0.215, -0.04, -0.02);
    hips.add(hip);

    const upperLen = 0.35;
    const knee = new THREE.Bone();
    knee.name = `${prefix}LowerLeg`;
    knee.position.set(0, -upperLen, 0);
    hip.add(knee);

    const lowerLen = 0.32;
    const foot = new THREE.Bone();
    foot.name = `${prefix}Foot`;
    foot.position.set(0, -lowerLen, 0);
    knee.add(foot);

    // Long flat plantigrade hind foot resting flush on Y = 0 (0.76 - 0.35 - 0.32 - 0.09 = 0.00)
    const footGeo = new THREE.SphereGeometry(0.108, 24, 16);
    footGeo.scale(1.02, 0.42, 1.66);
    const footMesh = registerFurMesh(footGeo, 'paw', side === 1 ? 'leftLeg' : 'rightLeg');
    footMesh.position.set(0, -0.044, 0.08);
    foot.add(footMesh);

    const solePad = registerDetailMesh(
      new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 12, 10)), padMat),
      padMatPbr,
      padMatToon
    );
    solePad.scale.set(1.12, 0.22, 1.48);
    solePad.position.set(0, -0.082, 0.075);
    foot.add(solePad);

    for (let t = 0; t < 5; t++) {
      const tx = (t - 2) * 0.036;
      const tz = 0.228 - Math.abs(t - 2) * 0.015;

      const knuckle = registerFurMesh(knuckleGeo.clone(), 'paw', side === 1 ? 'leftLeg' : 'rightLeg', 1.03);
      knuckle.scale.set(0.78, 0.78, 1.15);
      knuckle.position.set(tx, -0.062, tz - 0.022);
      foot.add(knuckle);

      const collar = new THREE.Mesh(clawCollarGeo, clawBaseMat);
      collar.scale.set(0.82, 0.72, 0.95);
      collar.position.set(tx, -0.056, tz - 0.004);
      foot.add(collar);

      const claw = registerDetailMesh(new THREE.Mesh(hindClawGeo, clawMat), clawMatPbr, clawMatToon);
      claw.position.set(tx, -0.056, tz);
      claw.rotation.y = (t - 2) * -0.07;
      foot.add(claw);
    }

    return { hip, knee, foot };
  };

  const leftLeg = buildHindLeg(1);
  const rightLeg = buildHindLeg(-1);

  // =========================================================================
  // BIND SINGLE CONTINUOUS TORSO + 4 SEAMLESS LEGS TO SKELETON
  // =========================================================================
  const skeletonBones: THREE.Bone[] = [
    hips,             // 0
    spine,            // 1
    chest,            // 2
    neck,             // 3
    head,             // 4
    leftArm.shoulder, // 5
    leftArm.elbow,    // 6
    leftArm.paw,      // 7
    rightArm.shoulder,// 8
    rightArm.elbow,   // 9
    rightArm.paw,     // 10
    leftLeg.hip,      // 11
    leftLeg.knee,     // 12
    leftLeg.foot,     // 13
    rightLeg.hip,     // 14
    rightLeg.knee,    // 15
    rightLeg.foot,    // 16
  ];
  bearRoot.updateMatrixWorld(true);
  const bearSkeleton = new THREE.Skeleton(skeletonBones);

  const torsoMesh = registerSkinnedFurMesh(
    createUnifiedTorsoGeo(),
    'torso',
    bearSkeleton,
    'body'
  );
  torsoMesh.name = 'UnifiedBearTorso';
  bearRoot.add(torsoMesh);

  const buildSeamlessForelegMesh = (side: 1 | -1) => {
    const geo = createUnifiedLimbGeo({
      baseX: side * 0.245,
      baseZ: 0.38,
      side,
      yKeys: [1.14, 1.04, 0.89, 0.70, 0.50, 0.30, 0.12, 0.055, 0.02],
      cxOffsets: [-side * 0.085, -side * 0.052, -side * 0.015, 0, 0, 0, 0, 0, 0],
      czOffsets: [-0.02, -0.012, -0.004, 0, 0, 0, 0.008, 0.032, 0.038],
      rxVals: [0.004, 0.155, 0.148, 0.136, 0.118, 0.106, 0.098, 0.108, 0.004],
      rzVals: [0.004, 0.185, 0.168, 0.150, 0.128, 0.112, 0.104, 0.122, 0.004],
      jointYs: [0.90, 0.50, 0.10],
      boneIds: side === 1 ? [2, 5, 6, 7] : [2, 8, 9, 10],
      blendTop: 0.22,
      blendMid: 0.14,
      blendEnd: 0.09,
    });
    const m = registerSkinnedFurMesh(
      geo,
      'leg',
      bearSkeleton,
      side === 1 ? 'leftArm' : 'rightArm'
    );
    m.name = side === 1 ? 'SeamlessLeftForeleg' : 'SeamlessRightForeleg';
    bearRoot.add(m);
    return m;
  };

  const buildSeamlessHindlegMesh = (side: 1 | -1) => {
    const geo = createUnifiedLimbGeo({
      baseX: side * 0.215,
      baseZ: -0.46,
      side,
      yKeys: [1.00, 0.90, 0.75, 0.58, 0.41, 0.24, 0.10, 0.048, 0.018],
      cxOffsets: [-side * 0.088, -side * 0.052, -side * 0.015, 0, 0, 0, 0, 0, 0],
      czOffsets: [0.02, 0.01, 0, 0, 0, 0, 0.010, 0.042, 0.048],
      rxVals: [0.004, 0.175, 0.162, 0.142, 0.118, 0.104, 0.096, 0.105, 0.004],
      rzVals: [0.004, 0.215, 0.195, 0.162, 0.130, 0.110, 0.102, 0.132, 0.004],
      jointYs: [0.76, 0.41, 0.09],
      boneIds: side === 1 ? [0, 11, 12, 13] : [0, 14, 15, 16],
      blendTop: 0.22,
      blendMid: 0.13,
      blendEnd: 0.08,
    });
    const m = registerSkinnedFurMesh(
      geo,
      'leg',
      bearSkeleton,
      side === 1 ? 'leftLeg' : 'rightLeg'
    );
    m.name = side === 1 ? 'SeamlessLeftHindleg' : 'SeamlessRightHindleg';
    bearRoot.add(m);
    return m;
  };

  buildSeamlessForelegMesh(1);
  buildSeamlessForelegMesh(-1);
  buildSeamlessHindlegMesh(1);
  buildSeamlessHindlegMesh(-1);

  const bones: Record<string, THREE.Object3D> = {
    Hips: hips,
    Spine: spine,
    Chest: chest,
    Neck: neck,
    Head: head,
    Jaw: jawPivot,
    Tail: tailPivot,
    LeftShoulder: leftArm.shoulder,
    LeftElbow: leftArm.elbow,
    LeftPaw: leftArm.paw,
    RightShoulder: rightArm.shoulder,
    RightElbow: rightArm.elbow,
    RightPaw: rightArm.paw,
    LeftUpperLeg: leftLeg.hip,
    LeftLowerLeg: leftLeg.knee,
    LeftFoot: leftLeg.foot,
    RightUpperLeg: rightLeg.hip,
    RightLowerLeg: rightLeg.knee,
    RightFoot: rightLeg.foot,
  };

  // =========================================================================
  // 3D FLAT VECTOR FOREST CLEARING (Stepped Meadow, Rocks, Log, Flowers, Climbables)
  // =========================================================================
  const meadowGroup = new THREE.Group();
  meadowGroup.name = 'bear_meadow_patch';

  const makeVecMat = (color: string, opts: { doubleSide?: boolean; polyOffset?: boolean } = {}) =>
    trackMat(
      new THREE.MeshToonMaterial({
        color,
        gradientMap,
        side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
        polygonOffset: Boolean(opts.polyOffset),
        polygonOffsetFactor: opts.polyOffset ? -1 : 0,
        polygonOffsetUnits: opts.polyOffset ? -1 : 0,
      })
    );

  // Outer lush flat-vector meadow disc + layered inner rim + warm dirt clearing
  const meadowOuterMat = makeVecMat('#5C8748');
  const meadowMidMat = makeVecMat('#74A157', { polyOffset: true });
  const dirtMat = makeVecMat('#C8A77B', { polyOffset: true });
  const dirtEdgeMat = makeVecMat('#B28F62', { polyOffset: true });

  const groundRim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(4.0, 4.3, 0.16, 48)),
    meadowOuterMat
  );
  groundRim.position.y = -0.08;
  groundRim.receiveShadow = true;
  meadowGroup.add(groundRim);

  const groundMid = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(3.35, 3.45, 0.02, 48)),
    meadowMidMat
  );
  groundMid.position.y = -0.004;
  groundMid.receiveShadow = true;
  meadowGroup.add(groundMid);

  const dirtOuter = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.75, 1.82, 0.014, 36)),
    dirtEdgeMat
  );
  dirtOuter.position.set(0, 0.001, 0.12);
  dirtOuter.receiveShadow = true;
  meadowGroup.add(dirtOuter);

  const dirtCore = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.42, 1.48, 0.012, 32)),
    dirtMat
  );
  dirtCore.position.set(0, 0.004, 0.15);
  dirtCore.receiveShadow = true;
  meadowGroup.add(dirtCore);

  // Stepping stones & scattered pebbles for grounded storytelling scale
  const pebbleMat = makeVecMat('#97A4AD', { polyOffset: true });
  const stoneSpots: Array<[number, number, number, number]> = [
    [-1.18, 1.55, 0.16, 0.2],
    [-0.92, 1.82, 0.11, 0.7],
    [1.32, 1.48, 0.14, 1.1],
    [1.58, 0.25, 0.12, 0.4],
    [-1.65, -0.35, 0.15, 0.9],
    [0.52, 1.78, 0.1, 2.0],
    [-0.22, -1.35, 0.13, 0.3],
    [0.85, -1.25, 0.11, 1.6],
  ];
  for (const [sx, sz, sr, rot] of stoneSpots) {
    const stone = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(sr * 0.85, sr, 0.04, 7)),
      pebbleMat
    );
    stone.position.set(sx, 0.018, sz);
    stone.rotation.y = rot;
    stone.receiveShadow = true;
    meadowGroup.add(stone);
  }

  // Stylized flat-vector granite boulders with crisp moss blanket caps
  const rockMat = makeVecMat('#7D8C96');
  const rockDarkMat = makeVecMat('#65747E');
  const mossMat = makeVecMat('#669850');
  const rockSpecs: Array<{ pos: [number, number, number]; scale: [number, number, number]; rotY: number }> = [
    { pos: [-2.45, 0.18, -1.6], scale: [0.68, 0.42, 0.56], rotY: 0.4 },
    { pos: [2.35, 0.14, -1.85], scale: [0.54, 0.32, 0.48], rotY: 1.2 },
    { pos: [-2.75, 0.1, 0.9], scale: [0.38, 0.24, 0.34], rotY: 2.1 },
    { pos: [2.65, 0.09, 1.1], scale: [0.32, 0.2, 0.3], rotY: 0.8 },
  ];
  for (const rs of rockSpecs) {
    const rGeo = trackGeo(new THREE.DodecahedronGeometry(1, 1));
    const rMesh = new THREE.Mesh(rGeo, rockMat);
    rMesh.position.set(...rs.pos);
    rMesh.scale.set(...rs.scale);
    rMesh.rotation.y = rs.rotY;
    rMesh.castShadow = true;
    rMesh.receiveShadow = true;
    meadowGroup.add(rMesh);

    const mGeo = trackGeo(new THREE.SphereGeometry(0.76, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.46));
    const mMesh = new THREE.Mesh(mGeo, mossMat);
    mMesh.position.set(rs.pos[0], rs.pos[1] + rs.scale[1] * 0.46, rs.pos[2]);
    mMesh.scale.set(rs.scale[0] * 1.04, rs.scale[1] * 0.62, rs.scale[2] * 1.04);
    meadowGroup.add(mMesh);
  }

  // Stylized flat-vector fallen cedar log with heartwood end-grain & tiny forest toadstools
  const barkMat = makeVecMat('#78523B');
  const barkLightMat = makeVecMat('#91664A');
  const heartwoodMat = makeVecMat('#DEC299');
  const logGroup = new THREE.Group();
  logGroup.position.set(1.9, 0.16, 1.55);
  logGroup.rotation.set(0, -0.55, 0);

  const logBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 1.55, 14)),
    barkMat
  );
  logBody.rotation.z = Math.PI / 2;
  logBody.castShadow = true;
  logBody.receiveShadow = true;
  logGroup.add(logBody);

  for (const side of [-1, 1] as const) {
    const capR = side === -1 ? 0.14 : 0.17;
    const cap = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(capR, 14)), heartwoodMat);
    cap.rotation.y = side === -1 ? -Math.PI / 2 : Math.PI / 2;
    cap.position.x = side * 0.778;
    logGroup.add(cap);
  }
  const logMoss = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.18, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.45)),
    mossMat
  );
  logMoss.scale.set(2.2, 0.55, 0.9);
  logMoss.position.set(0.1, 0.16, 0);
  logGroup.add(logMoss);
  meadowGroup.add(logGroup);

  // Cute flat-vector red-cap mushrooms tucked beside fallen log & pine roots
  const stemMat = makeVecMat('#F2E9D8');
  const capRedMat = makeVecMat('#D45643');
  const spotWhiteMat = makeVecMat('#FFF9EE');
  const shroomSpots: Array<[number, number, number]> = [
    [1.18, 1.72, 1.0],
    [1.06, 1.84, 0.72],
    [-1.48, -1.65, 0.92],
    [-1.36, -1.52, 0.65],
  ];
  for (const [mx, mz, ms] of shroomSpots) {
    const mg = new THREE.Group();
    mg.position.set(mx, 0, mz);
    mg.scale.setScalar(ms);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.036, 0.11, 8)), stemMat);
    stem.position.y = 0.055;
    mg.add(stem);
    const cap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.072, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      capRedMat
    );
    cap.position.y = 0.1;
    cap.castShadow = true;
    mg.add(cap);
    for (let d = 0; d < 3; d++) {
      const a = d * 2.1 + 0.4;
      const dot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.012, 6, 6)), spotWhiteMat);
      dot.position.set(Math.cos(a) * 0.044, 0.145, Math.sin(a) * 0.044);
      mg.add(dot);
    }
    meadowGroup.add(mg);
  }

  // Stylized flat-vector fern fans framing boulders
  const fernMat = makeVecMat('#4F8546', { doubleSide: true });
  const fernSpots: Array<[number, number, number]> = [
    [-2.0, -1.1, 0.95],
    [2.0, -1.25, 0.85],
    [-2.25, 0.75, 0.78],
    [2.15, 0.82, 0.82],
  ];
  for (const [fx, fz, fs] of fernSpots) {
    const fg = new THREE.Group();
    fg.position.set(fx, 0.01, fz);
    fg.scale.setScalar(fs);
    for (let f = 0; f < 5; f++) {
      const a = (f / 5) * Math.PI * 2;
      const frond = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.08, 0.42, 4)), fernMat);
      frond.scale.set(0.65, 1.0, 0.18);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = a;
      frond.rotation.x = 1.02;
      frond.position.set(Math.sin(a) * 0.16, 0.09, Math.cos(a) * 0.16);
      fg.add(frond);
    }
    meadowGroup.add(fg);
  }

  // Minimal crisp flat-vector meadow wildflowers (daisies & buttercups)
  const petalWhite = makeVecMat('#FBF7EC');
  const petalYellow = makeVecMat('#F0BF4C');
  const flowerCenter = makeVecMat('#E08A3B');
  const flowerSpots: Array<[number, number, boolean]> = [
    [-1.75, 1.15, true],
    [-1.55, 1.48, false],
    [-1.95, 0.25, true],
    [1.82, 0.48, false],
    [1.95, -0.58, true],
    [-0.72, -2.05, false],
    [0.82, -2.12, true],
    [0.12, 2.02, true],
    [-0.48, 2.15, false],
  ];
  for (const [fx, fz, isWhite] of flowerSpots) {
    const fHead = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.018, 8)),
      isWhite ? petalWhite : petalYellow
    );
    fHead.position.set(fx, 0.06, fz);
    meadowGroup.add(fHead);
    const fDot = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.024, 6)),
      isWhite ? flowerCenter : petalWhite
    );
    fDot.position.set(fx, 0.065, fz);
    meadowGroup.add(fDot);
  }

  // --- CLIMBABLE 1: Tall 4-Tier Flat-Vector Pine Tree (rear-left, EXACT collision coords) ---
  const pineGroup = new THREE.Group();
  pineGroup.name = 'climb_pine_tree';
  pineGroup.position.set(-2.05, 0, -2.0);
  const trunkMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 4.4, 14)),
    barkMat
  );
  trunkMesh.position.y = 2.2;
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  pineGroup.add(trunkMesh);

  // Subtle decorative bark collar rings for flat-vector richness
  for (let b = 0; b < 3; b++) {
    const ring = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.29 - b * 0.018, 0.305 - b * 0.018, 0.09, 12)),
      barkLightMat
    );
    ring.position.y = 0.85 + b * 0.72;
    pineGroup.add(ring);
  }
  // Flared roots anchoring tree naturally into soil
  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2 + 0.3;
    const rootCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.14, 0.65, 7)), barkMat);
    rootCone.position.set(Math.cos(a) * 0.28, 0.14, Math.sin(a) * 0.28);
    rootCone.rotation.z = -Math.cos(a) * 0.85;
    rootCone.rotation.x = Math.sin(a) * 0.85;
    rootCone.castShadow = true;
    rootCone.receiveShadow = true;
    pineGroup.add(rootCone);
  }
  // Layered flat-vector conifer needle canopy (4 crisp stepped tiers)
  const foliageMat1 = makeVecMat('#376442');
  const foliageMat2 = makeVecMat('#467B50');
  const foliageMat3 = makeVecMat('#57915F');
  const canopyTiers = [
    { y: 2.95, r: 1.32, h: 1.05, m: foliageMat1 },
    { y: 3.55, r: 1.10, h: 0.98, m: foliageMat2 },
    { y: 4.12, r: 0.84, h: 0.92, m: foliageMat1 },
    { y: 4.65, r: 0.56, h: 0.82, m: foliageMat3 },
  ];
  for (const tier of canopyTiers) {
    const c = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(tier.r, tier.h, 10)), tier.m);
    c.position.y = tier.y;
    c.castShadow = true;
    c.receiveShadow = true;
    pineGroup.add(c);
  }
  meadowGroup.add(pineGroup);

  // --- CLIMBABLE 2: Stratified Flat-Vector Rock Cliff (rear-right, EXACT collision coords) ---
  const cliffGroup = new THREE.Group();
  cliffGroup.name = 'climb_rock_cliff';
  cliffGroup.position.set(2.05, 0, -2.0);
  const cliffBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 2.7, 0.92)), rockMat);
  cliffBase.position.y = 1.35;
  cliffBase.castShadow = true;
  cliffBase.receiveShadow = true;
  cliffGroup.add(cliffBase);
  // Subtle horizontal strata band for crisp flat-vector cliff readability
  const strataBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 0.36, 0.93)), rockDarkMat);
  strataBand.position.y = 1.32;
  cliffGroup.add(strataBand);

  const ledgeSpecs: Array<[number, number, number, number, number, number]> = [
    [-0.32, 0.55, 0.44, 0.55, 0.24, 0.26],
    [0.28, 1.05, 0.46, 0.62, 0.24, 0.28],
    [-0.22, 1.62, 0.44, 0.58, 0.22, 0.26],
    [0.22, 2.15, 0.42, 0.56, 0.22, 0.24],
    [0, 2.68, 0.02, 1.56, 0.2, 0.96],
  ];
  for (const [lx, ly, lz, lw, lh, ld] of ledgeSpecs) {
    const ledge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(lw, lh, ld)),
      ly > 2.5 ? mossMat : rockDarkMat
    );
    ledge.position.set(lx, ly, lz);
    ledge.castShadow = true;
    ledge.receiveShadow = true;
    cliffGroup.add(ledge);
  }
  meadowGroup.add(cliffGroup);

  // --- CLIMBABLE 3: Detailed Flat-Vector Timber Climbing Wall (rear-center, EXACT collision coords) ---
  const wallGroup = new THREE.Group();
  wallGroup.name = 'climb_timber_wall';
  wallGroup.position.set(0, 0, -2.65);
  const timberMat = makeVecMat('#9B714E');
  const timberAltMat = makeVecMat('#896142');
  for (let i = 0; i < 10; i++) {
    const log = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 2.05, 12)),
      i % 2 === 0 ? timberMat : timberAltMat
    );
    log.rotation.z = Math.PI / 2;
    log.position.set(0, 0.14 + i * 0.265, (i % 2) * 0.02);
    log.castShadow = true;
    log.receiveShadow = true;
    wallGroup.add(log);
  }
  for (const side of [-1, 1] as const) {
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.15, 2.95, 10)), barkMat);
    post.position.set(side * 1.05, 1.45, 0.04);
    post.castShadow = true;
    post.receiveShadow = true;
    wallGroup.add(post);

    const postCap = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.115, 10)), heartwoodMat);
    postCap.rotation.x = -Math.PI / 2;
    postCap.position.set(side * 1.05, 2.93, 0.04);
    wallGroup.add(postCap);
  }
  meadowGroup.add(wallGroup);

  // 220 instanced swaying flat-vector wild grass blades with vibrant color variation
  const bladeGeo = trackGeo(new THREE.ConeGeometry(0.032, 0.28, 4));
  bladeGeo.translate(0, 0.14, 0);
  const grassMat = makeVecMat('#FFFFFF');
  const grassInst = new THREE.InstancedMesh(bladeGeo, grassMat, 220);
  grassInst.receiveShadow = true;
  const grng = seededRandom(6602);
  const grassBaseData: Array<{ x: number; z: number; ang: number; s: number; lean: number }> = [];
  const grassColors = [
    new THREE.Color('#4E7B42'),
    new THREE.Color('#64964E'),
    new THREE.Color('#78AB58'),
    new THREE.Color('#97BA5E'),
  ];
  for (let i = 0; i < 220; i++) {
    const a = grng() * Math.PI * 2;
    const rad = 1.48 + grng() * 2.05;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad;
    const s = 0.65 + grng() * 0.95;
    const lean = (grng() - 0.5) * 0.32;
    grassBaseData.push({ x, z, ang: a, s, lean });
    _dummy.position.set(x, 0, z);
    _dummy.rotation.set(lean, a, lean * 0.5);
    _dummy.scale.set(0.85 + grng() * 0.35, s, 0.85 + grng() * 0.35);
    _dummy.updateMatrix();
    grassInst.setMatrixAt(i, _dummy.matrix);
    grassInst.setColorAt(i, grassColors[Math.floor(grng() * grassColors.length)]);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  meadowGroup.add(grassInst);
  root.add(meadowGroup);

  // =========================================================================
  // 3D FLAT VECTOR INTERACTIVE PROPS (Salmon, Apple, Honey Pot, Field Ball)
  // =========================================================================
  const props: InteractiveProp[] = [];
  const salmonTex = trackTex(createSalmonTexture(maxAnisotropy));
  const appleTex = trackTex(createAppleTexture(maxAnisotropy));
  const honeyTex = trackTex(createHoneycombTexture(maxAnisotropy));
  const ballTex = trackTex(createFieldBallTexture(maxAnisotropy));

  const buildPropSalmon = (): THREE.Group => {
    const g = new THREE.Group();
    g.name = 'prop_salmon';
    const bodyMat = trackMat(
      new THREE.MeshToonMaterial({ map: salmonTex, gradientMap })
    );
    const bodyGeo = trackGeo(new THREE.SphereGeometry(0.11, 20, 14));
    bodyGeo.scale(2.85, 0.92, 0.52);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    body.userData.bearPart = 'prop:salmon';
    pickableMeshes.push(body);
    g.add(body);

    const finMat = makeVecMat('#4D7A84', { doubleSide: true });
    const tailGeo = trackGeo(new THREE.ConeGeometry(0.105, 0.15, 4));
    tailGeo.rotateZ(-Math.PI / 2);
    tailGeo.scale(1.0, 1.0, 0.22);
    const tail = new THREE.Mesh(tailGeo, finMat);
    tail.position.set(-0.32, 0, 0);
    tail.userData.bearPart = 'prop:salmon';
    pickableMeshes.push(tail);
    g.add(tail);

    const dorsal = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.055, 0.088, 4)), finMat);
    dorsal.position.set(-0.02, 0.108, 0);
    dorsal.rotation.z = 0.45;
    dorsal.scale.set(1.2, 1.0, 0.2);
    g.add(dorsal);

    // Pectoral side fins & crisp flat-vector gill curve
    for (const side of [-1, 1] as const) {
      const pFin = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.075, 4)), finMat);
      pFin.position.set(0.09, -0.04, side * 0.058);
      pFin.rotation.set(side * 0.7, 0, 1.25);
      pFin.scale.set(0.8, 1.0, 0.24);
      g.add(pFin);

      const eye = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.016, 8, 8)),
        trackMat(new THREE.MeshBasicMaterial({ color: '#111518' }))
      );
      eye.position.set(0.22, 0.025, side * 0.038);
      g.add(eye);
      const gl = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.005, 6, 6)),
        catchlightMat
      );
      gl.position.set(0.226, 0.031, side * 0.049);
      g.add(gl);
    }
    return g;
  };

  const buildPropApple = (): THREE.Group => {
    const g = new THREE.Group();
    g.name = 'prop_apple';
    const pts = [
      new THREE.Vector2(0.005, -0.095),
      new THREE.Vector2(0.068, -0.092),
      new THREE.Vector2(0.118, -0.03),
      new THREE.Vector2(0.122, 0.035),
      new THREE.Vector2(0.085, 0.095),
      new THREE.Vector2(0.025, 0.095),
      new THREE.Vector2(0.005, 0.07),
    ];
    const bodyGeo = trackGeo(new THREE.LatheGeometry(pts, 22));
    const bodyMat = trackMat(new THREE.MeshToonMaterial({ map: appleTex, gradientMap }));
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    body.userData.bearPart = 'prop:apple';
    pickableMeshes.push(body);
    g.add(body);

    // Crisp vector gloss oval
    const shine = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.024, 8, 6)), noseHighlightMat);
    shine.scale.set(0.55, 1.3, 0.25);
    shine.position.set(-0.065, 0.045, 0.098);
    shine.rotation.set(-0.2, -0.5, 0.35);
    g.add(shine);

    const stem = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.01, 0.014, 0.085, 6)),
      makeVecMat('#593A24')
    );
    stem.position.set(0, 0.12, 0);
    stem.rotation.z = -0.22;
    g.add(stem);

    const leaf = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.052, 8, 6)),
      makeVecMat('#5D9B48')
    );
    leaf.scale.set(1.25, 0.2, 0.6);
    leaf.position.set(0.05, 0.136, 0);
    leaf.rotation.z = 0.42;
    g.add(leaf);
    return g;
  };

  const buildPropHoneyPot = (): THREE.Group => {
    const g = new THREE.Group();
    g.name = 'prop_honey_jar';
    const potMat = makeVecMat('#A66F46');
    const rimRopeMat = makeVecMat('#D8BE8C');
    const honeyMat = trackMat(new THREE.MeshToonMaterial({ map: honeyTex, gradientMap }));

    const pts = [
      new THREE.Vector2(0.008, -0.11),
      new THREE.Vector2(0.11, -0.105),
      new THREE.Vector2(0.145, -0.02),
      new THREE.Vector2(0.132, 0.085),
      new THREE.Vector2(0.105, 0.11),
      new THREE.Vector2(0.095, 0.095),
    ];
    const pot = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(pts, 20)), potMat);
    pot.castShadow = true;
    pot.userData.bearPart = 'prop:honey-jar';
    pickableMeshes.push(pot);
    g.add(pot);

    // Decorative twisted rope collar ring around pot neck
    const rope = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.126, 0.014, 8, 20)), rimRopeMat);
    rope.rotation.x = Math.PI / 2;
    rope.position.y = 0.078;
    g.add(rope);

    const honeyCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.106, 0.106, 0.036, 18)),
      honeyMat
    );
    honeyCap.position.y = 0.102;
    honeyCap.userData.bearPart = 'prop:honey-jar';
    pickableMeshes.push(honeyCap);
    g.add(honeyCap);

    // Golden overflowing honey drip bead down the side
    const dripMat = makeVecMat('#F2B638');
    const drip = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.016, 0.055, 6, 8)), dripMat);
    drip.position.set(0.125, 0.068, 0.045);
    drip.rotation.z = -0.18;
    g.add(drip);
    return g;
  };

  const buildPropBall = (): THREE.Group => {
    const g = new THREE.Group();
    g.name = 'prop_ball';
    const ballMat = trackMat(new THREE.MeshToonMaterial({ map: ballTex, gradientMap }));
    const ball = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.185, 24, 18)), ballMat);
    ball.castShadow = true;
    ball.userData.bearPart = 'prop:ball';
    pickableMeshes.push(ball);
    g.add(ball);
    return g;
  };

  const propSpecs: Array<{
    id: BearObjectId;
    group: THREE.Group;
    home: [number, number, number];
    radius: number;
    restY: number;
    edible: boolean;
  }> = [
    { id: 'salmon', group: buildPropSalmon(), home: [0.22, 0.068, 1.38], radius: 0.2, restY: 0.068, edible: true },
    { id: 'apple', group: buildPropApple(), home: [-0.58, 0.095, 1.35], radius: 0.12, restY: 0.095, edible: true },
    { id: 'honey-jar', group: buildPropHoneyPot(), home: [-0.98, 0.11, 0.72], radius: 0.145, restY: 0.11, edible: true },
    { id: 'ball', group: buildPropBall(), home: [1.05, 0.185, 0.68], radius: 0.185, restY: 0.185, edible: false },
  ];

  for (const spec of propSpecs) {
    spec.group.position.set(...spec.home);
    root.add(spec.group);
    props.push({
      id: spec.id,
      group: spec.group,
      pos: new THREE.Vector3(...spec.home),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      angVel: new THREE.Vector3(),
      homePos: new THREE.Vector3(...spec.home),
      radius: spec.radius,
      restY: spec.restY,
      edible: spec.edible,
      heldByRightPaw: false,
      scale: 1,
    });
  }

  // Particles for food crumbs, fur shake droplets & footstep dust
  const particles: ParticleFx[] = [];
  const partGeo = trackGeo(new THREE.SphereGeometry(0.024, 6, 6));
  for (let i = 0; i < 24; i++) {
    const mat = trackMat(new THREE.MeshBasicMaterial({ color: '#D6C29C', transparent: true, opacity: 0.85 }));
    const m = new THREE.Mesh(partGeo, mat);
    m.visible = false;
    root.add(m);
    particles.push({ mesh: m, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, maxLife: 0.6 });
  }
  const spawnFx = (origin: THREE.Vector3, count: number, colorHex: string, spread = 1.6, upVel = 0.8): void => {
    let spawned = 0;
    for (const p of particles) {
      if (p.life > 0) continue;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.set(colorHex);
      mat.opacity = 0.85;
      p.pos.copy(origin);
      p.vel.set(
        (Math.random() - 0.5) * spread,
        upVel * (0.5 + Math.random() * 0.8),
        (Math.random() - 0.5) * spread
      );
      p.life = 0.4 + Math.random() * 0.35;
      p.maxLife = p.life;
      p.mesh.position.copy(p.pos);
      p.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  };

  // =========================================================================
  // STABLE ANATOMICAL 14-NODE VERLET RAGDOLL SOLVER
  // Exact bone lengths, twist-free frame orientation, angle limits & obstacle collisions!
  // =========================================================================
  const makeNode = (id: string, x: number, y: number, z: number, radius: number, mass = 1): VerletNode => ({
    id,
    pos: new THREE.Vector3(x, y, z),
    prev: new THREE.Vector3(x, y, z),
    radius,
    mass,
  });

  // Exact rest positions synced 1:1 with the zero-gap bind skeleton!
  const nodes: VerletNode[] = [
    makeNode('hips', 0, 0.80, -0.44, 0.32, 3.6),          // 0
    makeNode('spine', 0, 0.87, -0.10, 0.33, 3.2),         // 1
    makeNode('chest', 0, 0.97, 0.28, 0.35, 3.8),          // 2
    makeNode('neck', 0, 1.02, 0.60, 0.22, 1.9),           // 3
    makeNode('head', 0, 1.04, 0.85, 0.21, 1.6),           // 4
    makeNode('leftElbow', 0.245, 0.50, 0.38, 0.13, 1.1),  // 5
    makeNode('leftPaw', 0.245, 0.10, 0.38, 0.10, 0.9),    // 6
    makeNode('rightElbow', -0.245, 0.50, 0.38, 0.13, 1.1),// 7
    makeNode('rightPaw', -0.245, 0.10, 0.38, 0.10, 0.9),  // 8
    makeNode('leftKnee', 0.215, 0.41, -0.46, 0.13, 1.2),  // 9
    makeNode('leftFoot', 0.215, 0.09, -0.46, 0.095, 0.95),// 10
    makeNode('rightKnee', -0.215, 0.41, -0.46, 0.13, 1.2),// 11
    makeNode('rightFoot', -0.215, 0.09, -0.46, 0.095, 0.95),// 12
    makeNode('tail', 0, 0.86, -0.83, 0.08, 0.25),         // 13
  ];

  // Store exact rest distances computed directly from bind node coordinates
  const makeLink = (a: number, b: number, stiffness: number, overrideLen?: number): VerletLink => ({
    a,
    b,
    len: overrideLen ?? nodes[a].pos.distanceTo(nodes[b].pos),
    stiffness,
  });

  const links: VerletLink[] = [
    // Rigid anatomical spine chain
    makeLink(0, 1, 0.99),
    makeLink(1, 2, 0.99),
    makeLink(2, 3, 0.96),
    makeLink(3, 4, 0.96),
    makeLink(0, 13, 0.90),
    // Soft spine bending resistance (prevents accordion folding or collapsing flat)
    makeLink(0, 2, 0.65),
    makeLink(1, 3, 0.58),
    makeLink(2, 4, 0.62),
    // Forelegs (exact segment lengths!)
    makeLink(2, 5, 0.98),
    makeLink(5, 6, 0.99),
    makeLink(2, 7, 0.98),
    makeLink(7, 8, 0.99),
    // Hind legs (exact segment lengths!)
    makeLink(0, 9, 0.98),
    makeLink(9, 10, 0.99),
    makeLink(0, 11, 0.98),
    makeLink(11, 12, 0.99),
    // Cross-body rigid volume braces (prevents limbs collapsing through belly or twisting upside down)
    makeLink(5, 7, 0.72),
    makeLink(9, 11, 0.72),
    makeLink(6, 8, 0.28),
    makeLink(10, 12, 0.28),
    makeLink(5, 0, 0.35),
    makeLink(7, 0, 0.35),
    makeLink(9, 2, 0.35),
    makeLink(11, 2, 0.35),
  ];

  // Solid climbing structure collision helper (used by both ragdoll & props!)
  const resolveObstacleCollision = (pos: THREE.Vector3, velOrPrev: THREE.Vector3, radius: number, isVerlet: boolean): void => {
    // 1. Pine tree trunk cylinder at (-2.05, 0, -2.0) radius 0.33
    if (meadowGroup.visible && pos.y < 4.2) {
      const dx = pos.x - -2.05;
      const dz = pos.z - -2.0;
      const minD = 0.34 + radius;
      const d = Math.hypot(dx, dz);
      if (d < minD && d > 0.0001) {
        const nx = dx / d;
        const nz = dz / d;
        pos.x = -2.05 + nx * minD;
        pos.z = -2.0 + nz * minD;
        if (isVerlet) {
          velOrPrev.x = THREE.MathUtils.lerp(velOrPrev.x, pos.x, 0.35);
          velOrPrev.z = THREE.MathUtils.lerp(velOrPrev.z, pos.z, 0.35);
        } else {
          const vn = velOrPrev.x * nx + velOrPrev.z * nz;
          if (vn < 0) {
            velOrPrev.x -= 1.45 * vn * nx;
            velOrPrev.z -= 1.45 * vn * nz;
          }
        }
      }
    }

    // 2. Rock cliff box at (2.05, 0, -2.0), half (0.78, 2.75, 0.50)
    if (meadowGroup.visible && pos.y < 2.8) {
      const cx = 2.05;
      const cz = -2.0;
      const hx = 0.78 + radius;
      const hz = 0.50 + radius;
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        const px = hx - Math.abs(dx);
        const pz = hz - Math.abs(dz);
        if (px < pz) {
          const s = dx >= 0 ? 1 : -1;
          pos.x = cx + s * hx;
          if (isVerlet) velOrPrev.x = THREE.MathUtils.lerp(velOrPrev.x, pos.x, 0.35);
          else velOrPrev.x = -velOrPrev.x * 0.45;
        } else {
          const s = dz >= 0 ? 1 : -1;
          pos.z = cz + s * hz;
          if (isVerlet) velOrPrev.z = THREE.MathUtils.lerp(velOrPrev.z, pos.z, 0.35);
          else velOrPrev.z = -velOrPrev.z * 0.45;
        }
      }
    }

    // 3. Timber climbing wall box at (0, 0, -2.65), half (1.15, 2.95, 0.22)
    if (meadowGroup.visible && pos.y < 2.95) {
      const cx = 0;
      const cz = -2.65;
      const hx = 1.15 + radius;
      const hz = 0.22 + radius;
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        const s = dz >= 0 ? 1 : -1;
        pos.z = cz + s * hz;
        if (isVerlet) velOrPrev.z = THREE.MathUtils.lerp(velOrPrev.z, pos.z, 0.35);
        else velOrPrev.z = -velOrPrev.z * 0.45;
      }
    }
  };

  let wasRagdoll = false;
  let draggedNodeIdx: number | null = null;
  let dragTarget = new THREE.Vector3();

  // Recovery quaternion snapshot for silky-smooth stand-up transition when leaving ragdoll
  const recoveryBones = [
    hips,
    spine,
    chest,
    neck,
    head,
    leftArm.shoulder,
    leftArm.elbow,
    leftArm.paw,
    rightArm.shoulder,
    rightArm.elbow,
    rightArm.paw,
    leftLeg.hip,
    leftLeg.knee,
    leftLeg.foot,
    rightLeg.hip,
    rightLeg.knee,
    rightLeg.foot,
  ];
  const recoveryQuats = recoveryBones.map(() => new THREE.Quaternion());
  const recoveryHipPos = new THREE.Vector3(0, 0.80, -0.44);

  // Dynamic awareness, spring recoil, climbing & locomotion state
  const lookNDC = new THREE.Vector2(0, 0);
  const smoothedLook = new THREE.Vector2(0, 0);
  let recoilVel = 0;
  let recoilOffset = 0;
  let recoilYaw = 0;
  let recoilYawVel = 0;
  let soundAlertTimer = 0;
  let soundTurnDir = 1;
  let pushAnimTimer = 0;
  let throwAnimTimer = 0;
  let eatPhaseTime = 0;
  let climbTime = 0;
  let rollTime = 0;
  let fallTime = 0;
  let lastCrumbTime = 0;
  let lastStepPhase = 0;
  let lastShakeFx = 0;
  let lastSniffFx = 0;
  let locomotionX = 0;
  let locomotionZ = 0;
  let locomotionYaw = 0;
  let reactionFlash = 0;
  let standUpBlend = 1;

  // Frame-building scratch objects (no per-frame allocations!)
  const _basisX = new THREE.Vector3();
  const _basisY = new THREE.Vector3();
  const _basisZ = new THREE.Vector3();
  const _rotMat = new THREE.Matrix4();
  const _mouthPos = new THREE.Vector3();
  const _leftHoldPos = new THREE.Vector3();
  const _rightHoldPos = new THREE.Vector3();

  const getProp = (id: BearObjectId): InteractiveProp | undefined =>
    props.find((p) => p.id === id);

  const syncPaletteAndShading = (): void => {
    const p = SPECIES_PALETTES[currentConfig.fur];
    const usePBR = exportPBR || currentConfig.shadingMode === 'clay';
    const showOut = !exportPBR && currentConfig.showOutline;

    const furTex = getFurTex(currentConfig.fur);
    bodyFurMat.map = furTex;
    bodyFurMat.sheenColor.set(p.sheen);
    bodyFurMat.needsUpdate = true;

    legFurMat.map = furTex;
    legFurMat.sheenColor.set(p.sheen);
    legFurMat.needsUpdate = true;

    muzzleFurMat.color.set(p.muzzle);
    muzzleFurMat.map = furTex;
    muzzleFurMat.sheenColor.set(p.sheen);
    muzzleFurMat.needsUpdate = true;

    bodyFurToon.color.set(p.body);
    torsoFurToon.map = getVectorTorsoTex(currentConfig.fur);
    torsoFurToon.needsUpdate = true;
    legFurToon.map = getVectorLimbTex(currentConfig.fur);
    legFurToon.needsUpdate = true;
    pawFurToon.color.set(p.legs);
    muzzleFurToon.color.set(p.muzzle);

    noseMatPbr.color.set(p.nose);
    noseMatToon.color.set(p.nose);
    lipMatPbr.color.set(p.lip);
    lipMatToon.color.set(p.lip);
    padMatPbr.color.set(p.pad);
    padMatToon.color.set(p.pad);
    clawMatPbr.color.set(p.clawTip);
    clawMatToon.color.set(p.clawTip);
    clawBaseMat.color.set(p.clawBase);
    earInnerMatPbr.color.set(p.earInner);
    earInnerMatToon.color.set(p.earInner);
    irisMat.map = getIrisTex(currentConfig.fur);
    irisMat.needsUpdate = true;

    for (const b of furMeshBindings) {
      b.mesh.material = usePBR ? b.pbr : b.toon;
    }
    for (const vd of vectorOnlyDetails) vd.visible = !usePBR;
    for (const om of outlineMeshes) om.visible = showOut;
  };

  const seedRagdollFromPose = (): void => {
    const map: Array<[number, THREE.Object3D]> = [
      [0, hips],
      [1, spine],
      [2, chest],
      [3, neck],
      [4, head],
      [5, leftArm.elbow],
      [6, leftArm.paw],
      [7, rightArm.elbow],
      [8, rightArm.paw],
      [9, leftLeg.knee],
      [10, leftLeg.foot],
      [11, rightLeg.knee],
      [12, rightLeg.foot],
      [13, tailPivot],
    ];
    bearRoot.updateMatrixWorld(true);
    for (const [idx, obj] of map) {
      obj.getWorldPosition(_tmpA);
      nodes[idx].pos.copy(_tmpA);
      nodes[idx].prev.copy(_tmpA);
    }
  };

  const grabObject = (id?: BearObjectId): void => {
    const targetId = id ?? currentConfig.selectedObject;
    for (const p of props) {
      p.heldByRightPaw = p.id === targetId;
      if (p.heldByRightPaw) {
        p.vel.set(0, 0, 0);
        p.angVel.set(0, 0, 0);
        p.scale = 1;
      }
    }
    currentConfig.heldObject = targetId;
    if (currentConfig.soundEnabled) audio.sniff();
  };

  const dropObject = (): void => {
    for (const p of props) {
      if (p.heldByRightPaw) {
        p.heldByRightPaw = false;
        p.vel.set((Math.random() - 0.5) * 0.45, 0.5, 0.55);
        p.angVel.set(1.6, 1.2, -1.3);
      }
    }
    currentConfig.heldObject = null;
  };

  const pushObject = (id?: BearObjectId): void => {
    const target = getProp(id ?? currentConfig.selectedObject);
    if (!target) return;
    target.heldByRightPaw = false;
    if (currentConfig.heldObject === target.id) currentConfig.heldObject = null;

    head.getWorldPosition(_tmpA);
    _tmpB.copy(target.pos).sub(_tmpA);
    _tmpB.y = 0;
    if (_tmpB.lengthSq() < 0.01) _tmpB.set(0.35, 0, 1);
    _tmpB.normalize();

    const power = target.id === 'ball' ? 4.4 : 2.75;
    target.vel.set(_tmpB.x * power, target.id === 'ball' ? 2.2 : 1.25, _tmpB.z * power);
    target.angVel.set(_tmpB.z * 7.5, 2.2, -_tmpB.x * 7.5);
    pushAnimTimer = 0.5;
    if (currentConfig.soundEnabled) audio.grunt();
  };

  const throwObject = (id?: BearObjectId): void => {
    const target = getProp(id ?? currentConfig.heldObject ?? currentConfig.selectedObject);
    if (!target) return;
    if (!target.heldByRightPaw) {
      rightArm.holdAnchor.getWorldPosition(_tmpA);
      target.pos.copy(_tmpA);
    }
    target.heldByRightPaw = false;
    if (currentConfig.heldObject === target.id) currentConfig.heldObject = null;

    // Throw forward in a high ballistic arc away from bear facing direction
    const forwardX = Math.sin(bearRoot.rotation.y);
    const forwardZ = Math.cos(bearRoot.rotation.y);
    const speed = target.id === 'ball' ? 5.6 : 4.2;
    target.vel.set(forwardX * speed + (Math.random() - 0.5) * 0.8, 4.6, forwardZ * speed);
    target.angVel.set(6.5, 4.2, -5.0);
    throwAnimTimer = 0.55;
    reactionFlash = 0.35;
    if (currentConfig.soundEnabled) audio.snort();
  };

  const triggerEat = (id?: BearObjectId): void => {
    const pickId =
      id ?? (getProp(currentConfig.selectedObject)?.edible ? currentConfig.selectedObject : 'salmon');
    currentConfig.selectedObject = pickId;
    currentConfig.animation = 'eat';
    currentConfig.expression = 'chomp';
    grabObject(pickId);
    eatPhaseTime = 0;
  };

  const reactToSound = (): void => {
    soundAlertTimer = 2.4;
    soundTurnDir = Math.random() > 0.5 ? 1 : -1;
    recoilVel += 1.4;
    reactionFlash = 0.9;
    if (currentConfig.soundEnabled) audio.twigSnap();
  };

  const poke = (direction?: THREE.Vector3, strength = 1.0, partName?: string): void => {
    const dir = direction ? direction.clone().normalize() : new THREE.Vector3(0.4, 0.5, -0.6).normalize();
    if (currentConfig.ragdollEnabled) {
      const idx =
        partName === 'head'
          ? 4
          : partName === 'leftArm'
          ? 5
          : partName === 'leftPaw'
          ? 6
          : partName === 'rightArm'
          ? 7
          : partName === 'rightPaw'
          ? 8
          : partName === 'leftLeg'
          ? 10
          : partName === 'rightLeg'
          ? 12
          : 2;
      nodes[idx].prev.addScaledVector(dir, -0.14 * strength);
      nodes[1].prev.addScaledVector(dir, -0.04 * strength);
    } else {
      recoilVel = 2.6 * strength;
      recoilYawVel = (partName?.startsWith('left') ? -1 : 1) * 2.2 * strength;
      reactionFlash = 0.85;
    }
    if (currentConfig.soundEnabled) audio.grunt();
  };

  const startDrag = (partName: string, worldPoint: THREE.Vector3): void => {
    if (!currentConfig.ragdollEnabled) {
      poke(new THREE.Vector3(0, 0.5, -0.5), 0.85, partName);
      return;
    }
    draggedNodeIdx =
      partName === 'head'
        ? 4
        : partName === 'leftArm'
        ? 5
        : partName === 'leftPaw'
        ? 6
        : partName === 'rightArm'
        ? 7
        : partName === 'rightPaw'
        ? 8
        : partName === 'leftLeg'
        ? 10
        : partName === 'rightLeg'
        ? 12
        : 2;
    dragTarget.copy(worldPoint);
  };

  const moveDrag = (worldPoint: THREE.Vector3): void => {
    if (draggedNodeIdx !== null) dragTarget.copy(worldPoint);
  };

  const endDrag = (): void => {
    draggedNodeIdx = null;
  };

  const resetAll = (): void => {
    draggedNodeIdx = null;
    wasRagdoll = false;
    recoilOffset = 0;
    recoilVel = 0;
    recoilYaw = 0;
    recoilYawVel = 0;
    soundAlertTimer = 0;
    reactionFlash = 0;
    locomotionX = 0;
    locomotionZ = 0;
    locomotionYaw = 0;
    climbTime = 0;
    rollTime = 0;
    fallTime = 0;
    standUpBlend = 1;
    for (const p of props) {
      p.heldByRightPaw = false;
      p.pos.copy(p.homePos);
      p.vel.set(0, 0, 0);
      p.rot.set(0, 0, 0);
      p.angVel.set(0, 0, 0);
      p.scale = 1;
      p.group.position.copy(p.pos);
      p.group.rotation.copy(p.rot);
      p.group.scale.setScalar(1);
    }
    currentConfig.heldObject = null;
    bearRoot.position.set(0, 0, 0);
    bearRoot.rotation.set(0, 0, 0);
    hips.position.set(0, 0.80, -0.44);
    hips.rotation.set(0, 0, 0);
    seedRagdollFromPose();
  };

  const applyConfig = (config: BearConfig): void => {
    const prevHeld = currentConfig.heldObject;
    const prevAnim = currentConfig.animation;
    currentConfig = {
      ...config,
      joints: { ...config.joints },
    };
    meadowGroup.visible = config.showMeadow;

    if (config.animation !== prevAnim) {
      if (config.animation === 'climb') climbTime = 0;
      if (config.animation === 'roll') rollTime = 0;
      if (config.animation === 'fall') fallTime = 0;
      if (config.animation === 'eat') eatPhaseTime = 0;
    }

    if (config.heldObject !== prevHeld) {
      if (config.heldObject) grabObject(config.heldObject);
      else dropObject();
    }

    if (config.ragdollEnabled && !wasRagdoll) {
      seedRagdollFromPose();
      // Gentle natural stumble so ragdoll visibly responds without flying off
      nodes[2].prev.x += 0.012;
      nodes[4].prev.y += 0.01;
      wasRagdoll = true;
    } else if (!config.ragdollEnabled && wasRagdoll) {
      // Snapshot current ragdoll pose for silky stand-up recovery blend!
      recoveryHipPos.copy(hips.position);
      recoveryBones.forEach((b, i) => recoveryQuats[i].copy(b.quaternion));
      wasRagdoll = false;
      draggedNodeIdx = null;
      standUpBlend = 0.0;
    }

    syncPaletteAndShading();
  };

  const setLookTarget = (ndcX: number, ndcY: number): void => {
    lookNDC.set(THREE.MathUtils.clamp(ndcX, -1, 1), THREE.MathUtils.clamp(ndcY, -1, 1));
  };

  const setExportPBRMode = (enabled: boolean): void => {
    exportPBR = enabled;
    syncPaletteAndShading();
  };

  const applyExpression = (expr: BearExpressionId, t: number, dt: number): void => {
    smoothedLook.x = THREE.MathUtils.damp(smoothedLook.x, lookNDC.x, 4.5, dt);
    smoothedLook.y = THREE.MathUtils.damp(smoothedLook.y, lookNDC.y, 4.5, dt);

    const blinkPhase = t % 4.1;
    const blink = blinkPhase > 3.94 ? 1.0 : 0.0;
    const isSleepy = expr === 'sleepy';
    const isAlert = expr === 'alert' || reactionFlash > 0.1 || soundAlertTimer > 0.1;
    const isGrumpy = expr === 'grumpy';
    const isHappy = expr === 'happy' || expr === 'chomp';

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const upperClosed = isSleepy ? 0.58 : isGrumpy ? 0.25 : isHappy ? 0.16 : isAlert ? -0.22 : 0.0;
      const lowerClosed = isHappy ? 0.22 : isSleepy ? 0.12 : 0.0;
      upperLids[i].rotation.x = -0.92 + Math.max(blink, upperClosed) * 1.15;
      lowerLids[i].rotation.x = Math.PI + 1.0 - lowerClosed * 0.9;

      browRidges[i].position.y = isAlert ? 0.11 : isGrumpy ? 0.084 : isSleepy ? 0.088 : 0.095;
      browRidges[i].rotation.z =
        Math.PI / 2 +
        side * (isGrumpy ? 0.3 : expr === 'curious' && side === 1 ? 0.22 : isAlert ? -0.18 : -0.06);

      const eyeYaw = smoothedLook.x * 0.24;
      const eyePitch = -smoothedLook.y * 0.16;
      eyeBalls[i].rotation.set(eyePitch, side * 0.24 + eyeYaw, 0);
    }

    if (isGrumpy) {
      jawPivot.rotation.x = Math.max(jawPivot.rotation.x, 0.28 + Math.sin(t * 7.5) * 0.04);
    } else if (isAlert && reactionFlash > 0.2) {
      jawPivot.rotation.x = Math.max(jawPivot.rotation.x, 0.18);
    }
  };

  /**
   * Aligns a bone whose primary axis is local +Z (spine, chest, neck) or -Y (limbs)
   * using a twist-free anatomical orthonormal basis so no joint ever barrel-rolls.
   */
  const alignLimbTwistFree = (
    bone: THREE.Object3D,
    fromWorld: THREE.Vector3,
    toWorld: THREE.Vector3,
    hintRight: THREE.Vector3
  ): void => {
    _basisY.subVectors(fromWorld, toWorld); // bone points -Y toward child
    if (_basisY.lengthSq() < 1e-6) return;
    _basisY.normalize();
    _basisZ.crossVectors(hintRight, _basisY);
    if (_basisZ.lengthSq() < 1e-5) {
      _basisZ.set(0, 0, 1);
    } else {
      _basisZ.normalize();
    }
    _basisX.crossVectors(_basisY, _basisZ).normalize();
    _rotMat.makeBasis(_basisX, _basisY, _basisZ);
    _quatB.setFromRotationMatrix(_rotMat);
    bone.parent!.getWorldQuaternion(_quatA).invert();
    bone.quaternion.copy(_quatA).multiply(_quatB);
  };

  const alignSpineTwistFree = (
    bone: THREE.Object3D,
    fromWorld: THREE.Vector3,
    toWorld: THREE.Vector3,
    hintUp: THREE.Vector3
  ): void => {
    _basisZ.subVectors(toWorld, fromWorld); // spine points +Z forward
    if (_basisZ.lengthSq() < 1e-6) return;
    _basisZ.normalize();
    _basisX.crossVectors(hintUp, _basisZ);
    if (_basisX.lengthSq() < 1e-5) {
      _basisX.set(1, 0, 0);
    } else {
      _basisX.normalize();
    }
    _basisY.crossVectors(_basisZ, _basisX).normalize();
    _rotMat.makeBasis(_basisX, _basisY, _basisZ);
    _quatB.setFromRotationMatrix(_rotMat);
    if (bone.parent) {
      bone.parent.getWorldQuaternion(_quatA).invert();
      bone.quaternion.copy(_quatA).multiply(_quatB);
    } else {
      bone.quaternion.copy(_quatB);
    }
  };

  const stepRagdoll = (dt: number): void => {
    const safeDt = Math.min(dt, 0.028);
    const gravity = -9.81;
    const airDamping = 0.968; // Calm, weighted organic mass (no jittery floating/bouncing)

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (draggedNodeIdx === i) {
        n.prev.copy(n.pos);
        // Smooth clamp drag height so dragging never rips limb out of arena
        _tmpA.copy(dragTarget);
        _tmpA.y = THREE.MathUtils.clamp(_tmpA.y, n.radius, 2.8);
        n.pos.lerp(_tmpA, 0.45);
        continue;
      }
      const vx = THREE.MathUtils.clamp((n.pos.x - n.prev.x) * airDamping, -0.22, 0.22);
      const vy = THREE.MathUtils.clamp((n.pos.y - n.prev.y) * airDamping, -0.26, 0.26);
      const vz = THREE.MathUtils.clamp((n.pos.z - n.prev.z) * airDamping, -0.22, 0.22);
      n.prev.copy(n.pos);
      n.pos.x += vx;
      n.pos.y += vy + gravity * safeDt * safeDt;
      n.pos.z += vz;
    }

    // 14 solver iterations for rock-solid zero-stretch anatomical bone lengths!
    for (let iter = 0; iter < 14; iter++) {
      for (const lk of links) {
        const na = nodes[lk.a];
        const nb = nodes[lk.b];
        _tmpA.subVectors(nb.pos, na.pos);
        const dist = _tmpA.length() || 0.0001;
        const diff = ((dist - lk.len) / dist) * lk.stiffness;
        const invMassSum = 1 / na.mass + 1 / nb.mass;
        const wa = (1 / na.mass) / invMassSum;
        const wb = (1 / nb.mass) / invMassSum;
        if (draggedNodeIdx !== lk.a) na.pos.addScaledVector(_tmpA, diff * wa);
        if (draggedNodeIdx !== lk.b) nb.pos.addScaledVector(_tmpA, -diff * wb);
      }

      // Ground plane + realistic static/dynamic friction + climbing obstacle collisions
      for (const n of nodes) {
        if (n.pos.y < n.radius) {
          const vy = n.pos.y - n.prev.y;
          n.pos.y = n.radius;
          if (vy < -0.015) n.prev.y = n.pos.y + vy * 0.14;
          else n.prev.y = n.pos.y;
          // Strong ground grip prevents sliding or floating drift
          n.prev.x = THREE.MathUtils.lerp(n.prev.x, n.pos.x, 0.55);
          n.prev.z = THREE.MathUtils.lerp(n.prev.z, n.pos.z, 0.55);
        }
        resolveObstacleCollision(n.pos, n.prev, n.radius * 0.85, true);
        const dSq = n.pos.x * n.pos.x + n.pos.z * n.pos.z;
        if (dSq > 2.95 * 2.95) {
          const d = Math.sqrt(dSq);
          n.pos.x = (n.pos.x / d) * 2.95;
          n.pos.z = (n.pos.z / d) * 2.95;
        }
      }
    }

    // Drive full skeleton with twist-free orthonormal frames (NO wild spinning or detachment!)
    bearRoot.position.set(0, 0, 0);
    bearRoot.rotation.set(0, 0, 0);
    hips.position.copy(nodes[0].pos);

    // Derive stable anatomical right & up vectors from shoulder/hip pairs + world UP
    _tmpC.subVectors(nodes[5].pos, nodes[7].pos); // left elbow - right elbow -> anatomical LEFT/RIGHT
    _tmpD.subVectors(nodes[2].pos, nodes[0].pos); // torso forward
    _basisY.crossVectors(_tmpD, _tmpC);
    if (_basisY.y < 0.08) _basisY.lerp(_upVec, 0.45);
    if (_basisY.lengthSq() < 1e-5) _basisY.copy(_upVec);
    _basisY.normalize();

    const hipRight = _tmpC.subVectors(nodes[9].pos, nodes[11].pos).normalize();
    const chestRight = _tmpD.subVectors(nodes[5].pos, nodes[7].pos).normalize();

    alignSpineTwistFree(hips, nodes[0].pos, nodes[1].pos, _basisY);
    alignSpineTwistFree(spine, nodes[1].pos, nodes[2].pos, _basisY);
    alignSpineTwistFree(chest, nodes[2].pos, nodes[3].pos, _basisY);
    alignSpineTwistFree(neck, nodes[3].pos, nodes[4].pos, _basisY);
    head.rotation.set(0, 0, 0);

    // Recompute exact socket world positions so limbs NEVER stretch away from shoulders/hips
    bearRoot.updateMatrixWorld(true);
    leftArm.shoulder.getWorldPosition(_tmpA);
    alignLimbTwistFree(leftArm.shoulder, _tmpA, nodes[5].pos, chestRight);
    alignLimbTwistFree(leftArm.elbow, nodes[5].pos, nodes[6].pos, chestRight);
    leftArm.paw.rotation.set(0.15, 0, 0);

    rightArm.shoulder.getWorldPosition(_tmpA);
    alignLimbTwistFree(rightArm.shoulder, _tmpA, nodes[7].pos, chestRight);
    alignLimbTwistFree(rightArm.elbow, nodes[7].pos, nodes[8].pos, chestRight);
    rightArm.paw.rotation.set(0.15, 0, 0);

    leftLeg.hip.getWorldPosition(_tmpA);
    alignLimbTwistFree(leftLeg.hip, _tmpA, nodes[9].pos, hipRight);
    alignLimbTwistFree(leftLeg.knee, nodes[9].pos, nodes[10].pos, hipRight);
    leftLeg.foot.rotation.set(0.1, 0, 0);

    rightLeg.hip.getWorldPosition(_tmpA);
    alignLimbTwistFree(rightLeg.hip, _tmpA, nodes[11].pos, hipRight);
    alignLimbTwistFree(rightLeg.knee, nodes[11].pos, nodes[12].pos, hipRight);
    rightLeg.foot.rotation.set(0.1, 0, 0);

    bearShadow.position.set(nodes[1].pos.x, 0.008, nodes[1].pos.z);
  };

  const stepPropsPhysics = (dt: number): void => {
    const safeDt = Math.min(dt, 0.04);
    bearRoot.updateMatrixWorld(true);
    rightArm.holdAnchor.getWorldPosition(_rightHoldPos);
    leftArm.holdAnchor.getWorldPosition(_leftHoldPos);
    jawPivot.getWorldPosition(_mouthPos);
    // Exact mouth chewing point right between upper & lower jaws
    _mouthPos.addScaledVector(
      _tmpA.set(0, 0.02, 0.17).applyQuaternion(head.getWorldQuaternion(_quatA)),
      1
    );
    chest.getWorldPosition(_tmpD);

    const isEatingNow = !currentConfig.ragdollEnabled && currentConfig.animation === 'eat';
    const eatCycle = (eatPhaseTime % 3.2) / 3.2;
    const eatMouthBlend = isEatingNow
      ? eatCycle < 0.22
        ? Math.sin((eatCycle / 0.22) * Math.PI * 0.5)
        : eatCycle < 0.72
        ? 1.0
        : eatCycle < 0.9
        ? 1.0 - (eatCycle - 0.72) / 0.18
        : 0.0
      : 0.0;

    for (const p of props) {
      if (p.heldByRightPaw) {
        if (isEatingNow) {
          // Food sits cleanly cradled BETWEEN both forepaws and moves straight to the chewing mouth!
          _tmpC.addVectors(_leftHoldPos, _rightHoldPos).multiplyScalar(0.5);
          p.pos.lerpVectors(_tmpC, _mouthPos, 0.35 + eatMouthBlend * 0.62);
          p.group.position.copy(p.pos);
          p.group.rotation.set(
            0.25 + (eatMouthBlend > 0.7 ? Math.sin(eatPhaseTime * 9.5) * 0.08 : 0),
            bearRoot.rotation.y + (p.id === 'salmon' ? Math.PI * 0.5 : 0.2),
            p.id === 'salmon' ? 0.18 : 0
          );
        } else {
          p.pos.copy(_rightHoldPos);
          p.group.position.copy(p.pos);
          p.group.rotation.set(0.28, bearRoot.rotation.y + 0.35, 0.12);
        }
        p.group.scale.setScalar(p.scale);
        continue;
      }

      p.vel.y -= 9.81 * safeDt;
      p.pos.addScaledVector(p.vel, safeDt);
      p.rot.x += p.angVel.x * safeDt;
      p.rot.y += p.angVel.y * safeDt;
      p.rot.z += p.angVel.z * safeDt;

      if (p.pos.y < p.restY) {
        p.pos.y = p.restY;
        if (Math.abs(p.vel.y) > 0.28) {
          p.vel.y = -p.vel.y * (p.id === 'ball' ? 0.68 : 0.32);
        } else {
          p.vel.y = 0;
        }
        p.vel.x *= 0.88;
        p.vel.z *= 0.88;
        p.angVel.multiplyScalar(0.86);
      }

      // Collision push with climbing tree, rock cliff, and timber wall!
      resolveObstacleCollision(p.pos, p.vel, p.radius, false);

      // Collision push with bear chest & hips
      for (const bodyPt of [_tmpD, hips.getWorldPosition(_tmpB)]) {
        _tmpA.subVectors(p.pos, bodyPt);
        _tmpA.y = 0;
        const minDist = 0.45 + p.radius;
        const d = _tmpA.length();
        if (d < minDist && d > 0.001 && p.pos.y < 1.15) {
          _tmpA.divideScalar(d);
          p.pos.x = bodyPt.x + _tmpA.x * minDist;
          p.pos.z = bodyPt.z + _tmpA.z * minDist;
          p.vel.x += _tmpA.x * 1.4;
          p.vel.z += _tmpA.z * 1.4;
        }
      }

      // Keep inside clearing
      const maxR = 2.75;
      const distR = Math.hypot(p.pos.x, p.pos.z);
      if (distR > maxR) {
        p.pos.x = (p.pos.x / distR) * maxR;
        p.pos.z = (p.pos.z / distR) * maxR;
        p.vel.x *= -0.5;
        p.vel.z *= -0.5;
      }

      p.group.position.copy(p.pos);
      p.group.rotation.copy(p.rot);
      p.group.scale.setScalar(p.scale);
    }

    // Update particles (crumbs, shake water/dust, footfalls)
    for (const p of particles) {
      if (p.life <= 0) continue;
      p.life -= safeDt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 7.4 * safeDt;
      p.pos.addScaledVector(p.vel, safeDt);
      if (p.pos.y < 0.02) p.pos.y = 0.02;
      p.mesh.position.copy(p.pos);
      const frac = p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.1, frac));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = frac * 0.85;
    }
  };

  const update = (elapsedSec: number, dt: number): void => {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    if (reactionFlash > 0) reactionFlash = Math.max(0, reactionFlash - safeDt);
    if (soundAlertTimer > 0) soundAlertTimer = Math.max(0, soundAlertTimer - safeDt);
    if (pushAnimTimer > 0) pushAnimTimer = Math.max(0, pushAnimTimer - safeDt);
    if (throwAnimTimer > 0) throwAnimTimer = Math.max(0, throwAnimTimer - safeDt);
    if (standUpBlend < 1) standUpBlend = Math.min(1, standUpBlend + safeDt * 2.2);

    // Subtle swaying grass animation
    if (meadowGroup.visible) {
      for (let i = 0; i < grassBaseData.length; i += 2) {
        const g = grassBaseData[i];
        const sway = Math.sin(elapsedSec * 1.8 + g.x * 1.2 + g.z) * 0.08;
        _dummy.position.set(g.x, 0, g.z);
        _dummy.rotation.set(g.lean + sway, g.ang, g.lean * 0.5 + sway * 0.6);
        _dummy.scale.set(1, g.s, 1);
        _dummy.updateMatrix();
        grassInst.setMatrixAt(i, _dummy.matrix);
      }
      grassInst.instanceMatrix.needsUpdate = true;
    }

    // Spring-damper physical recoil when poked or startled
    recoilVel += (-28 * recoilOffset - 7.5 * recoilVel) * safeDt;
    recoilOffset += recoilVel * safeDt;
    recoilYawVel += (-24 * recoilYaw - 7.0 * recoilYawVel) * safeDt;
    recoilYaw += recoilYawVel * safeDt;

    if (currentConfig.ragdollEnabled) {
      stepRagdoll(safeDt);
      applyExpression(reactionFlash > 0 ? 'alert' : currentConfig.expression, elapsedSec, safeDt);
      stepPropsPhysics(safeDt);
      return;
    }

    const anim: BearAnimationId = currentConfig.animation;
    const j = currentConfig.joints;
    const breathRate = soundAlertTimer > 0 || anim === 'climb' ? 4.2 : 1.65;
    const breath = Math.sin(elapsedSec * breathRate);

    // Smooth locomotion steering around the clearing (avoiding obstacles!)
    if (anim === 'walk' || anim === 'run' || anim === 'crawl') {
      const targetSpeed = anim === 'run' ? 1.0 : anim === 'crawl' ? 0.28 : 0.44;
      const turnRate = anim === 'run' ? 0.65 : anim === 'crawl' ? 0.26 : 0.36;
      locomotionYaw += turnRate * safeDt;
      const orbitR = anim === 'run' ? 0.92 : anim === 'crawl' ? 0.45 : 0.66;
      const tx = Math.sin(locomotionYaw) * orbitR;
      const tz = Math.cos(locomotionYaw) * orbitR - 0.1;
      locomotionX = THREE.MathUtils.damp(locomotionX, tx, 2.5 * targetSpeed + 1.5, safeDt);
      locomotionZ = THREE.MathUtils.damp(locomotionZ, tz, 2.5 * targetSpeed + 1.5, safeDt);
    } else if (anim !== 'climb') {
      locomotionX = THREE.MathUtils.damp(locomotionX, 0, 2.8, safeDt);
      locomotionZ = THREE.MathUtils.damp(locomotionZ, 0, 2.8, safeDt);
      locomotionYaw = THREE.MathUtils.damp(locomotionYaw, 0, 2.8, safeDt);
    }

    let faceYaw = anim === 'walk' || anim === 'run' || anim === 'crawl' ? locomotionYaw + Math.PI * 0.5 : 0;
    let rootY = 0;

    // Reset clean neutral zero-gap quadruped stance (all 4 paws flush on Y = 0.00!)
    hips.position.set(0, 0.80 + breath * 0.008, -0.44);
    hips.rotation.set(0, 0, 0);
    spine.rotation.set(0, 0, 0);
    chest.rotation.set(0, 0, 0);
    neck.rotation.set(0, 0, 0);
    head.rotation.set(0, 0, 0);
    jawPivot.rotation.set(0, 0, 0);
    tonguePivot.rotation.set(0, 0, 0);
    if (torsoMesh.morphTargetInfluences) {
      torsoMesh.morphTargetInfluences[0] = breath;
      torsoMesh.morphTargetInfluences[1] = 0;
    }
    tailPivot.rotation.set(0.1, Math.sin(elapsedSec * 2.2) * 0.08, 0);

    leftArm.shoulder.rotation.set(0, 0, 0);
    leftArm.elbow.rotation.set(0, 0, 0);
    leftArm.paw.rotation.set(0, 0, 0);
    rightArm.shoulder.rotation.set(0, 0, 0);
    rightArm.elbow.rotation.set(0, 0, 0);
    rightArm.paw.rotation.set(0, 0, 0);
    leftLeg.hip.rotation.set(0, 0, 0);
    leftLeg.knee.rotation.set(0, 0, 0);
    leftLeg.foot.rotation.set(0, 0, 0);
    rightLeg.hip.rotation.set(0, 0, 0);
    rightLeg.knee.rotation.set(0, 0, 0);
    rightLeg.foot.rotation.set(0, 0, 0);

    // Subtle ear awareness swivel toward cursor or sounds
    const earSwivel = soundAlertTimer > 0 ? 0.35 : Math.sin(elapsedSec * 1.4) * 0.05;
    earPivots[0].rotation.set(-0.18 + earSwivel * 0.4, 0.32 + smoothedLook.x * 0.25, -0.35 - earSwivel * 0.2);
    earPivots[1].rotation.set(-0.18 + earSwivel * 0.4, -0.32 + smoothedLook.x * 0.25, 0.35 + earSwivel * 0.2);

    if (anim === 'idle') {
      const weightShift = Math.sin(elapsedSec * 0.85) * 0.02;
      hips.position.x = weightShift;
      hips.rotation.z = -weightShift * 0.5;
      head.rotation.y = smoothedLook.x * 0.32 + Math.sin(elapsedSec * 0.55) * 0.08;
      head.rotation.x = -smoothedLook.y * 0.2 + Math.sin(elapsedSec * 0.4) * 0.04;
      neck.rotation.y = smoothedLook.x * 0.14;
    } else if (anim === 'walk') {
      const s = elapsedSec * 4.2;
      const swing = 0.32;
      leftArm.shoulder.rotation.x = Math.sin(s) * swing;
      leftArm.elbow.rotation.x = -Math.max(0, -Math.cos(s)) * 0.28;
      leftArm.paw.rotation.x = Math.max(0, -Math.cos(s)) * 0.18;
      rightLeg.hip.rotation.x = Math.sin(s + 0.5) * swing;
      rightLeg.knee.rotation.x = Math.max(0, -Math.cos(s + 0.5)) * 0.3;

      rightArm.shoulder.rotation.x = -Math.sin(s) * swing;
      rightArm.elbow.rotation.x = -Math.max(0, Math.cos(s)) * 0.28;
      rightArm.paw.rotation.x = Math.max(0, Math.cos(s)) * 0.18;
      leftLeg.hip.rotation.x = -Math.sin(s + 0.5) * swing;
      leftLeg.knee.rotation.x = Math.max(0, Math.cos(s + 0.5)) * 0.3;

      hips.position.y = 0.79 + Math.abs(Math.sin(s)) * 0.028;
      hips.rotation.z = Math.sin(s) * 0.048;
      chest.rotation.z = -Math.sin(s) * 0.055;
      head.rotation.x = 0.1 - Math.sin(s * 2) * 0.03;

      const stepHalf = Math.floor(s / Math.PI);
      if (stepHalf !== lastStepPhase) {
        lastStepPhase = stepHalf;
        if (currentConfig.soundEnabled) audio.footstep();
        leftArm.paw.getWorldPosition(_tmpA);
        _tmpA.y = 0.03;
        spawnFx(_tmpA, 2, '#9A8B70', 0.42, 0.25);
      }
    } else if (anim === 'run') {
      const s = elapsedSec * 8.1;
      const stride = Math.sin(s);
      const flex = Math.cos(s);
      spine.rotation.x = flex * 0.22;
      chest.rotation.x = flex * 0.16;
      hips.position.y = 0.82 + Math.abs(stride) * 0.11;
      hips.rotation.x = -flex * 0.18;

      leftArm.shoulder.rotation.x = -0.26 + stride * 0.62;
      rightArm.shoulder.rotation.x = -0.26 + Math.sin(s + 0.35) * 0.62;
      leftArm.elbow.rotation.x = -0.4 - Math.max(0, -stride) * 0.4;
      rightArm.elbow.rotation.x = -0.4 - Math.max(0, -Math.sin(s + 0.35)) * 0.4;

      leftLeg.hip.rotation.x = -stride * 0.64;
      rightLeg.hip.rotation.x = -Math.sin(s + 0.35) * 0.64;
      leftLeg.knee.rotation.x = Math.max(0, stride) * 0.48;
      rightLeg.knee.rotation.x = Math.max(0, Math.sin(s + 0.35)) * 0.48;
      head.rotation.x = -0.14 - flex * 0.12;

      const stepHalf = Math.floor(s / Math.PI);
      if (stepHalf !== lastStepPhase) {
        lastStepPhase = stepHalf;
        if (currentConfig.soundEnabled) audio.footstep();
        hips.getWorldPosition(_tmpA);
        _tmpA.y = 0.04;
        spawnFx(_tmpA, 3, '#8C7D65', 0.72, 0.34);
      }
    } else if (anim === 'crawl') {
      // Stealthy low-belly stalking crawl with deeply bent elbows & knees
      const s = elapsedSec * 3.1;
      hips.position.y = 0.50 + Math.abs(Math.sin(s)) * 0.025;
      spine.rotation.x = 0.08;
      neck.rotation.x = 0.25;
      head.rotation.x = -0.16;

      leftArm.shoulder.rotation.set(-0.55 + Math.sin(s) * 0.32, 0, 0.22);
      leftArm.elbow.rotation.x = 0.72;
      rightArm.shoulder.rotation.set(-0.55 - Math.sin(s) * 0.32, 0, -0.22);
      rightArm.elbow.rotation.x = 0.72;

      leftLeg.hip.rotation.set(-0.68 - Math.sin(s) * 0.28, 0.18, 0.2);
      leftLeg.knee.rotation.x = 0.88;
      rightLeg.hip.rotation.set(-0.68 + Math.sin(s) * 0.28, -0.18, -0.2);
      rightLeg.knee.rotation.x = 0.88;
    } else if (anim === 'climb') {
      // Functional gripping climbing cycle against Pine Tree, Rock Cliff, or Timber Wall!
      climbTime += safeDt;
      const cycle = (climbTime % 5.6) / 5.6;
      // 0..0.44 climb up | 0.44..0.58 hold near top looking around | 0.58..1.0 climb down
      const climbFrac =
        cycle < 0.44
          ? cycle / 0.44
          : cycle < 0.58
          ? 1.0
          : 1.0 - (cycle - 0.58) / 0.42;
      const smoothHeight = climbFrac * climbFrac * (3 - 2 * climbFrac);
      const activeMotion = cycle < 0.44 || cycle >= 0.58 ? 1 : 0;

      // Exact surface anchor position & facing angle
      let tx = -2.05;
      let tz = -1.32;
      let targetYaw = Math.PI; // facing -Z toward rear surface
      let maxH = 1.95;
      if (currentConfig.climbTarget === 'rock') {
        tx = 2.05;
        tz = -1.06;
        maxH = 1.65;
      } else if (currentConfig.climbTarget === 'wall') {
        tx = 0.0;
        tz = -2.0;
        maxH = 1.62;
      }
      // Subtle weight shifting side to side as paws alternate grip
      const stepPhase = climbTime * (cycle >= 0.58 ? -5.8 : 6.4) * activeMotion;
      const sway = Math.sin(stepPhase) * 0.085 * activeMotion;
      locomotionX = THREE.MathUtils.damp(locomotionX, tx + sway, 6, safeDt);
      locomotionZ = THREE.MathUtils.damp(locomotionZ, tz, 6, safeDt);
      faceYaw = targetYaw;
      rootY = smoothHeight * maxH;

      // Vertical torso hugging the bark / rock / timber surface
      hips.position.set(0, 0.72, -0.32);
      hips.rotation.x = -1.34;
      spine.rotation.x = -0.10;
      chest.rotation.x = -0.06;
      chest.rotation.z = sway * 0.9;
      neck.rotation.x = 0.55;
      head.rotation.x = cycle >= 0.44 && cycle < 0.58 ? 0.85 : 0.48;
      head.rotation.y =
        cycle >= 0.44 && cycle < 0.58 ? Math.sin(climbTime * 2.5) * 0.42 : Math.sin(stepPhase) * 0.1;

      // Alternating reaching & claw-gripping forelegs wrapping slightly around surface
      const lReach = Math.sin(stepPhase) * activeMotion;
      const rReach = -lReach;
      leftArm.shoulder.rotation.set(0.32 - Math.max(0, lReach) * 0.48, -0.12, 0.24);
      leftArm.elbow.rotation.set(-0.62 + Math.max(0, lReach) * 0.32, 0, -0.1);
      leftArm.paw.rotation.x = 0.58; // Claws pressed firmly into bark/rock!

      rightArm.shoulder.rotation.set(0.32 - Math.max(0, rReach) * 0.48, 0.12, -0.24);
      rightArm.elbow.rotation.set(-0.62 + Math.max(0, rReach) * 0.32, 0, 0.1);
      rightArm.paw.rotation.x = 0.58;

      // Alternating driving hindlegs pushing heavy body weight upward
      leftLeg.hip.rotation.set(0.76 + Math.max(0, rReach) * 0.42, 0.18, 0.18);
      leftLeg.knee.rotation.set(0.62 - Math.max(0, rReach) * 0.28, 0, 0);
      leftLeg.foot.rotation.x = 0.25;

      rightLeg.hip.rotation.set(0.76 + Math.max(0, lReach) * 0.42, -0.18, -0.18);
      rightLeg.knee.rotation.set(0.62 - Math.max(0, lReach) * 0.28, 0, 0);
      rightLeg.foot.rotation.x = 0.25;

      const gripHalf = Math.floor(Math.abs(stepPhase) / Math.PI);
      if (activeMotion && gripHalf !== lastStepPhase) {
        lastStepPhase = gripHalf;
        if (currentConfig.soundEnabled) audio.footstep();
        leftArm.paw.getWorldPosition(_tmpA);
        spawnFx(_tmpA, 2, currentConfig.climbTarget === 'rock' ? '#8C8E88' : '#7A5B3A', 0.45, 0.15);
      }
    } else if (anim === 'stand') {
      hips.position.set(0, 0.74 + breath * 0.015, -0.36);
      hips.rotation.x = -1.24;
      spine.rotation.x = -0.12;
      chest.rotation.x = -0.1;
      neck.rotation.x = 0.52;
      head.rotation.x = 0.7 + Math.sin(elapsedSec * 0.8) * 0.05;
      head.rotation.y = smoothedLook.x * 0.35 + Math.sin(elapsedSec * 0.65) * 0.18;

      leftLeg.hip.rotation.x = 1.24;
      rightLeg.hip.rotation.x = 1.24;
      leftArm.shoulder.rotation.set(0.92, 0, 0.22);
      leftArm.elbow.rotation.set(-0.76, 0, 0);
      rightArm.shoulder.rotation.set(0.92, 0, -0.22);
      rightArm.elbow.rotation.set(-0.76, 0, 0);
    } else if (anim === 'sit') {
      hips.position.set(0, 0.44 + breath * 0.008, -0.32);
      hips.rotation.x = -0.58;
      spine.rotation.x = 0.06;
      chest.rotation.x = 0.05;
      neck.rotation.x = 0.32;
      head.rotation.x = 0.2 + smoothedLook.y * -0.14;
      head.rotation.y = smoothedLook.x * 0.3;

      leftLeg.hip.rotation.set(-0.75, 0.26, 0.2);
      rightLeg.hip.rotation.set(-0.75, -0.26, -0.2);
      leftLeg.knee.rotation.x = 0.9;
      rightLeg.knee.rotation.x = 0.9;
      leftLeg.foot.rotation.x = 0.3;
      rightLeg.foot.rotation.x = 0.3;

      leftArm.shoulder.rotation.set(0.54, 0, 0.14);
      rightArm.shoulder.rotation.set(0.54, 0, -0.14);
      leftArm.elbow.rotation.set(-0.18, 0, 0);
      rightArm.elbow.rotation.set(-0.18, 0, 0);
    } else if (anim === 'lie-down') {
      hips.position.set(0, 0.32 + breath * 0.008, -0.44);
      hips.rotation.x = 0.04;
      neck.rotation.x = 0.22;
      head.rotation.x = 0.12 + breath * 0.02;

      leftArm.shoulder.rotation.set(-1.14, 0, 0.26);
      leftArm.elbow.rotation.set(0.84, 0, 0);
      rightArm.shoulder.rotation.set(-1.14, 0, -0.26);
      rightArm.elbow.rotation.set(0.84, 0, 0);

      leftLeg.hip.rotation.set(-1.02, 0.42, 0.32);
      leftLeg.knee.rotation.set(0.92, 0, 0);
      rightLeg.hip.rotation.set(-1.02, -0.42, -0.32);
      rightLeg.knee.rotation.set(0.92, 0, 0);
    } else if (anim === 'eat') {
      // FIXED TWO-PAW EATING: BOTH paws hold food directly in front of chewing mouth!
      eatPhaseTime += safeDt;
      if (!currentConfig.heldObject) {
        const edible = getProp(currentConfig.selectedObject)?.edible
          ? currentConfig.selectedObject
          : 'salmon';
        grabObject(edible);
      }

      const cycle = (eatPhaseTime % 3.2) / 3.2;
      const lift =
        cycle < 0.22
          ? Math.sin((cycle / 0.22) * Math.PI * 0.5)
          : cycle < 0.72
          ? 1.0
          : cycle < 0.9
          ? 1.0 - (cycle - 0.72) / 0.18
          : 0.0;

      hips.position.set(0, 0.46 + breath * 0.01, -0.32);
      hips.rotation.x = -0.62;
      neck.rotation.x = 0.44 + lift * 0.18;
      head.rotation.x = 0.18 + lift * 0.14;

      leftLeg.hip.rotation.set(-0.74, 0.26, 0.18);
      rightLeg.hip.rotation.set(-0.74, -0.26, -0.18);
      leftLeg.knee.rotation.x = 0.88;
      rightLeg.knee.rotation.x = 0.88;

      // Symmetrical BOTH-PAW cradle bringing food cleanly to the mouth!
      leftArm.shoulder.rotation.set(0.55 - lift * 1.48, -0.28 * lift, 0.16);
      leftArm.elbow.rotation.set(-0.2 - lift * 1.15, -0.14 * lift, 0);
      leftArm.paw.rotation.x = 0.35 * lift;

      rightArm.shoulder.rotation.set(0.55 - lift * 1.48, 0.28 * lift, -0.16);
      rightArm.elbow.rotation.set(-0.2 - lift * 1.15, 0.14 * lift, 0);
      rightArm.paw.rotation.x = 0.35 * lift;

      if (cycle > 0.22 && cycle < 0.72) {
        const chewWave = Math.abs(Math.sin(eatPhaseTime * 9.5));
        jawPivot.rotation.x = 0.08 + chewWave * 0.26;
        tonguePivot.position.z = 0.09 + Math.sin(eatPhaseTime * 9.5) * 0.015;
        head.rotation.z = Math.sin(eatPhaseTime * 4.5) * 0.06;
        if (elapsedSec - lastCrumbTime > 0.24) {
          lastCrumbTime = elapsedSec;
          if (currentConfig.soundEnabled) audio.chew();
          spawnFx(
            _mouthPos,
            2,
            currentConfig.heldObject === 'apple'
              ? '#E0B87A'
              : currentConfig.heldObject === 'honey-jar'
              ? '#F5B82E'
              : '#E89B82',
            0.7,
            0.35
          );
        }
      } else if (cycle >= 0.72 && cycle < 0.88) {
        const gulp = Math.sin(((cycle - 0.72) / 0.16) * Math.PI);
        if (torsoMesh.morphTargetInfluences) {
          torsoMesh.morphTargetInfluences[1] = gulp;
        }
        neck.rotation.x = 0.38 - gulp * 0.18;
        head.rotation.x = 0.08 - gulp * 0.14;
        tonguePivot.rotation.x = 0.18 * gulp;
      }
    } else if (anim === 'roll') {
      // Playful bear full-body side tumble roll on the clearing grass
      rollTime += safeDt;
      const r = (rollTime % 2.4) / 2.4;
      const spin = r * Math.PI * 2;
      hips.position.set(Math.sin(spin) * 0.18, 0.42 + Math.abs(Math.sin(spin)) * 0.1, -0.44);
      hips.rotation.set(0.18, 0, spin);
      spine.rotation.x = 0.22;
      neck.rotation.x = 0.38;
      head.rotation.x = 0.24;

      leftArm.shoulder.rotation.set(-0.92, 0.22, 0.32);
      leftArm.elbow.rotation.x = 0.85;
      rightArm.shoulder.rotation.set(-0.92, -0.22, -0.32);
      rightArm.elbow.rotation.x = 0.85;

      leftLeg.hip.rotation.set(-0.95, 0.2, 0.22);
      leftLeg.knee.rotation.x = 0.95;
      rightLeg.hip.rotation.set(-0.95, -0.2, -0.22);
      rightLeg.knee.rotation.x = 0.95;
    } else if (anim === 'fall') {
      // Airborne fall -> gravity drop -> soft dirt impact cushion -> recovery crouch
      fallTime += safeDt;
      const p = (fallTime % 2.6) / 2.6;
      if (p < 0.45) {
        const drop = p / 0.45;
        rootY = (1 - drop * drop) * 2.15;
        hips.rotation.x = -0.3 + drop * 0.72;
        leftArm.shoulder.rotation.x = -0.95 - Math.sin(drop * 8) * 0.25;
        rightArm.shoulder.rotation.x = -0.85 + Math.sin(drop * 8) * 0.25;
        leftLeg.hip.rotation.x = 0.38 * Math.sin(drop * 9);
        rightLeg.hip.rotation.x = -0.38 * Math.sin(drop * 9);
      } else if (p < 0.6) {
        const sq = Math.sin(((p - 0.45) / 0.15) * Math.PI);
        hips.position.y = 0.80 - sq * 0.36;
        hips.rotation.x = 0.22 * sq;
        if (elapsedSec - lastShakeFx > 0.35) {
          lastShakeFx = elapsedSec;
          if (currentConfig.soundEnabled) audio.footstep();
          hips.getWorldPosition(_tmpA);
          _tmpA.y = 0.04;
          spawnFx(_tmpA, 6, '#9C8D73', 1.5, 0.55);
        }
      } else {
        const rec = (p - 0.6) / 0.4;
        hips.position.y = THREE.MathUtils.lerp(0.55, 0.80, rec);
        head.rotation.x = THREE.MathUtils.lerp(0.28, 0, rec);
      }
    } else if (anim === 'scratch') {
      hips.position.set(0, 0.48, -0.32);
      hips.rotation.x = -0.58;
      neck.rotation.x = 0.34;
      head.rotation.set(0.28, -0.45, -0.35 + Math.sin(elapsedSec * 12.0) * 0.05);
      leftArm.shoulder.rotation.set(0.55, 0, 0.16);
      rightArm.shoulder.rotation.set(0.45, 0, -0.18);
      leftLeg.hip.rotation.set(-0.78, 0.22, 0.18);
      leftLeg.knee.rotation.x = 0.92;
      rightLeg.hip.rotation.set(-1.38 + Math.sin(elapsedSec * 13.0) * 0.24, -0.35, -0.25);
      rightLeg.knee.rotation.x = 0.45 + Math.cos(elapsedSec * 13.0) * 0.22;
      earPivots[1].rotation.z = 0.55 + Math.sin(elapsedSec * 13.0) * 0.18;
    } else if (anim === 'stretch') {
      const st = Math.sin(elapsedSec * 1.1) * 0.5 + 0.5;
      hips.position.set(0, 0.80, -0.46);
      hips.rotation.x = 0.22 + st * 0.16;
      spine.rotation.x = 0.08 + st * 0.06;
      chest.rotation.x = 0.1 + st * 0.1;
      neck.rotation.x = -0.26 - st * 0.22;
      head.rotation.x = -0.2 - st * 0.14;
      jawPivot.rotation.x = st > 0.6 ? Math.sin(((st - 0.6) / 0.4) * Math.PI) * 0.38 : 0;

      leftArm.shoulder.rotation.set(-0.92 - st * 0.2, 0, 0.15);
      leftArm.elbow.rotation.set(0.42, 0, 0);
      rightArm.shoulder.rotation.set(-0.92 - st * 0.2, 0, -0.15);
      rightArm.elbow.rotation.set(0.42, 0, 0);
      leftLeg.hip.rotation.x = -0.16;
      rightLeg.hip.rotation.x = -0.16;
    } else if (anim === 'shake') {
      const w = elapsedSec * 24.0;
      head.rotation.z = Math.sin(w) * 0.36;
      neck.rotation.z = Math.sin(w - 0.5) * 0.26;
      chest.rotation.z = Math.sin(w - 1.1) * 0.2;
      spine.rotation.z = Math.sin(w - 1.7) * 0.16;
      hips.rotation.z = Math.sin(w - 2.2) * 0.12;
      earPivots[0].rotation.z = -0.45 + Math.sin(w + 0.4) * 0.48;
      earPivots[1].rotation.z = 0.45 + Math.sin(w + 0.4) * 0.48;
      jawPivot.rotation.x = 0.08 + Math.abs(Math.sin(w)) * 0.08;
      if (elapsedSec - lastShakeFx > 0.12) {
        lastShakeFx = elapsedSec;
        if (currentConfig.soundEnabled) audio.shake();
        chest.getWorldPosition(_tmpA);
        spawnFx(_tmpA, 4, '#CBD5E1', 2.4, 1.1);
      }
    } else if (anim === 'groom') {
      const g = (elapsedSec % 2.8) / 2.8;
      hips.position.set(0, 0.46, -0.32);
      hips.rotation.x = -0.6;
      leftLeg.hip.rotation.set(-0.74, 0.25, 0.18);
      rightLeg.hip.rotation.set(-0.74, -0.25, -0.18);
      leftLeg.knee.rotation.x = 0.9;
      rightLeg.knee.rotation.x = 0.9;
      leftArm.shoulder.rotation.set(0.54, 0, 0.14);

      const pawUp = Math.sin(Math.min(1, g * 1.4) * Math.PI);
      rightArm.shoulder.rotation.set(0.55 - pawUp * 1.4, 0.22, -0.12);
      rightArm.elbow.rotation.set(-0.2 - pawUp * 1.15, 0.18, 0);
      head.rotation.set(0.28 + Math.sin(elapsedSec * 7.0) * 0.08, -0.24, -0.15);
      jawPivot.rotation.x = 0.12 + Math.abs(Math.sin(elapsedSec * 7.0)) * 0.1;
      tonguePivot.position.z = 0.095 + Math.abs(Math.sin(elapsedSec * 7.0)) * 0.025;
      tonguePivot.rotation.x = 0.22 * pawUp;
    } else if (anim === 'sniff') {
      hips.position.y = 0.76;
      hips.rotation.x = 0.1;
      chest.rotation.x = 0.18;
      neck.rotation.x = 0.45;
      head.rotation.x = 0.25 + Math.sin(elapsedSec * 10.5) * 0.04;
      head.rotation.y = Math.sin(elapsedSec * 2.2) * 0.28;
      if (elapsedSec - lastSniffFx > 0.42) {
        lastSniffFx = elapsedSec;
        if (currentConfig.soundEnabled) audio.sniff();
      }
    } else if (anim === 'jump') {
      const p = (elapsedSec % 1.3) / 1.3;
      if (p < 0.24) {
        const sq = Math.sin((p / 0.24) * Math.PI * 0.5);
        hips.position.y = 0.80 - sq * 0.2;
        hips.rotation.x = sq * 0.18;
        leftLeg.hip.rotation.x = -sq * 0.52;
        rightLeg.hip.rotation.x = -sq * 0.52;
        leftArm.shoulder.rotation.x = -sq * 0.42;
        rightArm.shoulder.rotation.x = -sq * 0.42;
      } else if (p < 0.78) {
        const air = (p - 0.24) / 0.54;
        const arc = Math.sin(air * Math.PI);
        hips.position.y = 0.80 + arc * 0.68;
        hips.rotation.x = -0.22 * Math.cos(air * Math.PI);
        leftArm.shoulder.rotation.x = -0.8 * arc;
        rightArm.shoulder.rotation.x = -0.8 * arc;
        leftLeg.hip.rotation.x = 0.52 * arc;
        rightLeg.hip.rotation.x = 0.52 * arc;
      } else {
        const rec = 1 - (p - 0.78) / 0.22;
        hips.position.y = 0.80 - rec * 0.14;
      }
    }

    bearRoot.position.set(locomotionX, rootY, locomotionZ);
    bearRoot.rotation.set(0, faceYaw, 0);

    // Sound-alert dynamic head snap & ear perk
    if (soundAlertTimer > 0) {
      const alertWeight = Math.min(1, soundAlertTimer / 0.8);
      neck.rotation.y += soundTurnDir * 0.35 * alertWeight;
      head.rotation.y += soundTurnDir * 0.42 * alertWeight;
      head.rotation.x -= 0.16 * alertWeight;
      earPivots[0].rotation.x -= 0.24 * alertWeight;
      earPivots[1].rotation.x -= 0.24 * alertWeight;
    }

    // Playful heavy paw swipe when pushing or throwing an object
    if (pushAnimTimer > 0) {
      const p = Math.sin((pushAnimTimer / 0.5) * Math.PI);
      rightArm.shoulder.rotation.x -= p * 1.15;
      rightArm.elbow.rotation.x -= p * 0.45;
      chest.rotation.x += p * 0.15;
    }
    if (throwAnimTimer > 0) {
      const p = Math.sin((throwAnimTimer / 0.55) * Math.PI);
      rightArm.shoulder.rotation.x -= p * 1.55;
      rightArm.elbow.rotation.x -= p * 0.55;
      chest.rotation.y -= p * 0.25;
      hips.rotation.x -= p * 0.15;
    }

    // Apply independent manual joint controls on top of live physics!
    chest.rotation.x += j.bodyPitch + recoilOffset * 0.2;
    hips.rotation.y += j.bodyYaw + recoilYaw * 0.18;
    spine.rotation.x += j.spineFlex;
    head.rotation.x += j.headPitch - recoilOffset * 0.12;
    head.rotation.y += j.headYaw;
    jawPivot.rotation.x += j.jawOpen;
    leftArm.shoulder.rotation.x += j.leftArmPitch;
    rightArm.shoulder.rotation.x += j.rightArmPitch;
    leftLeg.hip.rotation.x += j.leftLegPitch;
    rightLeg.hip.rotation.x += j.rightLegPitch;
    leftArm.paw.rotation.x += j.leftPawBend;
    rightArm.paw.rotation.x += j.rightPawBend;

    // Smooth ragdoll-to-animation stand-up recovery slerp (no instant pop!)
    if (standUpBlend < 1) {
      const ease = standUpBlend * standUpBlend * (3 - 2 * standUpBlend);
      hips.position.lerpVectors(recoveryHipPos, hips.position, ease);
      recoveryBones.forEach((b, i) => {
        _quatA.copy(b.quaternion);
        b.quaternion.copy(recoveryQuats[i]).slerp(_quatA, ease);
      });
    }

    applyExpression(reactionFlash > 0 ? 'alert' : currentConfig.expression, elapsedSec, safeDt);

    // Keep contact shadow centered directly beneath mid-torso in world space
    spine.getWorldPosition(_tmpA);
    bearShadow.position.set(_tmpA.x, 0.008, _tmpA.z);
    bearShadow.rotation.y = faceYaw;

    stepPropsPhysics(safeDt);
  };

  const dispose = (): void => {
    audio.dispose();
    for (const g of geosToDispose) g.dispose();
    for (const m of matsToDispose) m.dispose();
    for (const t of texsToDispose) t.dispose();
  };

  applyConfig(initialConfig);
  update(0, 1 / 30);

  return {
    root,
    bearRoot,
    meadowGroup,
    bones,
    pickableMeshes,
    applyConfig,
    update,
    setLookTarget,
    grabObject,
    dropObject,
    pushObject,
    throwObject,
    triggerEat,
    reactToSound,
    poke,
    resetAll,
    startDrag,
    moveDrag,
    endDrag,
    getHeldObject: () => currentConfig.heldObject,
    setExportPBRMode,
    dispose,
  };
}
