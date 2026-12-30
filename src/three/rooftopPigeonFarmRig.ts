import * as THREE from 'three';
import type {
  PigeonBottomId,
  PigeonLightingId,
  PigeonSceneId,
  PigeonShirtId,
  RooftopPigeonFarmConfig,
} from '../types/studio';

export interface PigeonCameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  instantCut?: boolean;
}

export interface RooftopPigeonFarmController {
  root: THREE.Group;
  applyConfig: (config: RooftopPigeonFarmConfig) => void;
  setSceneProgress: (sceneId: PigeonSceneId, t: number) => void;
  update: (elapsed: number, dt: number) => void;
  getSceneCamera: (sceneId: PigeonSceneId, t: number) => PigeonCameraPose;
  setExportPBRMode: (enabled: boolean) => void;
  getStats: () => {
    pigeonCount: number;
    squabCount: number;
    plantCount: number;
    colorDoorsVisible: boolean;
    wingTapeVisible: boolean;
    lighting: PigeonLightingId;
  };
  dispose: () => void;
}

// Reusable scratch math (zero GC in update loop)
const _vec3A = new THREE.Vector3();
const _dummy = new THREE.Object3D();

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function easeOutCubic(t: number): number {
  const x = 1 - clamp01(t);
  return 1 - x * x * x;
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function lerpPose(a: PigeonCameraPose, b: PigeonCameraPose, t: number): PigeonCameraPose {
  const k = smoothstep(t);
  return {
    position: a.position.clone().lerp(b.position, k),
    target: a.target.clone().lerp(b.target, k),
    fov: a.fov + (b.fov - a.fov) * k,
  };
}

function sampleCyclicKeyframes(keys: readonly number[], phase01: number): number {
  const n = keys.length;
  const wrapped = ((phase01 % 1) + 1) % 1;
  const scaled = wrapped * n;
  const i0 = Math.floor(scaled) % n;
  const i1 = (i0 + 1) % n;
  const frac = scaled - Math.floor(scaled);
  // Smooth Catmull-Rom-inspired Hermite tangent for organic wing arcs
  const k = frac * frac * (3 - 2 * frac);
  return lerp(keys[i0], keys[i1], k);
}

function makeCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function makeMat(
  color: string,
  roughness = 0.78,
  metalness = 0.03,
  extra: THREE.MeshStandardMaterialParameters = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    side: THREE.FrontSide,
    ...extra,
  });
}

// Ensure closed LatheGeometry has strictly positive outward signed volume & clean normals
function ensureOutwardVolume(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const idx = geo.getIndex();
  if (pos && idx) {
    let vol = 0;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const cross = new THREE.Vector3();
    for (let i = 0; i < idx.count; i += 3) {
      a.fromBufferAttribute(pos, idx.getX(i));
      b.fromBufferAttribute(pos, idx.getX(i + 1));
      c.fromBufferAttribute(pos, idx.getX(i + 2));
      cross.crossVectors(b, c);
      vol += a.dot(cross);
    }
    if (vol < 0) {
      const arr = Array.from(idx.array);
      for (let i = 0; i < arr.length; i += 3) {
        const tmp = arr[i + 1];
        arr[i + 1] = arr[i + 2];
        arr[i + 2] = tmp;
      }
      geo.setIndex(arr);
      geo.computeVertexNormals();
    }
  }
  return geo;
}

// =============================================================================
// 8-FRAME ARTICULATED PIGEON FLIGHT CYCLE (Matching reference sprite sheet)
// =============================================================================
// Frames 1–2 (phase 0.00–0.25): Downstroke Start — wings high, sweep down & slightly forward
// Frames 3–4 (phase 0.25–0.50): Downstroke Follow-Through — tips bend down, body rises from thrust
// Frames 5–6 (phase 0.50–0.75): Upstroke Recovery — elbows lift FIRST, tips fold back cleanly, body dips
// Frames 7–8 (phase 0.75–1.00): Wing Extension — snap back open at top of arc ready for next stroke

export type PigeonFlightMode = 'takeoff' | 'cruise' | 'glide-taped';

// 8 keyframes (indices 0..7 => Frames 1..8)
const SHOULDER_ROLL_KEYS = [1.18, 0.42, -0.46, -0.82, -0.34, 0.34, 0.88, 1.24] as const; // +up, -down
const SHOULDER_SWEEP_KEYS = [-0.14, 0.12, 0.28, 0.18, -0.18, -0.34, -0.22, -0.06] as const; // +forward, -back
const SHOULDER_TWIST_KEYS = [0.16, 0.32, 0.26, 0.06, -0.36, -0.42, -0.18, 0.08] as const; // pronation/supination
const ELBOW_FOLD_KEYS = [0.06, -0.08, -0.18, 0.12, 0.68, 0.88, 0.42, 0.10] as const; // +backward tuck on upstroke
const ELBOW_LIFT_KEYS = [0.08, 0.02, -0.22, -0.36, 0.26, 0.46, 0.28, 0.14] as const; // elbow leads upstroke
const TIP_LAG_ROLL_KEYS = [0.16, 0.28, -0.06, -0.42, -0.36, -0.18, 0.12, 0.22] as const; // extra flexible bend
const TIP_FOLD_KEYS = [0.0, 0.04, 0.08, 0.18, 0.54, 0.62, 0.24, 0.04] as const; // backward feather sweep
const BODY_BOB_KEYS = [0.015, -0.012, 0.018, 0.042, 0.022, -0.028, -0.036, -0.008] as const; // rise on downstroke, drop on upstroke
const BODY_PITCH_KEYS = [-0.02, 0.01, -0.04, -0.08, -0.04, 0.03, 0.05, 0.01] as const;

export interface PigeonFlightPose {
  shoulderRoll: number;
  shoulderSweep: number;
  shoulderTwist: number;
  elbowFold: number;
  elbowLift: number;
  tipRoll: number;
  tipFold: number;
  bodyBob: number;
  bodyPitch: number;
  tailFan: number;
  legTuck: number;
}

export function evaluatePigeonFlightPose(
  phase01: number,
  mode: PigeonFlightMode
): PigeonFlightPose {
  // Wingtip lag: delay outer primaries by ~1.4 frames (0.175 of the 8-frame cycle)
  const tipPhase = phase01 - 0.175;

  const arcScale = mode === 'takeoff' ? 1.18 : mode === 'glide-taped' ? 0.56 : 0.88;
  const sweepScale = mode === 'takeoff' ? 1.25 : mode === 'glide-taped' ? 0.6 : 0.92;
  const foldScale = mode === 'takeoff' ? 1.1 : mode === 'glide-taped' ? 0.45 : 0.95;
  const bobScale = mode === 'takeoff' ? 1.45 : mode === 'glide-taped' ? 0.6 : 1.0;

  return {
    shoulderRoll: sampleCyclicKeyframes(SHOULDER_ROLL_KEYS, phase01) * arcScale,
    shoulderSweep: sampleCyclicKeyframes(SHOULDER_SWEEP_KEYS, phase01) * sweepScale,
    shoulderTwist: sampleCyclicKeyframes(SHOULDER_TWIST_KEYS, phase01) * arcScale,
    elbowFold: sampleCyclicKeyframes(ELBOW_FOLD_KEYS, phase01) * foldScale,
    elbowLift: sampleCyclicKeyframes(ELBOW_LIFT_KEYS, phase01) * arcScale,
    // Delayed outer primary feathers (1–2 frames behind shoulder!)
    tipRoll: sampleCyclicKeyframes(TIP_LAG_ROLL_KEYS, tipPhase) * arcScale,
    tipFold: sampleCyclicKeyframes(TIP_FOLD_KEYS, tipPhase) * foldScale,
    bodyBob: sampleCyclicKeyframes(BODY_BOB_KEYS, phase01) * bobScale,
    bodyPitch: sampleCyclicKeyframes(BODY_PITCH_KEYS, phase01) * arcScale,
    tailFan: mode === 'takeoff' ? 1.52 : mode === 'glide-taped' ? 1.28 : 0.88,
    legTuck: mode === 'takeoff' ? 0.35 : mode === 'glide-taped' ? 0.52 : 1.0,
  };
}

// =============================================================================
// SCULPTED ANATOMY GEOMETRIES
// =============================================================================
function buildPigeonTorsoGeometry(): THREE.BufferGeometry {
  // Streamlined teardrop pigeon body: rounded full breast at +Z, slender rump at -Z
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.225), // tail socket pole
    new THREE.Vector2(0.036, -0.185),
    new THREE.Vector2(0.068, -0.125),
    new THREE.Vector2(0.098, -0.05),
    new THREE.Vector2(0.114, 0.02), // deepest keel
    new THREE.Vector2(0.116, 0.085), // plump curved breast
    new THREE.Vector2(0.098, 0.145),
    new THREE.Vector2(0.064, 0.195),
    new THREE.Vector2(0.0, 0.215), // front chest pole
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.rotateX(Math.PI / 2);
  // Subtle dorsal flatten & breast puff for natural bird silhouette
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const breastLift = z > 0 ? Math.sin(clamp01(z / 0.215) * Math.PI) * 0.018 : 0;
    const keelDrop = y < 0 ? y * 0.92 - Math.max(0, 0.08 - Math.abs(z - 0.04)) * 0.16 : y * 0.80;
    pos.setXYZ(i, x * 0.86, keelDrop + breastLift, z);
  }
  return ensureOutwardVolume(geo);
}

function buildPigeonNeckGeometry(): THREE.BufferGeometry {
  // Smooth bell-shaped hood/neck flowing seamlessly from torso shoulders to head base
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.02),
    new THREE.Vector2(0.092, -0.01),
    new THREE.Vector2(0.088, 0.025),
    new THREE.Vector2(0.072, 0.065),
    new THREE.Vector2(0.058, 0.105),
    new THREE.Vector2(0.052, 0.135),
    new THREE.Vector2(0.0, 0.145),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(0.92, 1.0, 1.08);
  return ensureOutwardVolume(geo);
}

function buildWingCovertGeometry(side: 1 | -1): THREE.BufferGeometry {
  // Curved teardrop inner wing (shoulder → elbow) extruded cleanly with beveled edge
  const s = new THREE.Shape();
  s.moveTo(0, 0.055);
  s.quadraticCurveTo(side * 0.06, 0.068, side * 0.135, 0.036); // rounded leading edge
  s.lineTo(side * 0.14, -0.078); // elbow hinge seam
  s.quadraticCurveTo(side * 0.095, -0.105, side * 0.055, -0.088); // scalloped rear edge
  s.quadraticCurveTo(side * 0.025, -0.096, 0, -0.072);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -0.011);
  geo.rotateX(-Math.PI / 2); // Lie flat in XZ wing plane (+X left, -Z back)
  geo.computeVertexNormals();
  return geo;
}

function buildWingSecondaryGeometry(side: 1 | -1): THREE.BufferGeometry {
  // Mid-wing secondary panel (elbow → wrist) with subtle scalloped trailing edge
  const s = new THREE.Shape();
  s.moveTo(0, 0.048);
  s.quadraticCurveTo(side * 0.075, 0.055, side * 0.145, 0.026);
  s.lineTo(side * 0.145, -0.095);
  // 4 soft feather scallops along rear trailing edge
  s.quadraticCurveTo(side * 0.125, -0.118, side * 0.108, -0.096);
  s.quadraticCurveTo(side * 0.088, -0.116, side * 0.072, -0.094);
  s.quadraticCurveTo(side * 0.052, -0.112, side * 0.034, -0.092);
  s.quadraticCurveTo(side * 0.018, -0.108, 0, -0.084);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.007);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildScallopedBarGeometry(side: 1 | -1): THREE.BufferGeometry {
  // Crisp black scalloped secondary subterminal band matching reference image
  const s = new THREE.Shape();
  s.moveTo(0, -0.068);
  s.lineTo(side * 0.142, -0.076);
  s.lineTo(side * 0.142, -0.104);
  s.quadraticCurveTo(side * 0.125, -0.126, side * 0.108, -0.102);
  s.quadraticCurveTo(side * 0.088, -0.124, side * 0.072, -0.10);
  s.quadraticCurveTo(side * 0.052, -0.12, side * 0.034, -0.098);
  s.quadraticCurveTo(side * 0.018, -0.114, 0, -0.09);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.016,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.008);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildPrimaryFeatherGeometry(length: number, width: number): THREE.BufferGeometry {
  // Rounded blade-shaped primary flight feather
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(-width * 0.65, length * 0.35, -width * 0.42, length * 0.85);
  s.quadraticCurveTo(0, length * 1.06, width * 0.42, length * 0.85);
  s.quadraticCurveTo(width * 0.65, length * 0.35, 0, 0);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.006,
    bevelEnabled: false,
    curveSegments: 7,
  });
  geo.translate(0, 0, -0.003);
  geo.rotateX(-Math.PI / 2); // Points along -Z so -side*angle fans cleanly outward along ±X
  geo.computeVertexNormals();
  return geo;
}

function buildTailFeatherGeometry(length: number, width: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-width * 0.35, 0);
  s.lineTo(-width * 0.5, length * 0.86);
  s.quadraticCurveTo(0, length * 1.04, width * 0.5, length * 0.86);
  s.lineTo(width * 0.35, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.006,
    bevelEnabled: false,
    curveSegments: 6,
  });
  geo.translate(0, 0, -0.003);
  geo.rotateX(-Math.PI / 2); // Extends along -Z
  geo.computeVertexNormals();
  return geo;
}

function buildHumanTorsoGeometry(): THREE.BufferGeometry {
  // Sculpted shirt torso with broad shoulders, subtle chest, tapered waist, and flared hem
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.26), // bottom closure
    new THREE.Vector2(0.185, -0.245), // hem flare
    new THREE.Vector2(0.172, -0.14), // lower waist
    new THREE.Vector2(0.168, -0.04), // natural waist
    new THREE.Vector2(0.194, 0.10), // ribcage
    new THREE.Vector2(0.222, 0.215), // broad chest/shoulders
    new THREE.Vector2(0.185, 0.285), // trapezius slope
    new THREE.Vector2(0.088, 0.31), // neck opening
    new THREE.Vector2(0.0, 0.315),
  ];
  const geo = new THREE.LatheGeometry(pts, 22);
  geo.scale(1.06, 1.0, 0.72);
  return ensureOutwardVolume(geo);
}

function buildLungiDrapeGeometry(): THREE.BufferGeometry {
  // Softly gathered Bangladeshi lungi with vertical pleated fold ripples
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.08),
    new THREE.Vector2(0.215, 0.08),
    new THREE.Vector2(0.225, 0.24),
    new THREE.Vector2(0.212, 0.42),
    new THREE.Vector2(0.192, 0.58),
    new THREE.Vector2(0.182, 0.76),
    new THREE.Vector2(0.194, 0.82), // folded waist knot roll
    new THREE.Vector2(0.165, 0.84),
    new THREE.Vector2(0.0, 0.84),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.05) {
      const ang = Math.atan2(z, x);
      const foldAmp = clamp01(1 - (y - 0.08) / 0.76) * 0.014 + 0.004;
      const pleat = 1 + (Math.sin(ang * 9) * 0.65 + Math.cos(ang * 5 + 0.4) * 0.35) * (foldAmp / r);
      pos.setXYZ(i, x * pleat * 1.04, y, z * pleat * 0.82);
    }
  }
  return ensureOutwardVolume(geo);
}

function buildHumanHeadGeometry(): THREE.BufferGeometry {
  // Subtle sculpted head with softer jawline/chin taper and flatter temples
  const geo = new THREE.SphereGeometry(0.162, 20, 16);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let sx = 0.90;
    let sy = 1.08;
    let sz = 0.96;
    if (y < 0) {
      // Taper jaw smoothly downward toward chin
      const jawT = clamp01(-y / 0.162);
      sx *= 1 - jawT * 0.24;
      sz *= 1 - jawT * 0.12;
      if (z > 0.02) sz *= 1 + (1 - jawT) * 0.06; // subtle cheekbones
    }
    pos.setXYZ(i, x * sx, y * sy, z * sz);
  }
  geo.computeVertexNormals();
  return geo;
}

type PlumageId = 'white' | 'grey' | 'brown' | 'grey-piebald' | 'white-fantail';

interface WingRig {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  tip: THREE.Group;
  tapeGroup: THREE.Group;
  side: 1 | -1;
}

interface PigeonRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  wingL: WingRig;
  wingR: WingRig;
  tailPivot: THREE.Group;
  tailFeathers: THREE.Mesh[];
  legsStand: THREE.Group;
  legsFlight: THREE.Group;
  plumage: PlumageId;
  homePos: THREE.Vector3;
  homeYaw: number;
  seed: number;
}

interface HumanRig {
  group: THREE.Group;
  torsoPivot: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  forearmL: THREE.Group;
  forearmR: THREE.Group;
  legsTrousers: THREE.Group;
  legsLungi: THREE.Group;
  shirtMat: THREE.MeshStandardMaterial;
}

// =============================================================================
// MAIN FACTORY
// =============================================================================
export function createRooftopPigeonFarm(
  initialConfig: RooftopPigeonFarmConfig
): RooftopPigeonFarmController {
  const root = new THREE.Group();
  root.name = 'RooftopPigeonFarm_Root';

  const disposableTextures: THREE.Texture[] = [];
  const regTex = (t: THREE.CanvasTexture | null): THREE.CanvasTexture | null => {
    if (t) disposableTextures.push(t);
    return t;
  };

  // --- Shared Procedural Textures ---
  const concreteTex = regTex(
    makeCanvasTexture(
      512,
      (ctx, s) => {
        ctx.fillStyle = '#D7DCE0';
        ctx.fillRect(0, 0, s, s);
        const rng = seededRandom(101);
        for (let i = 0; i < 1600; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(130,145,158,0.14)';
          ctx.fillRect(rng() * s, rng() * s, 2 + rng() * 14, 2 + rng() * 14);
        }
        ctx.strokeStyle = 'rgba(120,136,150,0.26)';
        ctx.lineWidth = 3;
        for (let g = 0; g <= 4; g++) {
          const p = (g / 4) * s;
          ctx.beginPath();
          ctx.moveTo(p, 0);
          ctx.lineTo(p, s);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, p);
          ctx.lineTo(s, p);
          ctx.stroke();
        }
      },
      3,
      3
    )
  );

  const woodTex = regTex(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#C99663';
        ctx.fillRect(0, 0, s, s);
        const rng = seededRandom(202);
        for (let i = 0; i < 110; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(120,74,34,0.17)' : 'rgba(248,216,172,0.13)';
          ctx.fillRect(0, rng() * s, s, 1 + rng() * 4);
        }
        ctx.strokeStyle = 'rgba(84,52,24,0.28)';
        ctx.lineWidth = 2;
        for (let p = 1; p < 5; p++) {
          ctx.beginPath();
          ctx.moveTo(0, (p / 5) * s);
          ctx.lineTo(s, (p / 5) * s);
          ctx.stroke();
        }
      },
      1,
      1
    )
  );

  const wireMeshTex = regTex(
    makeCanvasTexture(
      128,
      (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        ctx.strokeStyle = '#566673';
        ctx.lineWidth = 2.6;
        const step = s / 8;
        for (let i = 0; i <= 8; i++) {
          ctx.beginPath();
          ctx.moveTo(i * step, 0);
          ctx.lineTo(i * step, s);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i * step);
          ctx.lineTo(s, i * step);
          ctx.stroke();
        }
      },
      3,
      2
    )
  );

  const featherTex = regTex(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, s, s);
        // Subtle scalloped feather rows & soft barb shading (multiplies cleanly with material color)
        for (let row = 0; row < 8; row++) {
          const y = (row / 8) * s;
          const off = (row % 2) * (s / 12);
          ctx.strokeStyle = 'rgba(70,84,96,0.14)';
          ctx.lineWidth = 2;
          for (let col = -1; col < 7; col++) {
            const x = col * (s / 6) + off;
            ctx.beginPath();
            ctx.arc(x, y, s / 11, 0.15 * Math.PI, 0.85 * Math.PI);
            ctx.stroke();
          }
        }
      },
      1,
      1
    )
  );

  const fabricFoldTex = regTex(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, s, s);
        // Soft vertical cloth drape folds + faint cotton weave
        for (let i = 0; i < 6; i++) {
          const cx = (i + 0.5) * (s / 6);
          const g = ctx.createLinearGradient(cx - 22, 0, cx + 22, 0);
          g.addColorStop(0, 'rgba(0,0,0,0)');
          g.addColorStop(0.45, 'rgba(15,25,35,0.10)');
          g.addColorStop(0.65, 'rgba(255,255,255,0.08)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(cx - 22, 0, 44, s);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.04)';
        for (let y = 0; y < s; y += 8) {
          ctx.fillRect(0, y, s, 1);
        }
        // Subtle horizontal waist/hem fold
        const hem = ctx.createLinearGradient(0, s * 0.86, 0, s);
        hem.addColorStop(0, 'rgba(0,0,0,0)');
        hem.addColorStop(1, 'rgba(0,0,0,0.16)');
        ctx.fillStyle = hem;
        ctx.fillRect(0, s * 0.86, s, s * 0.14);
      },
      1,
      1
    )
  );

  const trouserFoldTex = regTex(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, s, s);
        // Front center crease & gentle knee wrinkles
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(s * 0.48, 0, 6, s);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.arc(s * 0.5, s * (0.44 + k * 0.045), s * 0.28, 0.2 * Math.PI, 0.8 * Math.PI);
          ctx.strokeStyle = 'rgba(0,0,0,0.12)';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      },
      1,
      1
    )
  );

  const lungiTex = regTex(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#2B5B78';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#E8EDF2';
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(i * 64, 0, 7, s);
          ctx.fillRect(0, i * 64, s, 7);
        }
        ctx.fillStyle = '#D95D42';
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(i * 64 + 28, 0, 5, s);
          ctx.fillRect(0, i * 64 + 28, s, 4);
        }
        // Subtle vertical drape shading
        for (let i = 0; i < 8; i++) {
          const g = ctx.createLinearGradient(i * 32, 0, i * 32 + 32, 0);
          g.addColorStop(0, 'rgba(0,0,0,0.12)');
          g.addColorStop(0.5, 'rgba(255,255,255,0.06)');
          g.addColorStop(1, 'rgba(0,0,0,0.12)');
          ctx.fillStyle = g;
          ctx.fillRect(i * 32, 0, 32, s);
        }
      },
      2,
      2
    )
  );

  const takaNoteTex = regTex(
    makeCanvasTexture(
      128,
      (ctx, s) => {
        ctx.fillStyle = '#4B9B6E';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = '#E8F4E5';
        ctx.lineWidth = 6;
        ctx.strokeRect(8, 12, s - 16, s - 24);
        ctx.fillStyle = '#C94E4B';
        ctx.beginPath();
        ctx.arc(s * 0.5, s * 0.5, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F6FAF5';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('৳1000', s * 0.5, s * 0.56);
      },
      1,
      1
    )
  );

  const buildingWinTex = regTex(
    makeCanvasTexture(
      256,
      (ctx, s) => {
        ctx.fillStyle = '#EFE9DD';
        ctx.fillRect(0, 0, s, s);
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < 4; c++) {
            const x = 16 + c * 60;
            const y = 16 + r * 48;
            ctx.fillStyle = '#6C97B5';
            ctx.fillRect(x, y, 36, 28);
            ctx.strokeStyle = '#D5CFC4';
            ctx.lineWidth = 3;
            ctx.strokeRect(x, y, 36, 28);
            ctx.fillStyle = '#B8A896';
            ctx.fillRect(x - 3, y + 28, 42, 4);
          }
        }
      },
      1,
      1
    )
  );

  // --- Shared Materials ---
  const concreteMat = makeMat('#DCE1E5', 0.9, 0.02, concreteTex ? { map: concreteTex } : {});
  const parapetMat = makeMat('#F2E9DC', 0.85, 0.02);
  const parapetTrimMat = makeMat('#2B8C82', 0.72, 0.05);
  const woodMat = makeMat('#C8925C', 0.82, 0.03, woodTex ? { map: woodTex } : {});
  const woodDarkMat = makeMat('#8B5B34', 0.85, 0.03);
  const unpaintedBoxMat = makeMat('#BE9B74', 0.92, 0.02);
  const roofTinMat = makeMat('#4A86A8', 0.54, 0.25);
  const wireMat = makeMat('#5F707D', 0.45, 0.35, {
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    ...(wireMeshTex ? { map: wireMeshTex } : {}),
  });
  const clayMat = makeMat('#C6653E', 0.88, 0.02);
  const strawMat = makeMat('#E6C46A', 0.92, 0.01);
  const tapeMat = makeMat('#EFE0BA', 0.88, 0.01);
  const tankBlueMat = makeMat('#1E6CA8', 0.48, 0.1);
  const skinMat = makeMat('#C88D68', 0.78, 0.02);
  const skinShadowMat = makeMat('#B47956', 0.8, 0.02);
  const hairMat = makeMat('#1C1A19', 0.84, 0.04);
  const scleraMat = makeMat('#F8FAFC', 0.35, 0.02);
  const trouserMat = makeMat(
    '#334252',
    0.86,
    0.03,
    trouserFoldTex ? { map: trouserFoldTex } : {}
  );
  const lungiMat = makeMat('#2B5B78', 0.88, 0.02, lungiTex ? { map: lungiTex } : {});
  const sandalMat = makeMat('#5E3F2C', 0.82, 0.04);
  const sandalSoleMat = makeMat('#2D231E', 0.9, 0.02);

  // --- Shared Pigeon Geometries (built once, zero waste) ---
  const sharedPigeonParts = {
    torsoGeo: buildPigeonTorsoGeometry(),
    neckGeo: buildPigeonNeckGeometry(),
    covertGeoL: buildWingCovertGeometry(1),
    covertGeoR: buildWingCovertGeometry(-1),
    secGeoL: buildWingSecondaryGeometry(1),
    secGeoR: buildWingSecondaryGeometry(-1),
    barGeoL: buildScallopedBarGeometry(1),
    barGeoR: buildScallopedBarGeometry(-1),
    primaryLongGeo: buildPrimaryFeatherGeometry(0.145, 0.03),
    primaryMedGeo: buildPrimaryFeatherGeometry(0.125, 0.028),
    tailFeatherGeo: buildTailFeatherGeometry(0.175, 0.042),
    tailBandGeo: buildTailFeatherGeometry(0.052, 0.045),
    eyeRingMat: makeMat('#F29E2E', 0.55, 0.04),
    pupilMat: makeMat('#14171C', 0.18, 0.1),
    glintMat: makeMat('#FFFFFF', 0.1, 0.0),
    beakMat: makeMat('#35373B', 0.48, 0.12),
    cereMat: makeMat('#F7F5F0', 0.7, 0.02),
    legMat: makeMat('#C85E45', 0.68, 0.02),
    wingBarMat: makeMat('#1F242A', 0.78, 0.04),
  };

  // Match attached reference pigeon colorways closely (Blue Bar slate-grey hood + bright amber eye!)
  const PLUMAGE_PALETTE: Record<
    PlumageId,
    { body: string; wing: string; tip: string; neck: string; bar: string }
  > = {
    white: {
      body: '#F7F8FA',
      wing: '#EDF0F4',
      tip: '#D6DCE3',
      neck: '#F2F4F7',
      bar: '#CBD3DC',
    },
    grey: {
      body: '#959FA8', // Sleek cool dove-grey belly & back
      wing: '#869099', // Lighter covert plane
      tip: '#1C2026', // Crisp black primary tips & tail band (matches reference!)
      neck: '#525964', // Dark charcoal-slate hood/neck (matches reference!)
      bar: '#1D2228', // Bold scalloped black wing bar
    },
    brown: {
      body: '#9C5C42',
      wing: '#844B34',
      tip: '#3E2016',
      neck: '#6C3C2A',
      bar: '#472518',
    },
    'grey-piebald': {
      body: '#ECEFF2',
      wing: '#7F8B96',
      tip: '#1F252C',
      neck: '#505863',
      bar: '#1E242B',
    },
    'white-fantail': {
      body: '#FAFBFD',
      wing: '#F2F5F8',
      tip: '#CFD6DF',
      neck: '#F3F5F8',
      bar: '#C2CAD4',
    },
  };

  // =========================================================================
  // HELPER: SCULPTED, 3-SEGMENT ARTICULATED 3D PIGEON (Matches reference sheet!)
  // =========================================================================
  function createPigeon(plumage: PlumageId, seed: number, scale = 1.0): PigeonRig {
    const pal = PLUMAGE_PALETTE[plumage];
    const bMat = makeMat(pal.body, 0.78, 0.02, featherTex ? { map: featherTex } : {});
    const wMat = makeMat(pal.wing, 0.78, 0.02, featherTex ? { map: featherTex } : {});
    const tMat = makeMat(pal.tip, 0.74, 0.04);
    const nMat = makeMat(pal.neck, 0.56, 0.14);
    const barMat = makeMat(pal.bar, 0.78, 0.04);

    const group = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.185;
    group.add(bodyPivot);

    // 1. Sculpted streamlined torso (verified outward CCW normals)
    const torso = new THREE.Mesh(sharedPigeonParts.torsoGeo, bMat);
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyPivot.add(torso);

    // Smooth dark hood chest patch merging neck into breast (matches reference silhouette)
    const chestHood = new THREE.Mesh(
      new THREE.SphereGeometry(0.106, 16, 12),
      nMat
    );
    chestHood.scale.set(0.86, 0.94, 0.88);
    chestHood.position.set(0, 0.028, 0.115);
    bodyPivot.add(chestHood);

    // 2. Sculpted Neck & Head Pivot
    const neckPivot = new THREE.Group();
    neckPivot.position.set(0, 0.032, 0.132);
    bodyPivot.add(neckPivot);

    const neckMesh = new THREE.Mesh(sharedPigeonParts.neckGeo, nMat);
    neckMesh.rotation.x = 0.24;
    neckMesh.castShadow = true;
    neckPivot.add(neckMesh);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.145, 0.048);
    neckPivot.add(headPivot);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 14), nMat);
    skull.scale.set(0.86, 0.92, 1.12);
    skull.castShadow = true;
    headPivot.add(skull);

    // Curved tapered dark upper & lower beak
    const beakUpper = new THREE.Mesh(
      new THREE.ConeGeometry(0.019, 0.068, 8),
      sharedPigeonParts.beakMat
    );
    beakUpper.rotation.x = Math.PI / 2 + 0.24;
    beakUpper.position.set(0, -0.007, 0.088);
    const beakTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.009, 0.028, 6),
      sharedPigeonParts.beakMat
    );
    beakTip.rotation.x = Math.PI / 2 + 0.56;
    beakTip.position.set(0, -0.018, 0.118);
    headPivot.add(beakUpper, beakTip);

    // Crisp white fleshy cere above beak base
    const cere = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), sharedPigeonParts.cereMat);
    cere.scale.set(1.25, 0.72, 0.92);
    cere.position.set(0, 0.011, 0.066);
    headPivot.add(cere);

    // Expressive bright amber-orange iris ring + pupil + glint (exact reference detail)
    for (const side of [-1, 1] as const) {
      const ring = new THREE.Mesh(
        new THREE.SphereGeometry(0.0175, 10, 8),
        sharedPigeonParts.eyeRingMat
      );
      ring.scale.set(0.62, 1.0, 1.0);
      ring.position.set(side * 0.052, 0.017, 0.032);
      const pupil = new THREE.Mesh(
        new THREE.SphereGeometry(0.011, 8, 6),
        sharedPigeonParts.pupilMat
      );
      pupil.scale.set(0.62, 1.0, 1.0);
      pupil.position.set(side * 0.059, 0.017, 0.034);
      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.004, 6, 5),
        sharedPigeonParts.glintMat
      );
      glint.position.set(side * 0.063, 0.022, 0.039);
      headPivot.add(ring, pupil, glint);
    }

    // 3. Layered Articulated Tail with crisp black terminal band
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, -0.008, -0.175);
    tailPivot.rotation.x = -0.1;
    const tailCount = plumage === 'white-fantail' ? 9 : 7;
    const tailFeathers: THREE.Mesh[] = [];
    for (let i = 0; i < tailCount; i++) {
      const u = (i / (tailCount - 1)) - 0.5;
      const baseSpread = plumage === 'white-fantail' ? 1.25 : 0.44;
      const feather = new THREE.Mesh(sharedPigeonParts.tailFeatherGeo, wMat);
      feather.position.set(u * 0.03, Math.abs(u) * 0.006, 0);
      feather.rotation.y = -u * baseSpread;
      // Black terminal band at tip of every tail feather (matching reference!)
      const band = new THREE.Mesh(sharedPigeonParts.tailBandGeo, tMat);
      band.position.set(0, 0.002, -0.132);
      feather.add(band);
      feather.userData.baseAngle = -u * baseSpread;
      feather.castShadow = true;
      tailPivot.add(feather);
      tailFeathers.push(feather);
    }
    bodyPivot.add(tailPivot);

    // 4. 3-Segment Articulated Wing (Shoulder -> Elbow -> Wrist/Tip with 6 splayed primary feathers + masking tape!)
    const buildWing = (side: 1 | -1): WingRig => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.088, 0.034, 0.048);

      // Segment 1: Rounded inner covert wing panel
      const covert = new THREE.Mesh(
        side === 1 ? sharedPigeonParts.covertGeoL : sharedPigeonParts.covertGeoR,
        wMat
      );
      covert.castShadow = true;
      shoulder.add(covert);

      // Upper scapular shoulder puff blending wing seamlessly into torso
      const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), wMat);
      shoulderCap.scale.set(1.25, 0.52, 1.35);
      shoulderCap.position.set(side * 0.025, 0.006, 0.005);
      shoulder.add(shoulderCap);

      // Segment 2: Elbow joint carrying scalloped secondary panel + black subterminal bar
      const elbow = new THREE.Group();
      elbow.position.set(side * 0.132, 0.002, -0.015);
      shoulder.add(elbow);

      const secondaries = new THREE.Mesh(
        side === 1 ? sharedPigeonParts.secGeoL : sharedPigeonParts.secGeoR,
        wMat
      );
      secondaries.castShadow = true;
      elbow.add(secondaries);

      const bar = new THREE.Mesh(
        side === 1 ? sharedPigeonParts.barGeoL : sharedPigeonParts.barGeoR,
        barMat
      );
      elbow.add(bar);

      // Segment 3: Wrist/Carpi joint carrying 6 curved primary flight feathers (lags 1–2 frames behind shoulder!)
      const tip = new THREE.Group();
      tip.position.set(side * 0.138, 0.0, 0.005);
      elbow.add(tip);

      for (let p = 0; p < 6; p++) {
        const frac = p / 5;
        const fGeo = p >= 3 ? sharedPigeonParts.primaryLongGeo : sharedPigeonParts.primaryMedGeo;
        const pf = new THREE.Mesh(fGeo, p >= 2 ? tMat : wMat);
        // Right-hand Y rotation on -Z feather: -side * angle => (+side * sin(angle), 0, -cos(angle))
        const fanYaw = side * (0.55 + frac * 1.16); // inner #0 sweeps back, outer #5 leads outward/forward!
        pf.position.set(side * (0.002 + frac * 0.016), (p - 2.5) * 0.0025, -0.018 - (1 - frac) * 0.036);
        pf.rotation.set(0, -fanYaw, 0);
        pf.castShadow = true;
        if (p < 2 && (plumage === 'grey' || plumage === 'grey-piebald')) {
          pf.material = barMat;
        }
        tip.add(pf);
      }

      // Beige paper masking tape band ("Speed Breaker") wrapped around the last 3 outer primary feathers!
      const tapeGroup = new THREE.Group();
      const tapeBand = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.022, 0.042), tapeMat);
      tapeBand.position.set(side * 0.088, 0.004, -0.018);
      tapeBand.rotation.y = side * 0.25;
      tapeGroup.add(tapeBand);
      tapeGroup.visible = false;
      tip.add(tapeGroup);

      return { shoulder, elbow, tip, tapeGroup, side };
    };

    const wL = buildWing(1);
    const wR = buildWing(-1);
    bodyPivot.add(wL.shoulder, wR.shoulder);

    // 5a. Standing legs & spread 4-toe feet (flush at y = 0!)
    const legsStand = new THREE.Group();
    for (const side of [-1, 1] as const) {
      const ankleX = side * 0.044;
      const shin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.0085, 0.125, 8),
        sharedPigeonParts.legMat
      );
      shin.position.set(ankleX, 0.062, -0.012);
      legsStand.add(shin);

      // 3 forward splayed toes + 1 rear hallux
      for (const toeAng of [-0.42, 0, 0.42]) {
        const toe = new THREE.Mesh(
          new THREE.BoxGeometry(0.01, 0.009, 0.056),
          sharedPigeonParts.legMat
        );
        toe.position.set(
          ankleX + Math.sin(toeAng) * 0.026,
          0.0045,
          -0.012 + Math.cos(toeAng) * 0.028
        );
        toe.rotation.y = toeAng;
        legsStand.add(toe);
      }
      const hallux = new THREE.Mesh(
        new THREE.BoxGeometry(0.01, 0.009, 0.034),
        sharedPigeonParts.legMat
      );
      hallux.position.set(ankleX, 0.0045, -0.03);
      legsStand.add(hallux);
    }
    group.add(legsStand);

    // 5b. Flight tucked legs with curled orange-red toes (exact match to reference sprite sheet!)
    const legsFlight = new THREE.Group();
    legsFlight.position.set(0, -0.088, -0.06);
    for (const side of [-1, 1] as const) {
      const fLeg = new THREE.Group();
      fLeg.position.set(side * 0.036, 0, 0);
      const tarsus = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.008, 0.078, 7),
        sharedPigeonParts.legMat
      );
      tarsus.rotation.x = Math.PI * 0.36;
      tarsus.position.set(0, -0.02, -0.028);
      // Curled C-shaped toe hooks
      const curl1 = new THREE.Mesh(
        new THREE.TorusGeometry(0.018, 0.0045, 5, 8, Math.PI * 1.15),
        sharedPigeonParts.legMat
      );
      curl1.rotation.y = Math.PI / 2;
      curl1.rotation.x = 0.6;
      curl1.position.set(0, -0.044, -0.052);
      const curl2 = curl1.clone();
      curl2.position.set(side * 0.01, -0.046, -0.042);
      fLeg.add(tarsus, curl1, curl2);
      legsFlight.add(fLeg);
    }
    legsFlight.visible = false;
    bodyPivot.add(legsFlight);

    group.scale.setScalar(scale);
    return {
      group,
      bodyPivot,
      neckPivot,
      headPivot,
      wingL: wL,
      wingR: wR,
      tailPivot,
      tailFeathers,
      legsStand,
      legsFlight,
      plumage,
      homePos: new THREE.Vector3(),
      homeYaw: 0,
      seed,
    };
  }

  // Apply 8-frame articulated flying pose to any pigeon (with flexible wingtip drag!)
  function applyFlightPose(p: PigeonRig, pose: PigeonFlightPose, inFlight = true) {
    p.legsStand.visible = !inFlight;
    p.legsFlight.visible = inFlight;

    if (inFlight) {
      // Legs angle down/dangling during takeoff, tucked cleanly backward during cruise
      p.legsFlight.rotation.x = lerp(-0.55, 0.18, pose.legTuck);
      p.bodyPivot.position.y = 0.185 + pose.bodyBob;
      p.bodyPivot.rotation.x = pose.bodyPitch;
    } else {
      p.bodyPivot.position.y = 0.185;
      p.bodyPivot.rotation.x = 0;
    }

    // Fan tail wider during takeoff, streamline during cruise
    for (let i = 0; i < p.tailFeathers.length; i++) {
      const f = p.tailFeathers[i];
      const base = (f.userData.baseAngle as number) ?? 0;
      f.rotation.y = base * pose.tailFan;
    }

    // Apply 3-segment wing kinematics (Left = +1 extends along +X, Right = -1 extends along -X)
    // Right-hand Y rotation on +X: -theta sweeps FORWARD (+Z), +theta sweeps/folds BACKWARD (-Z)
    for (const w of [p.wingL, p.wingR]) {
      const s = w.side;
      // Shoulder: sweeps up/down (rotation.z), forward/back (rotation.y), pitch twist (rotation.x)
      w.shoulder.rotation.set(
        pose.shoulderTwist,
        -s * pose.shoulderSweep,
        s * pose.shoulderRoll
      );
      // Elbow: lifts first and folds backward (-Z) during upstroke recovery
      w.elbow.rotation.set(
        0,
        s * pose.elbowFold,
        s * pose.elbowLift
      );
      // Wrist/Tip: delayed 1–2 frames behind shoulder for flexible primary feathers!
      w.tip.rotation.set(
        0,
        s * pose.tipFold,
        s * pose.tipRoll
      );
    }
  }

  // Reset wings smoothly folded tightly backward against the pigeon's flanks while perched/standing
  function applyPerchedPose(p: PigeonRig) {
    p.legsStand.visible = true;
    p.legsFlight.visible = false;
    p.bodyPivot.position.y = 0.185;
    p.bodyPivot.rotation.x = 0;
    for (let i = 0; i < p.tailFeathers.length; i++) {
      const f = p.tailFeathers[i];
      f.rotation.y = (f.userData.baseAngle as number) ?? 0;
    }
    for (const w of [p.wingL, p.wingR]) {
      const s = w.side;
      w.shoulder.rotation.set(0.08, s * 1.24, -s * 0.16);
      w.elbow.rotation.set(0, s * 0.24, -s * 0.14);
      w.tip.rotation.set(0, s * 0.3, -s * 0.08);
    }
  }

  // Stylized tiny squab (baby pigeon) for clay nest macro
  function createSquab(scale = 1.0, healthy = true): THREE.Group {
    const g = new THREE.Group();
    const downColor = healthy ? '#E9C39D' : '#D5B096';
    const mat = makeMat(downColor, 0.9, 0.01);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), mat);
    body.scale.set(0.95, 0.85, 1.25);
    body.position.y = 0.055;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), mat);
    head.position.set(0, 0.105, 0.068);
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.015, 0.045, 6),
      makeMat('#CFA27E', 0.72, 0.02)
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.102, 0.115);
    const eyeMat = makeMat('#1D1B1C', 0.3, 0.05);
    for (const s of [-1, 1] as const) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), eyeMat);
      e.position.set(s * 0.032, 0.115, 0.095);
      g.add(e);
    }
    const tuftMat = makeMat('#F3DC96', 0.95, 0.0);
    for (let i = 0; i < 4; i++) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.035, 5), tuftMat);
      t.position.set((i - 1.5) * 0.026, 0.115, -0.02 + (i % 2) * 0.03);
      g.add(t);
    }
    g.add(body, head, beak);
    g.scale.setScalar(scale);
    return g;
  }

  // =========================================================================
  // HELPER: DETAILED BANGLADESHI FARMER / BUYER CHARACTER (Natural anatomy & folds!)
  // =========================================================================
  function createHuman(shirtHex: string, hasLungi = false, hasMustache = false): HumanRig {
    const group = new THREE.Group();
    const sMat = makeMat(
      shirtHex,
      0.84,
      0.02,
      fabricFoldTex ? { map: fabricFoldTex } : {}
    );
    const collarMat = makeMat(shirtHex, 0.8, 0.02);
    const buttonMat = makeMat('#F4EFE8', 0.5, 0.06);

    // 1. Legs (Sculpted tapered trousers with creases OR pleated draped plaid lungi)
    const legsTrousers = new THREE.Group();
    const legsLungi = new THREE.Group();
    for (const sx of [-0.105, 0.105]) {
      const thigh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.072, 0.38, 12),
        trouserMat
      );
      thigh.position.set(sx, 0.62, 0);
      thigh.castShadow = true;
      const shin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.056, 0.34, 12),
        trouserMat
      );
      shin.position.set(sx, 0.28, 0.008);
      shin.castShadow = true;
      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.056, 0.012, 6, 12),
        trouserMat
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(sx, 0.12, 0.008);
      const ankle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.04, 0.09, 10),
        skinMat
      );
      ankle.position.set(sx, 0.075, 0.008);

      // Detailed Bangladeshi leather sandal (chappal) seated flush at y=0
      const sandal = new THREE.Group();
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.024, 0.22), sandalSoleMat);
      sole.scale.set(1.0, 1.0, 1.0);
      sole.position.set(sx, 0.012, 0.048);
      const footTop = new THREE.Mesh(
        new THREE.SphereGeometry(0.046, 10, 8),
        skinMat
      );
      footTop.scale.set(0.95, 0.56, 1.82);
      footTop.position.set(sx, 0.036, 0.046);
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.048, 0.01, 5, 10, Math.PI),
        sandalMat
      );
      strap.position.set(sx, 0.032, 0.068);
      sandal.add(sole, footTop, strap);

      legsTrousers.add(thigh, shin, cuff, ankle, sandal);
      legsLungi.add(ankle.clone(), sandal.clone());
    }

    // Hip belt / waist band on trousers
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.186, 0.19, 0.048, 18),
      makeMat('#3D2E25', 0.72, 0.08)
    );
    belt.scale.set(1.04, 1.0, 0.72);
    belt.position.y = 0.805;
    legsTrousers.add(belt);

    // Sculpted pleated plaid lungi
    const lungiDrape = new THREE.Mesh(buildLungiDrapeGeometry(), lungiMat);
    lungiDrape.castShadow = true;
    lungiDrape.receiveShadow = true;
    const lungiKnot = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8),
      lungiMat
    );
    lungiKnot.scale.set(1.2, 0.85, 0.7);
    lungiKnot.position.set(0.05, 0.80, 0.145);
    legsLungi.add(lungiDrape, lungiKnot);

    legsTrousers.visible = !hasLungi;
    legsLungi.visible = hasLungi;
    group.add(legsTrousers, legsLungi);

    // 2. Sculpted Torso with Shirt Collar, Placket & Buttons
    const torsoPivot = new THREE.Group();
    torsoPivot.position.y = 1.08;
    group.add(torsoPivot);

    const torso = new THREE.Mesh(buildHumanTorsoGeometry(), sMat);
    torso.castShadow = true;
    torso.receiveShadow = true;
    torsoPivot.add(torso);

    // Polo / shirt folded collar
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.086, 0.022, 8, 18),
      collarMat
    );
    collar.rotation.x = Math.PI / 2 + 0.16;
    collar.scale.set(1.04, 0.94, 1.15);
    collar.position.set(0, 0.305, 0.008);
    torsoPivot.add(collar);

    // Front button placket + 3 crisp buttons
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.22, 0.018), collarMat);
    placket.position.set(0, 0.195, 0.155);
    torsoPivot.add(placket);
    for (let b = 0; b < 3; b++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), buttonMat);
      btn.position.set(0, 0.255 - b * 0.055, 0.166);
      torsoPivot.add(btn);
    }

    // Subtle chest pocket
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.08, 0.014), collarMat);
    pocket.position.set(0.085, 0.135, 0.15);
    pocket.rotation.y = 0.24;
    torsoPivot.add(pocket);

    // 3. Sculpted Head with Distinct Facial Features & Layered Hair
    const head = new THREE.Group();
    head.position.set(0, 0.48, 0.012);
    torsoPivot.add(head);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.076, 0.14, 12), skinShadowMat);
    neck.position.set(0, -0.15, -0.005);
    head.add(neck);

    const skull = new THREE.Mesh(buildHumanHeadGeometry(), skinMat);
    skull.castShadow = true;
    head.add(skull);

    // Ears
    for (const side of [-1, 1] as const) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), skinShadowMat);
      ear.scale.set(0.45, 1.05, 0.72);
      ear.position.set(side * 0.144, 0.005, -0.01);
      head.add(ear);
    }

    // Sculpted nose bridge
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.068, 7), skinShadowMat);
    nose.rotation.x = Math.PI * 0.16;
    nose.scale.set(0.85, 1.0, 1.15);
    nose.position.set(0, 0.005, 0.156);
    head.add(nose);

    // Expressive eyes (white sclera + dark iris + brow ridge)
    const eyeIrisMat = makeMat('#1C1A19', 0.22, 0.08);
    for (const ex of [-0.052, 0.052]) {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), scleraMat);
      sclera.scale.set(1.1, 0.78, 0.55);
      sclera.position.set(ex, 0.032, 0.142);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 7), eyeIrisMat);
      iris.position.set(ex, 0.032, 0.152);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.016), hairMat);
      brow.position.set(ex, 0.064, 0.145);
      brow.rotation.z = ex < 0 ? 0.08 : -0.08;
      head.add(sclera, iris, brow);
    }

    // Warm friendly smile (plus optional mustache for local buyer)
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.036, 0.008, 6, 12, Math.PI),
      makeMat('#823E34', 0.72, 0.02)
    );
    smile.position.set(0, -0.052, 0.138);
    smile.rotation.z = Math.PI;
    head.add(smile);

    if (hasMustache) {
      const stache = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.015, 0.02), hairMat);
      stache.position.set(0, -0.03, 0.148);
      head.add(stache);
    }

    // Layered sculpted hair cap + swept front fringe + sideburns
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.168, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hairCap.scale.set(0.93, 1.04, 1.0);
    hairCap.position.set(0, 0.028, -0.015);
    hairCap.rotation.x = -0.22;
    const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), hairMat);
    fringe.scale.set(1.45, 0.45, 0.68);
    fringe.position.set(-0.02, 0.132, 0.088);
    fringe.rotation.set(0.28, 0.18, -0.18);
    head.add(hairCap, fringe);

    for (const side of [-1, 1] as const) {
      const burn = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.075, 0.042), hairMat);
      burn.position.set(side * 0.138, 0.025, 0.032);
      head.add(burn);
    }

    // 4. Articulated Two-Segment Arms with Rolled Cuff & Sculpted Hand
    const buildArm = (side: 1 | -1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.255, 0.225, 0);

      const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), sMat);
      const upperSleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.062, 0.21, 12),
        sMat
      );
      upperSleeve.position.y = -0.105;
      upperSleeve.castShadow = true;
      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.062, 0.013, 6, 12),
        collarMat
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.205;

      const forearm = new THREE.Group();
      forearm.position.set(0, -0.21, 0);
      const foreMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.042, 0.26, 10),
        skinMat
      );
      foreMesh.position.y = -0.13;
      foreMesh.castShadow = true;

      // Sculpted palm + thumb
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.078, 0.032), skinMat);
      palm.position.set(0, -0.285, 0.008);
      const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.052, 0.024), skinMat);
      fingers.position.set(0, -0.335, 0.016);
      fingers.rotation.x = -0.25;
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.032, 4, 6), skinMat);
      thumb.position.set(-side * 0.034, -0.28, 0.018);
      thumb.rotation.z = side * 0.45;
      forearm.add(foreMesh, palm, fingers, thumb);

      shoulder.add(shoulderBall, upperSleeve, cuff, forearm);
      return { shoulder, forearm };
    };
    const armL = buildArm(1);
    const armR = buildArm(-1);
    torsoPivot.add(armL.shoulder, armR.shoulder);

    return {
      group,
      torsoPivot,
      head,
      armL: armL.shoulder,
      armR: armR.shoulder,
      forearmL: armL.forearm,
      forearmR: armR.forearm,
      legsTrousers,
      legsLungi,
      shirtMat: sMat,
    };
  }

  // =========================================================================
  // 1. SKY, CLOUDS & DHAKA RESIDENTIAL BUILDING + CITYSCAPE
  // =========================================================================
  const skyDomeMat = new THREE.MeshBasicMaterial({ color: '#78CAF4', side: THREE.BackSide });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 16), skyDomeMat);
  skyDome.name = 'Sky_Dome';
  root.add(skyDome);

  const cloudGroup = new THREE.Group();
  cloudGroup.name = 'Sky_Clouds';
  const cloudMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.92 });
  const cloudRng = seededRandom(55);
  for (let i = 0; i < 12; i++) {
    const cg = new THREE.Group();
    const n = 3 + (i % 3);
    for (let j = 0; j < n; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1.8 + cloudRng() * 1.4, 10, 8), cloudMat);
      puff.scale.set(1.3, 0.65, 0.9);
      puff.position.set((j - n / 2) * 1.8, (j % 2) * 0.45, 0);
      cg.add(puff);
    }
    cg.position.set((cloudRng() - 0.5) * 90, 17 + cloudRng() * 10, -28 - cloudRng() * 35);
    cloudGroup.add(cg);
  }
  root.add(cloudGroup);

  const ROOF_W = 15.0;
  const ROOF_D = 12.0;
  const buildingBody = new THREE.Mesh(
    new THREE.BoxGeometry(ROOF_W + 0.3, 18.0, ROOF_D + 0.3),
    makeMat('#E6DDD0', 0.88, 0.02, buildingWinTex ? { map: buildingWinTex } : {})
  );
  buildingBody.position.set(0, -9.1, 0);
  buildingBody.receiveShadow = true;
  root.add(buildingBody);

  const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(ROOF_W, 0.24, ROOF_D), concreteMat);
  roofSlab.position.set(0, -0.12, 0);
  roofSlab.receiveShadow = true;
  roofSlab.name = 'Dhaka_RooftopSlab';
  root.add(roofSlab);

  const pH = 0.88;
  const pT = 0.24;
  for (const [x, z, w, d] of [
    [0, -ROOF_D / 2 + pT / 2, ROOF_W, pT],
    [0, ROOF_D / 2 - pT / 2, ROOF_W, pT],
    [-ROOF_W / 2 + pT / 2, 0, pT, ROOF_D],
    [ROOF_W / 2 - pT / 2, 0, pT, ROOF_D],
  ] as Array<[number, number, number, number]>) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, pH, d), parapetMat);
    wall.position.set(x, pH / 2, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.09, d + 0.06), parapetTrimMat);
    cap.position.set(x, pH + 0.045, z);
    root.add(wall, cap);
  }

  // Concrete Staircase House (সিঁড়ি ঘর) + Overhead Blue Water Tank (back-left)
  const stairGroup = new THREE.Group();
  stairGroup.name = 'Dhaka_StairRoom';
  stairGroup.position.set(-5.2, 0, -3.9);
  const stairBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.75, 2.8), parapetMat);
  stairBody.position.y = 1.375;
  stairBody.castShadow = true;
  stairBody.receiveShadow = true;
  const stairCap = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.16, 3.05), makeMat('#CBD3DA', 0.86, 0.03));
  stairCap.position.y = 2.83;
  const stairDoor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.95, 0.08), makeMat('#3C6E71', 0.68, 0.12));
  stairDoor.position.set(0.35, 0.975, 1.42);
  const tankStand = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.5), makeMat('#9AA5AE', 0.8, 0.08));
  tankStand.position.set(-0.35, 3.18, -0.2);
  const waterTank = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.35, 16), tankBlueMat);
  waterTank.position.set(-0.35, 4.12, -0.2);
  waterTank.castShadow = true;
  const tankLid = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 12), makeMat('#165282', 0.45, 0.12));
  tankLid.position.set(-0.35, 4.84, -0.2);
  stairGroup.add(stairBody, stairCap, stairDoor, tankStand, waterTank, tankLid);
  root.add(stairGroup);

  // Surrounding Dhaka Cityscape Buildings
  const cityGroup = new THREE.Group();
  cityGroup.name = 'Dhaka_Cityscape';
  const cityColors = ['#E8C9B5', '#D9E4E8', '#F2E5CF', '#C9D9C8', '#DFC9D2', '#CEDCE8', '#E9D6B0'];
  const cityRng = seededRandom(777);
  for (let i = 0; i < 34; i++) {
    const ang = (i / 34) * Math.PI * 2 + (cityRng() - 0.5) * 0.15;
    const dist = 20 + cityRng() * 28;
    const bx = Math.cos(ang) * dist;
    const bz = Math.sin(ang) * dist;
    const bw = 5 + cityRng() * 5.5;
    const bd = 5 + cityRng() * 5.5;
    const bh = 12 + cityRng() * 20;
    const bm = makeMat(
      cityColors[i % cityColors.length],
      0.9,
      0.02,
      buildingWinTex ? { map: buildingWinTex } : {}
    );
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bm);
    b.position.set(bx, bh / 2 - 14.0, bz);
    cityGroup.add(b);
    if (i % 3 === 0) {
      const miniTank = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.0, 10), tankBlueMat);
      miniTank.position.set(bx + bw * 0.2, bh - 13.5, bz);
      cityGroup.add(miniTank);
    }
  }
  root.add(cityGroup);

  // =========================================================================
  // 2. ROOFTOP POTTED PLANT GARDEN (18 lush multi-part terracotta pots!)
  // =========================================================================
  const gardenGroup = new THREE.Group();
  gardenGroup.name = 'Rooftop_Garden';
  const plantCoords: Array<[number, number, string, number]> = [
    [-6.1, 4.6, '#4DA246', 1.1],
    [-5.1, 4.8, '#E05B7F', 0.95],
    [-4.1, 4.6, '#55B34A', 1.0],
    [-6.3, 3.3, '#3D9140', 1.15],
    [-6.2, 1.9, '#F29F3D', 0.85],
    [-6.1, 0.4, '#4DA246', 1.05],
    [6.1, 4.6, '#52A94B', 1.05],
    [5.1, 4.8, '#E86A8A', 0.95],
    [6.2, 3.1, '#449940', 1.1],
    [6.1, 1.7, '#F4B03E', 0.9],
    [6.1, -0.3, '#4DA246', 1.0],
    [6.0, -2.0, '#5BB54E', 1.12],
    [5.9, -4.1, '#3D9140', 1.2],
    [4.4, -4.8, '#E56377', 0.92],
    [2.4, -4.9, '#4DA246', 1.05],
    [-1.0, -4.9, '#5BB54E', 1.0],
    [-2.7, -4.7, '#F0A43B', 0.88],
    [0.6, -4.9, '#3E9442', 1.08],
  ];
  const soilDarkMat = makeMat('#6A4A35', 0.95, 0.01);
  for (let i = 0; i < plantCoords.length; i++) {
    const [px, pz, leafHex, sc] = plantCoords[i];
    const potGroup = new THREE.Group();
    potGroup.position.set(px, 0, pz);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.48, 12), clayMat);
    pot.position.y = 0.24;
    pot.castShadow = true;
    pot.receiveShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 14), clayMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.47;
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.28, 10), soilDarkMat);
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.45;
    potGroup.add(pot, rim, soil);

    const leafMat = makeMat(leafHex, 0.78, 0.02);
    const stemMat = makeMat('#487D36', 0.84, 0.02);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.042, 0.46 * sc, 7), stemMat);
    stem.position.y = 0.62 * sc;
    potGroup.add(stem);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + i * 0.6;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2 * sc, 1), leafMat);
      puff.scale.set(1.0, 0.82, 1.0);
      puff.position.set(Math.cos(a) * 0.16 * sc, (0.76 + (k % 2) * 0.16) * sc, Math.sin(a) * 0.16 * sc);
      puff.castShadow = true;
      potGroup.add(puff);
    }
    gardenGroup.add(potGroup);
  }
  root.add(gardenGroup);

  // =========================================================================
  // 3. COMPACT, HUMAN-SCALE WOODEN-AND-WIRE PIGEON LOFT (2.65m × 1.32m × 1.05m!)
  // =========================================================================
  const mainLoft = new THREE.Group();
  mainLoft.name = 'Loft_Main';
  const LOFT_X = -0.35;
  const LOFT_Z = -1.65;
  mainLoft.position.set(LOFT_X, 0, LOFT_Z);
  root.add(mainLoft);

  const lW = 2.65;
  const lH = 1.28;
  const lD = 1.05;
  const floorY = 0.46; // Total roof peak ~1.84m — natural human chest-to-head reach!

  for (const lx of [-lW / 2 + 0.08, lW / 2 - 0.08]) {
    for (const lz of [-lD / 2 + 0.08, lD / 2 - 0.08]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.085, floorY, 0.085), woodDarkMat);
      leg.position.set(lx, floorY / 2, lz);
      leg.castShadow = true;
      mainLoft.add(leg);
    }
  }
  // Cross brace bars between legs for realistic carpentry
  const braceBack = new THREE.Mesh(new THREE.BoxGeometry(lW - 0.12, 0.055, 0.055), woodDarkMat);
  braceBack.position.set(0, 0.18, -lD / 2 + 0.08);
  mainLoft.add(braceBack);

  const loftFloor = new THREE.Mesh(new THREE.BoxGeometry(lW, 0.055, lD), woodMat);
  loftFloor.position.y = floorY;
  loftFloor.receiveShadow = true;
  mainLoft.add(loftFloor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(lW, lH, 0.055), woodMat);
  backWall.position.set(0, floorY + lH / 2, -lD / 2 + 0.028);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  mainLoft.add(backWall);

  for (const sx of [-lW / 2 + 0.028, lW / 2 - 0.028]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.055, lH, lD), woodMat);
    sideWall.position.set(sx, floorY + lH / 2, 0);
    sideWall.castShadow = true;
    mainLoft.add(sideWall);
  }

  // Front framed wire mesh panels + crisp wooden corner trim
  const frontTopBeam = new THREE.Mesh(new THREE.BoxGeometry(lW, 0.075, 0.065), woodDarkMat);
  frontTopBeam.position.set(0, floorY + lH - 0.038, lD / 2 - 0.025);
  mainLoft.add(frontTopBeam);
  for (const sx of [-lW / 2 + 0.035, -0.44, 0.44, lW / 2 - 0.035]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, lH, 0.055), woodDarkMat);
    post.position.set(sx, floorY + lH / 2, lD / 2 - 0.025);
    mainLoft.add(post);
  }
  for (const fx of [-0.88, 0.88]) {
    const wirePanel = new THREE.Mesh(new THREE.PlaneGeometry(0.84, lH - 0.14), wireMat);
    wirePanel.position.set(fx, floorY + lH / 2 - 0.01, lD / 2 - 0.02);
    mainLoft.add(wirePanel);
  }

  // Hinged front escape door (swings open in Scene 2A!)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.42, floorY + lH / 2 - 0.01, lD / 2 - 0.02);
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.82, lH - 0.16, 0.035), wireMat);
  doorFrame.position.x = 0.41;
  const doorEdgeL = new THREE.Mesh(new THREE.BoxGeometry(0.042, lH - 0.12, 0.048), woodDarkMat);
  doorEdgeL.position.x = 0.02;
  const doorEdgeR = new THREE.Mesh(new THREE.BoxGeometry(0.042, lH - 0.12, 0.048), woodDarkMat);
  doorEdgeR.position.x = 0.8;
  doorPivot.add(doorFrame, doorEdgeL, doorEdgeR);
  mainLoft.add(doorPivot);

  // Slanted corrugated tin roof on compact loft
  const loftRoof = new THREE.Mesh(new THREE.BoxGeometry(lW + 0.36, 0.055, lD + 0.36), roofTinMat);
  loftRoof.position.set(0, floorY + lH + 0.07, 0.04);
  loftRoof.rotation.x = 0.14;
  loftRoof.castShadow = true;
  mainLoft.add(loftRoof);

  // Two compact interior perch shelves & clay nests with tiny squabs
  for (let row = 0; row < 2; row++) {
    const sy = floorY + 0.42 + row * 0.44;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(lW - 0.14, 0.04, 0.38), woodDarkMat);
    shelf.position.set(0, sy, -lD / 2 + 0.22);
    mainLoft.add(shelf);
    for (let c = 0; c < 4; c++) {
      const nx = -0.92 + c * 0.61;
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, 0.095, 0.075, 12, 1, true),
        makeMat('#C6653E', 0.86, 0.02, { side: THREE.DoubleSide })
      );
      bowl.position.set(nx, sy + 0.058, -lD / 2 + 0.23);
      const strawPad = new THREE.Mesh(new THREE.CircleGeometry(0.115, 10), strawMat);
      strawPad.rotation.x = -Math.PI / 2;
      strawPad.position.set(nx, sy + 0.035, -lD / 2 + 0.23);
      mainLoft.add(bowl, strawPad);
      if ((row + c) % 2 === 0) {
        const sq = createSquab(0.56, true);
        sq.position.set(nx - 0.038, sy + 0.035, -lD / 2 + 0.23);
        const sq2 = createSquab(0.52, true);
        sq2.position.set(nx + 0.042, sy + 0.035, -lD / 2 + 0.24);
        mainLoft.add(sq, sq2);
      }
    }
  }

  // Compact landing ledge outside main loft
  const landingLedge = new THREE.Mesh(new THREE.BoxGeometry(lW - 0.12, 0.045, 0.26), woodMat);
  landingLedge.position.set(0, floorY + 0.015, lD / 2 + 0.13);
  landingLedge.castShadow = true;
  mainLoft.add(landingLedge);

  // 20 Healthy Pigeons (scaled realistically relative to the 1.65m human!)
  const flockGroup = new THREE.Group();
  flockGroup.name = 'Flock_20Pigeons';
  root.add(flockGroup);
  const flockPigeons: PigeonRig[] = [];
  const plumageCycle: PlumageId[] = [
    'grey', 'white', 'brown', 'grey-piebald', 'grey',
    'brown', 'white-fantail', 'grey', 'white', 'brown',
    'grey', 'white', 'grey-piebald', 'brown', 'white',
    'grey', 'brown', 'white', 'grey-piebald', 'white-fantail',
  ];
  const fRng = seededRandom(888);
  for (let i = 0; i < 20; i++) {
    const pig = createPigeon(plumageCycle[i], i * 2.13, 0.72 + fRng() * 0.1);
    let hx = 0;
    let hy = 0;
    let hz = 0;
    let yaw = (fRng() - 0.5) * 0.8;
    if (i < 6) {
      // On rooftop concrete near loft front (pecking/cooing)
      hx = LOFT_X - 1.15 + i * 0.46 + (fRng() - 0.5) * 0.14;
      hy = 0;
      hz = LOFT_Z + 1.05 + (i % 2) * 0.48;
      yaw = (fRng() - 0.5) * 1.4;
    } else if (i < 11) {
      // On landing ledge
      hx = LOFT_X - 0.96 + (i - 6) * 0.48;
      hy = floorY + 0.036;
      hz = LOFT_Z + lD / 2 + 0.13;
      yaw = (fRng() - 0.5) * 0.45;
    } else if (i < 15) {
      // Inside lower shelf
      hx = LOFT_X - 0.92 + (i - 11) * 0.61;
      hy = floorY + 0.44;
      hz = LOFT_Z - lD / 2 + 0.23;
      yaw = (fRng() - 0.5) * 0.4;
    } else if (i < 18) {
      // Inside upper shelf
      hx = LOFT_X - 0.62 + (i - 15) * 0.61;
      hy = floorY + 0.88;
      hz = LOFT_Z - lD / 2 + 0.23;
      yaw = (fRng() - 0.5) * 0.4;
    } else {
      // Perched atop the slanted tin roof!
      hx = LOFT_X - 0.55 + (i - 18) * 1.1;
      hy = floorY + lH + 0.105;
      hz = LOFT_Z + 0.02;
      yaw = (fRng() - 0.5) * 0.6;
    }
    pig.homePos.set(hx, hy, hz);
    pig.homeYaw = yaw;
    pig.group.position.copy(pig.homePos);
    pig.group.rotation.y = yaw;
    applyPerchedPose(pig);
    flockGroup.add(pig.group);
    flockPigeons.push(pig);
  }

  // =========================================================================
  // 4. SCENE 2B HERO: WING-TAPE "SPEED BREAKER" STATION (left foreground)
  // =========================================================================
  const wingTapeHero = new THREE.Group();
  wingTapeHero.name = 'Scene2_WingTapeDemo';
  wingTapeHero.position.set(-4.1, 0, 2.25);
  root.add(wingTapeHero);

  const demoTable = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.065, 0.78), woodMat);
  demoTable.position.y = 0.84;
  demoTable.castShadow = true;
  for (const [tx, tz] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]] as Array<[number, number]>) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.84, 0.065), woodDarkMat);
    tl.position.set(tx, 0.42, tz);
    wingTapeHero.add(tl);
  }
  wingTapeHero.add(demoTable);

  // Hero Blue Bar pigeon matching attached reference image!
  const tapedPigeon = createPigeon('grey', 42, 1.05);
  tapedPigeon.group.position.set(0, 0.875, 0);
  tapedPigeon.group.rotation.y = 0.95;
  tapedPigeon.wingL.tapeGroup.visible = true;
  tapedPigeon.wingR.tapeGroup.visible = true;
  wingTapeHero.add(tapedPigeon.group);

  const tapeRoll = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.025, 8, 18), tapeMat);
  tapeRoll.rotation.x = Math.PI / 2;
  tapeRoll.position.set(0.38, 0.895, 0.2);
  wingTapeHero.add(tapeRoll);

  // =========================================================================
  // 5. SCENE 3 HERO: DUMMY EGG TRICK — MACRO CLAY NEST (center-right foreground)
  // =========================================================================
  const nestMacro = new THREE.Group();
  nestMacro.name = 'Scene3_DummyEggNest';
  nestMacro.position.set(2.85, 0, 2.25);
  root.add(nestMacro);

  const nestStand = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 0.95), woodMat);
  nestStand.position.y = 0.425;
  nestStand.castShadow = true;
  nestStand.receiveShadow = true;
  nestMacro.add(nestStand);

  const macroBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.25, 0.2, 20, 1, true),
    makeMat('#C8633C', 0.86, 0.02, { side: THREE.DoubleSide })
  );
  macroBowl.position.y = 0.95;
  macroBowl.castShadow = true;
  const macroRim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.026, 8, 22), clayMat);
  macroRim.rotation.x = Math.PI / 2;
  macroRim.position.y = 1.05;
  const macroStraw = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.27, 0.08, 18), strawMat);
  macroStraw.position.y = 0.88;
  nestMacro.add(macroBowl, macroRim, macroStraw);

  const realEggMat = makeMat('#F8F2E4', 0.46, 0.02);
  const dummyEggMat = makeMat('#FFFFFF', 0.2, 0.08);
  const realEgg1 = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), realEggMat);
  realEgg1.scale.set(0.84, 1.18, 0.84);
  realEgg1.position.set(-0.09, 0.97, 0.02);
  realEgg1.castShadow = true;
  const realEgg2 = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), realEggMat);
  realEgg2.scale.set(0.84, 1.18, 0.84);
  realEgg2.position.set(0.1, 0.97, -0.02);
  realEgg2.castShadow = true;
  const dummyEgg = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), dummyEggMat);
  dummyEgg.scale.set(0.84, 1.18, 0.84);
  dummyEgg.position.set(-0.09, 1.2, 0.02);
  dummyEgg.visible = false;
  nestMacro.add(realEgg1, realEgg2, dummyEgg);

  const bigUnequalSquab = createSquab(1.28, true);
  bigUnequalSquab.position.set(-0.09, 0.92, 0.03);
  bigUnequalSquab.rotation.y = 0.35;
  bigUnequalSquab.visible = false;
  const tinyWeakSquab = createSquab(0.68, false);
  tinyWeakSquab.position.set(0.13, 0.92, -0.03);
  tinyWeakSquab.rotation.y = -0.6;
  tinyWeakSquab.visible = false;
  nestMacro.add(bigUnequalSquab, tinyWeakSquab);

  const twinSquabL = createSquab(1.08, true);
  twinSquabL.position.set(-0.11, 0.92, 0.02);
  twinSquabL.rotation.y = 0.25;
  twinSquabL.visible = false;
  const twinSquabR = createSquab(1.08, true);
  twinSquabR.position.set(0.11, 0.92, 0.02);
  twinSquabR.rotation.y = -0.25;
  twinSquabR.visible = false;
  nestMacro.add(twinSquabL, twinSquabR);

  // =========================================================================
  // 6. SCENE 4 HERO: DISEASE, EYE-DROP VACCINE & CLAY GRIT BOWL
  // =========================================================================
  const careStation = new THREE.Group();
  careStation.name = 'Scene4_CareAndGrit';
  careStation.position.set(-1.35, 0, 2.5);
  root.add(careStation);

  const careBench = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.075, 0.92), woodMat);
  careBench.position.y = 0.8;
  careBench.castShadow = true;
  careBench.receiveShadow = true;
  for (const [bx, bz] of [[-0.96, -0.36], [0.96, -0.36], [-0.96, 0.36], [0.96, 0.36]] as Array<[number, number]>) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.8, 0.068), woodDarkMat);
    leg.position.set(bx, 0.4, bz);
    careStation.add(leg);
  }
  careStation.add(careBench);

  const sickPigeon = createPigeon('grey-piebald', 91, 0.94);
  sickPigeon.group.position.set(-0.62, 0.84, 0.04);
  sickPigeon.group.rotation.y = 0.4;
  careStation.add(sickPigeon.group);

  const vaxPigeon = createPigeon('white', 12, 0.96);
  vaxPigeon.group.position.set(0.05, 0.84, 0.08);
  vaxPigeon.group.rotation.y = -0.3;
  careStation.add(vaxPigeon.group);

  const dropperGroup = new THREE.Group();
  dropperGroup.name = 'Vaccine_EyeDropper';
  dropperGroup.position.set(0.14, 1.38, 0.14);
  dropperGroup.rotation.z = 0.35;
  const bottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.052, 0.14, 12),
    makeMat('#E4F5FC', 0.25, 0.06, { transparent: true, opacity: 0.9 })
  );
  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.021, 0.075, 10), makeMat('#FFFFFF', 0.4, 0.04));
  nozzle.rotation.x = Math.PI;
  nozzle.position.y = -0.105;
  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.032, 10), makeMat('#1E88C7', 0.45, 0.1));
  capBand.position.y = -0.065;
  dropperGroup.add(bottle, nozzle, capBand);
  careStation.add(dropperGroup);

  const eyeDrop = new THREE.Mesh(
    new THREE.SphereGeometry(0.016, 8, 8),
    makeMat('#66D3FA', 0.15, 0.1, { transparent: true, opacity: 0.92 })
  );
  eyeDrop.scale.set(0.85, 1.35, 0.85);
  eyeDrop.position.set(0.11, 1.22, 0.14);
  careStation.add(eyeDrop);

  const gritBowl = new THREE.Group();
  gritBowl.name = 'Grit_ClayBowl';
  gritBowl.position.set(0.68, 0.84, 0.04);
  const gWall = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.2, 0.14, 16, 1, true),
    makeMat('#C65F3A', 0.85, 0.02, { side: THREE.DoubleSide })
  );
  gWall.position.y = 0.07;
  const gBase = new THREE.Mesh(new THREE.CircleGeometry(0.2, 14), clayMat);
  gBase.rotation.x = -Math.PI / 2;
  gBase.position.y = 0.01;
  const brickMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    makeMat('#D95638', 0.94, 0.01)
  );
  brickMound.scale.set(1.0, 0.34, 1.0);
  brickMound.position.y = 0.055;
  gritBowl.add(gWall, gBase, brickMound);
  const shellInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.02, 0), makeMat('#F7F5EE', 0.55, 0.04), 28);
  const saltInst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.013, 0), makeMat('#E5F4FA', 0.22, 0.15), 24);
  const gRng = seededRandom(321);
  for (let i = 0; i < 28; i++) {
    const a = gRng() * Math.PI * 2;
    const rad = gRng() * 0.19;
    _dummy.position.set(Math.cos(a) * rad, 0.11 + (1 - rad / 0.22) * 0.032, Math.sin(a) * rad);
    _dummy.rotation.set(gRng() * 3, gRng() * 3, gRng() * 3);
    _dummy.scale.set(0.8 + gRng() * 0.8, 0.45, 0.8 + gRng() * 0.7);
    _dummy.updateMatrix();
    shellInst.setMatrixAt(i, _dummy.matrix);
  }
  for (let i = 0; i < 24; i++) {
    const a = gRng() * Math.PI * 2;
    const rad = gRng() * 0.17;
    _dummy.position.set(Math.cos(a) * rad, 0.12 + (1 - rad / 0.2) * 0.032, Math.sin(a) * rad);
    _dummy.rotation.set(gRng() * 3, gRng() * 3, 0);
    _dummy.scale.setScalar(0.8 + gRng() * 0.6);
    _dummy.updateMatrix();
    saltInst.setMatrixAt(i, _dummy.matrix);
  }
  shellInst.instanceMatrix.needsUpdate = true;
  saltInst.instanceMatrix.needsUpdate = true;
  gritBowl.add(shellInst, saltInst);
  careStation.add(gritBowl);

  // =========================================================================
  // 7. SCENE 5: COMPACT UNPAINTED FIGHT BOX vs COLOR-CODED 4-DOOR LOFT
  // =========================================================================
  const fightBoxGroup = new THREE.Group();
  fightBoxGroup.name = 'Scene5_UnpaintedFightBox';
  fightBoxGroup.position.set(2.35, 0, -1.65);
  root.add(fightBoxGroup);

  const fbFloor = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.045, 0.66), unpaintedBoxMat);
  fbFloor.position.y = 0.64;
  const fbBack = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.62, 0.045), unpaintedBoxMat);
  fbBack.position.set(0, 0.96, -0.31);
  const fbTop = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.045, 0.72), unpaintedBoxMat);
  fbTop.position.set(0, 1.28, 0);
  for (const sx of [-0.39, 0.39]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.62, 0.66), unpaintedBoxMat);
    sw.position.set(sx, 0.96, 0);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.64, 0.06), unpaintedBoxMat);
    fl.position.set(sx, 0.32, 0.24);
    const bl = fl.clone();
    bl.position.z = -0.24;
    fightBoxGroup.add(sw, fl, bl);
  }
  fightBoxGroup.add(fbFloor, fbBack, fbTop);

  const fighterA = createPigeon('grey', 7, 0.8);
  const fighterB = createPigeon('brown', 19, 0.8);
  fighterA.group.position.set(-0.17, 0.665, 0.03);
  fighterA.group.rotation.y = Math.PI / 2;
  fighterB.group.position.set(0.17, 0.665, 0.03);
  fighterB.group.rotation.y = -Math.PI / 2;
  fightBoxGroup.add(fighterA.group, fighterB.group);

  const puffGroup = new THREE.Group();
  const puffMat = makeMat('#F8FAFC', 0.9, 0.0);
  const puffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.012, 0.075), puffMat);
    p.position.set((i - 2.5) * 0.065, 0.9 + (i % 3) * 0.06, 0.2);
    puffGroup.add(p);
    puffs.push(p);
  }
  fightBoxGroup.add(puffGroup);

  // Compact multi-compartment COLOR-CODED LOFT (1.92m × 1.12m × 0.78m!)
  const colorLoft = new THREE.Group();
  colorLoft.name = 'Scene5_ColorCodedLoft';
  colorLoft.position.set(3.95, 0, -2.45);
  root.add(colorLoft);

  const cW = 1.92;
  const cH = 1.12;
  const cD = 0.78;
  const cStand = 0.56;
  for (const sx of [-cW / 2 + 0.07, cW / 2 - 0.07]) {
    for (const sz of [-cD / 2 + 0.07, cD / 2 - 0.07]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, cStand, 0.07), woodDarkMat);
      leg.position.set(sx, cStand / 2, sz);
      colorLoft.add(leg);
    }
  }
  const cFrame = new THREE.Mesh(new THREE.BoxGeometry(cW, cH, cD), woodMat);
  cFrame.position.set(0, cStand + cH / 2, 0);
  cFrame.castShadow = true;
  cFrame.receiveShadow = true;
  colorLoft.add(cFrame);
  const cRoof = new THREE.Mesh(new THREE.BoxGeometry(cW + 0.26, 0.055, cD + 0.3), roofTinMat);
  cRoof.position.set(0, cStand + cH + 0.055, 0.03);
  cRoof.rotation.x = 0.15;
  colorLoft.add(cRoof);

  const doorColors = ['#E14A43', '#F4C13A', '#2D82D4', '#3CA85E'];
  const colorDoorsMeshGroup = new THREE.Group();
  const colorPigeons: PigeonRig[] = [];
  const colorDoorPlumage: PlumageId[] = ['brown', 'white', 'grey', 'grey-piebald'];

  for (let i = 0; i < 4; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const dx = col === 0 ? -0.46 : 0.46;
    const dy = cStand + 0.28 + row * 0.54;
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.46, 0.05),
      makeMat(doorColors[i], 0.65, 0.05)
    );
    panel.position.set(dx, dy, cD / 2 + 0.025);
    const hole = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.3, 0.06),
      makeMat('#282423', 0.95, 0.0)
    );
    hole.position.set(dx, dy - 0.06, cD / 2 + 0.035);
    const perch = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.04, 0.2),
      makeMat(doorColors[i], 0.72, 0.04)
    );
    perch.position.set(dx, dy - 0.21, cD / 2 + 0.12);
    colorDoorsMeshGroup.add(panel, hole, perch);

    const cp = createPigeon(colorDoorPlumage[i], 200 + i * 17, 0.76);
    cp.homePos.set(dx, dy - 0.19, cD / 2 + 0.15);
    cp.homeYaw = 0;
    cp.group.position.copy(cp.homePos);
    applyPerchedPose(cp);
    colorLoft.add(cp.group);
    colorPigeons.push(cp);
  }
  colorLoft.add(colorDoorsMeshGroup);

  // =========================================================================
  // 8. SCENE 6: MARKET BASKETS, TAKA NOTES & DETAILED HUMAN CHARACTERS
  // =========================================================================
  const farmer = createHuman('#1B7F80', false, false);
  farmer.group.name = 'Lead_PigeonFarmer';
  farmer.group.position.set(-2.05, 0, -0.55);
  farmer.group.rotation.y = 0.55;
  root.add(farmer.group);

  const buyersGroup = new THREE.Group();
  buyersGroup.name = 'Scene6_MarketBuyers';
  buyersGroup.position.set(0.75, 0, 2.8);
  root.add(buyersGroup);

  const buyer1 = createHuman('#D96B43', true, true);
  buyer1.group.position.set(0.75, 0, 0.1);
  buyer1.group.rotation.y = -1.2;
  const buyer2 = createHuman('#3A7CA5', false, false);
  buyer2.group.position.set(1.45, 0, -0.55);
  buyer2.group.rotation.y = -1.45;
  buyersGroup.add(buyer1.group, buyer2.group);

  const takaStack = new THREE.Group();
  const takaMat = makeMat('#4B9B6E', 0.62, 0.04, takaNoteTex ? { map: takaNoteTex } : {});
  for (let i = 0; i < 3; i++) {
    const note = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.008, 0.09), takaMat);
    note.position.set(i * 0.025, i * 0.012, 0);
    note.rotation.y = (i - 1) * 0.22;
    takaStack.add(note);
  }
  takaStack.position.set(0.26, 1.04, 0.24);
  buyersGroup.add(takaStack);

  for (let b = 0; b < 2; b++) {
    const basket = new THREE.Group();
    basket.position.set(-0.2 + b * 0.72, 0, 0.65 - b * 0.22);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.23, 0.22, 14, 1, true),
      makeMat('#C79B5B', 0.9, 0.02, { side: THREE.DoubleSide })
    );
    rim.position.y = 0.11;
    const base = new THREE.Mesh(new THREE.CircleGeometry(0.23, 14), makeMat('#A97D45', 0.92, 0.02));
    base.rotation.x = -Math.PI / 2;
    base.position.y = 0.01;
    const p1 = createPigeon(b === 0 ? 'white' : 'grey', 300 + b, 0.78);
    p1.group.position.set(-0.075, 0.055, 0.02);
    p1.group.rotation.y = 0.4;
    applyPerchedPose(p1);
    const p2 = createPigeon(b === 0 ? 'brown' : 'white-fantail', 310 + b, 0.78);
    p2.group.position.set(0.08, 0.055, -0.04);
    p2.group.rotation.y = -0.5;
    applyPerchedPose(p2);
    basket.add(rim, base, p1.group, p2.group);
    buyersGroup.add(basket);
  }
  buyersGroup.visible = false;

  // =========================================================================
  // 9. CINEMATIC 9:16 VERTICAL CAMERA CHOREOGRAPHY (Tuned to compact loft scale!)
  // =========================================================================
  let currentConfig: RooftopPigeonFarmConfig = { ...initialConfig };
  let activeScene: PigeonSceneId = initialConfig.scene;
  let activeT = 0;

  const setSceneProgress = (sceneId: PigeonSceneId, t: number) => {
    activeScene = sceneId;
    activeT = clamp01(t);
  };

  const getSceneCamera = (sceneId: PigeonSceneId, tRaw: number): PigeonCameraPose => {
    const t = clamp01(tRaw);
    switch (sceneId) {
      case 'overview':
        return {
          position: new THREE.Vector3(4.8, 4.4, 8.6),
          target: new THREE.Vector3(0.0, 1.05, -0.9),
          fov: 44,
        };
      case 'scene-1':
        return lerpPose(
          { position: new THREE.Vector3(2.4, 2.35, 6.2), target: new THREE.Vector3(-0.55, 1.05, -1.35), fov: 42 },
          { position: new THREE.Vector3(0.25, 1.55, 3.2), target: new THREE.Vector3(-0.4, 1.02, -1.5), fov: 40 },
          easeInOutCubic(t)
        );
      case 'scene-2': {
        if (t < 0.45) {
          const u = t / 0.45;
          return lerpPose(
            { position: new THREE.Vector3(0.2, 1.55, 4.2), target: new THREE.Vector3(-0.35, 1.25, -1.2), fov: 44 },
            { position: new THREE.Vector3(1.1, 2.55, 6.6), target: new THREE.Vector3(-0.3, 4.1, -1.1), fov: 48 },
            easeOutCubic(u)
          );
        }
        const v = (t - 0.45) / 0.55;
        const pose = lerpPose(
          { position: new THREE.Vector3(-3.3, 1.52, 3.65), target: new THREE.Vector3(-4.1, 1.05, 2.25), fov: 38 },
          { position: new THREE.Vector3(-2.6, 1.42, 3.95), target: new THREE.Vector3(-3.95, 0.98, 2.25), fov: 39 },
          easeInOutCubic(v)
        );
        return { ...pose, instantCut: v < 0.06 };
      }
      case 'scene-3': {
        const ang = -0.35 + smoothstep(t) * 0.72;
        const r = 1.48 - Math.sin(t * Math.PI) * 0.2;
        return {
          position: new THREE.Vector3(
            2.85 + Math.sin(ang) * r,
            1.68 - 0.08 * Math.sin(t * Math.PI),
            2.25 + Math.cos(ang) * r
          ),
          target: new THREE.Vector3(2.85, 0.98, 2.25),
          fov: 38,
        };
      }
      case 'scene-4': {
        if (t < 0.45) {
          const u = t / 0.45;
          return lerpPose(
            { position: new THREE.Vector3(-2.15, 1.38, 4.15), target: new THREE.Vector3(-1.95, 1.0, 2.52), fov: 38 },
            { position: new THREE.Vector3(-1.85, 1.32, 3.82), target: new THREE.Vector3(-1.92, 1.02, 2.52), fov: 37 },
            u
          );
        }
        const v = (t - 0.45) / 0.55;
        return lerpPose(
          { position: new THREE.Vector3(-1.22, 1.38, 4.08), target: new THREE.Vector3(-1.18, 1.1, 2.55), fov: 37 },
          { position: new THREE.Vector3(-0.38, 1.35, 3.98), target: new THREE.Vector3(-0.68, 0.96, 2.52), fov: 38 },
          easeInOutCubic(v)
        );
      }
      case 'scene-5': {
        if (t < 0.42) {
          const u = t / 0.42;
          return lerpPose(
            { position: new THREE.Vector3(2.35, 1.28, 0.15), target: new THREE.Vector3(2.35, 0.94, -1.65), fov: 39 },
            { position: new THREE.Vector3(2.55, 1.24, -0.22), target: new THREE.Vector3(2.35, 0.96, -1.65), fov: 38 },
            u
          );
        }
        const v = (t - 0.42) / 0.58;
        return lerpPose(
          { position: new THREE.Vector3(3.65, 1.55, 0.95), target: new THREE.Vector3(3.95, 1.12, -2.45), fov: 42 },
          { position: new THREE.Vector3(4.15, 1.75, 1.65), target: new THREE.Vector3(3.95, 1.12, -2.45), fov: 42 },
          easeInOutCubic(v)
        );
      }
      case 'scene-6': {
        if (t < 0.48) {
          const u = t / 0.48;
          return lerpPose(
            { position: new THREE.Vector3(0.25, 1.88, 7.25), target: new THREE.Vector3(0.65, 1.02, 2.65), fov: 43 },
            { position: new THREE.Vector3(1.55, 1.62, 5.95), target: new THREE.Vector3(0.95, 0.98, 2.85), fov: 40 },
            easeInOutCubic(u)
          );
        }
        if (t < 0.78) {
          const m = (t - 0.48) / 0.3;
          const beat = Math.floor(m * 4);
          if (beat === 0) {
            return { position: new THREE.Vector3(-3.3, 1.48, 3.65), target: new THREE.Vector3(-4.1, 1.04, 2.25), fov: 37, instantCut: true };
          } else if (beat === 1) {
            return { position: new THREE.Vector3(2.85, 1.58, 3.55), target: new THREE.Vector3(2.85, 0.98, 2.25), fov: 37, instantCut: true };
          } else if (beat === 2) {
            return { position: new THREE.Vector3(-0.78, 1.38, 3.95), target: new THREE.Vector3(-0.98, 1.02, 2.52), fov: 37, instantCut: true };
          } else {
            return { position: new THREE.Vector3(3.95, 1.62, 1.25), target: new THREE.Vector3(3.95, 1.12, -2.45), fov: 41, instantCut: true };
          }
        }
        const a = (t - 0.78) / 0.22;
        return lerpPose(
          { position: new THREE.Vector3(3.2, 3.6, 9.5), target: new THREE.Vector3(-0.2, 1.2, -1.0), fov: 45 },
          { position: new THREE.Vector3(12.2, 10.6, 18.8), target: new THREE.Vector3(-0.15, 1.0, -1.1), fov: 47 },
          easeInOutCubic(a)
        );
      }
    }
  };

  // =========================================================================
  // CONFIG APPLICATION
  // =========================================================================
  const applyLightingPalette = (lighting: PigeonLightingId) => {
    const isGolden = lighting === 'golden-hour';
    skyDomeMat.color.set(isGolden ? '#F7B97E' : '#78CAF4');
    cloudMat.color.set(isGolden ? '#FFE6C4' : '#FFFFFF');
  };

  const applyFarmerStyle = (shirt: PigeonShirtId, bottom: PigeonBottomId, visible: boolean) => {
    farmer.group.visible = visible;
    const hex = shirt === 'teal' ? '#1B7F80' : shirt === 'marigold' ? '#E88322' : '#2F8F62';
    farmer.shirtMat.color.set(hex);
    farmer.legsTrousers.visible = bottom === 'trousers';
    farmer.legsLungi.visible = bottom === 'lungi';
  };

  const applyConfig = (config: RooftopPigeonFarmConfig) => {
    currentConfig = { ...config };
    activeScene = config.scene;
    applyLightingPalette(config.lighting);
    applyFarmerStyle(config.farmerShirt, config.farmerBottom, config.showFarmer);
    colorDoorsMeshGroup.visible = config.showColorDoors;
    tapedPigeon.wingL.tapeGroup.visible = config.showWingTape;
    tapedPigeon.wingR.tapeGroup.visible = config.showWingTape;
  };

  applyConfig(initialConfig);

  // =========================================================================
  // CONTINUOUS PROCEDURAL ANIMATION LOOP (Strictly driven by elapsed seconds!)
  // =========================================================================
  const update = (elapsed: number, _dt: number) => {
    cloudGroup.position.x = Math.sin(elapsed * 0.05) * 4.5;

    const inEscape = activeScene === 'scene-2' && activeT < 0.45;
    const inWingFix = activeScene === 'scene-2' && activeT >= 0.45;
    const inDummyA = activeScene === 'scene-3' && activeT < 0.46;
    const inDummyB = activeScene === 'scene-3' && activeT >= 0.46;
    const inFight = activeScene === 'scene-5' && activeT < 0.42;
    const inColorHome = activeScene === 'scene-5' && activeT >= 0.42;
    const inMarket = activeScene === 'scene-6' && activeT < 0.48;
    const inAerial = activeScene === 'scene-6' && activeT >= 0.78;

    // 1. Main loft door swings wide during Scene 2A escape
    doorPivot.rotation.y = inEscape ? -Math.min(1, activeT * 4.5) * 1.45 : 0;

    // 2. Flock of 20 pigeons — true 8-frame Takeoff & Cruise flight cycles!
    for (let i = 0; i < flockPigeons.length; i++) {
      const p = flockPigeons[i];
      if (inEscape) {
        const u = clamp01(activeT / 0.45);
        const delay = (i % 5) * 0.04;
        const flyT = clamp01((u - delay) / (1 - delay));
        const spiral = flyT * 1.5 + i * 0.42;
        const spread = flyT * (2.6 + (i % 4) * 1.0);
        const prevSpiral = (flyT - 0.02) * 1.5 + i * 0.42;
        const dx = Math.sin(spiral) * spread - Math.sin(prevSpiral) * spread;
        const dz = (flyT - (flyT - 0.02)) * 2.4 + (Math.cos(spiral) - Math.cos(prevSpiral)) * spread * 0.5;
        p.group.position.set(
          p.homePos.x + Math.sin(spiral) * spread,
          p.homePos.y + flyT * (5.6 + (i % 3) * 1.4),
          p.homePos.z + flyT * 2.4 + Math.cos(spiral) * spread * 0.5
        );
        p.group.rotation.y = Math.atan2(dx, dz);
        p.group.rotation.x = -0.32 * (1 - flyT * 0.5); // Steeper upward climb on takeoff!
        // Rapid steep takeoff wingbeats transitioning to smoother cruise beats
        const mode: PigeonFlightMode = flyT < 0.45 ? 'takeoff' : 'cruise';
        const beatHz = mode === 'takeoff' ? 6.8 : 4.8;
        const pose = evaluatePigeonFlightPose(elapsed * beatHz + p.seed * 0.13, mode);
        applyFlightPose(p, pose, true);
        p.tailPivot.rotation.x = -0.22;
      } else if (inAerial && i < 12) {
        // Steady circular cruise flight above rooftop with tucked curled feet!
        const a = elapsed * 0.62 + (i / 12) * Math.PI * 2;
        const rad = 5.2 + (i % 3) * 1.7;
        const px = Math.cos(a) * rad;
        const pz = -1.2 + Math.sin(a) * rad * 0.75;
        p.group.position.set(px, 4.9 + Math.sin(a * 2 + p.seed) * 0.65, pz);
        // Tangent heading + gentle banking roll into the turn
        p.group.rotation.y = Math.atan2(-Math.sin(a) * rad, Math.cos(a) * rad * 0.75);
        p.group.rotation.x = -0.04;
        p.group.rotation.z = -0.18;
        const pose = evaluatePigeonFlightPose(elapsed * 4.6 + p.seed * 0.19, 'cruise');
        applyFlightPose(p, pose, true);
        p.tailPivot.rotation.x = -0.08;
      } else {
        p.group.position.copy(p.homePos);
        p.group.rotation.set(0, p.homeYaw + Math.sin(elapsed * 0.8 + p.seed) * 0.12, 0);
        p.headPivot.position.z = 0.048 + Math.max(0, Math.sin(elapsed * 3.5 + p.seed)) * 0.014;
        p.headPivot.rotation.x = Math.sin(elapsed * 2.8 + p.seed) * 0.12;
        applyPerchedPose(p);
        p.tailPivot.rotation.x = -0.1 + Math.sin(elapsed * 2.1 + p.seed) * 0.04;
      }
    }

    // 3. Scene 2B: Wing-taped pigeon showing speed-breaker flutter hop on rooftop
    tapedPigeon.wingL.tapeGroup.visible = currentConfig.showWingTape;
    tapedPigeon.wingR.tapeGroup.visible = currentConfig.showWingTape;
    if (inWingFix) {
      const v = clamp01((activeT - 0.45) / 0.55);
      const glideArc = Math.sin(v * Math.PI);
      tapedPigeon.group.position.set(v * 0.36, 0.875 + glideArc * 0.32, v * 0.14);
      tapedPigeon.group.rotation.x = glideArc > 0.08 ? -0.12 * Math.cos(v * Math.PI) : 0;
      const pose = evaluatePigeonFlightPose(elapsed * 4.2, 'glide-taped');
      applyFlightPose(tapedPigeon, pose, glideArc > 0.12);
    } else {
      tapedPigeon.group.position.set(0, 0.875, 0);
      tapedPigeon.group.rotation.x = 0;
      const pose = evaluatePigeonFlightPose(elapsed * 0.65, 'glide-taped');
      // Gently display outstretched taped wing for clear close-up inspection
      tapedPigeon.legsStand.visible = true;
      tapedPigeon.legsFlight.visible = false;
      tapedPigeon.wingL.shoulder.rotation.set(0.12, -0.15, 0.38 + pose.shoulderRoll * 0.18);
      tapedPigeon.wingL.elbow.rotation.set(0, 0.06, 0.08);
      tapedPigeon.wingL.tip.rotation.set(0, 0.04, 0.08);
      tapedPigeon.wingR.shoulder.rotation.set(0.12, 0.15, -0.38 - pose.shoulderRoll * 0.18);
      tapedPigeon.wingR.elbow.rotation.set(0, -0.06, -0.08);
      tapedPigeon.wingR.tip.rotation.set(0, -0.04, -0.08);
    }

    // 4. Scene 3: Dummy Egg Trick Macro Choreography
    if (inDummyA) {
      const u = clamp01(activeT / 0.46);
      const hatched = u > 0.45;
      realEgg1.visible = !hatched;
      realEgg2.visible = !hatched;
      dummyEgg.visible = false;
      bigUnequalSquab.visible = hatched;
      tinyWeakSquab.visible = hatched;
      twinSquabL.visible = false;
      twinSquabR.visible = false;
      if (hatched) {
        bigUnequalSquab.position.y = 0.92 + Math.sin(elapsed * 5.0) * 0.015;
        tinyWeakSquab.rotation.z = Math.sin(elapsed * 2.0) * 0.12;
      }
    } else if (inDummyB) {
      const v = clamp01((activeT - 0.46) / 0.54);
      const swapped = v < 0.5;
      bigUnequalSquab.visible = false;
      tinyWeakSquab.visible = false;
      if (swapped) {
        realEgg1.visible = true;
        realEgg1.position.set(-0.09, 0.97 + Math.sin(v * Math.PI * 2) * 0.2, 0.02);
        realEgg2.visible = v > 0.25;
        dummyEgg.visible = true;
        dummyEgg.position.set(-0.09, 0.97 + (1 - Math.min(1, v * 3)) * 0.22, 0.02);
        twinSquabL.visible = false;
        twinSquabR.visible = false;
      } else {
        realEgg1.visible = false;
        realEgg2.visible = false;
        dummyEgg.visible = false;
        twinSquabL.visible = true;
        twinSquabR.visible = true;
        twinSquabL.position.y = 0.92 + Math.sin(elapsed * 4.2) * 0.016;
        twinSquabR.position.y = 0.92 + Math.sin(elapsed * 4.2 + 0.8) * 0.016;
      }
    } else {
      realEgg1.visible = true;
      realEgg1.position.set(-0.09, 0.97, 0.02);
      realEgg2.visible = true;
      dummyEgg.visible = false;
      bigUnequalSquab.visible = false;
      tinyWeakSquab.visible = false;
      twinSquabL.visible = false;
      twinSquabR.visible = false;
    }

    // 5. Scene 4: Sick twisted-neck wobble + animated clear eye-drop vaccine droplet
    sickPigeon.neckPivot.rotation.z = Math.sin(elapsed * 3.2) * 0.22 + 0.56;
    sickPigeon.headPivot.rotation.z = 0.62;
    sickPigeon.headPivot.rotation.y = Math.sin(elapsed * 2.5) * 0.32;
    sickPigeon.bodyPivot.rotation.x = Math.sin(elapsed * 4.0) * 0.08;
    applyPerchedPose(sickPigeon);
    sickPigeon.wingL.shoulder.rotation.z = -0.35;
    sickPigeon.wingR.shoulder.rotation.z = 0.35;

    const dropPhase = (elapsed * 0.95) % 1.0;
    eyeDrop.position.set(0.11, 1.24 - dropPhase * 0.19, 0.14);
    eyeDrop.scale.setScalar(dropPhase > 0.92 ? 0.01 : 1.0);
    applyPerchedPose(vaxPigeon);
    vaxPigeon.headPivot.rotation.x = -0.18 + Math.sin(elapsed * 2.0) * 0.04;

    // 6. Scene 5: Unpainted box fighting vs smooth color-coded homing!
    if (inFight) {
      const lunge = Math.sin(elapsed * 14.0) * 0.06;
      fighterA.group.position.x = -0.17 + Math.max(0, lunge);
      fighterB.group.position.x = 0.17 - Math.max(0, -lunge);
      const poseA = evaluatePigeonFlightPose(elapsed * 6.5, 'takeoff');
      const poseB = evaluatePigeonFlightPose(elapsed * 6.5 + 0.4, 'takeoff');
      applyFlightPose(fighterA, poseA, false);
      applyFlightPose(fighterB, poseB, false);
      puffGroup.visible = true;
      for (let i = 0; i < puffs.length; i++) {
        const pf = puffs[i];
        pf.position.y = 0.9 + ((elapsed * 0.6 + i * 0.22) % 0.46);
        pf.rotation.set(elapsed + i, elapsed * 0.7, 0);
      }
    } else {
      fighterA.group.position.x = -0.17;
      fighterB.group.position.x = 0.17;
      applyPerchedPose(fighterA);
      applyPerchedPose(fighterB);
      puffGroup.visible = false;
    }

    for (let i = 0; i < colorPigeons.length; i++) {
      const cp = colorPigeons[i];
      if (inColorHome) {
        const v = clamp01((activeT - 0.42) / 0.58);
        const startOff = (i % 2 === 0 ? -1 : 1) * (1.1 + (i % 3) * 0.3);
        const u = clamp01((v - i * 0.08) / 0.62);
        const e = easeOutCubic(u);
        _vec3A.set(
          cp.homePos.x + startOff * (1 - e),
          cp.homePos.y + Math.sin(u * Math.PI) * 0.68,
          cp.homePos.z + (1 - e) * 2.0
        );
        cp.group.position.copy(_vec3A);
        cp.group.rotation.y = (1 - e) * (startOff > 0 ? -0.6 : 0.6);
        if (u < 0.94) {
          const pose = evaluatePigeonFlightPose(elapsed * 5.6 + i * 0.22, u > 0.7 ? 'takeoff' : 'cruise');
          applyFlightPose(cp, pose, true);
        } else {
          applyPerchedPose(cp);
        }
      } else {
        cp.group.position.copy(cp.homePos);
        cp.group.rotation.y = 0;
        applyPerchedPose(cp);
      }
    }

    // 7. Scene 6: Golden-hour market sale & farmer positioning (right beside compact loft!)
    buyersGroup.visible = inMarket || activeScene === 'overview';
    if (inMarket) {
      farmer.group.position.set(-0.2, 0, 2.75);
      farmer.group.rotation.y = 1.15;
      farmer.armR.rotation.x = -0.62 + Math.sin(elapsed * 2.5) * 0.08;
      farmer.forearmR.rotation.x = -0.42;
      buyer1.armR.rotation.x = -0.68 + Math.sin(elapsed * 2.5 + 0.5) * 0.08;
      buyer1.forearmR.rotation.x = -0.48;
      takaStack.position.y = 1.04 + Math.sin(elapsed * 2.5) * 0.03;
    } else if (inWingFix) {
      farmer.group.position.set(-4.15, 0, 1.55);
      farmer.group.rotation.y = 0.25;
      farmer.armL.rotation.x = -0.58;
      farmer.forearmL.rotation.x = -0.35;
      farmer.armR.rotation.x = -0.58;
      farmer.forearmR.rotation.x = -0.35;
    } else if (activeScene === 'scene-4') {
      farmer.group.position.set(-1.32, 0, 1.82);
      farmer.group.rotation.y = 0.08;
      farmer.armR.rotation.x = -0.82;
      farmer.forearmR.rotation.x = -0.45;
      farmer.armL.rotation.x = -0.52;
      farmer.forearmL.rotation.x = -0.3;
    } else {
      farmer.group.position.set(-2.05, 0, -0.55);
      farmer.group.rotation.y = 0.58;
      farmer.armL.rotation.x = -0.14 + Math.sin(elapsed * 1.8) * 0.04;
      farmer.forearmL.rotation.x = -0.22;
      farmer.armR.rotation.x = -0.18 + Math.sin(elapsed * 1.8 + 0.6) * 0.04;
      farmer.forearmR.rotation.x = -0.26;
    }
    farmer.head.rotation.y = Math.sin(elapsed * 0.9) * 0.14;
    farmer.torsoPivot.position.y = 1.08 + Math.sin(elapsed * 2.2) * 0.008;
  };

  const setExportPBRMode = (enabled: boolean) => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          if (mat instanceof THREE.MeshStandardMaterial && enabled) {
            mat.flatShading = false;
            mat.needsUpdate = true;
          }
        }
      }
    });
  };

  const getStats = () => ({
    pigeonCount: flockPigeons.length + colorPigeons.length + 5,
    squabCount: 12,
    plantCount: plantCoords.length,
    colorDoorsVisible: colorDoorsMeshGroup.visible,
    wingTapeVisible: tapedPigeon.wingL.tapeGroup.visible,
    lighting: currentConfig.lighting,
  });

  const dispose = () => {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) geos.add(mesh.geometry);
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => mats.add(m));
        else if (mesh.material) mats.add(mesh.material);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    disposableTextures.forEach((t) => t.dispose());
  };

  return {
    root,
    applyConfig,
    setSceneProgress,
    update,
    getSceneCamera,
    setExportPBRMode,
    getStats,
    dispose,
  };
}
