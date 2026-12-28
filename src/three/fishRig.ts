import * as THREE from 'three';
import {
  FISH_SIZE_SPECS,
  FISH_SPECIES_OPTIONS,
  type FishAnimationId,
  type FishConfig,
  type FishSizeId,
  type FishSpeciesId,
} from '../types/studio';

export interface FishRigInstance {
  id: string;
  species: FishSpeciesId;
  size: FishSizeId;
  root: THREE.Group;
  bodyMesh: THREE.SkinnedMesh;
  bones: {
    spine0: THREE.Bone;
    spine1: THREE.Bone;
    spine2: THREE.Bone;
    spine3: THREE.Bone;
    tail: THREE.Bone;
    leftPec: THREE.Group;
    rightPec: THREE.Group;
    leftPelvic: THREE.Group;
    rightPelvic: THREE.Group;
    dorsal: THREE.Group;
    anal: THREE.Group;
    caudal: THREE.Group;
    upperJaw: THREE.Group;
    lowerJaw: THREE.Group;
    oralCavity: THREE.Mesh;
    leftGill: THREE.Group;
    rightGill: THREE.Group;
    leftGillSlit: THREE.Mesh;
    rightGillSlit: THREE.Mesh;
    barbels: THREE.Group[];
  };
  phaseOffset: number;
  baseLength: number;
}

export interface FishPackController {
  root: THREE.Group;
  showcaseGroup: THREE.Group;
  trioGroup: THREE.Group;
  schoolGroup: THREE.Group;
  singleGroup: THREE.Group;
  pondGroup: THREE.Group;
  fishInstances: FishRigInstance[];
  applyConfig: (config: FishConfig) => void;
  update: (elapsedSec: number, dt: number) => void;
  setExportPBRMode: (enabled: boolean) => void;
  getExportRoot: () => THREE.Group;
  dispose: () => void;
}

interface CarpPalette {
  dorsal: string;
  upperFlank: string;
  midFlank: string;
  belly: string;
  scaleRim: string;
  headTint: string;
  gillLine: string;
  lateralLine: string;
  finBase: string;
  finTip: string;
  finRay: string;
  lowerFinBase: string;
  lowerFinTip: string;
  eyeIris: string;
  lipColor: string;
  blotchColor?: string;
}

interface CarpSpec {
  id: FishSpeciesId;
  label: string;
  length: number;
  maxHalfW: number;
  maxTopH: number;
  maxBotH: number;
  headRatio: number; // fraction of body from snout before operculum
  scaleCols: number; // larger = smaller scales
  hasKeel: 'none' | 'full' | 'rear';
  eyeRelY: number; // relative to local midline (+ = above, - = BELOW mouth line!)
  mouthRelY: number;
  mouthPitch: number; // + upturned, - downturned
  eyeRadius: number;
  dorsalStartZ: number; // fraction along body (0=snout, 1=tail)
  dorsalEndZ: number;
  dorsalHeight: number;
  pecLength: number;
  pecWidth: number;
  pelvicSize: number;
  analSize: number;
  caudalSpan: number;
  caudalLength: number;
  caudalFork: number;
  barbels: boolean;
  palette: CarpPalette;
  profileKeys: number[]; // ascending 0 (snout) -> 1 (peduncle)
  rxMult: number[];
  ryTopMult: number[];
  ryBotMult: number[];
}

const CARP_SPECS: Record<FishSpeciesId, CarpSpec> = {
  'grass-carp': {
    id: 'grass-carp',
    label: 'Grass Carp',
    length: 1.92,
    maxHalfW: 0.195,
    maxTopH: 0.225,
    maxBotH: 0.210,
    headRatio: 0.23,
    scaleCols: 13, // LARGE crisp overlapping scales!
    hasKeel: 'none',
    eyeRelY: 0.038,
    mouthRelY: -0.008,
    mouthPitch: 0.0,
    eyeRadius: 0.038,
    dorsalStartZ: 0.43,
    dorsalEndZ: 0.62,
    dorsalHeight: 0.22,
    pecLength: 0.31,
    pecWidth: 0.13,
    pelvicSize: 0.20,
    analSize: 0.19,
    caudalSpan: 0.48,
    caudalLength: 0.38,
    caudalFork: 0.44,
    barbels: false,
    palette: {
      dorsal: '#4E6234',
      upperFlank: '#6F8446',
      midFlank: '#ABB673',
      belly: '#EEF2E8',
      scaleRim: '#3E4E29',
      headTint: '#62763F',
      gillLine: '#3B4A27',
      lateralLine: '#5C6C3B',
      finBase: '#8C8E5B',
      finTip: '#B8B77C',
      finRay: '#5C6038',
      lowerFinBase: '#A89B6C',
      lowerFinTip: '#CFC496',
      eyeIris: '#D9BC5A',
      lipColor: '#8D8668',
    },
    // Elongated cylindrical torpedo body, slightly flattened head
    profileKeys: [0.0, 0.06, 0.14, 0.24, 0.38, 0.56, 0.72, 0.86, 0.96, 1.0],
    rxMult:      [0.10, 0.46, 0.72, 0.90, 1.00, 0.96, 0.78, 0.48, 0.26, 0.18],
    ryTopMult:   [0.08, 0.36, 0.56, 0.78, 0.96, 1.00, 0.78, 0.46, 0.30, 0.24],
    ryBotMult:   [0.08, 0.38, 0.58, 0.78, 0.95, 1.00, 0.74, 0.44, 0.30, 0.24],
  },
  'silver-carp': {
    id: 'silver-carp',
    label: 'Silver Carp',
    length: 1.76,
    maxHalfW: 0.145, // strongly laterally compressed!
    maxTopH: 0.285,
    maxBotH: 0.345, // deep prominent ventral keel!
    headRatio: 0.26,
    scaleCols: 30, // fine small scales
    hasKeel: 'full',
    eyeRelY: -0.056, // DISTINCTIVE LOW-SET EYE BELOW MOUTH LINE!
    mouthRelY: 0.018,
    mouthPitch: 0.34,
    eyeRadius: 0.036,
    dorsalStartZ: 0.46,
    dorsalEndZ: 0.62,
    dorsalHeight: 0.24,
    pecLength: 0.34,
    pecWidth: 0.125,
    pelvicSize: 0.19,
    analSize: 0.21,
    caudalSpan: 0.56,
    caudalLength: 0.40,
    caudalFork: 0.52,
    barbels: false,
    palette: {
      dorsal: '#5B7690',
      upperFlank: '#8FA8BF',
      midFlank: '#D7E3EE',
      belly: '#F4F8FB',
      scaleRim: '#9AB0C4',
      headTint: '#A9BACB',
      gillLine: '#637A90',
      lateralLine: '#7E94A8',
      finBase: '#8EA2B4',
      finTip: '#C8D6E3',
      finRay: '#5B6F82',
      lowerFinBase: '#B4C3D0',
      lowerFinTip: '#DFE8F0',
      eyeIris: '#DDE6EE',
      lipColor: '#8B9CB0',
    },
    // Deep, tall slab-sided silver silhouette with sharp ventral keel
    profileKeys: [0.0, 0.07, 0.15, 0.26, 0.40, 0.56, 0.72, 0.86, 0.96, 1.0],
    rxMult:      [0.10, 0.44, 0.70, 0.90, 1.00, 0.94, 0.72, 0.44, 0.26, 0.18],
    ryTopMult:   [0.09, 0.36, 0.58, 0.80, 0.98, 1.00, 0.76, 0.44, 0.28, 0.22],
    ryBotMult:   [0.09, 0.42, 0.68, 0.88, 1.00, 0.94, 0.68, 0.40, 0.26, 0.20],
  },
  'bighead-carp': {
    id: 'bighead-carp',
    label: 'Bighead Carp',
    length: 1.82,
    maxHalfW: 0.195, // noticeably broader oversized head!
    maxTopH: 0.290,
    maxBotH: 0.335,
    headRatio: 0.34, // OVERSIZED broad head!
    scaleCols: 28, // small scales
    hasKeel: 'rear',
    eyeRelY: -0.068, // DISTINCTIVE LOW-SET EYE BELOW MOUTH LINE!
    mouthRelY: 0.024,
    mouthPitch: 0.38,
    eyeRadius: 0.036,
    dorsalStartZ: 0.50,
    dorsalEndZ: 0.65,
    dorsalHeight: 0.23,
    pecLength: 0.49, // LONGER sweeping pectoral fins!
    pecWidth: 0.155,
    pelvicSize: 0.21,
    analSize: 0.22,
    caudalSpan: 0.55,
    caudalLength: 0.40,
    caudalFork: 0.50,
    barbels: false,
    palette: {
      dorsal: '#4A5158',
      upperFlank: '#6F777E',
      midFlank: '#B5BCC2',
      belly: '#E3E5E7',
      scaleRim: '#7D848B',
      headTint: '#6B7278',
      gillLine: '#3D4349',
      lateralLine: '#5D6369',
      finBase: '#5D636A',
      finTip: '#91979D',
      finRay: '#3B4046',
      lowerFinBase: '#6C6862',
      lowerFinTip: '#A6A097',
      eyeIris: '#D8CFC0',
      lipColor: '#5B5E62',
      blotchColor: '#2E3236', // irregular dark mottling blotches!
    },
    // Oversized broad head tapering cleanly toward deep body and sleek tail
    profileKeys: [0.0, 0.08, 0.18, 0.30, 0.42, 0.58, 0.74, 0.87, 0.96, 1.0],
    rxMult:      [0.14, 0.64, 0.96, 1.00, 0.92, 0.80, 0.60, 0.38, 0.22, 0.16],
    ryTopMult:   [0.12, 0.50, 0.78, 0.96, 1.00, 0.92, 0.68, 0.40, 0.26, 0.20],
    ryBotMult:   [0.12, 0.54, 0.84, 0.98, 1.00, 0.88, 0.62, 0.36, 0.24, 0.18],
  },
  'common-carp': {
    id: 'common-carp',
    label: 'Common Carp',
    length: 1.66,
    maxHalfW: 0.235, // stout, thick-bodied golden-bronze silhouette!
    maxTopH: 0.315,
    maxBotH: 0.275,
    headRatio: 0.24,
    scaleCols: 14, // large crisp golden carp scales!
    hasKeel: 'none',
    eyeRelY: 0.056,
    mouthRelY: -0.028,
    mouthPitch: -0.22,
    eyeRadius: 0.040,
    dorsalStartZ: 0.36, // SIGNATURE LONG SWEEPING DORSAL FIN!
    dorsalEndZ: 0.77,
    dorsalHeight: 0.26,
    pecLength: 0.34,
    pecWidth: 0.175,
    pelvicSize: 0.23,
    analSize: 0.23,
    caudalSpan: 0.52,
    caudalLength: 0.36,
    caudalFork: 0.38,
    barbels: true, // DISTINCT WHISKERS NEAR MOUTH!
    palette: {
      dorsal: '#8B6220',
      upperFlank: '#C49134',
      midFlank: '#EAB950',
      belly: '#F9E6B2',
      scaleRim: '#7D5417',
      headTint: '#B9872F',
      gillLine: '#724D15',
      lateralLine: '#9E6E21',
      finBase: '#B9782F',
      finTip: '#DC8D42',
      finRay: '#844A1C',
      lowerFinBase: '#D4572B', // WARM ORANGE-REDDISH LOWER FINS!
      lowerFinTip: '#F0834A',
      eyeIris: '#F5CB5C',
      lipColor: '#DC9D56',
    },
    // Stout deep-shouldered arched back tapering into thick muscular tail base
    profileKeys: [0.0, 0.06, 0.15, 0.25, 0.38, 0.54, 0.70, 0.85, 0.96, 1.0],
    rxMult:      [0.12, 0.50, 0.76, 0.94, 1.00, 0.94, 0.74, 0.46, 0.30, 0.22],
    ryTopMult:   [0.09, 0.38, 0.64, 0.88, 1.00, 0.96, 0.72, 0.46, 0.32, 0.25],
    ryBotMult:   [0.09, 0.42, 0.66, 0.86, 0.98, 1.00, 0.78, 0.48, 0.32, 0.25],
  },
};

interface SizeVariantMeta {
  scale: number;
  depthMul: number;
  widthMul: number;
  headMul: number;
  eyeMul: number;
  finMul: number;
  swimRateMul: number;
}

const SIZE_VARIANTS: Record<FishSizeId, SizeVariantMeta> = {
  small: {
    scale: 0.62,
    depthMul: 0.90,
    widthMul: 0.92,
    headMul: 1.08, // juvenile proportionally larger head & eye
    eyeMul: 1.24,
    finMul: 0.88,
    swimRateMul: 1.32, // smaller fish dart & beat tails faster!
  },
  medium: {
    scale: 1.0,
    depthMul: 1.0,
    widthMul: 1.0,
    headMul: 1.0,
    eyeMul: 1.0,
    finMul: 1.0,
    swimRateMul: 1.0,
  },
  large: {
    scale: 1.36,
    depthMul: 1.12, // mature adult heavier girth & longer fins
    widthMul: 1.09,
    headMul: 0.95,
    eyeMul: 0.82,
    finMul: 1.16,
    swimRateMul: 0.78, // larger adults sweep calmly & powerfully!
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
  const t = (u - k0) / Math.max(1e-6, k1 - k0);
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

function createSoftTwoToneGradientMap(): THREE.DataTexture {
  // Bright clean matte 2-tone flat-vector shading without harsh dark shadows
  const data = new Uint8Array([206, 206, 206, 255, 255, 255, 255, 255]);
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
 * High-res flat-vector fish body CanvasTexture:
 * - u = 0.0 / 1.0 -> +X left flank
 * - u = 0.25 -> +Y dorsal back
 * - u = 0.50 -> -X right flank
 * - u = 0.75 -> -Y ventral belly / keel
 * - canvasY = 0 (v = 1) -> snout (+Z), canvasY = h (v = 0) -> tail peduncle (-Z)
 */
function createCarpBodyTexture(spec: CarpSpec, maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const p = spec.palette;

  // Base vertical countershading gradient mapped horizontally along u
  for (let x = 0; x < w; x++) {
    const u = x / w;
    // Distance from dorsal ridge u=0.25 (0=back, 1=belly)
    const dBack = Math.min(Math.abs(u - 0.25), 1 - Math.abs(u - 0.25)) * 2; // 0 at dorsal, 1 at belly
    let col = p.midFlank;
    if (dBack < 0.24) {
      col = mixHex(p.dorsal, p.upperFlank, dBack / 0.24);
    } else if (dBack < 0.52) {
      col = mixHex(p.upperFlank, p.midFlank, (dBack - 0.24) / 0.28);
    } else {
      col = mixHex(p.midFlank, p.belly, (dBack - 0.52) / 0.48);
    }
    ctx.fillStyle = col;
    ctx.fillRect(x, 0, 1, h);
  }

  // Head/operculum smooth tone cap (snout -> headRatio)
  const headY = h * spec.headRatio;
  const headGrad = ctx.createLinearGradient(0, 0, 0, headY * 1.15);
  headGrad.addColorStop(0, p.headTint);
  headGrad.addColorStop(0.75, mixHex(p.headTint, p.midFlank, 0.35));
  headGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = headGrad;
  ctx.fillRect(0, 0, w, headY * 1.15);

  // Overlapping imbricated flat-vector scale pattern (pointing toward tail = +canvasY!)
  const colsAround = spec.scaleCols * 2; // across full circumference
  const scaleW = w / colsAround;
  const scaleH = scaleW * (spec.scaleCols <= 15 ? 0.88 : 0.72);
  const startRowY = headY * 0.96;
  const rows = Math.ceil((h - startRowY) / (scaleH * 0.68)) + 1;

  for (let r = 0; r < rows; r++) {
    const cy = startRowY + r * (scaleH * 0.68);
    const stagger = (r % 2) * (scaleW * 0.5);
    for (let c = -1; c <= colsAround + 1; c++) {
      const cx = c * scaleW + stagger;
      const u = (((cx % w) + w) % w) / w;
      const dBack = Math.min(Math.abs(u - 0.25), 1 - Math.abs(u - 0.25)) * 2;
      if (dBack > 0.86) continue; // keep belly keel super clean & luminous!

      const fade = dBack > 0.62 ? 1 - (dBack - 0.62) / 0.26 : 1;
      const alpha = (spec.scaleCols <= 15 ? 0.58 : 0.32) * fade;

      // Soft warm/cool sunlit highlight facet inside large scales (Grass & Common Carp!)
      if (spec.scaleCols <= 15 && r % 1 === 0) {
        ctx.fillStyle = dBack < 0.38 ? p.upperFlank : p.midFlank;
        ctx.globalAlpha = 0.22 * fade;
        ctx.beginPath();
        ctx.ellipse(cx, cy - scaleH * 0.08, scaleW * 0.36, scaleH * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = p.scaleRim;
      ctx.lineWidth = spec.scaleCols <= 15 ? 2.6 : 1.4;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(cx, cy - scaleH * 0.14, scaleW * 0.46, Math.PI * 0.16, Math.PI * 0.84);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Bighead Carp signature irregular dark mottling / blotches across upper back & flanks!
  if (p.blotchColor) {
    const rng = seededRandom(7321);
    ctx.fillStyle = p.blotchColor;
    for (let i = 0; i < 42; i++) {
      const flankCenter = i % 2 === 0 ? 0.06 : 0.44;
      const u = flankCenter + (rng() - 0.5) * 0.34;
      const bx = (((u % 1) + 1) % 1) * w;
      const by = headY * 0.55 + rng() * (h - headY * 0.72);
      const rx = 10 + rng() * 24;
      const ry = 8 + rng() * 20;
      const rot = (rng() - 0.5) * 1.4;
      ctx.globalAlpha = 0.48 + rng() * 0.28;
      ctx.beginPath();
      ctx.ellipse(bx, by, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
      // Wrap blotches crossing u=0/1 seam cleanly
      if (bx < rx * 1.5) {
        ctx.beginPath();
        ctx.ellipse(bx + w, by, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
      } else if (bx > w - rx * 1.5) {
        ctx.beginPath();
        ctx.ellipse(bx - w, by, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // Soft crisp flat-vector lateral line along both flanks
  ctx.strokeStyle = p.lateralLine;
  ctx.lineWidth = spec.scaleCols <= 15 ? 3.4 : 2.2;
  ctx.globalAlpha = 0.52;
  for (const flankU of [0.0, 0.5, 1.0]) {
    ctx.beginPath();
    const baseX = flankU * w;
    for (let s = 0; s <= 16; s++) {
      const t = s / 16;
      const ly = headY * 0.96 + t * (h - headY * 0.96);
      const dip =
        spec.hasKeel !== 'none'
          ? Math.sin(t * Math.PI) * 32
          : Math.sin(t * Math.PI) * 12;
      const dir = flankU === 0.5 ? 1 : -1;
      const lx = baseX + dir * dip;
      if (s === 0) ctx.moveTo(lx, ly);
      else ctx.lineTo(lx, ly);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Subtle soft gill crease beneath the real 3D articulated operculum flap
  ctx.strokeStyle = p.gillLine;
  ctx.lineWidth = 4.0;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.24;
  for (const flankU of [0.0, 0.5, 1.0]) {
    const cx = flankU * w;
    ctx.beginPath();
    ctx.ellipse(cx, headY * 0.72, w * 0.145, headY * 0.30, 0, 0.18, Math.PI - 0.18);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Bright crisp silver/cream keel stripe along belly centerline (u = 0.75)
  if (spec.hasKeel !== 'none') {
    const keelY0 = spec.hasKeel === 'full' ? headY * 0.75 : h * 0.50;
    ctx.fillStyle = p.belly;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(w * 0.725, keelY0, w * 0.05, h * 0.90 - keelY0);
    ctx.strokeStyle = p.lateralLine;
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(w * 0.75, keelY0);
    ctx.lineTo(w * 0.75, h * 0.90);
    ctx.stroke();
    ctx.globalAlpha = 1;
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
 * Crisp translucent flat-vector radiating fin-ray texture.
 */
function createFinTexture(
  baseHex: string,
  tipHex: string,
  rayHex: string,
  rayCount = 9
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(0.68, mixHex(baseHex, tipHex, 0.55));
  grad.addColorStop(1, tipHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = rayHex;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.38;
  for (let i = 0; i < rayCount; i++) {
    const t = i / Math.max(1, rayCount - 1);
    const y0 = h * (0.28 + t * 0.44);
    const y1 = h * (0.04 + t * 0.92);
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(w, y1);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Continuous seamless variable-profile fish body SkinnedMesh:
 * skinned across 5 spine bones [spine0 (head/chest), spine1 (mid), spine2 (rear), spine3 (peduncle), tail (tailBase)].
 */
function createFishBodyGeo(spec: CarpSpec, sizeMeta: SizeVariantMeta): THREE.BufferGeometry {
  const L = spec.length * sizeMeta.scale;
  const zSnout = L * 0.50;
  const zTail = -L * 0.50;

  const rings = 38;
  const radialSegs = 28;
  const stride = radialSegs + 1;
  const vCount = (rings + 1) * stride;

  const positions = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const skinIndices = new Uint16Array(vCount * 4);
  const skinWeights = new Float32Array(vCount * 4);

  // Normalized spine bone stops from snout (0) -> tail (1)
  const boneStops = [0.16, 0.42, 0.68, 0.86, 1.0];

  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    // Slight cosine clustering near snout & tail peduncle for velvety rounded contours!
    const tc = 0.5 - 0.5 * Math.cos(t * Math.PI);
    const z = THREE.MathUtils.lerp(zSnout, zTail, tc);

    // Natural juvenile -> adult proportion shift on head/body thickness
    const headBlend = 1 - smoothstep01((tc - spec.headRatio * 0.8) / 0.14);
    const rx =
      spec.maxHalfW *
      sizeMeta.scale *
      sizeMeta.widthMul *
      (1 + headBlend * (sizeMeta.headMul - 1)) *
      sampleKeyedProfile(spec.profileKeys, spec.rxMult, tc, 0.015);
    const ryTop =
      spec.maxTopH *
      sizeMeta.scale *
      sizeMeta.depthMul *
      (1 + headBlend * (sizeMeta.headMul - 1)) *
      sampleKeyedProfile(spec.profileKeys, spec.ryTopMult, tc, 0.015);
    const ryBot =
      spec.maxBotH *
      sizeMeta.scale *
      sizeMeta.depthMul *
      (1 + headBlend * (sizeMeta.headMul - 1)) *
      sampleKeyedProfile(spec.profileKeys, spec.ryBotMult, tc, 0.015);

    const poleClose = i === 0 || i === rings;

    // Smooth keel pinch on Silver Carp (full belly) & Bighead Carp (rear belly)
    let keelAmt = 0;
    if (spec.hasKeel === 'full' && tc > 0.16 && tc < 0.84) {
      keelAmt = 0.72 * Math.sin(((tc - 0.16) / 0.68) * Math.PI);
    } else if (spec.hasKeel === 'rear' && tc > 0.44 && tc < 0.84) {
      keelAmt = 0.62 * Math.sin(((tc - 0.44) / 0.40) * Math.PI);
    }

    // Gentle spine bone weights
    const rawW = [0, 0, 0, 0, 0];
    if (tc <= boneStops[0]) {
      rawW[0] = 1;
    } else if (tc <= boneStops[1]) {
      const s = smoothstep01((tc - boneStops[0]) / (boneStops[1] - boneStops[0]));
      rawW[0] = 1 - s;
      rawW[1] = s;
    } else if (tc <= boneStops[2]) {
      const s = smoothstep01((tc - boneStops[1]) / (boneStops[2] - boneStops[1]));
      rawW[1] = 1 - s;
      rawW[2] = s;
    } else if (tc <= boneStops[3]) {
      const s = smoothstep01((tc - boneStops[2]) / (boneStops[3] - boneStops[2]));
      rawW[2] = 1 - s;
      rawW[3] = s;
    } else {
      const s = smoothstep01((tc - boneStops[3]) / (boneStops[4] - boneStops[3]));
      rawW[3] = 1 - s;
      rawW[4] = s;
    }

    // Slight dorsal arch camber so Grass Carp stays straight torpedo and Common/Silver curve smoothly
    const archY =
      spec.id === 'common-carp'
        ? Math.sin(tc * Math.PI) * 0.022 * sizeMeta.scale
        : spec.id === 'grass-carp'
          ? 0.0
          : Math.sin(tc * Math.PI) * 0.012 * sizeMeta.scale;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let x = poleClose ? 0.002 * cosT : cosT * rx;
      let y = poleClose ? archY + 0.002 * sinT : archY + sinT * (sinT >= 0 ? ryTop : ryBot);

      // Knife-edge ventral keel ridge
      if (!poleClose && keelAmt > 0 && sinT < -0.45) {
        const k = Math.pow((-sinT - 0.45) / 0.55, 1.45);
        x *= 1 - keelAmt * k;
        y -= keelAmt * k * 0.026 * sizeMeta.scale;
      }

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - tc; // v=1 snout (canvasY=0), v=0 tail (canvasY=h)

      for (let k = 0; k < 4; k++) {
        skinIndices[idx * 4 + k] = 0;
        skinWeights[idx * 4 + k] = 0;
      }
      let outSlot = 0;
      for (let bi = 0; bi < 5 && outSlot < 4; bi++) {
        if (rawW[bi] > 0.001) {
          skinIndices[idx * 4 + outSlot] = bi;
          skinWeights[idx * 4 + outSlot] = rawW[bi];
          outSlot++;
        }
      }
    }
  }

  // Outward winding for +Z -> -Z rings: (a, c, b), (b, c, d)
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
 * Computes exact body cross-section coordinates at (tc, theta) so articulated
 * operculum flaps, gill slits, and jaws conform flush to the fish body.
 */
function sampleBodyPoint(
  spec: CarpSpec,
  sizeMeta: SizeVariantMeta,
  tc: number,
  theta: number
): THREE.Vector3 {
  const L = spec.length * sizeMeta.scale;
  const zSnout = L * 0.50;
  const z = zSnout - L * tc;
  const headBlend = 1 - smoothstep01((tc - 0.08) / Math.max(0.18, spec.headRatio - 0.04));
  const rx =
    spec.maxHalfW *
    sizeMeta.scale *
    sizeMeta.widthMul *
    (1 + headBlend * (sizeMeta.headMul - 1)) *
    sampleKeyedProfile(spec.profileKeys, spec.rxMult, tc, 0.015);
  const ryTop =
    spec.maxTopH *
    sizeMeta.scale *
    sizeMeta.depthMul *
    (1 + headBlend * (sizeMeta.headMul - 1)) *
    sampleKeyedProfile(spec.profileKeys, spec.ryTopMult, tc, 0.015);
  const ryBot =
    spec.maxBotH *
    sizeMeta.scale *
    sizeMeta.depthMul *
    (1 + headBlend * (sizeMeta.headMul - 1)) *
    sampleKeyedProfile(spec.profileKeys, spec.ryBotMult, tc, 0.015);
  const archY =
    spec.id === 'common-carp'
      ? Math.sin(tc * Math.PI) * 0.022 * sizeMeta.scale
      : spec.id === 'grass-carp'
        ? 0.0
        : Math.sin(tc * Math.PI) * 0.012 * sizeMeta.scale;
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  return new THREE.Vector3(cosT * rx, archY + sinT * (sinT >= 0 ? ryTop : ryBot), z);
}

/**
 * Builds a body-hugging curved operculum (gill cover) flap relative to its
 * front hinge pivot on spine0 so rotating around Y swings the rear edge cleanly outward.
 */
function createOperculumGeo(
  spec: CarpSpec,
  sizeMeta: SizeVariantMeta,
  side: 1 | -1,
  frontTc: number,
  backTc: number,
  hingePos: THREE.Vector3,
  offsetScale: number
): THREE.BufferGeometry {
  const segU = 7; // front -> rear
  const segV = 10; // bottom -> top
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const phiMin = -Math.PI * 0.34;
  const phiMax = Math.PI * 0.31;

  for (let i = 0; i <= segU; i++) {
    const tu = i / segU;
    for (let j = 0; j <= segV; j++) {
      const tv = j / segV;
      const phi = THREE.MathUtils.lerp(phiMin, phiMax, tv);
      const phiNorm = (phi - (phiMin + phiMax) * 0.5) / ((phiMax - phiMin) * 0.5);
      // Rounded opercular rear margin so the gill cover tapers naturally
      const edgeTaper = 1 - Math.pow(phiNorm, 2) * 0.42;
      const tc = THREE.MathUtils.lerp(frontTc, frontTc + (backTc - frontTc) * edgeTaper, tu);
      const theta = side === 1 ? phi : Math.PI - phi;
      const p = sampleBodyPoint(spec, sizeMeta, tc, theta);
      const outBias = (0.004 + tu * 0.009) * sizeMeta.scale * offsetScale;
      positions.push(
        p.x + side * outBias - hingePos.x,
        p.y - hingePos.y,
        p.z - hingePos.z
      );
      uvs.push(tu, tv);
    }
  }

  const stride = segV + 1;
  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      if (side === 1) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a recessed dark curved gill-slit crescent tucked flush behind the operculum margin.
 */
function createGillSlitGeo(
  spec: CarpSpec,
  sizeMeta: SizeVariantMeta,
  side: 1 | -1,
  backTc: number
): THREE.BufferGeometry {
  const segU = 3;
  const segV = 10;
  const positions: number[] = [];
  const indices: number[] = [];
  const phiMin = -Math.PI * 0.29;
  const phiMax = Math.PI * 0.26;
  const widthTc = 0.036;

  for (let i = 0; i <= segU; i++) {
    const tu = i / segU;
    for (let j = 0; j <= segV; j++) {
      const tv = j / segV;
      const phi = THREE.MathUtils.lerp(phiMin, phiMax, tv);
      const phiNorm = (phi - (phiMin + phiMax) * 0.5) / ((phiMax - phiMin) * 0.5);
      const edgeTaper = 1 - Math.pow(phiNorm, 2) * 0.36;
      const baseBack = backTc - (1 - edgeTaper) * 0.034;
      const tc = baseBack - (1 - tu) * widthTc * edgeTaper;
      const theta = side === 1 ? phi : Math.PI - phi;
      const p = sampleBodyPoint(spec, sizeMeta, tc, theta);
      positions.push(p.x + side * 0.0025 * sizeMeta.scale, p.y, p.z);
    }
  }

  const stride = segV + 1;
  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      if (side === 1) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a seamless body-conformed jaw shell (upper snout cap or lower mandible)
 * directly from sampleBodyPoint so the mouth sits 100% flush with zero floating gaps.
 */
function createJawShellGeo(
  spec: CarpSpec,
  sizeMeta: SizeVariantMeta,
  isUpper: boolean,
  startTc: number,
  endTc: number,
  hingePos: THREE.Vector3
): THREE.BufferGeometry {
  const segU = 6; // tip -> hinge
  const segV = 12; // left cheek -> center -> right cheek
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  // Upper covers upper arc (0.04π..0.96π), lower covers lower arc (1.04π..1.96π)
  const thetaA = isUpper ? Math.PI * 0.04 : Math.PI * 1.04;
  const thetaB = isUpper ? Math.PI * 0.96 : Math.PI * 1.96;

  for (let i = 0; i <= segU; i++) {
    const tu = i / segU;
    const tc = THREE.MathUtils.lerp(startTc, endTc, tu);
    for (let j = 0; j <= segV; j++) {
      const tv = j / segV;
      const theta = THREE.MathUtils.lerp(thetaA, thetaB, tv);
      const p = sampleBodyPoint(spec, sizeMeta, tc, theta);
      // Very subtle proud offset (+0.005*s at front lip tapering flush to body at hinge)
      const lipLift = (1 - tu * 0.72) * 0.006 * sizeMeta.scale;
      const nX = Math.cos(theta);
      const nY = Math.sin(theta);
      const mouthSlope =
        (isUpper ? 0.003 : -0.003) * sizeMeta.scale * (1 - tu);
      positions.push(
        p.x + nX * lipLift - hingePos.x,
        p.y + nY * lipLift + mouthSlope - hingePos.y,
        p.z + (1 - tu) * 0.004 * sizeMeta.scale - hingePos.z
      );
      uvs.push(tv, tu);
    }
  }

  const stride = segV + 1;
  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Renders a crisp high-DPI flat-vector rounded nameplate Sprite for species & size labels.
 */
function createNameplateSprite(
  title: string,
  subtitle: string | undefined,
  accentHex: string,
  scaleX: number,
  scaleY: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  trackTex: <T extends THREE.Texture>(t: T) => T
): THREE.Sprite {
  void trackGeo;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = subtitle ? 116 : 74;
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const r = 18;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.beginPath();
  ctx.roundRect(6, 6, w - 12, h - 12, r);
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Left color swatch stripe
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.roundRect(14, 14, 14, h - 28, 7);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.textBaseline = 'middle';
  ctx.font = subtitle ? '700 32px Inter, system-ui, sans-serif' : '700 28px Inter, system-ui, sans-serif';
  ctx.fillText(title, 44, subtitle ? h * 0.37 : h * 0.51);

  if (subtitle) {
    ctx.fillStyle = '#475569';
    ctx.font = 'italic 500 20px Inter, system-ui, sans-serif';
    ctx.fillText(subtitle, 44, h * 0.72);
  }

  const tex = trackTex(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = trackMat(
    new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    })
  );
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scaleX, scaleY, 1);
  return sprite;
}

function createExtrudedFinGeo(shape: THREE.Shape, thickness = 0.016): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.45,
    bevelSize: thickness * 0.35,
    bevelSegments: 2,
    curveSegments: 14,
  });
  // Normalize UVs cleanly into 0..1 for fin-ray texture
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const sx = Math.max(1e-4, bb.max.x - bb.min.x);
  const sy = Math.max(1e-4, bb.max.y - bb.min.y);
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) - bb.min.x) / sx, (pos.getY(i) - bb.min.y) / sy);
  }
  uv.needsUpdate = true;
  // Center thickness on Z=0 plane
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

function buildCaudalShape(span: number, length: number, fork: number): THREE.Shape {
  const s = new THREE.Shape();
  // Base sits at x = 0 (attached cleanly into tail peduncle), extends in -X (rotated onto -Z in world)
  const h = span * 0.5;
  const notch = -length * (1 - fork);
  s.moveTo(0.03, -h * 0.16);
  s.quadraticCurveTo(-length * 0.45, -h * 0.72, -length, -h);
  s.quadraticCurveTo(-length * 0.88, -h * 0.42, notch, 0);
  s.quadraticCurveTo(-length * 0.88, h * 0.42, -length, h);
  s.quadraticCurveTo(-length * 0.45, h * 0.72, 0.03, h * 0.16);
  s.closePath();
  return s;
}

function buildDorsalShape(len: number, height: number, isLongCommon: boolean): THREE.Shape {
  const s = new THREE.Shape();
  // Extends from x = 0 (front) to x = -len (back), rising in +Y
  if (isLongCommon) {
    // Signature long continuous sweeping dorsal fin of Common Carp!
    s.moveTo(0, -0.025);
    s.quadraticCurveTo(-len * 0.08, height * 1.05, -len * 0.22, height * 0.94);
    s.quadraticCurveTo(-len * 0.56, height * 0.68, -len * 0.92, height * 0.62);
    s.quadraticCurveTo(-len * 1.02, height * 0.35, -len, -0.025);
    s.closePath();
  } else {
    s.moveTo(0, -0.025);
    s.quadraticCurveTo(-len * 0.25, height * 1.05, -len * 0.52, height * 0.96);
    s.quadraticCurveTo(-len * 0.88, height * 0.58, -len, -0.025);
    s.closePath();
  }
  return s;
}

function buildPectoralShape(len: number, wid: number): THREE.Shape {
  const s = new THREE.Shape();
  // Base at (0,0), extends backward in -X and slightly down in -Y
  s.moveTo(0.015, 0.012);
  s.quadraticCurveTo(-len * 0.38, wid * 0.36, -len, -wid * 0.32);
  s.quadraticCurveTo(-len * 0.62, -wid * 0.72, -len * 0.18, -wid * 0.36);
  s.quadraticCurveTo(-0.02, -wid * 0.14, 0.015, -0.015);
  s.closePath();
  return s;
}

function buildVentralFinShape(size: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.015, 0.02);
  s.quadraticCurveTo(-size * 0.28, -size * 0.82, -size * 0.88, -size * 0.74);
  s.quadraticCurveTo(-size * 0.72, -size * 0.22, -size * 0.55, 0.02);
  s.closePath();
  return s;
}

export function createFlatCastFishPack(
  initialConfig: FishConfig,
  maxAnisotropy = 4
): FishPackController {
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
  root.name = 'FlatCastCarpFishPack';

  const showcaseGroup = new THREE.Group();
  showcaseGroup.name = 'CarpSpeciesShowcase';
  root.add(showcaseGroup);

  const trioGroup = new THREE.Group();
  trioGroup.name = 'CarpSpeciesTrio';
  root.add(trioGroup);

  const schoolGroup = new THREE.Group();
  schoolGroup.name = 'CarpSchool';
  root.add(schoolGroup);

  const singleGroup = new THREE.Group();
  singleGroup.name = 'CarpSingleInspector';
  root.add(singleGroup);

  const labelsGroup = new THREE.Group();
  labelsGroup.name = 'CarpNameplates';
  root.add(labelsGroup);

  const pondGroup = new THREE.Group();
  pondGroup.name = 'StylizedCarpPond';
  root.add(pondGroup);

  const gradientMap = trackTex(createSoftTwoToneGradientMap());
  const outlineMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#1F252E', side: THREE.BackSide })
  );

  // Per-species shared textures & paired Toon/PBR materials
  const bodyTexMap = new Map<FishSpeciesId, THREE.CanvasTexture>();
  const upperFinTexMap = new Map<FishSpeciesId, THREE.CanvasTexture>();
  const lowerFinTexMap = new Map<FishSpeciesId, THREE.CanvasTexture>();

  const matBindings: Array<{
    mesh: THREE.Mesh | THREE.SkinnedMesh;
    toon: THREE.Material;
    pbr: THREE.Material;
  }> = [];
  const outlineMeshes: THREE.Object3D[] = [];

  let currentConfig: FishConfig = { ...initialConfig };
  let exportPBR = false;

  const getSpeciesTextures = (spec: CarpSpec) => {
    if (!bodyTexMap.has(spec.id)) {
      bodyTexMap.set(spec.id, trackTex(createCarpBodyTexture(spec, maxAnisotropy)));
      upperFinTexMap.set(
        spec.id,
        trackTex(createFinTexture(spec.palette.finBase, spec.palette.finTip, spec.palette.finRay, spec.id === 'common-carp' ? 14 : 9))
      );
      lowerFinTexMap.set(
        spec.id,
        trackTex(createFinTexture(spec.palette.lowerFinBase, spec.palette.lowerFinTip, spec.palette.finRay, 8))
      );
    }
    return {
      bodyTex: bodyTexMap.get(spec.id)!,
      upperFinTex: upperFinTexMap.get(spec.id)!,
      lowerFinTex: lowerFinTexMap.get(spec.id)!,
    };
  };

  const speciesMats = new Map<
    FishSpeciesId,
    {
      bodyToon: THREE.MeshToonMaterial;
      bodyPbr: THREE.MeshStandardMaterial;
      upperFinToon: THREE.MeshToonMaterial;
      upperFinPbr: THREE.MeshStandardMaterial;
      lowerFinToon: THREE.MeshToonMaterial;
      lowerFinPbr: THREE.MeshStandardMaterial;
      irisToon: THREE.MeshToonMaterial;
      irisPbr: THREE.MeshStandardMaterial;
      lipToon: THREE.MeshToonMaterial;
      lipPbr: THREE.MeshStandardMaterial;
      operculumToon: THREE.MeshToonMaterial;
      operculumPbr: THREE.MeshStandardMaterial;
      gillInnerMat: THREE.MeshBasicMaterial;
      mouthInnerMat: THREE.MeshBasicMaterial;
      pupilMat: THREE.MeshBasicMaterial;
      catchMat: THREE.MeshBasicMaterial;
    }
  >();

  const getMats = (spec: CarpSpec) => {
    if (!speciesMats.has(spec.id)) {
      const { bodyTex, upperFinTex, lowerFinTex } = getSpeciesTextures(spec);
      const p = spec.palette;
      const opercCol = mixHex(p.headTint, p.midFlank, 0.25);
      speciesMats.set(spec.id, {
        bodyToon: trackMat(new THREE.MeshToonMaterial({ color: '#FFFFFF', map: bodyTex, gradientMap })),
        bodyPbr: trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: bodyTex, roughness: 0.88, metalness: 0 })),
        upperFinToon: trackMat(
          new THREE.MeshToonMaterial({
            color: '#FFFFFF',
            map: upperFinTex,
            gradientMap,
            transparent: true,
            opacity: 0.94,
          })
        ),
        upperFinPbr: trackMat(
          new THREE.MeshStandardMaterial({
            color: '#FFFFFF',
            map: upperFinTex,
            roughness: 0.85,
            metalness: 0,
            transparent: true,
            opacity: 0.94,
          })
        ),
        lowerFinToon: trackMat(
          new THREE.MeshToonMaterial({
            color: '#FFFFFF',
            map: lowerFinTex,
            gradientMap,
            transparent: true,
            opacity: 0.94,
          })
        ),
        lowerFinPbr: trackMat(
          new THREE.MeshStandardMaterial({
            color: '#FFFFFF',
            map: lowerFinTex,
            roughness: 0.85,
            metalness: 0,
            transparent: true,
            opacity: 0.94,
          })
        ),
        irisToon: trackMat(new THREE.MeshToonMaterial({ color: p.eyeIris, gradientMap })),
        irisPbr: trackMat(new THREE.MeshStandardMaterial({ color: p.eyeIris, roughness: 0.6, metalness: 0 })),
        lipToon: trackMat(new THREE.MeshToonMaterial({ color: p.lipColor, gradientMap })),
        lipPbr: trackMat(new THREE.MeshStandardMaterial({ color: p.lipColor, roughness: 0.86, metalness: 0 })),
        operculumToon: trackMat(
          new THREE.MeshToonMaterial({
            color: opercCol,
            gradientMap,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        ),
        operculumPbr: trackMat(
          new THREE.MeshStandardMaterial({
            color: opercCol,
            roughness: 0.86,
            metalness: 0,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        ),
        gillInnerMat: trackMat(
          new THREE.MeshBasicMaterial({
            color: '#7C2C34',
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        ),
        mouthInnerMat: trackMat(
          new THREE.MeshBasicMaterial({
            color: '#2B1B20',
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
          })
        ),
        pupilMat: trackMat(new THREE.MeshBasicMaterial({ color: '#171C22' })),
        catchMat: trackMat(new THREE.MeshBasicMaterial({ color: '#FFFFFF' })),
      });
    }
    return speciesMats.get(spec.id)!;
  };

  const bindMesh = <T extends THREE.Mesh | THREE.SkinnedMesh>(
    mesh: T,
    toon: THREE.Material,
    pbr: THREE.Material
  ): T => {
    mesh.material = currentConfig.shadingMode === 'toon' ? toon : pbr;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    matBindings.push({ mesh, toon, pbr });
    return mesh;
  };

  const createRiggedCarp = (
    species: FishSpeciesId,
    size: FishSizeId,
    phaseOffset: number
  ): FishRigInstance => {
    const spec = CARP_SPECS[species];
    const sMeta = SIZE_VARIANTS[size];
    const mats = getMats(spec);
    const L = spec.length * sMeta.scale;
    const zSnout = L * 0.50;

    const fishRoot = new THREE.Group();
    fishRoot.name = `Carp_${species}_${size}`;
    fishRoot.rotation.order = 'YXZ';

    // 5-bone traveling S-wave spine skeleton
    const spine0 = new THREE.Bone();
    spine0.name = 'HeadChest';
    spine0.position.set(0, 0, zSnout - L * 0.16);
    fishRoot.add(spine0);

    const spine1 = new THREE.Bone();
    spine1.name = 'MidBody';
    spine1.position.set(0, 0, -L * 0.26);
    spine0.add(spine1);

    const spine2 = new THREE.Bone();
    spine2.name = 'RearBody';
    spine2.position.set(0, 0, -L * 0.26);
    spine1.add(spine2);

    const spine3 = new THREE.Bone();
    spine3.name = 'Peduncle';
    spine3.position.set(0, 0, -L * 0.18);
    spine2.add(spine3);

    const tail = new THREE.Bone();
    tail.name = 'TailBase';
    tail.position.set(0, 0, -L * 0.14);
    spine3.add(tail);

    fishRoot.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton([spine0, spine1, spine2, spine3, tail]);

    const bodyGeo = trackGeo(createFishBodyGeo(spec, sMeta));
    const bodyMesh = bindMesh(new THREE.SkinnedMesh(bodyGeo, mats.bodyToon), mats.bodyToon, mats.bodyPbr);
    bodyMesh.name = `${species}_${size}_body`;
    bodyMesh.frustumCulled = false;
    bodyMesh.bind(skeleton);
    fishRoot.add(bodyMesh);

    // Optional clean silhouette outline (off by default for lineless flat vector look!)
    const outGeo = trackGeo(bodyGeo.clone());
    const outPos = outGeo.attributes.position as THREE.BufferAttribute;
    const outNorm = outGeo.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < outPos.count; i++) {
      outPos.setXYZ(
        i,
        outPos.getX(i) + outNorm.getX(i) * 0.011 * sMeta.scale,
        outPos.getY(i) + outNorm.getY(i) * 0.011 * sMeta.scale,
        outPos.getZ(i) + outNorm.getZ(i) * 0.011 * sMeta.scale
      );
    }
    outPos.needsUpdate = true;
    const bodyOut = new THREE.SkinnedMesh(outGeo, outlineMat);
    bodyOut.frustumCulled = false;
    bodyOut.bind(skeleton);
    bodyOut.visible = currentConfig.showOutline;
    fishRoot.add(bodyOut);
    outlineMeshes.push(bodyOut);

    // Local coordinates on spine0 (anchored at tc = 0.16)
    const s0LocalZ = (tc: number) => zSnout - L * tc - spine0.position.z;
    const s1LocalZ = (tc: number) => zSnout - L * tc - (spine0.position.z + spine1.position.z);
    const s2LocalZ = (tc: number) =>
      zSnout - L * tc - (spine0.position.z + spine1.position.z + spine2.position.z);

    // --- Distinctive Species-Specific Eyes (LOW-SET below mouth line on Silver & Bighead!) ---
    const eyeTc = species === 'bighead-carp' ? 0.115 : 0.105;
    const eyeZ = s0LocalZ(eyeTc);
    const eyeRx =
      spec.maxHalfW *
      sMeta.scale *
      sMeta.widthMul *
      sMeta.headMul *
      sampleKeyedProfile(spec.profileKeys, spec.rxMult, eyeTc, 0.02);
    const eyeY = spec.eyeRelY * sMeta.scale * sMeta.depthMul;
    const eyeR = spec.eyeRadius * sMeta.scale * sMeta.eyeMul;

    const irisGeo = trackGeo(new THREE.SphereGeometry(eyeR, 14, 12));
    const pupilGeo = trackGeo(new THREE.SphereGeometry(eyeR * 0.62, 12, 10));
    const catchGeo = trackGeo(new THREE.SphereGeometry(eyeR * 0.24, 8, 8));

    for (const s of [-1, 1]) {
      const eyeGrp = new THREE.Group();
      eyeGrp.position.set(s * (eyeRx * 0.88), eyeY, eyeZ);
      eyeGrp.rotation.y = s * 0.30;
      spine0.add(eyeGrp);

      const iris = bindMesh(new THREE.Mesh(irisGeo, mats.irisToon), mats.irisToon, mats.irisPbr);
      iris.scale.set(0.62, 1.0, 1.0);
      eyeGrp.add(iris);

      const pupil = new THREE.Mesh(pupilGeo, mats.pupilMat);
      pupil.scale.set(0.55, 1.0, 1.0);
      pupil.position.set(s * eyeR * 0.36, 0, eyeR * 0.08);
      eyeGrp.add(pupil);

      const catchDot = new THREE.Mesh(catchGeo, mats.catchMat);
      catchDot.position.set(s * eyeR * 0.56, eyeR * 0.26, eyeR * 0.24);
      eyeGrp.add(catchDot);
    }

    // --- Seamless Head-Conformed Articulated Mouth Rig (Zero Floating Gaps!) ---
    const mouthY = spec.mouthRelY * sMeta.scale * sMeta.depthMul;
    const upperHingeTc = 0.085;
    const lowerHingeTc = 0.105;
    const upperHingeZ = s0LocalZ(upperHingeTc);
    const lowerHingeZ = s0LocalZ(lowerHingeTc);
    const snoutLipPt = sampleBodyPoint(spec, sMeta, 0.022, 0);
    const lipSpanX = Math.max(0.032 * sMeta.scale, snoutLipPt.x * 0.86);

    // Recessed dark inner mouth throat hidden cleanly inside head when closed
    const oralGeo = trackGeo(new THREE.SphereGeometry(lipSpanX * 0.82, 14, 10));
    const oralCavity = new THREE.Mesh(oralGeo, mats.mouthInnerMat);
    oralCavity.position.set(0, mouthY * 0.35, s0LocalZ(0.042));
    oralCavity.scale.set(0.92, 0.08, 1.05);
    oralCavity.visible = false;
    spine0.add(oralCavity);

    // Hinged Upper Snout Cap conformed directly to head contour
    const upperHingePos = new THREE.Vector3(0, mouthY * 0.25, zSnout - L * upperHingeTc);
    const upperJaw = new THREE.Group();
    upperJaw.name = 'UpperJaw';
    upperJaw.position.set(0, mouthY * 0.25, upperHingeZ);
    const upperShellGeo = trackGeo(
      createJawShellGeo(spec, sMeta, true, 0.008, upperHingeTc, upperHingePos)
    );
    const upperShell = bindMesh(
      new THREE.Mesh(upperShellGeo, mats.operculumToon),
      mats.operculumToon,
      mats.operculumPbr
    );
    upperJaw.add(upperShell);
    // Soft rounded upper lip rim hugging the front snout seam
    const upperRimGeo = trackGeo(new THREE.SphereGeometry(lipSpanX * 0.72, 12, 8));
    const upperRim = bindMesh(
      new THREE.Mesh(upperRimGeo, mats.lipToon),
      mats.lipToon,
      mats.lipPbr
    );
    upperRim.position.set(0, 0.004 * sMeta.scale, s0LocalZ(0.016) - upperHingeZ);
    upperRim.scale.set(1.06, 0.30, 0.56);
    upperJaw.add(upperRim);
    spine0.add(upperJaw);

    // Hinged Lower Mandible conformed directly to chin/throat contour
    const lowerHingePos = new THREE.Vector3(0, mouthY * 0.25 - 0.006 * sMeta.scale, zSnout - L * lowerHingeTc);
    const lowerJaw = new THREE.Group();
    lowerJaw.name = 'LowerJaw';
    lowerJaw.position.set(0, mouthY * 0.25 - 0.006 * sMeta.scale, lowerHingeZ);
    const lowerShellGeo = trackGeo(
      createJawShellGeo(spec, sMeta, false, 0.012, lowerHingeTc, lowerHingePos)
    );
    const lowerShell = bindMesh(
      new THREE.Mesh(lowerShellGeo, mats.operculumToon),
      mats.operculumToon,
      mats.operculumPbr
    );
    lowerJaw.add(lowerShell);
    // Soft rounded lower lip rim tucked seamlessly under upper lip seam
    const lowerRimGeo = trackGeo(new THREE.SphereGeometry(lipSpanX * 0.66, 12, 8));
    const lowerRim = bindMesh(
      new THREE.Mesh(lowerRimGeo, mats.lipToon),
      mats.lipToon,
      mats.lipPbr
    );
    lowerRim.position.set(0, -0.002 * sMeta.scale, s0LocalZ(0.018) - lowerHingeZ);
    lowerRim.scale.set(1.02, 0.28, 0.52);
    lowerJaw.add(lowerRim);
    spine0.add(lowerJaw);

    const barbels: THREE.Group[] = [];
    if (spec.barbels) {
      // 4 animated curved whiskers rooted right inside Common Carp's upper lip corners!
      const barbRootZ = s0LocalZ(0.030) - upperHingeZ;
      const barbAnchorPt = sampleBodyPoint(spec, sMeta, 0.030, 0);
      const longCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.044 * sMeta.scale, -0.022 * sMeta.scale, -0.028 * sMeta.scale),
        new THREE.Vector3(0.068 * sMeta.scale, -0.064 * sMeta.scale, -0.082 * sMeta.scale),
      ]);
      const shortCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.030 * sMeta.scale, -0.016 * sMeta.scale, -0.014 * sMeta.scale),
        new THREE.Vector3(0.044 * sMeta.scale, -0.040 * sMeta.scale, -0.046 * sMeta.scale),
      ]);
      const longBarbGeo = trackGeo(new THREE.TubeGeometry(longCurve, 10, 0.008 * sMeta.scale, 6, false));
      const shortBarbGeo = trackGeo(new THREE.TubeGeometry(shortCurve, 8, 0.0065 * sMeta.scale, 6, false));

      for (const s of [-1, 1]) {
        const bLong = new THREE.Group();
        bLong.position.set(s * barbAnchorPt.x * 0.72, -0.006 * sMeta.scale, barbRootZ);
        const ml = bindMesh(new THREE.Mesh(longBarbGeo, mats.lipToon), mats.lipToon, mats.lipPbr);
        ml.scale.x = s;
        bLong.add(ml);
        upperJaw.add(bLong);
        barbels.push(bLong);

        const bShort = new THREE.Group();
        bShort.position.set(s * barbAnchorPt.x * 0.56, 0.008 * sMeta.scale, barbRootZ + 0.018 * sMeta.scale);
        const ms = bindMesh(new THREE.Mesh(shortBarbGeo, mats.lipToon), mats.lipToon, mats.lipPbr);
        ms.scale.x = s;
        bShort.add(ms);
        upperJaw.add(bShort);
        barbels.push(bShort);
      }
    }

    // --- Articulated Gill Opercula (Body-Hugging Flaps + Recessed Dark Gill Slits) ---
    const gillFrontTc = Math.max(0.11, spec.headRatio - 0.095);
    const gillBackTc = spec.headRatio + 0.006;

    const leftHingeWorld = sampleBodyPoint(spec, sMeta, gillFrontTc, 0);
    const leftGill = new THREE.Group();
    leftGill.name = 'LeftGillOperculum';
    leftGill.position.set(leftHingeWorld.x, leftHingeWorld.y, leftHingeWorld.z - spine0.position.z);
    const lOpercGeo = trackGeo(createOperculumGeo(spec, sMeta, 1, gillFrontTc, gillBackTc, leftHingeWorld, 1.0));
    const lOpercOuter = bindMesh(new THREE.Mesh(lOpercGeo, mats.operculumToon), mats.operculumToon, mats.operculumPbr);
    leftGill.add(lOpercOuter);
    // Thin dark gill-red inner lining visible only when flap flares outward
    const lOpercInnerGeo = trackGeo(createOperculumGeo(spec, sMeta, 1, gillFrontTc, gillBackTc, leftHingeWorld, 0.45));
    const lOpercInner = new THREE.Mesh(lOpercInnerGeo, mats.gillInnerMat);
    leftGill.add(lOpercInner);
    spine0.add(leftGill);

    const lSlitGeo = trackGeo(createGillSlitGeo(spec, sMeta, 1, gillBackTc));
    const leftGillSlit = new THREE.Mesh(lSlitGeo, mats.mouthInnerMat);
    leftGillSlit.position.set(0, 0, -spine0.position.z);
    leftGillSlit.scale.set(1, 0.96, 1);
    spine0.add(leftGillSlit);

    const rightHingeWorld = sampleBodyPoint(spec, sMeta, gillFrontTc, Math.PI);
    const rightGill = new THREE.Group();
    rightGill.name = 'RightGillOperculum';
    rightGill.position.set(rightHingeWorld.x, rightHingeWorld.y, rightHingeWorld.z - spine0.position.z);
    const rOpercGeo = trackGeo(createOperculumGeo(spec, sMeta, -1, gillFrontTc, gillBackTc, rightHingeWorld, 1.0));
    const rOpercOuter = bindMesh(new THREE.Mesh(rOpercGeo, mats.operculumToon), mats.operculumToon, mats.operculumPbr);
    rightGill.add(rOpercOuter);
    const rOpercInnerGeo = trackGeo(createOperculumGeo(spec, sMeta, -1, gillFrontTc, gillBackTc, rightHingeWorld, 0.45));
    const rOpercInner = new THREE.Mesh(rOpercInnerGeo, mats.gillInnerMat);
    rightGill.add(rOpercInner);
    spine0.add(rightGill);

    const rSlitGeo = trackGeo(createGillSlitGeo(spec, sMeta, -1, gillBackTc));
    const rightGillSlit = new THREE.Mesh(rSlitGeo, mats.mouthInnerMat);
    rightGillSlit.position.set(0, 0, -spine0.position.z);
    rightGillSlit.scale.set(1, 0.96, 1);
    spine0.add(rightGillSlit);

    // --- Rigged Dorsal Fin (LONG sweeping crest on Common Carp!) ---
    const dorsal = new THREE.Group();
    const dLen = (spec.dorsalEndZ - spec.dorsalStartZ) * L;
    const dHeight = spec.dorsalHeight * sMeta.scale * sMeta.finMul;
    const dAttachTc = spec.dorsalStartZ;
    const dAttachY =
      spec.maxTopH *
      sMeta.scale *
      sMeta.depthMul *
      sampleKeyedProfile(spec.profileKeys, spec.ryTopMult, dAttachTc + 0.06, 0.02);
    dorsal.position.set(0, dAttachY - 0.015 * sMeta.scale, s1LocalZ(dAttachTc));
    const dorsalGeo = trackGeo(createExtrudedFinGeo(buildDorsalShape(dLen, dHeight, species === 'common-carp'), 0.014 * sMeta.scale));
    dorsalGeo.rotateY(-Math.PI / 2); // align fin blade along -Z tail axis
    const dorsalMesh = bindMesh(new THREE.Mesh(dorsalGeo, mats.upperFinToon), mats.upperFinToon, mats.upperFinPbr);
    dorsal.add(dorsalMesh);
    spine1.add(dorsal);

    // --- Rigged Forked Caudal Tail Fin (attached cleanly to TailBase bone!) ---
    const caudal = new THREE.Group();
    caudal.position.set(0, 0, 0.02 * sMeta.scale);
    const caudalGeo = trackGeo(
      createExtrudedFinGeo(
        buildCaudalShape(
          spec.caudalSpan * sMeta.scale * sMeta.finMul,
          spec.caudalLength * sMeta.scale * sMeta.finMul,
          spec.caudalFork
        ),
        0.013 * sMeta.scale
      )
    );
    caudalGeo.rotateY(-Math.PI / 2);
    const caudalMesh = bindMesh(new THREE.Mesh(caudalGeo, mats.upperFinToon), mats.upperFinToon, mats.upperFinPbr);
    caudal.add(caudalMesh);
    tail.add(caudal);

    // --- Rigged Paired Pectoral Fins (EXTRA LONG sweeping on Bighead Carp; warm orange-red on Common!) ---
    const pecLen = spec.pecLength * sMeta.scale * sMeta.finMul;
    const pecWid = spec.pecWidth * sMeta.scale * sMeta.finMul;
    const pecGeo = trackGeo(createExtrudedFinGeo(buildPectoralShape(pecLen, pecWid), 0.012 * sMeta.scale));
    pecGeo.rotateY(-Math.PI / 2);

    const pecTc = spec.headRatio + 0.015;
    const pecRx =
      spec.maxHalfW *
      sMeta.scale *
      sMeta.widthMul *
      sampleKeyedProfile(spec.profileKeys, spec.rxMult, pecTc, 0.02);
    const pecY =
      -spec.maxBotH *
      sMeta.scale *
      sMeta.depthMul *
      sampleKeyedProfile(spec.profileKeys, spec.ryBotMult, pecTc, 0.02) *
      0.56;

    const leftPec = new THREE.Group();
    leftPec.position.set(pecRx * 0.86, pecY, s0LocalZ(pecTc));
    const leftPecMesh = bindMesh(new THREE.Mesh(pecGeo, mats.lowerFinToon), mats.lowerFinToon, mats.lowerFinPbr);
    leftPecMesh.rotation.set(0.18, -0.48, 0.35);
    leftPec.add(leftPecMesh);
    spine0.add(leftPec);

    const rightPec = new THREE.Group();
    rightPec.position.set(-pecRx * 0.86, pecY, s0LocalZ(pecTc));
    const rightPecMesh = bindMesh(new THREE.Mesh(pecGeo, mats.lowerFinToon), mats.lowerFinToon, mats.lowerFinPbr);
    rightPecMesh.rotation.set(0.18, 0.48, -0.35);
    rightPec.add(rightPecMesh);
    spine0.add(rightPec);

    // --- Rigged Paired Pelvic Fins ---
    const pelGeo = trackGeo(createExtrudedFinGeo(buildVentralFinShape(spec.pelvicSize * sMeta.scale * sMeta.finMul), 0.010 * sMeta.scale));
    pelGeo.rotateY(-Math.PI / 2);
    const pelTc = spec.id === 'bighead-carp' ? 0.50 : 0.44;
    const pelY =
      -spec.maxBotH *
      sMeta.scale *
      sMeta.depthMul *
      sampleKeyedProfile(spec.profileKeys, spec.ryBotMult, pelTc, 0.02) *
      0.86;
    const pelRx =
      spec.maxHalfW *
      sMeta.scale *
      sMeta.widthMul *
      sampleKeyedProfile(spec.profileKeys, spec.rxMult, pelTc, 0.02) *
      0.34;

    const leftPelvic = new THREE.Group();
    leftPelvic.position.set(pelRx, pelY, s1LocalZ(pelTc));
    const lpM = bindMesh(new THREE.Mesh(pelGeo, mats.lowerFinToon), mats.lowerFinToon, mats.lowerFinPbr);
    lpM.rotation.z = 0.34;
    leftPelvic.add(lpM);
    spine1.add(leftPelvic);

    const rightPelvic = new THREE.Group();
    rightPelvic.position.set(-pelRx, pelY, s1LocalZ(pelTc));
    const rpM = bindMesh(new THREE.Mesh(pelGeo, mats.lowerFinToon), mats.lowerFinToon, mats.lowerFinPbr);
    rpM.rotation.z = -0.34;
    rightPelvic.add(rpM);
    spine1.add(rightPelvic);

    // --- Rigged Anal Fin ---
    const analGeo = trackGeo(createExtrudedFinGeo(buildVentralFinShape(spec.analSize * sMeta.scale * sMeta.finMul), 0.010 * sMeta.scale));
    analGeo.rotateY(-Math.PI / 2);
    const analTc = 0.72;
    const analY =
      -spec.maxBotH *
      sMeta.scale *
      sMeta.depthMul *
      sampleKeyedProfile(spec.profileKeys, spec.ryBotMult, analTc, 0.02) *
      0.84;
    const anal = new THREE.Group();
    anal.position.set(0, analY, s2LocalZ(analTc));
    anal.add(bindMesh(new THREE.Mesh(analGeo, mats.lowerFinToon), mats.lowerFinToon, mats.lowerFinPbr));
    spine2.add(anal);

    return {
      id: `${species}-${size}`,
      species,
      size,
      root: fishRoot,
      bodyMesh,
      bones: {
        spine0,
        spine1,
        spine2,
        spine3,
        tail,
        leftPec,
        rightPec,
        leftPelvic,
        rightPelvic,
        dorsal,
        anal,
        caudal,
        upperJaw,
        lowerJaw,
        oralCavity,
        leftGill,
        rightGill,
        leftGillSlit,
        rightGillSlit,
        barbels,
      },
      phaseOffset,
      baseLength: L,
    };
  };

  // --- Build ALL 12 Carp Variants (4 Species × 3 Sizes: Small, Medium, Large) ---
  const speciesOrder: FishSpeciesId[] = [
    'grass-carp',
    'silver-carp',
    'bighead-carp',
    'common-carp',
  ];
  const sizeOrder: FishSizeId[] = ['small', 'medium', 'large'];

  const showcaseInstances: FishRigInstance[] = [];
  const trioMap = new Map<FishSpeciesId, { group: THREE.Group; instances: FishRigInstance[] }>();
  const schoolInstances: FishRigInstance[] = [];
  const singleMap = new Map<string, FishRigInstance>();

  const showcaseLabels = new THREE.Group();
  labelsGroup.add(showcaseLabels);
  const trioLabelsMap = new Map<FishSpeciesId, THREE.Group>();
  const singleLabelsMap = new Map<string, THREE.Sprite>();

  // 1. Showcase 4 × 3 Studio Lineup (clean profile view facing +X right with crisp names!)
  speciesOrder.forEach((sp, rIdx) => {
    const spMeta = FISH_SPECIES_OPTIONS.find((o) => o.id === sp)!;
    const rowY = (1.5 - rIdx) * 1.12 + 0.15;
    const rowLabel = createNameplateSprite(
      spMeta.label,
      spMeta.scientific,
      spMeta.bodyHex,
      1.95,
      0.44,
      trackGeo,
      trackMat,
      trackTex
    );
    rowLabel.position.set(-4.35, rowY, 0);
    showcaseLabels.add(rowLabel);

    sizeOrder.forEach((sz, cIdx) => {
      const fish = createRiggedCarp(sp, sz, rIdx * 1.4 + cIdx * 0.9);
      const colX = cIdx === 0 ? -2.45 : cIdx === 1 ? -0.35 : 2.35;
      fish.root.position.set(colX, rowY, 0);
      fish.root.rotation.y = Math.PI * 0.5; // crisp right-facing side profile!
      showcaseGroup.add(fish.root);
      showcaseInstances.push(fish);

      const szSpec = FISH_SIZE_SPECS[sp][sz];
      const szLabel = createNameplateSprite(
        `${sz.charAt(0).toUpperCase() + sz.slice(1)} · ${szSpec.lengthCm} cm (${szSpec.weightKg} kg)`,
        undefined,
        spMeta.accentHex,
        1.15,
        0.18,
        trackGeo,
        trackMat,
        trackTex
      );
      szLabel.position.set(colX, rowY - 0.44 - (sz === 'large' ? 0.12 : 0), 0.15);
      showcaseLabels.add(szLabel);
    });
  });

  // 1b. Per-Species Trio View (isolates ONE species with Small, Medium, Large side by side + big banner!)
  speciesOrder.forEach((sp) => {
    const spMeta = FISH_SPECIES_OPTIONS.find((o) => o.id === sp)!;
    const grp = new THREE.Group();
    grp.name = `Trio_${sp}`;
    trioGroup.add(grp);

    const lblGrp = new THREE.Group();
    labelsGroup.add(lblGrp);
    const header = createNameplateSprite(
      spMeta.label,
      `${spMeta.scientific} · Small, Medium & Large`,
      spMeta.bodyHex,
      2.65,
      0.58,
      trackGeo,
      trackMat,
      trackTex
    );
    header.position.set(0, 1.38, 0);
    lblGrp.add(header);

    const insts: FishRigInstance[] = [];
    sizeOrder.forEach((sz, cIdx) => {
      const fish = createRiggedCarp(sp, sz, cIdx * 0.9);
      const colX = cIdx === 0 ? -2.35 : cIdx === 1 ? -0.15 : 2.55;
      fish.root.position.set(colX, 0.15, 0);
      fish.root.rotation.y = Math.PI * 0.5;
      grp.add(fish.root);
      insts.push(fish);

      const szSpec = FISH_SIZE_SPECS[sp][sz];
      const plate = createNameplateSprite(
        `${sz.charAt(0).toUpperCase() + sz.slice(1)} · ${szSpec.stage}`,
        `${szSpec.lengthCm} cm (${szSpec.lengthRangeCm}) · ${szSpec.weightKg} kg`,
        spMeta.bodyHex,
        1.55,
        0.34,
        trackGeo,
        trackMat,
        trackTex
      );
      plate.position.set(colX, -0.68 - (sz === 'large' ? 0.14 : 0), 0.2);
      lblGrp.add(plate);
    });
    trioMap.set(sp, { group: grp, instances: insts });
    trioLabelsMap.set(sp, lblGrp);
  });

  // 2. Organic Swimming School (12 fish orbiting together at varied depths & heights)
  const schoolRng = seededRandom(5204);
  const schoolOrbits: Array<{
    radius: number;
    speed: number;
    angle0: number;
    yBase: number;
    yBob: number;
    dir: number;
  }> = [];
  speciesOrder.forEach((sp, rIdx) => {
    sizeOrder.forEach((sz, cIdx) => {
      const fish = createRiggedCarp(sp, sz, (rIdx * 3 + cIdx) * 0.85);
      schoolGroup.add(fish.root);
      schoolInstances.push(fish);
      schoolOrbits.push({
        radius: 1.55 + schoolRng() * 2.15,
        speed: (0.28 + schoolRng() * 0.22) * SIZE_VARIANTS[sz].swimRateMul,
        angle0: (rIdx * 3 + cIdx) * ((Math.PI * 2) / 12) + schoolRng() * 0.4,
        yBase: -0.65 + (rIdx / 3) * 1.85 + (schoolRng() - 0.5) * 0.35,
        yBob: 0.08 + schoolRng() * 0.12,
        dir: rIdx % 2 === 0 ? 1 : -1,
      });
    });
  });

  // 3. Single Hero Inspector (switchable instant visibility for any species × size)
  speciesOrder.forEach((sp) => {
    const spMeta = FISH_SPECIES_OPTIONS.find((o) => o.id === sp)!;
    sizeOrder.forEach((sz) => {
      const fish = createRiggedCarp(sp, sz, 0);
      fish.root.rotation.y = Math.PI * 0.42; // dynamic hero 3/4 view
      fish.root.position.set(0, 0.15, 0);
      singleGroup.add(fish.root);
      const key = `${sp}:${sz}`;
      singleMap.set(key, fish);

      const szSpec = FISH_SIZE_SPECS[sp][sz];
      const lbl = createNameplateSprite(
        `${spMeta.label} (${sz.charAt(0).toUpperCase() + sz.slice(1)})`,
        `${spMeta.scientific} · ${szSpec.lengthCm} cm · ${szSpec.weightKg} kg`,
        spMeta.bodyHex,
        1.95,
        0.44,
        trackGeo,
        trackMat,
        trackTex
      );
      lbl.position.set(0, 0.92 + (sz === 'large' ? 0.25 : 0), 0);
      labelsGroup.add(lbl);
      singleLabelsMap.set(key, lbl);
    });
  });

  // --- Stylized Flat-Vector Underwater Pond Diorama (Toggleable!) ---
  const makePondToon = (color: string) =>
    trackMat(new THREE.MeshToonMaterial({ color, gradientMap }));

  const sandFloor = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(5.8, 6.2, 0.22, 40)),
    makePondToon('#B8A57B')
  );
  sandFloor.position.y = -2.25;
  sandFloor.receiveShadow = true;
  pondGroup.add(sandFloor);

  const sandInner = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(3.8, 4.0, 0.08, 32)),
    makePondToon('#C8B891')
  );
  sandInner.position.y = -2.12;
  sandInner.receiveShadow = true;
  pondGroup.add(sandInner);

  // Smooth river pebbles
  const pebbleMatA = makePondToon('#7D8992');
  const pebbleMatB = makePondToon('#98A0A4');
  const pRng = seededRandom(9931);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + pRng() * 0.3;
    const rad = 1.4 + pRng() * 3.4;
    const pr = 0.16 + pRng() * 0.24;
    const stone = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(pr, 1)),
      i % 2 === 0 ? pebbleMatA : pebbleMatB
    );
    stone.scale.set(1.3, 0.48, 0.95);
    stone.position.set(Math.cos(a) * rad, -2.08, Math.sin(a) * rad);
    stone.rotation.y = pRng() * Math.PI * 2;
    stone.receiveShadow = true;
    pondGroup.add(stone);
  }

  // Swaying stylized aquatic Vallisneria weed ribbons (InstancedMesh)
  const weedGeo = trackGeo(new THREE.PlaneGeometry(0.16, 1.45, 1, 6));
  weedGeo.translate(0, 0.725, 0);
  const weedMat = trackMat(
    new THREE.MeshToonMaterial({ color: '#4B8E64', gradientMap, side: THREE.DoubleSide })
  );
  const weeds: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number; sc: number }> = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + pRng() * 0.25;
    const rad = 3.2 + pRng() * 2.1;
    const sc = 0.65 + pRng() * 0.85;
    const wMesh = new THREE.Mesh(weedGeo, weedMat);
    wMesh.position.set(Math.cos(a) * rad, -2.14, Math.sin(a) * rad);
    wMesh.scale.setScalar(sc);
    wMesh.rotation.y = pRng() * Math.PI;
    pondGroup.add(wMesh);
    weeds.push({ mesh: wMesh, baseX: wMesh.position.x, baseZ: wMesh.position.z, phase: pRng() * 6.28, sc });
  }

  // Gentle rising instanced water bubbles
  const bubbleCount = 34;
  const bubbleGeo = trackGeo(new THREE.SphereGeometry(0.055, 10, 8));
  const bubbleMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#E6F9FF', transparent: true, opacity: 0.62 })
  );
  const bubblesMesh = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
  const bubbleSeeds = Array.from({ length: bubbleCount }, (_, i) => ({
    x: (pRng() - 0.5) * 7.2,
    z: (pRng() - 0.5) * 5.6,
    y0: -1.9 + pRng() * 4.4,
    speed: 0.35 + pRng() * 0.45,
    scale: 0.5 + pRng() * 1.15,
    phase: i * 0.67,
  }));
  pondGroup.add(bubblesMesh);

  // --- Flat-Vector Leap Waterline Surface, Expanding Splash Rings & Droplet Bursts ---
  const leapFxGroup = new THREE.Group();
  leapFxGroup.name = 'LeapWaterSplashFX';
  root.add(leapFxGroup);

  const WATER_Y = -0.22;
  const waterSurfaceGeo = trackGeo(new THREE.CircleGeometry(5.6, 48));
  waterSurfaceGeo.rotateX(-Math.PI / 2);
  const waterSurfaceMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#5CBBD9',
      transparent: true,
      opacity: 0.30,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const waterSurfaceMesh = new THREE.Mesh(waterSurfaceGeo, waterSurfaceMat);
  waterSurfaceMesh.position.y = WATER_Y;
  leapFxGroup.add(waterSurfaceMesh);

  const waterRimGeo = trackGeo(new THREE.RingGeometry(5.48, 5.64, 48));
  waterRimGeo.rotateX(-Math.PI / 2);
  const waterRimMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#E6F9FF',
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const waterRimMesh = new THREE.Mesh(waterRimGeo, waterRimMat);
  waterRimMesh.position.y = WATER_Y + 0.005;
  leapFxGroup.add(waterRimMesh);

  // Two pooled expanding splash rings (breach + dive entry)
  const splashRingGeo = trackGeo(new THREE.RingGeometry(0.28, 0.39, 32));
  splashRingGeo.rotateX(-Math.PI / 2);
  const makeSplashRing = () => {
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const mesh = new THREE.Mesh(splashRingGeo, mat);
    mesh.position.y = WATER_Y + 0.012;
    leapFxGroup.add(mesh);
    return { mesh, mat };
  };
  const breachRing = makeSplashRing();
  const entryRing = makeSplashRing();

  // Instanced flat-vector water splash droplet bursts
  const DROP_COUNT = 28;
  const dropGeo = trackGeo(new THREE.SphereGeometry(0.055, 8, 8));
  const dropMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#F0FBFF', transparent: true, opacity: 0.85 })
  );
  const splashDrops = new THREE.InstancedMesh(dropGeo, dropMat, DROP_COUNT);
  splashDrops.frustumCulled = false;
  leapFxGroup.add(splashDrops);

  const dropRng = seededRandom(8842);
  const dropSeeds = Array.from({ length: DROP_COUNT }, (_, i) => ({
    burst: i < 14 ? 'breach' : 'entry',
    angle: dropRng() * Math.PI * 2,
    speedXZ: 0.55 + dropRng() * 0.95,
    speedY: 1.55 + dropRng() * 1.45,
    size: 0.65 + dropRng() * 0.85,
  }));

  const _m4 = new THREE.Matrix4();
  const _vPos = new THREE.Vector3();
  const _qId = new THREE.Quaternion();
  const _vScale = new THREE.Vector3();

  const updateSplashRing = (
    ring: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial },
    x: number,
    z: number,
    age: number
  ) => {
    if (age < 0 || age > 1.15) {
      ring.mesh.visible = false;
      ring.mat.opacity = 0;
      return;
    }
    const p = age / 1.15;
    ring.mesh.visible = true;
    ring.mesh.position.set(x, WATER_Y + 0.012, z);
    const sc = 0.55 + p * 3.1;
    ring.mesh.scale.set(sc, sc, sc);
    ring.mat.opacity = (1 - p) * (1 - p) * 0.78;
  };

  const applyVisibilityAndStyles = () => {
    const usePbr = exportPBR || currentConfig.shadingMode === 'clay';
    const showOut = !exportPBR && currentConfig.showOutline;

    showcaseGroup.visible = currentConfig.viewMode === 'showcase';
    trioGroup.visible = currentConfig.viewMode === 'trio';
    schoolGroup.visible = currentConfig.viewMode === 'school';
    singleGroup.visible = currentConfig.viewMode === 'single';
    pondGroup.visible = currentConfig.showPond;
    labelsGroup.visible = currentConfig.showLabels;
    showcaseLabels.visible = currentConfig.viewMode === 'showcase';
    trioMap.forEach((entry, sp) => {
      entry.group.visible = sp === currentConfig.species;
    });
    trioLabelsMap.forEach((lblGrp, sp) => {
      lblGrp.visible = currentConfig.viewMode === 'trio' && sp === currentConfig.species;
    });
    leapFxGroup.visible = currentConfig.animation === 'leap';
    const showSurface =
      currentConfig.viewMode === 'school' || currentConfig.viewMode === 'single';
    waterSurfaceMesh.visible = showSurface;
    waterRimMesh.visible = showSurface;

    const targetKey = `${currentConfig.species}:${currentConfig.size}`;
    singleMap.forEach((inst, key) => {
      inst.root.visible = key === targetKey;
    });
    singleLabelsMap.forEach((lbl, key) => {
      lbl.visible =
        currentConfig.viewMode === 'single' &&
        key === targetKey &&
        currentConfig.animation !== 'leap';
    });

    for (const b of matBindings) {
      b.mesh.material = usePbr ? b.pbr : b.toon;
    }
    for (const o of outlineMeshes) {
      o.visible = showOut;
    }
  };

  const animateFish = (
    inst: FishRigInstance,
    t: number,
    anim: FishAnimationId,
    speedMul: number,
    airborne = 0,
    splashRecovery = 0
  ) => {
    const sMeta = SIZE_VARIANTS[inst.size];
    let freq = 4.2 * sMeta.swimRateMul * speedMul;
    let bodyAmp = 0.085;
    let tailAmp = 0.24;
    let pecAmp = 0.32;
    let turnBias = 0;
    let feedPitch = 0;

    // Buccal-opercular breathing parameters (mouth leads, gills lag ~78°!)
    let breathFreq = 2.6 * sMeta.swimRateMul * Math.max(0.75, speedMul);
    let mouthMax = 0.42;
    let gillMax = 0.48;

    if (anim === 'glide') {
      freq *= 0.42;
      bodyAmp = 0.04;
      tailAmp = 0.11;
      pecAmp = 0.14;
      breathFreq *= 0.72;
      mouthMax = 0.28;
      gillMax = 0.34;
    } else if (anim === 'dart') {
      freq *= 1.95;
      bodyAmp = 0.14;
      tailAmp = 0.38;
      pecAmp = 0.46;
      breathFreq *= 1.45;
      mouthMax = 0.62;
      gillMax = 0.72;
    } else if (anim === 'turn') {
      freq *= 1.05;
      turnBias = 0.14 + Math.sin(t * 1.1 + inst.phaseOffset) * 0.08;
      bodyAmp = 0.09;
      tailAmp = 0.24;
    } else if (anim === 'feed') {
      freq *= 0.72;
      feedPitch = -0.24 + Math.sin(t * 2.4 + inst.phaseOffset) * 0.09;
      bodyAmp = 0.06;
      tailAmp = 0.18;
      breathFreq *= 1.75; // rapid eager gulping cycles!
      mouthMax = 1.0;
      gillMax = 0.96;
    } else if (anim === 'leap') {
      if (airborne > 0.05) {
        freq *= 1.65;
        bodyAmp = 0.11;
        tailAmp = 0.30;
        pecAmp = 0.18;
        mouthMax = 0.26; // slightly streamlined mid-air
        gillMax = 0.14; // opercula tuck closed outside water!
      } else if (splashRecovery > 0.05) {
        freq *= 1.25;
        bodyAmp = 0.10;
        tailAmp = 0.28;
        mouthMax = 0.78; // wide gasp flush right after re-entry
        gillMax = 0.92;
      } else {
        freq *= 1.75;
        bodyAmp = 0.13;
        tailAmp = 0.35;
        mouthMax = 0.54;
        gillMax = 0.64;
      }
    } else if (anim === 'idle') {
      freq *= 0.55;
      bodyAmp = 0.025;
      tailAmp = 0.09;
      pecAmp = 0.26;
      breathFreq *= 0.85;
      mouthMax = 0.36;
      gillMax = 0.42;
    }

    const p = t * freq + inst.phaseOffset;

    // Traveling sinusoidal S-wave along the 5-bone spine chain
    inst.bones.spine0.rotation.y = Math.sin(p) * bodyAmp * 0.42 + turnBias * 0.35;
    inst.bones.spine0.rotation.x = feedPitch;
    inst.bones.spine1.rotation.y = Math.sin(p - 0.85) * bodyAmp * 0.85 + turnBias * 0.45;
    inst.bones.spine2.rotation.y = Math.sin(p - 1.75) * bodyAmp * 1.35 + turnBias * 0.35;
    inst.bones.spine3.rotation.y = Math.sin(p - 2.60) * tailAmp * 0.68;
    inst.bones.tail.rotation.y = Math.sin(p - 3.35) * tailAmp;
    inst.bones.caudal.rotation.y = Math.sin(p - 4.0) * (tailAmp * 0.42);

    // Phase-shifted buccal-opercular breathing: mouth inhales first, gills flare ~78° later!
    const bp = t * breathFreq + inst.phaseOffset * 1.3;
    const rawMouth = 0.5 + 0.5 * Math.sin(bp);
    const rawGill = 0.5 + 0.5 * Math.sin(bp - 1.36);
    const mouthOpen = smoothstep01(rawMouth) * mouthMax;
    const gillFlare = smoothstep01(rawGill) * gillMax;

    // Articulate hinged upper & lower jaws cleanly (natural gape inside head contour!)
    inst.bones.upperJaw.rotation.x = -mouthOpen * 0.14;
    inst.bones.lowerJaw.rotation.x = mouthOpen * 0.42;
    inst.bones.oralCavity.scale.set(
      0.86 + mouthOpen * 0.12,
      0.06 + mouthOpen * 0.72,
      0.92 + mouthOpen * 0.16
    );
    inst.bones.oralCavity.visible = mouthOpen > 0.06;

    // Articulate curved operculum gill flaps outward from their front hinge
    const flareRad = gillFlare * 0.36;
    inst.bones.leftGill.rotation.y = -flareRad;
    inst.bones.rightGill.rotation.y = flareRad;
    const slitVis = gillFlare > 0.05;
    inst.bones.leftGillSlit.visible = slitVis;
    inst.bones.rightGillSlit.visible = slitVis;

    // Graceful alternating/sculling pectoral fin rowing
    const pecBeat = Math.sin(p * 0.92 + 0.5);
    inst.bones.leftPec.rotation.y = pecBeat * pecAmp;
    inst.bones.leftPec.rotation.z = Math.cos(p * 0.92 + 0.5) * pecAmp * 0.32;
    inst.bones.rightPec.rotation.y = -pecBeat * pecAmp;
    inst.bones.rightPec.rotation.z = -Math.cos(p * 0.92 + 0.5) * pecAmp * 0.32;

    // Gentle stabilizing pelvic, dorsal & anal sway
    inst.bones.leftPelvic.rotation.z = Math.sin(p - 0.6) * 0.14;
    inst.bones.rightPelvic.rotation.z = -Math.sin(p - 0.6) * 0.14;
    inst.bones.dorsal.rotation.z = Math.sin(p - 1.1) * 0.08;
    inst.bones.anal.rotation.z = Math.sin(p - 1.9) * 0.12;

    // Common Carp delicate whisker flow sway (extra perk during feeding!)
    const barbMul = anim === 'feed' ? 1.8 : 1.0;
    inst.bones.barbels.forEach((b, idx) => {
      b.rotation.y = Math.sin(p * 1.2 + idx * 0.6) * 0.14 * barbMul;
      b.rotation.x = Math.cos(p * 1.0 + idx * 0.8) * 0.08 * barbMul;
    });
  };

  const applyConfig = (cfg: FishConfig) => {
    currentConfig = { ...cfg };
    applyVisibilityAndStyles();
  };

  // Helper returning smooth parabolic leap vertical offset, tangent pitch, airborne & recovery flags
  const evalLeapArc = (u: number, peakH: number, diveDepth: number, horizSpan: number) => {
    // u in [0, 1): 0.00-0.22 charge, 0.22-0.72 soaring arc, 0.72-1.00 dive & recovery
    if (u >= 0.22 && u < 0.72) {
      const s = (u - 0.22) / 0.50; // 0..1 across air arc
      const y = 4 * peakH * s * (1 - s);
      const vy = 4 * peakH * (1 - 2 * s) / 0.50;
      const vx = horizSpan / 0.50;
      return { y, pitch: Math.atan2(vy, Math.max(0.6, vx)), airborne: 1, recovery: 0 };
    }
    if (u >= 0.72) {
      const s = (u - 0.72) / 0.28; // dive down & curve level
      const y = -diveDepth * Math.sin(s * Math.PI);
      const vy = -diveDepth * Math.PI * Math.cos(s * Math.PI) / 0.28;
      const vx = horizSpan / 0.50;
      return {
        y,
        pitch: Math.atan2(vy, Math.max(0.9, vx)) * 0.72,
        airborne: 0,
        recovery: s < 0.55 ? 1 - s / 0.55 : 0,
      };
    }
    // Charge-up pitch upward right before breach
    const s = u / 0.22;
    const y = -diveDepth * 0.35 * (1 - s);
    const vy = diveDepth * 0.35 / 0.22;
    const vx = horizSpan / 0.50;
    return { y, pitch: Math.atan2(vy, Math.max(0.85, vx)) * (0.45 + 0.55 * s), airborne: 0, recovery: 0 };
  };

  const update = (elapsedSec: number, _dt: number) => {
    const anim = currentConfig.animation;
    const speed = currentConfig.swimSpeed;
    const isLeap = anim === 'leap';
    const leapCycleSec = 3.2;

    let breachAge = -1;
    let entryAge = -1;
    let breachX = -1.0;
    let breachZ = 0.0;
    let entryX = 1.0;
    let entryZ = 0.0;

    if (currentConfig.viewMode === 'showcase') {
      showcaseInstances.forEach((inst, i) => {
        const rIdx = Math.floor(i / 3);
        const cIdx = i % 3;
        const baseY = (1.5 - rIdx) * 1.12 + 0.15;
        const colX = cIdx === 0 ? -2.45 : cIdx === 1 ? -0.35 : 2.35;

        if (isLeap) {
          const u = ((elapsedSec * speed) / leapCycleSec + (rIdx * 0.21 + cIdx * 0.31)) % 1;
          const arc = evalLeapArc(u, 0.42, 0.16, 1.8);
          inst.root.position.set(colX + Math.sin(u * Math.PI * 2) * 0.16, baseY + arc.y - 0.12, 0);
          inst.root.rotation.y = Math.PI * 0.5;
          inst.root.rotation.x = -arc.pitch * 0.82;
          inst.root.rotation.z = 0;
          animateFish(inst, elapsedSec, anim, speed, arc.airborne, arc.recovery);
        } else {
          animateFish(inst, elapsedSec, anim, speed);
          inst.root.position.set(
            colX,
            baseY + Math.sin(elapsedSec * 1.6 + inst.phaseOffset) * 0.045,
            0
          );
          inst.root.rotation.y =
            Math.PI * 0.5 + (anim === 'turn' ? Math.sin(elapsedSec * 0.8 + cIdx) * 0.25 : 0);
          inst.root.rotation.x = 0;
          inst.root.rotation.z = 0;
        }
      });
    } else if (currentConfig.viewMode === 'trio') {
      const trioEntry = trioMap.get(currentConfig.species);
      if (trioEntry) {
        trioEntry.instances.forEach((inst, cIdx) => {
          const colX = cIdx === 0 ? -2.35 : cIdx === 1 ? -0.15 : 2.55;
          if (isLeap) {
            const u = ((elapsedSec * speed) / leapCycleSec + cIdx * 0.28) % 1;
            const arc = evalLeapArc(u, 0.72 + cIdx * 0.12, 0.24, 2.0);
            inst.root.position.set(colX + Math.sin(u * Math.PI * 2) * 0.18, 0.15 + arc.y - 0.12, 0);
            inst.root.rotation.y = Math.PI * 0.5;
            inst.root.rotation.x = -arc.pitch * 0.88;
            inst.root.rotation.z = 0;
            animateFish(inst, elapsedSec, anim, speed, arc.airborne, arc.recovery);
          } else {
            animateFish(inst, elapsedSec, anim, speed);
            inst.root.position.set(colX, 0.15 + Math.sin(elapsedSec * 1.5 + inst.phaseOffset) * 0.05, 0);
            inst.root.rotation.y = Math.PI * 0.5 + (anim === 'turn' ? Math.sin(elapsedSec * 0.8 + cIdx) * 0.28 : 0);
            inst.root.rotation.x = 0;
            inst.root.rotation.z = 0;
          }
        });
      }
    } else if (currentConfig.viewMode === 'school') {
      schoolInstances.forEach((inst, idx) => {
        const orb = schoolOrbits[idx];
        const a = orb.angle0 + elapsedSec * orb.speed * speed * orb.dir;
        const x = Math.cos(a) * orb.radius;
        const z = Math.sin(a) * (orb.radius * 0.72);
        const dx = -Math.sin(a) * orb.radius * orb.dir;
        const dz = Math.cos(a) * (orb.radius * 0.72) * orb.dir;

        if (isLeap) {
          const u = ((elapsedSec * speed) / leapCycleSec + idx * 0.173) % 1;
          const arc = evalLeapArc(u, 1.05 + (idx % 3) * 0.22, 0.42, 2.2);
          const y = WATER_Y - 0.05 + arc.y;
          inst.root.position.set(x, y, z);
          inst.root.rotation.y = Math.atan2(dx, dz);
          inst.root.rotation.x = -arc.pitch;
          inst.root.rotation.z = orb.dir * 0.08;
          animateFish(inst, elapsedSec, anim, speed, arc.airborne, arc.recovery);
          // Anchor splash rings at the exact water coordinates where fish #0 breached & plunged back in
          if (idx === 0) {
            const localT = u * leapCycleSec;
            breachAge = localT >= 0.22 * leapCycleSec ? localT - 0.22 * leapCycleSec : -1;
            entryAge = localT >= 0.72 * leapCycleSec ? localT - 0.72 * leapCycleSec : -1;
            const omega = orb.speed * speed * orb.dir;
            if (breachAge >= 0) {
              const aB = a - breachAge * omega;
              breachX = Math.cos(aB) * orb.radius;
              breachZ = Math.sin(aB) * (orb.radius * 0.72);
            }
            if (entryAge >= 0) {
              const aE = a - entryAge * omega;
              entryX = Math.cos(aE) * orb.radius;
              entryZ = Math.sin(aE) * (orb.radius * 0.72);
            }
          }
        } else {
          const y = orb.yBase + Math.sin(elapsedSec * 1.3 + orb.angle0) * orb.yBob;
          inst.root.position.set(x, y, z);
          inst.root.rotation.y = Math.atan2(dx, dz);
          inst.root.rotation.x = 0;
          inst.root.rotation.z = orb.dir * 0.06;
          animateFish(inst, elapsedSec, anim, speed);
        }
      });
    } else {
      const active = singleMap.get(`${currentConfig.species}:${currentConfig.size}`);
      if (active) {
        if (isLeap) {
          // Continuous forward oval loop: front pass soars across center (+X), back pass loops underwater!
          const u = ((elapsedSec * speed) / leapCycleSec) % 1;
          const peakH = 1.48 * (currentConfig.size === 'small' ? 0.85 : currentConfig.size === 'large' ? 1.12 : 1.0);
          const rx = 2.05;
          const rz = 0.78;
          // Angle maps u in [0.16..0.78] to front pass (-X -> +X, z > 0)
          const theta = (u - 0.47) * Math.PI * 2;
          const x = Math.sin(theta) * rx;
          const z = Math.cos(theta) * rz;
          const vx = Math.cos(theta) * rx * Math.PI * 2;
          const vz = -Math.sin(theta) * rz * Math.PI * 2;
          const arc = evalLeapArc(u, peakH, 0.56, 2.5);
          const y = WATER_Y - 0.02 + arc.y;

          active.root.position.set(x, y, z);
          active.root.rotation.y = Math.atan2(vx, vz);
          active.root.rotation.x = -arc.pitch;
          active.root.rotation.z = Math.sin(theta) * 0.06;
          animateFish(active, elapsedSec, anim, speed, arc.airborne, arc.recovery);

          // Exact breach & entry world coordinates for splash rings + droplets
          const thetaBreach = (0.22 - 0.47) * Math.PI * 2;
          const thetaEntry = (0.72 - 0.47) * Math.PI * 2;
          breachX = Math.sin(thetaBreach) * rx;
          breachZ = Math.cos(thetaBreach) * rz;
          entryX = Math.sin(thetaEntry) * rx;
          entryZ = Math.cos(thetaEntry) * rz;
          const localT = u * leapCycleSec;
          breachAge = localT >= 0.22 * leapCycleSec ? localT - 0.22 * leapCycleSec : -1;
          entryAge = localT >= 0.72 * leapCycleSec ? localT - 0.72 * leapCycleSec : -1;
        } else {
          animateFish(active, elapsedSec, anim, speed);
          active.root.position.set(0, 0.15 + Math.sin(elapsedSec * 1.5) * 0.05, 0);
          active.root.rotation.x = 0;
          active.root.rotation.z = 0;
          if (anim === 'turn') {
            active.root.rotation.y = elapsedSec * 0.55;
          } else {
            active.root.rotation.y = Math.PI * 0.42;
          }
        }
      }
    }

    // Update leap splash rings & deterministic droplet arcs
    if (leapFxGroup.visible) {
      updateSplashRing(breachRing, breachX, breachZ, breachAge);
      updateSplashRing(entryRing, entryX, entryZ, entryAge);
      const gravity = 5.4;
      dropSeeds.forEach((d, i) => {
        const age = d.burst === 'breach' ? breachAge : entryAge;
        const ox = d.burst === 'breach' ? breachX : entryX;
        const oz = d.burst === 'breach' ? breachZ : entryZ;
        if (age < 0 || age > 0.92) {
          _vScale.setScalar(0);
          _vPos.set(ox, WATER_Y - 1, oz);
        } else {
          const y = WATER_Y + d.speedY * age - 0.5 * gravity * age * age;
          if (y < WATER_Y - 0.05) {
            _vScale.setScalar(0);
            _vPos.set(ox, WATER_Y - 1, oz);
          } else {
            const px = ox + Math.cos(d.angle) * d.speedXZ * age;
            const pz = oz + Math.sin(d.angle) * d.speedXZ * age;
            _vPos.set(px, y, pz);
            const fade = Math.max(0.01, 1 - age / 0.92);
            _vScale.setScalar(d.size * fade);
          }
        }
        _m4.compose(_vPos, _qId, _vScale);
        splashDrops.setMatrixAt(i, _m4);
      });
      splashDrops.instanceMatrix.needsUpdate = true;
    }

    // Animate pond weeds & bubbles when visible
    if (pondGroup.visible) {
      weeds.forEach((w) => {
        w.mesh.rotation.z = Math.sin(elapsedSec * 1.4 + w.phase) * 0.16;
      });
      bubbleSeeds.forEach((b, i) => {
        const y = ((b.y0 + elapsedSec * b.speed + 2.2) % 4.6) - 2.1;
        const x = b.x + Math.sin(elapsedSec * 1.2 + b.phase) * 0.14;
        _vPos.set(x, y, b.z);
        _vScale.setScalar(b.scale * (0.85 + Math.sin(elapsedSec * 2 + b.phase) * 0.15));
        _m4.compose(_vPos, _qId, _vScale);
        bubblesMesh.setMatrixAt(i, _m4);
      });
      bubblesMesh.instanceMatrix.needsUpdate = true;
    }
  };

  applyVisibilityAndStyles();
  update(0, 0.016);

  return {
    root,
    showcaseGroup,
    trioGroup,
    schoolGroup,
    singleGroup,
    pondGroup,
    fishInstances: [
      ...showcaseInstances,
      ...Array.from(trioMap.values()).flatMap((t) => t.instances),
      ...schoolInstances,
      ...Array.from(singleMap.values()),
    ],
    applyConfig,
    update,
    setExportPBRMode: (enabled: boolean) => {
      exportPBR = enabled;
      applyVisibilityAndStyles();
    },
    getExportRoot: () => {
      if (currentConfig.viewMode === 'school') return schoolGroup;
      if (currentConfig.viewMode === 'trio') {
        const t = trioMap.get(currentConfig.species);
        return t ? t.group : trioGroup;
      }
      if (currentConfig.viewMode === 'single') {
        const inst = singleMap.get(`${currentConfig.species}:${currentConfig.size}`);
        return inst ? inst.root : singleGroup;
      }
      return showcaseGroup;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
