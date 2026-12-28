import * as THREE from 'three';
import type {
  HilsaAnimationId,
  HilsaConfig,
  HilsaSizeId,
  HilsaVariantId,
  HilsaWaterModeId,
} from '../types/studio';

export interface HilsaController {
  root: THREE.Group;
  applyConfig: (config: HilsaConfig) => void;
  update: (elapsedSec: number, dt: number) => void;
  setExportPBRMode: (enabled: boolean) => void;
  dispose: () => void;
}

interface HilsaPalette {
  dorsalTop: string;    // Deep blue-green dorsal spine
  dorsalMid: string;    // Iridescent slate-teal upper back
  lateralWash: string;  // Subtle warm champagne-bronze flank sheen (real photo)
  silverMid: string;    // Bright metallic silver flank
  belly: string;        // Pearlescent white-silver belly
  napeGold: string;     // Subtle brass-olive nape highlight
  gillPlate: string;    // Pearl-ivory operculum base
  gillBlush: string;    // Warm rose-pink cheek blush
  gillInner: string;    // Deep crimson gill filaments
  finBase: string;      // Translucent pale ivory-amber fin base
  finRay: string;       // Subtle smoky ray line
  finTip: string;       // Delicate dusky charcoal fin tip
  irisGold: string;     // Realistic pale gold-silver iris
  pupil: string;        // Crisp jet-black pupil
  edgeLine: string;     // Optional blueprint line
  particle: string;     // River plankton/current mote
}

const HILSA_PALETTES: Record<HilsaVariantId, HilsaPalette> = {
  'ilish-classic': {
    dorsalTop: '#1A3F59',
    dorsalMid: '#2D6C7D',
    lateralWash: '#C9B8A4',
    silverMid: '#DCE4EA',
    belly: '#F6F9FC',
    napeGold: '#8F8A5A',
    gillPlate: '#E7E4D8',
    gillBlush: '#D8A29C',
    gillInner: '#B91C3C',
    finBase: '#E9E2CE',
    finRay: '#64748B',
    finTip: '#26323C',
    irisGold: '#CFC19A',
    pupil: '#060A0F',
    edgeLine: '#0F172A',
    particle: '#CBEBF7',
  },
  'padma-silver': {
    dorsalTop: '#1D4970',
    dorsalMid: '#287B8C',
    lateralWash: '#D8C7BA',
    silverMid: '#EBF0F5',
    belly: '#FFFFFF',
    napeGold: '#A19968',
    gillPlate: '#F0ECE2',
    gillBlush: '#E4AEB0',
    gillInner: '#C81E45',
    finBase: '#EEECE2',
    finRay: '#708498',
    finTip: '#334155',
    irisGold: '#DCD1AF',
    pupil: '#060A0F',
    edgeLine: '#1E293B',
    particle: '#E0F5FE',
  },
  'estuary-blue': {
    dorsalTop: '#102C47',
    dorsalMid: '#1C5B6E',
    lateralWash: '#B0A89E',
    silverMid: '#C7D3DE',
    belly: '#E6EEF4',
    napeGold: '#6D7A5E',
    gillPlate: '#D7D9D2',
    gillBlush: '#C28A8A',
    gillInner: '#9F1239',
    finBase: '#D6DDE0',
    finRay: '#475569',
    finTip: '#16202A',
    irisGold: '#B8B093',
    pupil: '#030712',
    edgeLine: '#0F172A',
    particle: '#9AE6F5',
  },
};

const SIZE_SCALES: Record<HilsaSizeId, { x: number; y: number; z: number }> = {
  juvenile: { x: 0.56, y: 0.54, z: 0.60 }, // Sleeker Jatka proportions
  medium: { x: 1.0, y: 1.0, z: 1.0 },
  large: { x: 1.32, y: 1.38, z: 1.30 },    // Deeper gravid mature Padma adult
};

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

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [
    Math.round(c.r * 255),
    Math.round(c.g * 255),
    Math.round(c.b * 255),
  ];
}

function createTwoToneToonMap(): THREE.DataTexture {
  const data = new Uint8Array([200, 200, 200, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Shared Tenualosa ilisha body profile (facing +Z).
 * Merges the vector reference's crisp deep-bodied fusiform curve with
 * the photo reference's sleek tapering caudal peduncle.
 */
const BODY_Z_START = -0.80;
const BODY_LENGTH = 1.88; // -0.80 (peduncle) -> +1.08 (snout tip)

const PROFILE_KEYS = [0.0, 0.08, 0.17, 0.29, 0.42, 0.56, 0.69, 0.80, 0.89, 0.96, 1.0];
// Laterally compressed streamlined thickness
const PROFILE_RX = [0.024, 0.044, 0.074, 0.110, 0.138, 0.152, 0.146, 0.124, 0.088, 0.046, 0.009];
// Streamlined arched dorsal back
const PROFILE_YTOP = [0.058, 0.084, 0.146, 0.214, 0.272, 0.294, 0.268, 0.216, 0.142, 0.072, 0.028];
// Deep swept ventral belly keel characteristic of Hilsa (Ilish)
const PROFILE_YBOT = [-0.058, -0.086, -0.154, -0.232, -0.292, -0.304, -0.272, -0.208, -0.122, -0.044, 0.006];

function sampleBodyCrossSection(z: number): {
  rx: number;
  yTop: number;
  yBot: number;
  cy: number;
  ryHalf: number;
  tc: number;
} {
  const tc = THREE.MathUtils.clamp((z - BODY_Z_START) / BODY_LENGTH, 0, 1);
  const rx = sampleKeyedProfile(PROFILE_KEYS, PROFILE_RX, tc, 0.006);
  const yTop = sampleKeyedProfile(PROFILE_KEYS, PROFILE_YTOP, tc);
  const yBot = sampleKeyedProfile(PROFILE_KEYS, PROFILE_YBOT, tc);
  return {
    rx,
    yTop,
    yBot,
    cy: 0.5 * (yTop + yBot),
    ryHalf: Math.max(0.006, 0.5 * (yTop - yBot)),
    tc,
  };
}

/**
 * 8-bone Carangiform spine skeleton (head stays steady; rear 60% & forked tail drive propulsion!)
 */
const SPINE_STOPS = [
  0.76,  // 0: headBone (snout, eyes, opercula, jaws)
  0.46,  // 1: chestBone (pectorals)
  0.14,  // 2: midBone (dorsal root, pelvics)
  -0.18, // 3: rearBone (anterior anal fin)
  -0.44, // 4: caudal1Bone (mid anal fin)
  -0.66, // 5: caudal2Bone (peduncle)
  -0.84, // 6: tailBone (tail base)
  -1.08, // 7: tailTipBone (forked tail tips)
];

function computeSpineWeights(z: number): {
  i0: number;
  i1: number;
  w0: number;
  w1: number;
} {
  if (z >= SPINE_STOPS[0]) return { i0: 0, i1: 0, w0: 1, w1: 0 };
  for (let b = 0; b < SPINE_STOPS.length - 1; b++) {
    const za = SPINE_STOPS[b];
    const zb = SPINE_STOPS[b + 1];
    if (z <= za && z >= zb) {
      const t = smoothstep01((za - z) / Math.max(1e-6, za - zb));
      return { i0: b, i1: b + 1, w0: 1 - t, w1: t };
    }
  }
  const last = SPINE_STOPS.length - 1;
  return { i0: last, i1: last, w0: 1, w1: 0 };
}

/**
 * Procedural 1024×512 PBR cycloid overlapping scale texture set
 * (albedo + bump + roughness + metalness) matching the real Hilsa photo
 * + vector reference clarity. Safe no-op in Node (npx tsx).
 */
interface BodyTextureSet {
  map: THREE.Texture | null;
  bumpMap: THREE.Texture | null;
  roughnessMap: THREE.Texture | null;
  metalnessMap: THREE.Texture | null;
}

function createHilsaScaleTextures(pal: HilsaPalette): BodyTextureSet {
  if (typeof document === 'undefined') {
    return { map: null, bumpMap: null, roughnessMap: null, metalnessMap: null };
  }
  const W = 1024;
  const H = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const ctx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rCtx = roughCanvas.getContext('2d')!;

  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = W;
  metalCanvas.height = H;
  const mCtx = metalCanvas.getContext('2d')!;

  // Vertical gradient from top dorsal ridge (y=0 -> v=1) to belly keel (y=H -> v=0)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0.00, pal.dorsalTop);
  bgGrad.addColorStop(0.14, pal.dorsalMid);
  bgGrad.addColorStop(0.30, '#6B99A8');
  bgGrad.addColorStop(0.44, pal.silverMid);
  bgGrad.addColorStop(0.68, '#E6ECF2');
  bgGrad.addColorStop(1.00, pal.belly);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle warm champagne-bronze lateral ribbon sheen (real photo signature!)
  const bandGrad = ctx.createLinearGradient(0, H * 0.25, 0, H * 0.56);
  bandGrad.addColorStop(0.0, 'rgba(201,184,164,0.0)');
  bandGrad.addColorStop(0.48, 'rgba(201,184,164,0.34)');
  bandGrad.addColorStop(1.0, 'rgba(201,184,164,0.0)');
  ctx.fillStyle = bandGrad;
  ctx.fillRect(0, H * 0.22, W * 0.84, H * 0.36);

  // Subtle brassy-olive nape sheen near upper head (u > 0.72, top)
  const napeGrad = ctx.createRadialGradient(W * 0.80, H * 0.14, 10, W * 0.80, H * 0.16, 150);
  const [nr, ng, nb] = hexToRgb(pal.napeGold);
  napeGrad.addColorStop(0.0, `rgba(${nr},${ng},${nb},0.46)`);
  napeGrad.addColorStop(1.0, `rgba(${nr},${ng},${nb},0.0)`);
  ctx.fillStyle = napeGrad;
  ctx.fillRect(W * 0.62, 0, W * 0.38, H * 0.38);

  // Base neutral height / roughness / metalness
  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, W, H);

  const rGrad = rCtx.createLinearGradient(0, 0, 0, H);
  rGrad.addColorStop(0.0, '#626262');  // dorsal satin (~0.38)
  rGrad.addColorStop(0.32, '#3A3A3A'); // shimmering upper flank (~0.23)
  rGrad.addColorStop(0.65, '#2A2A2A'); // mirror metallic silver flank (~0.16)
  rGrad.addColorStop(1.0, '#363636');  // belly pearl (~0.21)
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, W, H);

  const mGrad = mCtx.createLinearGradient(0, 0, 0, H);
  mGrad.addColorStop(0.0, '#7C7C7C');  // ~0.49 metal dorsal
  mGrad.addColorStop(0.28, '#C8C8C8'); // ~0.78 metal transition
  mGrad.addColorStop(0.55, '#EBEBEB'); // ~0.92 liquid silver flanks
  mGrad.addColorStop(1.0, '#DFDFDF');  // ~0.87 bright belly
  mCtx.fillStyle = mGrad;
  mCtx.fillRect(0, 0, W, H);

  // Draw crisp overlapping cycloid diamond-arc scales (tail u=0 -> head u=0.81)
  const rng = seededRandom(1409);
  const scaleCols = 48;
  const scaleRows = 28;
  const cellW = (W * 0.82) / scaleCols;
  const cellH = H / scaleRows;
  const scaleRadX = cellW * 0.82;
  const scaleRadY = cellH * 0.66;

  // Iterate head-to-tail or tail-to-head so anterior scales cleanly overlap posterior scales!
  for (let col = 0; col <= scaleCols; col++) {
    const xBase = col * cellW;
    const uNorm = xBase / W;
    // Scales stop cleanly behind the smooth metallic head/operculum seam
    if (uNorm > 0.79) continue;

    for (let row = -1; row <= scaleRows + 1; row++) {
      const stagger = (col % 2) * (cellH * 0.5);
      const cx = xBase + (rng() - 0.5) * 0.8;
      const cy = row * cellH + stagger;
      const vNorm = 1 - THREE.MathUtils.clamp(cy / H, 0, 1);

      const fadeHead = uNorm > 0.72 ? 1 - (uNorm - 0.72) / 0.07 : 1;
      if (fadeHead <= 0.02) continue;

      // Subtle dorsal scale contrast + sparkling silver belly scale highlights
      const shimmer = (rng() - 0.5) * 0.16;

      // 1. Albedo overlapping semicircular cycloid plate
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, scaleRadX, scaleRadY, 0, Math.PI * 0.52, Math.PI * 1.48);
      ctx.closePath();

      const rimAlpha = (vNorm > 0.68 ? 0.36 : 0.24) * fadeHead;
      const darkRim = vNorm > 0.62 ? `rgba(12,32,48,${rimAlpha})` : `rgba(120,136,152,${rimAlpha * 0.7})`;
      ctx.strokeStyle = darkRim;
      ctx.lineWidth = vNorm > 0.68 ? 1.7 : 1.15;
      ctx.stroke();

      // Subtle bright silver crescent highlight along the exposed posterior scale rim
      const specAlpha = (0.14 + Math.max(0, shimmer) * 0.65) * fadeHead;
      const sGrad = ctx.createLinearGradient(cx - scaleRadX, cy, cx + scaleRadX * 0.4, cy);
      if (vNorm > 0.72) {
        sGrad.addColorStop(0.0, `rgba(210,236,248,${specAlpha * 1.25})`);
        sGrad.addColorStop(0.45, `rgba(24,72,96,${0.12 * fadeHead})`);
        sGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
      } else {
        sGrad.addColorStop(0.0, `rgba(255,255,255,${specAlpha * 1.15})`);
        sGrad.addColorStop(0.5, `rgba(215,226,236,${0.06 * fadeHead})`);
        sGrad.addColorStop(1.0, `rgba(120,138,154,${0.14 * fadeHead})`);
      }
      ctx.fillStyle = sGrad;
      ctx.fill();
      ctx.restore();

      // 2. Bump heightfield (bright raised scale arc + dark tucked overlap shadow)
      bCtx.save();
      bCtx.beginPath();
      bCtx.ellipse(cx, cy, scaleRadX, scaleRadY, 0, Math.PI * 0.50, Math.PI * 1.50);
      bCtx.closePath();
      const bg = bCtx.createLinearGradient(cx - scaleRadX, cy, cx + scaleRadX * 0.5, cy);
      bg.addColorStop(0.0, `rgba(236,236,236,${0.86 * fadeHead})`);
      bg.addColorStop(0.65, `rgba(138,138,138,${0.80 * fadeHead})`);
      bg.addColorStop(1.0, `rgba(60,60,60,${0.70 * fadeHead})`);
      bCtx.fillStyle = bg;
      bCtx.fill();
      bCtx.strokeStyle = `rgba(20,20,20,${0.65 * fadeHead})`;
      bCtx.lineWidth = 1.4;
      bCtx.stroke();
      bCtx.restore();

      // 3. Roughness variation per scale pocket
      rCtx.save();
      rCtx.beginPath();
      rCtx.ellipse(cx, cy, scaleRadX, scaleRadY, 0, Math.PI * 0.52, Math.PI * 1.48);
      const rTone = Math.round(THREE.MathUtils.clamp(38 + (rng() - 0.5) * 28, 22, 85));
      rCtx.strokeStyle = `rgba(115,115,115,${0.55 * fadeHead})`;
      rCtx.lineWidth = 1.6;
      rCtx.stroke();
      rCtx.fillStyle = `rgba(${rTone},${rTone},${rTone},${0.35 * fadeHead})`;
      rCtx.fill();
      rCtx.restore();
    }
  }

  // Subtle dorsal ridge shading & crisp delicate lateral line contour (vector + photo harmony)
  const ridgeGrad = ctx.createLinearGradient(0, 0, 0, H * 0.16);
  ridgeGrad.addColorStop(0.0, 'rgba(10,24,38,0.42)');
  ridgeGrad.addColorStop(1.0, 'rgba(10,24,38,0.0)');
  ctx.fillStyle = ridgeGrad;
  ctx.fillRect(0, 0, W, H * 0.16);

  // Subtle delicate dark-silver lateral line running along upper-mid flank
  ctx.beginPath();
  ctx.moveTo(W * 0.02, H * 0.48);
  ctx.bezierCurveTo(W * 0.30, H * 0.46, W * 0.58, H * 0.43, W * 0.78, H * 0.41);
  ctx.strokeStyle = 'rgba(28,58,76,0.28)';
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Subtle signature Tenualosa ilisha dusky humeral blotch right behind upper operculum
  const blotch = ctx.createRadialGradient(W * 0.765, H * 0.30, 3, W * 0.765, H * 0.30, 26);
  blotch.addColorStop(0.0, 'rgba(20,38,52,0.52)');
  blotch.addColorStop(1.0, 'rgba(20,38,52,0.0)');
  ctx.fillStyle = blotch;
  ctx.fillRect(W * 0.72, H * 0.22, 90, 90);

  // Smooth metallic sheen transition across snout/head region (u > 0.79)
  const headMask = ctx.createLinearGradient(W * 0.76, 0, W * 0.85, 0);
  headMask.addColorStop(0.0, 'rgba(232,236,240,0.0)');
  headMask.addColorStop(1.0, 'rgba(232,236,240,0.26)');
  ctx.fillStyle = headMask;
  ctx.fillRect(W * 0.76, H * 0.22, W * 0.24, H * 0.78);

  const finalize = (c: HTMLCanvasElement, isSRGB: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: finalize(albedoCanvas, true),
    bumpMap: finalize(bumpCanvas, false),
    roughnessMap: finalize(roughCanvas, false),
    metalnessMap: finalize(metalCanvas, false),
  };
}

/**
 * Detailed pearlescent ivory-silver operculum (gill cover) texture with subtle
 * bony preopercular striae ridges, gold nape blush & warm cheek sheen.
 */
function createOperculumTexture(pal: HilsaPalette): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0.0, pal.dorsalMid);
  g.addColorStop(0.18, pal.napeGold);
  g.addColorStop(0.36, pal.gillPlate);
  g.addColorStop(0.76, '#E8ECEF');
  g.addColorStop(1.0, '#F5F7FA');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  // Warm rose-pink cheek glow peeking softly across central gill plate
  const blush = ctx.createRadialGradient(S * 0.45, S * 0.56, 20, S * 0.45, S * 0.56, S * 0.44);
  const [br, bg, bb] = hexToRgb(pal.gillBlush);
  blush.addColorStop(0.0, `rgba(${br},${bg},${bb},0.34)`);
  blush.addColorStop(1.0, `rgba(${br},${bg},${bb},0.0)`);
  ctx.fillStyle = blush;
  ctx.fillRect(0, 0, S, S);

  // Curved bony opercular growth lines & radial striae (like vector reference!)
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    ctx.beginPath();
    ctx.moveTo(S * 0.08, S * (0.14 + t * 0.72));
    ctx.quadraticCurveTo(S * 0.48, S * (0.20 + t * 0.64), S * 0.92, S * (0.12 + t * 0.76));
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(42,58,72,0.22)' : 'rgba(255,255,255,0.26)';
    ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.4;
    ctx.stroke();
  }

  // Distinct preoperculum seam arc
  ctx.beginPath();
  ctx.moveTo(S * 0.24, S * 0.06);
  ctx.quadraticCurveTo(S * 0.34, S * 0.52, S * 0.22, S * 0.94);
  ctx.strokeStyle = 'rgba(28,44,58,0.42)';
  ctx.lineWidth = 4.0;
  ctx.stroke();

  // Subtle dark posterior operculum edge trim
  const edge = ctx.createLinearGradient(S * 0.86, 0, S, 0);
  edge.addColorStop(0.0, 'rgba(20,34,48,0.0)');
  edge.addColorStop(1.0, 'rgba(20,34,48,0.46)');
  ctx.fillStyle = edge;
  ctx.fillRect(S * 0.84, 0, S * 0.16, S);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Translucent fin-ray CanvasTexture set (map + bumpMap) replicating the real photo's
 * amber-ivory base, crystal radiating bony rays, and smoky dusky tips.
 */
function createFinRayTextures(
  pal: HilsaPalette,
  rayCount: number,
  style: 'dorsal' | 'caudal' | 'paired' = 'caudal'
): { map: THREE.Texture | null; bumpMap: THREE.Texture | null } {
  if (typeof document === 'undefined') return { map: null, bumpMap: null };
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = W;
  b.height = H;
  const bCtx = b.getContext('2d')!;

  // u=0 (root) -> u=1 (outer fin tip)
  const g = ctx.createLinearGradient(0, 0, W, 0);
  if (style === 'dorsal') {
    // Matches image_342fb486.png: translucent smoky silver-ivory base, soft dark edge smudge near tip
    g.addColorStop(0.0, 'rgba(182,190,192,0.88)');
    g.addColorStop(0.32, 'rgba(224,226,220,0.74)');
    g.addColorStop(0.76, 'rgba(210,214,210,0.62)');
    g.addColorStop(1.0, 'rgba(130,138,140,0.58)');
  } else if (style === 'caudal') {
    // Matches image_608f816c.png: pale smoky gray-ivory base -> crisp dusky charcoal lobe tips
    g.addColorStop(0.0, 'rgba(168,170,164,0.92)');
    g.addColorStop(0.38, 'rgba(196,198,192,0.82)');
    g.addColorStop(0.78, 'rgba(116,120,118,0.80)');
    g.addColorStop(1.0, 'rgba(34,38,40,0.92)');
  } else {
    // Pectoral / pelvic / anal: delicate pearlescent translucent membrane with subtle warm blush base
    g.addColorStop(0.0, 'rgba(222,204,198,0.74)');
    g.addColorStop(0.42, 'rgba(228,232,232,0.58)');
    g.addColorStop(0.84, 'rgba(198,204,206,0.48)');
    g.addColorStop(1.0, 'rgba(148,156,160,0.42)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Subtle smoky leading-edge shading along top border of dorsal fin (matches image_342fb486.png)
  if (style === 'dorsal') {
    const leadGrad = ctx.createLinearGradient(0, 0, 0, H * 0.24);
    leadGrad.addColorStop(0.0, 'rgba(42,50,54,0.46)');
    leadGrad.addColorStop(1.0, 'rgba(42,50,54,0.0)');
    ctx.fillStyle = leadGrad;
    ctx.fillRect(0, 0, W, H * 0.24);
  }

  bCtx.fillStyle = '#484848';
  bCtx.fillRect(0, 0, W, H);

  // Fine dense radiating bony fin rays (lepidotrichia)
  for (let i = 0; i < rayCount; i++) {
    const t = rayCount > 1 ? i / (rayCount - 1) : 0.5;
    const y0 = H * (0.03 + t * 0.94);
    const y1 = H * (0.005 + t * 0.99);

    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(W, y1);
    const isMajor = i % 2 === 0;
    ctx.strokeStyle = isMajor
      ? style === 'caudal'
        ? 'rgba(38,44,48,0.58)'
        : 'rgba(64,72,76,0.44)'
      : 'rgba(246,248,248,0.44)';
    ctx.lineWidth = isMajor ? 2.8 : 1.5;
    ctx.stroke();

    // Fine outer dichotomous ray branching near fin tips
    if (isMajor) {
      ctx.beginPath();
      ctx.moveTo(W * 0.48, (y0 + y1) * 0.5);
      ctx.lineTo(W, y1 + (t - 0.5) * 14);
      ctx.strokeStyle = 'rgba(48,54,58,0.34)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    bCtx.beginPath();
    bCtx.moveTo(0, y0);
    bCtx.lineTo(W, y1);
    bCtx.strokeStyle = isMajor ? '#ECECEC' : '#BDBDBD';
    bCtx.lineWidth = isMajor ? 3.8 : 2.2;
    bCtx.stroke();
  }

  // Subtle cross-joint segment rings along fin rays (authentic bony lepidotrichia!)
  for (let s = 1; s < 9; s++) {
    const sx = (W * s) / 9.2;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, H);
    ctx.strokeStyle = 'rgba(60,68,72,0.10)';
    ctx.lineWidth = 1.0;
    ctx.stroke();
  }

  const mk = (cv: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  };
  return { map: mk(c, true), bumpMap: mk(b, false) };
}

/** Realistic pale golden-silver striated fish iris texture */
function createIrisTexture(pal: HilsaPalette): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  const cx = S / 2;
  const cy = S / 2;
  const g = ctx.createRadialGradient(cx, cy, S * 0.12, cx, cy, S * 0.5);
  g.addColorStop(0.0, '#101418');
  g.addColorStop(0.42, pal.pupil);
  g.addColorStop(0.46, '#2A2F35');
  g.addColorStop(0.54, pal.irisGold);
  g.addColorStop(0.76, '#E2E8EE');
  g.addColorStop(0.92, '#4A5864');
  g.addColorStop(1.0, '#1E293B');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  // Fine radial metallic iris flecks
  const rng = seededRandom(7731);
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * S * 0.24, cy + Math.sin(a) * S * 0.24);
    ctx.lineTo(cx + Math.cos(a) * S * 0.44, cy + Math.sin(a) * S * 0.44);
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(60,55,40,0.22)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates seamless high-poly Tenualosa ilisha skinned body split into LEFT (+X)
 * and RIGHT (-X) halves sharing EXACT welded smooth normals so the left flank
 * can turn translucent for Cross-Section / Osmoregulation mode with ZERO seam!
 */
function createSplitHilsaBodyGeometries(): {
  rightGeo: THREE.BufferGeometry;
  leftGeo: THREE.BufferGeometry;
  schoolGeo: THREE.BufferGeometry;
} {
  const rings = 56;
  const radialSegs = 36;
  const stride = radialSegs + 1;

  const positions = new Float32Array((rings + 1) * stride * 3);
  const uvs = new Float32Array((rings + 1) * stride * 2);
  const skinIndices = new Uint16Array((rings + 1) * stride * 4);
  const skinWeights = new Float32Array((rings + 1) * stride * 4);

  for (let i = 0; i <= rings; i++) {
    const tc = i / rings;
    const z = BODY_Z_START + tc * BODY_LENGTH;
    const sec = sampleBodyCrossSection(z);
    const pole = i === 0 || i === rings;
    const w = computeSpineWeights(z);

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);

      // Authentic laterally compressed clupeid ridge pinch on dorsal & sharp belly keel
      const ridgePinch =
        Math.abs(sT) > 0.65
          ? 1 - 0.28 * Math.pow((Math.abs(sT) - 0.65) / 0.35, 1.55)
          : 1;
      const flankFull = 0.96 + 0.04 * Math.abs(cT);
      const x = pole ? 0.002 * cT : cT * sec.rx * ridgePinch * flankFull;
      const y = pole ? sec.cy + 0.002 * sT : sec.cy + sT * sec.ryHalf;

      const idx = i * stride + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      // Continuous UV mapping across the seam (u: tail 0 -> snout 1, v: belly 0 -> dorsal 1)
      const vCoord = 0.5 + 0.5 * sT;
      uvs[idx * 2] = tc;
      uvs[idx * 2 + 1] = vCoord;

      skinIndices[idx * 4] = w.i0;
      skinIndices[idx * 4 + 1] = w.i1;
      skinIndices[idx * 4 + 2] = 0;
      skinIndices[idx * 4 + 3] = 0;

      skinWeights[idx * 4] = w.w0;
      skinWeights[idx * 4 + 1] = w.w1;
      skinWeights[idx * 4 + 2] = 0;
      skinWeights[idx * 4 + 3] = 0;
    }
  }

  const allIndices: number[] = [];
  const leftIndices: number[] = [];
  const rightIndices: number[] = [];

  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      allIndices.push(a, b, c, b, d, c);

      // Partition cleanly by triangle centroid X (keep full continuous seam!)
      const tri1X = (positions[a * 3] + positions[b * 3] + positions[c * 3]) / 3;
      if (tri1X >= 0) leftIndices.push(a, b, c);
      else rightIndices.push(a, b, c);

      const tri2X = (positions[b * 3] + positions[d * 3] + positions[c * 3]) / 3;
      if (tri2X >= 0) leftIndices.push(b, d, c);
      else rightIndices.push(b, d, c);
    }
  }

  // Compute welded smooth normals across the ENTIRE closed body first!
  const fullGeo = new THREE.BufferGeometry();
  fullGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  fullGeo.setIndex(allIndices);
  fullGeo.computeVertexNormals();
  const smoothNormals = fullGeo.getAttribute('normal').array as Float32Array;
  // Weld seam normals between j=0 and j=radialSegs so there is zero vertical shading line!
  for (let i = 0; i <= rings; i++) {
    const i0 = (i * stride + 0) * 3;
    const i1 = (i * stride + radialSegs) * 3;
    const nx = smoothNormals[i0] + smoothNormals[i1];
    const ny = smoothNormals[i0 + 1] + smoothNormals[i1 + 1];
    const nz = smoothNormals[i0 + 2] + smoothNormals[i1 + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    smoothNormals[i0] = smoothNormals[i1] = nx / len;
    smoothNormals[i0 + 1] = smoothNormals[i1 + 1] = ny / len;
    smoothNormals[i0 + 2] = smoothNormals[i1 + 2] = nz / len;
  }
  fullGeo.dispose();

  const buildHalf = (idxList: number[]): THREE.BufferGeometry => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions.slice(), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(smoothNormals.slice(), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs.slice(), 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices.slice(), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights.slice(), 4));
    g.setIndex(idxList);
    return g;
  };

  // Lightweight clean topology for the 10-fish schooling crowd (body + crisp tail fin + dorsal merged!)
  const sRings = 22;
  const sRad = 14;
  const sStride = sRad + 1;
  const sPos = new Float32Array((sRings + 1) * sStride * 3);
  const sUv = new Float32Array((sRings + 1) * sStride * 2);
  for (let i = 0; i <= sRings; i++) {
    const tc = i / sRings;
    const z = BODY_Z_START + tc * BODY_LENGTH;
    const sec = sampleBodyCrossSection(z);
    const pole = i === 0 || i === sRings;
    for (let j = 0; j <= sRad; j++) {
      const theta = (j / sRad) * Math.PI * 2;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);
      const pinch = Math.abs(sT) > 0.65 ? 1 - 0.25 * ((Math.abs(sT) - 0.65) / 0.35) : 1;
      const idx = i * sStride + j;
      sPos[idx * 3] = pole ? 0.002 * cT : cT * sec.rx * pinch;
      sPos[idx * 3 + 1] = pole ? sec.cy + 0.002 * sT : sec.cy + sT * sec.ryHalf;
      sPos[idx * 3 + 2] = z;
      sUv[idx * 2] = tc;
      sUv[idx * 2 + 1] = 0.5 + 0.5 * sT;
    }
  }
  const sIdx: number[] = [];
  for (let i = 0; i < sRings; i++) {
    for (let j = 0; j < sRad; j++) {
      const a = i * sStride + j;
      const b = a + 1;
      const c = (i + 1) * sStride + j;
      const d = c + 1;
      sIdx.push(a, b, c, b, d, c);
    }
  }

  // Append simple crisp forked tail triangles right onto schooling geometry for 1-draw-call schooling!
  const baseV = sPos.length / 3;
  const tailVerts: number[] = [
    // Forked V-tail (two crisp symmetrical double-sided wedges)
    0.010, 0.055, -0.78,   0.0, 0.33, -1.24,   0.0, 0.0, -0.98,
    -0.010, 0.055, -0.78,  0.0, 0.0, -0.98,    0.0, 0.33, -1.24,
    0.010, -0.055, -0.78,  0.0, 0.0, -0.98,    0.0, -0.33, -1.24,
    -0.010, -0.055, -0.78, 0.0, -0.33, -1.24,  0.0, 0.0, -0.98,
    // Low, swept-back dorsal fin matching image_342fb486.png
    0.006, 0.275, 0.34,    0.0, 0.435, 0.00,     0.0, 0.245, -0.09,
    -0.006, 0.275, 0.34,   0.0, 0.245, -0.09,    0.0, 0.435, 0.00,
  ];
  const mergedPos = new Float32Array(sPos.length + tailVerts.length);
  mergedPos.set(sPos);
  mergedPos.set(tailVerts, sPos.length);

  const mergedUv = new Float32Array(sUv.length + (tailVerts.length / 3) * 2);
  mergedUv.set(sUv);
  for (let k = 0; k < tailVerts.length / 3; k++) {
    mergedUv[sUv.length + k * 2] = 0.15;
    mergedUv[sUv.length + k * 2 + 1] = 0.85;
  }
  const mergedIdx = [...sIdx];
  for (let k = 0; k < tailVerts.length / 3; k += 3) {
    mergedIdx.push(baseV + k, baseV + k + 1, baseV + k + 2);
  }
  const schoolGeo = new THREE.BufferGeometry();
  schoolGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
  schoolGeo.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));
  schoolGeo.setIndex(mergedIdx);
  schoolGeo.computeVertexNormals();

  return {
    rightGeo: buildHalf(rightIndices),
    leftGeo: buildHalf(leftIndices),
    schoolGeo,
  };
}

/**
 * Smooth sculpted 3D fin mesh with natural root-to-tip thickness taper,
 * clean UV mapping (u=0 root -> u=1 trailing tip for fin-ray textures),
 * and optional spine skinning weights for fluid carangiform whip flex!
 */
function createSculptedFinGeo(
  points: Array<[number, number]>,
  rootThickness: number,
  plane: 'yz' | 'xz',
  uvRootAxis: 'x+' | 'x-' | 'y+' | 'y-' = 'x-',
  attachZOffset = 0,
  skinToSpine = false
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: rootThickness,
    bevelEnabled: true,
    bevelThickness: rootThickness * 0.35,
    bevelSize: 0.0025,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -rootThickness * 0.5);

  if (plane === 'yz') {
    geo.rotateY(-Math.PI / 2); // Shape X -> +Z, Shape Y -> +Y
  } else {
    geo.rotateX(Math.PI / 2);  // Shape X -> +X, Shape Y -> +Z
  }

  // Compute bounds for clean root-to-tip fin ray UVs and thickness taper
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uvs = new Float32Array(pos.count * 2);
  const skinIndices = skinToSpine ? new Uint16Array(pos.count * 4) : null;
  const skinWeights = skinToSpine ? new Float32Array(pos.count * 4) : null;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    let uRay = 0;
    let vSpan = 0;
    if (plane === 'yz') {
      const nz = THREE.MathUtils.clamp((z - bb.min.z) / Math.max(1e-5, bb.max.z - bb.min.z), 0, 1);
      const ny = THREE.MathUtils.clamp((y - bb.min.y) / Math.max(1e-5, bb.max.y - bb.min.y), 0, 1);
      if (uvRootAxis === 'x-') { uRay = 1 - nz; vSpan = ny; } // root at +Z, tips at -Z (tail)
      else if (uvRootAxis === 'y+') { uRay = ny; vSpan = nz; } // root at bottom, tip at top (dorsal)
      else { uRay = 1 - ny; vSpan = nz; } // root at top, tip at bottom (anal/pelvic)
      // Taper thickness gracefully toward outer fin tip for wafer-thin translucent rays
      x *= 1 - uRay * 0.78;
    } else {
      const nx = THREE.MathUtils.clamp((x - bb.min.x) / Math.max(1e-5, bb.max.x - bb.min.x), 0, 1);
      const nz = THREE.MathUtils.clamp((z - bb.min.z) / Math.max(1e-5, bb.max.z - bb.min.z), 0, 1);
      uRay = uvRootAxis === 'x+' ? nx : 1 - nx;
      vSpan = nz;
      y *= 1 - uRay * 0.76;
    }

    pos.setXYZ(i, x, y, z);
    uvs[i * 2] = uRay;
    uvs[i * 2 + 1] = vSpan;

    if (skinIndices && skinWeights) {
      const w = computeSpineWeights(z + attachZOffset);
      skinIndices[i * 4] = w.i0;
      skinIndices[i * 4 + 1] = w.i1;
      skinIndices[i * 4 + 2] = 0;
      skinIndices[i * 4 + 3] = 0;
      skinWeights[i * 4] = w.w0;
      skinWeights[i * 4 + 1] = w.w1;
      skinWeights[i * 4 + 2] = 0;
      skinWeights[i * 4 + 3] = 0;
    }
  }

  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (skinIndices && skinWeights) {
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Computes exact lateral hull X on the Hilsa body at world (y, z), matching
 * createSplitHilsaBodyGeometries() so opercula, maxillae & eyes sit 100% flush!
 */
function exactBodySurfaceX(y: number, z: number): number {
  const sec = sampleBodyCrossSection(z);
  const sT = THREE.MathUtils.clamp((y - sec.cy) / Math.max(0.006, sec.ryHalf), -0.995, 0.995);
  const cT = Math.sqrt(Math.max(0, 1 - sT * sT));
  const ridgePinch =
    Math.abs(sT) > 0.65
      ? 1 - 0.28 * Math.pow((Math.abs(sT) - 0.65) / 0.35, 1.55)
      : 1;
  const flankFull = 0.96 + 0.04 * cT;
  return cT * sec.rx * ridgePinch * flankFull;
}

/**
 * Sleek, razor-thin anatomically contoured operculum (gill cover) mathematically
 * projected directly onto the Hilsa head curvature — ZERO bulky slab protrusions!
 * Local origin sits at world (hingeX, 0, OPERC_Z_HINGE) so rotating Y flares cleanly outward.
 */
const OPERC_Z_HINGE = 0.725;
const OPERC_LEN = 0.225;

function createOperculumGeo(side: 1 | -1, hingeX: number): THREE.BufferGeometry {
  const uSegs = 14;
  const vSegs = 16;
  const stride = vSegs + 1;

  // Build smooth crescent gill cover boundary along uBack (0=anterior cheek hinge -> 1=curved rear edge)
  const getContour = (u: number, v: number): { z: number; y: number; thick: number } => {
    // Graceful curved operculum posterior arc sweeping backward from cheek/nape to lower throat
    const yTop = 0.132 - Math.pow(u, 1.35) * 0.072;
    const yBot = -0.142 + Math.pow(u, 1.15) * 0.095;
    // Slight crescent curve on posterior edge bowing backward around mid-cheek
    const midBulge = Math.sin(v * Math.PI);
    const lenAtV = OPERC_LEN * (0.58 + 0.42 * midBulge);
    const zBack = OPERC_Z_HINGE - u * lenAtV;
    const y = THREE.MathUtils.lerp(yBot, yTop, v);

    // Paper-thin edge taper + crisp raised curved preoperculum bony ridge near u=0.28!
    const preopRidge = Math.exp(-Math.pow((u - 0.28) / 0.085, 2)) * 0.0042;
    const edgeFade = Math.sin(v * Math.PI) * 0.75 + 0.25;
    const thick = (0.0038 * (1 - u * 0.62) + preopRidge) * edgeFade + 0.0014;
    return { z: zBack, y, thick };
  };

  const vertCount = (uSegs + 1) * stride;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  // Layer 0: Outer contoured gill-cover surface
  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs;
    for (let j = 0; j <= vSegs; j++) {
      const v = j / vSegs;
      const c = getContour(u, v);
      const surfX = exactBodySurfaceX(c.y, c.z);
      // Conform tightly only 1.5mm -> (1.5mm + thick) proud of the smooth cheek!
      const xWorld = side * (surfX + 0.0015 + c.thick);
      pos.push(xWorld - side * hingeX, c.y, c.z - OPERC_Z_HINGE);
      uv.push(u, v);
    }
  }
  // Layer 1: Inner hugging wall (closes thin solid volume cleanly)
  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs;
    for (let j = 0; j <= vSegs; j++) {
      const v = j / vSegs;
      const c = getContour(u, v);
      const surfX = exactBodySurfaceX(c.y, c.z);
      const xWorld = side * (surfX - 0.0015);
      pos.push(xWorld - side * hingeX, c.y, c.z - OPERC_Z_HINGE);
      uv.push(u, v);
    }
  }

  // Outer surface triangles (ensure outward normals for BOTH left +1 and right -1 sides!)
  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      if (side === 1) {
        idx.push(a, c, b, b, c, d);
        idx.push(vertCount + a, vertCount + b, vertCount + c, vertCount + b, vertCount + d, vertCount + c);
      } else {
        idx.push(a, b, c, b, d, c);
        idx.push(vertCount + a, vertCount + c, vertCount + b, vertCount + b, vertCount + c, vertCount + d);
      }
    }
  }

  // Stitch perimeter rims cleanly (watertight thin gill plate!)
  const stitchEdge = (a0: number, a1: number, b0: number, b1: number) => {
    if (side === 1) idx.push(a0, a1, b0, a1, b1, b0);
    else idx.push(a0, b0, a1, a1, b0, b1);
  };
  for (let j = 0; j < vSegs; j++) {
    // Posterior edge (i = uSegs)
    const o0 = uSegs * stride + j, o1 = o0 + 1;
    stitchEdge(o0, o1, vertCount + o0, vertCount + o1);
    // Anterior hinge edge (i = 0)
    const f0 = j, f1 = j + 1;
    stitchEdge(f1, f0, vertCount + f1, vertCount + f0);
  }
  for (let i = 0; i < uSegs; i++) {
    // Top edge (j = vSegs)
    const t0 = i * stride + vSegs, t1 = (i + 1) * stride + vSegs;
    stitchEdge(t1, t0, vertCount + t1, vertCount + t0);
    // Bottom edge (j = 0)
    const b0 = i * stride, b1 = (i + 1) * stride;
    stitchEdge(b0, b1, vertCount + b0, vertCount + b1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth anatomically curved U-shaped lower mandible (dentary) blending
 * flush into the snout profile when closed — zero blocky corners!
 * Local origin sits at the jaw hinge corner (world z=0.885, y=-0.056).
 */
function createLowerJawGeo(): THREE.BufferGeometry {
  // Smooth arch shape in XZ (u=0 hinge, u=1 symphysis tip)
  const jawLen = 0.184;
  const segsZ = 14;
  const segsTheta = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segsZ; i++) {
    const u = i / segsZ; // 0 = rear jaw hinge -> 1 = chin tip
    const z = u * jawLen;
    // Graceful parabolic taper matching head cross-section
    const rx = (1 - Math.pow(u, 1.48)) * 0.068 + 0.007;
    // Slight upward sweep toward terminal upturned mouth tip
    const cy = Math.pow(u, 1.15) * 0.064 - 0.016 * (1 - u);
    const ryTop = (1 - u * 0.55) * 0.012;
    const ryBot = (1 - Math.pow(u, 1.25) * 0.72) * 0.044;

    for (let j = 0; j <= segsTheta; j++) {
      const v = j / segsTheta;
      const th = v * Math.PI * 2;
      const cT = Math.cos(th);
      const sT = Math.sin(th);
      const x = cT * rx;
      // Gently flattened inner oral floor, smooth rounded chin underside
      const y = sT >= 0 ? cy + sT * ryTop : cy + sT * ryBot;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }
  const stride = segsTheta + 1;
  for (let i = 0; i < segsZ; i++) {
    for (let j = 0; j < segsTheta; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      // +Z tangent x +Y tangent -> +X outward normal
      indices.push(a, b, c, b, d, c);
    }
  }
  // Close anterior chin tip cleanly
  const tipCenterIdx = positions.length / 3;
  positions.push(0, 0.064, jawLen + 0.005);
  uvs.push(1, 0.5);
  const lastRow = segsZ * stride;
  for (let j = 0; j < segsTheta; j++) {
    indices.push(lastRow + j, lastRow + j + 1, tipCenterIdx);
  }
  // Close rear hinge cap
  const backCenterIdx = positions.length / 3;
  positions.push(0, -0.022, 0);
  uvs.push(0, 0.5);
  for (let j = 0; j < segsTheta; j++) {
    indices.push(backCenterIdx, j + 1, j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Smooth curved upper lip & premaxilla rim with delicate central Hilsa median notch */
function createUpperLipGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const samples = 19;
  for (let i = 0; i <= samples; i++) {
    const s = (i / samples) * 2 - 1; // -1 (right corner) -> 0 (snout tip) -> +1 (left corner)
    const a = Math.abs(s);
    const x = s * 0.072;
    const z = (1.074 - Math.pow(a, 1.42) * 0.196) - SPINE_STOPS[0];
    // Subtle downward dip at the classic Tenualosa ilisha central upper-lip notch
    const notchDip = Math.exp(-Math.pow(s / 0.12, 2)) * 0.005;
    const y = (0.022 - Math.pow(a, 1.15) * 0.078) - notchDip;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 26, 0.0082, 8, false);
}

/** Curved lower lip rim nesting seamlessly flush inside the upper lip when closed */
function createLowerLipGeo(): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const samples = 17;
  for (let i = 0; i <= samples; i++) {
    const s = (i / samples) * 2 - 1;
    const a = Math.abs(s);
    const x = s * 0.066;
    const z = (1 - Math.pow(a, 1.44)) * 0.184;
    const y = 0.067 - Math.pow(a, 1.12) * 0.066;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 22, 0.0074, 8, false);
}

/** Sleek contoured maxillary bone plate hugging flush beneath the eye (zero protruding tabs!) */
function createMaxillaPlateGeo(side: 1 | -1): THREE.BufferGeometry {
  const segsU = 12;
  const segsV = 4;
  const stride = segsV + 1;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segsU; i++) {
    const u = i / segsU; // 0 = near upper lip corner -> 1 = posterior tapered cheek tip
    const zWorld = 1.032 - u * 0.165;
    const yCenter = 0.002 - Math.pow(u, 1.05) * 0.072;
    // Smooth tapered lancet height (rounded tips, wider mid-posterior plate)
    const halfH = Math.sin(u * Math.PI) * 0.015 + 0.0025;
    for (let j = 0; j <= segsV; j++) {
      const v = j / segsV;
      const yWorld = yCenter + (v * 2 - 1) * halfH;
      const surfX = exactBodySurfaceX(yWorld, zWorld);
      const ridge = Math.sin(v * Math.PI) * 0.0038 * Math.sin(u * Math.PI);
      pos.push(side * (surfX + 0.0012 + ridge), yWorld, zWorld - SPINE_STOPS[0]);
      uv.push(u, v);
    }
  }
  for (let i = 0; i < segsU; i++) {
    for (let j = 0; j < segsV; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      if (side === 1) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function createFlatCastHilsa(
  initialConfig: HilsaConfig
): HilsaController {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture | null>(t: T): T => {
    if (t) disposables.push(t);
    return t;
  };

  const root = new THREE.Group();
  root.name = 'FlatCastHilsa';

  const heroGroup = new THREE.Group();
  heroGroup.name = 'HilsaHeroGroup';
  root.add(heroGroup);

  const rigRoot = new THREE.Group();
  rigRoot.name = 'HilsaSwimPivot';
  rigRoot.position.set(0, 0.58, 0);
  heroGroup.add(rigRoot);

  const initPal = HILSA_PALETTES[initialConfig.variant];
  const toonMap = trackTex(createTwoToneToonMap())!;
  let scaleTex = createHilsaScaleTextures(initPal);
  let opercTex = createOperculumTexture(initPal);
  let tailTex = createFinRayTextures(initPal, 28, 'caudal');
  let dorsalTex = createFinRayTextures(initPal, 18, 'dorsal');
  let pairedFinTex = createFinRayTextures(initPal, 15, 'paired');
  let irisTex = createIrisTexture(initPal);

  const trackCurrentVariantTextures = () => {
    trackTex(scaleTex.map);
    trackTex(scaleTex.bumpMap);
    trackTex(scaleTex.roughnessMap);
    trackTex(scaleTex.metalnessMap);
    trackTex(opercTex);
    trackTex(tailTex.map);
    trackTex(tailTex.bumpMap);
    trackTex(dorsalTex.map);
    trackTex(dorsalTex.bumpMap);
    trackTex(pairedFinTex.map);
    trackTex(pairedFinTex.bumpMap);
    trackTex(irisTex);
  };
  trackCurrentVariantTextures();

  // --- MATERIALS ---
  // High-poly realistic metallic cycloid scales (catches underwater specular shimmer!)
  const bodyMatPBR = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: scaleTex.map,
      bumpMap: scaleTex.bumpMap,
      bumpScale: 0.016,
      roughnessMap: scaleTex.roughnessMap,
      roughness: 0.85,
      metalnessMap: scaleTex.metalnessMap,
      metalness: 0.90,
      clearcoat: 0.62,
      clearcoatRoughness: 0.14,
      reflectivity: 0.95,
    })
  );
  // Left-flank cutaway translucent skin shell for Osmoregulation Cross-Section mode
  const bodyMatCutaway = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#88C8DC',
      map: scaleTex.map,
      roughness: 0.25,
      metalness: 0.15,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.FrontSide,
    })
  );
  const bodyMatToon = trackMat(
    new THREE.MeshToonMaterial({
      color: '#DCE6EE',
      map: scaleTex.map,
      gradientMap: toonMap,
    })
  );

  // Sculpted pearlescent operculum plates
  const opercMatPBR = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: opercTex,
      roughness: 0.24,
      metalness: 0.72,
      clearcoat: 0.55,
      clearcoatRoughness: 0.16,
    })
  );
  const opercMatCutaway = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#A5D8E6',
      map: opercTex,
      roughness: 0.30,
      metalness: 0.20,
      transparent: true,
      opacity: 0.20,
      depthWrite: false,
    })
  );
  const opercMatToon = trackMat(
    new THREE.MeshToonMaterial({
      color: '#FFFFFF',
      map: opercTex,
      gradientMap: toonMap,
    })
  );

  const makeFinMat = (t: { map: THREE.Texture | null; bumpMap: THREE.Texture | null }, opacity = 0.80) =>
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        map: t.map,
        bumpMap: t.bumpMap,
        bumpScale: 0.008,
        roughness: 0.26,
        metalness: 0.18,
        clearcoat: 0.45,
        clearcoatRoughness: 0.18,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
      })
    );

  const tailFinMat = makeFinMat(tailTex, 0.84);
  const dorsalFinMat = makeFinMat(dorsalTex, 0.82);
  const pairedFinMat = makeFinMat(pairedFinTex, 0.74);

  const gillInnerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: initPal.gillInner,
      roughness: 0.48,
      metalness: 0.04,
      emissive: '#580818',
      emissiveIntensity: 0.28,
    })
  );
  const spineBoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#EAE3D2',
      roughness: 0.52,
      metalness: 0.08,
    })
  );
  const kidneyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#8B1E2E',
      roughness: 0.38,
      metalness: 0.08,
      emissive: '#F59E0B',
      emissiveIntensity: 0.25,
    })
  );
  const gutMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#C8A79B',
      roughness: 0.62,
      metalness: 0.02,
      transparent: true,
      opacity: 0.72,
    })
  );
  const jawMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#CFD7DD',
      roughness: 0.24,
      metalness: 0.74,
      clearcoat: 0.50,
    })
  );
  const scuteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#DCE4EC',
      roughness: 0.22,
      metalness: 0.84,
    })
  );
  const mouthCavityMat = trackMat(new THREE.MeshBasicMaterial({ color: '#1E242D' }));
  const irisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: irisTex,
      roughness: 0.26,
      metalness: 0.42,
    })
  );
  const orbitRimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#273543', roughness: 0.35, metalness: 0.45 })
  );
  const corneaMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      roughness: 0.04,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 1.0,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    })
  );
  const edgeMat = trackMat(
    new THREE.LineBasicMaterial({ color: initPal.edgeLine, transparent: true, opacity: 0.16 })
  );

  // --- 8-BONE CARANGIFORM SPINE SKELETON ---
  const spineBones: THREE.Bone[] = [];
  const boneNames = [
    'Hilsa_HeadBone',
    'Hilsa_ChestBone',
    'Hilsa_MidBone',
    'Hilsa_RearBone',
    'Hilsa_Caudal1Bone',
    'Hilsa_Caudal2Bone',
    'Hilsa_TailBone',
    'Hilsa_TailTipBone',
  ];
  let parentBone: THREE.Object3D = rigRoot;
  for (let i = 0; i < SPINE_STOPS.length; i++) {
    const b = new THREE.Bone();
    b.name = boneNames[i];
    b.position.set(0, 0, i === 0 ? SPINE_STOPS[0] : SPINE_STOPS[i] - SPINE_STOPS[i - 1]);
    parentBone.add(b);
    spineBones.push(b);
    parentBone = b;
  }
  const [headBone, chestBone, midBone, rearBone, caudal1Bone] = spineBones;
  const spineSkeleton = new THREE.Skeleton(spineBones);

  // --- HIGH-POLY SPLIT BODY MESHES (Seamless smooth normals + Left-flank cutaway!) ---
  const { rightGeo, leftGeo, schoolGeo } = createSplitHilsaBodyGeometries();
  trackGeo(rightGeo);
  trackGeo(leftGeo);
  trackGeo(schoolGeo);

  const bodyRight = new THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>(rightGeo, bodyMatPBR);
  bodyRight.name = 'Hilsa_BodyRight';
  bodyRight.castShadow = true;
  bodyRight.receiveShadow = true;
  rigRoot.add(bodyRight);

  const bodyLeft = new THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>(leftGeo, bodyMatPBR);
  bodyLeft.name = 'Hilsa_BodyLeft';
  bodyLeft.castShadow = true;
  bodyLeft.receiveShadow = true;
  rigRoot.add(bodyLeft);

  root.updateMatrixWorld(true);
  bodyRight.bind(spineSkeleton);
  bodyLeft.bind(spineSkeleton);

  const edgeOverlays: THREE.LineSegments[] = [];
  const addWireOverlay = (mesh: THREE.Mesh, threshold = 18) => {
    const eGeo = trackGeo(new THREE.EdgesGeometry(mesh.geometry, threshold));
    const lines = new THREE.LineSegments(eGeo, edgeMat);
    lines.visible = initialConfig.showEdges;
    mesh.add(lines);
    edgeOverlays.push(lines);
  };
  addWireOverlay(bodyRight, 14);
  addWireOverlay(bodyLeft, 14);

  // --- SERRATED VENTRAL KEEL SCUTES (Authentic clupeid/shad belly keel ridge) ---
  const scuteGeo = trackGeo(new THREE.ConeGeometry(0.012, 0.036, 4));
  scuteGeo.rotateX(Math.PI * 0.62);
  const scuteGroup = new THREE.Group();
  scuteGroup.name = 'Hilsa_VentralScutes';
  const scuteCount = 16;
  for (let i = 0; i < scuteCount; i++) {
    const u = i / (scuteCount - 1);
    const zWorld = -0.34 + u * 0.96;
    const sec = sampleBodyCrossSection(zWorld);
    const s = new THREE.Mesh(scuteGeo, scuteMat);
    s.position.set(0, sec.yBot + 0.004, zWorld);
    s.scale.set(0.55, 0.65 + Math.sin(u * Math.PI) * 0.35, 1.15);
    scuteGroup.add(s);
  }
  midBone.add(scuteGroup);
  scuteGroup.position.set(0, 0, -SPINE_STOPS[2]);

  // --- INTERNAL ANATOMY (Visible when gill flares & in Osmoregulation Cross-Section!) ---
  const internalGroup = new THREE.Group();
  internalGroup.name = 'Hilsa_InternalAnatomy';
  internalGroup.visible = initialConfig.crossSection;
  rigRoot.add(internalGroup);

  // Segmented vertebral column along dorsal core
  const vertebraGeo = trackGeo(new THREE.CylinderGeometry(0.019, 0.019, 0.044, 10));
  vertebraGeo.rotateX(Math.PI / 2);
  const spineRibbon = new THREE.Group();
  spineRibbon.name = 'Hilsa_InternalSpine';
  for (let i = 0; i < 18; i++) {
    const zW = 0.62 - i * 0.072;
    const sec = sampleBodyCrossSection(zW);
    const v = new THREE.Mesh(vertebraGeo, spineBoneMat);
    v.position.set(0, sec.cy + sec.ryHalf * 0.36, zW);
    const sc = 0.55 + (1 - Math.abs(i / 17 - 0.35)) * 0.48;
    v.scale.setScalar(sc);
    spineRibbon.add(v);
  }
  internalGroup.add(spineRibbon);

  // Paired elongated dorsal kidneys (critical osmoregulation organ transitioning Ocean <-> River!)
  const kidneyGeo = trackGeo(new THREE.CapsuleGeometry(0.024, 0.48, 8, 12));
  kidneyGeo.rotateX(Math.PI / 2);
  const kidneyMesh = new THREE.Mesh(kidneyGeo, kidneyMat);
  kidneyMesh.name = 'Hilsa_Kidneys';
  kidneyMesh.position.set(0.026, 0.072, 0.16);
  internalGroup.add(kidneyMesh);

  // Compact translucent digestive / muscle cavity (no developed swim bladder!)
  const gutGeo = trackGeo(new THREE.CapsuleGeometry(0.042, 0.38, 8, 12));
  gutGeo.rotateX(Math.PI / 2);
  const gutMesh = new THREE.Mesh(gutGeo, gutMat);
  gutMesh.name = 'Hilsa_DigestiveTract';
  gutMesh.position.set(0.014, -0.105, 0.24);
  internalGroup.add(gutMesh);

  // Subtle internal crimson gill arches exposed through cutaway
  const internalGillArcGeo = trackGeo(new THREE.TorusGeometry(0.088, 0.011, 8, 16, Math.PI * 0.92));
  internalGillArcGeo.rotateY(Math.PI / 2);
  internalGillArcGeo.rotateZ(Math.PI * 0.08);
  const internalGillFilGeo = trackGeo(new THREE.BoxGeometry(0.008, 0.026, 0.007));

  // --- DETAILED MULTI-ARCH GILL FILAMENTS & HINGED OPERCULA ---
  const gillPivots: Array<{ pivot: THREE.Group; flap: THREE.Mesh; side: 1 | -1 }> = [];
  const gillSec = sampleBodyCrossSection(0.70);

  for (const side of [1, -1] as const) {
    // 4 layered comb-like curved crimson gill arches inside opercular cavity
    const archGroup = new THREE.Group();
    archGroup.name = side === 1 ? 'Hilsa_GillArchL' : 'Hilsa_GillArchR';
    archGroup.position.set(side * (gillSec.rx * 0.72), -0.020, 0.60 - SPINE_STOPS[0]);
    for (let a = 0; a < 4; a++) {
      const arch = new THREE.Mesh(internalGillArcGeo, gillInnerMat);
      arch.position.set(side * (a * 0.009 - 0.012), 0, -a * 0.014);
      arch.scale.set(0.65, 1.0 - a * 0.08, 0.78 - a * 0.06);
      archGroup.add(arch);
      // Delicate feather-like filament tips along each arch
      for (let f = 0; f < 6; f++) {
        const ang = -0.65 + (f / 5) * 1.3;
        const fil = new THREE.Mesh(internalGillFilGeo, gillInnerMat);
        fil.position.set(
          side * (a * 0.009 - 0.006),
          Math.sin(ang) * 0.078,
          -a * 0.014 - Math.cos(ang) * 0.062
        );
        fil.rotation.x = ang;
        archGroup.add(fil);
      }
    }
    headBone.add(archGroup);

    // Hinged razor-thin contoured operculum plate wrapping tightly onto cheek contour!
    const hingeX = exactBodySurfaceX(-0.005, OPERC_Z_HINGE);
    const pivot = new THREE.Group();
    pivot.name = side === 1 ? 'Hilsa_GillFlapLPivot' : 'Hilsa_GillFlapRPivot';
    pivot.position.set(side * hingeX, 0, OPERC_Z_HINGE - SPINE_STOPS[0]);
    headBone.add(pivot);

    const flapGeo = trackGeo(createOperculumGeo(side, hingeX));
    const flap = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(flapGeo, opercMatPBR);
    flap.name = side === 1 ? 'Hilsa_GillFlapL' : 'Hilsa_GillFlapR';
    flap.castShadow = true;
    flap.receiveShadow = true;
    pivot.add(flap);
    addWireOverlay(flap, 22);

    gillPivots.push({ pivot, flap, side });
  }

  // --- REALISTIC GLOSSY EYES (Seated flush along tapered forward snout contour!) ---
  const eyeZ = 0.855;
  const eyeY = 0.036;
  const eyeSurfX = exactBodySurfaceX(eyeY, eyeZ);

  const orbitRimGeo = trackGeo(new THREE.TorusGeometry(0.052, 0.0062, 10, 24));
  orbitRimGeo.rotateY(Math.PI / 2);
  const irisDiscGeo = trackGeo(new THREE.CylinderGeometry(0.049, 0.049, 0.014, 24));
  irisDiscGeo.rotateZ(Math.PI / 2);
  const corneaGeo = trackGeo(new THREE.SphereGeometry(0.050, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56));
  corneaGeo.rotateZ(-Math.PI / 2);

  for (const side of [1, -1] as const) {
    const eyeGrp = new THREE.Group();
    eyeGrp.name = side === 1 ? 'Hilsa_EyeL' : 'Hilsa_EyeR';
    eyeGrp.position.set(side * (eyeSurfX * 0.90), eyeY, eyeZ - SPINE_STOPS[0]);
    eyeGrp.rotation.y = -side * 0.28; // tucked cleanly flush with sloped cheek
    headBone.add(eyeGrp);

    const rim = new THREE.Mesh(orbitRimGeo, orbitRimMat);
    rim.name = side === 1 ? 'Hilsa_EyeOrbitL' : 'Hilsa_EyeOrbitR';
    rim.position.x = side * 0.0015;
    eyeGrp.add(rim);

    const iris = new THREE.Mesh(irisDiscGeo, irisMat);
    iris.name = side === 1 ? 'Hilsa_EyeIrisL' : 'Hilsa_EyeIrisR';
    eyeGrp.add(iris);

    const cornea = new THREE.Mesh(corneaGeo, corneaMat);
    cornea.name = side === 1 ? 'Hilsa_EyeCorneaL' : 'Hilsa_EyeCorneaR';
    cornea.position.x = side * 0.005;
    cornea.rotation.y = side === -1 ? Math.PI : 0;
    cornea.scale.set(0.48, 1.0, 1.0);
    eyeGrp.add(cornea);
  }

  // Paired sculpted nostril pits ahead of eyes
  const nostrilGeo = trackGeo(new THREE.SphereGeometry(0.0085, 8, 8));
  const nSec = sampleBodyCrossSection(0.95);
  for (const side of [1, -1] as const) {
    const nMesh = new THREE.Mesh(nostrilGeo, orbitRimMat);
    nMesh.name = side === 1 ? 'Hilsa_NostrilL' : 'Hilsa_NostrilR';
    nMesh.position.set(side * (nSec.rx * 0.86), 0.044, 0.95 - SPINE_STOPS[0]);
    nMesh.scale.set(0.45, 0.72, 1.25);
    headBone.add(nMesh);
  }

  // --- ANATOMICALLY REALISTIC MOUTH, MAXILLA, LIPS & MANDIBLE (image_608f816c.png) ---
  const lipMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#CFAFA8', // subtle natural pale coral-silver lip tissue
      roughness: 0.28,
      metalness: 0.34,
      clearcoat: 0.65,
      clearcoatRoughness: 0.14,
    })
  );
  const oralTissueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9F5458', // soft realistic inner oral floor & tongue lining
      roughness: 0.56,
      metalness: 0.04,
    })
  );

  // Smooth tapered conical recessed dark oral throat (zero rectangular BoxGeometry!)
  const throatGeo = trackGeo(new THREE.ConeGeometry(0.056, 0.19, 14, 1, false));
  throatGeo.rotateX(Math.PI / 2);
  throatGeo.scale(1.0, 0.62, 1.0);
  const mouthCavity = new THREE.Mesh(throatGeo, mouthCavityMat);
  mouthCavity.name = 'Hilsa_MouthCavity';
  mouthCavity.position.set(0, -0.012, 0.945 - SPINE_STOPS[0]);
  mouthCavity.rotation.x = -0.34;
  headBone.add(mouthCavity);

  // Upper curved premaxillary lip rim with central notch
  const upperLipMesh = new THREE.Mesh(trackGeo(createUpperLipGeo()), lipMat);
  upperLipMesh.name = 'Hilsa_UpperLip';
  headBone.add(upperLipMesh);

  // Thin curved dark oblique mouth cleft line so closed/parted profile reads sharply
  const cleftPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const s = (i / 16) * 2 - 1;
    const a = Math.abs(s);
    cleftPts.push(
      new THREE.Vector3(
        s * 0.068,
        0.014 - Math.pow(a, 1.15) * 0.074,
        1.072 - Math.pow(a, 1.42) * 0.190 - SPINE_STOPS[0]
      )
    );
  }
  const cleftGeo = trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cleftPts), 22, 0.0044, 6, false));
  const cleftMesh = new THREE.Mesh(cleftGeo, mouthCavityMat);
  cleftMesh.name = 'Hilsa_MouthCleft';
  headBone.add(cleftMesh);

  // Distinct paired diagonal maxillary cheek plates (sleek pearlescent silver, zero blue tabs!)
  const maxillaMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#E5E9EC',
      roughness: 0.22,
      metalness: 0.78,
      clearcoat: 0.62,
      clearcoatRoughness: 0.14,
      side: THREE.DoubleSide,
    })
  );
  const maxillaMeshes: THREE.Mesh[] = [];
  for (const side of [1, -1] as const) {
    const maxMesh = new THREE.Mesh(trackGeo(createMaxillaPlateGeo(side)), maxillaMat);
    maxMesh.name = side === 1 ? 'Hilsa_MaxillaL' : 'Hilsa_MaxillaR';
    headBone.add(maxMesh);
    maxillaMeshes.push(maxMesh);
  }

  // Articulated smooth curved U-shaped lower mandible + lower lip + inner tongue pad
  const jawPivot = new THREE.Group();
  jawPivot.name = 'Hilsa_JawPivot';
  jawPivot.position.set(0, -0.056, 0.885 - SPINE_STOPS[0]);
  headBone.add(jawPivot);

  const jawMesh = new THREE.Mesh(trackGeo(createLowerJawGeo()), jawMat);
  jawMesh.name = 'Hilsa_LowerJaw';
  jawMesh.castShadow = true;
  jawPivot.add(jawMesh);

  const lowerLipMesh = new THREE.Mesh(trackGeo(createLowerLipGeo()), lipMat);
  lowerLipMesh.name = 'Hilsa_LowerLip';
  jawPivot.add(lowerLipMesh);

  const tongueGeo = trackGeo(new THREE.CapsuleGeometry(0.020, 0.088, 6, 10));
  tongueGeo.rotateX(Math.PI / 2);
  tongueGeo.scale(1.1, 0.42, 1.0);
  const tongueMesh = new THREE.Mesh(tongueGeo, oralTissueMat);
  tongueMesh.name = 'Hilsa_Tongue';
  tongueMesh.position.set(0, 0.024, 0.095);
  tongueMesh.rotation.x = -0.32;
  jawPivot.add(tongueMesh);

  // --- TRANSLUCENT RAY-TEXTURED ANATOMICAL FINS (Matched to image_342fb486 & image_608f816c!) ---
  // 1. Low, Swept-Back Triangular Dorsal Fin (exact image_342fb486.png silhouette!)
  const dorsalGeo = trackGeo(
    createSculptedFinGeo(
      [
        [-0.24, 0.232],  // rear root hugging curved back
        [-0.21, 0.296],  // delicate soft trailing ray serration
        [-0.185, 0.342],
        [-0.168, 0.376],
        [-0.150, 0.412],
        [-0.132, 0.440], // crisp swept-back rear-leaning apex!
        [-0.030, 0.398], // gentle sloping leading edge
        [0.085, 0.342],
        [0.205, 0.272],  // smooth front root embedded cleanly in dorsal ridge
        [0.0, 0.264],
      ],
      0.013,
      'yz',
      'y+'
    )
  );
  const dorsalFin = new THREE.Mesh(dorsalGeo, dorsalFinMat);
  dorsalFin.name = 'Hilsa_DorsalFin';
  // Seated directly in midBone coordinates (z=0 is world z=0.14)
  dorsalFin.position.set(0, 0, 0);
  dorsalFin.castShadow = true;
  midBone.add(dorsalFin);

  // 2. Deeply Forked V-Shaped Caudal (Tail) Fin with feathered inner V-notch serrations!
  const tailFinGeo = trackGeo(
    createSculptedFinGeo(
      [
        [-0.75, 0.062],
        [-0.90, 0.175],
        [-1.08, 0.285],
        [-1.26, 0.345],  // sweeping sharp dusky upper lobe tip
        [-1.22, 0.292],  // crisp delicate inner V-fork serration
        [-1.20, 0.252],
        [-1.15, 0.190],
        [-1.09, 0.118],
        [-1.03, 0.056],
        [-0.96, 0.0],    // deep sharp V-notch!
        [-1.03, -0.056],
        [-1.09, -0.118],
        [-1.15, -0.190],
        [-1.20, -0.252],
        [-1.22, -0.292],
        [-1.26, -0.345], // sweeping sharp dusky lower lobe tip
        [-1.08, -0.285],
        [-0.90, -0.175],
        [-0.75, -0.062],
      ],
      0.014,
      'yz',
      'x-',
      0,
      true
    )
  );
  const tailFin = new THREE.SkinnedMesh(tailFinGeo, tailFinMat);
  tailFin.name = 'Hilsa_TailFin';
  tailFin.castShadow = true;
  rigRoot.add(tailFin);
  tailFin.bind(spineSkeleton);

  // 3. Low, Sleek Anal Fin hugging the curved rear ventral keel (image_608f816c.png!)
  const analGeo = trackGeo(
    createSculptedFinGeo(
      [
        [-0.62, -0.088], // rear root tucked into peduncle curve
        [-0.54, -0.132],
        [-0.46, -0.174],
        [-0.38, -0.214],
        [-0.30, -0.252],
        [-0.22, -0.278], // gentle front corner (no dangling shark hook!)
        [-0.17, -0.238], // front root embedded cleanly in belly keel
        [-0.34, -0.184],
        [-0.50, -0.126],
      ],
      0.011,
      'yz',
      'y-',
      0,
      true
    )
  );
  const analFin = new THREE.SkinnedMesh(analGeo, pairedFinMat);
  analFin.name = 'Hilsa_AnalFin';
  analFin.position.set(0, 0, 0);
  rigRoot.add(analFin);
  analFin.bind(spineSkeleton);

  // 4. Sleek Lancet Pectoral Fins tucked low sweeping smoothly backward (image_608f816c.png!)
  const pecLGeo = trackGeo(
    createSculptedFinGeo(
      [
        [0.0, 0.032],
        [0.09, -0.06],
        [0.19, -0.21],
        [0.15, -0.34], // crisp slender pointed tip sweeping backward
        [0.06, -0.22],
        [-0.005, -0.03],
      ],
      0.009,
      'xz',
      'x+'
    )
  );
  const pecRGeo = trackGeo(
    createSculptedFinGeo(
      [
        [0.0, 0.032],
        [-0.09, -0.06],
        [-0.19, -0.21],
        [-0.15, -0.34],
        [-0.06, -0.22],
        [0.005, -0.03],
      ],
      0.009,
      'xz',
      'x-'
    )
  );
  const pecPivotL = new THREE.Group();
  pecPivotL.name = 'Hilsa_PectoralLPivot';
  pecPivotL.position.set(0.118, -0.156, 0.45 - SPINE_STOPS[1]);
  chestBone.add(pecPivotL);
  const pecL = new THREE.Mesh(pecLGeo, pairedFinMat);
  pecL.name = 'Hilsa_PectoralL';
  pecL.rotation.set(0.14, -0.18, -0.78); // tucked naturally back along lower flank!
  pecPivotL.add(pecL);

  const pecPivotR = new THREE.Group();
  pecPivotR.name = 'Hilsa_PectoralRPivot';
  pecPivotR.position.set(-0.118, -0.156, 0.45 - SPINE_STOPS[1]);
  chestBone.add(pecPivotR);
  const pecR = new THREE.Mesh(pecRGeo, pairedFinMat);
  pecR.name = 'Hilsa_PectoralR';
  pecR.rotation.set(0.14, 0.18, 0.78);
  pecPivotR.add(pecR);

  // 5. Compact Slender Ventral Pelvic Fins tucked closely along lower belly curve
  const pelGeo = trackGeo(
    createSculptedFinGeo(
      [
        [0.0, 0.014],
        [-0.04, -0.056],
        [-0.13, -0.098],
        [-0.10, -0.032],
        [0.0, -0.008],
      ],
      0.008,
      'yz',
      'y-'
    )
  );
  const pelPivotL = new THREE.Group();
  pelPivotL.position.set(0.036, -0.288, 0.09 - SPINE_STOPS[2]);
  midBone.add(pelPivotL);
  const pelL = new THREE.Mesh(pelGeo, pairedFinMat);
  pelL.name = 'Hilsa_PelvicL';
  pelL.rotation.set(-0.18, 0.08, 0.42);
  pelPivotL.add(pelL);

  const pelPivotR = new THREE.Group();
  pelPivotR.position.set(-0.036, -0.288, 0.09 - SPINE_STOPS[2]);
  midBone.add(pelPivotR);
  const pelR = new THREE.Mesh(pelGeo, pairedFinMat);
  pelR.name = 'Hilsa_PelvicR';
  pelR.rotation.set(-0.18, -0.08, -0.42);
  pelPivotR.add(pelR);

  // --- OSMOREGULATION ION FLOW STREAM (InstancedMesh, visible in Cross-Section mode!) ---
  const ionCount = 72;
  const ionGeo = trackGeo(new THREE.SphereGeometry(0.015, 8, 8));
  const ionMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FBBF24', // dynamically transitions amber (excrete ocean salt) <-> cyan-emerald (retain freshwater salt)
      transparent: true,
      opacity: 0.90,
      depthWrite: false,
    })
  );
  const ionParticles = new THREE.InstancedMesh(ionGeo, ionMat, ionCount);
  ionParticles.name = 'Hilsa_OsmoregIons';
  ionParticles.visible = initialConfig.crossSection;
  rigRoot.add(ionParticles);

  const iRng = seededRandom(4421);
  const ionSeeds = Array.from({ length: ionCount }, (_, idx) => ({
    organ: idx < 42 ? 'gill' : 'kidney',
    offset: iRng(),
    spreadY: (iRng() - 0.5) * 0.15,
    spreadZ: (iRng() - 0.5) * (idx < 42 ? 0.18 : 0.42),
    speed: 0.48 + iRng() * 0.36,
    scale: 0.65 + iRng() * 0.72,
  }));

  // --- SUSPENDED UNDERWATER RIVER CURRENT MOTES (Visualizes constant forward momentum!) ---
  const particleCount = 68;
  const pGeo = trackGeo(new THREE.SphereGeometry(0.013, 6, 6));
  const pMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: initPal.particle,
      transparent: true,
      opacity: 0.55,
    })
  );
  const particles = new THREE.InstancedMesh(pGeo, pMat, particleCount);
  particles.name = 'Hilsa_CurrentParticles';
  particles.visible = initialConfig.showParticles;
  root.add(particles);

  const pRng = seededRandom(8291);
  const pSeeds = Array.from({ length: particleCount }, () => ({
    x: (pRng() - 0.5) * 4.8,
    y: -0.25 + pRng() * 2.1,
    zOffset: pRng() * 6.0,
    speed: 0.85 + pRng() * 1.15,
    scale: 0.45 + pRng() * 1.05,
    phase: pRng() * Math.PI * 2,
  }));

  // --- SUBTLE UNDERWATER CAUSTIC LIGHT-RAY SHEET (Sunlit river/estuary shimmer!) ---
  const causticUniforms = { uTime: { value: 0 } };
  const causticGeo = trackGeo(new THREE.PlaneGeometry(7.2, 6.4));
  causticGeo.rotateX(-Math.PI / 2);
  const causticMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: causticUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 7.0;
          float w1 = sin(p.x * 1.9 + uTime * 1.3 + sin(p.y * 1.4 - uTime * 0.9));
          float w2 = cos(p.y * 2.3 - uTime * 1.1 + sin(p.x * 1.7 + uTime * 0.8));
          float c = smoothstep(0.55, 1.0, (w1 + w2) * 0.5 + 0.32);
          float fade = smoothstep(0.52, 0.08, length(vUv - 0.5));
          gl_FragColor = vec4(0.45, 0.88, 1.0, c * fade * 0.22);
        }
      `,
    })
  );
  const causticPlane = new THREE.Mesh(causticGeo, causticMat);
  causticPlane.name = 'Hilsa_UnderwaterCaustics';
  causticPlane.position.set(0, 2.35, 0);
  causticPlane.visible = initialConfig.showUnderwater;
  root.add(causticPlane);

  // --- SCHOOLING CROWD: 10 EXACT FULL-DETAIL HILSA CLONES (shared geometries & materials!) ---
  interface SchoolFishClone {
    group: THREE.Group;
    bones: THREE.Bone[];
    jawPivot: THREE.Group;
    gills: Array<{ pivot: THREE.Group; side: 1 | -1 }>;
    pecL: THREE.Group;
    pecR: THREE.Group;
    bodyR: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>;
    bodyL: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>;
    flaps: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[];
    x: number;
    y: number;
    z: number;
    scX: number;
    scY: number;
    scZ: number;
    phase: number;
  }

  const schoolOffsets = [
    { x: -1.45, y: 0.92, z: -1.35, scX: 0.90, scY: 0.90, scZ: 0.92, phase: 0.6 },
    { x: 1.55,  y: 0.72, z: -1.65, scX: 0.86, scY: 0.86, scZ: 0.86, phase: 1.8 },
    { x: -0.95, y: 0.24, z: -2.25, scX: 0.56, scY: 0.54, scZ: 0.60, phase: 2.9 }, // Jatka juvenile
    { x: 0.88,  y: 1.18, z: -2.45, scX: 1.16, scY: 1.22, scZ: 1.16, phase: 3.7 }, // Large Padma adult
    { x: -2.18, y: 0.52, z: -2.85, scX: 1.20, scY: 1.24, scZ: 1.18, phase: 4.5 }, // Large Padma adult
    { x: 2.15,  y: 0.34, z: -2.95, scX: 0.64, scY: 0.62, scZ: 0.66, phase: 5.2 }, // Jatka juvenile
    { x: -1.35, y: 1.28, z: -3.45, scX: 0.96, scY: 0.96, scZ: 0.96, phase: 0.9 },
    { x: 1.25,  y: 0.95, z: -3.68, scX: 0.88, scY: 0.88, scZ: 0.88, phase: 2.1 },
    { x: 0.05,  y: 0.16, z: -3.25, scX: 0.58, scY: 0.56, scZ: 0.62, phase: 4.0 }, // Jatka juvenile
    { x: -0.15, y: 1.40, z: -4.18, scX: 1.08, scY: 1.12, scZ: 1.08, phase: 1.4 },
  ];

  const schoolGroup = new THREE.Group();
  schoolGroup.name = 'Hilsa_SchoolCrowd';
  schoolGroup.visible = initialConfig.showSchool;
  root.add(schoolGroup);

  const buildSchoolClone = (o: typeof schoolOffsets[number], idx: number): SchoolFishClone => {
    const grp = new THREE.Group();
    grp.name = `Hilsa_SchoolFish_${idx + 1}`;
    grp.scale.set(o.scX, o.scY, o.scZ);
    grp.position.set(o.x, o.y, o.z);
    schoolGroup.add(grp);

    const bones: THREE.Bone[] = [];
    let pObj: THREE.Object3D = grp;
    for (let i = 0; i < SPINE_STOPS.length; i++) {
      const b = new THREE.Bone();
      b.position.set(0, 0, i === 0 ? SPINE_STOPS[0] : SPINE_STOPS[i] - SPINE_STOPS[i - 1]);
      pObj.add(b);
      bones.push(b);
      pObj = b;
    }
    const skel = new THREE.Skeleton(bones);
    const [hB, cB, mB] = bones;

    // Exact same high-poly scaled split body meshes!
    const bR = new THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>(rightGeo, bodyMatPBR);
    const bL = new THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>(leftGeo, bodyMatPBR);
    grp.add(bR, bL);
    grp.updateMatrixWorld(true);
    bR.bind(skel);
    bL.bind(skel);

    // Exact same serrated ventral scutes
    const scGrp = scuteGroup.clone();
    mB.add(scGrp);

    // Exact same contoured opercula + gill arches
    const gills: Array<{ pivot: THREE.Group; side: 1 | -1 }> = [];
    const flaps: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
    for (const gp of gillPivots) {
      const pv = new THREE.Group();
      pv.position.copy(gp.pivot.position);
      hB.add(pv);
      const fl = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(gp.flap.geometry, opercMatPBR);
      pv.add(fl);
      gills.push({ pivot: pv, side: gp.side });
      flaps.push(fl);
    }

    // Exact same glossy wet cornea eyes + nostrils
    for (const side of [1, -1] as const) {
      const eyeG = new THREE.Group();
      eyeG.position.set(side * (eyeSurfX * 0.90), eyeY, eyeZ - SPINE_STOPS[0]);
      eyeG.rotation.y = -side * 0.28;
      hB.add(eyeG);
      const rM = new THREE.Mesh(orbitRimGeo, orbitRimMat);
      rM.position.x = side * 0.0015;
      eyeG.add(rM);
      eyeG.add(new THREE.Mesh(irisDiscGeo, irisMat));
      const cM = new THREE.Mesh(corneaGeo, corneaMat);
      cM.position.x = side * 0.005;
      cM.rotation.y = side === -1 ? Math.PI : 0;
      cM.scale.set(0.48, 1.0, 1.0);
      eyeG.add(cM);

      const nM = new THREE.Mesh(nostrilGeo, orbitRimMat);
      nM.position.set(side * (nSec.rx * 0.86), 0.044, 0.95 - SPINE_STOPS[0]);
      nM.scale.set(0.45, 0.72, 1.25);
      hB.add(nM);
    }

    // Exact same mouth, maxillae, lips, cleft & lower jaw
    hB.add(mouthCavity.clone());
    hB.add(upperLipMesh.clone());
    hB.add(cleftMesh.clone());
    for (const mm of maxillaMeshes) hB.add(mm.clone());

    const jP = new THREE.Group();
    jP.position.copy(jawPivot.position);
    hB.add(jP);
    jP.add(jawMesh.clone());
    jP.add(lowerLipMesh.clone());
    jP.add(tongueMesh.clone());

    // Exact same translucent ray-textured dorsal, skinned tail, skinned anal, pectoral & pelvic fins!
    mB.add(dorsalFin.clone());

    const tFin = new THREE.SkinnedMesh(tailFinGeo, tailFinMat);
    grp.add(tFin);
    tFin.bind(skel);

    const aFin = new THREE.SkinnedMesh(analGeo, pairedFinMat);
    grp.add(aFin);
    aFin.bind(skel);

    const pLP = new THREE.Group();
    pLP.position.copy(pecPivotL.position);
    cB.add(pLP);
    pLP.add(pecL.clone());

    const pRP = new THREE.Group();
    pRP.position.copy(pecPivotR.position);
    cB.add(pRP);
    pRP.add(pecR.clone());

    const pvLP = new THREE.Group();
    pvLP.position.copy(pelPivotL.position);
    mB.add(pvLP);
    pvLP.add(pelL.clone());

    const pvRP = new THREE.Group();
    pvRP.position.copy(pelPivotR.position);
    mB.add(pvRP);
    pvRP.add(pelR.clone());

    return {
      group: grp,
      bones,
      jawPivot: jP,
      gills,
      pecL: pLP,
      pecR: pRP,
      bodyR: bR,
      bodyL: bL,
      flaps,
      ...o,
    };
  };

  const schoolClones = schoolOffsets.map(buildSchoolClone);
  // Keep unused lightweight geometry tracked safely until disposal
  void schoolGeo;

  // Soft floor/water-bed ambient shadow disc (hidden underwater)
  const shadowGeo = trackGeo(new THREE.CircleGeometry(0.92, 24));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#0F172A',
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    })
  );
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.name = 'Hilsa_ContactShadow';
  shadowDisc.scale.set(0.32, 1, 1.38);
  shadowDisc.position.set(0, 0.002, -0.06);
  shadowDisc.visible = !initialConfig.showUnderwater;
  root.add(shadowDisc);

  const dummy = new THREE.Object3D();
  const cSaltAmber = new THREE.Color('#F59E0B');
  const cFreshCyan = new THREE.Color('#22D3EE');
  const cBlend = new THREE.Color();

  let currentConfig: HilsaConfig = { ...initialConfig };
  let exportPBR = false;

  const syncMaterials = () => {
    const useFlatToon = !exportPBR && currentConfig.shadingMode === 'flat-vector';
    const cutaway = !exportPBR && currentConfig.crossSection;

    bodyRight.material = useFlatToon ? bodyMatToon : bodyMatPBR;
    bodyLeft.material = cutaway ? bodyMatCutaway : useFlatToon ? bodyMatToon : bodyMatPBR;

    for (const gp of gillPivots) {
      if (gp.side === 1 && cutaway) {
        gp.flap.material = opercMatCutaway;
      } else {
        gp.flap.material = useFlatToon ? opercMatToon : opercMatPBR;
      }
    }

    internalGroup.visible = cutaway;
    ionParticles.visible = cutaway;
    causticPlane.visible = !exportPBR && currentConfig.showUnderwater;
    shadowDisc.visible = !exportPBR && !currentConfig.showUnderwater;
    schoolGroup.visible = !exportPBR && currentConfig.showSchool;
    for (const sc of schoolClones) {
      sc.bodyR.material = useFlatToon ? bodyMatToon : bodyMatPBR;
      sc.bodyL.material = useFlatToon ? bodyMatToon : bodyMatPBR;
      for (const fl of sc.flaps) {
        fl.material = useFlatToon ? opercMatToon : opercMatPBR;
      }
    }

    for (const line of edgeOverlays) {
      line.visible = !exportPBR && currentConfig.showEdges;
    }

    const sc = SIZE_SCALES[currentConfig.size];
    heroGroup.scale.set(sc.x, sc.y, sc.z);
  };

  const applyConfig = (config: HilsaConfig) => {
    const variantChanged = config.variant !== currentConfig.variant;
    currentConfig = { ...config };

    if (variantChanged) {
      const pal = HILSA_PALETTES[config.variant];
      scaleTex = createHilsaScaleTextures(pal);
      opercTex = createOperculumTexture(pal);
      tailTex = createFinRayTextures(pal, 28, 'caudal');
      dorsalTex = createFinRayTextures(pal, 18, 'dorsal');
      pairedFinTex = createFinRayTextures(pal, 15, 'paired');
      irisTex = createIrisTexture(pal);
      trackCurrentVariantTextures();

      bodyMatPBR.map = scaleTex.map;
      bodyMatPBR.bumpMap = scaleTex.bumpMap;
      bodyMatPBR.roughnessMap = scaleTex.roughnessMap;
      bodyMatPBR.metalnessMap = scaleTex.metalnessMap;
      bodyMatPBR.needsUpdate = true;

      bodyMatCutaway.map = scaleTex.map;
      bodyMatCutaway.needsUpdate = true;

      bodyMatToon.map = scaleTex.map;
      bodyMatToon.needsUpdate = true;

      opercMatPBR.map = opercTex;
      opercMatPBR.needsUpdate = true;
      opercMatCutaway.map = opercTex;
      opercMatCutaway.needsUpdate = true;
      opercMatToon.map = opercTex;
      opercMatToon.needsUpdate = true;

      tailFinMat.map = tailTex.map;
      tailFinMat.bumpMap = tailTex.bumpMap;
      tailFinMat.needsUpdate = true;
      dorsalFinMat.map = dorsalTex.map;
      dorsalFinMat.bumpMap = dorsalTex.bumpMap;
      dorsalFinMat.needsUpdate = true;
      pairedFinMat.map = pairedFinTex.map;
      pairedFinMat.bumpMap = pairedFinTex.bumpMap;
      pairedFinMat.needsUpdate = true;

      irisMat.map = irisTex;
      irisMat.needsUpdate = true;

      gillInnerMat.color.set(pal.gillInner);
      edgeMat.color.set(pal.edgeLine);
      pMat.color.set(pal.particle);
    }

    particles.visible = config.showParticles;
    syncMaterials();
  };

  const update = (elapsedSec: number, _dt: number) => {
    const speed = currentConfig.speed || 1.0;
    const t = elapsedSec * speed;
    const anim: HilsaAnimationId = currentConfig.animation;
    const manualFlare = THREE.MathUtils.clamp(currentConfig.gillFlare || 0, 0, 1);

    // Reset transforms deterministically from elapsedSec
    rigRoot.position.set(0, 0.58, 0);
    rigRoot.rotation.set(0, 0, 0);
    for (const b of spineBones) b.rotation.set(0, 0, 0);
    jawPivot.rotation.set(0, 0, 0);
    pecPivotL.rotation.set(0, 0, 0);
    pecPivotR.rotation.set(0, 0, 0);
    pelPivotL.rotation.set(0, 0, 0);
    pelPivotR.rotation.set(0, 0, 0);

    // Biologically accurate: NO swim bladder -> fish NEVER hovers motionless!
    // Every mode maintains continuous carangiform propulsion + subtle lift-sink recovery!
    let waveFreq = 7.6;
    let waveAmp = 0.145;
    let respFreq = 3.6;
    let respAmp = 0.18;
    let pecLift = 0.0;
    let currentSpeed = 1.45;

    // Subtle negative-buoyancy recovery cycle (gentle sink + upward pitch lift pulse)
    const buoyancyWave = Math.sin(t * 1.45);
    const liftPitch = -Math.cos(t * 1.45) * 0.036;

    if (anim === 'swim') {
      // Fast, powerful continuous carangiform cruise
      rigRoot.position.y = 0.58 + buoyancyWave * 0.048;
      rigRoot.position.x = Math.sin(t * 3.8) * 0.020;
      rigRoot.rotation.x = liftPitch;
      rigRoot.rotation.y = Math.sin(t * 3.8 + 0.5) * 0.032;
      waveFreq = 8.4;
      waveAmp = 0.155;
      respFreq = 4.0;
      respAmp = 0.20;
      pecLift = Math.sin(t * 5.2) * 0.16;
      currentSpeed = 1.75;
    } else if (anim === 'migrate') {
      // High-speed upstream spawning sprint!
      rigRoot.position.y = 0.58 + Math.sin(t * 2.4) * 0.038;
      rigRoot.position.x = Math.sin(t * 6.0) * 0.034;
      rigRoot.rotation.x = -0.045 + Math.cos(t * 2.4) * 0.025;
      waveFreq = 12.2;
      waveAmp = 0.205;
      respFreq = 6.2;
      respAmp = 0.26;
      pecLift = Math.sin(t * 8.4) * 0.12;
      currentSpeed = 3.15;
    } else if (anim === 'breathe') {
      // Rhythmic dual-pump respiration showcase while still maintaining forward momentum
      rigRoot.position.y = 0.58 + buoyancyWave * 0.042;
      rigRoot.rotation.x = liftPitch;
      waveFreq = 5.4;
      waveAmp = 0.115;
      respFreq = 2.8;
      respAmp = 0.36;
      pecLift = Math.sin(t * 3.2) * 0.18;
      currentSpeed = 1.05;
    } else if (anim === 'osmotic-shock') {
      // Estuary salinity transition: shuddering fins + deep gill flares!
      const burst = 0.5 + 0.5 * Math.sin(t * 3.6);
      rigRoot.position.y = 0.58 + Math.sin(t * 4.4) * 0.052 + Math.sin(t * 20) * 0.014;
      rigRoot.rotation.z = Math.sin(t * 7.8) * 0.08;
      rigRoot.rotation.x = liftPitch * 1.4;
      waveFreq = 11.4;
      waveAmp = 0.175 * (0.75 + 0.25 * burst);
      respFreq = 5.8;
      respAmp = 0.42;
      pecLift = Math.sin(t * 10.5) * 0.28;
      currentSpeed = 2.15;
    } else if (anim === 'dart') {
      // Rapid predatory-evasion acceleration burst with hydrodynamic banking
      const phase = t * 3.4;
      rigRoot.position.x = Math.sin(phase) * 0.30;
      rigRoot.position.y = 0.58 + Math.sin(phase * 1.6) * 0.075;
      rigRoot.rotation.y = Math.cos(phase) * 0.28;
      rigRoot.rotation.z = -Math.cos(phase) * 0.16;
      rigRoot.rotation.x = -Math.sin(phase * 1.6) * 0.05;
      waveFreq = 13.5;
      waveAmp = 0.22;
      respFreq = 6.0;
      respAmp = 0.24;
      pecLift = Math.sin(t * 9.5) * 0.22;
      currentSpeed = 3.45;
    } else if (anim === 'inspect') {
      // Graceful slow swimming bank exposing iridescent blue-green dorsal & silver flank
      rigRoot.position.y = 0.58 + buoyancyWave * 0.044;
      rigRoot.rotation.y = Math.sin(t * 0.72) * 0.38;
      rigRoot.rotation.z = Math.sin(t * 0.52) * 0.14;
      rigRoot.rotation.x = liftPitch;
      waveFreq = 6.2;
      waveAmp = 0.125;
      respFreq = 3.4;
      respAmp = 0.22;
      pecLift = Math.sin(t * 4.0) * 0.14;
      currentSpeed = 1.25;
    } else {
      // Slow Buoyancy cruise (NEVER motionless — continuous carangiform glide!)
      rigRoot.position.y = 0.58 + buoyancyWave * 0.052;
      rigRoot.rotation.x = liftPitch * 1.15;
      waveFreq = 4.6;
      waveAmp = 0.105;
      respFreq = 2.6;
      respAmp = 0.16;
      pecLift = Math.sin(t * 2.8) * 0.16;
      currentSpeed = 0.85;
    }

    // Authentic CARANGIFORM envelope across 8 spine bones:
    // Anterior ~40% (head/chest) stays rigid & hydrodynamic; posterior 60% & forked tail whip powerfully!
    const carangiformGain = [0.03, 0.07, 0.16, 0.34, 0.62, 0.96, 1.38, 1.82];
    const phaseOffsets = [0.0, 0.42, 0.88, 1.42, 2.02, 2.68, 3.38, 4.10];
    for (let i = 0; i < spineBones.length; i++) {
      spineBones[i].rotation.y =
        Math.sin(t * waveFreq - phaseOffsets[i]) * waveAmp * carangiformGain[i];
    }

    // Phase-locked dual-pump ram/buccal-opercular respiration!
    // Mouth opens first (inhale) -> slightly closes -> opercula flare outward expelling water!
    const breathPhase = t * respFreq;
    const jawCycle = 0.5 - 0.5 * Math.cos(breathPhase);
    const gillCycle = 0.5 - 0.5 * Math.cos(breathPhase - 0.58);
    const cutawayOpenBoost = currentConfig.crossSection ? 0.14 : 0.0;

    const jawOpen = Math.max(manualFlare * 0.20, 0.015 + jawCycle * respAmp * 0.56);
    const gillAngle = Math.max(manualFlare * 0.44, 0.04 + gillCycle * respAmp + cutawayOpenBoost);

    jawPivot.rotation.x = jawOpen;
    for (const gp of gillPivots) {
      // Negative rotation for +X side swings the posterior operculum margin OUTWARD!
      gp.pivot.rotation.y = -gp.side * gillAngle;
    }

    // Subtle pectoral fin lift/roll stabilization counteracting body undulation
    pecPivotL.rotation.y = pecLift;
    pecPivotL.rotation.z = -0.06 + Math.max(0, -liftPitch * 2.2);
    pecPivotR.rotation.y = -pecLift;
    pecPivotR.rotation.z = 0.06 - Math.max(0, -liftPitch * 2.2);
    pelPivotL.rotation.z = Math.abs(pecLift) * 0.22;
    pelPivotR.rotation.z = -Math.abs(pecLift) * 0.22;

    // Osmoregulation ion flow (Ocean salt excretion vs Freshwater salt retention!)
    const wm: HilsaWaterModeId = currentConfig.waterMode;
    let freshMix = 0; // 0 = Ocean (excrete amber Na+/Cl-), 1 = Freshwater (retain cyan-emerald ions)
    if (wm === 'ocean') freshMix = 0;
    else if (wm === 'freshwater') freshMix = 1;
    else freshMix = smoothstep01(0.5 - 0.5 * Math.cos(elapsedSec * 0.62));

    cBlend.copy(cSaltAmber).lerp(cFreshCyan, freshMix);
    kidneyMat.emissive.copy(cBlend);
    kidneyMat.emissiveIntensity = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 4.0));
    ionMat.color.copy(cBlend);

    if (ionParticles.visible) {
      const dirSign = freshMix < 0.5 ? 1 : -1; // +1 EXCRETE OUT, -1 ABSORB/RETAIN IN
      for (let i = 0; i < ionCount; i++) {
        const s = ionSeeds[i];
        const cyc = (s.offset + t * s.speed) % 1;
        const travel = dirSign > 0 ? cyc : 1 - cyc;
        if (s.organ === 'gill') {
          const x = 0.095 + travel * 0.32;
          const y = -0.02 + s.spreadY + Math.sin(t * 3 + i) * 0.02;
          const z = 0.58 + s.spreadZ - travel * 0.14;
          dummy.position.set(x, y, z);
        } else {
          // Kidney ion transport
          const x = 0.045 + travel * 0.24;
          const y = 0.08 + s.spreadY * 0.55;
          const z = 0.16 + s.spreadZ;
          dummy.position.set(x, y, z);
        }
        dummy.rotation.set(0, 0, 0);
        const pop = Math.sin(cyc * Math.PI);
        dummy.scale.setScalar(s.scale * (0.35 + pop * 0.85));
        dummy.updateMatrix();
        ionParticles.setMatrixAt(i, dummy.matrix);
      }
      ionParticles.instanceMatrix.needsUpdate = true;
    }

    // Underwater caustics animation
    causticUniforms.uTime.value = t;

    // Constant streaming current particles (proves non-stop forward momentum!)
    if (particles.visible) {
      for (let i = 0; i < particleCount; i++) {
        const ps = pSeeds[i];
        const z = 2.8 - ((ps.zOffset + t * ps.speed * currentSpeed) % 6.0);
        const x = ps.x + Math.sin(t * 1.4 + ps.phase) * 0.08;
        const y = ps.y + Math.cos(t * 1.2 + ps.phase) * 0.06;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(ps.scale);
        dummy.updateMatrix();
        particles.setMatrixAt(i, dummy.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;
    }

    // Schooling crowd: 10 exact full-detail Hilsa clones swimming in staggered carangiform phase!
    if (schoolGroup.visible) {
      for (let idx = 0; idx < schoolClones.length; idx++) {
        const sc = schoolClones[idx];
        const pt = t + sc.phase * 0.45;
        const bWave = Math.sin(pt * 1.45 + sc.phase);
        const lPitch = -Math.cos(pt * 1.45 + sc.phase) * 0.036;

        sc.group.position.set(
          sc.x + Math.sin(pt * 0.85 + sc.phase) * 0.14,
          sc.y + bWave * 0.068,
          sc.z + Math.cos(pt * 0.65 + sc.phase) * 0.16
        );
        sc.group.rotation.set(
          lPitch,
          Math.sin(pt * 0.85 + sc.phase) * 0.05,
          Math.sin(pt * 0.62 + sc.phase) * 0.03
        );
        for (let i = 0; i < sc.bones.length; i++) {
          sc.bones[i].rotation.y =
            Math.sin(pt * waveFreq - phaseOffsets[i]) * waveAmp * 0.94 * carangiformGain[i];
        }
        const sJaw = 0.015 + (0.5 - 0.5 * Math.cos(pt * respFreq)) * respAmp * 0.50;
        const sGill = 0.03 + (0.5 - 0.5 * Math.cos(pt * respFreq - 0.58)) * respAmp * 0.85;
        sc.jawPivot.rotation.x = sJaw;
        for (const gp of sc.gills) gp.pivot.rotation.y = -gp.side * sGill;
        const sPec = Math.sin(pt * 4.6 + sc.phase) * 0.12;
        sc.pecL.rotation.y = sPec;
        sc.pecR.rotation.y = -sPec;
      }
    }

    // Non-underwater contact shadow disc
    if (shadowDisc.visible) {
      const sc = SIZE_SCALES[currentConfig.size];
      shadowDisc.position.x = rigRoot.position.x * sc.x;
      const sScale = 1 - Math.max(0, rigRoot.position.y - 0.58) * 0.45;
      shadowDisc.scale.set(0.32 * sc.x * sScale, 1, 1.38 * sc.z * sScale);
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
  syncMaterials();

  return { root, applyConfig, update, setExportPBRMode, dispose };
}
