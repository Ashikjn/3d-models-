import * as THREE from 'three';
import type { GoatAnimationId, GoatCoatId, GoatConfig } from '../types/studio';

export interface GoatController {
  root: THREE.Group;
  applyConfig: (config: GoatConfig) => void;
  update: (elapsedSec: number, dt: number) => void;
  setExportPBRMode: (enabled: boolean) => void;
  dispose: () => void;
}

interface GoatPalette {
  base: string;
  backShade: string;
  belly: string;
  headColor: string;
  neckColor: string;
  legColor: string;
  spot?: string;
  earInner: string;
  muzzle: string;
  hoof: string;
  horn: string;
  udder: string;
  eyeIris: string;
  faceStripe?: string;
  dorsalStripe?: boolean;
  piebald?: boolean;
  boerHood?: boolean;
  hasSocks?: boolean;
}

const GOAT_PALETTES: Record<GoatCoatId, GoatPalette> = {
  saanen: {
    base: '#F3EEE4',
    backShade: '#DDD4C4',
    belly: '#FAF7F1',
    headColor: '#F3EEE4',
    neckColor: '#EFE9DD',
    legColor: '#EAE3D6',
    earInner: '#DFBEB2',
    muzzle: '#C49A92',
    hoof: '#36302B',
    horn: '#B9AE99',
    udder: '#DFB6AB',
    eyeIris: '#D3A648',
  },
  'black-bengal': {
    base: '#282524',
    backShade: '#191716',
    belly: '#342F2C',
    headColor: '#252221',
    neckColor: '#242120',
    legColor: '#221F1E',
    spot: '#6E5038',
    earInner: '#8E6D66',
    muzzle: '#362D2A',
    hoof: '#171413',
    horn: '#423A34',
    udder: '#7A5B56',
    eyeIris: '#C99B3C',
  },
  alpine: {
    base: '#B8895A',
    backShade: '#8E643B',
    belly: '#E3D1B8',
    headColor: '#B58555',
    neckColor: '#A97A4B',
    legColor: '#2A231E',
    spot: '#2D241E',
    earInner: '#D4A89B',
    muzzle: '#2D241E',
    hoof: '#1F1B18',
    horn: '#5C5045',
    udder: '#D4AA9D',
    eyeIris: '#D5A946',
    dorsalStripe: true,
    faceStripe: '#2B221D',
    hasSocks: true,
  },
  boer: {
    base: '#F2ECE1',
    backShade: '#DFD6C5',
    belly: '#FAF6EE',
    headColor: '#8B4527',
    neckColor: '#8E492A',
    legColor: '#EEE7DA',
    earInner: '#C9917E',
    muzzle: '#543528',
    hoof: '#2F2823',
    horn: '#9B8F7C',
    udder: '#DEB5A9',
    eyeIris: '#CFA244',
    boerHood: true,
    faceStripe: '#F2ECE1',
  },
  nubian: {
    base: '#E7D8C2',
    backShade: '#D2C0A6',
    belly: '#F5EDE0',
    headColor: '#7C4B2F',
    neckColor: '#835235',
    legColor: '#D8C5AB',
    spot: '#6E3E26',
    earInner: '#C99A8B',
    muzzle: '#4D3226',
    hoof: '#2A231F',
    horn: '#8D8170',
    udder: '#D6AA9B',
    eyeIris: '#D5A542',
    piebald: true,
  },
  toggenburg: {
    base: '#7D5C43',
    backShade: '#5E422E',
    belly: '#B9A38D',
    headColor: '#76553D',
    neckColor: '#78573F',
    legColor: '#F0EAE0',
    earInner: '#C49B8E',
    muzzle: '#4C3B31',
    hoof: '#28221E',
    horn: '#6B6054',
    udder: '#C8A095',
    eyeIris: '#CFA242',
    faceStripe: '#F2ECE2',
    hasSocks: true,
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
  const t = (u - keys[idx]) / Math.max(1e-6, keys[idx + 1] - keys[idx]);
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
  startPoleNormal?: THREE.Vector3,
  endPoleNormal?: THREE.Vector3
): void {
  geo.computeVertexNormals();
  const nAttr = geo.attributes.normal as THREE.BufferAttribute;
  const stride = radialSegs + 1;
  for (let i = 0; i <= rings; i++) {
    const a = i * stride;
    const b = a + radialSegs;
    const nx = nAttr.getX(a) + nAttr.getX(b);
    const ny = nAttr.getY(a) + nAttr.getY(b);
    const nz = nAttr.getZ(a) + nAttr.getZ(b);
    const inv = 1 / Math.max(1e-6, Math.hypot(nx, ny, nz));
    nAttr.setXYZ(a, nx * inv, ny * inv, nz * inv);
    nAttr.setXYZ(b, nx * inv, ny * inv, nz * inv);
  }
  if (startPoleNormal) {
    for (let j = 0; j < stride; j++) {
      nAttr.setXYZ(j, startPoleNormal.x, startPoleNormal.y, startPoleNormal.z);
    }
  }
  if (endPoleNormal) {
    for (let j = 0; j < stride; j++) {
      const e = rings * stride + j;
      nAttr.setXYZ(e, endPoleNormal.x, endPoleNormal.y, endPoleNormal.z);
    }
  }
  nAttr.needsUpdate = true;
}

function mixHex(a: string, b: string, t: number): string {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  ca.lerp(cb, THREE.MathUtils.clamp(t, 0, 1));
  return `#${ca.getHexString()}`;
}

function createGoatTwoToneGradientMap(): THREE.DataTexture {
  const data = new Uint8Array([212, 212, 212, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** High-res short-hair dairy goat coat texture with anatomical flat-vector shading, directional hair flow & breed markings */
function createGoatTorsoTexture(
  pal: GoatPalette,
  seed: number,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Vertical UV = tc (0 rump -> 1 chest), Horizontal UV = theta (0.25 top spine, 0.75 belly)
  for (let x = 0; x < w; x++) {
    const u = x / w;
    const dBack = Math.min(Math.abs(u - 0.25), 1 - Math.abs(u - 0.25)) * 2;
    let col = pal.base;
    if (dBack < 0.28) {
      col = mixHex(pal.backShade, pal.base, dBack / 0.28);
    } else if (dBack > 0.60) {
      col = mixHex(pal.base, pal.belly, smoothstep01((dBack - 0.60) / 0.26));
    }
    ctx.fillStyle = col;
    ctx.fillRect(x, 0, 1, h);
  }

  // Subtle organic anatomical tonal modeling (rib barrel warmth, shoulder arc, thigh fullness, flank hollow)
  const addSoftShade = (uCenter: number, vCenter: number, ru: number, rv: number, color: string, alpha: number) => {
    for (const shift of [-1, 0, 1]) {
      const cx = (uCenter + shift) * w;
      const cy = vCenter * h;
      if (cx + ru * w < 0 || cx - ru * w > w) continue;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(ru * w, rv * h);
      const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  // Symmetrical flank hollow & upper shoulder/thigh contour shading
  for (const side of [0.04, 0.46]) {
    addSoftShade(side, 0.30, 0.09, 0.11, pal.backShade, 0.24); // rear flank dip
    addSoftShade(side, 0.18, 0.11, 0.12, pal.belly, 0.16); // rounded hip highlight
    addSoftShade(side, 0.56, 0.13, 0.18, pal.belly, 0.14); // ribcage mid-barrel highlight
    addSoftShade(side, 0.78, 0.10, 0.13, pal.backShade, 0.18); // shoulder blade crease
  }
  // Brisket underside warmth
  addSoftShade(0.75, 0.88, 0.20, 0.14, pal.belly, 0.22);

  // Subtle rib contour hints (very soft organic flat-vector planes, not stripes!)
  ctx.strokeStyle = pal.backShade;
  ctx.lineWidth = 5;
  ctx.globalAlpha = 0.08;
  for (let r = 0; r < 4; r++) {
    const ry = h * (0.46 + r * 0.055);
    for (const sSign of [-1, 1]) {
      const cx = w * (0.25 + sSign * 0.24);
      ctx.beginPath();
      ctx.moveTo(cx, ry - 18);
      ctx.quadraticCurveTo(cx + sSign * 14, ry + 18, cx + sSign * 4, ry + 56);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Boer front shoulder & neck collar blend
  if (pal.boerHood) {
    const g = ctx.createLinearGradient(0, h * 0.68, 0, h);
    g.addColorStop(0, 'rgba(139,69,39,0)');
    g.addColorStop(0.55, pal.neckColor);
    g.addColorStop(1, pal.neckColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
  }

  // Subtle Nubian / piebald organic coat patches
  if (pal.piebald && pal.spot) {
    const rng = seededRandom(seed);
    ctx.fillStyle = pal.spot;
    for (let i = 0; i < 11; i++) {
      const cx = w * (0.04 + rng() * 0.92);
      const cy = h * (0.08 + rng() * 0.84);
      const rx = 46 + rng() * 88;
      const ry = 42 + rng() * 102;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, (rng() - 0.5) * 0.6, 0, Math.PI * 2);
      ctx.fill();
      if (cx - rx < 0) {
        ctx.beginPath();
        ctx.ellipse(cx + w, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (cx + rx > w) {
        ctx.beginPath();
        ctx.ellipse(cx - w, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Alpine dorsal stripe
  if (pal.dorsalStripe && pal.spot) {
    ctx.fillStyle = pal.spot;
    ctx.fillRect(w * 0.232, 0, w * 0.036, h);
  }

  // Fine directional flat-vector short-hair coat grain flowing front-to-back & slightly downward
  const fRng = seededRandom(seed + 911);
  ctx.lineCap = 'round';
  for (let i = 0; i < 560; i++) {
    const px = fRng() * w;
    const py = fRng() * h;
    const u = px / w;
    const flowX = u > 0.25 && u < 0.75 ? -1 : 1;
    const len = 18 + fRng() * 34;
    ctx.strokeStyle = i % 3 === 0 ? pal.belly : pal.backShade;
    ctx.globalAlpha = i % 3 === 0 ? 0.14 : 0.16;
    ctx.lineWidth = 1.6 + fRng() * 1.4;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + flowX * (4 + fRng() * 6), py - len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/** High-res head coat texture with sculpted nasal bridge light, eye-ring contour, subtle lip/muzzle tint & breed facial stripes */
function createGoatHeadTexture(
  pal: GoatPalette,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = pal.headColor;
  ctx.fillRect(0, 0, w, h);

  // Darker crown/poll between horn bases
  const crown = ctx.createRadialGradient(w * 0.5, h * 0.18, 18, w * 0.5, h * 0.28, 220);
  crown.addColorStop(0, mixHex(pal.headColor, pal.backShade, 0.52));
  crown.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = crown;
  ctx.fillRect(0, 0, w, h * 0.65);

  // Gentle pale nasal bridge plane highlight for crisp 3D wedge read
  const bridge = ctx.createLinearGradient(w * 0.42, 0, w * 0.58, 0);
  bridge.addColorStop(0, 'rgba(255,255,255,0)');
  bridge.addColorStop(0.5, pal.belly);
  bridge.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 0.20;
  ctx.fillStyle = bridge;
  ctx.fillRect(w * 0.42, h * 0.20, w * 0.16, h * 0.58);
  ctx.globalAlpha = 1;

  // Cheekbone & orbital socket soft shading
  for (const s of [-1, 1]) {
    const orb = ctx.createRadialGradient(w * (0.5 + s * 0.27), h * 0.40, 8, w * (0.5 + s * 0.27), h * 0.40, 62);
    orb.addColorStop(0, mixHex(pal.headColor, pal.backShade, 0.42));
    orb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, w, h);
  }

  if (pal.faceStripe) {
    ctx.fillStyle = pal.faceStripe;
    if (pal.boerHood) {
      ctx.beginPath();
      ctx.moveTo(w * 0.43, h * 0.16);
      ctx.quadraticCurveTo(w * 0.5, h * 0.14, w * 0.57, h * 0.16);
      ctx.lineTo(w * 0.54, h * 0.86);
      ctx.lineTo(w * 0.46, h * 0.86);
      ctx.closePath();
      ctx.fill();
    } else {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(w * (0.5 + s * 0.16), h * 0.20);
        ctx.quadraticCurveTo(w * (0.5 + s * 0.22), h * 0.48, w * (0.5 + s * 0.11), h * 0.84);
        ctx.lineTo(w * (0.5 + s * 0.06), h * 0.84);
        ctx.quadraticCurveTo(w * (0.5 + s * 0.14), h * 0.48, w * (0.5 + s * 0.10), h * 0.20);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Soft shaded muzzle tip blending smoothly into skin pad
  const muz = ctx.createRadialGradient(w * 0.5, h * 0.90, 12, w * 0.5, h * 0.90, 108);
  muz.addColorStop(0, pal.muzzle);
  muz.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = muz;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  // Subtle fine facial hair texture
  const rng = seededRandom(7321);
  ctx.strokeStyle = pal.backShade;
  ctx.globalAlpha = 0.12;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 160; i++) {
    const px = rng() * w;
    const py = rng() * h;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + (px < w * 0.5 ? -3 : 3), py + 12 + rng() * 14);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/** Leg coat texture with subtle tendon shading, optional breed socks & crisp coronary band above hooves */
function createGoatLegTexture(
  pal: GoatPalette,
  maxAniso: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, h);
  if (pal.hasSocks) {
    g.addColorStop(0.0, pal.base);
    g.addColorStop(0.42, pal.base);
    g.addColorStop(0.54, pal.legColor);
    g.addColorStop(0.89, pal.legColor);
  } else {
    g.addColorStop(0.0, pal.base);
    g.addColorStop(0.48, mixHex(pal.base, pal.legColor, 0.55));
    g.addColorStop(0.87, pal.legColor);
  }
  g.addColorStop(0.93, mixHex(pal.legColor, pal.hoof, 0.55));
  g.addColorStop(0.97, pal.hoof);
  g.addColorStop(1.0, pal.hoof);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle front/rear tendon shading along leg shaft
  const tShade = ctx.createLinearGradient(0, 0, w, 0);
  tShade.addColorStop(0.0, pal.backShade);
  tShade.addColorStop(0.24, 'rgba(0,0,0,0)');
  tShade.addColorStop(0.50, pal.belly);
  tShade.addColorStop(0.76, 'rgba(0,0,0,0)');
  tShade.addColorStop(1.0, pal.backShade);
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = tShade;
  ctx.fillRect(0, 0, w, h * 0.90);

  // Fine vertical short-hair strokes
  const rng = seededRandom(5109);
  ctx.strokeStyle = pal.backShade;
  ctx.globalAlpha = 0.12;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 120; i++) {
    const px = rng() * w;
    const py = rng() * h * 0.88;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, py + 16 + rng() * 24);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/** Crisp amber iris texture with delicate golden radial fiber warmth */
function createGoatIrisTexture(irisHex: string): THREE.CanvasTexture {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const c = new THREE.Color(irisHex);
  const darkEdge = `#${c.clone().multiplyScalar(0.52).getHexString()}`;
  const warmMid = `#${c.clone().lerp(new THREE.Color('#F5DA8A'), 0.25).getHexString()}`;

  const g = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.08, s * 0.5, s * 0.5, s * 0.5);
  g.addColorStop(0.0, warmMid);
  g.addColorStop(0.68, irisHex);
  g.addColorStop(1.0, darkEdge);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-detail sculpted dairy doe torso matching the Subdivision Level 1 wireframe reference:
 * - Deep, smooth barrel-shaped belly curving cleanly up toward rear flank/udder
 * - Smooth gently-arched rump croup, soft lumbar line & rounded shoulder transition
 * - Deep sturdy brisket/chest flowing straight into the thick upright neck
 * - Integrated rib barrel fullness, subtle flank crease & dorsal spine contour
 */
function createGoatTorsoGeo(isKid: boolean): THREE.BufferGeometry {
  const rings = 48;
  const radialSegs = 36;
  const stride = radialSegs + 1;
  const zStart = isKid ? -0.34 : -0.47;
  const totalLen = isKid ? 0.68 : 0.91;

  const keys = [0.0, 0.08, 0.20, 0.34, 0.50, 0.66, 0.80, 0.91, 1.0];
  const rxKeys = isKid
    ? [0.022, 0.098, 0.128, 0.138, 0.142, 0.130, 0.114, 0.090, 0.024]
    : [0.028, 0.126, 0.168, 0.194, 0.206, 0.184, 0.158, 0.124, 0.032];
  const yTopKeys = isKid
    ? [0.032, 0.104, 0.128, 0.124, 0.118, 0.120, 0.122, 0.098, 0.028]
    : [0.036, 0.142, 0.186, 0.182, 0.172, 0.170, 0.178, 0.140, 0.026];
  const yBotKeys = isKid
    ? [-0.014, -0.068, -0.108, -0.138, -0.146, -0.132, -0.104, -0.066, -0.016]
    : [-0.018, -0.088, -0.142, -0.204, -0.228, -0.212, -0.162, -0.102, -0.022];

  const positions = new Float32Array((rings + 1) * stride * 3);
  const uvs = new Float32Array((rings + 1) * stride * 2);
  const skinIndices = new Uint16Array((rings + 1) * stride * 4);
  const skinWeights = new Float32Array((rings + 1) * stride * 4);

  const boneStops = [0.24, 0.56, 0.82, 1.0];

  for (let i = 0; i <= rings; i++) {
    const tc = i / rings;
    const z = zStart + tc * totalLen;
    const rx = sampleKeyedProfile(keys, rxKeys, tc, 0.010);
    const yTop = sampleKeyedProfile(keys, yTopKeys, tc);
    const yBot = sampleKeyedProfile(keys, yBotKeys, tc);
    const cy = 0.5 * (yTop + yBot);
    const ryHalf = Math.max(0.010, 0.5 * (yTop - yBot));
    const pole = i === 0 || i === rings;

    const isFlankHollow = !isKid
      ? smoothstep01((tc - 0.18) / 0.08) * (1 - smoothstep01((tc - 0.34) / 0.10))
      : 0;
    const isShoulder = smoothstep01((tc - 0.66) / 0.12) * (1 - smoothstep01((tc - 0.88) / 0.10));
    const isHip = smoothstep01((tc - 0.10) / 0.09) * (1 - smoothstep01((tc - 0.28) / 0.10));
    const isBrisket = smoothstep01((tc - 0.72) / 0.12) * (1 - smoothstep01((tc - 0.94) / 0.08));

    const rawW = [0, 0, 0, 0];
    if (tc <= boneStops[0]) rawW[0] = 1;
    else if (tc <= boneStops[1]) {
      const s = smoothstep01((tc - boneStops[0]) / (boneStops[1] - boneStops[0]));
      rawW[0] = 1 - s;
      rawW[1] = s;
    } else if (tc <= boneStops[2]) {
      const s = smoothstep01((tc - boneStops[1]) / (boneStops[2] - boneStops[1]));
      rawW[1] = 1 - s;
      rawW[2] = s;
    } else {
      const s = smoothstep01((tc - boneStops[2]) / (boneStops[3] - boneStops[2]));
      rawW[2] = 1 - s;
      rawW[3] = s;
    }

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);

      // Gentle flank crease & deep smooth barrel belly matching the Subdivision Level 1 doe!
      const upperFlank = Math.max(0, sT - 0.10) * Math.abs(cT);
      const flankScale = 1 - 0.08 * isFlankHollow * upperFlank;
      const barrelWidening = sT < 0.05
        ? 1 + 0.10 * Math.max(0, 0.05 - sT) * smoothstep01((tc - 0.24) / 0.22) * (1 - smoothstep01((tc - 0.68) / 0.20))
        : 1;
      const shoulderHip = 1 + 0.055 * isShoulder * Math.abs(cT) + 0.050 * isHip * Math.abs(cT);
      const brisketDrop = sT < -0.35 ? 0.018 * isBrisket * Math.pow((-sT - 0.35) / 0.65, 1.4) : 0;

      // Subtle flatter upper back plane near loin/croup for realistic anatomical silhouette
      const backFlat = sT > 0.78 ? -0.008 * Math.pow((sT - 0.78) / 0.22, 1.6) * (1 - isShoulder * 0.6) : 0;
      const spinePeak = sT > 0.74 ? 0.010 * Math.pow((sT - 0.74) / 0.26, 2.0) * (isShoulder + isHip * 0.7) : 0;

      const x = pole ? 0.004 * cT : cT * rx * flankScale * barrelWidening * shoulderHip;
      const y = pole ? cy + 0.004 * sT : cy + sT * ryHalf + spinePeak + backFlat - brisketDrop;

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = tc;

      skinIndices[idx * 4] = 0;
      skinIndices[idx * 4 + 1] = 1;
      skinIndices[idx * 4 + 2] = 2;
      skinIndices[idx * 4 + 3] = 3;

      const ws = rawW[0] + rawW[1] + rawW[2] + rawW[3];
      skinWeights[idx * 4] = rawW[0] / ws;
      skinWeights[idx * 4 + 1] = rawW[1] / ws;
      skinWeights[idx * 4 + 2] = rawW[2] / ws;
      skinWeights[idx * 4 + 3] = rawW[3] / ws;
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
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  stitchCylindricalNormals(geo, rings, radialSegs, new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, 1));
  return geo;
}

/**
 * Thicker, gracefully sweeping upright goat neck matching the new Subdivision Level 1 reference:
 * Wide flared base blending deeply into chest & shoulders, subtle throat keel/dewlap ridge,
 * refining smoothly into the throatlatch directly behind the jaw & skull.
 */
function createGoatNeckGeo(isKid: boolean): THREE.BufferGeometry {
  const rings = 28;
  const radialSegs = 28;
  const stride = radialSegs + 1;

  const p0 = new THREE.Vector3(0, isKid ? -0.04 : -0.07, isKid ? -0.09 : -0.14);
  const p1 = new THREE.Vector3(0, isKid ? 0.10 : 0.12, isKid ? 0.06 : 0.10);
  const p2 = new THREE.Vector3(0, isKid ? 0.23 : 0.29, isKid ? 0.16 : 0.22);
  const p3 = new THREE.Vector3(0, isKid ? 0.31 : 0.39, isKid ? 0.22 : 0.28);
  const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3);

  const rxKeys = [0.0, 0.22, 0.48, 0.76, 1.0];
  const rxVals = isKid
    ? [0.104, 0.088, 0.072, 0.058, 0.052]
    : [0.152, 0.128, 0.098, 0.078, 0.068];
  const ryVals = isKid
    ? [0.128, 0.106, 0.086, 0.070, 0.062]
    : [0.186, 0.152, 0.118, 0.094, 0.082];

  const positions = new Float32Array((rings + 1) * stride * 3);
  const uvs = new Float32Array((rings + 1) * stride * 2);

  const upRef = new THREE.Vector3(1, 0, 0);
  const center = new THREE.Vector3();
  const tang = new THREE.Vector3();
  const nrm = new THREE.Vector3();

  for (let i = 0; i <= rings; i++) {
    const tc = i / rings;
    curve.getPoint(tc, center);
    curve.getTangent(tc, tang).normalize();
    nrm.crossVectors(tang, upRef).normalize();

    const pole = i === 0 || i === rings;
    const rx = pole ? 0.005 : sampleKeyedProfile(rxKeys, rxVals, tc);
    const ry = pole ? 0.005 : sampleKeyedProfile(rxKeys, ryVals, tc);
    const dewlapFactor = smoothstep01(tc / 0.25) * (1 - smoothstep01((tc - 0.65) / 0.25));

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);

      // Subtle muscular side flattening & gentle ventral throat keel (dewlap line)
      const throatKeel = sT > 0.65 ? 0.012 * dewlapFactor * Math.pow((sT - 0.65) / 0.35, 1.8) : 0;
      const napeCrest = sT < -0.72 ? 0.007 * dewlapFactor * Math.pow((-sT - 0.72) / 0.28, 1.6) : 0;
      const xScale = 1 - 0.04 * Math.abs(cT) * dewlapFactor;

      const x = center.x + cT * rx * xScale;
      const y = center.y + nrm.y * (sT * ry + throatKeel - napeCrest);
      const z = center.z + nrm.z * (sT * ry + throatKeel - napeCrest);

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
  geo.setIndex(indices);
  stitchCylindricalNormals(geo, rings, radialSegs);
  return geo;
}

/**
 * High-detail sculpted goat head matching the Subdivision Level 1 wireframe reference:
 * Fuller cranium, crisp angled wedge nasal bridge, gentle supraorbital brow ridge,
 * subtle cheek/zygomatic fullness, rounded bilobed muzzle & tucked crisp lower jawline.
 */
function createGoatHeadGeo(isKid: boolean): THREE.BufferGeometry {
  const rings = 36;
  const radialSegs = 32;
  const stride = radialSegs + 1;
  const zStart = isKid ? -0.095 : -0.118;
  const totalLen = isKid ? 0.275 : 0.368;

  const keys = [0.0, 0.14, 0.28, 0.44, 0.62, 0.78, 0.91, 1.0];
  const rxKeys = isKid
    ? [0.012, 0.076, 0.092, 0.084, 0.062, 0.048, 0.036, 0.012]
    : [0.015, 0.090, 0.110, 0.098, 0.070, 0.054, 0.042, 0.014];
  const yTopKeys = isKid
    ? [0.02, 0.092, 0.110, 0.088, 0.046, 0.014, -0.010, -0.028]
    : [0.024, 0.116, 0.136, 0.110, 0.052, 0.010, -0.022, -0.044];
  const yBotKeys = isKid
    ? [-0.01, -0.064, -0.080, -0.078, -0.068, -0.060, -0.050, -0.036]
    : [-0.012, -0.084, -0.108, -0.104, -0.092, -0.078, -0.064, -0.052];

  const positions = new Float32Array((rings + 1) * stride * 3);
  const uvs = new Float32Array((rings + 1) * stride * 2);

  for (let i = 0; i <= rings; i++) {
    const tc = i / rings;
    const z = zStart + tc * totalLen;
    const rx = sampleKeyedProfile(keys, rxKeys, tc, 0.008);
    const yTop = sampleKeyedProfile(keys, yTopKeys, tc);
    const yBot = sampleKeyedProfile(keys, yBotKeys, tc);
    const cy = 0.5 * (yTop + yBot);
    const ryHalf = Math.max(0.008, 0.5 * (yTop - yBot));
    const pole = i === 0 || i === rings;

    const brow = smoothstep01((tc - 0.24) / 0.10) * (1 - smoothstep01((tc - 0.42) / 0.10));
    const cheek = smoothstep01((tc - 0.30) / 0.12) * (1 - smoothstep01((tc - 0.56) / 0.14));
    const muzzleLobe = smoothstep01((tc - 0.80) / 0.10) * (1 - smoothstep01((tc - 0.96) / 0.04));

    for (let j = 0; j <= radialSegs; j++) {
      const uRad = j / radialSegs;
      const theta = uRad * Math.PI * 2;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);

      // Subtle brow shelf, rounded zygomatic cheekbone, flat crisp nasal bridge & soft bilobed muzzle
      const browBump = sT > 0.28 && sT < 0.72 ? 0.013 * brow * Math.abs(cT) : 0;
      const cheekSwell = sT > -0.35 && sT < 0.15 ? 0.009 * cheek * Math.abs(cT) : 0;
      const muzzleFlare = 0.007 * muzzleLobe * Math.abs(cT);
      const philtrumDip = muzzleLobe > 0 && Math.abs(cT) < 0.22 && sT > -0.3 && sT < 0.35
        ? -0.004 * muzzleLobe * (1 - Math.abs(cT) / 0.22)
        : 0;
      const bridgeFlat = tc > 0.45 && tc < 0.82 && sT > 0.78
        ? -0.004 * Math.pow((sT - 0.78) / 0.22, 1.5)
        : 0;

      const x = pole ? 0.003 * cT : cT * (rx + browBump + cheekSwell + muzzleFlare);
      const y = pole ? cy + 0.003 * sT : cy + sT * ryHalf + bridgeFlat;

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z + philtrumDip;

      const u = THREE.MathUtils.clamp(0.5 + x / (isKid ? 0.195 : 0.238), 0.02, 0.98);
      const v = THREE.MathUtils.clamp(0.55 - (y + z * 0.18) / (isKid ? 0.225 : 0.285), 0.02, 0.98);
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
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
  geo.setIndex(indices);
  stitchCylindricalNormals(geo, rings, radialSegs, new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -0.32, 0.95).normalize());
  return geo;
}

/** Smooth 3D concave cupped upright goat ear (not a flat slab!) matching the reference silhouette */
function createGoatEarGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.024, -0.010);
  shape.quadraticCurveTo(-0.044, 0.046, -0.020, 0.098);
  shape.quadraticCurveTo(-0.002, 0.126, 0.018, 0.100);
  shape.quadraticCurveTo(0.042, 0.048, 0.024, -0.010);
  shape.quadraticCurveTo(0.0, -0.022, -0.024, -0.010);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.center();

  // Gently cup the ear forward along its vertical & horizontal axes for natural 3D hollow
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = x / 0.036;
    const ny = (y + 0.06) / 0.13;
    const cupZ = (nx * nx) * 0.016 * (1 - ny * 0.35) - Math.pow(Math.max(0, ny - 0.15), 2) * 0.010;
    const taper = 1 - THREE.MathUtils.clamp((ny - 0.65) * 0.7, 0, 0.45);
    pos.setXYZ(i, x, y, z * taper + cupZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Smooth bilobed dairy goat udder with subtle central suspensory cleft & rounded rear attachment */
function createGoatUdderGeo(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.125, 28, 20);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(x) / 0.125;
    const ny = y / 0.125; // -1 bottom, +1 top

    // Subtle twin-lobed contour + soft central cleft on bottom half
    const cleft = ny < 0.25 ? Math.exp(-ax * ax * 18) * (0.25 - ny) * 0.022 : 0;
    const lobeBulge = Math.sin(Math.min(1, ax) * Math.PI * 0.9) * (ny < 0.2 ? 0.014 : 0.004);
    // Taper slightly wider near the belly top for seamless attachment
    const topFlare = ny > 0 ? 1 + ny * 0.22 : 1 - (-ny) * 0.12;
    const zCurve = ny < 0 ? z * 0.96 + 0.010 * (-ny) : z * 1.12;

    pos.setXYZ(
      i,
      x * (0.94 * topFlare) + Math.sign(x) * lobeBulge,
      y * 0.94 + cleft,
      zCurve * 1.04
    );
  }
  geo.computeVertexNormals();
  return geo;
}

/** Smooth tapered curved teat with slight forward cant matching the dairy goat reference */
function createGoatTeatGeo(): THREE.BufferGeometry {
  const rings = 10;
  const segs = 12;
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0.012, 0),
    new THREE.Vector3(0, -0.026, 0.006),
    new THREE.Vector3(0, -0.064, 0.018)
  );
  const geo = new THREE.TubeGeometry(curve, rings, 0.019, segs, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const c = curve.getPoint(t);
    // Plump wide base smoothly tapering to soft rounded teat tip
    const rScale = t < 0.85 ? 1.08 - t * 0.56 : 0.60 * (1 - smoothstep01((t - 0.85) / 0.15) * 0.88);
    for (let j = 0; j <= segs; j++) {
      const idx = i * (segs + 1) + j;
      if (idx >= pos.count) continue;
      pos.setXYZ(
        idx,
        c.x + (pos.getX(idx) - c.x) * rScale,
        c.y + (pos.getY(idx) - c.y) * rScale,
        c.z + (pos.getZ(idx) - c.z) * rScale
      );
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Slender athletic goat leg matching the Subdivision Level 1 wireframe reference:
 * Fuller tapered forearm / thigh & gaskin muscle, crisp bony carpal knee / angled hind hock,
 * Achilles tendon groove, slender cannon bone, fetlock swell & forward-sloping pastern.
 * Closed rounded dome top tucked strictly inside torso.
 */
function createGoatLimbGeo(isFront: boolean, isLeft: boolean, isKid: boolean): THREE.BufferGeometry {
  const rings = 38;
  const radialSegs = 24;
  const stride = radialSegs + 1;
  const sideSign = isLeft ? 1 : -1;

  const yKeys = [0.0, 0.05, 0.16, 0.34, 0.50, 0.64, 0.80, 0.90, 1.0];
  const yVals = isKid
    ? [0.08, 0.05, 0.01, -0.09, -0.19, -0.27, -0.34, -0.375, -0.398]
    : [0.13, 0.09, 0.02, -0.13, -0.27, -0.36, -0.50, -0.555, -0.598];

  const rxVals = isKid
    ? (isFront
        ? [0.006, 0.030, 0.042, 0.032, 0.024, 0.021, 0.017, 0.020, 0.016]
        : [0.006, 0.036, 0.050, 0.038, 0.026, 0.021, 0.017, 0.020, 0.016])
    : (isFront
        ? [0.008, 0.042, 0.064, 0.048, 0.034, 0.027, 0.022, 0.026, 0.021]
        : [0.008, 0.050, 0.078, 0.058, 0.038, 0.028, 0.022, 0.026, 0.021]);

  const rzVals = isKid
    ? (isFront
        ? [0.006, 0.035, 0.048, 0.036, 0.027, 0.023, 0.019, 0.022, 0.018]
        : [0.006, 0.042, 0.064, 0.046, 0.032, 0.025, 0.019, 0.022, 0.018])
    : (isFront
        ? [0.008, 0.052, 0.082, 0.058, 0.040, 0.033, 0.026, 0.031, 0.026]
        : [0.008, 0.064, 0.106, 0.074, 0.048, 0.036, 0.026, 0.031, 0.026]);

  // Crisp dairy goat hind-leg hock zigzag vs sleek slightly-angled front pastern
  const zShift = isKid
    ? (isFront
        ? [0.0, 0.0, 0.0, -0.004, 0.002, 0.006, 0.002, 0.010, 0.020]
        : [0.0, -0.006, -0.014, -0.034, -0.052, -0.060, -0.036, -0.024, -0.012])
    : (isFront
        ? [0.0, 0.0, 0.0, -0.008, 0.002, 0.008, 0.002, 0.014, 0.028]
        : [0.0, -0.010, -0.024, -0.054, -0.086, -0.098, -0.060, -0.040, -0.020]);

  const xInward = [
    (isKid ? -0.036 : -0.056) * sideSign,
    (isKid ? -0.024 : -0.038) * sideSign,
    (isKid ? -0.010 : -0.016) * sideSign,
    0.0,
    0.0,
    0.0,
    0.0,
    0.0,
    0.0,
  ];

  const positions = new Float32Array((rings + 1) * stride * 3);
  const uvs = new Float32Array((rings + 1) * stride * 2);
  const skinIndices = new Uint16Array((rings + 1) * stride * 4);
  const skinWeights = new Float32Array((rings + 1) * stride * 4);

  for (let i = 0; i <= rings; i++) {
    const tc = i / rings;
    const y = sampleKeyedProfile(yKeys, yVals, tc);
    const rx = sampleKeyedProfile(yKeys, rxVals, tc, 0.004);
    const rz = sampleKeyedProfile(yKeys, rzVals, tc, 0.004);
    const cz = sampleKeyedProfile(yKeys, zShift, tc);
    const cx = sampleKeyedProfile(yKeys, xInward, tc);

    // Subtle Achilles tendon hollow above hock (hind legs) & bony front knee ridge
    const hockTendon = !isFront ? smoothstep01((tc - 0.36) / 0.12) * (1 - smoothstep01((tc - 0.56) / 0.10)) : 0;
    const kneeCap = isFront ? smoothstep01((tc - 0.54) / 0.08) * (1 - smoothstep01((tc - 0.70) / 0.08)) : 0;

    let b0 = 0;
    let b1 = 1;
    let w1 = 0;
    if (tc < 0.44) {
      b0 = 0;
      b1 = 1;
      w1 = smoothstep01((tc - 0.16) / 0.28);
    } else if (tc < 0.80) {
      b0 = 1;
      b1 = 2;
      w1 = smoothstep01((tc - 0.54) / 0.26);
    } else {
      b0 = 2;
      b1 = 3;
      w1 = smoothstep01((tc - 0.80) / 0.16);
    }
    const w0 = 1 - w1;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);
      const tendonPinch = hockTendon * Math.abs(cT) > 0 && sT < -0.15 ? 0.14 * hockTendon * (-sT) : 0;
      const kneeBump = kneeCap > 0 && sT > 0.65 ? 0.005 * kneeCap * ((sT - 0.65) / 0.35) : 0;
      const idx = i * stride + j;
      positions[idx * 3] = cx + cT * rx * (1 - tendonPinch);
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = cz + sT * rz + kneeBump;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - tc;

      skinIndices[idx * 4] = b0;
      skinIndices[idx * 4 + 1] = b1;
      skinIndices[idx * 4 + 2] = 0;
      skinIndices[idx * 4 + 3] = 0;

      skinWeights[idx * 4] = w0;
      skinWeights[idx * 4 + 1] = w1;
      skinWeights[idx * 4 + 2] = 0;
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
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  stitchCylindricalNormals(geo, rings, radialSegs, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0));
  return geo;
}

/** Crisp sculpted split cloven goat hoof toe (half-hoof, mirrored left & right for realistic V-cleft!) */
function createClovenHoofToeGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.0115, 0.0);
  shape.lineTo(0.0115, 0.0);
  shape.lineTo(0.0108, 0.048);
  shape.quadraticCurveTo(0.0, 0.060, -0.0108, 0.048);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.040,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > 0.014) {
      const t = THREE.MathUtils.clamp((y - 0.014) / 0.028, 0, 1);
      pos.setZ(i, z - t * 0.018);
    }
  }
  geo.computeBoundingBox();
  const minY = geo.boundingBox!.min.y;
  geo.translate(0, -minY, -0.020);
  geo.computeVertexNormals();
  return geo;
}

/** Classic short upward-curled J-hook goat tail matching the Subdivision Level 1 wireframe reference! */
function createGoatTailGeo(isKid: boolean): THREE.BufferGeometry {
  const rings = 18;
  const radialSegs = 14;
  const stride = radialSegs + 1;
  const s = isKid ? 0.72 : 1.0;

  // Starts slightly inside rump, sweeps out backward then curls distinctly upward!
  const curve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0, 0.0, 0.02 * s),
    new THREE.Vector3(0, -0.004 * s, -0.065 * s),
    new THREE.Vector3(0, 0.032 * s, -0.118 * s),
    new THREE.Vector3(0, 0.098 * s, -0.145 * s)
  );

  const positions = new Float32Array((rings + 1) * stride * 3);
  const uvs = new Float32Array((rings + 1) * stride * 2);
  const right = new THREE.Vector3(1, 0, 0);
  const center = new THREE.Vector3();
  const tang = new THREE.Vector3();
  const nrm = new THREE.Vector3();

  for (let i = 0; i <= rings; i++) {
    const tc = i / rings;
    curve.getPoint(tc, center);
    curve.getTangent(tc, tang).normalize();
    nrm.crossVectors(tang, right).normalize();

    const pole = i === 0 || i === rings;
    const baseR = (0.032 * (1 - Math.pow(tc, 1.15) * 0.80)) * s;
    const rx = pole ? 0.003 : baseR * 0.92;
    const ry = pole ? 0.003 : baseR * 0.76;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);

      const idx = i * stride + j;
      positions[idx * 3] = center.x + cT * rx;
      positions[idx * 3 + 1] = center.y + nrm.y * sT * ry;
      positions[idx * 3 + 2] = center.z + nrm.z * sT * ry;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = tc;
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
  geo.setIndex(indices);
  stitchCylindricalNormals(geo, rings, radialSegs);
  return geo;
}

/** Short sturdy slightly-backward-curved ribbed goat horn matching the Subdivision Level 1 reference! */
function createGoatHornGeo(side: number): THREE.BufferGeometry {
  const rings = 22;
  const radialSegs = 14;
  const stride = radialSegs + 1;

  const curve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0, -0.012, 0.004),
    new THREE.Vector3(side * 0.010, 0.036, -0.014),
    new THREE.Vector3(side * 0.022, 0.078, -0.044),
    new THREE.Vector3(side * 0.030, 0.104, -0.086)
  );

  const positions = new Float32Array((rings + 1) * stride * 3);
  const uvs = new Float32Array((rings + 1) * stride * 2);
  const ref = new THREE.Vector3(1, 0, 0);
  const center = new THREE.Vector3();
  const tang = new THREE.Vector3();
  const up = new THREE.Vector3();
  const right = new THREE.Vector3();

  for (let i = 0; i <= rings; i++) {
    const tc = i / rings;
    curve.getPoint(tc, center);
    curve.getTangent(tc, tang).normalize();
    up.crossVectors(tang, ref).normalize();
    right.crossVectors(up, tang).normalize();

    const pole = i === 0 || i === rings;
    // Subtle integrated keratin growth ridges right in the horn mesh!
    const ridge = tc > 0.10 && tc < 0.88 ? 1 + 0.08 * Math.sin(tc * Math.PI * 16) : 1;
    const baseR = (0.022 * (1 - Math.pow(tc, 0.92) * 0.82)) * ridge;
    const rx = pole ? 0.002 : baseR * 0.84; // slightly oval cross-section like real goat horns
    const ry = pole ? 0.002 : baseR * 1.12;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);

      const idx = i * stride + j;
      positions[idx * 3] = center.x + right.x * cT * rx + up.x * sT * ry;
      positions[idx * 3 + 1] = center.y + right.y * cT * rx + up.y * sT * ry;
      positions[idx * 3 + 2] = center.z + right.z * cT * rx + up.z * sT * ry;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = tc;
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
  geo.setIndex(indices);
  stitchCylindricalNormals(geo, rings, radialSegs);
  return geo;
}

interface GoatLegRig {
  hip: THREE.Bone;
  knee: THREE.Bone;
  ankle: THREE.Bone;
  paw: THREE.Bone;
}

interface GoatActor {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  hipsBone: THREE.Bone;
  midSpineBone: THREE.Bone;
  chestBone: THREE.Bone;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  earLPivot: THREE.Group;
  earRPivot: THREE.Group;
  tailPivot: THREE.Group;
  eyelidGroups: THREE.Group[];
  hornGroup: THREE.Group;
  beardMesh: THREE.Mesh | null;
  frontL: GoatLegRig;
  frontR: GoatLegRig;
  backL: GoatLegRig;
  backR: GoatLegRig;
  baseBodyY: number;
  basePos: THREE.Vector3;
  baseRotY: number;
  isKid: boolean;
}

export function createFlatCastGoat(
  initialConfig: GoatConfig,
  maxAnisotropy = 4
): GoatController {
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

  const root = new THREE.Group();
  root.name = 'FlatCastGoatFamily';

  const familyRoot = new THREE.Group();
  familyRoot.name = 'GoatFamilyActors';
  root.add(familyRoot);

  const gradientMap = trackTex(createGoatTwoToneGradientMap());
  const outlineMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#1E1B18', side: THREE.BackSide })
  );

  const initPal = GOAT_PALETTES[initialConfig.coat];
  const makePair = (color: string, rough = 0.88) => ({
    toon: trackMat(new THREE.MeshToonMaterial({ color, gradientMap })),
    pbr: trackMat(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 })),
  });

  const torsoTexCache = new Map<string, THREE.CanvasTexture>();
  const headTexCache = new Map<GoatCoatId, THREE.CanvasTexture>();
  const legTexCache = new Map<GoatCoatId, THREE.CanvasTexture>();
  const irisTexCache = new Map<GoatCoatId, THREE.CanvasTexture>();

  const getTextures = (coat: GoatCoatId, seedOffset = 0) => {
    const p = GOAT_PALETTES[coat];
    const tKey = `${coat}_${seedOffset}`;
    if (!torsoTexCache.has(tKey)) {
      torsoTexCache.set(tKey, trackTex(createGoatTorsoTexture(p, 1933 + seedOffset * 419, maxAnisotropy)));
    }
    if (!headTexCache.has(coat)) {
      headTexCache.set(coat, trackTex(createGoatHeadTexture(p, maxAnisotropy)));
    }
    if (!legTexCache.has(coat)) {
      legTexCache.set(coat, trackTex(createGoatLegTexture(p, maxAnisotropy)));
    }
    if (!irisTexCache.has(coat)) {
      irisTexCache.set(coat, trackTex(createGoatIrisTexture(p.eyeIris)));
    }
    return {
      torsoTex: torsoTexCache.get(tKey)!,
      headTex: headTexCache.get(coat)!,
      legTex: legTexCache.get(coat)!,
      irisTex: irisTexCache.get(coat)!,
    };
  };

  const initTex = getTextures(initialConfig.coat, 0);
  const torsoMats = {
    toon: trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: initTex.torsoTex, gradientMap })),
    pbr: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: initTex.torsoTex, roughness: 0.90, metalness: 0 })),
  };
  const neckMats = makePair(initPal.neckColor, 0.90);
  const headMats = {
    toon: trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: initTex.headTex, gradientMap })),
    pbr: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: initTex.headTex, roughness: 0.90, metalness: 0 })),
  };
  const legMats = {
    toon: trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: initTex.legTex, gradientMap })),
    pbr: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: initTex.legTex, roughness: 0.90, metalness: 0 })),
  };
  const earOutMats = makePair(initPal.headColor, 0.90);
  const earInMats = makePair(initPal.earInner, 0.90);
  const muzzleMats = makePair(initPal.muzzle, 0.78);
  const hoofMats = makePair(initPal.hoof, 0.65);
  const hornMats = makePair(initPal.horn, 0.68);
  const udderMats = makePair(initPal.udder, 0.85);
  const irisMats = {
    toon: trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: initTex.irisTex, gradientMap })),
    pbr: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: initTex.irisTex, roughness: 0.42, metalness: 0 })),
  };
  const tailMats = makePair(initPal.backShade, 0.90);
  const lidMats = makePair(initPal.headColor, 0.90);
  const darkMat = trackMat(new THREE.MeshBasicMaterial({ color: '#171412' }));
  const catchMat = trackMat(new THREE.MeshBasicMaterial({ color: '#F9F6F0' }));

  const matBindings: Array<{
    mesh: THREE.Mesh | THREE.SkinnedMesh;
    toon: THREE.Material;
    pbr: THREE.Material;
  }> = [];
  const outlineMeshes: THREE.Object3D[] = [];

  const bindMesh = (mesh: THREE.Mesh | THREE.SkinnedMesh, pair: { toon: THREE.Material; pbr: THREE.Material }) => {
    matBindings.push({ mesh, toon: pair.toon, pbr: pair.pbr });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  };

  const addOutlineShell = (
    parent: THREE.Object3D,
    src: THREE.Mesh | THREE.SkinnedMesh,
    thickness = 1.032
  ) => {
    let shell: THREE.Mesh | THREE.SkinnedMesh;
    if ((src as THREE.SkinnedMesh).isSkinnedMesh) {
      const sk = src as THREE.SkinnedMesh;
      shell = new THREE.SkinnedMesh(sk.geometry, outlineMat);
      shell.scale.copy(sk.scale).multiplyScalar(thickness);
      shell.position.copy(sk.position);
      shell.rotation.copy(sk.rotation);
      parent.add(shell);
      parent.updateMatrixWorld(true);
      (shell as THREE.SkinnedMesh).bind(sk.skeleton);
    } else {
      shell = new THREE.Mesh(src.geometry, outlineMat);
      shell.position.copy(src.position);
      shell.rotation.copy(src.rotation);
      shell.scale.copy(src.scale).multiplyScalar(thickness);
      parent.add(shell);
    }
    shell.visible = initialConfig.showOutline;
    outlineMeshes.push(shell);
  };

  // Shared geometries for hooves & ears
  const earGeo = trackGeo(createGoatEarGeo());
  const hoofToeGeo = trackGeo(createClovenHoofToeGeo());
  const dewclawGeo = trackGeo(new THREE.ConeGeometry(0.008, 0.022, 6));
  const eyeSocketGeo = trackGeo(new THREE.SphereGeometry(0.022, 14, 12));
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.017, 14, 12));
  const hPupilGeo = trackGeo(new THREE.BoxGeometry(0.020, 0.0065, 0.008)); // signature horizontal rectangular goat pupil!
  const catchGeo = trackGeo(new THREE.SphereGeometry(0.0038, 8, 6));
  const lidGeo = trackGeo(new THREE.SphereGeometry(0.024, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56));
  const nostrilGeo = trackGeo(new THREE.SphereGeometry(0.008, 8, 6));

  const buildGoatActor = (
    name: string,
    isKid: boolean,
    pos: [number, number, number],
    rotY: number,
    uniformScale = 1.0
  ): GoatActor => {
    const actorRoot = new THREE.Group();
    actorRoot.name = name;
    actorRoot.position.set(...pos);
    actorRoot.rotation.y = rotY;
    actorRoot.scale.setScalar(uniformScale);
    familyRoot.add(actorRoot);

    const baseBodyY = isKid ? 0.42 : 0.63;
    const bodyPivot = new THREE.Group();
    bodyPivot.position.set(0, baseBodyY, 0);
    bodyPivot.rotation.order = 'YXZ';
    actorRoot.add(bodyPivot);

    // Spine skeleton
    const hipsBone = new THREE.Bone();
    hipsBone.position.set(0, 0, isKid ? -0.18 : -0.26);
    bodyPivot.add(hipsBone);

    const midSpineBone = new THREE.Bone();
    midSpineBone.position.set(0, 0, isKid ? 0.18 : 0.25);
    hipsBone.add(midSpineBone);

    const chestBone = new THREE.Bone();
    chestBone.position.set(0, 0, isKid ? 0.18 : 0.24);
    midSpineBone.add(chestBone);

    const neckTipBone = new THREE.Bone();
    neckTipBone.position.set(0, isKid ? 0.04 : 0.06, isKid ? 0.12 : 0.16);
    chestBone.add(neckTipBone);

    const spineSkel = new THREE.Skeleton([hipsBone, midSpineBone, chestBone, neckTipBone]);
    const torsoGeo = trackGeo(createGoatTorsoGeo(isKid));
    const torsoMesh = new THREE.SkinnedMesh(torsoGeo, torsoMats.toon);
    torsoMesh.name = `${name}_Torso`;
    bindMesh(torsoMesh, torsoMats);
    bodyPivot.add(torsoMesh);
    actorRoot.updateMatrixWorld(true);
    torsoMesh.bind(spineSkel);
    addOutlineShell(bodyPivot, torsoMesh, 1.028);

    // Prominent realistic bilobed dairy goat udder + curved forward-angled tapered teats (MOTHER DOE ONLY!)
    if (!isKid) {
      const udderGeo = trackGeo(createGoatUdderGeo());
      const udderMesh = new THREE.Mesh(udderGeo, udderMats.toon);
      udderMesh.name = `${name}_Udder`;
      udderMesh.position.set(0, -0.188, 0.088); // cradled smoothly under deep rear belly ahead of hind thighs
      bindMesh(udderMesh, udderMats);
      hipsBone.add(udderMesh);

      const teatGeo = trackGeo(createGoatTeatGeo());
      for (const s of [-1, 1]) {
        const teat = new THREE.Mesh(teatGeo, udderMats.toon);
        teat.position.set(s * 0.048, -0.278, 0.118);
        teat.rotation.set(0.16, 0, s * 0.24);
        bindMesh(teat, udderMats);
        hipsBone.add(teat);
      }
    }

    // Thick gracefully sweeping upright sculpted neck flowing continuously from deep chest into rear skull
    const neckPivot = new THREE.Group();
    neckPivot.name = `${name}_NeckPivot`;
    neckPivot.position.set(0, isKid ? 0.025 : 0.015, isKid ? 0.10 : 0.16);
    neckPivot.rotation.order = 'YXZ';
    chestBone.add(neckPivot);

    const neckGeo = trackGeo(createGoatNeckGeo(isKid));
    const neckMesh = new THREE.Mesh(neckGeo, neckMats.toon);
    neckMesh.name = `${name}_Neck`;
    bindMesh(neckMesh, neckMats);
    neckPivot.add(neckMesh);
    addOutlineShell(neckPivot, neckMesh, 1.03);

    // Sculpted high-detail wedge goat head
    const headPivot = new THREE.Group();
    headPivot.name = `${name}_HeadPivot`;
    headPivot.position.set(0, isKid ? 0.28 : 0.36, isKid ? 0.20 : 0.26);
    headPivot.rotation.order = 'YXZ';
    neckPivot.add(headPivot);

    const headGeo = trackGeo(createGoatHeadGeo(isKid));
    const headMesh = new THREE.Mesh(headGeo, headMats.toon);
    headMesh.name = `${name}_Head`;
    bindMesh(headMesh, headMats);
    headPivot.add(headMesh);
    addOutlineShell(headPivot, headMesh, 1.03);

    // Upright cupped ears angled sharply upward & slightly outward matching the new reference silhouette!
    const earPivots: THREE.Group[] = [];
    for (const s of [-1, 1]) {
      const eGrp = new THREE.Group();
      eGrp.position.set(s * (isKid ? 0.070 : 0.088), isKid ? 0.098 : 0.122, isKid ? -0.028 : -0.036);
      eGrp.rotation.set(0.18, s * 0.28, -s * (isKid ? 0.34 : 0.38));
      headPivot.add(eGrp);
      earPivots.push(eGrp);

      const earScale = isKid ? 0.80 : 1.02;
      const earBack = new THREE.Mesh(earGeo, earOutMats.toon);
      earBack.scale.setScalar(earScale);
      bindMesh(earBack, earOutMats);
      eGrp.add(earBack);
      addOutlineShell(eGrp, earBack, 1.04);

      const earIn = new THREE.Mesh(earGeo, earInMats.toon);
      earIn.scale.set(earScale * 0.64, earScale * 0.66, earScale * 0.50);
      earIn.position.set(0, -0.002, 0.006);
      bindMesh(earIn, earInMats);
      eGrp.add(earIn);
    }

    // Short sturdy slightly-backward-curved ribbed horns (matching Subdivision Level 1 reference!)
    const hornGroup = new THREE.Group();
    hornGroup.name = `${name}_Horns`;
    hornGroup.visible = !isKid && initialConfig.hasHorns;
    headPivot.add(hornGroup);
    if (!isKid) {
      for (const s of [-1, 1]) {
        const hornGeo = trackGeo(createGoatHornGeo(s));
        const horn = new THREE.Mesh(hornGeo, hornMats.toon);
        horn.position.set(s * 0.036, 0.118, -0.018);
        bindMesh(horn, hornMats);
        hornGroup.add(horn);
      }
    }

    // Realistic lateral almond eyes with golden-amber textured iris & TRUE horizontal rectangular goat pupils!
    const eyelidGroups: THREE.Group[] = [];
    for (const s of [-1, 1]) {
      const eGrp = new THREE.Group();
      const ex = isKid ? 0.092 : 0.110;
      const ey = isKid ? 0.042 : 0.050;
      const ez = isKid ? 0.032 : 0.044;
      eGrp.position.set(s * ex, ey, ez);
      eGrp.rotation.set(0.06, s * 1.18, s * 0.06);
      headPivot.add(eGrp);

      const eyeScale = isKid ? 0.90 : 1.0;
      const rim = new THREE.Mesh(eyeSocketGeo, darkMat);
      rim.scale.set(1.14 * eyeScale, 0.88 * eyeScale, 0.56 * eyeScale);
      eGrp.add(rim);

      const iris = new THREE.Mesh(irisGeo, irisMats.toon);
      iris.scale.set(1.06 * eyeScale, 0.84 * eyeScale, 0.58 * eyeScale);
      iris.position.set(0, 0, 0.004);
      bindMesh(iris, irisMats);
      eGrp.add(iris);

      const pupil = new THREE.Mesh(hPupilGeo, darkMat);
      pupil.scale.setScalar(eyeScale);
      pupil.position.set(0, 0, 0.012);
      eGrp.add(pupil);

      const c1 = new THREE.Mesh(catchGeo, catchMat);
      c1.position.set(-0.004, 0.005, 0.016);
      eGrp.add(c1);

      const c2 = new THREE.Mesh(catchGeo, catchMat);
      c2.scale.setScalar(0.55);
      c2.position.set(0.006, -0.003, 0.0155);
      eGrp.add(c2);

      const lid = new THREE.Group();
      lid.position.set(0, 0.002, 0.002);
      lid.rotation.x = -1.04;
      const lidMesh = new THREE.Mesh(lidGeo, lidMats.toon);
      lidMesh.scale.set(1.16 * eyeScale, 0.90 * eyeScale, 0.80 * eyeScale);
      bindMesh(lidMesh, lidMats);
      lid.add(lidMesh);
      eGrp.add(lid);
      eyelidGroups.push(lid);
    }

    // Refined bilobed goat muzzle pad + angled slit nostrils + vertical philtrum groove
    const noseZ = isKid ? 0.178 : 0.246;
    const noseY = isKid ? -0.026 : -0.042;
    const noseGeo = trackGeo(new THREE.SphereGeometry(isKid ? 0.024 : 0.032, 14, 12));
    const nose = new THREE.Mesh(noseGeo, muzzleMats.toon);
    nose.scale.set(0.98, 0.66, 0.72);
    nose.position.set(0, noseY, noseZ);
    bindMesh(nose, muzzleMats);
    headPivot.add(nose);

    for (const s of [-1, 1]) {
      const n = new THREE.Mesh(nostrilGeo, darkMat);
      n.scale.set(0.80, 0.50, 1.0);
      n.rotation.z = s * 0.52;
      n.position.set(s * (isKid ? 0.012 : 0.017), noseY + 0.003, noseZ + (isKid ? 0.014 : 0.020));
      headPivot.add(n);
    }

    // Delicate vertical philtrum crease & crisp resting mouth line
    const philtrumGeo = trackGeo(new THREE.BoxGeometry(0.003, isKid ? 0.014 : 0.018, 0.006));
    const philtrum = new THREE.Mesh(philtrumGeo, darkMat);
    philtrum.position.set(0, noseY - (isKid ? 0.011 : 0.015), noseZ + (isKid ? 0.014 : 0.019));
    headPivot.add(philtrum);

    const lipGeo = trackGeo(new THREE.BoxGeometry(isKid ? 0.038 : 0.050, 0.0028, 0.010));
    const lipLine = new THREE.Mesh(lipGeo, darkMat);
    lipLine.position.set(0, noseY - (isKid ? 0.018 : 0.024), noseZ + (isKid ? 0.004 : 0.006));
    headPivot.add(lipLine);

    // Articulated lower jaw (for gentle cud-chewing & grazing)
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, isKid ? -0.048 : -0.068, isKid ? 0.072 : 0.105);
    headPivot.add(jawPivot);

    const chinGeo = trackGeo(new THREE.SphereGeometry(isKid ? 0.024 : 0.032, 14, 12));
    const chin = new THREE.Mesh(chinGeo, muzzleMats.toon);
    chin.scale.set(0.92, 0.50, 1.72);
    chin.position.set(0, -0.006, isKid ? 0.056 : 0.078);
    bindMesh(chin, muzzleMats);
    jawPivot.add(chin);

    // Subtle wispy goat chin beard (adult optional / light)
    let beardMesh: THREE.Mesh | null = null;
    if (!isKid) {
      const beardGeo = trackGeo(new THREE.ConeGeometry(0.018, 0.065, 7));
      beardMesh = new THREE.Mesh(beardGeo, tailMats.toon);
      beardMesh.rotation.x = Math.PI + 0.25;
      beardMesh.position.set(0, -0.042, 0.088);
      beardMesh.visible = false; // clean polled dairy doe matching reference!
      bindMesh(beardMesh, tailMats);
      jawPivot.add(beardMesh);
    }

    // 4 slender athletic skinned legs with bony joints, dewclaws & split cloven hooves
    const buildLeg = (
      legName: string,
      isFront: boolean,
      isLeft: boolean,
      mountParent: THREE.Object3D,
      mountPos: [number, number, number]
    ): GoatLegRig => {
      const legGroup = new THREE.Group();
      legGroup.name = legName;
      legGroup.position.set(...mountPos);
      mountParent.add(legGroup);

      const hip = new THREE.Bone();
      hip.position.set(0, 0, 0);
      legGroup.add(hip);

      const knee = new THREE.Bone();
      knee.position.set(0, isKid ? -0.18 : -0.26, isFront ? 0.0 : (isKid ? -0.036 : -0.062));
      hip.add(knee);

      const ankle = new THREE.Bone();
      ankle.position.set(0, isKid ? -0.16 : -0.24, isFront ? 0.006 : (isKid ? 0.018 : 0.028));
      knee.add(ankle);

      const paw = new THREE.Bone();
      // Exact foot bottom rests cleanly at local y = -baseBodyY -> world y = 0.000!
      paw.position.set(0, isKid ? -0.08 : -0.13, isFront ? 0.014 : (isKid ? 0.004 : 0.008));
      ankle.add(paw);

      const legSkel = new THREE.Skeleton([hip, knee, ankle, paw]);
      const legGeo = trackGeo(createGoatLimbGeo(isFront, isLeft, isKid));
      const legMesh = new THREE.SkinnedMesh(legGeo, legMats.toon);
      legMesh.name = `${legName}_Mesh`;
      bindMesh(legMesh, legMats);
      legGroup.add(legMesh);
      actorRoot.updateMatrixWorld(true);
      legMesh.bind(legSkel);
      addOutlineShell(legGroup, legMesh, 1.036);

      // Split cloven hoof (two neat crisp dark-horn toes with clean center V-cleft!)
      const hoofScale = isKid ? 0.72 : 1.0;
      for (const hs of [-1, 1]) {
        const toe = new THREE.Mesh(hoofToeGeo, hoofMats.toon);
        toe.scale.setScalar(hoofScale);
        toe.position.set(hs * 0.0125 * hoofScale, 0.0, 0.010 * hoofScale);
        toe.rotation.y = hs * 0.07;
        bindMesh(toe, hoofMats);
        paw.add(toe);
      }

      // Tiny rear dewclaws just behind the fetlock
      for (const ds of [-1, 1]) {
        const dc = new THREE.Mesh(dewclawGeo, hoofMats.toon);
        dc.scale.setScalar(hoofScale * 0.85);
        dc.rotation.x = Math.PI + 0.55;
        dc.position.set(ds * 0.012 * hoofScale, 0.056 * hoofScale, -0.022 * hoofScale);
        bindMesh(dc, hoofMats);
        paw.add(dc);
      }

      return { hip, knee, ankle, paw };
    };

    const frontL = buildLeg(`${name}_FL`, true, true, chestBone, [isKid ? 0.068 : 0.095, 0, isKid ? 0.08 : 0.12]);
    const frontR = buildLeg(`${name}_FR`, true, false, chestBone, [isKid ? -0.068 : -0.095, 0, isKid ? 0.08 : 0.12]);
    const backL = buildLeg(`${name}_BL`, false, true, hipsBone, [isKid ? 0.068 : 0.096, 0, isKid ? 0.0 : -0.01]);
    const backR = buildLeg(`${name}_BR`, false, false, hipsBone, [isKid ? -0.068 : -0.096, 0, isKid ? 0.0 : -0.01]);

    // Classic short pointed upward-angled goat tail
    const tailPivot = new THREE.Group();
    tailPivot.name = `${name}_TailPivot`;
    tailPivot.position.set(0, isKid ? 0.065 : 0.085, isKid ? -0.15 : -0.21);
    hipsBone.add(tailPivot);

    const tailGeo = trackGeo(createGoatTailGeo(isKid));
    const tailMesh = new THREE.Mesh(tailGeo, tailMats.toon);
    tailMesh.name = `${name}_Tail`;
    bindMesh(tailMesh, tailMats);
    tailPivot.add(tailMesh);

    return {
      root: actorRoot,
      bodyPivot,
      hipsBone,
      midSpineBone,
      chestBone,
      neckPivot,
      headPivot,
      jawPivot,
      earLPivot: earPivots[0],
      earRPivot: earPivots[1],
      tailPivot,
      eyelidGroups,
      hornGroup,
      beardMesh,
      frontL,
      frontR,
      backL,
      backR,
      baseBodyY,
      basePos: new THREE.Vector3(...pos),
      baseRotY: rotY,
      isKid,
    };
  };

  // --- BUILD MOTHER DAIRY DOE + TWIN BABY KIDS ---
  const doe = buildGoatActor('MotherGoat', false, [0, 0, 0], 0, 1.0);
  const kid1 = buildGoatActor('GoatKid1', true, [0.56, 0, 0.24], -0.45, 1.0);
  const kid2 = buildGoatActor('GoatKid2', true, [-0.54, 0, -0.14], 0.55, 0.88);
  kid1.root.visible = initialConfig.showKids;
  kid2.root.visible = initialConfig.showKids;

  // --- NATURALISTIC PASTURE CLEARING (grassy mound, worn earth, field stones, hay tuft, rustic corner rail) ---
  const pastureGroup = new THREE.Group();
  pastureGroup.name = 'GoatPasture';
  pastureGroup.visible = initialConfig.showPasture;
  root.add(pastureGroup);

  const grassOuterMat = trackMat(new THREE.MeshToonMaterial({ color: '#789E59', gradientMap }));
  const grassInnerMat = trackMat(new THREE.MeshToonMaterial({ color: '#8DB269', gradientMap }));
  const dirtMat = trackMat(new THREE.MeshToonMaterial({ color: '#C6AF88', gradientMap }));
  const stoneMat = trackMat(new THREE.MeshToonMaterial({ color: '#A39C91', gradientMap }));
  const woodMat = trackMat(new THREE.MeshToonMaterial({ color: '#8A6747', gradientMap }));
  const hayMat = trackMat(new THREE.MeshToonMaterial({ color: '#D7B96C', gradientMap }));
  const tuftMat = trackMat(new THREE.MeshToonMaterial({ color: '#5E8644', gradientMap }));

  const outerBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.4, 2.55, 0.14, 36)), grassOuterMat);
  outerBase.position.y = -0.07;
  outerBase.receiveShadow = true;
  pastureGroup.add(outerBase);

  const innerBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.75, 1.88, 0.025, 32)), grassInnerMat);
  innerBase.position.y = 0.008;
  innerBase.receiveShadow = true;
  pastureGroup.add(innerBase);

  const dirtPatch = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.05, 1.12, 0.012, 26)), dirtMat);
  dirtPatch.position.set(0.04, 0.016, 0.06);
  dirtPatch.receiveShadow = true;
  pastureGroup.add(dirtPatch);

  // Subtle rustic split-rail pasture corner fence behind the goats
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.052, 0.88, 7));
  const railGeo = trackGeo(new THREE.BoxGeometry(1.38, 0.065, 0.042));
  const postCoords: Array<[number, number]> = [
    [-1.42, -1.06],
    [-0.12, -1.42],
  ];
  for (const [px, pz] of postCoords) {
    const p = new THREE.Mesh(postGeo, woodMat);
    p.position.set(px, 0.44, pz);
    p.castShadow = true;
    p.receiveShadow = true;
    pastureGroup.add(p);
  }
  for (const ry of [0.34, 0.64]) {
    const r = new THREE.Mesh(railGeo, woodMat);
    r.position.set(-0.77, ry, -1.24);
    r.rotation.y = Math.atan2(0.36, 1.30);
    r.castShadow = true;
    pastureGroup.add(r);
  }

  // Flat weathered stepping stones
  const pRng = seededRandom(4271);
  const stoneGeo = trackGeo(new THREE.DodecahedronGeometry(0.28, 0));
  const st1 = new THREE.Mesh(stoneGeo, stoneMat);
  st1.scale.set(1.4, 0.38, 1.0);
  st1.position.set(1.25, 0.05, -0.78);
  st1.rotation.y = 0.5;
  st1.receiveShadow = true;
  pastureGroup.add(st1);

  const st2 = new THREE.Mesh(stoneGeo, stoneMat);
  st2.scale.set(0.85, 0.30, 0.72);
  st2.position.set(1.58, 0.035, -0.45);
  st2.rotation.y = -0.3;
  pastureGroup.add(st2);

  // Small scattered dry hay clump
  const hayGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.28, 0.08, 10));
  const hay = new THREE.Mesh(hayGeo, hayMat);
  hay.position.set(0.95, 0.04, 0.68);
  hay.scale.set(1.2, 0.7, 0.85);
  hay.castShadow = true;
  pastureGroup.add(hay);

  // Grass tufts & subtle white clover blossoms around the clearing edge
  const bladeGeo = trackGeo(new THREE.ConeGeometry(0.026, 0.21, 6));
  const cloverGeo = trackGeo(new THREE.SphereGeometry(0.022, 7, 6));
  const cloverMat = trackMat(new THREE.MeshToonMaterial({ color: '#F6F3E8', gradientMap }));
  for (let i = 0; i < 34; i++) {
    const ang = (i / 34) * Math.PI * 2 + pRng() * 0.22;
    const dist = 1.24 + pRng() * 0.94;
    const b = new THREE.Mesh(bladeGeo, i % 3 === 0 ? tuftMat : grassOuterMat);
    b.position.set(Math.cos(ang) * dist, 0.095, Math.sin(ang) * dist);
    b.rotation.set((pRng() - 0.5) * 0.3, pRng() * Math.PI, (pRng() - 0.5) * 0.4);
    b.scale.setScalar(0.70 + pRng() * 0.55);
    pastureGroup.add(b);
    if (i % 4 === 0) {
      const fl = new THREE.Mesh(cloverGeo, cloverMat);
      fl.scale.set(1.1, 0.72, 1.1);
      fl.position.set(Math.cos(ang) * (dist - 0.06), 0.08 + pRng() * 0.04, Math.sin(ang) * (dist - 0.06));
      pastureGroup.add(fl);
    }
  }

  // Contact shadow discs under mom + twin kids
  const makeShadow = (radX: number, radZ: number, parent: THREE.Object3D) => {
    const g = trackGeo(new THREE.CircleGeometry(0.50, 24));
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(
      g,
      trackMat(new THREE.MeshBasicMaterial({ color: '#1F2937', transparent: true, opacity: 0.18, depthWrite: false }))
    );
    m.scale.set(radX, 1, radZ);
    m.position.y = initialConfig.showPasture ? 0.024 : 0.003;
    parent.add(m);
    return m;
  };
  const shadows = [
    makeShadow(0.72, 1.35, doe.root),
    makeShadow(0.42, 0.82, kid1.root),
    makeShadow(0.38, 0.76, kid2.root),
  ];

  let currentConfig: GoatConfig = { ...initialConfig };
  let exportPBR = false;

  const syncMaterials = () => {
    const usePBR = exportPBR || currentConfig.shadingMode === 'clay';
    for (const b of matBindings) {
      b.mesh.material = usePBR ? b.pbr : b.toon;
    }
    const showOut = !exportPBR && currentConfig.showOutline;
    for (const om of outlineMeshes) om.visible = showOut;
  };

  const applyConfig = (config: GoatConfig) => {
    const coatChanged = config.coat !== currentConfig.coat;
    currentConfig = { ...config };

    if (coatChanged) {
      const p = GOAT_PALETTES[config.coat];
      const tex = getTextures(config.coat, 0);
      torsoMats.toon.map = tex.torsoTex;
      torsoMats.pbr.map = tex.torsoTex;
      headMats.toon.map = tex.headTex;
      headMats.pbr.map = tex.headTex;
      legMats.toon.map = tex.legTex;
      legMats.pbr.map = tex.legTex;
      torsoMats.toon.needsUpdate = torsoMats.pbr.needsUpdate = true;
      headMats.toon.needsUpdate = headMats.pbr.needsUpdate = true;
      legMats.toon.needsUpdate = legMats.pbr.needsUpdate = true;

      neckMats.toon.color.set(p.neckColor);
      neckMats.pbr.color.set(p.neckColor);
      earOutMats.toon.color.set(p.headColor);
      earOutMats.pbr.color.set(p.headColor);
      earInMats.toon.color.set(p.earInner);
      earInMats.pbr.color.set(p.earInner);
      muzzleMats.toon.color.set(p.muzzle);
      muzzleMats.pbr.color.set(p.muzzle);
      hoofMats.toon.color.set(p.hoof);
      hoofMats.pbr.color.set(p.hoof);
      hornMats.toon.color.set(p.horn);
      hornMats.pbr.color.set(p.horn);
      udderMats.toon.color.set(p.udder);
      udderMats.pbr.color.set(p.udder);
      irisMats.toon.map = tex.irisTex;
      irisMats.pbr.map = tex.irisTex;
      irisMats.toon.needsUpdate = irisMats.pbr.needsUpdate = true;
      tailMats.toon.color.set(p.backShade);
      tailMats.pbr.color.set(p.backShade);
      lidMats.toon.color.set(p.headColor);
      lidMats.pbr.color.set(p.headColor);
    }

    doe.hornGroup.visible = config.hasHorns;
    kid1.root.visible = config.showKids;
    kid2.root.visible = config.showKids;
    pastureGroup.visible = config.showPasture;
    const sy = config.showPasture ? 0.024 : 0.003;
    for (const s of shadows) s.position.y = sy;
    syncMaterials();
  };

  const resetActor = (a: GoatActor, floorY: number) => {
    a.root.position.set(a.basePos.x, floorY, a.basePos.z);
    a.root.rotation.set(0, a.baseRotY, 0);
    a.bodyPivot.position.set(0, a.baseBodyY, 0);
    a.bodyPivot.rotation.set(0, 0, 0);
    a.hipsBone.rotation.set(0, 0, 0);
    a.midSpineBone.rotation.set(0, 0, 0);
    a.chestBone.rotation.set(0, 0, 0);
    a.neckPivot.rotation.set(0, 0, 0);
    a.headPivot.rotation.set(0, 0, 0);
    a.jawPivot.rotation.set(0, 0, 0);
    a.tailPivot.rotation.set(0, 0, 0);
    const earBaseZ = a.isKid ? 0.34 : 0.38;
    a.earLPivot.rotation.set(0.18, -0.28, earBaseZ);
    a.earRPivot.rotation.set(0.18, 0.28, -earBaseZ);
    for (const leg of [a.frontL, a.frontR, a.backL, a.backR]) {
      leg.hip.rotation.set(0, 0, 0);
      leg.knee.rotation.set(0, 0, 0);
      leg.ankle.rotation.set(0, 0, 0);
      leg.paw.rotation.set(0, 0, 0);
    }
  };

  const applyBlink = (a: GoatActor, t: number, offset: number, closed = false) => {
    let amt = closed ? 1 : 0;
    if (!closed) {
      const ph = (t + offset) % 4.3;
      if (ph < 0.14) amt = Math.sin((ph / 0.14) * Math.PI);
    }
    const rx = THREE.MathUtils.lerp(-1.04, 0.24, amt);
    for (const l of a.eyelidGroups) l.rotation.x = rx;
  };

  const updateWalkGait = (a: GoatActor, ph: number, stride: number, liftScale: number) => {
    a.bodyPivot.position.y = a.baseBodyY + Math.abs(Math.sin(ph)) * 0.018 * liftScale;
    a.bodyPivot.rotation.z = Math.sin(ph) * 0.025;
    a.neckPivot.rotation.x = 0.04 + Math.sin(ph * 2) * 0.03;
    a.frontL.hip.rotation.x = Math.sin(ph) * stride;
    a.frontR.hip.rotation.x = Math.sin(ph + Math.PI) * stride;
    a.backL.hip.rotation.x = Math.sin(ph + Math.PI * 0.85) * stride;
    a.backR.hip.rotation.x = Math.sin(ph + Math.PI * 1.85) * stride;
    a.frontL.knee.rotation.x = Math.max(0, -Math.sin(ph + 0.4)) * 0.30;
    a.frontR.knee.rotation.x = Math.max(0, -Math.sin(ph + Math.PI + 0.4)) * 0.30;
    a.backL.knee.rotation.x = Math.max(0, Math.sin(ph + Math.PI * 0.85)) * 0.28;
    a.backR.knee.rotation.x = Math.max(0, Math.sin(ph + Math.PI * 1.85)) * 0.28;
    a.tailPivot.rotation.y = Math.sin(ph * 2) * 0.22;
  };

  const update = (elapsedSec: number, _dt: number) => {
    const t = elapsedSec * (currentConfig.speed || 1);
    const anim: GoatAnimationId = currentConfig.animation;
    const floorY = currentConfig.showPasture ? 0.022 : 0.0;

    resetActor(doe, floorY);
    resetActor(kid1, floorY);
    resetActor(kid2, floorY);

    applyBlink(doe, t, 1.1, anim === 'rest');
    applyBlink(kid1, t, 2.3, anim === 'rest');
    applyBlink(kid2, t, 3.5, anim === 'rest');

    if (anim === 'idle') {
      // Doe: calm breathing, gentle cud-chewing jaw cycle, subtle ear flick & tail twitch
      const br = Math.sin(t * 1.9);
      doe.bodyPivot.position.y = doe.baseBodyY + br * 0.006;
      doe.headPivot.rotation.set(0.03 + Math.sin(t * 0.9) * 0.025, Math.sin(t * 0.55) * 0.10, 0);
      doe.jawPivot.rotation.x = Math.abs(Math.sin(t * 3.1)) * 0.055;
      doe.jawPivot.rotation.y = Math.sin(t * 3.1) * 0.03;
      const earFlick = Math.pow(Math.max(0, Math.sin(t * 0.72)), 20) * 0.22;
      doe.earLPivot.rotation.z += earFlick;
      doe.tailPivot.rotation.y = Math.sin(t * 2.2) * 0.16;

      // Kids: lively breathing & curious head tilts
      kid1.bodyPivot.position.y = kid1.baseBodyY + Math.sin(t * 2.8) * 0.005;
      kid1.headPivot.rotation.set(-0.04 + Math.sin(t * 1.4) * 0.05, Math.sin(t * 0.85) * 0.18, Math.sin(t * 1.1) * 0.06);
      kid1.tailPivot.rotation.y = Math.sin(t * 6.5) * 0.30;

      kid2.bodyPivot.position.y = kid2.baseBodyY + Math.sin(t * 3.1 + 1.0) * 0.004;
      kid2.headPivot.rotation.set(0.04 + Math.sin(t * 1.2 + 0.8) * 0.05, Math.sin(t * 0.72 + 1.1) * 0.20, 0);
      kid2.tailPivot.rotation.y = Math.sin(t * 7.2 + 0.7) * 0.32;
    } else if (anim === 'walk') {
      updateWalkGait(doe, t * Math.PI * 2 * 0.75, 0.30, 1.0);
      updateWalkGait(kid1, t * Math.PI * 2 * 1.35 + 0.5, 0.34, 1.25);
      updateWalkGait(kid2, t * Math.PI * 2 * 1.50 + 1.6, 0.34, 1.20);
    } else if (anim === 'graze') {
      const chew = Math.abs(Math.sin(t * 3.8)) * 0.06;
      doe.neckPivot.rotation.x = 1.08 + Math.sin(t * 1.2) * 0.06;
      doe.headPivot.rotation.set(0.18 + Math.sin(t * 1.8) * 0.04, Math.sin(t * 0.7) * 0.10, 0);
      doe.jawPivot.rotation.x = chew;
      doe.frontL.hip.rotation.x = -0.10;
      doe.frontR.hip.rotation.x = 0.08;
      doe.tailPivot.rotation.y = Math.sin(t * 2.5) * 0.18;

      kid1.neckPivot.rotation.x = 0.96 + Math.sin(t * 1.6 + 0.4) * 0.07;
      kid1.jawPivot.rotation.x = chew;
      kid1.tailPivot.rotation.y = Math.sin(t * 6.0) * 0.28;

      kid2.neckPivot.rotation.x = 0.82 + Math.sin(t * 1.3 + 1.1) * 0.06;
      kid2.headPivot.rotation.y = Math.sin(t * 0.9) * 0.18;
      kid2.tailPivot.rotation.y = Math.sin(t * 6.5 + 1.0) * 0.28;
    } else if (anim === 'nurse') {
      // Doe stands calm & protective with slightly spread back legs
      doe.bodyPivot.position.y = doe.baseBodyY + Math.sin(t * 1.6) * 0.004;
      doe.headPivot.rotation.set(0.08, 0.32 + Math.sin(t * 0.6) * 0.06, 0);
      doe.backL.hip.rotation.x = 0.08;
      doe.backR.hip.rotation.x = -0.06;
      doe.tailPivot.rotation.y = Math.sin(t * 2.8) * 0.18;

      // Kid 1 stands right next to mom's udder gently nudging upward
      kid1.root.position.set(0.28, floorY, -0.02);
      kid1.root.rotation.y = -1.35;
      const nudge = Math.sin(t * 4.2) * 0.08;
      kid1.bodyPivot.position.y = kid1.baseBodyY + Math.abs(Math.sin(t * 4.2)) * 0.004;
      kid1.neckPivot.rotation.x = -0.26 + nudge * 0.6;
      kid1.headPivot.rotation.x = -0.30 + nudge;
      kid1.jawPivot.rotation.x = Math.abs(Math.sin(t * 5.0)) * 0.07;
      kid1.tailPivot.rotation.y = Math.sin(t * 9.5) * 0.48; // ecstatic kid nursing tail wag!

      // Kid 2 waits right beside shoulder
      kid2.root.position.set(-0.42, floorY, 0.05);
      kid2.root.rotation.y = 0.72;
      kid2.headPivot.rotation.set(-0.08, Math.sin(t * 1.1) * 0.16, 0);
      kid2.tailPivot.rotation.y = Math.sin(t * 5.2) * 0.25;
    } else if (anim === 'hop') {
      // Doe watches proudly while twin kids perform authentic joyful stiff-legged goat hops (stotting)!
      doe.bodyPivot.position.y = doe.baseBodyY + Math.sin(t * 2.0) * 0.006;
      doe.headPivot.rotation.set(-0.04, Math.sin(t * 1.1) * 0.22, 0);
      doe.tailPivot.rotation.y = Math.sin(t * 3.0) * 0.22;

      const hop1 = Math.max(0, Math.sin(t * 3.8));
      kid1.bodyPivot.position.y = kid1.baseBodyY + hop1 * 0.22;
      kid1.bodyPivot.rotation.x = Math.cos(t * 3.8) * 0.20 * (hop1 > 0.05 ? 1 : 0);
      kid1.bodyPivot.rotation.z = Math.sin(t * 3.8) * 0.14 * hop1;
      kid1.frontL.hip.rotation.x = -0.42 * hop1;
      kid1.frontR.hip.rotation.x = -0.36 * hop1;
      kid1.backL.hip.rotation.x = 0.45 * hop1;
      kid1.backR.hip.rotation.x = 0.42 * hop1;
      kid1.tailPivot.rotation.y = Math.sin(t * 9.0) * 0.42;

      const hop2 = Math.max(0, Math.sin(t * 3.8 + 1.8));
      kid2.bodyPivot.position.y = kid2.baseBodyY + hop2 * 0.20;
      kid2.bodyPivot.rotation.x = Math.cos(t * 3.8 + 1.8) * 0.18 * (hop2 > 0.05 ? 1 : 0);
      kid2.bodyPivot.rotation.z = -Math.sin(t * 3.8 + 1.8) * 0.12 * hop2;
      kid2.frontL.hip.rotation.x = -0.38 * hop2;
      kid2.frontR.hip.rotation.x = -0.34 * hop2;
      kid2.backL.hip.rotation.x = 0.40 * hop2;
      kid2.backR.hip.rotation.x = 0.38 * hop2;
      kid2.tailPivot.rotation.y = Math.sin(t * 9.5 + 1.2) * 0.40;
    } else if (anim === 'rest') {
      // Mother settles gracefully sternal with legs tucked underneath
      const br = Math.sin(t * 1.4);
      doe.bodyPivot.position.y = 0.405 + br * 0.005;
      doe.neckPivot.rotation.x = 0.10;
      doe.headPivot.rotation.set(0.06, 0.16, 0);
      doe.frontL.hip.rotation.x = -1.48;
      doe.frontR.hip.rotation.x = -1.48;
      doe.frontL.knee.rotation.x = 1.95;
      doe.frontR.knee.rotation.x = 1.95;
      doe.backL.hip.rotation.x = -1.48;
      doe.backR.hip.rotation.x = -1.48;
      doe.backL.knee.rotation.x = 2.28;
      doe.backR.knee.rotation.x = 2.28;
      doe.backL.ankle.rotation.x = -0.78;
      doe.backR.ankle.rotation.x = -0.78;

      // Kids curled peacefully right beside her
      for (const k of [kid1, kid2]) {
        k.bodyPivot.position.y = 0.285 + Math.sin(t * 1.9 + (k === kid1 ? 0 : 1)) * 0.004;
        k.headPivot.rotation.set(0.14, k === kid1 ? -0.25 : 0.28, k === kid1 ? 0.08 : -0.08);
        k.frontL.hip.rotation.x = -1.48;
        k.frontR.hip.rotation.x = -1.48;
        k.frontL.knee.rotation.x = 1.95;
        k.frontR.knee.rotation.x = 1.95;
        k.backL.hip.rotation.x = -1.48;
        k.backR.hip.rotation.x = -1.48;
        k.backL.knee.rotation.x = 2.28;
        k.backR.knee.rotation.x = 2.28;
        k.backL.ankle.rotation.x = -0.78;
        k.backR.ankle.rotation.x = -0.78;
      }
    } else if (anim === 'alert') {
      doe.bodyPivot.position.y = doe.baseBodyY + Math.sin(t * 2.1) * 0.004;
      doe.neckPivot.rotation.x = -0.18;
      doe.headPivot.rotation.set(-0.10, Math.sin(t * 0.7) * 0.18, 0);
      doe.earLPivot.rotation.set(-0.08, -0.10, 0.26);
      doe.earRPivot.rotation.set(-0.08, 0.10, -0.26);
      doe.tailPivot.rotation.x = -0.18;

      // Kids tuck closely near mom looking alert in the same direction
      kid1.root.position.set(0.38, floorY, 0.10);
      kid1.neckPivot.rotation.x = -0.16;
      kid1.earLPivot.rotation.set(-0.06, -0.08, 0.22);
      kid1.earRPivot.rotation.set(-0.06, 0.08, -0.22);

      kid2.root.position.set(-0.36, floorY, -0.06);
      kid2.neckPivot.rotation.x = -0.14;
      kid2.earLPivot.rotation.set(-0.06, -0.08, 0.22);
      kid2.earRPivot.rotation.set(-0.06, 0.08, -0.22);
    }
  };

  const setExportPBRMode = (enabled: boolean) => {
    exportPBR = enabled;
    syncMaterials();
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  update(0, 0);

  return { root, applyConfig, update, setExportPBRMode, dispose };
}
