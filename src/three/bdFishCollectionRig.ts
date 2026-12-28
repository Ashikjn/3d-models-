import * as THREE from 'three';
import type {
  BdFishAnimationId,
  BdFishCollectionConfig,
  BdFishShadingMode,
  BdFishSpeciesId,
} from '../types/studio';

// ============================================================================
// Reusable math scratch (zero per-frame allocations)
// ============================================================================
const _tmpColor = new THREE.Color();

// ============================================================================
// Deterministic seeded PRNG for consistent flat-vector patterns
// ============================================================================
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// ============================================================================
// Species anatomical & visual profiles (all oriented +Z, origin at body mass)
// ============================================================================
interface CrossSection {
  yTop: number;
  yBot: number;
  xMax: number;
  pinchTop: number; // >1 sharpens dorsal ridge, <1 flattens top (e.g. Taki/Tengra)
  pinchBot: number; // >1 sharpens belly keel, <1 flattens belly
  shoulderBias: number; // shifts max width vertically (-0.25..+0.25)
}

interface SpeciesProfile {
  id: BdFishSpeciesId;
  name: string;
  bodyLength: number; // local unscaled canonical length (centered at z=0: -L/2..+L/2)
  relativeScale: number; // world biological scale (Rui=1.0, Katla=1.05, Chital=1.22, Puti=0.21, Tengra=0.40, Taki=0.48)
  sample: (t: number) => CrossSection; // t=0 tail peduncle (-L/2), t=1 snout (+L/2)
  eye: {
    t: number;
    yFrac: number; // 0 = belly, 1 = dorsal at station t
    radius: number;
    irisColor: string;
    rimColor: string;
  };
  mouth: {
    yFrac: number;
    widthFrac: number;
    lengthFrac: number;
    upturn: number; // radians tilt upward (+) or downward (-)
    lipColor: string;
    cavityColor: string;
  };
  gill: {
    tFront: number;
    tBack: number;
    yBotFrac: number;
    yTopFrac: number;
    color: string;
    seamColor: string;
  };
  colors: {
    dorsal: string;
    upperMid: string;
    flank: string;
    belly: string;
    finBase: string;
    finEdge: string;
    finOpacity: number;
    spotColor?: string;
    spineColor?: string;
    barbelColor?: string;
  };
  fins: {
    hasPelvic: boolean;
    hasAdipose: boolean;
    hasBarbels: boolean;
    hasRibbonAnal: boolean;
    hasSpines: boolean;
    dorsal: { tStart: number; tEnd: number; height: number; sweepBack: number; rounded: boolean; tinyFeather?: boolean };
    anal: { tStart: number; tEnd: number; drop: number; sweepBack: number; rounded: boolean };
    caudal: { length: number; spread: number; forkDepth: number; rounded: boolean; knifeTip?: boolean };
    pectoral: { t: number; yFrac: number; length: number; width: number; sweepBack: number; rounded: boolean };
    pelvic: { t: number; yFrac: number; length: number; width: number };
  };
  spineBones: number;
  lineupOffset: [number, number, number];
  schoolOffset: [number, number, number];
}

// Helper for smooth piecewise interpolation along body stations
function evalProfile(t: number, pts: Array<[number, number, number, number]>): [number, number, number] {
  // pts: [t, yTop, yBot, xMax]
  const tc = clamp(t, 0, 1);
  if (tc <= pts[0][0]) return [pts[0][1], pts[0][2], pts[0][3]];
  if (tc >= pts[pts.length - 1][0]) {
    const l = pts[pts.length - 1];
    return [l[1], l[2], l[3]];
  }
  let idx = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    if (tc >= pts[i][0] && tc <= pts[i + 1][0]) {
      idx = i;
      break;
    }
  }
  const p0 = pts[Math.max(0, idx - 1)];
  const p1 = pts[idx];
  const p2 = pts[idx + 1];
  const p3 = pts[Math.min(pts.length - 1, idx + 2)];
  const segLen = Math.max(1e-5, p2[0] - p1[0]);
  const u = (tc - p1[0]) / segLen;
  const u2 = u * u;
  const u3 = u2 * u;

  const cr = (v0: number, v1: number, v2: number, v3: number) =>
    0.5 *
    (2 * v1 +
      (-v0 + v2) * u +
      (2 * v0 - 5 * v1 + 4 * v2 - v3) * u2 +
      (-v0 + 3 * v1 - 3 * v2 + v3) * u3);

  return [
    Math.max(0.004, cr(p0[1], p1[1], p2[1], p3[1])),
    Math.min(-0.004, cr(p0[2], p1[2], p2[2], p3[2])),
    Math.max(0.004, cr(p0[3], p1[3], p2[3], p3[3])),
  ];
}

// ----------------------------------------------------------------------------
// 1. RUI (Labeo rohita) — Streamlined elongated cylindrical carp, reddish fins
// ----------------------------------------------------------------------------
const RUI_PTS: Array<[number, number, number, number]> = [
  [0.0, 0.088, -0.088, 0.036],
  [0.12, 0.138, -0.128, 0.068],
  [0.28, 0.215, -0.195, 0.118],
  [0.46, 0.275, -0.242, 0.156],
  [0.62, 0.272, -0.245, 0.162],
  [0.78, 0.215, -0.195, 0.138],
  [0.91, 0.128, -0.112, 0.086],
  [0.98, 0.052, -0.052, 0.042],
  [1.0, 0.014, -0.018, 0.016],
];

// ----------------------------------------------------------------------------
// 2. KATLA (Catla catla) — Deep broad-bodied carp, large head, upturned mouth
// ----------------------------------------------------------------------------
const KATLA_PTS: Array<[number, number, number, number]> = [
  [0.0, 0.098, -0.098, 0.042],
  [0.12, 0.165, -0.155, 0.078],
  [0.28, 0.278, -0.258, 0.136],
  [0.46, 0.355, -0.325, 0.184],
  [0.64, 0.365, -0.330, 0.198],
  [0.80, 0.305, -0.268, 0.186],
  [0.92, 0.198, -0.168, 0.128],
  [0.985, 0.088, -0.062, 0.068],
  [1.0, 0.036, -0.012, 0.034],
];

// ----------------------------------------------------------------------------
// 3. CHITAL (Chitala chitala) — Hump-backed laterally compressed knife-fish
// ----------------------------------------------------------------------------
const CHITAL_PTS: Array<[number, number, number, number]> = [
  [0.0, 0.036, -0.036, 0.014],
  [0.10, 0.068, -0.062, 0.022],
  [0.24, 0.132, -0.112, 0.036],
  [0.40, 0.228, -0.185, 0.056],
  [0.56, 0.328, -0.238, 0.074],
  [0.70, 0.368, -0.248, 0.082], // iconic high dorsal hump!
  [0.82, 0.235, -0.205, 0.076], // concave dip above head!
  [0.92, 0.118, -0.132, 0.058],
  [0.98, 0.048, -0.062, 0.030],
  [1.0, 0.016, -0.022, 0.014],
];

// ----------------------------------------------------------------------------
// 4. PUTI (Puntius) — Small oval silver-gold minnow (~1/5 scale of Rui/Katla)
// ----------------------------------------------------------------------------
const PUTI_PTS: Array<[number, number, number, number]> = [
  [0.0, 0.105, -0.105, 0.038],
  [0.14, 0.185, -0.175, 0.075],
  [0.32, 0.315, -0.295, 0.128],
  [0.50, 0.365, -0.345, 0.154],
  [0.68, 0.330, -0.315, 0.145],
  [0.84, 0.225, -0.210, 0.108],
  [0.95, 0.105, -0.095, 0.056],
  [1.0, 0.020, -0.020, 0.020],
];

// ----------------------------------------------------------------------------
// 5. TENGRA (Mystus) — Sleek scaleless catfish, slightly flattened head
// ----------------------------------------------------------------------------
const TENGRA_PTS: Array<[number, number, number, number]> = [
  [0.0, 0.072, -0.072, 0.034],
  [0.16, 0.118, -0.108, 0.058],
  [0.34, 0.185, -0.158, 0.098],
  [0.54, 0.245, -0.188, 0.146],
  [0.72, 0.228, -0.178, 0.178],
  [0.86, 0.165, -0.132, 0.188], // broad slightly flattened catfish head
  [0.95, 0.092, -0.082, 0.132],
  [1.0, 0.024, -0.024, 0.048],
];

// ----------------------------------------------------------------------------
// 6. TAKI (Channa punctata) — Torpedo snakehead, wide flattened head
// ----------------------------------------------------------------------------
const TAKI_PTS: Array<[number, number, number, number]> = [
  [0.0, 0.098, -0.095, 0.046],
  [0.14, 0.148, -0.138, 0.082],
  [0.32, 0.195, -0.182, 0.132],
  [0.52, 0.220, -0.205, 0.166],
  [0.70, 0.212, -0.198, 0.182],
  [0.84, 0.178, -0.162, 0.194], // wide flattened snakehead skull
  [0.94, 0.118, -0.108, 0.156],
  [1.0, 0.032, -0.032, 0.068],
];

const SPECIES_PROFILES: Record<BdFishSpeciesId, SpeciesProfile> = {
  rui: {
    id: 'rui',
    name: 'Rui (Labeo rohita)',
    bodyLength: 1.80,
    relativeScale: 1.0,
    sample: (t) => {
      const [yTop, yBot, xMax] = evalProfile(t, RUI_PTS);
      return { yTop, yBot, xMax, pinchTop: 1.15, pinchBot: 1.05, shoulderBias: 0.04 };
    },
    eye: { t: 0.855, yFrac: 0.62, radius: 0.046, irisColor: '#D6B978', rimColor: '#6C7366' },
    mouth: { yFrac: 0.38, widthFrac: 0.62, lengthFrac: 0.048, upturn: -0.08, lipColor: '#D49E8C', cavityColor: '#4B2828' },
    gill: { tFront: 0.725, tBack: 0.805, yBotFrac: 0.16, yTopFrac: 0.78, color: '#B4A98E', seamColor: '#6A5B49' },
    colors: {
      dorsal: '#52634B',
      upperMid: '#7D8B6F',
      flank: '#C8BB9E',
      belly: '#ECE5D6',
      finBase: '#D97B55',
      finEdge: '#B84A32',
      finOpacity: 0.86,
    },
    fins: {
      hasPelvic: true,
      hasAdipose: false,
      hasBarbels: false,
      hasRibbonAnal: false,
      hasSpines: false,
      dorsal: { tStart: 0.39, tEnd: 0.63, height: 0.23, sweepBack: 0.15, rounded: false },
      anal: { tStart: 0.17, tEnd: 0.27, drop: 0.15, sweepBack: 0.09, rounded: false },
      caudal: { length: 0.44, spread: 0.36, forkDepth: 0.54, rounded: false },
      pectoral: { t: 0.71, yFrac: 0.22, length: 0.29, width: 0.105, sweepBack: 0.22, rounded: false },
      pelvic: { t: 0.48, yFrac: 0.08, length: 0.22, width: 0.085 },
    },
    spineBones: 7,
    lineupOffset: [0.15, 0.08, 0.32],
    schoolOffset: [0.25, 0.18, 0.45],
  },

  katla: {
    id: 'katla',
    name: 'Katla (Catla catla)',
    bodyLength: 1.80, // scaled 1.05x => ~1.89u
    relativeScale: 1.05,
    sample: (t) => {
      const [yTop, yBot, xMax] = evalProfile(t, KATLA_PTS);
      return { yTop, yBot, xMax, pinchTop: 1.22, pinchBot: 1.08, shoulderBias: 0.08 };
    },
    eye: { t: 0.865, yFrac: 0.56, radius: 0.052, irisColor: '#C9B98A', rimColor: '#525B5C' },
    mouth: { yFrac: 0.58, widthFrac: 0.86, lengthFrac: 0.072, upturn: 0.34, lipColor: '#989FA2', cavityColor: '#363234' },
    gill: { tFront: 0.695, tBack: 0.790, yBotFrac: 0.14, yTopFrac: 0.80, color: '#8F9B9E', seamColor: '#485255' },
    colors: {
      dorsal: '#3E4745',
      upperMid: '#667170',
      flank: '#BDC6C9',
      belly: '#F0F4F6',
      finBase: '#697278',
      finEdge: '#323A40',
      finOpacity: 0.88,
    },
    fins: {
      hasPelvic: true,
      hasAdipose: false,
      hasBarbels: false,
      hasRibbonAnal: false,
      hasSpines: false,
      dorsal: { tStart: 0.38, tEnd: 0.62, height: 0.28, sweepBack: 0.16, rounded: false },
      anal: { tStart: 0.16, tEnd: 0.26, drop: 0.18, sweepBack: 0.09, rounded: false },
      caudal: { length: 0.45, spread: 0.40, forkDepth: 0.50, rounded: false },
      pectoral: { t: 0.68, yFrac: 0.20, length: 0.33, width: 0.12, sweepBack: 0.24, rounded: false },
      pelvic: { t: 0.48, yFrac: 0.07, length: 0.24, width: 0.095 },
    },
    spineBones: 7,
    lineupOffset: [-0.95, 0.78, -0.45],
    schoolOffset: [-1.15, 0.62, -0.35],
  },

  chital: {
    id: 'chital',
    name: 'Chital (Chitala chitala)',
    bodyLength: 1.80, // scaled 1.22x => ~2.20u
    relativeScale: 1.22,
    sample: (t) => {
      const [yTop, yBot, xMax] = evalProfile(t, CHITAL_PTS);
      // Very compressed knife-fish blade profile!
      return { yTop, yBot, xMax, pinchTop: 1.65, pinchBot: 1.85, shoulderBias: 0.18 };
    },
    eye: { t: 0.90, yFrac: 0.52, radius: 0.044, irisColor: '#CFD6DC', rimColor: '#4B5661' },
    mouth: { yFrac: 0.42, widthFrac: 0.80, lengthFrac: 0.075, upturn: 0.18, lipColor: '#9AA6B0', cavityColor: '#2E343A' },
    gill: { tFront: 0.785, tBack: 0.855, yBotFrac: 0.18, yTopFrac: 0.76, color: '#9DA8B2', seamColor: '#56616B' },
    colors: {
      dorsal: '#5B6773',
      upperMid: '#8C98A4',
      flank: '#CBD3DA',
      belly: '#EBF0F4',
      finBase: '#95A2AD',
      finEdge: '#586470',
      finOpacity: 0.84,
      spotColor: '#252B33',
    },
    fins: {
      hasPelvic: false,
      hasAdipose: false,
      hasBarbels: false,
      hasRibbonAnal: true,
      hasSpines: false,
      // Iconic tiny feather-like dorsal fin on the hump!
      dorsal: { tStart: 0.57, tEnd: 0.64, height: 0.125, sweepBack: 0.08, rounded: true, tinyFeather: true },
      anal: { tStart: 0.0, tEnd: 0.79, drop: 0.135, sweepBack: 0.0, rounded: true },
      caudal: { length: 0.16, spread: 0.075, forkDepth: 0.0, rounded: true, knifeTip: true },
      pectoral: { t: 0.76, yFrac: 0.24, length: 0.22, width: 0.082, sweepBack: 0.18, rounded: true },
      pelvic: { t: 0.6, yFrac: 0.05, length: 0.0, width: 0.0 },
    },
    spineBones: 8,
    lineupOffset: [1.18, 0.88, -0.58],
    schoolOffset: [1.35, 0.78, -0.78],
  },

  puti: {
    id: 'puti',
    name: 'Puti (Puntius)',
    bodyLength: 1.80, // scaled 0.21x => ~0.38u (approx 1/5 of Rui/Katla!)
    relativeScale: 0.21,
    sample: (t) => {
      const [yTop, yBot, xMax] = evalProfile(t, PUTI_PTS);
      return { yTop, yBot, xMax, pinchTop: 1.25, pinchBot: 1.15, shoulderBias: 0.03 };
    },
    eye: { t: 0.83, yFrac: 0.56, radius: 0.082, irisColor: '#F3DF9A', rimColor: '#696244' },
    mouth: { yFrac: 0.48, widthFrac: 0.60, lengthFrac: 0.044, upturn: 0.10, lipColor: '#D6BE8C', cavityColor: '#4E3B2B' },
    gill: { tFront: 0.69, tBack: 0.775, yBotFrac: 0.18, yTopFrac: 0.78, color: '#D8CE9E', seamColor: '#7B734E' },
    colors: {
      dorsal: '#9C9460',
      upperMid: '#C9C08B',
      flank: '#EFE7C4',
      belly: '#FCF9EE',
      finBase: '#E9C67B',
      finEdge: '#C79646',
      finOpacity: 0.74,
      spotColor: '#2B2822',
    },
    fins: {
      hasPelvic: true,
      hasAdipose: false,
      hasBarbels: false,
      hasRibbonAnal: false,
      hasSpines: false,
      dorsal: { tStart: 0.39, tEnd: 0.60, height: 0.32, sweepBack: 0.16, rounded: false },
      anal: { tStart: 0.16, tEnd: 0.29, drop: 0.21, sweepBack: 0.09, rounded: false },
      caudal: { length: 0.48, spread: 0.44, forkDepth: 0.52, rounded: false },
      pectoral: { t: 0.67, yFrac: 0.24, length: 0.28, width: 0.12, sweepBack: 0.20, rounded: true },
      pelvic: { t: 0.47, yFrac: 0.08, length: 0.24, width: 0.10 },
    },
    spineBones: 6,
    lineupOffset: [0.05, -0.34, 0.92],
    schoolOffset: [0.55, -0.22, 0.98],
  },

  tengra: {
    id: 'tengra',
    name: 'Tengra (Mystus)',
    bodyLength: 1.80, // scaled 0.40x => ~0.72u
    relativeScale: 0.40,
    sample: (t) => {
      const [yTop, yBot, xMax] = evalProfile(t, TENGRA_PTS);
      // Flattened catfish head near snout, rounded body mid-section
      const flat = smoothstep(0.60, 0.96, t);
      return { yTop, yBot, xMax, pinchTop: 1.0 - flat * 0.42, pinchBot: 0.85 - flat * 0.25, shoulderBias: -0.10 };
    },
    eye: { t: 0.855, yFrac: 0.68, radius: 0.052, irisColor: '#E5CF84', rimColor: '#4A3C22' },
    mouth: { yFrac: 0.36, widthFrac: 0.88, lengthFrac: 0.062, upturn: 0.0, lipColor: '#9E824D', cavityColor: '#3A2B18' },
    gill: { tFront: 0.68, tBack: 0.77, yBotFrac: 0.16, yTopFrac: 0.74, color: '#B4924A', seamColor: '#4E3F24' },
    colors: {
      dorsal: '#4A3D24',
      upperMid: '#8C7038',
      flank: '#D7B05A',
      belly: '#F4E8C0',
      finBase: '#9A7D46',
      finEdge: '#4A3A20',
      finOpacity: 0.80,
      spotColor: '#2F2516',
      spineColor: '#E6D6A8',
      barbelColor: '#4A3820',
    },
    fins: {
      hasPelvic: true,
      hasAdipose: true,
      hasBarbels: true,
      hasRibbonAnal: false,
      hasSpines: true,
      dorsal: { tStart: 0.49, tEnd: 0.65, height: 0.30, sweepBack: 0.18, rounded: false },
      anal: { tStart: 0.17, tEnd: 0.31, drop: 0.18, sweepBack: 0.11, rounded: true },
      caudal: { length: 0.50, spread: 0.42, forkDepth: 0.60, rounded: false },
      pectoral: { t: 0.67, yFrac: 0.24, length: 0.34, width: 0.125, sweepBack: 0.26, rounded: false },
      pelvic: { t: 0.45, yFrac: 0.08, length: 0.22, width: 0.095 },
    },
    spineBones: 7,
    lineupOffset: [0.96, -0.32, 0.72],
    schoolOffset: [1.08, -0.45, 0.22],
  },

  taki: {
    id: 'taki',
    name: 'Taki (Channa punctata)',
    bodyLength: 1.80, // scaled 0.48x => ~0.86u
    relativeScale: 0.48,
    sample: (t) => {
      const [yTop, yBot, xMax] = evalProfile(t, TAKI_PTS);
      // Snakehead: tubular torpedo transitioning into wide flattened reptilian head
      const flat = smoothstep(0.55, 0.96, t);
      return { yTop, yBot, xMax, pinchTop: 0.85 - flat * 0.35, pinchBot: 0.82 - flat * 0.22, shoulderBias: -0.05 };
    },
    eye: { t: 0.885, yFrac: 0.70, radius: 0.058, irisColor: '#E0A858', rimColor: '#2E3422' },
    mouth: { yFrac: 0.44, widthFrac: 0.90, lengthFrac: 0.085, upturn: 0.12, lipColor: '#5B5E3F', cavityColor: '#2B241E' },
    gill: { tFront: 0.66, tBack: 0.76, yBotFrac: 0.14, yTopFrac: 0.76, color: '#6D714A', seamColor: '#2F3824' },
    colors: {
      dorsal: '#313E29',
      upperMid: '#58623D',
      flank: '#8B895C',
      belly: '#CFC9A6',
      finBase: '#4E583C',
      finEdge: '#27301E',
      finOpacity: 0.86,
      spotColor: '#1E251A',
    },
    fins: {
      hasPelvic: true,
      hasAdipose: false,
      hasBarbels: false,
      hasRibbonAnal: false,
      hasSpines: false,
      // Long continuous rounded snakehead dorsal fin!
      dorsal: { tStart: 0.11, tEnd: 0.66, height: 0.175, sweepBack: 0.09, rounded: true },
      // Long rounded anal fin
      anal: { tStart: 0.12, tEnd: 0.46, drop: 0.145, sweepBack: 0.08, rounded: true },
      // Broad rounded paddle tail
      caudal: { length: 0.36, spread: 0.27, forkDepth: 0.0, rounded: true },
      pectoral: { t: 0.65, yFrac: 0.28, length: 0.30, width: 0.145, sweepBack: 0.16, rounded: true },
      pelvic: { t: 0.56, yFrac: 0.10, length: 0.18, width: 0.08 },
    },
    spineBones: 7,
    lineupOffset: [-0.88, -0.32, 0.76],
    schoolOffset: [-0.85, -0.40, 0.32],
  },
};

const ALL_SPECIES_IDS: BdFishSpeciesId[] = ['rui', 'katla', 'chital', 'puti', 'tengra', 'taki'];

// ============================================================================
// Geometry helpers (smooth outward normals, positive signed volume)
// ============================================================================
function sampleBodyPoint(profile: SpeciesProfile, t: number, theta: number): [number, number, number] {
  const halfLen = profile.bodyLength * 0.5;
  const z = (t - 0.5) * profile.bodyLength;
  const cs = profile.sample(t);
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);

  const midY = (cs.yTop + cs.yBot) * 0.5;
  const ryPos = cs.yTop - midY;
  const ryNeg = midY - cs.yBot;

  const y = sinT >= 0
    ? midY + Math.pow(sinT, cs.pinchTop > 1 ? 0.96 : 0.78) * ryPos
    : midY - Math.pow(-sinT, cs.pinchBot > 1 ? 0.96 : 0.78) * ryNeg;

  // Cross-section width shaping: crisp ridge on top, fuller shoulder slightly shifted
  const ridgeTaper = sinT >= 0
    ? Math.pow(Math.max(0.0, 1 - sinT * sinT), 0.42 * cs.pinchTop)
    : Math.pow(Math.max(0.0, 1 - sinT * sinT), 0.42 * cs.pinchBot);
  const shoulder = 1.0 + cs.shoulderBias * sinT * (1 - Math.abs(sinT));
  const x = Math.sign(cosT) * Math.pow(Math.abs(cosT), 0.86) * cs.xMax * ridgeTaper * shoulder;

  // Snout/peduncle cap safety
  const zSafe = clamp(z, -halfLen, halfLen);
  return [x, y, zSafe];
}

/** Exact half-width of the hull at normalized longitudinal station `t` and vertical fraction `yFrac` (0=belly, 1=dorsal). */
function exactSurfaceX(profile: SpeciesProfile, t: number, yFrac: number): number {
  const yf = clamp(yFrac, 0.03, 0.97);
  const sinT = yf * 2 - 1;
  const theta = Math.asin(sinT);
  return Math.max(0.004, sampleBodyPoint(profile, t, theta)[0]);
}

function exactSurfaceY(profile: SpeciesProfile, t: number, yFrac: number): number {
  const cs = profile.sample(t);
  return cs.yBot + (cs.yTop - cs.yBot) * clamp(yFrac, 0, 1);
}

/**
 * High-poly smooth subdivision loft with seam-welded normals & bone weights.
 * Strictly positive outward winding: (a, b, c), (b, d, c).
 */
function buildSmoothBodyGeometry(profile: SpeciesProfile): THREE.BufferGeometry {
  const lenSegs = 44;
  const radSegs = 32;
  const ringVerts = radSegs + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  const numBones = profile.spineBones;

  for (let i = 0; i <= lenSegs; i++) {
    const t = i / lenSegs;
    // Map longitudinal station to bone chain (bone 0 = head/front, bone N-1 = tail peduncle)
    const spineCoord = (1 - t) * (numBones - 1);
    const b0 = clamp(Math.floor(spineCoord), 0, numBones - 1);
    const b1 = clamp(b0 + 1, 0, numBones - 1);
    const frac = spineCoord - b0;
    // Smooth cubic blend for silky bend curvature
    const w1 = frac * frac * (3 - 2 * frac);
    const w0 = 1 - w1;

    for (let j = 0; j <= radSegs; j++) {
      const theta = (j / radSegs) * Math.PI * 2;
      const [x, y, z] = sampleBodyPoint(profile, t, theta);
      positions.push(x, y, z);

      // Symmetrical side UV: u = tail(0)..snout(1), v = belly(0)..dorsal(1)
      const v = Math.sin(theta) * 0.5 + 0.5;
      uvs.push(t, v);

      skinIndices.push(b0, b1, 0, 0);
      skinWeights.push(w0, w1, 0, 0);
    }
  }

  for (let i = 0; i < lenSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * ringVerts + j;
      const b = a + 1;
      const c = (i + 1) * ringVerts + j;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  // Close tail cap (i=0) and snout cap (i=lenSegs) cleanly to center vertex
  const tailCenterIdx = positions.length / 3;
  const tailCS = profile.sample(0);
  positions.push(0, (tailCS.yTop + tailCS.yBot) * 0.5, -profile.bodyLength * 0.5 - 0.002);
  uvs.push(0, 0.5);
  skinIndices.push(numBones - 1, 0, 0, 0);
  skinWeights.push(1, 0, 0, 0);
  for (let j = 0; j < radSegs; j++) {
    // Normal points -Z
    indices.push(tailCenterIdx, j + 1, j);
  }

  const snoutCenterIdx = positions.length / 3;
  const snoutCS = profile.sample(1);
  positions.push(0, (snoutCS.yTop + snoutCS.yBot) * 0.5, profile.bodyLength * 0.5 + 0.003);
  uvs.push(1, 0.5);
  skinIndices.push(0, 0, 0, 0);
  skinWeights.push(1, 0, 0, 0);
  const lastRingOffset = lenSegs * ringVerts;
  for (let j = 0; j < radSegs; j++) {
    // Normal points +Z
    indices.push(snoutCenterIdx, lastRingOffset + j, lastRingOffset + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld seam normals between j=0 and j=radSegs so lighting wraps flawlessly around the flank
  const nAttr = geo.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i <= lenSegs; i++) {
    const i0 = i * ringVerts;
    const i1 = i0 + radSegs;
    const nx = (nAttr.getX(i0) + nAttr.getX(i1)) * 0.5;
    const ny = (nAttr.getY(i0) + nAttr.getY(i1)) * 0.5;
    const nz = (nAttr.getZ(i0) + nAttr.getZ(i1)) * 0.5;
    const len = Math.hypot(nx, ny, nz) || 1;
    nAttr.setXYZ(i0, nx / len, ny / len, nz / len);
    nAttr.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  nAttr.needsUpdate = true;

  return geo;
}

/** Flush contoured operculum (gill cover) projected onto the smooth body hull. */
function buildOperculumGeo(profile: SpeciesProfile, side: 1 | -1): THREE.BufferGeometry {
  const cols = 12;
  const rows = 14;
  const thickness = 0.008;
  const tF = profile.gill.tFront;
  const tB = profile.gill.tBack;
  const yB = profile.gill.yBotFrac;
  const yT = profile.gill.yTopFrac;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Origin is anchored at the FRONT (hinge) edge so rotation.y flares the trailing (-Z) edge outward
  const hingeZ = (tB - 0.5) * profile.bodyLength;
  const hingeY = exactSurfaceY(profile, tB, (yB + yT) * 0.5);
  const hingeX = side * exactSurfaceX(profile, tB, (yB + yT) * 0.5);

  const pushShell = (offsetOut: number) => {
    for (let i = 0; i <= cols; i++) {
      const u = i / cols; // 0 = rear edge (tF), 1 = front hinge (tB)
      const tBase = tF + (tB - tF) * u;
      for (let j = 0; j <= rows; j++) {
        const v = j / rows; // 0 = bottom, 1 = top
        // Smooth crescent rear edge curve
        const bow = Math.sin(v * Math.PI) * (1 - u) * 0.024;
        const t = clamp(tBase - bow, 0.02, 0.98);
        const yFrac = yB + (yT - yB) * v;
        const worldY = exactSurfaceY(profile, t, yFrac);
        const worldZ = (t - 0.5) * profile.bodyLength;
        const edgePinch = 0.25 + 0.75 * Math.sin(v * Math.PI);
        const worldX = side * (exactSurfaceX(profile, t, yFrac) + offsetOut * edgePinch + 0.003);
        positions.push(worldX - hingeX, worldY - hingeY, worldZ - hingeZ);
        uvs.push(u, v);
      }
    }
  };

  pushShell(thickness); // outer layer
  const innerStart = positions.length / 3;
  pushShell(0.0); // inner layer

  const stride = rows + 1;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      if (side === 1) {
        indices.push(a, b, c, b, d, c);
        indices.push(innerStart + a, innerStart + c, innerStart + b, innerStart + b, innerStart + c, innerStart + d);
      } else {
        indices.push(a, c, b, b, c, d);
        indices.push(innerStart + a, innerStart + b, innerStart + c, innerStart + b, innerStart + d, innerStart + c);
      }
    }
  }

  // Stitch outer perimeter rim so gill cover is watertight with positive volume
  const stitch = (k0: number, k1: number) => {
    const o0 = k0;
    const o1 = k1;
    const n0 = innerStart + k0;
    const n1 = innerStart + k1;
    if (side === 1) {
      indices.push(o0, n0, o1, o1, n0, n1);
    } else {
      indices.push(o0, o1, n0, o1, n1, n0);
    }
  };
  for (let j = 0; j < rows; j++) stitch(j, j + 1); // rear rim
  for (let j = 0; j < rows; j++) stitch(cols * stride + j + 1, cols * stride + j); // front rim
  for (let i = 0; i < cols; i++) stitch((i + 1) * stride, i * stride); // bottom rim
  for (let i = 0; i < cols; i++) stitch(i * stride + rows, (i + 1) * stride + rows); // top rim

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Smooth 3D flat-vector fin geometry constructed from a 2D shape with soft beveled thickness. */
function buildThinFinGeo(shape: THREE.Shape, depth = 0.012, bevel = 0.004): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 2,
    curveSegments: 14,
  });
  // Center along Z then map planar XY -> YZ so fin lies cleanly in the vertical sagittal plane
  geo.translate(0, 0, -depth * 0.5);
  // Rotate so shape +X -> +Z (forward), shape +Y -> +Y (up), extrusion depth -> X (thin width)
  geo.rotateY(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function buildDorsalFinGeo(profile: SpeciesProfile): THREE.BufferGeometry {
  const { tStart, tEnd, height, sweepBack, rounded, tinyFeather } = profile.fins.dorsal;
  const len = (tEnd - tStart) * profile.bodyLength;
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  if (tinyFeather) {
    // Iconic small delicate dorsal feather on Chital
    s.quadraticCurveTo(len * 0.35, height * 0.95, len * 0.15, height);
    s.quadraticCurveTo(-len * 0.38, height * 0.72, -len, 0);
  } else if (rounded) {
    // Long continuous rounded dorsal fin on Taki snakehead
    s.quadraticCurveTo(len * 0.10, height * 0.98, -len * 0.12, height);
    s.lineTo(-len * 0.85, height * 0.96);
    s.quadraticCurveTo(-len - sweepBack * 0.9, height * 0.75, -len - sweepBack * 0.5, 0);
  } else {
    // Swept dorsal crest (Rui, Katla, Puti, Tengra)
    s.quadraticCurveTo(-len * 0.12, height * 0.95, -len * 0.32 - sweepBack * 0.4, height);
    s.quadraticCurveTo(-len * 0.72, height * 0.58, -len, 0);
  }
  s.closePath();
  return buildThinFinGeo(s, profile.id === 'taki' ? 0.015 : 0.011, 0.003);
}

function buildAnalFinGeo(profile: SpeciesProfile): THREE.BufferGeometry {
  const { tStart, tEnd, drop, sweepBack, rounded } = profile.fins.anal;
  const len = (tEnd - tStart) * profile.bodyLength;
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  if (rounded) {
    s.quadraticCurveTo(-len * 0.08, -drop * 0.96, -len * 0.25, -drop);
    s.lineTo(-len * 0.82, -drop * 0.92);
    s.quadraticCurveTo(-len - sweepBack * 0.7, -drop * 0.55, -len, 0);
  } else {
    s.quadraticCurveTo(-len * 0.15, -drop * 0.90, -len * 0.36 - sweepBack * 0.4, -drop);
    s.quadraticCurveTo(-len * 0.78, -drop * 0.48, -len, 0);
  }
  s.closePath();
  return buildThinFinGeo(s, 0.010, 0.003);
}

function buildCaudalFinGeo(profile: SpeciesProfile): THREE.BufferGeometry {
  const { length, spread, forkDepth, rounded, knifeTip } = profile.fins.caudal;
  const s = new THREE.Shape();
  s.moveTo(0, 0.04);
  if (knifeTip) {
    s.quadraticCurveTo(-length * 0.5, spread * 0.9, -length, 0);
    s.quadraticCurveTo(-length * 0.5, -spread * 0.9, 0, -0.04);
  } else if (rounded) {
    // Broad rounded paddle tail on Taki
    s.quadraticCurveTo(-length * 0.45, spread * 0.92, -length * 0.88, spread * 0.55);
    s.quadraticCurveTo(-length * 1.08, 0, -length * 0.88, -spread * 0.55);
    s.quadraticCurveTo(-length * 0.45, -spread * 0.92, 0, -0.04);
  } else {
    // Deeply forked V-tail (Rui, Katla, Puti, Tengra)
    const forkX = -length * (1 - forkDepth);
    s.quadraticCurveTo(-length * 0.52, spread * 0.72, -length, spread);
    s.quadraticCurveTo(-length * 0.72, spread * 0.36, forkX, 0);
    s.quadraticCurveTo(-length * 0.72, -spread * 0.36, -length, -spread);
    s.quadraticCurveTo(-length * 0.52, -spread * 0.72, 0, -0.04);
  }
  s.closePath();
  return buildThinFinGeo(s, 0.011, 0.003);
}

function buildPairedFinGeo(length: number, width: number, rounded: boolean): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  if (rounded) {
    s.quadraticCurveTo(-length * 0.42, width * 0.85, -length * 0.88, width * 0.48);
    s.quadraticCurveTo(-length * 1.04, 0, -length * 0.84, -width * 0.48);
    s.quadraticCurveTo(-length * 0.38, -width * 0.42, 0, -width * 0.14);
  } else {
    s.quadraticCurveTo(-length * 0.36, width * 0.68, -length, width * 0.28);
    s.quadraticCurveTo(-length * 0.72, -width * 0.25, 0, -width * 0.18);
  }
  s.closePath();
  return buildThinFinGeo(s, 0.008, 0.002);
}

/**
 * Chital's signature continuous ventral anal-fin ribbon mesh.
 * Stored rest coordinates allow smooth real-time traveling sine-wave undulation
 * in BOTH forward and backward hover modes!
 */
interface RibbonAnalData {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  restPositions: Float32Array;
  cols: number;
  rows: number;
  tStart: number;
  tEnd: number;
}

function buildChitalRibbonAnalFin(profile: SpeciesProfile, mat: THREE.Material): RibbonAnalData {
  const cols = 48;
  const rows = 5;
  const { tStart, tEnd, drop } = profile.fins.anal;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= cols; i++) {
    const u = i / cols; // 0 = rear tip, 1 = front near throat
    const t = tStart + (tEnd - tStart) * u;
    const z = (t - 0.5) * profile.bodyLength;
    const yBelly = exactSurfaceY(profile, t, 0.0) + 0.012;
    // Ribbon depth smoothly broadens along mid-rear then tapers toward front & knife tip
    const depthProfile = 0.25 + 0.75 * Math.sin(Math.pow(u, 0.78) * Math.PI);
    const localDrop = drop * depthProfile;

    for (let j = 0; j <= rows; j++) {
      const v = j / rows; // 0 = attached belly seam, 1 = free undulating lower edge
      const y = yBelly - localDrop * v;
      positions.push(0, y, z);
      uvs.push(u, 1 - v);
    }
  }

  const stride = rows + 1;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  const posArr = new Float32Array(positions);
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const restPositions = new Float32Array(posArr);
  const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(geo, mat);
  mesh.name = 'Chital_AnalRibbon';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, restPositions, cols, rows, tStart, tEnd };
}

/** Build 4 pairs (8) of curved flexible whiskers/barbels for Tengra catfish. */
function buildTengraBarbels(
  profile: SpeciesProfile,
  mat: THREE.Material
): Array<{ pivot: THREE.Group; baseRotX: number; baseRotY: number; phase: number; amp: number }> {
  const barbels: Array<{ pivot: THREE.Group; baseRotX: number; baseRotY: number; phase: number; amp: number }> = [];
  const halfLen = profile.bodyLength * 0.5;

  const specs: Array<{
    name: string;
    anchor: [number, number, number];
    pts: Array<[number, number, number]>;
    radius: number;
    amp: number;
    phase: number;
  }> = [
    // 1. Long Maxillary pair (sweeps far outward and back past pectoral fins!)
    {
      name: 'Maxillary',
      anchor: [0.115, -0.025, halfLen - 0.10],
      pts: [
        [0, 0, 0],
        [0.24, -0.01, -0.06],
        [0.39, -0.03, -0.34],
        [0.42, -0.05, -0.68],
      ],
      radius: 0.016,
      amp: 0.14,
      phase: 0.0,
    },
    // 2. Nasal pair (arches up & slightly forward from snout nostrils)
    {
      name: 'Nasal',
      anchor: [0.065, 0.060, halfLen - 0.11],
      pts: [
        [0, 0, 0],
        [0.09, 0.12, 0.03],
        [0.18, 0.17, -0.08],
        [0.24, 0.16, -0.22],
      ],
      radius: 0.011,
      amp: 0.10,
      phase: 1.1,
    },
    // 3. Outer Mandibular pair (lower jaw corners sweeping down & back)
    {
      name: 'OuterMandibular',
      anchor: [0.092, -0.064, halfLen - 0.13],
      pts: [
        [0, 0, 0],
        [0.13, -0.09, -0.02],
        [0.20, -0.17, -0.16],
        [0.22, -0.20, -0.34],
      ],
      radius: 0.012,
      amp: 0.12,
      phase: 2.0,
    },
    // 4. Inner Mandibular pair (short chin barbels)
    {
      name: 'InnerMandibular',
      anchor: [0.038, -0.072, halfLen - 0.11],
      pts: [
        [0, 0, 0],
        [0.04, -0.08, 0.04],
        [0.07, -0.15, -0.04],
        [0.08, -0.18, -0.14],
      ],
      radius: 0.009,
      amp: 0.09,
      phase: 2.9,
    },
  ];

  for (const spec of specs) {
    for (const side of [1, -1] as const) {
      const pivot = new THREE.Group();
      pivot.name = `Tengra_Barbel_${spec.name}_${side === 1 ? 'R' : 'L'}`;
      pivot.position.set(side * spec.anchor[0], spec.anchor[1], spec.anchor[2]);

      const curve = new THREE.CatmullRomCurve3(
        spec.pts.map(([x, y, z]) => new THREE.Vector3(side * x, y, z))
      );
      const segs = 16;
      const radSegs = 6;
      const geo = new THREE.TubeGeometry(curve, segs, spec.radius, radSegs, false);
      // Taper tube smoothly to a fine pointed tip
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const center = curve.getPointAt(u);
        const taper = 1.0 - u * 0.80;
        for (let j = 0; j <= radSegs; j++) {
          const idx = i * (radSegs + 1) + j;
          const vx = center.x + (pos.getX(idx) - center.x) * taper;
          const vy = center.y + (pos.getY(idx) - center.y) * taper;
          const vz = center.z + (pos.getZ(idx) - center.z) * taper;
          pos.setXYZ(idx, vx, vy, vz);
        }
      }
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      pivot.add(mesh);

      barbels.push({
        pivot,
        baseRotX: 0,
        baseRotY: 0,
        phase: spec.phase + (side === 1 ? 0 : 0.45),
        amp: spec.amp,
      });
    }
  }

  return barbels;
}

// ============================================================================
// Procedural Flat-Vector CanvasTextures (headless-safe for npx tsx)
// ============================================================================
function createCelGradientTexture(): THREE.DataTexture {
  // Crisp soft 4-stop stepped toon ramp (no harsh black shadow crush, no glare)
  const data = new Uint8Array([
    132, 132, 132, 255,
    176, 176, 176, 255,
    218, 218, 218, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createSpeciesBodyTexture(profile: SpeciesProfile): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rng = mulberry32(profile.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7));

  // UV convention: u=0 tail -> u=1 snout; canvas y=0 maps to v=1 (dorsal), y=h maps to v=0 (belly)
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (profile.id === 'katla') {
    grad.addColorStop(0.0, profile.colors.dorsal);
    grad.addColorStop(0.28, profile.colors.upperMid);
    grad.addColorStop(0.46, profile.colors.flank);
    grad.addColorStop(0.76, profile.colors.belly);
    grad.addColorStop(1.0, '#F5F8FA');
  } else if (profile.id === 'chital') {
    grad.addColorStop(0.0, profile.colors.dorsal);
    grad.addColorStop(0.26, profile.colors.upperMid);
    grad.addColorStop(0.55, profile.colors.flank);
    grad.addColorStop(0.86, profile.colors.belly);
    grad.addColorStop(1.0, '#F2F6F9');
  } else if (profile.id === 'tengra') {
    grad.addColorStop(0.0, profile.colors.dorsal);
    grad.addColorStop(0.24, profile.colors.upperMid);
    grad.addColorStop(0.56, profile.colors.flank);
    grad.addColorStop(0.84, profile.colors.belly);
    grad.addColorStop(1.0, '#FAF1D6');
  } else if (profile.id === 'taki') {
    grad.addColorStop(0.0, profile.colors.dorsal);
    grad.addColorStop(0.32, profile.colors.upperMid);
    grad.addColorStop(0.66, profile.colors.flank);
    grad.addColorStop(0.90, profile.colors.belly);
    grad.addColorStop(1.0, '#DDD6B8');
  } else if (profile.id === 'puti') {
    grad.addColorStop(0.0, profile.colors.dorsal);
    grad.addColorStop(0.25, profile.colors.upperMid);
    grad.addColorStop(0.55, profile.colors.flank);
    grad.addColorStop(0.85, profile.colors.belly);
    grad.addColorStop(1.0, '#FFFCF4');
  } else {
    // Rui: olive-grey dorsal ridge -> coppery-silver flanks -> pale ivory belly
    grad.addColorStop(0.0, profile.colors.dorsal);
    grad.addColorStop(0.22, profile.colors.upperMid);
    grad.addColorStop(0.45, '#B7A78B');
    grad.addColorStop(0.64, profile.colors.flank);
    grad.addColorStop(0.85, profile.colors.belly);
    grad.addColorStop(1.0, '#F5EFE3');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle head tonal separation (slightly darker crown over snout/operculum)
  const headGrad = ctx.createLinearGradient(w * 0.72, 0, w, 0);
  headGrad.addColorStop(0, 'rgba(35, 42, 40, 0)');
  headGrad.addColorStop(1, 'rgba(35, 42, 40, 0.14)');
  ctx.fillStyle = headGrad;
  ctx.fillRect(w * 0.72, 0, w * 0.28, h * 0.56);

  // Species-specific clean flat-vector markings!
  if (profile.id === 'rui') {
    // Clean stylized scalloped flat-vector scale pattern across body (stops cleanly at gill edge)
    const scaleCols = 24;
    const scaleRows = 12;
    const cw = (w * 0.72) / scaleCols;
    const ch = (h * 0.76) / scaleRows;
    ctx.lineWidth = 2.0;
    for (let row = 0; row < scaleRows; row++) {
      for (let col = 0; col < scaleCols; col++) {
        const cx = (col + (row % 2) * 0.5) * cw + 6;
        const cy = row * ch + h * 0.10;
        const alpha = 0.24 - Math.abs(row / scaleRows - 0.35) * 0.20;
        if (alpha <= 0.05) continue;
        ctx.strokeStyle = `rgba(92, 68, 48, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, ch * 0.56, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
        // Subtle coppery-reddish scale crescent highlight
        if (row >= 3 && row <= 8) {
          ctx.fillStyle = 'rgba(205, 118, 78, 0.12)';
          ctx.beginPath();
          ctx.arc(cx - 2, cy, ch * 0.32, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // Delicate clean lateral line
    ctx.strokeStyle = 'rgba(84, 72, 54, 0.32)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.04, h * 0.52);
    ctx.quadraticCurveTo(w * 0.40, h * 0.58, w * 0.73, h * 0.49);
    ctx.stroke();
  } else if (profile.id === 'katla') {
    // Broad clean scale grid (slightly larger flat-vector facets)
    const scaleCols = 18;
    const scaleRows = 10;
    const cw = (w * 0.68) / scaleCols;
    const ch = (h * 0.72) / scaleRows;
    ctx.lineWidth = 2.2;
    for (let row = 0; row < scaleRows; row++) {
      for (let col = 0; col < scaleCols; col++) {
        const cx = (col + (row % 2) * 0.5) * cw + 6;
        const cy = row * ch + h * 0.10;
        const alpha = 0.22 - (row / scaleRows) * 0.14;
        if (alpha <= 0.04) continue;
        ctx.strokeStyle = `rgba(48, 56, 56, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, ch * 0.54, -Math.PI * 0.40, Math.PI * 0.40);
        ctx.stroke();
      }
    }
    // Subtle dark opercular edge tint behind head
    ctx.fillStyle = 'rgba(42, 48, 48, 0.10)';
    ctx.beginPath();
    ctx.ellipse(w * 0.76, h * 0.48, w * 0.08, h * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (profile.id === 'chital') {
    // Clean subtle vertical metallic sheen bands across upper flank
    for (let i = 0; i < 14; i++) {
      const bx = w * 0.08 + i * (w * 0.048);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(92, 108, 122, 0.10)' : 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.ellipse(bx, h * 0.34, w * 0.015, h * 0.20, 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
    // ICONIC row of dark circular ocelli (spots) with crisp pale silver halos along lower rear flank!
    const spots = [
      { u: 0.11, v: 0.66, r: 16 },
      { u: 0.18, v: 0.67, r: 21 },
      { u: 0.26, v: 0.68, r: 24 },
      { u: 0.34, v: 0.68, r: 25 },
      { u: 0.42, v: 0.69, r: 23 },
      { u: 0.50, v: 0.69, r: 20 },
      { u: 0.57, v: 0.70, r: 16 },
    ];
    for (const sp of spots) {
      const sx = sp.u * w;
      const sy = sp.v * h;
      // Crisp silver-white halo ring
      ctx.fillStyle = '#F2F6FA';
      ctx.beginPath();
      ctx.arc(sx, sy, sp.r + 6.5, 0, Math.PI * 2);
      ctx.fill();
      // Deep charcoal-slate circular spot
      ctx.fillStyle = '#1E262E';
      ctx.beginPath();
      ctx.arc(sx, sy, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (profile.id === 'puti') {
    // Crisp subtle diamond-like silver-gold scales
    const scaleCols = 14;
    const scaleRows = 8;
    const cw = (w * 0.68) / scaleCols;
    const ch = (h * 0.72) / scaleRows;
    ctx.lineWidth = 1.8;
    for (let row = 0; row < scaleRows; row++) {
      for (let col = 0; col < scaleCols; col++) {
        const cx = (col + (row % 2) * 0.5) * cw + 6;
        const cy = row * ch + h * 0.12;
        ctx.strokeStyle = 'rgba(130, 114, 62, 0.18)';
        ctx.beginPath();
        ctx.arc(cx, cy, ch * 0.50, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
      }
    }
    // Signature dark spot near the caudal peduncle base!
    const spotX = w * 0.11;
    const spotY = h * 0.50;
    ctx.fillStyle = 'rgba(248, 240, 200, 0.65)';
    ctx.beginPath();
    ctx.arc(spotX, spotY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#26231D';
    ctx.beginPath();
    ctx.ellipse(spotX, spotY, 24, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    // Subtle shoulder blotch behind gill
    ctx.fillStyle = 'rgba(54, 48, 34, 0.34)';
    ctx.beginPath();
    ctx.ellipse(w * 0.66, h * 0.46, 15, 19, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (profile.id === 'tengra') {
    // Sleek SCALELESS catfish skin with 3 bold dark longitudinal stripes!
    const stripes = [
      { y: h * 0.28, thick: 22, alpha: 0.72 },
      { y: h * 0.46, thick: 28, alpha: 0.80 },
      { y: h * 0.62, thick: 18, alpha: 0.58 },
    ];
    for (const st of stripes) {
      ctx.fillStyle = `rgba(42, 33, 18, ${st.alpha})`;
      ctx.beginPath();
      ctx.moveTo(w * 0.02, st.y - st.thick * 0.35);
      ctx.quadraticCurveTo(w * 0.42, st.y - st.thick * 0.58, w * 0.74, st.y - st.thick * 0.44);
      ctx.lineTo(w * 0.74, st.y + st.thick * 0.44);
      ctx.quadraticCurveTo(w * 0.42, st.y + st.thick * 0.58, w * 0.02, st.y + st.thick * 0.35);
      ctx.closePath();
      ctx.fill();
    }
    // Classic small dark humeral spot right behind gill opening
    ctx.fillStyle = '#271F12';
    ctx.beginPath();
    ctx.ellipse(w * 0.66, h * 0.48, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (profile.id === 'taki') {
    // Snakehead mottled olive-brown & dark green-black blotches across flanks!
    for (let i = 0; i < 18; i++) {
      const bx = (0.06 + rng() * 0.82) * w;
      const by = (0.10 + rng() * 0.56) * h;
      const rx = 24 + rng() * 34;
      const ry = 20 + rng() * 32;
      const rot = (rng() - 0.5) * 0.8;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(26, 34, 22, 0.72)' : 'rgba(42, 52, 32, 0.56)';
      ctx.beginPath();
      ctx.ellipse(bx, by, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    }
    // Ordered upper saddle blotches for clean vector readability
    for (let i = 0; i < 7; i++) {
      const bx = w * (0.10 + i * 0.115);
      ctx.fillStyle = 'rgba(22, 28, 19, 0.66)';
      ctx.beginPath();
      ctx.ellipse(bx, h * 0.24, 30, 42, -0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    // Scattered clean dark snakehead speckles along lower flank
    ctx.fillStyle = 'rgba(24, 30, 20, 0.58)';
    for (let i = 0; i < 55; i++) {
      const sx = (0.06 + rng() * 0.72) * w;
      const sy = (0.34 + rng() * 0.40) * h;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2 + rng() * 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFinRayTexture(profile: SpeciesProfile): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0.0, profile.colors.finEdge);
  grad.addColorStop(0.55, profile.colors.finBase);
  grad.addColorStop(1.0, profile.colors.belly);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle flat-vector fin ray striations
  ctx.strokeStyle = 'rgba(30, 34, 38, 0.16)';
  ctx.lineWidth = 2.0;
  for (let i = 0; i < 16; i++) {
    const y = (i / 15) * h;
    ctx.beginPath();
    ctx.moveTo(w, y * 0.8 + h * 0.1);
    ctx.lineTo(0, y);
    ctx.stroke();
  }

  // Subtle snakehead fin spots on Taki
  if (profile.id === 'taki') {
    ctx.fillStyle = 'rgba(20, 26, 18, 0.42)';
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.beginPath();
        ctx.arc(32 + c * 52, 24 + r * 48 + (c % 2) * 16, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMaterialPair(
  color: string | number,
  gradientMap: THREE.DataTexture,
  options: {
    map?: THREE.Texture | null;
    transparent?: boolean;
    opacity?: number;
    roughness?: number;
    metalness?: number;
    side?: THREE.Side;
    depthWrite?: boolean;
  } = {}
): { toon: THREE.MeshToonMaterial; pbr: THREE.MeshStandardMaterial } {
  const toon = new THREE.MeshToonMaterial({
    color: options.map ? 0xffffff : color,
    map: options.map ?? null,
    gradientMap,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    side: options.side ?? THREE.FrontSide,
    depthWrite: options.depthWrite ?? !(options.transparent && (options.opacity ?? 1) < 0.75),
  });
  const pbr = new THREE.MeshStandardMaterial({
    color: options.map ? 0xffffff : color,
    map: options.map ?? null,
    // Soft matte-satin shading with NO harsh glossy glare!
    roughness: options.roughness ?? 0.62,
    metalness: options.metalness ?? 0.14,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    side: options.side ?? THREE.FrontSide,
    depthWrite: options.depthWrite ?? !(options.transparent && (options.opacity ?? 1) < 0.75),
  });
  return { toon, pbr };
}

// ============================================================================
// Single Species Rig Instance
// ============================================================================
interface SpeciesInstance {
  id: BdFishSpeciesId;
  profile: SpeciesProfile;
  root: THREE.Group; // outer positioned & biologically scaled root (facing +Z)
  pivot: THREE.Group; // internal animation sway / bobbing / banking pivot
  bodyMesh: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>;
  bones: THREE.Bone[];
  jawPivot: THREE.Group;
  gillL: THREE.Group;
  gillR: THREE.Group;
  pectoralL: THREE.Group;
  pectoralR: THREE.Group;
  pelvicL?: THREE.Group;
  pelvicR?: THREE.Group;
  dorsalPivot: THREE.Group;
  analPivot?: THREE.Group;
  ribbonAnal?: RibbonAnalData;
  barbels: Array<{ pivot: THREE.Group; baseRotX: number; baseRotY: number; phase: number; amp: number }>;
  materialPairs: Array<{ mesh: THREE.Mesh; toon: THREE.Material; pbr: THREE.Material }>;
  textures: THREE.Texture[];
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

function buildSpeciesInstance(
  profile: SpeciesProfile,
  gradientMap: THREE.DataTexture,
  shadingMode: BdFishShadingMode,
  phaseOffset = 0,
  scaleOverride?: number,
  nameSuffix = ''
): SpeciesInstance {
  const root = new THREE.Group();
  root.name = `BdFish_${profile.id}${nameSuffix}`;
  const finalScale = scaleOverride ?? profile.relativeScale;
  root.scale.setScalar(finalScale);

  const pivot = new THREE.Group();
  pivot.name = `${root.name}_BodyPivot`;
  root.add(pivot);

  const materialPairs: SpeciesInstance['materialPairs'] = [];
  const textures: THREE.Texture[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const registerPair = (
    mesh: THREE.Mesh,
    pair: { toon: THREE.Material; pbr: THREE.Material }
  ) => {
    materials.push(pair.toon, pair.pbr);
    mesh.material = shadingMode === 'cel-matte' ? pair.toon : pair.pbr;
    materialPairs.push({ mesh, toon: pair.toon, pbr: pair.pbr });
  };

  // Textures
  const bodyTex = createSpeciesBodyTexture(profile);
  if (bodyTex) textures.push(bodyTex);
  const finTex = createFinRayTexture(profile);
  if (finTex) textures.push(finTex);

  // Materials
  const bodyMatPair = createMaterialPair(profile.colors.flank, gradientMap, {
    map: bodyTex,
    roughness: 0.58,
    metalness: profile.id === 'chital' || profile.id === 'katla' ? 0.22 : 0.14,
  });
  const finMatPair = createMaterialPair(profile.colors.finBase, gradientMap, {
    map: finTex,
    transparent: true,
    opacity: profile.colors.finOpacity,
    roughness: 0.72,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const gillMatPair = createMaterialPair(profile.gill.color, gradientMap, {
    roughness: 0.60,
    metalness: 0.12,
  });
  const lipMatPair = createMaterialPair(profile.mouth.lipColor, gradientMap, {
    roughness: 0.72,
    metalness: 0.02,
  });
  const cavityMatPair = createMaterialPair(profile.mouth.cavityColor, gradientMap, {
    roughness: 0.90,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const irisMatPair = createMaterialPair(profile.eye.irisColor, gradientMap, {
    roughness: 0.52,
    metalness: 0.05,
  });
  const rimMatPair = createMaterialPair(profile.eye.rimColor, gradientMap, {
    roughness: 0.68,
    metalness: 0.05,
  });
  const pupilMatPair = createMaterialPair('#181C22', gradientMap, {
    roughness: 0.35,
    metalness: 0.0,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  materials.push(catchlightMat);

  // 1. High-poly smooth SkinnedMesh body with 6-8 spine bones
  const bodyGeo = buildSmoothBodyGeometry(profile);
  geometries.push(bodyGeo);

  const numBones = profile.spineBones;
  const bones: THREE.Bone[] = [];
  const halfLen = profile.bodyLength * 0.5;
  for (let b = 0; b < numBones; b++) {
    const bone = new THREE.Bone();
    bone.name = `${profile.id}_Spine_${b}`;
    const frac = b / (numBones - 1);
    const zPos = halfLen * (1 - 2 * frac); // bone 0 at +halfLen (snout), last at -halfLen (tail)
    if (b === 0) {
      bone.position.set(0, 0, zPos);
      pivot.add(bone);
    } else {
      const prevFrac = (b - 1) / (numBones - 1);
      const prevZ = halfLen * (1 - 2 * prevFrac);
      bone.position.set(0, 0, zPos - prevZ);
      bones[b - 1].add(bone);
    }
    bones.push(bone);
  }

  const skeleton = new THREE.Skeleton(bones);
  const bodyMesh = new THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>(bodyGeo, bodyMatPair.toon);
  bodyMesh.name = `${root.name}_Body`;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.add(bones[0]);
  bodyMesh.bind(skeleton);
  registerPair(bodyMesh, bodyMatPair);
  pivot.add(bodyMesh);

  // Helper to attach rigid head/mid parts to closest spine bone cleanly in world-local space
  const attachToBone = (child: THREE.Object3D, boneIdx: number) => {
    const bone = bones[clamp(boneIdx, 0, numBones - 1)];
    const bFrac = boneIdx / (numBones - 1);
    const bZ = halfLen * (1 - 2 * bFrac);
    child.position.z -= bZ;
    bone.add(child);
  };

  // 2. Sculpted Eyes (snout-aligned normals, zero harsh glare, crisp vector catchlight)
  const eyeZ = (profile.eye.t - 0.5) * profile.bodyLength;
  const eyeY = exactSurfaceY(profile, profile.eye.t, profile.eye.yFrac);
  const eyeX = exactSurfaceX(profile, profile.eye.t, profile.eye.yFrac);
  const eyeR = profile.eye.radius;

  const eyeRimGeo = new THREE.SphereGeometry(eyeR * 1.15, 16, 12);
  const eyeIrisGeo = new THREE.SphereGeometry(eyeR * 0.96, 16, 12);
  const eyePupilGeo = new THREE.SphereGeometry(eyeR * 0.58, 14, 10);
  const catchGeo = new THREE.CircleGeometry(eyeR * 0.24, 10);
  geometries.push(eyeRimGeo, eyeIrisGeo, eyePupilGeo, catchGeo);

  for (const side of [1, -1] as const) {
    const eyeGrp = new THREE.Group();
    eyeGrp.name = `${root.name}_Eye_${side === 1 ? 'R' : 'L'}`;
    eyeGrp.position.set(side * (eyeX * 0.92), eyeY, eyeZ);
    // Tapered snout normal points outward & slightly forward (+Z)
    eyeGrp.rotation.y = side === 1 ? -0.22 : 0.22;

    const rim = new THREE.Mesh(eyeRimGeo, rimMatPair.toon);
    rim.scale.set(0.55, 1.0, 1.0);
    registerPair(rim, rimMatPair);
    eyeGrp.add(rim);

    const iris = new THREE.Mesh(eyeIrisGeo, irisMatPair.toon);
    iris.scale.set(0.58, 1.0, 1.0);
    iris.position.x = side * eyeR * 0.16;
    registerPair(iris, irisMatPair);
    eyeGrp.add(iris);

    const pupil = new THREE.Mesh(eyePupilGeo, pupilMatPair.toon);
    pupil.scale.set(0.56, 1.0, 1.0);
    pupil.position.x = side * eyeR * 0.36;
    registerPair(pupil, pupilMatPair);
    eyeGrp.add(pupil);

    const catchDot = new THREE.Mesh(catchGeo, catchlightMat);
    catchDot.position.set(side * eyeR * 0.66, eyeR * 0.30, eyeR * 0.18);
    catchDot.rotation.y = side * Math.PI * 0.5;
    eyeGrp.add(catchDot);

    attachToBone(eyeGrp, 0);
  }

  // 3. Articulated Mouth & Hinged Lower Jaw
  const mouthZ = halfLen - profile.mouth.lengthFrac * profile.bodyLength * 0.55;
  const mouthY = exactSurfaceY(profile, 0.97, profile.mouth.yFrac);
  const mouthW = exactSurfaceX(profile, 0.94, profile.mouth.yFrac) * profile.mouth.widthFrac;

  // Dark oral cavity interior
  const cavityGeo = new THREE.SphereGeometry(Math.max(0.022, mouthW * 0.90), 14, 10);
  geometries.push(cavityGeo);
  const cavity = new THREE.Mesh(cavityGeo, cavityMatPair.toon);
  cavity.scale.set(1.05, 0.62, 0.85);
  cavity.position.set(0, mouthY, mouthZ - 0.01);
  registerPair(cavity, cavityMatPair);
  attachToBone(cavity, 0);

  // Upper curved lip crest
  const lipCurvePts = [
    new THREE.Vector3(-mouthW, -0.008, -0.032),
    new THREE.Vector3(-mouthW * 0.55, 0.006, 0.022),
    new THREE.Vector3(0, 0.012, 0.044),
    new THREE.Vector3(mouthW * 0.55, 0.006, 0.022),
    new THREE.Vector3(mouthW, -0.008, -0.032),
  ];
  const upperLipGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lipCurvePts), 16, Math.max(0.010, mouthW * 0.18), 8, false);
  geometries.push(upperLipGeo);
  const upperLip = new THREE.Mesh(upperLipGeo, lipMatPair.toon);
  upperLip.position.set(0, mouthY + 0.006, mouthZ);
  upperLip.rotation.x = -profile.mouth.upturn * 0.5;
  registerPair(upperLip, lipMatPair);
  attachToBone(upperLip, 0);

  // Hinged lower jaw pivot
  const jawPivot = new THREE.Group();
  jawPivot.name = `${root.name}_LowerJaw`;
  jawPivot.position.set(0, mouthY - 0.010, mouthZ - 0.040);
  jawPivot.rotation.x = -profile.mouth.upturn * 0.6;

  const lowerLipGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-mouthW * 0.94, 0.004, 0.008),
      new THREE.Vector3(-mouthW * 0.52, -0.004, 0.062),
      new THREE.Vector3(0, -0.006, 0.082),
      new THREE.Vector3(mouthW * 0.52, -0.004, 0.062),
      new THREE.Vector3(mouthW * 0.94, 0.004, 0.008),
    ]),
    16,
    Math.max(0.011, mouthW * 0.19),
    8,
    false
  );
  geometries.push(lowerLipGeo);
  const lowerLip = new THREE.Mesh(lowerLipGeo, lipMatPair.toon);
  registerPair(lowerLip, lipMatPair);
  jawPivot.add(lowerLip);
  attachToBone(jawPivot, 0);

  // 4. Flush Contoured Opercula (Gill Covers)
  const gillHingeZ = (profile.gill.tBack - 0.5) * profile.bodyLength;
  const gillMidFrac = (profile.gill.yBotFrac + profile.gill.yTopFrac) * 0.5;
  const gillHingeY = exactSurfaceY(profile, profile.gill.tBack, gillMidFrac);
  const gillHingeX = exactSurfaceX(profile, profile.gill.tBack, gillMidFrac);

  const gillL = new THREE.Group();
  gillL.name = `${root.name}_Operculum_L`;
  gillL.position.set(-gillHingeX, gillHingeY, gillHingeZ);
  const gillLGeo = buildOperculumGeo(profile, -1);
  geometries.push(gillLGeo);
  const gillLMesh = new THREE.Mesh(gillLGeo, gillMatPair.toon);
  registerPair(gillLMesh, gillMatPair);
  gillL.add(gillLMesh);
  attachToBone(gillL, 1);

  const gillR = new THREE.Group();
  gillR.name = `${root.name}_Operculum_R`;
  gillR.position.set(gillHingeX, gillHingeY, gillHingeZ);
  const gillRGeo = buildOperculumGeo(profile, 1);
  geometries.push(gillRGeo);
  const gillRMesh = new THREE.Mesh(gillRGeo, gillMatPair.toon);
  registerPair(gillRMesh, gillMatPair);
  gillR.add(gillRMesh);
  attachToBone(gillR, 1);

  // 5. Dorsal Fin (plus optional Adipose fin & Dorsal Spine on Tengra!)
  const dorsalPivot = new THREE.Group();
  dorsalPivot.name = `${root.name}_DorsalFin`;
  const dStartT = profile.fins.dorsal.tEnd;
  const dZ = (dStartT - 0.5) * profile.bodyLength;
  const dY = exactSurfaceY(profile, dStartT, 1.0) - 0.015;
  dorsalPivot.position.set(0, dY, dZ);
  const dorsalGeo = buildDorsalFinGeo(profile);
  geometries.push(dorsalGeo);
  const dorsalMesh = new THREE.Mesh(dorsalGeo, finMatPair.toon);
  dorsalMesh.castShadow = true;
  registerPair(dorsalMesh, finMatPair);
  dorsalPivot.add(dorsalMesh);

  if (profile.fins.hasSpines && profile.colors.spineColor) {
    const spineMatPair = createMaterialPair(profile.colors.spineColor, gradientMap, {
      roughness: 0.52,
      metalness: 0.05,
    });
    const dSpineGeo = new THREE.ConeGeometry(0.016, profile.fins.dorsal.height * 0.96, 8);
    geometries.push(dSpineGeo);
    const dSpine = new THREE.Mesh(dSpineGeo, spineMatPair.toon);
    dSpine.position.set(0, profile.fins.dorsal.height * 0.44, -0.025);
    dSpine.rotation.x = -0.34;
    registerPair(dSpine, spineMatPair);
    dorsalPivot.add(dSpine);
  }
  const dBoneIdx = Math.round((1 - (profile.fins.dorsal.tStart + profile.fins.dorsal.tEnd) * 0.5) * (numBones - 1));
  attachToBone(dorsalPivot, dBoneIdx);

  if (profile.fins.hasAdipose) {
    const aShape = new THREE.Shape();
    aShape.moveTo(0, 0);
    aShape.quadraticCurveTo(-0.08, 0.11, -0.22, 0.09);
    aShape.quadraticCurveTo(-0.32, 0.05, -0.34, 0);
    aShape.closePath();
    const adiposeGeo = buildThinFinGeo(aShape, 0.012, 0.004);
    geometries.push(adiposeGeo);
    const adipose = new THREE.Mesh(adiposeGeo, bodyMatPair.toon);
    adipose.position.set(0, exactSurfaceY(profile, 0.30, 1.0) - 0.012, (0.31 - 0.5) * profile.bodyLength);
    registerPair(adipose, bodyMatPair);
    attachToBone(adipose, Math.round(0.72 * (numBones - 1)));
  }

  // 6. Paired Pectoral Fins (with optional rigid pectoral spines on Tengra!)
  const pecSpec = profile.fins.pectoral;
  const pecZ = (pecSpec.t - 0.5) * profile.bodyLength;
  const pecY = exactSurfaceY(profile, pecSpec.t, pecSpec.yFrac);
  const pecX = exactSurfaceX(profile, pecSpec.t, pecSpec.yFrac);
  const pecGeo = buildPairedFinGeo(pecSpec.length, pecSpec.width, pecSpec.rounded);
  geometries.push(pecGeo);

  const pectoralL = new THREE.Group();
  pectoralL.name = `${root.name}_Pectoral_L`;
  pectoralL.position.set(-pecX * 0.94, pecY, pecZ);
  const pecLMesh = new THREE.Mesh(pecGeo, finMatPair.toon);
  pecLMesh.rotation.set(0.32, -0.45, 0.22);
  registerPair(pecLMesh, finMatPair);
  pectoralL.add(pecLMesh);
  attachToBone(pectoralL, 1);

  const pectoralR = new THREE.Group();
  pectoralR.name = `${root.name}_Pectoral_R`;
  pectoralR.position.set(pecX * 0.94, pecY, pecZ);
  const pecRMesh = new THREE.Mesh(pecGeo, finMatPair.toon);
  pecRMesh.rotation.set(0.32, 0.45, -0.22);
  registerPair(pecRMesh, finMatPair);
  pectoralR.add(pecRMesh);
  attachToBone(pectoralR, 1);

  if (profile.fins.hasSpines && profile.colors.spineColor) {
    const pSpineMatPair = createMaterialPair(profile.colors.spineColor, gradientMap, {
      roughness: 0.50,
      metalness: 0.05,
    });
    const pSpineGeo = new THREE.ConeGeometry(0.012, pecSpec.length * 0.78, 8);
    geometries.push(pSpineGeo);
    for (const [grp, side] of [
      [pectoralL, -1],
      [pectoralR, 1],
    ] as const) {
      const sp = new THREE.Mesh(pSpineGeo, pSpineMatPair.toon);
      sp.position.set(side * 0.055, -0.01, -pecSpec.length * 0.28);
      sp.rotation.set(-Math.PI * 0.44, 0, -side * 0.45);
      registerPair(sp, pSpineMatPair);
      grp.add(sp);
    }
  }

  // 7. Paired Pelvic Fins (omitted on knife-fish Chital!)
  let pelvicL: THREE.Group | undefined;
  let pelvicR: THREE.Group | undefined;
  if (profile.fins.hasPelvic) {
    const pelSpec = profile.fins.pelvic;
    const pelZ = (pelSpec.t - 0.5) * profile.bodyLength;
    const pelY = exactSurfaceY(profile, pelSpec.t, pelSpec.yFrac);
    const pelX = exactSurfaceX(profile, pelSpec.t, pelSpec.yFrac) * 0.62;
    const pelGeo = buildPairedFinGeo(pelSpec.length, pelSpec.width, true);
    geometries.push(pelGeo);

    pelvicL = new THREE.Group();
    pelvicL.name = `${root.name}_Pelvic_L`;
    pelvicL.position.set(-pelX, pelY, pelZ);
    const pelLM = new THREE.Mesh(pelGeo, finMatPair.toon);
    pelLM.rotation.set(0.55, -0.25, 0.35);
    registerPair(pelLM, finMatPair);
    pelvicL.add(pelLM);
    attachToBone(pelvicL, Math.round((1 - pelSpec.t) * (numBones - 1)));

    pelvicR = new THREE.Group();
    pelvicR.name = `${root.name}_Pelvic_R`;
    pelvicR.position.set(pelX, pelY, pelZ);
    const pelRM = new THREE.Mesh(pelGeo, finMatPair.toon);
    pelRM.rotation.set(0.55, 0.25, -0.35);
    registerPair(pelRM, finMatPair);
    pelvicR.add(pelRM);
    attachToBone(pelvicR, Math.round((1 - pelSpec.t) * (numBones - 1)));
  }

  // 8. Anal Fin (Continuous Undulating Ribbon on Chital vs Standard Fin on others)
  let analPivot: THREE.Group | undefined;
  let ribbonAnal: RibbonAnalData | undefined;
  if (profile.fins.hasRibbonAnal) {
    ribbonAnal = buildChitalRibbonAnalFin(profile, finMatPair.toon);
    geometries.push(ribbonAnal.mesh.geometry);
    registerPair(ribbonAnal.mesh, finMatPair);
    pivot.add(ribbonAnal.mesh);
  } else {
    analPivot = new THREE.Group();
    analPivot.name = `${root.name}_AnalFin`;
    const aStartT = profile.fins.anal.tEnd;
    analPivot.position.set(0, exactSurfaceY(profile, aStartT, 0.0) + 0.015, (aStartT - 0.5) * profile.bodyLength);
    const analGeo = buildAnalFinGeo(profile);
    geometries.push(analGeo);
    const analMesh = new THREE.Mesh(analGeo, finMatPair.toon);
    registerPair(analMesh, finMatPair);
    analPivot.add(analMesh);
    attachToBone(analPivot, Math.round((1 - (profile.fins.anal.tStart + profile.fins.anal.tEnd) * 0.5) * (numBones - 1)));
  }

  // 9. Caudal Tail Fin attached to distal tail bone
  const caudalGeo = buildCaudalFinGeo(profile);
  geometries.push(caudalGeo);
  const caudalMesh = new THREE.Mesh(caudalGeo, finMatPair.toon);
  caudalMesh.name = `${root.name}_CaudalTail`;
  caudalMesh.castShadow = true;
  caudalMesh.position.set(0, (profile.sample(0).yTop + profile.sample(0).yBot) * 0.5, -halfLen + 0.03);
  registerPair(caudalMesh, finMatPair);
  attachToBone(caudalMesh, numBones - 1);

  // 10. Tengra's 4 pairs (8) of distinct curved whiskers/barbels!
  let barbels: SpeciesInstance['barbels'] = [];
  if (profile.fins.hasBarbels && profile.colors.barbelColor) {
    const barbelMatPair = createMaterialPair(profile.colors.barbelColor, gradientMap, {
      roughness: 0.70,
      metalness: 0.04,
    });
    barbels = buildTengraBarbels(profile, barbelMatPair.toon);
    for (const b of barbels) {
      b.pivot.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          geometries.push(o.geometry);
          registerPair(o, barbelMatPair);
        }
      });
      attachToBone(b.pivot, 0);
    }
  }

  // Store initial phase offset on userData for staggered schooling/lineup motion
  root.userData.phaseOffset = phaseOffset;

  return {
    id: profile.id,
    profile,
    root,
    pivot,
    bodyMesh,
    bones,
    jawPivot,
    gillL,
    gillR,
    pectoralL,
    pectoralR,
    pelvicL,
    pelvicR,
    dorsalPivot,
    analPivot,
    ribbonAnal,
    barbels,
    materialPairs,
    textures,
    geometries,
    materials,
  };
}

// ============================================================================
// Species-Specific Procedural Animation Update
// ============================================================================
function updateSpeciesPose(
  inst: SpeciesInstance,
  elapsed: number,
  animation: BdFishAnimationId,
  gillIntensity: number,
  phaseOffset = 0,
  isLineup = false
): void {
  const t = elapsed + phaseOffset;
  const id = inst.id;
  const numBones = inst.bones.length;

  // Determine effective locomotion parameters per species + selected mode
  let swimFreq = 3.2;
  let waveAmp = 0.14;
  let bodyYawAmp = 0.04;
  let bobAmp = 0.025;
  let bobFreq = 1.4;
  let ribbonDir = 1.0; // +1 forward wave, -1 reverse wave on Chital
  let ribbonAmp = 0.068;
  let ribbonFreq = 7.2;
  let gillFreq = 3.2;
  let burstEnvelope = 1.0;

  if (animation === 'neutral') {
    swimFreq = 1.2;
    waveAmp = 0.015;
    bodyYawAmp = 0.005;
    bobAmp = 0.006;
    ribbonAmp = 0.018;
    gillFreq = 2.0;
  } else if (animation === 'hover') {
    swimFreq = 1.8;
    waveAmp = 0.045;
    bodyYawAmp = 0.018;
    bobAmp = 0.032;
    ribbonAmp = 0.072;
    gillFreq = 3.4;
  } else if (animation === 'reverse') {
    swimFreq = 2.2;
    waveAmp = 0.055;
    bodyYawAmp = 0.022;
    ribbonDir = -1.0; // Reverses Chital's anal-fin traveling wave!
    ribbonAmp = 0.088;
    ribbonFreq = 9.0;
  } else if (animation === 'burst') {
    swimFreq = 6.8;
    waveAmp = 0.24;
    bodyYawAmp = 0.075;
    bobAmp = 0.038;
    ribbonAmp = 0.095;
    ribbonFreq = 12.5;
    gillFreq = 5.4;
  } else {
    // 'natural' or 'cruise' — unique biological signature per species!
    switch (id) {
      case 'rui':
        swimFreq = 3.8;
        waveAmp = 0.155;
        bodyYawAmp = 0.048;
        gillFreq = 3.4;
        break;
      case 'katla':
        swimFreq = 2.4; // wide slow powerful sweeps
        waveAmp = 0.19;
        bodyYawAmp = 0.060;
        gillFreq = 2.8;
        break;
      case 'chital':
        swimFreq = 1.8;
        waveAmp = 0.055; // rigid graceful body while anal ribbon undulates!
        bodyYawAmp = 0.018;
        bobAmp = 0.034;
        ribbonAmp = 0.082;
        ribbonFreq = 8.4;
        // Gently alternates forward/backward hovering in natural mode
        ribbonDir = animation === 'cruise' ? 1.0 : Math.sin(t * 0.55) >= -0.35 ? 1.0 : -1.0;
        break;
      case 'puti':
        swimFreq = 8.4; // quick energetic tail flicks for schooling!
        waveAmp = 0.21;
        bodyYawAmp = 0.072;
        bobAmp = 0.028;
        gillFreq = 5.2;
        break;
      case 'tengra':
        // Agile darting bottom-to-midwater cadence
        swimFreq = 5.2;
        waveAmp = 0.18;
        burstEnvelope = 0.72 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.1), 2);
        bobAmp = 0.032;
        gillFreq = 4.2;
        break;
      case 'taki':
        // Snakehead: slow pectoral hovering punctuated by sudden fast bursts!
        const cyc = (t * 0.55) % 1.0;
        const inBurst = cyc > 0.70 && cyc < 0.92;
        burstEnvelope = inBurst ? 2.25 : 0.28;
        swimFreq = inBurst ? 8.2 : 1.7;
        waveAmp = inBurst ? 0.22 : 0.04;
        bodyYawAmp = inBurst ? 0.065 : 0.012;
        gillFreq = 2.6;
        break;
    }
  }

  // Spine bone S-wave curvature (head stays poised, tail drives thrust!)
  const phase = t * swimFreq;
  for (let b = 0; b < numBones; b++) {
    const frac = b / (numBones - 1);
    const amp = waveAmp * burstEnvelope * Math.pow(frac, 1.38);
    // Bone 0 is head anchor, keep mild counter-yaw
    if (b === 0) {
      inst.bones[b].rotation.y = Math.sin(phase + 0.5) * bodyYawAmp * 0.55;
    } else {
      inst.bones[b].rotation.y = Math.sin(phase - frac * 3.1) * amp;
    }
  }

  // Subtle buoyancy drift & banking
  const zGlide =
    animation === 'reverse'
      ? -Math.sin(t * 0.9) * 0.09
      : animation === 'neutral'
      ? 0
      : Math.sin(t * 0.85) * (isLineup ? 0.03 : 0.10);
  inst.pivot.position.set(
    Math.sin(t * (id === 'tengra' ? 1.8 : 0.9)) * (isLineup ? 0.015 : 0.04),
    Math.sin(t * bobFreq) * bobAmp,
    zGlide
  );
  inst.pivot.rotation.set(
    Math.sin(t * bobFreq + 0.7) * 0.025,
    Math.sin(t * 0.65) * (isLineup ? 0.03 : 0.07),
    Math.sin(t * swimFreq * 0.5) * 0.028
  );

  // Rhythmic mouth & gill-cover (operculum) respiration loop
  const breath = 0.5 + 0.5 * Math.sin(t * gillFreq);
  const gillLag = 0.5 + 0.5 * Math.sin(t * gillFreq - 0.92);
  const gScale = clamp(gillIntensity, 0, 1.5);
  inst.jawPivot.rotation.x = -inst.profile.mouth.upturn * 0.6 - breath * 0.14 * gScale;
  const gillFlare = (0.025 + gillLag * 0.165) * gScale;
  // Trailing (-Z) edge flares outward when right rotates -Y and left rotates +Y
  inst.gillR.rotation.y = -gillFlare;
  inst.gillL.rotation.y = gillFlare;

  // Independent pectoral & dorsal fin flutter
  const pecFreq = id === 'taki' ? 4.8 : swimFreq * 0.85;
  const pecAmp = id === 'taki' || animation === 'hover' ? 0.34 : animation === 'reverse' ? 0.42 : 0.20;
  inst.pectoralR.rotation.y = -Math.sin(t * pecFreq) * pecAmp;
  inst.pectoralL.rotation.y = Math.sin(t * pecFreq + 0.25) * pecAmp;
  inst.pectoralR.rotation.z = Math.cos(t * pecFreq * 0.9) * pecAmp * 0.35;
  inst.pectoralL.rotation.z = -Math.cos(t * pecFreq * 0.9 + 0.25) * pecAmp * 0.35;

  if (inst.pelvicL && inst.pelvicR) {
    const pelWave = Math.sin(t * pecFreq - 0.8) * pecAmp * 0.45;
    inst.pelvicR.rotation.z = -pelWave;
    inst.pelvicL.rotation.z = pelWave;
  }

  inst.dorsalPivot.rotation.z = Math.sin(t * swimFreq - 1.1) * (animation === 'neutral' ? 0.02 : 0.095);
  if (inst.analPivot) {
    inst.analPivot.rotation.z = Math.sin(t * swimFreq - 1.6) * (animation === 'neutral' ? 0.02 : 0.105);
  }

  // Chital signature: real-time traveling sine wave along continuous ventral anal fin ribbon!
  if (inst.ribbonAnal) {
    const { mesh, restPositions, cols, rows } = inst.ribbonAnal;
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
    const stride = rows + 1;
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const bodyZ = restPositions[i * stride * 3 + 2];
      // Taper wave amplitude smoothly near front & tail attachment
      const longEnv = Math.sin(clamp(u, 0.02, 0.98) * Math.PI * 0.95);
      for (let j = 0; j <= rows; j++) {
        const idx = i * stride + j;
        const v = j / rows; // 0 = attached belly seam, 1 = free edge
        const baseX = restPositions[idx * 3];
        const baseY = restPositions[idx * 3 + 1];
        const baseZ = restPositions[idx * 3 + 2];
        // Traveling wave along Z (positive dir = forward hover, negative dir = reverse hover!)
        const wave = Math.sin(bodyZ * 10.5 + ribbonDir * t * ribbonFreq);
        const dx = wave * ribbonAmp * v * v * (0.35 + 0.65 * longEnv);
        // Subtle gentle vertical tuck so fin behaves like silk ribbon
        const dy = Math.abs(wave) * ribbonAmp * 0.16 * v * v;
        pos.setXYZ(idx, baseX + dx, baseY + dy, baseZ);
      }
    }
    pos.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }

  // Tengra signature: gentle fluid sinusoidal sway on all 4 pairs (8) of whiskers!
  if (inst.barbels.length > 0) {
    const bFreq = swimFreq * 0.95;
    for (const b of inst.barbels) {
      b.pivot.rotation.y = b.baseRotY + Math.sin(t * bFreq + b.phase) * b.amp;
      b.pivot.rotation.x = b.baseRotX + Math.cos(t * bFreq * 0.72 + b.phase) * b.amp * 0.65;
    }
  }
}

// ============================================================================
// Subtle Floating Water Motes & Reference Scale Bar (non-outline flat-vector!)
// ============================================================================
function createWaterMotes(): {
  group: THREE.Group;
  update: (elapsed: number) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  group.name = 'BdFish_WaterMotes';
  const count = 42;
  const geo = new THREE.SphereGeometry(0.018, 6, 5);
  const mat = new THREE.MeshBasicMaterial({
    color: '#FFFFFF',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const rng = mulberry32(2026);
  const seeds = Array.from({ length: count }, () => ({
    x: (rng() - 0.5) * 6.5,
    y: (rng() - 0.5) * 3.2 + 0.3,
    z: (rng() - 0.5) * 4.2,
    s: 0.5 + rng() * 1.1,
    spd: 0.25 + rng() * 0.55,
    ph: rng() * Math.PI * 2,
  }));

  const dummy = new THREE.Object3D();
  group.add(mesh);

  const update = (elapsed: number) => {
    for (let i = 0; i < count; i++) {
      const sd = seeds[i];
      const y = ((sd.y + elapsed * sd.spd * 0.14 + 1.8) % 3.6) - 1.4;
      dummy.position.set(
        sd.x + Math.sin(elapsed * 0.7 + sd.ph) * 0.14,
        y,
        sd.z + Math.cos(elapsed * 0.5 + sd.ph) * 0.10
      );
      dummy.scale.setScalar(sd.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  update(0);

  return {
    group,
    update,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

function createScaleFloorGrid(): {
  group: THREE.Group;
  dispose: () => void;
} {
  const group = new THREE.Group();
  group.name = 'BdFish_ScaleFloor';
  const ringGeos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const discGeo = new THREE.CircleGeometry(3.4, 48);
  discGeo.rotateX(-Math.PI * 0.5);
  const discMat = new THREE.MeshBasicMaterial({
    color: '#CBE1E8',
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.y = -0.82;
  group.add(disc);
  ringGeos.push(discGeo);
  mats.push(discMat);

  // Subtle vector ring ticks (zero dark black outlines)
  for (const r of [0.9, 1.8, 2.7]) {
    const rGeo = new THREE.RingGeometry(r - 0.010, r + 0.010, 64);
    rGeo.rotateX(-Math.PI * 0.5);
    const rMat = new THREE.MeshBasicMaterial({
      color: '#5C8899',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(rGeo, rMat);
    ring.position.y = -0.815;
    group.add(ring);
    ringGeos.push(rGeo);
    mats.push(rMat);
  }

  return {
    group,
    dispose: () => {
      ringGeos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

// ============================================================================
// Public Controller API
// ============================================================================
export interface BdFishCollectionController {
  root: THREE.Group;
  species: Record<BdFishSpeciesId, SpeciesInstance>;
  putiSchool: SpeciesInstance[];
  applyConfig: (cfg: BdFishCollectionConfig) => void;
  update: (elapsed: number, delta: number) => void;
  setExportPBRMode: (enabled: boolean) => void;
  getExportRoot: (singleSpeciesId?: BdFishSpeciesId) => THREE.Group;
  getSpeciesRecommendedDistance: (speciesId: BdFishSpeciesId) => number;
  dispose: () => void;
}

export function createBdFishCollection(
  initialConfig: BdFishCollectionConfig
): BdFishCollectionController {
  const root = new THREE.Group();
  root.name = 'BdFishCollectionRoot';

  const gradientMap = createCelGradientTexture();
  let config: BdFishCollectionConfig = { ...initialConfig };

  // Build all 6 unique properly-scaled species rigs
  const species = {} as Record<BdFishSpeciesId, SpeciesInstance>;
  ALL_SPECIES_IDS.forEach((id, idx) => {
    const inst = buildSpeciesInstance(
      SPECIES_PROFILES[id],
      gradientMap,
      config.shadingMode,
      idx * 0.9
    );
    species[id] = inst;
    root.add(inst.root);
  });

  // Extra tight schooling Puti minnows (8 companions around hero Puti in 'school' mode!)
  const putiSchoolOffsets: Array<[number, number, number, number]> = [
    [0.24, -0.14, 0.78, 0.18],
    [0.42, -0.28, 0.62, 0.22],
    [0.72, -0.12, 0.85, 0.19],
    [0.34, -0.02, 1.12, 0.20],
    [0.64, -0.34, 1.04, 0.21],
    [0.86, -0.24, 0.66, 0.18],
    [0.50, -0.18, 1.24, 0.19],
    [0.16, -0.32, 0.96, 0.20],
  ];
  const putiSchool: SpeciesInstance[] = putiSchoolOffsets.map(([ox, oy, oz, sc], idx) => {
    const inst = buildSpeciesInstance(
      SPECIES_PROFILES.puti,
      gradientMap,
      config.shadingMode,
      idx * 0.65 + 0.3,
      sc,
      `_School_${idx + 1}`
    );
    inst.root.position.set(ox, oy, oz);
    root.add(inst.root);
    return inst;
  });

  const motes = createWaterMotes();
  root.add(motes.group);

  const scaleGrid = createScaleFloorGrid();
  root.add(scaleGrid.group);

  const setShadingForAll = (mode: BdFishShadingMode) => {
    const allInst: SpeciesInstance[] = [...Object.values(species), ...putiSchool];
    for (const inst of allInst) {
      for (const mp of inst.materialPairs) {
        mp.mesh.material = mode === 'cel-matte' ? mp.toon : mp.pbr;
      }
    }
  };

  const applyLayout = () => {
    const { viewMode, selectedSpecies, showParticles, showScaleGrid } = config;
    motes.group.visible = showParticles;
    scaleGrid.group.visible = showScaleGrid && viewMode !== 'single';

    if (viewMode === 'single') {
      ALL_SPECIES_IDS.forEach((id) => {
        const inst = species[id];
        inst.root.visible = id === selectedSpecies;
        inst.root.position.set(0, 0, 0);
        inst.root.rotation.set(0, 0, 0);
      });
      putiSchool.forEach((p) => {
        p.root.visible = false;
      });
    } else if (viewMode === 'school') {
      ALL_SPECIES_IDS.forEach((id) => {
        const inst = species[id];
        inst.root.visible = true;
        inst.root.position.set(...SPECIES_PROFILES[id].schoolOffset);
        inst.root.rotation.set(0, 0, 0);
      });
      putiSchool.forEach((p, idx) => {
        p.root.visible = true;
        const [ox, oy, oz] = putiSchoolOffsets[idx];
        p.root.position.set(ox, oy, oz);
      });
    } else {
      // 'lineup' — crisp tiered biological showcase clearly comparing all 6 scales!
      ALL_SPECIES_IDS.forEach((id) => {
        const inst = species[id];
        inst.root.visible = true;
        inst.root.position.set(...SPECIES_PROFILES[id].lineupOffset);
        inst.root.rotation.set(0, 0, 0);
      });
      putiSchool.forEach((p) => {
        p.root.visible = false;
      });
    }
  };

  const applyConfig = (next: BdFishCollectionConfig) => {
    const shadingChanged = next.shadingMode !== config.shadingMode;
    config = { ...next };
    if (shadingChanged) {
      setShadingForAll(next.shadingMode);
    }
    applyLayout();
  };

  applyLayout();

  const update = (elapsed: number, _delta: number) => {
    const isLineup = config.viewMode === 'lineup';
    ALL_SPECIES_IDS.forEach((id, idx) => {
      const inst = species[id];
      if (!inst.root.visible) return;
      updateSpeciesPose(inst, elapsed, config.animation, config.gillIntensity, idx * 0.9, isLineup);

      // Gentle schooling orbit sway in river school mode
      if (config.viewMode === 'school') {
        const [bx, by, bz] = SPECIES_PROFILES[id].schoolOffset;
        inst.root.position.set(
          bx + Math.sin(elapsed * 0.42 + idx * 1.1) * 0.16,
          by + Math.cos(elapsed * 0.58 + idx * 0.9) * 0.08,
          bz + Math.sin(elapsed * 0.36 + idx * 1.4) * 0.22
        );
      }
    });

    if (config.viewMode === 'school') {
      putiSchool.forEach((p, idx) => {
        updateSpeciesPose(p, elapsed, config.animation, config.gillIntensity, idx * 0.65 + 0.3, false);
        const [ox, oy, oz] = putiSchoolOffsets[idx];
        // Tight agile darting school drift!
        p.root.position.set(
          ox + Math.sin(elapsed * 1.25 + idx * 0.85) * 0.10,
          oy + Math.cos(elapsed * 1.45 + idx * 0.72) * 0.05,
          oz + Math.sin(elapsed * 1.05 + idx * 0.55) * 0.14
        );
      });
    }

    if (motes.group.visible) {
      motes.update(elapsed);
    }
  };

  // Run initial frame so rest pose is populated immediately
  update(0, 0);

  return {
    root,
    species,
    putiSchool,
    applyConfig,
    update,
    setExportPBRMode(enabled: boolean) {
      setShadingForAll(enabled ? 'soft-pbr' : config.shadingMode);
    },
    getExportRoot(singleSpeciesId?: BdFishSpeciesId) {
      if (singleSpeciesId && species[singleSpeciesId]) {
        return species[singleSpeciesId].root;
      }
      return root;
    },
    getSpeciesRecommendedDistance(speciesId: BdFishSpeciesId) {
      const sc = SPECIES_PROFILES[speciesId]?.relativeScale ?? 1.0;
      // Frame even tiny 0.21× Puti comfortably while keeping true scale in scene units!
      return Math.max(0.55, sc * 2.55);
    },
    dispose() {
      const allInst: SpeciesInstance[] = [...Object.values(species), ...putiSchool];
      for (const inst of allInst) {
        inst.geometries.forEach((g) => g.dispose());
        inst.materials.forEach((m) => m.dispose());
        inst.textures.forEach((t) => t.dispose());
      }
      gradientMap.dispose();
      motes.dispose();
      scaleGrid.dispose();
      _tmpColor.set(0xffffff);
    },
  };
}
